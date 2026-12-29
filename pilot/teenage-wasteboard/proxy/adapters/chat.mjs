// A1 · Shared chat-completions transport for the adapters (Node built-ins only: fetch).
// Builds the request per capability, maps every failure to an AdapterError kind and summarises upstream error
// bodies (status + a short redacted message). It never logs, and it never puts a header or key into an error.
import { AdapterError, redact } from '../adapter.mjs'


/** Replace every known secret value literally, then apply the pattern redaction. */
export const scrub = (text, secrets = []) => {
  let out = String(text ?? '')
  for (const s of secrets) if (typeof s === 'string' && s.length >= 4) out = out.split(s).join('[REDACTED]')
  return redact(out)
}

/** The plain capability describes the schema in the prompt; the others hand it to the provider. */
export const messagesFor = ({ system, user, schema, capability, repair }) => {
  const sys = capability === 'plain'
    ? `${system}\n\n## Reply JSON Schema\n\nReturn exactly one JSON object that validates against this schema, and nothing else.\n\n${JSON.stringify(schema)}`
    : system
  const messages = [{ role: 'system', content: sys }, { role: 'user', content: user }]
  if (repair) {
    messages.push({ role: 'assistant', content: String(repair.previous ?? '') })
    messages.push({ role: 'user', content: `Your previous output could not be parsed as JSON (${String(repair.error).slice(0, 200)}). Return exactly one JSON object that matches the reply schema, with no text around it.` })
  }
  return messages
}

/** The JSON Schema object the provider sees: the document's root schema with its definitions inlined as $defs. */
export const providerSchema = (doc) => {
  if (doc && typeof doc === 'object' && 'schema' in doc) {
    const defs = doc.definitions && Object.keys(doc.definitions).length > 0 ? { $defs: doc.definitions } : {}
    return { ...doc.schema, ...defs }
  }
  return doc
}

/** The answer without the reasoning: a reasoning model returns chunks, `thinking` ones first. */
const textOf = (content) => {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) return content.map((c) => (typeof c === 'string' ? c : c?.type !== 'thinking' && typeof c?.text === 'string' ? c.text : '')).join('')
  return ''
}

// Provider-reported usage, or null when the provider did not report it (the budget then keeps its reservation).
const usageOf = (body) => {
  const i = body?.usage?.prompt_tokens, o = body?.usage?.completion_tokens
  return Number.isSafeInteger(i) && i >= 0 && Number.isSafeInteger(o) && o >= 0 ? { input: i, output: o } : null
}

/** Upper bound on generated tokens per upstream call; also the output part of the budget reservation. */
export const MAX_TOKENS = 4096

const SCHEMA_WORDS = /schema|response_format|json_schema|tool|function/i

/**
 * POST one chat completion and return { text, usage } or throw AdapterError.
 * `signal.reason` may carry `{ kind: 'timeout' | 'cancelled' }`, set by the proxy when it aborts.
 */
export const chatCall = async ({ url, model, headers, secrets, system, user, schema, capability, signal, repair, fetchImpl = fetch, maxTokens = MAX_TOKENS, extra = {} }) => {
  const body = { model, messages: messagesFor({ system, user, schema, capability, repair }), temperature: 0, max_tokens: maxTokens, ...extra }
  const name = 'reply'
  if (capability === 'structured') body.response_format = { type: 'json_schema', json_schema: { name, schema: providerSchema(schema), strict: true } }
  if (capability === 'tools') {
    body.tools = [{ type: 'function', function: { name, description: 'Return the reply object.', parameters: providerSchema(schema) } }]
    body.tool_choice = { type: 'function', function: { name } }
  }
  let res
  try {
    res = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal })
  } catch (e) {
    if (signal?.aborted) {
      const kind = signal.reason?.kind === 'timeout' ? 'timeout' : 'cancelled'
      throw new AdapterError(kind, kind === 'timeout' ? 'the provider did not answer in time' : 'the request was cancelled')
    }
    throw new AdapterError('network', scrub(`upstream unreachable: ${e?.cause?.code ?? e?.name ?? 'error'}`, secrets))
  }
  let raw = ''
  try {
    raw = await res.text()
  } catch {
    if (signal?.aborted) throw new AdapterError(signal.reason?.kind === 'timeout' ? 'timeout' : 'cancelled', 'aborted while reading the answer')
    throw new AdapterError('network', 'upstream body could not be read')
  }
  let parsed = null
  try { parsed = JSON.parse(raw) } catch { parsed = null }
  if (!res.ok) {
    // Upstream text is read only to classify the failure; it is NEVER logged or returned. The diagnostic is the
    // status plus a fixed reason, so no configured key (of any adapter) can travel through it.
    const msg = typeof parsed?.message === 'string' ? parsed.message
      : typeof parsed?.error?.message === 'string' ? parsed.error.message
      : typeof parsed?.detail === 'string' ? parsed.detail
      : typeof parsed?.error === 'string' ? parsed.error : ''
    if (capability !== 'plain' && (res.status === 400 || res.status === 422) && SCHEMA_WORDS.test(msg || raw.slice(0, 400)))
      throw new AdapterError('schema-rejected', `upstream ${res.status}: the provider refused the reply schema`)
    if (res.status === 401 || res.status === 403) throw new AdapterError('config', `upstream ${res.status}: the provider refused the credentials`)
    if (res.status === 429) throw new AdapterError('http', 'upstream 429: rate limited')
    throw new AdapterError('http', `upstream ${res.status}: the provider answered with an error`)
  }
  if (parsed === null) throw new AdapterError('malformed', `upstream ${res.status}: the answer is not JSON`)
  const usage = usageOf(parsed)
  const message = parsed?.choices?.[0]?.message
  // Never read as an answer, even if what arrived happens to parse, and never repaired: a second call would be cut too.
  if (['length', 'model_length'].includes(parsed?.choices?.[0]?.finish_reason))
    throw new AdapterError('cut-off', `the output limit (${maxTokens} tokens) was reached`, usage ?? undefined)
  if (capability === 'tools') {
    const args = message?.tool_calls?.[0]?.function?.arguments
    if (typeof args === 'string') return { text: args, usage }
    if (args && typeof args === 'object') return { text: JSON.stringify(args), usage }
    return { text: textOf(message?.content), usage }
  }
  return { text: textOf(message?.content), usage }
}

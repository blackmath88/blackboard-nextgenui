// A1 · Morrow, the governed local inference service (blackmath88/morrow-local-llm, docs/control-plane-v0.md).
// Clients never call the raw model server: this adapter speaks Morrow's own contract, POST /v1/compute with
// schema field/morrow-compute/v1, capability compute.infer, profile workbench, a bearer token.
// Configuration (owner-set in the proxy's shell, never read by the workspace):
//   MORROW_URL            explicitly configured origin of the governed service
//   MORROW_SERVICE_TOKEN  the client copy of the bearer token (scrubbed from every log, error and reply)
// Morrow rejects unknown parameters, so there is no response_format: the reply schema travels in the prompt (plain)
// and the proxy's one repair applies. Morrow reports no token usage, so the budget keeps its reservation.
import { AdapterError } from '../adapter.mjs'
import { messagesFor, scrub } from './chat.mjs'
import { configuredSecrets, keyOk } from '../credentials.mjs'

const URL_OK = /^https?:\/\/[^\s/]+(?::\d+)?\/?$/
const baseOf = (env, baseUrl) => {
  const b = baseUrl ?? env.MORROW_URL
  return typeof b === 'string' && URL_OK.test(b) ? b.replace(/\/+$/, '') : null
}
// Morrow's explicit limits (control-plane v0).
const MAX_MESSAGE_CHARS = 16384
const MAX_TOTAL_CHARS = 65536

/** @param {{ model: string, env: Record<string, string | undefined>, baseUrl?: string, fetchImpl?: typeof fetch, maxTokens?: number }} o */
export const create = ({ model, env, baseUrl, fetchImpl = fetch, maxTokens = 2048 }) => ({
  id: 'morrow',
  capabilities: ['plain'],
  ready: () => (!baseOf(env, baseUrl) ? 'MORROW_URL is not configured' : !keyOk(env.MORROW_SERVICE_TOKEN) ? 'MORROW_SERVICE_TOKEN is not configured' : null),
  call: async ({ system, user, schema, capability, signal, repair }) => {
    const base = baseOf(env, baseUrl)
    if (!base) throw new AdapterError('config', 'MORROW_URL is not configured')
    if (!keyOk(env.MORROW_SERVICE_TOKEN)) throw new AdapterError('config', 'MORROW_SERVICE_TOKEN is not configured')
    const secrets = configuredSecrets(env)
    const messages = messagesFor({ system, user, schema, capability, repair })
    if (messages.some((m) => m.content.length > MAX_MESSAGE_CHARS) || messages.reduce((n, m) => n + m.content.length, 0) > MAX_TOTAL_CHARS)
      throw new AdapterError('config', 'the request exceeds Morrow message limits')
    const body = {
      schema: 'field/morrow-compute/v1',
      capability: 'compute.infer',
      profile: 'workbench',
      scope: { purpose: 'blackboard open conversation (synthetic data)', target: 'teenage-wasteboard' },
      params: { messages, ...(model && model !== 'default' ? { model } : {}), temperature: 0, max_tokens: Math.min(8192, Math.max(1, maxTokens)) },
    }
    let res
    try {
      res = await fetchImpl(`${base}/v1/compute`, { method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.MORROW_SERVICE_TOKEN}` }, body: JSON.stringify(body), signal })
    } catch (e) {
      if (signal?.aborted) {
        const kind = signal.reason?.kind === 'timeout' ? 'timeout' : 'cancelled'
        throw new AdapterError(kind, kind === 'timeout' ? 'Morrow did not answer in time' : 'the request was cancelled')
      }
      throw new AdapterError('network', scrub(`Morrow unreachable: ${e?.cause?.code ?? e?.name ?? 'error'}`, secrets))
    }
    let parsed = null
    try { parsed = JSON.parse(await res.text()) } catch { parsed = null }
    if (res.status === 401 || res.status === 403) throw new AdapterError('config', `Morrow ${res.status}: the token was refused`)
    if (res.status === 429) throw new AdapterError('http', 'Morrow 429: rate limited')
    // A policy refusal or approval requirement never becomes an answer.
    if (parsed?.decision?.allowed === false || parsed?.decision?.requires_approval === true)
      throw new AdapterError('http', 'Morrow refused the request by policy')
    if (!res.ok || parsed?.ok !== true) {
      throw new AdapterError(parsed === null ? 'malformed' : 'http', `Morrow ${res.status}: ${parsed === null ? 'the answer is not JSON' : 'the service answered with an error'}`)
    }
    if (parsed.result?.synthetic === true) throw new AdapterError('http', 'Morrow answered from its mock backend (synthetic): not a model reply')
    if (parsed.decision?.allowed !== true || parsed.result?.synthetic !== false)
      throw new AdapterError('malformed', 'Morrow did not confirm an allowed, non-synthetic result')
    const text = parsed.result?.output
    if (typeof text !== 'string') throw new AdapterError('malformed', 'Morrow returned no output text')
    return { text, usage: null }
  },
})

// A1 · Any OpenAI-compatible chat-completions server (e.g. a local Ollama). Base URL from OPENAI_COMPAT_URL
// (e.g. http://127.0.0.1:11434/v1); NONE or unset = not configured. Capabilities: structured → tools → plain.
// An optional OPENAI_COMPAT_API_KEY is sent as a bearer header and scrubbed like any key.
import { AdapterError } from '../adapter.mjs'
import { chatCall } from './chat.mjs'
import { configuredSecrets, keyOk } from '../credentials.mjs'

const URL_OK = /^https?:\/\/[^\s]+$/

const baseOf = (env, baseUrl) => {
  const b = baseUrl ?? env.OPENAI_COMPAT_URL
  return typeof b === 'string' && b !== 'NONE' && URL_OK.test(b) ? b.replace(/\/+$/, '') : null
}

/** @param {{ model: string, env: Record<string, string | undefined>, baseUrl?: string, fetchImpl?: typeof fetch, maxTokens?: number }} o */
export const create = ({ model, env, baseUrl, fetchImpl, maxTokens }) => ({
  id: 'openai-compat',
  capabilities: ['structured', 'tools', 'plain'],
  // The key is optional; but a value that is set and shorter than the credential minimum is "not configured".
  ready: () => (!baseOf(env, baseUrl) ? 'OPENAI_COMPAT_URL is not configured'
    : env.OPENAI_COMPAT_API_KEY !== undefined && env.OPENAI_COMPAT_API_KEY !== '' && !keyOk(env.OPENAI_COMPAT_API_KEY) ? 'OPENAI_COMPAT_API_KEY is too short to be a key' : null),
  call: async (args) => {
    const base = baseOf(env, baseUrl)
    if (!base) throw new AdapterError('config', 'OPENAI_COMPAT_URL is not configured')
    const key = env.OPENAI_COMPAT_API_KEY
    if (key !== undefined && key !== '' && !keyOk(key)) throw new AdapterError('config', 'OPENAI_COMPAT_API_KEY is too short to be a key')
    const headers = keyOk(key) ? { authorization: `Bearer ${key}` } : {}
    return chatCall({ ...args, url: `${base}/chat/completions`, model, headers, secrets: configuredSecrets(env), fetchImpl, maxTokens })
  },
})

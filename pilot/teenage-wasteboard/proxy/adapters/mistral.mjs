// A1 · Mistral chat completions. Capabilities: structured (response_format json_schema, strict) → plain.
// The key is read from the proxy's own environment at call time and goes only into the outgoing request header.
import { AdapterError } from '../adapter.mjs'
import { chatCall } from './chat.mjs'
import { configuredSecrets, keyOk } from '../credentials.mjs'

export const DEFAULT_BASE = 'https://api.mistral.ai/v1'
export const KEY_VAR = 'MISTRAL_API_KEY'

/** @param {{ model: string, env: Record<string, string | undefined>, baseUrl?: string, fetchImpl?: typeof fetch, maxTokens?: number }} o */
export const create = ({ model, env, baseUrl, fetchImpl, maxTokens }) => ({
  id: 'mistral',
  capabilities: ['structured', 'plain'],
  ready: () => (keyOk(env[KEY_VAR]) ? null : 'no live key for this provider in the proxy environment'),
  call: async (args) => {
    const key = env[KEY_VAR]
    if (!keyOk(key)) throw new AdapterError('config', 'no live key for this provider in the proxy environment')
    const base = String(baseUrl ?? env.MISTRAL_BASE_URL ?? DEFAULT_BASE).replace(/\/+$/, '')
    return chatCall({ ...args, url: `${base}/chat/completions`, model, headers: { authorization: `Bearer ${key}` }, secrets: configuredSecrets(env), fetchImpl, maxTokens })
  },
})

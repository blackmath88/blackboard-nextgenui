// A1 · Mistral chat completions. Capabilities: structured (response_format json_schema, strict) → plain.
// The key is read from the proxy's own environment at call time and goes only into the outgoing request header.
import { AdapterError } from '../adapter.mjs'
import { chatCall } from './chat.mjs'
import { configuredSecrets, keyOk } from '../credentials.mjs'

export const DEFAULT_BASE = 'https://api.mistral.ai/v1'
export const KEY_VAR = 'MISTRAL_API_KEY'
export const EFFORT_VAR = 'MISTRAL_REASONING_EFFORT'

// Mistral Large 4 always reasons: it accepts these three efforts and uses `high` when none is sent
// (docs.mistral.ai/capabilities/reasoning, read 2026-12-29). Other models take other values, so nothing is sent to them.
const ALWAYS_REASONS = /^mistral-large-4(-0)?$/
const EFFORTS = ['low', 'medium', 'high']
/** Reasoning is part of the output, so such a model needs more room and more time than the proxy's defaults. */
export const REASONING_LIMITS = Object.freeze({ timeoutMs: 90_000, maxTokens: 16_384 })

/** @param {{ model: string, env: Record<string, string | undefined>, baseUrl?: string, fetchImpl?: typeof fetch, maxTokens?: number }} o */
export const create = ({ model, env, baseUrl, fetchImpl, maxTokens }) => ({
  id: 'mistral',
  limits: ALWAYS_REASONS.test(model) ? REASONING_LIMITS : {},
  capabilities: ['structured', 'plain'],
  ready: () => (!keyOk(env[KEY_VAR]) ? 'no live key for this provider in the proxy environment'
    : env[EFFORT_VAR] && !EFFORTS.includes(env[EFFORT_VAR]) ? `${EFFORT_VAR} must be low, medium or high` : null),
  call: async (args) => {
    const key = env[KEY_VAR]
    if (!keyOk(key)) throw new AdapterError('config', 'no live key for this provider in the proxy environment')
    const base = String(baseUrl ?? env.MISTRAL_BASE_URL ?? DEFAULT_BASE).replace(/\/+$/, '')
    const extra = ALWAYS_REASONS.test(model) ? { reasoning_effort: env[EFFORT_VAR] || 'low' } : {}
    return chatCall({ ...args, extra, url: `${base}/chat/completions`, model, headers: { authorization: `Bearer ${key}` }, secrets: configuredSecrets(env), fetchImpl, maxTokens: args.maxTokens ?? maxTokens })
  },
})

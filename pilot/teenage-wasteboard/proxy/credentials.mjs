// A1 · ONE credential rule for the whole proxy. A key value counts as configured only when it is a string of at
// least MIN_KEY_LENGTH characters. Shorter values are "not configured" (adapters refuse with `config`). Every
// configured value of every SECRET_VARS entry is scrubbed from logs and errors and screened out of replies.
export const MIN_KEY_LENGTH = 8
export const SECRET_VARS = Object.freeze(['MISTRAL_API_KEY', 'OPENAI_COMPAT_API_KEY', 'MORROW_SERVICE_TOKEN'])

export const keyOk = (v) => typeof v === 'string' && v.length >= MIN_KEY_LENGTH

/** Every configured secret value in `env` (never logged; used only to scrub and screen). */
export const configuredSecrets = (env) => SECRET_VARS.map((v) => env[v]).filter(keyOk)

// Provider abstraction for the chat completions API.
//
// The rest of the server only talks to chatComplete(), so switching providers
// (e.g. Azure OpenAI, Anthropic, a self-hosted model) means editing this file
// only - never the endpoint or the UI.
//
// Configuration (server-side env vars only, NEVER prefixed with VITE_):
//   OPENAI_API_KEY  - required, secret
//   OPENAI_MODEL    - optional, defaults to OPENAI_DEFAULT_MODEL below

const OPENAI_API_BASE = 'https://api.openai.com/v1'
export const OPENAI_DEFAULT_MODEL = 'gpt-4o-mini'

const REQUEST_TIMEOUT_MS = 30_000

export class AiConfigError extends Error {
  constructor(message) {
    super(message)
    this.name = 'AiConfigError'
  }
}

export class AiProviderError extends Error {
  constructor(message, { status, kind } = {}) {
    super(message)
    this.name = 'AiProviderError'
    this.status = status
    this.kind = kind // 'rate_limit' | 'timeout' | 'upstream' | 'bad_request'
  }
}

function resolveModel() {
  return process.env.OPENAI_MODEL?.trim() || OPENAI_DEFAULT_MODEL
}

export function isAiConfigured() {
  return Boolean(process.env.OPENAI_API_KEY?.trim())
}

export async function chatComplete({ messages, temperature = 0.4, maxOutputTokens = 700 }) {
  const apiKey = process.env.OPENAI_API_KEY?.trim()
  if (!apiKey) {
    throw new AiConfigError('OPENAI_API_KEY is not configured on the server.')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  let response
  try {
    response = await fetch(`${OPENAI_API_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: resolveModel(),
        messages,
        temperature,
        max_tokens: maxOutputTokens,
      }),
      signal: controller.signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new AiProviderError('The AI request timed out.', { kind: 'timeout' })
    }
    throw new AiProviderError('Could not reach the AI provider.', { kind: 'network' })
  } finally {
    clearTimeout(timeout)
  }

  if (!response.ok) {
    // Intentionally discard the raw upstream error body so internal details
    // never reach the client.
    try {
      await response.json()
    } catch {
      // ignore parse failures
    }
    if (response.status === 401 || response.status === 403) {
      throw new AiProviderError('The AI provider rejected the credentials.', {
        status: response.status,
        kind: 'auth',
      })
    }
    if (response.status === 429) {
      throw new AiProviderError('The AI provider is rate limiting requests.', {
        status: response.status,
        kind: 'rate_limit',
      })
    }
    throw new AiProviderError(`The AI provider returned an error (status ${response.status}).`, {
      status: response.status,
      kind: 'upstream',
    })
  }

  const data = await response.json()
  const reply = data?.choices?.[0]?.message?.content?.trim()
  if (!reply) {
    throw new AiProviderError('The AI provider returned an empty response.', { kind: 'empty' })
  }
  return reply
}

// Frontend service for talking to the secure /api/chat endpoint.
//
// The UI only knows about this module - if the transport or provider changes,
// only this file needs updating. No API keys ever live on this side.

const REQUEST_TIMEOUT_MS = 40_000
const MAX_MESSAGE_CHARS = 4000

// Same-origin by default (web + Vercel). The Capacitor app bundles only the
// frontend, so app builds set VITE_API_BASE_URL to the deployed site URL.
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')

export const AI_ERROR_KINDS = {
  NETWORK: 'network',
  TIMEOUT: 'timeout',
  RATE_LIMIT: 'rate_limit',
  NOT_CONFIGURED: 'not_configured',
  SERVER: 'server',
}

export class AiChatError extends Error {
  constructor(message, kind = AI_ERROR_KINDS.SERVER) {
    super(message)
    this.name = 'AiChatError'
    this.kind = kind
  }
}

export function isSendableText(text) {
  return Boolean(text) && text.trim().length > 0 && text.length <= MAX_MESSAGE_CHARS
}

export async function sendChatMessage({ messages }) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  let response
  try {
    response = await fetch(`${API_BASE}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: messages.map((message) => ({ role: message.role, content: message.content })),
      }),
      signal: controller.signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new AiChatError(
        'The assistant took too long to respond. Please try again.',
        AI_ERROR_KINDS.TIMEOUT,
      )
    }
    throw new AiChatError(
      'Could not reach the AI assistant. Check your internet connection and try again.',
      AI_ERROR_KINDS.NETWORK,
    )
  } finally {
    clearTimeout(timeout)
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    // non-JSON response falls through to generic handling below
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new AiChatError(
        data?.error ?? 'Too many messages sent. Please wait a little while before trying again.',
        AI_ERROR_KINDS.RATE_LIMIT,
      )
    }
    if (response.status === 503) {
      throw new AiChatError(
        data?.error ?? 'The AI assistant is not available yet. Please try again later.',
        AI_ERROR_KINDS.NOT_CONFIGURED,
      )
    }
    throw new AiChatError(data?.error ?? 'The AI assistant could not answer right now. Please try again.')
  }

  const reply = typeof data?.reply === 'string' ? data.reply.trim() : ''
  if (!reply) {
    throw new AiChatError('The assistant returned an empty response. Please try again.')
  }
  return reply
}

// Secure server-side endpoint for the AI assistant.
//
// The browser only ever talks to this function - the OpenAI API key stays in
// server-side environment variables (OPENAI_API_KEY) and is never exposed.
//
// POST /api/chat   body: { messages: [{ role: 'user' | 'assistant', content }] }
// -> 200 { reply: string }
// -> 4xx/5xx { error: string }

import { readJsonBody, sendJson, getClientIp } from './_lib/http.js'
import { applyCors, handlePreflight } from './_lib/cors.js'
import { createRateLimiter } from './_lib/rateLimit.js'
import { chatComplete, isAiConfigured } from './_lib/aiProvider.js'
import { buildSystemPrompt } from './_lib/systemPrompt.js'

const MAX_MESSAGES = 16 // last N turns sent to the model
const MAX_MESSAGE_CHARS = 4000
const MAX_HISTORY_CHARS = 12000

const checkRateLimit = createRateLimiter({
  windowMs: Number(process.env.AI_RATE_LIMIT_WINDOW_MS) || 5 * 60 * 1000,
  max: Number(process.env.AI_RATE_LIMIT_MAX) || 20,
})

function sanitizeMessages(raw) {
  if (!Array.isArray(raw)) return null

  const cleaned = raw
    .filter((message) => message && typeof message === 'object')
    .filter((message) => message.role === 'user' || message.role === 'assistant')
    .map((message) => ({
      role: message.role,
      content: String(message.content ?? '').slice(0, MAX_MESSAGE_CHARS).trim(),
    }))
    .filter((message) => message.content.length > 0)

  if (cleaned.length === 0) return null
  return cleaned.slice(-MAX_MESSAGES)
}

export default async function handler(req, res) {
  if (handlePreflight(req, res)) return

  if (!applyCors(req, res)) {
    sendJson(res, 403, { error: 'Origin not allowed.' })
    return
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    sendJson(res, 405, { error: 'Method not allowed.' })
    return
  }

  const rate = checkRateLimit(getClientIp(req))
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds))
    sendJson(res, 429, {
      error: 'You are sending messages too quickly. Please wait a moment and try again.',
    })
    return
  }

  let body
  try {
    body = await readJsonBody(req)
  } catch (error) {
    sendJson(res, error.statusCode ?? 400, { error: error.message })
    return
  }

  const messages = sanitizeMessages(body?.messages)
  const lastMessage = messages?.at(-1)
  if (!lastMessage || lastMessage.role !== 'user') {
    sendJson(res, 400, { error: 'Please write a message before sending.' })
    return
  }

  if (!isAiConfigured()) {
    console.error('[api/chat] OPENAI_API_KEY is missing.')
    sendJson(res, 503, {
      error:
        'The AI assistant is not configured yet. An administrator needs to set the OPENAI_API_KEY environment variable.',
    })
    return
  }

  // Trim history defensively so one oversized client payload cannot blow up cost.
  let budget = MAX_HISTORY_CHARS
  const trimmedHistory = []
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]
    if (budget - message.content.length <= 0) break
    budget -= message.content.length
    trimmedHistory.unshift(message)
  }

  try {
    const systemPrompt = buildSystemPrompt(trimmedHistory)
    const reply = await chatComplete({
      messages: [{ role: 'system', content: systemPrompt }, ...trimmedHistory],
    })
    sendJson(res, 200, { reply })
  } catch (error) {
    console.error('[api/chat] completion failed:', error.name, error.kind ?? '', error.status ?? '')
    sendJson(res, 502, {
      error:
        'The AI assistant is having trouble responding right now. Please try again in a moment.',
    })
  }
}

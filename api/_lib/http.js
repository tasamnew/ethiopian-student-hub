// Small request/response helpers shared by the /api endpoints.
// Works both on Vercel Node functions and the local Vite dev middleware.

const MAX_BODY_BYTES = 64 * 1024 // hard cap on request payload size

export function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim()
  }
  return req.socket?.remoteAddress || 'unknown'
}

export async function readJsonBody(req) {
  // Vercel's Node helper pre-parses JSON bodies; fall back to manual parsing
  // so the same handler also works under the Vite dev middleware.
  if (req.body && typeof req.body === 'object') return req.body

  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) {
      throw new PayloadTooLargeError()
    }
    chunks.push(chunk)
  }
  if (chunks.length === 0) return null

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new BadRequestError('Request body must be valid JSON.')
  }
}

export function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

export class BadRequestError extends Error {
  constructor(message) {
    super(message)
    this.name = 'BadRequestError'
    this.statusCode = 400
  }
}

export class PayloadTooLargeError extends Error {
  constructor(message = 'Request payload is too large.') {
    super(message)
    this.name = 'PayloadTooLargeError'
    this.statusCode = 413
  }
}

export class TooManyRequestsError extends Error {
  constructor(message, retryAfterSeconds) {
    super(message)
    this.name = 'TooManyRequestsError'
    this.statusCode = 429
    this.retryAfterSeconds = retryAfterSeconds
  }
}

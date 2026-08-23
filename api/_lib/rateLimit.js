// Simple in-memory sliding-window rate limiter.
//
// Note: on serverless each warm instance keeps its own counters, so this is a
// soft cost guard rather than a hard global quota. It stops runaway loops and
// abusive bursts without adding extra infrastructure. If stronger guarantees
// are needed later, back this with Supabase or Upstash - callers keep using
// the same checkRateLimit() interface.

const windows = new Map()

function cleanup(now) {
  for (const [key, entry] of windows) {
    if (entry.expiresAt <= now) windows.delete(key)
  }
}

export function createRateLimiter({ windowMs, max }) {
  return function checkRateLimit(identity) {
    const now = Date.now()
    if (windows.size > 5000) cleanup(now)

    const entry = windows.get(identity)
    if (!entry || entry.expiresAt <= now) {
      windows.set(identity, { count: 1, expiresAt: now + windowMs })
      return { allowed: true, remaining: max - 1 }
    }

    if (entry.count >= max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.expiresAt - now) / 1000))
      return { allowed: false, remaining: 0, retryAfterSeconds }
    }

    entry.count += 1
    return { allowed: true, remaining: max - entry.count }
  }
}

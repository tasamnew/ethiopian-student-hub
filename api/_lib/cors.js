// CORS allowlist for the /api endpoints.
//
// Needed for the Capacitor mobile app, which bundles the frontend and calls
// this API from the WebView origins below. Same-origin requests send no
// Origin header and are always allowed. Extra origins can be added via the
// ALLOWED_ORIGINS env var (comma-separated).

const DEFAULT_APP_ORIGINS = [
  'capacitor://localhost', // iOS WebView
  'http://localhost', // Android WebView
  'https://localhost', // Android WebView with https scheme
  'ionic://localhost', // legacy Ionic ports
]

function allowedOrigins() {
  const extra = String(process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
  return new Set([...DEFAULT_APP_ORIGINS, ...extra])
}

export function applyCors(req, res) {
  const origin = req.headers.origin
  if (!origin) return true // same-origin / non-browser caller

  if (!allowedOrigins().has(origin)) return false

  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Vary', 'Origin')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Max-Age', '86400')
  return true
}

export function handlePreflight(req, res) {
  if (req.method !== 'OPTIONS') return false
  applyCors(req, res)
  res.statusCode = 204
  res.end()
  return true
}

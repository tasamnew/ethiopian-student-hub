import { useEffect, useState } from 'react'
import { getNetworkOnline, onNetworkChange, isNativeApp } from '../lib/native.js'

export default function NetworkBanner() {
  const [online, setOnline] = useState(getNetworkOnline)

  useEffect(() => {
    if (!isNativeApp()) return () => {}
    return onNetworkChange(setOnline)
  }, [])

  if (online) return null

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 9999,
        padding: '10px 16px',
        textAlign: 'center',
        fontSize: 14,
        fontWeight: 700,
        color: '#fff',
        background: '#d92d20',
        letterSpacing: 0.2,
      }}
    >
      You are offline. Some features may be unavailable.
    </div>
  )
}

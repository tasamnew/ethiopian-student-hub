// Thin helpers for Capacitor native runtime integration.
// All calls are safe no-ops when the site runs in a normal browser.

import { Capacitor } from '@capacitor/core'

export const AI_PANEL_ID = 'ai-assistant-panel'
const AI_CLOSE_EVENT = 'esh:close-ai-assistant'

export function isNativeApp() {
  return Boolean(Capacitor.isNativePlatform?.())
}

/** Returns true if the AI panel was open (a close request was dispatched). */
export function requestCloseAiAssistant() {
  if (!document.getElementById(AI_PANEL_ID)) return false
  window.dispatchEvent(new CustomEvent(AI_CLOSE_EVENT))
  return true
}

export function onAiAssistantCloseRequest(callback) {
  window.addEventListener(AI_CLOSE_EVENT, callback)
  return () => window.removeEventListener(AI_CLOSE_EVENT, callback)
}

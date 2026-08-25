import { Capacitor } from '@capacitor/core'

export const AI_PANEL_ID = 'ai-assistant-panel'
const AI_CLOSE_EVENT = 'esh:close-ai-assistant'

export function isNativeApp() {
  return Boolean(Capacitor.isNativePlatform?.())
}

export function requestCloseAiAssistant() {
  if (!document.getElementById(AI_PANEL_ID)) return false
  window.dispatchEvent(new CustomEvent(AI_CLOSE_EVENT))
  return true
}

export function onAiAssistantCloseRequest(callback) {
  window.addEventListener(AI_CLOSE_EVENT, callback)
  return () => window.removeEventListener(AI_CLOSE_EVENT, callback)
}

let splashHidden = false

export async function hideSplashScreen() {
  if (splashHidden || !isNativeApp()) return
  splashHidden = true
  try {
    const { SplashScreen } = await import('@capacitor/splash-screen')
    await SplashScreen.hide({ fadeOutDuration: 220 })
  } catch {}
}

export async function setupKeyboard() {
  if (!isNativeApp()) return () => {}
  try {
    const { Keyboard } = await import('@capacitor/keyboard')
    const resizeHandler = () => {
      if (KeyboardResize) document.documentElement.style.setProperty('--kb-height', `${KeyboardResize}px`)
    }
    let KeyboardResize = 0
    const sub1 = await Keyboard.addListener('keyboardWillShow', (info) => {
      KeyboardResize = info.keyboardHeight
      resizeHandler()
    })
    const sub2 = await Keyboard.addListener('keyboardWillHide', () => {
      KeyboardResize = 0
      resizeHandler()
    })
    return () => {
      sub1?.remove()
      sub2?.remove()
      document.documentElement.style.removeProperty('--kb-height')
    }
  } catch {
    return () => {}
  }
}

let networkStatus = navigator.onLine !== false

export function getNetworkOnline() {
  return networkStatus
}

export function onNetworkChange(callback) {
  function handleOnline() {
    networkStatus = true
    callback(true)
  }
  function handleOffline() {
    networkStatus = false
    callback(false)
  }
  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
  return () => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener('offline', handleOffline)
  }
}

export async function hapticLight() {
  if (!isNativeApp()) return
  try {
    const { Haptics } = await import('@capacitor/haptics')
    await Haptics.impact({ style: 'LIGHT' })
  } catch {}
}

export async function hapticMedium() {
  if (!isNativeApp()) return
  try {
    const { Haptics } = await import('@capacitor/haptics')
    await Haptics.impact({ style: 'MEDIUM' })
  } catch {}
}

export async function hapticNotification(type = 'SUCCESS') {
  if (!isNativeApp()) return
  try {
    const { Haptics } = await import('@capacitor/haptics')
    await Haptics.notification({ type })
  } catch {}
}

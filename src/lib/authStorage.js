const REMEMBER_KEY = 'esh-auth-remember'

function resolveBackend() {
  try {
    if (window.localStorage.getItem(REMEMBER_KEY) === 'false') {
      return window.sessionStorage
    }
  } catch {
    return null
  }
  return window.localStorage
}

export function setRememberPreference(remember) {
  try {
    window.localStorage.setItem(REMEMBER_KEY, remember ? 'true' : 'false')
  } catch {
    return
  }
}

export function clearRememberPreference() {
  try {
    window.localStorage.removeItem(REMEMBER_KEY)
  } catch {
    return
  }
}

export const authStorage = {
  getItem(key) {
    const backend = resolveBackend()
    if (!backend) return null
    try {
      return backend.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key, value) {
    const backend = resolveBackend()
    try {
      window.localStorage.removeItem(key)
      window.sessionStorage.removeItem(key)
      if (backend) backend.setItem(key, value)
    } catch {
      return
    }
  },
  removeItem(key) {
    try {
      window.localStorage.removeItem(key)
      window.sessionStorage.removeItem(key)
    } catch {
      return
    }
  },
}

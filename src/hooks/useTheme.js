import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'esh-theme'
const THEMES = ['light', 'dark']

function getStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function getInitialTheme() {
  if (typeof window === 'undefined') return 'light'
  const stored = getStorage()?.getItem(STORAGE_KEY)
  if (THEMES.includes(stored)) return stored
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function useTheme() {
  const [theme, setTheme] = useState(getInitialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    getStorage()?.setItem(STORAGE_KEY, theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }, [])

  return { theme, toggleTheme }
}

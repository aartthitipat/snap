import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
export type TextSize = 'normal' | 'large'

type Preferences = {
  theme: Theme
  textSize: TextSize
}

const STORAGE_KEY = 'snapcard:preferences'

const defaultPreferences: Preferences = { theme: 'light', textSize: 'normal' }

export function loadPreferences(): Preferences {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Preferences>
    return {
      theme: stored.theme === 'dark' ? 'dark' : 'light',
      textSize: stored.textSize === 'large' ? 'large' : 'normal',
    }
  } catch {
    return defaultPreferences
  }
}

function savePreferences(preferences: Preferences) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
  } catch {
    return
  }
}

export function applyPreferences(preferences: Preferences) {
  const root = document.documentElement
  root.dataset.theme = preferences.theme
  root.dataset.textSize = preferences.textSize
}

export function usePreferences() {
  const [preferences, setPreferences] = useState<Preferences>(loadPreferences)

  useEffect(() => {
    applyPreferences(preferences)
    savePreferences(preferences)
  }, [preferences])

  const toggleTheme = useCallback(() => {
    setPreferences((current) => ({ ...current, theme: current.theme === 'dark' ? 'light' : 'dark' }))
  }, [])

  const toggleTextSize = useCallback(() => {
    setPreferences((current) => ({
      ...current,
      textSize: current.textSize === 'large' ? 'normal' : 'large',
    }))
  }, [])

  return { ...preferences, toggleTheme, toggleTextSize }
}

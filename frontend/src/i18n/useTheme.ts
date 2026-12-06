import { useSyncExternalStore } from 'react'

export const THEME_STORAGE_KEY = 'hackathon-manager-theme'
const THEME_CHANGE_EVENT = 'hackathon-manager-theme-change'

export type Theme = 'light' | 'dark' | 'system'

export function getStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'system'
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
  return stored === 'light' || stored === 'dark' ? stored : 'system'
}

function resolveTheme(theme: Theme, prefersDark: boolean): boolean {
  if (theme === 'system') return prefersDark
  return theme === 'dark'
}

export function applyStoredTheme(): void {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.classList.toggle(
    'dark',
    resolveTheme(getStoredTheme(), prefersDark),
  )
}

export function setStoredTheme(theme: Theme): void {
  window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.classList.toggle('dark', resolveTheme(theme, prefersDark))
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT))
}

function subscribeToTheme(callback: () => void) {
  window.addEventListener(THEME_CHANGE_EVENT, callback)
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener('change', callback)
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, callback)
    media.removeEventListener('change', callback)
  }
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribeToTheme, getStoredTheme, () => 'system')
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
  return { theme, isDark, setStoredTheme }
}

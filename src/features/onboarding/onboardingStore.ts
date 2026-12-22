import { useSyncExternalStore } from 'react'

const INTRO_KEY = 'snapcard:intro-seen'
const PATHS_WITHOUT_INTRO = /^\/(?:i\/|reset-password)/

type OnboardingState = { isIntroOpen: boolean; isTutorialOpen: boolean }

export function shouldPlayIntro(pathname: string, search: string, hash: string, seen: string | null) {
  if (seen !== null || PATHS_WITHOUT_INTRO.test(pathname)) return false
  return !/[?&#](?:code|error|access_token)=/.test(`${search}${hash}`)
}

function readSeen() {
  try {
    return localStorage.getItem(INTRO_KEY)
  } catch {
    return 'unavailable'
  }
}

function saveSeen() {
  try {
    localStorage.setItem(INTRO_KEY, '1')
  } catch {
    return
  }
}

let state: OnboardingState = {
  isIntroOpen: shouldPlayIntro(
    window.location.pathname,
    window.location.search,
    window.location.hash,
    readSeen(),
  ),
  isTutorialOpen: false,
}

const listeners = new Set<() => void>()

function update(change: Partial<OnboardingState>) {
  state = { ...state, ...change }
  listeners.forEach((listener) => listener())
}

export function openIntro() {
  update({ isIntroOpen: true })
}

export function closeIntro() {
  saveSeen()
  update({ isIntroOpen: false })
}

export function openTutorial() {
  update({ isTutorialOpen: true })
}

export function closeTutorial() {
  update({ isTutorialOpen: false })
}

export function useOnboarding() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
}

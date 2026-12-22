import { shouldPlayIntro } from './onboardingStore'

describe('shouldPlayIntro', () => {
  it('plays only on the first visit', () => {
    expect(shouldPlayIntro('/login', '', '', null)).toBe(true)
    expect(shouldPlayIntro('/login', '', '', '1')).toBe(false)
  })

  it('stays out of the way of share links, password reset and login redirects', () => {
    expect(shouldPlayIntro('/i/abc', '', '', null)).toBe(false)
    expect(shouldPlayIntro('/reset-password', '', '', null)).toBe(false)
    expect(shouldPlayIntro('/login', '?code=abc', '', null)).toBe(false)
    expect(shouldPlayIntro('/login', '?next=%2F&error=denied', '', null)).toBe(false)
  })
})

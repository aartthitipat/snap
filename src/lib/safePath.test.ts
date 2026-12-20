import { DEFAULT_AFTER_LOGIN, safeNextPath } from './safePath'

describe('safeNextPath', () => {
  it('keeps normal in-app paths', () => {
    expect(safeNextPath('/library')).toBe('/library')
    expect(safeNextPath('/decks/123/share')).toBe('/decks/123/share')
    expect(safeNextPath(`/i/${'ab'.repeat(32)}`)).toBe(`/i/${'ab'.repeat(32)}`)
    expect(safeNextPath('/study?deck=1')).toBe('/study?deck=1')
  })

  it('rejects anything that could leave the site', () => {
    for (const value of [
      '//evil.com',
      '/\\evil.com',
      '\\\\evil.com',
      'https://evil.com',
      'javascript:alert(1)',
      '/%2fevil.com',
      '/%5cevil.com',
      '/\tevil',
      ' /library',
      '/a'.repeat(200),
      42,
      null,
    ]) {
      expect(safeNextPath(value)).toBe(DEFAULT_AFTER_LOGIN)
    }
  })
})

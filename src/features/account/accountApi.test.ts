import { exportFileName } from './accountApi'

describe('exportFileName', () => {
  it('uses the export date in a safe file name', () => {
    expect(exportFileName(new Date('2026-12-20T15:00:00Z'))).toBe('snapcard-data-2026-12-20.json')
  })
})

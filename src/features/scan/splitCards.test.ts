import { splitLinesIntoCards } from './splitCards'
import { normalizeOcrText } from './textTools'

describe('splitLinesIntoCards with separators', () => {
  it('splits on dashes, colons and equals', () => {
    const { cards, skipped } = splitLinesIntoCards(
      ['ไมโทคอนเดรีย – สร้างพลังงาน ATP', 'ไรโบโซม: สังเคราะห์โปรตีน', 'H2O = น้ำ'].join('\n'),
      'separator',
    )
    expect(cards).toEqual([
      { front: 'ไมโทคอนเดรีย', back: 'สร้างพลังงาน ATP' },
      { front: 'ไรโบโซม', back: 'สังเคราะห์โปรตีน' },
      { front: 'H2O', back: 'น้ำ' },
    ])
    expect(skipped).toEqual([])
  })

  it('only splits on the first separator so the answer can contain colons', () => {
    const { cards } = splitLinesIntoCards('เวลา: 10:30 น.', 'separator')
    expect(cards).toEqual([{ front: 'เวลา', back: '10:30 น.' }])
  })

  it('keeps hyphenated words together', () => {
    const { cards } = splitLinesIntoCards('e-mail - จดหมายอิเล็กทรอนิกส์', 'separator')
    expect(cards).toEqual([{ front: 'e-mail', back: 'จดหมายอิเล็กทรอนิกส์' }])
  })

  it('strips list markers and reports lines it could not split', () => {
    const { cards, skipped } = splitLinesIntoCards('1. นิวเคลียส – เก็บ DNA\nออร์แกเนลล์ในเซลล์', 'separator')
    expect(cards).toEqual([{ front: 'นิวเคลียส', back: 'เก็บ DNA' }])
    expect(skipped).toEqual(['ออร์แกเนลล์ในเซลล์'])
  })
})

describe('splitLinesIntoCards with pairs', () => {
  it('pairs consecutive lines and skips a trailing line', () => {
    const { cards, skipped } = splitLinesIntoCards('apple\nแอปเปิล\n\nbanana\nกล้วย\ncherry', 'pairs')
    expect(cards).toEqual([
      { front: 'apple', back: 'แอปเปิล' },
      { front: 'banana', back: 'กล้วย' },
    ])
    expect(skipped).toEqual(['cherry'])
  })
})

describe('normalizeOcrText', () => {
  it('removes spaces Tesseract puts between Thai characters', () => {
    expect(normalizeOcrText('ไม โท คอน เด รีย – สร้าง พลังงาน ATP')).toBe('ไมโทคอนเดรีย – สร้างพลังงาน ATP')
  })

  it('collapses repeated blank lines', () => {
    expect(normalizeOcrText('a\n\n\n\nb\n')).toBe('a\n\nb')
  })
})

describe('real Tesseract output', () => {
  it('turns a scanned biology sheet into cards and keeps the heading aside', () => {
    const ocrText =
      'ออร์แกเนลล์ในเซลล์\n\nไมโทคอนเดรีย - สร้างพลังงาน ATP\nไรโบโซม - สังเคราะห์โปรตีน\n\nคลอโรพลาสต์ - สังเคราะห์ด้วยแสง\n'
    const { cards, skipped } = splitLinesIntoCards(normalizeOcrText(ocrText), 'separator')
    expect(cards).toHaveLength(3)
    expect(cards[0]).toEqual({ front: 'ไมโทคอนเดรีย', back: 'สร้างพลังงาน ATP' })
    expect(skipped).toEqual(['ออร์แกเนลล์ในเซลล์'])
  })
})

describe('normalizeOcrText clean-up', () => {
  it('repairs Thai marks and drops lines that are only noise', () => {
    expect(normalizeOcrText('-\nท\u0E4D\u0E32งาน\nน\u0E49\u0E49\u0E32')).toBe('ท\u0E33งาน\nน\u0E49\u0E33')
  })
})

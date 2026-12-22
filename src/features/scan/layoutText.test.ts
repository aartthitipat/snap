import { textFromLayout, type LayoutLine } from './layoutText'

function line(y: number, ...words: [text: string, x: number, width: number][]): LayoutLine {
  return {
    words: words.map(([text, x, width]) => ({ text, bbox: { x0: x, y0: y, x1: x + width, y1: y + 20 } })),
  }
}

describe('textFromLayout', () => {
  it('joins a table that OCR read as one column after the other', () => {
    expect(
      textFromLayout([
        line(0, ['คำศัพท์บทที่', 0, 90], ['4', 95, 10]),
        line(60, ['apple', 0, 50]),
        line(100, ['dragon', 0, 60], ['fruit', 66, 40]),
        line(140, ['mango', 0, 60]),
        line(60, ['แอปเปิล', 300, 60]),
        line(101, ['แก้วมังกร', 300, 80]),
        line(139, ['มะม่วง', 300, 50]),
      ]),
    ).toBe('คำศัพท์บทที่ 4\n\napple\tแอปเปิล\ndragon fruit\tแก้วมังกร\nmango\tมะม่วง')
  })

  it('splits a wide gap inside one line, drops row numbers and joins wrapped cells', () => {
    expect(
      textFromLayout([
        line(0, ['1.', 0, 12], ['ออสโมซิส', 80, 80], ['การแพร่ของน้ำ', 300, 120]),
        line(24, ['ผ่านเยื่อเลือกผ่าน', 300, 120]),
        line(60, ['2.', 0, 12], ['การแพร่', 80, 70], ['สารเคลื่อนที่', 300, 120]),
        line(100, ['3.', 0, 12], ['ไรโบโซม', 80, 70], ['สร้างโปรตีน', 300, 120]),
      ]),
    ).toBe('ออสโมซิส\tการแพร่ของน้ำผ่านเยื่อเลือกผ่าน\nการแพร่\tสารเคลื่อนที่\nไรโบโซม\tสร้างโปรตีน')
  })

  it('leaves normal text and two columns of finished cards alone', () => {
    expect(
      textFromLayout([line(0, ['hello', 0, 50], ['world', 56, 50]), line(30, ['again', 0, 50])]),
    ).toBeNull()
    expect(
      textFromLayout([
        line(0, ['a', 0, 10], ['-', 16, 5], ['ก', 26, 10], ['c', 300, 10], ['-', 316, 5], ['ค', 326, 10]),
        line(30, ['b', 0, 10], ['-', 16, 5], ['ข', 26, 10], ['d', 300, 10], ['-', 316, 5], ['ง', 326, 10]),
      ]),
    ).toBeNull()
    expect(textFromLayout([])).toBeNull()
  })
})

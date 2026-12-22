import { looksLikeQuestion } from './detectSides'
import { splitLinesIntoCards } from './splitCards'

const auto = (text: string) => splitLinesIntoCards(text, 'auto')
const fronts = (text: string) => auto(text).cards.map((card) => card.front)

describe('automatic front and back', () => {
  it('keeps the term in front when it comes first', () => {
    const { cards, summary, skipped } = auto(
      'ออร์แกเนลล์ในเซลล์\n\nไมโทคอนเดรีย - สร้างพลังงาน ATP\nไรโบโซม - สังเคราะห์โปรตีน\n\nคลอโรพลาสต์ - สังเคราะห์ด้วยแสง',
    )
    expect(cards.map((card) => card.front)).toEqual(['ไมโทคอนเดรีย', 'ไรโบโซม', 'คลอโรพลาสต์'])
    expect(skipped).toEqual(['ออร์แกเนลล์ในเซลล์'])
    expect(summary?.flipped).toBe(0)
  })

  it('flips the deck when the long description comes first', () => {
    const { cards, summary } = auto(
      'สร้างพลังงาน ATP ให้กับเซลล์ - ไมโทคอนเดรีย\nสังเคราะห์โปรตีนจาก mRNA - ไรโบโซม\nเก็บสารพันธุกรรมของเซลล์ - นิวเคลียส',
    )
    expect(cards[0]).toEqual({ front: 'ไมโทคอนเดรีย', back: 'สร้างพลังงาน ATP ให้กับเซลล์' })
    expect(summary?.flipped).toBe(3)
  })

  it('splits vocabulary lists without any separator', () => {
    const { cards } = auto('apple แอปเปิล\nbanana กล้วย\ndragon fruit แก้วมังกร\nmango มะม่วง')
    expect(cards).toEqual([
      { front: 'apple', back: 'แอปเปิล' },
      { front: 'banana', back: 'กล้วย' },
      { front: 'dragon fruit', back: 'แก้วมังกร' },
      { front: 'mango', back: 'มะม่วง' },
    ])
  })

  it('puts the English word in front when Thai comes first', () => {
    expect(fronts('แอปเปิล = apple\nกล้วย = banana\nมะม่วง = mango')).toEqual(['apple', 'banana', 'mango'])
  })

  it('keeps one language in front when a list mixes the order', () => {
    expect(fronts('environment\tสิ่งแวดล้อม\nมลพิษ = pollution\nenergy พลังงาน\nforest ป่าไม้')).toEqual([
      'environment',
      'pollution',
      'energy',
      'forest',
    ])
  })

  it('does not split Thai sentences that end with an abbreviation', () => {
    const { cards } = auto('ไมโทคอนเดรีย\nสร้างพลังงาน ATP\nนิวเคลียส\nเก็บสารพันธุกรรม DNA')
    expect(cards).toMatchObject([
      { front: 'ไมโทคอนเดรีย', back: 'สร้างพลังงาน ATP' },
      { front: 'นิวเคลียส', back: 'เก็บสารพันธุกรรม DNA' },
    ])
  })

  it('understands definition words in both directions', () => {
    const { cards } = auto(
      'ออสโมซิส คือ การแพร่ของน้ำผ่านเยื่อเลือกผ่าน\nสารสีเขียวในใบพืช เรียกว่า คลอโรฟิลล์\nนิเวศวิทยาหมายถึงการศึกษาความสัมพันธ์ของสิ่งมีชีวิต',
    )
    expect(cards).toEqual([
      { front: 'ออสโมซิส', back: 'การแพร่ของน้ำผ่านเยื่อเลือกผ่าน' },
      { front: 'คลอโรฟิลล์', back: 'สารสีเขียวในใบพืช' },
      { front: 'นิเวศวิทยา', back: 'การศึกษาความสัมพันธ์ของสิ่งมีชีวิต' },
    ])
  })

  it('reads labelled questions and answers, including wrapped answers', () => {
    const { cards, summary } = auto(
      'ถาม: ไมโทคอนเดรียทำหน้าที่อะไร\nตอบ: สร้างพลังงาน\nให้กับเซลล์\nถาม: DNA อยู่ที่ไหน\nตอบ: นิวเคลียส',
    )
    expect(cards).toEqual([
      { front: 'ไมโทคอนเดรียทำหน้าที่อะไร', back: 'สร้างพลังงานให้กับเซลล์' },
      { front: 'DNA อยู่ที่ไหน', back: 'นิวเคลียส' },
    ])
    expect(summary?.front).toBe('คำถาม')
  })

  it('handles numbered questions where only the answer is labelled', () => {
    expect(auto('แบบฝึกหัด\n\n1. เมืองหลวงของไทยคืออะไร\nตอบ กรุงเทพฯ\n2. 2+2 เท่ากับเท่าไร\nตอบ 4').cards).toEqual([
      { front: 'เมืองหลวงของไทยคืออะไร', back: 'กรุงเทพฯ' },
      { front: '2+2 เท่ากับเท่าไร', back: '4' },
    ])
  })

  it('always keeps a question in front even if the rest of the deck is the other way', () => {
    expect(fronts('กรุงเทพฯ - เมืองหลวงของไทยคืออะไร\nปารีส - เมืองหลวงของฝรั่งเศสคืออะไร')).toEqual([
      'เมืองหลวงของไทยคืออะไร',
      'เมืองหลวงของฝรั่งเศสคืออะไร',
    ])
  })

  it('pairs alternating lines when each line is a different language', () => {
    expect(auto('แอปเปิล\napple\nกล้วย\nbanana').cards).toEqual([
      { front: 'apple', back: 'แอปเปิล' },
      { front: 'banana', back: 'กล้วย' },
    ])
  })

  it('treats each paragraph as a card', () => {
    const { cards } = auto(
      'ภาพรวม\n\nออสโมซิส\nการแพร่ของน้ำ\nผ่านเยื่อเลือกผ่าน\n\nการแพร่\nการเคลื่อนที่ของสารจากเข้มข้นมากไปน้อย',
    )
    expect(cards[0]).toEqual({ front: 'ออสโมซิส', back: 'การแพร่ของน้ำผ่านเยื่อเลือกผ่าน' })
    expect(cards).toHaveLength(2)
  })

  it('joins a definition that wrapped onto the next line', () => {
    const { cards } = auto('ไมโทคอนเดรีย – ออร์แกเนลล์ที่สร้างพลังงานให้กับ\nเซลล์ในรูปของ ATP\nไรโบโซม – สังเคราะห์โปรตีน')
    expect(cards).toHaveLength(2)
    expect(cards[0]?.back).toBe('ออร์แกเนลล์ที่สร้างพลังงานให้กับเซลล์ในรูปของ ATP')
  })

  it('reads two-column rows and does not break times', () => {
    expect(auto('ออกเดินทาง\t10:30 น.\nถึงที่หมาย\t12:45 น.').cards).toEqual([
      { front: 'ออกเดินทาง', back: '10:30 น.' },
      { front: 'ถึงที่หมาย', back: '12:45 น.' },
    ])
  })

  it('marks cards as unsure when there is no clear pattern', () => {
    const { cards, summary } = auto('ฝนตกหนักมาก\nแดดออกแรงดี\nลมพัดเย็นสบาย\nหมอกลงหนาจัด')
    expect(summary?.isGuess).toBe(true)
    expect(cards.every((card) => card.unsure)).toBe(true)
  })

  it('returns nothing for empty text', () => {
    expect(auto('  \n ')).toEqual({ cards: [], skipped: [], summary: null })
  })
})

describe('looksLikeQuestion', () => {
  it('recognises Thai and English questions', () => {
    for (const text of ['น้ำเดือดที่กี่องศา', 'What is photosynthesis', 'ใครเป็นคนแต่ง?', 'พืชหายใจอย่างไร']) {
      expect(looksLikeQuestion(text)).toBe(true)
    }
    for (const text of ['สังเคราะห์โปรตีน', 'apple', 'การแพร่ของน้ำ']) expect(looksLikeQuestion(text)).toBe(false)
  })
})

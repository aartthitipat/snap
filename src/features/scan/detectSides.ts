import type { DraftCard, SplitSummary } from './splitCards'
import { cleanLine, joinText, SEPARATOR } from './textTools'

type Line = { text: string; blankBefore: boolean; isListItem: boolean }

type Pair = { left: string; right: string; termSide?: 'left' | 'right' }

type Found = { pairs: Pair[]; skipped: string[]; layout: string; isGuess?: boolean }

const THAI = /[\u0E00-\u0E7F]/
const THAI_ALL = /[\u0E01-\u0E2E]/g
const LATIN_ALL = /[A-Za-z]/g
const LIST_ITEM = /^\s*(?:[-•*·▪●○]|\d{1,3}[.)])\s+/
const QUESTION_LABEL =
  /^(?:(?:ถาม|คำถาม|โจทย์|question)(?:ที่)?\s*(?:ข้อ)?\s*\d*\s*(?:[:.)–-]\s*|\s+)|q\s*\d*\s*:\s*)/i
const ANSWER_LABEL = /^(?:(?:ตอบ|คำตอบ|เฉลย|answer|ans)(?:ที่)?\s*\d*\s*(?:[:.)–=-]\s*|\s+)|a\s*\d*\s*:\s*)/i
const THAI_QUESTION =
  /(?:อะไร|ทำไม|อย่างไร|ยังไง|เพราะเหตุใด|ใคร|เมื่อใด|เมื่อไร|เมื่อไหร่|ที่ไหน|เท่าไร|เท่าไหร่|เท่าใด|ใด|ไหน|กี่[\u0E00-\u0E7F]{0,12}|หรือไม่|บ้าง)\s*\??$/
const LATIN_QUESTION =
  /^(?:what|why|how|who|whom|when|where|which|is|are|do|does|did|can)\b.*\b\w+\b.*\b\w+\b/i
const HEADING = /^(?:บทที่|หน่วยที่|ตอนที่|เรื่อง|สรุป|(?:chapter|unit|lesson|part)\b)/i
const TERM_FIRST = /^(.{2,60}?)\s*(?:คือ|หมายถึง|แปลว่า)\s*(.{2,})$/
const TERM_LAST = /^(.{4,}?)\s*(?:เรียกว่า|มีชื่อว่า)\s*(.{2,60})$/
const LATIN_DEFINITION = /^((?:\S+\s+){0,4}\S+)\s+(?:is|are|means|refers to)\s+(.{3,})$/i
const LATIN_THEN_THAI = /^([A-Za-z][^\u0E00-\u0E7F]{0,60}?)\s+([\u0E00-\u0E7F(].*)$/
const THAI_THEN_LATIN = /^([\u0E00-\u0E7F][^A-Za-z]{0,60}?)\s+\(?([A-Za-z][A-Za-z '\-/]{1,60})\)?$/
const DEFINITION_START = /^(?:คือ|หมายถึง|เป็น|ทำหน้าที่|ใช้|ช่วย|กระบวนการ|สารที่|ส่วนที่|สิ่งที่|ผู้ที่|การที่|ที่)/
const LEADING_DEFINER = /^(?:คือ|หมายถึง|แปลว่า)\s*(?=\S{2,})/

export function looksLikeQuestion(text: string) {
  const value = text.trim()
  if (value.endsWith('?')) return true
  if (THAI.test(value)) return THAI_QUESTION.test(value)
  return LATIN_QUESTION.test(value) && !/[.!]$/.test(value)
}

function mainScript(text: string) {
  const thai = text.match(THAI_ALL)?.length ?? 0
  const latin = text.match(LATIN_ALL)?.length ?? 0
  if (thai === latin) return 'mixed'
  return thai > latin ? 'thai' : 'latin'
}

function toLines(text: string) {
  const lines: Line[] = []
  let blankBefore = false
  for (const raw of text.split(/\r?\n/)) {
    const cleaned = cleanLine(raw)
    if (!cleaned) {
      blankBefore = true
      continue
    }
    lines.push({ text: cleaned, blankBefore, isListItem: LIST_ITEM.test(raw) })
    blankBefore = false
  }
  return lines
}

function splitAtSeparator(text: string): Pair | null {
  const match = SEPARATOR.exec(text)
  if (!match || match.index === 0) return null
  const left = text.slice(0, match.index).trim()
  const right = text.slice(match.index + match[0].length).trim()
  return left && right ? { left, right } : null
}

function splitAtDefinition(text: string): Pair | null {
  if (looksLikeQuestion(text)) return null
  const last = TERM_LAST.exec(text)
  if (last?.[1] && last[2]) return { left: last[1], right: last[2], termSide: 'right' }
  const first = TERM_FIRST.exec(text) ?? (THAI.test(text) ? null : LATIN_DEFINITION.exec(text))
  if (first?.[1] && first[2]) return { left: first[1], right: first[2], termSide: 'left' }
  return null
}

function splitAfterQuestion(text: string): Pair | null {
  const match = /^(.{4,}?\?)\s*(\S.*)$/.exec(text)
  return match?.[1] && match[2] ? { left: match[1], right: match[2] } : null
}

function splitAtScript(text: string): Pair | null {
  const latinFirst = LATIN_THEN_THAI.exec(text)
  if (latinFirst?.[1] && latinFirst[2] && THAI.test(latinFirst[2])) {
    return { left: latinFirst[1].trim(), right: latinFirst[2].trim() }
  }
  const thaiFirst = THAI_THEN_LATIN.exec(text)
  if (thaiFirst?.[1] && thaiFirst[2] && /[a-z]{2}/.test(thaiFirst[2])) {
    return { left: thaiFirst[1].trim(), right: thaiFirst[2].trim() }
  }
  return null
}

function findLabelled(lines: Line[]): Found | null {
  if (!lines.some((line) => ANSWER_LABEL.test(line.text))) return null
  const pairs: Pair[] = []
  const skipped: string[] = []
  let question: string[] = []
  let answer: string[] | null = null

  const finish = () => {
    if (answer && question.length > 0) {
      pairs.push({ left: joinText(question), right: joinText(answer), termSide: 'left' })
    } else {
      skipped.push(...question, ...(answer ?? []))
    }
    question = []
    answer = null
  }

  for (const [index, line] of lines.entries()) {
    const next = lines[index + 1]
    if (ANSWER_LABEL.test(line.text)) {
      if (answer) finish()
      answer = [line.text.replace(ANSWER_LABEL, '')].filter(Boolean)
    } else if (QUESTION_LABEL.test(line.text)) {
      finish()
      question = [line.text.replace(QUESTION_LABEL, '')]
    } else if (answer) {
      const startsNext =
        line.blankBefore || line.isListItem || (next !== undefined && ANSWER_LABEL.test(next.text))
      if (startsNext) {
        finish()
        question = [line.text]
      } else {
        answer.push(line.text)
      }
    } else {
      if (question.length > 0 && (line.blankBefore || line.isListItem)) finish()
      question.push(line.text)
    }
  }
  finish()
  return pairs.length > 0 ? { pairs, skipped, layout: 'พบคำว่า ถาม / ตอบ' } : null
}

function findInline(lines: Line[]): Found | null {
  const longest = Math.max(...lines.map((line) => line.text.length))
  let usedSeparator = 0
  let usedDefinition = 0
  let usedTab = 0

  const direct = lines.map((line) => {
    const bySeparator = splitAtSeparator(line.text)
    if (bySeparator) {
      if (line.text.includes('\t')) usedTab += 1
      else usedSeparator += 1
      return bySeparator
    }
    const byDefinition = splitAtDefinition(line.text) ?? splitAfterQuestion(line.text)
    if (byDefinition) usedDefinition += 1
    return byDefinition
  })

  const open = lines.filter((_, index) => !direct[index])
  const byScript = open.map((line) => splitAtScript(line.text)).filter(Boolean).length
  const useScript = byScript >= 2 && byScript >= open.length * 0.6
  const pairs: Pair[] = []
  const skipped: string[] = []
  let matched = 0

  for (const [index, line] of lines.entries()) {
    const pair = direct[index] ?? (useScript ? splitAtScript(line.text) : null)
    if (pair) {
      pairs.push({ ...pair })
      matched += 1
      continue
    }
    const before = lines[index - 1]
    const lastPair = pairs.at(-1)
    const isWrapped =
      before !== undefined &&
      lastPair !== undefined &&
      skipped.at(-1) !== before.text &&
      !line.blankBefore &&
      !line.isListItem &&
      !HEADING.test(line.text) &&
      before.text.length >= 25 &&
      before.text.length >= longest * 0.7
    if (isWrapped) {
      lastPair.right = joinText([lastPair.right, line.text])
      matched += 1
    } else {
      skipped.push(line.text)
    }
  }

  if (pairs.length === 0 || matched < lines.length * 0.4) return null
  const most = Math.max(usedSeparator, usedDefinition, usedTab, useScript ? byScript : 0)
  const layout =
    most === usedTab
      ? 'ตาราง 2 คอลัมน์'
      : most === usedSeparator
        ? 'มีเครื่องหมายคั่นในบรรทัด'
        : most === usedDefinition
          ? 'มีคำว่า คือ / หมายถึง / เรียกว่า'
          : 'สองภาษาในบรรทัดเดียวกัน'
  return { pairs, skipped, layout }
}

function toBlocks(lines: Line[]) {
  const blocks: string[][] = []
  for (const line of lines) {
    const current = blocks.at(-1)
    if (!current || line.blankBefore) blocks.push([line.text])
    else current.push(line.text)
  }
  return blocks
}

function pairUp(texts: string[]) {
  const pairs: Pair[] = []
  for (let index = 0; index + 1 < texts.length; index += 2) {
    pairs.push({ left: texts[index] ?? '', right: texts[index + 1] ?? '' })
  }
  return pairs
}

function findAcrossLines(lines: Line[]): Found | null {
  const skipped: string[] = []
  let blocks = toBlocks(lines)
  if (blocks.length > 1 && blocks[0]?.length === 1 && !looksLikeQuestion(blocks[0][0] ?? '')) {
    const rest = lines.length - 1
    const restIsBlocks = blocks.slice(1).every((block) => block.length >= 2)
    if (rest % 2 === 0 || restIsBlocks) {
      skipped.push(blocks[0][0] ?? '')
      blocks = blocks.slice(1)
    }
  }

  if (blocks.length >= 2 && blocks.every((block) => block.length >= 2)) {
    const isPlainPairs = blocks.every((block) => block.length === 2)
    const oneCardPerBlock = isPlainPairs || blocks.some((block) => block.length % 2 === 1)
    if (oneCardPerBlock) {
      return {
        pairs: blocks.map((block) => ({ left: block[0] ?? '', right: joinText(block.slice(1)) })),
        skipped,
        layout: 'แต่ละย่อหน้าเป็น 1 การ์ด',
      }
    }
  }

  const texts = blocks.flat()
  const pairs = pairUp(texts)
  if (pairs.length === 0) return null
  if (texts.length % 2 === 1) skipped.push(texts.at(-1) ?? '')
  const share = (test: (pair: Pair) => boolean) => pairs.filter(test).length / pairs.length
  const scriptsDiffer = share(({ left, right }) => mainScript(left) !== mainScript(right))
  const questions = share(({ left, right }) => looksLikeQuestion(left) !== looksLikeQuestion(right))
  const leftShorter = share(({ left, right }) => left.length * 1.5 <= right.length)
  const rightShorter = share(({ left, right }) => right.length * 1.5 <= left.length)
  const isClear = Math.max(scriptsDiffer, questions, leftShorter, rightShorter) >= 0.7
  return { pairs, skipped, layout: 'สลับบรรทัดเป็นคู่', isGuess: !isClear }
}

type Votes = { question: number; script: number; definition: number; length: number }

function lengthVote(ratio: number) {
  if (ratio >= 3) return 2
  if (ratio >= 1.3) return 1
  if (ratio <= 1 / 3) return -2
  if (ratio <= 1 / 1.3) return -1
  return 0
}

function vote({ left, right }: Pair): Votes {
  const ratio = right.length / Math.max(left.length, 1)
  const leftScript = mainScript(left)
  const rightScript = mainScript(right)
  return {
    question: (looksLikeQuestion(left) ? 4 : 0) - (looksLikeQuestion(right) ? 4 : 0),
    script:
      leftScript === 'latin' && rightScript === 'thai'
        ? 1.5
        : leftScript === 'thai' && rightScript === 'latin'
          ? -1.5
          : 0,
    definition: (DEFINITION_START.test(right) ? 1 : 0) - (DEFINITION_START.test(left) ? 1 : 0),
    length: lengthVote(ratio),
  }
}

const POSITION_BIAS = 0.3

const frontNames: Record<keyof Votes | 'term', string> = {
  question: 'คำถาม',
  script: 'คำภาษาอังกฤษ',
  definition: 'คำศัพท์',
  length: 'ข้อความที่สั้นกว่า',
  term: 'คำศัพท์',
}

function orient({ pairs, skipped, layout, isGuess = false }: Found): {
  cards: DraftCard[]
  skipped: string[]
  summary: SplitSummary
} {
  const votes = pairs.map(vote)
  const totals: Votes = { question: 0, script: 0, definition: 0, length: 0 }
  let locked = 0
  for (const [index, pair] of pairs.entries()) {
    if (pair.termSide) {
      locked += 1
      continue
    }
    const item = votes[index]
    if (!item) continue
    for (const key of Object.keys(totals) as (keyof Votes)[]) totals[key] += item[key]
  }
  const sum = totals.question + totals.script + totals.definition + totals.length
  const deckIsLeft = sum + POSITION_BIAS * pairs.length >= 0

  const isBilingual =
    totals.question === 0 && votes.filter((item) => item.script !== 0).length >= pairs.length * 0.6

  let flipped = 0
  const cards = pairs.map((pair, index) => {
    const item = votes[index] ?? totals
    const score = item.question + item.script + item.definition + item.length
    let isLeft = deckIsLeft
    let isUnsure = isGuess
    if (pair.termSide) isLeft = pair.termSide === 'left'
    else if (item.question !== 0) isLeft = item.question > 0
    else if (isBilingual && item.script !== 0 && score !== 0) isLeft = score > 0
    else if (Math.abs(score) >= 2 && score > 0 !== deckIsLeft) isUnsure = true
    if (!isLeft) flipped += 1
    const back = isLeft ? pair.right : pair.left
    const card: DraftCard = {
      front: isLeft ? pair.left : pair.right,
      back: back.replace(LEADING_DEFINER, ''),
    }
    if (isUnsure) card.unsure = true
    return card
  })

  const strongest = (Object.entries(totals) as [keyof Votes, number][])
    .filter(([, value]) => value !== 0 && value > 0 === deckIsLeft)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]
  const front = locked * 2 >= pairs.length ? 'term' : strongest?.[0]
  const isLabelled = layout.startsWith('พบคำว่า ถาม')
  return {
    cards,
    skipped,
    summary: {
      layout,
      front: isLabelled ? 'คำถาม' : front ? frontNames[front] : 'ข้อความที่มาก่อน',
      flipped,
      isGuess,
    },
  }
}

export function detectCards(text: string) {
  const lines = toLines(text)
  if (lines.length === 0) return null
  const found = findLabelled(lines) ?? findInline(lines) ?? findAcrossLines(lines)
  return found ? orient(found) : null
}

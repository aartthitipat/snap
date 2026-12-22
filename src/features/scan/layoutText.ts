import { normalizeOcrText, SEPARATOR } from './textTools'

export type Box = { x0: number; y0: number; x1: number; y1: number }
export type LayoutWord = { text: string; bbox: Box }
export type LayoutLine = { words: LayoutWord[] }

type Segment = { text: string; box: Box }

const COLUMN_GAP = 2
const LONG_TEXT = 45

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? 0
}

function mergeBox(a: Box, b: Box): Box {
  return {
    x0: Math.min(a.x0, b.x0),
    y0: Math.min(a.y0, b.y0),
    x1: Math.max(a.x1, b.x1),
    y1: Math.max(a.y1, b.y1),
  }
}

const height = (box: Box) => box.y1 - box.y0
const middle = (box: Box) => (box.y0 + box.y1) / 2

function toSegments(line: LayoutLine, gap: number) {
  const segments: Segment[] = []
  const words = line.words.filter((word) => word.text.trim() !== '').sort((a, b) => a.bbox.x0 - b.bbox.x0)
  for (const word of words) {
    if (/^[|｜¦]+$/.test(word.text.trim())) continue
    const last = segments.at(-1)
    if (last && word.bbox.x0 - last.box.x1 < gap) {
      last.text += ` ${word.text}`
      last.box = mergeBox(last.box, word.bbox)
    } else {
      segments.push({ text: word.text, box: { ...word.bbox } })
    }
  }
  return segments
}

function toRows(segments: Segment[], lineHeight: number) {
  const rows: Segment[][] = []
  for (const segment of [...segments].sort((a, b) => middle(a.box) - middle(b.box))) {
    const row = rows.at(-1)
    const anchor = row?.[0]
    if (row && anchor && Math.abs(middle(anchor.box) - middle(segment.box)) < lineHeight * 0.55) {
      row.push(segment)
    } else {
      rows.push([segment])
    }
  }
  return rows.map((row) => row.sort((a, b) => a.box.x0 - b.box.x0))
}

function dropNumberColumn(row: Segment[]) {
  const first = row[0]
  return row.length > 2 && first && /^\(?\d{1,3}[.)]?$/.test(first.text.trim()) ? row.slice(1) : row
}

export function textFromLayout(lines: LayoutLine[]) {
  const words = lines.flatMap((line) => line.words).filter((word) => word.text.trim() !== '')
  if (words.length === 0) return null
  const lineHeight = median(words.map((word) => height(word.bbox)))
  if (lineHeight <= 0) return null

  const segments = lines.flatMap((line) => toSegments(line, lineHeight * COLUMN_GAP))
  const rows = toRows(segments, lineHeight).map(dropNumberColumn)
  const wide = rows.filter((row) => row.length >= 2)
  if (wide.length < 2 || wide.length < rows.length * 0.5) return null

  const lefts = wide.map((row) => normalizeOcrText(row[0]?.text ?? ''))
  const rights = wide.map((row) => normalizeOcrText(row.at(-1)?.text ?? ''))
  const hasOwnSeparator = lefts.filter((text) => SEPARATOR.test(text)).length >= wide.length * 0.5
  const isProse =
    median(lefts.map((t) => t.length)) > LONG_TEXT && median(rights.map((t) => t.length)) > LONG_TEXT
  if (hasOwnSeparator || isProse) return null

  const rightStart = median(wide.map((row) => row[1]?.box.x0 ?? 0))
  const output: string[] = []
  let previousBottom: number | null = null
  let previousWasWide = false

  for (const row of rows) {
    const box = row.map((segment) => segment.box).reduce(mergeBox)
    const gap = previousBottom === null ? 0 : box.y0 - previousBottom
    const [first, ...rest] = row
    if (!first) continue
    if (rest.length > 0) {
      output.push(`${first.text}\t${rest.map((segment) => segment.text).join(' ')}`)
      previousWasWide = true
    } else if (
      previousWasWide &&
      gap < lineHeight * 1.5 &&
      Math.abs(first.box.x0 - rightStart) < lineHeight * 1.5
    ) {
      output[output.length - 1] += ` ${first.text}`
    } else {
      if (output.length > 0) output.push('')
      output.push(first.text, '')
      previousWasWide = false
    }
    previousBottom = box.y1
  }
  return normalizeOcrText(output.join('\n'))
}

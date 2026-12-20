export type SplitMode = 'separator' | 'pairs'

export type DraftCard = {
  front: string
  back: string
}

export const MAX_CARD_TEXT = 1000
export const MAX_CARDS_PER_SCAN = 500

const SEPARATOR = /\s*(?:[–—=:→]|\s-\s|\t)\s*/
const LIST_MARKER = /^\s*(?:[-•*·▪●○]|\d{1,3}[.)])\s+/

export function cleanLine(line: string) {
  return line.replace(LIST_MARKER, '').replace(/\s+/g, ' ').trim()
}

function clip(text: string) {
  return text.length > MAX_CARD_TEXT ? text.slice(0, MAX_CARD_TEXT) : text
}

export function splitLinesIntoCards(text: string, mode: SplitMode) {
  const lines = text.split(/\r?\n/).map(cleanLine).filter(Boolean)
  const cards: DraftCard[] = []
  const skipped: string[] = []

  if (mode === 'pairs') {
    for (let index = 0; index < lines.length; index += 2) {
      const front = lines[index]
      const back = lines[index + 1]
      if (front && back) cards.push({ front: clip(front), back: clip(back) })
      else if (front) skipped.push(front)
    }
  } else {
    for (const line of lines) {
      const match = SEPARATOR.exec(line)
      if (!match || match.index === 0) {
        skipped.push(line)
        continue
      }
      const front = line.slice(0, match.index).trim()
      const back = line.slice(match.index + match[0].length).trim()
      if (front && back) cards.push({ front: clip(front), back: clip(back) })
      else skipped.push(line)
    }
  }

  return { cards: cards.slice(0, MAX_CARDS_PER_SCAN), skipped }
}

const THAI_CHAR = '\u0E00-\u0E7F'
const SPACE_BETWEEN_THAI = new RegExp(`([${THAI_CHAR}]) (?=[${THAI_CHAR}])`, 'g')

export function normalizeOcrText(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(SPACE_BETWEEN_THAI, '$1')
        .replace(/[ \t]+/g, ' ')
        .trim(),
    )
    .filter((line, index, all) => line !== '' || (index > 0 && all[index - 1] !== ''))
    .join('\n')
    .trim()
}

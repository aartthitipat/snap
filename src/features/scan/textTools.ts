const THAI_CHAR = '\u0E00-\u0E7F'

export const SEPARATOR = new RegExp(
  `\\s*(?:[–—=→|]|:(?!\\d)|(?<!\\d):|\\s-\\s|\\s-(?=[${THAI_CHAR}])|(?<=[${THAI_CHAR}])-\\s|\\t)\\s*`,
)
const SPACE_BETWEEN_THAI = new RegExp(`([${THAI_CHAR}]) (?=[${THAI_CHAR}])`, 'g')
const LIST_MARKER = /^\s*(?:[-•*·▪●○]|\d{1,3}[.)])\s+/

const HAS_CONTENT = /[\p{L}\p{N}]/u

function fixThaiMarks(text: string) {
  return text
    .replace(/([\u0E48-\u0E4B])\1\u0E32/g, '$1\u0E33')
    .replace(/([\u0E31\u0E34-\u0E3A\u0E47-\u0E4E])\1+/g, '$1')
    .replace(/\u0E4D([\u0E48-\u0E4B]?)\u0E32/g, '$1\u0E33')
    .replace(/([\u0E48-\u0E4B])\u0E4D\u0E32/g, '$1\u0E33')
}

export function cleanLine(line: string) {
  return line
    .replace(LIST_MARKER, '')
    .replace(/[^\S\t]+/g, ' ')
    .trim()
}

export function joinText(parts: string[]) {
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ')
    .replace(SPACE_BETWEEN_THAI, '$1')
}

export function normalizeOcrText(text: string) {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim() === '' || HAS_CONTENT.test(line))
    .map((line) =>
      fixThaiMarks(line.replace(SPACE_BETWEEN_THAI, '$1'))
        .replace(/ *\t[ \t]*/g, '\t')
        .replace(/ +/g, ' ')
        .trim(),
    )
    .filter((line, index, all) => line !== '' || (index > 0 && all[index - 1] !== ''))
    .join('\n')
    .trim()
}

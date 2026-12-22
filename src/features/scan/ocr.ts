import { createWorker, type Worker } from 'tesseract.js'
import { textFromLayout, type LayoutLine, type LayoutWord } from './layoutText'
import { normalizeOcrText } from './textTools'

const LOW_CONFIDENCE = 60
const ASSET_ROOT = '/tesseract'

export type OcrProgress = {
  stage: string
  ratio: number
}

export type OcrResult = {
  text: string
  confidence: number
  unclearWords: string[]
}

let workerPromise: Promise<Worker> | null = null
let progressListener: ((progress: OcrProgress) => void) | null = null

function stageLabel(status: string) {
  if (status.includes('loading')) return 'กำลังโหลดตัวอ่านข้อความ'
  if (status.includes('initializ')) return 'กำลังเตรียมภาษาไทยและอังกฤษ'
  if (status.includes('recognizing')) return 'กำลังอ่านข้อความ'
  return 'กำลังเตรียม'
}

function getWorker() {
  workerPromise ??= createWorker(['tha', 'eng'], 1, {
    workerPath: `${ASSET_ROOT}/worker.min.js`,
    corePath: `${ASSET_ROOT}/core`,
    langPath: `${ASSET_ROOT}/lang`,
    workerBlobURL: false,
    gzip: true,
    logger: (message) => progressListener?.({ stage: stageLabel(message.status), ratio: message.progress }),
  }).catch((error: unknown) => {
    workerPromise = null
    throw error
  })
  return workerPromise
}

type RecognizedWord = LayoutWord & { confidence: number }

function collectLines(blocks: unknown): (LayoutLine & { words: RecognizedWord[] })[] {
  const lines: { words: RecognizedWord[] }[] = []
  for (const block of (blocks as { paragraphs?: unknown[] }[] | null) ?? []) {
    for (const paragraph of (block.paragraphs as { lines?: unknown[] }[] | undefined) ?? []) {
      for (const line of (paragraph.lines as { words?: RecognizedWord[] }[] | undefined) ?? []) {
        lines.push({ words: line.words ?? [] })
      }
    }
  }
  return lines
}

export async function recognizeImage(
  image: Blob,
  onProgress: (progress: OcrProgress) => void,
): Promise<OcrResult> {
  progressListener = onProgress
  try {
    const worker = await getWorker()
    const { data } = await worker.recognize(image, {}, { text: true, blocks: true })
    const lines = collectLines(data.blocks)
    const unclearWords = lines
      .flatMap((line) => line.words)
      .filter((word) => word.confidence < LOW_CONFIDENCE && word.text.trim().length > 1)
      .map((word) => normalizeOcrText(word.text))
    return {
      text: textFromLayout(lines) ?? normalizeOcrText(data.text),
      confidence: Math.round(data.confidence),
      unclearWords: Array.from(new Set(unclearWords)).slice(0, 12),
    }
  } finally {
    progressListener = null
  }
}

import { createWorker, type Worker } from 'tesseract.js'
import { normalizeOcrText } from './splitCards'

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

type RecognizedWord = { text: string; confidence: number }

function collectWords(blocks: unknown): RecognizedWord[] {
  const words: RecognizedWord[] = []
  for (const block of (blocks as { paragraphs?: unknown[] }[] | null) ?? []) {
    for (const paragraph of (block.paragraphs as { lines?: unknown[] }[] | undefined) ?? []) {
      for (const line of (paragraph.lines as { words?: RecognizedWord[] }[] | undefined) ?? []) {
        words.push(...(line.words ?? []))
      }
    }
  }
  return words
}

export async function recognizeImage(
  image: Blob,
  onProgress: (progress: OcrProgress) => void,
): Promise<OcrResult> {
  progressListener = onProgress
  try {
    const worker = await getWorker()
    const { data } = await worker.recognize(image, {}, { text: true, blocks: true })
    const unclearWords = collectWords(data.blocks)
      .filter((word) => word.confidence < LOW_CONFIDENCE && word.text.trim().length > 1)
      .map((word) => normalizeOcrText(word.text))
    return {
      text: normalizeOcrText(data.text),
      confidence: Math.round(data.confidence),
      unclearWords: Array.from(new Set(unclearWords)).slice(0, 12),
    }
  } finally {
    progressListener = null
  }
}

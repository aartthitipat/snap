export const MAX_IMAGE_SIDE = 2000
const OUTPUT_TYPE = 'image/webp'
const OUTPUT_QUALITY = 0.9

export function fitWithin(width: number, height: number, maxSide = MAX_IMAGE_SIDE) {
  const longest = Math.max(width, height)
  if (longest <= maxSide) return { width, height }
  const scale = maxSide / longest
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export class ImageDecodeError extends Error {
  constructor(fileName: string) {
    super(`${fileName}: เปิดรูปนี้ไม่ได้ ถ้าเป็นไฟล์ HEIC ให้แปลงเป็น JPG ก่อน`)
  }
}

export async function prepareImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new ImageDecodeError(file.name)
  }

  const size = fitWithin(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')
  if (!context) throw new ImageDecodeError(file.name)
  context.drawImage(bitmap, 0, 0, size.width, size.height)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, OUTPUT_TYPE, OUTPUT_QUALITY),
  )
  if (!blob) throw new ImageDecodeError(file.name)
  return blob
}

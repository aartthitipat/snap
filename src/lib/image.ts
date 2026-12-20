export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const MAX_IMAGES_PER_SCAN = 10
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

type FileLike = Pick<File, 'type' | 'size' | 'name'>

export function findImageProblem(file: FileLike): string | null {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return `${file.name}: รองรับเฉพาะ JPG, PNG และ WebP`
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `${file.name}: ไฟล์ใหญ่เกิน 10 MB`
  }
  return null
}

export function splitAcceptedImages(files: FileLike[]) {
  const problems: string[] = []
  const accepted: FileLike[] = []
  for (const file of files) {
    const problem = findImageProblem(file)
    if (problem) problems.push(problem)
    else accepted.push(file)
  }
  if (accepted.length > MAX_IMAGES_PER_SCAN) {
    problems.push(`เลือกได้ครั้งละไม่เกิน ${MAX_IMAGES_PER_SCAN} รูป`)
    accepted.length = MAX_IMAGES_PER_SCAN
  }
  return { accepted, problems }
}

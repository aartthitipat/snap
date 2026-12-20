import { MAX_IMAGE_BYTES, MAX_IMAGES_PER_SCAN, findImageProblem, splitAcceptedImages } from './image'

const photo = (name: string, type = 'image/jpeg', size = 1000) => ({ name, type, size })

describe('findImageProblem', () => {
  it('accepts a normal jpeg', () => {
    expect(findImageProblem(photo('note.jpg'))).toBeNull()
  })

  it('rejects files that are not images', () => {
    expect(findImageProblem(photo('virus.exe', 'application/x-msdownload'))).toContain('รองรับเฉพาะ')
  })

  it('rejects images larger than the limit', () => {
    expect(findImageProblem(photo('big.png', 'image/png', MAX_IMAGE_BYTES + 1))).toContain('10 MB')
  })
})

describe('splitAcceptedImages', () => {
  it('keeps at most the allowed number of images', () => {
    const files = Array.from({ length: MAX_IMAGES_PER_SCAN + 2 }, (_, i) => photo(`p${i}.jpg`))
    const { accepted, problems } = splitAcceptedImages(files)
    expect(accepted).toHaveLength(MAX_IMAGES_PER_SCAN)
    expect(problems).toHaveLength(1)
  })
})

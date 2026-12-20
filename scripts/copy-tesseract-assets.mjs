import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const target = join(process.cwd(), 'public', 'tesseract')

function packageDir(name) {
  return dirname(require.resolve(`${name}/package.json`))
}

function copyInto(folder, source, fileName) {
  const destinationFolder = join(target, folder)
  mkdirSync(destinationFolder, { recursive: true })
  copyFileSync(source, join(destinationFolder, fileName))
}

copyInto('', join(packageDir('tesseract.js'), 'dist', 'worker.min.js'), 'worker.min.js')

const coreDir = packageDir('tesseract.js-core')
readdirSync(coreDir)
  .filter((file) => /^tesseract-core.*lstm\.wasm(\.js)?$/.test(file))
  .forEach((file) => copyInto('core', join(coreDir, file), file))

for (const language of ['tha', 'eng']) {
  const source = join(
    packageDir(`@tesseract.js-data/${language}`),
    '4.0.0_best_int',
    `${language}.traineddata.gz`,
  )
  copyInto('lang', source, `${language}.traineddata.gz`)
}

console.log('คัดลอกไฟล์ Tesseract ไปที่ public/tesseract แล้ว')

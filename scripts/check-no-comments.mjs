import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { parseSync } from 'oxc-parser'

const ROOT = process.cwd()
const SKIPPED_DIRECTORIES = new Set(['node_modules', 'dist', '.git', 'coverage', '.husky'])
const GENERATED_PATHS = [join('public', 'tesseract')]
const SCRIPT_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])
const CSS_EXTENSIONS = new Set(['.css'])
const MARKUP_EXTENSIONS = new Set(['.html', '.svg'])
const SQL_EXTENSIONS = new Set(['.sql'])

function listFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    if (SKIPPED_DIRECTORIES.has(name)) return []
    const path = join(directory, name)
    if (GENERATED_PATHS.some((generated) => relative(ROOT, path) === generated)) return []
    return statSync(path).isDirectory() ? listFiles(path) : [path]
  })
}

function lineOf(text, offset) {
  return text.slice(0, offset).split('\n').length
}

function findScriptComments(path, text) {
  const { comments } = parseSync(path, text)
  return comments.map((comment) => lineOf(text, comment.start))
}

function findPatternComments(text, pattern) {
  return [...text.matchAll(pattern)].map((match) => lineOf(text, match.index ?? 0))
}

function findComments(path, text) {
  const extension = extname(path)
  if (SCRIPT_EXTENSIONS.has(extension)) return findScriptComments(path, text)
  if (CSS_EXTENSIONS.has(extension)) return findPatternComments(text, /\/\*/g)
  if (MARKUP_EXTENSIONS.has(extension)) return findPatternComments(text, /<!--/g)
  if (SQL_EXTENSIONS.has(extension)) return findPatternComments(text, /--|\/\*/g)
  return []
}

const requestedFiles = process.argv.slice(2)
const files =
  requestedFiles.length > 0 ? requestedFiles.map((file) => join(ROOT, relative(ROOT, file))) : listFiles(ROOT)

const findings = files.flatMap((path) =>
  findComments(path, readFileSync(path, 'utf8')).map((line) => `${relative(ROOT, path)}:${line}`),
)

if (findings.length > 0) {
  console.error(`พบ comment ${findings.length} จุด (โปรเจกต์นี้ไม่ใช้ comment):`)
  findings.forEach((finding) => console.error(`  ${finding}`))
  process.exit(1)
}

console.log('ไม่พบ comment')

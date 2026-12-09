import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, relative } from 'node:path'
import { publishedSnapshot } from '../../app/src/domain/publication/policy.ts'
import { reviewSchema } from '../../app/src/domain/schemas/review.ts'
import { reviewDigest } from '../../app/src/data/review-pin.ts'

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    assert(!entry.isSymbolicLink(), 'Unexpected linked build file')
    const p = join(dir, entry.name)
    return entry.isDirectory() ? files(p) : [p]
  })
}
const assets = files('dist').map((p) => relative('dist', p).replaceAll('\\', '/'))
const sha = (p: string) =>
  createHash('sha256')
    .update(readFileSync('dist/' + p))
    .digest('hex')
const release = 'review/content.json'
assert.equal(sha(release), reviewDigest)
const raw: unknown = JSON.parse(readFileSync('dist/' + release, 'utf8'))
const { assets: approved } = reviewSchema.parse(raw)
const app = [
  /^index\.html$/,
  /^assets\/index-[\w-]+\.js$/,
  /^assets\/index-[\w-]+\.css$/,
  /^assets\/pilot-[\w-]+\.json$/,
  /^assets\/golos-latin-[\w-]+\.woff2$/,
  /^assets\/golos-cyrillic-[\w-]+\.woff2$/,
  /^assets\/golos-OFL\.txt$/,
]
const content = new Set([release, ...Object.keys(approved).map((p) => 'review/' + p)])
assert.equal(assets.length, app.length + content.size)
for (const pattern of app) assert.equal(assets.filter((n) => pattern.test(n)).length, 1, pattern.source)
for (const [path, checksum] of Object.entries(approved))
  assert.equal(sha('review/' + path), checksum, path)
for (const path of assets) assert(content.has(path) || app.some((rule) => rule.test(path)), path)
assert(readFileSync('dist/index.html', 'utf8').includes('Content-Security-Policy'))
await publishedSnapshot(
  readFileSync('dist/' + assets.find((p) => p.startsWith('assets/pilot-')), 'utf8'),
)
const groups = Object.fromEntries(
  ['.js', '.css', '.woff2', '.webp', '.png', '.pdf', '.json', '.html', '.txt'].map((suffix) => [
    suffix,
    assets.filter((p) => p.endsWith(suffix)).reduce((total, p) => total + statSync('dist/' + p).size, 0),
  ]),
)
console.log(
  JSON.stringify(
    { files: assets.length, bytes: Object.values(groups).reduce((a, b) => a + b, 0), groups },
    null,
    2,
  ),
)

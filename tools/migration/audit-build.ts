import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { publishedSnapshot } from '../../app/src/domain/publication/policy.ts'
import { reviewSchema } from '../../app/src/domain/schemas/review.ts'
import { reviewDigest } from '../../app/src/data/review-pin.ts'
import { assertOfflineRelease, buildFiles, sha256 } from './build-offline.ts'

const photoGroups = JSON.parse(
  readFileSync('app/src/features/catalog/display-photos.json', 'utf8'),
) as Record<string, string[]>
const displayPhotos = Object.values(photoGroups).flat()
const assets = buildFiles('dist')
const sha = (p: string) => sha256(readFileSync('dist/' + p))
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
  ...displayPhotos.map((plu) => new RegExp('^categories/' + plu + '\\.webp$')),
  /^manifest\.webmanifest$/,
  /^sw\.js$/,
  /^offline-assets\.json$/,
  /^brand\/select-lockup\.svg$/,
  /^brand\/select-mark\.svg$/,
  /^icons\/select-icon-192\.png$/,
  /^icons\/select-icon-512\.png$/,
  /^icons\/select-maskable-512\.png$/,
  /^icons\/select-apple-touch\.png$/,
  /^icons\/select-favicon-32\.png$/,
]
const content = new Set([release, ...Object.keys(approved).map((p) => 'review/' + p)])
assert.equal(assets.length, app.length + content.size)
for (const pattern of app) assert.equal(assets.filter((n) => pattern.test(n)).length, 1, pattern.source)
for (const [path, checksum] of Object.entries(approved))
  assert.equal(sha('review/' + path), checksum, path)
for (const path of assets) assert(content.has(path) || app.some((rule) => rule.test(path)), path)
assert(readFileSync('dist/index.html', 'utf8').includes('Content-Security-Policy'))
const { version }: { version: string } = JSON.parse(readFileSync('package.json', 'utf8'))
const offline = assertOfflineRelease('dist', version)
const pngSignature = '89504e470d0a1a0a'
const iconSizes = {
  'select-icon-192': 192,
  'select-icon-512': 512,
  'select-maskable-512': 512,
  'select-apple-touch': 180,
  'select-favicon-32': 32,
}
for (const [file, size] of Object.entries(iconSizes)) {
  const bytes = readFileSync('dist/icons/' + file + '.png')
  assert.equal(bytes.subarray(0, 8).toString('hex'), pngSignature)
  assert.equal(bytes.readUInt32BE(16), size, file)
  assert.equal(bytes.readUInt32BE(20), size, file)
}
await publishedSnapshot(
  readFileSync('dist/' + assets.find((p) => p.startsWith('assets/pilot-')), 'utf8'),
)
const groups = Object.fromEntries(
  [
    '.js',
    '.css',
    '.woff2',
    '.webp',
    '.png',
    '.svg',
    '.pdf',
    '.json',
    '.html',
    '.txt',
    '.webmanifest',
  ].map((suffix) => [
    suffix,
    assets
      .filter((p) => p.endsWith(suffix))
      .reduce((total, p) => total + statSync('dist/' + p).size, 0),
  ]),
)
console.log(
  JSON.stringify(
    {
      files: assets.length,
      bytes: Object.values(groups).reduce((a, b) => a + b, 0),
      groups,
      offline: {
        version: offline.version,
        files: offline.assets.length,
        bytes: offline.assets.reduce((total, asset) => total + asset.bytes, 0),
      },
    },
    null,
    2,
  ),
)

import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { publishedSnapshot } from '../../app/src/domain/publication/policy.ts'
import { readStaging } from './staging.ts'

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    assert(!entry.isSymbolicLink(), 'Unexpected linked build file')
    const p = join(dir, entry.name)
    return entry.isDirectory() ? files(p) : [p]
  })
}
const assets = files('dist')
const expected = [
  /^index\.html$/,
  /^assets\/index-[\w-]+\.js$/,
  /^assets\/index-[\w-]+\.css$/,
  /^assets\/pilot-[\w-]+\.json$/,
]
const names = assets.map((p) => relative('dist', p).replaceAll('\\', '/'))
assert.equal(assets.length, expected.length)
for (const pattern of expected)
  assert.equal(names.filter((n) => pattern.test(n)).length, 1, pattern.source)
const staging = readStaging()
const forbidden = [
  'data/staging',
  'SELECT_missing_sources',
  'PRIVATE_REVIEW',
  'decodedPayload',
  'approvedSalesWeight',
  'originalFinding',
  'sourceLocators',
  'ingredientUses',
  'currentEligibilityVerified',
  ...staging.sources.map((s) => s.filename),
  ...staging.legacy.datasets.RECIPES.flatMap((r) =>
    (r.steps ?? []).map((step) => (typeof step === 'string' ? step : step.t)),
  ).filter((t) => t.length >= 24),
]
for (const path of assets) {
  const contents = readFileSync(path, 'utf8')
  for (const marker of forbidden) assert(!contents.includes(marker), 'Private content in ' + path)
  if (path.endsWith('.json')) await publishedSnapshot(contents)
  if (path.endsWith('.html')) assert(contents.includes('Content-Security-Policy'))
}
console.log('Verified production allowlist, release digest, private markers and legacy steps.')
for (const path of assets) console.log(path, statSync(path).size + ' bytes')

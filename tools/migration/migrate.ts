import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { normalize } from './normalize.ts'
import { sha } from './staging.ts'

const { archive, data, counts } = normalize()
const json = (v: unknown) => JSON.stringify(v) + '\n'
const bundle = json(data)
const outputs = new Map([
  ['data/private/phase-03/archive.json', json(archive)],
  ['app/src/data/generated/pilot.json', bundle],
  ['app/src/data/generated/release-pin.ts', "export const trustedPilotDigest = '" + sha(bundle) + "'\n"],
  ['docs/phase-03/migration-counts.json', JSON.stringify(counts, null, 2) + '\n'],
])
for (const [path, contents] of outputs) {
  if (process.argv.includes('--check')) {
    if (readFileSync(path, 'utf8') !== contents) throw Error('Stale migration output ' + path)
  } else {
    mkdirSync(dirname(path), { recursive: true })
    const temp = path + '.' + randomUUID() + '.tmp'
    writeFileSync(temp, contents)
    renameSync(temp, path)
  }
}
console.log(JSON.stringify(counts, null, 2))

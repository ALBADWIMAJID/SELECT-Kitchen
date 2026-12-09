import { beforeAll, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Catalog } from '../../app/src/data/repositories/catalog.ts'
import { parseReview, ReviewRepository } from '../../app/src/data/repositories/review.ts'
import { reviewDigest } from '../../app/src/data/review-pin.ts'
import { raw } from '../fixtures/pilot.ts'

const path = 'app/review-public/review/'
const bytes = readFileSync(path + 'content.json', 'utf8')
const load = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
let catalog: Catalog
let repository: ReviewRepository
beforeAll(async () => {
  catalog = await Catalog.open(raw)
  repository = new ReviewRepository(parseReview(bytes, catalog), catalog)
})
it('preserves every legacy field, step, timer, shelf row and batch column', () => {
  const legacy = load('data/staging/legacy/legacy-snapshot.json')
  expect(repository.data.legacy).toEqual(legacy.datasets)
  expect(repository.data.provenance).toEqual(legacy.recordProvenance)
  expect(repository.cards).toHaveLength(105)
  expect(repository.data.legacy.RECIPES).toHaveLength(99)
  expect(repository.cards.flatMap((c) => c.steps ?? [])).toHaveLength(565)
  expect(
    repository.cards.reduce(
      (n, r) =>
        n +
        Object.keys(r.timers ?? {}).length +
        (r.steps ?? []).filter((s) => typeof s === 'object').length,
      0,
    ),
  ).toBe(44)
  expect(repository.cards.filter((c) => c.batch)).toHaveLength(18)
  expect(repository.data.legacy.SHELF.flatMap((s) => s.rows)).toHaveLength(75)
})
it('preserves verified photo and QR identities, document bytes and source evidence', () => {
  const d = repository.data
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(reviewDigest)
  expect(d.products).toHaveLength(75)
  expect(d.photos).toHaveLength(74)
  expect(new Set(d.photos.flatMap((p) => p.plu ?? [])).size).toBe(70)
  expect(d.qr).toHaveLength(66)
  expect(d.qr.every((q) => q.printedPlu === q.decodedPayload && d.assets[q.asset] === q.sha256)).toBe(
    true,
  )
  expect(d.documents).toHaveLength(12)
  expect(d.documents.filter((d) => d.redacted)).toHaveLength(1)
  expect(d.documents.filter((d) => !d.redacted).every((doc) => d.assets[doc.asset] === doc.sha256)).toBe(
    true,
  )
  for (const [name, sha] of Object.entries(d.assets))
    expect(
      createHash('sha256')
        .update(readFileSync(path + name))
        .digest('hex'),
    ).toBe(sha)
  expect(load(path + 'observations.json').observations).toHaveLength(3527)
})
it('preserves conflicts independently of release visibility and ranks exact PLU first', () => {
  const d = repository.data
  expect(d.operationalApproval).toBe('NOT_APPROVED_FOR_OPERATIONAL_USE')
  expect(d.conflicts.conflicts).toEqual(load('data/staging/evidence/conflicts.json').conflicts)
  const plu = d.products[0]!.plu
  expect(repository.search.find(plu)[0]).toMatchObject({ kind: 'product', plu })
  expect(repository.search.find(d.documents[0]!.filename).some((r) => r.kind === 'document')).toBe(true)
  expect(repository.search.find('тесто')).toEqual(
    expect.arrayContaining([expect.objectContaining({ kind: 'recipe' })]),
  )
})
it('rejects invalid file paths, relationships and invented approvals', () => {
  for (const update of [
    (data: ReturnType<typeof load>) => {
      data.documents[0].asset = '../secret.pdf'
    },
    (data: ReturnType<typeof load>) => {
      data.qr[0].decodedPayload = '000'
    },
    (data: ReturnType<typeof load>) => {
      data.operationalApproval = 'APPROVED'
    },
    (data: ReturnType<typeof load>) => {
      data.legacy.RECIPES[0].id = data.legacy.RECIPES[1].id
    },
  ]) {
    const data = load(path + 'content.json')
    update(data)
    expect(() => parseReview(JSON.stringify(data), catalog)).toThrow()
  }
})

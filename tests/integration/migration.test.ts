import { beforeAll, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { normalize } from '../../tools/migration/normalize.ts'
import { ReviewRepository } from '../../tools/migration/review-repository.ts'
import { raw } from '../fixtures/pilot.ts'

let migrated: ReturnType<typeof normalize>
beforeAll(() => {
  migrated = normalize()
})
it('reconciles all Phase 02.1 baseline counts from the artifacts', () => {
  expect(migrated.counts).toMatchObject({
    sources: 14,
    pdfs: 12,
    pages: 31,
    worksheets: 2,
    products: 75,
    recipes: 99,
    routes: 105,
    observations: 3527,
    photos: 74,
    qrs: 66,
    mappings: 67,
    candidate: 55,
    ambiguous: 8,
    sourceSupported: 4,
    unmatchedProducts: 8,
    unmatchedRecipes: 45,
    materials: 121,
    ingredientUses: 357,
    setComponents: 32,
    conflicts: 23,
    critical: ['CF-01', 'CF-02', 'CF-03', 'CF-16', 'CF-17'],
    approvedValues: 0,
    instructions: 0,
  })
})
it('preserves complete legacy content, IDs, routes and ordered preset tables', () => {
  const original: unknown = JSON.parse(readFileSync('data/staging/legacy/legacy-snapshot.json', 'utf8'))
  expect(migrated.archive.legacy).toEqual(original)
  expect(migrated.data.recipes.map((r) => r.id)).toEqual(
    migrated.archive.legacy.datasets.RECIPES.map((r) => r.id),
  )
  expect(migrated.archive.routes.map((r) => r.path)).toContain('#/r/df-fish')
  expect(migrated.archive.procedures.find((r) => r.id === 'procedure:pf-dough')?.batchTable).toEqual(
    migrated.archive.legacy.datasets.RECIPES.find((r) => r.id === 'pf-dough')?.batch,
  )
})
it('preserves exact source references and unknowns while withholding all critical parameters', () => {
  const a = migrated.archive
  expect(
    a.observations.every((o) => o.locator.sourceId === o.sourceId && o.approval === 'NOT_APPROVED'),
  ).toBe(true)
  expect(a.products.every((p) => p.approvedSalesWeight === null)).toBe(true)
  expect(a.observations.some((o) => o.evidence === 'MISSING')).toBe(true)
  expect(
    a.conflicts.conflicts
      .filter((c) => c.severity === 'CRITICAL')
      .every((c) => c.operationalApproval === 'NOT_APPROVED_FOR_OPERATIONAL_USE'),
  ).toBe(true)
  expect(migrated.data.products.every((p) => !p.operationalRecipeAvailable)).toBe(true)
})
it('keeps mapping and related-ingredient lookups private and scoped', () => {
  const repo = new ReviewRepository(migrated.archive)
  expect(repo.mappings('sku:78039348')[0]?.matchStatus).toBe('CANDIDATE_MATCH')
  expect(repo.relatedIngredients('pz-pepperoni').length).toBeGreaterThan(0)
  expect(repo.source(migrated.archive.sources[0]!.id)).toHaveProperty('filename')
  expect(repo.document(migrated.archive.documents[0]!.id)).toHaveProperty('title')
})
it('retains the original quantity and its mass stage, with revision-specific step locators', () => {
  const a = migrated.archive
  const gross = a.observations.find((o) => o.field === 'grossMass')!
  expect(gross.measurement).toMatchObject({
    original: gross.originalValue,
    basis: 'GROSS_MASS',
    unit: 'g',
  })
  expect(a.observations.find((o) => o.field === 'netMass')?.measurement?.basis).toBe('NET_MASS')
  expect(a.observations.find((o) => o.field === 'productTitleDeclaredMass')?.measurement?.basis).toBe(
    'UNKNOWN',
  )
  const proc = a.procedures.find((p) => p.steps.length)!
  expect(proc.steps[0]).toMatchObject({
    revisionId: proc.revisionId,
    position: 0,
    locator: { jsonField: 'steps[0]' },
    approval: 'NOT_APPROVED',
  })
  expect(a.storageConditions.some((c) => c.temperature?.value.kind === 'range')).toBe(true)
})
it('separates cumulative workbook, guide and historical program memberships', () => {
  const r = new ReviewRepository(migrated.archive)
  const tiers = ['Низкий', 'Базовый', 'Высокий'] as const
  expect(tiers.map((t) => r.membership('WORKBOOK', 'DERIVED_CUMULATIVE', t).length)).toEqual([
    40, 57, 65,
  ])
  expect(tiers.map((t) => r.membership('GUIDE', 'SOURCE_SUPPORTED', t).length)).toEqual([40, 55, 63])
  expect(r.membership('WORKBOOK', 'OBSERVED_TIER', 'по АП')).toHaveLength(3)
  expect(r.membership('GUIDE', 'UNVERIFIED', 'Высокий')).toEqual([])
  expect(migrated.archive.addressProgram.currentEligibility).toBe('UNVERIFIED')
  expect(migrated.archive.storeAssignment.records).toEqual([])
})
it('reproduces the private archive and release byte for byte', () => {
  const again = normalize()
  const serialized = JSON.stringify(again.archive) + '\n'
  expect(serialized).toBe(JSON.stringify(migrated.archive) + '\n')
  const generated = 'data/private/phase-03/archive.json'
  if (existsSync(generated)) expect(serialized).toBe(readFileSync(generated, 'utf8'))
  expect(JSON.stringify(again.data) + '\n').toBe(raw)
})

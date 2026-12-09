import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readStaging, sha } from './staging.ts'
import * as d from '../../contracts/evidence.ts'
import { mappingEvidence } from '../../app/src/domain/schemas/dataset.ts'
import { validateDataset } from '../../app/src/domain/validation/validate.ts'
import { measurement } from './measurements.ts'

function index<T>(rows: T[], key: (r: T) => string) {
  const values = new Map(rows.map((row) => [key(row), row]))
  assert.equal(values.size, rows.length, 'Duplicate ' + key.toString())
  return values
}
export function normalize() {
  const s = readStaging()
  const data = validateDataset({
    manifest: {
      schemaVersion: 1,
      version: 'pilot-' + s.pilotHash,
      classification: s.pilot.classification,
      approvalStatus: s.pilot.approvalStatus,
    },
    products: s.pilot.products,
    recipes: s.pilot.recipeIndex,
    categories: s.pilot.categories,
    operationalValues: [],
    approvedInstructions: [],
  })
  const sources = index(s.sources, (x) => x.filename)
  index(s.sources, (x) => x.id)
  function located(locator: d.SourceLocator, expected?: string) {
    const source = sources.get(locator.filename)
    assert(source, 'Unknown source ' + locator.filename)
    assert(!locator.sourceId || source.id === locator.sourceId)
    assert(!expected || expected === source.id)
    const page = locator.page ?? locator.pageNumber
    if (typeof page === 'number')
      assert(source.pageCount && page <= source.pageCount, 'Page exceeds source bounds')
    return { ...locator, sourceId: source.id }
  }
  const products = index(s.products, (p) => p.id),
    recipes = index(s.legacy.datasets.RECIPES, (r) => r.id)
  assert.equal(products.size, data.products.length)
  assert.equal(recipes.size, data.recipes.length)
  const mappings = s.mappings.records.map((row) => ({
    ...row,
    recipeLocator: located(row.recipeLocator),
    skuLocators: row.skuLocators.map((l) => located(l)),
    evidence: mappingEvidence[row.matchStatus],
    approval: 'NOT_APPROVED' as const,
  }))
  const mapped = index(mappings, (r) => r.skuId)
  for (const p of data.products) {
    const origin = products.get(p.id)
    assert(
      origin && origin.plu === p.plu && origin.name === p.name && origin.identityType === p.identityType,
      p.id,
    )
    origin.sources.forEach((r) => located(r.locator))
    assert.equal(mapped.get(p.id)?.matchStatus ?? 'UNMATCHED', p.recipeStatus)
  }
  for (const r of data.recipes) {
    const origin = recipes.get(r.id)
    assert(
      origin && origin.name === r.name && origin.cat === r.categoryId && origin.tab === r.tabId,
      r.id,
    )
  }
  for (const m of mappings) assert(products.has(m.skuId) && recipes.has(m.recipeId))
  assert.deepEqual(
    new Set(s.mappings.unmatchedSkus.map((v) => v.skuId)),
    new Set(data.products.filter((p) => !mapped.has(p.id)).map((p) => p.id)),
  )
  const mappedRecipes = new Set(mappings.map((m) => m.recipeId))
  assert.deepEqual(
    new Set(s.mappings.unmatchedRecipes.map((v) => v.recipeId)),
    new Set([...recipes.keys()].filter((id) => !mappedRecipes.has(id))),
  )
  const ingredientIds = index(s.materials.materials, (x) => x.id)
  const techIds = index(s.materials.technicalMaterials, (x) => x.id)
  const conflictIds = index(s.conflicts.conflicts, (x) => x.id)
  for (const c of s.conflicts.conflicts) for (const row of c.newEvidence) located(row.locator)
  index(s.materials.ingredientUses, (x) => x.id)
  for (const use of s.materials.ingredientUses) {
    assert(recipes.has(use.recipeId) && ingredientIds.has(use.materialId))
    assert(!use.candidatePreparationId || recipes.has(use.candidatePreparationId))
    assert(!use.candidateTechnicalMaterialId || techIds.has(use.candidateTechnicalMaterialId))
    assert(use.conflictIds.every((id) => conflictIds.has(id)))
    located(use.locator)
  }
  for (const c of s.materials.setComponents) {
    assert(recipes.has(c.setRecipeId) && recipes.has(c.componentRecipeId))
    located(c.locator)
  }
  for (const m of s.materials.materials) m.sourceLocators.forEach((l) => located(l))
  const photos = index(s.photos, (x) => x.id),
    qrs = index(s.qr, (x) => x.id)
  for (const asset of [...s.photos, ...s.qr]) {
    assert.equal(sha(readFileSync(asset.path)), asset.sha256)
    located(asset.source)
  }
  for (const p of s.photos)
    for (const id of p.plu ? [p.plu] : (p.candidatePlus ?? [])) assert(products.has('sku:' + id))
  for (const q of s.qr) assert(products.has('sku:' + q.printedPlu))
  index(s.coverage, (x) => x.skuId)
  assert.equal(s.coverage.length, data.products.length)
  for (const r of s.coverage) {
    assert(products.get(r.skuId)?.plu === r.plu && !r.productionRecipeAvailable)
    assert(
      r.photoIds.every((id) => photos.has(id)) &&
        r.qrIds.every((id) => qrs.has(id)) &&
        r.legacyRecipeIds.every((id) => recipes.has(id)),
    )
  }
  for (const doc of s.documents)
    assert(s.sources.some((x) => x.id === doc.source.sourceId && x.sha256 === doc.source.sha256))
  const rev = (id: string) => 'revision:' + id + ':' + s.legacy.source.sha256.slice(0, 16)
  const observations = s.observations.map((o) => {
    const locator = located(o.locator, o.sourceId)
    const identity = JSON.stringify([
      o.entityId,
      o.field,
      o.sourceId,
      Object.entries(locator).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    ])
    const legacyRecipe = o.entityId.startsWith('legacy:') ? o.entityId.slice('legacy:'.length) : ''
    return {
      ...o,
      id: 'observation:' + sha(identity),
      locator,
      measurement: measurement(o),
      evidence: d.observationEvidence[o.evidenceStatus],
      approval: 'NOT_APPROVED' as const,
      applicableRevisionId: recipes.has(legacyRecipe) ? rev(legacyRecipe) : null,
    }
  })
  index(observations, (o) => o.id)
  const memberships: d.ClusterMembership[] = []
  const tiers = ['low', 'base', 'high', 'addressProgram'] as const
  const names = { low: 'Низкий', base: 'Базовый', high: 'Высокий', addressProgram: 'по АП' } as const
  for (const [i, tier] of tiers.entries()) {
    function add(
      row: { plu: string; locator: d.SourceLocator },
      source: d.ClusterMembership['source'],
      status: d.ClusterMembership['status'],
    ) {
      const skuId = 'sku:' + row.plu
      assert(products.has(skuId))
      memberships.push(
        d.clusterMembership.parse({
          skuId,
          source,
          status,
          cluster: names[tier],
          locator: located(row.locator),
        }),
      )
    }
    for (const row of s.clusters.workbookTiers[tier]) add(row, 'WORKBOOK', 'OBSERVED_TIER')
    if (tier === 'addressProgram') continue
    for (const included of tiers.slice(0, i + 1))
      for (const row of s.clusters.workbookTiers[included]) add(row, 'WORKBOOK', 'DERIVED_CUMULATIVE')
    for (const row of s.clusters.guideTiers[tier].positions) add(row, 'GUIDE', 'SOURCE_SUPPORTED')
  }
  const program = s.clusters.addressProgram.sandwichProgram
  for (const id of program.productPlus) assert(products.has('sku:' + id))
  for (const r of program.documentedStoreRows) located(r.source)
  for (const r of s.stores) located(r.locator)
  const programRecord = d.addressProgram.parse({
    id: 'program:sandwich',
    productPlus: program.productPlus,
    historicalStoreObservations: program.documentedStoreRows,
    currentEligibility: 'UNVERIFIED',
  })
  const revisions = s.legacy.recordProvenance.RECIPES.map((r) =>
    d.recipeRevision.parse({
      id: rev(r.id),
      recipeId: r.id,
      locator: located(r.locator),
      sourceId: s.legacy.source.id,
      documentRevision: null,
      approval: 'NOT_APPROVED',
    }),
  )
  assert.deepEqual(new Set(revisions.map((r) => r.recipeId)), new Set(recipes.keys()))
  const routes = (['RECIPES', 'SAND_INFO', 'DEFROST'] as const).flatMap((group) =>
    s.legacy.recordProvenance[group].map((r) => ({
      id: r.id,
      path: '#/r/' + r.id,
      group,
      locator: located(r.locator),
    })),
  )
  index(routes, (r) => r.id)
  const procedures = revisions.map((revision) => {
    const r = recipes.get(revision.recipeId)
    assert(r)
    const steps = (r.steps ?? []).map((original, position) => ({
      id: revision.id + ':step:' + position,
      revisionId: revision.id,
      position,
      original,
      locator: { ...revision.locator, jsonField: 'steps[' + position + ']' },
      approval: 'NOT_APPROVED',
    }))
    return d.preparationProcedure.parse({
      id: 'procedure:' + r.id,
      revisionId: revision.id,
      equipmentId: null,
      steps,
      batchTable: r.batch ?? null,
    })
  })
  const storageConditions = observations.flatMap((o) => {
    const v = o.originalValue
    if (
      o.field !== 'storage' ||
      !v ||
      typeof v !== 'object' ||
      Array.isArray(v) ||
      typeof v.rawValue !== 'string'
    )
      return []
    const value =
      typeof v.temperatureMinC === 'number' && typeof v.temperatureMaxC === 'number'
        ? { kind: 'range', min: v.temperatureMinC, max: v.temperatureMaxC }
        : { kind: 'unknown' }
    const condition = d.storageCondition.parse({
      id: 'condition:' + o.id,
      original: v.rawValue,
      temperature: { unit: '°C', basis: 'TEMPERATURE', original: v.rawValue, value },
    })
    return [{ ...condition, observationId: o.id, locator: o.locator, approval: o.approval }]
  })
  const variants = s.materials.materials.flatMap((m) =>
    m.observedStates.map((state) =>
      d.materialVariant.parse({
        id: m.id + ':' + state,
        materialId: m.id,
        state,
        evidence: 'UNVERIFIED',
      }),
    ),
  )
  const shelfLocators = index(s.legacy.recordProvenance.SHELF, (r) => r.id)
  const shelfRules = s.legacy.datasets.SHELF.flatMap((group) =>
    group.rows.map((row, i) => {
      const l = shelfLocators.get(group.id)
      assert(l)
      return d.shelfLifeRule.parse({
        id: 'shelf:' + group.id + ':' + i,
        locator: { ...located(l.locator), jsonField: 'rows[' + i + ']' },
        originalRow: row,
        storageConditionId: null,
        duration: null,
        approval: 'NOT_APPROVED',
      })
    }),
  )
  const critical = s.conflicts.conflicts.filter((c) => c.severity === 'CRITICAL').map((c) => c.id)
  assert.deepEqual(critical, s.manifest.unverifiedCriticalConflictIds)
  const archive = {
    schemaVersion: 1,
    classification: 'PRIVATE_REVIEW',
    approvalStatus: s.pilot.approvalStatus,
    sources: s.sources,
    legacy: s.legacy,
    routes,
    revisions,
    procedures,
    shelfRules,
    storageConditions,
    products: s.products,
    materials: s.materials,
    variants,
    mappings,
    unmatchedSkus: s.mappings.unmatchedSkus,
    unmatchedRecipes: s.mappings.unmatchedRecipes,
    observations,
    conflicts: {
      ...s.conflicts,
      conflicts: s.conflicts.conflicts.map(c => ({ ...c, evidence: 'CONFLICT', approval: 'NOT_APPROVED' })),
    },
    memberships,
    storeAssignment: s.clusters.storeMembership,
    stores: s.stores,
    addressProgram: programRecord,
    photos: s.photos,
    qr: s.qr,
    documents: s.documents,
    coverage: s.coverage,
  }
  const counts = {
    sources: s.sources.length,
    pdfs: s.sources.filter((x) => x.type === 'pdf').length,
    pages: s.sources.reduce((n, x) => n + (x.pageCount ?? 0), 0),
    worksheets: s.worksheets.length,
    products: products.size,
    recipes: recipes.size,
    routes: routes.length,
    observations: observations.length,
    photos: photos.size,
    qrs: qrs.size,
    mappings: mappings.length,
    candidate: mappings.filter((m) => m.evidence === 'CANDIDATE').length,
    ambiguous: mappings.filter((m) => m.evidence === 'AMBIGUOUS').length,
    sourceSupported: mappings.filter((m) => m.evidence === 'SOURCE_SUPPORTED').length,
    unmatchedProducts: s.mappings.unmatchedSkus.length,
    unmatchedRecipes: s.mappings.unmatchedRecipes.length,
    materials: ingredientIds.size,
    ingredientUses: s.materials.ingredientUses.length,
    setComponents: s.materials.setComponents.length,
    conflicts: conflictIds.size,
    critical,
    batchTables: procedures.filter((r) => r.batchTable !== null).length,
    storeRows: s.stores.length,
    shelfRules: shelfRules.length,
    approvedValues: data.operationalValues.length,
    instructions: data.approvedInstructions.length,
  }
  return { archive, data, counts }
}

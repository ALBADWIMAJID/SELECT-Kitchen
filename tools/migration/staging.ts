import { z } from 'zod'
import { readFileSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import {
  category,
  digest,
  form,
  legacyId,
  plu,
  printed,
  recipe,
  salesProduct,
  skuId,
} from '../../app/src/domain/schemas/dataset.ts'
import * as d from '../../contracts/evidence.ts'
import { batchTable } from '../../contracts/quantities.ts'
import { entityAt, issue, ValidationError } from '../../app/src/domain/validation/validate.ts'

export const sha = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex')
export function read<T>(path: string, schema: z.ZodType<T>): T {
  if (statSync(path).size > 16 * 1024 * 1024)
    throw new ValidationError([issue('SIZE_LIMIT', path, 'Private source exceeds size limit')])
  const raw = readFileSync(path, 'utf8')
  let input: unknown
  try {
    input = JSON.parse(raw)
  } catch {
    throw new ValidationError([issue('INVALID_JSON', path, 'Invalid private source JSON')])
  }
  const parsed = schema.safeParse(input)
  if (!parsed.success)
    throw new ValidationError(
      parsed.error.issues.map((i) =>
        issue('INVALID_STRUCTURE', path + '#' + i.path.join('.'), i.message, entityAt(input, i.path)),
      ),
    )
  return parsed.data
}
const base = { formatVersion: z.literal(1), approvalStatus: d.privateStatus }
const records = <T>(row: z.ZodType<T>) => z.looseObject({ ...base, records: z.array(row) })
const set = z.array(printed)
const loc = d.sourceLocator
const tierRow = z.looseObject({ plu, locator: loc })
const guideTier = z.looseObject({
  declaredCount: z.int().nonnegative(),
  positions: z.array(tierRow.extend({ matchStatus: z.literal('SOURCE_SUPPORTED_MATCH') })),
})
const provenance = z.array(z.looseObject({ id: legacyId, locator: loc }))
const historicalRecipe = z.looseObject({
  id: legacyId,
  name: printed,
  cat: legacyId,
  tab: legacyId,
  steps: z.array(d.legacyStep).optional(),
  batch: batchTable.optional(),
  storage: z.array(z.tuple([z.string(), z.string()])).optional(),
})
const observed = z.looseObject({ records: z.array(d.store) })
export function readStaging() {
  const pilotPath = 'data/staging/pilot/pilot-dataset.json'
  const pilotHash = sha(readFileSync(pilotPath))
  // Approved scope is pinned to the Phase 02.1 metadata fixture, independently of its editable manifest.
  if (pilotHash !== '1b03aeb66e52c9c5410c525f534ebf6d55fcc448abc2ee0a7da5ab2c155d95c6')
    throw Error('Unknown pilot release')
  const s = 'data/staging/'
  const rec = s + 'reconciled/'
  const pilot = read(
    pilotPath,
    z.strictObject({
      ...base,
      classification: z.literal('DEVELOPMENT_ONLY'),
      products: z.array(salesProduct),
      recipeIndex: z.array(recipe),
      categories: z.array(category),
      operationalValues: z.tuple([]),
      approvedInstructions: z.tuple([]),
    }),
  )
  const manifest = read(
    s + 'pilot/pilot-manifest.json',
    z.looseObject({
      ...base,
      classification: z.literal('DEVELOPMENT_ONLY'),
      sha256: digest,
      approvalEvidence: z.tuple([]),
      unverifiedCriticalConflictIds: set,
    }),
  )
  if (manifest.sha256 !== pilotHash) throw Error('Pilot manifest hash differs')
  const legacy = read(
    s + 'legacy/legacy-snapshot.json',
    z.looseObject({
      ...base,
      classification: z.literal('HISTORICAL_SOURCE_EVIDENCE'),
      source: z.looseObject({ id: d.sourceId, sha256: digest }),
      datasets: z.looseObject({
        RECIPES: z.array(historicalRecipe),
        SAND_INFO: z.array(z.looseObject({ id: legacyId })),
        DEFROST: z.array(d.defrostProcedure),
        SHELF: z.array(z.looseObject({ id: legacyId, rows: z.array(z.array(z.string())) })),
      }),
      recordProvenance: z.looseObject({
        RECIPES: provenance,
        SAND_INFO: provenance,
        DEFROST: provenance,
        SHELF: provenance,
      }),
    }),
  )
  const clusters = read(
    rec + 'cluster-membership.json',
    z.looseObject({
      ...base,
      workbookTiers: z.strictObject({
        low: z.array(tierRow),
        base: z.array(tierRow),
        high: z.array(tierRow),
        addressProgram: z.array(tierRow),
      }),
      guideTiers: z.strictObject({ low: guideTier, base: guideTier, high: guideTier }),
      storeMembership: z.looseObject({ status: z.literal('UNKNOWN'), records: z.tuple([]) }),
      addressProgram: z.looseObject({
        storeEligibility: z.literal('UNKNOWN'),
        sandwichProgram: z.looseObject({
          productPlus: z.array(plu),
          documentedStoreRows: z.array(d.storeEligibility),
        }),
      }),
    }),
  )
  return {
    pilotHash,
    pilot,
    manifest,
    legacy,
    clusters,
    sources: read(
      s + 'evidence/source-register.json',
      z.looseObject({ ...base, files: z.array(d.sourceDocument) }),
    ).files,
    products: read(
      rec + 'product-catalog.json',
      records(
        z.looseObject({
          id: skuId,
          plu,
          name: printed,
          identityType: form,
          identifierVerification: z.literal('VERIFIED_SOURCE_IDENTIFIER'),
          approvedSalesWeight: z.null(),
          sources: z.array(z.looseObject({ locator: loc })).min(1),
          approvalStatus: d.privateStatus,
        }),
      ),
    ).records,
    mappings: read(
      rec + 'recipe-mappings.json',
      records(d.recipeMapping).extend({
        unmatchedSkus: z.array(z.looseObject({ skuId })),
        unmatchedRecipes: z.array(z.looseObject({ recipeId: legacyId, recipeLocator: loc })),
      }),
    ),
    materials: read(
      rec + 'ingredient-mappings.json',
      z.looseObject({
        ...base,
        materials: z.array(d.ingredient),
        technicalMaterials: z.array(z.looseObject({ id: printed, locator: loc })),
        ingredientUses: z.array(d.ingredientUse),
        setComponents: z.array(d.setComponent),
      }),
    ),
    observations: read(
      s + 'evidence/field-observations.json',
      z.looseObject({
        ...base,
        observations: z.array(d.fieldObservation),
        approvedOperationalValues: z.tuple([]),
      }),
    ).observations,
    conflicts: read(
      s + 'evidence/conflicts.json',
      z.looseObject({
        ...base,
        conflicts: z.array(d.dataConflict),
        externalChecks: z.array(z.looseObject({ id: printed, operationalApproval: d.privateStatus })),
      }),
    ),
    photos: read(rec + 'image-manifest.json', records(d.productImage)).records,
    qr: read(rec + 'qr-manifest.json', records(d.qrCodeRecord)).records,
    coverage: read(
      rec + 'coverage-matrix.json',
      records(
        z.looseObject({
          skuId,
          plu,
          photoIds: set,
          qrIds: set,
          legacyRecipeIds: z.array(legacyId),
          productionRecipeAvailable: z.boolean(),
        }),
      ),
    ).records,
    stores: read(s + 'extracted/stores.json', observed).records,
    documents: read(s + 'extracted/operational-guides.json', records(d.operationalDocument)).records,
    worksheets: read(
      s + 'extracted/workbook-inspection.json',
      z.looseObject({ worksheets: z.array(z.looseObject({ name: printed })) }),
    ).worksheets,
  }
}

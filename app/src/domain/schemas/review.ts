import { z } from 'zod'
import { digest, form, legacyId, plu, skuId } from './dataset.ts'

const values = z.array(z.string())
const rows = z.array(values)
const positive = z.int().positive()
export const assetPath = z
  .string()
  .regex(/^(?:photos\/[a-z0-9-]+\.webp|qr\/[0-9]+\.png|pdf\/[a-f0-9]{16}\.pdf|observations\.json)$/)
const sourceId = z.string().regex(/^src:[a-f0-9]{16}$/)
const locator = z.looseObject({
  filename: z.string(),
  sourceId: sourceId.optional(),
  page: positive.optional(),
  pageNumber: positive.optional(),
  lineStart: positive.optional(),
  lineEnd: positive.optional(),
  sheet: z.string().optional(),
  row: positive.optional(),
  range: z.string().optional(),
  section: z.string().optional(),
  jsonField: z.string().optional(),
})
const batch = z.looseObject({
  sizes: z.array(positive).min(1),
  unit: z.string().optional(),
  def: z.int().nonnegative().optional(),
  note: z.string().optional(),
  rows: z.array(z.tuple([z.string(), z.array(z.number())])),
  extra: z.looseObject({ out: z.array(z.number()), rest: z.array(z.number()) }).optional(),
})
const step = z.union([
  z.string(),
  z.object({ t: z.string(), timer: z.int().nonnegative(), tl: z.string() }),
])
const block = z.looseObject({
  h: z.string().optional(),
  p: values.optional(),
  warn: values.optional(),
  quote: z.string().optional(),
  list: z.array(z.union([z.string(), values])).optional(),
  table: z.json().optional(),
})
const recipe = z.looseObject({
  id: legacyId,
  name: z.string(),
  src: z.string(),
  cat: legacyId.optional(),
  tab: legacyId.optional(),
  weight: z.string().optional(),
  cut: z.string().optional(),
  note: z.string().optional(),
  info: values.optional(),
  warn: values.optional(),
  ing: rows.optional(),
  steps: z.array(step).optional(),
  timers: z.record(z.string().regex(/^[0-9]+$/), z.int().nonnegative()).optional(),
  storage: rows.optional(),
  batch: batch.optional(),
  blocks: z.array(block).optional(),
  after: z.array(block).optional(),
  calc: z.string().optional(),
})
const source = z.looseObject({
  id: sourceId,
  filename: z.string(),
  type: z.enum(['pdf', 'xlsx', 'html']),
  pageCount: positive.nullable(),
  sha256: digest,
  role: z.string(),
})
const tiers = z.array(z.looseObject({ plu, locator }))
const critical = z.looseObject({
  id: z.string().regex(/^CF-\d{2}$/),
  subject: z.string(),
  severity: z.string(),
  status: z.string(),
  affectedIds: values,
  originalFinding: z
    .looseObject({
      values: z
        .array(z.looseObject({ source: z.string(), locator: z.string(), value: z.json() }))
        .optional(),
    })
    .nullable(),
  newEvidence: z.array(z.looseObject({ locator, observedValue: z.union([z.string(), z.number()]) })),
})
const photo = z.looseObject({
  id: z.string(),
  productName: z.string(),
  plu: plu.nullable(),
  asset: assetPath,
  thumb: assetPath,
  source: locator,
  pixelWidth: positive,
  pixelHeight: positive,
})
const qr = z.looseObject({
  id: z.string(),
  printedPlu: plu,
  productName: z.string(),
  decodedPayload: plu,
  asset: assetPath,
  source: locator,
  sha256: digest,
})
const doc = source.extend({
  type: z.literal('pdf'),
  pageCount: positive,
  asset: assetPath,
  redacted: z.boolean(),
})
const provenance = z.array(z.looseObject({ id: legacyId, locator }))
export const reviewSchema = z.strictObject({
  schemaVersion: z.literal(1),
  visibility: z.literal('MANAGEMENT_REVIEW'),
  operationalApproval: z.literal('NOT_APPROVED_FOR_OPERATIONAL_USE'),
  legacy: z.looseObject({
    CATS: z.record(
      legacyId,
      z.looseObject({ title: z.string(), tabs: z.array(z.tuple([legacyId, z.string()])) }),
    ),
    RECIPES: z.array(recipe),
    SAND_INFO: z.array(recipe),
    DEFROST: z.array(recipe),
    SHELF: z.array(
      z.looseObject({
        id: legacyId,
        title: z.string(),
        meat: z.boolean().optional(),
        note: z.string().optional(),
        warn: values.optional(),
        rows,
      }),
    ),
    SHELF_NOTES: values,
    SOURCES: values,
    ING_LINKS: z.record(z.string(), z.string()),
    ING_CTX: z.record(z.string(), z.record(z.string(), z.string())),
  }),
  provenance: z.object({
    RECIPES: provenance,
    SAND_INFO: provenance,
    DEFROST: provenance,
    SHELF: provenance,
  }),
  products: z.array(
    z.looseObject({
      id: skuId,
      plu,
      name: z.string(),
      identityType: form,
      titleMassObservation: z
        .looseObject({ raw: z.string(), normalizedValue: z.number(), unit: z.literal('g') })
        .nullable(),
      sources: z.array(z.looseObject({ locator })),
    }),
  ),
  mappings: z.array(
    z.looseObject({
      skuId,
      recipeId: legacyId,
      matchStatus: z.enum(['CANDIDATE_MATCH', 'AMBIGUOUS_MATCH', 'SOURCE_SUPPORTED_MATCH']),
      relationship: z.enum([
        'SAME_RECIPE_CANDIDATE',
        'RELATED_WHOLE_PREPARATION',
        'LEGACY_COMBINED_CARD_CANDIDATE',
        'RELATED_WHOLE_ASSEMBLY',
      ]),
      basis: z.string(),
    }),
  ),
  materials: z.looseObject({
    ingredientUses: z.array(
      z.looseObject({
        recipeId: legacyId,
        nameRaw: z.string(),
        candidatePreparationId: legacyId.nullable(),
        matchStatus: z.string(),
      }),
    ),
  }),
  conflicts: z.looseObject({ conflicts: z.array(critical), externalChecks: z.array(z.json()) }),
  clusters: z.looseObject({
    workbookTiers: z.object({ low: tiers, base: tiers, high: tiers, addressProgram: tiers }),
    guideTiers: z.object({
      low: z.object({ positions: tiers }),
      base: z.object({ positions: tiers }),
      high: z.object({ positions: tiers }),
    }),
    addressProgram: z.json(),
    storeMembership: z.json(),
  }),
  assortment: z.json(),
  workbook: z.array(z.looseObject({ plu, category: z.string().nullable() })),
  stores: z.array(
    z.looseObject({
      name: z.string(),
      storeCode: z.string(),
      displayCabinetCount: z.number().nullable(),
      locator,
    }),
  ),
  sandwich: z.json(),
  technical: z.array(
    z.looseObject({
      id: z.string(),
      nameRaw: z.string(),
      plu: plu.nullable(),
      filenamePluCandidate: plu.nullable().optional(),
      ingredients: z.array(
        z.looseObject({
          nameRaw: z.string(),
          kind: z.string(),
          netMass: z.looseObject({ rawValue: z.string().nullable(), rawUnit: z.string() }),
        }),
      ),
      steps: z.array(z.looseObject({ textRaw: z.string() })),
      manufacturingYield: z.looseObject({
        rawValue: z.string(),
        rawUnit: z.string(),
        normalizedGrams: z.number(),
      }),
      storage: z.looseObject({ rawValue: z.string() }),
      shelfLife: z.looseObject({ rawValue: z.string() }),
      source: z.looseObject({ sourceId }),
    }),
  ),
  guides: z.array(
    z.looseObject({ id: z.string(), title: z.string(), source: z.looseObject({ sourceId }) }),
  ),
  pick: z.array(
    z.looseObject({
      plu,
      productName: z.string(),
      source: locator,
      photoId: z.string(),
      qrId: z.string(),
    }),
  ),
  sources: z.array(source),
  photos: z.array(photo),
  qr: z.array(qr),
  documents: z.array(doc),
  assets: z.record(assetPath, digest),
})
export type ReviewData = z.infer<typeof reviewSchema>
export type ReviewRecipe = z.infer<typeof recipe>
export type ReviewLocator = z.infer<typeof locator>
export type ReviewPhoto = z.infer<typeof photo>
export type ReviewDocument = z.infer<typeof doc>

import { z } from 'zod'
import {
  approval,
  digest,
  evidence,
  legacyId,
  plu,
  printed,
  skuId,
} from '../app/src/domain/schemas/dataset.ts'
import { batchTable, quantity } from './quantities.ts'

export const sourceId = z.string().regex(/^src:[a-f0-9]{16}$/)
export const materialId = z.string().regex(/^material:[a-f0-9]{16}$/)
export const privateStatus = z.literal('NOT_APPROVED_FOR_OPERATIONAL_USE')
const positive = z.int().positive()
const stamp = { filename: printed, sourceId: sourceId.optional() }
const crop = z
  .tuple([z.number(), z.number(), z.number(), z.number()])
  .refine(([x, y, r, t]) => x < r && y < t)
export const sourceLocator = z.union([
  z
    .looseObject({ ...stamp, lineStart: positive, lineEnd: positive, jsonField: printed.optional() })
    .refine((l) => l.lineEnd >= l.lineStart),
  z.looseObject({ ...stamp, lines: z.string().regex(/^[0-9 ,–—-]+$/) }),
  z
    .looseObject({
      ...stamp,
      sheet: printed,
      row: positive.optional(),
      range: z
        .string()
        .regex(/^[A-Z]+[0-9]+(:[A-Z]+[0-9]+)?$/)
        .optional(),
      cell: printed.optional(),
    })
    .refine((l) => !!(l.cell || l.range)),
  z.looseObject({ ...stamp, page: positive, section: printed.optional() }),
  z.looseObject({ ...stamp, pageNumber: positive, cropRegionPoints: crop.optional() }),
])
export const sourceDocument = z.looseObject({
  id: sourceId,
  filename: printed,
  sha256: digest,
  type: z.enum(['html', 'pdf', 'xlsx']),
  pageCount: positive.nullable(),
})
export const observationStatus = z.enum([
  'OBSERVED',
  'HISTORICAL_SOURCE_EVIDENCE',
  'OBSERVED_IN_TECHNICAL_CARD',
  'BLANK_SOURCE_CELL',
  'INTERPRETATION_UNVERIFIED',
])
export const observationEvidence: Record<z.infer<typeof observationStatus>, z.infer<typeof evidence>> = {
  OBSERVED: 'VERIFIED_SOURCE_OBSERVATION',
  HISTORICAL_SOURCE_EVIDENCE: 'UNVERIFIED',
  OBSERVED_IN_TECHNICAL_CARD: 'VERIFIED_SOURCE_OBSERVATION',
  BLANK_SOURCE_CELL: 'MISSING',
  INTERPRETATION_UNVERIFIED: 'UNVERIFIED',
}
export const fieldObservation = z.strictObject({
  entityId: printed,
  field: printed,
  originalValue: z.json(),
  normalizedValue: z.json(),
  unit: printed.nullable(),
  sourceId,
  locator: sourceLocator,
  scope: z.union([z.record(z.string(), z.json()), printed, z.null()]),
  evidenceStatus: observationStatus,
  approvalStatus: privateStatus,
})
export const approvalRecord = z
  .strictObject({
    id: z.string().regex(/^approval:[a-z0-9-]+$/),
    status: approval,
    field: printed,
    sourceId,
    locator: sourceLocator,
    scope: printed,
    recipeRevisionId: z.string().regex(/^revision:[a-z0-9:-]+$/),
    authorization: z
      .strictObject({
        authorityId: printed,
        decisionDocumentId: sourceId,
        decisionLocator: sourceLocator,
        signedDigest: digest,
      })
      .nullable(),
  })
  .refine(
    (r) => r.status !== 'APPROVED' || r.authorization !== null,
    'An approved decision requires documented authorization',
  )
export const criticalParameter = z
  .strictObject({
    id: printed,
    field: printed,
    sourceId,
    locator: sourceLocator,
    scope: printed,
    recipeRevisionId: printed,
    measure: quantity,
    evidence,
    approval,
    decision: approvalRecord.nullable(),
  })
  .superRefine((field, ctx) => {
    if (field.locator.sourceId && field.locator.sourceId !== field.sourceId)
      ctx.addIssue({
        code: 'custom',
        path: ['locator'],
        message: 'Locator refers to a different source',
      })
    if (field.approval !== 'APPROVED') return
    const record = field.decision
    if (
      !record ||
      record.status !== 'APPROVED' ||
      !record.authorization ||
      record.field !== field.field ||
      record.sourceId !== field.sourceId ||
      record.recipeRevisionId !== field.recipeRevisionId ||
      record.scope !== field.scope ||
      !['VERIFIED_SOURCE_OBSERVATION', 'SOURCE_SUPPORTED'].includes(field.evidence)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['decision'],
        message: 'Documented decision must cover the same field, evidence, scope and revision',
      })
  })
export const dataConflict = z.looseObject({
  id: z.string().regex(/^CF-\d{2}$/),
  subject: printed,
  severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
  status: z.enum([
    'PENDING_OWNER_APPROVAL',
    'EVIDENCE_ADDED',
    'INSUFFICIENT_EVIDENCE',
    'RESOLUTION_PROPOSED',
  ]),
  operationalApproval: privateStatus,
  affectedIds: z.array(printed),
  newEvidence: z.array(
    z.looseObject({ locator: sourceLocator, observedValue: z.union([z.string(), z.number()]) }),
  ),
})
export const recipeMapping = z.looseObject({
  skuId,
  recipeId: legacyId,
  matchStatus: z.enum(['CANDIDATE_MATCH', 'AMBIGUOUS_MATCH', 'SOURCE_SUPPORTED_MATCH']),
  relationship: z.enum([
    'SAME_RECIPE_CANDIDATE',
    'RELATED_WHOLE_PREPARATION',
    'LEGACY_COMBINED_CARD_CANDIDATE',
    'RELATED_WHOLE_ASSEMBLY',
  ]),
  recipeLocator: sourceLocator,
  skuLocators: z.array(sourceLocator).min(1),
  approvalStatus: privateStatus,
})
export const ingredient = z.looseObject({
  id: materialId,
  name: printed,
  observedStates: z.array(printed).min(1),
  stateStatus: printed,
  sourceLocators: z.array(sourceLocator).min(1),
})
export const materialVariant = z.strictObject({
  id: printed,
  materialId,
  state: printed,
  evidence: z.literal('UNVERIFIED'),
})
export const ingredientUse = z.looseObject({
  id: printed,
  recipeId: legacyId,
  materialId,
  nameRaw: printed,
  quantityRaw: z.union([z.string(), z.array(z.number())]),
  locator: sourceLocator,
  approvedRelationship: z.null(),
  candidatePreparationId: legacyId.nullable(),
  candidateTechnicalMaterialId: printed.nullable(),
  conflictIds: z.array(printed),
})
export const setComponent = z.looseObject({
  setRecipeId: legacyId,
  componentRecipeId: legacyId,
  nameRaw: printed,
  portionRaw: printed,
  portionFactor: z.number().positive(),
  locator: sourceLocator,
  approvalStatus: privateStatus,
})
export const legacyStep = z.union([
  z.string().min(1),
  z.strictObject({ t: z.string().min(1), timer: z.int().nonnegative(), tl: printed }),
])
export const preparationStep = z.strictObject({
  id: printed,
  revisionId: printed,
  position: z.int().nonnegative(),
  original: legacyStep,
  locator: sourceLocator,
  approval: z.literal('NOT_APPROVED'),
})
export const recipeRevision = z.strictObject({
  id: printed,
  recipeId: legacyId,
  sourceId,
  locator: sourceLocator,
  documentRevision: printed.nullable(),
  approval: z.literal('NOT_APPROVED'),
})
export const preparationProcedure = z.strictObject({
  id: printed,
  revisionId: printed,
  equipmentId: printed.nullable(),
  steps: z.array(preparationStep),
  batchTable: batchTable.nullable(),
})
export const storageCondition = z.strictObject({
  id: printed,
  original: z.string(),
  temperature: quantity.nullable(),
})
export const shelfLifeRule = z.strictObject({
  id: printed,
  locator: sourceLocator,
  originalRow: z.array(z.string()),
  storageConditionId: printed.nullable(),
  duration: quantity.nullable(),
  approval: z.literal('NOT_APPROVED'),
})
export const defrostProcedure = z.looseObject({
  id: legacyId,
  name: printed,
  steps: z.array(legacyStep),
})
export const assortmentCluster = z.enum(['Низкий', 'Базовый', 'Высокий', 'по АП'])
export const clusterMembership = z.strictObject({
  skuId,
  cluster: assortmentCluster,
  source: z.enum(['WORKBOOK', 'GUIDE']),
  status: z.enum(['OBSERVED_TIER', 'DERIVED_CUMULATIVE', 'SOURCE_SUPPORTED', 'UNVERIFIED']),
  locator: sourceLocator,
})
export const store = z.looseObject({
  storeCode: z.string().regex(/^[A-Za-zА-Яа-я0-9-]+$/),
  sapCode: z.string().min(1).nullable(),
  name: printed,
  locator: sourceLocator,
  cluster: z.null(),
  addressProgramEligibility: z.null(),
})
export const storeEligibility = z.looseObject({
  sapCode: z.string().min(1),
  storeName: printed,
  source: sourceLocator,
  currentEligibilityVerified: z.literal(false),
  clusterMembership: z.null(),
})
export const addressProgram = z.strictObject({
  id: printed,
  productPlus: z.array(plu),
  historicalStoreObservations: z.array(storeEligibility),
  currentEligibility: z.literal('UNVERIFIED'),
})
const assetProperties = {
  productName: printed,
  pixelWidth: positive,
  pixelHeight: positive,
  sha256: digest,
  source: sourceLocator,
  approvalStatus: privateStatus,
}
export const productImage = z.looseObject({
  ...assetProperties,
  id: z.string().regex(/^photo:[a-z0-9:-]+$/),
  plu: plu.nullable(),
  path: z.string().regex(/^data\/staging\/assets\/products\/[a-z0-9-]+\.png$/),
  candidatePlus: z.array(plu).optional(),
})
export const qrCodeRecord = z.looseObject({
  ...assetProperties,
  id: z.string().regex(/^qr:[a-z0-9:-]+$/),
  printedPlu: plu,
  path: z.string().regex(/^data\/staging\/assets\/qr\/[a-z0-9-]+\.png$/),
  decodedPayload: z.string().nullable(),
  authorization: z.literal('PRIVATE_REFERENCE_ONLY'),
})
export const operationalDocument = z.looseObject({
  id: z.string().regex(/^guide:[a-z0-9-]+$/),
  title: printed,
  source: z.looseObject({ sourceId, sha256: digest }),
  documentRevision: printed.nullable(),
  approvalStatus: privateStatus,
})

export type SourceLocator = z.infer<typeof sourceLocator>
export type SourceDocument = z.infer<typeof sourceDocument>
export type FieldObservation = z.infer<typeof fieldObservation>
export type ApprovalRecord = z.infer<typeof approvalRecord>
export type DataConflict = z.infer<typeof dataConflict>
export type RecipeMapping = z.infer<typeof recipeMapping>
export type Ingredient = z.infer<typeof ingredient>
export type IngredientUse = z.infer<typeof ingredientUse>
export type MaterialVariant = z.infer<typeof materialVariant>
export type RecipeRevision = z.infer<typeof recipeRevision>
export type PreparationProcedure = z.infer<typeof preparationProcedure>
export type PreparationStep = z.infer<typeof preparationStep>
export type DefrostProcedure = z.infer<typeof defrostProcedure>
export type StorageCondition = z.infer<typeof storageCondition>
export type ShelfLifeRule = z.infer<typeof shelfLifeRule>
export type AssortmentCluster = z.infer<typeof assortmentCluster>
export type ClusterMembership = z.infer<typeof clusterMembership>
export type Store = z.infer<typeof store>
export type StoreEligibility = z.infer<typeof storeEligibility>
export type AddressProgram = z.infer<typeof addressProgram>
export type ProductImage = z.infer<typeof productImage>
export type QRCodeRecord = z.infer<typeof qrCodeRecord>
export type OperationalDocument = z.infer<typeof operationalDocument>

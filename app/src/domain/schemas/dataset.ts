import { z } from 'zod'

z.config({ jitless: true })
// Validate without modifying the printed label.
export const printed = z
  .string()
  .min(1)
  .max(512)
  .refine((v) => v.trim().length > 0)
export const plu = z.string().regex(/^[0-9]{1,18}$/)
export const skuId = z.string().regex(/^sku:[0-9]{1,18}$/)
export const legacyId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,80}$/)
export const digest = z.string().regex(/^[a-f0-9]{64}$/)
export const evidence = z.enum([
  'VERIFIED_SOURCE_OBSERVATION',
  'SOURCE_SUPPORTED',
  'CANDIDATE',
  'AMBIGUOUS',
  'CONFLICT',
  'MISSING',
  'UNVERIFIED',
])
export const approval = z.enum(['NOT_APPROVED', 'PENDING_APPROVAL', 'APPROVED', 'EXCLUDED'])
export const match = z.enum([
  'CANDIDATE_MATCH',
  'AMBIGUOUS_MATCH',
  'SOURCE_SUPPORTED_MATCH',
  'UNMATCHED',
])
export const form = z.enum([
  'SALES_PRODUCT',
  'INDIVIDUAL_SALES_PORTION',
  'SET',
  'WHOLE_PRODUCT',
  'SHAVERMA',
  'SHAWARMA',
])
export const productIdentifier = z.strictObject({ scheme: z.literal('PLU'), value: plu })
export const salesProduct = z.strictObject({
  id: skuId,
  plu,
  name: printed,
  identityType: form,
  recipeStatus: match,
  operationalRecipeAvailable: z.literal(false),
})
export const recipe = z.strictObject({
  id: legacyId,
  name: printed,
  categoryId: legacyId,
  tabId: legacyId,
})
export const category = z.strictObject({
  id: legacyId,
  title: printed,
  tabs: z.array(z.tuple([legacyId, printed])).max(100),
})
export const datasetVersion = z.string().regex(/^pilot-[a-f0-9]{64}$/)
export const datasetManifest = z.strictObject({
  schemaVersion: z.literal(1),
  version: datasetVersion,
  classification: z.literal('DEVELOPMENT_ONLY'),
  approvalStatus: z.literal('NOT_APPROVED_FOR_OPERATIONAL_USE'),
})
export const dataset = z.strictObject({
  manifest: datasetManifest,
  products: z.array(salesProduct).min(1).max(5000),
  recipes: z.array(recipe).max(5000),
  categories: z.array(category).max(100),
  operationalValues: z.tuple([]),
  approvedInstructions: z.tuple([]),
})
export type SalesProduct = z.infer<typeof salesProduct>
export type ProductIdentifier = z.infer<typeof productIdentifier>
export type Recipe = z.infer<typeof recipe>
export type Dataset = z.infer<typeof dataset>
export type DatasetManifest = Dataset['manifest']
export type DatasetVersion = DatasetManifest['version']
export type Evidence = z.infer<typeof evidence>
export type Match = z.infer<typeof match>
export type Form = z.infer<typeof form>

export const mappingEvidence: Record<Match, Evidence> = {
  CANDIDATE_MATCH: 'CANDIDATE',
  AMBIGUOUS_MATCH: 'AMBIGUOUS',
  SOURCE_SUPPORTED_MATCH: 'SOURCE_SUPPORTED',
  UNMATCHED: 'MISSING',
}
export const formLabels: Record<Form, string> = {
  SALES_PRODUCT: 'Товар',
  INDIVIDUAL_SALES_PORTION: 'Отдельная порция',
  SET: 'Сет',
  WHOLE_PRODUCT: 'Целое изделие',
  SHAVERMA: 'Шаверма',
  SHAWARMA: 'Шаурма',
}
export const matchLabels: Record<Match, string> = {
  CANDIDATE_MATCH: 'Возможное соответствие',
  AMBIGUOUS_MATCH: 'Неоднозначное соответствие',
  SOURCE_SUPPORTED_MATCH: 'Связь подтверждена источником',
  UNMATCHED: 'Соответствие не найдено',
}

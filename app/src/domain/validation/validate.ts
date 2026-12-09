import { dataset, type Dataset } from '../schemas/dataset.ts'

export interface ValidationIssue {
  code: string
  entityId: string | null
  fieldPath: string
  explanation: string
  severity: 'error'
}
export function issue(
  code: string,
  fieldPath: string,
  explanation: string,
  entityId: string | null = null,
): ValidationIssue {
  return { code, entityId, fieldPath, explanation, severity: 'error' }
}
export class ValidationError extends Error {
  readonly issues: ValidationIssue[]
  constructor(issues: ValidationIssue[]) {
    super(issues.map((i) => i.code + ' ' + i.fieldPath + ' ' + i.explanation).join('\n'))
    this.issues = issues
  }
}
function fieldAt(input: unknown, key: PropertyKey): unknown {
  if (typeof input === 'object' && input !== null && Object.hasOwn(input, key))
    return Reflect.get(input, key)
}
export function entityAt(input: unknown, path: PropertyKey[]) {
  let node = input
  let id: string | null = null
  for (const key of path) {
    for (const identity of ['id', 'skuId', 'entityId']) {
      const candidate = fieldAt(node, identity)
      if (typeof candidate === 'string') {
        id = candidate
        break
      }
    }
    node = fieldAt(node, key)
  }
  return id
}
export function checkRelations(data: Dataset): ValidationIssue[] {
  const errors: ValidationIssue[] = []
  function unique(values: string[], path: string) {
    const seen = new Set<string>()
    values.forEach((v, i) => {
      if (seen.has(v)) errors.push(issue('DUPLICATE_ID', path + '.' + i, 'Identifier occurs twice', v))
      seen.add(v)
    })
  }
  for (const key of ['products', 'recipes', 'categories'] as const)
    unique(
      data[key].map((r) => r.id),
      key,
    )
  unique(
    data.products.map((p) => p.plu),
    'products.plu',
  )
  const tabs = new Map(
    data.categories.map((c, i) => {
      const ids = c.tabs.map((t) => t[0])
      unique(ids, 'categories.' + i + '.tabs')
      return [c.id, new Set(ids)] as const
    }),
  )
  data.products.forEach((p, i) => {
    if (p.id !== 'sku:' + p.plu)
      errors.push(
        issue('IDENTITY_MISMATCH', 'products.' + i + '.plu', 'PLU must match the SKU ID', p.id),
      )
  })
  data.recipes.forEach((r, i) => {
    if (!tabs.get(r.categoryId)?.has(r.tabId))
      errors.push(issue('MISSING_REFERENCE', 'recipes.' + i + '.tabId', 'Unknown category or tab', r.id))
  })
  return errors
}
export function validateDataset(input: unknown): Dataset {
  const parsed = dataset.safeParse(input)
  if (!parsed.success)
    throw new ValidationError(
      parsed.error.issues.map((i) =>
        issue(
          i.path.join('.') === 'manifest.schemaVersion' ? 'INCOMPATIBLE_SCHEMA' : 'INVALID_STRUCTURE',
          i.path.join('.'),
          i.message,
          entityAt(input, i.path),
        ),
      ),
    )
  const errors = checkRelations(parsed.data)
  if (errors.length) throw new ValidationError(errors)
  return parsed.data
}
export const maxImportBytes = 512 * 1024
export function parseDataset(raw: string): Dataset {
  if (raw.length > maxImportBytes || new TextEncoder().encode(raw).length > maxImportBytes)
    throw new ValidationError([issue('SIZE_LIMIT', '', 'Dataset exceeds byte limit')])
  let input: unknown
  try {
    input = JSON.parse(raw)
  } catch {
    throw new ValidationError([issue('INVALID_JSON', '', 'Invalid JSON')])
  }
  return validateDataset(input)
}

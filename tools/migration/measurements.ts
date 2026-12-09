import type { FieldObservation } from '../../contracts/evidence.ts'
import { quantity, type Quantity } from '../../contracts/quantities.ts'

const roles = new Map<string, Quantity['basis']>([
  ['grossMass', 'GROSS_MASS'],
  ['netMass', 'NET_MASS'],
  ['finishedMass', 'FINISHED_MASS'],
  ['coldProcessingLoss', 'PROCESS_LOSS'],
  ['thermalProcessingLoss', 'PROCESS_LOSS'],
  ['documentedSalePortionMass', 'COMMERCIAL_SALES_WEIGHT'],
  // A number printed in a title or a historical card header has no verified measurement basis.
  ['productTitleDeclaredMass', 'UNKNOWN'],
  ['legacyCardNominalMass', 'UNKNOWN'],
])
export function measurement(o: FieldObservation): Quantity | null {
  let basis = roles.get(o.field)
  let original = o.originalValue
  if (
    o.field === 'manufacturingYield' &&
    original &&
    typeof original === 'object' &&
    !Array.isArray(original)
  ) {
    basis =
      original.kind === 'PRODUCTION_YIELD'
        ? 'PRODUCTION_YIELD'
        : original.kind === 'FINISHED_MASS_TOTAL'
          ? 'FINISHED_MASS'
          : 'UNKNOWN'
    original = original.rawValue ?? null
  }
  if (!basis || typeof original !== 'string') return null
  return quantity.parse({
    basis,
    original,
    unit: o.unit === 'g' || o.unit === '%' ? o.unit : 'UNKNOWN',
    value:
      typeof o.normalizedValue === 'number'
        ? { kind: 'exact', amount: o.normalizedValue }
        : { kind: 'unknown' },
  })
}

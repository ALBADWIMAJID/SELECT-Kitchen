import { z } from 'zod'
export const quantityUnit = z.enum([
  'g',
  'kg',
  'piece',
  'portion',
  's',
  'min',
  'h',
  'day',
  '°C',
  '%',
  'UNKNOWN',
])
export const quantity = z
  .strictObject({
    original: z.string().min(1),
    unit: quantityUnit,
    basis: z.enum([
      'GROSS_MASS',
      'NET_MASS',
      'FINISHED_MASS',
      'PRODUCTION_YIELD',
      'COMMERCIAL_SALES_WEIGHT',
      'PORTION_COUNT',
      'NOMINAL_BATCH_SIZE',
      'RAW_INPUT',
      'PROCESS_LOSS',
      'PREPARATION_REMAINDER',
      'DURATION',
      'TEMPERATURE',
      'UNKNOWN',
    ]),
    value: z.discriminatedUnion('kind', [
      z.strictObject({ kind: z.literal('unknown') }),
      z.strictObject({ kind: z.literal('exact'), amount: z.number() }),
      z.strictObject({ kind: z.literal('range'), min: z.number(), max: z.number() }),
    ]),
  })
  .superRefine((q, ctx) => {
    const v = q.value
    if (v.kind === 'unknown') return
    const [min, max] = v.kind === 'exact' ? [v.amount, v.amount] : [v.min, v.max]
    if (min > max || (q.unit === '°C' ? min < -273.15 : min < 0) || (q.unit === '%' && max > 100))
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'Invalid measurement bounds' })
  })
const column = z.array(z.number().nonnegative()).min(1)
export const batchTable = z
  .strictObject({
    sizes: column,
    unit: z.string().optional(),
    def: z.int().nonnegative().optional(),
    note: z.string().optional(),
    rows: z.array(z.tuple([z.string().min(1), column])),
    extra: z.strictObject({ out: column, rest: column }).optional(),
  })
  .refine(
    (t) =>
      t.rows.every((r) => r[1].length === t.sizes.length) &&
      (!t.extra || [t.extra.out, t.extra.rest].every((c) => c.length === t.sizes.length)) &&
      (t.def === undefined || t.def < t.sizes.length),
    'Preset table dimensions differ',
  )
export type Quantity = z.infer<typeof quantity>
export type BatchTable = z.infer<typeof batchTable>

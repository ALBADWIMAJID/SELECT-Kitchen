import { describe, expect, it } from 'vitest'
import { fixture, raw } from '../fixtures/pilot.ts'
import {
  checkRelations,
  maxImportBytes,
  parseDataset,
  validateDataset,
  ValidationError,
} from '../../app/src/domain/validation/validate.ts'
import { publishedSnapshot } from '../../app/src/domain/publication/policy.ts'
import { approvalRecord, criticalParameter, sourceLocator } from '../../contracts/evidence.ts'
import { batchTable, quantity } from '../../contracts/quantities.ts'
import { parseRoute } from '../../app/src/app/router.ts'
import { Catalog } from '../../app/src/data/repositories/catalog.ts'
describe('metadata envelope', () => {
  it('accepts the pinned release', async () =>
    expect((await publishedSnapshot(raw)).products).toHaveLength(75))
  it('returns structured errors for a malformed nested product', () => {
    const d = fixture(),
      p = d.products[0]!
    try {
      validateDataset({ ...d, products: [{ ...p, plu: 99 }] })
      throw Error('accepted')
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError)
      expect(e).toMatchObject({
        issues: [
          {
            code: 'INVALID_STRUCTURE',
            entityId: p.id,
            fieldPath: 'products.0.plu',
            severity: 'error',
            explanation: expect.any(String),
          },
        ],
      })
    }
  })
  it('rejects duplicate IDs', () => {
    const d = fixture()
    d.recipes.push(d.recipes[0]!)
    expect(() => validateDataset(d)).toThrow('DUPLICATE_ID')
  })
  it('detects an absent category/tab', () => {
    const d = fixture()
    d.recipes[0]!.tabId = 'missing'
    expect(checkRelations(d)[0]?.code).toBe('MISSING_REFERENCE')
  })
  it('preserves leading zeroes and checks the PLU namespace', () => {
    const d = fixture()
    const p = d.products[0]!
    p.plu = '0007'
    p.id = 'sku:0007'
    expect(validateDataset(d).products[0]?.plu).toBe('0007')
    p.id = 'sku:7'
    expect(() => validateDataset(d)).toThrow('IDENTITY_MISMATCH')
  })
  it('rejects a future schema', () => {
    const d = fixture()
    expect(() => validateDataset({ ...d, manifest: { ...d.manifest, schemaVersion: 9 } })).toThrow(
      'INCOMPATIBLE_SCHEMA',
    )
  })
  it('rejects instructions, unknown fields and a claimed approval', () => {
    const d = fixture(),
      p = d.products[0]!
    for (const input of [
      { ...d, approvedInstructions: ['fixture'] },
      { ...d, products: [{ ...p, storage: 'fixture' }] },
      { ...d, approved: true },
      { ...d, products: [{ ...p, operationalRecipeAvailable: true }] },
    ])
      expect(() => validateDataset(input)).toThrow(ValidationError)
  })
  it('rejects injected text even in an allowed title field', async () => {
    const d = fixture()
    d.products[0]!.name = 'Синтетическое постороннее значение'
    await expect(Catalog.open(JSON.stringify(d))).rejects.toThrow('UNTRUSTED_CONTENT')
  })
  it('rejects malformed or oversized JSON before accepting an import', () => {
    expect(() => parseDataset('{')).toThrow('INVALID_JSON')
    expect(() => parseDataset('я'.repeat(maxImportBytes / 2 + 1))).toThrow('SIZE_LIMIT')
  })
})
describe('evidence and measurements', () => {
  const base = {
    original: 'от −8 до −3 °C',
    unit: '°C',
    basis: 'TEMPERATURE',
    value: { kind: 'range', min: -8, max: -3 },
  }
  it('retains the original range and ambiguous text', () => {
    expect(quantity.parse(base)).toEqual(base)
    const ambiguous = {
      original: 'по упаковке',
      unit: 'UNKNOWN',
      basis: 'UNKNOWN',
      value: { kind: 'unknown' },
    }
    expect(quantity.parse(ambiguous)).toEqual(ambiguous)
  })
  it('rejects unsupported units, inverted ranges and negative masses', () => {
    for (const data of [
      { ...base, unit: 'buckets' },
      { ...base, value: { kind: 'range', min: 7, max: 3 } },
      { ...base, unit: 'g' },
    ])
      expect(quantity.safeParse(data).success).toBe(false)
  })
  it('requires aligned preset batch columns', () =>
    expect(batchTable.safeParse({ sizes: [1, 2], rows: [['тест', [1]]] }).success).toBe(false))
  it('requires exact locators and a documented approval', () => {
    const location = { filename: 'fixture.pdf', page: 1, section: 'Tests' }
    const r = {
      id: 'approval:test',
      status: 'APPROVED',
      field: 'test',
      sourceId: 'src:0000000000000000',
      locator: location,
      scope: 'fixture',
      recipeRevisionId: 'revision:test:1',
      authorization: null,
    }
    expect(approvalRecord.safeParse(r).success).toBe(false)
    expect(approvalRecord.safeParse({ ...r, status: 'PENDING_APPROVAL' }).success).toBe(true)
    expect(sourceLocator.safeParse({ filename: 'fixture.pdf' }).success).toBe(false)
    const parameter = {
      id: 'parameter:fixture', field: r.field, sourceId: r.sourceId, locator: location, scope: r.scope,
      recipeRevisionId: r.recipeRevisionId, measure: base, evidence: 'SOURCE_SUPPORTED', approval: 'APPROVED',
      decision: { ...r, authorization: { authorityId: 'fixture-owner', decisionDocumentId: r.sourceId,
        decisionLocator: location, signedDigest: 'a'.repeat(64) } },
    }
    expect(criticalParameter.safeParse(parameter).success).toBe(true)
    expect(criticalParameter.safeParse({ ...parameter, scope: 'different-scope' }).success).toBe(false)
    expect(criticalParameter.safeParse({ ...parameter, decision: null }).success).toBe(false)
    expect(() => validateDataset({ ...fixture(), operationalValues: [parameter] })).toThrow(ValidationError)
  })
})
it('guards route shapes and preserves legacy recipe routes', () => {
  expect(parseRoute('#/r/pz-pepperoni')).toEqual({ page: 'recipe', id: 'pz-pepperoni' })
  for (const hash of ['#/product/123', '#/product/sku:2/extra', '#/r/%', '#/settings/unknown'])
    expect(parseRoute(hash)).toEqual({ page: 'missing' })
})

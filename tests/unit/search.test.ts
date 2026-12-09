import { beforeAll, describe, expect, it } from 'vitest'
import { LocalSearch, normalizeText } from '../../app/src/data/search/local.ts'
import { Catalog } from '../../app/src/data/repositories/catalog.ts'
import { raw } from '../fixtures/pilot.ts'

let repo: Catalog
beforeAll(async () => {
  repo = await Catalog.open(raw)
})
describe('permitted catalog search', () => {
  it('looks up exact PLU as a string', () =>
    expect(repo.search.find('78039349')[0]).toMatchObject({ id: 'sku:78039349', kind: 'product' }))
  it('normalizes Russian case, width, е/ё and whitespace', () => {
    expect(normalizeText('  ПЕЧЁНЫЙ　 СЫР ')).toBe('печеный сыр')
    expect(repo.search.find(' ПиЦцА  ПЕППЕРОНИ   920г ')[0]?.plu).toBe('78037901')
    expect(repo.search.find('７８０３９３４９')[0]?.plu).toBe('78039349')
  })
  it('keeps whole and slice separate', () =>
    expect(
      repo.search
        .find('мексиканская')
        .filter((r) => r.kind === 'product')
        .map((r) => r.plu)
        .sort(),
    ).toEqual(['78039348', '78039349']))
  it('keeps Шаурма and Шаверма separate', () => {
    expect(repo.search.find('шаверма мини')[0]?.plu).toBe('78037927')
    expect(repo.search.find('шаурма мини')[0]?.plu).toBe('78037928')
  })
  it('indexes permitted category and legacy recipe text', () => {
    expect(repo.search.find('Сэндвичи КОК').some((r) => r.kind === 'recipe')).toBe(true)
    expect(repo.search.find('Пицца Пепперони').some((r) => r.id === 'pz-pepperoni')).toBe(true)
  })
  it('returns no matches for a blank, unknown or restricted field', () => {
    for (const q of [
      '',
      '  ',
      'яяяxxx',
      'cropRegionPoints',
      'DF-TEST-PRIVATE',
      'перекладываем в гастроёмкость',
    ])
      expect(repo.search.find(q)).toEqual([])
  })
  it('returns detached records and filters form and evidence independently', () => {
    const p = repo.byPlu('78039349')!
    p.name = 'fixture'
    expect(repo.byId(p.id)?.name).not.toBe('fixture')
    expect(repo.products({ mapping: 'AMBIGUOUS' })).toHaveLength(8)
    expect(repo.products({ category: 'SET' })).toHaveLength(10)
    expect(repo.recipeMapping('sku:78039349')).toBe('CANDIDATE_MATCH')
    expect(repo.version().classification).toBe('DEVELOPMENT_ONLY')
  })
})
it('ranks exact PLU, exact title, prefix, substring, verified alias, then other text', () => {
  const q = '42'
  const idx = new LocalSearch([
    { kind: 'product', id: 'other', title: 'Товар', ingredientLabels: [q] },
    {
      kind: 'product',
      id: 'alias',
      title: 'Форма',
      aliases: [{ label: q, evidence: 'VERIFIED_SOURCE_OBSERVATION' }],
    },
    { kind: 'product', id: 'excluded', title: 'Товар', aliases: [{ label: q, evidence: 'CANDIDATE' }] },
    { kind: 'product', id: 'substring', title: 'до 42' },
    { kind: 'product', id: 'prefix', title: '42 А' },
    { kind: 'product', id: 'title', title: q },
    { kind: 'product', id: 'plu', title: 'Образец', plu: q },
  ])
  expect(idx.find(q).map((r) => r.id)).toEqual(['plu', 'title', 'prefix', 'substring', 'alias', 'other'])
})
it('preserves distinct ingredient preparation states and Cyrillic spellings', () => {
  const idx = new LocalSearch([
    { kind: 'ingredient', id: 'raw', title: 'Свёкла сырая' },
    { kind: 'ingredient', id: 'prepared', title: 'Свекла печёная' },
  ])
  expect(idx.find('свекла')).toHaveLength(2)
  expect(idx.find('печеная')[0]?.id).toBe('prepared')
})

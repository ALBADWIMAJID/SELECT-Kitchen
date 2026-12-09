import type { Evidence } from '../../domain/schemas/dataset.ts'

export interface SearchMetadata {
  kind: 'product' | 'recipe' | 'ingredient' | 'document'
  id: string
  title: string
  plu?: string
  category?: string
  ingredientLabels?: readonly string[]
  aliases?: ReadonlyArray<{ label: string; evidence: Evidence }>
}
export interface SearchResult {
  kind: SearchMetadata['kind']
  id: string
  title: string
  plu?: string
}
export const normalizeText = (text: string) =>
  text.normalize('NFKC').toLowerCase().replaceAll('ё', 'е').replace(/\s+/gu, ' ').trim()
export class LocalSearch {
  private readonly rows
  constructor(records: readonly SearchMetadata[]) {
    this.rows = records.map((record) => ({
      result: { id: record.id, title: record.title, kind: record.kind, plu: record.plu },
      title: normalizeText(record.title),
      aliases: (record.aliases ?? [])
        .filter((a) => a.evidence === 'VERIFIED_SOURCE_OBSERVATION')
        .map((a) => normalizeText(a.label)),
      other: [record.category ?? '', ...(record.ingredientLabels ?? [])].map(normalizeText),
    }))
  }
  find(query: string): SearchResult[] {
    const q = normalizeText(query)
    if (!q) return []
    const hits: { rank: number; result: SearchResult }[] = []
    for (const row of this.rows) {
      const product = row.result.kind === 'product'
      let rank: number
      if (product && row.result.plu === q) rank = 0
      else if (product && row.title === q) rank = 1
      else if (product && row.title.startsWith(q)) rank = 2
      else if (product && row.title.includes(q)) rank = 3
      else if (row.aliases.some((a) => a.includes(q))) rank = 4
      else if ((!product && row.title.includes(q)) || row.other.some((t) => t.includes(q))) rank = 5
      else continue
      hits.push({ rank, result: row.result })
    }
    hits.sort(
      (a, b) =>
        a.rank - b.rank ||
        compare(a.result.title, b.result.title) ||
        compare(a.result.kind, b.result.kind) ||
        compare(a.result.id, b.result.id),
    )
    return hits.map((h) => ({ ...h.result }))
  }
}
function compare(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}

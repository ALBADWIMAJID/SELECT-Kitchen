import { assetPath, reviewSchema, type ReviewData } from '../../domain/schemas/review.ts'
import { reviewDigest } from '../review-pin.ts'
import { LocalSearch, normalizeText } from '../search/local.ts'
import type { Catalog } from './catalog.ts'

export function reviewAsset(path: string) {
  const validated = assetPath.parse(path)
  return reviewUrl(validated)
}
export function parseReview(raw: string, catalog: Catalog) {
  const data = reviewSchema.parse(JSON.parse(raw))
  const unique = (ids: string[]) => new Set(ids).size === ids.length
  const recipes = [...data.legacy.RECIPES, ...data.legacy.SAND_INFO, ...data.legacy.DEFROST]
  const ids = new Set(recipes.map((r) => r.id))
  const sales = new Set(catalog.products().map((p) => p.plu))
  if (
    !unique(recipes.map((r) => r.id)) ||
    !unique(data.products.map((p) => p.plu)) ||
    data.products.length !== sales.size ||
    data.products.some((p) => catalog.byPlu(p.plu)?.name !== p.name || p.id !== 'sku:' + p.plu) ||
    data.legacy.RECIPES.length !== catalog.recipes().length ||
    data.legacy.RECIPES.some((r) => catalog.recipe(r.id)?.name !== r.name) ||
    data.mappings.some((m) => !ids.has(m.recipeId) || !catalog.byId(m.skuId)) ||
    data.photos.some((p) => p.plu !== null && !sales.has(p.plu)) ||
    !unique(data.qr.map((q) => q.printedPlu)) ||
    data.qr.some((q) => q.decodedPayload !== q.printedPlu || !sales.has(q.printedPlu)) ||
    data.pick.some(
      (p) =>
        !data.qr.some((q) => q.id === p.qrId && q.printedPlu === p.plu) ||
        !data.photos.some((a) => a.id === p.photoId && a.plu === p.plu),
    ) ||
    [
      ...data.photos.flatMap((p) => [p.asset, p.thumb]),
      ...data.qr.map((q) => q.asset),
      ...data.documents.map((d) => d.asset),
    ].some((p) => !Object.hasOwn(data.assets, p))
  ) {
    throw new Error('Review release relations are invalid')
  }
  for (const card of recipes) {
    if (card.ing?.some((row) => row.length < 2 || (row[2] && !ids.has(row[2]))))
      throw Error('Invalid ingredient row')
    const batch = card.batch
    if (
      batch &&
      (batch.rows.some(([, column]) => column.length !== batch.sizes.length) ||
        (batch.extra &&
          [batch.extra.out, batch.extra.rest].some((c) => c.length !== batch.sizes.length)) ||
        (batch.def !== undefined && batch.def >= batch.sizes.length))
    )
      throw Error('Invalid batch table')
  }
  return data
}
export class ReviewRepository {
  readonly data: ReviewData
  readonly cards
  readonly search: LocalSearch
  constructor(data: ReviewData, catalog: Catalog) {
    this.data = data
    this.cards = [...data.legacy.RECIPES, ...data.legacy.SAND_INFO, ...data.legacy.DEFROST]
    this.search = new LocalSearch([
      ...catalog
        .products()
        .map((p) => ({
          kind: 'product' as const,
          id: p.id,
          plu: p.plu,
          title: p.name,
          category: this.category(p.plu),
          aliases: data.products
            .find((row) => row.plu === p.plu)
            ?.sources.flatMap((s) =>
              typeof s.rawName === 'string' && normalizeText(s.rawName) !== normalizeText(p.name)
                ? [{ label: s.rawName, evidence: 'VERIFIED_SOURCE_OBSERVATION' as const }]
                : [],
            ),
        })),
      ...this.cards.map((r) => ({
        kind: 'recipe' as const,
        id: r.id,
        title: r.name,
        category: r.cat ? data.legacy.CATS[r.cat]?.title : 'Разморозка',
        ingredientLabels: r.ing?.flatMap((i) => i[0] ?? []),
      })),
      ...data.documents.map((d) => ({ kind: 'document' as const, id: d.id, title: d.filename })),
    ])
  }
  category(plu: string) {
    return this.data.workbook.find((p) => p.plu === plu)?.category ?? undefined
  }
  productPhoto(plu: string) {
    return this.data.photos.find((p) => p.plu === plu)
  }
  related(recipeId: string) {
    return this.data.mappings.filter((m) => m.recipeId === recipeId)
  }
  conflicts(ids: string[]) {
    return this.data.conflicts.conflicts.filter((c) => c.affectedIds.some((id) => ids.includes(id)))
  }
}
export async function loadReview(catalog: Catalog) {
  const response = await fetch(reviewAssetEntry(), { credentials: 'same-origin', redirect: 'error' })
  if (!response.ok || !response.body) throw new Error('Review release unavailable')
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let raw = ''
  let size = 0
  try {
    for (;;) {
      const part = await reader.read()
      if (part.done) break
      size += part.value.byteLength
      if (size > 2_000_000) {
        await reader.cancel()
        throw Error('Review release exceeds size limit')
      }
      raw += decoder.decode(part.value, { stream: true })
    }
    raw += decoder.decode()
  } finally {
    reader.releaseLock()
  }
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  if (
    Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('') !== reviewDigest
  )
    throw Error('Review digest differs')
  return new ReviewRepository(parseReview(raw, catalog), catalog)
}
function reviewAssetEntry() {
  return reviewUrl('content.json')
}
function reviewUrl(path: string) {
  const url = new URL(import.meta.env.BASE_URL + 'review/' + path, document.baseURI)
  if (import.meta.env.PROD) url.searchParams.set('revision', reviewDigest)
  return url.href
}

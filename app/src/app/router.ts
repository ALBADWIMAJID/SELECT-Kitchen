import { legacyId, skuId } from '../domain/schemas/dataset.ts'
export const collectionPages = [
  'catalog',
  'search',
  'settings',
  'more',
  'recipes',
  'preparations',
  'shelf',
  'defrost',
  'batches',
  'timers',
  'assortment',
  'pick',
  'documents',
  'favorites',
] as const
export type Route =
  | { page: 'home' | (typeof collectionPages)[number] | 'missing' }
  | { page: 'recipes'; category: string; tab?: string }
  | { page: 'product' | 'recipe' | 'document' | 'qr'; id: string }
export function parseRoute(hash: string): Route {
  if (!hash || hash === '#/' || hash === '#') return { page: 'home' }
  if (hash.length > 150) return { page: 'missing' }
  for (const page of collectionPages) if (hash === '#/' + page) return { page }
  const parts = hash.split('/')
  const id = parts[2]
  if (
    (parts.length === 3 || parts.length === 4) &&
    parts[0] === '#' &&
    parts[1] === 'recipes' &&
    id &&
    legacyId.safeParse(id).success &&
    (parts.length === 3 || legacyId.safeParse(parts[3]).success)
  ) return { page: 'recipes', category: id, tab: parts[3] }
  if (parts.length === 3 && parts[0] === '#' && id) {
    if (parts[1] === 'product' && skuId.safeParse(id).success) return { page: 'product', id }
    if (parts[1] === 'qr' && skuId.safeParse(id).success) return { page: 'qr', id }
    if (parts[1] === 'r' && legacyId.safeParse(id).success) return { page: 'recipe', id }
    if (parts[1] === 'document' && /^src:[a-f0-9]{16}$/.test(id)) return { page: 'document', id }
  }
  return { page: 'missing' }
}

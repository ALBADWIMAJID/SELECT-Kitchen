import { legacyId, skuId } from '../domain/schemas/dataset.ts'
export type Route =
  | { page: 'home' | 'catalog' | 'search' | 'settings' | 'missing' }
  | { page: 'product' | 'recipe'; id: string }
export function parseRoute(hash: string): Route {
  if (!hash || hash === '#/' || hash === '#') return { page: 'home' }
  if (hash.length > 150) return { page: 'missing' }
  for (const page of ['catalog', 'search', 'settings'] as const)
    if (hash === '#/' + page) return { page }
  const parts = hash.split('/')
  const id = parts[2]
  if (parts.length === 3 && parts[0] === '#' && id) {
    if (parts[1] === 'product' && skuId.safeParse(id).success) return { page: 'product', id }
    if (parts[1] === 'r' && legacyId.safeParse(id).success) return { page: 'recipe', id }
  }
  return { page: 'missing' }
}

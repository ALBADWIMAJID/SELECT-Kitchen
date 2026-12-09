import type {
  DatasetManifest,
  Evidence,
  Form,
  Match,
  Recipe,
  SalesProduct,
} from '../../domain/schemas/dataset.ts'

export interface ProductRepository {
  byId(id: string): SalesProduct | undefined
  byPlu(plu: string): SalesProduct | undefined
  products(filter?: { category?: Form; mapping?: Evidence }): SalesProduct[]
  recipeMapping(id: string): Match | undefined
  version(): DatasetManifest
}
export interface RecipeRepository {
  recipe(id: string): Recipe | undefined
  recipes(): Recipe[]
}
export interface IngredientRepository {
  relatedIngredients(recipeId: string): ReadonlyArray<{ id: string; name: string }>
}
export interface AssortmentRepository {
  membership(
    source: 'WORKBOOK' | 'GUIDE',
    status: 'OBSERVED_TIER' | 'DERIVED_CUMULATIVE' | 'SOURCE_SUPPORTED' | 'UNVERIFIED',
    tier: 'Низкий' | 'Базовый' | 'Высокий' | 'по АП',
  ): ReadonlyArray<{ skuId: string }>
}
export interface SourceRepository {
  source(id: string): { id: string; filename: string } | undefined
}
export interface DocumentRepository {
  document(id: string): { id: string; title: string } | undefined
}
export type TextScale = 100 | 115 | 130
export interface UserPreferencesRepository {
  scale(): Promise<TextScale | null>
  saveScale(value: TextScale): Promise<void>
}
export type FavoriteKey = `product/${string}` | `recipe/${string}`
export interface FavoritesRepository {
  favorites(): Promise<FavoriteKey[]>
  saveFavorite(key: FavoriteKey, selected: boolean): Promise<void>
}
export interface TimerRepository {
  lookup(
    id: string,
  ): Promise<{ id: string; revisionId: string; stepId: string; deadlineMs: number } | undefined>
}

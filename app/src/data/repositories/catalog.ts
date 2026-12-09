import {
  formLabels,
  mappingEvidence,
  type Dataset,
  type Evidence,
  type Form,
} from '../../domain/schemas/dataset.ts'
import { publishedSnapshot } from '../../domain/publication/policy.ts'
import { LocalSearch } from '../search/local.ts'
import type { ProductRepository, RecipeRepository, IngredientRepository } from './contracts.ts'

export class Catalog implements ProductRepository, RecipeRepository, IngredientRepository {
  private readonly data: Dataset
  private readonly ids
  private readonly plus
  private readonly recipeIds
  readonly search: LocalSearch
  private constructor(data: Dataset) {
    this.data = data
    this.ids = new Map(data.products.map((p) => [p.id, p]))
    this.plus = new Map(data.products.map((p) => [p.plu, p]))
    this.recipeIds = new Map(data.recipes.map((r) => [r.id, r]))
    const categories = new Map(data.categories.map((c) => [c.id, c]))
    this.search = new LocalSearch([
      ...data.products.map((p) => ({
        kind: 'product' as const,
        id: p.id,
        plu: p.plu,
        title: p.name,
        category: formLabels[p.identityType],
      })),
      ...data.recipes.map((r) => ({
        kind: 'recipe' as const,
        id: r.id,
        title: r.name,
        category: categories.get(r.categoryId)?.title,
      })),
    ])
  }
  static async open(raw: string) {
    return new Catalog(await publishedSnapshot(raw))
  }
  byId(id: string) {
    return structuredClone(this.ids.get(id))
  }
  byPlu(plu: string) {
    return structuredClone(this.plus.get(plu))
  }
  products(filter: { category?: Form; mapping?: Evidence } = {}) {
    return structuredClone(
      this.data.products.filter(
        (p) =>
          (!filter.category || p.identityType === filter.category) &&
          (!filter.mapping || mappingEvidence[p.recipeStatus] === filter.mapping),
      ),
    )
  }
  categories() {
    return [...new Set(this.data.products.map((p) => p.identityType))]
  }
  recipeMapping(id: string) {
    return this.ids.get(id)?.recipeStatus
  }
  recipe(id: string) {
    return structuredClone(this.recipeIds.get(id))
  }
  recipes() {
    return structuredClone(this.data.recipes)
  }
  recipeCategory(id: string) {
    return this.data.categories.find((c) => c.id === id)?.title
  }
  version() {
    return { ...this.data.manifest }
  }
  relatedIngredients(): ReadonlyArray<{ id: string; name: string }> {
    return []
  }
}

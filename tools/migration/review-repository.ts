import type {
  AssortmentRepository,
  DocumentRepository,
  IngredientRepository,
  SourceRepository,
} from '../../app/src/data/repositories/contracts.ts'
import type {
  ClusterMembership,
  Ingredient,
  IngredientUse,
  SourceDocument,
  OperationalDocument,
  RecipeMapping,
} from '../../contracts/evidence.ts'

interface PrivateReview {
  memberships: ClusterMembership[]
  materials: { ingredientUses: IngredientUse[]; materials: Ingredient[] }
  sources: SourceDocument[]
  documents: OperationalDocument[]
  mappings: RecipeMapping[]
}
export class ReviewRepository
  implements AssortmentRepository, DocumentRepository, IngredientRepository, SourceRepository
{
  private readonly archive: PrivateReview
  constructor(archive: PrivateReview) {
    this.archive = archive
  }
  membership(
    source: ClusterMembership['source'],
    status: ClusterMembership['status'],
    tier: ClusterMembership['cluster'],
  ) {
    return this.archive.memberships
      .filter((m) => m.source === source && m.status === status && m.cluster === tier)
      .map((m) => ({ skuId: m.skuId, locator: m.locator }))
  }
  relatedIngredients(recipeId: string) {
    const ids = new Set(
      this.archive.materials.ingredientUses
        .filter((u) => u.recipeId === recipeId)
        .map((u) => u.materialId),
    )
    return this.archive.materials.materials
      .filter((m) => ids.has(m.id))
      .map(({ id, name }) => ({ id, name }))
  }
  mappings(skuId: string) {
    return this.archive.mappings
      .filter((m) => m.skuId === skuId)
      .map(({ recipeId, matchStatus, relationship }) => ({ recipeId, matchStatus, relationship }))
  }
  source(id: string) {
    const r = this.archive.sources.find((s) => s.id === id)
    return r && { id: r.id, filename: r.filename }
  }
  document(id: string) {
    const r = this.archive.documents.find((d) => d.id === id)
    return r && { id: r.id, title: r.title }
  }
}

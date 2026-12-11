import type { Catalog } from '../../data/repositories/catalog.ts'
import type { ReviewRepository } from '../../data/repositories/review.ts'
import { normalizeText } from '../../data/search/local.ts'
import { formLabels } from '../../domain/schemas/dataset.ts'
import { searchField, statePanel, statusLabel } from '../../shared/components.ts'
import { el, link } from '../../shared/dom.ts'
import { icon } from '../../shared/icons.ts'
import { productImage } from '../catalog/product-image.ts'
import { referenceLink } from '../reference/library.ts'

export function searchView(
  repo: Catalog,
  review: ReviewRepository,
  value: string,
  change: (s: string) => void,
) {
  const section = el('section', undefined, 'search-page')
  const count = el('p', '', 'meta')
  count.setAttribute('role', 'status')
  const results = el('div', undefined, 'result-groups')
  const idle = el('div', undefined, 'search-results')
  idle.append(
    referenceLink('Рецепты', '#/recipes'),
    referenceLink('Заготовки', '#/preparations'),
    referenceLink('Документы', '#/documents'),
  )
  function refresh(query: string) {
    change(query)
    const term = normalizeText(query)
    idle.hidden = Boolean(term)
    if (!term) {
      count.textContent = 'Поиск по товарам, рецептам и документам'
      results.replaceChildren()
      return
    }
    const hits = review.search.find(query)
    count.textContent = hits.length ? 'Найдено: ' + hits.length : 'Совпадений нет'
    results.replaceChildren()
    const groups = new Map<string, HTMLElement>()
    function group(name: string) {
      const existing = groups.get(name)
      if (existing) return existing
      const section = el('section', undefined, 'search-results')
      section.append(el('h2', name))
      groups.set(name, section)
      results.append(section)
      return section
    }
    for (const h of hits) {
      if (h.kind === 'product') {
        const product = repo.byId(h.id)
        if (!product) continue
        const row = link('', '#/product/' + h.id, 'result search-result product-result')
        const description = el('div', undefined, 'result-copy')
        const meta = el('div', undefined, 'result-meta')
        meta.append(
          el('span', 'PLU ' + product.plu, 'plu'),
          el('span', review.category(product.plu) ?? formLabels[product.identityType]),
        )
        description.append(el('strong', h.title), meta)
        if (h.plu === term) {
          row.classList.add('exact')
          description.append(statusLabel('Точный PLU', 'success', 'check'))
        }
        row.append(productImage(product, review.productPhoto(product.plu)), description, icon('arrow'))
        group('Товары').append(row)
      } else if (h.kind === 'document') {
        group('Документы').append(referenceLink(h.title, '#/document/' + h.id))
      } else {
        const recipe = review.cards.find((r) => r.id === h.id)
        const category = recipe?.cat ? review.data.legacy.CATS[recipe.cat]?.title : undefined
        group(recipe?.tab === 'pf' ? 'Заготовки' : 'Рецепты').append(
          referenceLink(h.title, '#/r/' + h.id, 'book', category),
        )
      }
    }
    if (!hits.length)
      results.append(statePanel('search', 'Попробуйте сократить название или ввести точный PLU.'))
  }
  const field = searchField({ id: 'query', label: 'Название или код товара', value, change: refresh })
  refresh(value)
  section.append(el('h1', 'Поиск'), field.form, count, results, idle)
  return { section, input: field.input }
}

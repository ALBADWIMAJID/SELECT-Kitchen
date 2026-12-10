import type { Catalog } from '../../data/repositories/catalog.ts'
import type { ReviewRepository } from '../../data/repositories/review.ts'
import {
  form,
  formLabels,
  matchLabels,
  type Form,
  type SalesProduct,
} from '../../domain/schemas/dataset.ts'
import { statePanel } from '../../shared/components.ts'
import { el, link } from '../../shared/dom.ts'
import { icon } from '../../shared/icons.ts'
import { productImage } from './product-image.ts'

export function productCard(p: SalesProduct, review: ReviewRepository) {
  const card = link('', '#/product/' + p.id, 'result product-card')
  const content = el('div', undefined, 'card-content')
  const meta = el('div', undefined, 'card-meta')
  meta.append(
    el('span', review.category(p.plu) ?? formLabels[p.identityType]),
    el('span', 'PLU ' + p.plu, 'plu'),
  )
  const status = el('span', undefined, 'card-status')
  status.append(
    icon(p.recipeStatus === 'UNMATCHED' ? 'info' : 'book'),
    document.createTextNode(matchLabels[p.recipeStatus]),
  )
  content.append(meta, el('strong', p.name), status)
  card.append(productImage(p, review.productPhoto(p.plu)), content)
  return card
}
export function catalogView(
  repo: Catalog,
  review: ReviewRepository,
  selected: Form | undefined,
  group: string,
  change: (f: Form | undefined, group: string) => void,
) {
  const section = el('section', undefined, 'catalog-page')
  const bar = el('div', undefined, 'toolbar')
  const select = el('select')
  select.id = 'category'
  select.add(new Option('Все формы', ''))
  for (const id of repo.categories()) select.add(new Option(formLabels[id], id))
  select.value = selected ?? ''
  const control = el('div', undefined, 'select-field')
  const label = el('label', 'Форма товара')
  label.htmlFor = select.id
  control.append(label, select)
  const categories = el('select')
  categories.id = 'catalog-group'
  const categoryLabel = el('label', 'Категория', 'select-field')
  categoryLabel.htmlFor = categories.id
  categories.add(new Option('Все категории', ''))
  for (const name of new Set(review.data.workbook.flatMap((row) => row.category ?? [])))
    categories.add(new Option(name, name))
  categories.value = group
  categoryLabel.append(categories)
  const count = el('p', undefined, 'meta count')
  count.setAttribute('role', 'status')
  const list = el('div', undefined, 'product-grid')
  function refresh() {
    const selection = form.safeParse(select.value)
    const category = selection.success ? selection.data : undefined
    change(category, categories.value)
    const products = repo
      .products({ category })
      .filter((p) => !categories.value || review.category(p.plu) === categories.value)
      .sort(
        (a, b) =>
          Number(Boolean(review.productPhoto(b.plu))) - Number(Boolean(review.productPhoto(a.plu))),
      )
    count.textContent = 'Товаров: ' + products.length
    list.replaceChildren(...products.map((p) => productCard(p, review)))
    if (!products.length) list.append(statePanel('info', 'Выберите другую категорию или форму товара.'))
  }
  select.addEventListener('change', refresh)
  categories.addEventListener('change', refresh)
  bar.append(control, categoryLabel, count)
  section.append(el('h1', 'Каталог'), bar, list)
  refresh()
  return section
}
export function missing(message = 'Такой страницы нет') {
  const section = el('section', undefined, 'message-page')
  section.append(
    el('h1', message),
    statePanel('info', 'Откройте каталог и выберите нужный товар.'),
    link('Перейти в каталог', '#/catalog', 'action'),
  )
  return section
}

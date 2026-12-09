import type { Catalog } from '../../data/repositories/catalog.ts'
import type { ReviewRepository } from '../../data/repositories/review.ts'
import {
  form,
  formLabels,
  matchLabels,
  type Form,
  type Match,
  type SalesProduct,
} from '../../domain/schemas/dataset.ts'
import { copyButton, iconLink, statePanel, statusLabel } from '../../shared/components.ts'
import { el, field, link } from '../../shared/dom.ts'
import { icon } from '../../shared/icons.ts'
import { productImage } from './product-image.ts'
import { disclosure, rawRecord, reviewFlags, sourceCard } from '../reference/recipe.ts'

const tone: Record<Match, 'success' | 'warning' | 'neutral'> = {
  SOURCE_SUPPORTED_MATCH: 'success',
  CANDIDATE_MATCH: 'warning',
  AMBIGUOUS_MATCH: 'warning',
  UNMATCHED: 'neutral',
}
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
export function productView(repo: Catalog, review: ReviewRepository, id: string, from: string | null) {
  const p = repo.byId(id)
  if (!p) return missing('Товар не найден')
  const section = el('section', undefined, 'product-page')
  const back =
    from === '#/search'
      ? 'К результатам'
      : from === '#/pick'
        ? 'Пик-лист'
        : from === '#/assortment'
          ? 'Ассортимент'
          : 'Каталог'
  section.append(
    iconLink(back, back === 'Каталог' ? '#/catalog' : (from ?? '#/catalog'), 'back'),
    el('h1', p.name),
  )
  const grid = el('div', undefined, 'detail-grid')
  const details = el('div', undefined, 'detail-meta')
  const identifier = el('div', undefined, 'identifier')
  const code = el('div', undefined, 'plu-code')
  code.append(el('span', 'PLU'), el('strong', p.plu))
  identifier.append(code, copyButton(p.plu))
  const commercial = review.data.products.find((row) => row.id === id)
  const info = el('dl', undefined, 'detail-fields')
  info.append(
    field('Форма товара', formLabels[p.identityType]),
    field('Категория', review.category(p.plu) ?? 'Не указана в книге'),
  )
  if (commercial?.titleMassObservation)
    info.append(field('Масса в названии товара', commercial.titleMassObservation.raw))
  const qr = review.data.qr.find((row) => row.printedPlu === p.plu)
  details.append(
    el('h2', 'Коммерческие данные'),
    identifier,
    qr ? link('Открыть QR', '#/qr/' + id, 'action') : el('p', 'Оригинальный QR недоступен', 'meta'),
    info,
  )
  const status = el('div', undefined, 'recipe-status')
  status.append(
    el('h2', 'Рецепт'),
    statusLabel(
      matchLabels[p.recipeStatus],
      tone[p.recipeStatus],
      p.recipeStatus === 'SOURCE_SUPPORTED_MATCH' ? 'check' : 'info',
    ),
  )
  for (const relation of review.data.mappings.filter((m) => m.skuId === p.id)) {
    const recipe = review.cards.find((r) => r.id === relation.recipeId)
    if (recipe) status.append(link(recipe.name, '#/r/' + recipe.id, 'secondary'))
  }
  if (p.recipeStatus === 'UNMATCHED')
    status.append(link('Открыть библиотеку рецептов', '#/recipes', 'secondary'))
  for (const record of review.data.technical.filter(
    (row) => row.plu === p.plu || row.filenamePluCandidate === p.plu,
  )) {
    status.append(
      link(
        'Технологическая карта · ' + record.nameRaw,
        '#/document/' + record.source.sourceId,
        'secondary',
      ),
    )
  }
  const workbook = review.data.workbook.find((row) => row.plu === p.plu)
  grid.append(productImage(p, review.productPhoto(p.plu), true), details)
  section.append(grid, reviewFlags(review, [id]), status)
  if (commercial)
    section.append(
      disclosure(
        'Источники товара',
        ...commercial.sources.map((s) => sourceCard(s.locator, review)),
        rawRecord(commercial),
        ...(workbook ? [rawRecord(workbook)] : []),
      ),
    )
  return section
}

import type { ReviewRepository } from '../../data/repositories/review.ts'
import type { ReviewLocator, ReviewRecipe } from '../../domain/schemas/review.ts'
import { matchLabels } from '../../domain/schemas/dataset.ts'
import { iconLink, statePanel, statusLabel } from '../../shared/components.ts'
import { el, link } from '../../shared/dom.ts'
import { productImage } from '../catalog/product-image.ts'

export function sourceText(locator: ReviewLocator) {
  const page = locator.page ?? locator.pageNumber
  const lines = locator.lineStart
    ? 'строки ' +
      locator.lineStart +
      (locator.lineEnd && locator.lineEnd !== locator.lineStart ? '–' + locator.lineEnd : '')
    : ''
  return [
    locator.filename,
    page ? 'стр. ' + page : lines,
    locator.sheet,
    locator.range,
    locator.section,
    locator.jsonField,
  ]
    .filter(Boolean)
    .join(' · ')
}
export function disclosure(title: string, ...content: Node[]) {
  const panel = el('details', undefined, 'disclosure')
  panel.append(el('summary', title), ...content)
  return panel
}
export function sourceCard(location: ReviewLocator, repo: ReviewRepository) {
  const doc = repo.data.documents.find(
    (d) => d.id === location.sourceId || d.filename === location.filename,
  )
  return doc
    ? link(sourceText(location), '#/document/' + doc.id, 'source-link')
    : el('p', sourceText(location), 'meta')
}
export function reviewFlags(repo: ReviewRepository, ids: string[]) {
  const conflicts = repo.conflicts(ids)
  if (!conflicts.length) return statusLabel('Сведения из источника', 'neutral', 'info')
  const critical = conflicts.some((c) => c.severity === 'CRITICAL')
  const node = el('div', undefined, 'review-flags')
  node.append(statusLabel(critical ? 'Критическое расхождение' : 'Требуется сверка', 'warning', 'info'))
  for (const c of conflicts) {
    const alternatives = el('ul', undefined, 'evidence-list')
    for (const value of c.originalFinding?.values ?? []) {
      const row = el('li')
      row.append(rawRecord(value.value), el('small', value.source + ' · ' + value.locator))
      alternatives.append(row)
    }
    for (const value of c.newEvidence) {
      const row = el('li')
      row.append(el('p', String(value.observedValue)), sourceCard(value.locator, repo))
      alternatives.append(row)
    }
    const panel = disclosure(
      c.id + ' · ' + c.subject,
      el('p', 'На проверке у владельца данных', 'meta'),
      alternatives,
    )
    node.append(panel)
  }
  return node
}
export function rawRecord(value: unknown): HTMLElement {
  if (value === null || typeof value !== 'object')
    return el('span', value === null ? '—' : String(value))
  if (Array.isArray(value)) {
    const list = el('ul', undefined, 'raw-list')
    for (const entry of value) {
      const li = el('li')
      li.append(rawRecord(entry))
      list.append(li)
    }
    return list
  }
  const list = el('dl', undefined, 'raw-record')
  for (const [key, entry] of Object.entries(value)) {
    if (entry === null || entry === undefined) continue
    const row = el('div')
    const description = el('dd')
    description.append(rawRecord(entry))
    row.append(el('dt', rawLabels[key] ?? key), description)
    list.append(row)
  }
  return list
}
const rawLabels: Record<string, string> = {
  source: 'Источник',
  locator: 'Место в источнике',
  filename: 'Файл',
  raw: 'Оригинальная запись',
  rawValue: 'Оригинальное значение',
  storage: 'Хранение',
  shelfLife: 'Срок годности',
  steps: 'Шаги',
  ingredients: 'Состав',
  cooking: 'Приготовление',
  packaging: 'Упаковка',
  manufacturingYield: 'Выход',
  title: 'Название',
  text: 'Текст',
  notes: 'Примечания',
  warnings: 'Предупреждения',
  nameRaw: 'Название в источнике',
  approvalStatus: 'Допуск',
  gross: 'Брутто',
  net: 'Нетто',
  finished: 'После приготовления',
  row: 'Строка',
  page: 'Страница',
}
function contentSection(title: string, ...nodes: Node[]) {
  const section = el('section', undefined, 'content-section')
  section.append(el('h2', title), ...nodes)
  return section
}
function blocks(items: NonNullable<ReviewRecipe['blocks']>) {
  const group = el('div', undefined, 'source-blocks')
  for (const block of items) {
    const panel = el('div', undefined, 'source-block')
    if (block.h) panel.append(el('h3', block.h))
    for (const text of [...(block.p ?? []), ...(block.warn ?? [])]) panel.append(el('p', text))
    if (block.quote) panel.append(el('blockquote', block.quote))
    if (block.list) panel.append(rawRecord(block.list))
    if (block.table) panel.append(rawRecord(block.table))
    group.append(panel)
  }
  return group
}
export function ingredientRow(name: string, value: string, target?: string, kind?: string) {
  const item = el('li', undefined, 'ingredient-row')
  const label = el('div')
  label.append(target ? link(name, '#/r/' + target, 'ingredient-link') : el('span', name))
  if (kind) label.append(el('small', kind))
  item.append(label, el('strong', value, 'quantity'))
  return item
}
function batchTable(batch: NonNullable<ReviewRecipe['batch']>) {
  const box = el('div', undefined, 'batch')
  const control = el('label', 'Размер партии')
  const sizes = el('select')
  for (const [i, size] of batch.sizes.entries())
    sizes.add(new Option(String(size) + (batch.unit ?? ' г'), String(i)))
  sizes.value = String(batch.def ?? Math.min(2,batch.sizes.length-1))
  control.append(sizes)
  const list = el('ul', undefined, 'ingredient-list')
  const rows = [...batch.rows]
  if (batch.extra) rows.push(['Выход', batch.extra.out], ['Остаток', batch.extra.rest])
  const refresh = () =>
    list.replaceChildren(
      ...rows.map(([name, v]) => ingredientRow(name, String(v[Number(sizes.value)])+' г')),
    )
  sizes.addEventListener('change', refresh)
  refresh()
  const copy = el('button', 'Копировать состав', 'secondary')
  copy.type = 'button'
  const feedback = el('p', '', 'copy-feedback')
  feedback.setAttribute('role', 'status')
  copy.addEventListener('click', async () => {
    const column = Number(sizes.value)
    const text = batch.rows.map(([name, values]) => name + ' — ' + values[column]+' г').join('\n')
    try {
      await navigator.clipboard.writeText(text)
      feedback.textContent = 'Состав скопирован'
    } catch {
      feedback.textContent = 'Не удалось скопировать состав.'
    }
  })
  const all = el('table', undefined, 'batch-table')
  const header = el('tr')
  header.append(el('th', 'Позиция'))
  for (const size of batch.sizes) header.append(el('th', String(size) + (batch.unit ?? ' г')))
  const head = el('thead')
  head.append(header)
  all.append(head)
  const body = el('tbody')
  for (const [name, cols] of rows) {
    const tr = el('tr')
    const th = el('th', name)
    th.scope = 'row'
    tr.append(th, ...cols.map((v) => el('td', String(v)+' г')))
    body.append(tr)
  }
  all.append(body)
  const scroll = el('div', undefined, 'table-scroll')
  scroll.tabIndex = 0
  scroll.setAttribute('role', 'region')
  scroll.setAttribute('aria-label', 'Все исходные колонки')
  scroll.append(all)
  box.append(control, list, copy, feedback, disclosure('Все исходные колонки', scroll))
  if (batch.note) box.append(el('p', batch.note, 'meta'))
  return box
}
export function fullRecipe(repo: ReviewRepository, card: ReviewRecipe, from: string | null) {
  const view = el('article', undefined, 'recipe-page')
  const category = card.cat ? repo.data.legacy.CATS[card.cat] : undefined
  const fromLabel =
    from === '#/preparations'
      ? 'Заготовки'
      : from === '#/defrost'
        ? 'Разморозка'
        : from === '#/search'
          ? 'Поиск'
          : from === '#/batches'
            ? 'Калькуляторы'
            : from === '#/timers'
              ? 'Таймеры'
              : from?.startsWith('#/product/')
                ? 'Карточка товара'
                : 'Рецепты'
  const back = fromLabel === 'Рецепты' ? '#/recipes' : (from ?? '#/recipes')
  view.append(iconLink(fromLabel, back, 'back'), el('h1', card.name))
  const intro = el('div', undefined, 'recipe-intro')
  const meta = el('div', undefined, 'story')
  if (category)
    meta.append(
      el(
        'p',
        [category.title, category.tabs.find((t) => t[0] === card.tab)?.[1]].filter(Boolean).join(' · '),
        'meta',
      ),
    )
  if (card.weight) meta.append(el('p', 'Выход по карточке'), el('strong', card.weight, 'quantity'))
  if (card.cut) meta.append(el('p', card.cut))
  meta.append(el('p', card.src, 'meta'))
  const related = repo.related(card.id)
  const supported = related.find((m) => m.matchStatus === 'SOURCE_SUPPORTED_MATCH')
  if (supported) {
    const photo = repo.productPhoto(supported.skuId.slice(4))
    if (photo) intro.append(productImage({ name: photo.productName }, photo, true))
  }
  intro.append(meta)
  view.append(intro, reviewFlags(repo, ['legacy:' + card.id]))
  if (card.note) view.append(el('p', card.note, 'recipe-note'))
  if (card.warn)
    view.append(
      ...card.warn.map((w) => statePanel('info', w.replace(/^(?:danger|warn):/, ''), 'review-alert')),
    )
  if (card.ing) {
    const list = el('ul', undefined, 'ingredient-list')
    const ingredients = repo.data.materials.ingredientUses.filter((row) => row.recipeId === card.id)
    for (const [name, value, target] of card.ing) {
      if (name === undefined || value === undefined) continue
      const candidates = [
        ...new Set(
          ingredients
            .filter((r) => r.nameRaw === name && r.candidatePreparationId)
            .map((r) => r.candidatePreparationId),
        ),
      ]
      const candidate = candidates.length === 1 ? (candidates[0] ?? undefined) : undefined
      list.append(
        ingredientRow(
          name,
          value,
          target ?? candidate,
          !target && candidate ? 'Возможная заготовка' : undefined,
        ),
      )
    }
    view.append(contentSection('Состав', list))
  }
  if (card.info) view.append(...card.info.map((t) => el('p', t, 'recipe-note')))
  if (card.batch) view.append(contentSection('Таблица замесов', batchTable(card.batch)))
  if (card.calc)
    view.append(
      statePanel(
        'info',
        'Расчёт из исходной карточки требует проверки. Исходные данные доступны в таблице.',
      ),
    )
  if (card.steps) {
    const list = el('ol', undefined, 'steps')
    card.steps.forEach((value, i) => {
      const step = el('li')
      step.append(el('p', typeof value === 'string' ? value : value.t))
      const time = typeof value === 'string' ? card.timers?.[i] : value.timer
      const name = typeof value === 'string' ? '' : value.tl + ' · '
      if (time !== undefined)
        step.append(statusLabel(name + time + ' с по источнику', 'neutral', 'info'))
      list.append(step)
    })
    const critical = repo.conflicts(['legacy:' + card.id]).some((c) => c.severity === 'CRITICAL')
    const preparation = contentSection('Приготовление')
    if (critical)
      preparation.append(
        statePanel(
          'info',
          'Исходная процедура. Применимость или параметры требуют проверки.',
          'review-alert',
        ),
      )
    preparation.append(list)
    view.append(preparation)
  }
  if (card.blocks) view.append(contentSection('Порядок работы', blocks(card.blocks)))
  if (card.after) view.append(contentSection('После приготовления', blocks(card.after)))
  if (card.storage) view.append(contentSection('Хранение', rawRecord(card.storage.map((row) => row[0]))))
  if (related.length) {
    const rows = el('ul', undefined, 'reference-list')
    for (const relation of related) {
      const product = repo.data.products.find((p) => p.id === relation.skuId)
      if (!product) continue
      const li = el('li')
      const thumbnail = link('', '#/product/' + product.id, 'related-product')
      thumbnail.append(
        productImage(product, repo.productPhoto(product.plu)),
        el('strong', product.name),
        el('small', matchLabels[relation.matchStatus]),
      )
      li.append(thumbnail)
      rows.append(li)
    }
    view.append(contentSection('Связанные товары', rows))
  }
  const location = [
    ...repo.data.provenance.RECIPES,
    ...repo.data.provenance.SAND_INFO,
    ...repo.data.provenance.DEFROST,
  ].find((r) => r.id === card.id)
  if (location) view.append(contentSection('Источник', sourceCard(location.locator, repo)))
  return view
}

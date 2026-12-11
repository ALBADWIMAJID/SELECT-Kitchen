import '../../styles/reference.css'
import type { Catalog } from '../../data/repositories/catalog.ts'
import { reviewAsset, type ReviewRepository } from '../../data/repositories/review.ts'
import { normalizeText } from '../../data/search/local.ts'
import { el, link } from '../../shared/dom.ts'
import { iconLink, searchField, statePanel, statusLabel } from '../../shared/components.ts'
import { icon, type Icon } from '../../shared/icons.ts'
import { missing, productCard } from '../catalog/views.ts'
import { disclosure, rawRecord, reviewFlags, sourceCard } from './evidence.ts'
import type { FavoriteKey } from '../../data/repositories/contracts.ts'
import { storageCaution } from './recipe-cautions.ts'

const sections = [
  ['preparations', 'Заготовки', 'book'],
  ['shelf', 'Сроки годности', 'info'],
  ['defrost', 'Разморозка', 'book'],
  ['batches', 'Калькуляторы', 'catalog'],
  ['timers', 'Таймеры', 'info'],
  ['assortment', 'Ассортимент', 'catalog'],
  ['pick', 'Пик-лист', 'catalog'],
  ['documents', 'Документы', 'book'],
  ['favorites', 'Избранное', 'star'],
  ['settings', 'Настройки', 'settings'],
] as const
export function referenceLink(title: string, href: string, glyph: Icon = 'book', meta?: string) {
  const anchor = link('', href, 'result search-result reference-result')
  const copy = el('div', undefined, 'result-copy')
  copy.append(el('strong', title))
  if (meta) copy.append(el('small', meta))
  anchor.append(icon(glyph), copy, icon('arrow'))
  return anchor
}
function page(title: string) {
  const section = el('section', undefined, 'reference-page')
  section.append(el('h1', title))
  return section
}
function selection<T extends string>(
  label: string,
  options: readonly (readonly [T, string])[],
  activate: (key: T) => void,
  initial?: T,
) {
  const control = el('label', label, 'select-field')
  const select = el('select')
  for (const [key, name] of options) select.add(new Option(name, key))
  if (initial !== undefined) select.value = initial
  select.addEventListener('change', () => {
    const match = options.find(([key]) => key === select.value)
    if (match) activate(match[0])
  })
  control.append(select)
  return control
}
export function moreView() {
  const view = page('Ещё')
  const list = el('ul', undefined, 'more-list')
  list.setAttribute('role', 'list')
  for (const [key, title, glyph] of sections) {
    const item = el('li')
    item.append(referenceLink(title, '#/' + key, glyph))
    list.append(item)
  }
  view.append(list)
  return view
}
export function favoritesView(repo: ReviewRepository, catalog: Catalog, keys: ReadonlySet<FavoriteKey>) {
  const view = page('Избранное')
  const grid = el('div', undefined, 'product-grid')
  const recipes = el('div', undefined, 'search-results')
  for (const key of keys) {
    if (key.startsWith('product/')) {
      const record = catalog.byId(key.slice('product/'.length))
      if (record) grid.append(productCard(record, repo))
    } else {
      const record = repo.cards.find((r) => key === 'recipe/' + r.id)
      if (record) recipes.append(referenceLink(record.name, '#/r/' + record.id))
    }
  }
  for (const [title, list] of [['Товары', grid], ['Рецепты', recipes]] as const) {
    if (!list.childElementCount) continue
    const group = el('section', undefined, 'content-section')
    group.append(el('h2', title), list)
    view.append(group)
  }
  if (view.children.length === 1)
    view.append(statePanel('star', 'Сохраните товар или рецепт из его карточки.'))
  return view
}
export function recipesView(
  repo: ReviewRepository,
  mode: 'recipes' | 'preparations' | 'batches' | 'timers' | 'defrost',
  initialCategory?: string,
  initialTab?: string,
) {
  const view = page(
    {
      recipes: 'Рецепты',
      preparations: 'Заготовки',
      batches: 'Калькуляторы',
      timers: 'Таймеры',
      defrost: 'Разморозка',
    }[mode],
  )
  let cards = [...repo.data.legacy.RECIPES, ...repo.data.legacy.SAND_INFO]
  if (mode === 'preparations') cards = cards.filter((r) => r.tab === 'pf')
  if (mode === 'batches') cards = cards.filter((r) => r.batch)
  if (mode === 'timers')
    cards = repo.cards.filter((r) => r.timers || r.steps?.some((step) => typeof step === 'object'))
  if (mode === 'defrost') cards = repo.data.legacy.DEFROST
  const filter = el('div', undefined, 'toolbar')
  const tabs = el('div', undefined, 'recipe-subsections')
  const options = [
    ['', 'Все разделы'],
    ...Object.entries(repo.data.legacy.CATS)
      .filter(([id]) => cards.some((card) => card.cat === id))
      .map(([id, group]) => [id, group.title] as const),
  ] as const
  let category = options.some(([key]) => key === initialCategory) ? (initialCategory ?? '') : ''
  const selectedTabs = () =>
    (repo.data.legacy.CATS[category]?.tabs ?? []).filter(([key]) =>
      cards.some((card) => card.cat === category && card.tab === key),
    )
  let tab = selectedTabs().some(([key]) => key === initialTab) ? (initialTab ?? '') : ''
  const list = el('div', undefined, 'search-results')
  const count = el('p', undefined, 'meta count')
  count.setAttribute('role', 'status')
  function refresh() {
    const visible = cards.filter((r) => (!category || category === r.cat) && (!tab || r.tab === tab))
    count.textContent = 'Карточек: ' + visible.length
    list.replaceChildren(
      ...visible.map((r) =>
        referenceLink(
          r.name,
          '#/r/' + r.id,
          'book',
          r.cat && !category ? repo.data.legacy.CATS[r.cat]?.title : undefined,
        ),
      ),
    )
    if (!visible.length) list.append(statePanel('info', 'В этом разделе карточек нет.'))
  }
  function updateTabs() {
    const choices = selectedTabs()
    tabs.replaceChildren()
    tabs.hidden = choices.length === 0
    if (choices.length)
      tabs.append(
        selection(
          'Подраздел',
          [['', 'Все подразделы'], ...choices],
          (value) => {
            tab = value
            refresh()
          },
          tab,
        ),
      )
  }
  if (mode === 'recipes' || mode === 'preparations') {
    filter.append(
      selection(
        'Раздел',
        options,
        (key) => {
          category = key
          tab = ''
          updateTabs()
          refresh()
        },
        category,
      ),
      tabs,
    )
    updateTabs()
  }
  if (mode === 'timers')
    view.append(el('p', 'Исходные длительности указаны в карточках.', 'reference-note'))
  if (mode === 'batches')
    view.append(el('p', 'Выберите карточку и исходный размер партии.', 'reference-note'))
  if (filter.childElementCount) view.append(filter)
  view.append(count, list)
  refresh()
  return view
}
const condition: Record<string, string> = { f: '+2…+6 °C', r: '+15…+25 °C', z: '−18…−23 °C' }
const shelfCautions = new Map([
  ['Перец халапеньо нарезанный п/ф', 'sh-jalapeno'],
  ['Рис для суши заправленный (на подогреве)', 'rp-rice'],
])
export function shelfView(repo: ReviewRepository) {
  const view = page('Сроки годности')
  let selected = ''
  let query = ''
  const list = el('div', undefined, 'shelf-list')
  const count = el('p', undefined, 'meta count')
  count.setAttribute('role', 'status')
  function render() {
    let n = 0
    list.replaceChildren()
    for (const group of repo.data.legacy.SHELF) {
      if (selected && selected !== group.id) continue
      const matches = group.rows.filter((row) =>
        normalizeText(row.join(' ')).includes(normalizeText(query)),
      )
      if (!matches.length) continue
      n += matches.length
      const block = el('section', undefined, 'content-section')
      block.append(el('h2', group.title))
      if (group.note) block.append(el('p', group.note, 'meta'))
      if (group.warn)
        block.append(...group.warn.map((w) => statePanel('info', w.replace(/^danger:/, ''))))
      const rows = el('ul', undefined, 'ingredient-list')
      rows.setAttribute('role', 'list')
      for (const [name, state, duration] of matches) {
        const row = el('li', undefined, 'shelf-row')
        row.append(el('strong', name))
        const values = el('span', undefined, 'shelf-values')
        if (group.meat) values.textContent = 'Нарезка: ' + state + ' · Дефрост: ' + duration
        else values.append(el('span', condition[state ?? ''] ?? state), el('strong', duration))
        row.append(values)
        const caution = name && storageCaution(shelfCautions.get(name) ?? '')
        if (caution) row.append(el('p', caution, 'shelf-caution'))
        rows.append(row)
      }
      const locator = repo.data.provenance.SHELF.find((r) => r.id === group.id)
      block.append(rows)
      if (locator) block.append(disclosure('Источник таблицы', sourceCard(locator.locator, repo)))
      list.append(block)
    }
    count.textContent = n ? 'Записей: ' + n : 'Совпадений нет'
  }
  const input = searchField({
    id: 'shelf-query',
    label: 'Продукт или ингредиент',
    change: (q) => {
      query = q
      render()
    },
  })
  const filter = selection(
    'Категория',
    [['', 'Все категории'], ...repo.data.legacy.SHELF.map((g) => [g.id, g.title] as const)],
    (key) => {
      selected = key
      render()
    },
  )
  view.append(
    input.form,
    filter,
    count,
    list,
    disclosure('Примечания к хранению', rawRecord(repo.data.legacy.SHELF_NOTES)),
    disclosure('Расхождения в данных хранения', reviewFlags(repo, ['legacy:sh-jalapeno', 'legacy:rp-rice'])),
  )
  render()
  return view
}
export function assortmentView(repo: ReviewRepository, catalog: Catalog) {
  const view = page('Ассортимент')
  const bar = el('div', undefined, 'toolbar')
  let source: 'workbook' | 'guide' = 'workbook'
  let tier: 'low' | 'base' | 'high' | 'addressProgram' = 'low'
  const list = el('div', undefined, 'product-grid')
  const count = el('p', undefined, 'meta count')
  count.setAttribute('role', 'status')
  const render = () => {
    const guide = tier === 'addressProgram' ? [] : repo.data.clusters.guideTiers[tier].positions
    const workbook = repo.data.clusters.workbookTiers
    const cumulative =
      tier === 'low'
        ? workbook.low
        : tier === 'base'
          ? [...workbook.low, ...workbook.base]
          : tier === 'high'
            ? [...workbook.low, ...workbook.base, ...workbook.high]
            : workbook.addressProgram
    const rows = source === 'guide' ? guide : cumulative
    count.textContent = 'Позиций: ' + rows.length
    list.replaceChildren(
      ...rows.flatMap((r) => {
        const product = catalog.byPlu(r.plu)
        return product ? [productCard(product, repo)] : []
      }),
    )
    if (!rows.length) list.append(statePanel('info', 'В выбранном источнике нет позиций этого уровня.'))
  }
  bar.append(
    selection(
      'Источник',
      [
        ['workbook', 'Книга Excel'],
        ['guide', 'Памятка по ассортименту'],
      ],
      (v) => {
        source = v
        render()
      },
    ),
    selection(
      'Уровень',
      [
        ['low', 'Низкий'],
        ['base', 'Базовый'],
        ['high', 'Высокий'],
        ['addressProgram', 'по АП'],
      ],
      (v) => {
        tier = v
        render()
      },
    ),
  )
  const stores = disclosure('Наблюдения по магазинам')
  stores.addEventListener('toggle', () => {
    if (!stores.open || stores.children.length > 1) return
    const storeRows = el('ul', undefined, 'reference-list')
    const result = el('p', undefined, 'meta')
    result.setAttribute('role', 'status')
    function filter(value: string) {
      const rows = repo.data.stores.filter((r) =>
        normalizeText(r.name + ' ' + r.storeCode).includes(normalizeText(value)),
      )
      result.textContent = 'Строк: ' + rows.length
      storeRows.replaceChildren(
        ...rows.map((r) => {
          const item = el('li')
          item.append(
            el('strong', r.name + ' · ' + r.storeCode),
            el('small', 'Витрин по источнику: ' + (r.displayCabinetCount ?? '—')),
            sourceCard(r.locator, repo),
          )
          return item
        }),
      )
    }
    stores.append(
      statePanel('info', 'Текущая принадлежность магазинов к уровню не подтверждена.'),
      searchField({ id: 'store-query', label: 'Название или код магазина', change: filter }).form,
      result,
      storeRows,
      disclosure('Адресная программа из источников', rawRecord(repo.data.clusters.addressProgram)),
    )
    filter('')
  })
  view.append(
    el('p', 'Книга и памятка содержат разные списки.', 'reference-note'),
    bar,
    count,
    disclosure(
      'Данные об ассортименте',
      stores,
      reviewFlags(repo, ['assortment:low', 'assortment:base', 'assortment:high']),
    ),
    list,
  )
  render()
  return view
}
export function pickView(repo: ReviewRepository, catalog: Catalog) {
  const view = page('Пик-лист')
  let query = ''
  let category = ''
  const cards = el('div', undefined, 'product-grid')
  const result = el('p', undefined, 'meta')
  result.setAttribute('role', 'status')
  function update() {
    const rows = repo.data.pick.filter(
      (p) =>
        (!category || repo.category(p.plu) === category) &&
        normalizeText(p.productName + ' ' + p.plu).includes(normalizeText(query)),
    )
    cards.replaceChildren(
      ...rows.flatMap((row) => {
        const product = catalog.byPlu(row.plu)
        if (!product) return []
        const card = el('div', undefined, 'pick-card')
        const qr = link('Открыть QR', '#/qr/' + product.id, 'secondary')
        card.append(productCard(product, repo), qr)
        return [card]
      }),
    )
    result.textContent = rows.length ? 'Позиций: ' + rows.length : 'Совпадений нет'
  }
  const input = searchField({
    id: 'pick-query',
    label: 'Название или код товара в пик-листе',
    change: (q) => {
      query = q
      update()
    },
  })
  const categories = [...new Set(repo.data.pick.flatMap((row) => repo.category(row.plu) ?? []))]
  view.append(
    input.form,
    selection('Категория', [['', 'Все категории'], ...categories.map((c) => [c, c] as const)], (key) => {
      category = key
      update()
    }),
    result,
    cards,
  )
  update()
  return view
}
const docRoles: Record<string, string> = {
  TECHNICAL_CARD: 'Технологические карты',
  OPERATIONAL_OR_PREPARATION_GUIDE: 'Инструкции',
  ASSORTMENT_GUIDE: 'Ассортимент',
  PICK_LIST_AND_LABEL_REFERENCE: 'Пик-лист',
}
export function docsView(repo: ReviewRepository) {
  const view = page('Документы')
  for (const [role, title] of Object.entries(docRoles)) {
    const list = el('div', undefined, 'search-results')
    const group = el('section', undefined, 'content-section')
    for (const d of repo.data.documents.filter((item) => item.role === role))
      list.append(
        referenceLink(
          d.filename,
          '#/document/' + d.id,
          'book',
          d.pageCount + ' стр.' + (d.redacted ? ' · текстовая копия' : ' · PDF'),
        ),
      )
    group.append(el('h2', title), list)
    view.append(group)
  }
  const legacy = disclosure(
    'Ссылки на источники в исходных карточках',
    rawRecord(repo.data.legacy.SOURCES),
  )
  const conflicts = disclosure('Реестр расхождений и примечания')
  conflicts.addEventListener('toggle', () => {
    if (conflicts.open && conflicts.children.length === 1)
      conflicts.append(
        reviewFlags(
          repo,
          repo.data.conflicts.conflicts.flatMap((c) => c.affectedIds),
        ),
        disclosure('Полная запись реестра', rawRecord(repo.data.conflicts)),
      )
  })
  const photos = disclosure('Фотографии с неоднозначной привязкой')
  photos.addEventListener('toggle', () => {
    if (photos.open && photos.children.length === 1)
      for (const p of repo.data.photos.filter((item) => item.plu === null)) {
        const img = el('img')
        img.src = reviewAsset(p.thumb)
        img.alt = p.productName
        img.loading = 'lazy'
        const block = el('div', undefined, 'evidence-photo')
        block.append(img, el('p', p.productName), sourceCard(p.source, repo))
        photos.append(block)
      }
  })
  const observations = disclosure(
    'Наблюдения из источников',
    link('Открыть структурированный журнал', reviewAsset('observations.json'), 'secondary'),
  )
  view.append(legacy, conflicts, photos, observations)
  return view
}
export function documentView(repo: ReviewRepository, id: string) {
  const doc = repo.data.documents.find((d) => d.id === id)
  if (!doc) return missing('Документ не найден')
  const view = el('section', undefined, 'document-page')
  const url = reviewAsset(doc.asset)
  const open = link('Открыть PDF', url, 'action')
  open.target = '_blank'
  open.rel = 'noopener'
  const download = link('Скачать PDF', url, 'secondary')
  download.download = doc.filename
  const feedback = el('p', '', 'copy-feedback')
  feedback.setAttribute('role', 'status')
  let saving = false
  download.addEventListener('click', async (event) => {
    event.preventDefault()
    if (saving) return
    saving = true
    feedback.textContent = 'Готовим PDF…'
    try {
      // Some browser download managers bypass the page's service worker.
      const response = await fetch(url, { credentials: 'same-origin', redirect: 'error' })
      if (!response.ok || response.headers.get('Content-Type')?.split(';')[0] !== 'application/pdf')
        throw Error('PDF unavailable')
      const blobUrl = URL.createObjectURL(await response.blob())
      const local = link('', blobUrl)
      local.download = doc.filename
      local.hidden = true
      document.body.append(local)
      local.click()
      local.remove()
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
      feedback.textContent = ''
    } catch {
      feedback.textContent = 'Не удалось скачать PDF. Проверьте офлайн-загрузку в настройках.'
    } finally {
      saving = false
    }
  })
  const controls = el('div', undefined, 'action-group')
  controls.append(open, download)
  view.append(
    iconLink('Документы', '#/documents', 'back'),
    el('h1', doc.filename),
    el('p', (docRoles[doc.role] ?? 'Документ') + ' · ' + doc.pageCount + ' стр.', 'meta'),
    controls,
    feedback,
  )
  if (doc.redacted)
    view.append(statePanel('info', 'Текстовая копия. Снимки экрана с примерами входа и оплаты удалены.'))
  const tech = repo.data.technical.find((d) => d.source.sourceId === doc.id)
  const guide = repo.data.guides.find((d) => d.source.sourceId === doc.id)
  if (tech || guide)
    view.append(disclosure('Структурированная запись источника', rawRecord(tech ?? guide)))
  if (tech) {
    const plu = tech.plu ?? tech.filenamePluCandidate
    if (plu && repo.data.products.some((p) => p.plu === plu))
      view.append(
        referenceLink(
          'Карточка товара',
          '#/product/sku:' + plu,
          'catalog',
          tech.plu ? 'PLU из документа' : 'PLU указан в имени файла',
        ),
      )
  }
  const viewer = disclosure('Предпросмотр PDF')
  viewer.addEventListener('toggle', () => {
    if (!viewer.open || viewer.children.length > 1) return
    const frame = el('iframe', undefined, 'pdf-frame')
    frame.title = doc.filename
    frame.src = url
    viewer.append(frame)
  })
  view.append(viewer)
  return view
}
export function qrView(repo: ReviewRepository, id: string, from: string | null) {
  const product = repo.data.products.find((p) => p.id === id)
  const qr = repo.data.qr.find((q) => q.printedPlu === product?.plu)
  if (!product || !qr) return missing('Оригинальный QR недоступен')
  const view = el('section', undefined, 'qr-page')
  const box = el('div', undefined, 'qr-frame')
  const image = el('img')
  image.alt = 'Оригинальный QR для PLU ' + qr.printedPlu
  image.src = reviewAsset(qr.asset)
  image.addEventListener('error', () => box.replaceChildren(statePanel('info', 'QR не загрузился.')))
  box.append(image)
  const open = link('Открыть оригинал QR', reviewAsset(qr.asset), 'secondary')
  open.target = '_blank'
  open.rel = 'noopener'
  const fromPick = from === '#/pick'
  view.append(
    iconLink(fromPick ? 'Пик-лист' : from?.startsWith('#/r/') ? 'К рецепту' : 'Карточка товара',
      fromPick || from?.startsWith('#/r/') ? from : '#/product/' + id, 'back'),
    el('h1', 'QR-код'),
    el('h2', product.name),
    el('p', 'PLU ' + qr.printedPlu, 'plu'),
    box,
    open,
    statusLabel('Код сверён с оригиналом', 'success', 'check'),
    sourceCard(qr.source, repo),
  )
  return view
}

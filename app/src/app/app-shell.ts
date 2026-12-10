import { el, field, link } from '../shared/dom.ts'
import { icon, type Icon } from '../shared/icons.ts'
import { searchField } from '../shared/components.ts'
import type { Catalog } from '../data/repositories/catalog.ts'
import type { ReviewRepository } from '../data/repositories/review.ts'
import type {
  FavoriteKey,
  FavoritesRepository,
  TextScale,
  UserPreferencesRepository,
} from '../data/repositories/contracts.ts'
import type { Form } from '../domain/schemas/dataset.ts'
import { catalogView, missing } from '../features/catalog/views.ts'
import { productImage } from '../features/catalog/product-image.ts'
import { searchView } from '../features/search/view.ts'
import { fullRecipe, productView } from '../features/reference/detail.ts'
import {
  assortmentView,
  docsView,
  documentView,
  favoritesView,
  moreView,
  pickView,
  qrView,
  recipesView,
  referenceLink,
  shelfView,
} from '../features/reference/library.ts'
import { parseRoute } from './router.ts'
import { viewHistory } from './view-history.ts'
import { createPwaClient } from '../pwa/client.ts'
import { pwaSettings } from '../pwa/settings.ts'

const navItems = [
  ['home', 'Главная', '#/', 'home'],
  ['catalog', 'Каталог', '#/catalog', 'catalog'],
  ['recipes', 'Рецепты', '#/recipes', 'book'],
  ['more', 'Ещё', '#/more', 'settings'],
] as const
function appHeader() {
  const shell = el('header', undefined, 'mast')
  const brand = link('', '#/', 'brand')
  const mark = el('span', 'S', 'brand-symbol')
  mark.setAttribute('aria-hidden', 'true')
  const identity = el('span', undefined, 'brand-copy')
  identity.append(el('strong', 'SELECT', 'wordmark'), el('span', 'Помощник повара', 'brand-label'))
  brand.append(mark, identity)
  const search = link('', '#/search', 'header-search icon-button')
  search.setAttribute('aria-label', 'Открыть поиск')
  search.append(icon('search'), el('span', 'Поиск'))
  const nav = el('nav', undefined, 'app-navigation')
  nav.setAttribute('aria-label', 'Основная навигация')
  const links = navItems.map(([page, title, href, glyph]) => {
    const a = link('', href, 'nav-link')
    a.append(icon(glyph), el('span', title))
    nav.append(a)
    return { a, page }
  })
  const foot = el('div', undefined, 'mast-footer')
  const settings = link('', '#/settings', 'nav-link')
  settings.append(icon('settings'), el('span', 'Настройки'))
  foot.append(settings)
  shell.append(brand, search, nav, foot)
  return { shell, search, links }
}
function home(review: ReviewRepository, search: (q: string) => void) {
  const section = el('section', undefined, 'home-page')
  const lookup = el('div', undefined, 'home-lookup')
  lookup.append(
    el('h1', 'Что готовим?'),
    searchField({ id: 'home-query', label: 'Поиск по справочнику', submit: search }).form,
  )
  const bar = el('div', undefined, 'section-bar')
  bar.append(el('h2', 'Каталог товаров'), link('Все товары', '#/catalog', 'text-link'))
  const categories = el('div', undefined, 'category-grid')
  const primary = ['Пицца', 'Шаурма', 'Роллы', 'Сеты', 'Онигири', 'Фритюр']
  const all = [...new Set(review.data.workbook.flatMap((row) => row.category ?? []))]
  for (const title of [
    ...primary.filter((c) => all.includes(c)),
    ...all.filter((c) => !primary.includes(c)),
  ]) {
    const featured = review.data.workbook.find((p) => p.category === title && review.productPhoto(p.plu))
    const photo = featured ? review.productPhoto(featured.plu) : undefined
    const card = link('', '#/catalog', 'category-card')
    card.dataset.group = title
    const label = el('span', undefined, 'category-name')
    label.append(el('strong', title), icon('arrow'))
    card.append(productImage({ name: photo?.productName ?? title }, photo), label)
    categories.append(card)
  }
  const fast = el('div', undefined, 'shortcut-grid')
  const shortcuts: Array<[string, string, Icon]> = [
    ['Рецепты', '#/recipes', 'book'],
    ['Заготовки', '#/preparations', 'book'],
    ['Сроки годности', '#/shelf', 'info'],
    ['Пик-лист', '#/pick', 'catalog'],
  ]
  fast.append(...shortcuts.map(([title, href, glyph]) => referenceLink(title, href, glyph)))
  section.append(lookup, el('h2', 'Справочники', 'home-tools-title'), fast, bar, categories)
  return section
}
function settings(
  repo: Catalog,
  review: ReviewRepository,
  preferences: UserPreferencesRepository,
  current: () => TextScale,
  apply: (v: TextScale) => void,
  offline: HTMLElement,
) {
  const section = el('section', undefined, 'settings-page')
  const panel = el('div', undefined, 'detail-meta')
  const fieldset = el('fieldset')
  fieldset.append(el('legend', 'Размер текста'))
  const status = el('p', '', 'setting-status')
  status.setAttribute('role', 'status')
  const choices = el('div', undefined, 'scale-options')
  const controls: HTMLInputElement[] = []
  for (const scale of [100, 115, 130] as const) {
    const label = el('label', undefined, 'radio')
    const input = el('input')
    input.name = 'scale'
    input.type = 'radio'
    input.value = String(scale)
    input.checked = scale === current()
    input.addEventListener('change', async () => {
      fieldset.disabled = true
      try {
        await preferences.saveScale(scale)
        apply(scale)
        status.textContent = 'Размер текста сохранён'
      } catch {
        controls.forEach((radio) => {
          radio.checked = radio.value === String(current())
        })
        status.textContent = 'Не удалось сохранить размер текста'
      } finally {
        fieldset.disabled = false
        if (document.activeElement === document.body && fieldset.isConnected)
          controls.find((radio) => radio.checked)?.focus()
      }
    })
    controls.push(input)
    label.append(input, el('span', scale + '%'))
    choices.append(label)
  }
  fieldset.append(choices)
  panel.append(fieldset, status)
  const metadata = el('div', undefined, 'data-settings detail-meta')
  const release = el('dl', undefined, 'detail-fields')
  release.append(
    field('Версия каталога', repo.version().version),
    field('Сведения', review.data.sources.length + ' исходных файлов'),
    field('Статус', 'Справочник на проверке у владельца данных. Допуск к работе не подтверждён.'),
  )
  metadata.append(
    el('h2', 'Локальные данные'),
    release,
    link('Библиотека документов', '#/documents', 'secondary'),
  )
  section.append(el('h1', 'Настройки'), panel, offline, metadata)
  return section
}
export function mount(
  root: HTMLElement,
  repo: Catalog,
  review: ReviewRepository,
  preferences: UserPreferencesRepository & FavoritesRepository,
  initialScale: TextScale,
  initialFavorites: FavoriteKey[],
) {
  let scale = initialScale
  let query = ''
  let form: Form | undefined
  let category = ''
  const favorites = new Set(initialFavorites)
  function favorite(view: HTMLElement, key: FavoriteKey) {
    const toolbar = el('div', undefined, 'favorite-control')
    const toggle = el('button', undefined, 'icon-button favorite-button')
    toggle.type = 'button'
    toggle.setAttribute('aria-label', 'Избранное')
    toggle.append(icon('star'))
    toggle.setAttribute('aria-pressed', String(favorites.has(key)))
    const status = el('span', '', 'copy-feedback')
    status.setAttribute('role', 'status')
    let writing = false
    toggle.addEventListener('click', async () => {
      if (writing) return
      writing = true
      const selected = !favorites.has(key)
      try {
        await preferences.saveFavorite(key, selected)
        if (selected) favorites.add(key)
        else favorites.delete(key)
        toggle.setAttribute('aria-pressed', String(selected))
        status.textContent = selected ? 'Добавлено в избранное' : 'Удалено из избранного'
      } catch {
        status.textContent = 'Не удалось сохранить изменение.'
      } finally {
        writing = false
      }
    })
    toolbar.append(toggle, status)
    view.querySelector('.detail-nav')?.append(toolbar)
  }
  const apply = (value: TextScale) => {
    scale = value
    document.documentElement.dataset.scale = String(value)
  }
  apply(scale)
  const { shell, search, links } = appHeader()
  const offline = createPwaClient()
  const offlineSettings = pwaSettings(offline)
  const moreLink = links.find(({ page }) => page === 'more')?.a
  if (moreLink) {
    const dot = el('span', undefined, 'pwa-update-dot')
    dot.setAttribute('aria-hidden', 'true')
    moreLink.append(dot)
    offline.subscribe(({ phase }) => {
      dot.hidden = phase !== 'UPDATE_AVAILABLE'
      if (dot.hidden) moreLink.removeAttribute('aria-description')
      else moreLink.setAttribute('aria-description', 'Доступна новая версия в настройках')
    })
  }
  const main = el('main')
  main.id = 'content'
  main.tabIndex = -1
  const screen = el('div', undefined, 'screen')
  main.append(screen)
  root.replaceChildren(shell, main)
  document.querySelector('.skip')?.addEventListener('click', (event) => {
    event.preventDefault()
    main.focus()
  })
  const navigation = viewHistory(root)
  root.addEventListener('click', (event) => {
    if (
      event.defaultPrevented ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a') : null
    if (!anchor) return
    if (anchor.classList.contains('category-card') || anchor.classList.contains('text-link')) {
      category = anchor.dataset.group ?? ''
      form = undefined
    }
    if (anchor === search && parseRoute(location.hash).page === 'search') {
      event.preventDefault()
      screen.querySelector('input')?.focus()
    }
  })
  function render(focus: boolean) {
    const entry = navigation.enter()
    const route = parseRoute(location.hash)
    const active =
      route.page === 'home'
        ? 'home'
        : route.page === 'catalog' || route.page === 'product'
          ? 'catalog'
          : route.page === 'recipes' || route.page === 'recipe'
            ? 'recipes'
            : route.page === 'search'
              ? 'search'
              : 'more'
    for (const { a, page } of links) {
      if (page === active) a.setAttribute('aria-current', 'page')
      else a.removeAttribute('aria-current')
    }
    if (active === 'search') search.setAttribute('aria-current', 'page')
    else search.removeAttribute('aria-current')
    let view: HTMLElement
    let searchInput: HTMLInputElement | undefined
    switch (route.page) {
      case 'home':
        view = home(review, (q) => {
          query = q
          location.hash = '/search'
        })
        break
      case 'catalog':
        view = catalogView(repo, review, form, category, (f, c) => {
          form = f
          category = c
        })
        break
      case 'product':
        view = productView(review, route.id, entry.from)
        if (repo.byId(route.id)) favorite(view, `product/${route.id}`)
        break
      case 'recipe': {
        const card = review.cards.find((r) => r.id === route.id)
        view = card ? fullRecipe(review, card, entry.from) : missing('Карточка недоступна')
        if (card) favorite(view, `recipe/${route.id}`)
        break
      }
      case 'search': {
        const result = searchView(repo, review, query, (q) => {
          query = q
        })
        view = result.section
        searchInput = result.input
        break
      }
      case 'settings':
        view = settings(repo, review, preferences, () => scale, apply, offlineSettings)
        offline.inspect()
        break
      case 'recipes':
      case 'preparations':
      case 'batches':
      case 'timers':
      case 'defrost':
        view = recipesView(review, route.page)
        break
      case 'more':
        view = moreView()
        break
      case 'shelf':
        view = shelfView(review)
        break
      case 'assortment':
        view = assortmentView(review, repo)
        break
      case 'pick':
        view = pickView(review, repo)
        break
      case 'documents':
        view = docsView(review)
        break
      case 'favorites':
        view = favoritesView(review, repo, favorites)
        break
      case 'document':
        view = documentView(review, route.id)
        break
      case 'qr':
        view = qrView(review, route.id, entry.from)
        break
      default:
        view = missing()
    }
    screen.replaceChildren(view)
    document.title = (view.querySelector('h1')?.textContent ?? 'Главная') + ' · SELECT'
    if (focus) {
      const result = entry.focus
        ? [...view.querySelectorAll<HTMLAnchorElement>('.result')].find(
            (item) => item.hash === entry.focus,
          )
        : undefined
      const target = result ?? (!entry.restore ? searchInput : undefined) ?? main
      target.focus({ preventScroll: true })
      window.scrollTo(0, entry.restore ? entry.scroll : 0)
    }
  }
  window.addEventListener('hashchange', () => render(true))
  render(false)
  offline.start()
}

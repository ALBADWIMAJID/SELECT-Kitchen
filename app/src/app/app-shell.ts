import { el, link } from '../shared/dom.ts'
import type { Catalog } from '../data/repositories/catalog.ts'
import type { TextScale, UserPreferencesRepository } from '../data/repositories/contracts.ts'
import type { Form } from '../domain/schemas/dataset.ts'
import { catalogView, missing, productView, recipeView } from '../features/catalog/views.ts'
import { searchView } from '../features/search/view.ts'
import { parseRoute } from './router.ts'

function home(repo: Catalog, search: (q: string) => void) {
  const section = el('section')
  section.append(el('h1', 'Цифровой помощник повара'))
  const hero = el('div', undefined, 'lookup-panel')
  const form = el('form')
  form.setAttribute('role', 'search')
  const label = el('label', 'Поиск по справочнику')
  label.htmlFor = 'home-query'
  const group = el('div', undefined, 'search-group')
  const input = el('input')
  input.type = 'search'
  input.id = label.htmlFor
  input.maxLength = 160
  input.placeholder = 'Название товара или PLU'
  input.required = true
  const submit = el('button', 'Найти')
  submit.type = 'submit'
  group.append(input, submit)
  form.append(label, group)
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    search(input.value)
  })
  hero.append(form)
  const grid = el('div', undefined, 'home-grid'),
    catalog = link('', '#/catalog', 'panel shortcut')
  catalog.append(
    el('h2', 'Каталог товаров'),
    el('p', 'Товаров в справочнике: ' + repo.products().length),
    el('span', 'Открыть каталог →', 'text-link'),
  )
  const recipes = el('div', undefined, 'panel')
  recipes.append(
    el('h2', 'Указатель рецептов'),
    el('p', 'Названий в поиске: ' + repo.recipes().length),
    el('span', 'Инструкции недоступны', 'meta'),
  )
  grid.append(catalog, recipes)
  section.append(hero, grid)
  return section
}
function settings(
  preferences: UserPreferencesRepository,
  current: () => TextScale,
  apply: (v: TextScale) => void,
) {
  const section = el('section')
  section.append(el('h1', 'Настройки'))
  const panel = el('div', undefined, 'panel'),
    fieldset = el('fieldset')
  fieldset.append(el('legend', 'Размер текста'))
  const status = el('p', '', 'meta')
  status.setAttribute('role', 'status')
  const controls: HTMLInputElement[] = []
  for (const scale of [100, 115, 130] as const) {
    const label = el('label', undefined, 'radio'),
      input = el('input')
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
        controls.forEach((r) => {
          r.checked = r.value === String(current())
        })
        status.textContent = 'Не удалось сохранить размер текста'
      } finally {
        fieldset.disabled = false
      }
    })
    controls.push(input)
    label.append(input, document.createTextNode(scale + '%'))
    fieldset.append(label)
  }
  panel.append(fieldset, status)
  section.append(panel)
  return section
}
export function mount(
  root: HTMLElement,
  repo: Catalog,
  preferences: UserPreferencesRepository,
  initialScale: TextScale,
) {
  let scale = initialScale,
    query = '',
    category: Form | undefined
  const apply = (v: TextScale) => {
    scale = v
    document.documentElement.dataset.scale = String(v)
  }
  apply(scale)
  const mast = el('header'),
    bar = el('div', undefined, 'mast-inner'),
    brand = link('SELECT', '#/', 'brand')
  brand.setAttribute('aria-label', 'SELECT — Главная')
  const descriptor = el('span', 'Помощник повара', 'brand-label'),
    nav = el('nav')
  nav.setAttribute('aria-label', 'Основная навигация')
  const tabs = [
    ['home', 'Главная', '#/'],
    ['catalog', 'Каталог', '#/catalog'],
    ['search', 'Поиск', '#/search'],
    ['settings', 'Настройки', '#/settings'],
  ] as const
  const links = tabs.map(([page, title, href]) => {
    const a = link(title, href)
    nav.append(a)
    return { a, page }
  })
  bar.append(brand, descriptor, nav)
  mast.append(bar)
  const main = el('main')
  main.id = 'content'
  main.tabIndex = -1
  const notice = el('aside', undefined, 'notice')
  notice.append(el('strong', 'Режим разработки'), el('span', 'Данные не утверждены для работы на кухне'))
  const screen = el('div')
  main.append(notice, screen)
  root.replaceChildren(mast, main)
  const skip = document.querySelector<HTMLAnchorElement>('.skip')
  skip?.addEventListener('click', (e) => {
    e.preventDefault()
    main.focus()
  })
  function render(focus: boolean) {
    const route = parseRoute(location.hash)
    const active = route.page === 'product' ? 'catalog' : route.page === 'recipe' ? 'search' : route.page
    for (const { a, page } of links) {
      if (page === active) a.setAttribute('aria-current', 'page')
      else a.removeAttribute('aria-current')
    }
    let view: HTMLElement
    switch (route.page) {
      case 'home':
        view = home(repo, (q) => {
          query = q
          location.hash = '/search'
        })
        break
      case 'catalog':
        view = catalogView(repo, category, (c) => {
          category = c
        })
        break
      case 'product':
        view = productView(repo, route.id)
        break
      case 'recipe':
        view = recipeView(repo, route.id)
        break
      case 'search':
        view = searchView(repo, query, (q) => {
          query = q
        })
        break
      case 'settings':
        view = settings(preferences, () => scale, apply)
        break
      default:
        view = missing()
    }
    screen.replaceChildren(view)
    document.title = (view.querySelector('h1')?.textContent ?? 'Главная') + ' · SELECT'
    if (focus) {
      main.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }
  window.addEventListener('hashchange', () => render(true))
  render(false)
}

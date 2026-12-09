import type { Catalog } from '../../data/repositories/catalog.ts'
import { el, row } from '../../shared/dom.ts'
export function searchView(repo: Catalog, value: string, change: (s: string) => void) {
  const section = el('section'),
    title = el('h1', 'Поиск')
  const label = el('label', 'Название или PLU')
  label.htmlFor = 'query'
  const input = el('input')
  input.id = 'query'
  input.type = 'search'
  input.autocomplete = 'off'
  input.maxLength = 160
  input.value = value
  input.placeholder = 'Введите название или код'
  const count = el('p', undefined, 'meta')
  count.setAttribute('role', 'status')
  const list = el('div', undefined, 'list')
  function refresh() {
    change(input.value)
    const hits = repo.search.find(input.value)
    count.textContent = input.value.trim()
      ? hits.length
        ? 'Найдено: ' + hits.length
        : 'Совпадений нет'
      : 'Поиск по товарам и названиям рецептов'
    list.replaceChildren(
      ...hits.map((h) =>
        h.kind === 'product'
          ? row(h.title, 'Товар  ·  PLU ' + h.plu, '#/product/' + h.id)
          : row(h.title, 'Указатель рецептов', '#/r/' + h.id),
      ),
    )
  }
  input.addEventListener('input', refresh)
  refresh()
  section.append(title, label, input, count, list)
  return section
}

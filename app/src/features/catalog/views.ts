import type { Catalog } from '../../data/repositories/catalog.ts'
import { form, formLabels, matchLabels, type Form } from '../../domain/schemas/dataset.ts'
import { el, field, link, row } from '../../shared/dom.ts'

export function catalogView(
  repo: Catalog,
  selected: Form | undefined,
  change: (f: Form | undefined) => void,
) {
  const section = el('section')
  section.append(el('h1', 'Каталог'))
  const bar = el('div', undefined, 'toolbar'),
    label = el('label', 'Форма товара')
  const select = el('select')
  select.id = 'category'
  label.htmlFor = select.id
  select.add(new Option('Все формы', ''))
  for (const id of repo.categories()) select.add(new Option(formLabels[id], id))
  select.value = selected ?? ''
  const count = el('p', undefined, 'meta count')
  count.setAttribute('role', 'status')
  const list = el('div', undefined, 'list')
  function refresh() {
    const selection = form.safeParse(select.value)
    const category = selection.success ? selection.data : undefined
    change(category)
    const products = repo.products({ category })
    count.textContent = 'Товаров: ' + products.length
    list.replaceChildren(
      ...products.map((p) =>
        row(p.name, formLabels[p.identityType] + '  ·  PLU ' + p.plu, '#/product/' + p.id),
      ),
    )
  }
  select.addEventListener('change', refresh)
  const control = el('div', undefined, 'select-field')
  control.append(label, select)
  bar.append(control, count)
  section.append(bar, list)
  refresh()
  return section
}
export function missing(message = 'Такой страницы нет') {
  const section = el('section')
  section.append(el('h1', message), link('Перейти в каталог', '#/catalog', 'action'))
  return section
}
export function productView(repo: Catalog, id: string) {
  const p = repo.byId(id)
  if (!p) return missing('Товар не найден')
  const section = el('section')
  section.append(link('← Каталог', '#/catalog', 'back'), el('h1', p.name))
  const grid = el('div', undefined, 'detail-grid'),
    panel = el('div', undefined, 'panel')
  const info = el('dl')
  info.append(
    field('PLU', p.plu),
    field('Форма товара', formLabels[p.identityType]),
    field('Цена и масса продажи', 'Данные не опубликованы'),
    field('Фотография', 'Изображение недоступно'),
  )
  panel.append(el('h2', 'Коммерческие данные'), info)
  const status = el('div', undefined, 'panel muted-panel')
  const recipe = el('dl')
  recipe.append(
    field('Сопоставление', matchLabels[p.recipeStatus]),
    field('Доступность', 'Инструкция по приготовлению недоступна'),
  )
  status.append(el('h2', 'Рецепт'), recipe)
  grid.append(panel, status)
  section.append(grid)
  return section
}
export function recipeView(repo: Catalog, id: string) {
  const r = repo.recipe(id)
  if (!r) return missing('Карточка недоступна')
  const section = el('section')
  section.append(link('← Поиск', '#/search', 'back'), el('h1', r.name))
  const panel = el('div', undefined, 'panel'),
    dl = el('dl')
  dl.append(
    field('Раздел', repo.recipeCategory(r.categoryId) ?? 'Сведения отсутствуют'),
    field('Доступность', 'Опубликовано только название. Инструкция недоступна.'),
  )
  panel.append(el('h2', 'Указатель рецептов'), dl)
  section.append(panel)
  return section
}

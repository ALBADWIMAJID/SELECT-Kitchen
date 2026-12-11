import { productImage } from '../features/catalog/product-image.ts'
import type { ReviewRepository } from '../data/repositories/review.ts'
import { searchField } from '../shared/components.ts'
import { el, link } from '../shared/dom.ts'
import { icon } from '../shared/icons.ts'

// Each photo identifies a representative finished product in the existing release.
const sections = [
  { title: 'Пицца', category: 'pizza', tab: 'r', plu: '78037901' },
  { title: 'К-пицца', category: 'pizza', tab: 'k', plu: '78038429' },
  { title: 'Роллы', category: 'rolls', tab: 'r', plu: '78038009' },
  { title: 'Буррито', category: 'sushi', tab: 'burrito', plu: '78038077' },
  { title: 'Сеты', category: 'sushi', tab: 'sets', plu: '78038082' },
  { title: 'Онигири', category: 'sushi', tab: 'onigiri', plu: '78038075' },
  { title: 'Шаурма и шаверма', category: 'shawarma', tab: 'r', plu: '78039478' },
  { title: 'Бургеры', category: 'burgers', tab: 'r', plu: '78037933' },
  { title: 'Сэндвичи', category: 'sandwiches', tab: 'r', plu: '78038274' },
  { title: 'Боулы', category: 'bowls', tab: 'r', plu: '78038514' },
] as const

function categoryCard(
  title: string,
  href: string,
  photo?: ReturnType<ReviewRepository['productPhoto']>,
) {
  const card = link('', href, 'category-card')
  const picture = photo
    ? productImage({ name: '' }, photo)
    : el('div', undefined, 'product-image category-fallback')
  picture.setAttribute('aria-hidden', 'true')
  if (!photo) picture.append(icon('book'))
  card.append(picture, el('span', title, 'category-name'))
  return card
}

export function home(review: ReviewRepository, search: (query: string) => void) {
  const view = el('section', undefined, 'home-page')
  const form = searchField({
    id: 'home-query',
    label: 'Поиск по справочнику',
    placeholder: 'Название или код товара',
    submit: search,
    compact: true,
  }).form
  const categories = el('ul', undefined, 'category-grid')
  categories.setAttribute('aria-label', 'Разделы рецептов')
  const append = (card: HTMLAnchorElement) => {
    const item = el('li')
    item.append(card)
    categories.append(item)
  }
  const recipes = review.data.legacy.RECIPES
  for (const { title, category, tab, plu } of sections) {
    if (recipes.some((recipe) => recipe.cat === category && recipe.tab === tab))
      append(categoryCard(title, '#/recipes/' + category + '/' + tab, review.productPhoto(plu)))
  }
  if (recipes.some((recipe) => recipe.tab === 'pf')) append(categoryCard('Заготовки', '#/preparations'))
  view.append(el('h1', 'Что готовим?', 'visually-hidden'), form, categories)
  return view
}

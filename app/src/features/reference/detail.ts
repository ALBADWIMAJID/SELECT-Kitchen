import type { ReviewRepository } from '../../data/repositories/review.ts'
import type { ReviewData, ReviewRecipe } from '../../domain/schemas/review.ts'
import { copyButton, iconLink } from '../../shared/components.ts'
import { el, link } from '../../shared/dom.ts'
import { productImage } from '../catalog/product-image.ts'
import { missing } from '../catalog/views.ts'
import { recipeContents } from './recipe.ts'
import { yieldCaution } from './recipe-cautions.ts'

type Product = ReviewData['products'][number]
type Mapping = ReviewData['mappings'][number]
type Technical = ReviewData['technical'][number]
interface Choice {
  card: ReviewRecipe
  label: string
  relation?: Mapping
  technical?: Technical
}
function technicalChoice(record: Technical): Choice {
  const { rawValue, rawUnit } = record.manufacturingYield
  return {
    label: 'Технологическая карта',
    technical: record,
    card: {
      id: record.id,
      name: record.nameRaw,
      src: '',
      weight: rawValue + ' ' + rawUnit,
      ing: record.ingredients
        .filter((i) => i.kind === 'INGREDIENT')
        .map((i) => [
          i.nameRaw,
          i.netMass.rawValue === null ? 'Не указано' : i.netMass.rawValue + ' ' + i.netMass.rawUnit,
        ]),
      steps: record.steps.map((s) => s.textRaw),
      storage: [
        [record.storage.rawValue, ''],
        [record.shelfLife.rawValue, 'time'],
      ],
    },
  }
}
function relatedProducts(repo: ReviewRepository, card: ReviewRecipe) {
  return repo.related(card.id).flatMap((relation) => {
    const product = repo.data.products.find((p) => p.id === relation.skuId)
    return product ? [{ product, relation }] : []
  })
}
function backLink(from: string | null, product: boolean) {
  const labels: Record<string, string> = {
    '#/catalog': 'Каталог',
    '#/search': 'К результатам',
    '#/recipes': 'Рецепты',
    '#/pick': 'Пик-лист',
    '#/assortment': 'Ассортимент',
    '#/favorites': 'Избранное',
    '#/preparations': 'Заготовки',
    '#/defrost': 'Разморозка',
    '#/batches': 'Калькуляторы',
    '#/timers': 'Таймеры',
  }
  if (from && labels[from]) return iconLink(labels[from], from, 'back')
  if (from?.startsWith('#/recipes/')) return iconLink('Рецепты', from, 'back')
  if (from?.startsWith('#/r/')) return iconLink('К рецепту', from, 'back')
  if (from?.startsWith('#/product/')) return iconLink('К товару', from, 'back')
  return product ? iconLink('Каталог', '#/catalog', 'back') : iconLink('Рецепты', '#/recipes', 'back')
}
function applicability(choice: Choice, onProduct: boolean) {
  if (choice.technical)
    return choice.technical.plu ? '' : 'Соответствие карты этому товару по PLU не подтверждено.'
  const relation = choice.relation
  if (!relation || relation.matchStatus === 'SOURCE_SUPPORTED_MATCH') return ''
  if (relation.relationship === 'RELATED_WHOLE_PREPARATION')
    return 'Состав и шаги приведены для целой пиццы. Пересчёт на кусок не подтверждён.'
  if (relation.relationship === 'LEGACY_COMBINED_CARD_CANDIDATE')
    return 'Памятка общая для шаурмы и шавермы. Приготовление этого варианта не подтверждено.'
  return onProduct
    ? 'Рецепт для этого товара не подтверждён.'
    : 'Соответствие товара на фото этому рецепту не подтверждено.'
}
function compactMass(raw: string) {
  return raw.replace(/\s/gu, '').replace(/гр$/u, 'г')
}
function detailView(
  repo: ReviewRepository,
  product: Product | undefined,
  choices: Choice[],
  onProduct: boolean,
  from: string | null,
) {
  const view = el(
    'article',
    undefined,
    'kitchen-detail ' + (onProduct ? 'product-page' : 'recipe-page'),
  )
  const nav = el('div', undefined, 'detail-nav')
  nav.append(backLink(from, onProduct))
  view.append(nav)
  const photo = product && repo.productPhoto(product.plu)
  if (product && photo) {
    const frame = productImage(product, photo, true)
    frame.classList.add('detail-photo')
    frame.dataset.shape = photo.pixelWidth / photo.pixelHeight > 1.45 ? 'wide' : 'compact'
    view.append(frame)
  }
  const mass = product?.titleMassObservation?.raw
  let title = onProduct ? product!.name : choices[0]!.card.name
  if (onProduct && mass && title.endsWith(mass)) title = title.slice(0, -mass.length).trimEnd()
  const heading = el('h1', title)
  if (onProduct && product) heading.setAttribute('aria-label', product.name)
  view.append(heading)
  const meta = el('div', undefined, 'essential-meta')
  const measures = el('div', undefined, 'detail-measures')
  meta.append(measures)
  if (product) {
    const ids = el('div', undefined, 'detail-identifiers')
    const code = onProduct
      ? el('span', 'PLU ' + product.plu, 'plu-code')
      : link('PLU ' + product.plu, '#/product/' + product.id, 'plu-code')
    if (!onProduct) code.setAttribute('aria-label', product.name + ', PLU ' + product.plu)
    ids.append(code, copyButton(product.plu))
    if (repo.data.qr.some((q) => q.printedPlu === product.plu))
      ids.append(link('Открыть QR', '#/qr/' + product.id, 'qr-access'))
    meta.append(ids)
  }
  view.append(meta)
  if (product && !photo && onProduct) view.append(el('small', 'Фото недоступно', 'missing-photo'))
  if (!choices.length) {
    if (mass) measures.append(el('span', 'Масса товара ' + mass))
    view.append(
      el('p', 'Для этого товара в справочнике нет рецепта.', 'unavailable'),
      link('Библиотека рецептов', '#/recipes', 'text-link'),
    )
    return view
  }
  const active = el('div')
  const select = el('select')
  if (choices.length > 1) {
    const label = el('label', 'Вариант рецепта', 'recipe-picker')
    for (const [i, choice] of choices.entries()) select.add(new Option(choice.label, String(i)))
    label.append(select)
    view.append(label)
  }
  const render = (choice: Choice) => {
    measures.replaceChildren()
    const { card, relation } = choice
    const weight = card.weight
    const amount = (label: string, value: string) => {
      const pair = el('span')
      pair.append(label + ' ', el('strong', value))
      measures.append(pair)
    }
    const portion = product?.identityType === 'INDIVIDUAL_SALES_PORTION'
    const sameMass =
      mass &&
      weight &&
      (compactMass(mass) === compactMass(weight) ||
        (choice.technical &&
          choice.technical.manufacturingYield.normalizedGrams ===
            product?.titleMassObservation?.normalizedValue))
    if (sameMass) amount('Масса товара и выход', choice.technical ? mass : weight)
    else {
      if (mass) amount(portion ? 'Порция в продаже' : 'Масса товара', mass)
      if (weight)
        amount(
          relation?.relationship === 'RELATED_WHOLE_PREPARATION'
            ? 'Целая пицца'
            : relation?.relationship === 'RELATED_WHOLE_ASSEMBLY'
              ? 'Сэндвич целиком'
              : 'Выход',
          weight,
        )
    }
    if (card.cut) measures.append(el('span', card.cut))
    if (!onProduct && relation?.relationship === 'LEGACY_COMBINED_CARD_CANDIDATE' && product)
      measures.append(el('span', 'На фото: ' + product.name))
    const body = recipeContents(repo, card)
    const hint = applicability(choice, onProduct || !photo)
    active.replaceChildren()
    if (hint) active.append(el('p', hint, 'applicability'))
    const weightNote = yieldCaution(
      card.id,
      repo.conflicts(['legacy:' + card.id]).map((c) => c.id),
    )
    if (weightNote) active.append(el('p', weightNote, 'value-caution'))
    active.append(body)
    const variants = relatedProducts(repo, card).filter((v) => v.product.id !== product?.id)
    if (variants.length) {
      const list = el('div', undefined, 'variant-links')
      list.append(el('span', 'Другие варианты'))
      for (const v of variants) list.append(link(v.product.name, '#/product/' + v.product.id))
      active.append(list)
    }
    if (onProduct && !choice.technical)
      active.append(link('Открыть рецепт отдельно', '#/r/' + card.id, 'text-link'))
    if (choice.technical)
      active.append(
        link(
          'Открыть технологическую карту',
          '#/document/' + choice.technical.source.sourceId,
          'text-link',
        ),
      )
  }
  const saved = history.state?.recipeChoice
  const initial = saved?.path === location.hash ? choices.findIndex((c) => c.card.id === saved.id) : -1
  select.value = String(Math.max(0, initial))
  select.addEventListener('change', () => {
    const choice = choices[Number(select.value)]!
    history.replaceState(
      { ...history.state, recipeChoice: { path: location.hash, id: choice.card.id } },
      '',
    )
    render(choice)
  })
  render(choices[Math.max(0, initial)]!)
  view.append(active)
  return view
}
export function productView(repo: ReviewRepository, id: string, from: string | null) {
  const product = repo.data.products.find((p) => p.id === id)
  if (!product) return missing('Товар не найден')
  const choices: Choice[] = []
  for (const record of repo.data.technical.filter(
    (t) => (t.plu ?? t.filenamePluCandidate) === product.plu,
  ))
    choices.push(technicalChoice(record))
  for (const relation of repo.data.mappings.filter((m) => m.skuId === id)) {
    const card = repo.cards.find((r) => r.id === relation.recipeId)
    if (card)
      choices.push({
        card,
        relation,
        label:
          relation.relationship === 'RELATED_WHOLE_PREPARATION'
            ? 'Памятка для целой пиццы'
            : 'Памятка · ' + card.name,
      })
  }
  return detailView(repo, product, choices, true, from)
}
export function fullRecipe(repo: ReviewRepository, card: ReviewRecipe, from: string | null) {
  const related = relatedProducts(repo, card)
  // A slice references the whole preparation but cannot supply its main photo or its PLU.
  const eligible = related.filter((v) => v.relation.relationship !== 'RELATED_WHOLE_PREPARATION')
  const pictured = eligible.filter((v) => repo.productPhoto(v.product.plu))
  const selected =
    pictured.find((v) => v.product.identityType === 'SHAWARMA') ?? pictured[0] ?? eligible[0]
  return detailView(
    repo,
    selected?.product,
    [{ card, relation: selected?.relation, label: card.name }],
    false,
    from,
  )
}

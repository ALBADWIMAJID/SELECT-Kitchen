import type { ReviewRepository } from '../../data/repositories/review.ts'
import type { ReviewRecipe } from '../../domain/schemas/review.ts'
import { el, field, link } from '../../shared/dom.ts'
import { icon } from '../../shared/icons.ts'
import { disclosure, rawRecord } from './evidence.ts'
import { ingredientCaution, stepCaution, storageCaution } from './recipe-cautions.ts'

function section(title: string, ...content: Node[]) {
  const part = el('section', undefined, 'content-section')
  part.append(el('h2', title), ...content)
  return part
}
function caution(message: string) {
  return el('p', message, 'value-caution')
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
function amount(value: string) {
  const cell = el('td', undefined, 'quantity')
  // Only separate typographic runs. textContent remains exactly the original value.
  const parts = /^(\d+(?:[,.]\d+)?) (\S+)(.*)$/u.exec(value)
  if (parts) {
    const measure = el('span', parts[1] + ' ', 'measure')
    measure.append(el('span', parts[2], 'unit'))
    cell.append(measure)
    if (parts[3]) cell.append(el('span', parts[3], 'quantity-detail'))
  } else cell.textContent = value
  return cell
}
function composition(title = 'Количество') {
  const table = el('table', undefined, 'composition')
  table.setAttribute('aria-label', 'Состав')
  const header = table.createTHead().insertRow()
  for (const text of ['Ингредиент', title]) {
    const th = el('th', text)
    th.scope = 'col'
    header.append(th)
  }
  const body = table.createTBody()
  return { table, body }
}
function ingredientRow(name: string | Node, quantity: string, note?: string) {
  const row = el('tr')
  const label = el('th')
  label.scope = 'row'
  label.append(name)
  if (note) label.append(caution(note))
  row.append(label, amount(quantity))
  return row
}
function ingredientName(repo: ReviewRepository, card: ReviewRecipe, name: string, target?: string) {
  if (target) {
    const direct = link(name, '#/r/' + target, 'ingredient-link')
    direct.append(icon('arrow'))
    return direct
  }
  const ids = new Set(
    repo.data.materials.ingredientUses
      .filter(
        (u) => u.recipeId === card.id && u.nameRaw === name && u.candidatePreparationId !== card.id,
      )
      .map((u) => u.candidatePreparationId),
  )
  const candidates = repo.cards.filter((r) => ids.has(r.id))
  if (!candidates.length) return name
  const panel = el('details', undefined, 'ingredient-choice')
  const summary = el('summary', name)
  summary.append(icon('arrow'))
  panel.append(summary, el('p', 'Связь с этим ингредиентом не подтверждена.'))
  for (const candidate of candidates)
    panel.append(link(candidate.name, '#/r/' + candidate.id, 'ingredient-link'))
  return panel
}
function batchParts(
  repo: ReviewRepository,
  card: ReviewRecipe,
  batch: NonNullable<ReviewRecipe['batch']>,
) {
  const control = el(
    'label',
    card.id === 'rp-rice' ? 'Масса сухого риса' : 'Размер партии',
    'batch-picker',
  )
  const sizes = el('select')
  const labels = batch.sizes.map((size) => String(size) + (batch.unit ?? ' г'))
  labels.forEach((text, i) => sizes.add(new Option(text, String(i))))
  sizes.value = String(batch.def ?? Math.min(2, labels.length - 1))
  control.append(sizes)
  const { table, body } = composition()
  const rows = [...batch.rows]
  if (batch.extra) rows.push(['Выход', batch.extra.out], ['Остаток', batch.extra.rest])
  const full = el('table', undefined, 'batch-table')
  const header = full.createTHead().insertRow()
  header.append(...['Позиция', ...labels].map((s) => el('th', s)))
  const allRows = full.createTBody()
  for (const [name, values] of rows) {
    const row = allRows.insertRow()
    const label = el('th', name)
    label.scope = 'row'
    row.append(label, ...values.map((v) => el('td', v + ' г')))
  }
  const note = el('p', undefined, 'value-caution')
  const refresh = () => {
    const col = Number(sizes.value)
    body.replaceChildren(
      ...batch.rows.map(([name, v]) => ingredientRow(ingredientName(repo, card, name), v[col] + ' г')),
    )
    note.textContent = ''
    const input = batch.rows.reduce((sum, [, v]) => sum + v[col]!, 0)
    if (batch.extra) {
      note.textContent =
        'Выход ' +
        batch.extra.out[col] +
        ' г, остаток ' +
        batch.extra.rest[col] +
        ' г. Их сумма расходится с массой ингредиентов (' +
        input +
        ' г).'
    } else if (card.id === 'rp-crab-shrimp') {
      note.textContent =
        'Количество на порцию различается по партиям. Используйте данные выбранной колонки для сравнения.'
    } else if (
      card.id !== 'rp-rice' &&
      (batch.unit ?? ' г').trim() === 'г' &&
      input !== batch.sizes[col]
    ) {
      note.textContent = 'Масса ингредиентов (' + input + ' г) отличается от указанного размера партии.'
    }
    note.hidden = !note.textContent
  }
  sizes.addEventListener('change', refresh)
  refresh()
  const copy = el('button', 'Копировать состав', 'secondary')
  copy.type = 'button'
  const feedback = el('span', '', 'copy-feedback')
  feedback.setAttribute('role', 'status')
  copy.addEventListener('click', async () => {
    const text = batch.rows.map(([name, v]) => name + ' — ' + v[Number(sizes.value)] + ' г').join('\n')
    try {
      await navigator.clipboard.writeText(text)
      feedback.textContent = 'Состав скопирован'
    } catch {
      feedback.textContent = 'Не удалось скопировать состав.'
    }
  })
  const scroll = el('div', undefined, 'table-scroll')
  scroll.tabIndex = 0
  scroll.setAttribute('role', 'region')
  scroll.setAttribute('aria-label', 'Все исходные колонки')
  scroll.append(full)
  const primary = section('Состав', control, table, note)
  primary.classList.add('batch')
  const extra = section('Таблица замесов', disclosure('Все исходные колонки', scroll), copy, feedback)
  if (batch.note) extra.append(el('p', batch.note))
  return { primary, extra }
}
function storage(card: ReviewRecipe) {
  const data = el('dl', undefined, 'storage-fields')
  for (const [text = '', type] of card.storage ?? []) {
    const value = text.replace(/^[❄⏱🌡🛍]\uFE0F?\s*/u, '')
    const title = type === 'time' ? 'Срок хранения' : /°\s*C/u.test(value) ? 'Температура' : 'Условия'
    data.append(field(title, value))
  }
  const part = section('Хранение', data)
  const message = storageCaution(card.id)
  if (message) part.append(caution(message))
  return part
}
export function recipeContents(repo: ReviewRepository, card: ReviewRecipe) {
  const body = el('div', undefined, 'recipe-body')
  body.dataset.recipe = card.id
  const batch = card.batch ? batchParts(repo, card, card.batch) : undefined
  if (card.ing?.length) {
    const ingredients = composition(card.id.startsWith('technical-') ? 'Нетто' : 'Количество')
    for (const [name, value, target] of card.ing) {
      if (name === undefined || value === undefined) continue
      ingredients.body.append(
        ingredientRow(
          ingredientName(repo, card, name, target),
          value,
          ingredientCaution(card.id, name),
        ),
      )
    }
    body.append(section('Состав', ingredients.table))
  }
  if (batch) body.append(batch.primary)
  if (card.steps?.length) {
    const list = el('ol', undefined, 'steps')
    card.steps.forEach((step, index) => {
      const row = el('li')
      row.append(el('p', typeof step === 'string' ? step : step.t))
      const time = typeof step === 'string' ? card.timers?.[index] : step.timer
      const note = stepCaution(card.id, index)
      if (time !== undefined) {
        const label = typeof step === 'string' ? 'Время' : step.tl
        row.append(el('span', label + ' · ' + time + ' с', 'step-time'))
      }
      if (note) row.append(caution(note))
      list.append(row)
    })
    body.append(section('Приготовление', list))
  }
  if (card.blocks) body.append(section('Порядок работы', blocks(card.blocks)))
  if (card.storage?.length) body.append(storage(card))
  const notes = [card.note, ...(card.warn ?? []), ...(card.info ?? [])].filter((n): n is string =>
    Boolean(n),
  )
  if (notes.length) {
    const list = el('ul')
    for (const text of notes) {
      const item = el('li', text.replace(/^(?:danger|warn):/u, ''))
      if (text.startsWith('danger:')) item.className = 'restriction'
      list.append(item)
    }
    const group = section('Важно', list)
    group.classList.add('important-notes')
    body.append(group)
  }
  if (batch) body.append(batch.extra)
  if (card.calc === 'rice')
    body.append(
      caution('Заправку рассчитывают по массе готового риса. Правило округления масла не согласовано.'),
    )
  if (card.after) body.append(section('После приготовления', blocks(card.after)))
  return body
}

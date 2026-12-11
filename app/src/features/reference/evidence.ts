import { recordLabels, valueLabels } from './record-labels.ts'
import type { ReviewRepository } from '../../data/repositories/review.ts'
import type { ReviewLocator } from '../../domain/schemas/review.ts'
import { statusLabel } from '../../shared/components.ts'
import { el, link } from '../../shared/dom.ts'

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
  if (typeof value === 'boolean') return el('span', value ? 'Да' : 'Нет')
  if (typeof value === 'number') return el('span', value.toLocaleString('ru-RU', { maximumFractionDigits: 20 }))
  if (value === null || typeof value !== 'object')
    return el('span', value === null ? '—' : (valueLabels[String(value)] ?? String(value)))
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
    row.append(el('dt', rawLabels[key] ?? recordLabels[key] ?? valueLabels[key] ?? key), description)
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

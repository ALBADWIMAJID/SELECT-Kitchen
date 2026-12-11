import { el, link } from './dom.ts'
import { icon, type Icon } from './icons.ts'

export function iconLink(label: string, href: string, glyph: Icon) {
  const anchor = link('', href, 'back')
  anchor.append(icon(glyph), document.createTextNode(label))
  return anchor
}
export function statusLabel(label: string, tone: 'success' | 'warning' | 'neutral', glyph: Icon) {
  const status = el('span', undefined, 'status-label ' + tone)
  status.append(icon(glyph), document.createTextNode(label))
  return status
}
export function statePanel(glyph: Icon, message: string, className = '') {
  const panel = el('div', undefined, 'state-panel ' + className)
  panel.append(icon(glyph), el('p', message))
  return panel
}
export function searchField(options: {
  id: string
  label: string
  placeholder?: string
  compact?: boolean
  value?: string
  submit?: (query: string) => void
  change?: (query: string) => void
}) {
  const form = el('form', undefined, 'search-field')
  form.setAttribute('role', 'search')
  const label = el('label', options.label, options.compact ? 'visually-hidden' : undefined)
  label.htmlFor = options.id
  const group = el('div', undefined, 'search-group')
  const box = el('div', undefined, 'search-box')
  const input = el('input')
  input.type = 'search'
  input.id = options.id
  input.maxLength = 160
  input.autocomplete = 'off'
  input.placeholder = options.placeholder ?? 'Например, пицца'
  input.value = options.value ?? ''
  input.required = Boolean(options.submit)
  const clear = el('button', undefined, 'clear-search icon-button')
  clear.type = 'button'
  clear.setAttribute('aria-label', 'Очистить поиск')
  clear.append(icon('close'))
  const update = () => {
    clear.hidden = input.value.length === 0
    options.change?.(input.value)
  }
  clear.addEventListener('click', () => {
    input.value = ''
    update()
    input.focus()
  })
  input.addEventListener('input', update)
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    if (input.value.trim()) options.submit?.(input.value)
  })
  if (!options.compact) box.append(icon('search'))
  box.append(input, clear)
  group.append(box)
  if (options.submit) {
    const button = options.compact
      ? el('button', undefined, 'icon-button search-submit')
      : el('button', 'Найти', 'action')
    button.type = 'submit'
    if (options.compact) {
      button.setAttribute('aria-label', 'Найти')
      button.append(icon('search'))
      box.append(button)
    } else group.append(button)
  }
  form.append(label, group)
  clear.hidden = !input.value
  return { form, input }
}
export function copyButton(value: string) {
  const wrapper = el('div', undefined, 'copy-control')
  const button = el('button', undefined, 'copy-button')
  button.type = 'button'
  button.append(icon('copy'), el('span', 'Скопировать PLU'))
  const feedback = el('span', '', 'copy-feedback')
  feedback.setAttribute('role', 'status')
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(value)
      feedback.textContent = 'PLU скопирован'
    } catch {
      feedback.textContent = 'Не удалось скопировать. Выделите код вручную.'
    }
  })
  wrapper.append(button, feedback)
  return wrapper
}

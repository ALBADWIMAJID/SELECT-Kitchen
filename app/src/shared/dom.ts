export function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string) {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  if (cls) node.className = cls
  return node
}
export function link(text: string, href: string, cls?: string) {
  const a = el('a', text, cls)
  a.href = href
  return a
}
export function field(title: string, value: string) {
  const pair = el('div', undefined, 'field')
  pair.append(el('dt', title), el('dd', value))
  return pair
}

interface Entry {
  hash: string
  scroll: number
  focus: string | null
  from: string | null
}
export function viewHistory(root: HTMLElement) {
  history.scrollRestoration = 'manual'
  const entries = new Map<number, Entry>()
  let sequence = 0
  let current: Entry | undefined
  let next: { hash: string; from: string } | undefined
  const save = () => {
    if (!current) return
    current.scroll = window.scrollY
    const focused = document.activeElement?.closest<HTMLAnchorElement>('.result')
    if (focused && root.contains(focused)) current.focus = focused.hash
  }
  window.addEventListener(
    'scroll',
    () => {
      if (current?.hash === location.hash) save()
    },
    { passive: true },
  )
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
    const target =
      event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#/"]') : null
    if (!target || target.hash === location.hash) return
    save()
    if (target.classList.contains('back') && current?.from === target.hash) {
      event.preventDefault()
      history.back()
      return
    }
    next = { hash: target.hash, from: location.hash }
  })
  return {
    enter() {
      const key: unknown = history.state?.selectView
      const prior = typeof key === 'number' ? entries.get(key) : undefined
      if (prior?.hash === location.hash) {
        current = prior
        next = undefined
        return { restore: true, ...prior }
      }
      current = {
        hash: location.hash,
        scroll: 0,
        focus: null,
        from: next?.hash === location.hash ? next.from : null,
      }
      next = undefined
      const id = ++sequence
      entries.set(id, current)
      history.replaceState({ ...history.state, selectView: id }, '')
      return { restore: false, ...current }
    },
  }
}

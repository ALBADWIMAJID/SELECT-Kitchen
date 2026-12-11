import { el, field } from '../shared/dom.ts'
import type { PwaClient, PwaViewState } from './client.ts'

const phaseLabels: Record<PwaViewState['phase'], string> = {
  NOT_READY: 'Подготовка к работе офлайн',
  DOWNLOADING: 'Загрузка данных',
  READY: 'Доступно без интернета',
  FAILED: 'Не удалось завершить загрузку',
  UPDATE_AVAILABLE: 'Доступна новая версия',
}
const issues: Record<NonNullable<PwaViewState['reason']>, string> = {
  quota: 'В хранилище браузера недостаточно места.',
  network: 'Проверьте подключение к интернету и повторите загрузку.',
  integrity: 'Часть файлов не прошла проверку. Повторите загрузку.',
  storage: 'Браузеру не удалось сохранить часть файлов.',
}
const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })

function installHelp() {
  const details = el('details', undefined, 'pwa-install-help')
  const appleMobile =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  details.append(el('summary', 'Как установить'))
  if (appleMobile) {
    const steps = el('ol')
    for (const step of [
      'Откройте справочник в Safari.',
      'Нажмите «Поделиться» и выберите «На экран „Домой“».',
      'Включите «Открывать как веб-приложение», если есть такой переключатель, и нажмите «Добавить».',
    ])
      steps.append(el('li', step))
    details.append(steps)
  } else {
    const text = /Android/.test(navigator.userAgent)
      ? 'В Chrome откройте меню ⋮ и выберите «Установить приложение» или «Добавить на главный экран».'
      : 'Откройте меню браузера и выберите установку приложения, если этот пункт доступен.'
    details.append(el('p', text))
  }
  return details
}

export function pwaSettings(client: PwaClient) {
  const section = el('section', undefined, 'detail-meta pwa-settings')
  const status = el('p', undefined, 'pwa-status')
  status.setAttribute('role', 'status')
  status.tabIndex = -1
  const connection = el('p', undefined, 'pwa-caption')
  const stateRow = el('div', undefined, 'pwa-state-row')
  stateRow.append(status, connection)
  const detail = el('p', undefined, 'pwa-details')
  const download = el('div', undefined, 'pwa-download')
  const progress = el('progress')
  progress.setAttribute('aria-label', 'Проверка файлов для работы офлайн')
  const files = el('p', undefined, 'pwa-caption')
  download.append(progress, files)

  const retry = el('button', 'Повторить загрузку', 'secondary')
  retry.type = 'button'
  retry.addEventListener('click', () => void client.retry())
  const update = el('button', 'Обновить', 'action')
  update.type = 'button'
  update.addEventListener('click', () => void client.activate())
  const install = el('button', 'Установить приложение', 'secondary')
  install.type = 'button'
  install.addEventListener('click', () => void client.install())
  const actions = el('div', undefined, 'pwa-actions')
  actions.append(retry, update, install)

  const instructions = installHelp()
  const versions = el('dl', undefined, 'detail-fields')
  const app = field('Версия приложения', '')
  const timestamp = field('Последняя успешная загрузка', 'Ожидается загрузка')
  versions.append(app, timestamp)

  const persist = el('button', 'Защитить офлайн-данные', 'secondary')
  persist.type = 'button'
  persist.addEventListener('click', () => void client.persist())
  const persistence = el('p', undefined, 'pwa-caption')
  persistence.setAttribute('role', 'status')

  section.append(
    el('h2', 'Работа офлайн'),
    stateRow,
    detail,
    download,
    actions,
    instructions,
    versions,
    persist,
    persistence,
  )

  client.subscribe((state) => {
    section.dataset.pwaState = state.phase
    section.dataset.pwaReady = String(state.ready)
    section.dataset.pwaConnectivity = state.online ? 'online' : 'offline'
    const label =
      state.availability === 'development'
        ? 'Работа без интернета доступна в выпускной версии'
        : state.availability === 'unsupported'
          ? 'Офлайн-режим недоступен'
          : phaseLabels[state.phase]
    if (status.textContent !== label) status.textContent = label
    connection.textContent = state.online
      ? 'В сети'
      : state.ready
        ? 'Без интернета'
        : 'Без интернета. Загрузка справочника ещё не завершена.'
    detail.textContent =
      state.availability === 'unsupported'
        ? 'Нужны защищённый адрес и браузер с поддержкой офлайн-приложений.'
        : state.updateFailed
          ? 'Загрузка новой версии прервалась. Текущий справочник доступен.'
          : state.phase === 'FAILED' && state.reason
            ? issues[state.reason]
            : ''
    detail.hidden = !detail.textContent

    download.hidden = !state.download && state.phase !== 'DOWNLOADING'
    if (state.download?.total) {
      progress.max = state.download.total
      progress.value = state.download.completed
      files.textContent =
        'Проверено файлов: ' + state.download.completed + ' из ' + state.download.total
    } else {
      progress.removeAttribute('value')
      files.textContent = ''
    }

    const focused = document.activeElement
    retry.hidden = !state.retry
    update.hidden = state.phase !== 'UPDATE_AVAILABLE' || state.updateFailed
    update.disabled = state.activating
    install.hidden = !state.installable
    if (focused instanceof HTMLButtonElement && actions.contains(focused) && focused.hidden)
      status.focus({ preventScroll: true })
    actions.hidden = retry.hidden && update.hidden && install.hidden
    instructions.hidden = state.installed
    app.querySelector('dd')!.textContent = state.appVersion
    const saved = new Date(state.updatedAt ?? NaN)
    timestamp.querySelector('dd')!.textContent = Number.isFinite(saved.getTime())
      ? dateFormat.format(saved)
      : 'Ожидается загрузка'
    persist.hidden =
      !state.ready ||
      !state.canPersist ||
      state.persistence === 'granted' ||
      state.persistence === 'denied'
    persist.disabled = state.persistence === 'checking'
    persistence.textContent =
      state.persistence === 'granted'
        ? 'Браузер разрешил постоянное хранение.'
        : state.persistence === 'denied'
          ? 'Браузер не разрешил постоянное хранение.'
          : ''
    persistence.hidden = !persistence.textContent
  })
  return section
}

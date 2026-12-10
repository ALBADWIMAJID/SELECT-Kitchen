import '../styles/base.css'
import { KitchenDatabase, StorageError } from '../persistence/database.ts'
import { Catalog } from '../data/repositories/catalog.ts'
import { mount } from './app-shell.ts'
import { el } from '../shared/dom.ts'
import { statePanel } from '../shared/components.ts'
import { manifest as pilotManifest } from '../data/generated/pilot.json'
import pilotUrl from '../data/generated/pilot.json?url&no-inline'
import { maxImportBytes, ValidationError } from '../domain/validation/validate.ts'
import { loadReview } from '../data/repositories/review.ts'

async function bootstrapBytes() {
  const response = await fetch(pilotUrl, { credentials: 'same-origin', redirect: 'error' })
  if (!response.ok || !response.body) throw Error('Dataset unavailable')
  const reader = response.body.getReader(),
    decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0,
    raw = ''
  try {
    for (;;) {
      const part = await reader.read()
      if (part.done) break
      bytes += part.value.byteLength
      if (bytes > maxImportBytes) {
        await reader.cancel()
        throw Error('Size limit exceeded')
      }
      raw += decoder.decode(part.value, { stream: true })
    }
    return raw + decoder.decode()
  } finally {
    reader.releaseLock()
  }
}
async function initialize() {
  const root = document.getElementById('app')
  if (!root) throw Error('Missing application root')
  let db: KitchenDatabase | undefined
  try {
    db = await KitchenDatabase.open()
    const stored = await db.active(pilotManifest.version)
    const raw = stored ?? (await bootstrapBytes())
    const catalog = await Catalog.open(raw)
    const [review, scale, favorites] = await Promise.all([
      loadReview(catalog),
      db.scale(),
      db.favorites(),
    ])
    if (stored === null) await db.activate(raw)
    mount(root, catalog, review, db, scale ?? 100, favorites)
  } catch (e) {
    db?.close()
    const reasons = {
      DATABASE_UNAVAILABLE: 'Локальное хранилище недоступно',
      QUOTA_EXCEEDED: 'В хранилище недостаточно места',
      INVALID_DATA: 'Набор данных не прошёл проверку',
      INCOMPATIBLE_SCHEMA: 'Версия данных несовместима',
      TRANSACTION_FAILURE: 'Ошибка транзакции хранилища',
      MIGRATION_FAILURE: 'Не удалось открыть версию хранилища',
    }
    const main = el('main')
    main.setAttribute('role', 'alert')
    main.append(
      el('h1', 'Справочник недоступен'),
      statePanel(
        'info',
        e instanceof StorageError
          ? reasons[e.code]
          : e instanceof ValidationError
            ? 'Набор данных не прошёл проверку'
            : 'Не удалось загрузить и проверить данные',
      ),
    )
    const retry = el('button', 'Повторить', 'action')
    retry.addEventListener('click', () => location.reload())
    main.append(retry)
    root.replaceChildren(main)
  }
}
void initialize()

import { z } from 'zod'
import { datasetManifest, type DatasetManifest } from '../domain/schemas/dataset.ts'
import { publishedSnapshot } from '../domain/publication/policy.ts'
import { ValidationError } from '../domain/validation/validate.ts'
import type {
  FavoriteKey,
  FavoritesRepository,
  TextScale,
  UserPreferencesRepository,
} from '../data/repositories/contracts.ts'

export type StorageCode =
  | 'DATABASE_UNAVAILABLE'
  | 'QUOTA_EXCEEDED'
  | 'INVALID_DATA'
  | 'INCOMPATIBLE_SCHEMA'
  | 'TRANSACTION_FAILURE'
  | 'MIGRATION_FAILURE'
export class StorageError extends Error {
  readonly code: StorageCode
  constructor(code: StorageCode, cause?: unknown) {
    super(code, { cause })
    this.code = code
  }
}
function classify(error: unknown, fallback: StorageCode): StorageError {
  if (error instanceof StorageError) return error
  if (error instanceof ValidationError)
    return new StorageError(
      error.issues.some((i) => i.code === 'INCOMPATIBLE_SCHEMA')
        ? 'INCOMPATIBLE_SCHEMA'
        : 'INVALID_DATA',
      error,
    )
  const name = typeof error === 'object' && error !== null && 'name' in error ? error.name : ''
  if (name === 'QuotaExceededError') return new StorageError('QUOTA_EXCEEDED', error)
  if (name === 'VersionError') return new StorageError('MIGRATION_FAILURE', error)
  return new StorageError(fallback, error)
}
const stores = ['manifests', 'snapshots', 'active', 'preferences'] as const
const scaleSchema = z.union([z.literal(100), z.literal(115), z.literal(130)])
type Store = (typeof stores)[number]
function isFavorite(key: unknown): key is FavoriteKey {
  return (
    typeof key === 'string' && /^(?:product\/sku:[0-9]{1,18}|recipe\/[a-z0-9][a-z0-9-]{0,80})$/.test(key)
  )
}
export class KitchenDatabase implements UserPreferencesRepository, FavoritesRepository {
  private readonly db: IDBDatabase
  private constructor(db: IDBDatabase) {
    this.db = db
    db.onversionchange = () => db.close()
  }
  static open(name = 'select-kitchen-phase03', factory?: IDBFactory): Promise<KitchenDatabase> {
    return new Promise((resolve, reject) => {
      let request: IDBOpenDBRequest
      try {
        request = (factory ?? globalThis.indexedDB).open(name, 1)
      } catch (e) {
        reject(classify(e, 'DATABASE_UNAVAILABLE'))
        return
      }
      let failed = false
      const fail = (e: unknown, code: StorageCode) => {
        failed = true
        reject(classify(e, code))
      }
      request.onblocked = () => fail(undefined, 'MIGRATION_FAILURE')
      request.onupgradeneeded = (event) => {
        try {
          if (failed || event.oldVersion !== 0) throw new Error('Unsupported or blocked migration')
          for (const store of stores) request.result.createObjectStore(store)
          if (request.transaction)
            request.transaction.onabort = () => fail(request.transaction?.error, 'MIGRATION_FAILURE')
        } catch (e) {
          request.transaction?.abort()
          fail(e, 'MIGRATION_FAILURE')
        }
      }
      request.onerror = () => fail(request.error, 'DATABASE_UNAVAILABLE')
      request.onsuccess = () => {
        if (failed) {
          request.result.close()
          return
        }
        if (!stores.every((s) => request.result.objectStoreNames.contains(s))) {
          request.result.close()
          fail(undefined, 'MIGRATION_FAILURE')
          return
        }
        resolve(new KitchenDatabase(request.result))
      }
    })
  }
  close() {
    this.db.close()
  }
  private transaction<T>(
    names: Store[],
    mode: IDBTransactionMode,
    work: (tx: IDBTransaction, finish: (v: T) => void) => void,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      let tx: IDBTransaction | undefined
      let result: T
      try {
        tx = this.db.transaction(names, mode)
        tx.oncomplete = () => resolve(result)
        tx.onabort = () => reject(classify(tx?.error, 'TRANSACTION_FAILURE'))
        work(tx, (v) => {
          result = v
        })
      } catch (e) {
        tx?.abort()
        reject(classify(e, 'TRANSACTION_FAILURE'))
      }
    })
  }
  async activate(raw: string): Promise<DatasetManifest> {
    let manifest: DatasetManifest
    try {
      manifest = (await publishedSnapshot(raw)).manifest
    } catch (e) {
      throw classify(e, 'INVALID_DATA')
    }
    return this.transaction(['manifests', 'snapshots', 'active'], 'readwrite', (tx, done) => {
      tx.objectStore('manifests').put(manifest, manifest.version)
      tx.objectStore('snapshots').put(raw, manifest.version)
      tx.objectStore('active').put(manifest.version, 'current')
      done(manifest)
    })
  }
  async active(expectedVersion?: string): Promise<string | null> {
    // All reads share one transaction, including reads scheduled from the pointer callback.
    const snapshot = await this.transaction<{
      raw: unknown
      manifest: unknown
      version: unknown
    } | null>(['active', 'snapshots', 'manifests'], 'readonly', (tx, done) => {
      const pointer = tx.objectStore('active').get('current')
      pointer.onsuccess = () => {
        const version: unknown = pointer.result
        if (version === undefined) {
          done(null)
          return
        }
        if (typeof version !== 'string') {
          done({ version, raw: null, manifest: null })
          return
        }
        const raw = tx.objectStore('snapshots').get(version)
        const manifest = tx.objectStore('manifests').get(version)
        manifest.onsuccess = () => done({ version, raw: raw.result, manifest: manifest.result })
      }
    })
    if (snapshot === null) return null
    if (typeof snapshot.raw !== 'string') throw new StorageError('INVALID_DATA')
    try {
      const stored = datasetManifest.safeParse(snapshot.manifest)
      if (!stored.success || stored.data.version !== snapshot.version)
        throw new StorageError('INVALID_DATA')
      // The app can validate a newer bundled snapshot before changing the active pointer.
      if (expectedVersion && snapshot.version !== expectedVersion) return null
      const actual = (await publishedSnapshot(snapshot.raw)).manifest
      if (actual.version !== stored.data.version) throw new StorageError('INVALID_DATA')
      return snapshot.raw
    } catch (e) {
      throw classify(e, 'INVALID_DATA')
    }
  }
  async scale(): Promise<TextScale | null> {
    const value = await this.transaction<unknown>(['preferences'], 'readonly', (tx, done) => {
      const r = tx.objectStore('preferences').get('textScale')
      r.onsuccess = () => done(r.result)
    })
    if (value === undefined) return null
    const scale = scaleSchema.safeParse(value)
    if (!scale.success) throw new StorageError('INVALID_DATA')
    return scale.data
  }
  async saveScale(value: TextScale): Promise<void> {
    if (!scaleSchema.safeParse(value).success) throw new StorageError('INVALID_DATA')
    return this.transaction(['preferences'], 'readwrite', (tx, done) => {
      tx.objectStore('preferences').put(value, 'textScale')
      done()
    })
  }
  favorites(): Promise<FavoriteKey[]> {
    return this.transaction(['preferences'], 'readonly', (tx, done) => {
      const request = tx.objectStore('preferences').getAllKeys()
      request.onsuccess = () => done(request.result.filter(isFavorite))
    })
  }
  async saveFavorite(key: FavoriteKey, selected: boolean): Promise<void> {
    if (!isFavorite(key)) throw new StorageError('INVALID_DATA')
    return this.transaction(['preferences'], 'readwrite', (tx, done) => {
      const store = tx.objectStore('preferences')
      if (selected) store.put(true, key)
      else store.delete(key)
      done()
    })
  }
}

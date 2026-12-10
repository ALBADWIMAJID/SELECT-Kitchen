import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { KitchenDatabase } from '../../app/src/persistence/database.ts'
import { fixture, raw } from '../fixtures/pilot.ts'

let factory: IDBFactory, db: KitchenDatabase
const name = 'select-kitchen-phase03-test'
beforeEach(async () => {
  factory = new IDBFactory()
  db = await KitchenDatabase.open(name, factory)
})
afterEach(() => {
  vi.restoreAllMocks()
  db.close()
})
it('atomically stores, closes and restores a validated release and preferences', async () => {
  expect(await db.active()).toBeNull()
  expect(await db.scale()).toBeNull()
  expect((await db.activate(raw)).version).toBe(fixture().manifest.version)
  await db.saveScale(115)
  db.close()
  db = await KitchenDatabase.open(name, factory)
  expect(await db.active()).toBe(raw)
  expect(await db.scale()).toBe(115)
})
it('rejects invalid and incompatible candidates while retaining the last valid snapshot', async () => {
  await db.activate(raw)
  for (const [text, code] of [
    ['{', 'INVALID_DATA'],
    [raw.replace('"schemaVersion":1', '"schemaVersion":2'), 'INCOMPATIBLE_SCHEMA'],
    [raw + ' ', 'INVALID_DATA'],
  ]) {
    await expect(db.activate(text!)).rejects.toMatchObject({ code })
    expect(await db.active()).toBe(raw)
  }
})

it('retains the active snapshot and user settings while a different bundled identity is prepared', async () => {
  const saved = await db.activate(raw)
  await db.saveScale(130)
  await db.saveFavorite('recipe/rl-dragon', true)
  const nextVersion = 'pilot-' + '0'.repeat(64)
  expect(await db.active(nextVersion)).toBeNull()
  await expect(db.activate('{')).rejects.toMatchObject({ code: 'INVALID_DATA' })
  expect(await db.active(saved.version)).toBe(raw)
  expect(await db.scale()).toBe(130)
  expect(await db.favorites()).toEqual(['recipe/rl-dragon'])
})
it('rolls back writes if the pointer operation hits a quota error', async () => {
  await db.activate(raw)
  const original = IDBObjectStore.prototype.put
  const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
    this: IDBObjectStore,
    value: unknown,
    key?: IDBValidKey,
  ) {
    if (this.name === 'active') throw new DOMException('fixture', 'QuotaExceededError')
    return original.call(this, value, key)
  })
  await expect(db.activate(raw)).rejects.toMatchObject({ code: 'QUOTA_EXCEEDED' })
  spy.mockRestore()
  expect(await db.active()).toBe(raw)
})
it('waits for the transaction and reports an asynchronous abort', async () => {
  const original = IDBObjectStore.prototype.put
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
    this: IDBObjectStore,
    value: unknown,
    key?: IDBValidKey,
  ) {
    const req = original.call(this, value, key)
    if (this.name === 'active') req.onsuccess = () => this.transaction.abort()
    return req
  })
  await expect(db.activate(raw)).rejects.toMatchObject({ code: 'TRANSACTION_FAILURE' })
  expect(await db.active()).toBeNull()
})
it('reports a database that cannot open', async () => {
  vi.spyOn(factory, 'open').mockImplementation(() => {
    throw new DOMException('fixture', 'SecurityError')
  })
  await expect(KitchenDatabase.open(name, factory)).rejects.toMatchObject({
    code: 'DATABASE_UNAVAILABLE',
  })
})
it('rejects an incompatible database version with an explicit migration error', async () => {
  db.close()
  await new Promise<void>((resolve, reject) => {
    const r = factory.open(name, 2)
    r.onerror = () => reject(r.error)
    r.onsuccess = () => {
      r.result.close()
      resolve()
    }
  })
  await expect(KitchenDatabase.open(name, factory)).rejects.toMatchObject({ code: 'MIGRATION_FAILURE' })
})
it('rechecks snapshots on restore and reports corrupted preferences', async () => {
  await db.activate(raw)
  const direct = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = factory.open(name)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
  await new Promise<void>((resolve, reject) => {
    const tx = direct.transaction(['preferences', 'snapshots'], 'readwrite')
    tx.objectStore('preferences').put(-1, 'textScale')
    tx.objectStore('snapshots').put(raw + ' ', fixture().manifest.version)
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
  direct.close()
  await expect(db.scale()).rejects.toMatchObject({ code: 'INVALID_DATA' })
  await expect(db.active()).rejects.toMatchObject({ code: 'INVALID_DATA' })
})

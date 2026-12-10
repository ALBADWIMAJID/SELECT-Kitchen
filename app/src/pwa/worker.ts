import type { OfflineAsset, OfflineRelease, PwaFailure, PwaStatusMessage } from './protocol.ts'

declare const __SELECT_RELEASE__: OfflineRelease

const worker = self as unknown as ServiceWorkerGlobalScope
const release = __SELECT_RELEASE__
const scope = new URL(worker.registration.scope)
const prefix = 'select-kitchen:' + encodeURIComponent(scope.pathname) + ':'
const cacheName = prefix + release.version
const markerUrl = new URL('.select-offline-release', scope).href
const assets = new Map(release.assets.map((asset) => [new URL(asset.url, scope).href, asset]))
const shellUrl = new URL('index.html', scope).href

interface CacheMarker {
  version: string
  reviewVersion: string
  updatedAt: string
}

class PreparationError extends Error {
  readonly reason: PwaFailure
  constructor(reason: PwaFailure) {
    super(reason)
    this.reason = reason
  }
}

function failure(error: unknown): PwaFailure {
  if (error instanceof PreparationError) return error.reason
  if (error instanceof DOMException && error.name === 'QuotaExceededError') return 'quota'
  return 'storage'
}

function status(
  state: PwaStatusMessage['state'],
  completed: number,
  updatedAt: string | null = null,
  reason?: PwaFailure,
): PwaStatusMessage {
  return {
    type: 'SELECT_STATUS',
    state,
    completed,
    total: assets.size,
    version: release.version,
    appVersion: release.appVersion,
    updatedAt,
    reason,
  }
}

function belongsToApp(name: string) {
  return name.startsWith(prefix) && /^[a-f0-9]{64}$/u.test(name.slice(prefix.length))
}

function isAppPage(value: string) {
  const url = new URL(value)
  return (
    url.origin === scope.origin &&
    (url.pathname === scope.pathname || url.pathname === new URL(shellUrl).pathname)
  )
}

async function appWindows() {
  const windows = await worker.clients.matchAll({ type: 'window', includeUncontrolled: true })
  return windows.filter((client) => isAppPage(client.url) && client.frameType !== 'nested')
}

async function broadcast(value: PwaStatusMessage) {
  for (const client of await appWindows()) client.postMessage(value)
}

async function readMarker(cache: Cache): Promise<CacheMarker | undefined> {
  const entry = await cache.match(markerUrl)
  if (entry) return entry.json()
}

async function readStatus() {
  if (progress) return progress
  try {
    const cache = await caches.open(cacheName)
    const keys = new Set((await cache.keys()).map((key) => key.url))
    const completed = [...assets.keys()].filter((url) => keys.has(url)).length
    const saved = await readMarker(cache)
    if (completed === assets.size && saved?.version === release.version)
      return status('READY', completed, saved.updatedAt)
    return status('NOT_READY', completed, saved?.updatedAt ?? null)
  } catch (error) {
    return status('FAILED', 0, null, failure(error))
  }
}

function matchesType(actual: string, expected: string) {
  if (actual === expected) return true
  if (expected === 'text/javascript' || expected === 'application/javascript')
    return actual === 'text/javascript' || actual === 'application/javascript'
  if (expected === 'application/manifest+json') return actual === 'application/json'
  if (expected === 'font/woff2') return actual === 'application/font-woff2'
  return false
}

async function verifiedBytes(response: Response, asset: OfflineAsset) {
  const type = response.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase()
  if (response.status !== 200 || !type || !matchesType(type, asset.type))
    throw new PreparationError('integrity')
  const bytes = await response.arrayBuffer()
  if (bytes.byteLength !== asset.bytes) throw new PreparationError('integrity')
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const hex = Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('')
  if (hex !== asset.sha256) throw new PreparationError('integrity')
  return bytes
}

async function download(url: string, asset: OfflineAsset) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 25_000)
  try {
    const response = await fetch(url, {
      cache: 'reload',
      credentials: 'same-origin',
      redirect: 'error',
      signal: controller.signal,
    })
    if (response.status >= 500) throw new PreparationError('network')
    return await verifiedBytes(response, asset)
  } catch (error) {
    if (error instanceof PreparationError) throw error
    throw new PreparationError('network')
  } finally {
    clearTimeout(timer)
  }
}

function assetResponse(bytes: ArrayBuffer, asset: OfflineAsset) {
  return new Response(bytes, {
    headers: {
      'Content-Type': asset.type,
      'Content-Length': String(asset.bytes),
      'X-Content-Type-Options': 'nosniff',
      'X-Select-Sha256': asset.sha256,
      'Cache-Control': 'no-store',
      ...(asset.type === 'application/pdf'
        ? { 'Accept-Ranges': 'bytes', ETag: '"' + asset.sha256 + '"' }
        : {}),
    },
  })
}

async function prepareAssets() {
  let completed = 0
  let lastReport = 0
  progress = status('DOWNLOADING', completed)
  try {
    await broadcast(progress)
    const cache = await caches.open(cacheName)
    const previous = await Promise.all(
      (await caches.keys())
        .filter((name) => belongsToApp(name) && name !== cacheName)
        .map((name) => caches.open(name)),
    )
    const remaining = assets.entries()
    let stopped = false
    const fill = async () => {
      try {
        for (const [url, asset] of remaining) {
          if (stopped) return
          if (!(await cache.match(url))) {
            let bytes: ArrayBuffer | undefined
            for (const source of previous) {
              const entry = await source.match(url)
              if (entry?.headers.get('X-Select-Sha256') !== asset.sha256) continue
              bytes = await verifiedBytes(entry, asset).catch(() => undefined)
              if (bytes) break
            }
            bytes ??= await download(url, asset)
            await cache.put(url, assetResponse(bytes, asset))
          }
          completed++
          progress = status('DOWNLOADING', completed)
          if (performance.now() - lastReport >= 150) {
            lastReport = performance.now()
            await broadcast(progress)
          }
        }
      } catch (error) {
        stopped = true
        throw error
      }
    }
    const results = await Promise.allSettled(Array.from({ length: 4 }, fill))
    for (const result of results) if (result.status === 'rejected') throw result.reason
    const keys = new Set((await cache.keys()).map((key) => key.url))
    if ([...assets.keys()].some((url) => !keys.has(url))) throw new PreparationError('storage')
    const updatedAt = new Date().toISOString()
    await cache.put(
      markerUrl,
      new Response(
        JSON.stringify({
          version: release.version,
          reviewVersion: release.reviewVersion,
          updatedAt,
        } satisfies CacheMarker),
      ),
    )
    const ready = status('READY', completed, updatedAt)
    await broadcast(ready)
    return ready
  } catch (error) {
    const failed = status('FAILED', completed, null, failure(error))
    await broadcast(failed)
    return failed
  } finally {
    progress = undefined
  }
}

let progress: PwaStatusMessage | undefined
let preparation: Promise<PwaStatusMessage> | undefined
function prepare() {
  preparation ??= prepareAssets().finally(() => {
    preparation = undefined
  })
  return preparation
}

worker.addEventListener('install', (event) => {
  event.waitUntil(
    prepare().then((result) => {
      if (result.state !== 'READY') throw Error('SELECT preparation incomplete')
    }),
  )
})

worker.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Older pages can remain open during opt-in activation. Keep their verified
      // resources until a later activation without overlapping app windows.
      if ((await appWindows()).length <= 1 && !worker.registration.installing) {
        const old = (await caches.keys()).filter((name) => belongsToApp(name) && name !== cacheName)
        await Promise.allSettled(old.map((name) => caches.delete(name)))
      }
      await worker.clients.claim()
    })(),
  )
})

worker.addEventListener('message', (event) => {
  const command: unknown = event.data?.type
  if (command !== 'SELECT_CHECK' && command !== 'SELECT_RETRY' && command !== 'SELECT_ACTIVATE') return
  const source = event.source
  if (!source || !('url' in source) || !isAppPage(source.url)) return
  event.waitUntil(
    (async () => {
      const current = await readStatus()
      const result = command === 'SELECT_RETRY' && current.state !== 'READY' ? await prepare() : current
      event.ports[0]?.postMessage(result)
      if (command === 'SELECT_ACTIVATE' && result.state === 'READY') await worker.skipWaiting()
    })(),
  )
})

async function oldResponse(url: string, reviewVersion: string | null) {
  for (const name of (await caches.keys()).filter((name) => belongsToApp(name) && name !== cacheName)) {
    const cache = await caches.open(name)
    const marker = await readMarker(cache)
    if (!marker || (reviewVersion && marker.reviewVersion !== reviewVersion)) continue
    const cached = await cache.match(url)
    if (cached) return cached
  }
}

async function rangedPdf(request: Request, response: Response) {
  const range = request.headers.get('Range')
  const validator = request.headers.get('If-Range')
  if (!range || (validator && validator !== response.headers.get('ETag'))) return response
  const parts = /^bytes=(\d*)-(\d*)$/iu.exec(range.trim())
  // HTTP permits a server to ignore unsupported range formats or multiple ranges.
  if (!parts || (!parts[1] && !parts[2])) return response
  const bytes = await response.arrayBuffer()
  const size = bytes.byteLength
  const start = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]))
  const end = parts[1] && parts[2] ? Math.min(Number(parts[2]), size - 1) : size - 1
  if (start >= size || start > end)
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } })
  const headers = new Headers(response.headers)
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
  headers.set('Content-Length', String(end - start + 1))
  return new Response(bytes.slice(start, end + 1), { status: 206, headers })
}

function unavailable(code = 503) {
  return new Response(null, { status: code, headers: { 'Cache-Control': 'no-store' } })
}

async function serve(request: Request, url: string, revision: string | null) {
  try {
    const asset = assets.get(url)
    const isCurrent = asset && (!revision || revision === release.reviewVersion)
    if (!isCurrent) {
      const prior = await oldResponse(url, revision)
      if (!prior) return unavailable(asset ? 503 : 404)
      return prior.headers.get('Content-Type') === 'application/pdf' ? rangedPdf(request, prior) : prior
    }
    const cache = await caches.open(cacheName)
    let response = await cache.match(url)
    if (!response) {
      await broadcast(await readStatus())
      response = assetResponse(await download(url, asset), asset)
      // Cache-write errors must not block a verified response online.
      await cache.put(url, response.clone()).catch(() => {})
    }
    return asset.type === 'application/pdf' ? rangedPdf(request, response) : response
  } catch {
    return unavailable()
  }
}

worker.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope.href)) return
  const url = new URL(request.url)
  const relative = url.pathname.slice(scope.pathname.length)
  if (request.mode === 'navigate' && (relative === '' || relative === 'index.html')) {
    event.respondWith(serve(request, shellUrl, null))
    return
  }
  const revision = relative.startsWith('review/') ? url.searchParams.get('revision') : null
  url.search = ''
  if (assets.has(url.href) || /^(?:review\/|icons\/|assets\/(?:index-|golos-|pilot-))/u.test(relative))
    event.respondWith(serve(request, url.href, revision))
})

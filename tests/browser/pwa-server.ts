import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'

interface Asset {
  url: string
  type: string
  bytes: number
  sha256: string
  required: true
}
interface Inventory {
  version: string
  appVersion: string
  reviewVersion: string
  assets: Asset[]
}
type ResponseFixture = { status?: number; type?: string; body: string | Buffer } | 'disconnect'

const dist = resolve('dist')
export const sha256 = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex')
export const inventory = JSON.parse(
  readFileSync(resolve(dist, 'offline-assets.json'), 'utf8'),
) as Inventory
const mime: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.txt': 'text/plain',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}
const originalWorker = readFileSync(resolve(dist, 'sw.js'), 'utf8')
const originalShell = readFileSync(resolve(dist, 'index.html'), 'utf8')

function updatedFiles() {
  // Change the review bytes and the client pin together, preserving every field.
  const review = readFileSync(resolve(dist, 'review/content.json'), 'utf8') + '\n'
  const next = structuredClone(inventory)
  next.version = sha256('update test ' + inventory.version)
  next.appVersion = '6.0.1-test'
  next.reviewVersion = sha256(review)
  const js = next.assets.find((asset) => /^assets\/index-.+\.js$/u.test(asset.url))!
  const originalJs = js.url
  const client = readFileSync(resolve(dist, originalJs), 'utf8').replaceAll(
    inventory.reviewVersion,
    next.reviewVersion,
  )
  js.url = originalJs.replace('.js', '-testB.js')
  const shell = originalShell
    .replace('<html ', '<html data-test-release="B" ')
    .replace(originalJs, js.url)
  const files = new Map([
    ['index.html', { body: shell }],
    [js.url, { body: client }],
    ['review/content.json', { body: review }],
  ])
  for (const [path, { body }] of files) {
    const asset = next.assets.find((entry) => entry.url === path)!
    asset.bytes = Buffer.byteLength(body)
    asset.sha256 = sha256(body)
  }
  const embedded = JSON.stringify(inventory)
  if (!originalWorker.includes(embedded)) throw new Error('Worker inventory serialization changed')
  return new Map<string, ResponseFixture>([
    ...files,
    ['offline-assets.json', { body: JSON.stringify(next) }],
    ['sw.js', { body: originalWorker.replace(embedded, JSON.stringify(next)) }],
  ])
}

export async function serveBuild(base = '/') {
  const faults = new Map<string, ResponseFixture>()
  const pause = new Map<string, Promise<void>>()
  const requests = new Map<string, number>()
  let release = new Map<string, ResponseFixture>()
  let connected = true
  const server = createServer(async (req, res) => {
    if (!connected) {
      res.destroy()
      return
    }
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    if (!url.pathname.startsWith(base)) {
      res.writeHead(404).end()
      return
    }
    const path = url.pathname.slice(base.length) || 'index.html'
    const file = resolve(dist, path)
    if (!file.startsWith(dist + sep)) {
      res.writeHead(404).end()
      return
    }
    requests.set(path, (requests.get(path) ?? 0) + 1)
    await pause.get(path)
    const override = faults.get(path) ?? release.get(path)
    if (override === 'disconnect') {
      res.destroy()
      return
    }
    try {
      const body = override?.body ?? readFileSync(file)
      res.writeHead(override?.status ?? 200, {
        'Content-Type': override?.type ?? mime[extname(path)] ?? 'application/octet-stream',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-store',
      })
      res.end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise<void>((listening, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', listening)
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Loopback test server did not start')
  return {
    url: 'http://127.0.0.1:' + address.port + base,
    faults,
    requests,
    setConnected(value: boolean) {
      connected = value
    },
    publishUpdate: () => {
      release = updatedFiles()
    },
    rejectCacheWrites: () =>
      faults.set('sw.js', {
        body: [
          'const originalPut = Cache.prototype.put;',
          'let rejectNextPhoto = true;',
          'Cache.prototype.put = function(request, response) {',
          '  if (rejectNextPhoto && /photos/.test(request.url || request)) {',
          '    rejectNextPhoto = false; throw new DOMException("Test cache quota", "QuotaExceededError");',
          '  }',
          '  return originalPut.call(this, request, response);',
          '};',
          originalWorker,
        ].join('\n'),
      }),
    pause: (path: string) => {
      let resume!: () => void
      pause.set(
        path,
        new Promise((done) => {
          resume = done
        }),
      )
      return () => {
        pause.delete(path)
        resume()
      }
    },
    close: () => {
      server.closeAllConnections()
      return new Promise<void>((done, reject) =>
        server.close((error) => (error ? reject(error) : done())),
      )
    },
  }
}

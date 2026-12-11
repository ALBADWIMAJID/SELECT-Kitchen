import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'
import { build, type Plugin } from 'vite'
import type { OfflineAsset, OfflineRelease } from '../../app/src/pwa/protocol.ts'

export const offlineManifestFile = 'offline-assets.json'
export const serviceWorkerFile = 'sw.js'
const placeholder = '__SELECT_RELEASE__'

export function sha256(data: string | Buffer) {
  return createHash('sha256').update(data).digest('hex')
}

export function buildFiles(root: string) {
  function walk(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      assert(!entry.isSymbolicLink(), 'Unexpected linked build file')
      const path = join(dir, entry.name)
      return entry.isDirectory() ? walk(path) : [relative(root, path).replaceAll('\\', '/')]
    })
  }
  return walk(root).sort()
}

const mimeTypes: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

export function offlineAssets(dir: string): OfflineAsset[] {
  return buildFiles(dir)
    .filter((url) => url !== offlineManifestFile && url !== serviceWorkerFile)
    .map((url) => {
      const type = mimeTypes[extname(url)]
      assert(type, 'Unknown offline asset type: ' + url)
      const buffer = readFileSync(join(dir, url))
      return { url, type, bytes: buffer.length, sha256: sha256(buffer), required: true as const }
    })
}

function offlineRelease(dir: string, appVersion: string, workerCode: string): OfflineRelease {
  const assets = offlineAssets(dir)
  const review = assets.find((asset) => asset.url === 'review/content.json')
  assert(review, 'Offline inventory lacks review data')
  const version = sha256(workerCode + '\0' + appVersion + '\0' + JSON.stringify(assets))
  return { version, appVersion, reviewVersion: review.sha256, assets }
}

function injectRelease(code: string, release: OfflineRelease) {
  assert.equal(code.split(placeholder).length, 2, 'Expected one offline release constant in worker')
  return code.replace(placeholder, () => JSON.stringify(release))
}

export function assertOfflineRelease(dir: string, appVersion: string) {
  const manifest: OfflineRelease = JSON.parse(readFileSync(join(dir, offlineManifestFile), 'utf8'))
  const code = readFileSync(join(dir, serviceWorkerFile), 'utf8')
  const release = JSON.stringify(manifest)
  assert.equal(code.split(release).length, 2, 'Worker must embed the exact offline manifest')
  const reconstructed = code.replace(release, placeholder)
  assert.deepEqual(manifest, offlineRelease(dir, appVersion, reconstructed))
  return manifest
}

export function offlineBuild(appVersion: string, checkWorkerModule: Plugin): Plugin {
  return {
    name: 'select-offline-release',
    apply: 'build',
    async writeBundle({ dir }) {
      assert(dir, 'Offline installation requires a build directory')
      const result = await build({
        configFile: false,
        publicDir: false,
        envDir: false,
        logLevel: 'error',
        plugins: [checkWorkerModule],
        build: {
          write: false,
          minify: 'esbuild',
          lib: {
            entry: resolve('app/src/pwa/worker.ts'),
            name: 'SelectOfflineWorker',
            formats: ['iife'],
          },
        },
      })
      const outputs = (Array.isArray(result) ? result : [result]).flatMap((part) =>
        'output' in part ? part.output : [],
      )
      const worker = outputs[0]
      assert(outputs.length === 1 && worker?.type === 'chunk', 'Expected one worker bundle')
      const release = offlineRelease(dir, appVersion, worker.code)
      writeFileSync(join(dir, serviceWorkerFile), injectRelease(worker.code, release))
      writeFileSync(join(dir, offlineManifestFile), JSON.stringify(release, null, 2) + '\n')
    },
  }
}

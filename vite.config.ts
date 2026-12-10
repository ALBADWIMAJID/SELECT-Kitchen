import { defineConfig, type Plugin } from 'vite'
import { isAbsolute, resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { offlineBuild } from './tools/migration/build-offline.ts'

const { version }: { version: string } = JSON.parse(readFileSync('package.json', 'utf8'))

function applicationBoundary(): Plugin {
  return {
    name: 'application-boundary',
    apply: 'build',
    moduleParsed(module) {
      const path = module.id.split('?')[0]
      if (!path || !isAbsolute(path)) return
      const local = resolve(path).replaceAll('\\', '/')
      if (
        !['app', 'node_modules'].some((dir) =>
          local.startsWith(resolve(dir).replaceAll('\\', '/') + '/'),
        )
      )
        this.error('Module outside application boundary: ' + path)
    },
  }
}

export default defineConfig({
  root: 'app',
  base: './',
  publicDir: 'review-public',
  envDir: false,
  define: { __SELECT_APP_VERSION__: JSON.stringify(version) },
  plugins: [
    applicationBoundary(),
    offlineBuild(version, applicationBoundary()),
    {
      name: 'application-shell',
      apply: 'build',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'assets/golos-OFL.txt',
          source: readFileSync('app/src/assets/fonts/OFL.txt'),
        })
      },
      transformIndexHtml(html) {
        return {
          html,
          tags: [
            {
              tag: 'meta',
              attrs: {
                'http-equiv': 'Content-Security-Policy',
                content:
                  "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; frame-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
              },
              injectTo: 'head-prepend',
            },
          ],
        }
      },
    },
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: {
      strict: true,
      allow: [resolve('app'), resolve('node_modules')],
      deny: [
        '**/.env*',
        '**/.git/**',
        '**/data/staging/**',
        '**/data/private/**',
        '**/SELECT_missing_sources/**',
        '**/*.pdf',
        '**/*.xlsx',
      ],
    },
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: { outDir: '../dist', emptyOutDir: true, sourcemap: false, manifest: false },
})

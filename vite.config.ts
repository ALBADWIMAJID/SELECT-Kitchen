import { defineConfig } from 'vite'
import { isAbsolute, resolve } from 'node:path'

export default defineConfig({
  root: 'app',
  publicDir: false,
  envDir: false,
  plugins: [
    {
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
      transformIndexHtml(html) {
        return {
          html,
          tags: [
            {
              tag: 'meta',
              attrs: {
                'http-equiv': 'Content-Security-Policy',
                content:
                  "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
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

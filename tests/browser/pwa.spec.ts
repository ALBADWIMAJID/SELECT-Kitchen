import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { reviewSchema } from '../../app/src/domain/schemas/review.ts'
import { inventory, serveBuild, sha256 } from './pwa-server.ts'

test.use({ serviceWorkers: 'allow', viewport: { width: 390, height: 844 } })
test.setTimeout(60_000)

const release = reviewSchema.parse(
  JSON.parse(readFileSync('app/review-public/review/content.json', 'utf8')),
)
const product = release.products.find((item) => item.plu === '78039349')!
const recipe = release.legacy.RECIPES.find((item) => item.id === 'rl-dragon')!
const photo = 'review/' + release.photos.find((item) => item.plu === product.plu)!.asset
const sampleDocument = release.documents[0]!
const pdf = 'review/' + sampleDocument.asset
const captured = process.env.SELECT_CAPTURE_PWA === '1'

async function screenshot(page: Page, name: string) {
  if (!captured) return
  const folder = 'docs/phase-06/screenshots'
  mkdirSync(folder, { recursive: true })
  await page.evaluate(() => window.document.fonts.ready.then(() => null))
  await page.screenshot({ path: join(folder, name + '.png'), animations: 'disabled' })
}

const pwa = (page: Page) => page.locator('[data-pwa-state]')
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const favorite = (page: Page) => page.getByRole('button', { name: 'Избранное', exact: true })
const status = (page: Page, state: string) =>
  expect(pwa(page)).toHaveAttribute('data-pwa-state', state, { timeout: 20_000 })
const ready = (page: Page) => status(page, 'READY')
const settings = async (page: Page, base: string) => {
  await page.goto(base + '#/settings')
  await expect(heading(page, 'Настройки')).toBeVisible()
}
const requestUpdate = (page: Page) =>
  page.evaluate(async () => {
    await (await navigator.serviceWorker.getRegistration())?.update()
  })

async function metrics(info: TestInfo, value: Record<string, number>) {
  await info.attach('offline metrics', { body: JSON.stringify(value), contentType: 'application/json' })
  if (captured) console.log('PWA metrics', JSON.stringify(value))
}

test('production manifest, icon dimensions, release inventory and worker scope at root and nested paths', async ({
  page,
  request,
}) => {
  for (const base of ['http://127.0.0.1:4183/', 'http://127.0.0.1:4184/kitchen/']) {
    await settings(page, base)
    const url = await page.locator('link[rel=manifest]').evaluate((node: HTMLLinkElement) => node.href)
    const res = await request.get(url)
    expect(res.ok()).toBe(true)
    const manifest = await res.json()
    expect(manifest).toMatchObject({
      name: 'SELECT — Помощник повара',
      short_name: 'SELECT',
      display: 'standalone',
      lang: 'ru',
      orientation: 'any',
    })
    expect(manifest.background_color.toLowerCase()).toBe('#f7f5f0')
    expect(manifest.theme_color.toLowerCase()).toBe('#24583d')
    expect(new URL(manifest.id, url).href).toBe(new URL('/select-kitchen-assistant', base).href)
    for (const path of [manifest.scope, manifest.start_url]) {
      expect(path).toBeTruthy()
      expect(new URL(path, url).href.startsWith(base)).toBe(true)
    }
    const icons = await page.evaluate(
      async (urls) =>
        Promise.all(
          urls.map(async (path) => {
            const img = new Image()
            img.src = path
            await img.decode()
            return [img.naturalWidth, img.naturalHeight]
          }),
        ),
      [
        ...manifest.icons.map((icon: { src: string }) => new URL(icon.src, url).href),
        ...(await page
          .locator('link[rel=apple-touch-icon], link[rel=icon]')
          .evaluateAll((nodes) => nodes.map((node) => (node as HTMLLinkElement).href))),
      ],
    )
    expect(icons).toEqual(
      expect.arrayContaining([
        [192, 192],
        [512, 512],
        [180, 180],
      ]),
    )
    expect(
      manifest.icons.some(
        (icon: { purpose: string; sizes: string }) =>
          icon.purpose === 'maskable' && icon.sizes === '512x512',
      ),
    ).toBe(true)
    await ready(page)
    expect(
      await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready
        return [registration.scope, navigator.serviceWorker.controller?.scriptURL]
      }),
    ).toEqual([base, base + 'sw.js'])
    const offline = await request.get(base + 'offline-assets.json')
    expect(await offline.json()).toEqual(inventory)
  }
})

test('verified offline release serves unvisited product, recipe, QR and every PDF in a cold tab', async ({
  context,
  page,
}, info) => {
  const server = await serveBuild()
  try {
    const started = Date.now()
    await settings(page, server.url)
    await ready(page)
    const offlinePreparationMs = Date.now() - started
    await screenshot(page, '04-offline-ready')
    const cache = await page.evaluate(async (assets) => {
      const names = await caches.keys()
      const contents = await caches.open(names.find((name) => name.startsWith('select-kitchen:'))!)
      return Promise.all(
        assets.map(async (asset) => {
          const found = await contents.match(new URL(asset.url, location.href))
          if (!found) return null
          const bytes = await found.arrayBuffer()
          const digest = await crypto.subtle.digest('SHA-256', bytes)
          const hash = [...new Uint8Array(digest)].map((n) => n.toString(16).padStart(2, '0')).join('')
          return { url: asset.url, bytes: bytes.byteLength, sha256: hash }
        }),
      )
    }, inventory.assets)
    expect(cache).toEqual(inventory.assets.map(({ url, bytes, sha256 }) => ({ url, bytes, sha256 })))
    await page.close()
    server.setConnected(false)
    await context.setOffline(true)
    const cold = await context.newPage()
    const offlineStart = Date.now()
    await cold.goto(server.url)
    await expect(heading(cold, 'Что готовим?')).toBeVisible()
    await cold.locator('.brand-logo').evaluate((image: HTMLImageElement) => image.decode())
    await expect(cold.getByRole('link', { name: 'Бургеры', exact: true })).toBeVisible()
    await cold.locator('.category-card img').evaluateAll(images =>
      Promise.all(images.map(image => (image as HTMLImageElement).decode())),
    )
    const offlineStartupMs = Date.now() - offlineStart
    await screenshot(cold, '02-offline-home')
    await cold.goto(server.url + '#/search')
    const input = cold.getByLabel('Название или код товара')
    const beforeSearch = Date.now()
    await input.fill(product.plu)
    await expect(cold.getByText('Точный PLU')).toBeVisible()
    const offlineSearchMs = Date.now() - beforeSearch
    await cold.locator('.search-result').first().click()
    await expect(heading(cold, product.name)).toBeVisible()
    await expect(heading(cold, 'Состав')).toBeVisible()
    await expect(cold.locator('.detail-photo')).toHaveAttribute('data-state', 'ready')
    await screenshot(cold, '07-offline-product')
    await favorite(cold).click()
    await expect(favorite(cold)).toHaveAttribute('aria-pressed', 'true')
    await cold.getByRole('link', { name: 'Открыть QR', exact: true }).click()
    const qr = cold.locator('.qr-frame img')
    await expect(qr).toBeVisible()
    await qr.evaluate((image: HTMLImageElement) => image.decode())
    await expect(qr).toHaveAttribute('src', new RegExp(product.plu + '\\.png(?:\\?|$)'))
    await screenshot(cold, '09-offline-qr')
    await cold.goto(server.url + '#/r/' + recipe.id)
    await expect(heading(cold, recipe.name)).toBeVisible()
    await expect(cold.locator('.composition tbody td')).toHaveText(recipe.ing!.map((row) => row[1]!))
    await expect(cold.locator('.steps > li > p:first-child')).toHaveText(
      recipe.steps!.map((step) => (typeof step === 'string' ? step : step.t)),
    )
    await expect(cold.locator('.detail-photo')).toHaveAttribute('data-state', 'ready')
    await screenshot(cold, '08-offline-recipe')
    await cold.goto(server.url + '#/document/' + sampleDocument.id)
    await expect(heading(cold, sampleDocument.filename)).toBeVisible()
    const pdfLink = await cold.getByRole('link', { name: 'Открыть PDF' }).getAttribute('href')
    expect(new URL(pdfLink!).pathname).toBe('/' + pdf)
    const bytes = readFileSync('dist/' + pdf)
    const [download] = await Promise.all([
      cold.waitForEvent('download'),
      cold.getByRole('link', { name: 'Скачать PDF' }).click(),
    ])
    expect(download.suggestedFilename()).toBe(sampleDocument.filename)
    expect(sha256(readFileSync((await download.path())!))).toBe(sha256(bytes))
    await cold.getByText('Предпросмотр PDF').click()
    await expect(cold.locator('iframe')).toBeVisible()
    await screenshot(cold, '10-offline-document')
    const results = await cold.evaluate(
      async ({ Docs, pdfPath }) => {
        const checks = await Promise.all(
          Docs.map(async (path) => {
            const res = await fetch(path)
            return [res.status, res.headers.get('content-type'), (await res.text()).slice(0, 5)]
          }),
        )
        const ranged = await fetch(pdfPath, { headers: { Range: 'bytes=0-4' } })
        const invalid = await fetch(pdfPath, { headers: { Range: 'bytes=999999999-' } })
        const absent = await fetch('review/no-photo.webp').catch(() => null)
        return {
          checks,
          range: [
            ranged.status,
            ranged.headers.get('content-type'),
            ranged.headers.get('content-range'),
            await ranged.text(),
          ],
          invalid: invalid.status,
          absent: absent && [absent.status, absent.headers.get('content-type')],
        }
      },
      { Docs: release.documents.map((doc) => 'review/' + doc.asset), pdfPath: pdf },
    )
    expect(results.checks).toEqual(release.documents.map(() => [200, 'application/pdf', '%PDF-']))
    expect(results.range).toEqual([206, 'application/pdf', 'bytes 0-4/' + bytes.length, '%PDF-'])
    expect(results.invalid).toBe(416)
    expect(results.absent?.[0]).toBe(404)
    expect(results.absent?.[1] ?? '').not.toMatch(/text\/html/u)
    await settings(cold, server.url)
    await expect(pwa(cold)).toHaveAttribute('data-pwa-connectivity', 'offline')
    await ready(cold)
    await cold.getByRole('radio', { name: '130%' }).check()
    await expect(cold.locator('html')).toHaveAttribute('data-scale', '130')
    await cold.reload()
    await expect(cold.getByRole('radio', { name: '130%' })).toBeChecked()
    await cold.goto(server.url + '#/favorites')
    await expect(cold.locator('.product-card')).toContainText(product.name)
    await metrics(info, {
      cachedResources: cache.length,
      bytes: inventory.assets.reduce((n, asset) => n + asset.bytes, 0),
      offlinePreparationMs,
      offlineStartupMs,
      offlineSearchMs,
    })
  } finally {
    await server.close()
  }
})

test('nested production offline navigation preserves all product and card routes and lookup pages', async ({
  context,
  page,
}) => {
  const base = 'http://127.0.0.1:4184/kitchen/'
  await settings(page, base)
  await ready(page)
  await context.setOffline(true)
  await page.goto(base + '#/catalog')
  await page.reload()
  await expect(page.locator('.product-card')).toHaveCount(release.products.length)
  for (const item of release.products) {
    await page.goto(base + '#/product/' + item.id)
    await expect(heading(page, item.name)).toBeVisible()
    const expected = release.photos.find((photo) => photo.plu === item.plu)
    if (expected) await expect(page.locator('.detail-photo')).toHaveAttribute('data-state', 'ready')
  }
  for (const card of [
    ...release.legacy.RECIPES,
    ...release.legacy.SAND_INFO,
    ...release.legacy.DEFROST,
  ]) {
    await page.goto(base + '#/r/' + card.id)
    await expect(heading(page, card.name)).toBeVisible()
  }
  await page.goto(base + '#/shelf')
  await expect(page.locator('.shelf-row')).toHaveCount(75)
  await page.goto(base + '#/pick')
  await expect(page.locator('.pick-card')).toHaveCount(66)
  await page.goto(base + '#/assortment')
  await page.getByLabel('Уровень').selectOption('base')
  await expect(page.locator('.product-card')).toHaveCount(57)
  await page.goto(base + '#/r/pf-dough')
  await expect(page.getByLabel('Размер партии')).toBeVisible()
  await page.goto(base + '#/document/' + sampleDocument.id)
  await expect(heading(page, sampleDocument.filename)).toBeVisible()
  const nestedPdf = await page.getByRole('link', { name: 'Открыть PDF' }).getAttribute('href')
  expect(new URL(nestedPdf!).pathname).toBe('/kitchen/' + pdf)
  expect(
    await page.evaluate(async (path) => {
      const body = await fetch(path)
      return [body.status, (await body.text()).slice(0, 5)]
    }, nestedPdf!),
  ).toEqual([200, '%PDF-'])
})

for (const [label, path, body, type] of [
  ['missing photograph', photo, 'Missing', 'text/plain'],
  ['missing document', pdf, 'Missing', 'text/plain'],
  ['incorrect response type', photo, '<html>Unavailable</html>', 'text/html'],
  ['incomplete response bytes', pdf, '%PDF-1.7', 'application/pdf'],
] as const) {
  test(label + ' prevents readiness and the user can retry', async ({ page }) => {
    const server = await serveBuild()
    try {
      server.faults.set(path, { status: label.startsWith('missing') ? 404 : 200, body, type })
      await settings(page, server.url)
      await status(page, 'FAILED')
      await expect(pwa(page)).not.toHaveAttribute('data-pwa-ready', 'true')
      await expect.poll(() => server.requests.get(path) ?? 0).toBeGreaterThan(0)
      server.faults.delete(path)
      await pwa(page).getByRole('button', { name: 'Повторить загрузку', exact: true }).click()
      await ready(page)
    } finally {
      await server.close()
    }
  })
}

test('a rejected cache write prevents readiness and recovery verifies all assets', async ({ page }) => {
  const server = await serveBuild()
  try {
    server.rejectCacheWrites()
    await settings(page, server.url)
    await status(page, 'FAILED')
    await expect(pwa(page)).not.toHaveAttribute('data-pwa-ready', 'true')
    server.faults.delete('sw.js')
    await pwa(page).getByRole('button', { name: 'Повторить загрузку', exact: true }).click()
    await ready(page)
  } finally {
    await server.close()
  }
})

test('losing connection during the initial download leaves an incomplete release until retried', async ({
  context,
  page,
}) => {
  const server = await serveBuild()
  const resume = server.pause(photo)
  try {
    await page.goto(server.url)
    await expect(heading(page, 'Что готовим?')).toBeVisible()
    await screenshot(page, '01-online-home')
    await settings(page, server.url)
    await expect.poll(() => server.requests.get(photo) ?? 0).toBeGreaterThan(0)
    await status(page, 'DOWNLOADING')
    await expect(pwa(page)).not.toHaveAttribute('data-pwa-ready', 'true')
    await screenshot(page, '03-offline-download')
    await context.setOffline(true)
    server.faults.set(photo, 'disconnect')
    resume()
    await status(page, 'FAILED')
    await expect(pwa(page)).not.toHaveAttribute('data-pwa-ready', 'true')
    await screenshot(page, '11-interrupted-download')
    server.faults.delete(photo)
    await context.setOffline(false)
    await pwa(page).getByRole('button', { name: 'Повторить загрузку', exact: true }).click()
    await ready(page)
  } finally {
    resume()
    await server.close()
  }
})

test('corrupt recipe data cannot start the application or report offline readiness', async ({
  page,
}) => {
  const server = await serveBuild()
  try {
    server.faults.set('review/content.json', { body: '{"recipes":[]}' })
    await page.goto(server.url)
    await expect(page.getByRole('alert')).toContainText('Не удалось загрузить и проверить данные')
    await expect(page.locator('[data-pwa-ready=true]')).toHaveCount(0)
  } finally {
    await server.close()
  }
})

test('evicted photo and PDF invalidate readiness and repair reuses intact release files', async ({
  page,
  context,
}) => {
  const server = await serveBuild()
  try {
    await settings(page, server.url)
    await ready(page)
    const unchangedRequests = server.requests.get('review/observations.json')
    await page.evaluate(
      async (assets) => {
        for (const name of (await caches.keys()).filter((name) => name.startsWith('select-kitchen:'))) {
          const cache = await caches.open(name)
          for (const asset of assets) await cache.delete(new URL(asset, location.href))
        }
      },
      [photo, pdf],
    )
    server.setConnected(false)
    await context.setOffline(true)
    await page.goto(server.url + '#/product/' + product.id)
    await expect(page.locator('.detail-photo')).toHaveAttribute('data-state', 'failed')
    await settings(page, server.url)
    await expect(pwa(page)).toHaveAttribute('data-pwa-connectivity', 'offline')
    await expect(pwa(page)).not.toHaveAttribute('data-pwa-ready', 'true')
    server.setConnected(true)
    await context.setOffline(false)
    const retry = pwa(page).getByRole('button', { name: 'Повторить загрузку', exact: true })
    await retry.click()
    await ready(page)
    expect(server.requests.get('review/observations.json')).toBe(unchangedRequests)
    await context.setOffline(true)
    await page.goto(server.url + '#/product/' + product.id)
    await expect(page.locator('.detail-photo')).toHaveAttribute('data-state', 'ready')
  } finally {
    await server.close()
  }
})

test('clearing browser storage requires a fresh verified download', async ({ context, page }) => {
  const server = await serveBuild()
  try {
    await settings(page, server.url)
    await ready(page)
    await page.getByRole('radio', { name: '115%' }).check()
    await expect(page.locator('html')).toHaveAttribute('data-scale', '115')
    const cdp = await context.newCDPSession(page)
    await cdp.send('Storage.clearDataForOrigin', {
      origin: new URL(server.url).origin,
      storageTypes: 'all',
    })
    await page.close()
    const fresh = await context.newPage()
    const resume = server.pause(photo)
    try {
      await settings(fresh, server.url)
      await expect(fresh.getByRole('radio', { name: '100%' })).toBeChecked()
      await status(fresh, 'DOWNLOADING')
      await expect(pwa(fresh)).not.toHaveAttribute('data-pwa-ready', 'true')
    } finally {
      resume()
    }
    await ready(fresh)
  } finally {
    await server.close()
  }
})

test('service worker unavailability leaves a usable browser app without a false ready state', async ({
  context,
  page,
}) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true })
  })
  await settings(page, 'http://127.0.0.1:4183/')
  await expect(pwa(page)).not.toHaveAttribute('data-pwa-ready', 'true')
  await expect(
    pwa(page).getByRole('button', { name: 'Установить приложение', exact: true }),
  ).toHaveCount(0)
  await page.goto('/#/product/' + product.id)
  await expect(heading(page, product.name)).toBeVisible()
})

test('failed update preserves A, explicit activation installs B and keeps existing IndexedDB data', async ({
  context,
  page,
}) => {
  const server = await serveBuild()
  try {
    await settings(page, server.url)
    await ready(page)
    await page.getByRole('radio', { name: '115%' }).check()
    await expect(page.locator('html')).toHaveAttribute('data-scale', '115')
    await page.goto(server.url + '#/r/' + recipe.id)
    await favorite(page).click()
    await expect(favorite(page)).toHaveAttribute('aria-pressed', 'true')
    const before = await page.evaluate(async () => {
      await caches.open('another-application')
      return (await caches.keys()).filter((name) => name.startsWith('select-kitchen:'))
    })
    const unchangedRequests = server.requests.get('review/observations.json')
    await context.setOffline(true)
    await page.reload()
    await expect(heading(page, recipe.name)).toBeVisible()
    await context.setOffline(false)
    const shellRequests = server.requests.get('index.html') ?? 0
    server.faults.set('index.html', { body: '<html>Corrupt release B</html>' })
    server.publishUpdate()
    await requestUpdate(page).catch(() => undefined)
    await expect.poll(() => server.requests.get('index.html') ?? 0).toBeGreaterThan(shellRequests)
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const state = await navigator.serviceWorker.getRegistration()
          return !state?.installing && !state?.waiting
        }),
      )
      .toBe(true)
    await context.setOffline(true)
    await page.reload()
    await expect(heading(page, recipe.name)).toBeVisible()
    await expect(page.locator('html')).not.toHaveAttribute('data-test-release', 'B')
    await context.setOffline(false)
    server.faults.delete('index.html')
    await requestUpdate(page).catch(() => undefined)
    await settings(page, server.url)
    await status(page, 'UPDATE_AVAILABLE')
    await expect(page.locator('html')).not.toHaveAttribute('data-test-release', 'B')
    await screenshot(page, '06-update-available')
    await pwa(page).getByRole('button', { name: 'Обновить', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-test-release', 'B')
    await ready(page)
    expect(server.requests.get('review/observations.json')).toBe(unchangedRequests)
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('radio', { name: '115%' })).toBeChecked()
    await expect(page.locator('html')).toHaveAttribute('data-test-release', 'B')
    const after = await page.evaluate(() => caches.keys())
    expect(after).toContain('another-application')
    expect(after.filter((name) => name.startsWith('select-kitchen:'))).toHaveLength(1)
    expect(after).not.toContain(before[0])
    await page.goto(server.url + '#/r/' + recipe.id)
    await expect(favorite(page)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.detail-photo')).toHaveAttribute('data-state', 'ready')
  } finally {
    await server.close()
  }
})

test('settings installation help fits supported widths and text scales', async ({ page }) => {
  await settings(page, 'http://127.0.0.1:4183/')
  await ready(page)
  const help = pwa(page).getByText('Как установить', { exact: true })
  await expect(help).toBeVisible()
  await help.click()
  await screenshot(page, '05-installation-help')
  for (const width of [320, 360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    for (const scale of ['100%', '115%', '130%']) {
      await page.getByRole('radio', { name: scale }).check()
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width)
    }
  }
})

test('install controls follow browser capabilities and installed mode', async ({ page, context }) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'iPhone Safari' })
  })
  await settings(page, 'http://127.0.0.1:4183/')
  const section = pwa(page)
  await section.getByText('Как установить', { exact: true }).click()
  await expect(section.getByText(/Открывать как веб-приложение/u)).toBeVisible()
  await screenshot(page, '12-iphone-installation-help')
  const install = section.getByRole('button', { name: 'Установить приложение' })
  await expect(install).toHaveCount(0)
  await page.evaluate(() => {
    const prompt = new Event('beforeinstallprompt', { cancelable: true })
    Object.assign(prompt, {
      prompt: async () => {
        document.documentElement.dataset.installPrompt = 'opened'
      },
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    })
    window.dispatchEvent(prompt)
  })
  await install.click()
  await expect(page.locator('html')).toHaveAttribute('data-install-prompt', 'opened')
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
  await expect(section.getByText('Как установить', { exact: true })).toBeHidden()
})

test('removing Cache Storage invalidates readiness until a verified repair', async ({ page }) => {
  const server = await serveBuild()
  try {
    await settings(page, server.url)
    await ready(page)
    await page.evaluate(async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('select-kitchen:')) await caches.delete(name)
      }
      window.dispatchEvent(new Event('focus'))
    })
    await expect(pwa(page)).toHaveAttribute('data-pwa-ready', 'false')
    await pwa(page).getByRole('button', { name: 'Повторить загрузку', exact: true }).click()
    await ready(page)
  } finally {
    await server.close()
  }
})

test('a second tab keeps its open recipe and prior verified review revision after opt-in update', async ({
  context,
  page,
}) => {
  const server = await serveBuild()
  try {
    await settings(page, server.url)
    await ready(page)
    const other = await context.newPage()
    await other.goto(server.url + '#/r/' + recipe.id)
    await expect(heading(other, recipe.name)).toBeVisible()
    server.publishUpdate()
    await requestUpdate(page)
    await status(page, 'UPDATE_AVAILABLE')
    await pwa(page).getByRole('button', { name: 'Обновить', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-test-release', 'B')
    await ready(page)
    await expect(other.locator('html')).not.toHaveAttribute('data-test-release', 'B')
    await expect(heading(other, recipe.name)).toBeVisible()
    server.setConnected(false)
    await context.setOffline(true)
    await other.goto(server.url + '#/product/' + product.id)
    await expect(other.locator('.detail-photo')).toHaveAttribute('data-state', 'ready')
    await expect(other.locator('.detail-photo img')).toHaveAttribute(
      'src',
      new RegExp(inventory.reviewVersion + '$'),
    )
    await settings(other, server.url)
    await status(other, 'UPDATE_AVAILABLE')
    await pwa(other).getByRole('button', { name: 'Обновить', exact: true }).click()
    await expect(other.locator('html')).toHaveAttribute('data-test-release', 'B')
    await ready(other)
  } finally {
    await server.close()
  }
})

import { chromium, devices } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const phase = process.argv[2]
const origin = process.argv[3] ?? 'http://127.0.0.1:4173/'
if (!['before', 'after'].includes(phase)) throw Error('Specify before or after')
if (!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(origin)) throw Error('Use a loopback preview URL')
const folder = process.argv[4] ?? join('docs/phase-06/final-ui-refinement', phase)
mkdirSync(folder, { recursive: true })
const release = JSON.parse(readFileSync('app/review-public/review/content.json', 'utf8'))
const document = release.documents.find((item) => item.redacted)
if (!document) throw Error('Reviewed receipt guide is missing')
const routes = [
  ['catalogue', 'catalog'],
  ['recipes', 'recipes'],
  ['search', 'search'],
  ['product', 'product/sku:78039349'],
  ['recipe', 'r/rl-dragon'],
  ['ingredients', 'r/rl-dragon', '.composition'],
  ['preparation', 'r/rl-dragon', '.steps'],
  ['preparations', 'preparations'],
  ['shelf-life', 'shelf'],
  ['defrost', 'defrost'],
  ['assortment', 'assortment'],
  ['pick-list', 'pick'],
  ['documents', 'documents'],
  ['favourites', 'favorites'],
  ['settings', 'settings'],
  ['more', 'more'],
  ['calculators', 'batches'],
  ['qr', 'qr/sku:78039349'],
]

async function open(page, route) {
  const [previous] = await page.locator('.screen > *').all()
  const old = await previous?.elementHandle()
  const changed = page.url() !== origin + '#/' + route
  await page.goto(origin + '#/' + route)
  if (old && changed) await page.waitForFunction((node) => !node.isConnected, old)
  await old?.dispose()
  await page.locator('.screen > *').first().waitFor()
  if (await page.getByRole('alert').count()) throw Error('Application failed on ' + route)
}

async function screenshot(page, file) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(
      [...document.images]
        .filter((image) => {
          const box = image.getBoundingClientRect()
          return box.top < innerHeight && box.bottom > 0
        })
        .map((image) => image.decode().catch(() => undefined)),
    )
  })
  await page.screenshot({ path: join(folder, file + '.png'), animations: 'disabled' })
}

async function measureHome(page) {
  return page.evaluate(() => {
    const navigation = document.querySelector('.app-navigation')
    const fixedNavigation = navigation && getComputedStyle(navigation).position === 'fixed'
    const visibleBottom = fixedNavigation ? navigation.getBoundingClientRect().top : innerHeight
    const home = document.querySelector('.home-page')
    const categories = [...home.querySelectorAll('.category-card')].map((card) => {
      const bounds = card.getBoundingClientRect()
      return {
        name: card.querySelector('.category-name')?.textContent?.trim() ?? card.textContent?.trim(),
        top: Math.round(bounds.top),
        bottom: Math.round(bounds.bottom),
        visible: bounds.top >= 0 && bounds.bottom <= visibleBottom + 0.5,
      }
    })
    return {
      viewport: [innerWidth, innerHeight],
      documentHeight: document.documentElement.scrollHeight,
      contentHeight: Math.round(home.getBoundingClientRect().height),
      headerHeight: Math.round(document.querySelector('.mast').getBoundingClientRect().height),
      navigationHeight: Math.round(navigation.getBoundingClientRect().height),
      visibleBottom: Math.round(visibleBottom),
      categories,
      firstContentfulPaintMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      largestContentfulPaintMs: globalThis.homePaint,
    }
  })
}

async function measureSearch(page) {
  return page.evaluate(() => {
    const input = document.querySelector('#query')
    const cases = ['78037901', '78039349', '78038009', '78039478']
    const times = []
    for (let i = 0; i < 50; i++) {
      input.value = cases[i % cases.length]
      const start = performance.now()
      input.dispatchEvent(new Event('input', { bubbles: true }))
      const elapsed = performance.now() - start
      if (!document.querySelector('.search-result.exact')) throw Error('Exact PLU result unavailable')
      if (i >= 10) times.push(elapsed)
    }
    times.sort((left, right) => left - right)
    return {
      samples: times.length,
      method: 'Elapsed time for a synchronous input event and exact PLU result rendering',
      medianMs: (times[19] + times[20]) / 2,
      p95Ms: times[37],
    }
  })
}

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const homepage = []
  for (const [width, height] of [[360, 800], [390, 844], [430, 932], [1440, 900]]) {
    const page = await browser.newPage({ viewport: { width, height }, locale: 'ru-RU' })
    await page.addInitScript(() => {
      const observer = new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) globalThis.homePaint = entry.startTime
      })
      observer.observe({ type: 'largest-contentful-paint', buffered: true })
    })
    await open(page, '')
    await screenshot(page, 'home-' + width)
    homepage.push(await measureHome(page))
    await page.close()
  }
  writeFileSync(join(folder, 'homepage-metrics.json'), JSON.stringify(homepage, null, 2) + '\n')

  const page = await browser.newPage({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    locale: 'ru-RU',
  })
  await open(page, 'product/sku:78039349')
  const star = page.getByRole('button', { name: 'Избранное', exact: true })
  if ((await star.getAttribute('aria-pressed')) === 'false') await star.click()
  await star.and(page.locator('[aria-pressed="true"]')).waitFor()
  for (const [name, route, section] of routes) {
    await open(page, route)
    if (section) {
      await page.locator(section).first().evaluate((element) => {
        const content = element.closest('.content-section') ?? element
        content.scrollIntoView({ block: 'start' })
      })
    } else {
      await page.evaluate(() => window.scrollTo(0, 0))
    }
    if (route === 'search') {
      await page.locator('#query').fill('мексиканская')
      await page.locator('.search-result').first().waitFor()
    }
    await screenshot(page, name)
    if (route === 'search')
      writeFileSync(join(folder, 'search-metrics.json'), JSON.stringify(await measureSearch(page), null, 2) + '\n')
  }

  await open(page, 'settings')
  await page.locator('[data-pwa-state="READY"]').waitFor({ timeout: 45_000 })
  await page.getByText('Как установить', { exact: true }).click()
  await screenshot(page, 'iphone-installation')
  await page.context().setOffline(true)
  await page.locator('[data-pwa-connectivity="offline"]').waitFor()
  await screenshot(page, 'offline-settings')
  await open(page, '')
  await screenshot(page, 'offline-home')
  await open(page, 'document/' + document.id)
  await page.getByText('Предпросмотр PDF', { exact: true }).click()
  await page.locator('.pdf-frame').waitFor()
  // The native Chrome PDF extension paints after the document frame becomes visible.
  await page.waitForTimeout(1400)
  await screenshot(page, 'offline-pdf')
} finally {
  await browser.close()
}

console.log('Captured ' + phase + ' production screens in ' + folder)

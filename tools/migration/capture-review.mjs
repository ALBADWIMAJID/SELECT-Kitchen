import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const origin = process.argv[2] ?? 'http://127.0.0.1:4173/'
if (!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(origin)) throw Error('Use a loopback preview URL')
const root = 'docs/phase-04/screenshots'
const full = JSON.parse(readFileSync('app/review-public/review/content.json', 'utf8'))
const product = (plu) => 'product/sku:' + plu
const pizza = full.products.find((p) => p.plu === '78039349')
const roll = full.workbook.find(
  (p) => p.category === 'Роллы' && full.photos.some((photo) => photo.plu === p.plu),
)
const shawarma = full.workbook.find(
  (p) => p.category === 'Шаурма' && full.photos.some((photo) => photo.plu === p.plu),
)
const sandwich = full.mappings.find((m) => m.matchStatus === 'SOURCE_SUPPORTED_MATCH')
const longTitle = full.products.toSorted((a, b) => b.name.length - a.name.length)[0]
const missing = full.products.find((p) => !full.photos.some((ph) => p.plu === ph.plu))
const examples = [
  ['01-home', ''],
  ['02-catalog', 'catalog'],
  ['03-search', 'search'],
  ['04-pizza-product', product(pizza.plu)],
  ['05-shawarma-product', product(shawarma.plu)],
  ['06-roll-product', product(roll.plu)],
  ['07-sandwich-product', 'product/' + sandwich.skuId],
  ['08-recipe', 'r/pz-mexican'],
  ['09-preparation-steps', 'r/pz-mexican', '.steps'],
  ['10-ingredients', 'r/pz-mexican', '.ingredient-list'],
  ['11-batch-table', 'r/pf-dough', '.batch'],
  ['12-shelf-life', 'shelf'],
  ['13-defrost', 'defrost'],
  ['14-assortment', 'assortment'],
  ['15-pick-list', 'pick'],
  ['16-qr-viewer', 'qr/' + pizza.id],
  ['17-documents', 'documents'],
  ['18-settings', 'settings'],
  ['19-document', 'document/' + full.documents[0].id],
  ['20-more', 'more'],
  ['21-preparations', 'preparations'],
  ['22-missing-image', 'product/' + missing.id],
  ['23-long-title', 'product/' + longTitle.id],
]
const measures = []
const browser = await chromium.launch()
try {
  for (const [suffix, width, height] of [
    ['mobile', 390, 844],
    ['desktop', 1440, 900],
    ['320', 320, 844],
    ['430', 430, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    await page.addInitScript(() => {
      globalThis.visualMeasures = { shift: 0, lcp: 0 }
      new PerformanceObserver((list) => {
        for (const item of list.getEntries())
          if (!item.hadRecentInput) globalThis.visualMeasures.shift += item.value
      }).observe({ type: 'layout-shift', buffered: true })
      new PerformanceObserver((list) => {
        for (const item of list.getEntries()) globalThis.visualMeasures.lcp = item.startTime
      }).observe({ type: 'largest-contentful-paint', buffered: true })
    })
    for (const [name, path, scroll] of examples) {
      if (
        (suffix === '320' || suffix === '430') &&
        !['02-catalog', '09-preparation-steps', '23-long-title'].includes(name)
      )
        continue
      await page.goto(origin + '#/' + path)
      await page.locator('h1').waitFor()
      if (await page.getByRole('alert').count()) throw Error('Application failed on ' + path)
      if (path === 'search') await page.getByLabel('Название или PLU').fill('мексиканская')
      if (scroll)
        await page
          .locator(scroll)
          .first()
          .evaluate((element) => element.closest('.content-section')?.scrollIntoView({ block: 'start' }))
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(
          [...document.images]
            .filter(
              (img) =>
                img.getBoundingClientRect().top < innerHeight && img.getBoundingClientRect().bottom >= 0,
            )
            .map((img) => img.decode().catch(() => {})),
        )
      })
      await page.screenshot({ path: root + '/' + name + '-' + suffix + '.png', animations: 'disabled' })
      if (!path)
        measures.push({
          width,
          ...(await page.evaluate(() => ({
            ...globalThis.visualMeasures,
            fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
            transfer: performance
              .getEntriesByType('resource')
              .filter((r) => r.transferSize)
              .reduce((sum, r) => sum + r.transferSize, 0),
            resourceCount: performance.getEntriesByType('resource').length,
            loadedFonts: document.fonts.check('16px "Golos Text"', 'Пример SELECT'),
          }))),
        })
    }
    if (suffix === 'mobile' || suffix === 'desktop') {
      mkdirSync(root + '/after', { recursive: true })
      const sample = full.products.find((p) => p.identityType === 'WHOLE_PRODUCT')
      await page.goto(origin + '#/search')
      await page.getByLabel('Название или PLU').fill(sample.name.split(' ').slice(0, 2).join(' '))
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({path:root+'/after/search-'+width+'.png'})
      await page.goto(origin + '#/r/' + full.legacy.RECIPES[0].id)
      await page.locator('h1').waitFor()
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({path:root+'/after/recipe-'+width+'.png'})
    }
    if (suffix === 'mobile') {
      await page.goto(origin + '#/settings')
      for (const scale of ['115', '130']) {
        await page.getByRole('radio', { name: scale + '%' }).check()
        await page.locator('html[data-scale="' + scale + '"]').waitFor()
        await page.goto(origin + '#/product/' + longTitle.id)
        await page.locator('h1').waitFor()
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({ path: root + '/long-title-scale-' + scale + '.png', fullPage: true })
        await page.goto(origin + '#/settings')
      }
      await page.getByRole('radio', { name: '100%' }).check()
      await page.locator('html[data-scale="100"]').waitFor()
      await page.goto(origin + '#/catalog')
      await page.getByLabel('Форма товара').selectOption('SET')
      await page.screenshot({ path: root + '/selected-filter-mobile.png' })
      await page.goto(origin + '#/search')
      await page.getByLabel('Название или PLU').fill('нетсовпадений999')
      await page.screenshot({ path: root + '/empty-search-mobile.png' })
      await page.goto(origin + '#/invalid')
      await page.screenshot({ path: root + '/invalid-route-mobile.png' })
    }
    await page.close()
  }
} finally {
  await browser.close()
}
mkdirSync('docs/phase-04', { recursive: true })
writeFileSync('docs/phase-04/after-browser-metrics.json', JSON.stringify(measures, null, 2) + '\n')
console.log('Captured management review pages and edge states at four widths.')

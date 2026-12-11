import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'

const phase = process.argv[2]
const out = 'docs/phase-06/final-visual-polish/screenshots'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const metrics = []
try {
  const context = await browser.newContext({ bypassCSP: true })
  const page = await context.newPage()
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [375, 812],
    [390, 844],
    [414, 896],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto('http://127.0.0.1:4173/')
    await page.locator('.category-card').first().waitFor()
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.querySelectorAll('.category-card img')].map((img) => img.decode()))
    })
    metrics.push(
      await page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect()
        const rounded = (n) => Math.round(n * 10) / 10
        const grid = box('.category-grid')
        const nav = box('.app-navigation')
        const bottom =
          getComputedStyle(document.querySelector('.app-navigation')).position === 'fixed'
            ? nav.top
            : innerHeight
        return {
          width: innerWidth,
          height: innerHeight,
          header: box('.mast').height,
          search: box('.search-box').height,
          grid: rounded(grid.height),
          gapBelow: rounded(bottom - grid.bottom),
          nav: rounded(nav.height),
          cards: [...document.querySelectorAll('.category-card')].map((a) => {
            const r = a.getBoundingClientRect()
            return {
              label: a.innerText,
              target: a.hash,
              width: rounded(r.width),
              height: rounded(r.height),
              image: rounded(a.firstChild.getBoundingClientRect().height),
              visible: r.bottom <= bottom,
            }
          }),
        }
      }),
    )
    if ([360, 390, 430, 1440].includes(width))
      await page.screenshot({ path: out + '/' + phase + '-' + width + '.png' })
    if (phase === 'after' && width === 390) {
      const style = await page.addStyleTag({
        content:
          '.category-grid > li:nth-child(n){grid-column:span 2}.category-grid > li:nth-last-child(-n+2){grid-column:span 3}',
      })
      await page.screenshot({ path: out + '/alternative-last-wide.png' })
      await style.evaluate((el) => el.remove())
      for (const scale of ['115', '130']) {
        await page.locator('html').evaluate((el, s) => (el.dataset.scale = s), scale)
        await page.screenshot({ path: out + '/scale-' + scale + '.png' })
      }
      await page.locator('html').evaluate((el) => (el.dataset.scale = '100'))
      const cards = page.locator('.category-card')
      const folder = 'docs/phase-06/final-visual-polish/images'
      mkdirSync(folder, { recursive: true })
      for (let i = 0; i < (await cards.count()); i++)
        await cards.nth(i).screenshot({ path: folder + '/card-' + i + '.png' })
    }
  }
  writeFileSync(out + '/' + phase + '.json', JSON.stringify(metrics, null, 2) + '\n')
  if (phase === 'after') {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('http://127.0.0.1:4173/#/settings')
    await page.locator('[data-pwa-state="READY"]').waitFor({ timeout: 60000 })
    await page.context().setOffline(true)
    const cold = await page.context().newPage()
    await cold.setViewportSize({ width: 390, height: 844 })
    await cold.goto('http://127.0.0.1:4173/')
    await cold.locator('.category-card').first().waitFor()
    await cold.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
    await cold.screenshot({ path: out + '/offline.png' })
    // Simulate the standalone signal used by installed iOS web apps.
    await cold.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    await cold.goto('http://127.0.0.1:4173/#/settings')
    await cold.reload()
    await cold.locator('[data-pwa-state="READY"]').waitFor()
    if (await cold.getByText('Как установить', { exact: true }).isVisible())
      throw Error('Standalone state was not applied')
    await cold.goto('http://127.0.0.1:4173/#/')
    await cold.locator('.category-card').first().waitFor()
    await cold.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
    await cold.screenshot({ path: out + '/standalone-simulation.png' })
  }
} finally {
  await browser.close()
}

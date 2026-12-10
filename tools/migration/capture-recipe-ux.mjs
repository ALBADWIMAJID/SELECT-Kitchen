import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const phase = process.argv[2]
if (!['before', 'after'].includes(phase)) throw Error('Specify before or after')
const origin = process.argv[3] ?? 'http://127.0.0.1:5173/'
if (!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(origin)) throw Error('A local preview is required')
const folder = 'docs/phase-04/ux-correction/' + phase
mkdirSync(folder, { recursive: true })
const examples = [
  ['pepperoni', 'product/sku:78037901', 'pz-pepperoni'],
  ['mexican', 'r/pz-mexican', 'pz-mexican'],
  ['dragon', 'r/rl-dragon', 'rl-dragon'],
  ['philadelphia', 'product/sku:78038009', 'rl-phil'],
  ['onigiri', 'product/sku:78038075', 'on-shrimp-surimi'],
  ['shawarma', 'product/sku:78039478', 'sw-cheese'],
  ['sandwich', 'product/sku:78038277', 'sand-tuna'],
  ['dough', 'r/pf-dough', 'pf-dough'],
  ['jalapeno', 'r/sh-jalapeno', 'sh-jalapeno'],
  ['set', 'r/set-sumo', 'set-sumo'],
  ['unmatched', 'product/sku:78038016'],
  ['no-photo', 'r/bk-eel', 'bk-eel'],
]
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ locale: 'ru-RU', reducedMotion: 'reduce' })
  async function open(path) {
    await page.goto(origin + '#/' + path)
    await page.waitForFunction(
      () => document.querySelector('.screen h1') && !document.querySelector('[role=alert]'),
    )
    await page.evaluate(async () => {
      scrollTo(0, 0)
      await document.fonts.ready
      await Promise.all([...document.images].filter((i) => i.loading !== 'lazy').map((i) => i.decode()))
    })
  }
  for (const width of [390, 320, 1440]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 })
    for (const [name, path, recipe] of examples) {
      if (width !== 390 && !['dragon', 'sandwich', 'dough'].includes(name)) continue
      await open(path)
      const shot = (suffix) =>
        page.screenshot({ path: folder + '/' + name + '-' + width + '-' + suffix + '.png' })
      await shot('top')
      if (width !== 390 || !recipe) continue
      if (phase === 'before' && path.startsWith('product')) await open('r/' + recipe)
      for (const [suffix, selector] of [
        ['ingredients', '.composition, .ingredient-list'],
        ['preparation', '.steps'],
        ['storage', 'section:has(> h2:text-is("Хранение"))'],
        ['notes', '.important-notes, .recipe-note, .state-panel.review-alert'],
      ]) {
        const part = page.locator(selector).first()
        if (!(await part.count())) continue
        await part.evaluate((node) =>
          (node.closest('.content-section') ?? node).scrollIntoView({ block: 'start' }),
        )
        await shot(suffix)
      }
    }
  }
} finally {
  await browser.close()
}

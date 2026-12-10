import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { reviewSchema } from '../../app/src/domain/schemas/review.ts'

const release = reviewSchema.parse(
  JSON.parse(readFileSync('app/review-public/review/content.json', 'utf8')),
)
const administrative =
  /Источники товара|Сведения из источника|Требуется сверка|Справочник на проверке|Коммерческие данные|Форма товара|Возможная заготовка|Возможное соответствие|Связанные товары|CF-\d\d|\.html\b|\.pdf\b/u

async function open(page: Page, path: string, name: string) {
  await page.evaluate((hash) => {
    location.hash = '#/' + hash
  }, path)
  await expect(page.getByRole('heading', { name, exact: true, level: 1 })).toBeVisible()
}
async function checkPhoto(page: Page, plu: string | undefined) {
  const photo = release.photos.find((p) => p.plu === plu)
  if (!photo) {
    await expect(page.locator('.detail-photo')).toHaveCount(0)
    return
  }
  await expect(page.locator('.detail-photo')).toHaveAttribute('data-state', 'ready')
  await expect(page.locator('.detail-photo img')).toHaveAttribute(
    'src',
    new RegExp('/' + photo.asset + '\\?revision=[a-f0-9]{64}$'),
  )
  expect(
    await page
      .locator('.detail-photo')
      .evaluate(
        (frame) =>
          frame.previousElementSibling?.classList.contains('detail-nav') &&
          frame.nextElementSibling?.tagName === 'H1' &&
          (!document.querySelector('.composition') ||
            !!(
              frame.compareDocumentPosition(document.querySelector('.composition')!) &
              Node.DOCUMENT_POSITION_FOLLOWING
            )),
      ),
  ).toBe(true)
}
test('all product identities open source-backed composition and steps inline, including every alternative', async ({
  page,
}) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  for (const product of release.products) {
    await open(page, 'product/' + product.id, product.name)
    await checkPhoto(page, product.plu)
    await expect(page.locator('main')).not.toContainText(administrative)
    const relations = release.mappings.filter((m) => m.skuId === product.id)
    const technical = release.technical.filter((t) => (t.plu ?? t.filenamePluCandidate) === product.plu)
    if (relations.length || technical.length) {
      const first = await page.locator('.composition tbody tr').first().boundingBox()
      const nav = await page.getByRole('navigation').boundingBox()
      expect(first!.y, product.name).toBeLessThan(nav!.y)
    }
    const select = page.getByLabel('Вариант рецепта')
    const options = await select.locator('option').allTextContents()
    if (technical.length + relations.length > 1)
      expect(options.length).toBe(technical.length + relations.length)
    for (const record of technical) {
      if (options.length) await select.selectOption({ label: 'Технологическая карта' })
      const rows = record.ingredients.filter((i) => i.kind === 'INGREDIENT')
      expect(await page.locator('.composition tbody td').allTextContents()).toEqual(
        rows.map((i) => i.netMass.rawValue + ' ' + i.netMass.rawUnit),
      )
      expect(await page.locator('.steps > li > p:first-child').allTextContents()).toEqual(
        record.steps.map((s) => s.textRaw),
      )
      await expect(page.locator('.steps .value-caution').last()).toContainText('не согласовано')
    }
    for (const relation of relations) {
      const card = release.legacy.RECIPES.find((r) => r.id === relation.recipeId)!
      if (options.length)
        await select.selectOption({
          label:
            relation.relationship === 'RELATED_WHOLE_PREPARATION'
              ? 'Памятка для целой пиццы'
              : 'Памятка · ' + card.name,
        })
      await expect(page.locator('.recipe-body')).toHaveAttribute('data-recipe', card.id)
      expect(await page.locator('.composition tbody td').allTextContents()).toEqual(
        card.ing?.map((i) => i[1]) ?? [],
      )
      expect(await page.locator('.steps > li > p:first-child').allTextContents()).toEqual(
        (card.steps ?? []).map((s) => (typeof s === 'string' ? s : s.t)),
      )
      if (relation.matchStatus !== 'SOURCE_SUPPORTED_MATCH')
        await expect(page.locator('.applicability')).toContainText('не подтвержд')
    }
    if (!relations.length && !technical.length) {
      await expect(page.locator('.unavailable')).toBeVisible()
      if (product.titleMassObservation) await expect(page.locator('.detail-measures')).toContainText(product.titleMassObservation.raw)
    }
  }
})
test('library maps whole pizzas, finished rolls and variants to their photographed identities', async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.goto('/')
  for (const card of [
    ...release.legacy.RECIPES,
    ...release.legacy.SAND_INFO,
    ...release.legacy.DEFROST,
  ]) {
    await open(page, 'r/' + card.id, card.name)
    const products = release.mappings
      .filter((m) => m.recipeId === card.id)
      .map((m) => release.products.find((p) => p.id === m.skuId)!)
    let product = products[0]
    if (products.length > 1)
      product =
        products.find((p) => p.identityType === 'WHOLE_PRODUCT') ??
        products.find((p) => p.identityType === 'SHAWARMA')
    await checkPhoto(page, product?.plu)
    for (const variant of products)
      await expect(page.locator('main a[href="#/product/' + variant.id + '"]')).toHaveCount(1)
    await expect(page.locator('main')).not.toContainText(administrative)
  }
})
for (const width of [320, 360, 390, 430, 768, 1440]) {
  test('aligned quantities, Cyrillic names and controls reflow at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    for (const scale of [100, 115, 130]) {
      await open(page, 'settings', 'Настройки')
      await page.getByRole('radio', { name: scale + '%' }).check()
      await expect(page.locator('html')).toHaveAttribute('data-scale', String(scale))
      for (const id of ['rl-dragon', 'set-2', 'sand-tuna', 'on-shrimp-surimi', 'pf-dough']) {
        await open(page, 'r/' + id, release.legacy.RECIPES.find((c) => c.id === id)!.name)
        const layout = await page.locator('.composition').evaluate((table) => {
          const rows = [...table.querySelectorAll('tbody tr')].map((tr) => {
            const name = tr.querySelector('th')!,
              amount = tr.querySelector('td')!
            const n = name.getBoundingClientRect(),
              q = amount.getBoundingClientRect()
            return {
              right: q.right,
              fits:
                n.right <= q.left + 1 &&
                name.scrollWidth <= n.width + 1 &&
                amount.scrollWidth <= q.width + 1,
            }
          })
          const nav = document.querySelector('.app-navigation')!.getBoundingClientRect()
          return {
            rows,
            first: table.querySelector('tbody tr')!.getBoundingClientRect().bottom,
            nav: nav.top,
            overflow: document.documentElement.scrollWidth > innerWidth,
          }
        })
        expect(layout.overflow).toBe(false)
        expect(layout.rows.every((r) => r.fits && r.right === layout.rows[0]!.right)).toBe(true)
        if (width === 390 && scale === 100) expect(layout.first).toBeLessThan(layout.nav)
      }
    }
  })
}
test('actual Cyrillic glyphs use local Golos Text and real variable weights', async ({ page }) => {
  await page.goto('/#/r/rl-dragon')
  const label = page.locator('.composition tbody th').first()
  await expect(label).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const session = await page.context().newCDPSession(page)
  await session.send('DOM.enable')
  await session.send('CSS.enable')
  const { root } = await session.send('DOM.getDocument')
  const { nodeId } = await session.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: '.composition tbody th',
  })
  const result = await session.send('CSS.getPlatformFontsForNode', { nodeId })
  expect(result.fonts.every((f) => f.isCustomFont && f.familyName === 'Golos Text')).toBe(true)
  expect(result.fonts.reduce((n, f) => n + f.glyphCount, 0)).toBeGreaterThan(5)
  expect(await label.evaluate((node) => getComputedStyle(node).fontWeight)).toBe('500')
  expect(
    await page
      .locator('.quantity')
      .first()
      .evaluate((node) => getComputedStyle(node).fontWeight),
  ).toBe('630')
})
test('critical storage and preparation differences stay beside the instruction', async ({ page }) => {
  await page.goto('/#/r/sh-jalapeno')
  await expect(page.locator('.storage-fields + .value-caution')).toContainText(/12 ч.+36 ч.+72 ч/)
  await page.goto('/#/r/rp-rice')
  await expect(page.locator('.storage-fields + .value-caution')).toContainText('подогрев')
  await expect(page.getByLabel('Масса сухого риса')).toBeVisible()
  await page.goto('/#/r/df-fish')
  await expect(page.locator('.steps li').first()).toContainText('применение к форели не подтверждено')
  await page.goto('/#/r/sw-cheese')
  await expect(page.locator('.steps li').nth(6)).toContainText(/15 секунд.+30–45 секунд/)
  await page.goto('/#/r/pz-mexican')
  await expect(page.locator('.steps li').nth(6)).toContainText(/2,5–3 мин.+4,5–5 мин/)
})
test('returning from a candidate preparation restores the chosen recipe on the product', async ({
  page,
}) => {
  await page.goto('/#/product/sku:78039349')
  await page.getByLabel('Вариант рецепта').selectOption({ label: 'Памятка для целой пиццы' })
  const dough = page.locator('.ingredient-choice').filter({ hasText: 'Тесто для пиццы 600 г' })
  await dough.locator('summary').click()
  await dough.getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'Тесто для пиццы — замес' })).toBeVisible()
  await page.getByRole('link', { name: 'К товару', exact: true }).click()
  await expect(page.locator('.recipe-body')).toHaveAttribute('data-recipe', 'pz-mexican')
  await expect(page.getByLabel('Вариант рецепта').locator('option:checked')).toHaveText(
    'Памятка для целой пиццы',
  )
})

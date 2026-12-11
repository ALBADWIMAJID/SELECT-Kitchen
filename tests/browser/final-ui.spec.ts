import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { reviewSchema } from '../../app/src/domain/schemas/review.ts'

const release = reviewSchema.parse(
  JSON.parse(readFileSync('app/review-public/review/content.json', 'utf8')),
)
const titles = [
  'Пицца',
  'К-пицца',
  'Роллы',
  'Буррито',
  'Сеты',
  'Онигири',
  'Шаурма и шаверма',
  'Бургеры',
  'Сэндвичи',
  'Боулы',
  'Заготовки',
]
const hiddenGroups = new Set(['Фритюр', 'Соусы', 'Прочее'])

test('the official identity and one-screen home link directly to the reviewed cooking sections', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const home = page.locator('.home-page')
  const logo = page.getByRole('img', { name: 'SELECT', exact: true })
  await expect(logo).toHaveAttribute('src', /\/brand\/select-lockup\.svg$/u)
  await logo.evaluate((image: HTMLImageElement) => image.decode())
  await expect(page.getByText('Помощник повара', { exact: true })).toBeVisible()
  await expect(page.locator('.brand-symbol, .wordmark')).toHaveCount(0)
  await expect(home).not.toContainText(/Фритюр|Соусы|Прочее|Справочники|Пик-лист|Сроки годности/u)
  await expect(page.getByRole('link', { name: 'Открыть поиск' })).toBeHidden()
  const cards = home.getByRole('link')
  await expect(cards).toHaveText(titles)
  await expect(home.locator('.category-card img')).toHaveCount(10)
  const photos = await home
    .locator('.category-card img')
    .evaluateAll(async (images) =>
      Promise.all(images.map((image) => (image as HTMLImageElement).decode())),
    )
  expect(photos).toHaveLength(10)
  const top = (await page.getByRole('navigation', { name: 'Основная навигация' }).boundingBox())!.y
  const bottom = await cards.evaluateAll((links) =>
    Math.max(...links.map((link) => link.getBoundingClientRect().bottom)),
  )
  expect(bottom).toBeLessThan(top)
  await expect(cards.first().locator('img')).toHaveAttribute('src', /categories\/78037901\.webp$/u)
  const rows = await cards.evaluateAll((links) => links.map((link) => link.getBoundingClientRect().top))
  expect([...new Set(rows)].map((top) => rows.filter((y) => y === top).length)).toEqual([2, 3, 3, 3])
  expect(
    await cards.evaluateAll((links) =>
      links.every((link) => {
        const label = link.querySelector('.category-name')!
        return (
          label.scrollWidth === label.clientWidth &&
          label.getBoundingClientRect().bottom <= link.getBoundingClientRect().bottom
        )
      }),
    ),
  ).toBe(true)
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
  await expect(page.getByPlaceholder('Название или код товара')).toBeVisible()
  const routes = await cards.evaluateAll((links) =>
    links.map((link) => (link as HTMLAnchorElement).hash),
  )
  for (const [index, hash] of routes.entries()) {
    await home.getByRole('link', { name: titles[index]!, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(hash + '$'))
    const [, , category, tab] = hash.split('/')
    const expected = release.legacy.RECIPES.filter((recipe) =>
      hash === '#/preparations' ? recipe.tab === 'pf' : recipe.cat === category && recipe.tab === tab,
    )
    expect(expected.length).toBeGreaterThan(0)
    await expect(page.locator('.reference-page .search-results .result')).toHaveCount(expected.length)
    if (category) {
      await expect(page.getByRole('combobox', { name: 'Раздел', exact: true })).toHaveValue(category)
      await expect(page.getByLabel('Подраздел')).toHaveValue(tab!)
    }
    await page.goBack()
    await expect(home).toBeVisible()
  }
  await home.getByRole('link', { name: 'Пицца', exact: true }).click()
  await page.getByRole('link', { name: 'Пицца Пепперони', exact: false }).first().click()
  await expect(page.getByRole('heading', { name: 'Состав', exact: true })).toBeVisible()
  await page.locator('main').getByRole('link', { name: 'Рецепты', exact: true }).first().click()
  await expect(page).toHaveURL(/#\/recipes\/pizza\/r$/u)
  await expect(page.getByLabel('Подраздел')).toHaveValue('r')
})

test('products hidden from home keep their catalogue categories and exact PLU search', async ({
  page,
}) => {
  await page.goto('/#/catalog')
  const products = release.workbook.filter((row) => row.category && hiddenGroups.has(row.category))
  for (const group of hiddenGroups) {
    await page.getByRole('combobox', { name: 'Категория', exact: true }).selectOption(group)
    await expect(page.locator('.product-card')).toHaveCount(
      products.filter((row) => row.category === group).length,
    )
  }
  await page.goto('/#/')
  const query = page.getByLabel('Поиск по справочнику')
  await query.fill(products[0]!.plu)
  await page.getByRole('button', { name: 'Найти' }).click()
  await expect(page.locator('.search-result.exact')).toContainText(products[0]!.plu)
  const search = page.getByLabel('Название или код товара')
  for (const product of products) {
    await search.fill(product.plu)
    await expect(page.locator('.search-result.exact')).toContainText(product.plu)
  }
})

test('catalogue and reference layouts reflow at the supported text scales', async ({ page }) => {
  test.setTimeout(60_000)
  for (const width of [320, 360, 375, 390, 414, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    for (const scale of [100, 115, 130]) {
      await page.goto('/#/settings')
      await page.getByRole('radio', { name: scale + '%' }).check()
      await expect(page.locator('html')).toHaveAttribute('data-scale', String(scale))
      for (const path of ['', 'catalog', 'more', 'recipes', 'r/rl-dragon']) {
        await page.goto('/#/' + path)
        await expect(page.locator('main h1')).toBeVisible()
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          path + ' at ' + width + '/' + scale,
        ).toBeLessThanOrEqual(width)
      }
    }
  }
})

import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import { reviewDigest } from '../../app/src/data/review-pin.ts'
import { reviewSchema } from '../../app/src/domain/schemas/review.ts'

const release = reviewSchema.parse(
  JSON.parse(readFileSync('app/review-public/review/content.json', 'utf8')),
)
const pizza = release.products.find((p) => p.plu === '78039349')!
const maxTitle = release.products.toSorted((a, b) => b.name.length - a.name.length)[0]!
const photoMissing = release.products.find((p) => !release.photos.some((photo) => photo.plu === p.plu))!
const card = release.legacy.RECIPES.find((r) => r.id === 'pz-mexican')!
for (const width of [320, 360, 375, 390, 414, 430, 768, 1024, 1440]) {
  test('navigation, search, routes and text scale at ' + width + ' CSS pixels', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    const external: string[] = []
    page.on('request', (req) => {
      if (new URL(req.url()).hostname !== '127.0.0.1') external.push(req.url())
    })
    await page.setViewportSize({ width, height: width >= 768 ? 900 : 844 })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Что готовим?' })).toBeVisible()
    await expect(page.getByText('Справочник на проверке')).toHaveCount(0)
    const nav = page.getByRole('navigation')
    await nav.getByRole('link', { name: 'Каталог' }).click()
    await expect(page.locator('.product-card')).toHaveCount(75)
    await expect(nav.getByRole('link', { name: 'Каталог' })).toHaveAttribute('aria-current', 'page')
    await page.getByLabel('Форма товара').selectOption('SET')
    await expect(page.locator('.product-card')).toHaveCount(10)
    await page.getByRole('link', { name: 'Открыть поиск' }).click()
    const search = page.getByLabel('Название или код товара')
    await expect(search).toBeFocused()
    await search.fill('мексиканская')
    await expect(
      page.locator('.search-result[href^="#/product/"]').filter({ hasText: '998г' }),
    ).toBeVisible()
    await search.fill(pizza.plu)
    await expect(page.getByText('Точный PLU')).toBeVisible()
    const target = page.locator('.search-result').first()
    await target.click()
    await expect(page.getByRole('heading', { name: pizza.name, exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Состав' })).toBeVisible()
    await expect(page.locator('.applicability')).toContainText('не подтверждено')
    await expect(page.locator('.steps .value-caution').last()).toContainText('4,5–5 мин')
    await page.goBack()
    await expect(search).toHaveValue(pizza.plu)
    await expect(target).toBeFocused()
    await page.getByRole('button', { name: 'Очистить поиск' }).click()
    await expect(search).toBeFocused()
    await search.fill('неизвестный-запрос-0000')
    await expect(page.getByRole('status')).toHaveText('Совпадений нет')
    await nav.getByRole('link', { name: 'Ещё' }).click()
    await page.locator('main').getByRole('link', { name: 'Настройки' }).click()
    for (const scale of ['115', '130']) {
      await page.getByRole('radio', { name: scale + '%' }).check()
      await expect(page.locator('html')).toHaveAttribute('data-scale', scale)
    }
    await page.reload()
    await expect(page.getByRole('radio', { name: '130%' })).toBeChecked()
    const fit = async () =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    for (const route of [
      'catalog',
      'product/' + maxTitle.id,
      'r/' + card.id,
      'shelf',
      'batches',
      'pick',
      'documents',
      'qr/' + pizza.id,
    ]) {
      await page.goto('/#/' + route)
      await expect(page.locator('main h1')).toBeVisible()
      await fit()
    }
    await page.goto('/#/product/sku:000000')
    await expect(page.getByRole('heading', { name: 'Товар не найден' })).toBeVisible()
    await page.goto('/#/invalid')
    await expect(page.getByRole('heading', { name: 'Такой страницы нет' })).toBeVisible()
    expect(errors).toEqual([])
    expect(external).toEqual([])
  })
}
test('first launch rejects an invalid identity payload', async ({ page }) => {
  await page.route('**/assets/pilot-*.json', (r) =>
    r.fulfill({ contentType: 'application/json', body: '{"products":[]}' }),
  )
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('Набор данных не прошёл проверку')
  await expect(page.getByRole('navigation')).toHaveCount(0)
})
test('modified review content fails closed', async ({ page }) => {
  await page.route(/\/review\/content\.json(?:\?|$)/u, (r) =>
    r.fulfill({ json: { visibility: 'MANAGEMENT_REVIEW', operationalApproval: 'APPROVED' } }),
  )
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('Не удалось загрузить и проверить данные')
})
test('real IndexedDB reload works without re-fetching the identity asset', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Что готовим?' })).toBeVisible()
  let requests = 0
  await page.route('**/assets/pilot-*.json', async (r) => {
    requests++
    await r.abort()
  })
  await page.reload()
  await page.getByLabel('Поиск по справочнику').fill(pizza.plu)
  await page.getByRole('button', { name: 'Найти' }).click()
  await expect(page.locator('.search-result.exact')).toContainText(pizza.plu)
  expect(requests).toBe(0)
})
test('local Vite development entry loads the same catalog and authorized assets', async ({
  page,
  request,
}) => {
  await page.goto('http://127.0.0.1:5183/#/catalog')
  await expect(page.locator('.product-card')).toHaveCount(75)
  const document = release.documents[0]!
  const pdf = await request.get('http://127.0.0.1:5183/review/' + document.asset)
  expect(pdf.headers()['content-type']).toContain('application/pdf')
})
test('development and preview exclude unserved workspace paths and archival evidence paths', async ({
  request,
}) => {
  for (const port of [4183, 5183])
    for (const path of [
      '/data/staging/evidence/field-observations.json',
      '/data/private/phase-03/archive.json',
      '/docs/phase-02/validation-results.json',
    ]) {
      const res = await request.get('http://127.0.0.1:' + port + path, {
        headers: { Accept: 'application/json' },
      })
      expect(res.status()).toBe(404)
    }
})
test('all commercial products and all 105 legacy card routes render independently', async ({ page }) => {
  test.setTimeout(90000)
  await page.goto('/')
  for (const item of release.products) {
    await page.evaluate((id) => {
      location.hash = '/product/' + id
    }, item.id)
    await expect(page.getByRole('heading', { name: item.name, exact: true })).toBeVisible()
    await expect(page.locator('.plu-code')).toContainText(item.plu)
  }
  for (const item of [
    ...release.legacy.RECIPES,
    ...release.legacy.SAND_INFO,
    ...release.legacy.DEFROST,
  ]) {
    await page.evaluate((id) => {
      location.hash = '/r/' + id
    }, item.id)
    await expect(page.getByRole('heading', { name: item.name, exact: true })).toBeVisible()
    expect(await page.locator('.steps > li > p:first-child').allTextContents()).toEqual(
      (item.steps ?? []).map(s => typeof s === 'string' ? s : s.t),
    )
    if (item.ing) {
      expect(await page.locator('.composition tbody td').allTextContents()).toEqual(item.ing.map(i => i[1]))
      const names = await page.locator('.composition tbody th').allTextContents()
      item.ing.forEach(([name], index) => expect(names[index]).toContain(name))
    }
    const notes = [item.note, ...(item.warn ?? []), ...(item.info ?? [])].filter((n): n is string => !!n)
    expect(await page.locator('.important-notes li').allTextContents()).toEqual(
      notes.map(n => n.replace(/^(?:danger|warn):/, '')),
    )
  }
})
test('product images use the release, distinguish missing from failed and support QR access', async ({
  page,
}) => {
  await page.goto('/#/product/' + pizza.id)
  await expect(page.locator('.detail-photo')).toHaveAttribute('data-state', 'ready')
  const image = page.locator('.detail-photo img')
  await expect(image).toHaveAttribute('alt', pizza.name)
  const valid = await image.evaluate(
    (el) =>
      el instanceof HTMLImageElement &&
      el.naturalWidth > 0 &&
      getComputedStyle(el).objectFit === 'contain',
  )
  expect(valid).toBe(true)
  await page.getByRole('link', { name: 'Открыть QR', exact: true }).click()
  await expect(page.locator('.qr-frame img')).toHaveAttribute(
    'src',
    new RegExp('/qr/' + pizza.plu + '\\.png(?:\\?|$)'),
  )
  await expect
    .poll(() =>
      page
        .locator('.qr-frame img')
        .evaluate((el) => el instanceof HTMLImageElement && el.naturalWidth > 0),
    )
    .toBe(true)
  await page.goto('/#/product/' + photoMissing.id)
  await expect(page.locator('.missing-photo')).toHaveText('Фото недоступно')
  await expect(page.locator('.detail-photo')).toHaveCount(0)
  const photo = release.photos.find((p) => p.plu === pizza.plu)!
  await page.route(url => url.pathname.endsWith('/' + photo.asset), (r) => r.abort())
  await page.goto('/#/product/' + pizza.id)
  await expect(page.locator('.detail-photo')).toHaveAttribute('data-state', 'failed')
})
test('sources, original conflicts, storage, assortment levels and fixed batch selections', async ({
  page,
  request,
}) => {
  await page.goto('/#/r/' + card.id)
  await expect(page.locator('.steps .value-caution').last()).toContainText('2,5–3 мин, в технологической карте 4,5–5 мин')
  await expect(page.locator('.steps button')).toHaveCount(0)
  const dough = page.locator('.ingredient-choice').filter({ hasText: 'Тесто для пиццы 600 г' })
  await dough.locator('summary').click()
  await expect(dough.locator('p')).toContainText('не подтверждена')
  await dough.getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'Таблица замесов' })).toBeVisible()
  const size = page.getByLabel('Размер партии')
  const value = page.locator('.batch .quantity').first()
  const original = await value.innerText()
  await size.selectOption('1')
  await expect(value).not.toHaveText(original)
  await page.goto('/#/shelf')
  await expect(page.locator('.shelf-row')).toHaveCount(75)
  await page.getByLabel('Продукт или ингредиент').fill('халапеньо')
  await expect(page.locator('.shelf-row').first()).toBeVisible()
  await page.goto('/#/assortment')
  await page.getByLabel('Уровень').selectOption('base')
  await expect(page.locator('.product-card')).toHaveCount(57)
  await page.getByLabel('Источник').selectOption('guide')
  await expect(page.locator('.product-card')).toHaveCount(55)
  await page.goto('/#/pick')
  await expect(page.locator('.pick-card')).toHaveCount(66)
  await page.goto('/#/documents')
  const records = page.locator('details').filter({ has: page.getByText('Реестр расхождений и примечания', { exact: true }) }).first()
  await records.locator(':scope > summary').click()
  const conflict = page.locator('summary').filter({ hasText: 'CF-16' })
  await conflict.click()
  await expect(conflict.locator('..')).toContainText('4.5–5')
  for (const doc of release.documents) {
    const row = page.locator('.search-result').filter({ hasText: doc.filename })
    await expect(row).toBeVisible()
    const res = await request.get('/review/' + doc.asset)
    expect(res.ok()).toBe(true)
    expect((await res.body()).subarray(0, 5).toString()).toBe('%PDF-')
  }
  await page.locator('.search-result').first().click()
  await expect(page.getByRole('link', { name: 'Открыть PDF' })).toHaveAttribute('href', /\.pdf(?:\?|$)/u)
  await page.getByText('Предпросмотр PDF').click()
  await expect(page.locator('iframe')).toBeVisible()
})
test('keyboard search and back restore scroll from an in-list product navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Что готовим?' })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByText('Перейти к содержанию')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  const homepageSearch = page.getByLabel('Поиск по справочнику')
  await homepageSearch.fill('пицца')
  await homepageSearch.press('Enter')
  await expect(page.getByLabel('Название или код товара')).toBeFocused()
  const lower = page.locator('.search-result').nth(12)
  await lower.scrollIntoViewIfNeeded()
  const before = await page.evaluate(() => scrollY)
  expect(before).toBeGreaterThan(0)
  await lower.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('link', { name: 'К результатам' })).toBeVisible()
  await page.getByRole('link', { name: 'К результатам' }).click()
  await expect(lower).toBeFocused()
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(5)
})
test('favorites persist for products and recipes and use stable identities', async ({ page }) => {
  for (const path of ['product/' + pizza.id, 'r/' + card.id]) {
    await page.goto('/#/' + path)
    const toggle = page.getByRole('button', { name: 'Избранное', exact: true })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await page.reload()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  }
  await page.goto('/#/favorites')
  await expect(page.locator('.product-card')).toHaveCount(1)
  await expect(page.locator('.search-result')).toHaveCount(1)
  await page.locator('.product-card').click()
  const toggle = page.getByRole('button', { name: 'Избранное', exact: true })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await page.goto('/#/favorites')
  await expect(page.locator('.product-card')).toHaveCount(0)
})
test('PLU copying keeps the original digit string', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/#/product/' + pizza.id)
  await page.getByRole('button', { name: 'Скопировать PLU' }).click()
  await expect(page.getByText('PLU скопирован')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(pizza.plu)
})
test('a nested production path loads photo, QR and document URLs', async ({ page, request }) => {
  const base = 'http://127.0.0.1:4184/kitchen/'
  await page.goto(base + '#/product/' + pizza.id)
  await expect(page.locator('.detail-photo')).toHaveAttribute('data-state', 'ready')
  await page.getByRole('link', { name: 'Открыть QR', exact: true }).click()
  await expect
    .poll(() =>
      page
        .locator('.qr-frame img')
        .evaluate((el) => el instanceof HTMLImageElement && el.naturalWidth > 0),
    )
    .toBe(true)
  const doc = release.documents[0]!
  await page.goto(base + '#/document/' + doc.id)
  await expect(page.getByRole('link', { name: 'Открыть PDF' })).toHaveAttribute(
    'href',
    base + 'review/' + doc.asset + '?revision=' + reviewDigest,
  )
  expect((await request.get(base + 'review/' + doc.asset)).ok()).toBe(true)
})
test('landscape navigation and enlarged 320px layout stay operable', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/')
  await page.getByRole('navigation').getByRole('link', { name: 'Рецепты' }).click()
  await expect(page.getByRole('heading', { name: 'Рецепты', exact: true })).toBeVisible()
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/#/product/' + maxTitle.id)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await expect(page.getByRole('button', { name: 'Скопировать PLU' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
for (const width of [390, 1440])
  test('WCAG 2.2 AA automated checks at ' + width + ' CSS pixels', async ({ page }) => {
    test.setTimeout(60000)
    await page.setViewportSize({ width, height: 844 })
    for (const path of [
      '',
      'catalog',
      'search',
      'product/' + pizza.id,
      'r/' + card.id,
      'settings',
      'documents',
      'shelf',
      'qr/' + pizza.id,
    ]) {
      await page.goto('/#/' + path)
      await expect(page.locator('h1')).toBeVisible()
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(
        results.violations.map((v) => ({ id: v.id, target: v.nodes.map((n) => n.target) })),
        path,
      ).toEqual([])
    }
  })

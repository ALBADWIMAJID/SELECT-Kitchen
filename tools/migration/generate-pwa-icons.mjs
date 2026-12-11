import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const mark = readFileSync('app/review-public/brand/select-mark.svg').toString('base64')
const specs = [
  { file: 'select-icon-192.png', size: 192, scale: 1 },
  { file: 'select-icon-512.png', size: 512, scale: 1 },
  // The unmasked SVG mark spans 82% of its canvas. At this scale its full outline fits the maskable safe circle.
  { file: 'select-maskable-512.png', size: 512, scale: 0.76 },
  { file: 'select-apple-touch.png', size: 180, scale: 1 },
  { file: 'select-favicon-32.png', size: 32, scale: 1.08 },
]
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const rendered = await page.evaluate(
    async ({ mark, specs }) => {
      const image = new Image()
      image.src = 'data:image/svg+xml;base64,' + mark
      await image.decode()
      return specs.map(({ file, size, scale }) => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = size
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#A0D4CD'
        ctx.fillRect(0, 0, size, size)
        const extent = size * scale
        const offset = (size - extent) / 2
        ctx.drawImage(image, offset, offset, extent, extent)
        return { file, png: canvas.toDataURL('image/png').split(',')[1] }
      })
    },
    { mark, specs },
  )
  const dir = 'app/review-public/icons'
  mkdirSync(dir, { recursive: true })
  for (const { file, png } of rendered) writeFileSync(dir + '/' + file, Buffer.from(png, 'base64'))
} finally {
  await browser.close()
}

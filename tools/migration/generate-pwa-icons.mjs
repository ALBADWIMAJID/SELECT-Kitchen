import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const font = readFileSync('app/src/assets/fonts/golos-latin.woff2').toString('base64')
const specs = [
  { file: 'icon-192.png', size: 192, style: 'standard' },
  { file: 'icon-512.png', size: 512, style: 'standard' },
  { file: 'icon-maskable-512.png', size: 512, style: 'maskable' },
  { file: 'apple-touch-icon.png', size: 180, style: 'standard' },
  { file: 'favicon.png', size: 32, style: 'favicon' },
]
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const rendered = await page.evaluate(
    async ({ font, specs }) => {
      const face = new FontFace('Golos Icon', 'url(data:font/woff2;base64,' + font + ')', {
        weight: '400 900',
      })
      document.fonts.add(await face.load())
      return specs.map(({ file, size, style }) => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = size
        const ctx = canvas.getContext('2d')
        const rail = '#173D2B'
        ctx.fillStyle = rail
        ctx.fillRect(0, 0, size, size)
        // The maskable tile fits inside the 80%-diameter safe circle.
        const tile = size * (style === 'maskable' ? 0.53 : style === 'favicon' ? 0.97 : 0.7)
        const offset = (size - tile) / 2
        ctx.fillStyle = '#72A83B'
        ctx.beginPath()
        ctx.roundRect(offset, offset, tile, tile, tile * 0.235)
        ctx.fill()
        ctx.fillStyle = rail
        ctx.font = '830 ' + tile * 0.73 + 'px "Golos Icon"'
        const glyph = ctx.measureText('S')
        const x = (size + glyph.actualBoundingBoxLeft - glyph.actualBoundingBoxRight) / 2
        const y = (size + glyph.actualBoundingBoxAscent - glyph.actualBoundingBoxDescent) / 2
        ctx.fillText('S', x, y)
        return { file, png: canvas.toDataURL('image/png').split(',')[1] }
      })
    },
    { font, specs },
  )
  const dir = 'app/review-public/icons'
  mkdirSync(dir, { recursive: true })
  for (const { file, png } of rendered) writeFileSync(dir + '/' + file, Buffer.from(png, 'base64'))
} finally {
  await browser.close()
}

import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { Catalog } from '../../app/src/data/repositories/catalog.ts'
import { parseReview, ReviewRepository } from '../../app/src/data/repositories/review.ts'
import type { LocalSearch } from '../../app/src/data/search/local.ts'

const raw = readFileSync('app/src/data/generated/pilot.json', 'utf8')
const pilot = await Catalog.open(raw)
const content = parseReview(readFileSync('app/review-public/review/content.json', 'utf8'), pilot)
const review = new ReviewRepository(content, pilot)
const queries = [
  '78039349',
  'Пицца ПЕППЕРОНИ 920г',
  'ПИЦЦА',
  '    шаурма   мини',
  'сыр',
  'Сэндвичи КОК',
  'шАвЕрМа',
  'несуществующийтовар',
  'ролл',
  '78038277',
]
function time(search: LocalSearch, records: number) {
  function query(i: number) {
    return search.find(queries[i % queries.length]!).length
  }
  for (let i = 0; i < 1000; i++) query(i)
  const runs = 20000
  const samples: number[] = []
  let hits = 0
  for (let i = 0; i < runs; i++) {
    const start = performance.now()
    hits += query(i)
    samples.push(performance.now() - start)
  }
  samples.sort((a, b) => a - b)
  return {
    records,
    hits,
    queries: queries.length,
    warmup: 1000,
    runs,
    p50Ms: samples[Math.floor(runs * 0.5)],
    p95Ms: samples[Math.floor(runs * 0.95)],
    maxMs: samples.at(-1),
  }
}
console.log(
  JSON.stringify(
    {
      runtime: process.version,
      platform: process.platform,
      pilot: time(pilot.search, pilot.products().length + pilot.recipes().length),
      review: time(
        review.search,
        content.products.length + review.cards.length + content.documents.length,
      ),
    },
    null,
    2,
  ),
)

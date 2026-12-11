import displayPhotos from './display-photos.json'
import { reviewAsset } from '../../data/repositories/review.ts'
import type { ReviewPhoto } from '../../domain/schemas/review.ts'
import { el } from '../../shared/dom.ts'
import { icon } from '../../shared/icons.ts'

const preparedPhotos = new Set([...displayPhotos.categories, ...displayPhotos.sourceAlpha])

export function productImage(product: { name: string }, photo?: ReviewPhoto, detail = false) {
  const frame = el('div', undefined, 'product-image')
  const placeholder = (failed: boolean) => {
    frame.dataset.state = failed ? 'failed' : 'missing'
    frame.replaceChildren(icon('photo'), el('span', failed ? 'Фото не загрузилось' : 'Фото недоступно'))
  }
  if (!photo) {
    placeholder(false)
    return frame
  }
  const image = el('img')
  image.alt = product.name
  image.loading = detail ? 'eager' : 'lazy'
  image.decoding = 'async'
  frame.dataset.state = 'loading'
  image.addEventListener(
    'load',
    () => {
      frame.dataset.state = 'ready'
    },
    { once: true },
  )
  image.addEventListener('error', () => placeholder(true), { once: true })
  frame.append(image)
  image.src =
    !detail && photo.plu && preparedPhotos.has(photo.plu)
      ? import.meta.env.BASE_URL + 'categories/' + photo.plu + '.webp'
      : reviewAsset(detail ? photo.asset : photo.thumb)
  return frame
}

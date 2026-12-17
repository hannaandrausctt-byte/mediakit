// Builds <picture>/<video> elements from content.json media refs.
// Derivatives are produced by scripts/optimize-images.mjs as
// public/media/<src>-<tier>.{avif,webp}. Tiers above the original width are
// NOT written (never upscaled), except 640, which always exists (at original
// size when the original is narrower). Each output is also capped at a 2000 px
// long edge. variantWidths() mirrors that rule; keep it in sync with the script.

export const TIERS = [640, 1280, 2000]
export const MAX_EDGE = 2000

// Read per call (not at module load) so tests can vi.stubEnv('BASE_URL', ...).
// Vite replaces import.meta.env.BASE_URL statically at build time.
const url = (name) => `${import.meta.env.BASE_URL}media/${name}`

/** [{ tier, width }] for the derivatives that exist for an original of w x h. */
export function variantWidths(w, h) {
  const cap = h > w ? Math.round((MAX_EDGE * w) / h) : MAX_EDGE
  const out = []
  for (const tier of TIERS) {
    if (tier !== TIERS[0] && tier > w) continue
    const width = Math.min(tier, w, cap)
    if (out.some((v) => v.width === width)) continue
    out.push({ tier, width })
  }
  return out
}

/**
 * @param {{src:string, alt:string, w:number, h:number}} ref
 * @param {{sizes?:string, eager?:boolean}} [opts]
 * @returns {HTMLPictureElement}
 */
export function imageEl(ref, { sizes = '100vw', eager = false } = {}) {
  const variants = variantWidths(ref.w, ref.h)
  const picture = document.createElement('picture')
  for (const [ext, type] of [['avif', 'image/avif'], ['webp', 'image/webp']]) {
    const source = document.createElement('source')
    source.type = type
    source.srcset = variants.map((v) => `${url(`${ref.src}-${v.tier}.${ext}`)} ${v.width}w`).join(', ')
    source.sizes = sizes
    picture.append(source)
  }
  const fallback = variants.filter((v) => v.tier <= 1280).at(-1)
  const img = document.createElement('img')
  img.src = url(`${ref.src}-${fallback.tier}.webp`)
  img.alt = ref.alt ?? ''
  img.setAttribute('width', String(ref.w))
  img.setAttribute('height', String(ref.h))
  img.decoding = 'async'
  img.setAttribute('decoding', 'async')
  // Set attribute AND property: jsdom does not reflect img.loading.
  img.setAttribute('loading', eager ? 'eager' : 'lazy')
  img.loading = eager ? 'eager' : 'lazy'
  if (eager) img.setAttribute('fetchpriority', 'high')
  picture.append(img)
  return picture
}

/**
 * @param {{video:string, poster:{src:string,w:number,h:number}, alt:string}} ref
 * @returns {HTMLVideoElement}
 */
export function videoEl(ref) {
  const video = document.createElement('video')
  for (const attr of ['muted', 'loop', 'playsinline', 'autoplay']) video.setAttribute(attr, '')
  video.muted = true
  video.loop = true
  video.autoplay = true
  video.playsInline = true
  video.setAttribute('preload', 'none')
  if (ref.poster) {
    const p = variantWidths(ref.poster.w, ref.poster.h).filter((v) => v.tier <= 1280).at(-1)
    video.setAttribute('poster', url(`${ref.poster.src}-${p.tier}.webp`))
    if (ref.poster.w && ref.poster.h) {
      video.setAttribute('width', String(ref.poster.w))
      video.setAttribute('height', String(ref.poster.h))
    }
  }
  video.setAttribute('aria-label', ref.alt ?? '')
  const source = document.createElement('source')
  source.type = 'video/mp4'
  source.src = url(ref.video)
  video.append(source)
  return video
}

/** @returns {HTMLElement} */
export function mediaEl(ref, opts) {
  return 'video' in ref ? videoEl(ref) : imageEl(ref, opts)
}

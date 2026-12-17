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
// File names are URL-encoded (spaces, accents, '#', '?' would break srcset).
const url = (name) => `${import.meta.env.BASE_URL}media/${encodeURIComponent(name)}`

// Local check (not motion.js) so media.js never pulls GSAP into a bundle.
function reducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  try {
    return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches)
  } catch {
    return false
  }
}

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

/** URL of the largest <= 1280 webp derivative of an ImageRef (used for posters). */
export function posterUrl(ref) {
  const p = variantWidths(ref.w, ref.h).filter((v) => v.tier <= 1280).at(-1)
  return url(`${ref.src}-${p.tier}.webp`)
}

/**
 * Muted, looping, inline video. Never autoplays unless asked; nothing is
 * fetched up front: preload="none" and the poster URL waits in data-poster
 * until hydratePosters() sees it near the viewport.
 * Use playWhenVisible() to start/stop it with scrolling.
 * @param {{video:string, poster?:{src:string,w:number,h:number}, alt:string}} ref
 * @param {{autoplay?:boolean}} [opts] autoplay is ignored under reduced motion
 * @returns {HTMLVideoElement}
 */
export function videoEl(ref, { autoplay = false } = {}) {
  const video = document.createElement('video')
  for (const attr of ['muted', 'loop', 'playsinline']) video.setAttribute(attr, '')
  video.muted = true
  video.loop = true
  video.playsInline = true
  if (autoplay && !reducedMotion()) {
    video.setAttribute('autoplay', '')
    video.autoplay = true
  }
  video.setAttribute('preload', 'none')
  if (ref.poster) {
    video.dataset.poster = posterUrl(ref.poster)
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

const setPoster = (video) => {
  if (video.dataset.poster) video.setAttribute('poster', video.dataset.poster)
}

/**
 * Sets `poster` from `data-poster` on every video in root (root included)
 * once it comes within 600 px of the viewport. Without IntersectionObserver
 * (old browsers, jsdom) posters are set immediately. Safe to call repeatedly.
 * @param {ParentNode} [root]
 * @returns {() => void} disconnects the observer
 */
export function hydratePosters(root = document) {
  const sel = 'video[data-poster]:not([poster])'
  const videos = [...root.querySelectorAll(sel)]
  if (root instanceof Element && root.matches(sel)) videos.unshift(root)
  if (!videos.length) return () => {}
  if (typeof IntersectionObserver !== 'function') {
    videos.forEach(setPoster)
    return () => {}
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      setPoster(e.target)
      io.unobserve(e.target)
    }
  }, { rootMargin: '600px' })
  videos.forEach((v) => io.observe(v))
  return () => io.disconnect()
}

/**
 * Plays a (muted, inline) video while at least `threshold` of it is visible,
 * pauses it otherwise. Under reduced motion it never plays and gets native
 * controls instead; same without IntersectionObserver.
 * @param {HTMLVideoElement} video
 * @param {{threshold?:number}} [opts]
 * @returns {() => void} cleanup: stops observing and pauses
 */
export function playWhenVisible(video, { threshold = 0.5 } = {}) {
  if (reducedMotion() || typeof IntersectionObserver !== 'function') {
    video.removeAttribute('autoplay')
    video.autoplay = false
    video.controls = true
    return () => {}
  }
  video.muted = true
  video.setAttribute('muted', '')
  video.playsInline = true
  video.setAttribute('playsinline', '')
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        setPoster(video)
        const p = video.play?.()
        if (p && typeof p.catch === 'function') p.catch(() => {})
      } else if (!video.paused) {
        video.pause()
      }
    }
  }, { threshold })
  io.observe(video)
  return () => {
    io.disconnect()
    if (!video.paused) video.pause()
  }
}

/** @returns {HTMLElement} */
export function mediaEl(ref, opts) {
  return 'video' in ref ? videoEl(ref, opts) : imageEl(ref, opts)
}

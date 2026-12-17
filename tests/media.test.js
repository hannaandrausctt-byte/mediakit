// @vitest-environment jsdom
import { test, expect, vi, afterEach } from 'vitest'
import { imageEl, videoEl, mediaEl, variantWidths, hydratePosters, playWhenVisible } from '../src/lib/media.js'
// Vitest 5 exposes BASE_URL '/' (not the config base); pin the deploy base.
vi.stubEnv('BASE_URL', '/mediakit/')
const ref = { src: 'show-01', alt: 'Artista no palco', w: 1600, h: 2000 }
test('picture has avif+webp, dims, lazy, alt', () => {
  const p = imageEl(ref)
  expect([...p.querySelectorAll('source')].map(s => s.type)).toEqual(['image/avif', 'image/webp'])
  const img = p.querySelector('img')
  expect(img.getAttribute('width')).toBe('1600'); expect(img.loading).toBe('lazy'); expect(img.alt).toBe('Artista no palco')
  expect(img.getAttribute('src')).toBe('/mediakit/media/show-01-1280.webp')
})
test('eager for LCP', () => expect(imageEl(ref, { eager: true }).querySelector('img').loading).toBe('eager'))
test('video is muted inline loop with lazy poster', () => {
  const v = videoEl({ video: 'reel-01.mp4', poster: ref, alt: 'Reel' })
  expect(v.muted && v.loop && v.hasAttribute('playsinline')).toBe(true)
  expect(v.hasAttribute('poster')).toBe(false)
  expect(v.dataset.poster).toBe('/mediakit/media/show-01-1280.webp')
})

// --- extra coverage beyond the plan snippet ---
test('srcset lists only non-upscaled tiers, sizes default 100vw', () => {
  const s = imageEl(ref).querySelector('source[type="image/webp"]')
  expect(s.getAttribute('sizes')).toBe('100vw')
  expect(s.getAttribute('srcset')).toBe('/mediakit/media/show-01-640.webp 640w, /mediakit/media/show-01-1280.webp 1280w')
  const wide = imageEl({ src: 'x', alt: '', w: 2400, h: 1600 }, { sizes: '50vw' }).querySelector('source')
  expect(wide.getAttribute('sizes')).toBe('50vw')
  expect(wide.getAttribute('srcset')).toBe('/mediakit/media/x-640.avif 640w, /mediakit/media/x-1280.avif 1280w, /mediakit/media/x-2000.avif 2000w')
})
test('small original: only 640 tier, fallback src uses it', () => {
  const p = imageEl({ src: 's', alt: 'a', w: 500, h: 400 })
  expect(p.querySelector('source').getAttribute('srcset')).toBe('/mediakit/media/s-640.avif 500w')
  expect(p.querySelector('img').getAttribute('src')).toBe('/mediakit/media/s-640.webp')
  expect(variantWidths(1000, 800)).toEqual([{ tier: 640, width: 640 }])
})
test('tall portrait 2000 tier capped at 2000 px long edge', () => {
  expect(variantWidths(2400, 3600)).toEqual([{ tier: 640, width: 640 }, { tier: 1280, width: 1280 }, { tier: 2000, width: 1333 }])
})
test('img attributes: decoding, height, fetchpriority only when eager', () => {
  const lazy = imageEl(ref).querySelector('img')
  expect(lazy.getAttribute('decoding')).toBe('async')
  expect(lazy.getAttribute('height')).toBe('2000')
  expect(lazy.hasAttribute('fetchpriority')).toBe(false)
  expect(imageEl(ref, { eager: true }).querySelector('img').getAttribute('fetchpriority')).toBe('high')
})
test('video attrs and mp4 source', () => {
  const v = videoEl({ video: 'reel-01.mp4', poster: ref, alt: 'Reel' })
  for (const a of ['muted', 'loop', 'playsinline']) expect(v.hasAttribute(a)).toBe(true)
  expect(v.hasAttribute('autoplay')).toBe(false)
  expect(v.getAttribute('preload')).toBe('none')
  expect(v.getAttribute('aria-label')).toBe('Reel')
  const src = v.querySelector('source')
  expect(src.type).toBe('video/mp4'); expect(src.getAttribute('src')).toBe('/mediakit/media/reel-01.mp4')
})
test('mediaEl dispatches on ref shape', () => {
  expect(mediaEl(ref).tagName).toBe('PICTURE')
  expect(mediaEl({ video: 'r.mp4', poster: ref, alt: 'r' }).tagName).toBe('VIDEO')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.stubEnv('BASE_URL', '/mediakit/')
})
const vref = { video: 'reel-01.mp4', poster: ref, alt: 'Reel' }
const motion = (reduce) => vi.stubGlobal('matchMedia', () => ({ matches: reduce }))

test('autoplay only when asked, and never under reduced motion', () => {
  motion(false)
  expect(videoEl(vref, { autoplay: true }).hasAttribute('autoplay')).toBe(true)
  motion(true)
  expect(videoEl(vref, { autoplay: true }).hasAttribute('autoplay')).toBe(false)
})

test('file names are URL-encoded', () => {
  const img = imageEl({ src: 'foto 1#a', alt: 'x', w: 800, h: 600 }).querySelector('img')
  expect(img.getAttribute('src')).toBe('/mediakit/media/foto%201%23a-640.webp')
  const v = videoEl({ video: 'reel ç.mp4', poster: ref, alt: 'r' })
  expect(v.querySelector('source').getAttribute('src')).toBe('/mediakit/media/reel%20%C3%A7.mp4')
})

test('hydratePosters sets poster immediately without IntersectionObserver', () => {
  vi.stubGlobal('IntersectionObserver', undefined)
  const root = document.createElement('div')
  root.append(videoEl(vref), videoEl(vref))
  hydratePosters(root)
  for (const v of root.querySelectorAll('video')) expect(v.getAttribute('poster')).toBe('/mediakit/media/show-01-1280.webp')
})

class FakeIO {
  static last
  constructor(cb, opts) { this.cb = cb; this.opts = opts; this.targets = []; FakeIO.last = this }
  observe(t) { this.targets.push(t) }
  unobserve(t) { this.targets = this.targets.filter((x) => x !== t) }
  disconnect() { this.targets = [] }
  fire(target, isIntersecting) { this.cb([{ target, isIntersecting }]) }
}

test('hydratePosters waits for the observer (600px margin)', () => {
  vi.stubGlobal('IntersectionObserver', FakeIO)
  const v = videoEl(vref)
  const root = document.createElement('div'); root.append(v)
  hydratePosters(root)
  expect(FakeIO.last.opts.rootMargin).toBe('600px')
  expect(v.hasAttribute('poster')).toBe(false)
  FakeIO.last.fire(v, true)
  expect(v.getAttribute('poster')).toBe('/mediakit/media/show-01-1280.webp')
  expect(FakeIO.last.targets).toEqual([])
})

test('playWhenVisible plays when visible, pauses when not, cleans up', () => {
  motion(false)
  vi.stubGlobal('IntersectionObserver', FakeIO)
  const v = videoEl(vref)
  let paused = true
  v.play = vi.fn(() => { paused = false; return Promise.resolve() })
  v.pause = vi.fn(() => { paused = true })
  Object.defineProperty(v, 'paused', { get: () => paused })
  const stop = playWhenVisible(v)
  expect(FakeIO.last.opts.threshold).toBe(0.5)
  FakeIO.last.fire(v, true)
  expect(v.play).toHaveBeenCalledTimes(1)
  expect(v.muted).toBe(true)
  FakeIO.last.fire(v, false)
  expect(v.pause).toHaveBeenCalledTimes(1)
  FakeIO.last.fire(v, true)
  stop()
  expect(v.pause).toHaveBeenCalledTimes(2)
  expect(FakeIO.last.targets).toEqual([])
})

test('playWhenVisible under reduced motion: controls, no play', () => {
  motion(true)
  vi.stubGlobal('IntersectionObserver', FakeIO)
  FakeIO.last = undefined
  const v = videoEl(vref)
  v.play = vi.fn()
  const stop = playWhenVisible(v)
  expect(v.controls).toBe(true)
  expect(v.play).not.toHaveBeenCalled()
  expect(FakeIO.last).toBeUndefined()
  expect(typeof stop).toBe('function')
})

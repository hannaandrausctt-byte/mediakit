// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { imageEl, videoEl, mediaEl, variantWidths } from '../src/lib/media.js'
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
test('video is muted inline loop with poster', () => {
  const v = videoEl({ video: 'reel-01.mp4', poster: ref, alt: 'Reel' })
  expect(v.muted && v.loop && v.hasAttribute('playsinline')).toBe(true)
  expect(v.getAttribute('poster')).toBe('/mediakit/media/show-01-1280.webp')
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
  for (const a of ['muted', 'loop', 'playsinline', 'autoplay']) expect(v.hasAttribute(a)).toBe(true)
  expect(v.getAttribute('preload')).toBe('none')
  expect(v.getAttribute('aria-label')).toBe('Reel')
  const src = v.querySelector('source')
  expect(src.type).toBe('video/mp4'); expect(src.getAttribute('src')).toBe('/mediakit/media/reel-01.mp4')
})
test('mediaEl dispatches on ref shape', () => {
  expect(mediaEl(ref).tagName).toBe('PICTURE')
  expect(mediaEl({ video: 'r.mp4', poster: ref, alt: 'r' }).tagName).toBe('VIDEO')
})

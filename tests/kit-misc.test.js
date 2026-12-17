// @vitest-environment jsdom
import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import content from '../src/content.json'
import { gsap } from '../src/lib/motion.js'
import { renderFormats, animateFormats } from '../src/components/formats.js'
import { renderBrands, animateBrands } from '../src/components/brands.js'
import { renderAudience } from '../src/components/audience.js'

vi.stubEnv('BASE_URL', '/mediakit/')

const { kit } = content
const mk = () => {
  const el = document.createElement('section')
  document.body.append(el)
  return el
}

beforeEach(() => { document.body.replaceChildren() })
afterEach(() => { vi.restoreAllMocks() })

// (jsdom's URL global makes new URL(..., import.meta.url) unreliable here)
const css = (name) => readFileSync(resolve(process.cwd(), `src/styles/${name}.css`), 'utf8')

/* ---------- formats ---------- */

test('formats: every name, the note, no prices', () => {
  const el = mk()
  renderFormats(el, kit.formats, kit.formatsNote)
  for (const f of kit.formats) expect(el.textContent).toContain(f.name)
  expect(el.textContent).toContain('valores sob consulta')
  expect(el.textContent).not.toContain('R$')
  expect(el.innerHTML).not.toMatch(/undefined|null/)
})

test('formats: numbered rows and a CTA to #contato', () => {
  const el = mk()
  renderFormats(el, kit.formats, kit.formatsNote)
  expect(el.textContent).toContain('01')
  expect(el.textContent).toContain(String(kit.formats.length).padStart(2, '0'))
  expect(el.querySelector('a[href="#contato"]')).not.toBeNull()
})

test('formats: row toggles its media on tap (no hover needed)', () => {
  const el = mk()
  renderFormats(el, kit.formats, kit.formatsNote)
  // Second row (Stories) is an image: avoids jsdom's unimplemented video.play().
  const btn = el.querySelectorAll('.formats__toggle')[1]
  expect(btn.getAttribute('aria-expanded')).toBe('false')
  btn.click()
  expect(btn.getAttribute('aria-expanded')).toBe('true')
  expect(btn.closest('.formats__item').classList.contains('is-open')).toBe(true)
  btn.click()
  expect(btn.getAttribute('aria-expanded')).toBe('false')
})

test('formats: each row reads number, name, then description; no prices', () => {
  const el = mk()
  renderFormats(el, kit.formats, kit.formatsNote)
  const rows = el.querySelectorAll('.formats__item')
  expect(rows.length).toBe(kit.formats.length)
  rows.forEach((row, i) => {
    const name = row.querySelector('.formats__name')
    const desc = row.querySelector('.formats__desc')
    expect(name.textContent).toBe(kit.formats[i].name.trim())
    expect(desc.textContent).toBe(kit.formats[i].description.trim())
    // name precedes the description in DOM order
    expect(name.compareDocumentPosition(desc) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // the description is not part of the toggle's accessible name
    expect(row.querySelector('.formats__head').contains(desc)).toBe(false)
  })
  expect(el.textContent).not.toMatch(/R\$|\d+\s*reais/i)
})

test('formats: rows with media carry the "ver" cursor hint; others do not', () => {
  const el = mk()
  renderFormats(el, [
    { name: 'stories', description: 'a', media: { src: 'x', alt: 'x', w: 720, h: 1280 } },
    { name: 'live', description: 'b' },
  ], 'valores sob consulta')
  const [withMedia, without] = el.querySelectorAll('.formats__item')
  expect(withMedia.getAttribute('data-cursor')).toBe('ver')
  expect(without.hasAttribute('data-cursor')).toBe(false)
})

test('formats: videos never autoplay; an opened video is handed to playWhenVisible, closing pauses it', () => {
  const el = mk()
  const fmt = { name: 'publi', description: 'd', media: { video: 'v.mp4', poster: { src: 'p', w: 720, h: 1280 }, alt: 'vídeo' } }
  renderFormats(el, [fmt], 'valores sob consulta')
  const video = el.querySelector('video')
  expect(video.hasAttribute('autoplay')).toBe(false)
  expect(video.getAttribute('preload')).toBe('none')
  const pause = vi.spyOn(video, 'pause').mockImplementation(() => {})
  Object.defineProperty(video, 'paused', { configurable: true, get: () => false })
  const btn = el.querySelector('.formats__toggle')
  btn.click()
  // jsdom has no IntersectionObserver: playWhenVisible falls back to controls
  expect(video.controls).toBe(true)
  btn.click()
  expect(pause).toHaveBeenCalled()
})

test('formats: focus ring is not overridden with the orange accent; no text in --accent', () => {
  const src = css('formats')
  expect(src).toContain('.formats__item')
  expect(src).not.toMatch(/outline[^;]*var\(--accent\)/)
  expect(src).not.toMatch(/all:\s*unset/)
  expect(src).not.toMatch(/text-transform:\s*(capitalize|uppercase)/)
})

test('formats: format without media renders without gaps', () => {
  const el = mk()
  renderFormats(el, [{ name: 'Live', description: 'Ao vivo.' }], 'valores sob consulta')
  expect(el.textContent).toContain('Live')
  expect(el.innerHTML).not.toMatch(/undefined|null/)
  expect(el.querySelector('.formats__toggle')).toBeNull()
})

/* ---------- brands & cases ---------- */

const brandRow = (el, name) =>
  [...el.querySelectorAll('[data-brand]')].find((n) => n.getAttribute('data-brand') === name)

test('brands: Bruska shows 33,7 mil views and no % anywhere in brands', () => {
  const el = mk()
  renderBrands(el, kit.brands, kit.cases)
  expect(brandRow(el, 'Bruska').textContent).toContain('33,7 mil')
  expect(el.querySelector('.brands').textContent).not.toContain('%')
})

test('brands: SanarFlix shows 9,6 mil', () => {
  const el = mk()
  renderBrands(el, kit.brands, kit.cases)
  expect(brandRow(el, 'SanarFlix').textContent).toContain('9,6 mil')
})

test('brands: section label and lead case highlight', () => {
  const el = mk()
  renderBrands(el, kit.brands, kit.cases)
  expect(el.textContent).toContain('marcas & cases')
  expect(el.textContent).toContain('Bahia FM — Carnaval de Salvador 2026')
  expect(el.textContent).toContain('9 mi+ pessoas alcançadas')
  expect(el.querySelectorAll('.case__media img, .case__media video').length).toBeGreaterThan(0)
})

test('brands: highlight text is rendered, its ✹ is decorative and spins via CSS', () => {
  const el = mk()
  renderBrands(el, kit.brands, kit.cases)
  const hl = el.querySelector('.case__highlight')
  expect(hl.querySelector('.case__highlight-text').textContent).toBe(kit.cases[0].highlight.trim())
  const glyph = hl.querySelector('.case__glyph')
  expect(glyph.getAttribute('aria-hidden')).toBe('true')
  expect(glyph.classList.contains('spin')).toBe(true)
  expect(el.querySelector('.case__kicker').textContent).toBe('case em destaque')
})

test('brands: case video has no autoplay, loads nothing up front and gets controls without an observer', () => {
  const el = mk()
  renderBrands(el, [], [{
    title: 'case', highlight: '9 mi+',
    media: [{ video: 'loop.mp4', poster: { src: 'poster', w: 720, h: 1280 }, alt: 'vídeo do case' }],
  }])
  const video = el.querySelector('.case__media video')
  expect(video).not.toBeNull()
  expect(video.hasAttribute('autoplay')).toBe(false)
  expect(video.autoplay).toBe(false)
  expect(video.getAttribute('preload')).toBe('none')
  expect(video.controls).toBe(true)
})

test('brands: the real case video does not autoplay either', () => {
  const el = mk()
  renderBrands(el, kit.brands, kit.cases)
  el.querySelectorAll('video').forEach((v) => expect(v.hasAttribute('autoplay')).toBe(false))
})

test('brands: highlight size is capped with clamp(); no accent-coloured text', () => {
  const src = css('brands')
  const rule = src.match(/\.case__highlight\s*\{[^}]*\}/)[0]
  const max = rule.match(/font-size:\s*clamp\([^,]+,[^,]+,\s*([\d.]+)rem\)/)
  expect(max).not.toBeNull()
  expect(Number(max[1])).toBeLessThanOrEqual(10)
  // hovered wordmarks are text: --accent-ink, never the decorative --accent
  expect(src).not.toMatch(/\.brands__item:hover[^}]*var\(--accent\)/)
})

test('brands: no logo → wordmark, no views → no number, no "undefined"', () => {
  const el = mk()
  renderBrands(el, [{ name: 'Marca Nova' }], [])
  const row = brandRow(el, 'Marca Nova')
  expect(row.textContent).toContain('Marca Nova')
  expect(row.querySelector('img')).toBeNull()
  expect(el.innerHTML).not.toMatch(/undefined|null|NaN/)
  expect(el.textContent).not.toContain('visualizações')
})

test('brands: logo is used when present', () => {
  const el = mk()
  renderBrands(el, [{ name: 'Bruska', views: 33700, logo: { src: 'logo-bruska', alt: 'Bruska', w: 800, h: 300 } }], [])
  const img = brandRow(el, 'Bruska').querySelector('img')
  expect(img).not.toBeNull()
  expect(img.getAttribute('src')).toMatch(/^\/mediakit\/media\/logo-bruska-/)
})

test('brands: logo file → <img> from public/ in place of the wordmark, views kept, no %', () => {
  const el = mk()
  renderBrands(el, [
    { name: 'Bruska', views: 33700, logo: { file: 'logos/bruska.svg', w: 240, h: 80 } },
    { name: 'Crimports', views: 19500, logo: { file: 'logos/crimports.png', w: 600, h: 200 } },
    { name: 'Marca Nova', views: 1200 },
  ], [])
  const row = brandRow(el, 'Bruska')
  const img = row.querySelector('img')
  expect(img).not.toBeNull()
  expect(img.getAttribute('src')).toBe('/mediakit/logos/bruska.svg')
  expect(img.getAttribute('alt')).toBe('Bruska')
  expect(img.getAttribute('width')).toBe('240')
  expect(img.getAttribute('height')).toBe('80')
  expect(img.getAttribute('loading')).toBe('lazy')
  expect(img.getAttribute('decoding')).toBe('async')
  expect(row.querySelector('.brands__mark').textContent).toBe('') // no text wordmark
  expect(row.querySelector('.brands__mark').classList.contains('display')).toBe(false)
  expect(row.textContent).toContain('33,7 mil visualizações')
  expect(brandRow(el, 'Crimports').querySelector('img').getAttribute('src')).toBe('/mediakit/logos/crimports.png')
  // fallback still renders a text wordmark
  const plain = brandRow(el, 'Marca Nova')
  expect(plain.querySelector('img')).toBeNull()
  expect(plain.querySelector('.brands__mark').textContent).toBe('Marca Nova')
  expect(el.querySelector('.brands').textContent).not.toContain('%')
  expect(el.querySelectorAll('.brands__track > li').length).toBe(3)
})

test('brands: logos share one clamped height, render in ink and reveal colour on fine-pointer hover', () => {
  const src = css('brands')
  expect(src).toMatch(/--logo-h:\s*clamp\(2\.6rem,\s*1\.6rem \+ 3\.5vw,\s*5\.5rem\)/)
  expect(src).toMatch(/\.brands__mark--logo img\s*{[^}]*filter:\s*grayscale\(1\)/)
  expect(src).toMatch(/@media \(hover: hover\) and \(pointer: fine\)\s*{\s*\.brands__item:hover \.brands__mark--logo img/)
})

test('animateBrands: logo clones are decorative (empty alt), originals keep the brand name', () => {
  const b = mk()
  renderBrands(b, [
    { name: 'Bruska', views: 33700, logo: { file: 'logos/bruska.svg', w: 240, h: 80 } },
    { name: 'SanarFlix', views: 9600, logo: { file: 'logos/sanarflix.svg', w: 300, h: 80 } },
  ], [])
  animateBrands(b)
  expect(b.querySelectorAll('[data-brand] img[alt="Bruska"]').length).toBe(1)
  b.querySelectorAll('[data-clone] img').forEach((img) => expect(img.getAttribute('alt')).toBe(''))
})

/* ---------- audience ---------- */

test('audience null: section and nav link removed', () => {
  const nav = document.createElement('a')
  nav.setAttribute('data-nav', 'publico')
  document.body.append(nav)
  const el = mk()
  renderAudience(el, null)
  expect(el.isConnected).toBe(false)
  expect(document.querySelector('[data-nav="publico"]')).toBeNull()
})

test('audience: real content.json value is handled', () => {
  const el = mk()
  renderAudience(el, kit.audience)
  if (kit.audience === null) expect(el.isConnected).toBe(false)
  else expect(el.textContent).toContain('%')
})

test('audience data: bold bars with pt-BR percentages', () => {
  const el = mk()
  renderAudience(el, {
    age: [{ label: '18–24', share: 0.412 }, { label: '25–34', share: 0.33 }],
    gender: [{ label: 'mulheres', share: 0.68 }, { label: 'homens', share: 0.32 }],
    cities: [{ label: 'Salvador', share: 0.457 }],
  })
  expect(el.isConnected).toBe(true)
  expect(el.textContent).toContain('41,2%')
  expect(el.textContent).toContain('68%')
  expect(el.textContent).toContain('Salvador')
  const bars = el.querySelectorAll('.audience__bar')
  expect(bars.length).toBe(5)
  expect(bars[0].style.getPropertyValue('--share')).toBe('0.412')
  expect(el.innerHTML).not.toMatch(/undefined|null|NaN/)
})

/* ---------- motion layer ---------- */

test('animateFormats keeps every row visible and toggles still work', () => {
  const f = mk()
  renderFormats(f, kit.formats, kit.formatsNote)
  animateFormats(f)
  expect(f.textContent).toContain('valores sob consulta')
  expect(f.querySelectorAll('.formats__item').length).toBe(kit.formats.length)
  const btn = f.querySelectorAll('.formats__toggle')[1]
  btn.click()
  expect(btn.getAttribute('aria-expanded')).toBe('true')
})

test('animateBrands: ticker-driven marquee (no repeating tween), decorative clones, CSS spin', () => {
  const to = vi.spyOn(gsap, 'to')
  const tick = vi.spyOn(gsap.ticker, 'add')
  const b = mk()
  renderBrands(b, kit.brands, kit.cases)
  animateBrands(b)
  expect(b.querySelector('.brands').classList.contains('brands--marquee')).toBe(true)
  expect(tick).toHaveBeenCalled()
  // a repeat:-1 tween froze at time 0 when reversed by scrolling up
  for (const [, vars] of to.mock.calls) expect(vars?.repeat).not.toBe(-1)
  expect(b.querySelectorAll('[data-brand]').length).toBe(kit.brands.length)
  b.querySelectorAll('[data-clone]').forEach((c) => {
    expect(c.getAttribute('aria-hidden')).toBe('true')
    expect(c.hasAttribute('data-brand')).toBe(false)
  })
  expect(b.querySelector('.brands').textContent).not.toContain('%')
  expect(b.querySelector('.case__glyph').classList.contains('spin')).toBe(true)
})

// @vitest-environment jsdom
import { test, expect, vi, beforeEach } from 'vitest'
import content from '../src/content.json'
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

test('animate* run without throwing and keep content', () => {
  const f = mk()
  renderFormats(f, kit.formats, kit.formatsNote)
  const b = mk()
  renderBrands(b, kit.brands, kit.cases)
  expect(() => animateFormats(f)).not.toThrow()
  expect(() => animateBrands(b)).not.toThrow()
  expect(f.textContent).toContain('valores sob consulta')
  expect(b.querySelectorAll('[data-brand]').length).toBe(kit.brands.length)
  expect(b.querySelector('.brands').textContent).not.toContain('%')
})

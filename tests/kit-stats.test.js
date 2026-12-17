// @vitest-environment jsdom
import { test, expect, vi, beforeAll } from 'vitest'
import content from '../src/content.json'
import { renderStats, animateStats } from '../src/components/stats.js'
import { renderReels, animateReels } from '../src/components/reels.js'
import { safeInit } from '../src/lib/motion.js'

beforeAll(() => vi.stubEnv('BASE_URL', '/mediakit/'))

const stats = () => {
  const el = document.createElement('section')
  renderStats(el, content.kit.stats)
  return el
}
const reels = () => {
  const el = document.createElement('section')
  renderReels(el, content.kit.reels)
  return el
}

test('exports animate functions', () => {
  expect(typeof animateStats).toBe('function')
  expect(typeof animateReels).toBe('function')
})

test('headline formatted pt-BR', () => {
  const el = stats()
  const head = el.querySelector('[data-group="headline"]')
  expect(head.textContent).toContain('11,7%')
  expect(head.textContent).toContain('5,2%')
  expect(head.textContent).toContain('155 mil')
  expect(el.textContent).toContain('de engajamento sobre visualizações')
})

test('section label and stamp', () => {
  const el = stats()
  expect(el.textContent).toContain('números')
  expect(el.textContent).toContain('dados de dez/2026')
})

test('growth row labelled since set/2026', () => {
  const el = stats()
  const growth = el.querySelector('[data-group="growth"]')
  expect(growth.textContent).toContain('desde set/2026')
  expect(growth.textContent).toContain('+31%')
  expect(growth.textContent).toContain('+58%')
  expect(growth.textContent).toContain('+62%')
})

test('supporting row', () => {
  const el = stats()
  const sup = el.querySelector('[data-group="supporting"]')
  for (const s of ['6.402', '360 mil', '1,35 mi', '64,7%']) expect(sup.textContent).toContain(s)
})

test('final values without animation, data attributes set', () => {
  const el = stats()
  const nums = el.querySelectorAll('[data-value]')
  expect(nums.length).toBe(3 + 4 + 3)
  nums.forEach((n) => {
    expect(n.textContent.trim()).not.toBe('0')
    expect(Number.isFinite(Number(n.dataset.value))).toBe(true)
    expect(['integer', 'compact', 'percent', 'growth']).toContain(n.dataset.kind)
  })
  expect(el.innerHTML).not.toMatch(/undefined|null|NaN|opacity:\s*0/)
})

test('never shows 11,8% and no prices', () => {
  const html = stats().innerHTML + reels().innerHTML
  expect(html).not.toContain('11,8%')
  expect(html).not.toMatch(/R\$/)
})

test('reels views + engagement', () => {
  const el = reels()
  const cards = [...el.querySelectorAll('[data-reel]')]
  expect(cards.length).toBe(content.kit.reels.length)
  const dz = cards.find((c) => c.textContent.includes('2ZDinizz'))
  expect(dz.textContent).toContain('317 mil visualizações')
  expect(dz.textContent).toContain('24% engajamento')
  const fotos = cards.find((c) => c.textContent.includes('Fotos em show'))
  expect(fotos.textContent).toContain('610 mil')
})

test('reels media is vertical video with base path and argument line', () => {
  const el = reels()
  expect(el.textContent).toContain('destaques')
  expect(el.textContent).toContain('reels são o motor: alcance majoritariamente fora da base e a maior fatia das interações')
  const src = el.querySelector('video source')
  expect(src.getAttribute('src')).toMatch(/^\/mediakit\/media\//)
  expect(el.innerHTML).not.toMatch(/undefined|null|opacity:\s*0/)
})

test('reduced motion keeps final values and video posters', () => {
  const orig = window.matchMedia
  window.matchMedia = () => ({ matches: true })
  try {
    const el = stats(); const before = el.innerHTML
    safeInit('stats', () => animateStats(el))
    expect(el.innerHTML).toBe(before)
    const r = reels()
    safeInit('reels', () => animateReels(r))
    expect(r.querySelector('video').hasAttribute('autoplay')).toBe(false)
  } finally { window.matchMedia = orig }
})

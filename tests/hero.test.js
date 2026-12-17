// @vitest-environment jsdom
import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderHero, renderIntro } from '../src/components/hero.js'

// Inline fixture matching the plan's portfolio.hero / kit.hero shape
// (keeps this test independent of src/content.json).
const img = (src, alt) => ({ src, alt, w: 1600, h: 2000 })
const content = {
  portfolio: {
    hero: {
      title: 'Hanna Andraus',
      roles: 'fotógrafa + storymaker',
      line: 'cobertura de shows e eventos',
      base: '',
      strip: [img('show-01', 'Artista no palco'), img('evento-01', 'Público em festival'), img('editorial-01', 'Retrato editorial')],
    },
  },
  kit: {
    hero: {
      title: 'Hanna Andraus',
      roles: 'creator · música, lifestyle & fotografia',
      images: [img('lifestyle-01', 'Hanna sorrindo'), img('retrato-hanna', 'Retrato de Hanna')],
    },
  },
}
const mk = () => document.createElement('section')

test('portfolio hero', () => {
  const el = mk(); renderHero(el, content.portfolio.hero, { variant: 'portfolio' })
  expect(el.querySelector('h1').textContent).toBe('Hanna Andraus')
  expect(el.textContent).toContain('fotógrafa + storymaker')
  expect(el.querySelector('img').loading).toBe('eager')
})
test('empty base renders nothing', () => {
  const el = mk(); renderHero(el, { ...content.portfolio.hero, base: '' }, { variant: 'portfolio' })
  expect(el.innerHTML).not.toMatch(/undefined|null/); expect(el.querySelector('[data-base]')).toBeNull()
})
test('content visible without animation', () => {
  const el = mk(); renderHero(el, content.portfolio.hero, { variant: 'portfolio' })
  expect(el.innerHTML).not.toMatch(/opacity:\s*0|visibility:\s*hidden/)
})

// Extra coverage beyond the plan
test('name is announced once: h1 aria-label, letters hidden', () => {
  const el = mk(); renderHero(el, content.portfolio.hero, { variant: 'portfolio' })
  const h1 = el.querySelector('h1')
  expect(h1.getAttribute('aria-label')).toBe('Hanna Andraus')
  expect(h1.querySelectorAll('[aria-hidden="true"] .hero__char').length).toBe('HannaAndraus'.length)
  expect(el.querySelectorAll('h1').length).toBe(1)
})
test('non-empty base renders in [data-base]', () => {
  const el = mk(); renderHero(el, { ...content.portfolio.hero, base: 'São Paulo' }, { variant: 'portfolio' })
  expect(el.querySelector('[data-base]').textContent).toContain('São Paulo')
})
test('kit variant uses images and its roles line, no line/base', () => {
  const el = mk(); renderHero(el, content.kit.hero, { variant: 'kit' })
  expect(el.classList.contains('hero--kit')).toBe(true)
  expect(el.textContent).toContain('creator · música, lifestyle & fotografia')
  expect(el.querySelector('img').loading).toBe('eager')
  expect(el.querySelector('[data-base]')).toBeNull()
  expect(el.innerHTML).not.toMatch(/undefined|null/)
})
test('missing strip renders without strip', () => {
  const el = mk(); renderHero(el, { title: 'Hanna Andraus', roles: 'x' }, { variant: 'portfolio' })
  expect(el.querySelector('img')).toBeNull()
  expect(el.innerHTML).not.toMatch(/undefined|null/)
})

// Refine pass

test('idle ✹ spins via the shared CSS .spin class, not gsap repeat:-1', () => {
  const el = mk(); renderHero(el, content.portfolio.hero, { variant: 'portfolio' })
  const glyph = el.querySelector('.hero__glyph')
  expect(glyph.getAttribute('aria-hidden')).toBe('true')
  expect(glyph.querySelector('.spin')).not.toBeNull()
  expect(readFileSync('src/components/hero.js', 'utf8')).not.toMatch(/repeat:\s*-1/)
})
test('name never relies on mix-blend-mode: difference (illegible over light photos)', () => {
  const css = readFileSync('src/styles/hero.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  expect(css).not.toMatch(/mix-blend-mode:\s*difference/)
  expect(css).toMatch(/\.hero__name[^{]*{[^}]*paint-order:\s*stroke fill/)
})
test('kit intro renders text with the ✹ aria-hidden', () => {
  const el = document.createElement('div')
  renderIntro(el, 'Mais do que criar vídeos, pesquiso. ✹')
  const p = el.querySelector('p')
  expect(p.textContent).toContain('Mais do que criar vídeos')
  const star = p.querySelector('[aria-hidden="true"]')
  expect(star.textContent).toBe('✹')
  expect([...p.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('')).not.toContain('✹')
})
test('empty kit intro hides the container', () => {
  const el = document.createElement('div')
  renderIntro(el, '   ')
  expect(el.hidden).toBe(true)
  expect(el.childElementCount).toBe(0)
})

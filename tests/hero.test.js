// @vitest-environment jsdom
import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderHero, renderIntro, toneFromLuma, applyTone, bandLuma, parseTransform, mul, invert } from '../src/components/hero.js'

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
test('name is hollow inside each photo: no blend, solid copy under strip, per-card stroke copies', () => {
  const css = readFileSync('src/styles/hero.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  expect(css).not.toMatch(/mix-blend-mode/)
  expect(css).not.toMatch(/drop-shadow/)
  expect(css).not.toMatch(/hero__name--outline|--band-top/)
  expect(css).toMatch(/\.hero__name\s*{[^}]*color:\s*var\(--fg\)/)
  // Per-card copy: transparent fill + white stroke by default, aligned by --nx/--ny/--nl.
  const ghost = css.match(/\.hero \.hero__ghost\s*{([^}]*)}/)[1]
  expect(ghost).toMatch(/position:\s*absolute/)
  expect(ghost).toMatch(/color:\s*transparent/)
  expect(ghost).toMatch(/-webkit-text-stroke:\s*clamp\([^;]*#fff/)
  expect(ghost).toMatch(/transform:\s*translate\(var\(--nx[^;]*var\(--ny[^;]*var\(--nl/)
  expect(ghost).toMatch(/visibility:\s*hidden/)
  // Light photo -> ink stroke.
  expect(css).toMatch(/\[data-tone='light'\] \.hero__ghost\s*{[^}]*-webkit-text-stroke-color:\s*var\(--fg\)/)
  // Cards clip their copy.
  expect(css).toMatch(/\.hero__item\s*{[^}]*position:\s*relative[^}]*overflow:\s*hidden/)
  // z-order once measured: solid (0) < strip (1); fallback: solid above strip, copies hidden.
  const z = (re) => Number(css.match(re)[1])
  const stripZ = z(/\.hero__strip\s*{[^}]*z-index:\s*(-?\d+)/)
  expect(z(/\.hero--hollow h1\.hero__name\s*{[^}]*z-index:\s*(-?\d+)/)).toBeLessThan(stripZ)
  expect(z(/\.hero__name\s*{[^}]*z-index:\s*(-?\d+)/)).toBeGreaterThan(stripZ)
  expect(css).toMatch(/\.hero--hollow \.hero__ghost\s*{[^}]*visibility:\s*visible/)
  // Print: solid name only.
  expect(css).toMatch(/@media print\s*{[^@]*\.hero__ghost\s*{\s*display:\s*none/)
})
test('every card holds a decorative copy of the name; no global outline copy', () => {
  const el = mk(); renderHero(el, content.portfolio.hero, { variant: 'portfolio' })
  const h1 = el.querySelector('h1')
  expect(h1.textContent).toBe('Hanna Andraus')
  expect(el.querySelector('.hero__name--outline')).toBeNull()
  const cards = el.querySelectorAll('.hero__item')
  expect(cards.length).toBe(3)
  cards.forEach((card, i) => {
    expect(card.dataset.i).toBe(String(i))
    const ghosts = card.querySelectorAll('.hero__ghost')
    expect(ghosts.length).toBe(1)
    const g = ghosts[0]
    expect(g.tagName).not.toBe('H1')
    expect(g.getAttribute('aria-hidden')).toBe('true')
    expect(g.textContent).toBe(h1.textContent)
    expect(g.querySelectorAll('.hero__char').length).toBe(h1.querySelectorAll('.hero__char').length)
  })
  // Copies are direct children of the cards, never of the hero itself.
  expect([...el.children].some((c) => c.classList.contains('hero__ghost'))).toBe(false)
  expect(el.querySelectorAll('h1').length).toBe(1)
  // No layout in jsdom: unmeasured, so the readable solid-only fallback.
  expect(el.classList.contains('hero--hollow')).toBe(false)
})
test('no strip, no copies', () => {
  const el = mk(); renderHero(el, { title: 'Hanna Andraus', roles: 'x' }, { variant: 'portfolio' })
  expect(el.querySelector('.hero__ghost')).toBeNull()
})
test('toneFromLuma: bright photo -> light (ink stroke), dark photo -> dark (white stroke)', () => {
  expect(toneFromLuma(0.9)).toBe('light')
  expect(toneFromLuma(0.56)).toBe('light')
  expect(toneFromLuma(0.55)).toBe('dark')
  expect(toneFromLuma(0.1)).toBe('dark')
})
test('applyTone sets data-tone on the source card and its clones', () => {
  const el = mk(); renderHero(el, content.portfolio.hero, { variant: 'portfolio' })
  const track = el.querySelector('.hero__track')
  const clone = track.children[1].cloneNode(true)
  clone.setAttribute('data-clone', '')
  track.append(clone)
  expect(el.querySelector('[data-tone]')).toBeNull() // default: unmeasured -> white stroke
  expect(applyTone(el, 1, 0.8)).toBe('light')
  expect([...el.querySelectorAll('[data-i="1"]')].map((c) => c.dataset.tone)).toEqual(['light', 'light'])
  expect(el.querySelector('[data-i="0"]').dataset.tone).toBeUndefined()
  applyTone(el, 1, 0.2)
  expect([...el.querySelectorAll('[data-i="1"]')].map((c) => c.dataset.tone)).toEqual(['dark', 'dark'])
})
test('bandLuma weights the rows the name crosses', () => {
  const rows = [1, 1, 0, 0]
  expect(bandLuma(rows)).toBeCloseTo(0.5)
  expect(bandLuma(rows, 0, 0.5)).toBeGreaterThan(0.55)
  expect(bandLuma(rows, 0.5, 1)).toBeLessThan(0.55)
})
test('alignment math: copy transform cancels track drift + skew and card rotation', () => {
  const close = (a, b) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6))
  close(parseTransform('translate(-12.5px, 0px) skew(3deg, 0deg)'), [1, 0, Math.tan((3 * Math.PI) / 180), 1, -12.5, 0])
  close(parseTransform('translate(6%, 0%) translate3d(4px, 0px, 0px)', 200, 100), [1, 0, 0, 1, 16, 0])
  close(parseTransform(''), [1, 0, 0, 1, 0, 0])
  // card on screen = view * card; copy C = inv(card) * inv(view) * T(h) => view * card * C = T(h)
  const view = parseTransform('translate(-300px, 0px) skew(5deg, 0deg)')
  const card = mul([1, 0, 0, 1, 420, 30], parseTransform('rotate(-2deg)'))
  const c = mul(invert(card), mul(invert(view), [1, 0, 0, 1, 40, -12]))
  close(mul(view, mul(card, c)), [1, 0, 0, 1, 40, -12])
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

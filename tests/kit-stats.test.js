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

test('stats: h2 heading, sr-only final values, animated numbers aria-hidden', () => {
  const el = stats()
  const h2 = el.querySelector('h2')
  expect(h2.textContent).toBe('números')
  expect(el.getAttribute('aria-labelledby')).toBe(h2.id)
  const nums = [...el.querySelectorAll('[data-value]')]
  expect(nums.length).toBeGreaterThan(0)
  for (const n of nums) {
    expect(n.getAttribute('aria-hidden')).toBe('true')
    const sr = n.nextElementSibling
    expect(sr.classList.contains('sr-only')).toBe(true)
    expect(sr.textContent).toBe(n.textContent)
    expect(sr.hasAttribute('aria-hidden')).toBe(false)
  }
})

test('stats: groups below the fold reset to 0, beforeprint restores finals, sr-only never changes', () => {
  const el = stats()
  document.body.append(el)
  const finals = [...el.querySelectorAll('.sr-only')].map((n) => n.textContent)
  // jsdom: every rect is 0,0 — force "below the fold" for this test.
  const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 5000, bottom: 5100, left: 0, right: 0, width: 0, height: 100 })
  try {
    animateStats(el)
    const nums = [...el.querySelectorAll('[data-value]')]
    expect(nums.every((n) => /^\+?0(%|,0%)?$/.test(n.textContent.trim()))).toBe(true)
    expect([...el.querySelectorAll('.sr-only')].map((n) => n.textContent)).toEqual(finals)
    window.dispatchEvent(new Event('beforeprint'))
    nums.forEach((n, i) => expect(n.textContent).toBe(finals[i]))
  } finally {
    spy.mockRestore()
    el.remove()
  }
})

test('stats: section already in view at load keeps final values', () => {
  const el = stats()
  document.body.append(el)
  const before = [...el.querySelectorAll('[data-value]')].map((n) => n.textContent)
  const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 10, bottom: 400, left: 0, right: 0, width: 0, height: 390 })
  try {
    animateStats(el)
    expect([...el.querySelectorAll('[data-value]')].map((n) => n.textContent)).toEqual(before)
  } finally {
    spy.mockRestore()
    el.remove()
  }
})

test('stats: #numeros anchor keeps final values even below the fold', () => {
  const el = stats()
  el.id = 'numeros'
  document.body.append(el)
  const before = [...el.querySelectorAll('[data-value]')].map((n) => n.textContent)
  const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 5000, bottom: 5100, left: 0, right: 0, width: 0, height: 100 })
  location.hash = '#numeros'
  try {
    animateStats(el)
    expect([...el.querySelectorAll('[data-value]')].map((n) => n.textContent)).toEqual(before)
  } finally {
    location.hash = ''
    spy.mockRestore()
    el.remove()
  }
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
  expect(dz.textContent).toContain('24% de engajamento')
  const fotos = cards.find((c) => c.textContent.includes('Fotos em show'))
  expect(fotos.textContent).toContain('610 mil')
})

test('reels: h2 title, subline once, label, cursor hint', () => {
  const el = reels()
  expect(el.querySelector('.section__label').textContent).toBe('destaques')
  const h2 = el.querySelector('h2')
  expect(h2.textContent).toBe('os que mais viajaram')
  expect(el.getAttribute('aria-labelledby')).toBe(h2.id)
  const sub = 'a maior parte de quem assiste ainda não me segue — reels são o motor de alcance e de interação.'
  expect(el.textContent.split(sub).length - 1).toBe(1)
  expect(el.textContent).not.toContain('reels são o motor: alcance')
  const cards = [...el.querySelectorAll('[data-reel]')]
  const withVideo = cards.filter((c) => c.querySelector('video'))
  expect(withVideo.length).toBeGreaterThan(0)
  withVideo.forEach((c) => expect(c.dataset.cursor).toBe('play'))
  cards.filter((c) => !c.querySelector('video')).forEach((c) => expect(c.dataset.cursor).toBeUndefined())
})

test('reels media is vertical video with base path, no autoplay, lazy poster', () => {
  const el = reels()
  const src = el.querySelector('video source')
  expect(src.getAttribute('src')).toMatch(/^\/mediakit\/media\//)
  el.querySelectorAll('video').forEach((v) => {
    expect(v.hasAttribute('autoplay')).toBe(false)
    expect(v.getAttribute('preload')).toBe('none')
    expect(v.dataset.poster).toMatch(/^\/mediakit\/media\//)
  })
  expect(el.innerHTML).not.toMatch(/undefined|null|opacity:\s*0/)
})

test('reels scroller is a focusable labelled region with an aria-hidden swipe hint', () => {
  const orig = window.matchMedia
  // phone width: the row scrolls, so it is a tab stop
  window.matchMedia = () => ({ matches: false, addEventListener() {} })
  let el
  try { el = reels() } finally { window.matchMedia = orig }
  const scroller = el.querySelector('.reels__scroller')
  expect(scroller.getAttribute('role')).toBe('region')
  expect(scroller.getAttribute('aria-label')).toBe('destaques')
  expect(scroller.getAttribute('tabindex')).toBe('0')
  expect(scroller.querySelector('ul[role="list"]')).not.toBeNull()
  // desktop: the grid does not scroll, so no extra tab stop
  window.matchMedia = () => ({ matches: true, addEventListener() {} })
  try { expect(reels().querySelector('.reels__scroller').hasAttribute('tabindex')).toBe(false) } finally { window.matchMedia = orig }
  const hint = el.querySelector('.reels__hint')
  expect(hint.textContent).toContain('arrasta')
  expect(hint.getAttribute('aria-hidden')).toBe('true')
})

test('reels play/pause toggle flips aria-pressed and label, pausing the video', () => {
  const observed = []
  const origIO = window.IntersectionObserver
  window.IntersectionObserver = class { constructor() { observed.push(this) } observe() {} unobserve() {} disconnect() {} }
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
  try {
    const el = reels()
    const btns = [...el.querySelectorAll('button.reels__toggle')]
    expect(btns.length).toBe(el.querySelectorAll('video').length)
    expect(btns.length).toBeGreaterThan(0)
    const b = btns[0]
    expect(b.getAttribute('aria-pressed')).toBe('false')
    expect(b.getAttribute('aria-label')).toBe('pausar vídeo')
    expect(b.getAttribute('type')).toBe('button')
    b.click()
    expect(b.getAttribute('aria-pressed')).toBe('true')
    expect(b.getAttribute('aria-label')).toBe('tocar vídeo')
    expect(pause).toHaveBeenCalled()
    b.click()
    expect(b.getAttribute('aria-pressed')).toBe('false')
    expect(b.getAttribute('aria-label')).toBe('pausar vídeo')
    expect(play).toHaveBeenCalled()
    expect(el.querySelector('video').controls).toBe(false)
  } finally {
    window.IntersectionObserver = origIO
    pause.mockRestore()
    play.mockRestore()
  }
})

test('reels under reduced motion: no autoplay, native controls, no custom toggle', () => {
  const orig = window.matchMedia
  const origIO = window.IntersectionObserver
  window.matchMedia = (q) => ({ matches: q.includes('reduce'), addEventListener() {} })
  window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }
  try {
    const el = reels()
    expect(el.querySelector('.reels__toggle')).toBeNull()
    el.querySelectorAll('video').forEach((v) => {
      expect(v.hasAttribute('autoplay')).toBe(false)
      expect(v.controls).toBe(true)
    })
  } finally {
    window.matchMedia = orig
    window.IntersectionObserver = origIO
  }
})

test('engagement colour uses --accent-ink (text contrast), not --accent', async () => {
  const fs = await import('node:fs')
  const path = await import('node:path')
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/reels.css'), 'utf8')
  expect(css).toMatch(/\.reels__eng strong\s*\{[^}]*var\(--accent-ink\)/)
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

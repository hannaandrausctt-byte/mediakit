// @vitest-environment jsdom
import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderPile, initPile } from '../src/components/pile.js'

const img = (src, alt, extra = {}) => ({ src, alt, w: 1600, h: 2000, ...extra })
const pileImages = [
  img('pile-01', 'Foto um'),
  img('pile-02', 'Foto dois', { camera: 'Shot on iPhone 16 Pro Max' }),
  img('pile-03', 'Foto três'),
  img('pile-04', 'Foto quatro'),
]
const mk = () => {
  const el = document.createElement('section')
  document.body.append(el)
  return el
}
const realMatchMedia = window.matchMedia
// matchMedia stub: `matches(query)` decides per query.
const stubMedia = (matches) => {
  const listeners = []
  window.matchMedia = (query) => ({
    media: query,
    get matches() { return matches(query) },
    addEventListener(_, fn) { listeners.push(fn) },
    removeEventListener() {},
  })
  return listeners
}

beforeEach(() => {
  vi.stubEnv('BASE_URL', '/mediakit/')
})
afterEach(() => {
  vi.unstubAllEnvs()
  window.matchMedia = realMatchMedia
  document.body.replaceChildren()
})

const alts = (el) => [...el.querySelectorAll('img')].map((i) => i.alt)

test('pile renders every image, the label and a shuffle button', () => {
  const el = mk()
  renderPile(el, pileImages)
  expect(alts(el)).toEqual(['Foto um', 'Foto dois', 'Foto três', 'Foto quatro'])
  const h2 = el.querySelector('h2')
  expect(h2.textContent).toBe('brinca aí ✹ mexe nas fotos')
  // the glyph is decorative: hidden from the accessible name, spun by CSS
  const glyph = h2.querySelector('[aria-hidden="true"]')
  expect(glyph.textContent).toBe('✹')
  expect(glyph.classList.contains('spin')).toBe(true)
  expect(el.querySelector('.pile__hint').textContent).toBe('desliza a foto de cima pro lado')
  const btn = el.querySelector('button[data-shuffle]')
  expect(btn).not.toBeNull()
  expect(btn.textContent).toBe('embaralhar ✹')
  expect(btn.querySelector('[aria-hidden="true"]').textContent).toBe('✹')
  expect(el.querySelector('img').getAttribute('src')).toMatch(/^\/mediakit\/media\//)
  expect(el.innerHTML).not.toMatch(/undefined|null/)
})

test('photos carry the drag cursor hint and their aspect ratio', () => {
  const el = mk()
  renderPile(el, pileImages)
  for (const item of el.querySelectorAll('.pile__item')) {
    expect(item.dataset.cursor).toBe('arrasta')
    expect(item.style.getPropertyValue('--ar')).toBe('1.25')
  }
})

test('the shuffle button comes after the stage (below it, never under it)', () => {
  const el = mk()
  renderPile(el, pileImages)
  const stage = el.querySelector('.pile__stage')
  const btn = el.querySelector('button[data-shuffle]')
  expect(stage.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  // CSS: the stage isolates its stacking, the button sits above it, and the
  // stack layout applies on touch OR narrow screens.
  const css = readFileSync(resolve(process.cwd(), 'src/styles/pile.css'), 'utf8')
  expect(css).toMatch(/\.pile__stage\s*\{[^}]*isolation:\s*isolate/)
  expect(css).toMatch(/\.pile__shuffle\s*\{[^}]*z-index:\s*1/)
  expect(css).toContain('@media (pointer: coarse), (max-width: 700px)')
  expect(css).toMatch(/--item-w:\s*min\(70vw,\s*320px\)/)
})

test('scatter positions stay within 0–100% before CSS clamping', () => {
  const el = mk()
  const ten = Array.from({ length: 10 }, (_, i) => img(`pile-${i}`, `Foto ${i}`))
  renderPile(el, ten)
  for (const item of el.querySelectorAll('.pile__item')) {
    const x = parseFloat(item.style.getPropertyValue('--x'))
    const y = parseFloat(item.style.getPropertyValue('--y'))
    expect(x).toBeGreaterThan(0)
    expect(x).toBeLessThan(100)
    expect(y).toBeGreaterThan(0)
    expect(y).toBeLessThan(100)
  }
})

const sameMembers = (a, b) => expect([...a].sort()).toEqual([...b].sort())

test('shuffle button reorders every photo: new order, new top, nothing lost', () => {
  const el = mk()
  renderPile(el, pileImages)
  const btn = el.querySelector('button[data-shuffle]')
  for (let k = 0; k < 25; k++) {
    const before = alts(el)
    btn.click()
    const after = alts(el)
    expect(after).not.toEqual(before)
    expect(after[0]).not.toBe(before[0])
    // every original image still present exactly once
    expect(after).toHaveLength(pileImages.length)
    sameMembers(after, pileImages.map((i) => i.alt))
    expect(new Set(after).size).toBe(after.length)
    // z-order follows the new order
    const z = [...el.querySelectorAll('.pile__item')].map((i) => Number(i.style.zIndex))
    expect(z).toEqual([...z].sort((a, b) => b - a))
  }
  const live = el.querySelector('.pile__live')
  expect(live.getAttribute('aria-live')).toBe('polite')
  expect(live.classList.contains('sr-only')).toBe(true)
  expect(live.textContent.trim()).toBe('fotos embaralhadas')
})

test('shuffle with two photos always swaps them', () => {
  const el = mk()
  renderPile(el, pileImages.slice(0, 2))
  el.querySelector('button[data-shuffle]').click()
  expect(alts(el)).toEqual(['Foto dois', 'Foto um'])
  el.querySelector('button[data-shuffle]').click()
  expect(alts(el)).toEqual(['Foto um', 'Foto dois'])
})

test('top photo is stacked above the others', () => {
  const el = mk()
  renderPile(el, pileImages)
  const z = [...el.querySelectorAll('.pile__item')].map((i) => Number(i.style.zIndex))
  expect(z[0]).toBeGreaterThan(z[1])
  expect(z).toEqual([...z].sort((a, b) => b - a))
})

test('horizontal touch swipe on the stack sends the top photo to the back', () => {
  const el = mk()
  renderPile(el, pileImages)
  const stage = el.querySelector('.pile__stage')
  const fire = (type, x, y) => {
    const e = new Event(type, { bubbles: true })
    Object.assign(e, { pointerType: 'touch', clientX: x, clientY: y, pointerId: 1 })
    stage.dispatchEvent(e)
  }
  fire('pointerdown', 200, 300)
  fire('pointerup', 60, 310)
  expect(alts(el)[3]).toBe('Foto um')
  // A mostly vertical gesture (page scroll) does not shuffle.
  fire('pointerdown', 200, 300)
  fire('pointerup', 190, 100)
  expect(alts(el)[0]).toBe('Foto dois')
})

test('reduced motion: initPile does not throw and leaves all images visible', () => {
  stubMedia(() => true)
  const el = mk()
  renderPile(el, pileImages)
  expect(() => initPile(el)).not.toThrow()
  expect(el.querySelectorAll('img')).toHaveLength(4)
  expect(el.innerHTML).not.toMatch(/opacity:\s*0|visibility:\s*hidden|display:\s*none/)
  // Shuffle still reorders every photo, instantly, without motion.
  const before = alts(el)
  el.querySelector('button[data-shuffle]').click()
  const after = alts(el)
  expect(after).not.toEqual(before)
  expect(after[0]).not.toBe(before[0])
  sameMembers(after, before)
  expect(el.hasAttribute('data-shuffling')).toBe(false)
  expect(el.querySelector('.pile__live').textContent.trim()).toBe('fotos embaralhadas')
  // and again right away (nothing is animating)
  const again = alts(el)
  el.querySelector('button[data-shuffle]').click()
  expect(alts(el)).not.toEqual(again)
})

test('pile with no images renders no stage and no stray text', () => {
  const el = mk()
  renderPile(el, [])
  expect(el.querySelector('img')).toBeNull()
  expect(el.innerHTML).not.toMatch(/undefined|null/)
})

test('with motion: initPile wires physics without hiding anything; shuffle still reorders', () => {
  const el = mk()
  renderPile(el, pileImages)
  expect(() => initPile(el)).not.toThrow()
  expect(el.classList.contains('pile--stack')).toBe(false)
  expect(el.querySelectorAll('img')).toHaveLength(4)
  expect(el.innerHTML).not.toMatch(/opacity:\s*0|visibility:\s*hidden|display:\s*none/)
  const btn = el.querySelector('button[data-shuffle]')
  const before = alts(el)
  btn.click()
  const after = alts(el)
  expect(after).not.toEqual(before)
  sameMembers(after, before)
  // a second click mid-animation is ignored
  expect(el.hasAttribute('data-shuffling')).toBe(true)
  btn.click()
  expect(alts(el)).toEqual(after)
})

test('stack layout: shuffle riffles every photo into a new order', () => {
  stubMedia((q) => q.includes('max-width: 700px'))
  const el = mk()
  renderPile(el, pileImages)
  initPile(el)
  expect(el.classList.contains('pile--stack')).toBe(true)
  const before = alts(el)
  expect(() => el.querySelector('button[data-shuffle]').click()).not.toThrow()
  const after = alts(el)
  expect(after[0]).not.toBe(before[0])
  sameMembers(after, before)
  expect(el.querySelector('.pile__live').textContent.trim()).toBe('fotos embaralhadas')
})

test('narrow or touch screens get the stack layout, live across changes; mouse swipes work there', () => {
  let narrow = true
  const listeners = stubMedia((q) => (q.includes('max-width: 700px') ? narrow : false))
  const el = mk()
  renderPile(el, pileImages)
  initPile(el)
  expect(el.classList.contains('pile--stack')).toBe(true)
  // In the stack a mouse swipe shuffles too (no Draggable there).
  const stage = el.querySelector('.pile__stage')
  const fire = (type, x) => {
    const e = new Event(type, { bubbles: true })
    Object.assign(e, { pointerType: 'mouse', clientX: x, clientY: 300, pointerId: 2 })
    stage.dispatchEvent(e)
  }
  fire('pointerdown', 300)
  fire('pointerup', 120)
  expect(alts(el)[3]).toBe('Foto um')
  // Widening the window switches to the scatter.
  narrow = false
  listeners.forEach((fn) => fn())
  expect(el.classList.contains('pile--stack')).toBe(false)
  narrow = true
  listeners.forEach((fn) => fn())
  expect(el.classList.contains('pile--stack')).toBe(true)
})

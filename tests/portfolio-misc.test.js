// @vitest-environment jsdom
import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import content from '../src/content.json'
import { renderPile, initPile } from '../src/components/pile.js'
import { renderAbout } from '../src/components/about.js'
import { renderContact } from '../src/components/contact.js'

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
  expect(el.textContent).toContain('brinca aí ✹ arrasta as fotos')
  const btn = el.querySelector('button[data-shuffle]')
  expect(btn).not.toBeNull()
  expect(btn.textContent).toContain('embaralhar ✹')
  expect(el.querySelector('img').getAttribute('src')).toMatch(/^\/mediakit\/media\//)
  expect(el.innerHTML).not.toMatch(/undefined|null/)
})

test('shuffle button moves the former first image to last', () => {
  const el = mk()
  renderPile(el, pileImages)
  el.querySelector('button[data-shuffle]').click()
  expect(alts(el)).toEqual(['Foto dois', 'Foto três', 'Foto quatro', 'Foto um'])
  el.querySelector('button[data-shuffle]').click()
  expect(alts(el)).toEqual(['Foto três', 'Foto quatro', 'Foto um', 'Foto dois'])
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
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} })
  const el = mk()
  renderPile(el, pileImages)
  expect(() => initPile(el)).not.toThrow()
  expect(el.querySelectorAll('img')).toHaveLength(4)
  expect(el.innerHTML).not.toMatch(/opacity:\s*0|visibility:\s*hidden|display:\s*none/)
  // Shuffle still works without motion.
  el.querySelector('button[data-shuffle]').click()
  expect(alts(el)[3]).toBe('Foto um')
})

test('pile with no images renders no stage and no stray text', () => {
  const el = mk()
  renderPile(el, [])
  expect(el.querySelector('img')).toBeNull()
  expect(el.innerHTML).not.toMatch(/undefined|null/)
})

test('about renders heading, every paragraph, photo and signature', () => {
  const el = mk()
  const about = content.portfolio.about
  renderAbout(el, about)
  expect(el.querySelector('h2').textContent).toBe('oi, prazer! :)')
  const ps = [...el.querySelectorAll('.about__paragraph')].map((p) => p.textContent)
  expect(ps).toEqual(about.paragraphs)
  expect(el.querySelector('.poster img').alt).toBe(about.photo.alt)
  expect(el.textContent).toContain('hanna andraus')
  expect(el.innerHTML).not.toMatch(/undefined|null/)
})

const noWhatsApp = (el) => {
  expect(el.innerHTML).not.toMatch(/wa\.me|whatsapp/i)
  expect(el.innerHTML).not.toContain('andrauzcreative')
}

test('portfolio contact', () => {
  const el = mk()
  renderContact(el, content.portfolio.contact, { otherPage: { href: '/mediakit/kit/', label: 'mídia kit' } })
  expect(el.querySelector('a[href="mailto:andrauzfoto@gmail.com"]')).not.toBeNull()
  expect(el.querySelector('a[href="mailto:andrauzfoto@gmail.com"]').textContent).toContain('andrauzfoto@gmail.com')
  const ig = el.querySelector('a[href="https://instagram.com/creativeandraus"]')
  expect(ig).not.toBeNull()
  expect(ig.textContent).toBe('@creativeandraus')
  const other = el.querySelector('a[href="/mediakit/kit/"]')
  expect(other).not.toBeNull()
  expect(other.textContent).toContain('mídia kit')
  expect(el.textContent).toContain('vamos criar?')
  noWhatsApp(el)
})

test('kit contact', () => {
  const el = mk()
  renderContact(el, content.kit.contact, { otherPage: { href: '/mediakit/', label: 'portfólio' } })
  expect(el.querySelector('a[href="mailto:hannaandrausctt@gmail.com"]')).not.toBeNull()
  expect(el.querySelector('a[href="https://instagram.com/hannaandraus"]')).not.toBeNull()
  expect(el.querySelector('a[href="https://instagram.com/creativeandraus"]')).not.toBeNull()
  expect(el.querySelector('a[href="/mediakit/"]')).not.toBeNull()
  expect(el.textContent).toContain('bora criar junto?')
  noWhatsApp(el)
})

test('contact without otherPage or instagram renders no empty footer', () => {
  const el = mk()
  renderContact(el, { email: 'a@b.com', cta: '' })
  expect(el.querySelector('a[href="mailto:a@b.com"]')).not.toBeNull()
  expect(el.querySelector('.contact__footer')).toBeNull()
  expect(el.querySelector('.contact__cta')).toBeNull()
  expect(el.innerHTML).not.toMatch(/undefined|null/)
})

test('with motion: initPile wires physics without hiding anything; shuffle still reorders', () => {
  const el = mk()
  renderPile(el, pileImages)
  expect(() => initPile(el)).not.toThrow()
  expect(el.querySelectorAll('img')).toHaveLength(4)
  expect(el.innerHTML).not.toMatch(/opacity:\s*0|visibility:\s*hidden|display:\s*none/)
  el.querySelector('button[data-shuffle]').click()
  expect(alts(el)[3]).toBe('Foto um')
})

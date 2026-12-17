// @vitest-environment jsdom
import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import content from '../src/content.json'
import { renderAbout } from '../src/components/about.js'
import { renderContact } from '../src/components/contact.js'

const img = (src, alt, extra = {}) => ({ src, alt, w: 1600, h: 2000, ...extra })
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

test('about renders heading, every paragraph, three photo collage and signature', () => {
  const el = mk()
  const about = content.portfolio.about
  renderAbout(el, about)
  expect(el.querySelector('h2').textContent).toBe('oi, prazer! :)')
  const ps = [...el.querySelectorAll('.about__paragraph')].map((p) => p.textContent)
  expect(ps).toEqual(about.paragraphs)
  const collage = el.querySelector('.about__collage')
  expect(collage.dataset.count).toBe('3')
  const posters = el.querySelectorAll('.about__collage .poster img')
  expect(posters).toHaveLength(3)
  expect([...posters].map((i) => i.alt)).toEqual(about.photos.map((p) => p.alt))
  for (const i of posters) expect(i.alt.trim()).not.toBe('')
  // The tallest photo (highest h/w ratio) anchors the collage; the other two overlap it.
  const tallest = [...about.photos].sort((a, b) => b.h / b.w - a.h / a.w)[0]
  expect(el.querySelector('.about__photo--anchor img').getAttribute('src')).toContain(tallest.src)
  expect(el.querySelectorAll('.about__photo--a, .about__photo--b')).toHaveLength(2)
  expect(el.textContent).toContain('hanna andraus')
  // Decorative ✹ in the copy is hidden from assistive tech.
  for (const g of el.querySelectorAll('.about__glyph, .about__signature-glyph')) {
    expect(g.getAttribute('aria-hidden')).toBe('true')
  }
  expect(el.innerHTML).not.toMatch(/undefined|null/)
})

test('about falls back to a single poster with one photo or the legacy photo field', () => {
  const one = img('hanna-01', 'Hanna sorri')
  for (const about of [
    { heading: 'oi', paragraphs: ['p'], photos: [one] },
    { heading: 'oi', paragraphs: ['p'], photo: one },
  ]) {
    const el = mk()
    renderAbout(el, about)
    expect(el.querySelector('.about__collage').dataset.count).toBe('1')
    expect(el.querySelectorAll('img')).toHaveLength(1)
    expect(el.querySelector('.about__photo--single img').alt).toBe('Hanna sorri')
    expect(el.innerHTML).not.toMatch(/undefined|null/)
  }
  // No photos at all: text only, no empty collage.
  const el = mk()
  renderAbout(el, { heading: 'oi', paragraphs: ['p'], photos: [] })
  expect(el.querySelector('.about__collage')).toBeNull()
  expect(el.textContent).toContain('hanna andraus')
})

const noWhatsApp = (el) => {
  expect(el.innerHTML).not.toMatch(/wa\.me|whatsapp/i)
  expect(el.innerHTML).not.toContain('andrauzcreative')
}

const mailLink = (el, email) => el.querySelector(`a[href="mailto:${email}"]`)

test('portfolio contact', () => {
  const el = mk()
  renderContact(el, content.portfolio.contact, { otherPage: { href: '/mediakit/kit/', label: 'mídia kit' } })
  const mail = mailLink(el, 'andrauzfoto@gmail.com')
  expect(mail).not.toBeNull()
  expect(mail.textContent).toContain('andrauzfoto@gmail.com')
  expect(mail.getAttribute('data-cursor')).toBe('escrever')
  const ig = el.querySelector('a[href="https://instagram.com/creativeandraus"]')
  expect(ig).not.toBeNull()
  expect(ig.textContent.startsWith('@creativeandraus')).toBe(true)
  const other = el.querySelector('a[href="/mediakit/kit/"]')
  expect(other).not.toBeNull()
  expect(other.textContent).toContain('mídia kit')
  expect(el.querySelector('h2').textContent).toBe('vamos criar?')
  noWhatsApp(el)
})

test('e-mail breaks only right before the "@", which uses the accent-ink span', () => {
  const el = mk()
  renderContact(el, content.portfolio.contact)
  const mail = mailLink(el, 'andrauzfoto@gmail.com')
  const wbrs = mail.querySelectorAll('wbr')
  expect(wbrs).toHaveLength(1)
  expect(wbrs[0].previousSibling.textContent).toBe('andrauzfoto')
  expect(wbrs[0].nextSibling.textContent.startsWith('@gmail.com')).toBe(true)
  expect(mail.querySelector('.contact__mail-at').textContent).toBe('@')
  // Font-fit inputs: whole address + ✹, and the longer half when split.
  expect(mail.style.getPropertyValue('--mail-chars')).toBe('22')
  expect(mail.style.getPropertyValue('--mail-chars-split')).toBe('11')
  // ✹ is decorative and spins via CSS, not GSAP.
  const glyph = mail.querySelector('.contact__glyph')
  expect(glyph.getAttribute('aria-hidden')).toBe('true')
  expect(glyph.classList.contains('spin')).toBe(true)
})

test('instagram links open in a new tab and say so', () => {
  const el = mk()
  renderContact(el, content.kit.contact)
  const igs = el.querySelectorAll('a[href^="https://instagram.com/"]')
  expect(igs.length).toBeGreaterThan(0)
  for (const a of igs) {
    expect(a.target).toBe('_blank')
    expect(a.rel).toContain('noopener')
    expect(a.querySelector('[aria-hidden="true"]').textContent).toBe('↗')
    expect(a.querySelector('.sr-only').textContent).toBe(' (abre em nova aba)')
  }
})

test('kit contact', () => {
  const el = mk()
  renderContact(el, content.kit.contact, { otherPage: { href: '/mediakit/', label: 'portfólio' } })
  const mail = mailLink(el, 'hannaandrausctt@gmail.com')
  expect(mail).not.toBeNull()
  expect(mail.textContent).toContain('hannaandrausctt@gmail.com')
  expect(mail.querySelectorAll('wbr')).toHaveLength(1)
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
  // Without a CTA the label is the section heading.
  expect(el.querySelector('h2').textContent).toBe('contato')
  expect(el.innerHTML).not.toMatch(/undefined|null/)
})

// Hero: giant name (Josué) with a strip of photos drifting behind it (ViV),
// roles line and a playful ✹ (Jorge Riera).
// renderHero() writes final, fully visible DOM. animateHero() only adds motion;
// every hidden start state lives inside gsap.from() calls below.
import { imageEl } from '../lib/media.js'
import { gsap, ScrollTrigger } from '../lib/motion.js'
import '../styles/hero.css'

const SIZES = {
  portfolio: '(max-width: 700px) 34vw, 18vw',
  kit: '(max-width: 700px) 46vw, 26vw',
}

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const filled = (v) => typeof v === 'string' && v.trim() !== ''

function nameEl(title) {
  const h1 = node('h1', 'hero__name display')
  // Screen readers get the name once, from aria-label; the per-letter spans
  // (needed for the rise-in) are hidden from the accessibility tree.
  h1.setAttribute('aria-label', title)
  title.trim().split(/\s+/).forEach((word, i) => {
    if (i > 0) h1.append(' ')
    const w = node('span', 'hero__word')
    w.setAttribute('aria-hidden', 'true')
    for (const ch of word) w.append(node('span', 'hero__char', ch))
    h1.append(w)
  })
  return h1
}

function stripEl(images, variant) {
  const strip = node('div', 'hero__strip')
  const track = node('ul', 'hero__track')
  track.setAttribute('role', 'list')
  images.forEach((ref, i) => {
    const li = node('li', 'hero__item')
    li.append(imageEl(ref, { sizes: SIZES[variant], eager: i === 0 }))
    track.append(li)
  })
  strip.append(track)
  return strip
}

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{title:string, roles:string, line?:string, base?:string, strip?:object[], images?:object[]}} hero
 * @param {{variant?: 'portfolio' | 'kit'}} [opts]
 */
export function renderHero(el, hero, { variant = 'portfolio' } = {}) {
  el.classList.add('hero', `hero--${variant}`)
  el.replaceChildren()

  const images = (variant === 'kit' ? hero.images ?? hero.strip : hero.strip ?? hero.images) ?? []

  el.append(nameEl(hero.title ?? ''))

  const meta = node('div', 'hero__meta')
  if (filled(hero.roles)) {
    const roles = node('p', 'hero__roles display', `${hero.roles.trim()} `)
    const glyph = node('span', 'hero__glyph')
    glyph.setAttribute('aria-hidden', 'true')
    glyph.setAttribute('data-cursor', 'gira')
    glyph.append(node('span', 'hero__glyph-spin spin', '✹'))
    roles.append(glyph)
    meta.append(roles)
  }
  const aside = node('div', 'hero__aside')
  if (filled(hero.line)) aside.append(node('p', 'hero__line', hero.line.trim()))
  if (filled(hero.base)) {
    const base = node('p', 'hero__base', hero.base.trim())
    base.setAttribute('data-base', '')
    aside.append(base)
  }
  if (aside.childElementCount) meta.append(aside)
  if (meta.childElementCount) el.append(meta)

  if (images.length) el.append(stripEl(images, variant))
}

/**
 * Kit intro paragraph (kit.intro) rendered right under the kit hero.
 * Decorative ✹ glyphs are hidden from assistive tech.
 * @param {HTMLElement} el container (its content is replaced)
 * @param {string} text
 */
export function renderIntro(el, text) {
  el.classList.add('hero-intro')
  el.replaceChildren()
  if (!filled(text)) {
    el.hidden = true
    return
  }
  el.hidden = false
  const p = node('p', 'hero-intro__text')
  text.trim().split(/(✹)/).forEach((part) => {
    if (part === '✹') {
      const g = node('span', 'hero-intro__glyph', '✹')
      g.setAttribute('aria-hidden', 'true')
      p.append(g)
    } else if (part) p.append(part)
  })
  el.append(p)
}

/* ---------- motion ---------- */

const BASE_SPEED = 42 // px/s idle drift
const MAX_BOOST = 1400 // px/s extra while scrolling fast
const MAX_SKEW = 7 // deg

function loopStrip(el) {
  const strip = el.querySelector('.hero__strip')
  const track = strip?.querySelector('.hero__track')
  const originals = track ? [...track.children] : []
  if (!originals.length) return

  let period = 0
  let offset = 0
  let dir = 1 // 1 = drifting left, -1 = right
  let boost = 0
  let active = true
  let lastWidth = -1

  // Clone the set until the track covers the viewport plus one period, so
  // wrapping the offset by `period` is seamless. Clones are decorative.
  const build = () => {
    const width = strip.clientWidth
    if (width === lastWidth) return
    lastWidth = width
    track.querySelectorAll('[data-clone]').forEach((c) => c.remove())
    const cloneSet = () =>
      originals.forEach((li) => {
        const c = li.cloneNode(true)
        c.setAttribute('data-clone', '')
        c.setAttribute('aria-hidden', 'true')
        c.querySelectorAll('img').forEach((img) => {
          img.alt = ''
          img.setAttribute('loading', 'lazy')
          img.removeAttribute('fetchpriority')
        })
        track.append(c)
      })
    cloneSet()
    const firstClone = track.querySelector('[data-clone]')
    period = firstClone.offsetLeft - originals[0].offsetLeft
    if (period <= 0) return
    const sets = Math.ceil(width / period) + 1
    for (let i = 1; i < sets; i++) cloneSet()
    offset %= period
  }
  build()

  const setX = gsap.quickSetter(track, 'x', 'px')
  const skewTo = gsap.quickTo(track, 'skewX', { duration: 0.6, ease: 'power3.out' })

  gsap.ticker.add((time, deltaTime) => {
    if (!active || period <= 0) return
    const dt = Math.min(deltaTime, 64) / 1000
    boost *= Math.pow(0.04, dt) // decays to ~4% per second
    offset = (((offset + dir * (BASE_SPEED + boost) * dt) % period) + period) % period
    setX(-offset)
  })

  ScrollTrigger.create({
    trigger: el,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => { active = self.isActive },
    onUpdate: (self) => {
      const v = self.getVelocity()
      if (!v) return
      dir = v > 0 ? 1 : -1
      boost = Math.min(MAX_BOOST, Math.max(boost, Math.abs(v) * 0.5))
      skewTo(gsap.utils.clamp(-MAX_SKEW, MAX_SKEW, -v / 280))
    },
  })
  ScrollTrigger.addEventListener('scrollEnd', () => skewTo(0))

  let resizeTimer
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(build, 200)
  })
}

function playfulGlyph(el) {
  const glyph = el.querySelector('.hero__glyph')
  const spinner = glyph?.querySelector('.hero__glyph-spin')
  if (!spinner) return

  // Idle spin is the CSS `.spin` animation (contract 3). Tap / click: a burst
  // of spin that eases back to idle speed, by tweening the CSS animation's
  // playbackRate (Web Animations); skipped where getAnimations is missing.
  const spinAnim = () => spinner.getAnimations?.().find((a) => a.animationName === 'spin')
  glyph.addEventListener('pointerdown', () => {
    const anim = spinAnim()
    if (!anim) return
    gsap.fromTo(anim, { playbackRate: 22 }, { playbackRate: 1, duration: 2.2, ease: 'power3.out', overwrite: true })
  })

  // Fine pointers: the glyph leans and drifts towards the cursor.
  if (!window.matchMedia?.('(pointer: fine)').matches) return
  const x = gsap.quickTo(glyph, 'x', { duration: 0.7, ease: 'power3.out' })
  const y = gsap.quickTo(glyph, 'y', { duration: 0.7, ease: 'power3.out' })
  const tilt = gsap.quickTo(glyph, 'rotation', { duration: 0.9, ease: 'power3.out' })
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    const r = glyph.getBoundingClientRect()
    const dx = e.clientX - (r.left + r.width / 2)
    const dy = e.clientY - (r.top + r.height / 2)
    const dist = Math.hypot(dx, dy) || 1
    const pull = Math.min(1, dist / 600) * r.width * 0.22
    x((dx / dist) * pull)
    y((dy / dist) * pull)
    tilt(gsap.utils.clamp(-35, 35, dx / 18))
  }, { passive: true })
}

/** Adds motion to a rendered hero. Call through safeInit. @param {HTMLElement} el */
export function animateHero(el) {
  const words = el.querySelectorAll('.hero__word')
  const chars = el.querySelectorAll('.hero__char')
  const strip = el.querySelector('.hero__strip')
  const meta = el.querySelectorAll('.hero__roles, .hero__aside > *')

  // Letters rise from behind a clip line (Josué). The clip only exists for the
  // duration of the intro and is removed afterwards.
  gsap.set(words, { clipPath: 'inset(-0.4em -0.3em 0 -0.3em)' })
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
  tl.from(chars, { yPercent: 115, rotation: 7, duration: 1.3, stagger: 0.045 }, 0.1)
  if (strip) tl.from(strip, { opacity: 0, xPercent: 6, duration: 1.6, ease: 'power3.out' }, 0)
  if (meta.length) tl.from(meta, { y: 28, opacity: 0, duration: 1, stagger: 0.08 }, 0.55)
  tl.eventCallback('onComplete', () => gsap.set(words, { clearProps: 'clipPath' }))

  loopStrip(el)
  playfulGlyph(el)
}

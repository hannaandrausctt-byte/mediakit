// "marcas & cases": a row of brand logos (text wordmark when none) with views
// only — never an engagement % for brand reels — then the case card(s), lead
// case Bahia FM with its highlight set big.
// renderBrands() writes a static, fully visible row; animateBrands() turns it
// into a drifting marquee (clones are decorative) and adds reveals. Case
// videos never autoplay: they play while visible (playWhenVisible).
import { formatCompact } from '../lib/format.js'
import { imageEl, videoEl, playWhenVisible } from '../lib/media.js'
import { gsap, ScrollTrigger } from '../lib/motion.js'
import '../styles/brands.css'

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const filled = (v) => typeof v === 'string' && v.trim() !== ''
const isNum = (v) => typeof v === 'number' && Number.isFinite(v)

// Logo file under public/ (e.g. "logos/bruska.svg"), resolved against BASE_URL
// at call time (tests stub it). Each path segment is URL-encoded.
const publicUrl = (file) =>
  `${import.meta.env.BASE_URL}${file.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')}`

// Plain <img> for a brand logo file; CSS renders it in page ink and reveals
// its own colours on hover (fine pointers).
function logoImg(logo, name) {
  const img = document.createElement('img')
  img.className = 'brands__logo'
  img.src = publicUrl(logo.file)
  img.alt = name
  if (isNum(logo.w) && isNum(logo.h)) {
    img.setAttribute('width', String(logo.w))
    img.setAttribute('height', String(logo.h))
  }
  img.setAttribute('loading', 'lazy')
  img.setAttribute('decoding', 'async')
  img.setAttribute('data-kind', /\.svg$/i.test(logo.file) ? 'svg' : 'raster')
  return img
}

function brandEl(brand) {
  const name = brand.name.trim()
  const li = node('li', 'brands__item')
  li.setAttribute('data-brand', name)
  const mark = node('span', 'brands__mark')
  const logo = brand.logo && typeof brand.logo === 'object' ? brand.logo : null
  if (logo && filled(logo.file)) {
    mark.classList.add('brands__mark--logo')
    mark.append(logoImg(logo, name))
  } else if (logo && filled(logo.src)) {
    // legacy: optimised derivative set in public/media/
    mark.classList.add('brands__mark--logo')
    mark.append(imageEl({ ...logo, alt: logo.alt || name }, { sizes: '(max-width: 700px) 50vw, 22vw' }))
  } else {
    mark.classList.add('display')
    mark.textContent = name
  }
  li.append(mark)
  if (isNum(brand.views)) li.append(node('span', 'brands__views', `${formatCompact(brand.views)} visualizações`))
  return li
}

const orientation = (ref) => {
  const box = 'video' in ref ? ref.poster ?? {} : ref
  return box.w && box.h && box.w > box.h ? 'landscape' : 'portrait'
}

// Cleanups of the case videos' visibility observers (re-render safe).
let stopVideos = []

function caseEl(c, i) {
  const article = node('article', 'case')
  const head = node('header', 'case__head')
  head.append(node('p', 'case__kicker', i === 0 ? 'case em destaque' : `case ${String(i + 1).padStart(2, '0')}`))
  if (filled(c.title)) head.append(node('h3', 'case__title', c.title.trim()))
  article.append(head)

  if (filled(c.highlight)) {
    const hl = node('p', 'case__highlight display')
    hl.append(node('span', 'case__highlight-text', c.highlight.trim()))
    const glyph = node('span', 'case__glyph spin', '✹')
    glyph.setAttribute('aria-hidden', 'true')
    hl.append(' ', glyph)
    article.append(hl)
  }
  if (filled(c.body)) article.append(node('p', 'case__body', c.body.trim()))

  const media = (c.media ?? []).filter((m) => m && typeof m === 'object')
  if (media.length) {
    const grid = node('ul', 'case__media')
    grid.setAttribute('role', 'list')
    media.forEach((ref) => {
      const li = node('li', `case__item case__item--${orientation(ref)}`)
      const fig = node('figure', 'poster case__frame')
      if ('video' in ref) {
        // No autoplay, preload="none": plays only while on screen; reduced
        // motion gets native controls instead (playWhenVisible).
        const video = videoEl(ref)
        fig.append(video)
        stopVideos.push(playWhenVisible(video))
      } else {
        fig.append(imageEl(ref, {
          sizes: orientation(ref) === 'landscape' ? '(max-width: 700px) 92vw, 58vw' : '(max-width: 700px) 46vw, 28vw',
        }))
      }
      const camera = ref.camera ?? ref.poster?.camera
      if (filled(camera)) fig.append(node('figcaption', 'poster__caption', camera.trim()))
      li.append(fig)
      grid.append(li)
    })
    article.append(grid)
  }
  return article
}

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{name:string, views?:number, logo?:object}[]} brands
 * @param {{title:string, body:string, highlight:string, media:object[]}[]} cases
 */
export function renderBrands(el, brands, cases) {
  el.classList.add('brands-section')
  stopVideos.forEach((stop) => stop())
  stopVideos = []
  el.replaceChildren()

  const header = node('header', 'brands-section__header')
  header.append(node('p', 'section__label', 'marcas & cases'))
  header.append(node('h2', 'brands-section__title display', 'quem já criou comigo'))
  el.append(header)

  const list = (brands ?? []).filter((b) => b && filled(b.name))
  if (list.length) {
    const wrap = node('div', 'brands')
    const track = node('ul', 'brands__track')
    track.setAttribute('role', 'list')
    list.forEach((b) => track.append(brandEl(b)))
    wrap.append(track)
    el.append(wrap)
  }

  const items = (cases ?? []).filter((c) => c && (filled(c.title) || filled(c.highlight)))
  if (items.length) {
    const casesEl = node('div', 'cases')
    items.forEach((c, i) => casesEl.append(caseEl(c, i)))
    el.append(casesEl)
  }
}

/* ---------- motion ---------- */

const SPEED = 70 // px/s idle drift
const MAX_BOOST = 900 // extra px/s right after a fast scroll

// Endless drift driven by the GSAP ticker with a modulo offset (never a
// reversible tween, which froze at time 0 when scrolling up). Scrolling speeds
// it up and sets its direction; it pauses off-screen, on hover and while a
// child has focus. Under reduced motion this never runs: the row stays a
// static, wrapping list.
// Resolves once an <img> has loaded (or failed) and, where supported, decoded.
function imageReady(img) {
  const loaded = img.complete
    ? Promise.resolve()
    : new Promise((done) => {
      img.addEventListener('load', done, { once: true })
      img.addEventListener('error', done, { once: true })
    })
  return loaded.then(() => (typeof img.decode === 'function' ? img.decode().catch(() => {}) : undefined))
}

function marquee(el) {
  const wrap = el.querySelector('.brands')
  const track = wrap?.querySelector('.brands__track')
  const originals = track ? [...track.children] : []
  if (!originals.length) return

  wrap.classList.add('brands--marquee')
  let period = 0
  let offset = 0
  let dir = 1 // 1 = drifting left, -1 = right
  let boost = 0
  let inView = true
  let held = false // hover or focus inside
  let lastWidth = -1

  // Clone the set until the track covers the row plus one period, so wrapping
  // the offset by `period` is seamless. Clones are decorative.
  const build = () => {
    const width = wrap.clientWidth
    if (width === lastWidth) return
    lastWidth = width
    track.querySelectorAll('[data-clone]').forEach((c) => c.remove())
    const cloneSet = () => originals.forEach((li) => {
      const c = li.cloneNode(true)
      c.setAttribute('data-clone', '')
      c.removeAttribute('data-brand')
      c.setAttribute('aria-hidden', 'true')
      c.querySelectorAll('img').forEach((img) => { img.alt = '' })
      track.append(c)
    })
    cloneSet()
    const firstClone = track.querySelector('[data-clone]')
    period = firstClone.offsetLeft - originals[0].offsetLeft
    if (period <= 0) return
    const sets = Math.ceil(width / period) + 1
    for (let i = 1; i < sets; i++) cloneSet()
    offset = ((offset % period) + period) % period
  }
  build()
  const remeasure = () => { lastWidth = -1; build() }
  // Wordmarks change width when the web font arrives, logos when their
  // images load: measure again after each.
  document.fonts?.ready?.then(remeasure).catch(() => {})
  const logos = originals.flatMap((li) => [...li.querySelectorAll('img')])
  if (logos.length) {
    Promise.all(logos.map(imageReady)).then(remeasure).catch(() => {})
  }

  const setX = gsap.quickSetter(track, 'x', 'px')
  gsap.ticker.add((time, deltaTime) => {
    if (!inView || held || period <= 0) return
    const dt = Math.min(deltaTime, 64) / 1000
    boost *= Math.pow(0.04, dt) // decays to ~4% per second
    offset = (((offset + dir * (SPEED + boost) * dt) % period) + period) % period
    setX(-offset)
  })

  const hold = (on) => () => { held = on || wrap.matches(':focus-within') }
  wrap.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') held = true })
  wrap.addEventListener('pointerleave', hold(false))
  wrap.addEventListener('focusin', hold(true))
  wrap.addEventListener('focusout', () => { requestAnimationFrame(() => { held = wrap.matches(':focus-within, :hover') }) })

  ScrollTrigger.create({
    trigger: el,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => { inView = self.isActive },
    onUpdate: (self) => {
      const v = self.getVelocity()
      if (!v) return
      dir = v > 0 ? 1 : -1
      boost = Math.min(MAX_BOOST, Math.max(boost, Math.abs(v) * 0.5))
    },
  })

  let timer
  window.addEventListener('resize', () => {
    clearTimeout(timer)
    timer = setTimeout(build, 200)
  })
}

/** Adds motion to rendered brands & cases. Call through safeInit. @param {HTMLElement} el */
export function animateBrands(el) {
  marquee(el)

  const title = el.querySelector('.brands-section__title')
  if (title) {
    gsap.from(title, {
      yPercent: 50, opacity: 0, duration: 1.2, ease: 'expo.out',
      scrollTrigger: { trigger: title, start: 'top 88%', once: true },
    })
  }

  el.querySelectorAll('.case').forEach((c) => {
    const hl = c.querySelector('.case__highlight-text')
    if (hl) {
      gsap.from(hl, {
        yPercent: 70, opacity: 0, duration: 1.4, ease: 'expo.out',
        scrollTrigger: { trigger: hl, start: 'top 90%', once: true },
      })
    }
    const frames = c.querySelectorAll('.case__item')
    if (frames.length) {
      gsap.from(frames, {
        y: 80, rotation: (i) => (i % 2 ? 3 : -3), opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.12,
        scrollTrigger: { trigger: frames[0], start: 'top 90%', once: true },
      })
    }
  })
}

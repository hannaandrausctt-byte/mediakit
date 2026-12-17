// "marcas & cases": a row of brand wordmarks (logo when one exists) with views
// only — never an engagement % for brand reels — then the case card(s), lead
// case Bahia FM with its highlight set huge.
// renderBrands() writes a static, fully visible row; animateBrands() turns it
// into a drifting marquee (clones are decorative) and adds reveals.
import { formatCompact } from '../lib/format.js'
import { imageEl, mediaEl } from '../lib/media.js'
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

function brandEl(brand) {
  const li = node('li', 'brands__item')
  li.setAttribute('data-brand', brand.name.trim())
  const mark = node('span', 'brands__mark')
  if (brand.logo && typeof brand.logo === 'object') {
    mark.classList.add('brands__mark--logo')
    mark.append(imageEl({ ...brand.logo, alt: brand.logo.alt || brand.name.trim() }, { sizes: '(max-width: 700px) 50vw, 22vw' }))
  } else {
    mark.classList.add('display')
    mark.textContent = brand.name.trim()
  }
  li.append(mark)
  if (isNum(brand.views)) li.append(node('span', 'brands__views', `${formatCompact(brand.views)} visualizações`))
  return li
}

const orientation = (ref) => {
  const box = 'video' in ref ? ref.poster ?? {} : ref
  return box.w && box.h && box.w > box.h ? 'landscape' : 'portrait'
}

function caseEl(c, i) {
  const article = node('article', 'case')
  const head = node('header', 'case__head')
  head.append(node('p', 'case__kicker', i === 0 ? 'case em destaque' : `case ${String(i + 1).padStart(2, '0')}`))
  if (filled(c.title)) head.append(node('h3', 'case__title', c.title.trim()))
  article.append(head)

  if (filled(c.highlight)) {
    const hl = node('p', 'case__highlight display')
    hl.append(node('span', 'case__highlight-text', c.highlight.trim()))
    const glyph = node('span', 'case__glyph', '✹')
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
      fig.append(mediaEl(ref, {
        sizes: orientation(ref) === 'landscape' ? '(max-width: 700px) 92vw, 58vw' : '(max-width: 700px) 46vw, 28vw',
      }))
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

const SPEED = 70 // px/s
const MAX_BOOST = 6

function marquee(el) {
  const wrap = el.querySelector('.brands')
  const track = wrap?.querySelector('.brands__track')
  const originals = track ? [...track.children] : []
  if (!originals.length) return

  wrap.classList.add('brands--marquee')
  let tween
  let lastWidth = -1

  const build = () => {
    const width = wrap.clientWidth
    if (width === lastWidth) return
    lastWidth = width
    tween?.kill()
    gsap.set(track, { x: 0 })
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
    const period = firstClone.offsetLeft - originals[0].offsetLeft
    if (period <= 0) return
    const sets = Math.ceil(width / period) + 1
    for (let i = 1; i < sets; i++) cloneSet()
    tween = gsap.to(track, { x: -period, duration: period / SPEED, ease: 'none', repeat: -1 })
  }
  build()

  // Scrolling speeds the row up (and flips it with scroll direction), then it
  // settles back to its idle drift.
  ScrollTrigger.create({
    trigger: el,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => { if (tween) self.isActive ? tween.resume() : tween.pause() },
    onUpdate: (self) => {
      if (!tween) return
      const v = self.getVelocity()
      const boost = gsap.utils.clamp(1, MAX_BOOST, 1 + Math.abs(v) / 400)
      gsap.to(tween, { timeScale: (v < 0 ? -1 : 1) * boost, duration: 0.2, overwrite: true })
      gsap.to(tween, { timeScale: v < 0 ? -1 : 1, duration: 1.2, delay: 0.2, ease: 'power2.out' })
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
    const glyph = c.querySelector('.case__glyph')
    if (glyph) gsap.to(glyph, { rotation: 360, duration: 16, ease: 'none', repeat: -1 })
    const frames = c.querySelectorAll('.case__item')
    if (frames.length) {
      gsap.from(frames, {
        y: 80, rotation: (i) => (i % 2 ? 3 : -3), opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.12,
        scrollTrigger: { trigger: frames[0], start: 'top 90%', once: true },
      })
    }
  })
}

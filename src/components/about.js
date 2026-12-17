// Sobre: huge "oi, prazer! :)", a playful collage of up to three poster-framed
// photos of Hanna, a few paragraphs and a handwritten-feel signature.
// renderAbout() writes final, fully visible DOM; animateAbout() only adds motion.
//
// Collage roles: the tallest photo is the "anchor" (centre, at the back); the
// others overlap its top-left ("a") and bottom-right ("b") corners, in content
// order. One photo renders as a single tilted poster; two use anchor + "a".
import { imageEl } from '../lib/media.js'
import { gsap } from '../lib/motion.js'
import '../styles/about.css'

const MAX_PHOTOS = 3
const SIZES = {
  anchor: '(max-width: 800px) 46vw, 24vw',
  a: '(max-width: 800px) 40vw, 20vw',
  b: '(max-width: 800px) 40vw, 20vw',
  single: '(max-width: 800px) 82vw, 34vw',
}

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const filled = (v) => typeof v === 'string' && v.trim() !== ''
const validImage = (p) => p && filled(p.src) && p.w > 0 && p.h > 0

/** photos[] (current content) or the legacy single `photo`, validated and capped. */
function aboutPhotos(about) {
  const list = Array.isArray(about.photos) ? about.photos : about.photo ? [about.photo] : []
  return list.filter(validImage).slice(0, MAX_PHOTOS)
}

/** Role per photo index: tallest → anchor, the rest → a, b (content order). */
function rolesFor(photos) {
  if (photos.length === 1) return ['single']
  let anchor = 0
  photos.forEach((p, i) => {
    if (p.h / p.w > photos[anchor].h / photos[anchor].w) anchor = i
  })
  const others = ['a', 'b']
  return photos.map((_, i) => (i === anchor ? 'anchor' : others.shift()))
}

/** Text node(s) with every decorative ✹ wrapped aria-hidden. */
function withGlyphs(text) {
  const frag = document.createDocumentFragment()
  text.split('✹').forEach((part, i) => {
    if (i > 0) {
      const g = node('span', 'about__glyph', '✹')
      g.setAttribute('aria-hidden', 'true')
      frag.append(g)
    }
    if (part) frag.append(part)
  })
  return frag
}

/**
 * @typedef {{src:string, alt:string, w:number, h:number, camera?:string}} ImageRef
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{heading:string, paragraphs?:string[], photos?:ImageRef[], photo?:ImageRef}} about
 */
export function renderAbout(el, about) {
  el.classList.add('about')
  el.replaceChildren()

  el.append(node('p', 'section__label', 'sobre'))

  if (filled(about.heading)) el.append(node('h2', 'about__heading display', about.heading.trim()))

  const body = node('div', 'about__body')

  const photos = aboutPhotos(about)
  if (photos.length) {
    const roles = rolesFor(photos)
    const collage = node('div', 'about__collage')
    collage.dataset.count = String(photos.length)
    photos.forEach((photo, i) => {
      const role = roles[i]
      const slot = node('div', `about__photo about__photo--${role}`)
      const fig = node('figure', 'about__poster poster')
      fig.append(imageEl(photo, { sizes: SIZES[role] }))
      if (filled(photo.camera)) fig.append(node('figcaption', 'poster__caption', photo.camera.trim()))
      slot.append(fig)
      collage.append(slot)
    })
    body.append(collage)
  }

  const text = node('div', 'about__text')
  for (const p of (about.paragraphs ?? []).filter(filled)) {
    const para = node('p', 'about__paragraph')
    para.append(withGlyphs(p))
    text.append(para)
  }
  const sig = node('p', 'about__signature')
  sig.append(node('span', 'about__signature-name', 'hanna andraus'))
  const glyph = node('span', 'about__signature-glyph', '✹')
  glyph.setAttribute('aria-hidden', 'true')
  sig.append(' ', glyph)
  text.append(sig)
  body.append(text)

  el.append(body)
}

// Parallax drift per role, in px over the collage's pass through the viewport.
const DRIFT = { a: 90, anchor: 30, b: 60 }

/** Optional reveal + desktop parallax. Call through safeInit. @param {HTMLElement} el */
export function animateAbout(el) {
  const heading = el.querySelector('.about__heading')
  const collage = el.querySelector('.about__collage')
  const posters = el.querySelectorAll('.about__poster')
  const paras = el.querySelectorAll('.about__text > p')
  const tl = gsap.timeline({
    defaults: { ease: 'expo.out' },
    scrollTrigger: { trigger: el, start: 'top 70%', once: true },
  })
  if (heading) tl.from(heading, { yPercent: 40, opacity: 0, duration: 1.2 }, 0)
  if (posters.length) tl.from(posters, { y: 80, rotation: -6, opacity: 0, duration: 1.4, stagger: 0.12 }, 0.1)
  if (paras.length) tl.from(paras, { y: 30, opacity: 0, duration: 1, stagger: 0.09 }, 0.3)

  // Each slot drifts at its own speed (desktop only; mobile keeps a tidy stack).
  if (!collage || collage.dataset.count === '1' || typeof gsap.matchMedia !== 'function') return
  const mm = gsap.matchMedia()
  mm.add('(min-width: 801px)', () => {
    for (const slot of collage.querySelectorAll('.about__photo')) {
      const role = Object.keys(DRIFT).find((r) => slot.classList.contains(`about__photo--${r}`))
      if (!role) continue
      gsap.fromTo(
        slot,
        { y: DRIFT[role] },
        {
          y: -DRIFT[role],
          ease: 'none',
          scrollTrigger: { trigger: collage, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
        },
      )
    }
  })
}

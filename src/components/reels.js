// Destaques: top reels as vertical 9:16 cards — horizontal scroll-snap row on
// phones, staggered grid on desktop — with views + engagement and a one-line
// argument for brands underneath.
// renderReels() writes final, visible DOM (videos show their poster and do not
// autoplay). animateReels() plays each video only while it is in view and adds
// a reveal/parallax; it is skipped under reduced motion, leaving the posters.
import { formatCompact, formatPercent } from '../lib/format.js'
import { mediaEl } from '../lib/media.js'
import { gsap, ScrollTrigger } from '../lib/motion.js'
import '../styles/reels.css'

const SIZES = '(max-width: 899px) 72vw, 24vw'
const ARGUMENT = 'reels são o motor: alcance majoritariamente fora da base e a maior fatia das interações'

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const filled = (v) => typeof v === 'string' && v.trim() !== ''

function card(reel, i) {
  const li = node('li', 'reels__card')
  li.dataset.reel = String(i)

  const frame = node('div', 'reels__media')
  if (reel.media) {
    const m = mediaEl(reel.media, { sizes: SIZES })
    if (m.tagName === 'VIDEO') {
      // Playback is driven by visibility (animateReels), never by autoplay.
      m.removeAttribute('autoplay')
      m.autoplay = false
    }
    frame.append(m)
  }
  const rank = node('span', 'reels__rank display', String(i + 1).padStart(2, '0'))
  rank.setAttribute('aria-hidden', 'true')
  frame.append(rank)
  li.append(frame)

  const body = node('div', 'reels__body')
  if (filled(reel.title)) body.append(node('h3', 'reels__title', reel.title.trim()))
  const metrics = node('p', 'reels__metrics')
  if (Number.isFinite(reel.views)) {
    const v = node('span', 'reels__views')
    v.append(node('strong', 'display', formatCompact(reel.views)), ' visualizações')
    metrics.append(v)
  }
  if (Number.isFinite(reel.engagement)) {
    const e = node('span', 'reels__eng')
    e.append(node('strong', 'display', formatPercent(reel.engagement)), ' engajamento')
    metrics.append(e)
  }
  if (metrics.childElementCount) body.append(metrics)
  li.append(body)
  return li
}

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{title:string, views:number, engagement:number, media:object}[]} reels
 */
export function renderReels(el, reels) {
  el.classList.add('section', 'reels')
  el.replaceChildren()

  el.append(node('p', 'section__label', 'destaques'))

  const list = node('ul', 'reels__row')
  list.setAttribute('role', 'list')
  ;(Array.isArray(reels) ? reels : []).forEach((r, i) => list.append(card(r, i)))
  el.append(list)

  el.append(node('p', 'reels__argument display', ARGUMENT))
}

/* ---------- motion ---------- */

function playInView(el) {
  const videos = [...el.querySelectorAll('.reels__media video')]
  if (!videos.length || typeof IntersectionObserver !== 'function') return
  const io = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) {
        if (target.getAttribute('preload') === 'none') target.setAttribute('preload', 'metadata')
        const p = target.play()
        if (p && typeof p.catch === 'function') p.catch(() => {})
      } else {
        target.pause()
      }
    })
  }, { threshold: 0.4 })
  videos.forEach((v) => io.observe(v))
}

/** Visibility-driven playback + reveal/parallax. Call through safeInit. */
export function animateReels(el) {
  playInView(el)

  const cards = [...el.querySelectorAll('.reels__card')]
  if (!cards.length) return

  // Reveal once in view; the hidden start state exists only inside gsap.from.
  let revealed = false
  const reveal = () => {
    if (revealed) return
    revealed = true
    gsap.from(cards, { y: 60, rotation: (i) => (i % 2 ? 2 : -2), opacity: 0, duration: 1.1, stagger: 0.09, ease: 'expo.out', clearProps: 'transform,opacity' })
  }
  ScrollTrigger.create({ trigger: el.querySelector('.reels__row'), start: 'top 85%', once: true, onEnter: reveal, onLeave: reveal })

  // Desktop: columns drift at different speeds against the stagger.
  const mm = gsap.matchMedia()
  mm.add('(min-width: 900px)', () => {
    cards.forEach((c, i) => {
      gsap.to(c.querySelector('.reels__media'), {
        yPercent: i % 2 ? -6 : 4,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
      })
    })
  })
}

// Destaques: top reels as vertical 9:16 cards — horizontal scroll-snap row on
// phones, staggered grid on desktop — with views + engagement, under an h2
// title and a one-line argument for brands.
// renderReels() writes final, visible DOM and wires playback: each video plays
// (muted) only while in view via playWhenVisible(), and every card has a
// visible play/pause toggle (WCAG 2.2.2). Under reduced motion (or without
// IntersectionObserver) nothing autoplays: videos get native controls instead
// and the custom toggle is hidden. animateReels() only adds reveal/parallax.
import { formatCompact, formatPercent } from '../lib/format.js'
import { imageEl, videoEl, playWhenVisible } from '../lib/media.js'
import { gsap, ScrollTrigger, prefersReducedMotion } from '../lib/motion.js'
import '../styles/reels.css'

const SIZES = '(max-width: 899px) 72vw, 24vw'
const TITLE = 'os que mais viajaram'
const SUBLINE = 'a maior parte de quem assiste ainda não me segue — reels são o motor de alcance e de interação.'
const DESKTOP = '(min-width: 900px)'

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const filled = (v) => typeof v === 'string' && v.trim() !== ''

/** Autoplay-on-visibility is possible (motion allowed and IO available). */
const canAutoplay = () => !prefersReducedMotion() && typeof IntersectionObserver === 'function'

function setToggle(btn, paused) {
  btn.setAttribute('aria-pressed', String(paused))
  btn.setAttribute('aria-label', paused ? 'tocar vídeo' : 'pausar vídeo')
  btn.dataset.state = paused ? 'paused' : 'playing'
}

/**
 * Visibility-driven playback plus a user toggle. A user pause sticks (the
 * visibility observer is stopped) until the user presses play again.
 */
function wireVideo(frame, video) {
  if (!canAutoplay()) {
    playWhenVisible(video) // reduced motion / no IO: no autoplay, native controls
    return
  }
  const btn = node('button', 'reels__toggle')
  btn.type = 'button'
  const icon = node('span', 'reels__toggle-icon')
  icon.setAttribute('aria-hidden', 'true')
  btn.append(icon)
  setToggle(btn, false)
  frame.append(btn)

  let stop = playWhenVisible(video)
  const toggle = () => {
    const pause = btn.getAttribute('aria-pressed') !== 'true'
    if (pause) {
      stop?.()
      stop = null
      try { video.pause() } catch { /* jsdom: not implemented */ }
    } else {
      stop?.()
      try {
        const p = video.play()
        if (p && typeof p.catch === 'function') p.catch(() => {})
      } catch { /* jsdom: not implemented */ }
      stop = playWhenVisible(video)
    }
    setToggle(btn, pause)
  }
  // The whole frame is a pointer target (data-cursor="play"); the button is the
  // keyboard/AT control. Button clicks bubble here, so one handler serves both.
  frame.addEventListener('click', toggle)
}

function card(reel, i) {
  const li = node('li', 'reels__card')
  li.dataset.reel = String(i)

  const frame = node('div', 'reels__media')
  let video = null
  if (reel.media) {
    if ('video' in reel.media) {
      video = videoEl(reel.media)
      // Playback is driven by visibility, never by the autoplay attribute.
      video.removeAttribute('autoplay')
      video.autoplay = false
      frame.append(video)
      li.dataset.cursor = 'play'
    } else {
      frame.append(imageEl(reel.media, { sizes: SIZES }))
    }
  }
  const rank = node('span', 'reels__rank display', String(i + 1).padStart(2, '0'))
  rank.setAttribute('aria-hidden', 'true')
  frame.append(rank)
  if (video) wireVideo(frame, video)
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
    e.append(node('strong', 'display', formatPercent(reel.engagement)), ' de engajamento')
    metrics.append(e)
  }
  if (metrics.childElementCount) body.append(metrics)
  li.append(body)
  return li
}

/** The scroller is a keyboard stop only while it actually scrolls (phones). */
function syncTabStop(scroller) {
  if (typeof window.matchMedia !== 'function') return
  let mq
  try { mq = window.matchMedia(DESKTOP) } catch { return }
  if (!mq || typeof mq.matches !== 'boolean') return
  const apply = () => {
    if (mq.matches) scroller.removeAttribute('tabindex')
    else scroller.setAttribute('tabindex', '0')
  }
  apply()
  mq.addEventListener?.('change', apply)
}

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{title:string, views:number, engagement:number, media:object}[]} reels
 */
export function renderReels(el, reels) {
  el.classList.add('section', 'reels')
  el.replaceChildren()

  const head = node('div', 'reels__head')
  const top = node('div', 'reels__top')
  top.append(node('p', 'section__label', 'destaques'))
  const hint = node('span', 'reels__hint', 'arrasta →')
  hint.setAttribute('aria-hidden', 'true')
  top.append(hint)
  const h = node('h2', 'reels__heading display', TITLE)
  h.id = 'destaques-title'
  el.setAttribute('aria-labelledby', h.id)
  head.append(top, h, node('p', 'reels__sub', SUBLINE))
  el.append(head)

  const scroller = node('div', 'reels__scroller')
  scroller.setAttribute('role', 'region')
  scroller.setAttribute('aria-label', 'destaques')
  scroller.setAttribute('tabindex', '0')
  const list = node('ul', 'reels__row')
  list.setAttribute('role', 'list')
  ;(Array.isArray(reels) ? reels : []).forEach((r, i) => list.append(card(r, i)))
  scroller.append(list)
  el.append(scroller)
  syncTabStop(scroller)
}

/* ---------- motion ---------- */

/** Reveal + desktop parallax. Playback is wired in renderReels. Call through safeInit. */
export function animateReels(el) {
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
  mm.add(DESKTOP, () => {
    cards.forEach((c, i) => {
      gsap.to(c.querySelector('.reels__media'), {
        yPercent: i % 2 ? -6 : 4,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
      })
    })
  })
}

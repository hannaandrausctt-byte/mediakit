// "o que eu faço": a big numbered list of the formats she sells.
// Each row is a button: tap toggles its example media (phones), hover previews
// it in a floating poster frame (fine pointers). No prices anywhere — the note
// ("valores sob consulta") sits under the list with a soft CTA to #contato.
// renderFormats() writes final, fully visible DOM; animateFormats() only adds motion.
import { mediaEl, playWhenVisible } from '../lib/media.js'
import { gsap } from '../lib/motion.js'
import '../styles/formats.css'

const SIZES = '(max-width: 899px) 72vw, 20vw'

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const filled = (v) => typeof v === 'string' && v.trim() !== ''
const pad = (i) => String(i + 1).padStart(2, '0')

// An open row's video plays only while it is on screen (playWhenVisible); a
// closed row's video is stopped. Under reduced motion it never plays by
// itself and shows native controls instead.
const stops = new WeakMap()
function playIfVideo(panel, on) {
  const video = panel?.querySelector('video')
  if (!video) return
  try {
    if (on) {
      if (!stops.has(video)) stops.set(video, playWhenVisible(video))
    } else {
      stops.get(video)?.()
      stops.delete(video)
      if (!video.paused) video.pause?.()
    }
  } catch {
    /* media playback is decorative */
  }
}

function rowEl(format, i, uid) {
  const li = node('li', 'formats__item')
  const hasMedia = format.media && typeof format.media === 'object'
  if (hasMedia) li.setAttribute('data-cursor', 'ver')

  const head = node(hasMedia ? 'button' : 'div', 'formats__head')
  const num = node('span', 'formats__num', pad(i))
  num.setAttribute('aria-hidden', 'true')
  const name = node('span', 'formats__name display', format.name.trim())
  head.append(num, name)

  const desc = filled(format.description) ? node('p', 'formats__desc', format.description.trim()) : null

  li.append(head)
  if (desc) li.append(desc)

  if (hasMedia) {
    const panelId = `${uid}-media-${i + 1}`
    head.type = 'button'
    head.classList.add('formats__toggle')
    head.setAttribute('aria-expanded', 'false')
    head.setAttribute('aria-controls', panelId)
    const hint = node('span', 'formats__hint', '+')
    hint.setAttribute('aria-hidden', 'true')
    head.append(hint)

    const panel = node('div', 'formats__media')
    panel.id = panelId
    const frame = node('figure', 'formats__frame poster')
    // Videos never autoplay (videoEl default): played on open, while visible.
    frame.append(mediaEl(format.media, { sizes: SIZES }))
    const camera = format.media.camera ?? format.media.poster?.camera
    frame.append(node('figcaption', 'poster__caption', filled(camera) ? camera.trim() : format.name.trim()))
    panel.append(frame)
    li.append(panel)
  }
  return li
}

let counter = 0

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{name:string, description?:string, media?:object}[]} formats
 * @param {string} note e.g. "valores sob consulta"
 */
export function renderFormats(el, formats, note) {
  const uid = `formats-${++counter}`
  el.classList.add('formats')
  el.replaceChildren()

  const header = node('header', 'formats__header')
  header.append(node('p', 'section__label', 'o que eu faço'))
  header.append(node('h2', 'formats__title display', 'formatos'))
  el.append(header)

  const list = node('ol', 'formats__list')
  list.setAttribute('role', 'list')
  ;(formats ?? []).filter((f) => f && filled(f.name)).forEach((f, i) => list.append(rowEl(f, i, uid)))
  el.append(list)

  const foot = node('div', 'formats__foot')
  if (filled(note)) {
    const p = node('p', 'formats__note display')
    const glyph = node('span', 'formats__glyph', '✹')
    glyph.setAttribute('aria-hidden', 'true')
    p.append(glyph, ` ${note.trim()}`)
    foot.append(p)
  }
  const cta = node('a', 'formats__cta')
  cta.href = '#contato'
  cta.append(node('span', 'formats__cta-text', 'bora conversar'))
  const arrow = node('span', 'formats__cta-arrow', '→')
  arrow.setAttribute('aria-hidden', 'true')
  cta.append(arrow)
  foot.append(cta)
  el.append(foot)

  wireToggles(el)
}

/* ---------- interaction (works without GSAP and under reduced motion) ---------- */

function wireToggles(el) {
  const items = [...el.querySelectorAll('.formats__item')].filter((li) => li.querySelector('.formats__toggle'))
  const fine = () => window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches ?? false

  const sync = (li) => {
    const open = li.dataset.pinned === 'true' || li.dataset.hover === 'true'
    li.classList.toggle('is-open', open)
    li.querySelector('.formats__toggle').setAttribute('aria-expanded', String(li.dataset.pinned === 'true'))
    playIfVideo(li.querySelector('.formats__media'), open)
  }

  items.forEach((li) => {
    const btn = li.querySelector('.formats__toggle')
    btn.addEventListener('click', () => {
      const next = li.dataset.pinned !== 'true'
      // One open row at a time keeps the phone list short.
      items.forEach((other) => {
        if (other !== li && other.dataset.pinned === 'true') {
          other.dataset.pinned = 'false'
          sync(other)
        }
      })
      li.dataset.pinned = String(next)
      sync(li)
    })
    li.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || !fine()) return
      li.dataset.hover = 'true'
      sync(li)
    })
    li.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return
      li.dataset.hover = 'false'
      sync(li)
    })
  })
}

/* ---------- motion ---------- */

/** Adds motion to rendered formats. Call through safeInit. @param {HTMLElement} el */
export function animateFormats(el) {
  const rows = el.querySelectorAll('.formats__item')
  const title = el.querySelector('.formats__title')
  const foot = el.querySelectorAll('.formats__note, .formats__cta')

  if (title) {
    gsap.from(title, {
      yPercent: 60, opacity: 0, duration: 1.2, ease: 'expo.out',
      scrollTrigger: { trigger: title, start: 'top 88%', once: true },
    })
  }
  rows.forEach((row) => {
    const parts = row.querySelectorAll('.formats__num, .formats__name, .formats__desc')
    // .formats__name has a CSS transform transition (open-row nudge) that fights
    // GSAP's per-frame writes and can leave it stuck at y:40. Suspend the CSS
    // transition while the intro runs and clear GSAP's inline transform after.
    gsap.from(parts, {
      y: 40, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.06,
      scrollTrigger: { trigger: row, start: 'top 92%', once: true },
      onStart() { parts.forEach((p) => { p.style.transition = 'none' }) },
      onComplete() { parts.forEach((p) => { p.style.transition = '' }) },
      clearProps: 'transform,opacity',
    })
    gsap.from(row, {
      '--rule': 0, duration: 1.4, ease: 'expo.out',
      scrollTrigger: { trigger: row, start: 'top 92%', once: true },
    })
  })
  if (foot.length) {
    gsap.from(foot, {
      y: 30, opacity: 0, rotation: -2, duration: 1, ease: 'expo.out', stagger: 0.1,
      scrollTrigger: { trigger: foot[0], start: 'top 92%', once: true },
    })
  }

  // Fine pointers: the floating preview drifts with the cursor along its row.
  if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return
  el.querySelectorAll('.formats__item').forEach((row) => {
    const frame = row.querySelector('.formats__frame')
    if (!frame) return
    const x = gsap.quickTo(frame, 'x', { duration: 0.8, ease: 'power3.out' })
    const y = gsap.quickTo(frame, 'y', { duration: 0.8, ease: 'power3.out' })
    const r = gsap.quickTo(frame, 'rotation', { duration: 1, ease: 'power3.out' })
    row.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return
      const box = row.getBoundingClientRect()
      const dx = (e.clientX - (box.left + box.width / 2)) / box.width
      const dy = (e.clientY - (box.top + box.height / 2)) / box.height
      x(dx * box.width * 0.18)
      y(dy * 40)
      r(gsap.utils.clamp(-8, 8, dx * 16))
    }, { passive: true })
  })
}

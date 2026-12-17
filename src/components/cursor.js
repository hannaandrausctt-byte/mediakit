// Custom cursor: a solid dot that sticks to the pointer (white +
// mix-blend-mode: difference, so it reads on paper and on photos) and a ring
// that eases behind it. Fine pointers only; touch devices keep nothing extra.
//
// States, driven by ONE delegated pointerover listener:
//   default                 dot + small ring
//   over a link / button    ring grows
//   over [data-cursor="x"]  ring becomes a dark pill/circle labelled "x" + spinning ✹
//   [data-cursor="hide"]    custom cursor hidden
//   text fields, dialogs    custom cursor hidden; the native cursor takes over
//                           (a modal <dialog> sits in the top layer, above any z-index)
//   pointer down            squish
//   pointer leaves window   hidden
// Reduced motion: the ring snaps to the pointer and the ✹ does not spin.
// The element is aria-hidden, never focusable and pointer-events: none.
import { gsap, prefersReducedMotion } from '../lib/motion.js'
import '../styles/cursor.css'

export const FINE_POINTER = '(hover: hover) and (pointer: fine)'

const INTERACTIVE =
  'a[href], button, [role="button"], [role="link"], [role="tab"], summary, label[for], select, input[type="checkbox"], input[type="radio"], input[type="range"], input[type="button"], input[type="submit"]'
const TEXT_FIELD =
  'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="reset"], [type="color"], [type="file"]), textarea, [contenteditable]:not([contenteditable="false"])'

let instance = null

function stateFor(target) {
  if (!(target instanceof Element)) return { mode: 'hidden' }
  if (target.closest('dialog[open]')) return { mode: 'hidden' }
  if (target.closest(TEXT_FIELD)) return { mode: 'hidden' }
  const hinted = target.closest('[data-cursor]')
  if (hinted) {
    const label = hinted.getAttribute('data-cursor').trim()
    if (label === 'hide') return { mode: 'hidden' }
    if (label) return { mode: 'label', label }
  }
  if (target.closest(INTERACTIVE)) return { mode: 'link' }
  return { mode: 'default' }
}

/**
 * Mounts the custom cursor once. No-op (returns null) unless the primary
 * input is a fine, hovering pointer. Call directly, not through safeInit:
 * the cursor must also exist under reduced motion (it just stops easing).
 * @returns {{ el: HTMLElement, destroy: () => void } | null}
 */
export function initCursor() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null
  if (!window.matchMedia(FINE_POINTER).matches) return null
  if (instance) return instance

  const reduced = prefersReducedMotion()
  const root = document.documentElement

  const el = document.createElement('div')
  el.className = 'cursor is-hidden'
  el.setAttribute('data-custom-cursor', '')
  el.setAttribute('aria-hidden', 'true')
  const ring = document.createElement('div')
  ring.className = 'cursor__ring'
  const body = document.createElement('div')
  body.className = 'cursor__body'
  const label = document.createElement('span')
  label.className = 'cursor__label'
  const star = document.createElement('span')
  star.className = 'cursor__star spin'
  star.textContent = '✹'
  body.append(label, star)
  ring.append(body)
  const dot = document.createElement('div')
  dot.className = 'cursor__dot'
  el.append(ring, dot)
  document.body.append(el)
  root.classList.add('has-cursor')

  gsap.set([ring, dot], { xPercent: -50, yPercent: -50, x: -100, y: -100 })
  const dotX = gsap.quickSetter(dot, 'x', 'px')
  const dotY = gsap.quickSetter(dot, 'y', 'px')
  const ringX = reduced ? gsap.quickSetter(ring, 'x', 'px') : gsap.quickTo(ring, 'x', { duration: 0.35, ease: 'power3.out' })
  const ringY = reduced ? gsap.quickSetter(ring, 'y', 'px') : gsap.quickTo(ring, 'y', { duration: 0.35, ease: 'power3.out' })

  let seen = false
  let mode = 'default'

  const apply = (next) => {
    mode = next.mode
    el.classList.toggle('is-link', mode === 'link')
    el.classList.toggle('is-label', mode === 'label')
    el.classList.toggle('is-hidden', mode === 'hidden' || !seen)
    if (mode === 'label') label.textContent = next.label
  }

  const onMove = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
    const x = e.clientX
    const y = e.clientY
    dotX(x)
    dotY(y)
    if (!seen) {
      // First sighting: place the ring without a fly-in from the corner.
      seen = true
      gsap.set(ring, { x, y })
      apply(stateFor(e.target))
    } else {
      ringX(x)
      ringY(y)
    }
  }
  const onOver = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
    apply(stateFor(e.target))
  }
  const onOut = (e) => {
    // relatedTarget null = the pointer left the document (or the window).
    if (!e.relatedTarget) el.classList.add('is-hidden')
  }
  const onDown = (e) => {
    if (e.pointerType === 'touch') return
    el.classList.add('is-down')
  }
  const onUp = () => el.classList.remove('is-down')
  const onBlur = () => {
    el.classList.add('is-hidden')
    el.classList.remove('is-down')
  }

  const opts = { passive: true }
  document.addEventListener('pointermove', onMove, opts)
  document.addEventListener('pointerover', onOver, opts)
  document.addEventListener('pointerout', onOut, opts)
  document.addEventListener('pointerdown', onDown, opts)
  document.addEventListener('pointerup', onUp, opts)
  document.addEventListener('pointercancel', onUp, opts)
  window.addEventListener('blur', onBlur)

  const destroy = () => {
    document.removeEventListener('pointermove', onMove, opts)
    document.removeEventListener('pointerover', onOver, opts)
    document.removeEventListener('pointerout', onOut, opts)
    document.removeEventListener('pointerdown', onDown, opts)
    document.removeEventListener('pointerup', onUp, opts)
    document.removeEventListener('pointercancel', onUp, opts)
    window.removeEventListener('blur', onBlur)
    gsap.killTweensOf([ring, dot])
    el.remove()
    root.classList.remove('has-cursor')
    instance = null
  }

  instance = { el, destroy, get mode() { return mode } }
  return instance
}

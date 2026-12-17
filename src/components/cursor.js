// Custom cursor: one plain disc, white + mix-blend-mode: difference, so it
// reads as ink on paper and inverts over photos and text. It follows the
// pointer with a short eased lag. Fine pointers only; touch devices keep
// nothing extra.
//
// States, driven by ONE delegated pointerover listener:
//   default                     small disc (~14px)
//   over a link / button        disc grows (~44px)
//   over img / video / [data-cursor]
//                               disc grows more (~84px); no text, no glyph
//   [data-cursor="hide"]        custom cursor hidden
//   text fields, dialogs        custom cursor hidden; the native cursor takes over
//                               (a modal <dialog> sits in the top layer, above any z-index)
//   pointer down                slight shrink
//   pointer leaves window       hidden
// Reduced motion: the disc snaps to the pointer (no lag).
// The element is aria-hidden, never focusable and pointer-events: none.
import { gsap, prefersReducedMotion } from '../lib/motion.js'
import '../styles/cursor.css'

export const FINE_POINTER = '(hover: hover) and (pointer: fine)'

const INTERACTIVE =
  'a[href], button, [role="button"], [role="link"], [role="tab"], summary, label[for], select, input[type="checkbox"], input[type="radio"], input[type="range"], input[type="button"], input[type="submit"]'
const TEXT_FIELD =
  'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="reset"], [type="color"], [type="file"]), textarea, [contenteditable]:not([contenteditable="false"])'
const MEDIA = 'img, video, picture'

let instance = null

/** @returns {'hidden' | 'big' | 'link' | 'default'} */
function modeFor(target) {
  if (!(target instanceof Element)) return 'hidden'
  if (target.closest('dialog[open]')) return 'hidden'
  if (target.closest(TEXT_FIELD)) return 'hidden'
  const hinted = target.closest('[data-cursor]')
  if (hinted) return hinted.getAttribute('data-cursor').trim() === 'hide' ? 'hidden' : 'big'
  if (target.closest(MEDIA)) return 'big'
  if (target.closest(INTERACTIVE)) return 'link'
  return 'default'
}

/**
 * Mounts the custom cursor once. No-op (returns null) unless the primary
 * input is a fine, hovering pointer. Call directly, not through safeInit:
 * the cursor must also exist under reduced motion (it just stops easing).
 * @returns {{ el: HTMLElement, destroy: () => void, readonly mode: string } | null}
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
  document.body.append(el)
  root.classList.add('has-cursor')

  gsap.set(el, { xPercent: -50, yPercent: -50, x: -100, y: -100 })
  const toX = reduced ? gsap.quickSetter(el, 'x', 'px') : gsap.quickTo(el, 'x', { duration: 0.25, ease: 'power3.out' })
  const toY = reduced ? gsap.quickSetter(el, 'y', 'px') : gsap.quickTo(el, 'y', { duration: 0.25, ease: 'power3.out' })

  let seen = false
  let mode = 'default'

  const apply = (next) => {
    mode = next
    el.classList.toggle('is-link', mode === 'link')
    el.classList.toggle('is-big', mode === 'big')
    el.classList.toggle('is-hidden', mode === 'hidden' || !seen)
  }

  const isPointer = (e) => !e.pointerType || e.pointerType === 'mouse' || e.pointerType === 'pen'

  const onMove = (e) => {
    if (!isPointer(e)) return
    const x = e.clientX
    const y = e.clientY
    if (!seen) {
      // First sighting: place the disc without a fly-in from the corner.
      seen = true
      gsap.set(el, { x, y })
      if (!reduced) {
        toX(x, x)
        toY(y, y)
      }
      apply(modeFor(e.target))
    } else {
      toX(x)
      toY(y)
    }
  }
  const onOver = (e) => {
    if (!isPointer(e)) return
    apply(modeFor(e.target))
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
    gsap.killTweensOf(el)
    el.remove()
    root.classList.remove('has-cursor')
    instance = null
  }

  instance = { el, destroy, get mode() { return mode } }
  return instance
}

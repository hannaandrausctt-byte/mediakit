// Motion foundation: one GSAP instance with plugins registered, a reduced-motion
// check, and safeInit() — the only way pages should start animations.
// Content is always rendered fully visible first; animations are an extra layer
// that may be skipped (reduced motion) or fail without hiding anything.
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Draggable } from 'gsap/Draggable'
import { InertiaPlugin } from 'gsap/InertiaPlugin'

gsap.registerPlugin(ScrollTrigger, Draggable, InertiaPlugin)

export { gsap, ScrollTrigger, Draggable, InertiaPlugin }

/** @returns {boolean} true when the user asked for reduced motion. */
export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  try {
    return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches)
  } catch {
    return false
  }
}

/**
 * Runs an animate or init function. Skipped entirely under reduced motion;
 * any error (sync or async) is logged and swallowed, never rethrown.
 * @param {string} name label used in the console message
 * @param {() => void} fn
 */
export function safeInit(name, fn) {
  if (prefersReducedMotion()) return
  try {
    const result = fn()
    if (result && typeof result.catch === 'function') {
      result.catch((err) => console.error(`[motion] ${name} failed`, err))
    }
  } catch (err) {
    console.error(`[motion] ${name} failed`, err)
  }
}

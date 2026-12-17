import { ScrollTrigger } from '../lib/motion.js'

const COMPACT_AFTER = 80 // px of scroll

/**
 * After 80 px of scroll the nav pills get tighter and a solid background.
 * Nothing is hidden: every link stays visible and clickable.
 * @param {HTMLElement | null} [nav]
 */
export function initNav(nav = document.querySelector('.nav')) {
  if (!nav) return
  ScrollTrigger.create({
    start: COMPACT_AFTER,
    end: 'max',
    toggleClass: { targets: nav, className: 'nav--compact' },
  })
}

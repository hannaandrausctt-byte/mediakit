// Números: headline trio at poster scale (Josué), a supporting row, growth
// since set/2026 and the "dados de …" stamp.
// renderStats() writes every number with its FINAL formatted value, so the
// section is complete without JS motion (reduced motion, GSAP failure).
// animateStats() only adds the count-up when the section scrolls into view.
import { formatStat } from '../lib/format.js'
import { gsap, ScrollTrigger } from '../lib/motion.js'
import '../styles/stats.css'

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const list = (v) => (Array.isArray(v) ? v.filter((s) => s && Number.isFinite(s.value)) : [])
const filled = (v) => typeof v === 'string' && v.trim() !== ''

/** Number element: data-value = raw number, data-kind, text = final string. */
function numEl(stat, className) {
  const n = node('span', `stats__num display ${className}`, formatStat(stat))
  n.dataset.value = String(stat.value)
  n.dataset.kind = stat.kind
  return n
}

function item(stat, i, total, mod) {
  const li = node('li', `stats__item stats__item--${mod}`)
  if (mod === 'headline') {
    li.append(node('span', 'stats__index', `${String(i + 1).padStart(2, '0')}/${String(total).padStart(2, '0')}`))
  }
  li.append(numEl(stat, `stats__num--${mod}`))
  if (filled(stat.label)) li.append(node('span', 'stats__label', stat.label.trim()))
  return li
}

function group(name, stats, heading) {
  const wrap = node('div', `stats__group stats__group--${name}`)
  wrap.dataset.group = name
  if (heading) wrap.append(node('p', 'stats__heading', heading))
  const ul = node('ul', 'stats__list')
  ul.setAttribute('role', 'list')
  stats.forEach((s, i) => ul.append(item(s, i, stats.length, name)))
  wrap.append(ul)
  return wrap
}

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{asOf:string, headline:object[], supporting:object[], growth:object[]}} stats
 */
export function renderStats(el, stats) {
  el.classList.add('section', 'stats')
  el.replaceChildren()

  const top = node('div', 'stats__top')
  top.append(node('p', 'section__label', 'números'))
  if (filled(stats?.asOf)) {
    const stamp = node('p', 'stats__stamp', `dados de ${stats.asOf.trim()}`)
    stamp.dataset.stamp = ''
    top.append(stamp)
  }
  el.append(top)

  const headline = list(stats?.headline)
  const supporting = list(stats?.supporting)
  const growth = list(stats?.growth)
  if (headline.length) el.append(group('headline', headline))
  if (supporting.length) el.append(group('supporting', supporting))
  if (growth.length) el.append(group('growth', growth, 'desde set/2026'))
}

/* ---------- motion ---------- */

function countUp(num, delay) {
  const stat = { kind: num.dataset.kind, value: Number(num.dataset.value) }
  const final = formatStat(stat)
  const state = { v: 0 }
  return gsap.to(state, {
    v: stat.value,
    duration: 1.8,
    delay,
    ease: 'expo.out',
    onUpdate: () => { num.textContent = formatStat({ kind: stat.kind, value: state.v }) },
    onComplete: () => {
      num.textContent = final
      num.style.minWidth = ''
    },
  })
}

/** Counts every number up from 0 when scrolled into view. Call through safeInit. */
export function animateStats(el) {
  const groups = [...el.querySelectorAll('[data-group]')]
  if (!groups.length) return

  // Restores final values if anything below fails half-way.
  const restore = () => el.querySelectorAll('[data-value]').forEach((n) => {
    n.textContent = formatStat({ kind: n.dataset.kind, value: Number(n.dataset.value) })
    n.style.minWidth = ''
  })

  try {
    groups.forEach((g) => {
      const nums = [...g.querySelectorAll('[data-value]')]
      const labels = g.querySelectorAll('.stats__label, .stats__index, .stats__heading')
      // Lock each number's width at its final size so the row does not jitter
      // while digits change, then start from zero (only reached via scroll).
      nums.forEach((n) => {
        const w = n.getBoundingClientRect().width
        if (w) n.style.minWidth = `${Math.ceil(w)}px`
        n.textContent = formatStat({ kind: n.dataset.kind, value: 0 })
      })
      let started = false
      const start = () => {
        if (started) return
        started = true
        nums.forEach((n, i) => countUp(n, i * 0.12))
        if (labels.length) gsap.from(labels, { y: 18, opacity: 0, duration: 0.9, stagger: 0.06, ease: 'power3.out' })
      }
      // onLeave covers a page opened (or jumped) past the group: still counts.
      const st = ScrollTrigger.create({ trigger: g, start: 'top 88%', once: true, onEnter: start, onLeave: start })
      if (st.progress > 0) start()
    })
  } catch (err) {
    restore()
    throw err
  }
}

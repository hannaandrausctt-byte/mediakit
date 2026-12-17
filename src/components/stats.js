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

/**
 * Number element: data-value = raw number, data-kind, text = final string.
 * The visible number is aria-hidden because the count-up rewrites it; screen
 * readers get the final value from the .sr-only sibling (see item()).
 */
function numEl(stat, className) {
  const n = node('span', `stats__num display ${className}`, formatStat(stat))
  n.dataset.value = String(stat.value)
  n.dataset.kind = stat.kind
  n.setAttribute('aria-hidden', 'true')
  return n
}

function item(stat, i, total, mod) {
  const li = node('li', `stats__item stats__item--${mod}`)
  if (mod === 'headline') {
    li.append(node('span', 'stats__index', `${String(i + 1).padStart(2, '0')}/${String(total).padStart(2, '0')}`))
  }
  li.append(numEl(stat, `stats__num--${mod}`), node('span', 'sr-only', formatStat(stat)))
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
  // The small label is the section heading (h2), styled like the other labels.
  const h = node('h2', 'section__label stats__title', 'números')
  h.id = 'numeros-title'
  top.append(h)
  el.setAttribute('aria-labelledby', h.id)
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

const finalText = (n) => formatStat({ kind: n.dataset.kind, value: Number(n.dataset.value) })

/** True when the element starts below the fold (not yet seen on this load). */
function belowFold(g) {
  const vh = window.innerHeight || document.documentElement.clientHeight || 0
  return vh > 0 && g.getBoundingClientRect().top >= vh
}

/** Same-page anchor (e.g. #numeros) pointing at or past this section. */
function anchoredAt(el) {
  const id = decodeURIComponent((location.hash || '').slice(1))
  if (!id) return false
  const target = document.getElementById(id)
  if (!target) return false
  if (target === el || el.contains(target)) return true
  // DOCUMENT_POSITION_FOLLOWING: target comes after el in the document.
  return Boolean(el.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING)
}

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

/**
 * Counts numbers up from 0 when a group scrolls into view. Groups already in
 * view (or above it) at load — reload mid-page, #numeros anchor — keep their
 * final values. Printing always shows final values. Call through safeInit.
 */
export function animateStats(el) {
  const groups = [...el.querySelectorAll('[data-group]')]
  if (!groups.length) return

  const tweens = []
  // Final values everywhere, no running tweens, labels fully visible.
  const restore = () => {
    tweens.splice(0).forEach((t) => t.kill())
    el.querySelectorAll('[data-value]').forEach((n) => {
      n.textContent = finalText(n)
      n.style.minWidth = ''
    })
    gsap.set(el.querySelectorAll('.stats__label, .stats__index, .stats__heading'), { clearProps: 'transform,opacity,visibility' })
  }
  window.addEventListener('beforeprint', restore)

  const skipAll = anchoredAt(el)
  try {
    groups.forEach((g) => {
      if (skipAll || !belowFold(g)) return
      const nums = [...g.querySelectorAll('[data-value]')]
      const labels = g.querySelectorAll('.stats__label, .stats__index, .stats__heading')
      // Lock each number's width at its final size so the row does not jitter
      // while digits change, then start from zero (the group is below the fold).
      nums.forEach((n) => {
        const w = n.getBoundingClientRect().width
        if (w) n.style.minWidth = `${Math.ceil(w)}px`
        n.textContent = formatStat({ kind: n.dataset.kind, value: 0 })
      })
      let started = false
      const start = () => {
        if (started) return
        started = true
        nums.forEach((n, i) => tweens.push(countUp(n, i * 0.12)))
        if (labels.length) tweens.push(gsap.from(labels, { y: 18, opacity: 0, duration: 0.9, stagger: 0.06, ease: 'power3.out' }))
      }
      // onLeave covers a page jumped past the group (late scroll restore): still counts.
      const st = ScrollTrigger.create({ trigger: g, start: 'top 88%', once: true, onEnter: start, onLeave: start })
      if (st.progress > 0) start()
    })
  } catch (err) {
    restore()
    throw err
  }
}

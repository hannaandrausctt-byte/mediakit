// "público": age / gender / top cities as bold horizontal bars.
// Data lives only in the Instagram app for now, so content.json has
// `audience: null` — then the section and its nav pill are removed entirely.
import { formatPercent } from '../lib/format.js'
import '../styles/audience.css'

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const GROUPS = [
  ['age', 'idade'],
  ['gender', 'gênero'],
  ['cities', 'cidades'],
]

const valid = (row) =>
  row && typeof row.label === 'string' && row.label.trim() !== '' &&
  typeof row.share === 'number' && Number.isFinite(row.share)

function groupEl(title, rows) {
  const g = node('div', 'audience__group')
  g.append(node('h3', 'audience__heading', title))
  const list = node('ul', 'audience__list')
  list.setAttribute('role', 'list')
  const max = Math.max(...rows.map((r) => r.share))
  rows.forEach((r, i) => {
    const share = Math.min(1, Math.max(0, r.share))
    const li = node('li', 'audience__row')
    if (r.share === max) li.classList.add('audience__row--top')
    li.append(node('span', 'audience__label', r.label.trim()))
    li.append(node('span', 'audience__value display', formatPercent(share)))
    const bar = node('span', 'audience__bar')
    bar.setAttribute('aria-hidden', 'true')
    bar.style.setProperty('--share', String(share))
    bar.style.setProperty('--i', String(i))
    bar.append(node('span', 'audience__fill'))
    li.append(bar)
    list.append(li)
  })
  g.append(list)
  return g
}

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {null | {age?:{label:string,share:number}[], gender?:{label:string,share:number}[], cities?:{label:string,share:number}[]}} audience
 */
export function renderAudience(el, audience) {
  const groups = audience && typeof audience === 'object'
    ? GROUPS
      .map(([key, title]) => [title, (audience[key] ?? []).filter(valid)])
      .filter(([, rows]) => rows.length)
    : []

  if (!groups.length) {
    el.remove()
    document.querySelector('[data-nav="publico"]')?.remove()
    return
  }

  el.classList.add('audience')
  el.replaceChildren()
  const header = node('header', 'audience__header')
  header.append(node('p', 'section__label', 'público'))
  header.append(node('h2', 'audience__title display', 'quem me acompanha'))
  el.append(header)

  const grid = node('div', 'audience__grid')
  groups.forEach(([title, rows]) => grid.append(groupEl(title, rows)))
  el.append(grid)
}

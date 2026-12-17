// Playground: a loose pile of lifestyle/portrait prints you can throw around
// (Jorge Riera). DOM order is stacking order: the FIRST item is on top.
//
// renderPile() writes the final, fully visible pile AND wires the essentials
// that must work without motion: the "embaralhar ✹" button and the touch
// swipe both send the top photo to the back (first child -> last child).
// initPile() is the optional motion layer (call through safeInit): Draggable +
// inertia on fine pointers, a fling animation when the pile is shuffled.
// Under reduced motion it does nothing and CSS shows a neat static fan.
import { imageEl } from '../lib/media.js'
import { gsap, Draggable, prefersReducedMotion } from '../lib/motion.js'
import '../styles/pile.css'

const SIZES = '(max-width: 700px) 64vw, (max-width: 1100px) 30vw, 20vw'
const SWIPE_MIN = 40 // px of horizontal travel that counts as a swipe

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const filled = (v) => typeof v === 'string' && v.trim() !== ''

// Deterministic "random" so the scatter is identical on every load (no layout
// jump between renders, stable screenshots).
function seeded(seed) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d

function captionEl(camera) {
  const cap = node('figcaption', 'poster__caption')
  const m = /^(shot on)\s+(.+)$/i.exec(camera.trim())
  if (m) {
    cap.append(`${m[1]} `, node('strong', null, m[2]))
  } else {
    cap.append(camera.trim())
  }
  return cap
}

function itemEl(ref, i, cols, rand) {
  const li = node('li', 'pile__item')
  // Scatter (desktop): a loose grid with jitter so photos overlap but none
  // hides another completely. Stack (touch): centred with a little jitter.
  const col = i % cols
  const row = Math.floor(i / cols)
  const x = 14 + (col * 72) / Math.max(1, cols - 1) + (rand() - 0.5) * 10
  const y = 30 + row * 40 + (rand() - 0.5) * 14
  const r = (rand() - 0.5) * 18
  li.style.setProperty('--x', `${round(x)}%`)
  li.style.setProperty('--y', `${round(y)}%`)
  li.style.setProperty('--r', `${round(r)}deg`)
  li.style.setProperty('--jx', `${round((rand() - 0.5) * 26)}px`)
  li.style.setProperty('--jy', `${round((rand() - 0.5) * 22)}px`)
  li.dataset.r = String(round(r))

  const fig = node('figure', 'pile__photo poster')
  const pic = imageEl(ref, { sizes: SIZES })
  const img = pic.querySelector('img')
  img.setAttribute('draggable', 'false')
  fig.append(pic)
  if (filled(ref.camera)) fig.append(captionEl(ref.camera))
  li.append(fig)
  return li
}

/** z-index and fan index follow DOM order (first = top). */
function restack(stage) {
  const items = [...stage.children]
  const n = items.length
  stage.style.setProperty('--n', String(n))
  stage.style.setProperty('--mid', String((n - 1) / 2))
  items.forEach((item, i) => {
    item.style.zIndex = String(n - i)
    item.style.setProperty('--i', String(i))
  })
}

/**
 * Sends the top photo to the back. Synchronous; motion (if any) is layered on
 * by initPile through the `pile:shuffle` event.
 * @param {HTMLElement} el pile section
 * @param {number} [dir] -1 = flung left, 1 = flung right
 */
function shuffle(el, dir = 1) {
  const stage = el.querySelector('.pile__stage')
  const top = stage?.firstElementChild
  if (!top || stage.children.length < 2) return
  stage.append(top)
  restack(stage)
  const live = el.querySelector('.pile__live')
  const next = stage.firstElementChild?.querySelector('img')
  if (live && next) live.textContent = `foto do topo: ${next.alt}`
  el.dispatchEvent(new CustomEvent('pile:shuffle', { detail: { item: top, dir } }))
}

function wireSwipe(el, stage) {
  let start = null
  stage.addEventListener('pointerdown', (e) => {
    const stack = el.classList.contains('pile--stack')
    if (e.pointerType !== 'touch' && !stack) return
    // Scatter mode with physics: Draggable owns touch drags, so no swipe.
    if (el.classList.contains('pile--live') && !stack) return
    start = { x: e.clientX, y: e.clientY, id: e.pointerId }
  })
  const end = (e) => {
    if (!start || e.pointerId !== start.id) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    start = null
    if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) > Math.abs(dy) * 1.2) shuffle(el, dx < 0 ? -1 : 1)
  }
  stage.addEventListener('pointerup', end)
  // touch-action: pan-y lets the page scroll vertically; the browser then
  // cancels the pointer — that is a scroll, not a swipe.
  stage.addEventListener('pointercancel', () => { start = null })
}

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{src:string, alt:string, w:number, h:number, camera?:string}[]} images
 */
export function renderPile(el, images) {
  el.classList.add('pile')
  el.replaceChildren()
  const list = (images ?? []).filter(Boolean)

  const head = node('div', 'pile__head')
  const title = node('h2', 'pile__title display')
  title.append('brinca aí ')
  const glyph = node('span', 'pile__glyph', '✹')
  title.append(glyph, ' arrasta as fotos')
  head.append(title)
  if (list.length > 1) {
    head.append(node('p', 'pile__hint', 'no celular: desliza a foto de cima pro lado'))
  }
  el.append(head)

  if (!list.length) return

  const stage = node('ul', 'pile__stage')
  stage.setAttribute('role', 'list')
  stage.setAttribute('aria-label', 'pilha de fotos')
  const cols = Math.min(4, Math.max(2, Math.ceil(list.length / 2)))
  const rand = seeded(list.length * 7919 + 17)
  list.forEach((ref, i) => stage.append(itemEl(ref, i, cols, rand)))
  restack(stage)
  el.append(stage)

  const live = node('p', 'pile__live sr-only')
  live.setAttribute('aria-live', 'polite')
  el.append(live)

  if (list.length > 1) {
    const btn = node('button', 'pile__shuffle', 'embaralhar ✹')
    btn.type = 'button'
    btn.setAttribute('data-shuffle', '')
    btn.addEventListener('click', () => shuffle(el, 1))
    el.append(btn)
    wireSwipe(el, stage)
  }
}

/* ---------- motion ---------- */

const baseRotation = (item) => Number(item.dataset.r) || 0

function flingIn(item, dir) {
  // The photo is already at the back of the stack; it slides in from the
  // side it was flung to and tucks under the pile.
  const w = item.offsetWidth || 240
  const x0 = Number(gsap.getProperty(item, 'x')) || 0
  const r0 = baseRotation(item)
  gsap.fromTo(
    item,
    { x: x0 + dir * w * 1.1, rotation: r0 + dir * 24 },
    { x: x0, rotation: r0, duration: 0.75, ease: 'expo.out', overwrite: 'auto' },
  )
}

/** Adds physics. Call through safeInit. @param {HTMLElement} el */
export function initPile(el) {
  if (prefersReducedMotion()) return
  const stage = el.querySelector('.pile__stage')
  if (!stage) return
  const items = [...stage.children]
  const coarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches)

  // Rotation moves from CSS `rotate` into GSAP's transform so drag deltas stay
  // in screen space.
  el.classList.add('pile--live')
  items.forEach((item) => gsap.set(item, { rotation: baseRotation(item) }))

  el.addEventListener('pile:shuffle', (e) => {
    const { item, dir } = e.detail ?? {}
    if (item) flingIn(item, dir || 1)
  })

  // Drop in: photos land on the table one by one (from visible, slightly
  // lifted state — nothing starts hidden).
  gsap.from(items, {
    y: -40,
    scale: 1.08,
    duration: 0.9,
    ease: 'back.out(1.6)',
    stagger: { each: 0.06, from: 'end' },
    scrollTrigger: { trigger: stage, start: 'top 80%', once: true },
  })

  if (coarse) {
    el.classList.add('pile--stack')
    return
  }

  Draggable.create(items, {
    type: 'x,y',
    bounds: stage,
    edgeResistance: 0.7,
    inertia: true,
    zIndexBoost: false,
    onPress() {
      // Bring to front visually now; reorder the DOM on release so the
      // pointer capture is never disturbed mid-press.
      this.target.style.zIndex = String(items.length + 10)
      gsap.killTweensOf(this.target, 'x,y')
      gsap.to(this.target, { scale: 1.05, duration: 0.3, ease: 'power3.out' })
    },
    onDrag() {
      // Lean into the direction of travel, like a print sliding on a table.
      const tilt = gsap.utils.clamp(-14, 14, this.deltaX * 0.6)
      gsap.to(this.target, { rotation: baseRotation(this.target) + tilt, duration: 0.5, ease: 'power3.out', overwrite: 'auto' })
    },
    onRelease() {
      stage.prepend(this.target)
      restack(stage)
      gsap.to(this.target, { scale: 1, rotation: baseRotation(this.target), duration: 0.7, ease: 'power3.out' })
    },
  })
}

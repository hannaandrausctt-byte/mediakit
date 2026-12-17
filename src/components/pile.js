// Playground: a loose pile of lifestyle/portrait prints you can throw around
// (Jorge Riera). DOM order is stacking order: the FIRST item is on top.
//
// renderPile() writes the final, fully visible pile AND wires the essentials
// that must work without motion: the "embaralhar ✹" button reorders EVERY
// photo at random (the top one always changes), and the swipe sends the top
// photo to the back (first child -> last child).
// initPile() is the optional motion layer (call through safeInit): Draggable +
// inertia in the scattered layout, a fling animation when the top photo is
// swiped away, and the shuffle animation (scatter: every print flies to a new
// spot; stack: a quick riffle). Under reduced motion it does nothing: the
// shuffle reorders instantly and CSS shows a static layout.
//
// Two layouts, chosen by STACK_QUERY (kept in sync with pile.css):
//   stack   — touch or narrow screens: one centred stack, swipe to shuffle,
//             the button sits below it;
//   scatter — wide fine-pointer screens: prints spread over the stage, every
//             one kept inside it (CSS clamps; Draggable bounds on resize).
import { imageEl } from '../lib/media.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { gsap, Draggable } from '../lib/drag.js'
import '../styles/pile.css'

const SIZES = '(max-width: 700px) min(70vw, 320px), (max-width: 1100px) 30vw, 20vw'
const SWIPE_MIN = 40 // px of horizontal travel that counts as a swipe
const STACK_QUERY = '(pointer: coarse), (max-width: 700px)'

const stackQuery = () => {
  try {
    return window.matchMedia?.(STACK_QUERY) ?? null
  } catch {
    return null
  }
}
const isStack = (el) => el.classList.contains('pile--stack') || Boolean(stackQuery()?.matches)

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

/** Loose grid the scatter is laid on: 2–4 columns. */
function gridFor(n) {
  const cols = Math.min(4, Math.max(2, Math.ceil(n / 2)))
  return { cols, rows: Math.ceil(n / cols) }
}

/**
 * Scatter spot for the i-th print: the cell centre of a loose grid (odd rows
 * nudged sideways) plus jitter, so photos overlap but none hides another
 * completely. pile.css clamps --x/--y so every print stays inside the stage.
 */
function scatterSpot(i, cols, rows, rand) {
  const col = i % cols
  const row = Math.floor(i / cols)
  return {
    x: round(((col + 0.5) / cols) * 100 + (row % 2 ? 5 : -5) + (rand() - 0.5) * 8),
    y: round(((row + 0.5) / rows) * 100 + (rand() - 0.5) * 10),
    r: round((rand() - 0.5) * 18),
  }
}

function setSpot(li, { x, y, r }) {
  li.style.setProperty('--x', `${x}%`)
  li.style.setProperty('--y', `${y}%`)
  li.style.setProperty('--r', `${r}deg`)
  li.dataset.r = String(r)
}

function itemEl(ref, i, cols, rows, rand) {
  const li = node('li', 'pile__item')
  li.dataset.cursor = 'arrasta'
  // Scatter: see scatterSpot. Stack: centred with a little jitter (--jx, --jy).
  setSpot(li, scatterSpot(i, cols, rows, rand))
  li.style.setProperty('--jx', `${round((rand() - 0.5) * 26)}px`)
  li.style.setProperty('--jy', `${round((rand() - 0.5) * 22)}px`)
  if (ref.w && ref.h) li.style.setProperty('--ar', String(round(ref.h / ref.w, 3)))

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

// While initPile animates a shuffle it sets data-shuffling on the section;
// new shuffles and swipes are ignored until the prints have settled.
const busy = (el) => el.hasAttribute('data-shuffling')

/**
 * Fisher–Yates over a copy of `items`. With 2+ items the first one always
 * changes (so the order always differs from the old one).
 * @template T
 * @param {T[]} items
 * @param {() => number} [rand]
 * @returns {T[]}
 */
function shuffledOrder(items, rand = Math.random) {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  if (a.length > 1 && a[0] === items[0]) {
    const j = 1 + Math.floor(rand() * (a.length - 1))
    ;[a[0], a[j]] = [a[j], a[0]]
  }
  return a
}

function announce(el, text) {
  const live = el.querySelector('.pile__live')
  if (!live) return
  // The same text twice in a row is not re-announced: alternate a trailing
  // no-break space so every shuffle is spoken.
  live.textContent = live.textContent === text ? `${text}\u00a0` : text
}

/**
 * Reorders EVERY photo at random. Synchronous (DOM order = stacking order);
 * motion (if any) is layered on by initPile through `pile:shuffleall`, whose
 * detail carries the previous order.
 * @param {HTMLElement} el pile section
 */
function shuffleAll(el) {
  if (busy(el)) return
  const stage = el.querySelector('.pile__stage')
  const before = stage ? [...stage.children] : []
  if (before.length < 2) return
  stage.append(...shuffledOrder(before))
  restack(stage)
  announce(el, 'fotos embaralhadas')
  el.dispatchEvent(new CustomEvent('pile:shuffleall', { detail: { before } }))
}

/**
 * Sends the top photo to the back (swipe). Synchronous; motion (if any) is
 * layered on by initPile through the `pile:shuffle` event.
 * @param {HTMLElement} el pile section
 * @param {number} [dir] -1 = flung left, 1 = flung right
 */
function shuffle(el, dir = 1) {
  if (busy(el)) return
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
    const stack = isStack(el)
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
  const glyph = node('span', 'pile__glyph spin', '✹')
  glyph.setAttribute('aria-hidden', 'true')
  title.append(glyph, ' mexe nas fotos')
  head.append(title)
  if (list.length > 1) {
    head.append(node('p', 'pile__hint', 'desliza a foto de cima pro lado'))
  }
  el.append(head)

  if (!list.length) return

  const stage = node('ul', 'pile__stage')
  stage.setAttribute('role', 'list')
  stage.setAttribute('aria-label', 'pilha de fotos')
  const { cols, rows } = gridFor(list.length)
  const rand = seeded(list.length * 7919 + 17)
  list.forEach((ref, i) => stage.append(itemEl(ref, i, cols, rows, rand)))
  restack(stage)
  el.append(stage)

  const live = node('p', 'pile__live sr-only')
  live.setAttribute('aria-live', 'polite')
  el.append(live)

  if (list.length > 1) {
    const btn = node('button', 'pile__shuffle', 'embaralhar ')
    const g = node('span', null, '✹')
    g.setAttribute('aria-hidden', 'true')
    btn.append(g)
    btn.type = 'button'
    btn.setAttribute('data-shuffle', '')
    btn.addEventListener('click', () => shuffleAll(el))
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

const num = (item, prop) => Number(gsap.getProperty(item, prop)) || 0

/**
 * Scatter: every print lifts, flies to a new random spot (new --x/--y/--r,
 * clamped inside the stage by pile.css) and settles. FLIP: the layout box
 * jumps to the new spot at once and a GSAP offset carries the print there.
 * @param {HTMLElement[]} items new order (first = top)
 */
function scatterShuffle(items, done) {
  const n = items.length
  const { cols, rows } = gridFor(n)
  // read, then write, then read again: two layouts instead of one per print
  const from = items.map((item) => ({
    x: item.offsetLeft + num(item, 'x'),
    y: item.offsetTop + num(item, 'y'),
    r: num(item, 'rotation'),
  }))
  const spots = items.map((item, k) => {
    const s = scatterSpot(k, cols, rows, Math.random)
    setSpot(item, s)
    return s
  })
  const each = Math.min(0.045, 0.2 / Math.max(1, n - 1))
  const tl = gsap.timeline({ onComplete: done, onInterrupt: done })
  items.forEach((item, k) => {
    const f = from[k]
    gsap.set(item, { x: f.x - item.offsetLeft, y: f.y - item.offsetTop, rotation: f.r })
    const at = k * each
    tl.to(item, { scale: 1.08, duration: 0.2, ease: 'power2.out' }, at)
      .to(item, { x: 0, y: 0, duration: 0.6, ease: 'power3.inOut' }, at)
      .to(item, { rotation: spots[k].r, duration: 0.62, ease: 'back.out(1.8)' }, at)
      .to(item, { scale: 1, duration: 0.3, ease: 'power2.inOut' }, at + 0.38)
  })
}

/**
 * Stack: a quick riffle — the prints fan out sideways under the OLD stacking,
 * then close back into the centred stack in the new order (new top visible).
 * @param {HTMLElement} stage
 * @param {HTMLElement[]} before previous order
 */
function riffle(stage, before, done) {
  const n = before.length
  before.forEach((item, i) => { item.style.zIndex = String(n - i) })
  const items = [...stage.children]
  const reach = Math.min(90, (stage.clientWidth || 320) * 0.22)
  const out = Math.min(0.02, 0.12 / Math.max(1, n - 1))
  const back = Math.min(0.03, 0.15 / Math.max(1, n - 1))
  const tl = gsap.timeline({ onComplete: done, onInterrupt: done })
  before.forEach((item, i) => {
    const side = i % 2 ? 1 : -1
    tl.to(item, {
      x: side * reach * (0.5 + Math.random() * 0.5),
      y: -4 - Math.random() * 8,
      rotation: baseRotation(item) + side * (5 + Math.random() * 7),
      duration: 0.26,
      ease: 'power2.out',
    }, i * out)
  })
  const close = 0.26 + (n - 1) * out + 0.04
  tl.call(() => restack(stage), null, close)
  items.forEach((item, k) => {
    tl.to(item, { x: 0, y: 0, rotation: baseRotation(item), duration: 0.42, ease: 'back.out(1.6)' }, close + k * back)
  })
}

/** Adds physics. Call through safeInit. @param {HTMLElement} el */
export function initPile(el) {
  if (prefersReducedMotion()) return
  const stage = el.querySelector('.pile__stage')
  if (!stage) return
  const items = [...stage.children]

  // Rotation moves from CSS `rotate` into GSAP's transform so drag deltas stay
  // in screen space.
  el.classList.add('pile--live')
  items.forEach((item) => gsap.set(item, { rotation: baseRotation(item) }))

  el.addEventListener('pile:shuffle', (e) => {
    const { item, dir } = e.detail ?? {}
    if (item) flingIn(item, dir || 1)
  })

  // Shuffle everything: the DOM is already in its new order; animate it.
  el.addEventListener('pile:shuffleall', (e) => {
    const before = e.detail?.before ?? items
    if (dropIn) {
      // a print still waiting to drop in must not keep its lifted offset
      dropIn.scrollTrigger?.kill()
      dropIn.progress(1).kill()
      dropIn = null
    }
    const now = [...stage.children]
    gsap.killTweensOf(now)
    el.setAttribute('data-shuffling', '')
    let finished = false
    let safety = 0
    const done = () => {
      if (finished) return
      finished = true
      clearTimeout(safety)
      el.removeAttribute('data-shuffling')
    }
    // never leave the button dead if a tween is killed mid-flight
    safety = setTimeout(done, 2000)
    if (el.classList.contains('pile--stack')) riffle(stage, before, done)
    else scatterShuffle(now, done)
  })

  // Drop in: photos land on the table one by one (from visible, slightly
  // lifted state — nothing starts hidden).
  let dropIn = gsap.from(items, {
    y: -40,
    scale: 1.08,
    duration: 0.9,
    ease: 'back.out(1.6)',
    stagger: { each: 0.06, from: 'end' },
    scrollTrigger: { trigger: stage, start: 'top 80%', once: true },
  })

  let drags = null
  const createDrags = () =>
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

  // Layout follows STACK_QUERY live (rotate a tablet, resize a window).
  const mq = stackQuery()
  let mode = null
  const apply = () => {
    const stack = Boolean(mq?.matches)
    el.classList.toggle('pile--stack', stack)
    if (mode !== null && mode !== stack) {
      // Thrown offsets belong to the old layout; the new one starts neat.
      gsap.killTweensOf(items, 'x,y')
      gsap.set(items, { x: 0, y: 0 })
    }
    mode = stack
    if (stack) {
      drags?.forEach((d) => d.disable())
    } else if (drags) {
      drags.forEach((d) => d.enable())
      keepInside()
    } else {
      drags = createDrags()
    }
  }
  // After a resize the stage may be smaller than where a print was thrown:
  // pull every print back inside it.
  const keepInside = () => {
    if (!drags || el.classList.contains('pile--stack')) return
    drags.forEach((d) => {
      try {
        d.applyBounds(stage)
      } catch {
        /* layout not measurable (detached): nothing to keep inside */
      }
    })
  }
  apply()
  mq?.addEventListener?.('change', apply)
  let raf = 0
  window.addEventListener('resize', () => {
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(keepInside)
  }, { passive: true })
}

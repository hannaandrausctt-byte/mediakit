// Hero: giant name (Josué) with a strip of photos drifting behind it (ViV),
// roles line and a playful ✹ (Jorge Riera).
// renderHero() writes final, fully visible DOM. animateHero() only adds motion;
// every hidden start state lives inside gsap.from() calls below.
import { imageEl } from '../lib/media.js'
import { gsap, ScrollTrigger } from '../lib/motion.js'
import '../styles/hero.css'

const SIZES = {
  portfolio: '(max-width: 700px) 34vw, 18vw',
  kit: '(max-width: 700px) 46vw, 26vw',
}

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const filled = (v) => typeof v === 'string' && v.trim() !== ''

function wordsInto(parent, title) {
  title.trim().split(/\s+/).forEach((word, i) => {
    if (i > 0) parent.append(' ')
    const w = node('span', 'hero__word')
    w.setAttribute('aria-hidden', 'true')
    for (const ch of word) w.append(node('span', 'hero__char', ch))
    parent.append(w)
  })
}

function nameEl(title) {
  const h1 = node('h1', 'hero__name display')
  // Screen readers get the name once, from aria-label; the per-letter spans
  // (needed for the rise-in) are hidden from the accessibility tree.
  h1.setAttribute('aria-label', title)
  wordsInto(h1, title)
  return h1
}

/* ---------- hollow name inside each photo ----------
   Every strip card (clones too) holds its own aria-hidden copy of the name
   (.hero__ghost): transparent fill + stroke, absolutely positioned inside the
   card, whose overflow:hidden clips it to that photo. Each frame the copy gets
   the inverse of the card's on-screen transform (strip intro shift, track
   drift + skew, kit frame rotation) composed with the h1's position, so its
   letters sit exactly on top of the fixed solid h1. Each card also gets a
   data-tone from its photo's luminance: light photo -> dark stroke, dark photo
   -> white stroke. */

function ghostEl(title) {
  const d = node('div', 'hero__name hero__ghost display')
  d.setAttribute('aria-hidden', 'true')
  wordsInto(d, title)
  return d
}

/** Rec. 709 luminance (0..1) of a photo -> stroke tone. */
export const toneFromLuma = (l) => (l > 0.55 ? 'light' : 'dark')

// 2D affine matrices as [a, b, c, d, e, f] (CSS matrix() order):
// x' = a x + c y + e, y' = b x + d y + f.
const ID = [1, 0, 0, 1, 0, 0]
export function mul(m, n) {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ]
}
export function invert(m) {
  const [a, b, c, d, e, f] = m
  const det = a * d - b * c || 1
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det]
}
const T = (x, y) => [1, 0, 0, 1, x, y]
const around = (m, ox, oy) => mul(mul(T(ox, oy), m), T(-ox, -oy))

const angle = (v) => {
  const n = parseFloat(v) || 0
  if (/rad$/.test(v)) return n
  if (/turn$/.test(v)) return n * 2 * Math.PI
  return (n * Math.PI) / 180
}

/**
 * Parses the 2D part of an inline CSS transform (what GSAP writes: translate,
 * translate3d, rotate, skew, scale, matrix). Percentages resolve against the
 * element's own w/h. Unknown functions are ignored.
 */
export function parseTransform(str, w = 0, h = 0) {
  let m = ID
  if (!str || str === 'none') return m
  const len = (v, ref) => (/%$/.test(v) ? (parseFloat(v) / 100) * ref : parseFloat(v) || 0)
  for (const [, fn, raw] of str.matchAll(/([a-zA-Z0-9]+)\(([^)]*)\)/g)) {
    const a = raw.split(/[\s,]+/).filter(Boolean)
    let t = ID
    switch (fn) {
      case 'translate': case 'translate3d': t = T(len(a[0], w), len(a[1] ?? '0', h)); break
      case 'translateX': t = T(len(a[0], w), 0); break
      case 'translateY': t = T(0, len(a[0], h)); break
      case 'rotate': case 'rotateZ': {
        const r = angle(a[0]); t = [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]; break
      }
      case 'skew': t = [1, Math.tan(angle(a[1] ?? '0')), Math.tan(angle(a[0])), 1, 0, 0]; break
      case 'skewX': t = [1, 0, Math.tan(angle(a[0])), 1, 0, 0]; break
      case 'skewY': t = [1, Math.tan(angle(a[0])), 0, 1, 0, 0]; break
      case 'scale': { const sx = parseFloat(a[0]); t = [sx, 0, 0, parseFloat(a[1] ?? a[0]), 0, 0]; break }
      case 'scaleX': t = [parseFloat(a[0]), 0, 0, 1, 0, 0]; break
      case 'scaleY': t = [1, 0, 0, parseFloat(a[0]), 0, 0]; break
      case 'matrix': t = a.slice(0, 6).map(Number); break
      default: break
    }
    m = mul(m, t)
  }
  return m
}

const cardsOf = (el) => [...(el.querySelector('.hero__track')?.children ?? [])]

/** Sets data-tone on every card (source + clones) showing photo `index`. */
export function applyTone(el, index, luma) {
  const tone = toneFromLuma(luma)
  for (const card of cardsOf(el)) if (card.dataset.i === String(index)) card.dataset.tone = tone
  return tone
}

// Per-row Rec. 709 luminance of what the card shows (object-fit: cover crop),
// sampled at ROWS x ROWS. Same-origin media, so the canvas is never tainted.
const ROWS = 24
function rowLumas(img, canvas) {
  const nw = img.naturalWidth
  const nh = img.naturalHeight
  if (!nw || !nh) return null
  const bw = img.clientWidth || nw
  const bh = img.clientHeight || nh
  const s = Math.max(bw / nw, bh / nh)
  const sw = bw / s
  const sh = bh / s
  canvas.width = ROWS
  canvas.height = ROWS
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(img, (nw - sw) / 2, (nh - sh) / 2, sw, sh, 0, 0, ROWS, ROWS)
  const { data } = ctx.getImageData(0, 0, ROWS, ROWS)
  const rows = new Array(ROWS).fill(0)
  for (let y = 0; y < ROWS; y++) {
    let sum = 0
    for (let x = 0; x < ROWS; x++) {
      const p = (y * ROWS + x) * 4
      sum += (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255
    }
    rows[y] = sum / ROWS
  }
  return rows
}

/** Average of per-row lumas, rows the name crosses (from..to, 0..1) weighted 1, the rest 0.3. */
export function bandLuma(rows, from = 0, to = 1) {
  let sum = 0
  let weight = 0
  rows.forEach((l, i) => {
    const mid = (i + 0.5) / rows.length
    const w = mid >= from && mid <= to ? 1 : 0.3
    sum += l * w
    weight += w
  })
  return weight ? sum / weight : 0
}

// Controller per hero: measure() caches geometry (on render, resize, font
// load, clone rebuild); sync() is the cheap per-frame part (no layout reads).
const controllers = new WeakMap()
function bindGhosts(el) {
  controllers.get(el)?.destroy()
  controllers.delete(el)
  const h1 = el.querySelector('h1.hero__name')
  const strip = el.querySelector('.hero__strip')
  const track = strip?.querySelector('.hero__track')
  if (!h1 || !track || typeof window === 'undefined') return null

  let geo = null // cached geometry, F = track's untransformed top-left
  const last = new WeakMap() // card -> last written vars
  const lumas = new Map() // photo index -> per-row lumas
  let band = [0, 1]
  let canvas = null

  const decide = (i) => {
    const rows = lumas.get(i)
    if (rows) applyTone(el, i, bandLuma(rows, band[0], band[1]))
  }

  const sample = (img) => {
    const card = img?.closest?.('.hero__item')
    const i = card?.dataset.i
    if (i == null || lumas.has(i) || !img.complete || !img.naturalWidth) return
    try {
      canvas ??= document.createElement('canvas')
      const rows = rowLumas(img, canvas)
      if (!rows) return
      lumas.set(i, rows)
      decide(i)
    } catch {
      // Tainted / unsupported canvas: keep the default (white) stroke.
    }
  }

  const measure = () => {
    const h = h1.getBoundingClientRect()
    if (!h.height || !track.getBoundingClientRect().height) {
      el.classList.remove('hero--hollow')
      geo = null
      return
    }
    const cards = cardsOf(el)
    // Reads: rotations first (style), then untransformed boxes (one layout).
    const rots = cards.map((c) => getComputedStyle(c).rotate)
    el.classList.add('hero--measure')
    const t = track.getBoundingClientRect()
    const s = strip.getBoundingClientRect()
    const h1r = h1.getBoundingClientRect()
    const boxes = cards.map((c) => c.getBoundingClientRect())
    el.classList.remove('hero--measure')

    geo = {
      hx: h1r.left - t.left,
      hy: h1r.top - t.top,
      tw: t.width,
      th: t.height,
      sx: s.left - t.left,
      sy: s.top - t.top,
      sw: s.width,
      sh: s.height,
      cards: cards.map((card, k) => {
        const b = boxes[k]
        const x = b.left - t.left
        const y = b.top - t.top
        const r = rots[k] && rots[k] !== 'none' ? angle(rots[k].split(/\s+/).pop()) : 0
        const rot = [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]
        const local = mul(T(x, y), around(rot, b.width / 2, b.height / 2))
        return { card, inv: invert(local), cx: x + b.width / 2, cy: y + b.height / 2, w: b.width }
      }),
    }
    // Writes.
    el.style.setProperty('--name-w', `${h1r.width.toFixed(2)}px`)
    const first = boxes[0]
    if (first?.height) {
      const top = h1r.top - first.top
      band = [top / first.height, (top + h1r.height) / first.height]
    }
    for (const i of lumas.keys()) decide(i)
    el.classList.add('hero--hollow')
    sync(true)
  }

  // Per frame: parse two inline transforms, one matrix product per card,
  // CSS-var writes only for cards near the visible strip and only on change.
  const sync = (force = false) => {
    if (!geo) return
    const g = geo
    const stripM = around(parseTransform(strip.style.transform, g.sw, g.sh), g.sx + g.sw / 2, g.sy + g.sh / 2)
    const trackM = around(parseTransform(track.style.transform, g.tw, g.th), g.tw / 2, g.th / 2)
    const view = mul(stripM, trackM)
    const common = mul(invert(view), T(g.hx, g.hy))
    for (const c of g.cards) {
      const x = view[0] * c.cx + view[2] * c.cy + view[4]
      if (!force && (x + c.w < g.sx - c.w || x - c.w > g.sx + g.sw + c.w)) continue
      const m = mul(c.inv, common)
      const nx = `${m[4].toFixed(2)}px`
      const ny = `${m[5].toFixed(2)}px`
      const lin = Math.abs(m[0] - 1) + Math.abs(m[1]) + Math.abs(m[2]) + Math.abs(m[3] - 1) < 1e-4
        ? 'scale(1)'
        : `matrix(${m.slice(0, 4).map((v) => v.toFixed(5)).join(', ')}, 0, 0)`
      const prev = last.get(c.card)
      if (prev && prev[0] === nx && prev[1] === ny && prev[2] === lin) continue
      last.set(c.card, [nx, ny, lin])
      c.card.style.setProperty('--nx', nx)
      c.card.style.setProperty('--ny', ny)
      c.card.style.setProperty('--nl', lin)
    }
  }

  let frame = 0
  const schedule = () => {
    if (typeof requestAnimationFrame !== 'function') return measure()
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(measure)
  }

  const onLoad = (e) => { if (e.target?.tagName === 'IMG') sample(e.target) }
  track.addEventListener('load', onLoad, true) // load doesn't bubble; capture covers clones
  track.querySelectorAll('img').forEach(sample)

  const cleanups = [() => track.removeEventListener('load', onLoad, true)]
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(schedule)
    ro.observe(el)
    ro.observe(h1)
    ro.observe(track)
    cleanups.push(() => ro.disconnect())
  }
  window.addEventListener('resize', schedule)
  cleanups.push(() => window.removeEventListener('resize', schedule))
  document.fonts?.ready?.then(schedule).catch(() => {})
  schedule()

  const ctrl = {
    measure,
    sync,
    destroy() {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
      cleanups.forEach((fn) => fn())
    },
  }
  controllers.set(el, ctrl)
  return ctrl
}

function stripEl(images, variant, title) {
  const strip = node('div', 'hero__strip')
  const track = node('ul', 'hero__track')
  track.setAttribute('role', 'list')
  images.forEach((ref, i) => {
    const li = node('li', 'hero__item')
    li.dataset.i = String(i)
    li.append(imageEl(ref, { sizes: SIZES[variant], eager: i === 0 }), ghostEl(title))
    track.append(li)
  })
  strip.append(track)
  return strip
}

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{title:string, roles:string, line?:string, base?:string, strip?:object[], images?:object[]}} hero
 * @param {{variant?: 'portfolio' | 'kit'}} [opts]
 */
export function renderHero(el, hero, { variant = 'portfolio' } = {}) {
  el.classList.add('hero', `hero--${variant}`)
  el.classList.remove('hero--hollow')
  el.replaceChildren()

  const images = (variant === 'kit' ? hero.images ?? hero.strip : hero.strip ?? hero.images) ?? []

  el.append(nameEl(hero.title ?? ''))

  const meta = node('div', 'hero__meta')
  if (filled(hero.roles)) {
    const roles = node('p', 'hero__roles display', `${hero.roles.trim()} `)
    const glyph = node('span', 'hero__glyph')
    glyph.setAttribute('aria-hidden', 'true')
    glyph.setAttribute('data-cursor', 'gira')
    glyph.append(node('span', 'hero__glyph-spin spin', '✹'))
    roles.append(glyph)
    meta.append(roles)
  }
  const aside = node('div', 'hero__aside')
  if (filled(hero.line)) aside.append(node('p', 'hero__line', hero.line.trim()))
  if (filled(hero.base)) {
    const base = node('p', 'hero__base', hero.base.trim())
    base.setAttribute('data-base', '')
    aside.append(base)
  }
  if (aside.childElementCount) meta.append(aside)
  if (meta.childElementCount) el.append(meta)

  if (images.length) el.append(stripEl(images, variant, hero.title ?? ''))
  bindGhosts(el) // also drops listeners from a previous render
}

/**
 * Kit intro paragraph (kit.intro) rendered right under the kit hero.
 * Decorative ✹ glyphs are hidden from assistive tech.
 * @param {HTMLElement} el container (its content is replaced)
 * @param {string} text
 */
export function renderIntro(el, text) {
  el.classList.add('hero-intro')
  el.replaceChildren()
  if (!filled(text)) {
    el.hidden = true
    return
  }
  el.hidden = false
  const p = node('p', 'hero-intro__text')
  text.trim().split(/(✹)/).forEach((part) => {
    if (part === '✹') {
      const g = node('span', 'hero-intro__glyph', '✹')
      g.setAttribute('aria-hidden', 'true')
      p.append(g)
    } else if (part) p.append(part)
  })
  el.append(p)
}

/* ---------- motion ---------- */

const BASE_SPEED = 42 // px/s idle drift
const MAX_BOOST = 1400 // px/s extra while scrolling fast
const MAX_SKEW = 7 // deg

function loopStrip(el) {
  const strip = el.querySelector('.hero__strip')
  const track = strip?.querySelector('.hero__track')
  const originals = track ? [...track.children] : []
  if (!originals.length) return

  let period = 0
  let offset = 0
  let dir = 1 // 1 = drifting left, -1 = right
  let boost = 0
  let active = true
  let lastWidth = -1

  // Clone the set until the track covers the viewport plus one period, so
  // wrapping the offset by `period` is seamless. Clones are decorative.
  const build = () => {
    const width = strip.clientWidth
    if (width === lastWidth) return
    lastWidth = width
    track.querySelectorAll('[data-clone]').forEach((c) => c.remove())
    const cloneSet = () =>
      originals.forEach((li) => {
        const c = li.cloneNode(true)
        c.setAttribute('data-clone', '')
        c.setAttribute('aria-hidden', 'true')
        c.querySelectorAll('img').forEach((img) => {
          img.alt = ''
          img.setAttribute('loading', 'lazy')
          img.removeAttribute('fetchpriority')
        })
        track.append(c)
      })
    cloneSet()
    const firstClone = track.querySelector('[data-clone]')
    period = firstClone.offsetLeft - originals[0].offsetLeft
    if (period <= 0) return
    const sets = Math.ceil(width / period) + 1
    for (let i = 1; i < sets; i++) cloneSet()
    offset %= period
    controllers.get(el)?.measure() // clones carry their own hollow copy
  }
  build()

  const setX = gsap.quickSetter(track, 'x', 'px')
  const skewTo = gsap.quickTo(track, 'skewX', { duration: 0.6, ease: 'power3.out' })

  gsap.ticker.add((time, deltaTime) => {
    if (!active || period <= 0) return
    const dt = Math.min(deltaTime, 64) / 1000
    boost *= Math.pow(0.04, dt) // decays to ~4% per second
    offset = (((offset + dir * (BASE_SPEED + boost) * dt) % period) + period) % period
    setX(-offset)
    controllers.get(el)?.sync() // hollow copies follow, same frame
  })

  ScrollTrigger.create({
    trigger: el,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => { active = self.isActive },
    onUpdate: (self) => {
      const v = self.getVelocity()
      if (!v) return
      dir = v > 0 ? 1 : -1
      boost = Math.min(MAX_BOOST, Math.max(boost, Math.abs(v) * 0.5))
      skewTo(gsap.utils.clamp(-MAX_SKEW, MAX_SKEW, -v / 280))
    },
  })
  ScrollTrigger.addEventListener('scrollEnd', () => skewTo(0))

  let resizeTimer
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(build, 200)
  })
}

function playfulGlyph(el) {
  const glyph = el.querySelector('.hero__glyph')
  const spinner = glyph?.querySelector('.hero__glyph-spin')
  if (!spinner) return

  // Idle spin is the CSS `.spin` animation (contract 3). Tap / click: a burst
  // of spin that eases back to idle speed, by tweening the CSS animation's
  // playbackRate (Web Animations); skipped where getAnimations is missing.
  const spinAnim = () => spinner.getAnimations?.().find((a) => a.animationName === 'spin')
  glyph.addEventListener('pointerdown', () => {
    const anim = spinAnim()
    if (!anim) return
    gsap.fromTo(anim, { playbackRate: 22 }, { playbackRate: 1, duration: 2.2, ease: 'power3.out', overwrite: true })
  })

  // Fine pointers: the glyph leans and drifts towards the cursor.
  if (!window.matchMedia?.('(pointer: fine)').matches) return
  const x = gsap.quickTo(glyph, 'x', { duration: 0.7, ease: 'power3.out' })
  const y = gsap.quickTo(glyph, 'y', { duration: 0.7, ease: 'power3.out' })
  const tilt = gsap.quickTo(glyph, 'rotation', { duration: 0.9, ease: 'power3.out' })
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    const r = glyph.getBoundingClientRect()
    const dx = e.clientX - (r.left + r.width / 2)
    const dy = e.clientY - (r.top + r.height / 2)
    const dist = Math.hypot(dx, dy) || 1
    const pull = Math.min(1, dist / 600) * r.width * 0.22
    x((dx / dist) * pull)
    y((dy / dist) * pull)
    tilt(gsap.utils.clamp(-35, 35, dx / 18))
  }, { passive: true })
}

/** Adds motion to a rendered hero. Call through safeInit. @param {HTMLElement} el */
export function animateHero(el) {
  const solid = el.querySelector('h1.hero__name')
  const words = solid?.querySelectorAll('.hero__word') ?? []
  const chars = solid?.querySelectorAll('.hero__char') ?? []
  const strip = el.querySelector('.hero__strip')
  const meta = el.querySelectorAll('.hero__roles, .hero__aside > *')

  // Letters rise from behind a clip line (Josué). The clip only exists for the
  // duration of the intro and is removed afterwards. Only the solid h1 rises;
  // the hollow copies live inside the photo cards and fade in with the strip.
  gsap.set(words, { clipPath: 'inset(-0.4em -0.3em 0 -0.3em)' })
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
  if (chars.length) tl.from(chars, { yPercent: 115, rotation: 7, duration: 1.3, stagger: 0.045 }, 0.1)
  if (strip) tl.from(strip, { opacity: 0, xPercent: 6, duration: 1.6, ease: 'power3.out' }, 0)
  if (meta.length) tl.from(meta, { y: 28, opacity: 0, duration: 1, stagger: 0.08 }, 0.55)
  tl.eventCallback('onComplete', () => gsap.set(words, { clearProps: 'clipPath' }))

  loopStrip(el)
  playfulGlyph(el)
}

// Projects: an index list grouped by group (fotografia / vídeo, in content
// order; labels come lowercase from content) — name · category — with a cover
// preview, and a full-screen gallery dialog per project.
//
// Interaction (works without animation; motion is only the extra layer):
// - mouse/pen with hover: a floating cover follows the pointer over the list;
//   click opens the project.
// - touch: first tap expands the cover inside the row, second tap opens.
//   The open happens on the CLICK that follows the second tap (never on
//   pointerup): a dialog opened on pointerup would receive that compatibility
//   click itself and close again at once.
// - keyboard / assistive tech (click with no pointer): opens directly.
import { imageEl, videoEl, hydratePosters, playWhenVisible } from '../lib/media.js'
import { gsap, prefersReducedMotion } from '../lib/motion.js'
import '../styles/projects.css'

const TOUCH_CLICK_WINDOW = 700 // ms: the compatibility click that follows a touch tap
const BACKDROP_GUARD = 400 // ms after opening during which backdrop clicks are ignored
const SCROLL_RESET = 80 // px of page scroll that collapses a touch preview

const SIZES = {
  float: '(max-width: 1200px) 24vw, 22rem',
  row: '(max-width: 700px) 70vw, 30vw',
  gallery: '(max-width: 760px) 80vw, 60vw',
}

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const pad = (n) => String(n).padStart(2, '0')

/** `<span aria-hidden="true">✹</span>` — the glyph never enters accessible names. */
function glyph(className) {
  const g = node('span', className, '✹')
  g.setAttribute('aria-hidden', 'true')
  return g
}

/* ---------------------------------------------------------------- list ---- */

function rowEl(project, category, index) {
  const row = node('button', 'project-row')
  row.type = 'button'
  row.dataset.project = project.id
  row.dataset.cursor = 'ver'
  row.setAttribute('aria-haspopup', 'dialog')

  const rule = node('span', 'project-row__rule')
  rule.setAttribute('aria-hidden', 'true')
  const num = node('span', 'project-row__index', pad(index))
  num.setAttribute('aria-hidden', 'true')
  // Reveal motion targets the inner span; the outer one owns the CSS hover
  // transition (a CSS transition on a GSAP-tweened transform corrupts both).
  const name = node('span', 'project-row__name display')
  name.append(node('span', 'project-row__name-text', project.name))

  const meta = node('span', 'project-row__meta')
  meta.append(node('span', 'project-row__cat', category.name))

  const arrow = glyph('project-row__arrow')

  // Touch preview slot: filled on first tap (so covers are never downloaded
  // for rows nobody touches), expanded by CSS via .is-previewing.
  const cover = node('span', 'project-row__cover')
  cover.setAttribute('aria-hidden', 'true')

  row.append(rule, num, name, meta, arrow, cover)
  return row
}

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {Array<{id:string, group:string, name:string, projects:object[]}>} categories
 */
export function renderProjects(el, categories = []) {
  el.classList.add('projects')
  el.replaceChildren()

  const head = node('header', 'projects__head')
  head.append(node('h2', 'section__label', 'projetos'))
  const hint = node('p', 'projects__hint')
  hint.append(node('span', 'projects__hint-touch', 'toca pra ver a capa, toca de novo pra abrir'))
  hint.append(node('span', 'projects__hint-mouse', 'passa o mouse pra ver a capa, clica pra abrir'))
  head.append(hint)
  el.append(head)

  const byId = new Map() // project id -> { project, category }
  let index = 0

  // Groups in content order (fotografia, then vídeo); names used as given.
  for (const group of new Set(categories.map((c) => c.group))) {
    const cats = categories.filter((c) => c.group === group && c.projects?.length)
    if (!cats.length) continue
    const count = cats.reduce((n, c) => n + c.projects.length, 0)

    const wrap = node('div', 'projects__group')
    const gh = node('div', 'projects__group-head')
    gh.append(node('h3', 'projects__group-title display', group))
    const sup = node('span', 'projects__count', `(${pad(count)})`)
    sup.setAttribute('aria-hidden', 'true')
    gh.append(sup, node('span', 'sr-only', `${count} ${count === 1 ? 'projeto' : 'projetos'}`))
    wrap.append(gh)

    const list = node('ul', 'projects__list')
    list.setAttribute('role', 'list')
    for (const category of cats) {
      for (const project of category.projects) {
        index += 1
        byId.set(project.id, { project, category })
        const li = node('li', 'projects__item')
        li.append(rowEl(project, category, index))
        list.append(li)
      }
    }
    wrap.append(list)
    el.append(wrap)
  }

  const float = bindFloat(el, byId)
  bindRows(el, byId, float)
}

function ensureRowCover(row, project) {
  const slot = row.querySelector('.project-row__cover')
  if (!slot || slot.firstChild || !project.cover) return
  // one inner wrapper: the slot animates grid-template-rows 0fr -> 1fr
  const inner = node('span', 'project-row__cover-inner')
  const frame = node('span', 'project-row__cover-frame')
  frame.append(imageEl(project.cover, { sizes: SIZES.row, eager: true }))
  const hint = node('span', 'project-row__cover-hint', 'toca de novo pra abrir ')
  hint.append(glyph())
  inner.append(frame, hint)
  slot.append(inner)
}

function bindRows(el, byId, float) {
  let lastTouch = 0
  let armed = null // row whose second tap landed; opens on the click that follows
  let previewY = 0 // page scroll when the current preview started

  const rowFrom = (e) => e.target.closest?.('button[data-project]')
  const clearPreview = (except) => {
    if (armed !== except) armed = null
    el.querySelectorAll('.project-row.is-previewing').forEach((r) => {
      if (r !== except) r.classList.remove('is-previewing')
    })
  }
  const open = (row) => {
    const entry = byId.get(row.dataset.project)
    if (!entry) return
    clearPreview()
    float?.hide()
    openProject(entry.project, { category: entry.category?.name, opener: row })
  }

  el.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch') return
    const row = rowFrom(e)
    if (!row) return
    lastTouch = Date.now()
    if (row.classList.contains('is-previewing')) {
      // Second tap: arm only. Opening here would put the dialog under the
      // finger before the compatibility click, which would then close it.
      armed = row
      return
    }
    const entry = byId.get(row.dataset.project)
    if (entry) ensureRowCover(row, entry.project)
    clearPreview(row)
    row.classList.add('is-previewing')
    previewY = window.scrollY || 0
  })

  el.addEventListener('click', (e) => {
    const row = rowFrom(e)
    if (!row) return
    if (armed === row) {
      armed = null
      open(row)
      return
    }
    // The click a browser synthesises after a first touch tap is not an open.
    if (Date.now() - lastTouch < TOUCH_CLICK_WINDOW) return
    open(row)
  })

  // Tapping anywhere else collapses an open touch preview.
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && !el.contains(e.target)) clearPreview()
  }, { passive: true })

  // Scrolling away from a preview resets it: the next tap previews again.
  window.addEventListener('scroll', () => {
    if (!el.querySelector('.project-row.is-previewing')) return
    if (Math.abs((window.scrollY || 0) - previewY) > SCROLL_RESET) clearPreview()
  }, { passive: true })
}

/* Desktop: one floating cover that follows the pointer over the list. */
function bindFloat(el, byId) {
  // Lives on <body>: a transformed ancestor (section reveals) would break
  // position: fixed. Re-rendering replaces the previous one.
  el._projectsFloat?.remove()
  const float = node('div', 'projects__float')
  float.setAttribute('aria-hidden', 'true')
  const inner = node('div', 'projects__float-inner')
  float.append(inner)
  document.body.append(float)
  el._projectsFloat = float

  const cache = new Map()
  const reduced = prefersReducedMotion()
  let x, y, rot
  let lastX = 0
  let active = null

  const place = (cx, cy) => {
    if (reduced) {
      float.style.transform = `translate3d(${cx}px, ${cy}px, 0)`
      return
    }
    if (!x) {
      x = gsap.quickTo(float, 'x', { duration: 0.55, ease: 'power3.out' })
      y = gsap.quickTo(float, 'y', { duration: 0.55, ease: 'power3.out' })
      rot = gsap.quickTo(inner, 'rotation', { duration: 0.8, ease: 'power3.out' })
    }
    x(cx)
    y(cy)
    rot(gsap.utils.clamp(-9, 9, (cx - lastX) * 0.35))
    lastX = cx
  }

  const show = (id) => {
    const entry = byId.get(id)
    if (!entry?.project.cover) return
    if (!cache.has(id)) {
      const pic = imageEl(entry.project.cover, { sizes: SIZES.float, eager: true })
      pic.classList.add('projects__float-img')
      inner.append(pic)
      cache.set(id, pic)
    }
    if (active === id) return
    active = id
    cache.forEach((pic, key) => pic.classList.toggle('is-active', key === id))
    float.classList.add('is-visible')
  }
  const hide = () => {
    active = null
    float.classList.remove('is-visible')
  }

  // Fine pointers only: a touch never shows the floating cover.
  const fine = (e) => e.pointerType === 'mouse' || e.pointerType === 'pen'
  const rowOf = (t) => t?.closest?.('.projects__list button[data-project]')

  el.addEventListener('pointerover', (e) => {
    if (!fine(e)) return
    const row = rowOf(e.target)
    if (row) show(row.dataset.project)
  })
  el.addEventListener('pointermove', (e) => {
    if (!fine(e)) return
    const row = rowOf(e.target)
    if (!row) {
      hide()
      return
    }
    if (!active) {
      // first move: jump to the pointer instead of sliding in from (0, 0)
      if (!reduced) gsap.set(float, { x: e.clientX, y: e.clientY })
      lastX = e.clientX
    }
    place(e.clientX, e.clientY)
    show(row.dataset.project)
  }, { passive: true })
  // Leaving a row for anything that is not another row (gaps, the head, the
  // page) hides it at once — no waiting for the next pointermove.
  el.addEventListener('pointerout', (e) => {
    if (fine(e) && !rowOf(e.relatedTarget)) hide()
  })
  el.addEventListener('pointerleave', hide)
  window.addEventListener('scroll', hide, { passive: true })
  window.addEventListener('blur', hide)
  return { hide }
}

/* -------------------------------------------------------------- dialog ---- */

function captionText(camera) {
  const text = String(camera).trim()
  const m = text.match(/^shot on\s+(.+)$/i)
  return m ? m[1] : text
}

function galleryItem(ref, n, total) {
  const isVideo = 'video' in ref
  const fig = node('figure', 'pd__item')
  fig.dataset.kind = isVideo ? 'video' : 'image'
  fig.style.setProperty('--i', String(n))
  const dims = isVideo ? ref.poster : ref
  if (dims?.w && dims?.h) fig.style.setProperty('--ratio', `${dims.w} / ${dims.h}`)

  // Videos never autoplay by attribute: bindVideos plays them while visible.
  const media = isVideo ? videoEl(ref) : imageEl(ref, { sizes: SIZES.gallery, eager: n < 2 })

  const frame = node('div', 'pd__media')
  frame.append(media)

  if (isVideo) {
    // Play/pause wiring lives in bindVideos (it owns the visibility observer).
    const toggle = node('button', 'pd__play')
    toggle.type = 'button'
    toggle.setAttribute('aria-label', 'pausar vídeo')
    toggle.append(node('span', 'pd__play-icon'))
    const sync = () => {
      const paused = media.paused
      toggle.classList.toggle('is-paused', paused)
      toggle.setAttribute('aria-label', paused ? 'tocar vídeo' : 'pausar vídeo')
    }
    media.addEventListener('play', sync)
    media.addEventListener('pause', sync)
    sync()
    frame.append(toggle)
  }

  if (!isVideo && ref.camera) {
    const poster = node('div', 'poster pd__poster')
    poster.append(frame)
    const cap = node('p', 'poster__caption', 'Shot on ')
    cap.append(node('strong', null, captionText(ref.camera)))
    poster.append(cap)
    fig.append(poster)
  } else {
    fig.append(frame)
  }

  const count = node('figcaption', 'pd__count', `${pad(n + 1)} / ${pad(total)}`)
  count.setAttribute('aria-hidden', 'true')
  fig.append(count)
  return fig
}

function playSafe(video) {
  try {
    const p = video.play()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {
    /* autoplay refused: the poster stays visible */
  }
}

function lockScroll() {
  const root = document.documentElement
  const gap = window.innerWidth - root.clientWidth
  if (gap > 0) document.body.style.paddingRight = `${gap}px`
  root.classList.add('has-project-open')
}
function unlockScroll() {
  document.documentElement.classList.remove('has-project-open')
  document.body.style.paddingRight = ''
}

function bindTrack(track, progress) {
  const update = () => {
    const max = track.scrollWidth - track.clientWidth
    progress.style.setProperty('--progress', max > 0 ? String(track.scrollLeft / max) : '1')
  }
  track.addEventListener('scroll', update, { passive: true })
  update()

  // Vertical wheel scrolls the strip sideways while it can still move.
  track.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
    const max = track.scrollWidth - track.clientWidth
    if (max <= 0) return
    const next = track.scrollLeft + e.deltaY
    if ((e.deltaY < 0 && track.scrollLeft <= 0) || (e.deltaY > 0 && track.scrollLeft >= max)) return
    e.preventDefault()
    track.scrollLeft = Math.max(0, Math.min(max, next))
  }, { passive: false })

  // Mouse drag-to-scroll (touch already scrolls natively).
  let dragging = false
  let moved = 0
  let startX = 0
  let startLeft = 0
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    dragging = true
    moved = 0
    startX = e.clientX
    startLeft = track.scrollLeft
  })
  track.addEventListener('pointermove', (e) => {
    if (!dragging) return
    const dx = e.clientX - startX
    moved = Math.max(moved, Math.abs(dx))
    if (moved > 4) {
      track.classList.add('is-dragging')
      track.setPointerCapture?.(e.pointerId)
      track.scrollLeft = startLeft - dx
    }
  })
  const end = (e) => {
    if (!dragging) return
    dragging = false
    track.classList.remove('is-dragging')
    if (track.hasPointerCapture?.(e.pointerId)) track.releasePointerCapture(e.pointerId)
  }
  track.addEventListener('pointerup', end)
  track.addEventListener('pointercancel', end)
  // A drag must not count as a click on whatever is under the pointer.
  track.addEventListener('click', (e) => {
    if (moved > 4) {
      e.stopPropagation()
      e.preventDefault()
      moved = 0
    }
  }, true)
}

/**
 * Videos play (muted) while visible in the strip and pause when scrolled away,
 * via playWhenVisible. The play/pause button (WCAG 2.2.2) stops that: a video
 * the visitor paused stays paused until they press play again. Under reduced
 * motion (or without IntersectionObserver) playWhenVisible gives native
 * controls instead, and the custom button is dropped.
 */
function bindVideos(dialog) {
  const videos = [...dialog.querySelectorAll('video')]
  if (!videos.length) return () => {}
  const stops = new Map()
  const watch = (v) => {
    stops.get(v)?.()
    stops.set(v, playWhenVisible(v, { threshold: 0.4 }))
  }
  const unwatch = (v) => {
    stops.get(v)?.()
    stops.delete(v)
  }
  for (const v of videos) {
    watch(v)
    const toggle = v.closest('.pd__media')?.querySelector('.pd__play')
    if (!toggle) continue
    if (v.controls || prefersReducedMotion()) {
      v.controls = true
      toggle.remove()
      continue
    }
    toggle.addEventListener('click', () => {
      if (v.paused) {
        playSafe(v)
        watch(v)
      } else {
        unwatch(v)
        v.pause()
      }
    })
  }
  return () => {
    stops.forEach((stop) => stop())
    stops.clear()
    videos.forEach((v) => v.pause())
  }
}

let current = null // { dialog, shut }

/**
 * Opens a project in a full-screen modal gallery.
 * @param {{id:string, name:string, cover?:object, media?:object[]}} project
 * @param {{category?: string, opener?: HTMLElement}} [opts]
 * @returns {HTMLDialogElement}
 */
export function openProject(project, { category, opener } = {}) {
  current?.shut()

  const returnTo =
    opener ??
    [...document.querySelectorAll('button[data-project]')].find((b) => b.dataset.project === project.id) ??
    (document.activeElement instanceof HTMLElement ? document.activeElement : null)

  const dialog = node('dialog', 'pd')
  const titleId = `pd-title-${project.id}`
  dialog.setAttribute('aria-labelledby', titleId)
  // The custom cursor lives below the top layer: let the native one show.
  dialog.dataset.cursor = 'hide'

  const media = [...(project.media ?? [])]
  if (project.cover && !media.some((m) => m.src && m.src === project.cover.src)) media.unshift(project.cover)

  // head: close first in DOM so showModal() focuses it
  const head = node('header', 'pd__head')
  const close = node('button', 'pd__close')
  close.type = 'button'
  close.setAttribute('autofocus', '')
  close.append(node('span', 'pd__close-label', 'fechar'), node('span', 'pd__close-x', '✕'))
  close.querySelector('.pd__close-x').setAttribute('aria-hidden', 'true')
  close.setAttribute('aria-label', 'fechar projeto')
  const meta = node('p', 'pd__meta')
  if (category) meta.append(node('span', null, category))
  const total = node('span', 'pd__total', `${pad(media.length)} ${media.length === 1 ? 'item' : 'itens'}`)
  if (category) {
    const sep = node('span', 'pd__sep', ' · ')
    sep.setAttribute('aria-hidden', 'true')
    meta.append(sep)
  }
  meta.append(total)
  head.append(meta, close)

  const title = node('h2', 'pd__title display', project.name)
  title.id = titleId

  const track = node('div', 'pd__track')
  track.setAttribute('role', 'region')
  track.setAttribute('aria-label', `Galeria — ${project.name}`)
  track.tabIndex = 0
  media.forEach((ref, i) => track.append(galleryItem(ref, i, media.length)))

  const foot = node('footer', 'pd__foot')
  const progress = node('div', 'pd__progress')
  progress.setAttribute('aria-hidden', 'true')
  progress.append(node('span', 'pd__progress-bar'))
  foot.append(progress)
  if (media.length > 1) {
    const drag = node('p', 'pd__drag', 'arrasta ')
    drag.append(glyph())
    foot.append(drag)
  }

  dialog.append(head, title, track, foot)
  document.body.append(dialog)
  hydratePosters(dialog) // page-level hydration ran before this dialog existed

  bindTrack(track, progress)

  // Cleanup runs synchronously and once: the native 'close' event is queued
  // as a task, which would be too late if another project opens right away.
  let stopVideos = () => {}
  let done = false
  const finish = () => {
    if (done) return
    done = true
    stopVideos()
    dialog.remove()
    if (current?.dialog === dialog) {
      current = null
      unlockScroll()
    }
    if (returnTo?.isConnected) returnTo.focus({ preventScroll: true })
  }
  const shut = () => {
    if (dialog.open) dialog.close()
    finish()
  }
  dialog.addEventListener('close', finish, { once: true }) // dialog.close() from outside

  close.addEventListener('click', shut)
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      shut()
    }
  })
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault()
    shut()
  })
  // Clicks that land on the dialog itself (its padding, outside any content)
  // or on the native ::backdrop count as backdrop clicks — except right after
  // opening: a stray compatibility click from the tap that opened it (or a
  // double tap) lands on the still-empty dialog and must not close it.
  let openedAt = Date.now()
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog && Date.now() - openedAt >= BACKDROP_GUARD) shut()
  })

  current = { dialog, shut }
  lockScroll()
  dialog.showModal()
  openedAt = Date.now()
  stopVideos = bindVideos(dialog)
  return dialog
}

/* -------------------------------------------------------------- motion ---- */

/** Scroll reveals for a rendered projects section. Call through safeInit. @param {HTMLElement} el */
export function animateProjects(el) {
  for (const group of el.querySelectorAll('.projects__group')) {
    const title = group.querySelector('.projects__group-title')
    const count = group.querySelector('.projects__count')
    const rows = group.querySelectorAll('.project-row')
    const rules = group.querySelectorAll('.project-row__rule')

    const tl = gsap.timeline({
      defaults: { ease: 'expo.out' },
      scrollTrigger: { trigger: group, start: 'top 82%', once: true },
    })
    if (title) tl.from(title, { yPercent: 70, opacity: 0, duration: 1.2 }, 0)
    if (count) tl.from(count, { opacity: 0, x: -12, duration: 0.8 }, 0.25)
    if (rules.length) tl.from(rules, { scaleX: 0, transformOrigin: '0 50%', duration: 1.2, stagger: 0.05 }, 0.1)
    if (rows.length) {
      tl.from(
        [...rows].map((r) => r.querySelector('.project-row__name-text')),
        { yPercent: 60, opacity: 0, duration: 1, stagger: 0.05 },
        0.15,
      )
      tl.from(
        [...rows].map((r) => r.querySelector('.project-row__meta')),
        { opacity: 0, duration: 0.8, stagger: 0.05 },
        0.35,
      )
    }
  }
}

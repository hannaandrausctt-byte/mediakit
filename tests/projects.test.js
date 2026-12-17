// @vitest-environment jsdom
import { test, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import content from '../src/content.json'
import { renderProjects, openProject } from '../src/components/projects.js'

// jsdom has HTMLDialogElement but no showModal/close, and no media playback.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    if (!this.hasAttribute('open')) return
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

beforeEach(() => {
  vi.stubEnv('BASE_URL', '/mediakit/')
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve())
  HTMLMediaElement.prototype.pause = vi.fn()
  document.body.replaceChildren()
  document.documentElement.className = ''
})
afterEach(() => {
  document.querySelectorAll('dialog[open]').forEach((d) => d.close())
  vi.unstubAllEnvs()
  vi.useRealTimers()
  delete window.IntersectionObserver
  delete window.scrollY
})

// Lets the backdrop guard (clicks within 400 ms of opening are ignored) pass.
function later(ms = 500) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Date.now() + ms)
}

const img = (src, extra = {}) => ({ src, alt: `foto ${src}`, w: 1600, h: 2000, ...extra })
const fixture = [
  {
    id: 'shows', group: 'fotografia', name: 'cobertura de shows',
    projects: [
      { id: 'pipa', name: 'PIPA', cover: img('c1', { camera: 'Shot on ZV-E10 SONY' }),
        media: [img('m1', { camera: 'Shot on ZV-E10 SONY' }), img('m2')] },
      { id: 'veigh', name: 'VEIGH', cover: img('c2'), media: [img('m3')] },
    ],
  },
  {
    id: 'aftermovies', group: 'vídeo', name: 'aftermovies',
    projects: [
      { id: 'carnaval', name: 'Carnaval', cover: img('c3'),
        media: [{ video: 'carnaval.mp4', poster: img('p1'), alt: 'Trio elétrico' }] },
    ],
  },
]

function mount(categories = fixture) {
  const el = document.createElement('section')
  document.body.append(el)
  renderProjects(el, categories)
  return el
}

function pointer(target, type, pointerType) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType }))
}
// What a phone does for one tap: pointerdown, pointerup, then a compatibility click.
function tap(target) {
  pointer(target, 'pointerdown', 'touch')
  pointer(target, 'pointerup', 'touch')
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}
function mouseClick(target) {
  pointer(target, 'pointerdown', 'mouse')
  pointer(target, 'pointerup', 'mouse')
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}
const openDialog = () => document.querySelector('dialog')
const key = (target, k) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))

test('categories grouped as in spec', () => {
  const el = mount(content.portfolio.categories)
  // The section label is the h2; groups are h3, lowercase as in content.
  expect([...el.querySelectorAll('h2')].map((h) => h.textContent.trim())).toEqual(['projetos'])
  expect([...el.querySelectorAll('h3')].map((h) => h.textContent.trim())).toEqual(['fotografia', 'vídeo'])
  const [foto, video] = el.querySelectorAll('.projects__group')
  const fotoText = foto.textContent
  for (const name of ['cobertura de shows', 'cobertura de eventos', 'corporativo', 'editorial']) {
    expect(fotoText).toContain(name)
  }
  const videoText = video.textContent
  for (const name of ['aftermovies', 'criação de conteúdo', 'edição de conteúdo']) {
    expect(videoText).toContain(name)
    expect(fotoText).not.toContain(name)
  }
  // Every project is one row button, named after its id.
  const total = content.portfolio.categories.reduce((n, c) => n + c.projects.length, 0)
  expect(el.querySelectorAll('button[data-project]')).toHaveLength(total)
  expect(el.querySelector('button[data-project="pipa"]').textContent).toContain('PIPA')
})

test('rows render cleanly without years, with cursor hint', () => {
  const el = mount()
  for (const row of el.querySelectorAll('button[data-project]')) {
    expect(row.textContent).not.toMatch(/undefined|null|·/)
    // meta is just the category: no year, no separator
    expect(row.querySelector('.project-row__meta').textContent).toBe(row.querySelector('.project-row__cat').textContent)
    expect(row.dataset.cursor).toBe('ver')
  }
  expect(el.querySelector('[data-project="veigh"]').textContent).toContain('cobertura de shows')
  expect(el.innerHTML).not.toMatch(/undefined/)
})

test('informal hints and an accessible project count', () => {
  const el = mount()
  expect(el.querySelector('.projects__hint-touch').textContent).toBe('toca pra ver a capa, toca de novo pra abrir')
  expect(el.querySelector('.projects__hint-mouse').textContent).toBe('passa o mouse pra ver a capa, clica pra abrir')
  const head = el.querySelector('.projects__group-head')
  const count = head.querySelector('.projects__count')
  expect(count.textContent).toBe('(02)')
  expect(count.getAttribute('aria-hidden')).toBe('true')
  expect(head.querySelector('.sr-only').textContent).toBe('2 projetos')
  // The decorative glyphs never reach the accessible tree.
  for (const g of el.querySelectorAll('.project-row__arrow')) expect(g.getAttribute('aria-hidden')).toBe('true')
})

test('first touch tap previews, second opens', () => {
  const el = mount()
  const row = el.querySelector('[data-project="pipa"]')
  tap(row)
  expect(openDialog()).toBeNull()
  expect(row.classList.contains('is-previewing')).toBe(true)
  expect(row.querySelector('.project-row__cover img')).not.toBeNull()
  tap(row)
  expect(openDialog()?.open).toBe(true)
  expect(document.querySelectorAll('dialog')).toHaveLength(1)
})

test('second touch tap opens on the click and a stray click on the new dialog does not close it', () => {
  const el = mount()
  const row = el.querySelector('[data-project="pipa"]')
  tap(row) // preview
  // Second tap. On a phone the compatibility click is hit-tested after
  // pointerup: if a dialog were open by then, the click would land on it.
  pointer(row, 'pointerdown', 'touch')
  pointer(row, 'pointerup', 'touch')
  const early = openDialog()
  const click = () => new MouseEvent('click', { bubbles: true, cancelable: true })
  ;(early ?? row).dispatchEvent(click())
  const dialog = openDialog()
  expect(dialog?.open).toBe(true)
  // A click right after opening that lands on the (still empty) dialog itself
  // — e.g. a double tap — is not a backdrop click.
  dialog.dispatchEvent(click())
  expect(dialog.open).toBe(true)
  expect(dialog.isConnected).toBe(true)
  // Later, a real backdrop click still closes it.
  later()
  dialog.dispatchEvent(click())
  expect(dialog.open).toBe(false)
})

test('touch preview moves to the tapped row', () => {
  const el = mount()
  const a = el.querySelector('[data-project="pipa"]')
  const b = el.querySelector('[data-project="veigh"]')
  tap(a)
  tap(b)
  expect(openDialog()).toBeNull()
  expect(a.classList.contains('is-previewing')).toBe(false)
  expect(b.classList.contains('is-previewing')).toBe(true)
  // A is no longer armed: tapping it again previews it, it does not open.
  tap(a)
  expect(openDialog()).toBeNull()
  expect(a.classList.contains('is-previewing')).toBe(true)
  expect(b.classList.contains('is-previewing')).toBe(false)
})

test('scrolling away from a preview resets it', () => {
  const el = mount()
  const row = el.querySelector('[data-project="pipa"]')
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true, writable: true })
  tap(row)
  expect(row.classList.contains('is-previewing')).toBe(true)
  window.scrollY = 20 // a nudge keeps it
  window.dispatchEvent(new Event('scroll'))
  expect(row.classList.contains('is-previewing')).toBe(true)
  window.scrollY = 400
  window.dispatchEvent(new Event('scroll'))
  expect(row.classList.contains('is-previewing')).toBe(false)
  // The next tap previews again instead of opening.
  tap(row)
  expect(openDialog()).toBeNull()
  expect(row.classList.contains('is-previewing')).toBe(true)
  tap(row)
  expect(openDialog()?.open).toBe(true)
})

test('hover cover: mouse only, hidden on leaving the rows, on scroll and on open', () => {
  const el = mount()
  const float = document.querySelector('.projects__float')
  const row = el.querySelector('[data-project="pipa"]')
  const visible = () => float.classList.contains('is-visible')
  pointer(row, 'pointerover', 'touch')
  expect(visible()).toBe(false)
  pointer(row, 'pointerover', 'mouse')
  expect(visible()).toBe(true)
  row.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse', relatedTarget: el.querySelector('.projects__head') }))
  expect(visible()).toBe(false)
  pointer(row, 'pointerover', 'mouse')
  window.dispatchEvent(new Event('scroll'))
  expect(visible()).toBe(false)
  pointer(row, 'pointerover', 'mouse')
  mouseClick(row)
  expect(openDialog()?.open).toBe(true)
  expect(visible()).toBe(false)
})

test('mouse click opens directly', () => {
  const el = mount()
  mouseClick(el.querySelector('[data-project="pipa"]'))
  const dialog = openDialog()
  expect(dialog?.open).toBe(true)
  expect(dialog.querySelector('h2').textContent).toBe('PIPA')
})

test('keyboard activation (click without pointer) opens directly', () => {
  const el = mount()
  el.querySelector('[data-project="veigh"]').click()
  expect(openDialog()?.open).toBe(true)
})

test('dialog closes on Escape and restores focus', () => {
  const el = mount()
  const row = el.querySelector('[data-project="pipa"]')
  row.focus()
  mouseClick(row)
  const dialog = openDialog()
  expect(dialog.open).toBe(true)
  expect(document.documentElement.classList.contains('has-project-open')).toBe(true)
  key(dialog, 'Escape')
  expect(dialog.open).toBe(false)
  expect(dialog.isConnected).toBe(false)
  expect(document.activeElement).toBe(row)
  expect(document.documentElement.classList.contains('has-project-open')).toBe(false)
})

test('close button and backdrop click close the dialog', () => {
  const el = mount()
  const row = el.querySelector('[data-project="pipa"]')
  mouseClick(row)
  openDialog().querySelector('.pd__close').click()
  expect(openDialog()).toBeNull()
  expect(document.activeElement).toBe(row)

  mouseClick(row)
  const dialog = openDialog()
  expect(dialog.dataset.cursor).toBe('hide')
  later()
  dialog.querySelector('img').dispatchEvent(new MouseEvent('click', { bubbles: true }))
  expect(dialog.open).toBe(true) // clicking a photo does not close
  dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  expect(dialog.open).toBe(false)
})

test('openProject returns an open dialog with a huge title', () => {
  const dialog = openProject(fixture[0].projects[0])
  expect(dialog).toBeInstanceOf(HTMLDialogElement)
  expect(dialog.open).toBe(true)
  const title = dialog.querySelector('h2')
  expect(title.textContent).toBe('PIPA')
  expect(title.classList.contains('display')).toBe(true)
  expect(dialog.getAttribute('aria-labelledby')).toBe(title.id)
})

test('camera caption rendered inside .poster', () => {
  const dialog = openProject(fixture[0].projects[0])
  const posters = dialog.querySelectorAll('.poster')
  // cover + first media carry a camera; the second media does not.
  expect(posters).toHaveLength(2)
  const caption = posters[0].querySelector('.poster__caption')
  expect(caption.textContent).toBe('Shot on ZV-E10 SONY')
  expect(caption.querySelector('strong').textContent).toBe('ZV-E10 SONY')
  expect(posters[0].querySelector('img')).not.toBeNull()
  expect(dialog.querySelectorAll('img')).toHaveLength(3)
  expect(dialog.innerHTML).not.toMatch(/undefined/)
})

// IntersectionObserver that reports every observed element as visible.
function visibleIO() {
  window.IntersectionObserver = class {
    constructor(cb) { this.cb = cb }
    observe(target) { this.cb([{ target, isIntersecting: true, intersectionRatio: 1 }], this) }
    unobserve() {}
    disconnect() {}
  }
}

test('videos play muted only while visible in the open dialog; the button pauses for good', () => {
  visibleIO()
  const dialog = openProject(fixture[1].projects[0])
  const video = dialog.querySelector('video')
  expect(video).not.toBeNull()
  expect(video.muted).toBe(true)
  expect(video.hasAttribute('autoplay')).toBe(false)
  expect(video.getAttribute('poster')).toMatch(/^\/mediakit\/media\/p1-/)
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
  const btn = dialog.querySelector('.pd__play')
  expect(btn).not.toBeNull()
  Object.defineProperty(video, 'paused', { value: false, configurable: true })
  btn.click()
  expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
  dialog.close()
  expect(dialog.isConnected).toBe(false)
})

test('gallery footer hint is informal and the glyph is hidden', () => {
  const dialog = openProject(fixture[0].projects[0])
  const drag = dialog.querySelector('.pd__drag')
  expect(drag.textContent).toBe('arrasta ✹')
  expect(drag.querySelector('[aria-hidden="true"]').textContent).toBe('✹')
  expect(dialog.querySelector('.pd__meta').textContent).not.toMatch(/undefined|\d{4}/)
})

test('media urls respect the base path', () => {
  const dialog = openProject(fixture[0].projects[0])
  for (const im of dialog.querySelectorAll('img')) expect(im.getAttribute('src')).toMatch(/^\/mediakit\/media\//)
})

test('opening another project replaces the dialog and keeps the scroll lock', () => {
  const el = mount()
  mouseClick(el.querySelector('[data-project="pipa"]'))
  openProject(fixture[0].projects[1])
  const dialogs = document.querySelectorAll('dialog')
  expect(dialogs).toHaveLength(1)
  expect(dialogs[0].querySelector('h2').textContent).toBe('VEIGH')
  expect(document.documentElement.classList.contains('has-project-open')).toBe(true)
  dialogs[0].close()
  expect(document.documentElement.classList.contains('has-project-open')).toBe(false)
})

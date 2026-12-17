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
})

const img = (src, extra = {}) => ({ src, alt: `foto ${src}`, w: 1600, h: 2000, ...extra })
const fixture = [
  {
    id: 'shows', group: 'Fotografia', name: 'Cobertura de shows',
    projects: [
      { id: 'pipa', name: 'PIPA', year: 2026, cover: img('c1', { camera: 'Shot on ZV-E10 SONY' }),
        media: [img('m1', { camera: 'Shot on ZV-E10 SONY' }), img('m2')] },
      { id: 'veigh', name: 'VEIGH', cover: img('c2'), media: [img('m3')] },
    ],
  },
  {
    id: 'aftermovies', group: 'Vídeo', name: 'Aftermovies',
    projects: [
      { id: 'carnaval', name: 'Carnaval', year: 2026, cover: img('c3'),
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
  expect([...el.querySelectorAll('h2')].map((h) => h.textContent.trim())).toEqual(['Fotografia', 'Vídeo'])
  const [foto, video] = el.querySelectorAll('.projects__group')
  const fotoText = foto.textContent
  for (const name of ['Cobertura de shows', 'Cobertura de eventos', 'Corporativo', 'Editorial']) {
    expect(fotoText).toContain(name)
  }
  const videoText = video.textContent
  for (const name of ['Aftermovies', 'Criação de conteúdo', 'Edição de conteúdo']) {
    expect(videoText).toContain(name)
    expect(fotoText).not.toContain(name)
  }
  // Every project is one row button, named after its id.
  const total = content.portfolio.categories.reduce((n, c) => n + c.projects.length, 0)
  expect(el.querySelectorAll('button[data-project]')).toHaveLength(total)
  expect(el.querySelector('button[data-project="pipa"]').textContent).toContain('PIPA')
})

test('project without year has no stray separator', () => {
  const el = mount()
  const row = el.querySelector('[data-project="veigh"]')
  expect(row.textContent).not.toMatch(/undefined|null/)
  expect(row.textContent.trim()).not.toMatch(/·$/)
  expect(row.querySelector('.project-row__sep')).toBeNull()
  expect(row.textContent).toContain('Cobertura de shows')
  const withYear = el.querySelector('[data-project="pipa"]')
  expect(withYear.textContent).toMatch(/Cobertura de shows\s*·\s*2026/)
  expect(el.innerHTML).not.toMatch(/undefined/)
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

test('touch preview moves to the tapped row', () => {
  const el = mount()
  const a = el.querySelector('[data-project="pipa"]')
  const b = el.querySelector('[data-project="veigh"]')
  tap(a)
  tap(b)
  expect(openDialog()).toBeNull()
  expect(a.classList.contains('is-previewing')).toBe(false)
  expect(b.classList.contains('is-previewing')).toBe(true)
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

test('videos play muted only while the dialog is open', () => {
  const dialog = openProject(fixture[1].projects[0])
  const video = dialog.querySelector('video')
  expect(video).not.toBeNull()
  expect(video.muted).toBe(true)
  expect(video.hasAttribute('autoplay')).toBe(false)
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
  dialog.close()
  expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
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

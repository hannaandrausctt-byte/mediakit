// @vitest-environment jsdom
// Build-free checks on the page shells (index.html, kit/index.html) plus the
// custom cursor's mounting rules.
import { readFileSync, existsSync } from 'node:fs'
import { test, expect, describe, beforeEach, afterEach, vi } from 'vitest'
import { initCursor } from '../src/components/cursor.js'

const SITE = 'https://hannaandrausctt-byte.github.io/mediakit/'
const parse = (file) => new DOMParser().parseFromString(readFileSync(file, 'utf8'), 'text/html')
const pages = {
  portfolio: { doc: parse('index.html'), url: SITE, og: `${SITE}og-portfolio.jpg`, other: '/mediakit/kit/' },
  kit: { doc: parse('kit/index.html'), url: `${SITE}kit/`, og: `${SITE}og-kit.jpg`, other: '/mediakit/' },
}
const content = JSON.parse(readFileSync('src/content.json', 'utf8'))
const meta = (doc, key) =>
  doc.querySelector(`meta[property="${key}"], meta[name="${key}"]`)?.getAttribute('content')

describe.each(Object.entries(pages))('%s page shell', (name, p) => {
  const { doc } = p

  test('Open Graph / Twitter tags present with absolute URLs', () => {
    expect(meta(doc, 'og:title')).toBeTruthy()
    expect(meta(doc, 'og:description')).toBeTruthy()
    expect(meta(doc, 'og:url')).toBe(p.url)
    expect(meta(doc, 'og:image')).toBe(p.og)
    expect(meta(doc, 'og:locale')).toBe('pt_BR')
    expect(meta(doc, 'twitter:card')).toBe('summary_large_image')
    expect(meta(doc, 'twitter:image')).toBe(p.og)
    expect(meta(doc, 'theme-color')).toMatch(/^#[0-9a-f]{6}$/i)
  })

  test('OG image and favicon files exist', () => {
    expect(existsSync(`public/${p.og.split('/').pop()}`)).toBe(true)
    const icon = doc.querySelector('link[rel="icon"]')
    expect(icon.getAttribute('href')).toBe('/mediakit/favicon.svg')
    expect(existsSync('public/favicon.svg')).toBe(true)
  })

  test('LCP hero image is preloaded and matches content.json', () => {
    const hero = name === 'kit' ? content.kit.hero.images ?? content.kit.hero.strip : content.portfolio.hero.strip
    const link = doc.querySelector('link[rel="preload"][as="image"]')
    expect(link).not.toBeNull()
    expect(link.getAttribute('fetchpriority')).toBe('high')
    expect(link.getAttribute('type')).toBe('image/avif')
    expect(link.getAttribute('imagesrcset')).toContain(`/mediakit/media/${hero[0].src}-640.avif`)
    expect(link.getAttribute('imagesizes')).toBeTruthy()
  })

  test('footer: copyright, back to top, link to the other page', () => {
    const footer = doc.querySelector('body > footer')
    expect(footer).not.toBeNull()
    expect(footer.textContent).toContain('© 2026 Hanna Andraus')
    expect(footer.textContent).toContain('voltar ao topo')
    expect(footer.querySelector('a[href="#top"]')).not.toBeNull()
    expect(doc.getElementById('top')).not.toBeNull()
    expect(footer.querySelector(`a[href="${p.other}"]`)).not.toBeNull()
  })

  test('every ✹ in the nav and footer is aria-hidden', () => {
    for (const a of doc.querySelectorAll('nav a, footer a')) {
      for (const node of a.childNodes) {
        if (node.nodeType === 3) expect(node.textContent, a.outerHTML).not.toContain('✹')
      }
      for (const span of a.querySelectorAll('span')) {
        if (span.textContent.includes('✹')) expect(span.getAttribute('aria-hidden')).toBe('true')
      }
    }
  })

  test('one nav landmark, every link points somewhere real', () => {
    expect(doc.querySelectorAll('nav').length).toBe(1)
    expect(doc.querySelector('nav').getAttribute('aria-label')).toBeTruthy()
    for (const a of doc.querySelectorAll('nav a[href^="#"]')) {
      expect(doc.getElementById(a.getAttribute('href').slice(1)), a.getAttribute('href')).not.toBeNull()
    }
  })
})

test('kit section order (contract 9)', () => {
  const ids = [...pages.kit.doc.querySelectorAll('main > section')].map((s) => s.id)
  expect(ids).toEqual(['hero', 'numeros', 'destaques', 'marcas', 'formatos', 'publico', 'contato'])
  // kit.intro renders right under the hero.
  const intro = pages.kit.doc.getElementById('intro')
  expect(intro.previousElementSibling.id).toBe('hero')
})

test('kit nav: números, marcas, contato, portfólio', () => {
  const labels = [...pages.kit.doc.querySelectorAll('.nav__links a')].map((a) => a.textContent.replace('✹', '').trim())
  expect(labels).toEqual(['números', 'marcas', 'contato', 'portfólio'])
})

test('portfolio nav unchanged', () => {
  const labels = [...pages.portfolio.doc.querySelectorAll('.nav__links a')].map((a) => a.textContent.replace('✹', '').trim())
  expect(labels).toEqual(['projetos', 'contato', 'mídia kit'])
})

test('base.css carries the shared contracts', () => {
  const css = readFileSync('src/styles/base.css', 'utf8')
  expect(css).toMatch(/--accent-ink:\s*#c2410c/)
  expect(css).toMatch(/:focus-visible\s*{[^}]*outline:\s*2px solid var\(--fg\)/)
  expect(css).toMatch(/@keyframes spin/)
  expect(css).toMatch(/\.spin\s*{[^}]*animation:\s*spin/)
  expect(css).toMatch(/@media print/)
  expect(css).toMatch(/font-family:\s*'Archivo Fallback'/)
})

/* ---------- cursor ---------- */

function stubPointer(fine) {
  vi.stubGlobal('matchMedia', (q) => ({
    matches: /pointer:\s*fine/.test(q) ? fine : false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  }))
  window.matchMedia = globalThis.matchMedia
}

describe('initCursor', () => {
  let cursor
  beforeEach(() => {
    document.documentElement.className = ''
    document.body.replaceChildren()
  })
  afterEach(() => {
    cursor?.destroy()
    cursor = null
    vi.unstubAllGlobals()
  })

  test('no-op on coarse / touch pointers', () => {
    stubPointer(false)
    cursor = initCursor()
    expect(cursor).toBeNull()
    expect(document.documentElement.classList.contains('has-cursor')).toBe(false)
    expect(document.querySelector('[data-custom-cursor]')).toBeNull()
  })

  test('fine pointer: html.has-cursor and exactly one aria-hidden cursor', () => {
    stubPointer(true)
    cursor = initCursor()
    initCursor() // idempotent
    expect(document.documentElement.classList.contains('has-cursor')).toBe(true)
    const els = document.querySelectorAll('[data-custom-cursor]')
    expect(els.length).toBe(1)
    expect(els[0].getAttribute('aria-hidden')).toBe('true')
    expect(els[0].querySelector('a, button, [tabindex]')).toBeNull()
  })

  test('states follow data-cursor / media / links via delegation', () => {
    stubPointer(true)
    document.body.innerHTML = `
      <a href="#x" id="link">link</a>
      <div data-cursor="ver" id="row"><span id="inner">row</span></div>
      <div data-cursor="hide" id="hidden">x</div>
      <figure><img id="photo" alt=""></figure>
      <input id="field" type="text">
      <dialog open><button id="modal">ok</button></dialog>
      <p id="plain">text</p>`
    cursor = initCursor()
    const over = (id) => {
      const ev = new Event('pointerover', { bubbles: true })
      Object.assign(ev, { pointerType: 'mouse' })
      document.getElementById(id).dispatchEvent(ev)
    }
    const move = new Event('pointermove', { bubbles: true })
    Object.assign(move, { pointerType: 'mouse', clientX: 10, clientY: 10 })
    document.getElementById('plain').dispatchEvent(move)
    const has = (c) => cursor.el.classList.contains(c)

    over('inner')
    expect(has('is-big')).toBe(true)
    expect(cursor.mode).toBe('big')
    over('photo')
    expect(has('is-big')).toBe(true)
    over('link')
    expect(has('is-link')).toBe(true)
    expect(has('is-big')).toBe(false)
    over('hidden')
    expect(has('is-hidden')).toBe(true)
    over('field')
    expect(has('is-hidden')).toBe(true)
    over('modal')
    expect(has('is-hidden')).toBe(true)
    over('plain')
    expect(has('is-hidden')).toBe(false)
    expect(has('is-link')).toBe(false)
    expect(has('is-big')).toBe(false)
  })

  test('cursor is a plain disc: no text, no glyph, no children', () => {
    stubPointer(true)
    cursor = initCursor()
    expect(cursor.el.textContent).toBe('')
    expect(cursor.el.childElementCount).toBe(0)
    const css = readFileSync('src/styles/cursor.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css).toMatch(/\.cursor\s*{[^}]*mix-blend-mode:\s*difference/)
    expect(css).toMatch(/\.cursor\s*{[^}]*pointer-events:\s*none/)
  })

  test('pointer down shrinks, pointer up restores', () => {
    stubPointer(true)
    cursor = initCursor()
    const ev = (type) => Object.assign(new Event(type, { bubbles: true }), { pointerType: 'mouse' })
    document.body.dispatchEvent(ev('pointerdown'))
    expect(cursor.el.classList.contains('is-down')).toBe(true)
    document.body.dispatchEvent(ev('pointerup'))
    expect(cursor.el.classList.contains('is-down')).toBe(false)
  })

  test('destroy removes the element and the html class', () => {
    stubPointer(true)
    cursor = initCursor()
    cursor.destroy()
    cursor = null
    expect(document.querySelector('[data-custom-cursor]')).toBeNull()
    expect(document.documentElement.classList.contains('has-cursor')).toBe(false)
  })
})

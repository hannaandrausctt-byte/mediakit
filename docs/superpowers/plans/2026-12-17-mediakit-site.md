# Hanna Andraus — Portfolio + Media Kit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two creative static pages — a portfolio for produtoras (`/`) and a media kit for marcas (`/kit/`) — built from one `content.json`, deployed to GitHub Pages.

**Architecture:** Vite multi-page static site, vanilla JS ES modules. Each section is a component with a pure `render*(el, data)` that writes DOM from `content.json`, plus a separate `animate*` / `init*` that adds GSAP motion afterwards (skipped under reduced motion, never required for content to be visible). A local Node script turns git-ignored originals into web-sized AVIF/WebP.

**Tech Stack:** Vite 6, GSAP 3 (ScrollTrigger, Draggable, InertiaPlugin), Vitest + jsdom, sharp (image script), `@fontsource-variable/archivo` (display) + `@fontsource-variable/inter` (text), GitHub Actions → Pages.

**Spec:** `docs/superpowers/specs/2026-12-17-mediakit-design.md` (approved 2026-12-17). Read it before any task.

## Global Constraints

- Language pt-BR: `<html lang="pt-BR">`, all UI copy in Portuguese.
- Deployed under `https://hannaandrausctt-byte.github.io/mediakit/`: Vite `base: '/mediakit/'`. Portfolio = `index.html`, media kit = `kit/index.html`. No root-absolute asset paths in built HTML/CSS/JS.
- Each page links to the other in the nav.
- Contacts: portfolio → `andrauzfoto@gmail.com` + `@creativeandraus`. Media kit → `hannaandrausctt@gmail.com` + `@hannaandraus` (and `@creativeandraus`). **No WhatsApp. `@andrauzcreative` never appears.**
- No prices anywhere; media kit formats carry the note **"valores sob consulta"**.
- Never display the 11,8% "média por seguidores", and never display engagement % for brand reels (Bruska/Crimports/SanarFlix) — views only.
- Stats stamp: **"dados de dez/2026"**.
- Light off-white background, near-black text; photos bring colour. Recurring glyph `✹`.
- Fonts self-hosted via @fontsource; no external font/CDN requests.
- Originals never committed (`originals/` in `.gitignore`). Committed derivatives: long edge ≤ 2000 px.
- Self-hosted video: loops ≤ 10 s and ≤ 5 MB, MP4 (H.264) + poster image; longer video = link out.
- Every pointer interaction has a touch equivalent; nothing essential is hover-only.
- `prefers-reduced-motion: reduce` → no scroll-driven motion, no drag physics, all content visible statically.
- Performance: LCP < 2.5 s on mid-range phone/4G; first-load JS < 150 KB gzipped per page.
- Work on branch `feat/site`; `main` receives it via PR. Never push without the user's OK.

## Review Focus

1. **Phone/touch use** (links open from Instagram DMs): project covers reveal on tap, pile shuffles on swipe, nothing needs hover → tests in Task 5.
2. **Reduced motion**: no element left at `opacity: 0` or off-screen when animations are skipped → tests in Task 4 (hero content visible without animation) and Task 6 (counters hold final values).
3. **Animation/GSAP failure**: an exception in any `animate*`/`init*` must not blank or hide rendered content → `safeInit` test in Task 4.
4. **Base path**: assets and cross-links work under `/mediakit/` (a root-absolute `/media/...` 404s on Pages) → build test in Task 1.
5. **Missing optional data**: `kit.audience: null`, empty `hero.base`, project without `year`, brand without `logo` render without gaps or "undefined" → tests in Tasks 4–6.

---

## File Structure

```
.gitignore                       originals/, node_modules/, dist/
package.json                     scripts: dev, build, preview, test, images
vite.config.js                   base, multi-page inputs
index.html                       portfolio shell (sections with ids, script src/pages/portfolio.js)
kit/index.html                   media kit shell (script src/pages/kit.js)
src/content.json                 ALL copy, media refs, numbers
src/content.js                   validateContent()
src/lib/format.js                pt-BR number formatting
src/lib/media.js                 <picture>/<video> builders from refs
src/lib/motion.js                reduced-motion check, safeInit, gsap registration
src/styles/base.css              tokens, fonts, nav, type scale, poster frame
src/styles/portfolio.css
src/styles/kit.css
src/components/nav.js
src/components/hero.js           giant type + sliding photo strip
src/components/projects.js       category list + project overlay
src/components/pile.js           draggable photo pile
src/components/about.js
src/components/contact.js
src/components/stats.js          counters (headline/supporting/growth)
src/components/reels.js
src/components/formats.js
src/components/brands.js         brands + cases
src/components/audience.js
src/pages/portfolio.js           wires portfolio components
src/pages/kit.js                 wires kit components
scripts/optimize-images.mjs      originals/ → public/media/
public/media/                    generated derivatives (committed)
tests/*.test.js
.github/workflows/deploy.yml
```

## Shared Interfaces (content.json shape)

```
ImageRef  = { src: string /* basename in public/media, no ext */, alt: string, w: number, h: number, camera?: string /* e.g. "Shot on ZV-E10 SONY" */ }
VideoRef  = { video: string /* file in public/media */, poster: ImageRef, alt: string }
MediaRef  = ImageRef | VideoRef
Stat      = { value: number, kind: "integer" | "compact" | "percent" | "growth", label: string }
Project   = { id: string, name: string, year?: number, cover: ImageRef, media: MediaRef[] }
Category  = { id: string, group: "Fotografia" | "Vídeo", name: string, projects: Project[] }

content = {
  portfolio: {
    hero:  { title: "Hanna Andraus", roles: "fotógrafa + storymaker", line: "cobertura de shows e eventos", base: "", strip: ImageRef[] },
    categories: Category[],
    pile: ImageRef[],
    about: { heading: "oi, prazer! :)", paragraphs: string[], photo: ImageRef },
    contact: { email: "andrauzfoto@gmail.com", instagram: ["creativeandraus"], cta: "vamos criar?" }
  },
  kit: {
    hero:  { title: "Hanna Andraus", roles: "creator · música, lifestyle & fotografia", images: ImageRef[] },
    stats: { asOf: "dez/2026", headline: Stat[3], supporting: Stat[], growth: Stat[] },
    reels: { title: string, views: number, engagement: number, media: MediaRef }[],
    audience: null | { age: {label,share}[], gender: {label,share}[], cities: {label,share}[] },
    formats: { name: string, description: string, media?: MediaRef }[],
    formatsNote: "valores sob consulta",
    brands: { name: string, views?: number, logo?: ImageRef }[],
    cases: { title: string, body: string, highlight: string, media: MediaRef[] }[],
    contact: { email: "hannaandrausctt@gmail.com", instagram: ["hannaandraus", "creativeandraus"], cta: "bora criar junto?" }
  }
}
```

Spec values to load (Task 2):
- `categories`: Fotografia → Cobertura de shows, Cobertura de eventos, Corporativo, Editorial. Vídeo → Aftermovies, Criação de conteúdo, Edição de conteúdo. Named projects (PIPA, FRAGMENTOS, BK — C & R, VEIGH, FHIT, CHAMUSKA) go inside "Cobertura de shows"/"Cobertura de eventos".
- `stats.headline`: `{0.117, percent, "de engajamento sobre visualizações"}`, `{0.052, percent, "de engajamento sobre seguidores"}`, `{155238, compact, "contas alcançadas em 30 dias"}`.
- `stats.supporting`: `{6402, integer, "seguidores"}`, `{360585, compact, "visualizações em 30 dias"}`, `{1350473, compact, "visualizações em 90 dias"}`, `{0.647, percent, "das visualizações vêm de não seguidores"}`.
- `stats.growth` (since 15/09/2026): `{0.31, growth, "seguidores"}`, `{0.58, growth, "alcance"}`, `{0.62, growth, "visualizações"}`.
- `reels`: 2ZDinizz "faz um love song pra mim?" 317000 / 0.240; Febre90s 171000 / 0.182; Jorge Ben e alienígenas 161000 / 0.162; Fotos em show com o celular 610000 / 0.101.
- `brands`: Bruska 33700; Crimports 19500; SanarFlix 9600 (views only).
- `cases[0]`: title "Bahia FM — Carnaval de Salvador 2026", highlight "9 mi+ pessoas alcançadas", body adapted from the Canva "social media" page (strategy + real-time audiovisual coverage + performance report).
- `formats`: Publi em reels/feed, Stories, Cobertura de evento, UGC, Fotografia de produto/campanha.
- `about.paragraphs`: the "oi, prazer!" text from the current Canva site (spec §1 link), lightly trimmed.
- `audience`: `null`.

---

### Task 1: Scaffold, base path and deploy pipeline

**Files:**
- Create: `.gitignore`, `package.json`, `vite.config.js`, `index.html`, `kit/index.html`, `src/styles/base.css`, `src/pages/portfolio.js`, `src/pages/kit.js` (entry stubs importing their CSS), `.github/workflows/deploy.yml`
- Test: `tests/build.test.js`

**Interfaces:**
- Produces: `npm run build` → `dist/index.html`, `dist/kit/index.html`; CSS custom properties in `base.css`: `--bg`, `--fg`, `--muted`, `--font-display`, `--font-text`, `--step-0`…`--step-6` (fluid `clamp()` scale, `--step-6` ≈ 18vw on desktop for the giant name); class `.poster` (white frame + caption slot).

- [ ] **Step 1: Branch and install**

Run: `git checkout -b feat/site && npm init -y && npm i gsap @fontsource-variable/archivo @fontsource-variable/inter && npm i -D vite vitest jsdom sharp`
Expected: `node_modules/` present, deps in `package.json`.

- [ ] **Step 2: Write the failing build test** — `tests/build.test.js`

```js
import { execSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, test, expect } from 'vitest'

beforeAll(() => execSync('npx vite build', { stdio: 'ignore' }), 120_000)

const files = d => readdirSync(d, { withFileTypes: true, recursive: true })
  .filter(f => f.isFile() && /\.(html|css|js)$/.test(f.name)).map(f => join(f.parentPath, f.name))

test('both pages are built', () => {
  expect(readFileSync('dist/index.html', 'utf8')).toContain('lang="pt-BR"')
  expect(readFileSync('dist/kit/index.html', 'utf8')).toContain('lang="pt-BR"')
})

test('no root-absolute paths outside /mediakit/', () => {
  for (const f of files('dist')) {
    const bad = readFileSync(f, 'utf8').match(/(?:src|href|url\()\s*=?\s*["']?\/(?!mediakit\/|\/)[^"')\s]*/g)
    expect(bad, f).toBeNull()
  }
})

test('nav cross-links the two pages', () => {
  expect(readFileSync('dist/index.html', 'utf8')).toContain('href="/mediakit/kit/"')
  expect(readFileSync('dist/kit/index.html', 'utf8')).toContain('href="/mediakit/"')
})
```

- [ ] **Step 3: Run to verify it fails** — `npx vitest run tests/build.test.js` → FAIL (no config/pages).

- [ ] **Step 4: Implement scaffold**

`vite.config.js`: `base: '/mediakit/'`, `build.rollupOptions.input = { main: 'index.html', kit: 'kit/index.html' }`. `package.json`: `"type": "module"`, scripts `dev`, `build`, `preview`, `test: vitest run`, `images: node scripts/optimize-images.mjs`. HTML shells: `lang="pt-BR"`, viewport meta, title/description/OG per page, static `<nav>` (name left, link to other page right), one empty `<section id>` per spec §5.2 / §5.3 section, module script. `base.css`: tokens above, Archivo 800 tight tracking for display, Inter for text, sticky pill nav, `.poster`. `.gitignore`: `node_modules/ dist/ originals/`. Workflow on push to `main`: `npm ci`, `npm test`, `npm run build`, `actions/upload-pages-artifact` (`dist`), `actions/deploy-pages`.

- [ ] **Step 5: Run to verify it passes** — `npx vitest run tests/build.test.js` → PASS (3).

- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat: scaffold vite multi-page site with pages deploy"`

---

### Task 2: Content model and pt-BR formatting

**Files:**
- Create: `src/content.json`, `src/content.js`, `src/lib/format.js`
- Test: `tests/format.test.js`, `tests/content.test.js`

**Interfaces:**
- Produces: `formatStat(stat: Stat): string`; `formatInteger(n: number): string`, `formatCompact(n: number): string`, `formatPercent(x: number): string`, `formatGrowth(x: number): string`; `validateContent(c: object): void` (throws `Error` naming the first bad path, e.g. `"kit.stats.headline must have 3 items"`).

- [ ] **Step 1: Write failing tests**

```js
// tests/format.test.js
import { formatInteger, formatCompact, formatPercent, formatGrowth } from '../src/lib/format.js'
test('integer', () => expect(formatInteger(6402)).toBe('6.402'))
test('compact', () => {
  expect(formatCompact(155238)).toBe('155 mil')
  expect(formatCompact(360585)).toBe('360 mil')
  expect(formatCompact(33700)).toBe('33,7 mil')
  expect(formatCompact(9600)).toBe('9,6 mil')
  expect(formatCompact(1350473)).toBe('1,35 mi')
  expect(formatCompact(610000)).toBe('610 mil')
})
test('percent', () => { expect(formatPercent(0.117)).toBe('11,7%'); expect(formatPercent(0.24)).toBe('24%') })
test('growth', () => expect(formatGrowth(0.31)).toBe('+31%'))
```

```js
// tests/content.test.js
import content from '../src/content.json'
import { validateContent } from '../src/content.js'
test('shipped content is valid', () => expect(() => validateContent(content)).not.toThrow())
test('contacts follow spec', () => {
  expect(content.portfolio.contact.email).toBe('andrauzfoto@gmail.com')
  expect(content.kit.contact.email).toBe('hannaandrausctt@gmail.com')
  expect(JSON.stringify(content)).not.toMatch(/whatsapp|wa\.me|andrauzcreative|11,8|0\.118/i)
})
test('brand entries carry no engagement', () => content.kit.brands.forEach(b => expect(b).not.toHaveProperty('engagement')))
test('headline stats', () => expect(content.kit.stats.headline.map(s => s.value)).toEqual([0.117, 0.052, 155238]))
test('rejects missing alt', () => {
  const bad = structuredClone(content); bad.portfolio.pile[0].alt = ''
  expect(() => validateContent(bad)).toThrow(/alt/)
})
```

- [ ] **Step 2: Run** — `npx vitest run tests/format.test.js tests/content.test.js` → FAIL (modules missing).

- [ ] **Step 3: Implement**

`format.js` on `Intl.NumberFormat('pt-BR')`. Compact: `< 100 000` → thousands, ≤1 decimal ("33,7 mil", "9,6 mil"); `< 1 000 000` → whole thousands; `≥ 1 000 000` → millions, ≤2 decimals ("1,35 mi"); trailing ",0" dropped. Percent: ≤1 decimal, trailing ",0" dropped. `formatStat` dispatches on `kind`. `validateContent`: required fields of the shape above, every ImageRef `alt` non-empty, `stats.headline.length === 3`, `audience` null or object. `content.json`: spec values listed above; media refs point at basenames Task 3 produces (use `placeholder-NN` until then).

- [ ] **Step 4: Run** → PASS.

- [ ] **Step 5: Commit** — `git add src tests && git commit -m "feat: content model with dec/2026 metrics"`

---

### Task 3: Media pipeline and placeholder media

**Files:**
- Create: `scripts/optimize-images.mjs`, `src/lib/media.js`, `public/media/*` (generated)
- Modify: `src/content.json` (real basenames, w/h/alt/camera)
- Test: `tests/media.test.js`

**Interfaces:**
- Consumes: ImageRef/VideoRef (Task 2).
- Produces: `originals/<name>.(jpg|png|webp)` → `public/media/<name>-{640,1280,2000}.{avif,webp}` (never upscaled); `imageEl(ref: ImageRef, opts?: { sizes?: string, eager?: boolean }): HTMLPictureElement` (AVIF+WebP `<source>`s, `srcset`, `width`/`height` from ref, `loading="lazy"` unless eager, `decoding="async"`, `alt`); `videoEl(ref: VideoRef): HTMLVideoElement` (`muted playsinline loop autoplay preload="none"`, poster, `aria-label`=alt); `mediaEl(ref: MediaRef): HTMLElement`. URLs built from `import.meta.env.BASE_URL`.

- [ ] **Step 1: Collect placeholders** — per spec §9: pick photos/short videos from public `@hannaandraus`, `@creativeandraus` and the current Canva portfolio; **ask the user before downloading**; save into `originals/` (git-ignored) named by role (`show-01…`, `evento-01…`, `corporativo-01…`, `editorial-01…`, `lifestyle-01…`, `retrato-hanna`, `reel-2zdinizz.mp4`, …).

- [ ] **Step 2: Write failing test** — `tests/media.test.js`

```js
// @vitest-environment jsdom
import { imageEl, videoEl } from '../src/lib/media.js'
const ref = { src: 'show-01', alt: 'Artista no palco', w: 1600, h: 2000 }
test('picture has avif+webp, dims, lazy, alt', () => {
  const p = imageEl(ref)
  expect([...p.querySelectorAll('source')].map(s => s.type)).toEqual(['image/avif', 'image/webp'])
  const img = p.querySelector('img')
  expect(img.getAttribute('width')).toBe('1600'); expect(img.loading).toBe('lazy'); expect(img.alt).toBe('Artista no palco')
  expect(img.getAttribute('src')).toBe('/mediakit/media/show-01-1280.webp')
})
test('eager for LCP', () => expect(imageEl(ref, { eager: true }).querySelector('img').loading).toBe('eager'))
test('video is muted inline loop with poster', () => {
  const v = videoEl({ video: 'reel-01.mp4', poster: ref, alt: 'Reel' })
  expect(v.muted && v.loop && v.hasAttribute('playsinline')).toBe(true)
  expect(v.getAttribute('poster')).toBe('/mediakit/media/show-01-1280.webp')
})
```

- [ ] **Step 3: Run** → FAIL.

- [ ] **Step 4: Implement** `media.js`; `optimize-images.mjs` with sharp (AVIF q≈50, WebP q≈75, `withoutEnlargement`), copies `originals/*.mp4` to `public/media/`, exits non-zero naming the file if a video > 5 MB. Update `content.json` refs.

- [ ] **Step 5: Run** — `npm run images && npx vitest run` → PASS; `public/media/` populated; `content.test.js` still passes.

- [ ] **Step 6: Commit** — `git add scripts src public/media tests && git commit -m "feat: media pipeline and placeholder media"`

---

### Task 4: Motion foundation, nav and hero

**Files:**
- Create: `src/lib/motion.js`, `src/components/nav.js`, `src/components/hero.js`
- Modify: `src/pages/portfolio.js`, `src/pages/kit.js`, `src/styles/base.css`
- Test: `tests/motion.test.js`, `tests/hero.test.js`

**Interfaces:**
- Produces: `prefersReducedMotion(): boolean`; `safeInit(name: string, fn: () => void): void` (skips `fn` under reduced motion; catches and `console.error`s, never rethrows); `gsap` re-export with ScrollTrigger/Draggable/InertiaPlugin registered; `renderHero(el, hero, opts: { variant: 'portfolio' | 'kit' }): void` (h1 = name with letters in spans; roles line; `line`/`base` only when non-empty, `base` in `[data-base]`; image strip from `strip`/`images`, first image `eager`); `animateHero(el): void` (strip slides continuously behind/around the name — ViV; letters rise in — Josué); `initNav(): void` (nav compacts to pills after scroll).

- [ ] **Step 1: Failing tests**

```js
// tests/motion.test.js
// @vitest-environment jsdom
import { safeInit } from '../src/lib/motion.js'
test('safeInit swallows errors', () => {
  window.matchMedia = () => ({ matches: false })
  expect(() => safeInit('x', () => { throw new Error('boom') })).not.toThrow()
})
test('safeInit skips under reduced motion', () => {
  window.matchMedia = () => ({ matches: true }); let ran = false
  safeInit('x', () => { ran = true }); expect(ran).toBe(false)
})
```
```js
// tests/hero.test.js
// @vitest-environment jsdom
import { renderHero } from '../src/components/hero.js'
import content from '../src/content.json'
const mk = () => document.createElement('section')
test('portfolio hero', () => {
  const el = mk(); renderHero(el, content.portfolio.hero, { variant: 'portfolio' })
  expect(el.querySelector('h1').textContent).toBe('Hanna Andraus')
  expect(el.textContent).toContain('fotógrafa + storymaker')
  expect(el.querySelector('img').loading).toBe('eager')
})
test('empty base renders nothing', () => {
  const el = mk(); renderHero(el, { ...content.portfolio.hero, base: '' }, { variant: 'portfolio' })
  expect(el.innerHTML).not.toMatch(/undefined|null/); expect(el.querySelector('[data-base]')).toBeNull()
})
test('content visible without animation', () => {
  const el = mk(); renderHero(el, content.portfolio.hero, { variant: 'portfolio' })
  expect(el.innerHTML).not.toMatch(/opacity:\s*0|visibility:\s*hidden/)
})
```

- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** — hidden start states only inside `animateHero` (`gsap.from`), never in markup/CSS. Pages: `renderHero(...)` then `safeInit('hero', () => animateHero(el))`, `safeInit('nav', initNav)`.
- [ ] **Step 4: Run** → PASS. Then `npm run dev`, open `/mediakit/` and `/mediakit/kit/` at 375 px and 1440 px: giant name fills width, strip moves, nav switches pages.
- [ ] **Step 5: Commit** — `git commit -am "feat: hero, nav and motion foundation"` (add new files first)

---

### Task 5: Portfolio sections

**Files:**
- Create: `src/components/projects.js`, `src/components/pile.js`, `src/components/about.js`, `src/components/contact.js`, `src/styles/portfolio.css`
- Modify: `src/pages/portfolio.js`
- Test: `tests/portfolio.test.js`

**Interfaces:**
- Consumes: `imageEl`, `mediaEl` (Task 3); `safeInit`, `gsap` (Task 4); `content.portfolio`.
- Produces:
  - `renderProjects(el, categories: Category[]): void` — groups (`<h2>` "Fotografia", "Vídeo"), rows `<button data-project="<id>">` showing name · category · year (year and its separator omitted when absent). Cover preview on hover, and on first touch tap; second tap (or click with mouse) calls `openProject`.
  - `openProject(project: Project): HTMLDialogElement` — full-screen `<dialog>` gallery; images with `camera` get `.poster` + caption; closes on Esc, close button; focus returns to the row.
  - `renderPile(el, images: ImageRef[]): void` + `initPile(el): void` — Draggable + inertia (Jorge); touch horizontal swipe sends top photo to the back; visible `<button data-shuffle>` "embaralhar ✹" does the same (keyboard/reduced motion).
  - `renderAbout(el, about): void`; `renderContact(el, contact, opts: { otherPage: { href: string, label: string } }): void` — big `mailto:` link, `https://instagram.com/<handle>` per handle, CTA text, link to other page.

- [ ] **Step 1: Failing tests** (`// @vitest-environment jsdom`), each with real assertions:
  - `categories grouped as in spec` — `h2` texts `['Fotografia','Vídeo']`; Fotografia rows include the 4 spec names, Vídeo the 3.
  - `project without year has no stray separator` — row text contains neither `undefined` nor ends with `·`.
  - `first touch tap previews, second opens` — two `pointerup` events with `pointerType: 'touch'` → `dialog.open` false after first, true after second.
  - `dialog closes on Escape and restores focus` — `document.activeElement` is the row after close.
  - `shuffle button reorders pile` — click `[data-shuffle]` → former first image now last.
  - `portfolio contact` — `a[href="mailto:andrauzfoto@gmail.com"]` exists; `a[href="https://instagram.com/creativeandraus"]` exists; no `wa.me`, no `andrauzcreative`.
- [ ] **Step 2: Run** — `npx vitest run tests/portfolio.test.js` → FAIL.
- [ ] **Step 3: Implement** and wire in `portfolio.js` (render all sections first, then `safeInit` per animation: section reveals via ScrollTrigger, `initPile`).
- [ ] **Step 4: Run** → PASS. Browser at 375 px with touch emulation: tap-preview/open, swipe pile, dialog scroll/close.
- [ ] **Step 5: Commit** — `git add src tests && git commit -m "feat: portfolio projects, pile, about and contact"`

---

### Task 6: Media kit sections

**Files:**
- Create: `src/components/stats.js`, `src/components/reels.js`, `src/components/formats.js`, `src/components/brands.js`, `src/components/audience.js`, `src/styles/kit.css`
- Modify: `src/pages/kit.js`
- Test: `tests/kit.test.js`

**Interfaces:**
- Consumes: `formatStat`, `formatCompact`, `formatPercent` (Task 2); `mediaEl` (Task 3); `safeInit`, `gsap` (Task 4); `renderContact` (Task 5); `content.kit`.
- Produces:
  - `renderStats(el, stats): void` — headline trio huge, supporting row, growth row labelled "desde set/2026", stamp `dados de ${asOf}`; each number element has `data-value` (raw) and its **final formatted** text. `animateStats(el): void` counts up from 0 when scrolled into view.
  - `renderReels(el, reels): void` — card per reel: media, `${formatCompact(views)} visualizações`, `${formatPercent(engagement)} engajamento`.
  - `renderFormats(el, formats, note: string): void`.
  - `renderBrands(el, brands, cases): void` — brand name/logo + `formatCompact(views)` when present; case cards with `highlight` large.
  - `renderAudience(el, audience): void` — `audience === null` → `el.remove()` and remove nav anchor to it.
- [ ] **Step 1: Failing tests** (`// @vitest-environment jsdom`), each with real assertions:
  - `headline formatted pt-BR` — rendered text includes `11,7%`, `5,2%`, `155 mil`.
  - `stamp` — includes `dados de dez/2026`.
  - `final values without animation` — no `[data-value]` has text `0`.
  - `never shows 11,8%` — full kit render (all components) has no `11,8%`.
  - `brands views only` — Bruska row contains `33,7 mil` and no `%`.
  - `reels views + engagement` — 2ZDinizz card contains `317 mil` and `24%`.
  - `formats note, no prices` — includes `valores sob consulta`; no `R$`.
  - `null audience removes section` — after `renderAudience(el, null)`, `el.isConnected === false`.
  - `kit contact` — `mailto:hannaandrausctt@gmail.com`, `https://instagram.com/hannaandraus`, text `bora criar junto?`.
- [ ] **Step 2: Run** — `npx vitest run tests/kit.test.js` → FAIL.
- [ ] **Step 3: Implement** and wire in `kit.js`; contact via `renderContact(el, content.kit.contact, { otherPage: { href: import.meta.env.BASE_URL, label: 'portfólio' } })`.
- [ ] **Step 4: Run** → PASS. Browser 375 px + 1440 px: counters land on final values; with reduced-motion emulation final values show instantly.
- [ ] **Step 5: Commit** — `git add src tests && git commit -m "feat: media kit stats, reels, formats, brands and contact"`

---

### Task 7: Quality pass and release

- [ ] **Step 1: Full suite** — `npm test` → all PASS.
- [ ] **Step 2: JS budget** — `npm run build`; for each page's entry chunk in `dist/assets/`: `gzip -c <file> | wc -c` < 150000.
- [ ] **Step 3: Lighthouse mobile** on `npm run preview` for `/mediakit/` and `/mediakit/kit/` → Performance ≥ 90, Accessibility ≥ 95, LCP < 2.5 s. Fix and re-run until met.
- [ ] **Step 4: Manual pass** at 375 px (touch) and 1440 px, with and without reduced motion: each Review Focus item behaves as stated.
- [ ] **Step 5: Commit** — `git commit -am "chore: performance and accessibility pass"`
- [ ] **Step 6: Release (user OK required)** — ask before pushing. Push `feat/site` as `icaroiene`, open PR to `main`. Before merge, Hanna sets **Settings → Pages → Source: GitHub Actions** (or grants Admin). After merge, both URLs load: `https://hannaandrausctt-byte.github.io/mediakit/` and `.../mediakit/kit/`.

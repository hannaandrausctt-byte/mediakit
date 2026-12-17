import { test, expect } from 'vitest'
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

// --- refine pass ---
const projects = content.portfolio.categories.flatMap((c) => c.projects)
const keysOf = (refs) => {
  const out = new Set()
  for (const r of refs) {
    if ('video' in r) { out.add(r.video); out.add(r.poster.src) } else out.add(r.src)
  }
  return out
}

test('about has photos (>= 1), validator requires them', () => {
  expect(content.portfolio.about.photos.map((p) => p.src)).toEqual(['hanna-01', 'hanna-02', 'hanna-03'])
  expect(content.portfolio.about).not.toHaveProperty('photo')
  const bad = structuredClone(content); bad.portfolio.about.photos = []
  expect(() => validateContent(bad)).toThrow(/about\.photos/)
})

test('no project years; camera only where known', () => {
  for (const p of projects) expect(p, p.id).not.toHaveProperty('year')
  const cams = []
  JSON.stringify(content, (k, v) => { if (v && typeof v === 'object' && 'camera' in v) cams.push([v.src, v.camera]); return v })
  expect(cams.length).toBeGreaterThan(0)
  expect(cams.every(([src, cam]) => src === 'show-03' && cam === 'Shot on iPhone 16 Pro Max')).toBe(true)
})

test('group, category and format names are lowercase (acronyms aside)', () => {
  for (const c of content.portfolio.categories) {
    expect(c.group).toBe(c.group.toLowerCase())
    expect(c.name).toBe(c.name.toLowerCase())
  }
  for (const f of content.kit.formats) expect(f.name.replace(/\b[A-Z]{2,}\b/g, '')).toBe(f.name.replace(/\b[A-Z]{2,}\b/g, '').toLowerCase())
  expect(content.kit.formats[0].name).toBe('publi em reels e feed')
  const bad = structuredClone(content); bad.portfolio.categories[0].group = 'Fotografia'
  expect(() => validateContent(bad)).toThrow(/group/)
})

test('a media item belongs to one named project', () => {
  const owner = new Map()
  for (const p of projects) {
    for (const k of keysOf([p.cover, ...p.media])) {
      expect(owner.get(k) ?? p.id, `${k} in ${owner.get(k)} and ${p.id}`).toBe(p.id)
      owner.set(k, p.id)
    }
  }
})

test('cases only reuse media from projects of the same client/event', () => {
  for (const c of content.kit.cases) {
    for (const k of keysOf(c.media)) {
      const p = projects.find((p) => keysOf([p.cover, ...p.media]).has(k))
      if (p) expect(c.title, `${k} (${p.name})`).toContain(p.name)
    }
  }
})

test('copy: curly quotes, no stiff or unsupported claims', () => {
  const s = JSON.stringify(content)
  expect(s).not.toMatch(/\\"/)
  expect(s).not.toMatch(/personal trainer/i)
  expect(content.kit.reels[0].title).toContain('“faz um love song pra mim?”')
})

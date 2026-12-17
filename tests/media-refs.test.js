// Every media ref in content.json must point at files that exist in
// public/media (run `npm run images` after adding originals), and its w/h must
// imply only derivative tiers that were actually written.
import { test, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import content from '../src/content.json'
import { variantWidths } from '../src/lib/media.js'

const mediaDir = join(import.meta.dirname, '..', 'public', 'media')
const has = (name) => existsSync(join(mediaDir, name))

const images = new Map()
const videos = new Set()
JSON.stringify(content, (key, v) => {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    if (typeof v.src === 'string' && 'w' in v) images.set(`${v.src} ${v.w}x${v.h}`, v)
    if (typeof v.video === 'string') videos.add(v.video)
  }
  return v
})

test('content has media refs to check', () => {
  expect(images.size).toBeGreaterThan(20)
  expect(videos.size).toBeGreaterThan(0)
})

test.each([...images.values()].map((r) => [`${r.src} (${r.w}x${r.h})`, r]))('%s: every implied tier exists', (_, r) => {
  const missing = []
  for (const ext of ['avif', 'webp']) {
    if (!has(`${r.src}-640.${ext}`)) missing.push(`${r.src}-640.${ext}`)
    for (const { tier } of variantWidths(r.w, r.h)) {
      const f = `${r.src}-${tier}.${ext}`
      if (!has(f)) missing.push(f)
    }
  }
  expect(missing).toEqual([])
})

test.each([...videos])('%s exists', (v) => expect(has(v)).toBe(true))

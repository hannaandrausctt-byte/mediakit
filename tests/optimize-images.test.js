import { test, expect, beforeAll, afterAll } from 'vitest'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, existsSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'

const script = join(import.meta.dirname, '..', 'scripts', 'optimize-images.mjs')
let root

const run = (inDir, outDir) =>
  spawnSync(process.execPath, [script, '--in', inDir, '--out', outDir], { encoding: 'utf8' })

const jpeg = (w, h, file) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r: 200, g: 80, b: 40 } } })
    .jpeg()
    .toFile(file)

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'optimize-images-'))
})
afterAll(() => rmSync(root, { recursive: true, force: true }))

test('2400x1600 jpeg -> 6 derivatives, 2000 webp is 2000 wide, prints size', async () => {
  const inDir = join(root, 'big-in'), outDir = join(root, 'big-out')
  mkdirSync(inDir)
  await jpeg(2400, 1600, join(inDir, 'show-01.jpg'))
  const r = run(inDir, outDir)
  expect(r.status, r.stderr).toBe(0)
  expect(r.stdout).toContain('show-01: 2400x1600')
  const expected = [640, 1280, 2000].flatMap((w) => [`show-01-${w}.avif`, `show-01-${w}.webp`])
  for (const f of expected) expect(existsSync(join(outDir, f)), f).toBe(true)
  expect((await sharp(join(outDir, 'show-01-2000.webp')).metadata()).width).toBe(2000)
  expect((await sharp(join(outDir, 'show-01-640.avif')).metadata()).width).toBe(640)
})

test('1000x800 jpeg is never upscaled: tiers wider than the original are skipped', async () => {
  const inDir = join(root, 'small-in'), outDir = join(root, 'small-out')
  mkdirSync(inDir)
  await jpeg(1000, 800, join(inDir, 'small.jpg'))
  const r = run(inDir, outDir)
  expect(r.status, r.stderr).toBe(0)
  expect(readdirSync(outDir).sort()).toEqual(['small-640.avif', 'small-640.webp'])
})

test('mp4 over 5 MB fails naming the file', () => {
  const inDir = join(root, 'video-in'), outDir = join(root, 'video-out')
  mkdirSync(inDir)
  writeFileSync(join(inDir, 'big.mp4'), Buffer.alloc(Math.round(5.1 * 1024 * 1024)))
  const r = run(inDir, outDir)
  expect(r.status).not.toBe(0)
  expect(r.stderr).toContain('big.mp4')
})

test('small mp4 is copied', () => {
  const inDir = join(root, 'video-ok-in'), outDir = join(root, 'video-ok-out')
  mkdirSync(inDir)
  writeFileSync(join(inDir, 'reel.mp4'), Buffer.alloc(1024))
  const r = run(inDir, outDir)
  expect(r.status, r.stderr).toBe(0)
  expect(existsSync(join(outDir, 'reel.mp4'))).toBe(true)
})

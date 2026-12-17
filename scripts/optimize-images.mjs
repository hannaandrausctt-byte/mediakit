#!/usr/bin/env node
// originals/ -> public/media/
//
//   node scripts/optimize-images.mjs [--in originals] [--out public/media]
//
// Images (jpg/jpeg/png/webp): writes <name>-{640,1280,2000}.{avif,webp},
// auto-rotated by EXIF. Never upscales: a tier wider than the original is
// SKIPPED (not written), except 640, which is always written (at original size
// when the original is narrower). Every output is capped at a 2000 px long
// edge. This rule is mirrored by variantWidths() in src/lib/media.js, which
// builds srcset from the same tiers; keep the two in sync.
// Prints "<name>: <w>x<h>" (oriented original size) for content.json.
//
// Videos (*.mp4): copied as-is. Any mp4 > 5 MB fails the run (exit 1).
// Outputs newer than their input are left untouched.
//
// Checks before any work: file names with whitespace fail the run (they break
// URLs/srcset), as do two images sharing a basename (show-01.jpg + show-01.png
// would write the same outputs). Other files (heic, mov, ...) are skipped with
// a warning; sub-folders and dotfiles are ignored.

import { readdir, stat, mkdir, copyFile } from 'node:fs/promises'
import { join, extname, basename } from 'node:path'
import sharp from 'sharp'

const TIERS = [640, 1280, 2000]
const MAX_EDGE = 2000
const MAX_VIDEO_BYTES = 5 * 1024 * 1024
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp'])
const FORMATS = [
  ['avif', { quality: 50 }],
  ['webp', { quality: 75 }],
]

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

// Same rule as variantWidths() in src/lib/media.js.
function variantTiers(w, h) {
  const cap = h > w ? Math.round((MAX_EDGE * w) / h) : MAX_EDGE
  const seen = new Set()
  const out = []
  for (const tier of TIERS) {
    if (tier !== TIERS[0] && tier > w) continue
    const width = Math.min(tier, w, cap)
    if (seen.has(width)) continue
    seen.add(width)
    out.push(tier)
  }
  return out
}

async function mtime(path) {
  try {
    return (await stat(path)).mtimeMs
  } catch {
    return -1
  }
}

async function processImage(file, outDir) {
  const name = basename(file, extname(file))
  const meta = await sharp(file).metadata()
  const swap = (meta.orientation ?? 1) >= 5
  const w = swap ? meta.height : meta.width
  const h = swap ? meta.width : meta.height
  const inTime = await mtime(file)

  for (const tier of variantTiers(w, h)) {
    for (const [ext, opts] of FORMATS) {
      const out = join(outDir, `${name}-${tier}.${ext}`)
      if ((await mtime(out)) >= inTime) continue
      await sharp(file)
        .rotate()
        .resize({ width: tier, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
        [ext](opts)
        .toFile(out)
    }
  }
  console.log(`${name}: ${w}x${h}`)
}

async function processVideo(file, outDir) {
  const { mtimeMs } = await stat(file)
  const out = join(outDir, basename(file))
  if ((await mtime(out)) < mtimeMs) await copyFile(file, out)
  console.log(`${basename(file)}: copied`)
}

async function main() {
  const inDir = arg('in', 'originals')
  const outDir = arg('out', 'public/media')
  await mkdir(outDir, { recursive: true })
  const entries = await readdir(inDir, { withFileTypes: true })
  const files = entries
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort()

  const problems = []
  const spaced = files.filter((f) => /\s/.test(f))
  if (spaced.length) {
    problems.push(`File names must not contain spaces: ${spaced.map((f) => `"${f}"`).join(', ')}. Rename them (e.g. show-01.jpg).`)
  }
  const byName = new Map()
  for (const f of files) {
    if (!IMAGE_EXT.has(extname(f).toLowerCase())) continue
    const key = basename(f, extname(f)).toLowerCase()
    byName.set(key, [...(byName.get(key) ?? []), f])
  }
  const dupes = [...byName.values()].filter((list) => list.length > 1)
  if (dupes.length) {
    problems.push(`Duplicate image names (same output files): ${dupes.map((l) => l.join(' + ')).join('; ')}. Keep one or rename.`)
  }
  if (problems.length) {
    for (const p of problems) console.error(p)
    process.exit(1)
  }
  for (const f of files) {
    const ext = extname(f).toLowerCase()
    if (!IMAGE_EXT.has(ext) && ext !== '.mp4') {
      console.warn(`Skipping ${f}: unsupported type (${ext || 'no extension'}). Convert to jpg/png/webp or mp4.`)
    }
  }

  // Check video sizes first so a bad file fails fast, before slow encodes.
  const tooBig = []
  for (const f of files) {
    if (extname(f).toLowerCase() !== '.mp4') continue
    const { size } = await stat(join(inDir, f))
    if (size > MAX_VIDEO_BYTES) tooBig.push(`${f} (${(size / 1024 / 1024).toFixed(1)} MB)`)
  }
  if (tooBig.length) {
    console.error(`Video over 5 MB: ${tooBig.join(', ')}. Trim/re-encode it or link out.`)
    process.exit(1)
  }

  for (const f of files) {
    const path = join(inDir, f)
    const ext = extname(f).toLowerCase()
    if (IMAGE_EXT.has(ext)) await processImage(path, outDir)
    else if (ext === '.mp4') await processVideo(path, outDir)
  }
}

main().catch((err) => {
  console.error(err.message ?? err)
  process.exit(1)
})

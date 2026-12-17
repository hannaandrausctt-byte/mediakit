// Generates the Open Graph share images (1200x630 JPEG):
//   public/og-portfolio.jpg  and  public/og-kit.jpg
// Paper background, the name in a heavy grotesk, a role line, and three photos
// from originals/ as tilted white "poster" frames (the site's signature).
// Run: node scripts/make-og.mjs   (outputs are committed; not part of the build)
//
// Text is rendered by sharp/pango. Pango cannot read the site's Archivo woff2,
// so the script uses Helvetica Neue Condensed Black when available (macOS) and
// falls back to the default bold sans elsewhere.
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import sharp from 'sharp'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const W = 1200
const H = 630
const PAPER = '#f4f2ee'
const INK = '#141414'
const MUTED = '#6f6b66'
const ACCENT = '#ff5a1f'

// fontconfig needs a writable cache dir; sandboxes/CI may not have one.
process.env.XDG_CACHE_HOME ||= join(tmpdir(), 'mediakit-fontconfig')
mkdirSync(process.env.XDG_CACHE_HOME, { recursive: true })

const HN = '/System/Library/Fonts/HelveticaNeue.ttc'
const DISPLAY = existsSync(HN)
  ? { font: 'Helvetica Neue Condensed Black', fontfile: HN }
  : { font: 'sans-serif Bold' }
const TEXT = existsSync(HN) ? { font: 'Helvetica Neue Medium', fontfile: HN } : { font: 'sans-serif' }

const PAGES = [
  {
    out: 'public/og-portfolio.jpg',
    label: 'portfólio',
    role: 'fotógrafa + storymaker',
    line: 'cobertura de shows e eventos, fotografia e vídeo',
    photos: ['show-03', 'ig-creative-04', 'show-05'],
  },
  {
    out: 'public/og-kit.jpg',
    label: 'mídia kit',
    role: 'creator · música, lifestyle & fotografia',
    line: 'números, destaques, marcas e formatos',
    photos: ['hanna-01', 'hanna-02', 'hanna-03'],
  },
]

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Pango text -> RGBA PNG buffer + size. */
async function text(str, { size, color = INK, face = DISPLAY, spacing = 0, width }) {
  const markup = `<span foreground="${color}" letter_spacing="${Math.round(spacing * 1024)}">${esc(str)}</span>`
  const { data, info } = await sharp({
    text: { text: markup, font: `${face.font} ${size}`, fontfile: face.fontfile, rgba: true, dpi: 72, width },
  })
    .png()
    .toBuffer({ resolveWithObject: true })
  return { input: data, width: info.width, height: info.height }
}

/** 8-point star (the site's ✹) as SVG. */
function star(size, color = ACCENT) {
  const r = size / 2
  const rays = Array.from({ length: 8 }, (_, i) =>
    `<path d="M${-r * 0.13} ${-r} L${r * 0.13} ${-r} L${r * 0.065} 0 L${-r * 0.065} 0 Z" transform="rotate(${i * 45})"/>`,
  ).join('')
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><g fill="${color}" transform="translate(${r} ${r})">${rays}<circle r="${r * 0.2}"/></g></svg>`,
  )
}

/** A photo in a white poster frame, rotated, with a soft shadow. */
async function poster(name, { w, h, angle }) {
  // Portraits of Hanna crop from the top (face); stage shots by saliency.
  const position = name.startsWith('hanna-') ? 'north' : sharp.strategy.attention
  const pad = Math.round(w * 0.045)
  const bottom = Math.round(w * 0.14)
  const photo = await sharp(join(ROOT, 'originals', `${name}.jpg`))
    .rotate()
    .resize(w, h, { fit: 'cover', position })
    .toBuffer()
  const fw = w + pad * 2
  const fh = h + pad + bottom
  const framed = await sharp({ create: { width: fw, height: fh, channels: 4, background: '#ffffff' } })
    .composite([{ input: photo, left: pad, top: pad }])
    .png()
    .toBuffer()
  // Shadow: a blurred dark rectangle under the frame, then both rotated.
  const m = 40
  // (sharp applies composite after blur within one pipeline, so two passes.)
  const shadowRect = await sharp({ create: { width: fw + m * 2, height: fh + m * 2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${fw}" height="${fh}"><rect width="${fw}" height="${fh}" fill="rgba(0,0,0,0.28)"/></svg>`), left: m, top: m + 12 }])
    .png()
    .toBuffer()
  const shadow = await sharp(shadowRect).blur(14).png().toBuffer()
  const card = await sharp(shadow).composite([{ input: framed, left: m, top: m }]).png().toBuffer()
  return sharp(card).rotate(angle, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true })
}

async function make(page) {
  const layers = []

  // Photos: three tilted posters on the right, back to front.
  const slots = [
    { w: 250, h: 312, angle: -7, x: 690, y: 40 },
    { w: 250, h: 312, angle: 5, x: 905, y: 150 },
    { w: 220, h: 275, angle: -2, x: 760, y: 300 },
  ]
  for (const [i, name] of page.photos.entries()) {
    const s = slots[i]
    const { data } = await poster(name, s)
    layers.push({ input: data, left: s.x - 40, top: s.y - 40 })
  }

  // Label: ✹ + page name, top-left.
  const lab = await text(page.label, { size: 26, color: INK, face: TEXT })
  layers.push({ input: star(26), left: 64, top: 62 })
  layers.push({ input: lab.input, left: 100, top: 60 })

  // Name: two huge lines.
  const l1 = await text('Hanna', { size: 168, spacing: -4 })
  const l2 = await text('Andraus', { size: 168, spacing: -4 })
  const nameTop = 112
  layers.push({ input: l1.input, left: 56, top: nameTop })
  layers.push({ input: l2.input, left: 56, top: nameTop + Math.round(l1.height * 0.9) })

  // Role + line, bottom-left.
  const role = await text(page.role, { size: 38, spacing: -0.5, width: 620 })
  const line = await text(page.line, { size: 22, color: MUTED, face: TEXT, width: 620 })
  const lineTop = H - 64 - line.height
  const roleTop = lineTop - 10 - role.height
  layers.push({ input: role.input, left: 64, top: roleTop })
  layers.push({ input: line.input, left: 64, top: lineTop })

  const out = join(ROOT, page.out)
  await sharp({ create: { width: W, height: H, channels: 3, background: PAPER } })
    .composite(layers)
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(out)
  console.log(`wrote ${page.out}`)
}

for (const page of PAGES) await make(page)

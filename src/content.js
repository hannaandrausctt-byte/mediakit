// Validates the shape of src/content.json.
// validateContent throws an Error naming the first bad path, e.g.
// "kit.stats.headline must have 3 items". Returns nothing when valid.

// Display labels come lowercase from content (components never re-capitalize).
const GROUPS = ['fotografia', 'vídeo']
const STAT_KINDS = ['integer', 'compact', 'percent', 'growth']

const fail = (path, msg) => { throw new Error(`${path} ${msg}`) }

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v)

function obj(v, path) {
  if (!isObj(v)) fail(path, 'must be an object')
  return v
}

function str(v, path, { allowEmpty = false } = {}) {
  if (typeof v !== 'string') fail(path, 'must be a string')
  if (!allowEmpty && v.trim() === '') fail(path, 'must be a non-empty string')
  return v
}

function num(v, path, { positive = false } = {}) {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(path, 'must be a number')
  if (positive && v <= 0) fail(path, 'must be a positive number')
  return v
}

function arr(v, path, each, { min = 0 } = {}) {
  if (!Array.isArray(v)) fail(path, 'must be an array')
  if (v.length < min) fail(path, `must have at least ${min} item${min === 1 ? '' : 's'}`)
  v.forEach((item, i) => each(item, `${path}[${i}]`))
  return v
}

function optional(v, path, check) {
  if (v !== undefined) check(v, path)
}

function imageRef(v, path) {
  obj(v, path)
  str(v.src, `${path}.src`)
  str(v.alt, `${path}.alt`)
  num(v.w, `${path}.w`, { positive: true })
  num(v.h, `${path}.h`, { positive: true })
  optional(v.camera, `${path}.camera`, str)
}

function videoRef(v, path) {
  obj(v, path)
  str(v.video, `${path}.video`)
  imageRef(v.poster, `${path}.poster`)
  str(v.alt, `${path}.alt`)
}

function mediaRef(v, path) {
  obj(v, path)
  if ('video' in v) videoRef(v, path)
  else imageRef(v, path)
}

function stat(v, path) {
  obj(v, path)
  num(v.value, `${path}.value`)
  if (!STAT_KINDS.includes(v.kind)) fail(`${path}.kind`, `must be one of ${STAT_KINDS.join(', ')}`)
  str(v.label, `${path}.label`)
}

function contact(v, path) {
  obj(v, path)
  str(v.email, `${path}.email`)
  arr(v.instagram, `${path}.instagram`, str, { min: 1 })
  str(v.cta, `${path}.cta`)
}

function project(v, path) {
  obj(v, path)
  str(v.id, `${path}.id`)
  str(v.name, `${path}.name`)
  optional(v.year, `${path}.year`, num)
  imageRef(v.cover, `${path}.cover`)
  arr(v.media, `${path}.media`, mediaRef, { min: 1 })
}

function category(v, path) {
  obj(v, path)
  str(v.id, `${path}.id`)
  if (!GROUPS.includes(v.group)) fail(`${path}.group`, `must be one of ${GROUPS.join(', ')}`)
  str(v.name, `${path}.name`)
  arr(v.projects, `${path}.projects`, project, { min: 1 })
}

function portfolio(v, path) {
  obj(v, path)

  const hero = obj(v.hero, `${path}.hero`)
  str(hero.title, `${path}.hero.title`)
  str(hero.roles, `${path}.hero.roles`)
  str(hero.line, `${path}.hero.line`, { allowEmpty: true })
  str(hero.base, `${path}.hero.base`, { allowEmpty: true })
  arr(hero.strip, `${path}.hero.strip`, imageRef, { min: 1 })

  arr(v.categories, `${path}.categories`, category, { min: 1 })
  arr(v.pile, `${path}.pile`, imageRef, { min: 1 })

  const about = obj(v.about, `${path}.about`)
  str(about.heading, `${path}.about.heading`)
  arr(about.paragraphs, `${path}.about.paragraphs`, str, { min: 1 })
  arr(about.photos, `${path}.about.photos`, imageRef, { min: 1 })

  contact(v.contact, `${path}.contact`)
}

function share(v, path) {
  obj(v, path)
  str(v.label, `${path}.label`)
  num(v.share, `${path}.share`)
}

function kit(v, path) {
  obj(v, path)

  const hero = obj(v.hero, `${path}.hero`)
  str(hero.title, `${path}.hero.title`)
  str(hero.roles, `${path}.hero.roles`)
  arr(hero.images, `${path}.hero.images`, imageRef, { min: 1 })
  optional(v.intro, `${path}.intro`, str)

  const stats = obj(v.stats, `${path}.stats`)
  str(stats.asOf, `${path}.stats.asOf`)
  if (!Array.isArray(stats.headline) || stats.headline.length !== 3) {
    fail(`${path}.stats.headline`, 'must have 3 items')
  }
  arr(stats.headline, `${path}.stats.headline`, stat)
  arr(stats.supporting, `${path}.stats.supporting`, stat)
  arr(stats.growth, `${path}.stats.growth`, stat)

  arr(v.reels, `${path}.reels`, (r, p) => {
    obj(r, p)
    str(r.title, `${p}.title`)
    num(r.views, `${p}.views`)
    num(r.engagement, `${p}.engagement`)
    mediaRef(r.media, `${p}.media`)
  })

  if (v.audience !== null) {
    const a = obj(v.audience, `${path}.audience`)
    for (const k of ['age', 'gender', 'cities']) arr(a[k], `${path}.audience.${k}`, share)
  }

  arr(v.formats, `${path}.formats`, (f, p) => {
    obj(f, p)
    str(f.name, `${p}.name`)
    str(f.description, `${p}.description`)
    optional(f.media, `${p}.media`, mediaRef)
  }, { min: 1 })
  str(v.formatsNote, `${path}.formatsNote`)

  arr(v.brands, `${path}.brands`, (b, p) => {
    obj(b, p)
    str(b.name, `${p}.name`)
    optional(b.views, `${p}.views`, num)
    // Logo: a static file under public/ ({ file, w, h }) or a processed ImageRef.
    optional(b.logo, `${p}.logo`, (l, lp) => {
      if (l && typeof l === 'object' && 'file' in l) {
        str(l.file, `${lp}.file`)
        if (!/^logos\/[\w.-]+\.(svg|png|webp)$/.test(l.file)) fail(`${lp}.file`, 'must be logos/<name>.(svg|png|webp)')
        num(l.w, `${lp}.w`, { positive: true })
        num(l.h, `${lp}.h`, { positive: true })
      } else {
        imageRef(l, lp)
      }
    })
    // Brand engagement % is never displayed (spec §5.3), so it must not be stored either.
    if ('engagement' in b) fail(`${p}.engagement`, 'must not be present (views only)')
  })

  arr(v.cases, `${path}.cases`, (c, p) => {
    obj(c, p)
    str(c.title, `${p}.title`)
    str(c.body, `${p}.body`)
    str(c.highlight, `${p}.highlight`)
    arr(c.media, `${p}.media`, mediaRef)
  })

  contact(v.contact, `${path}.contact`)
}

/** Throws an Error naming the first invalid path; returns undefined when valid. */
export function validateContent(c) {
  obj(c, 'content')
  portfolio(c.portfolio, 'portfolio')
  kit(c.kit, 'kit')
}

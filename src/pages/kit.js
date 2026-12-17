import '@fontsource-variable/archivo'
import '@fontsource-variable/inter'
import '../styles/base.css'
import '../styles/kit.css'
import '../styles/footer.css'
import content from '../content.json'
import { safeInit } from '../lib/motion.js'
import { hydratePosters } from '../lib/media.js'
import { initNav } from '../components/nav.js'
import { initCursor } from '../components/cursor.js'
import { renderHero, renderIntro, animateHero } from '../components/hero.js'
import { renderStats, animateStats } from '../components/stats.js'
import { renderReels, animateReels } from '../components/reels.js'
import { renderAudience } from '../components/audience.js'
import { renderFormats, animateFormats } from '../components/formats.js'
import { renderBrands, animateBrands } from '../components/brands.js'
import { renderContact, animateContact } from '../components/contact.js'

const k = content.kit
const $ = (id) => document.getElementById(id)

// Render every section first; a failure in one section must not blank the others.
function section(name, fn) {
  try {
    fn()
  } catch (err) {
    console.error(`[render:${name}]`, err)
  }
}

section('hero', () => renderHero($('hero'), k.hero, { variant: 'kit' }))
section('intro', () => renderIntro($('intro'), k.intro))
section('numeros', () => renderStats($('numeros'), k.stats))
section('destaques', () => renderReels($('destaques'), k.reels))
section('marcas', () => renderBrands($('marcas'), k.brands, k.cases))
section('formatos', () => renderFormats($('formatos'), k.formats, k.formatsNote))
section('publico', () => renderAudience($('publico'), k.audience))
section('contato', () =>
  renderContact($('contato'), k.contact, {
    otherPage: { href: import.meta.env.BASE_URL, label: 'portfólio' },
  }),
)

// Video posters load lazily once rendered (contract 5).
section('posters', () => hydratePosters(document))
// Custom cursor: fine pointers only; also under reduced motion (it just snaps),
// so it is not started through safeInit.
section('cursor', () => initCursor())

// Motion is an enhancement: skipped under reduced motion, errors swallowed.
safeInit('nav', () => initNav())
safeInit('hero', () => animateHero($('hero')))
safeInit('numeros', () => animateStats($('numeros')))
safeInit('destaques', () => animateReels($('destaques')))
safeInit('marcas', () => animateBrands($('marcas')))
safeInit('formatos', () => animateFormats($('formatos')))
safeInit('contato', () => animateContact($('contato')))

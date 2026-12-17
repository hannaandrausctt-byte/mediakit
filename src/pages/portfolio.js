import '@fontsource-variable/archivo'
import '@fontsource-variable/inter'
import '../styles/base.css'
import '../styles/portfolio.css'
import '../styles/footer.css'
import content from '../content.json'
import { safeInit } from '../lib/motion.js'
import { hydratePosters } from '../lib/media.js'
import { initNav } from '../components/nav.js'
import { initCursor } from '../components/cursor.js'
import { renderHero, animateHero } from '../components/hero.js'
import { renderProjects, animateProjects } from '../components/projects.js'
import { renderPile, initPile } from '../components/pile.js'
import { renderAbout, animateAbout } from '../components/about.js'
import { renderContact, animateContact } from '../components/contact.js'

const c = content.portfolio
const $ = (id) => document.getElementById(id)

// Render every section first; a failure in one section must not blank the others.
function section(name, fn) {
  try {
    fn()
  } catch (err) {
    console.error(`[render:${name}]`, err)
  }
}

section('hero', () => renderHero($('hero'), c.hero, { variant: 'portfolio' }))
section('projetos', () => renderProjects($('projetos'), c.categories))
section('playground', () => renderPile($('playground'), c.pile))
section('sobre', () => renderAbout($('sobre'), c.about))
section('contato', () =>
  renderContact($('contato'), c.contact, {
    otherPage: { href: `${import.meta.env.BASE_URL}kit/`, label: 'mídia kit' },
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
safeInit('projetos', () => animateProjects($('projetos')))
safeInit('playground', () => initPile($('playground')))
safeInit('sobre', () => animateAbout($('sobre')))
safeInit('contato', () => animateContact($('contato')))

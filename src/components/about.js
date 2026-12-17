// Sobre: huge "oi, prazer! :)", a few paragraphs, her photo in the poster
// frame and a handwritten-feel signature.
// renderAbout() writes final, fully visible DOM; animateAbout() only adds motion.
import { imageEl } from '../lib/media.js'
import { gsap } from '../lib/motion.js'
import '../styles/about.css'

const SIZES = '(max-width: 800px) 82vw, 34vw'

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const filled = (v) => typeof v === 'string' && v.trim() !== ''

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{heading:string, paragraphs?:string[], photo?:{src:string,alt:string,w:number,h:number,camera?:string}}} about
 */
export function renderAbout(el, about) {
  el.classList.add('about')
  el.replaceChildren()

  el.append(node('p', 'section__label', 'sobre'))

  if (filled(about.heading)) el.append(node('h2', 'about__heading display', about.heading.trim()))

  const body = node('div', 'about__body')

  if (about.photo) {
    const fig = node('figure', 'about__photo poster')
    fig.append(imageEl(about.photo, { sizes: SIZES }))
    if (filled(about.photo.camera)) {
      fig.append(node('figcaption', 'poster__caption', about.photo.camera.trim()))
    }
    body.append(fig)
  }

  const text = node('div', 'about__text')
  for (const p of (about.paragraphs ?? []).filter(filled)) text.append(node('p', 'about__paragraph', p))
  const sig = node('p', 'about__signature')
  sig.append(node('span', 'about__signature-name', 'hanna andraus'))
  const glyph = node('span', 'about__signature-glyph', '✹')
  glyph.setAttribute('aria-hidden', 'true')
  sig.append(' ', glyph)
  text.append(sig)
  body.append(text)

  el.append(body)
}

/** Optional reveal. Call through safeInit. @param {HTMLElement} el */
export function animateAbout(el) {
  const heading = el.querySelector('.about__heading')
  const photo = el.querySelector('.about__photo')
  const paras = el.querySelectorAll('.about__text > p')
  const tl = gsap.timeline({
    defaults: { ease: 'expo.out' },
    scrollTrigger: { trigger: el, start: 'top 70%', once: true },
  })
  if (heading) tl.from(heading, { yPercent: 40, opacity: 0, duration: 1.2 }, 0)
  if (photo) tl.from(photo, { y: 80, rotation: -8, opacity: 0, duration: 1.4 }, 0.1)
  if (paras.length) tl.from(paras, { y: 30, opacity: 0, duration: 1, stagger: 0.09 }, 0.3)
}

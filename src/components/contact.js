// Contact: CTA line, a giant mailto link, Instagram handles and a link to the
// other page. Shared by both pages (portfolio and media kit).
// Only e-mail + Instagram — never WhatsApp.
// renderContact() writes final, fully visible DOM; animateContact() only adds motion.
import { gsap } from '../lib/motion.js'
import '../styles/contact.css'

function node(tag, className, text) {
  const n = document.createElement(tag)
  if (className) n.className = className
  if (text != null) n.textContent = text
  return n
}

const filled = (v) => typeof v === 'string' && v.trim() !== ''

// Break the address after "@" and before dots so a long e-mail wraps cleanly
// at 375 px instead of overflowing. <wbr> adds no characters to textContent.
function emailText(email) {
  const frag = document.createDocumentFragment()
  const [user, domain = ''] = email.split('@')
  frag.append(node('span', 'contact__mail-user', user))
  if (domain) {
    frag.append(document.createElement('wbr'))
    const d = node('span', 'contact__mail-domain')
    domain.split('.').forEach((part, i) => {
      if (i > 0) {
        d.append(document.createElement('wbr'))
        d.append('.')
      }
      d.append(part)
    })
    frag.append(node('span', 'contact__mail-at', '@'), d)
  }
  return frag
}

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{email:string, instagram?:string[], cta?:string}} contact
 * @param {{otherPage?: {href:string, label:string}}} [opts]
 */
export function renderContact(el, contact, { otherPage } = {}) {
  el.classList.add('contact')
  el.replaceChildren()

  const label = node('p', 'section__label', 'contato')
  el.append(label)

  if (filled(contact.cta)) {
    const cta = node('h2', 'contact__cta display', contact.cta.trim())
    el.append(cta)
  }

  if (filled(contact.email)) {
    const email = contact.email.trim()
    const mail = node('a', 'contact__mail display')
    mail.href = `mailto:${email}`
    mail.setAttribute('aria-label', `enviar e-mail para ${email}`)
    mail.append(emailText(email))
    const glyph = node('span', 'contact__glyph', '✹')
    glyph.setAttribute('aria-hidden', 'true')
    mail.append(glyph)
    el.append(mail)
  }

  const handles = (contact.instagram ?? []).filter(filled).map((h) => h.trim().replace(/^@/, ''))
  const footer = node('div', 'contact__footer')
  if (handles.length) {
    const list = node('ul', 'contact__socials')
    list.setAttribute('role', 'list')
    for (const h of handles) {
      const li = node('li')
      const a = node('a', 'contact__pill', `@${h}`)
      a.href = `https://instagram.com/${h}`
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      li.append(a)
      list.append(li)
    }
    footer.append(list)
  }
  if (otherPage && filled(otherPage.href) && filled(otherPage.label)) {
    const other = node('a', 'contact__other')
    other.href = otherPage.href
    other.setAttribute('data-other-page', '')
    other.append(node('span', 'contact__other-label', otherPage.label.trim()))
    const arrow = node('span', 'contact__other-arrow', '↗')
    arrow.setAttribute('aria-hidden', 'true')
    other.append(arrow)
    footer.append(other)
  }
  if (footer.childElementCount) el.append(footer)
}

/** Optional reveal. Call through safeInit. @param {HTMLElement} el */
export function animateContact(el) {
  const items = el.querySelectorAll('.contact__cta, .contact__mail, .contact__footer > *')
  if (!items.length) return
  gsap.from(items, {
    y: 60,
    opacity: 0,
    duration: 1.1,
    ease: 'expo.out',
    stagger: 0.1,
    scrollTrigger: { trigger: el, start: 'top 75%', once: true },
  })
  const glyph = el.querySelector('.contact__glyph')
  if (glyph) gsap.to(glyph, { rotation: 360, duration: 12, ease: 'none', repeat: -1 })
}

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

// The address never breaks inside a word: one line on wide screens, and on
// narrow ones only right before the "@" (a single <wbr>). The ✹ glyph rides in
// the domain span so it can never wrap onto a line of its own.
// <wbr> adds no characters to textContent.
function emailText(email) {
  const frag = document.createDocumentFragment()
  const at = email.indexOf('@')
  const user = at > 0 ? email.slice(0, at) : email
  const domain = at > 0 ? email.slice(at + 1) : ''
  frag.append(node('span', 'contact__mail-user', user))
  const tail = node('span', 'contact__mail-domain')
  if (at > 0) {
    frag.append(document.createElement('wbr'))
    tail.append(node('span', 'contact__mail-at', '@'), domain)
  }
  const glyph = node('span', 'contact__glyph spin', '✹')
  glyph.setAttribute('aria-hidden', 'true')
  tail.append(glyph)
  frag.append(tail)
  return { frag, user, domain }
}

/**
 * @param {HTMLElement} el section to render into (its content is replaced)
 * @param {{email:string, instagram?:string[], cta?:string}} contact
 * @param {{otherPage?: {href:string, label:string}}} [opts]
 */
export function renderContact(el, contact, { otherPage } = {}) {
  el.classList.add('contact')
  el.replaceChildren()

  // The CTA is the section's h2; without one, the label becomes the heading.
  const label = node(filled(contact.cta) ? 'p' : 'h2', 'section__label', 'contato')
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
    mail.setAttribute('data-cursor', 'escrever')
    const { frag, user, domain } = emailText(email)
    mail.append(frag)
    // Character counts drive the fluid font-size in contact.css (+1 for ✹):
    // whole address on one line, or the longer of the two halves when split.
    const GLYPH = 1
    mail.style.setProperty('--mail-chars', String(email.length + GLYPH))
    mail.style.setProperty('--mail-chars-split', String(Math.max(user.length, domain.length + 1 + GLYPH)))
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
      const arrow = node('span', 'contact__pill-arrow', '↗')
      arrow.setAttribute('aria-hidden', 'true')
      a.append(arrow, node('span', 'sr-only', ' (abre em nova aba)'))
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
  // The ✹ spins via the CSS .spin class (contract 3), not GSAP.
}

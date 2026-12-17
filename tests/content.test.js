import { test, expect } from 'vitest'
import content from '../src/content.json'
import { validateContent } from '../src/content.js'
test('shipped content is valid', () => expect(() => validateContent(content)).not.toThrow())
test('contacts follow spec', () => {
  expect(content.portfolio.contact.email).toBe('andrauzfoto@gmail.com')
  expect(content.kit.contact.email).toBe('hannaandrausctt@gmail.com')
  expect(JSON.stringify(content)).not.toMatch(/whatsapp|wa\.me|andrauzcreative|11,8|0\.118/i)
})
test('brand entries carry no engagement', () => content.kit.brands.forEach(b => expect(b).not.toHaveProperty('engagement')))
test('headline stats', () => expect(content.kit.stats.headline.map(s => s.value)).toEqual([0.117, 0.052, 155238]))
test('rejects missing alt', () => {
  const bad = structuredClone(content); bad.portfolio.pile[0].alt = ''
  expect(() => validateContent(bad)).toThrow(/alt/)
})

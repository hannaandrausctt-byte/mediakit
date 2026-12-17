// @vitest-environment jsdom
import { test, expect } from 'vitest'
import { safeInit } from '../src/lib/motion.js'
test('safeInit swallows errors', () => {
  window.matchMedia = () => ({ matches: false })
  const err = console.error; console.error = () => {}
  try {
    expect(() => safeInit('x', () => { throw new Error('boom') })).not.toThrow()
  } finally { console.error = err }
})
test('safeInit skips under reduced motion', () => {
  window.matchMedia = () => ({ matches: true }); let ran = false
  safeInit('x', () => { ran = true }); expect(ran).toBe(false)
})
test('safeInit runs fn when motion allowed', () => {
  window.matchMedia = () => ({ matches: false }); let ran = false
  safeInit('x', () => { ran = true }); expect(ran).toBe(true)
})

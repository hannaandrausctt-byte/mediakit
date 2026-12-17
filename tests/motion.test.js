// @vitest-environment jsdom
import { test, expect } from 'vitest'
import * as motion from '../src/lib/motion.js'
import * as drag from '../src/lib/drag.js'
const { safeInit } = motion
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
test('motion.js no longer exposes drag plugins; drag.js does', () => {
  expect(Object.keys(motion).sort()).toEqual(['ScrollTrigger', 'gsap', 'prefersReducedMotion', 'safeInit'])
  expect(typeof drag.Draggable.create).toBe('function')
  expect(drag.InertiaPlugin).toBeTruthy()
  expect(drag.gsap).toBe(motion.gsap)
})

import { test, expect } from 'vitest'
import { formatInteger, formatCompact, formatPercent, formatGrowth } from '../src/lib/format.js'
test('integer', () => expect(formatInteger(6402)).toBe('6.402'))
test('compact', () => {
  expect(formatCompact(155238)).toBe('155 mil')
  expect(formatCompact(360585)).toBe('360 mil')
  expect(formatCompact(33700)).toBe('33,7 mil')
  expect(formatCompact(9600)).toBe('9,6 mil')
  expect(formatCompact(1350473)).toBe('1,35 mi')
  expect(formatCompact(610000)).toBe('610 mil')
})
test('percent', () => { expect(formatPercent(0.117)).toBe('11,7%'); expect(formatPercent(0.24)).toBe('24%') })
test('growth', () => expect(formatGrowth(0.31)).toBe('+31%'))

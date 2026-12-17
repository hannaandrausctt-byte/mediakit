import { execSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, test, expect } from 'vitest'

beforeAll(() => {
  execSync('npx vite build', { stdio: 'ignore' })
}, 120_000)

const files = (d) =>
  readdirSync(d, { withFileTypes: true, recursive: true })
    .filter((f) => f.isFile() && /\.(html|css|js)$/.test(f.name))
    .map((f) => join(f.parentPath, f.name))

test('both pages are built', () => {
  expect(readFileSync('dist/index.html', 'utf8')).toContain('lang="pt-BR"')
  expect(readFileSync('dist/kit/index.html', 'utf8')).toContain('lang="pt-BR"')
})

test('no root-absolute paths outside /mediakit/', () => {
  for (const f of files('dist')) {
    const bad = readFileSync(f, 'utf8').match(/(?:src|href|url\()\s*=?\s*["']?\/(?!mediakit\/|\/)[^"')\s]*/g)
    expect(bad, f).toBeNull()
  }
})

test('nav cross-links the two pages', () => {
  expect(readFileSync('dist/index.html', 'utf8')).toContain('href="/mediakit/kit/"')
  expect(readFileSync('dist/kit/index.html', 'utf8')).toContain('href="/mediakit/"')
})

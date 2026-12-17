import { defineConfig } from 'vite'

export default defineConfig({
  base: '/mediakit/',
  build: {
    rollupOptions: {
      input: { main: 'index.html', kit: 'kit/index.html' },
    },
  },
  test: {
    environment: 'node',
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
})

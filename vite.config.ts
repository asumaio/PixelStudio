import { defineConfig } from 'vitest/config'

export default defineConfig({
  // relative paths, so the build also works inside a sub-folder of a domain
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  worker: { format: 'es' },
  test: { include: ['tests/unit/**/*.test.ts'] },
})

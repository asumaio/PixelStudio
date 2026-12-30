import { defineConfig } from 'vitest/config'

export default defineConfig({
  // relative paths, so the build also works inside a sub-folder of a domain
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
    // the app and the community vote page
    rollupOptions: { input: ['index.html', 'vote/index.html'] },
  },
  worker: { format: 'es' },
  test: { include: ['tests/unit/**/*.test.ts'] },
})

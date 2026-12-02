import { defineConfig } from 'vitest/config'

// Unit tests for plain functions (shared/, server/utils/) that don't need the Nuxt runtime.
// Code that relies on Nuxt auto-imports gets it stubbed, as in test/unit/games.test.ts.
export default defineConfig({
  test: {
    include: ['test/unit/**/*.test.ts'],
    environment: 'node'
  }
})

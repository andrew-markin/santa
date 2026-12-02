// @ts-check
import pluginSimpleImportSort from 'eslint-plugin-simple-import-sort'

import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  plugins: {
    'simple-import-sort': pluginSimpleImportSort
  },
  rules: {
    'simple-import-sort/imports': 'error',
    'simple-import-sort/exports': 'error',
    'vue/html-self-closing': 'off',
    'vue/block-order': ['error', { order: ['template', 'script', 'style'] }]
  }
})

// https://nuxt.com/docs/api/configuration/nuxt-config
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

// VK ID only redirects to https addresses, localhost included, so the dev server needs a
// certificate. The files are git-ignored; how to make them is in AGENTS.md. The CLI reads them
// itself: it wants their paths, not their contents.
// SANTA_DEV_HTTP=1 serves the dev server over http instead, for tools that don't take a
// self-signed certificate: the dev login works there, VK ID doesn't.
const keyFile = resolve('.certs/localhost-key.pem')
const certFile = resolve('.certs/localhost.pem')
const https = process.env.SANTA_DEV_HTTP
  ? undefined
  : existsSync(keyFile) && existsSync(certFile)
    ? { key: keyFile, cert: certFile }
    : undefined

export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@nuxt/ui', '@nuxtjs/i18n'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    public: {
      // Where the site is served, without a trailing slash. In production it comes from
      // NUXT_PUBLIC_BASE_URL in the PM2 config: invite links and the VK ID redirect address
      // are built from it.
      baseUrl: 'http://localhost:3000'
    }
  },
  // The app speaks Russian so far; texts live in i18n/locales, see AGENTS.md. `language` and
  // `baseUrl` are for the canonical and alternate links in the document head; the module reads
  // the same variable at build time as runtimeConfig.public.baseUrl does at runtime.
  i18n: {
    defaultLocale: 'ru',
    locales: [{ code: 'ru', language: 'ru-RU', name: 'Russian', file: 'ru.json' }],
    langDir: 'locales',
    baseUrl: process.env.NUXT_PUBLIC_BASE_URL || 'http://localhost:3000'
  },
  devServer: { https },
  app: {
    // The title, the app's name for the phone's home screen and the address of the manifest
    // follow the language: app.vue
    head: {
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#ffffff' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' }
      ]
    }
  }
})

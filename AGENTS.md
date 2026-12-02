# Language

- Talk to the user in Russian: replies, progress notes, questions. Code, comments, commit messages and docs stay in English.
- The specification is the user's own `SPECS.md` in the root: Russian, local, git-ignored. Read it before deciding anything about the product; it never goes into the repository.

# Documentation

A looked-up fact costs less than a wrong guess, which comes back as a round of lint, typecheck and a look in the browser. Before using an API you aren't sure of:

- **Nuxt UI** (MCP server `nuxt-ui`) for everything from `@nuxt/ui`:
  - which component or composable does the job: `search-components`, `search-composables`, by intent ("dialog", "segmented control");
  - props, slots, events and their exact types: `get-component-metadata`. It is compact, and the types are the real ones (`validateOn` is `FormInputEvents[]`, not `string[]`);
  - usage and examples: `get-component` with `sections`, `list-examples` + `get-example` for an example's source, `search-documentation` + `get-documentation-page` for a guide;
  - icon names: `search-icons` in the `lucide` collection. A wrong name shows nothing, without an error.
- **Context7** (MCP server `context7`) for the rest of the stack: Nuxt, `@nuxtjs/i18n` (`/nuxt-modules/i18n`), Zod, H3 and Nitro. `resolve-library-id` when the ID isn't known, then `query-docs`: one topic per query, three per question at most, with `language` and `version` when known.
- Vendor documentation neither has (VK ID, Yandex Lockbox): fetch the page and rely on what it says, not on what a search result promises.
- Order: how it's already done in this repository first (`grep` the component or function), then these servers, and `node_modules` only when the docs are silent.

# Git

- Never commit `SPECS.md`, `.env` or `.certs/`. They are ignored: don't force-add them.
- Commit and push only when asked; on `main`, branch first.
- No `Co-Authored-By` or other attribution in commit messages or pull requests.

# Layout

- `app/`: pages, components, composables, plugins, middleware. `server/`: Nitro handlers and utilities, the database and its migrations. `shared/`: types, Zod schemas and pure functions that both sides use.
- `i18n/locales/`: the texts. `test/unit/`: unit tests. `scripts/`: the icon generator, the HTTP scenario and demo data.

# Texts

- No string the user can see outside `i18n/locales/ru.json`: `t('key')` in templates and in composables, nothing hard-coded. A unit test fails on a key missing from the dictionary.
- In vue-i18n messages `@`, `|`, `{` and `}` are syntax: write them as `{'@'}` and so on. A bare `@` silently breaks the whole locale.
- Names come from VK in the nominative case only. Put them after a colon or a dash, or on a line of their own (`personName()`); never into a sentence that would need another case.
- The server refuses in codes, not in texts: `statusMessage` in English, which the client turns into a key through `useApiError()` (`REFUSALS` in `app/composables/useGames.ts`). A new refusal gets a line there and a pair of keys in the dictionary.
- A new language adds a file to `i18n/locales`, its Nuxt UI locale to `app/app.vue`, a manifest to `public/manifest`, an offline page to `public/offline` and `sw.js`.

# Privacy

The promise of the product is what the user is told on the consent page; the code keeps it:

- One wishlist per user, for all their games. Its owner sees nothing of the givers: no bookings, notes or ideas ever come back to them (`/api/wishlist` and `ownWishlist()`).
- Only a giver of the owner in some game sees the list (`canSeeWishlist()`, `requireGiverOf()`), and the owner is refused there like a stranger.
- Givers never learn of each other: another giver's booking is "someone else's", their note and idea are "someone else's", never a name.
- Unknown rather than forbidden: what the viewer must not know exists is a 404, not a 403.
- The recipient is shown only once the circle is drawn, and only to their own giver. The lots are never sent to the client.
- What the client gets is built by `personView()`, `gameView()` and `giverWishlist()`. A field is added to them deliberately, after asking what a stranger would learn from it.

# Database

- The database is SQLite encrypted with `better-sqlite3-multiple-ciphers`. The driver is imported in `server/utils/db.ts` only; everywhere else get the connection with `useDb()` and use the `Db` type from there.
- Migrations live in `server/database/migrations.ts`. Nothing has been released yet, so an existing migration can change: delete the local database (`~/.local/share/santa/santa.db` and its `-wal`, `-shm` files), restart the dev server, and `npm run demo-data` fills it again. The file is encrypted, so it isn't edited by hand. Once the app is deployed, never edit a migration: add a new one.
- The key comes from `DB_KEY` or from Yandex Lockbox (`DB_KEY_SOURCE=lockbox`, `server/utils/lockbox.ts`), see `.env.example`. An in-memory database can't be encrypted, so tests open files in a temporary directory.

# Sign-in

- VK ID with an authorization code and PKCE (`server/utils/oauth.ts`). Sessions are rows of `auth_sessions`: the cookie holds a random token, the database only its SHA-256.
- Cookies are httpOnly, and `secure` outside development.
- `/dev/login?id=N&name=Имя&redirect=/path` signs in as a test user, in development only (`import.meta.dev`). `consent=0` leaves the consent unaccepted, to see the gate.

# API

- Request shapes are Zod schemas from `shared/utils/validation.ts`, one schema for the form and for the handler. A message of a schema is a key of the dictionary.
- Router parameters are validated as a whole object (`idParamsSchema`, `tokenParamsSchema`, …): `getValidatedRouterParams` hands over all the parameters at once.
- A handler that awaits is `async`. In development a new export of `shared/utils` isn't auto-imported until a restart: import it explicitly.
- A change returns the fresh view of what changed, so the client replaces its state with the answer.

# Server code in tests

- Vitest has no auto-imports: a file under `server/utils` that a test uses imports its neighbors by relative paths.

# Vue and UI

- In `.vue` files the blocks go `<template>`, `<script>`, `<style>` (the `vue/block-order` ESLint rule).
- Stay within Nuxt UI's visual language: take hover, border and background colors from its tokens (`bg-elevated`, `text-muted`, `ring-accented`, …) rather than picking colors by hand.
- Buttons and fields are `lg` by default (`app/app.config.ts`). Set `size` only where it must differ: `xl` for a page's one main action, `sm` inside a list item.
- Headings are `font-medium`, not bold. A page title is `PageTitle` (24px), a section's heading is `text-lg`, a dialog's title is 20px.
- A failed action shows as a toast via `useErrorToast()`, with the text from `useApiError(error, fallback)`. Errors about a field go to that field.
- A destructive button asks for a second press within 4 seconds (`ConfirmButton`, `useConfirmStep()`); deleting a game or a wish asks in a dialog first (`ConfirmModal`).
- A page that needs a signed-in user declares `definePageMeta({ access: 'user' })`: the middleware sends a guest to sign-in and back. The API protects the data on its own; the meta only saves the guest a detour.

# Forms

- Validate with the schemas from `shared/utils/validation.ts`.
- Validation is lazy: nothing is checked until the first submit, then fields are re-checked as they change. `useLazyValidation()` in every form: `<UForm :validate-on="validateOn" @error="onError">`.
- Dates go over the wire as ISO strings in UTC. A form converts them with `toDateTimeInput()` and `fromDateTimeInput()` (`shared/utils/dates.ts`), the page shows them with `DateTime`.

# Local run

- `cp .env.example .env` and fill it in: the VK ID app, the database key, the base URL.
- The dev server works over https, because VK ID only redirects to https addresses, localhost included. Make the certificate once:
  ```sh
  mkdir -p .certs
  openssl req -x509 -newkey rsa:2048 -nodes -days 825 \
    -keyout .certs/localhost-key.pem -out .certs/localhost.pem \
    -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
  ```
  The browser will warn about it once.
- `SANTA_DEV_HTTP=1 npm run dev` serves the same over plain http, for a browser that can't be told to accept the certificate. The dev login works there, VK ID doesn't.
- `npm run demo-data` makes four users, a drawn game and a wishlist with a giver's marks, and prints sign-in links. Running it again adds only what is missing.
- The service worker isn't registered in development: it would keep copies of modules whose contents change under the same paths. To try it, `npm run build` and `npm run preview`. Bump `VERSION` in `public/sw.js` for a release whose files changed.

# Checks

Before handing over, all of these pass:

- `npm run lint`, `npx prettier --check .`, `npm run typecheck`, `npm test`.
- `npm run scenario`: an end-to-end check of the game flow over HTTP, with the dev server running. It needs development mode and the dev login, and it leaves its test users in the local database. A different base URL goes as an argument: `npm run scenario -- http://localhost:3000`.
- A page that changed is looked at in a browser, as a phone sees it: the unit tests don't show a misplaced button or a text that doesn't fit.

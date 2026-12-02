// A few users, a game already drawn and a wishlist with a giver's marks on it: enough to look
// at every page without signing in through VK. Running it again adds only what is missing.
// Usage: npm run demo-data [baseUrl]   (the default base is https://localhost:3000)
// Run it through npm: the script trusts the dev server's self-signed certificate, which
// `node scripts/demo-data.mjs` on its own doesn't.
const BASE = process.argv[2] ?? 'https://localhost:3000'

// `id` is the number of the dev sign-in (/dev/login?id=…); the names are what the pages show
const PEOPLE = [
  ['Ольга', 910001],
  ['Пётр', 910002],
  ['Марина', 910003],
  ['Семён', 910004]
]
const GAME_TITLE = 'Демо: коллеги'
// The wishes of the recipient, with what else is written on the first of them
const WISHES = [
  ['Термокружка', { note: 'Любого цвета, но не чёрная', link: 'https://example.com/mug' }],
  ['Книга Рэя Брэдбери', {}],
  ['Билеты в театр', {}]
]
const inDays = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()

// The server's answer: JSON when it is JSON (an error's body included), the text otherwise
function parse(text) {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

// One signed-in user; cookies are kept by hand. `dbId` is the user's id in the database, which
// is what the API deals in.
async function user(name, id) {
  const jar = new Map()
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ')
  const keep = (response) => {
    for (const value of response.headers.getSetCookie()) {
      const [pair] = value.split(';')
      const [k, ...rest] = pair.split('=')
      jar.set(k.trim(), rest.join('='))
    }
  }
  const call = async (method, path, body) => {
    const res = await fetch(BASE + path, {
      method,
      redirect: 'manual',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), Cookie: cookie() },
      body: body ? JSON.stringify(body) : undefined
    })
    keep(res)
    return { status: res.status, data: parse(await res.text()) }
  }
  keep(
    await fetch(
      `${BASE}/dev/login?${new URLSearchParams({ name, id: String(id), redirect: '/' })}`,
      { redirect: 'manual' }
    )
  )
  const me = await call('GET', '/api/auth/me')
  return { name, id, dbId: me.data.id, call }
}

const people = {}
for (const [name, id] of PEOPLE) people[name] = await user(name, id)
const [organizer, ...others] = PEOPLE.map(([name]) => people[name])
for (const u of Object.values(people)) await u.call('POST', '/api/auth/consent')

// The game, drawn as soon as everyone is in
let game = (await organizer.call('GET', '/api/games')).data.find((g) => g.title === GAME_TITLE)
if (!game) {
  game = (
    await organizer.call('POST', '/api/games', {
      title: GAME_TITLE,
      drawAt: inDays(1),
      giftAt: inDays(30),
      budget: 'до 1500 ₽'
    })
  ).data
  for (const u of others) await u.call('POST', `/api/games/${game.id}/join`)
  await organizer.call('POST', `/api/games/${game.id}/draw-now`)
}

// Who gives to whom is drawn once and stays so; the first pair is the demo's giver and recipient
const gives = {}
for (const u of Object.values(people)) {
  gives[u.name] = (await u.call('GET', `/api/games/${game.id}`)).data.recipient?.firstName
}
const [giverName, recipientName] = Object.entries(gives).find(([, to]) => !!to)
const giver = people[giverName]
const recipient = people[recipientName]

// The recipient's wishes
const mine = async () => (await recipient.call('GET', '/api/wishlist')).data
let wishes = await mine()
if (!wishes.length) {
  for (const [title] of WISHES) await recipient.call('POST', '/api/wishlist', { title })
  wishes = await mine()
  await recipient.call('PATCH', `/api/wishlist/${wishes[0].id}`, WISHES[0][1])
}

// The giver's marks: a booking of the last wish, a note on the first one and an idea
const theirs = `/api/users/${recipient.dbId}/wishlist`
const theirsView = async () => (await giver.call('GET', theirs)).data
let view = await theirsView()
if (view.wishes[2]?.booking === 'none') {
  await giver.call('POST', `${theirs}/book`, { id: view.wishes[2].id })
}
if (!view.wishes.some((wish) => wish.notes.length)) {
  await giver.call('POST', `${theirs}/ideas`, {
    title: 'Смотреть на маркетплейсе дешевле',
    parentId: view.wishes[0].id
  })
}
if (!view.ideas.length) {
  await giver.call('POST', `${theirs}/ideas`, { title: 'Подарю подписку на кино' })
}

const login = (u, redirect) =>
  `${BASE}/dev/login?${new URLSearchParams({ id: String(u.id), name: u.name, redirect })}`
console.log(`${giver.name} gives to ${recipient.name} in «${GAME_TITLE}»`)
console.log(`As the giver: ${login(giver, `/wishlist/${recipient.dbId}`)}`)
console.log(`As the owner: ${login(recipient, '/wishlist')}`)

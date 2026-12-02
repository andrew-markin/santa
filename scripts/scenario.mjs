// An end-to-end check of the game flow over HTTP against the dev server, with test users
// signed in through /dev/login. It leaves its users and games in the local database.
// Usage: npm run scenario [baseUrl]   (the default base is https://localhost:3000)
// Run it through npm: the script trusts the dev server's self-signed certificate, which
// `node scripts/scenario.mjs` on its own doesn't.
const BASE = process.argv[2] ?? 'https://localhost:3000'

// Dates counted from today keep the checks valid whenever the script runs
const inDays = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
let failures = 0

function check(condition, what) {
  console.log(`${condition ? '  ok  ' : ' FAIL '} ${what}`)
  if (!condition) failures++
}

// The server's answer: JSON when it is JSON (an error's body included), the text otherwise
function parse(text) {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

// One signed-in test user; cookies are kept by hand. `id` is the test number of the sign-in,
// and `dbId` is the user's id in the database, which is what the API deals in.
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
  return { name, dbId: me.data.id, call }
}

const post = (u, path, body) => u.call('POST', path, body)
const get = (u, path) => u.call('GET', path)

// New users on every run: what a run leaves behind stays with its own users
const base = (Date.now() % 10000000) * 10
const anna = await user('Аня', base + 1)
const boris = await user('Борис', base + 2)
const vera = await user('Вера', base + 3)
const gleb = await user('Глеб', base + 4)
const darya = await user('Дарья', base + 5)

console.log('1. Creating a game')
const created = await post(anna, '/api/games', {
  title: 'Коллеги',
  drawAt: inDays(1),
  giftAt: inDays(6),
  budget: 'до 1500 ₽'
})
check(created.status === 201, `status ${created.status}`)
const game = created.data
check(
  game.phase === 'gathering' && game.participantCount === 1 && game.isOrganizer,
  'starts in gathering with the organizer alone'
)
check(typeof game.inviteToken === 'string' && game.inviteToken.length >= 16, 'gets an invite token')
const { id, inviteToken } = game

const bad = await post(anna, '/api/games', { title: '', drawAt: inDays(6), giftAt: inDays(1) })
check(bad.status === 400, `an empty title and gifts before the draw are refused (${bad.status})`)
const past = await post(anna, '/api/games', {
  title: 'x',
  drawAt: '2020-01-01T00:00:00.000Z',
  giftAt: inDays(5)
})
check(past.status === 400, `a draw date in the past is refused (${past.status})`)

console.log('2. The invite link')
const preview = await get(boris, `/api/games/token/${inviteToken}`)
check(
  preview.status === 200 && preview.data.inviteToken === null && preview.data.participants === null,
  `a stranger sees a preview: no token, no participants (${preview.status})`
)
const hidden = await get(boris, `/api/games/${id}`)
check(hidden.status === 404, `the same game by id reads as unknown (${hidden.status})`)
check(
  (await get(boris, '/api/games/token/short')).status === 400,
  "a token that can't be a token is refused"
)
check(
  (await get(boris, '/api/games/token/abcdefghijklmnop')).status === 404,
  'a well-formed token of no game is unknown'
)

console.log('3. Joining')
for (const u of [boris, vera, gleb])
  check((await post(u, `/api/games/${id}/join`)).status === 200, `${u.name} joins`)
check((await get(boris, `/api/games/${id}`)).data.participantCount === 4, 'four participants')
check((await post(boris, `/api/games/${id}/join`)).status === 200, 'joining twice changes nothing')

console.log('4. The draw')
check(
  (await post(boris, `/api/games/${id}/draw-now`)).status === 403,
  'only the organizer can close joining'
)
const drawn = await post(anna, `/api/games/${id}/draw-now`)
check(
  drawn.status === 200 && drawn.data.phase === 'running',
  `the organizer closes joining now: ${drawn.status}, ${drawn.data.phase}`
)
const recipients = {}
for (const u of [anna, boris, vera, gleb]) {
  const view = (await get(u, `/api/games/${id}`)).data
  recipients[u.name] = view.recipient?.firstName
  check(
    !!view.recipient && view.recipient.firstName !== u.name,
    `${u.name} gives to ${view.recipient?.firstName}`
  )
}
check(new Set(Object.values(recipients)).size === 4, 'everyone gives to someone different')
check(
  (await post(darya, `/api/games/${id}/join`)).status === 409,
  'joining after the draw is refused'
)
check(
  (await post(boris, `/api/games/${id}/leave`)).status === 409,
  'leaving after the draw is refused'
)
check(
  (await anna.call('DELETE', `/api/games/${id}`)).status === 409,
  'deleting a drawn game is refused'
)
check(
  (await anna.call('PATCH', `/api/games/${id}`, { drawAt: inDays(30) })).status === 409,
  'moving the draw date after the draw is refused'
)
const renamed = await anna.call('PATCH', `/api/games/${id}`, { title: 'Коллеги 2027' })
check(renamed.status === 200 && renamed.data.title === 'Коллеги 2027', 'renaming still works')
check(
  (await boris.call('PATCH', `/api/games/${id}`, { title: 'no' })).status === 403,
  'not by anyone but the organizer'
)

// In a block of its own: its names, like `giver`, are used again below
{
  console.log('4b. Wishlists')
  // A giver and their recipient in the game just drawn
  const byName = (name) => [anna, boris, vera, gleb].find((u) => u.name === name)
  const pairs = [anna, boris, vera, gleb].map((u) => [u, byName(recipients[u.name])])
  const [giver, recipient] = pairs[0]
  // The outsider gives to someone else in this game
  const outsider = [anna, boris, vera, gleb].find(
    (u) => u.dbId !== recipient.dbId && recipients[u.name] !== recipient.name
  )
  console.log(
    `     (${giver.name} gives to ${recipient.name}; ${outsider.name} isn't ${recipient.name}'s giver)`
  )
  const mine = (u) => get(u, '/api/wishlist')
  const theirs = (u, owner) => get(u, `/api/users/${owner.dbId}/wishlist`)

  const made = []
  for (const title of ['Книга', 'Кружка', 'Сертификат'])
    made.push((await post(recipient, '/api/wishlist', { title })).data)
  check(made.map((w) => w.position).join() === '0,1,2', 'the recipient adds three wishes, in order')
  check(
    (
      await post(recipient, '/api/wishlist', {
        title: 'Плохая ссылка',
        link: 'javascript:alert(1)'
      })
    ).status === 400,
    'a link that is not a web address is refused'
  )
  const edited = await recipient.call('PATCH', `/api/wishlist/${made[0].id}`, {
    note: 'В мягкой обложке',
    link: 'https://example.com/book'
  })
  check(edited.status === 200 && edited.data.note === 'В мягкой обложке', 'a wish is changed')
  const reordered = await recipient.call('PUT', '/api/wishlist/order', {
    ids: [made[2].id, made[0].id, made[1].id]
  })
  check(reordered.status === 200 && reordered.data[0].id === made[2].id, 'the order changes')
  check(
    (await recipient.call('PUT', '/api/wishlist/order', { ids: [made[0].id] })).status === 409,
    "an order that isn't the whole list is refused"
  )
  check(
    (await giver.call('PATCH', `/api/wishlist/${made[0].id}`, { title: 'no' })).status === 404,
    "nobody changes another's wish"
  )

  const seen = await theirs(giver, recipient)
  check(
    seen.status === 200 &&
      seen.data.wishes.length === 3 &&
      seen.data.wishes.every((w) => w.booking === 'none' && w.notes.length === 0),
    "the giver sees the recipient's wishes, none booked"
  )
  check(
    seen.data.wishes[1].id === made[0].id &&
      seen.data.wishes[1].link === 'https://example.com/book',
    'with the new order and the link'
  )
  check(
    (await theirs(outsider, recipient)).status === 404,
    "someone who isn't the giver doesn't see it"
  )
  check(
    (await theirs(recipient, recipient)).status === 404,
    'neither does the owner, whose own list shows nothing of the givers'
  )
  const own = await mine(recipient)
  check(
    own.data.length === 3 && own.data.every((w) => !('booking' in w) && !('notes' in w)),
    "the owner's list has no bookings or notes in it"
  )

  const first = made[2].id,
    second = made[0].id,
    third = made[1].id
  let view = (await post(giver, `/api/users/${recipient.dbId}/wishlist/book`, { id: first })).data
  check(view.wishes.find((w) => w.id === first).booking === 'mine', 'the giver books a wish')
  view = (await post(giver, `/api/users/${recipient.dbId}/wishlist/unbook`, { id: first })).data
  check(view.wishes.find((w) => w.id === first).booking === 'none', 'and books it back off')
  view = (await post(giver, `/api/users/${recipient.dbId}/wishlist/book`, { id: first })).data
  check(view.wishes.find((w) => w.id === first).booking === 'mine', 'and again')
  check(
    (await post(outsider, `/api/users/${recipient.dbId}/wishlist/book`, { id: first })).status ===
      404,
    "booking isn't for anyone who isn't the giver"
  )
  check(
    (await post(recipient, `/api/users/${recipient.dbId}/wishlist/book`, { id: second })).status ===
      404,
    'nor for the owner'
  )
  check(
    (await mine(recipient)).data.every((w) => !('booking' in w)),
    'the owner still sees no booking'
  )

  // A second game, where someone else gives to the same recipient: two Santas, one list
  const other = (
    await post(outsider, '/api/games', { title: 'Ещё', drawAt: inDays(40), giftAt: inDays(45) })
  ).data
  const thirdGiver = [anna, boris, vera, gleb].find(
    (u) => ![giver, recipient, outsider].includes(u)
  )
  for (const u of [recipient, thirdGiver]) await post(u, `/api/games/${other.id}/join`)
  await post(outsider, `/api/games/${other.id}/draw-now`)
  // Who gives to the recipient there: the outsider or the third one
  let secondGiver =
    (await get(outsider, `/api/games/${other.id}`)).data.recipient?.firstName === recipient.name
      ? outsider
      : thirdGiver
  console.log(`     (in the second game ${secondGiver.name} gives to ${recipient.name} too)`)
  const seen2 = await theirs(secondGiver, recipient)
  view = seen2.data
  check(
    seen2.status === 200,
    `the second Santa opens the list (${seen2.status} ${JSON.stringify(seen2.data).slice(0, 200)})`
  )
  check(
    view.wishes.find((w) => w.id === first).booking === 'other',
    'the second Santa sees the wish as booked by someone else, unnamed'
  )
  check(!JSON.stringify(view).includes(giver.name), 'with no word of who')
  const twice = await post(secondGiver, `/api/users/${recipient.dbId}/wishlist/book`, { id: first })
  check(
    twice.status === 409,
    `and can't book it too (${twice.status} ${JSON.stringify(twice.data).slice(0, 160)})`
  )
  view = (await post(secondGiver, `/api/users/${recipient.dbId}/wishlist/book`, { id: second }))
    .data
  check(
    view.wishes.find((w) => w.id === second).booking === 'mine',
    'the second Santa books another wish'
  )
  view = (await theirs(giver, recipient)).data
  check(
    view.wishes.find((w) => w.id === second).booking === 'other',
    'which the first Santa sees as taken'
  )

  view = (
    await post(giver, `/api/users/${recipient.dbId}/wishlist/ideas`, {
      title: 'Видел дешевле тут',
      parentId: third
    })
  ).data
  check(
    view.wishes.find((w) => w.id === third).notes[0]?.mine === true,
    'the first Santa leaves a note on a wish'
  )
  view = (
    await post(giver, `/api/users/${recipient.dbId}/wishlist/ideas`, {
      title: 'Подарю билеты в театр'
    })
  ).data
  check(view.ideas[0]?.mine === true, 'and a gift idea of their own')
  view = (await theirs(secondGiver, recipient)).data
  check(
    view.wishes.find((w) => w.id === third).notes[0]?.mine === false &&
      view.ideas[0]?.mine === false,
    "the second Santa sees both as someone else's"
  )
  const foreign = (await post(giver, '/api/wishlist', { title: 'Чужой вишлист' })).data
  check(
    (
      await post(secondGiver, `/api/users/${recipient.dbId}/wishlist/ideas`, {
        title: 'no',
        parentId: foreign.id
      })
    ).status === 404,
    "a note can't be about a wish of another wishlist"
  )
  check(
    (
      await post(giver, `/api/users/${recipient.dbId}/wishlist/ideas`, {
        title: 'no',
        parentId: 999999999
      })
    ).status === 404,
    'nor about a wish that does not exist'
  )
  check(
    (
      await post(giver, `/api/users/${recipient.dbId}/wishlist/ideas`, {
        title: 'no',
        parentId: view.ideas[0].id
      })
    ).status === 404,
    "nor about a giver's idea"
  )
  check(
    (
      await secondGiver.call(
        'DELETE',
        `/api/users/${recipient.dbId}/wishlist/ideas/${view.ideas[0].id}`
      )
    ).status === 404,
    "and nobody removes another's idea"
  )
  const changed = await giver.call(
    'PATCH',
    `/api/users/${recipient.dbId}/wishlist/ideas/${view.ideas[0].id}`,
    { title: 'Подарю два билета' }
  )
  check(
    changed.status === 200 && changed.data.ideas[0].title === 'Подарю два билета',
    'the author changes their idea'
  )
  const removed = await giver.call(
    'DELETE',
    `/api/users/${recipient.dbId}/wishlist/ideas/${changed.data.ideas[0].id}`
  )
  check(removed.status === 200 && removed.data.ideas.length === 0, 'and removes it')
  check(
    (await mine(recipient)).data.length === 3 &&
      !JSON.stringify((await mine(recipient)).data).includes('замет'),
    'the owner never sees a note or an idea'
  )
  check(
    (await post(recipient, `/api/users/${recipient.dbId}/wishlist/ideas`, { title: 'no' }))
      .status === 404,
    'the owner adds no ideas to their own list'
  )
  const gone = await recipient.call('DELETE', `/api/wishlist/${third}`)
  check(
    gone.status === 200 && (await theirs(giver, recipient)).data.wishes.length === 2,
    'a wish deleted by the owner goes with its notes'
  )
}

console.log('5. An exclusion closes the circle')
const before = {}
for (const u of [anna, boris, vera, gleb])
  before[u.name] = (await get(u, `/api/games/${id}`)).data.recipient.firstName
const target = before[vera.name]
const giverName = Object.keys(before).find((n) => before[n] === vera.name)
const giver = [anna, boris, gleb].find((u) => u.name === giverName)
const others = [anna, boris, gleb].filter((u) => u.name !== giverName)
console.log(`     (${giverName} gave to Vera, Vera gave to ${target})`)
check(
  (await boris.call('DELETE', `/api/games/${id}/participants/${vera.dbId}`)).status === 403,
  'not by anyone but the organizer'
)
check(
  (await anna.call('DELETE', `/api/games/${id}/participants/${vera.dbId}`)).status === 200,
  'the organizer excludes Vera'
)
const after = (await get(giver, `/api/games/${id}`)).data
check(
  after.phase === 'running' && after.recipient?.firstName === target,
  `${giverName} now gives to ${target}`
)
check(after.recipientChanged === true, `${giverName} is told that the recipient changed`)
for (const u of others) {
  const view = (await get(u, `/api/games/${id}`)).data
  check(
    view.recipientChanged === false && view.recipient.firstName === before[u.name],
    `${u.name}'s recipient is as before, and they aren't told anything`
  )
}
const organizerView = (await get(anna, `/api/games/${id}`)).data
check(
  organizerView.participants.find((p) => p.id === giver.dbId)?.recipientChanged === true &&
    organizerView.participants.length === 3,
  "the organizer's list shows who has a notice"
)
check(
  (await post(giver, `/api/games/${id}/dismiss-recipient-change`)).status === 200 &&
    (await get(giver, `/api/games/${id}`)).data.recipientChanged === false,
  'the notice goes away once dismissed'
)
check((await get(vera, `/api/games/${id}`)).status === 404, 'Vera no longer sees the game')
check(
  (await anna.call('DELETE', `/api/games/${id}/participants/${anna.dbId}`)).status === 400,
  "the organizer can't exclude themselves"
)

console.log('6. Finishing')
check(
  (await post(boris, `/api/games/${id}/finish-now`)).status === 403,
  'not by anyone but the organizer'
)
const finished = await post(anna, `/api/games/${id}/finish-now`)
check(finished.status === 200 && finished.data.phase === 'finished', 'finishing early works')
check(finished.data.recipient !== null, 'the recipient is still there to look back on')

console.log('7. Leaving before the draw passes the game on')
const second = (
  await post(boris, '/api/games', { title: 'Друзья', drawAt: inDays(20), giftAt: inDays(25) })
).data
for (const u of [vera, gleb]) await post(u, `/api/games/${second.id}/join`)
check(
  (await post(boris, `/api/games/${second.id}/leave`)).status === 200,
  'the organizer leaves before the draw'
)
const handed = (await get(vera, `/api/games/${second.id}`)).data
check(
  handed.isOrganizer === true && handed.participantCount === 2,
  'the one who joined first becomes the organizer'
)
check((await get(boris, `/api/games/${second.id}`)).status === 404, 'Boris no longer sees the game')
const back = await post(boris, `/api/games/${second.id}/join`)
check(back.status === 200 && back.data.participantCount === 3, 'he can come back before the draw')
check(
  (await vera.call('DELETE', `/api/games/${second.id}`)).status === 200,
  'the new organizer deletes the game'
)

console.log('8. Too few participants')
const third = (
  await post(gleb, '/api/games', { title: 'Вдвоём', drawAt: inDays(60), giftAt: inDays(65) })
).data
check((await post(gleb, `/api/games/${third.id}/draw-now`)).status === 409, 'the draw needs three')
check(
  (await gleb.call('PATCH', `/api/games/${third.id}`, { giftAt: inDays(70) })).status === 200,
  'the gift date can be moved'
)

console.log('9. Pages')
for (const [u, path, expected, what] of [
  [anna, '/', 200, 'the list of games'],
  [anna, `/games/${id}`, 200, 'the game page'],
  [anna, '/games/new', 200, 'the new game page'],
  [darya, `/join/${third.inviteToken}`, 200, 'the invite page of an open game'],
  [darya, `/join/${inviteToken}`, 200, 'the invite page of a finished game'],
  [darya, `/games/${id}`, 404, "a stranger's game page"],
  [vera, `/games/${id}`, 404, 'the page of a game one was excluded from'],
  [anna, '/nowhere', 404, 'an unknown page']
]) {
  const res = await u.call('GET', path)
  check(res.status === expected, `${what}: ${res.status}`)
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)

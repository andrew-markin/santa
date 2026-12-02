import type { Db } from './db'
import { recipientsOf } from './games'

// A wishlist is the entries with one owner: the owner's wishes, and what their givers add to
// them (see the `entries` table). Who sees a wishlist follows from the circle: its owner, and
// the users who give to them in a game that has drawn.

export interface EntryRow {
  id: number
  owner_id: number
  author_id: number
  parent_id: number | null
  kind: 'wish' | 'idea'
  title: string
  note: string
  link: string
  position: number
  booked_by: number | null
}

export function getEntry(db: Db, id: number): EntryRow | undefined {
  return db.prepare('SELECT * FROM entries WHERE id = ?').get(id) as EntryRow | undefined
}

// True when the user may see the wishlist: it's theirs, or they give to its owner
export function canSeeWishlist(db: Db, ownerId: number, viewerId: number, now = new Date()) {
  return ownerId === viewerId || recipientsOf(db, viewerId, now).includes(ownerId)
}

// The owner's wishes in their order
export function wishesOf(db: Db, ownerId: number): EntryRow[] {
  return db
    .prepare(`SELECT * FROM entries WHERE owner_id = ? AND kind = 'wish' ORDER BY position, id`)
    .all(ownerId) as EntryRow[]
}

// A new wish goes to the end of the list
export function nextPosition(db: Db, ownerId: number) {
  const row = db
    .prepare(`SELECT max(position) AS last FROM entries WHERE owner_id = ? AND kind = 'wish'`)
    .get(ownerId) as { last: number | null }
  return (row.last ?? -1) + 1
}

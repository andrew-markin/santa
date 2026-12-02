import type {
  GiverIdeaView,
  GiverNoteView,
  GiverWishlistView,
  GiverWishView,
  WishView
} from '../../shared/types/wishlist'
import type { Db } from './db'
import { personView } from './views'
import { type EntryRow, wishesOf } from './wishlist'

const wishView = (row: EntryRow): WishView => ({
  id: row.id,
  title: row.title,
  note: row.note,
  link: row.link,
  position: row.position
})

export function ownWishlist(db: Db, ownerId: number): WishView[] {
  return wishesOf(db, ownerId).map(wishView)
}

// The wishlist as its owner's giver sees it. Nothing here says who else gives to the owner:
// a booking is the viewer's or someone else's, an idea or a note theirs or not.
export function giverWishlist(db: Db, ownerId: number, viewerId: number): GiverWishlistView {
  const rows = db
    .prepare('SELECT * FROM entries WHERE owner_id = ? ORDER BY position, id')
    .all(ownerId) as EntryRow[]
  const mine = (row: EntryRow) => row.author_id === viewerId

  const ideas = rows.filter((row) => row.kind === 'idea')
  return {
    owner: personView(db, ownerId),
    wishes: rows
      .filter((row) => row.kind === 'wish')
      .map((row): GiverWishView => ({
        ...wishView(row),
        // A booking of the owner can't be: the owner doesn't book. Of someone else's booking
        // only the fact is told.
        booking: row.booked_by === null ? 'none' : row.booked_by === viewerId ? 'mine' : 'other',
        notes: ideas
          .filter((idea) => idea.parent_id === row.id)
          .map((idea): GiverNoteView => ({ id: idea.id, title: idea.title, mine: mine(idea) }))
      })),
    ideas: ideas
      .filter((idea) => idea.parent_id === null)
      .map((idea): GiverIdeaView => ({ id: idea.id, title: idea.title, mine: mine(idea) }))
  }
}

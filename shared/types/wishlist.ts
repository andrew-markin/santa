import type { PersonView } from './game'

// The user's own wishes, as they edit them
export interface WishView {
  id: number
  title: string
  note: string
  link: string
  position: number
}

// Who booked a wish, as far as the giver is concerned: the giver themselves, someone else
// (never said who), or nobody
export type Booking = 'none' | 'mine' | 'other'

// A note of a giver about a wish; `mine` tells the giver which notes are their own
export interface GiverNoteView {
  id: number
  title: string
  mine: boolean
}

export interface GiverWishView extends WishView {
  booking: Booking
  notes: GiverNoteView[]
}

// A gift idea of a giver, of their own rather than from the wishlist
export interface GiverIdeaView {
  id: number
  title: string
  mine: boolean
}

// The wishlist of the recipient, as the giver sees it. Givers aren't told about each other:
// a booking or an idea of someone else is just "someone else's".
export interface GiverWishlistView {
  owner: PersonView
  wishes: GiverWishView[]
  ideas: GiverIdeaView[]
}

import type { H3Event } from 'h3'

import type { CurrentUser } from '#shared/types/auth'

import { idParamsSchema } from '../../shared/utils/validation'
import { canSeeWishlist } from './wishlist'

// The user whose wishlist is in the URL: /api/users/:id/wishlist/…
export async function wishlistOwnerFrom(event: H3Event): Promise<number> {
  const { id } = await getValidatedRouterParams(event, idParamsSchema.parse)
  return id
}

// The wishlist the signed-in user gives in: that of one of their recipients. The routes this
// guards are the givers' — they show bookings and ideas, which the owner must never see — so
// the owner is refused like anyone else (their own list comes from /api/wishlist). A wishlist
// that isn't the giver's is as good as absent.
export function requireGiverOf(ownerId: number, user: CurrentUser) {
  if (ownerId === user.id || !canSeeWishlist(useDb(), ownerId, user.id)) {
    throw createError({ statusCode: 404, statusMessage: 'Wishlist not found' })
  }
}

import type { GiverWishlistView, WishView } from '#shared/types/wishlist'

// The signed-in user's own wishes
export const useWishlist = () => useFetch<WishView[]>('/api/wishlist', { default: () => [] })

// The wishlist of the user's recipient, as the giver sees it
export const useGiverWishlist = (recipientId: () => string) =>
  useFetch<GiverWishlistView>(() => `/api/users/${recipientId()}/wishlist`)

// A link pasted into a wish: shown as is, opened in a new tab
export function wishLink(link: string) {
  return /^https?:\/\//i.test(link) ? link : undefined
}

// The signed-in user, null for a guest. Filled during SSR by plugins/auth.ts.
export const useCurrentUser = () => useState<CurrentUser | null>('currentUser', () => null)

// The address that starts sign-in over VK ID and brings the browser back to `redirect`
export function loginUrl(redirect = '/') {
  return `/auth/vk?redirect=${encodeURIComponent(redirect)}`
}

export function useAuth() {
  const user = useCurrentUser()
  const route = useRoute()

  // Leaves the current page if a guest can't see it, then reloads the data
  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' })
    user.value = null
    if (route.meta.access) await navigateTo('/', { replace: true })
    await refreshNuxtData()
  }

  return { user, logout }
}

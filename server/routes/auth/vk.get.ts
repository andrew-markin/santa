// Starts sign-in: sends the browser to VK ID, to return to `redirect` afterwards
export default defineEventHandler((event) => {
  return startLogin(event, safeRedirect(getQuery(event).redirect))
})

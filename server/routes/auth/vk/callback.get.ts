// Where VK ID returns the browser with a code. With the attempt from our cookie the code is
// exchanged for the user, who is signed in and sent on to where they came from — or, the first
// time, to the privacy policy. When it doesn't work out, the browser goes to a page of the app
// that says why and offers to try again (app/pages/login-failed.vue).
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const code = typeof query.code === 'string' ? query.code : ''
  const state = typeof query.state === 'string' ? query.state : ''
  const attempt = code && state ? takeOAuthAttempt(event, state) : null

  if (!attempt) {
    const described = state ? describeState(state) : null
    // VK explains itself when it didn't sign the user in
    if (typeof query.error === 'string') {
      return sendRedirect(event, loginFailedUrl('vk', described?.redirect, query.error))
    }
    // Not our attempt: either the browser lost our cookie (the VK app may return to another
    // browser), or the state is made up. Once a new attempt is started for the same place;
    // the second time the browser is told what's wrong.
    if (described && !described.retry) return startLogin(event, described.redirect, true)
    return sendRedirect(event, loginFailedUrl('cookies', described?.redirect))
  }

  const config = serverConfig()
  try {
    const user = await fetchVkUser(code, {
      appId: config.vkAppId,
      clientSecret: config.vkClientSecret,
      redirectUri: vkRedirectUri(),
      codeVerifier: attempt.codeVerifier,
      deviceId: typeof query.device_id === 'string' ? query.device_id : undefined
    })
    const signedIn = upsertVkUser(user)
    createSession(event, signedIn.id)
    return sendRedirect(
      event,
      signedIn.consentAt
        ? attempt.redirect
        : `/consent?redirect=${encodeURIComponent(attempt.redirect)}`
    )
  } catch (error) {
    console.error('VK ID sign-in failed', error)
    return sendRedirect(event, loginFailedUrl('vkDown', attempt.redirect))
  }
})

// The page that explains a sign-in that didn't work out, with the reason and where to return
function loginFailedUrl(reason: 'cookies' | 'vk' | 'vkDown', redirect = '/', error = '') {
  const query = new URLSearchParams({ reason, redirect })
  // VK's own explanation is short and shown as is
  if (error) query.set('error', error.slice(0, 100))
  return `/login-failed?${query}`
}

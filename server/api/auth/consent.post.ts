// The user accepts the privacy policy of the current version; returns the user
export default defineEventHandler((event) => {
  return acceptPolicy(requireUser(event).id, POLICY_VERSION)
})

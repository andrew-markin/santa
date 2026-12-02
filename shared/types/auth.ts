// The signed-in user, as the server puts it into `event.context.user` and returns to the client
export interface CurrentUser {
  id: number
  firstName: string
  lastName: string
  // Empty when the VK profile has no photo
  avatarUrl: string
  // ISO 8601 UTC; null until the user accepted the privacy policy, which the app asks for
  // before anything else
  consentAt: string | null
}

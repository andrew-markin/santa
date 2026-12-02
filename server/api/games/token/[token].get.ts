// The game an invite link points to, for its page
import { tokenParamsSchema } from '#shared/utils/validation'

export default defineEventHandler(async (event) => {
  const user = requireConsent(event)
  const { token } = await getValidatedRouterParams(event, tokenParamsSchema.parse)
  const db = useDb()
  const game = getGameByToken(db, token)
  if (!game) throw createError({ statusCode: 404, statusMessage: 'Game not found' })
  return gameView(db, game, user)
})

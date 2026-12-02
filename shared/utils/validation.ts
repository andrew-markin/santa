import { z } from 'zod'

import { fromDateTimeInput } from './dates'

// Rules of the forms, shared by the forms and the API handlers (see docs/validation.md).
// A rule of its own names its message with a key under `validation` in the locale file,
// which the client words (app/plugins/zod.client.ts); the server answers with a 400.

const TITLE_MAX = 60
const BUDGET_MAX = 40
const NOTES_MAX = 500

// An instant, as the client sends it from <input type="datetime-local">: ISO 8601 UTC
const instant = z.iso.datetime()

const gameFields = z.object({
  title: z.string().trim().min(1).max(TITLE_MAX),
  budget: z.string().trim().max(BUDGET_MAX).default(''),
  notes: z.string().trim().max(NOTES_MAX).default(''),
  drawAt: instant,
  giftAt: instant
})

// The gifts come after the draw
const giftAfterDraw = (value: { giftAt: string; drawAt: string }, ctx: z.RefinementCtx) => {
  if (Date.parse(value.giftAt) <= Date.parse(value.drawAt)) {
    ctx.addIssue({ code: 'custom', path: ['giftAt'], params: { i18n: 'giftAfterDraw' } })
  }
}

// What the API accepts
export const gameSettingsSchema = gameFields.superRefine(giftAfterDraw)

export type GameSettings = z.output<typeof gameSettingsSchema>

// The organizer may change any of the settings; the handler checks the dates of the whole
// game afterwards, as a patch may bring either of them
export const gamePatchSchema = gameFields.partial()

// The form on the client, where the dates are still in the browser's time, as the inputs
// give them (see shared/utils/dates.ts)
export const gameFormSchema = gameFields
  .extend({ drawAt: z.string().min(1), giftAt: z.string().min(1) })
  .superRefine((value, ctx) => {
    const draw = fromDateTimeInput(value.drawAt)
    const gift = fromDateTimeInput(value.giftAt)
    if (draw && gift) giftAfterDraw({ giftAt: gift, drawAt: draw }, ctx)
  })

export type GameFormValues = z.input<typeof gameFormSchema>

// A number from the URL
export const idSchema = z.coerce.number().int().positive()

// The secret part of an invite link
export const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/)

// What the routes take from the URL, read with getValidatedRouterParams
export const idParamsSchema = z.object({ id: idSchema })
export const participantParamsSchema = z.object({ id: idSchema, userId: idSchema })
export const tokenParamsSchema = z.object({ token: tokenSchema })

export const WISH_TITLE_MAX = 120
export const WISH_NOTE_MAX = 300
export const WISH_LINK_MAX = 500
export const IDEA_TITLE_MAX = 120

// A link is a web address or nothing: other schemes, like javascript:, have no place in one
const webAddress = (value: string, ctx: z.RefinementCtx) => {
  if (value !== '' && !/^https?:\/\/\S+$/i.test(value)) {
    ctx.addIssue({ code: 'custom', params: { i18n: 'link' } })
  }
}

export const wishSchema = z.object({
  title: z.string().trim().min(1).max(WISH_TITLE_MAX),
  note: z.string().trim().max(WISH_NOTE_MAX).default(''),
  link: z.string().trim().max(WISH_LINK_MAX).superRefine(webAddress).default('')
})

export type WishInput = z.output<typeof wishSchema>

export const wishPatchSchema = wishSchema.partial()

export const ideaSchema = z.object({
  title: z.string().trim().min(1).max(IDEA_TITLE_MAX),
  // The wish the note is about; absent for a gift idea of its own
  parentId: idSchema.optional()
})

export type IdeaInput = z.output<typeof ideaSchema>

export const ideaPatchSchema = z.object({ title: ideaSchema.shape.title })

// The routes of a wishlist and its notes: /api/users/:id/wishlist/ideas/:entryId and the like
export const noteParamsSchema = z.object({ id: idSchema, entryId: idSchema })

// Which wish is booked or unbooked
export const wishRefSchema = z.object({ id: idSchema })

// The new order of the owner's wishes
export const wishOrderSchema = z.object({ ids: z.array(idSchema).min(1) })

// The signed-in user, or null for a guest
export default defineEventHandler((event) => event.context.user ?? null)

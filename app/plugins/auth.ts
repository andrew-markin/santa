// Takes the signed-in user from the server middleware during SSR; the state then hydrates on the client
export default defineNuxtPlugin(() => {
  if (import.meta.server) {
    useCurrentUser().value = useRequestEvent()?.context.user ?? null
  }
})

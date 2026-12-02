// A dangerous button asks to be clicked twice: the first click arms it for a few seconds,
// the second one within that time goes through. Returns true only on the second click.
export function useConfirmStep(timeoutMs = 4000) {
  const armed = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  function disarm() {
    armed.value = false
    clearTimeout(timer)
  }

  function press(): boolean {
    if (armed.value) {
      disarm()
      return true
    }
    armed.value = true
    timer = setTimeout(disarm, timeoutMs)
    return false
  }

  onUnmounted(disarm)
  return { armed, press, disarm }
}

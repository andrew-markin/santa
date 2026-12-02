import type { FormInputEvents } from '@nuxt/ui'

// Form validation is lazy: nothing is checked until the first submit, then the fields are
// re-checked as they change.
export function useLazyValidation() {
  const submitted = ref(false)
  const validateOn = computed<FormInputEvents[]>(() => (submitted.value ? ['input', 'blur'] : []))
  return {
    validateOn,
    // The first failed submit turns the checks on
    onError: () => {
      submitted.value = true
    },
    reset: () => {
      submitted.value = false
    }
  }
}

<template>
  <UForm
    :schema="gameFormSchema"
    :state="state"
    :validate-on="validateOn"
    class="space-y-5"
    @submit="onSubmit"
    @error="onError"
  >
    <UFormField :label="t('games.fields.title')" name="title">
      <UInput
        v-model="state.title"
        class="w-full"
        :placeholder="t('games.fields.titlePlaceholder')"
        :maxlength="60"
        autocomplete="off"
      />
    </UFormField>

    <UFormField
      :label="t('games.fields.drawAt')"
      name="drawAt"
      :hint="t('games.fields.drawAtHint')"
    >
      <UInput v-model="state.drawAt" type="datetime-local" class="w-full" :min="now" />
    </UFormField>

    <UFormField
      :label="t('games.fields.giftAt')"
      name="giftAt"
      :hint="t('games.fields.giftAtHint')"
    >
      <UInput
        v-model="state.giftAt"
        type="datetime-local"
        class="w-full"
        :min="state.drawAt || now"
      />
    </UFormField>

    <UFormField
      :label="t('games.fields.budget')"
      name="budget"
      :hint="t('games.fields.budgetHint')"
    >
      <UInput
        v-model="state.budget"
        class="w-full"
        :placeholder="t('games.fields.budgetPlaceholder')"
        :maxlength="40"
      />
    </UFormField>

    <UFormField :label="t('games.fields.notes')" name="notes" :hint="t('games.fields.notesHint')">
      <UTextarea
        v-model="state.notes"
        class="w-full"
        :rows="3"
        :placeholder="t('games.fields.notesPlaceholder')"
        :maxlength="500"
      />
    </UFormField>

    <slot name="buttons" />
  </UForm>
</template>

<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'

import type { GameFormValues, GameSettings } from '#shared/utils/validation'

// The form of a new game and of editing one. It validates the dates as the inputs give them
// (in the browser's time) and hands over the settings with ISO 8601 UTC dates.
const props = defineProps<{ initial?: GameSettings }>()
const emit = defineEmits<{ submit: [settings: GameSettings] }>()

const { t } = useI18n()
const { validateOn, onError } = useLazyValidation()

const state = reactive<GameFormValues>({
  title: props.initial?.title ?? '',
  budget: props.initial?.budget ?? '',
  notes: props.initial?.notes ?? '',
  drawAt: '',
  giftAt: ''
})

// The browser's time is where the dates live: those of an existing game, and "now", which
// the inputs may not go before. The server is in another zone, so this waits for the client.
const now = ref('')
onMounted(() => {
  now.value = toDateTimeInput(new Date().toISOString())
  if (!props.initial) return
  state.drawAt = toDateTimeInput(props.initial.drawAt)
  state.giftAt = toDateTimeInput(props.initial.giftAt)
})

// The form validates the inputs' values; the settings go out with ISO 8601 UTC dates
function onSubmit(event: FormSubmitEvent<GameFormValues>) {
  const values = event.data
  emit(
    'submit',
    gameSettingsSchema.parse({
      title: values.title,
      budget: values.budget,
      notes: values.notes,
      drawAt: fromDateTimeInput(values.drawAt),
      giftAt: fromDateTimeInput(values.giftAt)
    })
  )
}
</script>

<template>
  <UModal
    :open="open"
    :title="title"
    :dismissible="!working"
    :ui="{ content: 'max-w-sm' }"
    @update:open="(value) => emit('update:open', value)"
  >
    <template #body>
      <p v-if="text" class="text-base text-default">{{ text }}</p>
      <div class="mt-6 flex flex-col-reverse gap-2">
        <UButton
          :label="t('common.cancel')"
          color="neutral"
          variant="ghost"
          :disabled="working"
          @click="emit('update:open', false)"
        />
        <UButton
          :label="confirmLabel"
          icon="i-lucide-trash-2"
          color="error"
          :loading="working"
          @click="emit('confirm')"
        />
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
// The question before a deletion; the caller closes the dialog and shows errors
defineProps<{
  open: boolean
  title: string
  text?: string
  confirmLabel: string
  working?: boolean
}>()
const emit = defineEmits<{ 'update:open': [value: boolean]; confirm: [] }>()

const { t } = useI18n()
</script>

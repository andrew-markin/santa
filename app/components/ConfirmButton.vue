<template>
  <UButton
    :label="armed ? confirmLabel : label"
    :icon="armed ? confirmIcon : icon"
    :color="armed ? 'error' : color"
    :variant="armed ? 'solid' : variant"
    :size="size"
    :loading="loading"
    :block="block"
    @click="press"
  />
</template>

<script setup lang="ts">
// A button for a dangerous action: the first press only asks "are you sure?", the second one
// within a few seconds goes through (see useConfirmStep).
defineProps<{
  label: string
  confirmLabel: string
  icon?: string
  confirmIcon?: string
  color?: 'neutral' | 'primary'
  variant?: 'solid' | 'subtle' | 'ghost' | 'soft' | 'outline'
  size?: 'sm' | 'md' | 'lg'
  block?: boolean
  loading?: boolean
}>()
const emit = defineEmits<{ confirm: [] }>()

const { armed, press: attempt } = useConfirmStep()

function press() {
  if (attempt()) emit('confirm')
}
</script>

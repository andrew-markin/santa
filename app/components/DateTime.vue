<template>
  <!-- The server is in another time zone than the browser: the text is made there alone -->
  <ClientOnly>
    <time :datetime="iso">{{ formatted }}</time>
    <template #fallback>
      <span>{{ iso.slice(0, 10) }}</span>
    </template>
  </ClientOnly>
</template>

<script setup lang="ts">
// A moment in the browser's time and the app's language, like "15 дек. 2026 г., 12:00"
const props = defineProps<{ iso: string }>()

const { locale } = useI18n()
const formatted = computed(() => formatDateTime(props.iso, locale.value))
</script>

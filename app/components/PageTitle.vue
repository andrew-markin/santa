<template>
  <div class="mb-5 flex items-center justify-between gap-3">
    <h1 class="min-w-0 text-2xl/8 font-medium text-highlighted">{{ title }}</h1>
    <slot name="actions" />
  </div>
  <slot />
</template>

<script setup lang="ts">
// The title of a page with optional buttons to the right of it, as on phones there is no room
// for them anywhere else.
defineProps<{ title: string }>()
</script>

<template>
  <span class="flex min-w-0 items-center gap-3">
    <UAvatar
      :src="person.avatarUrl || undefined"
      :text="initial"
      icon="i-lucide-user"
      :size="size"
    />
    <span class="min-w-0 truncate text-base text-highlighted">
      {{ personName(person) }}
    </span>
  </span>
</template>

<script setup lang="ts">
import type { PersonView } from '#shared/types/game'

// A user as a line: the photo or the first letter of the name, then the name
const props = defineProps<{ person: PersonView; size?: 'md' | 'lg' | 'xl' }>()

const initial = computed(() => props.person.firstName.trim().charAt(0).toUpperCase())
</script>

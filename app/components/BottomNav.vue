<template>
  <!-- `fixed` rather than `sticky`, so the bar stays at the bottom of short pages too -->
  <nav
    :aria-label="t('nav.sections')"
    class="fixed inset-x-0 bottom-0 z-10 border-t border-default bg-default pb-[env(safe-area-inset-bottom)]"
  >
    <div class="mx-auto grid max-w-xl grid-cols-3">
      <NuxtLink
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        class="flex flex-col items-center gap-1 py-2 text-xs transition-colors"
        :class="isActive(item) ? 'text-primary' : 'text-muted'"
      >
        <UIcon :name="item.icon" class="size-6" />
        <span>{{ item.label }}</span>
      </NuxtLink>
    </div>
  </nav>
</template>

<script setup lang="ts">
const { t } = useI18n()
const route = useRoute()

const items = computed(() => [
  { to: '/', icon: 'i-lucide-gift', label: t('nav.games') },
  { to: '/wishlist', icon: 'i-lucide-list', label: t('nav.wishlist') },
  { to: '/me', icon: 'i-lucide-circle-user', label: t('nav.profile') }
])

// The main page is the games section's alone; the other sections own their paths with
// everything under them
function isActive(item: { to: string }) {
  return item.to === '/' ? route.path === '/' : route.path.startsWith(item.to)
}
</script>

<template>
  <div class="isolate flex min-h-svh flex-col bg-default">
    <header
      class="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-default bg-default px-4"
    >
      <NuxtLink to="/" class="text-xl font-bold text-primary">{{ t('app.name') }}</NuxtLink>
      <UserMenu />
    </header>
    <!-- The bottom navigation covers the last few centimetres on phones -->
    <main class="mx-auto w-full max-w-xl flex-1 px-4 pt-5" :class="user ? 'pb-24' : 'pb-10'">
      <slot />
    </main>
    <BottomNav v-if="user" />
  </div>
</template>

<script setup lang="ts">
const { t } = useI18n()
const user = useCurrentUser()

// A page's title in the tab is followed by the app's name; the main page has the name alone
useHead({
  titleTemplate: (title) =>
    title && title !== t('app.name') ? `${title} · ${t('app.name')}` : t('app.name')
})
</script>

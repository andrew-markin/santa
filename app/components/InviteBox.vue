<template>
  <div class="space-y-3">
    <p class="text-sm text-muted">{{ t('games.inviteText') }}</p>
    <div class="flex gap-2">
      <UButton
        v-if="canShare"
        :label="t('common.share')"
        icon="i-lucide-share-2"
        class="flex-1"
        @click="share"
      />
      <UButton
        :label="copied ? t('common.copied') : t('common.copy')"
        :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
        :color="copied ? 'success' : 'neutral'"
        variant="subtle"
        class="flex-1"
        @click="copy"
      />
    </div>
    <!-- Selected with a long press, for messengers the buttons don't cover -->
    <p class="truncate rounded-md bg-elevated px-3 py-2 text-xs text-muted select-all">
      {{ url }}
    </p>
  </div>
</template>

<script setup lang="ts">
// The invite link of a game: sent through the system's share sheet or copied.
// Both exist only in browsers, so the buttons wait for the client.
const props = defineProps<{ token: string }>()

const { t } = useI18n()
const url = computed(() => inviteUrl(props.token))
const canShare = ref(false)
const copied = ref(false)
const showError = useErrorToast()

onMounted(() => {
  canShare.value = typeof navigator.share === 'function'
})

async function share() {
  try {
    await navigator.share({ title: t('app.name'), url: url.value })
  } catch (error) {
    // Closing the share sheet isn't a failure
    if ((error as DOMException).name !== 'AbortError') showError(t('games.failed.share'))
  }
}

async function copy() {
  try {
    await navigator.clipboard.writeText(url.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    showError(t('games.failed.copy'))
  }
}
</script>

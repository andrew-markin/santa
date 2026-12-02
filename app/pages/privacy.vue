<template>
  <div class="mx-auto max-w-xl">
    <PageTitle :title="t('policy.title')" />
    <p class="text-muted">{{ t('policy.pending') }}</p>
  </div>
</template>

<script setup lang="ts">
const { t } = useI18n()

useHead({ title: () => t('policy.title') })
</script>

<template>
  <UBadge :color="PHASE_COLORS[phase]" variant="subtle" size="lg">
    {{ phaseLabel(phase) }}
  </UBadge>
</template>

<script setup lang="ts">
import type { GamePhase } from '#shared/types/game'

// The state of a game, which follows from its dates: gathering, running, finished…
defineProps<{ phase: GamePhase }>()

const phaseLabel = usePhaseLabel()
</script>

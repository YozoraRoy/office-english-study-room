<script setup lang="ts">
import { ProgressIndicator, ProgressRoot } from 'reka-ui';
import { cn } from '@/lib/utils';
const props = withDefaults(defineProps<{ modelValue?: number; class?: string }>(), { modelValue: 0 });
</script>
<template>
  <ProgressRoot data-slot="progress" :model-value="props.modelValue"
    :class="cn('relative h-2 w-full overflow-hidden rounded-full bg-secondary', props.class)">
    <ProgressIndicator data-slot="progress-indicator"
      class="h-full bg-primary transition-all" :style="{ width: `${Math.min(100, Math.max(0, props.modelValue))}%` }" />
  </ProgressRoot>
</template>

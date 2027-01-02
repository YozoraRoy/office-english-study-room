<script setup lang="ts">
import { Primitive, type PrimitiveProps } from 'reka-ui';
import { cn } from '@/lib/utils';
import { badgeVariants, type BadgeVariants } from '.';
interface Props extends PrimitiveProps { variant?: BadgeVariants['variant']; class?: string }
const props = withDefaults(defineProps<Props>(), { as: 'span' });
</script>
<template>
  <Primitive :as="props.as" :as-child="props.asChild" data-slot="badge"
    :class="cn(badgeVariants({ variant: props.variant }), props.class)"><slot /></Primitive>
</template>

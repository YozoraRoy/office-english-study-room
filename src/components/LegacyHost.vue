<script setup lang="ts">
import { onMounted, ref } from 'vue';
// 階段2：互動引擎頁（測驗/聽寫/跟讀/遊戲等）Vue 容器託管既有渲染引擎，
// 引擎寫入容器而非 #main，內部重繪改走 views.* 回到 Vue 頁；
// bundle 失敗時 app.js fallback 舊 render*（host 參數缺省為 #main）。
const props = defineProps<{ page: string; render: string }>();
const host = ref<HTMLElement | null>(null);
onMounted(() => {
  const w = window as unknown as Record<string, any>;
  if (host.value && typeof w[props.render] === 'function') w[props.render](host.value);
});
</script>
<template><div :data-vue-page="page"><div ref="host"></div></div></template>

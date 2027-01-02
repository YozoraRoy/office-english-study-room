<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import PageHead from '../components/PageHead.vue';
// 階段2：學習計畫 Vue 元件化。Vue 呈現階段摘要，計畫表單/任務/提醒引擎
// 沿用既有 renderPlan 渲染進容器（studyPlan/studyReminder key 格式凍結），
// 引擎內部重繪改走 views.plan 回到本頁；bundle 失敗時 fallback 舊 renderPlan。
const w = window as unknown as Record<string, any>;
const host = ref<HTMLElement | null>(null);
const plan = computed(() => typeof w.studyPlan === 'function' ? w.studyPlan() : null);
const today = computed(() => {
  if (!plan.value || typeof w.planTodayTasks !== 'function' || typeof w.localDateKey !== 'function') return null;
  const k = w.localDateKey();
  const tasks = w.planTodayTasks(plan.value, k) || [];
  const done = typeof w.planTaskDoneMap === 'function' ? w.planTaskDoneMap(plan.value, k) : {};
  return { total: tasks.length, done: tasks.filter((t: any) => done[t.id]).length };
});
onMounted(() => {
  if (host.value && typeof w.renderPlan === 'function') w.renderPlan(host.value);
});
</script>
<template>
  <div data-vue-page="plan">
    <PageHead eyebrow="計畫" title="學習計畫" :sub="plan && today ? '階段 ' + plan.stage + ' · 今日任務 ' + today.done + '/' + today.total + ' 已完成，每日 ' + plan.minutes + ' 分鐘。' : '依目前程度分流，給你每日任務與週檢核，知道今天該做什麼。'" />
    <div ref="host"></div>
  </div>
</template>

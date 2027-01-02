<script setup lang="ts">
// 改版 D 功能頁統一頁首：eyebrow 分類＋大標題＋一句說明，與首頁同一視覺語言。
defineProps<{ eyebrow: string; title: string; sub?: string }>();
</script>
<template>
  <header class="d-page-head">
    <span class="d-page-eyebrow">{{ eyebrow }}</span>
    <h1 class="d-page-title">{{ title }}</h1>
    <p v-if="sub" class="d-page-sub">{{ sub }}</p>
  </header>
</template>

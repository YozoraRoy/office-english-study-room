<script setup lang="ts">
import { computed } from 'vue';
import PageHead from '../components/PageHead.vue';
interface GuideStep { id: string; name: string; detail: string; example?: string }
interface Guide { part: number; title: string; intro: string; steps: GuideStep[] }
const w = window as unknown as Record<string, any>;
const guides = computed<Guide[]>(() => (w.STUDY_DATA?.guides ?? []) as Guide[]);
const badge = computed(() => typeof w.coreBadgeHtml === 'function'
  ? w.coreBadgeHtml(JSON.stringify(guides.value), '攻略文本') : '');
const chips = computed(() => typeof w.coreChipsHtml === 'function'
  ? w.coreChipsHtml(JSON.stringify(guides.value), 16) : '');
function practice(part: number) { if (typeof w.startGuidePractice === 'function') w.startGuidePractice(part); }
</script>
<template>
  <div data-vue-page="guides">
    <PageHead eyebrow="學習 · 攻略" title="解題攻略" sub="原創技巧拆解：聽力 Part 1–4 與閱讀 Part 5、7。解析下方可一鍵跳回對應步驟，每篇攻略也可直接開始該 Part 練習。" />
    <div class="card">
      <div v-html="badge"></div><div v-html="chips"></div>
    </div>
    <div v-for="g in guides" :key="g.part" class="card">
      <h2>{{ g.title }}</h2><p>{{ g.intro }}</p>
      <div class="btn-row"><button class="btn-primary" @click="practice(g.part)">做 Part {{ g.part }} 練習</button></div>
      <div v-for="(st, i) in g.steps" :key="st.id" class="guide-step" :id="'step-' + st.id">
        <h3>步驟 {{ i + 1 }}：{{ st.name }}</h3><p>{{ st.detail }}</p>
        <div v-if="st.example" class="passage">{{ st.example }}</div>
      </div>
    </div>
  </div>
</template>

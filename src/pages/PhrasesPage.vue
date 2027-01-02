<script setup lang="ts">
import { computed } from 'vue';
// 階段2：固定片語頁 Vue 元件化。分類/到期/掌握統計由 Vue 計算，
// SRS 翻卡引擎沿用 startPhraseSrs/renderFlash（phraseSrs key 格式凍結），
// bundle 失敗時 fallback 舊 renderPhrases。
const w = window as unknown as Record<string, any>;
const D = w.STUDY_DATA ?? { phrases: [] };
const state = (() => { try { return JSON.parse(localStorage.getItem('phraseSrs') || '{}'); } catch { return {}; } })();
const cats = computed(() => (D.phrases ?? []).map((c: any, ci: number) => ({
  ci, category: c.category, total: c.items.length,
  due: c.items.filter((i: any) => !state[i.phrase] || state[i.phrase].due <= Date.now()).length,
  mastered: c.items.filter((i: any) => state[i.phrase] && (state[i.phrase].skipped || (state[i.phrase].interval || 0) >= 7)).length,
  breakdown: typeof w.levelBreakdownHtml === 'function' ? w.levelBreakdownHtml(c.items) : '',
})));
const all = computed(() => (D.phrases ?? []).flatMap((c: any) => c.items));
const dueTotal = computed(() => all.value.filter((i: any) => !state[i.phrase] || state[i.phrase].due <= Date.now()).length);
const voice = typeof w.voiceControlsHtml === 'function' ? w.voiceControlsHtml({ auto: true }) : '';
const level = computed(() => typeof w.levelFilterHtml === 'function' ? w.levelFilterHtml(all.value) : '');
const badge = typeof w.coreBadgeHtml === 'function' ? w.coreBadgeHtml(JSON.stringify(D.phrases ?? []), '片語例句') : '';
const chips = typeof w.coreChipsHtml === 'function' ? w.coreChipsHtml(JSON.stringify(D.phrases ?? []), 16) : '';
const trio = (t: any) => typeof w.trioHtml === 'function' ? w.trioHtml(t.total, t.due, t.mastered) : '';
function start(ci?: number) { if (typeof w.startPhraseSrs === 'function') w.startPhraseSrs(ci); }
function list(ci: number) { if (typeof w.renderPhraseList === 'function') w.renderPhraseList(ci); }
function core() { if (typeof w.goCoreFastTrack === 'function') w.goCoreFastTrack(); }
</script>
<template>
  <div data-vue-page="phrases">
    <div class="card"><h2>固定片語</h2>
      <p class="muted">{{ cats.length }} 類、共 {{ all.length }} 個必考片語。翻卡複習採間隔重複（SRS）五級評分：重來 &lt;10分、困難 1-2天、良好 3-5天、簡單 7天+、跳過不需複習。</p>
      <div v-html="badge"></div><div v-html="chips"></div>
      <div class="btn-row"><button @click="core">核心詞庫例句克漏字加練</button></div>
      <div v-html="voice"></div>
      <div class="btn-row"><span v-html="level"></span>
        <button class="btn-primary" @click="start()">開始複習（今日到期 {{ dueTotal }} 個，一輪 20 張）</button></div>
      <div id="srsArea"></div>
    </div>
    <div class="grid">
      <div v-for="t in cats" :key="t.ci" class="card"><h3>{{ t.category }}</h3>
        <div v-html="t.breakdown"></div>
        <div v-html="trio(t)"></div>
        <div class="btn-row"><button @click="start(t.ci)">練這一類</button>
        <button @click="list(t.ci)">片語清單</button></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
// 階段2：單字卡頁 Vue 元件化。主題/到期/掌握統計由 Vue 計算，
// SRS 翻卡引擎沿用既有 startSrs/renderFlash（寫入 #srsArea，srs key 格式凍結），
// bundle 失敗時 app.js fallback 舊 renderVocab。
const w = window as unknown as Record<string, any>;
const D = w.STUDY_DATA ?? { vocab: [] };
const srsState = (() => { try { return JSON.parse(localStorage.getItem('srs') || '{}'); } catch { return {}; } })();
const themes = computed(() => (D.vocab ?? []).map((v: any, vi: number) => ({
  vi, theme: v.theme, total: v.words.length,
  due: v.words.filter((x: any) => !srsState[x.word] || srsState[x.word].due <= Date.now()).length,
  mastered: v.words.filter((x: any) => srsState[x.word] && (srsState[x.word].skipped || (srsState[x.word].interval || 0) >= 7)).length,
  art: typeof w.themeArt === 'function' ? w.themeArt(vi) : '',
  breakdown: typeof w.levelBreakdownHtml === 'function' ? w.levelBreakdownHtml(v.words) : '',
  trio: '',
})));
const all = computed(() => (D.vocab ?? []).flatMap((v: any) => v.words));
const voice = typeof w.voiceControlsHtml === 'function' ? w.voiceControlsHtml({ auto: true }) : '';
const level = computed(() => typeof w.levelFilterHtml === 'function' ? w.levelFilterHtml(all.value) : '');
const saved = typeof w.savedWordsHtml === 'function' ? w.savedWordsHtml() : '';
const trio = (t: any) => typeof w.trioHtml === 'function' ? w.trioHtml(t.total, t.due, t.mastered) : '';
function start(vi?: number) { if (typeof w.startSrs === 'function') w.startSrs(vi); }
function list(vi: number) { if (typeof w.renderWordList === 'function') w.renderWordList(vi); }
</script>
<template>
  <div data-vue-page="vocab">
    <div class="card"><h2>單字卡</h2>
      <p class="muted">商務主題單字卡。翻卡複習採間隔重複（SRS）五級評分：重來 &lt;10分、困難 1-2天、良好 3-5天、簡單 7天+、跳過不需複習。</p>
      <div v-html="voice"></div>
      <div v-html="level"></div>
      <div class="btn-row"><button class="btn-primary" @click="start()">開始複習（一輪 20 張）</button></div>
      <div id="srsArea"></div>
    </div>
    <div v-html="saved"></div>
    <div class="grid">
      <div v-for="t in themes" :key="t.vi" class="card">
        <div v-html="t.art"></div><h3>{{ t.theme }}</h3>
        <div v-html="t.breakdown"></div>
        <div v-html="trio(t)"></div>
        <div class="btn-row"><button @click="start(t.vi)">練這個主題</button>
        <button @click="list(t.vi)">單字清單</button></div>
      </div>
    </div>
  </div>
</template>

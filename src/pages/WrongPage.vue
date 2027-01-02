<script setup lang="ts">
import { ref } from 'vue';
import PageHead from '../components/PageHead.vue';
// 階段2：錯題本 Vue 元件化。清單由 Vue 管理（wrong key 格式凍結），
// 解說輔助沿用既有全域 helper，重練引擎沿用 retryWrong；
// bundle 失敗時 app.js fallback 舊 renderWrong。
const w = window as unknown as Record<string, any>;
interface WrongQ { part: number; date?: string; prompt?: string; question: string; options: string[]; answer: number; your?: number; explanation: string }
const wrong = ref<WrongQ[]>(read());
function read(): WrongQ[] {
  try { const v = JSON.parse(localStorage.getItem('wrong') || '[]'); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
const PART_NAMES: Record<number, string> = { 1: 'Part 1 照片描述', 2: 'Part 2 應答問題', 3: 'Part 3 簡短對話', 4: 'Part 4 簡短獨白', 5: 'Part 5 句子填空', 6: 'Part 6 段落填空', 7: 'Part 7 閱讀理解' };
const partName = (p: number) => PART_NAMES[p] || ('Part ' + p);
const explainHtml = (q: WrongQ) => {
  let html = '';
  if (typeof w.answerWordHtml === 'function' && typeof w.questionSpeakText === 'function')
    html += w.answerWordHtml(q.options[q.answer], w.questionSpeakText(q));
  if (typeof w.questionSpeakHtml === 'function') html += w.questionSpeakHtml(q);
  return html;
};
const chipsHtml = (q: WrongQ) => typeof w.coreChipsHtml === 'function'
  ? w.coreChipsHtml([q.prompt, q.question, ...(q.options || [])].join(' '), 12) : '';
const guideHtml = (q: WrongQ) => typeof w.guideLinkHtml === 'function' ? w.guideLinkHtml(q) : '';
const notesHtml = (q: WrongQ) => typeof w.optionNotesHtml === 'function' ? w.optionNotesHtml(q) : '';
function master(i: number) {
  const list = read(); list.splice(i, 1);
  try { localStorage.setItem('wrong', JSON.stringify(list)); } catch { /* 寫入失敗保留畫面 */ }
  wrong.value = list;
}
function clearAll() {
  if (!confirm('確定清空錯題本？')) return;
  localStorage.removeItem('wrong'); wrong.value = [];
}
function retry() { if (typeof w.retryWrong === 'function') w.retryWrong(); }
</script>
<template>
  <div data-vue-page="wrong">
    <PageHead eyebrow="複習 · 錯題" :title="'錯題本（' + wrong.length + ' 題）'" sub="答錯的題目自動收好，重練答對後標記已掌握移出，逐選項說明點開查看。" />
    <div class="card">
      <template v-if="wrong.length">
        <p class="muted">重練答對後可標記已掌握移出；逐選項說明點開查看。</p>
        <div class="btn-row"><button class="btn-primary" @click="retry">重練錯題</button>
        <button @click="clearAll">清空</button></div>
      </template>
      <p v-else class="muted">尚無錯題。完成模擬試題後，答錯的題目會自動收錄到這裡。</p>
    </div>
    <div v-for="(q, i) in wrong" :key="i" class="card">
      <div class="q-head"><span class="tag">{{ partName(q.part) }}</span>
        <span class="muted small">收錄 {{ q.date || '' }}</span></div>
      <div v-if="q.prompt" class="passage">{{ q.prompt }}</div>
      <p class="question">{{ q.question }}</p>
      <p>正確答案：<b>{{ 'ABCD'[q.answer] }}. {{ q.options[q.answer] }}</b>
        <span v-if="q.your != null" class="wrong">　你選 {{ 'ABCD'[q.your] }}. {{ q.options[q.your] }}</span></p>
      <div class="explain"><b>解說：</b>{{ q.explanation }}<span v-html="explainHtml(q)"></span></div>
      <div v-html="chipsHtml(q)"></div>
      <div v-html="guideHtml(q)"></div>
      <details><summary>逐選項說明</summary><div v-html="notesHtml(q)"></div></details>
      <div class="btn-row"><button @click="master(i)">✓ 已掌握，移出錯題本</button></div>
    </div>
  </div>
</template>

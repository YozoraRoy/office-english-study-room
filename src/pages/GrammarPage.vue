<script setup lang="ts">
import { computed, ref } from 'vue';
import PageHead from '../components/PageHead.vue';
import { useProgressStore } from '../stores/progress';
// 階段2 下一批：核心文法頁元件化。資料與全域 helper 沿用既有全域（STUDY_DATA、
// coreBadgeHtml/coreChipsHtml/optionsGlossHtml/sentenceAnswerHtml/fillBlank/goCoreFastTrack），
// 進度 key grammarProgress 格式凍結；bundle 失敗時 app.js fallback 舊 renderGrammar。
interface GrammarPoint { name: string; level: string }
interface GrammarUnit { title: string; body: string; points?: GrammarPoint[]; quiz: [string, string[], number][] }
const w = window as unknown as Record<string, any>;
const progress = useProgressStore();
progress.refreshGrammar();
const units = computed<GrammarUnit[]>(() => (w.STUDY_DATA?.grammar ?? []) as GrammarUnit[]);
const picked = ref<Record<string, number>>({});
const badge = computed(() => typeof w.coreBadgeHtml === 'function'
  ? w.coreBadgeHtml(JSON.stringify(units.value), '文法講解與小測') : '');
const chips = (g: GrammarUnit) => typeof w.coreChipsHtml === 'function'
  ? w.coreChipsHtml(JSON.stringify(g), 10) : '';
const doneOf = (g: GrammarUnit, gi: number) => g.quiz.filter((_, qi) => progress.grammarProgress[gi + '-' + qi]).length;
const basicOf = (g: GrammarUnit) => (g.points || []).filter(pt => pt.level !== '進階').length;
const pctOf = (g: GrammarUnit, gi: number) => g.quiz.length ? Math.round(doneOf(g, gi) / g.quiz.length * 100) : 0;
const openFirst = computed(() => units.value.findIndex((g, gi) => g.quiz.some((_, qi) => !progress.grammarProgress[gi + '-' + qi])));
function pick(gi: number, qi: number, j: number) {
  const q = units.value[gi].quiz[qi];
  picked.value = { ...picked.value, [gi + '-' + qi]: j };
  if (j === q[2]) progress.markGrammarDone(gi, qi);
  if (typeof w.logActivity === 'function') w.logActivity('grammar');
}
function feedback(gi: number, qi: number): string {
  const key = gi + '-' + qi;
  if (!(key in picked.value)) return '';
  const q = units.value[gi].quiz[qi];
  const j = picked.value[key];
  const ok = j === q[2];
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let html = ok
    ? `<p class="correct">✓ 正確：${'ABCD'[q[2]]}. ${esc(q[1][q[2]])}，符合本單元「${esc(units.value[gi].title)}」的規則。</p>`
    : `<p class="wrong">✗ 不對，你選 ${'ABCD'[j]}. ${esc(q[1][j])}；正確是 ${'ABCD'[q[2]]}. ${esc(q[1][q[2]])}。回看上方講解的規則再想一次。</p>`;
  if (typeof w.fillBlank === 'function') {
    const filled = w.fillBlank(q[0], q[1][q[2]]);
    if (typeof w.optionsGlossHtml === 'function') html += w.optionsGlossHtml(q[1], q[2], filled);
    if (typeof w.sentenceAnswerHtml === 'function') html += w.sentenceAnswerHtml(filled, '朗讀完整句');
  }
  return html;
}
function goCore() { if (typeof w.goCoreFastTrack === 'function') w.goCoreFastTrack(); }
</script>
<template>
  <div data-vue-page="grammar">
    <PageHead eyebrow="學習 · 文法" :title="'核心文法（' + units.length + ' 單元）'" sub="先讀講解，再做小測，點選選項立即顯示對錯。考點分基本與進階，先攻基本盤。" />
    <div class="card">
      <div v-html="badge"></div>
      <div class="btn-row"><button @click="goCore">用 核心詞庫例句練 Part 5 克漏字</button></div>
    </div>
    <details v-for="(g, gi) in units" :key="gi" class="card" :open="gi === openFirst">
      <summary>{{ gi + 1 }}. {{ g.title }}<span class="muted small">（考點 {{ (g.points || []).length }}：基本 {{ basicOf(g) }}／進階 {{ (g.points || []).length - basicOf(g) }}；小測 {{ doneOf(g, gi) }}/{{ g.quiz.length }} · Mastery {{ pctOf(g, gi) }}%）</span></summary>
      <div class="trio"><span>總數 <b>{{ g.quiz.length }}</b></span><span>待複習 <b>{{ g.quiz.length - doneOf(g, gi) }}</b></span><span>Mastery <b>{{ pctOf(g, gi) }}%</b></span></div>
      <div class="progress-track"><div class="progress-fill" :style="{ width: pctOf(g, gi) + '%' }"></div></div>
      <p v-if="(g.points || []).length">
        <span v-for="pt in g.points" :key="pt.name" class="chip" :class="{ 'chip-adv': pt.level === '進階' }">{{ pt.name }} · {{ pt.level }}</span>
      </p>
      <p>{{ g.body }}</p>
      <div v-html="chips(g)"></div>
      <template v-for="(q, qi) in g.quiz" :key="qi">
        <p class="question" style="font-size:16px">{{ qi + 1 }}. {{ q[0] }}</p>
        <div :id="'g' + gi + 'q' + qi">
          <button v-for="(o, j) in q[1]" :key="j" class="opt"
            :class="{ correct: (gi + '-' + qi) in picked && j === q[2], incorrect: picked[gi + '-' + qi] === j && j !== q[2] }"
            @click="pick(gi, qi, j)"><span class="letter">{{ 'ABCD'[j] }}</span>{{ o }}</button>
        </div>
        <div :id="'g' + gi + 'q' + qi + 'fb'" v-html="feedback(gi, qi)"></div>
      </template>
    </details>
  </div>
</template>

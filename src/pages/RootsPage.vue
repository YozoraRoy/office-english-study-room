<script setup lang="ts">
import { computed, ref } from 'vue';
import PageHead from '../components/PageHead.vue';
import { filterRoots, useProgressStore } from '../stores/progress';
const w = window as unknown as Record<string, any>;
const progress = useProgressStore();
progress.refreshRootsSeen();
const roots = computed<string[][]>(() => (w.STUDY_DATA?.roots ?? []) as string[][]);
const keyword = ref('');
const onlyCore = ref(false);
const open = ref<Record<string, boolean>>({});
const isCore = (word: string) => !!(w.CORE_BY_WORD && w.CORE_BY_WORD[word]);
const shown = computed(() => filterRoots(roots.value, keyword.value, onlyCore.value, isCore));
const seenN = computed(() => roots.value.filter(r => progress.rootsSeen[r[0]]).length);
const pct = computed(() => roots.value.length ? Math.round(seenN.value / roots.value.length * 100) : 0);
const badge = computed(() => typeof w.coreBadgeHtml === 'function'
  ? w.coreBadgeHtml(JSON.stringify(roots.value), '字根例詞') : '');
const wordsOf = (r: string[]) => String(r[2]).split(',').map(x => x.trim()).filter(Boolean);
const cardId = (r: string[]) => 'root-' + r[0].replace(/[^a-z0-9]/gi, '_');
function toggle(r: string[]) {
  progress.markRootSeen(r[0]);
  open.value = { ...open.value, [r[0]]: !open.value[r[0]] };
}
</script>
<template>
  <div data-vue-page="roots">
    <PageHead eyebrow="學習 · 字根" :title="'字根心智圖（' + roots.length + ' 組）'" sub="點字根卡展開衍生字並標記已學，來源語言標示幫助記憶錨點；標「核心」的例詞優先記。" />
    <div class="card">
    <div class="trio"><span>總數 <b>{{ roots.length }}</b></span><span>待複習 <b>{{ roots.length - seenN }}</b></span><span>Mastery <b>{{ pct }}%</b></span></div>
    <div class="progress-track"><div class="progress-fill" :style="{ width: pct + '%' }"></div></div>
    <div v-html="badge"></div>
    <div class="btn-row"><button :class="{ 'btn-primary': onlyCore }" @click="onlyCore = !onlyCore">{{ onlyCore ? '顯示全部字根' : '只看含 核心例詞的字根' }}</button></div>
    <input type="search" id="rootSearch" v-model="keyword" placeholder="搜尋字根、含義或例詞…">
    <div class="grid" id="rootGrid" style="margin-top:14px">
      <div v-for="r in shown" :key="r[0]" class="card root-card" :class="{ open: open[r[0]] }" :id="cardId(r)" @click="toggle(r)">
        <div class="root-word">{{ r[0] }} <span v-if="progress.rootsSeen[r[0]]" class="correct small">✓ 已學</span></div>
        <p><b>{{ r[1] }}</b> <span v-if="r[3]" class="tag">{{ r[3] }}語源</span>
        <span class="muted small">{{ wordsOf(r).length }} 個衍生字，點開看</span></p>
        <p class="root-words"><span v-for="word in wordsOf(r)" :key="word" class="chip">{{ word }}{{ isCore(word.toLowerCase()) ? ' · 核心' : '' }}</span></p>
      </div>
      <p v-if="!shown.length" class="muted">查無符合的字根。</p>
    </div>
  </div>
  </div>
</template>

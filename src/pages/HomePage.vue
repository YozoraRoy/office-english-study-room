<script setup lang="ts">
import { computed } from 'vue';
// 階段3：首頁 Dashboard。順序：今日目標 → 繼續複習 → 待複習/錯題 →
// 建議練習 → 最近成績 → 功能入口。資料只讀既有 key（格式凍結），
// 今日任務與題量圖沿用既有 helper；bundle 失敗時 fallback 舊 renderHome。
const w = window as unknown as Record<string, any>;
const D = w.STUDY_DATA ?? { vocab: [], phrases: [], grammar: [], roots: [] };
const read = (k: string, fb: any) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch { return fb; } };
const scores = read('scores', []);
const wrong = read('wrong', []);
const srs = read('srs', {});
const allWords = computed(() => (D.vocab ?? []).flatMap((v: any) => v.words));
const due = computed(() => allWords.value.filter((x: any) => !srs[x.word] || srs[x.word].due <= Date.now()).length);
const last = scores[scores.length - 1];
const plan = typeof w.studyPlan === 'function' ? w.studyPlan() : null;
const todayHtml = plan && typeof w.planTodayHtml === 'function' ? w.planTodayHtml(plan) : '';
const savedCount = typeof w.savedWordList === 'function' ? w.savedWordList().length : 0;
const questionCount = typeof w.allQuestions === 'function' ? w.allQuestions().length : 0;
const phraseCount = typeof w.allPhrases === 'function' ? w.allPhrases().length : 0;
const partBars = computed(() => {
  if (typeof w.allQuestions !== 'function' || typeof w.barsHtml !== 'function') return '';
  const counts: Record<string, number> = {};
  w.allQuestions().forEach((q: any) => counts[q.part] = (counts[q.part] || 0) + 1);
  return w.barsHtml(Object.keys(counts).map(p => ({ label: 'Part ' + p, correct: counts[p], total: questionCount })));
});
const coreHtml = typeof w.coreDashboardHtml === 'function' ? w.coreDashboardHtml() : '';
const suggestion = computed(() => wrong.length >= 5
  ? { view: 'wrong', label: '先清錯題本', text: `錯題本有 ${wrong.length} 題待複習，先重練錯題最划算。` }
  : due.value > 0
    ? { view: 'vocab', label: '複習到期單字', text: `今日有 ${due.value} 個單字到期，先做一輪單字卡。` }
    : { view: 'test', label: '做一回模擬試題', text: '單字都複習完了，做一回模擬試題檢核。' });
function go(view: string) { if (typeof w.go === 'function') w.go(view); }
function openWordbook() { if (typeof w.openWordbook === 'function') w.openWordbook(); }
const entries = computed(() => [
  { view: 'test', big: questionCount + ' 題', title: '模擬試題', text: '計時作答、逐選項解說，作答中可選字查詞。' },
  { view: 'vocab', big: '核心單字卡', title: '單字卡', text: '商務主題翻卡 + 間隔複習。' },
  { view: 'phrases', big: phraseCount + ' 個', title: '固定片語', text: '必考片語，翻卡 + 間隔複習。' },
  { view: 'grammar', big: (D.grammar?.length ?? 0) + ' 單元', title: '核心文法', text: '講解加即時回饋小測。' },
  { view: 'roots', big: (D.roots?.length ?? 0) + ' 組', title: '字根心智圖', text: '字根、字首、字尾與例詞。' },
  { view: 'dictation', big: '聽寫', title: '聽寫模式', text: '聽例句打字，縮寫與數字寫法容錯。' },
  { view: 'shadowing', big: '跟讀', title: '跟讀練習', text: '錄音對照與語音辨識粗評。' },
  { view: 'game', big: '快答', title: '單字快答遊戲', text: '答對的詞退出題池。' },
  { view: 'fasttrack', big: '限時衝刺', title: '快速衝刺', text: '限時連答、即時解析與錯題收錄。' },
  { view: 'swiper', big: '滑動', title: '語法快手', text: '左右滑判斷文法正確與否。' },
  { view: 'guides', big: '攻略', title: 'Part 1–5、7 攻略', text: '聽力與閱讀解題步驟拆解。' },
  { view: 'wrong', big: wrong.length + ' 題', title: '錯題本', text: '自動收錄錯題，重練到掌握。' },
]);
</script>
<template>
  <div data-vue-page="home">
    <section class="home-hero"><div class="home-hero-left">
      <h1>上班族的英文自習室</h1>
      <p class="home-lead">不用想今天讀什麼。</p>
      <div class="btn-row"><button class="btn-primary" @click="go('plan')">📅 {{ plan ? '看今日計畫' : '建立我的計畫' }}</button>
      <button @click="go('guides')">🧭 練習攻略</button></div>
      <div class="home-steps">
        <div><b>1 選階段</b><span>自評或快篩分流</span></div>
        <div><b>2 做今日任務</b><span>依配比安排</span></div>
        <div><b>3 週檢核升階</b><span>看正確率升階</span></div>
      </div>
    </div></section>
    <div v-if="plan" class="card"><h2>📅 今日任務（階段 {{ plan.stage }}）</h2>
      <div v-html="todayHtml"></div>
      <div class="btn-row"><button @click="go('plan')">計畫與提醒設定</button></div></div>
    <div v-else class="card"><h2>📅 分階段學習計畫</h2>
      <p class="muted">300–500／500–700／700–900 三階段，含練習攻略與提醒。不承諾分數，先看誠實預期再決定。</p>
      <div class="btn-row"><button class="btn-primary" @click="go('plan')">看計畫與預期成果</button></div></div>
    <div class="card"><h2>建議今天先做</h2>
      <p class="muted">{{ suggestion.text }}</p>
      <div class="btn-row"><button class="btn-primary" @click="go(suggestion.view)">{{ suggestion.label }}</button>
      <button @click="openWordbook">生字本（{{ savedCount }} 詞）</button></div></div>
    <div class="stat-row">
      <div class="stat"><div class="num">{{ scores.length }}</div><div class="label">累計測驗回數</div></div>
      <div class="stat"><div class="num">{{ last ? Math.round(last.score / last.total * 100) + '%' : '—' }}</div><div class="label">最近正確率</div></div>
      <div class="stat"><div class="num">{{ wrong.length }}</div><div class="label">錯題本待複習</div></div>
      <div class="stat"><div class="num">{{ allWords.length ? Math.round(due / allWords.length * 100) : 0 }}%</div><div class="label">今日待複習比例</div></div>
    </div>
    <div class="card"><h2>開始練習</h2>
      <div class="grid">
        <button v-for="e in entries" :key="e.view" class="card entry" @click="go(e.view)">
          <div class="big">{{ e.big }}</div><h3>{{ e.title }}</h3><p class="muted">{{ e.text }}</p>
        </button>
      </div>
    </div>
    <div class="card"><h2>模擬試題題量分佈</h2>
      <div v-html="partBars"></div>
      <p class="muted small">縮編兩回＋片語專練共 {{ questionCount }} 題（正式測驗為 200 題/回）；聽力 Part 1–4 以語音朗讀，逐字稿交卷後顯示。</p>
    </div>
    <div v-html="coreHtml"></div>
  </div>
</template>

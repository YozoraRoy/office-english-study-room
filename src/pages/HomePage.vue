<script setup lang="ts">
import { computed } from 'vue';
import { ArrowRight, BookOpen, CalendarDays, Headphones, NotebookPen, Puzzle, Sparkles } from '@lucide/vue';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Progress } from '../components/ui/progress';
// 改版 D 首頁：置中 Hero＋數字證明＋六大功能卡＋深色 CTA（桌面為主、手機單欄）。
// 今日任務／建議／個人統計保留於功能卡之後；資料只讀既有 key（格式凍結）。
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
const duePct = computed(() => allWords.value.length ? Math.round(due.value / allWords.value.length * 100) : 0);
const suggestion = computed(() => wrong.length >= 5
  ? { view: 'wrong', label: '先清錯題本', text: `錯題本有 ${wrong.length} 題待複習，先重練錯題最划算。` }
  : due.value > 0
    ? { view: 'vocab', label: '複習到期單字', text: `今日有 ${due.value} 個單字到期，先做一輪單字卡。` }
    : { view: 'test', label: '做一回模擬試題', text: '單字都複習完了，做一回模擬試題檢核。' });
function go(view: string) { if (typeof w.go === 'function') w.go(view); }
function openWordbook() { if (typeof w.openWordbook === 'function') w.openWordbook(); }
function scrollFeatures() { document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }); }
const proof = computed(() => [
  { num: allWords.value.length, label: '核心單字' },
  { num: phraseCount, label: '固定片語' },
  { num: questionCount, label: '練習題' },
  { num: D.grammar?.length ?? 0, label: '文法單元' },
]);
const features = [
  { view: 'vocab', icon: Sparkles, tint: 'bg-blue-50 text-blue-600', title: '單字間隔複習',
    text: '依記憶曲線安排複習時間，快忘的詞自動排回來，附例句、發音與情境圖。', link: '開始複習' },
  { view: 'test', icon: NotebookPen, tint: 'bg-amber-50 text-amber-600', title: '模擬試題練習',
    text: '聽力與閱讀分 Part 練習，每題逐選項解析，答完立刻知道錯在哪。', link: '開始練習' },
  { view: 'wrong', icon: BookOpen, tint: 'bg-rose-50 text-rose-600', title: '錯題本與生字本',
    text: '答錯的題目、查過的單字自動收好，針對弱點反覆練，不再重蹈覆轍。', link: '查看錯題' },
  { view: 'dictation', icon: Headphones, tint: 'bg-emerald-50 text-emerald-600', title: '聽寫與跟讀',
    text: '聽一句、打一句、跟著唸，耳朵和嘴巴一起練，通勤戴耳機就能做。', link: '練聽力' },
  { view: 'guides', icon: Puzzle, tint: 'bg-violet-50 text-violet-600', title: '文法與解題攻略',
    text: '16 個文法單元配小測驗，各 Part 解題步驟拆給你看，不靠死背。', link: '看攻略' },
  { view: 'plan', icon: CalendarDays, tint: 'bg-orange-50 text-orange-600', title: '分階段學習計畫',
    text: '依目前程度分流，給你每日任務與週檢核，知道今天該做什麼。', link: '訂計畫' },
];
</script>
<template>
  <div data-vue-page="home" class="d-home">
    <section class="d-hero">
      <Badge variant="secondary" class="d-hero-badge">每天 15 分鐘 · 通勤也能學</Badge>
      <h1 class="d-hero-title">上班族的英文，<br>用<span class="text-blue-600">零碎時間</span>練起來</h1>
      <p class="d-hero-sub">單字、文法、聽力、模擬題都在同一個地方，<br class="d-br">照著今日任務一步一步完成就好。</p>
      <div class="d-hero-cta">
        <Button size="lg" class="d-cta-primary" @click="go('plan')">開始今日任務 <ArrowRight aria-hidden="true" /></Button>
        <Button size="lg" variant="outline" class="d-cta-secondary" @click="scrollFeatures">先看功能</Button>
      </div>
      <div class="d-proof">
        <div v-for="p in proof" :key="p.label" class="d-proof-item">
          <div class="d-proof-num">{{ p.num }}</div>
          <div class="d-proof-label">{{ p.label }}</div>
        </div>
      </div>
    </section>

    <section id="features" class="d-features">
      <h2 class="d-section-title">一站完成每天的練習</h2>
      <p class="d-section-sub">每個功能都附進度紀錄，學到哪、弱在哪，一目了然</p>
      <div class="d-feature-grid">
        <Card v-for="f in features" :key="f.view" class="d-feature-card">
          <div class="d-feature-icon" :class="f.tint"><component :is="f.icon" aria-hidden="true" /></div>
          <h3>{{ f.title }}</h3>
          <p>{{ f.text }}</p>
          <button type="button" class="d-feature-link" @click="go(f.view)">{{ f.link }} <ArrowRight aria-hidden="true" /></button>
        </Card>
      </div>
    </section>

    <section class="d-dashboard">
      <Card v-if="plan" class="d-dash-card">
        <h2>今日任務（階段 {{ plan.stage }}）</h2>
        <div v-html="todayHtml"></div>
        <div class="btn-row"><Button variant="outline" @click="go('plan')">計畫與提醒設定</Button></div>
      </Card>
      <Card v-else class="d-dash-card">
        <h2>分階段學習計畫</h2>
        <p class="muted">300–500／500–700／700–900 三階段，含練習攻略與提醒。不承諾分數，先看誠實預期再決定。</p>
        <div class="btn-row"><Button @click="go('plan')">看計畫與預期成果</Button></div>
      </Card>
      <Card class="d-dash-card">
        <h2>建議今天先做</h2>
        <p class="muted">{{ suggestion.text }}</p>
        <div class="d-due">
          <div class="d-due-row"><span>今日待複習比例</span><b>{{ duePct }}%</b></div>
          <Progress :model-value="duePct" aria-label="今日待複習比例" />
        </div>
        <div class="btn-row">
          <Button @click="go(suggestion.view)">{{ suggestion.label }}</Button>
          <Button variant="outline" @click="openWordbook">生字本（{{ savedCount }} 詞）</Button>
        </div>
      </Card>
    </section>

    <div class="stat-row">
      <div class="stat"><div class="num">{{ scores.length }}</div><div class="label">累計測驗回數</div></div>
      <div class="stat"><div class="num">{{ last ? Math.round(last.score / last.total * 100) + '%' : '—' }}</div><div class="label">最近正確率</div></div>
      <div class="stat"><div class="num">{{ wrong.length }}</div><div class="label">錯題本待複習</div></div>
      <div class="stat"><div class="num">{{ duePct }}%</div><div class="label">今日待複習比例</div></div>
    </div>

    <details class="d-more">
      <summary>題量分佈與核心詞庫覆蓋</summary>
      <div class="card"><h2>模擬試題題量分佈</h2>
        <div v-html="partBars"></div>
        <p class="muted small">縮編兩回＋片語專練共 {{ questionCount }} 題（正式測驗為 200 題/回）；聽力 Part 1–4 以語音朗讀，逐字稿交卷後顯示。</p>
      </div>
      <div v-html="coreHtml"></div>
    </details>

    <section class="d-bottom-cta">
      <h2>今天的 15 分鐘，現在開始</h2>
      <p>進度保存在你的瀏覽器，隨時回來接著練，<br class="d-br">也可以匯出備份，換裝置不遺失。</p>
      <Button size="lg" class="d-cta-primary" @click="go('plan')">開始今日任務 <ArrowRight aria-hidden="true" /></Button>
    </section>
  </div>
</template>

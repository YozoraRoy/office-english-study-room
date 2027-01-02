<script setup lang="ts">
import { computed } from 'vue';
import PageHead from '../components/PageHead.vue';
import { useProgressStore, type ScoreRecord } from '../stores/progress';
// 階段2 下一批：成績分析頁元件化。只讀既有 scores key（格式凍結），
// 圖表與弱點判定沿用舊 renderScores 口徑；bundle 失敗時 fallback 舊渲染。
const w = window as unknown as Record<string, any>;
const progress = useProgressStore();
progress.refreshScores();
const PART_NAMES: Record<string, string> = {
  1: 'Part 1 照片描述', 2: 'Part 2 應答問題', 3: 'Part 3 簡短對話',
  4: 'Part 4 簡短獨白', 5: 'Part 5 句子填空', 6: 'Part 6 段落填空', 7: 'Part 7 閱讀理解',
};
const MODE_LABELS: Record<string, string> = { full: '完整一回', part: '依 Part', random: '隨機 20 題', retry: '錯題重練', phrase: '片語專練' };
const scores = computed<ScoreRecord[]>(() => progress.scores);
const pcts = computed(() => scores.value.map(s => Math.round(s.score / s.total * 100)));
const W = 640, H = 200, pad = 34;
const x = (i: number) => pad + (scores.value.length === 1 ? (W - pad * 2) / 2 : i * (W - pad * 2) / (scores.value.length - 1));
const y = (p: number) => H - pad - p / 100 * (H - pad * 2);
const points = computed(() => pcts.value.map((p, i) => `${x(i)},${y(p)}`).join(' '));
const partRows = computed(() => {
  const last = scores.value[scores.value.length - 1];
  if (!last?.byPart) return [];
  return Object.keys(last.byPart).sort().map(p => ({
    part: p, label: 'Part ' + p, correct: last.byPart![p][0], total: last.byPart![p][1],
    weak: last.byPart![p][1] > 0 && last.byPart![p][0] / last.byPart![p][1] < 0.6,
  }));
});
const weakest = computed(() => partRows.value.filter(r => r.total > 0)
  .slice().sort((a, b) => a.correct / a.total - b.correct / b.total)[0]);
const rows = computed(() => scores.value.slice().reverse());
const fmt = (s: number) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const barPct = (r: { correct: number; total: number }) => r.total ? Math.round(r.correct / r.total * 100) : 0;
function goTest() { if (typeof w.go === 'function') w.go('test'); }
</script>
<template>
  <div data-vue-page="scores">
    <PageHead eyebrow="分析 · 成績" title="成績分析" sub="歷次正確率與各 Part 弱點一目了然，知道下一回先加強哪裡。" />
    <div class="card">
    <template v-if="!scores.length">
      <p class="muted">尚無紀錄。完成一回模擬試題後，這裡會顯示歷次成績與各 Part 弱點。</p>
      <div class="btn-row"><button class="btn-primary" @click="goTest">去做模擬試題</button></div>
    </template>
    <template v-else>
      <h3>歷次正確率</h3>
      <div class="chart-wrap">
        <svg :width="W" :height="H" role="img" aria-label="歷次正確率折線圖" style="max-width:100%">
          <line :x1="pad" :y1="y(0)" :x2="W - pad" :y2="y(0)" stroke="var(--border)" />
          <line :x1="pad" :y1="y(50)" :x2="W - pad" :y2="y(50)" stroke="var(--border)" stroke-dasharray="4 4" />
          <line :x1="pad" :y1="y(100)" :x2="W - pad" :y2="y(100)" stroke="var(--border)" stroke-dasharray="4 4" />
          <text x="4" :y="y(100) + 4" fill="var(--muted)" font-size="12">100%</text>
          <text x="10" :y="y(50) + 4" fill="var(--muted)" font-size="12">50%</text>
          <polyline v-if="scores.length > 1" :points="points" fill="none" stroke="var(--primary)" stroke-width="2.5" />
          <template v-for="(p, i) in pcts" :key="i">
            <circle :cx="x(i)" :cy="y(p)" r="4.5" fill="var(--primary)" />
            <text :x="x(i)" :y="y(p) - 10" text-anchor="middle" fill="var(--text)" font-size="12" font-weight="700">{{ p }}%</text>
          </template>
        </svg>
      </div>
      <template v-if="partRows.length">
        <h3 style="margin-top:18px">最近一回各 Part 正確率</h3>
        <div v-for="r in partRows" :key="r.part" class="bar-row">
          <span>{{ r.label }}</span>
          <div class="bar-track"><div class="bar-fill" :class="{ weak: r.weak }" :style="{ width: barPct(r) + '%' }"></div></div>
          <span class="bar-val">{{ r.correct }}/{{ r.total }} · {{ barPct(r) }}%</span>
        </div>
        <div v-if="weakest" class="explain"><b>弱點提醒：</b>{{ PART_NAMES[weakest.part] }} 目前正確率最低
          （{{ Math.round(weakest.correct / weakest.total * 100) }}%），建議先用「依 Part 練習」加強這一 Part，
          再回錯題本看逐選項說明。</div>
      </template>
      <h3 style="margin-top:18px">紀錄明細</h3>
      <div class="chart-wrap">
        <table>
          <tr><th>日期</th><th>模式</th><th>分數</th><th>正確率</th><th>用時</th></tr>
          <tr v-for="(s, i) in rows" :key="i">
            <td>{{ s.date }}</td><td>{{ MODE_LABELS[s.mode] || s.mode || '' }}</td>
            <td>{{ s.score }}/{{ s.total }}</td><td>{{ Math.round(s.score / s.total * 100) }}%</td>
            <td>{{ fmt(s.seconds || 0) }}</td>
          </tr>
        </table>
      </div>
    </template>
  </div>
  </div>
</template>

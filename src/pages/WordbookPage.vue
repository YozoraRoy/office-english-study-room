<script setup lang="ts">
import { computed, ref } from 'vue';
import PageHead from '../components/PageHead.vue';
import { Download, Layers, Upload, Volume2 } from '@lucide/vue';
// 階段2：生字本 Vue 元件化。清單由 Vue 管理（savedWords/srs key 格式凍結），
// SRS 引擎與匯出入沿用既有全域；bundle 失敗時 fallback 舊 renderWordbook。
const w = window as unknown as Record<string, any>;
interface SavedWord { word: string; pos?: string; zh: string; example?: string }
const saved = ref<SavedWord[]>(readSaved());
function readSaved(): SavedWord[] {
  return typeof w.savedWordList === 'function' ? w.savedWordList() : [];
}
const due = computed(() => {
  let s: Record<string, any> = {};
  try { s = JSON.parse(localStorage.getItem('srs') || '{}'); } catch { s = {}; }
  return saved.value.filter(x => {
    const st = typeof w.srsStateFor === 'function' ? w.srsStateFor(s, x.word) : s[x.word];
    return !st || st.due <= Date.now();
  }).length;
});
const posOf = (x: SavedWord) => x.pos || (typeof w.wordPos === 'function' ? w.wordPos(x) : '');
const exampleHtml = (x: SavedWord) => x.example && typeof w.sentenceAnswerHtml === 'function'
  ? w.sentenceAnswerHtml(x.example, '朗讀例句') : '';
function remove(i: number) {
  const list = readSaved(); list.splice(i, 1);
  if (typeof w.writeSavedWords === 'function' && !w.writeSavedWords(list)) {
    alert(typeof w.SAVE_FAIL_MSG === 'string' ? w.SAVE_FAIL_MSG : '儲存失敗，請先匯出備份。'); return;
  }
  saved.value = list;
}
function speak(word: string) { if (typeof w.speak === 'function') w.speak(word); }
function call(name: string) { if (typeof w[name] === 'function') w[name](); }
function onImport(ev: Event) {
  if (typeof w.importProgressFile === 'function') w.importProgressFile(ev.target);
}
</script>
<template>
  <div data-vue-page="wordbook">
    <PageHead eyebrow="複習 · 生字" :title="'生字本（' + saved.length + ' 詞）'" :sub="'你自己加入的詞組，間隔複習（SRS）反覆練；到期 ' + due + ' 詞。'" />
    <div class="card">
      <p class="muted small">生字保存在這台裝置這個網址的瀏覽器（localStorage）；換裝置、換網址或清瀏覽器資料不會自動同步，重要詞組請定期匯出備份。</p>
      <div class="btn-row">
        <button v-if="saved.length" class="btn-primary" @click="call('startWordbookSrs')">開始複習生字本</button>
        <button @click="call('exportWordbookAnki')"><Layers class="lucide-inline" aria-hidden="true" /> 匯出 Anki CSV（生字本）</button>
        <button @click="call('exportProgress')"><Download class="lucide-inline" aria-hidden="true" /> 匯出進度 JSON（含生字本）</button>
        <label class="btn-like"><Upload class="lucide-inline" aria-hidden="true" /> 匯入進度 JSON<input type="file" accept=".json,application/json" hidden @change="onImport"></label>
      </div><div id="srsArea"></div>
    </div>
    <div v-if="saved.length" class="card"><div class="chart-wrap"><table>
      <tr><th>單字</th><th>詞性 / 釋義</th><th>例句</th><th></th></tr>
      <tr v-for="(x, i) in saved" :key="x.word + i">
        <td><b>{{ x.word }}</b></td>
        <td><template v-if="posOf(x)">{{ posOf(x) }}<br></template>{{ x.zh }}</td>
        <td><div v-html="exampleHtml(x)"></div></td>
        <td><button class="speak-btn word-speak" title="單字發音" @click="speak(x.word)"><Volume2 class="lucide-inline" aria-hidden="true" /></button>
        <button class="speak-btn" @click="remove(i)">移除</button></td>
      </tr>
    </table></div></div>
    <div v-else class="card"><p class="muted">尚無生字。快速衝刺或模擬試題解答後點選項旁的「＋ 加入生字本」，或在單字卡反面的同義詞／反義詞旁點「＋」，就會收進來。</p></div>
  </div>
</template>

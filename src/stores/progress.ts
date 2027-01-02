import { defineStore } from 'pinia';
// 相容紅線：localStorage key 名稱與值格式凍結（21 key），Vue 層只讀寫既有 key。
function read<T>(key: string, fallback: T): T {
  try { const v = JSON.parse(localStorage.getItem(key) ?? 'null'); return v ?? fallback; }
  catch { return fallback; }
}
function write(key: string, value: unknown): boolean {
  try { const s = JSON.stringify(value); localStorage.setItem(key, s); return localStorage.getItem(key) === s; }
  catch { return false; }
}
export interface ScoreRecord {
  date: string; mode: string; score: number; total: number; seconds?: number;
  byPart?: Record<string, [number, number]>;
}
export const useProgressStore = defineStore('progress', {
  state: () => ({
    rootsSeen: read<Record<string, number>>('rootsSeen', {}),
    grammarProgress: read<Record<string, number>>('grammarProgress', {}),
    scores: read<ScoreRecord[]>('scores', []),
  }),
  actions: {
    refreshRootsSeen() { this.rootsSeen = read<Record<string, number>>('rootsSeen', {}); },
    markRootSeen(root: string) {
      this.refreshRootsSeen();
      this.rootsSeen = { ...this.rootsSeen, [root]: 1 };
      write('rootsSeen', this.rootsSeen);
    },
    refreshGrammar() { this.grammarProgress = read<Record<string, number>>('grammarProgress', {}); },
    markGrammarDone(gi: number, qi: number) {
      this.refreshGrammar();
      this.grammarProgress = { ...this.grammarProgress, [gi + '-' + qi]: 1 };
      write('grammarProgress', this.grammarProgress);
    },
    refreshScores() {
      const v = read<ScoreRecord[]>('scores', []);
      this.scores = Array.isArray(v) ? v : [];
    },
  },
});
export function filterRoots(roots: string[][], keyword: string, onlyCore: boolean,
  isCore: (word: string) => boolean): string[][] {
  const kw = keyword.toLowerCase();
  return roots.filter(r => (!kw || r.join(' ').toLowerCase().includes(kw)) &&
    (!onlyCore || String(r[2]).split(',').some(w => isCore(w.trim().toLowerCase()))));
}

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
export const useProgressStore = defineStore('progress', {
  state: () => ({ rootsSeen: read<Record<string, number>>('rootsSeen', {}) }),
  actions: {
    refreshRootsSeen() { this.rootsSeen = read<Record<string, number>>('rootsSeen', {}); },
    markRootSeen(root: string) {
      this.refreshRootsSeen();
      this.rootsSeen = { ...this.rootsSeen, [root]: 1 };
      write('rootsSeen', this.rootsSeen);
    },
  },
});
export function filterRoots(roots: string[][], keyword: string, onlyCore: boolean,
  isCore: (word: string) => boolean): string[][] {
  const kw = keyword.toLowerCase();
  return roots.filter(r => (!kw || r.join(' ').toLowerCase().includes(kw)) &&
    (!onlyCore || String(r[2]).split(',').some(w => isCore(w.trim().toLowerCase()))));
}

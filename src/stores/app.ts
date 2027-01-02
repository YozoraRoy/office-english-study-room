import { defineStore } from 'pinia';
// 改版 D 頂欄：功能 / 單字 / 練習 / 計畫。所有舊入口保留（功能、練習下拉涵蓋其餘頁面），
// id 與 data-view 保持相容，app.js 以 data-view 綁定與查重。
export interface NavItem { view: string; label: string }
export interface NavGroup { id: string; label: string; last?: boolean; direct?: boolean; items: NavItem[] }
export const NAV_GROUPS: NavGroup[] = [
  { id: 'navPanelFeatures', label: '功能', items: [
    { view: 'phrases', label: '固定片語' }, { view: 'grammar', label: '核心文法' },
    { view: 'roots', label: '字根' }, { view: 'guides', label: '攻略' },
    { view: 'wordbook', label: '生字本' }, { view: 'wrong', label: '錯題本' },
    { view: 'scores', label: '成績分析' }, { view: 'stats', label: '學習紀錄' } ] },
  { id: 'navVocab', label: '單字', direct: true, items: [{ view: 'vocab', label: '單字' }] },
  { id: 'navPanelPractice', label: '練習', items: [
    { view: 'test', label: '模擬試題' }, { view: 'dictation', label: '聽寫' },
    { view: 'shadowing', label: '跟讀' }, { view: 'fasttrack', label: '快速衝刺' },
    { view: 'swiper', label: '語法快手' }, { view: 'game', label: '小遊戲' } ] },
  { id: 'navPlan', label: '計畫', last: true, direct: true, items: [{ view: 'plan', label: '計畫' }] },
];
export const useAppStore = defineStore('app', {
  state: () => ({ navGroups: NAV_GROUPS }),
});

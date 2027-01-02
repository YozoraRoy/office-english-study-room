import { defineStore } from 'pinia';
// 階段3：六分類導覽集中管理（首頁/學習/練習/複習/分析/計畫），
// 取代多處動態追加；app.js 動態追加僅作 bundle 失敗時的 fallback，
// 且以 data-view 查重避免重複。id 與 data-view 保持相容。
export interface NavItem { view: string; label: string }
export interface NavGroup { id: string; label: string; last?: boolean; direct?: boolean; items: NavItem[] }
export const NAV_GROUPS: NavGroup[] = [
  { id: 'navHome', label: '首頁', direct: true, items: [{ view: 'home', label: '首頁' }] },
  { id: 'navPanelLearn', label: '學習', items: [
    { view: 'vocab', label: '單字卡' }, { view: 'phrases', label: '固定片語' },
    { view: 'grammar', label: '核心文法' }, { view: 'roots', label: '字根' },
    { view: 'guides', label: '攻略' } ] },
  { id: 'navPanelPractice', label: '練習', items: [
    { view: 'test', label: '模擬試題' }, { view: 'dictation', label: '聽寫' },
    { view: 'shadowing', label: '跟讀' }, { view: 'fasttrack', label: '快速衝刺' },
    { view: 'swiper', label: '語法快手' }, { view: 'game', label: '小遊戲' } ] },
  { id: 'navPanelReview', label: '複習', items: [
    { view: 'wordbook', label: '生字本' }, { view: 'wrong', label: '錯題本' } ] },
  { id: 'navPanelAnalysis', label: '分析', items: [
    { view: 'scores', label: '成績分析' }, { view: 'stats', label: '學習紀錄' } ] },
  { id: 'navPlan', label: '計畫', last: true, direct: true, items: [{ view: 'plan', label: '計畫' }] },
];
export const useAppStore = defineStore('app', {
  state: () => ({ navGroups: NAV_GROUPS }),
});

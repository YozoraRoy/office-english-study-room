import { defineStore } from 'pinia';
// 階段2：殼層導覽設定集中管理（取代 index.html 靜態 nav＋多處動態追加的起點）。
// 既有動態追加（聽寫/學習紀錄/跟讀/生字本入口）仍由 app.js 附加，id 與 data-view 不變。
export interface NavItem { view: string; label: string }
export interface NavGroup { id: string; label: string; last?: boolean; items: NavItem[] }
export const NAV_GROUPS: NavGroup[] = [
  { id: 'navPanelLearn', label: '學習', items: [
    { view: 'vocab', label: '單字卡' }, { view: 'phrases', label: '固定片語' },
    { view: 'grammar', label: '核心文法' }, { view: 'roots', label: '字根' },
    { view: 'guides', label: '攻略' } ] },
  { id: 'navPanelPractice', label: '練習', items: [
    { view: 'test', label: '模擬試題' }, { view: 'dictation', label: '聽寫' },
    { view: 'shadowing', label: '跟讀' }, { view: 'fasttrack', label: '快速衝刺' },
    { view: 'swiper', label: '語法快手' }, { view: 'game', label: '小遊戲' } ] },
  { id: 'navPanelRecords', label: '紀錄', last: true, items: [
    { view: 'wrong', label: '錯題本' }, { view: 'scores', label: '成績分析' },
    { view: 'stats', label: '學習紀錄' } ] },
];
export const useAppStore = defineStore('app', {
  state: () => ({ navGroups: NAV_GROUPS }),
});

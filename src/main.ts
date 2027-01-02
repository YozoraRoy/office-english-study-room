import { createApp, h, type App } from 'vue';
import { createPinia } from 'pinia';
import { RouterView } from 'vue-router';
import './assets/main.css';
import AppShell from './components/AppShell.vue';
import { createPageRouter } from './router';

// 階段2 Vue 骨架：殼層同步掛載（app.js 之後綁定 nav/theme/streak，id 不變），
// 攻略/字根/文法/成績四頁由 Vue 渲染，其餘頁面舊邏輯共存。
const pinia = createPinia();
const shellHost = document.getElementById('vue-shell');
if (shellHost) createApp(AppShell).use(pinia).mount(shellHost);

let pageApp: App | null = null;
async function renderVuePage(path: '/guides' | '/roots' | '/grammar' | '/scores' | '/vocab' | '/phrases' | '/wrong' | '/wordbook' | '/plan' | '/test' | '/dictation' | '/shadowing' | '/game' | '/fasttrack' | '/swiper' | '/stats' | '/home') {
  const main = document.getElementById('main');
  if (!main) return;
  if (pageApp) { pageApp.unmount(); pageApp = null; }
  main.innerHTML = '<div id="vue-page"></div>';
  const router = createPageRouter();
  pageApp = createApp({ render: () => h(RouterView) });
  pageApp.use(pinia).use(router);
  pageApp.mount('#vue-page');
  await router.push(path);
}
(window as unknown as Record<string, unknown>).__vuePages = {
  renderGuides: () => { void renderVuePage('/guides'); },
  renderRoots: () => { void renderVuePage('/roots'); },
  renderGrammar: () => { void renderVuePage('/grammar'); },
  renderScores: () => { void renderVuePage('/scores'); },
  renderVocab: () => { void renderVuePage('/vocab'); },
  renderPhrases: () => { void renderVuePage('/phrases'); },
  renderWrong: () => { void renderVuePage('/wrong'); },
  renderWordbook: () => { void renderVuePage('/wordbook'); },
  renderPlan: () => { void renderVuePage('/plan'); },
  renderTest: () => { void renderVuePage('/test'); },
  renderDictation: () => { void renderVuePage('/dictation'); },
  renderShadowing: () => { void renderVuePage('/shadowing'); },
  renderGame: () => { void renderVuePage('/game'); },
  renderFastTrack: () => { void renderVuePage('/fasttrack'); },
  renderSwiper: () => { void renderVuePage('/swiper'); },
  renderStats: () => { void renderVuePage('/stats'); },
  renderHome: () => { void renderVuePage('/home'); },
};

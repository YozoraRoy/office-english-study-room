import { createMemoryHistory, createRouter } from 'vue-router';
import GuidesPage from './pages/GuidesPage.vue';
import RootsPage from './pages/RootsPage.vue';
import GrammarPage from './pages/GrammarPage.vue';
import ScoresPage from './pages/ScoresPage.vue';
import VocabPage from './pages/VocabPage.vue';
import PhrasesPage from './pages/PhrasesPage.vue';
import WrongPage from './pages/WrongPage.vue';
import WordbookPage from './pages/WordbookPage.vue';
import PlanPage from './pages/PlanPage.vue';
import TestPage from './pages/TestPage.vue';
import DictationPage from './pages/DictationPage.vue';
import ShadowingPage from './pages/ShadowingPage.vue';
import GamePage from './pages/GamePage.vue';
import FastTrackPage from './pages/FastTrackPage.vue';
import SwiperPage from './pages/SwiperPage.vue';
import StatsPage from './pages/StatsPage.vue';
import HomePage from './pages/HomePage.vue';
// 階段2：Vue Router 先用 memory history 與舊 hash 路由共存，避免搶 #vocab 等既有書籤；
// 全頁元件化後再評估切 hash history。
export function createPageRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/guides', component: GuidesPage },
      { path: '/roots', component: RootsPage },
      { path: '/grammar', component: GrammarPage },
      { path: '/scores', component: ScoresPage },
      { path: '/vocab', component: VocabPage },
      { path: '/phrases', component: PhrasesPage },
      { path: '/wrong', component: WrongPage },
      { path: '/wordbook', component: WordbookPage },
      { path: '/plan', component: PlanPage },
      { path: '/test', component: TestPage },
      { path: '/dictation', component: DictationPage },
      { path: '/shadowing', component: ShadowingPage },
      { path: '/game', component: GamePage },
      { path: '/fasttrack', component: FastTrackPage },
      { path: '/swiper', component: SwiperPage },
      { path: '/stats', component: StatsPage },
      { path: '/home', component: HomePage },
    ],
  });
}

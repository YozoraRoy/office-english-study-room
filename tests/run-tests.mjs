// 驗收 test：每次改程式先跑 `node tests/run-tests.mjs`，全過才 PR/部署。
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appDir = existsSync(join(root, 'app.js')) ? root : join(root, 'app');
const read = f => readFileSync(join(appDir, f), 'utf8');
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.error('FAIL', name)); };

// 1 語法
for (const f of ['app.js', 'data.js', 'app-data.js', 'logic.js']) {
  try { execFileSync(process.execPath, ['--check', join(appDir, f)]); ok('syntax ' + f, true); }
  catch { ok('syntax ' + f, false); }
}
const app = read('app.js') + read('logic.js'), css = read('style.css'), idx = read('index.html'), data = read('data.js');
// 2 版本對齊：APP_VERSION / 頁尾 / cache query 一致
const ver = (app.match(/APP_VERSION = 'v([\d.]+-\d+)'/) || [])[1];
ok('version exists', !!ver);
ok('footer version', idx.includes('版本 v' + ver));
const q = ver.replace(/\./g, '').replace(/-(\d+)$/, '-$1');
ok('cache query', idx.includes('app.js?v=' + q) && idx.includes('style.css?v=' + q));
// 3 首頁版面守衛（跑版回歸）：任務列不得用固定 basis 擠壓換行、hero 兩欄等寬
ok('plan-tasks label flexible', /\.plan-tasks label\{flex:1 1 0;min-width:0/.test(css));
ok('plan-tasks nowrap desktop', /\.plan-tasks li\{[^}]*flex-wrap:nowrap/.test(css));
ok('home dedup', app.includes('id="homeToday"') && !app.includes('home-expect') && !app.includes('homeStrip') && idx.includes('vue-shell') && read('src/components/AppShell.vue').includes('streakPill'));
ok('home steps short text', !app.includes('看正確率，不看日曆'));
// 4 內容守衛
ok('no star placeholder', !app.includes('⭐'));
ok('wordbook route', app.includes('wordbook'));
ok('plan route', app.includes("go('plan')") || app.includes('planTasks'));
ok('data nonempty', data.length > 100000);
ok('favicon', existsSync(join(appDir, 'favicon.svg')));
ok('custom domain canonical', idx.includes('rel="canonical" href="https://eng.vestential.com/"') && idx.includes('property="og:url" content="https://eng.vestential.com/"'));
// 5 階段0：交易式匯入（驗證 version/data 型別、寫前快照、失敗還原）＋登入未開放提示
ok('login not-open label', read('src/components/AppShell.vue').includes('登入（尚未開放）'));
{
  const grab = name => {
    const m = app.match(new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}'));
    return m ? m[0] : '';
  };
  const keysSrc = (app.match(/const PROGRESS_KEYS = \[[^\]]*\];/) || [''])[0];
  let validate, apply;
  try {
    ({ validate, apply } = new Function(keysSrc + grab('validateProgressPayload') + grab('applyProgressImport') +
      ';return { validate: validateProgressPayload, apply: applyProgressImport };')());
  } catch { validate = apply = null; }
  ok('import helpers exist', typeof validate === 'function' && typeof apply === 'function');
  if (validate && apply) {
    const good = { app: 'office-english-study-room', version: 1, data: { srs: {} } };
    ok('validate accepts v1', validate(good) === true);
    ok('validate rejects wrong version', validate({ ...good, version: 2 }) === false);
    ok('validate rejects array data', validate({ ...good, data: [] }) === false);
    ok('validate rejects array payload', validate([]) === false);
    const mk = failAt => {
      const m = new Map([['srs', 'old'], ['scores', 'keep']]); let n = 0;
      return { m, getItem: k => m.has(k) ? m.get(k) : null, removeItem: k => m.delete(k),
        setItem: (k, v) => { if (++n === failAt) throw new Error('quota'); m.set(k, v); } };
    };
    const s1 = mk(-1);
    ok('apply success replaces', apply(s1, [['srs', 'new']]) === true && s1.m.get('srs') === 'new' && !s1.m.has('scores'));
    const s2 = mk(2); // 第2次寫入失敗（匯入寫入中途）
    ok('apply failure restores snapshot', apply(s2, [['srs', 'new'], ['wrong', 'x']]) === false &&
      s2.m.get('srs') === 'old' && s2.m.get('scores') === 'keep' && !s2.m.has('wrong'));
  }
}
// 6 階段2：Vue 骨架（殼層＋攻略/字根、bundle 先於 app.js、fallback 保留）
ok('vue bundle committed', existsSync(join(appDir, 'vue-app.js')) && read('vue-app.js').includes('data-vue-shell'));
ok('vue script order', idx.indexOf('vue-app.js') > -1 && idx.indexOf('vue-app.js') < idx.indexOf('app.js'));
ok('vue pages wired with fallback', app.includes('window.__vuePages') && app.includes('function renderGuides()') && app.includes('function renderRoots()'));
ok('vue pages exist', existsSync(join(appDir,'src/pages/GuidesPage.vue')) && existsSync(join(appDir,'src/pages/RootsPage.vue')));
ok('vue grammar/scores wired with fallback', app.includes('renderGrammar') && app.includes('renderScores') && app.includes('function renderGrammar()') && app.includes('function renderScores()'));
ok('vue grammar/scores pages exist', existsSync(join(appDir,'src/pages/GrammarPage.vue')) && existsSync(join(appDir,'src/pages/ScoresPage.vue')));
ok('vue vocab/phrases wired with fallback', app.includes('renderVocab') && app.includes('function renderVocab()') && app.includes('function renderPhrases()'));
ok('vue vocab/phrases pages exist', existsSync(join(appDir,'src/pages/VocabPage.vue')) && existsSync(join(appDir,'src/pages/PhrasesPage.vue')));
ok('vue wrong/wordbook/plan pages exist', existsSync(join(appDir,'src/pages/WrongPage.vue')) && existsSync(join(appDir,'src/pages/WordbookPage.vue')) && existsSync(join(appDir,'src/pages/PlanPage.vue')));
ok('vue wrong/wordbook/plan wired with fallback', app.includes('renderWrong') && app.includes('function renderWrong()') && app.includes('function renderWordbook()') && app.includes('function renderPlan(host)'));
ok('vue engine pages exist', ['Test','Dictation','Shadowing','Game','FastTrack','Swiper','Stats'].every(n => existsSync(join(appDir,'src/pages/'+n+'Page.vue'))));
ok('vue engine pages wired with fallback', app.includes('function renderTestSetup(host)') && app.includes('function renderDictation(host)') && app.includes('function renderShadowing(host)'));
ok('stage3 dashboard/nav/seo', existsSync(join(appDir,'src/pages/HomePage.vue')) && idx.includes('name="description"'));
ok('scene scan fix adapt/cancel/laptop', app.includes('remoteWork:adapt') && app.includes('cancelX:cancel') && app.includes('laptop:laptop') && app.includes('remoteWork:['));

// 7 改版 D：Tailwind v4 + shadcn-vue + Lucide、白底藍主色、淺色預設、相容紅線
{
  const pkg = JSON.parse(read('package.json'));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  ok('tailwind v4 deps', /^\^4\./.test(deps.tailwindcss || '') && !!deps['@tailwindcss/vite'] && !!deps['@lucide/vue']);
  ok('shadcn-vue ui source in repo', ['button','card','badge','progress'].every(n =>
    existsSync(join(appDir,'src/components/ui/'+n+'/'+n[0].toUpperCase()+n.slice(1)+'.vue'))));
  ok('tailwind css linked before legacy', idx.indexOf('tailwind.css') > -1 && idx.indexOf('tailwind.css') < idx.indexOf('style.css'));
  const home = read('src/pages/HomePage.vue'), shell = read('src/components/AppShell.vue');
  ok('D hero copy', home.includes('每天 15 分鐘') && home.includes('零碎時間') && home.includes('開始今日任務') && home.includes('先看功能'));
  ok('D six feature cards', ['單字間隔複習','模擬試題練習','錯題本與生字本','聽寫與跟讀','文法與解題攻略','分階段學習計畫','一站完成每天的練習','今天的 15 分鐘，現在開始'].every(t => home.includes(t)));
  ok('D top nav', ['功能','單字','練習','計畫'].every(t => read('src/stores/app.ts').includes(t)) && shell.includes('開始學習') && shell.includes('@lucide/vue'));
  ok('D light default', app.includes("saved || 'light'") && !app.includes("prefers-color-scheme: dark"));
  ok('D blue primary white bg', css.includes('--primary:#2563eb') && /--bg:#ffffff|--bg:#fbfcfe/.test(css));
  const keys = (read('logic.js').match(/const PROGRESS_KEYS = \[([^\]]*)\]/) || [])[1].split(',').length;
  ok('progress keys still 21', keys === 21);
  ok('no emoji in shell/home', !/[\u{1F000}-\u{1FAFF}]/u.test(shell + home));
}
// 8 #16 功能頁 D 版統一：頁首系統、主題卡圖示磚、舊漸層小圖移除
{
  ok('page head component', existsSync(join(appDir,'src/components/PageHead.vue')));
  for (const n of ['Vocab','Phrases','Guides','Roots','Grammar','Scores','Wrong','Wordbook','Plan'])
    ok('D page head ' + n, read('src/pages/'+n+'Page.vue').includes('PageHead'));
  ok('legacy page heads', (app.match(/pageHeadHtml\('/g) || []).length >= 18);
  ok('theme icon tile', app.includes('themeIconHtml') && app.includes('d-icon-tile') && read('src/pages/VocabPage.vue').includes('d-theme-card'));
  ok('no garish theme gradient', !app.includes('#f15bb5') && !app.includes('theme-art-banner'));
  ok('D page css', css.includes('.d-page-head') && css.includes('.d-panel') && css.includes('grid-template-columns:repeat(3,1fr)'));
}
// 9 #plan 引導流程：設定卡在前、開始後帶到今日任務、非學習日有下一步
ok('plan setup before expected', app.indexOf('三步建立你的計畫') > -1 && app.indexOf('三步建立你的計畫') < app.lastIndexOf('planExpectedHtml()'));
ok('plan agree guides to today', app.includes('計畫已建立') && app.includes('focusPlanToday') && app.includes('id="planTodayCard"'));
ok('plan non-learning-day next step', app.includes('現在開始第一個任務') && app.includes('addTodayToPlanDays') && app.includes('planNextLearningDay'));
ok('plan screening result preserved', app.includes('下一步：確認每日時間與學習日'));
ok('plan overdue only if existed', app.includes('plan.startDate <= k'));
// 10 新版更新提示
ok('version.json matches APP_VERSION', existsSync(join(appDir,'version.json')) && JSON.parse(read('version.json')).version === 'v' + ver);
ok('update prompt check', app.includes('setupUpdatePrompt') && app.includes("fetch('version.json?t='") && app.includes("cache: 'no-store'") && app.includes('有新版，點此更新'));
ok('update prompt triggers', app.includes('visibilitychange') && app.includes("window.addEventListener('focus', checkForUpdate)"));
ok('update prompt css', css.includes('.update-prompt'));
console.log(`tests: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);

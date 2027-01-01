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
for (const f of ['app.js', 'data.js']) {
  try { execFileSync(process.execPath, ['--check', join(appDir, f)]); ok('syntax ' + f, true); }
  catch { ok('syntax ' + f, false); }
}
const app = read('app.js'), css = read('style.css'), idx = read('index.html'), data = read('data.js');
// 2 版本對齊：APP_VERSION / 頁尾 / cache query 一致
const ver = (app.match(/APP_VERSION = 'v([\d.]+-\d+)'/) || [])[1];
ok('version exists', !!ver);
ok('footer version', idx.includes('版本 v' + ver));
const q = ver.replace(/\./g, '').replace(/-(\d+)$/, '-$1');
ok('cache query', idx.includes('app.js?v=' + q) && idx.includes('style.css?v=' + q));
// 3 首頁版面守衛（跑版回歸）：任務列不得用固定 basis 擠壓換行、hero 兩欄等寬
ok('plan-tasks label flexible', /\.plan-tasks label\{flex:1 1 0;min-width:0/.test(css));
ok('plan-tasks nowrap desktop', /\.plan-tasks li\{[^}]*flex-wrap:nowrap/.test(css));
ok('home dedup', css.includes('.home-hero-left{display:flex;flex-direction:column;align-items:center;text-align:center') && app.includes('id="homeToday"') && !app.includes('home-expect') && !app.includes('homeStrip') && idx.includes('streakPill') && idx.includes('login-btn'));
ok('home steps short text', app.includes('自評或快篩分流') && !app.includes('看正確率，不看日曆'));
// 4 內容守衛
ok('no star placeholder', !app.includes('⭐'));
ok('wordbook route', app.includes('wordbook'));
ok('plan route', app.includes("go('plan')") || app.includes('planTasks'));
ok('data nonempty', data.length > 100000);
ok('favicon', existsSync(join(appDir, 'favicon.svg')));
ok('custom domain canonical', idx.includes('rel="canonical" href="https://eng.vestential.com/"') && idx.includes('property="og:url" content="https://eng.vestential.com/"'));
console.log(`tests: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);

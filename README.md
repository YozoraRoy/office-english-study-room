# 上班族英文自習室

給上班族的職場英文自學練習站：核心單字庫（單字卡＋間隔重複）、固定片語、核心文法、字根、模擬試題、快速衝刺小遊戲與錯題本。所有題目、例句與解析皆為原創。

## 使用方式

直接開啟 GitHub Pages 網址即可使用，無需安裝、無需註冊。學習進度保存在本機瀏覽器（localStorage），換裝置不會同步。聽力題使用瀏覽器語音朗讀，建議使用 Chrome / Edge。

也可以把整個資料夾下載後，用瀏覽器開啟 `index.html` 離線使用。

## 內容

- 核心單字庫：依職場主題分類，附原創例句、圖示與五級複習排程（重來／困難／良好／簡單／跳過）
- 固定片語與 Part 5 形式練習
- 核心文法：單元講解＋小測驗
- 字根心智圖、語法快手、快速衝刺
- 縮編模擬試題、錯題本與成績分析
- 聽寫、跟讀錄音對照（錄音只存記憶體、不上傳）、語音辨識粗評（瀏覽器服務，非精準發音評分，建議 Chrome / Edge）
- 匯入自有句子（工作郵件、會議用語）進入跟讀與聽寫題池；學習紀錄、進度匯出／匯入與 Anki CSV
- 生字本獨立頁（`#wordbook` 可直達）：解答後每個選項都有發音、詞性與繁中釋義，可加入生字本反覆複習（錯誤形式干擾項會標示、不提供加入）
- 單字卡正面例句發音；反面常見同義詞／反義詞（原創整理）與用法解析，同反義詞可發音並加入生字本

## 授權

雙軌授權：

- 程式碼（`index.html`、`app.js`、`style.css`）：MIT License，見 `LICENSE`
- 題庫與學習內容（`data.js` 內的單字、例句、題目與解析）：Creative Commons 姓名標示—非商業性—相同方式分享 4.0 國際（CC BY-NC-SA 4.0），見 `LICENSE-CONTENT.md`

## 商標聲明

TOEIC 為 ETS（Educational Testing Service）註冊商標。本站為獨立原創練習工具，與 ETS 及任何第三方平台無關聯、未經其背書；站內題目、例句與解析皆為原創，非官方試題，也不代表任何官方測驗內容。
## 驗收流程

每次改程式先跑 `node tests/run-tests.mjs`，全數通過才開 PR／部署；GitHub Actions（`.github/workflows/test.yml`）會在 push 與 PR 自動跑同一套 test。

## 開發（階段2 Vue 骨架）

殼層（`src/components/AppShell.vue`）與攻略／字根兩頁（`src/pages/`）已 Vue 3 + Pinia + Vue Router 元件化，其餘頁面與舊邏輯共存；`localStorage` 21 個 key 名稱與格式凍結。改 `src/` 後須 `npm run build` 重新產生 root 的 `vue-app.js`（GitHub Pages 服務 branch root）並一併提交。驗收：`node tests/run-tests.mjs`、`npm run typecheck`、`npm run test:unit`、`npm run build`、`npm run test:e2e`（六尺寸）。

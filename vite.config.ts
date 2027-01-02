import { defineConfig } from 'vite';
import { copyFileSync, mkdirSync } from 'node:fs';
// 階段1：Vite 建置驗證，外觀零變更。既有 classic scripts 原樣複製到 dist，
// 部署仍走 GitHub Pages branch root，待階段2 元件化再切換部署來源。
const files = ['index.html','style.css','data.js','app-data.js','logic.js','app.js','favicon.svg','CNAME'];
export default defineConfig({ publicDir: false, build: { outDir: 'dist', emptyOutDir: true, rollupOptions: { input: 'src/entry.ts' } },
  plugins: [{ name: 'copy-static', closeBundle() { mkdirSync('dist', { recursive: true }); for (const f of files) copyFileSync(f, 'dist/' + f); } }] });

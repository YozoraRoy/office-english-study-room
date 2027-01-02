import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { copyFileSync, mkdirSync } from 'node:fs';
// 階段2：Vue 骨架以 IIFE bundle（vue-app.js）與既有 classic scripts 共存，
// GitHub Pages 仍服務 branch root，故 build 後把 bundle 同步回 root 提交；
// dist 供 preview/E2E 驗證同一份檔案。
const files = ['index.html','style.css','data.js','app-data.js','logic.js','app.js','favicon.svg','CNAME','version.json'];
export default defineConfig({
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [vue(), tailwindcss(), { name: 'copy-static', closeBundle() {
    mkdirSync('dist', { recursive: true });
    for (const f of files) copyFileSync(f, 'dist/' + f);
    copyFileSync('dist/vue-app.js', 'vue-app.js');
    copyFileSync('dist/tailwind.css', 'tailwind.css');
  } }],
  publicDir: false,
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { outDir: 'dist', emptyOutDir: true,
    lib: { entry: 'src/main.ts', name: 'StudyVue', formats: ['iife'], fileName: () => 'vue-app.js', cssFileName: 'tailwind' } },
});

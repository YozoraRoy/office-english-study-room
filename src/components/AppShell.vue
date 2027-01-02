<script setup lang="ts">
import { useAppStore } from '../stores/app';
const app = useAppStore();
</script>
<template>
  <header class="topbar" data-vue-shell="1">
    <div class="topbar-inner">
      <a class="brand" href="#home" aria-label="回首頁">
        <div class="brand-mark" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs><linearGradient id="brandBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0891b2"/><stop offset="1" stop-color="#0d9488"/></linearGradient></defs><rect width="100" height="100" rx="24" fill="url(#brandBg)"/><path d="M38 14 L50 34 L62 14" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="35" r="5" fill="#f59e0b"/><rect x="26" y="38" width="48" height="48" rx="7" fill="#fff"/><text x="50" y="62" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="21" font-weight="700" fill="#172b63">Aa</text><rect x="36" y="70" width="28" height="5" rx="2.5" fill="#94c5ff"/><rect x="42" y="78" width="16" height="4" rx="2" fill="#cbe1f5"/></svg></div>
        <div>
          <div class="brand-name"><span class="brand-accent">上班族</span>英文自習室</div>
          <div class="brand-sub">職場英文原創練習 · 非官方試題</div>
        </div>
      </a>
      <div class="topbar-right"><span id="streakPill" class="streak-pill" title="">🔥 連續 0 天</span><button type="button" class="login-btn" disabled title="登入功能尚未開放，進度保存在本機瀏覽器">登入（尚未開放）</button><button id="themeBtn" class="theme-btn" type="button" aria-label="切換淺色或深色模式">🌙</button></div>
    </div>
    <nav class="nav" id="nav" aria-label="主要導覽">
      <template v-for="g in app.navGroups" :key="g.id">
        <button v-if="g.direct" type="button" :data-view="g.items[0].view">{{ g.label }}</button>
        <div v-else class="nav-group" :class="{ 'nav-group-last': g.last }">
          <button type="button" class="nav-group-btn" aria-expanded="false" :aria-controls="g.id">{{ g.label }} <span aria-hidden="true">▾</span></button>
          <div class="nav-panel" :id="g.id" hidden>
            <button v-for="i in g.items" :key="i.view" type="button" :data-view="i.view">{{ i.label }}</button>
          </div>
        </div>
      </template>
    </nav>
  </header>
</template>

<script setup lang="ts">
import { ChevronDown, Flame, Moon, Sun } from '@lucide/vue';
import { useAppStore } from '../stores/app';
import { Button } from './ui/button';
const app = useAppStore();
</script>
<template>
  <header class="topbar" data-vue-shell="1">
    <div class="topbar-inner">
      <a class="brand" href="#home" aria-label="回首頁">
        <span class="brand-mark" aria-hidden="true">Aa</span>
        <span class="brand-name">上班族<span class="brand-accent">英文自習室</span></span>
      </a>
      <nav class="nav" id="nav" aria-label="主要導覽">
        <template v-for="g in app.navGroups" :key="g.id">
          <button v-if="g.direct" type="button" :data-view="g.items[0].view">{{ g.label }}</button>
          <div v-else class="nav-group" :class="{ 'nav-group-last': g.last }">
            <button type="button" class="nav-group-btn" aria-expanded="false" :aria-controls="g.id">{{ g.label }} <ChevronDown class="nav-chevron" aria-hidden="true" /></button>
            <div class="nav-panel" :id="g.id" hidden>
              <button v-for="i in g.items" :key="i.view" type="button" :data-view="i.view">{{ i.label }}</button>
            </div>
          </div>
        </template>
      </nav>
      <div class="topbar-right">
        <span class="streak-pill" title="連續學習天數"><Flame class="streak-icon" aria-hidden="true" /><span id="streakPill">連續 0 天</span></span>
        <button type="button" class="login-btn" disabled title="登入功能尚未開放，進度保存在本機瀏覽器">登入（尚未開放）</button>
        <button id="themeBtn" class="theme-btn" type="button" aria-label="切換淺色或深色模式">
          <Moon class="theme-icon-moon" aria-hidden="true" /><Sun class="theme-icon-sun" aria-hidden="true" />
        </button>
        <Button as="a" href="#plan" class="start-btn rounded-full font-bold">開始學習</Button>
      </div>
    </div>
  </header>
</template>

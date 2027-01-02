import { test, expect } from '@playwright/test';
for (const w of [360,390,430,768,1366,1920]) {
  test(`home renders without horizontal scroll at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/');
    await expect(page.locator('.brand-name')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
test('vocab route opens', async ({ page }) => { await page.goto('/#vocab'); await expect(page.locator('#main')).not.toBeEmpty(); });

test('vue shell nav present', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-vue-shell]')).toBeVisible();
  await expect(page.locator('#nav button[data-view="guides"]')).toHaveCount(1);
  await expect(page.locator('#nav button[data-view="dictation"]')).toHaveCount(1);
});
for (const w of [360,390,430,768,1366,1920]) {
  test(`vue guides no horizontal scroll at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/#guides');
    await expect(page.locator('[data-vue-page="guides"]')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
test('vue roots search and seen persistence', async ({ page }) => {
  await page.goto('/#roots');
  await expect(page.locator('[data-vue-page="roots"]')).toBeVisible();
  const first = page.locator('.root-card').first();
  const root = (await first.locator('.root-word').innerText()).trim().split(' ')[0];
  await first.click();
  await expect(first).toHaveClass(/open/);
  const seen = await page.evaluate(() => JSON.parse(localStorage.getItem('rootsSeen') || '{}'));
  expect(seen[root]).toBe(1);
  await page.fill('#rootSearch', 'zzzz-no-match');
  await expect(page.locator('.root-card')).toHaveCount(0);
});
test('legacy page still renders after vue page', async ({ page }) => {
  await page.goto('/#guides');
  await expect(page.locator('[data-vue-page="guides"]')).toBeVisible();
  await page.goto('/#vocab');
  await expect(page.locator('#main')).not.toBeEmpty();
  await page.goto('/#roots');
  await expect(page.locator('[data-vue-page="roots"]')).toBeVisible();
});

test('vue grammar quiz persists progress', async ({ page }) => {
  await page.goto('/#grammar');
  await expect(page.locator('[data-vue-page="grammar"]')).toBeVisible();
  const unit = page.locator('[data-vue-page="grammar"] details').first();
  if (!(await unit.evaluate(el => (el as HTMLDetailsElement).open))) await unit.locator('summary').click();
  const opts = unit.locator('#g0q0 .opt');
  await expect(opts.first()).toBeVisible();
  // 逐一點到答對為止（正確選項會標 correct 且寫入 grammarProgress）
  for (let i = 0; i < await opts.count(); i++) {
    await opts.nth(i).click();
    const gp = await page.evaluate(() => JSON.parse(localStorage.getItem('grammarProgress') || '{}'));
    if (gp['0-0'] === 1) break;
  }
  const gp = await page.evaluate(() => JSON.parse(localStorage.getItem('grammarProgress') || '{}'));
  expect(gp['0-0']).toBe(1);
  await expect(unit.locator('#g0q0fb')).toContainText('正確');
});
for (const w of [360,390,430,768,1366,1920]) {
  test(`vue grammar/scores no horizontal scroll at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/#grammar');
    await expect(page.locator('[data-vue-page="grammar"]')).toBeVisible();
    let overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.goto('/#scores');
    await expect(page.locator('[data-vue-page="scores"]')).toBeVisible();
    overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
test('vue scores renders seeded records and weakness', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('scores', JSON.stringify([
    { date: '2027-01-01', mode: 'full', score: 10, total: 20, seconds: 600, byPart: { 5: [2, 10], 7: [8, 10] } },
    { date: '2027-01-02', mode: 'part', score: 15, total: 20, seconds: 300, byPart: { 5: [5, 10], 7: [10, 10] } },
  ])));
  await page.goto('/#scores');
  await expect(page.locator('[data-vue-page="scores"]')).toBeVisible();
  await expect(page.locator('[data-vue-page="scores"]')).toContainText('弱點提醒');
  await expect(page.locator('[data-vue-page="scores"]')).toContainText('15/20');
  await expect(page.locator('[data-vue-page="scores"] table')).toContainText('完整一回');
});

test('vue vocab/phrases pages and srs start', async ({ page }) => {
  await page.goto('/#vocab');
  await expect(page.locator('[data-vue-page="vocab"]')).toBeVisible();
  await page.getByRole('button',{name:'開始複習（一輪 20 張）'}).click();
  await expect(page.locator('#srsArea')).not.toBeEmpty();
  await page.goto('/#phrases');
  await expect(page.locator('[data-vue-page="phrases"]')).toBeVisible();
  await page.getByRole('button',{name:/開始複習（今日到期/}).click();
  await expect(page.locator('#srsArea')).not.toBeEmpty();
});

test('vue wrong/wordbook/plan pages', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('wrong', JSON.stringify([{ part: 5, date: '2027-01-02', question: 'She ___ to work by bus.', options: ['go', 'goes', 'going', 'gone'], answer: 1, your: 0, explanation: '主詞第三人稱單數用 goes。' }]));
    localStorage.setItem('savedWords', JSON.stringify([{ word: 'adapt', zh: '適應', example: 'New employees adapt quickly.' }]));
  });
  await page.goto('/#wrong');
  await expect(page.locator('[data-vue-page="wrong"]')).toContainText('錯題本（1 題）');
  await page.getByRole('button', { name: /已掌握/ }).click();
  await expect(page.locator('[data-vue-page="wrong"]')).toContainText('錯題本（0 題）');
  await page.goto('/#wordbook');
  await expect(page.locator('[data-vue-page="wordbook"]')).toContainText('adapt');
  await page.goto('/#plan');
  await expect(page.locator('[data-vue-page="plan"]')).toContainText('選擇你的階段');
});

test('vue test/dictation/shadowing/game/fasttrack/swiper/stats pages', async ({ page }) => {
  for (const [hash, text] of [['test','模擬試題'],['dictation','聽寫模式'],['shadowing','跟讀練習'],['game','單字快答遊戲'],['fasttrack','快速衝刺'],['swiper','語法快手'],['stats','連續學習天數']] as const) {
    await page.goto('/#' + hash);
    await expect(page.locator(`[data-vue-page="${hash}"]`)).toContainText(text);
  }
  await page.goto('/#dictation');
  await page.getByRole('button', { name: '例句聽寫' }).click();
  await expect(page.locator('#dictArea')).not.toBeEmpty();
});

test('redesign D home and top nav', async ({ page }) => {
  await page.goto('/');
  const home = page.locator('[data-vue-page="home"]');
  await expect(home).toContainText('上班族的英文');
  await expect(home).toContainText('零碎時間');
  await expect(home).toContainText('一站完成每天的練習');
  await expect(home).toContainText('今天的 15 分鐘，現在開始');
  await expect(home).toContainText('996');
  for (const label of ['功能','單字','練習','計畫'])
    await expect(page.locator('#nav').getByRole('button', { name: new RegExp(label) }).first()).toBeVisible();
  await expect(page.locator('#nav button[data-view="wordbook"]')).toHaveCount(1);
  await expect(page.locator('#nav button[data-view="plan"]')).toHaveCount(1);
  await expect(page.locator('.topbar')).toContainText('開始學習');
});

test('D page heads on function pages', async ({ page }) => {
  for (const hash of ['vocab','phrases','grammar','guides','roots','wrong','wordbook','plan','scores','test','dictation','shadowing','game','fasttrack','swiper','stats']) {
    await page.goto('/#' + hash);
    await expect(page.locator('.d-page-head .d-page-title')).toBeVisible();
  }
  await page.goto('/#vocab');
  await expect(page.locator('.d-theme-card .d-icon-tile').first()).toBeVisible();
  await expect(page.locator('.d-panel')).toContainText('今日到期');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('plan guidance flow on non-learning day (Saturday)', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-02T14:51:00+08:00') });
  await page.goto('/#plan');
  const main = page.locator('#main');
  await expect(main).toContainText('三步建立你的計畫');
  // 設定卡必須在預期說明之前
  const text = await main.innerText();
  expect(text.indexOf('三步建立你的計畫')).toBeLessThan(text.indexOf('先講清楚'));
  await page.getByRole('button', { name: '同意並開始' }).click();
  await expect(main).toContainText('計畫已建立');
  await expect(main).toContainText('下一個學習日是');
  await expect(main).not.toContainText('昨天（2027-01-01）還有任務未完成');
  // 按開始後回到頁首，今日任務卡在視窗內（不再停在頁面中段沒然後）
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(50);
  await expect(page.locator('#planTodayCard')).toBeInViewport();
  // 非學習日也有明確下一步
  await page.getByRole('button', { name: '現在開始第一個任務' }).click();
  await expect(page.locator('[data-vue-page="vocab"]')).toBeVisible();
});
test('plan add today to learning days shows tasks', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-02T14:51:00+08:00') });
  await page.goto('/#plan');
  await page.getByRole('button', { name: '同意並開始' }).click();
  await page.getByRole('button', { name: '把今天加入學習日' }).click();
  await expect(page.locator('#main')).toContainText('已把今天加入學習日');
  await expect(page.locator('.plan-tasks li').first()).toBeVisible();
});

test('update prompt shows when newer version exists and can dismiss', async ({ page }) => {
  await page.route('**/version.json*', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: 'v9999.01.01-1' }) }));
  await page.goto('/');
  await expect(page.locator('#updatePrompt')).toContainText('有新版，點此更新');
  await page.locator('#updatePrompt').getByRole('button', { name: '稍後' }).click();
  await expect(page.locator('#updatePrompt')).toHaveCount(0);
});
test('update prompt hidden when version is current', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(2500);
  await expect(page.locator('#updatePrompt')).toHaveCount(0);
});

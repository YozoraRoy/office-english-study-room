'use strict';
const D = window.STUDY_DATA;
const main = document.getElementById('main');
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
};
function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function fmt(s) { return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
function today() { return new Date().toISOString().slice(0, 10); }
/* 聽力口音：美/英/澳/加 + 隨機，依瀏覽器可用 voices 挑選 */
const ACCENTS = [
  { id: 'en-US', name: '美式' }, { id: 'en-GB', name: '英式' },
  { id: 'en-AU', name: '澳式' }, { id: 'en-CA', name: '加式' },
  { id: 'random', name: '隨機口音' }
];
let accent = store.get('accent', 'en-US');
let shuffleOptions = store.get('shuffleOptions', true);
/* 全站共用發音設定（模擬試題/單字卡/清單/生字庫/小遊戲/查詞）：口音 + 語速 + 自動發音 + 遊戲回饋 */
let voiceRate = store.get('voiceRate', 'normal');        // 'slow' | 'normal'
let autoSpeak = store.get('autoSpeak', false);           // 單字卡翻面自動唸單字+例句
let gameSpeakFeedback = store.get('gameSpeakFeedback', true); // 小遊戲作答後唸出單字
let lastVoiceNote = '';
function rateValue() { return voiceRate === 'slow' ? 0.72 : 0.92; }
function setAccent(a) { accent = a; store.set('accent', a); refreshVoiceControls(); }
function setVoiceRate(r) { voiceRate = r; store.set('voiceRate', r); refreshVoiceControls(); }
function setAutoSpeak(v) { autoSpeak = v; store.set('autoSpeak', v); refreshVoiceControls(); }
function setGameSpeakFeedback(v) { gameSpeakFeedback = v; store.set('gameSpeakFeedback', v); refreshVoiceControls(); }
/* 就地同步所有發音控制鈕的選取狀態，不重繪頁面（不打斷複習/遊戲進行中狀態） */
function refreshVoiceControls() {
  document.querySelectorAll('[data-voice-accent]').forEach(b =>
    b.classList.toggle('btn-primary', b.dataset.voiceAccent === accent));
  document.querySelectorAll('[data-voice-rate]').forEach(b =>
    b.classList.toggle('btn-primary', b.dataset.voiceRate === voiceRate));
  document.querySelectorAll('[data-voice-auto]').forEach(b =>
    b.classList.toggle('btn-primary', (b.dataset.voiceAuto === '1') === autoSpeak));
  document.querySelectorAll('[data-voice-feedback]').forEach(b =>
    b.classList.toggle('btn-primary', (b.dataset.voiceFeedback === '1') === gameSpeakFeedback));
}
/* 發音設定面板：opts.auto=翻卡自動發音開關、opts.feedback=遊戲回饋開關 */
function voiceControlsHtml(opts) {
  opts = opts || {};
  return `<div class="voice-controls">
    <div class="btn-row" style="margin-top:8px"><span class="muted small" style="align-self:center">發音口音</span>
      ${ACCENTS.map(a => `<button data-voice-accent="${a.id}" class="${accent === a.id ? 'btn-primary' : ''}" onclick="setAccent('${a.id}')">${a.name}${a.id !== 'random' ? ' ' + a.id : ''}</button>`).join('')}
    </div>
    <div class="btn-row" style="margin-top:8px"><span class="muted small" style="align-self:center">語速</span>
      <button data-voice-rate="slow" class="${voiceRate === 'slow' ? 'btn-primary' : ''}" onclick="setVoiceRate('slow')">慢速</button>
      <button data-voice-rate="normal" class="${voiceRate === 'normal' ? 'btn-primary' : ''}" onclick="setVoiceRate('normal')">正常</button>
      ${opts.auto ? `<span class="muted small" style="align-self:center">翻卡自動發音</span>
      <button data-voice-auto="1" class="${autoSpeak ? 'btn-primary' : ''}" onclick="setAutoSpeak(true)">開</button>
      <button data-voice-auto="0" class="${!autoSpeak ? 'btn-primary' : ''}" onclick="setAutoSpeak(false)">關</button>` : ''}
      ${opts.feedback ? `<span class="muted small" style="align-self:center">作答後發音回饋</span>
      <button data-voice-feedback="1" class="${gameSpeakFeedback ? 'btn-primary' : ''}" onclick="setGameSpeakFeedback(true)">開</button>
      <button data-voice-feedback="0" class="${!gameSpeakFeedback ? 'btn-primary' : ''}" onclick="setGameSpeakFeedback(false)">關</button>` : ''}
    </div>
    <p class="muted small">口音與語速全站共用並自動保存；若瀏覽器無該口音語音，會改用預設英文語音。</p>
  </div>`;
}
function setShuffle(v) { shuffleOptions = v; store.set('shuffleOptions', v); renderTestSetup(); }
function enVoices() {
  if (!('speechSynthesis' in window)) return [];
  return speechSynthesis.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang || ''));
}
function voicesFor(lang) {
  const norm = x => String(x || '').replace('_', '-').toLowerCase();
  return enVoices().filter(v => norm(v.lang) === norm(lang));
}
function pickVoice(lang, gender) {
  const pool = voicesFor(lang);
  if (!pool.length) return null;
  if (gender) {
    const names = gender === 'W'
      ? /female|woman|zira|samantha|karen|moira|fiona|serena|aria|jenny|emma|amy|joanna|salli|kendra|kimberly|nicole|tessa|veena|catherine|linda|heera|hazel|susan/i
      : /male|man|david|daniel|alex|fred|jorge|thomas|ryan|brian|matthew|justin|joey|russell|gordon|liam|george|arthur|oliver/i;
    const hit = pool.find(v => names.test(v.name));
    if (hit) return hit;
  }
  return pool.find(v => v.default) || pool[0];
}
function resolveAccent() {
  if (accent !== 'random') return accent;
  const avail = ACCENTS.slice(0, 4).filter(a => voicesFor(a.id).length);
  const list = avail.length ? avail : ACCENTS.slice(0, 4);
  return list[Math.floor(Math.random() * list.length)].id;
}
function accentName(id) { const a = ACCENTS.find(x => x.id === id); return a ? a.name : id; }
function speak(text, rate) {
  if (!('speechSynthesis' in window)) { alert('此瀏覽器不支援語音朗讀，建議使用 Chrome / Edge。'); return; }
  speechSynthesis.cancel();
  const lang = resolveAccent();
  const fallback = !voicesFor(lang).length;
  lastVoiceNote = fallback
    ? `此瀏覽器沒有${accentName(lang)}（${lang}）語音，已改用預設英文語音朗讀。`
    : `目前口音：${accentName(lang)}（${lang}）${accent === 'random' ? '，本次隨機抽選' : ''}。`;
  const noteEl = document.getElementById('voiceNote');
  if (noteEl) noteEl.textContent = lastVoiceNote;
  // Part 3 對話：W:/M: 分段，兩種聲音（優先挑不同性別 voice，否則以音高區分）
  const raw = String(text || '');
  const segs = [];
  const re = /(?:^|\s)(W|M):\s*/g;
  let m, last = null;
  while ((m = re.exec(raw))) {
    if (last) segs.push({ who: last.who, text: raw.slice(last.end, m.index).trim() });
    last = { who: m[1], end: re.lastIndex };
  }
  if (last) segs.push({ who: last.who, text: raw.slice(last.end).trim() });
  const parts = segs.length >= 2 ? segs.filter(x => x.text) : [{ who: null, text: raw }];
  parts.forEach(seg => {
    const u = new SpeechSynthesisUtterance(seg.text);
    u.lang = lang; u.rate = rate || rateValue();
    const v = pickVoice(lang, seg.who) || enVoices()[0] || null;
    if (v) u.voice = v;
    if (seg.who === 'W') u.pitch = 1.12;
    if (seg.who === 'M') u.pitch = 0.88;
    speechSynthesis.speak(u);
  });
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => {};
function shuffleQuestion(q) {
  if (!shuffleOptions) return q;
  const order = q.options.map((_, j) => j);
  for (let i = order.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [order[i], order[k]] = [order[k], order[i]];
  }
  return { ...q, options: order.map(j => q.options[j]), answer: order.indexOf(q.answer) };
}

/* 解答後朗讀整句：data 屬性傳遞，避免句子拼進 inline onclick */
function cleanSpeakText(text) {
  return String(text || '')
    .replace(/\(\d+\)\s*_{2,}/g, ' ')
    .replace(/_{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
function fillBlank(text, answer, blankNo) {
  const src = String(text || '');
  const ans = String(answer || '');
  if (blankNo) {
    const numbered = new RegExp('\\(' + blankNo + '\\)\\s*_{2,}');
    if (numbered.test(src)) return src.replace(numbered, ans);
    let seen = 0;
    const replaced = src.replace(/\(\d+\)\s*_{2,}|_{2,}/g, m => (++seen === blankNo ? ans : m));
    if (seen >= blankNo) return replaced;
  }
  return src.replace(/\(\d+\)\s*_{2,}|_{2,}/, ans);
}
function blankNumberOf(q) {
  const m = String(q && q.question || '').match(/(?:blank\s*\(?|選詞填空\s*)(\d+)/i);
  return m ? Number(m[1]) : null;
}
function isFillQuestion(q) { return blankNumberOf(q) != null || /_{2,}/.test(String(q && q.question || '')); }
function questionSpeakText(q) {
  if (!q) return '';
  const answer = q.options && q.answer != null ? q.options[q.answer] : '';
  if (q.part === 6 && q.prompt) {
    let text = q.prompt;
    const group = allQuestions().filter(x => x.part === 6 && x.prompt === q.prompt && isFillQuestion(x))
      .sort((a, b) => (blankNumberOf(a) || 0) - (blankNumberOf(b) || 0));
    if (group.length) {
      group.forEach(x => { text = fillBlank(text, x.options[x.answer], blankNumberOf(x)); });
      return cleanSpeakText(text);
    }
    return cleanSpeakText(text);
  }
  if (q.part === 5 || q.part == null) {
    const src = /_{2,}/.test(q.prompt || '') ? q.prompt : q.question;
    return fillBlank(src, answer, blankNumberOf(q));
  }
  return cleanSpeakText(q.prompt || q.question || '');
}
function sentenceSpeakHtml(text, label) {
  const clean = cleanSpeakText(text);
  if (!clean) return '';
  return `<button type="button" class="speak-btn sentence-speak" data-speak-text="${esc(encodeURIComponent(clean))}" onclick="speakSentenceButton(event,this)">🔊 ${esc(label || '朗讀整句')}</button>`;
}
function speakSentenceButton(event, el) {
  if (event) event.stopPropagation();
  try { speak(decodeURIComponent(el.dataset.speakText || '')); } catch (e) { speak(el.dataset.speakText || ''); }
}
function questionSpeakHtml(q) {
  if (!q) return '';
  if (q.part <= 4) {
    return `<div class="btn-row">${sentenceSpeakHtml(q.prompt, '朗讀逐字稿')}${sentenceSpeakHtml(q.options && q.options[q.answer], '朗讀正確選項')}</div>`;
  }
  const label = q.part === 6 ? '朗讀完整文章' : q.part === 7 ? '朗讀文章' : '朗讀完整句';
  return `<div class="btn-row">${sentenceSpeakHtml(questionSpeakText(q), label)}</div>`;
}

const PART_NAMES = {
  1: 'Part 1 照片描述', 2: 'Part 2 應答問題', 3: 'Part 3 簡短對話',
  4: 'Part 4 簡短獨白', 5: 'Part 5 句子填空', 6: 'Part 6 段落填空', 7: 'Part 7 閱讀理解'
};

/* 主題（淺/深） */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  document.getElementById('themeBtn').textContent = t === 'dark' ? '☀️' : '🌙';
}
(function initTheme() {
  const saved = store.get('theme', null);
  applyTheme(saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  document.getElementById('themeBtn').onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    store.set('theme', next); applyTheme(next);
  };
})();

/* 導覽 */
let currentView = 'home';
function closeNavPanels(except) {
  document.querySelectorAll('#nav .nav-panel').forEach(p => {
    if (p === except) return;
    p.hidden = true;
    const btn = document.querySelector('[aria-controls="' + p.id + '"]');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  });
}
function go(view) {
  currentView = view;
  stopTimers();
  document.querySelectorAll('#nav button[data-view]').forEach(b => {
    const on = b.dataset.view === view;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('#nav .nav-group').forEach(g => {
    const btn = g.querySelector('.nav-group-btn');
    if (btn) btn.classList.toggle('active', !!g.querySelector('button[data-view].active'));
  });
  closeNavPanels();
  views[view]();
  window.scrollTo(0, 0);
}
document.querySelectorAll('#nav button[data-view]').forEach(b => b.onclick = () => go(b.dataset.view));
document.querySelectorAll('#nav .nav-group-btn').forEach(btn => {
  btn.onclick = () => {
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    const willOpen = panel.hidden;
    closeNavPanels(willOpen ? panel : null);
    panel.hidden = !willOpen;
    btn.setAttribute('aria-expanded', String(willOpen));
  };
});
document.addEventListener('click', e => {
  if (!e.target.closest('#nav')) closeNavPanels();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const open = document.querySelector('#nav .nav-panel:not([hidden])');
  if (!open) return;
  closeNavPanels();
  const btn = document.querySelector('[aria-controls="' + open.id + '"]');
  if (btn) btn.focus();
});
let timers = [];
function stopTimers() { timers.forEach(clearInterval); timers = []; if ('speechSynthesis' in window) speechSynthesis.cancel(); }
function addTimer(fn, ms) { const id = setInterval(fn, ms); timers.push(id); return id; }

/* 逐選項說明 */
function optionNote(q, j) {
  const opt = q.options[j];
  if (j === q.answer) return { ok: true, text: `✓ ${'ABCD'[j]}. ${opt} — 正確。${q.explanation}` };
  const reasons = {
    1: '逐字稿描述的動作/場景與此選項不符，未被提及',
    2: '答非所問，沒有回應題目的疑問詞（who / when / where / why / how 等）',
    3: '對話中未提及，或與對話內容矛盾',
    4: '獨白中未提及，或與獨白內容矛盾',
    5: '詞性、時態或固定搭配與空格不合，放入句子不通順',
    6: '與段落前後文意不銜接',
    7: '文章未提及，或與文章資訊矛盾（注意偷換細節的陷阱）'
  };
  const named = q.explanation && q.explanation.includes(opt);
  return { ok: false, text: `✗ ${'ABCD'[j]}. ${opt} — 不選：${reasons[q.part] || '與題意不符'}${named ? '（整體解說已點名此項）' : ''}。` };
}
function optionNotesHtml(q) {
  return `<ul class="opt-notes">${q.options.map((_, j) => {
    const n = optionNote(q, j);
    return `<li class="${n.ok ? 'ok' : 'bad'}">${esc(n.text)}</li>`;
  }).join('')}</ul>`;
}
function barsHtml(rows) {
  return rows.map(r => {
    const pct = r.total ? Math.round(r.correct / r.total * 100) : 0;
    return `<div class="bar-row"><span>${esc(r.label)}</span>
      <div class="bar-track"><div class="bar-fill${r.weak ? ' weak' : ''}" style="width:${pct}%"></div></div>
      <span class="bar-val">${r.correct}/${r.total} · ${pct}%</span></div>`;
  }).join('');
}

/* 進度三件套：總數 / 待複習 / Mastery% */
function trioHtml(total, due, mastered) {
  const pct = total ? Math.round(mastered / total * 100) : 0;
  return `<div class="trio">
    <span>總數 <b>${total}</b></span><span>待複習 <b>${due}</b></span>
    <span>Mastery <b>${pct}%</b></span></div>
    <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>`;
}
function wordMastered(w, s) { return !!(s[w.word] && (s[w.word].skipped || (s[w.word].interval || 0) >= 7)); }
function allQuestions() { return [...D.questions, ...(D.questions2 || []), ...(D.phraseQuestions || [])]; }
function allPhrases() { return (D.phrases || []).flatMap(c => c.items.map(i => ({ ...i, category: c.category }))); }


/* ---------- 核心詞庫整合層 ----------
   所有單元至少 base on 核心詞庫：命中標示、覆蓋率、生成加練。
   原有額外題庫/片語/文法內容保留，僅疊加整合，不刪除。 */
const CORE_WORDS = D.vocab.flatMap(v => v.words.map(w => ({ ...w, theme: v.theme })));
const CORE_BY_WORD = {};
CORE_WORDS.forEach(w => { CORE_BY_WORD[w.word.toLowerCase()] = w; });
function coreVariants(word) {
  const w = word.toLowerCase();
  const out = new Set([w]);
  if (/[^aeiou]y$/.test(w)) out.add(w.slice(0, -1) + 'ies');
  out.add(w + 's'); out.add(w + 'es'); out.add(w + 'd'); out.add(w + 'ed');
  out.add(w + 'ing'); if (w.endsWith('e')) out.add(w.slice(0, -1) + 'ing');
  if (/[^aeiou][aeiou][^aeiouwxy]$/.test(w)) { const d = w + w.slice(-1); out.add(d + 'ed'); out.add(d + 'ing'); }
  return [...out];
}
const CORE_VARIANT_MAP = {};
CORE_WORDS.forEach(w => { CORE_VARIANT_MAP[w.word.toLowerCase()] = w; });
CORE_WORDS.forEach(w => coreVariants(w.word).forEach(v => { if (!CORE_VARIANT_MAP[v]) CORE_VARIANT_MAP[v] = w; }));
function coreHits(text) {
  const found = new Map();
  const low = ' ' + String(text || '').toLowerCase().replace(/-/g, ' ') + ' ';
  CORE_WORDS.forEach(w => {
    if ((w.word.includes(' ') || w.word.includes('-')) && low.includes(' ' + w.word.toLowerCase().replace(/-/g, ' ') + ' ')) found.set(w.word, w);
  });
  (low.match(/[a-z][a-z'-]*/g) || []).forEach(tok => {
    const hit = CORE_VARIANT_MAP[tok.replace(/'s$/, '')];
    if (hit) found.set(hit.word, hit);
  });
  return [...found.values()];
}
function coreCoverage(text) {
  const hits = coreHits(text);
  return { hits, n: hits.length, pct: CORE_WORDS.length ? Math.round(hits.length / CORE_WORDS.length * 1000) / 10 : 0 };
}
function coreBadgeHtml(text, label) {
  const c = coreCoverage(text);
  return `<p class="muted small"><span class="tag">核心詞庫</span> ${label || '本單元內容'}涵蓋 <b>${c.n}</b> 詞（${c.pct}%）</p>`;
}
function coreChipsHtml(text, limit) {
  const hits = coreHits(text);
  if (!hits.length) return '';
  const show = hits.slice(0, limit || 12);
  return `<p class="muted small">命中 核心詞庫（${hits.length}）：${show.map(w =>
    `<span class="chip" title="${esc(w.theme)}">${esc(w.word)} · ${esc(w.zh)}</span>`).join(' ')}${hits.length > show.length ? ` …等 ${hits.length} 詞` : ''}</p>`;
}
function blankCoreExample(w) {
  const ex = String(w.example || '');
  for (const v of coreVariants(w.word).sort((a, b) => b.length - a.length)) {
    const re = new RegExp('\\b' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
    if (re.test(ex)) return ex.replace(re, '____');
  }
  return null;
}
let _coreQ = null;
function coreQuestions() {
  if (_coreQ) return _coreQ;
  const byLevelPool = {};
  CORE_WORDS.forEach(w => { (byLevelPool[w.level] = byLevelPool[w.level] || []).push(w); });
  _coreQ = [];
  CORE_WORDS.forEach((w, i) => {
    const q = blankCoreExample(w);
    if (!q) return;
    const pool = byLevelPool[w.level].filter(x => x.word !== w.word);
    const distract = [];
    for (let k = 1; distract.length < 3 && k <= pool.length; k++) {
      const c = pool[(i * 37 + k * 53) % pool.length];
      if (!distract.includes(c.word)) distract.push(c.word);
    }
    if (distract.length < 3) return;
    _coreQ.push({ mode: '核心詞庫', level: w.level, q, options: [w.word, ...distract],
      zh: w.zh, explain: `核心詞 ${w.word}（${w.zh}），主題「${w.theme}」。原例句：${w.example}` });
  });
  return _coreQ;
}
let _coreSw = null;
function coreSwiperSentences() {
  if (_coreSw) return _coreSw;
  const qs = coreQuestions();
  _coreSw = [];
  qs.forEach((q, i) => {
    const right = q.options[0];
    const wrong = q.options[1 + (i % 3)];
    _coreSw.push({ s: q.q.replace('____', right), ok: true, level: q.level,
      explain: `用字正確：${right}。${q.explain}` });
    _coreSw.push({ s: q.q.replace('____', wrong), ok: false, level: q.level,
      explain: `用字錯誤：${wrong} 不合此句，應為 ${right}。${q.explain}` });
  });
  return _coreSw;
}
function goCoreFastTrack() {
  go('fasttrack');
  setTimeout(() => { const el = document.getElementById('ftMode'); if (el) el.value = '核心詞庫'; startFastTrack(); }, 50);
}
function coreUnitRows() {
  const qText = qs => qs.map(q => [q.prompt, q.question, ...(q.options || [])].join(' ')).join(' ');
  return [
    ['單字卡 / SRS / 快答遊戲', CORE_WORDS.map(w => w.word).join(' '), '高：Part 5 詞彙、Part 7 同義改寫、聽力關鍵字', '保留，為 核心詞庫本體'],
    ['模擬試題第一回', qText(D.questions), '高：Part 1–7 全真型態與配速', '保留，結果頁標命中詞'],
    ['模擬試題第二回', qText(D.questions2 || []), '高：第二回避免背答案、測穩定度', '保留，結果頁標命中詞'],
    ['Part 5 片語專練', qText(D.phraseQuestions || []), '高：Part 5/6 介系詞與搭配', '保留'],
    ['固定片語 270', JSON.stringify(D.phrases || []), '高：Part 5/6 搭配、Part 7 片語理解', '保留，加 核心詞克漏字入口'],
    ['核心文法 16 單元', JSON.stringify(D.grammar || []), '高：Part 5 詞性/時態/被動、Part 6 句構', '保留，加核心詞標示'],
    ['快速衝刺原創 96 題', JSON.stringify(typeof FAST_Q !== 'undefined' ? FAST_Q : []), '高：Part 5 限時反射（正式考約 20–30 秒/題）', '保留，新增 核心詞模式'],
    ['語法快手原創 60 句', JSON.stringify(typeof SWIPER_S !== 'undefined' ? SWIPER_S : []), '中：正式測驗無改錯題型，屬文法直覺輔助', '調整：降為輔助，新增核心詞用字來源'],
    ['字根心智圖 80 組', JSON.stringify(D.roots || []), '中低：助猜 Part 7 生字，非直接考點', '調整：標 核心例詞，時間少時後練'],
    ['Part 5/7 攻略', JSON.stringify(D.guides || []), '中：策略加分，前提是詞彙文法已具備', '保留，標命中詞']
  ].map(r => ({ name: r[0], cov: coreCoverage(r[1]), value: r[2], action: r[3] }));
}
function coreDashboardHtml() {
  const rows = coreUnitRows();
  return `<div class="card"><h2>核心詞庫整合覆蓋</h2>
    <p class="muted">每個單元都圍繞核心詞庫設計；原有額外內容保留。
    覆蓋率為該單元文本實際出現的不同核心詞占比（含詞形變化）。</p>
    <table><tr><th>單元</th><th>命中 核心詞</th><th>對職場英文幫助</th><th>保留／調整</th></tr>
    ${rows.map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${r.cov.pct >= 100 ? '核心詞本體（100%）' : r.cov.n + ' 詞（' + r.cov.pct + '%）'}</td>
      <td>${esc(r.value)}</td><td>${esc(r.action)}</td></tr>`).join('')}</table>
    <div class="btn-row"><button class="btn-primary" onclick="goCoreFastTrack()">直接練 核心詞庫克漏字</button></div>
    <p class="muted small">建議配比：模擬試題＋錯題檢討與 核心單字為主軸；片語/文法/快速衝刺補 Part 5/6；語法快手與字根為輔助，考前時間有限時先放後面。</p></div>`;
}

/* ---------- 首頁 ---------- */
function renderHome() {
  const scores = store.get('scores', []);
  const wrong = store.get('wrong', []);
  const srs = store.get('srs', {});
  const allWords = D.vocab.flatMap(v => v.words);
  const due = allWords.filter(w => !srs[w.word] || srs[w.word].due <= Date.now()).length;
  const last = scores[scores.length - 1];
  const partCounts = {};
  allQuestions().forEach(q => partCounts[q.part] = (partCounts[q.part] || 0) + 1);
  main.innerHTML = `
  <div class="stat-row">
    <div class="stat"><div class="num">${scores.length}</div><div class="label">累計測驗回數</div></div>
    <div class="stat"><div class="num">${last ? Math.round(last.score / last.total * 100) + '%' : '—'}</div><div class="label">最近正確率</div></div>
    <div class="stat"><div class="num">${wrong.length}</div><div class="label">錯題本待複習</div></div>
    <div class="stat"><div class="num">${allWords.length ? Math.round(due / allWords.length * 100) : 0}%</div><div class="label">今日待複習比例</div></div>
  </div>
  <div class="card"><h2>開始練習</h2>
    <div class="grid">
      <button class="card entry" onclick="go('test')"><div class="big">${allQuestions().length} 題</div>
        <h3>模擬試題</h3><p class="muted">Part 1–7 縮編兩回＋Part 5 片語專練，計時作答、逐選項解說，作答中可選字查詞。</p></button>
      <button class="card entry" onclick="go('vocab')"><div class="big">核心單字卡</div>
        <h3>單字卡</h3><p class="muted">商務主題翻卡 + 間隔複習。</p></button>
      <button class="card entry" onclick="go('phrases')"><div class="big">${allPhrases().length} 個</div>
        <h3>固定片語</h3><p class="muted">${(D.phrases || []).length} 類必考片語，翻卡 + 間隔複習。</p></button>
      <button class="card entry" onclick="go('grammar')"><div class="big">${D.grammar.length} 單元</div>
        <h3>核心文法</h3><p class="muted">講解加即時回饋小測。</p></button>
      <button class="card entry" onclick="go('roots')"><div class="big">${D.roots.length} 組</div>
        <h3>字根心智圖</h3><p class="muted">字根、字首、字尾與例詞。</p></button>
      <button class="card entry" onclick="go('game')"><div class="big">快答</div>
        <h3>單字快答遊戲</h3><p class="muted">自訂每題秒數、題數、難度；答對的詞退出題池。</p></button>
      <button class="card entry" onclick="go('fasttrack')"><div class="big">限時衝刺</div>
        <h3>快速衝刺</h3><p class="muted">原創題與核心詞庫克漏字混合題池，依模式與難度限時連答、即時解析與錯題收錄。</p></button>
      <button class="card entry" onclick="go('swiper')"><div class="big">滑動</div>
        <h3>語法快手</h3><p class="muted">句子左右滑判斷文法正確與否，漏答視同錯誤。</p></button>
      <button class="card entry" onclick="go('guides')"><div class="big">攻略</div>
        <h3>Part 5 / 7 攻略</h3><p class="muted">解題步驟拆解，解析可一鍵跳回對應技巧。</p></button>
      <button class="card entry" onclick="go('wrong')"><div class="big">${wrong.length} 題</div>
        <h3>錯題本</h3><p class="muted">自動收錄錯題，重練到掌握。</p></button>
    </div>
  </div>
  <div class="card"><h2>模擬試題題量分佈</h2>
    ${barsHtml(Object.keys(partCounts).map(p => ({ label: 'Part ' + p, correct: partCounts[p], total: allQuestions().length })))}
    <p class="muted small">縮編兩回＋片語專練共 ${allQuestions().length} 題（正式測驗為 200 題/回）；聽力 Part 1–4 以語音朗讀，逐字稿交卷後顯示。</p>
  </div>` + coreDashboardHtml();
}

/* 攻略回連 */
function guideLinkHtml(q) {
  if (!D.guides || (q.part !== 5 && q.part !== 7)) return '';
  const skill = q.skill || (q.part === 5 ? '詞性與搭配判斷' : '定位與同義改寫');
  return `<div class="btn-row"><span class="tag">技巧：${esc(skill)}</span>
    <button onclick="goGuide(${q.part},'${esc(skill).replace(/'/g, "")}')">看 Part ${q.part} 攻略對應步驟 →</button></div>`;
}
function goGuide(part, skill) {
  go('guides');
  setTimeout(() => {
    const g = (D.guides || []).find(x => x.part === part);
    if (!g) return;
    const kw = String(skill || '').split(/[／/、與和 ]/).filter(x => x.length >= 2);
    const step = g.steps.find(st => kw.some(k => (st.name + st.detail).includes(k))) || g.steps[0];
    const el = document.getElementById('step-' + step.id);
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('step-hl'); }
  }, 60);
}
function renderGuides() {
  const guides = D.guides || [];
  main.innerHTML = `<div class="card"><h2>解題攻略</h2>
    <p class="muted">原創技巧拆解。做完 Part 5 / 7 題目後，解析下方可一鍵跳回對應步驟複習。</p>
    ${coreBadgeHtml(JSON.stringify(guides), '攻略文本')}${coreChipsHtml(JSON.stringify(guides), 16)}</div>` +
    guides.map(g => `<div class="card"><h2>${esc(g.title)}</h2><p>${esc(g.intro)}</p>
      ${g.steps.map((st, i) => `<div class="guide-step" id="step-${esc(st.id)}">
        <h3>步驟 ${i + 1}：${esc(st.name)}</h3><p>${esc(st.detail)}</p>
        ${st.example ? `<div class="passage">${esc(st.example)}</div>` : ''}
      </div>`).join('')}</div>`).join('');
}

/* ---------- 模擬試題 ---------- */
let test = null;
let answerMode = store.get('answerMode', 'practice');
function setAnswerMode(m) { answerMode = m; store.set('answerMode', m); renderTestSetup(); }
function renderTestSetup() {
  const sets = [
    { id: 1, name: '第一回', qs: D.questions },
    { id: 2, name: '第二回', qs: D.questions2 || [] }
  ].filter(x => x.qs.length);
  const parts = [...new Set(allQuestions().map(q => q.part))].sort();
  main.innerHTML = `<div class="card"><h2>模擬試題</h2>
    <p class="muted">選擇練習方式。作答時一次一題，可用答題卡跳題、星號標記；遇到生字可選取文字查詞並加入生字庫。錯題自動進錯題本。</p>
    <h3 style="margin-top:16px">解答方式</h3>
    <div class="btn-row">
      <button class="${answerMode === 'practice' ? 'btn-primary' : ''}" onclick="setAnswerMode('practice')">練習模式（做一題立刻看解答）</button>
      <button class="${answerMode === 'exam' ? 'btn-primary' : ''}" onclick="setAnswerMode('exam')">考試模式（交卷才看解答）</button>
    </div>
    <p class="muted small">${answerMode === 'practice'
      ? '選完選項立刻顯示正確答案、逐選項說明與聽力逐字稿，看完按下一題；答錯即時進錯題本。'
      : '比照正式考試：計時作答、可用答題卡跳題，交卷後才顯示逐題逐選項解說。'}</p>
    <h3 style="margin-top:16px">發音設定</h3>
    ${voiceControlsHtml()}
    <p class="muted small" id="voiceNote">依瀏覽器可用語音挑選；若無該口音語音會自動改用預設英文並提示。Part 3 對話以兩種聲音區分說話者。單字卡、小遊戲與查詞發音也套用同一口音與語速。</p>
    <h3 style="margin-top:16px">選項順序</h3>
    <div class="btn-row">
      <button class="${shuffleOptions ? 'btn-primary' : ''}" onclick="setShuffle(true)">隨機打亂選項</button>
      <button class="${!shuffleOptions ? 'btn-primary' : ''}" onclick="setShuffle(false)">固定原始順序</button>
    </div>
    <p class="muted small">隨機開啟時，每次開始測驗（含錯題重練）都會重新打亂每題選項順序，避免背答案位置；正確答案與逐選項說明會同步對應。</p>
    ${sets.map(x => `<h3 style="margin-top:18px">${x.name}（縮編 ${x.qs.length} 題）</h3>
    ${coreBadgeHtml(x.qs.map(q => [q.prompt, q.question, ...(q.options || [])].join(' ')).join(' '), x.name)}
    <div class="btn-row">
      <button class="btn-primary" onclick="startTest('full',null,${x.id})">完整${x.name}（建議 60 分鐘）</button>
      ${parts.map(p => `<button onclick="startTest('part',${p},${x.id})">Part ${p}（${x.qs.filter(q => q.part === p).length}）</button>`).join('')}
    </div>`).join('')}
    ${(D.phraseQuestions || []).length ? `<h3 style="margin-top:22px">Part 5 片語專練</h3>
    <div class="btn-row"><button class="btn-primary" onclick="startTest('phrase')">固定片語 ${D.phraseQuestions.length} 題</button></div>
    <p class="muted small">專練介系詞片語、動詞片語與商務搭配，逐題逐選項說明。</p>
    ${coreBadgeHtml((D.phraseQuestions || []).map(q => [q.prompt, q.question, ...(q.options || [])].join(' ')).join(' '), '片語專練')}` : ''}
    <h3 style="margin-top:22px">混合練習</h3>
    <div class="btn-row">
      <button onclick="startTest('random')">隨機 20 題</button>
      ${parts.map(p => `<button onclick="startTest('part',${p},0)">${PART_NAMES[p]} 共 ${allQuestions().filter(q => q.part === p).length} 題</button>`).join('')}
    </div></div>`;
}
function startTest(mode, part, setId) {
  const base = mode === 'phrase' ? (D.phraseQuestions || []) : setId === 1 ? D.questions : setId === 2 ? (D.questions2 || []) : allQuestions();
  let qs = base.map((q, i) => shuffleQuestion({ ...q, _id: i, _set: setId || 0 }));
  if (mode === 'part') qs = qs.filter(q => q.part === part);
  if (mode === 'random') qs = qs.sort(() => Math.random() - 0.5).slice(0, 20);
  test = { mode, qs, idx: 0, answers: {}, flags: {}, seconds: 0, answerMode, revealed: {} };
  stopTimers();
  addTimer(() => {
    test.seconds++;
    const el = document.getElementById('timer');
    if (el) el.textContent = fmt(test.seconds);
  }, 1000);
  renderQuestion();
}
function renderQuestion() {
  const q = test.qs[test.idx];
  const answered = Object.keys(test.answers).length;
  const practice = test.answerMode === 'practice';
  const revealed = practice && test.revealed[test.idx];
  const rightCount = test.qs.filter((qq, i) => test.revealed[i] && test.answers[i] === qq.answer).length;
  const revealedCount = Object.keys(test.revealed).length;
  main.innerHTML = `<div class="card">
    <div class="q-head">
      <span class="tag">${PART_NAMES[q.part]}</span>
      <span class="muted">第 ${test.idx + 1} / ${test.qs.length} 題 · 已答 ${answered}${practice && revealedCount ? ` · 答對 ${rightCount}/${revealedCount}（${Math.round(rightCount / revealedCount * 100)}%）` : ''} · ${practice ? '練習模式' : '考試模式'}</span>
      <span class="timer">⏱ <span id="timer">${fmt(test.seconds)}</span></span>
    </div>
    <div class="progress-track" style="margin:12px 0">
      <div class="progress-fill" style="width:${answered / test.qs.length * 100}%"></div></div>
    ${q.part <= 4 && q.prompt
      ? `<div class="btn-row"><button class="btn-primary" onclick="speak(test.qs[test.idx].prompt)">▶ 播放聽力</button>
         <button onclick="speak(test.qs[test.idx].prompt,0.75)">慢速播放</button></div>
         <p class="muted small">${practice ? '作答後立即顯示逐字稿，可重播。' : '逐字稿交卷後顯示，可重播。'}口音：${accentName(accent)}${accent === 'random' ? '（每次播放隨機）' : ''}，可在模擬試題首頁更改。</p>
         <p class="muted small" id="voiceNote">${esc(lastVoiceNote)}</p>`
      : (q.prompt ? `<div class="passage">${esc(q.prompt)}</div>` : '')}
    <p class="question">${esc(q.question)}</p>
    ${q.options.map((o, j) => `<button class="opt${test.answers[test.idx] === j ? ' sel' : ''}${revealed && j === q.answer ? ' correct' : ''}${revealed && test.answers[test.idx] === j && j !== q.answer ? ' incorrect' : ''}"
        onclick="pick(${j})" ${revealed ? 'disabled' : ''}><span class="letter">${'ABCD'[j]}</span>${esc(o)}${revealed && j === q.answer ? ' ✓' : ''}${revealed && test.answers[test.idx] === j && j !== q.answer ? ' ✗' : ''}</button>`).join('')}
    ${revealed ? instantHtml(q) : ''}
    <div class="btn-row">
      <button onclick="moveQ(-1)" ${test.idx === 0 ? 'disabled' : ''}>← 上一題</button>
      <button onclick="toggleFlag()">${test.flags[test.idx] ? '★ 已標記' : '☆ 標記回顧'}</button>
      ${test.idx < test.qs.length - 1
        ? `<button class="${revealed ? 'btn-primary' : ''}" onclick="moveQ(1)">下一題 →</button>`
        : `<button class="btn-primary" onclick="submitTest()">${practice ? '完成看結果' : '交卷計分'}</button>`}
      ${test.idx < test.qs.length - 1 ? `<button onclick="submitTest()">交卷</button>` : ''}
    </div>
    <div class="sheet">${test.qs.map((_, i) =>
      `<button class="${test.revealed[i] ? (test.answers[i] === test.qs[i].answer ? 'right' : 'wrongbtn') : (test.answers[i] != null ? 'answered' : '')}${i === test.idx ? ' current' : ''}${test.flags[i] ? ' flagged' : ''}"
        onclick="jumpQ(${i})">${i + 1}</button>`).join('')}
    </div>
  </div>`;
}
function instantHtml(q) {
  const ok = test.answers[test.idx] === q.answer;
  return `<div class="instant">
    <p class="${ok ? 'correct' : 'wrong'}">${ok ? '✓ 答對了' : `✗ 答錯，正確答案是 ${'ABCD'[q.answer]}. ${esc(q.options[q.answer])}`}</p>
    ${q.part <= 4 && q.prompt ? `<h3>聽力逐字稿</h3><div class="passage">${esc(q.prompt)}</div>` : ''}
    <div class="explain"><b>解說：</b>${esc(q.explanation)}</div>
    ${questionSpeakHtml(q)}
    ${coreChipsHtml([q.prompt, q.question, ...(q.options || [])].join(' '), 12)}
    ${guideLinkHtml(q)}
    <h3>逐選項說明</h3>${optionNotesHtml(q)}
  </div>`;
}
function pick(j) {
  if (test.answerMode === 'practice' && test.revealed[test.idx]) return;
  test.answers[test.idx] = j;
  if (test.answerMode === 'practice') {
    test.revealed[test.idx] = true;
    const q = test.qs[test.idx];
    if (j !== q.answer) {
      const wrong = store.get('wrong', []);
      if (!wrong.some(w => w.question === q.question && w.prompt === q.prompt)) {
        const { _id, ...rest } = q;
        wrong.push({ ...rest, your: j, date: today() });
        store.set('wrong', wrong);
      }
    }
  }
  renderQuestion();
}
function moveQ(d) { test.idx = Math.min(test.qs.length - 1, Math.max(0, test.idx + d)); renderQuestion(); }
function jumpQ(i) { test.idx = i; renderQuestion(); }
function toggleFlag() { test.flags[test.idx] = !test.flags[test.idx]; renderQuestion(); }
function submitTest() {
  const unanswered = test.qs.length - Object.keys(test.answers).length;
  if (unanswered > 0 && !confirm(`還有 ${unanswered} 題未作答，確定交卷？`)) return;
  stopTimers();
  let score = 0;
  const byPart = {};
  const wrong = store.get('wrong', []);
  test.qs.forEach((q, i) => {
    byPart[q.part] = byPart[q.part] || [0, 0];
    byPart[q.part][1]++;
    if (test.answers[i] === q.answer) { score++; byPart[q.part][0]++; }
    else if (!wrong.some(w => w.question === q.question && w.prompt === q.prompt)) {
      const { _id, ...rest } = q;
      wrong.push({ ...rest, your: test.answers[i] ?? null, date: today() });
    }
  });
  store.set('wrong', wrong);
  const scores = store.get('scores', []);
  scores.push({
    date: new Date().toISOString().slice(0, 16).replace('T', ' '),
    mode: test.mode, answerMode: test.answerMode, score, total: test.qs.length,
    seconds: test.seconds, byPart
  });
  store.set('scores', scores);
  renderResult(score, byPart, 'all');
}
function renderResult(score, byPart, filter) {
  const pct = Math.round(score / test.qs.length * 100);
  const rows = Object.keys(byPart).sort().map(p => ({
    label: 'Part ' + p, correct: byPart[p][0], total: byPart[p][1],
    weak: byPart[p][1] > 0 && byPart[p][0] / byPart[p][1] < 0.6
  }));
  let h = `<div class="card"><h2>測驗結果</h2>
    <div class="score-big">${score} / ${test.qs.length}（${pct}%）</div>
    <p class="muted">用時 ${fmt(test.seconds)} · 錯題已收錄至錯題本</p>
    ${barsHtml(rows)}
    <div class="btn-row">
      <button class="${filter === 'all' ? 'btn-primary' : ''}" onclick="renderResult(${score},${JSON.stringify(byPart)},'all')">全部檢討</button>
      <button class="${filter === 'wrong' ? 'btn-primary' : ''}" onclick="renderResult(${score},${JSON.stringify(byPart)},'wrong')">只看錯題</button>
      <button onclick="go('test')">再練一回</button>
      <button onclick="go('wrong')">去錯題本</button>
    </div></div>`;
  test.qs.forEach((q, i) => {
    const ok = test.answers[i] === q.answer;
    if (filter === 'wrong' && ok) return;
    h += `<div class="card">
      <div class="q-head"><span class="tag">${PART_NAMES[q.part]}</span>
        <span class="${ok ? 'correct' : 'wrong'}">${ok ? '✓ 答對' : '✗ 答錯'}</span></div>
      ${q.prompt ? `<div class="passage">${esc(q.prompt)}</div>` : ''}
      <p class="question">${esc(q.question)}</p>
      <p>正確答案：<b>${'ABCD'[q.answer]}. ${esc(q.options[q.answer])}</b>
      ${test.answers[i] != null && !ok ? `　<span class="wrong">你選 ${'ABCD'[test.answers[i]]}. ${esc(q.options[test.answers[i]])}</span>` : ''}
      ${test.answers[i] == null ? '　<span class="wrong">（未作答）</span>' : ''}</p>
      <div class="explain"><b>解說：</b>${esc(q.explanation)}</div>
      ${questionSpeakHtml(q)}
      ${coreChipsHtml([q.prompt, q.question, ...(q.options || [])].join(' '), 12)}
      ${guideLinkHtml(q)}
      <h3>逐選項說明</h3>${optionNotesHtml(q)}
    </div>`;
  });
  main.innerHTML = h;
  window.scrollTo(0, 0);
}

/* ---------- 單字卡 ---------- */
let srs = null;
function savedWordsHtml() {
  const saved = store.get('savedWords', []);
  if (!saved.length) return '';
  return `<div class="card"><h3>生字庫（${saved.length} 詞）</h3>
    <p class="muted">作答時選字收藏的單字，已加入間隔複習。</p>
    <table><tr><th>單字</th><th>釋義</th><th></th></tr>
    ${saved.map((w, i) => `<tr><td><b>${esc(w.word)}</b></td><td>${esc(w.zh)}</td>
      <td><button class="speak-btn" title="單字發音" onclick="speak('${esc(w.word).replace(/'/g, "\\'")}')">🔊 單字</button>
      ${w.example ? `<button class="speak-btn" title="例句發音" onclick="speak(savedExample(${i}))">🔊 例句</button>` : ''}
      <button class="speak-btn" onclick="removeSaved(${i})">移除</button></td></tr>`).join('')}
    </table></div>`;
}
function savedExample(i) { return (store.get('savedWords', [])[i] || {}).example || ''; }
function removeSaved(i) {
  const saved = store.get('savedWords', []);
  saved.splice(i, 1); store.set('savedWords', saved); renderVocab();
}

/* ---------- 難度分級（五色） ---------- */
const LEVELS=[{n:1,name:'橘',color:'#e67e22',range:'10–215'},{n:2,name:'棕',color:'#8b5a2b',range:'220–465'},{n:3,name:'綠',color:'#1e8e4f',range:'470–725'},{n:4,name:'藍',color:'#1d6fb8',range:'730–855'},{n:5,name:'金',color:'#b8860b',range:'860–990'}];
let levelFilter=store.get('levelFilter',0);
let rootsOnlyCore = false;
function toggleRootsOnlyCore() { rootsOnlyCore = !rootsOnlyCore; renderRoots(); }
function levelBadge(l){const m=LEVELS.find(x=>x.n===l);return m?`<span class="level-badge" style="background:${m.color}" title="${m.name}色 ${m.range}">${m.name}</span>`:'';}
function levelCorner(l){const m=LEVELS.find(x=>x.n===l);return m?`<span class="level-corner" style="background:${m.color}" title="難度：${m.name}色 ${m.range}" aria-label="難度 ${m.name}色">${m.name}</span>`:'';}
function levelFilterHtml(pool){
  const counts=[0,0,0,0,0,0]; pool.forEach(w=>{counts[0]++; if(w.level)counts[w.level]++;});
  const btn=(n,label)=>`<button class="level-btn${levelFilter===n?' active':''}" onclick="setLevelFilter(${n})">${label} ${counts[n]}</button>`;
  return `<div class="level-filter"><span class="muted">難度</span>${btn(0,'全部')}${LEVELS.map(m=>`<button class="level-btn${levelFilter===m.n?' active':''}" onclick="setLevelFilter(${m.n})"><span class="level-dot" style="background:${m.color}"></span>${m.name} ${counts[m.n]}</button>`).join('')}</div>`;
}
function levelCounts(pool){const c=[0,0,0,0,0,0];pool.forEach(w=>{c[0]++;if(w.level>=1&&w.level<=5)c[w.level]++;});return c;}
function levelBreakdownHtml(pool){
  const c=levelCounts(pool);
  return `<p class="unit-total">單元總數：<b>${c[0]}</b> 字</p>
    <div class="level-breakdown"><span class="muted">難度</span><span>全部 <b>${c[0]}</b></span>${LEVELS.map(m=>`<span><span class="level-dot" style="background:${m.color}"></span>${m.name} <b>${c[m.n]}</b></span>`).join('')}</div>`;
}
function setLevelFilter(n){levelFilter=n;store.set('levelFilter',n);go(currentView);}
function byLevel(pool){return levelFilter?pool.filter(w=>w.level===levelFilter):pool;}


/* ---------- 單字卡附圖（issue #9）----------
   各主題一張原創 SVG 情境圖（程式生成、無外部素材）＋每字圖示。
   圖示先依詞義關鍵字對應，未命中用主題圖示，確保 核心字彙全覆蓋。 */
const THEME_ART=[
 ['⭐','#f6c453','#e67e22','核心詞彙'],['🔗','#7fb3d5','#1d6fb8','常用片語'],
 ['🗂️','#a3b18a','#588157','辦公行政'],['👥','#f4a261','#e76f51','人事管理'],
 ['💰','#90be6d','#43aa8b','財務會計'],['🏢','#8ecae6','#219ebc','房屋地產'],
 ['✈️','#90e0ef','#0077b6','商務旅行'],['📣','#ffafcc','#c9184a','市場行銷'],
 ['🏭','#adb5bd','#495057','研發生產'],['🚚','#ffd166','#f77f00','採購物流'],
 ['💻','#bdb2ff','#5a189a','技術電腦'],['🛎️','#ffc8dd','#ff5d8f','客戶服務'],
 ['⚖️','#ced4da','#343a40','合約法律'],['🤝','#95d5b2','#2d6a4f','會議談判'],
 ['🏛️','#a9d6e5','#014f86','政府政策'],['🍽️','#ffb703','#fb8500','餐飲美食'],
 ['🏥','#99e2b4','#40916c','醫療健康'],['🎪','#f15bb5','#9b5de5','活動展覽'],
 ['🛍️','#fee440','#f15bb5','購物零售']];
function themeArt(vi,cls){
  const a=THEME_ART[vi%THEME_ART.length],id='ta'+vi+'-'+Math.random().toString(36).slice(2,7);
  const bars=[0,1,2,3,4].map(i=>{const h=26+((vi*13+i*29)%44);
    return `<rect x="${18+i*62}" y="${118-h}" width="42" height="${h}" rx="5" fill="rgba(255,255,255,.28)"/>`}).join('');
  return `<svg class="theme-art ${cls||''}" viewBox="0 0 320 130" role="img" aria-label="${a[3]}情境圖" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${a[1]}"/><stop offset="1" stop-color="${a[2]}"/></linearGradient></defs>
    <rect width="320" height="130" fill="url(#${id})"/>
    <circle cx="272" cy="30" r="17" fill="rgba(255,255,255,.75)"/>
    <circle cx="42" cy="26" r="10" fill="rgba(255,255,255,.45)"/>
    <circle cx="62" cy="22" r="13" fill="rgba(255,255,255,.35)"/>
    ${bars}
    <path d="M0 112 Q80 92 160 108 T320 104 V130 H0 Z" fill="rgba(0,0,0,.16)"/>
    <text x="160" y="88" font-size="58" text-anchor="middle">${a[0]}</text>
    <text x="160" y="122" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">${a[3]}</text></svg>`;
}
const ICON_RULES=[
 [/錢|金|費|價|成本|預算|帳|稅|薪|獎金|貸款|債務|基金|投資|股|利潤|收入|支出|付款|現金|支票|發票|收據|折扣|退款|財務|會計|審計|資產|負債|資本|利息|匯率|貨幣|銀行|存款|保險|賠償|罰款|小費|租金|押金|餘額|金額|赤字|盈餘|補助|津貼|福利|年金/,'💰'],
 [/會議|談判|協商|討論|簡報|演講|議程|主持|出席|投票|選舉|委員|代表|協議|共識|僵局|仲裁|調解|提案|決議/,'🤝'],
 [/合約|法律|法規|條款|訴訟|法院|律師|控告|起訴|違約|違反|責任|義務|權利|許可|授權|同意|簽署|簽名|證書|契據|專利|版權|商標|政策|政府|機關|議會|官方|規定|規範|標準|資格|證照|執照/,'⚖️'],
 [/電腦|軟體|硬體|網路|網站|郵件|資料|數據|檔案|程式|系統|伺服器|密碼|登入|下載|上傳|螢幕|鍵盤|印表機|裝置|技術|數位|線上|虛擬|自動|故障|當機|病毒|備份|版本|平台|介面|雲端|電子|充電|插頭|電池|訊號|連線/,'💻'],
 [/旅行|航班|飛機|機場|登機|行李|旅館|飯店|住宿|訂房|車票|票價|火車|公車|計程車|租車|護照|簽證|海關|目的地|行程|出差|觀光|遊客|導遊|地圖|路線|抵達|出發|延誤|轉機|座位|港口|渡輪|駕駛|停車/,'✈️'],
 [/房屋|房地產|租賃|出租|承租|房東|房客|公寓|住宅|辦公室|大樓|建築|樓層|房間|廚房|浴室|陽台|庭院|花園|屋頂|家具|裝修|維修|冷氣|電梯|樓梯|走廊|大廳|倉庫|土地|社區|鄰居|物業/,'🏢'],
 [/食物|餐|廚師|餐廳|菜單|烹飪|美味|食材|蔬菜|水果|海鮮|甜點|飲料|咖啡|茶|酒|早餐|午餐|晚餐|宴會|外燴|訂位|烘焙|麵包|蛋糕|食譜|口味|營養|飲食/,'🍽️'],
 [/健康|醫療|醫院|醫生|護士|病人|疾病|症狀|疼痛|治療|藥|手術|檢查|診斷|疫苗|牙科|心理|壓力|運動|健身|睡眠|疲勞|受傷|過敏|氣喘|血壓|心臟|感染|衛生|消毒|口罩|急救|復健|體重/,'🏥'],
 [/購物|零售|商店|商場|顧客|消費者|商品|產品|標籤|貨架|走道|櫃台|收銀|結帳|退貨|換貨|特賣|促銷|優惠|品牌|包裝|尺寸|顏色|款式|服裝|鞋|禮物|紀念品|庫存|缺貨|售罄|訂購|配送/,'🛍️'],
 [/市場|行銷|廣告|宣傳|銷售|推銷|客戶|調查|問卷|趨勢|競爭|市占|策略|社群|媒體|新聞|雜誌|電視|廣播|橫幅|海報|傳單|目錄|展示|展覽|發表會|贊助|公關|形象|口碑|評論|評價|評分|排名|暢銷|需求/,'📣'],
 [/生產|製造|工廠|研發|研究|開發|設計|工程|品質|檢驗|測試|實驗|樣品|原型|零件|組裝|機器|原料|材料|產量|產能|效率|缺陷|瑕疵|創新|發明|流程|操作|出貨/,'🏭'],
 [/採購|物流|供應|訂單|運送|貨運|卡車|條碼|追蹤|交貨|收貨|驗收|進口|出口|關稅|貨櫃|搬運|裝載|卸貨|運費|運輸|供應鏈|批發|經銷|代理/,'🚚'],
 [/人事|員工|雇主|雇員|招募|招聘|面試|錄取|辭職|退休|升遷|晉升|薪資|培訓|訓練|考核|績效|主管|經理|同事|團隊|部門|職位|職缺|申請者|候選人|履歷|經驗|技能|專業|領導|加班|休假|請假|出勤|紀律|解雇|裁員|全職|兼職|實習/,'👥'],
 [/辦公|行政|文件|報告|備忘錄|信件|信封|郵寄|影印|列印|掃描|傳真|電話|日曆|預約|安排|通知|公告|表格|申請表|填寫|提交|審核|批准|歸檔|整理|辦公桌|文具|筆記本|資料夾|抽屜|識別證|名片|接待|訪客/,'🗂️'],
 [/活動|博覽|研討會|講座|工作坊|典禮|慶典|晚會|頒獎|獎項|比賽|競賽|表演|音樂會|戲劇|電影|藝術|博物館|節慶|假日|週年|開幕|閉幕|入場|門票|票券|舞台|音響|燈光|佈置|裝飾|邀請|嘉賓|募款|慈善/,'🎪'],
 [/服務|客服|協助|幫助|支援|諮詢|詢問|投訴|抱怨|問題|解決|回覆|回應|滿意|保固|預約服務|接待服務|禮貌|態度|等待|排隊|熱線|專線|售後|安裝|設定|教學|指導|說明|手冊|指南/,'🛎️'],
 [/時間|日期|期限|截止|到期|延遲|提前|準時|遲到|日程|期間|階段|開始|結束|完成|進度|計畫|小時|分鐘|季節|春季|夏季|秋季|冬季|週末|平日|早晨|下午|晚上|夜晚/,'🕐'],
 [/天氣|氣候|雨|雪|風|雲|晴|溫度|濕度|颱風|地震|洪水|火災|災害|環境|自然|植物|動物|海洋|河流|山|森林|公園|花|樹|空氣|污染|回收|節能|環保|永續|太陽能|能源|資源|垃圾/,'🌿'],
 [/教育|學習|學校|大學|學院|課程|學位|文憑|考試|測驗|成績|分數|作業|論文|教授|老師|學生|學員|圖書館|書籍|教材|字典|語言|翻譯|口譯|閱讀|寫作|聽力|文法|單字|發音/,'🎓'],
 [/車輛|汽車|巴士|地鐵|捷運|腳踏車|機車|高速公路|橋|隧道|紅綠燈|路口|乘客|月台|車站|燃料|汽油|輪胎|引擎|煞車|安全帶/,'🚗'],
 [/增加|減少|上升|下降|成長|衰退|改善|擴大|縮小|提高|降低|加強|加速|減速|停止|繼續|保持|改變|調整|修改|更新|替換|移除|添加|刪除|建立|創建|設立|廢除|取消|拒絕|接受|反對|支持|建議|推薦|要求|請求|提供|獲得|取得|失去|贏得|失敗|成功/,'📈'],
 [/重要|主要|關鍵|核心|基本|必要|必須|可能|確定|明顯|清楚|模糊|複雜|簡單|困難|容易|快速|緩慢|有效|適當|正確|錯誤|準確|精確|大約|幾乎|完全|部分|全部|相同|不同|類似|獨特|普通|特殊|一般|具體|正式|公開|私人|商業|工業/,'💡'],
 [/市長|州長|部長|會員|選民|證人|裁判|評審|引座員|管理員|清潔人員|聽眾|觀眾|群眾|倡導者|成員|人員|人物|客人|訪客|使用者|讀者|作者|編輯|記者|藝術家|音樂家|演員|歌手|選手|教練|裁判|志工|居民|公民|旅客|乘客|司機|廚師|農夫|工人|工程師|設計師|建築師|會計師|顧問|專家|學者|科學家/,'👤'],
 [/場地|地點|位置|市中心|地下室|閣樓|車庫|休息室|貴賓室|大使館|旗艦店|場所|區域|地區|地帶|郊區|鄉村|城市|城鎮|村莊|首都|港口|碼頭|車站|機場|廣場|街道|巷|大道|十字路口|角落|邊緣|中心|頂部|底部|內部|外部|前方|後方|旁邊|對面|附近|遠處/,'📍'],
 [/溝通|對話|傳達|表達|陳述|聲明|宣告|宣布|通知|告知|說明|解釋|描述|敘述|提及|引用|回應|回答|詢問|請求|要求|命令|指示|建議|勸告|說服|爭論|辯論|討論|談話|聊天|演講|簡報|報告|回饋|意見|評論|批評|讚美|抱怨|道歉|感謝|祝賀|邀請|歡迎|告別|問候/,'💬'],
 [/思考|考慮|認為|相信|假設|推測|預期|期待|預料|意識|知情|理解|了解|知道|記得|忘記|學習|研究|分析|判斷|決定|選擇|比較|對照|評估|估計|計算|測量|觀察|注意|專注|聚焦|焦點|重點|細節|因素|要素|方面|層面|概念|想法|觀點|態度|信念|信心|耐心|同理心|隱私|願景|目標|目的|意圖|動機/,'🧠'],
 [/達成|實現|履行|滿足|完成|成功|成就|努力|嘗試|致力|承諾|保證|確保|勝任|能力|能幹|熟練|專業|經驗|技巧|才華|優勢|好處|利益|價值|品質|標準|水準|程度|範圍|規模|數量|總數|比例|比率|百分比|平均|總計|合計|部分|整體|全部|多數|少數|額外|附加|替代|選擇|選項|方案|方法|方式|途徑|手段|工具|設備|裝置|機器|儀器|器具|用品|物品|物件|材料|物質|成分|元素|碳|磚|金屬|塑膠|玻璃|木材|布料|紙張/,'🎯'],
 [/副本|複製|文件|檔案|資料|記錄|紀錄|名單|清單|目錄|小冊子|手冊|指南|說明書|報告|摘要|大綱|草稿|原稿|稿件|文章|論文|書籍|雜誌|報紙|新聞|信件|郵件|訊息|簡訊|通知|公告|海報|傳單|標籤|貼紙|記號|符號|標誌|圖表|圖形|圖片|照片|影像|影片|錄音|錄影/,'📄'],
 [/漏|洩漏|損壞|破損|裂|斷|故障|中斷|停電|斷線|危險|危害|風險|威脅|警告|警報|緊急|事故|意外|傷害|傷口|疼痛|頭痛|發燒|糖尿病|失眠|免疫|康復|恢復|治療|藥物|劑量|肌肉|視力|聽力|身體|手|腳|頭|臉|眼睛|耳朵|嘴巴|牙齒|心臟|血液|骨骼|皮膚|頭髮/,'⚠️'],
 [/分配|分派|指派|委派|派遣|發送|轉寄|轉交|寄送|郵寄|運送|交付|提交|呈交|提供|供應|給予|贈送|捐款|捐贈|貢獻|促成|協助|幫助|支援|合作|結盟|聯盟|夥伴|團隊|組織|機構|單位|部門|局|處|委員會|協會|學會|基金會|公司|企業|集團|品牌|商譽|善意|信譽|名聲/,'🤲'],
 [/放棄|免除|否決|無罪|裁決|判決|驅逐|勒令|遵守|配合|符合|適應|調整|改變|轉變|轉換|替代|取代|交換|互換|退還|歸還|償還|補償|賠償|彌補|修復|修理|維護|保養|保護|保存|節約|節省|浪費|消耗|使用|利用|應用|實施|執行|實行|進行|處理|解決|應對|面對|克服|避免|預防|防止|阻止|禁止|允許|許可|授權|批准|同意|接受|拒絕|反對|抗議|申訴|投訴/,'🔄'],
 [/大批|散裝|大量|眾多|許多|很多|很少|少數|足夠|充足|缺乏|不足|短缺|過剩|多餘|額外|附加|主要|次要|首要|重要|關鍵|核心|基本|根本|本質|特徵|特性|性質|屬性|特點|優點|缺點|長處|短處|強項|弱項|機會|挑戰|困難|問題|議題|主題|話題|內容|資訊|消息|新聞|事實|真相|證據|證明|跡象|徵兆|信號|訊號|指示|標示|標記|記號/,'📌'],
 [/因為|由於|因此|所以|然而|但是|雖然|儘管|如果|除非|為了|以便|根據|依照|關於|對於|除了|包括|例如|特別是|尤其|此外|另外|同時|首先|其次|最後|總之|事實上|實際上|顯然|無論|只要|一旦|自從|直到/,'🔗']];
function wordIcon(w,vi){
  const r=ICON_RULES.find(([re])=>re.test(w.zh||''));
  if(r)return r[1];
  return (THEME_ART[vi>=0?vi:0]||THEME_ART[0])[0];
}
/* 每字一圖（issue #10/#11）：乾淨素底，只留單字主圖示。
   不使用網路圖片或外部素材，避免侵權；inline 生成不增加檔案體積。 */
const SCENE_PROPS={'💰':['🧾','🏦','📈','🪙'],'🤝':['📋','🗓️','💬','✍️'],'⚖️':['📜','🏛️','🔏','📑'],
'💻':['🖱️','⌨️','📱','🔌'],'✈️':['🧳','🎫','🗺️','🏨'],'🏢':['🔑','🛋️','🌆','🚪'],'🍽️':['☕','🥗','🍰','🧑‍🍳'],
'🏥':['💊','🩺','🌡️','🧴'],'🛍️':['🏷️','🧺','👕','🎁'],'📣':['📊','📰','🎯','📱'],'🏭':['⚙️','🔩','📦','🧪'],
'🚚':['📦','🏷️','🛣️','🏭'],'👥':['💼','📄','🎓','🏢'],'🗂️':['📎','🖨️','☎️','📅'],'🎪':['🎟️','🎤','🏆','🎈'],
'🛎️':['☎️','💬','⭐','📋'],'🕐':['📅','⏰','🌅','🌙'],'🌿':['☀️','🌧️','🌳','♻️'],'🎓':['📚','✏️','🏫','📖'],
'🚗':['🛣️','🚦','⛽','🅿️'],'📈':['📊','🎯','🔼','🔽'],'💡':['❗','🔍','⭐','🧩'],'👤':['💬','👥','📍','⭐'],
'📍':['🗺️','🧭','🏙️','🚏'],'💬':['📢','✉️','📝','👂'],'🧠':['💡','🎯','📝','🔍'],'🎯':['🏆','📈','✅','🛠️'],
'📄':['🗂️','✏️','📎','🖨️'],'⚠️':['🚨','🛑','🔧','📞'],'🤲':['📦','✉️','🤝','🎁'],'🔄':['↩️','🔧','✅','📋'],
'📌':['📊','🏷️','🔖','📋'],'🔗':['➡️','📌','💬','📝'],'⭐':['📚','🎯','💡','🏆'],'🔗2':['➡️']};
function wordSeed(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function wordArt(w,vi,cls){
  const icon=wordIcon(w,vi);
  return `<svg class="word-art ${cls||''}" viewBox="0 0 320 140" role="img" aria-label="${esc(w.word)} 單字圖" xmlns="http://www.w3.org/2000/svg"><text x="160" y="98" font-size="84" text-anchor="middle">${icon}</text></svg>`;
}


function renderVocab() {
  const s = store.get('srs', {});
  const all = D.vocab.flatMap(v => v.words.map(w => ({ ...w, theme: v.theme })));
  const due = all.filter(w => !s[w.word] || s[w.word].due <= Date.now()).length;
  main.innerHTML = `<div class="card"><h2>單字卡</h2>
    <p class="muted">商務主題單字卡。翻卡複習採間隔重複（SRS）五級評分：重來 &lt;10分、困難 1-2天、良好 3-5天、簡單 7天+、跳過不需複習。</p>
    ${voiceControlsHtml({ auto: true })}
    ${levelFilterHtml(all)}
    <div class="btn-row">
      <button class="btn-primary" onclick="startSrs()">開始複習（一輪 20 張）</button>
    </div><div id="srsArea"></div></div>
    ${savedWordsHtml()}
    <div class="grid">${D.vocab.map((v, vi) => {
      const dueN = v.words.filter(w => !s[w.word] || s[w.word].due <= Date.now()).length;
      const mastered = v.words.filter(w => wordMastered(w, s)).length;
      return `<div class="card">${themeArt(vi)}<h3>${esc(v.theme)}</h3>
        ${levelBreakdownHtml(v.words)}
        ${trioHtml(v.words.length, dueN, mastered)}
        <div class="btn-row"><button onclick="startSrs(${vi})">練這個主題</button>
        <button onclick="renderWordList(${vi})">單字清單</button></div></div>`;
    }).join('')}</div>`;
}
function startSrs(themeIdx) {
  const s = store.get('srs', {});
  let pool = D.vocab.flatMap((v, vi) => v.words.map(w => ({ ...w, theme: v.theme, vi })));
  if (themeIdx == null) pool = pool.concat(store.get('savedWords', []).map(w => ({ ...w, theme: '生字庫', vi: -1 })));
  if (themeIdx != null) pool = pool.filter(w => w.vi === themeIdx);
  pool = byLevel(pool);
  pool.sort((a, b) => ((s[a.word]?.due || 0) - (s[b.word]?.due || 0)));
  pool = pool.filter(w => !s[w.word]?.skipped);
  srs = { queue: pool.slice(0, 20), idx: 0, flipped: false, stats: { again: 0, hard: 0, good: 0, easy: 0, skip: 0 }, kind: 'vocab' };
  renderFlash();
  document.getElementById('srsArea').scrollIntoView({ behavior: 'smooth' });
}

/* ---------- 詞性標註 ---------- */
const POS_ZH={'n.':'名詞','v.':'動詞','adj.':'形容詞','adv.':'副詞','prep.':'介系詞','conj.':'連接詞','pron.':'代名詞'};
const POS_MAP={"bill": "n.", "cash": "n.", "cost": "n./v.", "debt": "n.", "fund": "n./v.", "gala": "n.", "host": "n./v.", "load": "n./v.", "loan": "n.", "sue": "v.", "tax": "n./v.", "detail": "n./v.", "energy": "n.", "invite": "v.", "mayor": "n.", "online": "adj./adv.", "relax": "v.", "venue": "n.", "vote": "n./v.", "waste": "n./v.", "checkout": "n.", "delegate": "v.", "delivery": "n.", "feedback": "n.", "fitness": "n.", "markdown": "n.", "postpone": "v.", "proposal": "n.", "recycle": "v.", "session": "n.", "subsidy": "n.", "summary": "n.", "therapy": "n.", "try on": "v.", "vaccine": "n.", "voucher": "n.", "witness": "n.", "zoning": "n.", "because of": "prep.", "in favor of": "prep.", "in honor of": "prep.", "in spite of": "prep.", "in terms of": "prep.", "instead of": "prep.", "owing to": "prep.", "prior to": "prep.", "thanks to": "prep.", "come up with": "v.", "for the sake of": "prep.", "in charge of": "prep.", "in contrast to": "prep.", "in control of": "prep.", "in danger of": "prep.", "in exchange for": "prep.", "in keeping with": "prep.", "in line with": "prep.", "in memory of": "prep.", "in relation to": "prep.", "in response to": "prep.", "in return for": "prep.", "in search of": "prep.", "in the event of": "prep.", "on behalf of": "prep.", "on the basis of": "prep.", "regardless of": "prep.", "with regard to": "prep.", "in accordance with": "prep.", "with respect to": "prep.", "desk": "n.", "file": "n./v.", "cabinet": "n.", "computer": "n.", "copier": "n.", "drawer": "n.", "folder": "n.", "monitor": "n./v.", "office": "n.", "printer": "n.", "screen": "n./v.", "server": "n.", "storage": "n.", "supply": "n./v.", "desk lamp": "n.", "document": "n./v.", "envelope": "n.", "furniture": "n.", "keyboard": "n.", "mailbox": "n.", "notebook": "n.", "password": "n.", "software": "n.", "telephone": "n.", "wireless": "adj.", "equipment": "n.", "stationery": "n.", "workstation": "n.", "hire": "v.", "shift": "n./v.", "staff": "n./v.", "agenda": "n.", "attendee": "n.", "benefit": "n./v.", "briefing": "n.", "contract": "n./v.", "deadline": "n.", "manager": "n.", "recruit": "v.", "resign": "v.", "retire": "v.", "skill": "n.", "applicant": "n.", "assignment": "n.", "candidate": "n.", "colleague": "n.", "department": "n.", "employee": "n.", "employer": "n.", "evaluate": "v.", "interview": "n./v.", "position": "n./v.", "qualify": "v.", "training": "n.", "vacancy": "n.", "experience": "n./v.", "performance": "n.", "probation": "n.", "promotion": "n.", "supervisor": "n.", "workplace": "n.", "responsibility": "n.", "audit": "n./v.", "account": "n./v.", "budget": "n./v.", "charge": "n./v.", "credit": "n./v.", "deposit": "n./v.", "income": "n.", "profit": "n./v.", "receipt": "n.", "salary": "n.", "balance": "n./v.", "dividend": "n.", "estimate": "n./v.", "expense": "n.", "finance": "n./v.", "interest": "n./v.", "invoice": "n./v.", "payment": "n.", "revenue": "n.", "transfer": "n./v.", "withdraw": "v.", "discount rate": "n.", "lease": "n./v.", "rent": "n./v.", "broker": "n.", "corridor": "n.", "heating": "n.", "lobby": "n./v.", "rooftop": "n.", "tenant": "n.", "appraisal": "n.", "commercial": "adj.", "elevator": "n.", "entrance": "n.", "facility": "n.", "floor plan": "n.", "landlord": "n.", "mortgage": "n.", "occupancy": "n.", "plumbing": "n.", "premises": "n.", "property": "n.", "stairwell": "n.", "utilities": "n.", "construction": "n.", "maintenance": "n.", "parking lot": "n.", "renovation": "n.", "security deposit": "n.", "square footage": "n.", "ventilation": "n.", "board": "v.", "fare": "n.", "gate": "n.", "hotel": "n.", "route": "n./v.", "seat": "n./v.", "tour": "n./v.", "trip": "n./v.", "airport": "n.", "arrival": "n.", "baggage": "n.", "booking": "n.", "cancel": "v.", "delay": "n./v.", "flight": "n.", "luggage": "n.", "ticket": "n./v.", "travel": "n./v.", "departure": "n.", "itinerary": "n.", "journey": "n.", "passenger": "n.", "passport": "n.", "platform": "n.", "terminal": "n.", "vehicle": "n.", "destination": "n.", "brand": "n./v.", "sales": "n.", "trend": "n.", "brochure": "n.", "campaign": "n.", "catalog": "n.", "consumer": "n.", "customer": "n.", "demand": "n./v.", "feature": "n./v.", "launch": "v.", "market": "n./v.", "product": "n.", "promote": "v.", "retail": "n./adj./v.", "sample": "n./v.", "target": "n./v.", "advertise": "v.", "competitor": "n.", "discount": "n./v.", "display": "n./v.", "loyalty": "n.", "purchase": "n./v.", "recommend": "v.", "survey": "n./v.", "wholesale": "adj./adv./n.", "merchandise": "n.", "flaw": "n.", "design": "n./v.", "formula": "n.", "patent": "n./v.", "testing": "n.", "upgrade": "n./v.", "benchmark": "n./v.", "consensus": "n.", "criterion": "n.", "develop": "v.", "efficiency": "n.", "engineer": "n./v.", "hypothesis": "n.", "laboratory": "n.", "prototype": "n.", "research": "n./v.", "standard": "n./adj.", "breakthrough": "n.", "calibration": "n.", "compliance": "n.", "durability": "n.", "experiment": "n./v.", "improvement": "n.", "innovation": "n.", "invention": "n.", "certification": "n.", "label": "n./v.", "ship": "v.", "assemble": "v.", "defect": "n./v.", "import": "n./v.", "machine": "n./v.", "process": "n./v.", "produce": "n./v.", "stock": "n./v.", "component": "n.", "deliver": "v.", "export": "n./v.", "factory": "n.", "inventory": "n./v.", "material": "n./adj.", "package": "n./v.", "shipment": "n.", "supplier": "n.", "transport": "n./v.", "warehouse": "n.", "distribution": "n.", "inspection": "n.", "manufacture": "v.", "production": "n.", "quality": "n./adj.", "quantity": "n.", "assembly line": "n.", "email": "n./v.", "link": "n./v.", "login": "n.", "user": "n.", "access": "n./v.", "backup": "n./adj.", "browser": "n.", "database": "n.", "device": "n.", "digital": "adj.", "install": "v.", "program": "n./v.", "system": "n.", "upload": "n.", "download": "n.", "internet": "n.", "network": "n./v.", "settings": "n.", "website": "n.", "application": "n.", "security": "n.", "issue": "n./v.", "assist": "v.", "refund": "n./v.", "repair": "n.", "replace": "v.", "respond": "v.", "return": "n./v.", "support": "n./v.", "apologize": "v.", "available": "adj.", "complaint": "n.", "exchange": "n./v.", "guarantee": "n./v.", "inquiry": "n.", "request": "n./v.", "service": "n./v.", "warranty": "n.", "clause": "n.", "consent": "n./v.", "dispute": "n./v.", "enforce": "v.", "license": "n./v.", "party": "n.", "permit": "n./v.", "renew": "v.", "agreement": "n.", "amendment": "n.", "attorney": "n.", "evidence": "n.", "lawsuit": "n.", "penalty": "n.", "plaintiff": "n.", "signatory": "n.", "terminate": "v.", "trademark": "n./v.", "violate": "v.", "liability": "n.", "litigation": "n.", "obligation": "n.", "regulation": "n.", "settlement": "n.", "confidentiality": "n.", "grant": "n./v.", "agency": "n.", "council": "n.", "citizen": "n.", "election": "n.", "emission": "n.", "preserve": "v.", "prohibit": "v.", "environment": "n.", "legislation": "n.", "pollution": "n.", "sustainable": "adj.", "municipality": "n.", "requirement": "n.", "chef": "n.", "diner": "n.", "menu": "n.", "catering": "n.", "cuisine": "n.", "dessert": "n.", "entree": "n.", "napkin": "n.", "recipe": "n.", "appetizer": "n.", "auditorium": "n.", "banquet": "n.", "beverage": "n.", "ceremony": "n.", "festival": "n.", "gratuity": "n.", "ingredient": "n.", "portion": "n.", "refreshment": "n.", "diet": "n./v.", "habit": "n.", "meal": "n.", "rest": "n./v.", "sleep": "n./v.", "clinic": "n.", "doctor": "n./v.", "health": "n.", "exercise": "n./v.", "hospital": "n.", "insurance": "n.", "medicine": "n.", "pharmacy": "n.", "symptom": "n.", "treatment": "n.", "vitamin": "n.", "aisle": "n.", "shelf": "n.", "barcode": "n.", "bargain": "n./v.", "basket": "n.", "browse": "v.", "cashier": "n.", "counter": "n./v.", "coupon": "n.", "outlet": "n.", "queue": "n./v.", "assortment": "n.", "boutique": "n."};
const PHRASE_POS={'介系詞片語':'介系詞片語','動詞片語':'動詞片語','be + 形容詞 + 介系詞':'形容詞片語','商務慣用語':'副詞片語','連接與轉折':'連接片語','搭配詞':'動詞搭配'};
const PHRASE_POS_EX={'out of stock':'形容詞片語','in stock':'形容詞片語','on sale':'形容詞片語','up to date':'形容詞片語','out of date':'形容詞片語','in demand':'形容詞片語','free of charge':'形容詞／副詞片語','even though':'連接詞片語','provided that':'連接詞片語','as long as':'連接詞片語','so that':'連接詞片語','as soon as':'連接詞片語','by the time':'連接詞片語','namely':'副詞','in order to':'介系詞片語','rather than':'介系詞／連接詞片語'};
function posLabel(w){
  if(srs&&srs.kind==='phrase')return PHRASE_POS_EX[w.word]||PHRASE_POS[w.theme]||'片語';
  const found=[...String(w.zh||'').matchAll(/(?:^|[；;]\s*)(n\.|v\.|adj\.|adv\.|prep\.|conj\.|pron\.)/g)].map(x=>x[1]);
  const codes=[...new Set(found.length?found:(POS_MAP[w.word]||'').split('/').filter(Boolean))];
  if(!codes.length)return '';
  return codes.map(c=>POS_ZH[c]?POS_ZH[c]+' '+c:c).join('／');
}
function posHtml(w){const p=posLabel(w);return p?`<div class="pos-label">${esc(p)}</div>`:'';}

function renderFlash() {
  const el = document.getElementById('srsArea');
  if (!el) return;
  if (srs.idx >= srs.queue.length) {
    el.innerHTML = `<div class="explain"><b>本輪完成 🎉</b>
      重來 ${srs.stats.again} · 困難 ${srs.stats.hard} · 良好 ${srs.stats.good} · 簡單 ${srs.stats.easy} · 跳過 ${srs.stats.skip}。
      重來的已在本輪稍後重現；跳過的不再排入複習。</div>
      <div class="btn-row"><button class="btn-primary" onclick="${srs.kind === 'phrase' ? 'renderPhrases()' : 'renderVocab()'}">回${srs.kind === 'phrase' ? '片語' : '主題'}總覽</button></div>`;
    return;
  }
  const w = srs.queue[srs.idx];
  el.innerHTML = `
    <p class="muted" style="margin-top:16px">${esc(w.theme)} · 第 ${srs.idx + 1} / ${srs.queue.length} 張</p>
    <div class="progress-track"><div class="progress-fill" style="width:${srs.idx / srs.queue.length * 100}%"></div></div>
    <div class="flash-wrap"><div class="flash${srs.flipped ? ' flipped' : ''}" onclick="flipCard()">
      <div class="flash-face">
        ${levelCorner(w.level)}
        ${srs.kind==='vocab'&&w.vi>=0?`<div class="flash-art">${wordArt(w,w.vi)}</div>`:''}
        <div class="word">${esc(w.word)}</div>
        ${posHtml(w)}
        ${w.example?`<div class="example"><span class="example-label">例句</span>${esc(w.example)}</div>`:''}
        <button class="speak-btn" onclick="event.stopPropagation();speak('${esc(w.word).replace(/'/g, "\\'")}')">🔊 發音</button>
        <div class="muted small">點卡片翻面看釋義</div>
      </div>
      <div class="flash-face flash-back">
        ${levelCorner(w.level)}
        <div class="word-icon" aria-hidden="true">${srs.kind==='vocab'?wordIcon(w,w.vi):'🔗'}</div>
        <div class="zh">${esc(w.zh)}</div>
        ${w.example?`<div class="example"><span class="example-label">例句</span>${esc(w.example)}</div>`:''}
        <button class="speak-btn" onclick="event.stopPropagation();speak(srs.queue[srs.idx].word)">🔊 單字發音</button>
        <button class="speak-btn" onclick="event.stopPropagation();speak(srs.queue[srs.idx].example)">🔊 朗讀例句</button>
      </div>
    </div></div>
    ${srs.flipped ? `<div class="grade-row">
        <button class="grade-again" onclick="gradeSrs('again')">重來<br><span class="small">&lt; 10分</span></button>
        <button class="grade-hard" onclick="gradeSrs('hard')">困難<br><span class="small">1-2天</span></button>
        <button class="grade-good" onclick="gradeSrs('good')">良好<br><span class="small">3-5天</span></button>
        <button class="grade-easy" onclick="gradeSrs('easy')">簡單<br><span class="small">7天+</span></button>
        <button class="grade-skip" onclick="gradeSrs('skip')">跳過<br><span class="small">不需複習</span></button>
      </div>`
      : `<div class="btn-row"><button class="btn-primary" onclick="flipCard()">顯示釋義</button></div>`}`;
}
function flipCard() {
  srs.flipped = !srs.flipped;
  renderFlash();
  if (srs.flipped && autoSpeak) {
    const w = srs.queue[srs.idx];
    speak(w.example ? `${w.word}. ${w.example}` : w.word);
  }
}
function gradeInterval(g, cur) {
  const iv = (cur && cur.interval) || 0;
  if (g === 'hard') return iv >= 4 ? 2 : 1;
  if (g === 'good') return iv >= 7 ? 5 : iv >= 3 ? 4 : 3;
  if (g === 'easy') return Math.min(Math.max(7, Math.round(iv * 2.5)), 60);
  return 0;
}
function gradeSrs(g) {
  const key = srs.kind === 'phrase' ? 'phraseSrs' : 'srs';
  const s = store.get(key, {});
  const w = srs.queue[srs.idx];
  const cur = s[w.word] || { interval: 0, seen: 0 };
  const now = Date.now();
  if (g === 'again') {
    s[w.word] = { interval: 0, due: now + 10 * 60e3, seen: (cur.seen || 0) + 1, grade: g };
    srs.queue.splice(Math.min(srs.idx + 4, srs.queue.length), 0, w);
  } else if (g === 'skip') {
    s[w.word] = { interval: 3650, due: now + 3650 * 864e5, seen: (cur.seen || 0) + 1, grade: g, skipped: true };
  } else {
    const interval = gradeInterval(g, cur);
    s[w.word] = { interval, due: now + interval * 864e5, seen: (cur.seen || 0) + 1, grade: g };
  }
  store.set(key, s);
  srs.stats[g]++;
  srs.idx++; srs.flipped = false;
  renderFlash();
}
function renderWordList(vi) {
  const v = D.vocab[vi];
  main.innerHTML = `<div class="card">${themeArt(vi,'theme-art-banner')}<h2>${esc(v.theme)}</h2>
    ${levelBreakdownHtml(v.words)}
    ${voiceControlsHtml({ auto: true })}
    <input type="search" id="wordSearch" placeholder="搜尋英文或中文…" oninput="filterWords(${vi})">
    <div id="wordTable" style="margin-top:12px"></div>
    <div class="btn-row"><button onclick="go('vocab')">← 回單字卡</button>
    <button class="btn-primary" onclick="go('vocab');setTimeout(()=>startSrs(${vi}),50)">練這個主題</button></div></div>`;
  filterWords(vi);
}
function wordExample(vi, word) {
  const w = D.vocab[vi].words.find(x => x.word === word);
  return w ? w.example : '';
}
function filterWords(vi) {
  const kw = (document.getElementById('wordSearch').value || '').toLowerCase();
  const words = byLevel(D.vocab[vi].words).filter(w =>
    !kw || w.word.toLowerCase().includes(kw) || w.zh.includes(kw));
  document.getElementById('wordTable').innerHTML = words.length
    ? `<table><tr><th>單字</th><th>釋義</th><th>例句</th><th></th></tr>${words.map(w =>
      `<tr><td><span class="word-art-thumb" aria-hidden="true">${wordArt(w,vi)}</span><b>${esc(w.word)}</b>${levelBadge(w.level)}</td><td>${esc(w.zh)}</td><td>${esc(w.example)}</td>
       <td><button class="speak-btn" title="單字發音" onclick="speak('${esc(w.word).replace(/'/g, "\\'")}')">🔊 單字</button>
       <button class="speak-btn" title="例句發音" onclick="speak(wordExample(${vi},'${esc(w.word).replace(/'/g, "\\'")}'))">🔊 例句</button></td></tr>`).join('')}</table>`
    : '<p class="muted">查無符合的單字。</p>';
}


/* ---------- 固定片語 ---------- */
function renderPhrases() {
  const s = store.get('phraseSrs', {});
  const all = allPhrases();
  const due = all.filter(i => !s[i.phrase] || s[i.phrase].due <= Date.now()).length;
  main.innerHTML = `<div class="card"><h2>固定片語</h2>
    <p class="muted">${(D.phrases || []).length} 類、共 ${all.length} 個必考片語。翻卡複習採間隔重複（SRS）五級評分：重來 &lt;10分、困難 1-2天、良好 3-5天、簡單 7天+、跳過不需複習。</p>
    ${coreBadgeHtml(JSON.stringify(D.phrases || []), '片語例句')}
    ${coreChipsHtml(JSON.stringify(D.phrases || []), 16)}
    <div class="btn-row"><button onclick="goCoreFastTrack()">核心詞庫例句克漏字加練</button></div>
    ${voiceControlsHtml({ auto: true })}
    <div class="btn-row">
      ${levelFilterHtml(all)}
      <button class="btn-primary" onclick="startPhraseSrs()">開始複習（今日到期 ${due} 個，一輪 20 張）</button>
    </div><div id="srsArea"></div></div>
    <div class="grid">${(D.phrases || []).map((c, ci) => {
      const dueN = c.items.filter(i => !s[i.phrase] || s[i.phrase].due <= Date.now()).length;
      const mastered = c.items.filter(i => s[i.phrase] && (s[i.phrase].skipped || (s[i.phrase].interval || 0) >= 7)).length;
      return `<div class="card"><h3>${esc(c.category)}</h3>
        ${levelBreakdownHtml(c.items)}
        ${trioHtml(c.items.length, dueN, mastered)}
        <div class="btn-row"><button onclick="startPhraseSrs(${ci})">練這一類</button>
        <button onclick="renderPhraseList(${ci})">片語清單</button></div></div>`;
    }).join('')}</div>`;
}
function startPhraseSrs(catIdx) {
  const s = store.get('phraseSrs', {});
  let pool = (D.phrases || []).flatMap((c, ci) => c.items.map(i =>
    ({ word: i.phrase, zh: i.zh, example: i.example, theme: c.category, vi: ci, level: i.level })));
  if (catIdx != null) pool = pool.filter(i => i.vi === catIdx);
  pool = byLevel(pool);
  pool.sort((a, b) => ((s[a.word]?.due || 0) - (s[b.word]?.due || 0)));
  pool = pool.filter(w => !s[w.word]?.skipped);
  srs = { queue: pool.slice(0, 20), idx: 0, flipped: false, stats: { again: 0, hard: 0, good: 0, easy: 0, skip: 0 }, kind: 'phrase' };
  renderFlash();
  document.getElementById('srsArea').scrollIntoView({ behavior: 'smooth' });
}
function renderPhraseList(ci) {
  const c = D.phrases[ci];
  main.innerHTML = `<div class="card"><h2>${esc(c.category)}（${c.items.length} 個）</h2>
    ${voiceControlsHtml({ auto: true })}
    <input type="search" id="phraseSearch" placeholder="搜尋英文或中文…" oninput="filterPhrases(${ci})">
    <div id="phraseTable" style="margin-top:12px"></div>
    <div class="btn-row"><button onclick="go('phrases')">← 回固定片語</button>
    <button class="btn-primary" onclick="go('phrases');setTimeout(()=>startPhraseSrs(${ci}),50)">練這一類</button></div></div>`;
  filterPhrases(ci);
}
function phraseExample(ci, phrase) {
  const i = D.phrases[ci].items.find(x => x.phrase === phrase);
  return i ? i.example : '';
}
function filterPhrases(ci) {
  const kw = (document.getElementById('phraseSearch').value || '').toLowerCase();
  const items = byLevel(D.phrases[ci].items).filter(i =>
    !kw || i.phrase.toLowerCase().includes(kw) || i.zh.includes(kw));
  document.getElementById('phraseTable').innerHTML = items.length
    ? `<table><tr><th>片語</th><th>釋義</th><th>例句</th><th></th></tr>${items.map(i =>
      `<tr><td><b>${esc(i.phrase)}</b>${levelBadge(i.level)}</td><td>${esc(i.zh)}</td><td>${esc(i.example)}</td>
       <td><button class="speak-btn" title="片語發音" onclick="speak('${esc(i.phrase).replace(/'/g, "\\'")}')">🔊 片語</button>
       <button class="speak-btn" title="例句發音" onclick="speak(phraseExample(${ci},'${esc(i.phrase).replace(/'/g, "\\'")}'))">🔊 例句</button></td></tr>`).join('')}</table>`
    : '<p class="muted">查無符合的片語。</p>';
}

/* ---------- 文法 ---------- */
function renderGrammar() {
  const gp = store.get('grammarProgress', {});
  main.innerHTML = `<div class="card"><h2>核心文法（${D.grammar.length} 單元）</h2>
    <p class="muted">先讀講解，再做小測；點選選項立即顯示對錯與正確答案。考點分基本/進階，先攻基本盤。</p>
    ${coreBadgeHtml(JSON.stringify(D.grammar || []), '文法講解與小測')}
    <div class="btn-row"><button onclick="goCoreFastTrack()">用 核心詞庫例句練 Part 5 克漏字</button></div></div>` +
    D.grammar.map((g, gi) => {
      const done = g.quiz.filter((_, qi) => gp[gi + '-' + qi]).length;
      const pts = g.points || [];
      const basic = pts.filter(pt => pt.level !== '進階').length;
      const pct = g.quiz.length ? Math.round(done / g.quiz.length * 100) : 0;
      const openFirst = gi === D.grammar.findIndex((gg, i) => gg.quiz.some((_, qi) => !gp[i + '-' + qi]));
      return `<details class="card"${openFirst ? ' open' : ''}>
      <summary>${gi + 1}. ${esc(g.title)}<span class="muted small">（考點 ${pts.length}：基本 ${basic}／進階 ${pts.length - basic}；小測 ${done}/${g.quiz.length} · Mastery ${pct}%）</span></summary>
      ${trioHtml(g.quiz.length, g.quiz.length - done, done)}
      ${pts.length ? `<p>${pts.map(pt => `<span class="chip ${pt.level === '進階' ? 'chip-adv' : ''}">${esc(pt.name)} · ${esc(pt.level)}</span>`).join(' ')}</p>` : ''}
      <p>${esc(g.body)}</p>
      ${coreChipsHtml(JSON.stringify(g), 10)}
      ${g.quiz.map((q, qi) => `<p class="question" style="font-size:16px">${qi + 1}. ${esc(q[0])}</p>
        <div id="g${gi}q${qi}">${q[1].map((o, j) =>
          `<button class="opt" onclick="grammarPick(${gi},${qi},${j})"><span class="letter">${'ABCD'[j]}</span>${esc(o)}</button>`).join('')}
        </div><div id="g${gi}q${qi}fb"></div>`).join('')}
    </details>`; }).join('');
}
function grammarPick(gi, qi, j) {
  const q = D.grammar[gi].quiz[qi];
  const ok = j === q[2];
  if (ok) { const gp = store.get('grammarProgress', {}); gp[gi + '-' + qi] = 1; store.set('grammarProgress', gp); }
  document.querySelectorAll(`#g${gi}q${qi} .opt`).forEach((el, k) => {
    el.classList.remove('correct', 'incorrect');
    if (k === q[2]) el.classList.add('correct');
    else if (k === j) el.classList.add('incorrect');
  });
  document.getElementById(`g${gi}q${qi}fb`).innerHTML = (ok
    ? `<p class="correct">✓ 正確：${'ABCD'[q[2]]}. ${esc(q[1][q[2]])}，符合本單元「${esc(D.grammar[gi].title)}」的規則。</p>`
    : `<p class="wrong">✗ 不對，你選 ${'ABCD'[j]}. ${esc(q[1][j])}；正確是 ${'ABCD'[q[2]]}. ${esc(q[1][q[2]])}。回看上方講解的規則再想一次。</p>`)
    + `<div class="btn-row">${sentenceSpeakHtml(fillBlank(q[0], q[1][q[2]]), '朗讀完整句')}</div>`;
}

/* ---------- 字根 ---------- */
function renderRoots() {
  const seen = store.get('rootsSeen', {});
  const seenN = D.roots.filter(r => seen[r[0]]).length;
  main.innerHTML = `<div class="card"><h2>字根心智圖（${D.roots.length} 組）</h2>
    ${trioHtml(D.roots.length, D.roots.length - seenN, seenN)}
    <p class="muted">點字根卡展開衍生字並標記已學；來源語言標示幫助記憶錨點。標「核心」的例詞屬核心詞庫，優先記。</p>
    ${coreBadgeHtml(JSON.stringify(D.roots || []), '字根例詞')}
    <div class="btn-row"><button class="${rootsOnlyCore ? 'btn-primary' : ''}" onclick="toggleRootsOnlyCore()">${rootsOnlyCore ? '顯示全部字根' : '只看含 核心例詞的字根'}</button></div>
    <input type="search" id="rootSearch" placeholder="搜尋字根、含義或例詞…" oninput="filterRoots()">
    <div class="grid" id="rootGrid" style="margin-top:14px"></div></div>`;
  filterRoots();
}
function toggleRoot(root) {
  const seen = store.get('rootsSeen', {});
  seen[root] = 1; store.set('rootsSeen', seen);
  const el = document.getElementById('root-' + root.replace(/[^a-z0-9]/gi, '_'));
  if (el) el.classList.toggle('open');
}
function filterRoots() {
  const kw = (document.getElementById('rootSearch').value || '').toLowerCase();
  const seen = store.get('rootsSeen', {});
  const roots = D.roots.filter(r => (!kw || r.join(' ').toLowerCase().includes(kw)) &&
    (!rootsOnlyCore || String(r[2]).split(',').some(w => CORE_BY_WORD[w.trim().toLowerCase()])));
  document.getElementById('rootGrid').innerHTML = roots.length
    ? roots.map(r => {
        const words = String(r[2]).split(',').map(x => x.trim()).filter(Boolean);
        return `<div class="card root-card" id="root-${esc(r[0].replace(/[^a-z0-9]/gi, '_'))}"
          onclick="toggleRoot('${esc(r[0]).replace(/'/g, "")}')">
        <div class="root-word">${esc(r[0])} ${seen[r[0]] ? '<span class="correct small">✓ 已學</span>' : ''}</div>
        <p><b>${esc(r[1])}</b>${r[3] ? ` <span class="tag">${esc(r[3])}語源</span>` : ''}
        <span class="muted small">${words.length} 個衍生字，點開看</span></p>
        <p class="root-words">${words.map(w =>
          `<span class="chip">${esc(w)}${CORE_BY_WORD[w.toLowerCase()] ? ' · 核心' : ''}</span>`).join(' ')}</p></div>`;
      }).join('')
    : '<p class="muted">查無符合的字根。</p>';
}

/* ---------- 小遊戲 ---------- */
let game = null;
function renderGame() {
  const excluded = store.get('gameExcluded', []);
  main.innerHTML = `<div class="card"><h2>單字快答遊戲</h2>
    <p class="muted">答對的單字自動退出題池（已排除 ${excluded.length} 詞），
    題池越練越精準；答對 +10 分、連對加分，超時視同答錯。題池即 核心詞庫本體。</p>
    <div class="game-params">
      <label>模式 <select id="gpMode">
        <option value="meaning">看字選義</option>
        <option value="listen-zh">聽音選義（播放發音選釋義）</option>
        <option value="listen-spell">聽音選拼字（播放發音選單字）</option></select></label>
      <label>每題秒數 <select id="gpSec"><option>3</option><option selected>5</option><option>8</option><option>12</option></select></label>
      <label>題數 <select id="gpCount"><option>10</option><option selected>20</option><option>30</option></select></label>
      <label>難度 <select id="gpDiff">
        <option value="easy">簡單（學過的詞）</option>
        <option value="mid" selected>中等（全部詞彙）</option>
        <option value="hard">困難（長字優先）</option></select></label>
    </div>
    ${levelFilterHtml(D.vocab.flatMap(v => v.words))}
    ${voiceControlsHtml({ feedback: true })}
    <div class="btn-row"><button class="btn-primary" onclick="startGame()">開始遊戲</button>
    ${excluded.length ? `<button onclick="localStorage.removeItem('gameExcluded');renderGame()">重置題池（還原 ${excluded.length} 詞）</button>` : ''}
    </div><div id="gameArea"></div></div>`;
}
function gamePool(diff) {
  const excluded = new Set(store.get('gameExcluded', []));
  const srsData = store.get('srs', {});
  let all = byLevel(D.vocab.flatMap(v => v.words)).filter(w => !excluded.has(w.word));
  if (diff === 'easy') { const seen = all.filter(w => srsData[w.word]); if (seen.length >= 10) all = seen; }
  if (diff === 'hard') { const long = all.filter(w => w.word.length >= 8); if (long.length >= 10) all = long; }
  return all;
}
function startGame() {
  stopTimers();
  const sec = Number(document.getElementById('gpSec')?.value || 5);
  const count = Number(document.getElementById('gpCount')?.value || 20);
  const diff = document.getElementById('gpDiff')?.value || 'mid';
  const mode = document.getElementById('gpMode')?.value || 'meaning';
  game = { score: 0, streak: 0, best: 0, sec, total: count, diff, mode,
    done: 0, correct: 0, wrongWords: [], cur: null, locked: false, left: sec, used: new Set() };
  nextGameQ();
}
function nextGameQ() {
  if (!game || game.done >= game.total) return endGame();
  const pool = gamePool(game.diff).filter(w => !game.used.has(w.word));
  const all = D.vocab.flatMap(v => v.words);
  if (!pool.length) return endGame(true);
  const w = pool[Math.floor(Math.random() * pool.length)];
  game.used.add(w.word);
  const spell = game.mode === 'listen-spell';
  const distract = [];
  while (distract.length < 3) {
    const c = all[Math.floor(Math.random() * all.length)];
    const val = spell ? c.word : c.zh;
    if (val !== (spell ? w.word : w.zh) && !distract.includes(val)) distract.push(val);
  }
  const options = [...distract, spell ? w.word : w.zh].sort(() => Math.random() - 0.5);
  game.cur = { w, options, answer: options.indexOf(spell ? w.word : w.zh) };
  game.locked = false; game.left = game.sec;
  document.getElementById('gameArea').innerHTML = `
    <div class="q-head" style="margin-top:16px">
      <span class="timer">⏱ <span id="gameTimer">${game.left}</span> 秒</span>
      <span>第 ${game.done + 1} / ${game.total} 題 · 分數 <b>${game.score}</b> · 連對 <b>${game.streak}</b></span>
    </div>
    <div class="progress-track" style="margin:10px 0">
      <div class="progress-fill" id="gameBar" style="width:100%"></div></div>
    ${game.mode === 'meaning'
      ? `<p class="question" style="font-size:30px;text-align:center">${esc(w.word)}
      <button class="speak-btn" title="單字發音" onclick="speak(game.cur.w.word)">🔊</button></p>`
      : `<p class="question" style="font-size:22px;text-align:center">🎧 聽發音，選${spell ? '正確拼字' : '正確釋義'}
      <button class="btn-primary" onclick="speak(game.cur.w.word)">▶ 播放發音</button>
      <button onclick="speak(game.cur.w.word,0.6)">慢速重播</button></p>
      <p class="muted small" style="text-align:center">口音：${accentName(accent)}${accent === 'random' ? '（每次播放隨機）' : ''} · 語速：${voiceRate === 'slow' ? '慢速' : '正常'}，可在遊戲設定更改。</p>`}
    ${options.map((o, j) => `<button class="opt" id="gopt${j}" onclick="gamePick(${j})">
      <span class="letter">${'ABCD'[j]}</span>${esc(o)}</button>`).join('')}`;
  stopTimers();
  if (game.mode !== 'meaning') speak(w.word);
  const started = Date.now();
  addTimer(() => {
    if (!game || game.locked) return;
    game.left = Math.max(0, game.sec - (Date.now() - started) / 1000);
    const el = document.getElementById('gameTimer');
    const bar = document.getElementById('gameBar');
    if (el) el.textContent = Math.ceil(game.left);
    if (bar) bar.style.width = (game.left / game.sec * 100) + '%';
    if (game.left <= 0) gamePick(-1);
  }, 100);
}
function gamePick(j) {
  if (!game || game.locked) return;
  game.locked = true;
  const ok = j === game.cur.answer;
  document.querySelectorAll('[id^="gopt"]').forEach((el, k) => {
    if (k === game.cur.answer) el.classList.add('correct');
    else if (k === j) el.classList.add('incorrect');
  });
  game.done++;
  if (ok) {
    game.correct++;
    game.streak++; game.best = Math.max(game.best, game.streak);
    game.score += 10 + Math.min(game.streak - 1, 5) * 2;
    const excluded = store.get('gameExcluded', []);
    if (!excluded.includes(game.cur.w.word)) { excluded.push(game.cur.w.word); store.set('gameExcluded', excluded); }
  } else {
    game.streak = 0;
    game.wrongWords.push(game.cur.w);
  }
  if (gameSpeakFeedback) speak(game.cur.w.word);
  setTimeout(() => { if (game && currentView === 'game') nextGameQ(); }, gameSpeakFeedback ? 1500 : 700);
}
function endGame(poolEmpty) {
  stopTimers();
  const el = document.getElementById('gameArea');
  if (!el || !game) return;
  const excluded = store.get('gameExcluded', []);
  el.innerHTML = `<div class="explain"><b>${poolEmpty ? '題池已練完！' : '遊戲結束！'}</b>
    答對 ${game.correct} / ${game.done} 題，總分 ${game.score}，最高連對 ${game.best}。
    已排除題池累計 ${excluded.length} 詞。</div>
    ${game.wrongWords.length ? `<h3>答錯/超時的單字</h3>
      <table><tr><th>單字</th><th>釋義</th><th>例句</th></tr>
      ${game.wrongWords.map(w => `<tr><td><b>${esc(w.word)}</b>
        <button class="speak-btn" title="單字發音" onclick="speak('${esc(w.word).replace(/'/g, "\\'")}')">🔊</button></td>
        <td>${esc(w.zh)}</td><td>${esc(w.example)} ${sentenceSpeakHtml(w.example, '朗讀例句')}</td></tr>`).join('')}
      </table>` : '<p class="correct">全部答對，太強了！</p>'}
    <div class="btn-row"><button class="btn-primary" onclick="renderGame()">再來一局（調整參數）</button>
    <button onclick="go('vocab')">去複習單字卡</button></div>`;
  game = null;
}

/* ---------- 錯題本 ---------- */
function renderWrong() {
  const wrong = store.get('wrong', []);
  main.innerHTML = `<div class="card"><h2>錯題本（${wrong.length} 題）</h2>
    ${wrong.length
      ? `<p class="muted">重練答對後可標記已掌握移出；逐選項說明點開查看。</p>
         <div class="btn-row"><button class="btn-primary" onclick="retryWrong()">重練錯題</button>
         <button onclick="if(confirm('確定清空錯題本？')){localStorage.removeItem('wrong');renderWrong()}">清空</button></div>`
      : '<p class="muted">尚無錯題。完成模擬試題後，答錯的題目會自動收錄到這裡。</p>'}
    </div>` +
    wrong.map((q, i) => `<div class="card">
      <div class="q-head"><span class="tag">${PART_NAMES[q.part]}</span>
        <span class="muted small">收錄 ${esc(q.date || '')}</span></div>
      ${q.prompt ? `<div class="passage">${esc(q.prompt)}</div>` : ''}
      <p class="question">${esc(q.question)}</p>
      <p>正確答案：<b>${'ABCD'[q.answer]}. ${esc(q.options[q.answer])}</b>
      ${q.your != null ? `　<span class="wrong">你選 ${'ABCD'[q.your]}. ${esc(q.options[q.your])}</span>` : ''}</p>
      <div class="explain"><b>解說：</b>${esc(q.explanation)}</div>
      ${questionSpeakHtml(q)}
      ${coreChipsHtml([q.prompt, q.question, ...(q.options || [])].join(' '), 12)}
      ${guideLinkHtml(q)}
      <details><summary>逐選項說明</summary>${optionNotesHtml(q)}</details>
      <div class="btn-row"><button onclick="masterWrong(${i})">✓ 已掌握，移出錯題本</button></div>
    </div>`).join('');
}
function masterWrong(i) {
  const wrong = store.get('wrong', []);
  wrong.splice(i, 1);
  store.set('wrong', wrong);
  renderWrong();
}
function retryWrong() {
  const wrong = store.get('wrong', []);
  if (!wrong.length) return;
  test = { mode: 'retry', qs: wrong.map((q, i) => shuffleQuestion({ ...q, _id: i })), idx: 0, answers: {}, flags: {}, seconds: 0, answerMode, revealed: {} };
  stopTimers();
  addTimer(() => {
    test.seconds++;
    const el = document.getElementById('timer');
    if (el) el.textContent = fmt(test.seconds);
  }, 1000);
  renderQuestion();
}

/* ---------- 成績分析 ---------- */
function renderScores() {
  const scores = store.get('scores', []);
  if (!scores.length) {
    main.innerHTML = `<div class="card"><h2>成績分析</h2>
      <p class="muted">尚無紀錄。完成一回模擬試題後，這裡會顯示歷次成績與各 Part 弱點。</p>
      <div class="btn-row"><button class="btn-primary" onclick="go('test')">去做模擬試題</button></div></div>`;
    return;
  }
  const pcts = scores.map(s => Math.round(s.score / s.total * 100));
  const W = 640, H = 200, pad = 34;
  const x = i => pad + (scores.length === 1 ? (W - pad * 2) / 2 : i * (W - pad * 2) / (scores.length - 1));
  const y = p => H - pad - p / 100 * (H - pad * 2);
  const points = pcts.map((p, i) => `${x(i)},${y(p)}`).join(' ');
  const last = scores[scores.length - 1];
  const partRows = last.byPart
    ? Object.keys(last.byPart).sort().map(p => ({
        label: 'Part ' + p, correct: last.byPart[p][0], total: last.byPart[p][1],
        weak: last.byPart[p][1] > 0 && last.byPart[p][0] / last.byPart[p][1] < 0.6
      }))
    : [];
  const weakest = partRows.filter(r => r.total > 0)
    .sort((a, b) => a.correct / a.total - b.correct / b.total)[0];
  main.innerHTML = `<div class="card"><h2>成績分析</h2>
    <h3>歷次正確率</h3>
    <div class="chart-wrap"><svg width="${W}" height="${H}" role="img" aria-label="歷次正確率折線圖" style="max-width:100%">
      <line x1="${pad}" y1="${y(0)}" x2="${W - pad}" y2="${y(0)}" stroke="var(--border)"/>
      <line x1="${pad}" y1="${y(50)}" x2="${W - pad}" y2="${y(50)}" stroke="var(--border)" stroke-dasharray="4 4"/>
      <line x1="${pad}" y1="${y(100)}" x2="${W - pad}" y2="${y(100)}" stroke="var(--border)" stroke-dasharray="4 4"/>
      <text x="4" y="${y(100) + 4}" fill="var(--muted)" font-size="12">100%</text>
      <text x="10" y="${y(50) + 4}" fill="var(--muted)" font-size="12">50%</text>
      ${scores.length > 1 ? `<polyline points="${points}" fill="none" stroke="var(--primary)" stroke-width="2.5"/>` : ''}
      ${pcts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p)}" r="4.5" fill="var(--primary)"/>
        <text x="${x(i)}" y="${y(p) - 10}" text-anchor="middle" fill="var(--text)" font-size="12" font-weight="700">${p}%</text>`).join('')}
    </svg></div>
    ${partRows.length ? `<h3 style="margin-top:18px">最近一回各 Part 正確率</h3>${barsHtml(partRows)}
      ${weakest ? `<div class="explain"><b>弱點提醒：</b>${PART_NAMES[weakest.label.slice(5)]} 目前正確率最低
        （${Math.round(weakest.correct / weakest.total * 100)}%），建議先用「依 Part 練習」加強這一 Part，
        再回錯題本看逐選項說明。</div>` : ''}` : ''}
    <h3 style="margin-top:18px">紀錄明細</h3>
    <table><tr><th>日期</th><th>模式</th><th>分數</th><th>正確率</th><th>用時</th></tr>
    ${scores.slice().reverse().map(s => `<tr><td>${esc(s.date)}</td>
      <td>${{ full: '完整一回', part: '依 Part', random: '隨機 20 題', retry: '錯題重練', phrase: '片語專練' }[s.mode] || esc(s.mode || '')}</td>
      <td>${s.score}/${s.total}</td><td>${Math.round(s.score / s.total * 100)}%</td>
      <td>${fmt(s.seconds || 0)}</td></tr>`).join('')}
    </table></div>`;
}


/* ---------- 作答中選字查詞 ---------- */
const wordDict = {};
D.vocab.forEach(v => v.words.forEach(w => { wordDict[w.word.toLowerCase()] = { ...w, theme: v.theme }; }));
function lookupWord(raw) {
  const w = String(raw || '').toLowerCase().replace(/[^a-z-]/g, '');
  if (!w || w.length < 2) return null;
  if (wordDict[w]) return wordDict[w];
  const variants = [w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, ''),
    w.replace(/ing$/, ''), w.replace(/ing$/, 'e'), w.replace(/ed$/, ''), w.replace(/ed$/, 'e'),
    w.replace(/ly$/, ''), w.replace(/er$/, ''), w.replace(/est$/, '')];
  for (const v of variants) if (wordDict[v]) return wordDict[v];
  return null;
}
let lookupCurrent = null;
function showLookup(raw) {
  hideLookup();
  const hit = lookupWord(raw);
  const clean = String(raw || '').trim().replace(/[^A-Za-z-]/g, '');
  if (!clean) return;
  lookupCurrent = hit || { word: clean.toLowerCase(), zh: '（詞庫未收錄，可先收藏）', example: '' };
  const saved = store.get('savedWords', []);
  const already = saved.some(x => x.word === lookupCurrent.word);
  const div = document.createElement('div');
  div.id = 'lookupPop'; div.className = 'lookup-pop';
  div.innerHTML = `<div class="lookup-head"><b>${esc(lookupCurrent.word)}</b>
      ${lookupCurrent.theme ? `<span class="tag">${esc(lookupCurrent.theme)}</span>` : ''}
      <button class="speak-btn" onclick="speak(lookupCurrent.word)">🔊 發音</button>
      <button class="speak-btn" onclick="hideLookup()">✕</button></div>
    <p>${esc(lookupCurrent.zh)}</p>
    ${lookupCurrent.example ? `<p class="muted">${esc(lookupCurrent.example)}</p>` : ''}
    <div class="btn-row">${already
      ? '<span class="correct">✓ 已在生字庫</span>'
      : '<button class="btn-primary" onclick="saveLookup()">＋ 加入生字庫（進 SRS 複習）</button>'}</div>`;
  document.body.appendChild(div);
}
function hideLookup() { const el = document.getElementById('lookupPop'); if (el) el.remove(); }
function saveLookup() {
  if (!lookupCurrent) return;
  const saved = store.get('savedWords', []);
  if (!saved.some(x => x.word === lookupCurrent.word)) {
    saved.push({ word: lookupCurrent.word, zh: lookupCurrent.zh, example: lookupCurrent.example || '' });
    store.set('savedWords', saved);
  }
  const s = store.get('srs', {});
  if (!s[lookupCurrent.word]) { s[lookupCurrent.word] = { interval: 1, due: Date.now(), seen: 0 }; store.set('srs', s); }
  showLookup(lookupCurrent.word);
}
document.addEventListener('mouseup', () => {
  if (currentView !== 'test') return;
  const sel = String(window.getSelection() || '').trim();
  if (sel && sel.split(/\s+/).length <= 2 && /[A-Za-z]/.test(sel)) showLookup(sel.split(/\s+/)[0]);
});
document.addEventListener('touchend', () => {
  if (currentView !== 'test') return;
  setTimeout(() => {
    const sel = String(window.getSelection() || '').trim();
    if (sel && sel.split(/\s+/).length <= 2 && /[A-Za-z]/.test(sel)) showLookup(sel.split(/\s+/)[0]);
  }, 80);
});

/* ---------- 快速衝刺 fast-track ---------- */
const FAST_Q = [{"explain": "名詞 presentation 前需用形容詞修飾。", "level": 1, "mode": "詞性", "options": ["clear", "clearly", "clarity", "clearing"], "q": "The manager gave a ____ presentation to the clients.", "zh": "經理向客戶做了一場清楚的簡報。"}, {"explain": "修飾動詞 speaks 需用副詞。", "level": 1, "mode": "詞性", "options": ["fluently", "fluent", "fluency", "fluents"], "q": "She speaks English ____ during meetings.", "zh": "她在會議中流利地說英語。"}, {"explain": "to 後面接動詞原形。", "level": 1, "mode": "詞性", "options": ["complete", "completion", "completely", "completeness"], "q": "We need to ____ the report today.", "zh": "我們今天需要完成這份報告。"}, {"explain": "冠詞與形容詞後需接名詞。", "level": 1, "mode": "詞性", "options": ["success", "succeed", "successful", "successfully"], "q": "The project was a great ____.", "zh": "這個專案非常成功。"}, {"explain": "名詞 employee 前需用形容詞。", "level": 1, "mode": "詞性", "options": ["reliable", "rely", "reliability", "reliably"], "q": "He is a ____ employee.", "zh": "他是一名可靠的員工。"}, {"explain": "修飾動詞 read 需用副詞。", "level": 1, "mode": "詞性", "options": ["carefully", "careful", "carefulness", "care"], "q": "Please read the instructions ____.", "zh": "請仔細閱讀說明。"}, {"explain": "名詞 decision 前需用形容詞。", "level": 1, "mode": "詞性", "options": ["quick", "quickly", "quickness", "quicken"], "q": "They made a ____ decision.", "zh": "他們做了一個迅速的決定。"}, {"explain": "助動詞 will 後接動詞原形。", "level": 1, "mode": "詞性", "options": ["expand", "expansion", "expansive", "expansively"], "q": "The company will ____ its office next month.", "zh": "公司下個月將擴建辦公室。"}, {"explain": "所有格後作主詞需用名詞。", "level": 1, "mode": "詞性", "options": ["confidence", "confident", "confidently", "confide"], "q": "Her ____ impressed the interviewers.", "zh": "她的自信讓面試官印象深刻。"}, {"explain": "修飾動詞 increased 需用副詞。", "level": 1, "mode": "詞性", "options": ["significantly", "significant", "significance", "signify"], "q": "Sales increased ____ last quarter.", "zh": "上季銷售額大幅增加。"}, {"explain": "名詞 opportunity 前需用形容詞。", "level": 1, "mode": "詞性", "options": ["important", "importance", "importantly", "import"], "q": "This is an ____ opportunity for our team.", "zh": "這是我們團隊的一個重要機會。"}, {"explain": "所有格 your 後需接名詞。", "level": 1, "mode": "詞性", "options": ["patience", "patient", "patiently", "impatient"], "q": "Thank you for your ____ during the delay.", "zh": "感謝您在延誤期間的耐心。"}, {"explain": "名詞 analysis 前需用形容詞。", "level": 2, "mode": "詞性", "options": ["detailed", "detail", "detailedly", "detailing"], "q": "We need a ____ analysis of the market.", "zh": "我們需要一份詳細的市場分析。"}, {"explain": "修飾動詞 worked 需用副詞。", "level": 2, "mode": "詞性", "options": ["efficiently", "efficient", "efficiency", "efficiencies"], "q": "The team worked ____ to meet the deadline.", "zh": "團隊有效率地工作以趕上期限。"}, {"explain": "Please 後接動詞原形表示請求。", "level": 2, "mode": "詞性", "options": ["submit", "submission", "submissive", "submissively"], "q": "Please ____ your application by Friday.", "zh": "請在週五前提交申請。"}, {"explain": "此處作主詞需用名詞。", "level": 2, "mode": "詞性", "options": ["satisfaction", "satisfy", "satisfactory", "satisfactorily"], "q": "Customer ____ is our top priority.", "zh": "客戶滿意度是我們的首要任務。"}, {"explain": "名詞 report 前需用形容詞。", "level": 2, "mode": "詞性", "options": ["financial", "finance", "financially", "financier"], "q": "Please review the ____ report.", "zh": "請審閱財務報告。"}, {"explain": "修飾動詞 responded 需用副詞。", "level": 2, "mode": "詞性", "options": ["promptly", "prompt", "promptness", "prompting"], "q": "She responded ____ to the complaint.", "zh": "她迅速回應了投訴。"}, {"explain": "will 後接動詞原形。", "level": 2, "mode": "詞性", "options": ["approve", "approval", "approvingly", "approvable"], "q": "The director will ____ the budget.", "zh": "主任將核准預算。"}, {"explain": "形容詞 steady 後需接名詞。", "level": 2, "mode": "詞性", "options": ["growth", "grow", "grown", "growing"], "q": "The company reported steady ____ last year.", "zh": "公司去年報告了穩定的成長。"}, {"explain": "名詞 seats 前需用形容詞。", "level": 2, "mode": "詞性", "options": ["available", "availability", "avail", "availably"], "q": "There are no ____ seats on this flight.", "zh": "這班飛機沒有可用座位。"}, {"explain": "修飾動詞 handled 需用副詞。", "level": 2, "mode": "詞性", "options": ["professionally", "professional", "profession", "professionalism"], "q": "He handled the complaint ____.", "zh": "他專業地處理了投訴。"}, {"explain": "冠詞 a 後需接名詞。", "level": 2, "mode": "詞性", "options": ["decision", "decide", "decisive", "decisively"], "q": "We must make a ____ today.", "zh": "我們今天必須做出決定。"}, {"explain": "名詞 staff 前需用形容詞。", "level": 2, "mode": "詞性", "options": ["additional", "addition", "additionally", "add"], "q": "We need ____ staff for the event.", "zh": "活動需要額外的人員。"}, {"explain": "名詞 review 前需用形容詞。", "level": 3, "mode": "詞性", "options": ["comprehensive", "comprehension", "comprehensively", "comprehend"], "q": "The report provides a ____ review of sales.", "zh": "報告提供了全面的銷售回顧。"}, {"explain": "will 後接動詞原形。", "level": 3, "mode": "詞性", "options": ["negotiate", "negotiation", "negotiable", "negotiator"], "q": "They will ____ the contract tomorrow.", "zh": "他們明天將協商合約。"}, {"explain": "修飾比較級 lower 需用副詞。", "level": 3, "mode": "詞性", "options": ["considerably", "considerable", "consideration", "consider"], "q": "Prices are ____ lower this month.", "zh": "本月價格大幅降低。"}, {"explain": "形容詞 full 後需接名詞。", "level": 3, "mode": "詞性", "options": ["responsibility", "responsible", "responsibly", "respond"], "q": "She takes full ____ for the project.", "zh": "她對專案負全責。"}, {"explain": "名詞 meeting 前需用形容詞。", "level": 3, "mode": "詞性", "options": ["productive", "product", "productively", "productivity"], "q": "We had a ____ meeting this morning.", "zh": "我們今早開了一場有成效的會議。"}, {"explain": "to 後接動詞原形。", "level": 3, "mode": "詞性", "options": ["implement", "implementation", "implementable", "implementer"], "q": "The firm plans to ____ a new system.", "zh": "公司計畫導入新系統。"}, {"explain": "定冠詞 the 後作受詞需用名詞。", "level": 3, "mode": "詞性", "options": ["accuracy", "accurate", "accurately", "accurateness"], "q": "Please check the ____ of the data.", "zh": "請檢查資料的準確性。"}, {"explain": "修飾形容詞 closed 需用副詞。", "level": 3, "mode": "詞性", "options": ["temporarily", "temporary", "temporariness", "temporize"], "q": "The office will be ____ closed on Monday.", "zh": "辦公室週一將暫時關閉。"}, {"explain": "名詞 salary 前需用形容詞。", "level": 3, "mode": "詞性", "options": ["competitive", "compete", "competition", "competitively"], "q": "We offer a ____ salary.", "zh": "我們提供具競爭力的薪資。"}, {"explain": "情態動詞 can 後接動詞原形。", "level": 3, "mode": "詞性", "options": ["authorize", "authorization", "authoritative", "authoritatively"], "q": "Only managers can ____ payments.", "zh": "只有經理可以授權付款。"}, {"explain": "此處作受詞需用名詞。", "level": 3, "mode": "詞性", "options": ["attendance", "attend", "attentive", "attentively"], "q": "The policy improved employee ____.", "zh": "這項政策改善了員工出勤率。"}, {"explain": "修飾動詞 follow 需用副詞。", "level": 3, "mode": "詞性", "options": ["strictly", "strict", "strictness", "stricter"], "q": "Staff must follow safety rules ____.", "zh": "員工必須嚴格遵守安全規定。"}, {"explain": "名詞 increase 前需用形容詞。", "level": 4, "mode": "詞性", "options": ["substantial", "substance", "substantially", "substantiate"], "q": "There was a ____ increase in revenue.", "zh": "營收有大幅增加。"}, {"explain": "will 後接動詞原形。", "level": 4, "mode": "詞性", "options": ["evaluate", "evaluation", "evaluative", "evaluatively"], "q": "We will ____ employee performance annually.", "zh": "我們將每年評估員工績效。"}, {"explain": "名詞 allocation 前需用形容詞。", "level": 4, "mode": "詞性", "options": ["efficient", "efficiency", "efficiently", "efficaciousness"], "q": "The plan ensures ____ allocation of resources.", "zh": "此計畫確保資源的有效配置。"}, {"explain": "修飾形容詞 successful 需用副詞。", "level": 4, "mode": "詞性", "options": ["remarkably", "remarkable", "remark", "remarking"], "q": "The campaign was ____ successful.", "zh": "這場行銷活動非常成功。"}, {"explain": "to 後接動詞原形。", "level": 4, "mode": "詞性", "options": ["strengthen", "strength", "strong", "strongly"], "q": "We aim to ____ our partnership.", "zh": "我們致力於強化合作關係。"}, {"explain": "名詞 supplier 前需用形容詞。", "level": 4, "mode": "詞性", "options": ["dependable", "depend", "dependence", "dependably"], "q": "They chose a ____ supplier.", "zh": "他們選擇了一家可靠的供應商。"}, {"explain": "修飾動詞 reduced 需用副詞。", "level": 4, "mode": "詞性", "options": ["substantially", "substantial", "substance", "substantiate"], "q": "The new process ____ reduced costs.", "zh": "新流程大幅降低了成本。"}, {"explain": "形容詞 written 後需接名詞。", "level": 4, "mode": "詞性", "options": ["approval", "approve", "approvingly", "approvable"], "q": "We need written ____ before proceeding.", "zh": "進行前我們需要書面核准。"}, {"explain": "名詞 planning 前需用形容詞。", "level": 4, "mode": "詞性", "options": ["strategic", "strategy", "strategically", "strategist"], "q": "The board discussed ____ planning.", "zh": "董事會討論了策略規劃。"}, {"explain": "Please 後接動詞原形。", "level": 4, "mode": "詞性", "options": ["prioritize", "priority", "prior", "prioritization"], "q": "Please ____ urgent tasks first.", "zh": "請優先處理緊急任務。"}, {"explain": "修飾動詞 meets 需用副詞。", "level": 4, "mode": "詞性", "options": ["consistently", "consistent", "consistency", "consist"], "q": "She ____ meets her deadlines.", "zh": "她一貫地達成期限。"}, {"explain": "比較級形容詞 greater 後需接名詞。", "level": 4, "mode": "詞性", "options": ["flexibility", "flexible", "flexibly", "flexing"], "q": "Employees need greater ____ in scheduling.", "zh": "員工在排程上需要更大的彈性。"}, {"explain": "名詞 attention 前需用形容詞。", "level": 5, "mode": "詞性", "options": ["meticulous", "meticulously", "meticulousness", "meticulosity"], "q": "The auditor paid ____ attention to details.", "zh": "稽核員非常細心地注意細節。"}, {"explain": "will 後接動詞原形。", "level": 5, "mode": "詞性", "options": ["scrutinize", "scrutiny", "scrutinizingly", "scrutinizer"], "q": "Accountants will ____ every invoice.", "zh": "會計人員將仔細檢查每張發票。"}, {"explain": "修飾動詞 sent 需用副詞。", "level": 5, "mode": "詞性", "options": ["inadvertently", "inadvertent", "inadvertence", "inadvertency"], "q": "He ____ sent the email to the wrong client.", "zh": "他不小心把電郵寄給了錯誤的客戶。"}, {"explain": "定冠詞 the 後作受詞需用名詞。", "level": 5, "mode": "詞性", "options": ["feasibility", "feasible", "feasibly", "feasibleness"], "q": "We must assess the ____ of the plan.", "zh": "我們必須評估計畫的可行性。"}, {"explain": "名詞 requirements 前需用形容詞。", "level": 5, "mode": "詞性", "options": ["stringent", "stringently", "stringency", "stringentness"], "q": "The factory follows ____ safety requirements.", "zh": "工廠遵循嚴格的安全要求。"}, {"explain": "Please 後接動詞原形。", "level": 5, "mode": "詞性", "options": ["expedite", "expedition", "expeditious", "expeditiously"], "q": "Please ____ delivery of the parts.", "zh": "請加快零件的交付。"}, {"explain": "修飾過去分詞 approved 需用副詞。", "level": 5, "mode": "詞性", "options": ["provisionally", "provisional", "provision", "provisionallys"], "q": "The proposal was ____ approved.", "zh": "提案已暫時核准。"}, {"explain": "定冠詞 the 後作受詞需用名詞。", "level": 5, "mode": "詞性", "options": ["confidentiality", "confidential", "confidentially", "confide"], "q": "Staff must maintain the ____ of client records.", "zh": "員工必須維護客戶紀錄的保密性。"}, {"explain": "名詞 growth 前需用形容詞。", "level": 5, "mode": "詞性", "options": ["unprecedented", "unprecedently", "unprecedentedness", "precedent"], "q": "The company achieved ____ growth.", "zh": "公司達成了前所未有的成長。"}, {"explain": "to 後接動詞原形。", "level": 5, "mode": "詞性", "options": ["consolidate", "consolidation", "consolidatedly", "consolidator"], "q": "They plan to ____ two departments.", "zh": "他們計畫合併兩個部門。"}, {"explain": "修飾動詞 communicated 需用副詞。", "level": 5, "mode": "詞性", "options": ["transparently", "transparent", "transparency", "transparence"], "q": "Management communicated ____ with employees.", "zh": "管理層與員工透明地溝通。"}, {"explain": "名詞 tool 前需用形容詞。", "level": 5, "mode": "詞性", "options": ["indispensable", "indispensability", "indispensably", "dispense"], "q": "This software is an ____ tool for analysts.", "zh": "這套軟體是分析師不可或缺的工具。"}, {"explain": "Yesterday 表示過去時間，需用過去式。", "level": 1, "mode": "時態", "options": ["submitted", "submits", "submit", "will submit"], "q": "Yesterday, the manager ____ the report.", "zh": "昨天經理提交了報告。"}, {"explain": "Right now 表示正在進行，需用現在進行式。", "level": 1, "mode": "時態", "options": ["is meeting", "meets", "met", "will meet"], "q": "Right now, she ____ a client.", "zh": "她現在正在會見客戶。"}, {"explain": "tonight 的未來安排在此用 will 加原形。", "level": 1, "mode": "時態", "options": ["will send", "sent", "sends", "send"], "q": "I ____ you the file tonight.", "zh": "我今晚會把檔案寄給你。"}, {"explain": "持續至今的期間需用現在完成式。", "level": 2, "mode": "時態", "options": ["has worked", "works", "worked", "will work"], "q": "She ____ here for five years and still enjoys the job.", "zh": "她已在這裡工作五年，仍然喜歡這份工作。"}, {"explain": "過去某時正在進行的動作需用過去進行式。", "level": 2, "mode": "時態", "options": ["was speaking", "speaks", "spoken", "speak"], "q": "While the manager ____, the phone rang.", "zh": "經理說話時，電話響了。"}, {"explain": "過去某時之前已完成需用過去完成式。", "level": 2, "mode": "時態", "options": ["had started", "starts", "start", "will start"], "q": "By the time we arrived, the meeting ____.", "zh": "我們到達時，會議已經開始了。"}, {"explain": "第一類條件句的 if 子句用現在式。", "level": 3, "mode": "時態", "options": ["submit", "submitted", "submits", "will submit"], "q": "If you ____ the form today, we will process it tomorrow.", "zh": "如果你今天提交表格，我們明天會處理。"}, {"explain": "過去被動語態用 was 加過去分詞。", "level": 3, "mode": "時態", "options": ["was prepared", "prepares", "prepare", "preparing"], "q": "The report ____ by the assistant yesterday.", "zh": "報告昨天由助理準備好了。"}, {"explain": "未來某時前完成需用未來完成式。", "level": 4, "mode": "時態", "options": ["will have finished", "finishes", "finished yesterday", "finish"], "q": "By five tomorrow, she ____ the proposal.", "zh": "到明天五點，她將已完成提案。"}, {"explain": "suggest that 後的虛擬語氣用動詞原形。", "level": 4, "mode": "時態", "options": ["arrive", "arrives", "arrived", "arriving"], "q": "He suggested that the employee ____ earlier.", "zh": "他建議該員工提早到達。"}, {"explain": "Hardly 置於句首時需倒裝並用過去完成式。", "level": 5, "mode": "時態", "options": ["had the meeting started", "the meeting had started", "has the meeting start", "the meeting starts"], "q": "Hardly ____ when the alarm rang.", "zh": "會議才剛開始，警報就響了。"}, {"explain": "持續到未來某時的動作需用未來完成進行式。", "level": 5, "mode": "時態", "options": ["will have been working", "works", "worked yesterday", "work"], "q": "By the end of this year, she ____ here for a decade.", "zh": "到今年年底，她將已在此工作十年。"}, {"explain": "星期幾之前用介系詞 on。", "level": 1, "mode": "介系詞", "options": ["on", "in", "at", "for"], "q": "The meeting is ____ Monday.", "zh": "會議在星期一舉行。"}, {"explain": "城市名稱之前用介系詞 in。", "level": 1, "mode": "介系詞", "options": ["in", "on", "at", "by"], "q": "Our office is ____ Taipei.", "zh": "我們的辦公室在台北。"}, {"explain": "be interested in 是固定搭配。", "level": 1, "mode": "介系詞", "options": ["in", "on", "at", "for"], "q": "She is interested ____ marketing.", "zh": "她對行銷有興趣。"}, {"explain": "depend on 是固定搭配。", "level": 2, "mode": "介系詞", "options": ["on", "in", "at", "with"], "q": "Success depends ____ teamwork.", "zh": "成功取決於團隊合作。"}, {"explain": "be responsible for 表示負責某事。", "level": 2, "mode": "介系詞", "options": ["for", "of", "with", "to"], "q": "He is responsible ____ training new staff.", "zh": "他負責訓練新員工。"}, {"explain": "arrive at 用於特定地點。", "level": 2, "mode": "介系詞", "options": ["at", "in", "on", "for"], "q": "Please arrive ____ the office by nine.", "zh": "請九點前到達辦公室。"}, {"explain": "by 表示最遲期限。", "level": 3, "mode": "介系詞", "options": ["by", "until", "since", "during"], "q": "Please submit the form ____ Friday.", "zh": "請在週五前提交表格。"}, {"explain": "divide into 表示分成若干部分。", "level": 3, "mode": "介系詞", "options": ["into", "in", "on", "at"], "q": "Staff were divided ____ three teams.", "zh": "員工被分成三個團隊。"}, {"explain": "comply with 是固定搭配。", "level": 3, "mode": "介系詞", "options": ["with", "to", "for", "of"], "q": "All branches must comply ____ the regulations.", "zh": "所有分店都必須遵守規定。"}, {"explain": "be capable of 後接動名詞。", "level": 4, "mode": "介系詞", "options": ["of", "for", "with", "to"], "q": "She is capable ____ handling pressure.", "zh": "她有能力處理壓力。"}, {"explain": "in spite of 是固定片語。", "level": 4, "mode": "介系詞", "options": ["In", "On", "At", "By"], "q": "____ spite of the delay, the meeting continued.", "zh": "儘管延誤，會議仍繼續進行。"}, {"explain": "be attributed to 表示歸因於。", "level": 5, "mode": "介系詞", "options": ["to", "for", "with", "by"], "q": "The increase was attributed ____ stronger demand.", "zh": "這次增加歸因於更強的需求。"}, {"explain": "and 連接兩個並列動作。", "level": 1, "mode": "連接詞", "options": ["and", "but", "unless", "whereas"], "q": "She checked her email ____ replied to the client.", "zh": "她查看電郵並回覆了客戶。"}, {"explain": "but 表示前後語意轉折。", "level": 1, "mode": "連接詞", "options": ["but", "and", "because", "unless"], "q": "The budget was limited, ____ the project was approved.", "zh": "預算有限，但專案仍獲核准。"}, {"explain": "because 引導原因子句。", "level": 1, "mode": "連接詞", "options": ["because", "although", "unless", "whereas"], "q": "The flight was delayed ____ the weather was bad.", "zh": "班機因天氣惡劣而延誤。"}, {"explain": "Although 引導讓步子句。", "level": 2, "mode": "連接詞", "options": ["Although", "Because", "Unless", "Until"], "q": "____ the equipment was expensive, we bought it.", "zh": "雖然設備昂貴，我們還是買了。"}, {"explain": "If 引導條件子句。", "level": 2, "mode": "連接詞", "options": ["If", "Although", "Whereas", "Until"], "q": "____ you submit early, you will receive a discount.", "zh": "如果你提早提交，將獲得折扣。"}, {"explain": "unless 表示除非。", "level": 2, "mode": "連接詞", "options": ["unless", "because", "although", "whereas"], "q": "We cannot start ____ the manager approves the plan.", "zh": "除非經理核准計畫，否則我們無法開始。"}, {"explain": "While 表示兩個動作同時進行。", "level": 3, "mode": "連接詞", "options": ["While", "Unless", "Because", "Whereas"], "q": "____ she reviewed the contract, he prepared the slides.", "zh": "她審閱合約時，他準備了投影片。"}, {"explain": "since 引導起始時間子句。", "level": 3, "mode": "連接詞", "options": ["since", "unless", "although", "whereas"], "q": "Sales have risen ____ she joined the company.", "zh": "自她加入公司以來，銷售額上升了。"}, {"explain": "before 引導時間子句。", "level": 3, "mode": "連接詞", "options": ["before", "unless", "whereas", "although"], "q": "Review the agenda ____ the meeting starts.", "zh": "會議開始前先審閱議程。"}, {"explain": "until 表示持續到某時。", "level": 4, "mode": "連接詞", "options": ["until", "because", "although", "whereas"], "q": "Please wait here ____ the manager returns.", "zh": "請在此等候，直到經理回來。"}, {"explain": "whereas 表示兩者對比。", "level": 4, "mode": "連接詞", "options": ["whereas", "because", "unless", "until"], "q": "Sales rose in Asia, ____ they fell in Europe.", "zh": "亞洲銷售上升，而歐洲銷售下降。"}, {"explain": "provided that 引導條件子句。", "level": 5, "mode": "連接詞", "options": ["provided that", "although", "whereas", "until"], "q": "We will ship the goods ____ payment is received.", "zh": "只要收到付款，我們就會出貨。"}];
let ft = null;
function ftWrongStore() { return store.get('ftWrong', []); }
function allFastQuestions() { return [...FAST_Q, ...coreQuestions()]; }
function renderFastTrack() {
  const modes = [...new Set(allFastQuestions().map(q => q.mode))];
  const hist = ftWrongStore();
  main.innerHTML = `<div class="card"><h2>快速衝刺</h2>
    <p class="muted">限時連答，選完立刻看觀念解析；答錯自動進歷史錯題庫，可移除或歸為待考。</p>
    <div class="game-params">
      <label>Mode <select id="ftMode"><option value="">全部</option>${modes.map(m => `<option>${m}</option>`).join('')}</select></label>
      <label>Level <select id="ftLevel"><option value="0">全部</option>${[1,2,3,4,5].map(l => `<option value="${l}">Level ${l}</option>`).join('')}</select></label>
      <label>題數 <select id="ftCount"><option>10</option><option selected>20</option><option>30</option></select></label>
      <label>每題秒數 <select id="ftSec"><option>10</option><option selected>20</option><option>30</option><option value="0">不限時</option></select></label>
    </div>
    <p class="muted small">題庫含原創題與核心詞庫克漏字（由核心詞例句挖空生成），Level 1–5。</p>
    <div class="btn-row"><button class="btn-primary" onclick="startFastTrack()">開始衝刺</button>
    <button onclick="renderFtHistory()">歷史錯題庫（${hist.length}）</button></div>
    <div id="ftArea"></div></div>`;
}
function startFastTrack() {
  stopTimers();
  const mode = document.getElementById('ftMode')?.value || '';
  const level = Number(document.getElementById('ftLevel')?.value || 0);
  const count = Number(document.getElementById('ftCount')?.value || 20);
  const sec = Number(document.getElementById('ftSec')?.value ?? 20);
  let pool = allFastQuestions().filter(q => (!mode || q.mode === mode) && (!level || q.level === level));
  pool = [...pool].sort(() => Math.random() - 0.5).slice(0, count);
  if (!pool.length) { document.getElementById('ftArea').innerHTML = '<p class="muted">此組合無題目，請放寬篩選。</p>'; return; }
  ft = { qs: pool, idx: 0, sec, correct: 0, wrong: [], locked: false, curOpts: [], curAns: 0 };
  ftNext();
}
function ftNext() {
  if (!ft) return;
  if (ft.idx >= ft.qs.length) return ftEnd();
  const q = ft.qs[ft.idx];
  ft.curOpts = [...q.options].sort(() => Math.random() - 0.5);
  ft.curAns = ft.curOpts.indexOf(q.options[0]);
  ft.locked = false;
  document.getElementById('ftArea').innerHTML = `
    <div class="q-head" style="margin-top:16px"><span class="tag">Mode: ${esc(q.mode)}</span>
    <span class="tag">Level: ${q.level}</span>
    <span>第 ${ft.idx + 1} / ${ft.qs.length} 題 · 答對 ${ft.correct}</span>
    ${ft.sec ? `<span class="timer">⏱ <span id="ftTimer">${ft.sec}</span> 秒</span>` : ''}</div>
    <div class="progress-track" style="margin:10px 0"><div class="progress-fill" id="ftBar" style="width:100%"></div></div>
    <p class="question">${esc(q.q)}</p>
    ${ft.curOpts.map((o, j) => `<button class="opt" id="ftopt${j}" onclick="ftPick(${j})"><span class="letter">${'ABCD'[j]}</span>${esc(o)}</button>`).join('')}
    <div id="ftExplain"></div>`;
  stopTimers();
  if (ft.sec) {
    const started = Date.now();
    addTimer(() => {
      if (!ft || ft.locked) return;
      const left = Math.max(0, ft.sec - (Date.now() - started) / 1000);
      const el = document.getElementById('ftTimer'); const bar = document.getElementById('ftBar');
      if (el) el.textContent = Math.ceil(left);
      if (bar) bar.style.width = (left / ft.sec * 100) + '%';
      if (left <= 0) ftPick(-1);
    }, 100);
  }
}
function ftPick(j) {
  if (!ft || ft.locked) return;
  ft.locked = true; stopTimers();
  const q = ft.qs[ft.idx];
  const ok = j === ft.curAns;
  document.querySelectorAll('[id^="ftopt"]').forEach((el, k) => {
    if (k === ft.curAns) el.classList.add('correct'); else if (k === j) el.classList.add('incorrect');
    el.disabled = true;
  });
  if (ok) ft.correct++;
  else {
    ft.wrong.push(q);
    const hist = ftWrongStore();
    if (!hist.some(h => h.q === q.q)) { hist.push({ ...q, status: 'wrong', date: new Date().toISOString().slice(0, 10) }); store.set('ftWrong', hist); }
  }
  document.getElementById('ftExplain').innerHTML = `
    <div class="explain"><b>${ok ? '✓ 答對' : j < 0 ? '⏱ 超時' : '✗ 答錯'}。</b>
    正確答案：<b>${'ABCD'[ft.curAns]}. ${esc(q.options[0])}</b><br>
    ${esc(q.q.replace('____', q.options[0]))}<br><span class="muted">${esc(q.zh)}</span><br>
    💡 觀念解析：${esc(q.explain)}</div>
    <div class="btn-row">${sentenceSpeakHtml(fillBlank(q.q, q.options[0]), '朗讀完整句')}<button class="btn-primary" onclick="ft.idx++;ftNext()">${ft.idx + 1 >= ft.qs.length ? '看結果' : '下一題'}</button></div>`;
}
function ftCardHtml(q, i, histMode) {
  const opts = q.options;
  return `<div class="card"><div class="q-head"><span class="tag">Mode: ${esc(q.mode)}</span>
    <span class="tag">Level: ${q.level}</span>${q.status === 'pending' ? '<span class="tag">待考</span>' : ''}</div>
    <p class="question">${esc(q.q.replace('____', opts[0]))}</p>
    <p class="muted">${esc(q.zh)}</p>
    <div class="explain">💡 觀念解析<br>${esc(q.explain)}</div>
    <div class="btn-row">${sentenceSpeakHtml(fillBlank(q.q, opts[0]), '朗讀完整句')}</div>
    ${opts.map((o, j) => `<p class="${j === 0 ? 'correct' : 'muted'}">(${'ABCD'[j]}) ${esc(o)}${j === 0 ? ' ✓' : ''}</p>`).join('')}
    ${histMode ? `<div class="btn-row"><button onclick="ftRemove(${i})">移除錯題</button>
      <button onclick="ftTogglePending(${i})">${q.status === 'pending' ? '取消待考' : '歸為待考'}</button></div>` : ''}
    </div>`;
}
function ftEnd() {
  stopTimers();
  const area = document.getElementById('ftArea');
  if (!area || !ft) return;
  area.innerHTML = `<div class="explain"><b>衝刺結束！</b>答對 ${ft.correct} / ${ft.qs.length} 題。</div>
    <div class="btn-row"><button class="btn-primary" onclick="renderFastTrack()">再來一輪</button>
    <button onclick="renderFtHistory()">歷史錯題庫</button></div>
    ${ft.wrong.length ? '<h3>本輪錯題</h3>' + ft.wrong.map((q, i) => ftCardHtml(q, i, false)).join('') : '<p class="correct">全部答對！</p>'}`;
  ft = null;
}
function renderFtHistory() {
  stopTimers();
  const hist = ftWrongStore();
  main.innerHTML = `<div class="card"><h2>歷史錯題庫（${hist.length}）</h2>
    <div class="btn-row"><button onclick="go('fasttrack')">← 返回</button>
    ${hist.some(h => h.status === 'pending') ? `<button class="btn-primary" onclick="ftRetryPending()">重練待考（${hist.filter(h => h.status === 'pending').length}）</button>` : ''}
    ${hist.length ? `<button onclick="if(confirm('確定清空歷史錯題庫？')){localStorage.removeItem('ftWrong');renderFtHistory()}">清空</button>` : ''}</div>
    ${hist.length ? '' : '<p class="muted">尚無錯題。快速衝刺答錯會自動收錄。</p>'}</div>`
    + hist.map((q, i) => ftCardHtml(q, i, true)).join('');
}
function ftRemove(i) { const h = ftWrongStore(); h.splice(i, 1); store.set('ftWrong', h); renderFtHistory(); }
function ftTogglePending(i) { const h = ftWrongStore(); h[i].status = h[i].status === 'pending' ? 'wrong' : 'pending'; store.set('ftWrong', h); renderFtHistory(); }
function ftRetryPending() {
  const qs = ftWrongStore().filter(h => h.status === 'pending');
  if (!qs.length) return;
  go('fasttrack');
  ft = { qs: [...qs].sort(() => Math.random() - 0.5), idx: 0, sec: 0, correct: 0, wrong: [], locked: false, curOpts: [], curAns: 0 };
  ftNext();
}

/* ---------- 語法快手 syntax-swiper ---------- */
const SWIPER_S = [{"explain": "主詞 The manager 為單數，現在簡單式動詞用 sends，正確。", "level": 1, "ok": true, "s": "The manager sends a weekly report to the team."}, {"explain": "主詞 He 為第三人稱單數，don't 應改為 doesn't。", "level": 1, "ok": false, "s": "He don't check his email every morning."}, {"explain": "時間點 nine 前用介系詞 at，正確。", "level": 1, "ok": true, "s": "Our office opens at nine in the morning."}, {"explain": "主詞 employees 為複數，is 應改為 are。", "level": 1, "ok": false, "s": "The employees is in the conference room."}, {"explain": "主詞 She 為單數，動詞用 has，正確。", "level": 1, "ok": true, "s": "She has a meeting with a client today."}, {"explain": "report 以子音音素開頭，冠詞 an 應改為 a。", "level": 1, "ok": false, "s": "I need an report for the meeting."}, {"explain": "主詞 They 為複數，動詞用原形 work，正確。", "level": 1, "ok": true, "s": "They work in the marketing department."}, {"explain": "星期幾前用介系詞 on，in 應改為 on。", "level": 1, "ok": false, "s": "The meeting starts in Monday morning."}, {"explain": "祈使句以動詞原形 send 開頭，正確。", "level": 1, "ok": true, "s": "Please send the invoice to me by email."}, {"explain": "taller 已是比較級，不可再加 more，應刪除 more。", "level": 1, "ok": false, "s": "She is more taller than her assistant."}, {"explain": "樓層前用介系詞 on，正確。", "level": 1, "ok": true, "s": "The new printer is on the second floor."}, {"explain": "主詞 They 為複數，was 應改為 were。", "level": 1, "ok": false, "s": "They was late for the interview."}, {"explain": "last week 表示過去時間，動詞用過去式 visited，正確。", "level": 2, "ok": true, "s": "We visited the factory last week."}, {"explain": "助動詞 will 後接動詞原形，meets 應改為 meet。", "level": 2, "ok": false, "s": "We will meets the client tomorrow."}, {"explain": "next month 表示未來，will launch 用法正確。", "level": 2, "ok": true, "s": "The company will launch a new product next month."}, {"explain": "last week 為過去時間，go 應改為過去式 went。", "level": 2, "ok": false, "s": "He go to Tokyo last week."}, {"explain": "比較級 longer 後接 than，正確。", "level": 2, "ok": true, "s": "This report is longer than the previous one."}, {"explain": "bigger 已是比較級，不可再加 more，應刪除 more。", "level": 2, "ok": false, "s": "This office is more bigger than the old one."}, {"explain": "ago 與過去式 finished 搭配，正確。", "level": 2, "ok": true, "s": "He finished the project two days ago."}, {"explain": "didn't 後接動詞原形，went 應改為 go。", "level": 2, "ok": false, "s": "She didn't went to the seminar."}, {"explain": "表示增減幅度用介系詞 by，正確。", "level": 2, "ok": true, "s": "Our sales increased by ten percent last quarter."}, {"explain": "sooner 已是比較級，不可再加 more，應刪除 more。", "level": 2, "ok": false, "s": "The deadline is more sooner than expected."}, {"explain": "be going to 後接動詞原形 present，正確。", "level": 2, "ok": true, "s": "She is going to present the plan tomorrow."}, {"explain": "since 2020 表示持續至今，應改為 have been working。", "level": 2, "ok": false, "s": "I am working here since 2020."}, {"explain": "現在完成被動式 has been submitted 用法正確。", "level": 3, "ok": true, "s": "The report has been submitted to the director."}, {"explain": "主詞 documents 為複數，has 應改為 have。", "level": 3, "ok": false, "s": "The documents has been signed by the manager."}, {"explain": "since 後接起始時間點 2021，與現在完成式搭配正確。", "level": 3, "ok": true, "s": "We have worked with this supplier since 2021."}, {"explain": "現在完成式需用過去分詞，went 應改為 gone。", "level": 3, "ok": false, "s": "We have went to the trade show twice."}, {"explain": "過去被動式 was postponed 用法正確。", "level": 3, "ok": true, "s": "The meeting was postponed because of the storm."}, {"explain": "被動式需用過去分詞，launch 應改為 launched。", "level": 3, "ok": false, "s": "The product was launch last month."}, {"explain": "情態動詞 must 後接動詞原形 wear，正確。", "level": 3, "ok": true, "s": "Employees must wear ID cards in the building."}, {"explain": "must 後直接接動詞原形，應刪除 to。", "level": 3, "ok": false, "s": "He must to submit the form today."}, {"explain": "情態動詞 can 後接動詞原形 reduce，正確。", "level": 3, "ok": true, "s": "The new system can reduce processing time."}, {"explain": "can 後接動詞原形，speaks 應改為 speak。", "level": 3, "ok": false, "s": "She can speaks three languages."}, {"explain": "already 置於 has 與過去分詞 reviewed 之間，正確。", "level": 3, "ok": true, "s": "She has already reviewed the contract."}, {"explain": "three years 為一段期間，since 應改為 for。", "level": 3, "ok": false, "s": "They have worked here since three years."}, {"explain": "關係代名詞 who 指人並作主詞，正確。", "level": 4, "ok": true, "s": "The employee who joined last month is very efficient."}, {"explain": "先行詞 manager 為人，which 應改為 who。", "level": 4, "ok": false, "s": "The manager which called you is in a meeting."}, {"explain": "第一條件句：If 子句用現在式，主要子句用 will，正確。", "level": 4, "ok": true, "s": "If we lower the price, more customers will buy the product."}, {"explain": "條件句的 If 子句不用 will，will see 應改為 see。", "level": 4, "ok": false, "s": "If I will see him tomorrow, I will tell him the news."}, {"explain": "suggest 後接動名詞 postponing，正確。", "level": 4, "ok": true, "s": "She suggested postponing the meeting until Friday."}, {"explain": "suggest 後應接動名詞，to postpone 應改為 postponing。", "level": 4, "ok": false, "s": "She suggested to postpone the meeting until Friday."}, {"explain": "decide 後接不定詞 to hire，正確。", "level": 4, "ok": true, "s": "We decided to hire two additional engineers."}, {"explain": "decide 後應接不定詞，hiring 應改為 to hire。", "level": 4, "ok": false, "s": "We decided hiring two additional engineers."}, {"explain": "關係代名詞 that 指物 report 並作受詞，正確。", "level": 4, "ok": true, "s": "The report that you requested is ready."}, {"explain": "despite 後不加 of，應刪除 of，或改用 in spite of。", "level": 4, "ok": false, "s": "Despite of the delay, the project was completed on time."}, {"explain": "although 引導讓步子句，後接完整子句，正確。", "level": 4, "ok": true, "s": "Although sales declined, profits remained stable."}, {"explain": "主詞 information 為不可數名詞，were 應改為 was。", "level": 4, "ok": false, "s": "The information that you gave me were useful."}, {"explain": "與過去事實相反的條件句省略 if 並倒裝，Had we known 用法正確。", "level": 5, "ok": true, "s": "Had we known about the delay, we would have informed the clients earlier."}, {"explain": "had 後需用過去分詞，knew 應改為 known。", "level": 5, "ok": false, "s": "Had we knew about the delay, we would have informed the clients earlier."}, {"explain": "request that 子句用假設語氣，動詞用原形 be，正確。", "level": 5, "ok": true, "s": "The board requested that the budget be revised before Friday."}, {"explain": "insist that 子句用假設語氣，goes 應改為原形 go。", "level": 5, "ok": false, "s": "The manager insisted that he goes to the conference."}, {"explain": "Not only 置於句首需倒裝，did sales increase 用法正確。", "level": 5, "ok": true, "s": "Not only did sales increase, but customer satisfaction also improved."}, {"explain": "Not only 置於句首需倒裝，應改為 Not only did sales increase。", "level": 5, "ok": false, "s": "Not only sales increased, but customer satisfaction also improved."}, {"explain": "分詞構句 having been reviewed 表示被動且先完成，正確。", "level": 5, "ok": true, "s": "The proposal, having been reviewed by legal, was approved."}, {"explain": "proposal 是被審查，應改為被動式 Having been reviewed。", "level": 5, "ok": false, "s": "Having reviewed by legal, the proposal was approved."}, {"explain": "essential that 子句用假設語氣，動詞用原形 submit，正確。", "level": 5, "ok": true, "s": "It is essential that every employee submit the form on time."}, {"explain": "essential that 子句用假設語氣，submits 應改為原形 submit。", "level": 5, "ok": false, "s": "It is essential that every employee submits the form on time."}, {"explain": "與未來假設相反的條件句省略 if 並倒裝，Were the company to expand 用法正確。", "level": 5, "ok": true, "s": "Were the company to expand overseas, it would need more staff."}, {"explain": "倒裝假設句型為 Were + 主詞 + to + 原形，expands 應改為 to expand。", "level": 5, "ok": false, "s": "Were the company expands overseas, it would need more staff."}];
let sw = null;
function renderSwiper() {
  main.innerHTML = `<div class="card"><h2>語法快手 Syntax Swiper</h2>
    <p class="muted">訓練直覺反射：正確向右滑（或按 ✓），有錯誤向左滑（或按 ✗）。漏答視同錯誤！
    正式測驗無改錯題型，本單元為輔助；「核心詞例句用字」練 Part 5/6 選詞，優先於純文法句。</p>
    <div class="game-params">
      <label>⏱️ 每題作答時間 <select id="swSec"><option>3</option><option selected>5</option><option>8</option><option>12</option></select> 秒</label>
      <label>📝 本回題數 <select id="swCount"><option>10</option><option selected>20</option><option>30</option></select></label>
      <label>來源 <select id="swSource">
        <option value="core">核心詞例句用字（核心詞整合）</option>
        <option value="orig">原創文法句 60</option>
        <option value="mix">混合</option></select></label>
      <label>挑戰模式 <select id="swMode"><option value="all">全部 Level</option>
        ${[1,2,3,4,5].map(l => `<option value="${l}">Level ${l}</option>`).join('')}
        <option value="hard">高階（Level 4–5）</option></select></label>
    </div>
    <p class="muted small">原創文法句與核心詞例句用字（正確／換錯各半）。鍵盤 ← 錯誤、→ 正確。</p>
    <div class="btn-row"><button class="btn-primary" onclick="startSwiper()">開始挑戰</button></div>
    <div id="swArea"></div></div>`;
}
function startSwiper() {
  stopTimers();
  const sec = Number(document.getElementById('swSec')?.value || 5);
  const count = Number(document.getElementById('swCount')?.value || 20);
  const mode = document.getElementById('swMode')?.value || 'all';
  const source = document.getElementById('swSource')?.value || 'core';
  const base = source === 'orig' ? SWIPER_S : source === 'mix' ? [...SWIPER_S, ...coreSwiperSentences()] : coreSwiperSentences();
  let pool = base.filter(s => mode === 'all' ? true : mode === 'hard' ? s.level >= 4 : s.level === Number(mode));
  pool = [...pool].sort(() => Math.random() - 0.5).slice(0, count);
  sw = { qs: pool, idx: 0, sec, correct: 0, streak: 0, best: 0, wrong: [], locked: false };
  swNext();
}
function swNext() {
  if (!sw) return;
  if (sw.idx >= sw.qs.length) return swEnd();
  const s = sw.qs[sw.idx];
  sw.locked = false;
  document.getElementById('swArea').innerHTML = `
    <div class="q-head" style="margin-top:16px"><span class="tag">Level: ${s.level}</span>
    <span>第 ${sw.idx + 1} / ${sw.qs.length} 句 · 答對 ${sw.correct} · 連對 ${sw.streak}</span>
    <span class="timer">⏱ <span id="swTimer">${sw.sec}</span> 秒</span></div>
    <div class="progress-track" style="margin:10px 0"><div class="progress-fill" id="swBar" style="width:100%"></div></div>
    <div class="swipe-card" id="swCard"><p class="question" style="font-size:22px;text-align:center">${esc(s.s)}</p>
    <p class="muted small" style="text-align:center">← 左滑：有文法錯誤　·　右滑：文法正確 →</p></div>
    <div class="btn-row" style="justify-content:center">
      <button onclick="swPick(false)">✗ 有錯誤</button>
      <button class="btn-primary" onclick="swPick(true)">✓ 正確</button></div>
    <div id="swExplain"></div>`;
  const card = document.getElementById('swCard');
  let x0 = null;
  card.addEventListener('pointerdown', e => { x0 = e.clientX; });
  card.addEventListener('pointermove', e => { if (x0 != null) card.style.transform = `translateX(${e.clientX - x0}px) rotate(${(e.clientX - x0) / 30}deg)`; });
  card.addEventListener('pointerup', e => {
    if (x0 == null) return;
    const dx = e.clientX - x0; x0 = null; card.style.transform = '';
    if (Math.abs(dx) > 60) swPick(dx > 0);
  });
  stopTimers();
  const started = Date.now();
  addTimer(() => {
    if (!sw || sw.locked) return;
    const left = Math.max(0, sw.sec - (Date.now() - started) / 1000);
    const el = document.getElementById('swTimer'); const bar = document.getElementById('swBar');
    if (el) el.textContent = Math.ceil(left);
    if (bar) bar.style.width = (left / sw.sec * 100) + '%';
    if (left <= 0) swPick(null);
  }, 100);
}
function swPick(v) {
  if (!sw || sw.locked) return;
  sw.locked = true; stopTimers();
  const s = sw.qs[sw.idx];
  const ok = v === s.ok;
  if (ok) { sw.correct++; sw.streak++; sw.best = Math.max(sw.best, sw.streak); }
  else { sw.streak = 0; sw.wrong.push(s); }
  const card = document.getElementById('swCard');
  if (card) card.classList.add(ok ? 'swipe-ok' : 'swipe-bad');
  document.getElementById('swExplain').innerHTML = `
    <div class="explain"><b>${v === null ? '⏱ 漏答（視同錯誤）' : ok ? '✓ 答對' : '✗ 答錯'}。</b>
    此句${s.ok ? '文法正確' : '有文法錯誤'}。${esc(s.explain)}</div>
    <div class="btn-row">${sentenceSpeakHtml(s.s, s.ok ? '朗讀整句' : '朗讀原句（有錯誤）')}<button class="btn-primary" onclick="sw.idx++;swNext()">${sw.idx + 1 >= sw.qs.length ? '看結果' : '下一句'}</button></div>`;
}
document.addEventListener('keydown', e => {
  if (currentView !== 'swiper' || !sw || sw.locked) return;
  if (e.key === 'ArrowRight') swPick(true);
  if (e.key === 'ArrowLeft') swPick(false);
});
function swEnd() {
  stopTimers();
  const area = document.getElementById('swArea');
  if (!area || !sw) return;
  area.innerHTML = `<div class="explain"><b>挑戰結束！</b>答對 ${sw.correct} / ${sw.qs.length} 句，最高連對 ${sw.best}。</div>
    <div class="btn-row"><button class="btn-primary" onclick="renderSwiper()">再來一局</button></div>
    ${sw.wrong.length ? '<h3>答錯／漏答的句子</h3>' + sw.wrong.map(s =>
      `<div class="card"><span class="tag">Level: ${s.level}</span>
       <p class="question">${esc(s.s)}</p>
       <p>${s.ok ? '✓ 文法正確' : '✗ 有文法錯誤'}。${esc(s.explain)}</p><div class="btn-row">${sentenceSpeakHtml(s.s, s.ok ? '朗讀整句' : '朗讀原句（有錯誤）')}</div></div>`).join('')
      : '<p class="correct">全部答對，太強了！</p>'}`;
  sw = null;
}

const views = {
  home: renderHome, test: renderTestSetup, vocab: renderVocab, phrases: renderPhrases,
  grammar: renderGrammar, roots: renderRoots, game: renderGame, fasttrack: renderFastTrack, swiper: renderSwiper,
  wrong: renderWrong, scores: renderScores, guides: renderGuides
};
go('home');

/* ===== 階段 #16：聽寫 / 學習統計 / 匯出匯入 / Anki（附加模組） ===== */
function localDateKey(d) {
  const x = d ? new Date(d) : new Date();
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}
function logActivity(type, n) {
  try {
    const log = store.get('activityLog', {});
    const k = localDateKey();
    if (!log[k]) log[k] = { total: 0, byType: {} };
    log[k].total += (n || 1);
    log[k].byType[type] = (log[k].byType[type] || 0) + (n || 1);
    store.set('activityLog', log);
  } catch (e) { /* 統計失敗不阻斷練習 */ }
}
function computeStreak(log, todayKey) {
  const dayMs = 86400000;
  const parse = k => { const p = k.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); };
  const keyOf = t => { const d = new Date(t); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); };
  let t = parse(todayKey);
  if (!log[todayKey] || !log[todayKey].total) t -= dayMs; /* 今日未練：以昨日為準不斷鏈 */
  let streak = 0;
  while (log[keyOf(t)] && log[keyOf(t)].total > 0) { streak++; t -= dayMs; }
  return streak;
}
const ACTIVITY_LABELS = { srs: '單字/片語卡', dictation: '聽寫', test: '模擬試題', grammar: '文法', game: '單字快答', fasttrack: '快速衝刺', swiper: '語法快手', shadowing: '跟讀錄音', speaking: '語音辨識' };
[['gradeSrs', 'srs'], ['pick', 'test'], ['grammarPick', 'grammar'], ['gamePick', 'game'], ['ftPick', 'fasttrack'], ['swPick', 'swiper']]
  .forEach(([name, type]) => {
    if (typeof window[name] === 'function' && !window[name].__activityWrapped) {
      const orig = window[name];
      const wrapped = function () { logActivity(type); return orig.apply(this, arguments); };
      wrapped.__activityWrapped = true;
      window[name] = wrapped;
    }
  });

/* ----- 聽寫 ----- */
const CONTRACTIONS = { "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "can't": 'cannot', "won't": 'will not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not', "weren't": 'were not', "haven't": 'have not', "hasn't": 'has not', "i'm": 'i am', "it's": 'it is', "that's": 'that is', "we're": 'we are', "they're": 'they are', "you're": 'you are', "i'll": 'i will', "we'll": 'we will', "i've": 'i have', "we've": 'we have', "let's": 'let us' };
function normalizeDictation(s) {
  let t = String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[-–—]/g, ' ');
  Object.keys(CONTRACTIONS).forEach(k => { t = t.split(k).join(CONTRACTIONS[k]); });
  return t.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
function dictationDiff(expected, input) {
  const a = normalizeDictation(expected).split(' ').filter(Boolean);
  const b = normalizeDictation(input).split(' ').filter(Boolean);
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { out.push({ word: a[i], ok: true }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ word: a[i], ok: false, kind: 'missed' }); i++; }
    else { out.push({ word: b[j], ok: false, kind: 'extra' }); j++; }
  }
  while (i < a.length) out.push({ word: a[i++], ok: false, kind: 'missed' });
  while (j < b.length) out.push({ word: b[j++], ok: false, kind: 'extra' });
  return out;
}
let dict = null;
function dictationPool(mode) {
  if (mode === 'word') return D.vocab.flatMap(v => v.words.map(w => ({ text: w.word, zh: w.zh, hint: w.example })));
  return [
    ...(typeof customSentences === 'function' ? customSentences().map(s => ({ text: s.text, zh: s.zh || '自有句子' })) : []),
    ...D.vocab.flatMap(v => v.words.map(w => ({ text: w.example, zh: w.word + '：' + w.zh }))),
    ...allPhrases().map(p => ({ text: p.example, zh: p.phrase + '：' + p.zh }))
  ].filter(x => x.text);
}
function renderDictation() {
  main.innerHTML = `<div class="card"><h2>🎧 聽寫模式</h2>
    <p class="muted">聽例句或單字，打字寫下來。比對會忽略大小寫與標點，縮寫（don't / do not）都算對。</p>
    ${voiceControlsHtml()}
    <div class="btn-row">
      <button class="btn-primary" onclick="startDictation('sentence')">例句聽寫</button>
      <button onclick="startDictation('word')">單字聽寫</button>
    </div>
    <div id="dictArea"></div></div>`;
}
function startDictation(mode) {
  const pool = dictationPool(mode).sort(() => Math.random() - 0.5);
  dict = { mode, pool, idx: 0, correct: 0, done: 0, streak: 0, best: 0, locked: false, hintShown: false };
  dictNext(true);
}
function dictCurrent() { return dict.pool[dict.idx % dict.pool.length]; }
function dictNext(autoPlay) {
  if (!dict) return;
  dict.locked = false; dict.hintShown = false;
  const cur = dictCurrent();
  const words = normalizeDictation(cur.text).split(' ').filter(Boolean);
  document.getElementById('dictArea').innerHTML = `
    <div class="q-head" style="margin-top:16px"><span class="tag">${dict.mode === 'word' ? '單字' : '例句'}聽寫</span>
    <span>已完成 ${dict.done} 題 · 答對 ${dict.correct} · 連對 ${dict.streak}</span></div>
    <div class="dict-card">
      <div class="btn-row" style="justify-content:center;margin-top:0">
        <button class="btn-primary" onclick="speak(dictCurrent().text)">🔊 播放</button>
        <button onclick="speak(dictCurrent().text, 0.6)">🐢 慢速重播</button>
        <button onclick="dictHint()">💡 提示</button>
      </div>
      <p class="muted small" id="dictHint" style="text-align:center">共 ${words.length} 個字</p>
      <textarea id="dictInput" class="dict-input" rows="2" placeholder="在這裡打你聽到的英文…" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
      <div class="btn-row" style="justify-content:center">
        <button class="btn-primary" id="dictCheckBtn" onclick="dictCheck()">對答案</button>
        <button onclick="dictSkip()">跳過</button>
      </div>
      <div id="dictResult"></div>
    </div>`;
  const input = document.getElementById('dictInput');
  input.focus();
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); dict.locked ? dictAdvance() : dictCheck(); } });
  if (autoPlay) speak(cur.text);
}
function dictHint() {
  if (!dict || dict.hintShown) return;
  dict.hintShown = true;
  const words = normalizeDictation(dictCurrent().text).split(' ').filter(Boolean);
  document.getElementById('dictHint').textContent = '提示：' + words.map(w => w[0] + '·'.repeat(Math.max(0, w.length - 1))).join(' ');
}
function dictCheck() {
  if (!dict || dict.locked) return;
  const cur = dictCurrent();
  const input = document.getElementById('dictInput').value;
  if (!input.trim()) { document.getElementById('dictInput').focus(); return; }
  dict.locked = true; dict.done++;
  const ok = normalizeDictation(input) === normalizeDictation(cur.text);
  if (ok) { dict.correct++; dict.streak++; dict.best = Math.max(dict.best, dict.streak); } else dict.streak = 0;
  logActivity('dictation');
  const diff = dictationDiff(cur.text, input);
  document.getElementById('dictResult').innerHTML = `
    <div class="explain"><b>${ok ? '✓ 完全正確！' : '✗ 有差異，逐字對照如下（紅字為漏寫/多寫）'}</b>
    <p class="dict-diff">${diff.map(d => d.ok ? esc(d.word) : `<span class="dict-bad">${esc(d.word)}</span>`).join(' ')}</p>
    <p>原句：${esc(cur.text)}<br><span class="muted">${esc(cur.zh)}</span></p></div>
    <div class="btn-row" style="justify-content:center">${sentenceSpeakHtml(cur.text, '朗讀原句')}<button class="btn-primary" onclick="dictAdvance()">下一題（Enter）</button></div>`;
  document.getElementById('dictCheckBtn').disabled = true;
}
function dictSkip() { if (dict && !dict.locked) { dict.done++; dict.streak = 0; logActivity('dictation'); dictAdvance(); } }
function dictAdvance() { if (!dict) return; dict.idx++; dictNext(true); }

/* ----- 匯出 / 匯入 / Anki ----- */
function downloadFile(name, content, type) {
  const blob = new Blob([content], { type: type || 'application/octet-stream' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const PROGRESS_KEYS = ['accent','answerMode','autoSpeak','ftWrong','gameExcluded','gameSpeakFeedback','grammarProgress','levelFilter','phraseSrs','rootsSeen','savedWords','scores','shuffleOptions','srs','theme','voiceRate','wrong','activityLog','customSentences'];
function exportProgress() {
  const data = {};
  PROGRESS_KEYS.forEach(k => {
    const raw = localStorage.getItem(k);
    if (raw === null) return;
    try { data[k] = JSON.parse(raw); } catch (e) { data[k] = raw; }
  });
  const payload = { app: 'office-english-study-room', version: 1, exportedAt: new Date().toISOString(), data };
  downloadFile('english-study-progress-' + localDateKey() + '.json', JSON.stringify(payload, null, 2), 'application/json');
}
function importProgressFile(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  file.text().then(text => {
    let payload;
    try { payload = JSON.parse(text); } catch (e) { alert('匯入失敗：不是有效的 JSON 檔案，未覆寫任何進度。'); return; }
    if (!payload || payload.app !== 'office-english-study-room' || !payload.data || typeof payload.data !== 'object') {
      alert('匯入失敗：不是本站匯出的進度檔，未覆寫任何進度。'); return;
    }
    const entries = Object.entries(payload.data).filter(([k]) => PROGRESS_KEYS.includes(k));
    if (!entries.length) { alert('匯入失敗：備份檔沒有可匯入的進度項目，未覆寫任何進度。'); return; }
    if (!confirm('確定匯入？目前的學習進度將被這份備份取代（共 ' + entries.length + ' 項）。')) return;
    PROGRESS_KEYS.forEach(k => localStorage.removeItem(k));
    entries.forEach(([k, v]) => {
      const val = k === 'customSentences' && typeof sanitizeCustomSentences === 'function'
        ? sanitizeCustomSentences(v) : v;
      localStorage.setItem(k, typeof val === 'string' ? val : JSON.stringify(val));
    });
    alert('匯入完成，頁面將重新整理。');
    location.reload();
  }).catch(() => alert('匯入失敗：讀取檔案錯誤，未覆寫任何進度。'));
  input.value = '';
}
function csvCell(s) { return '"' + String(s ?? '').replace(/"/g, '""') + '"'; }
function ankiCsv() {
  const rows = [['Front', 'Back', 'Tags']];
  D.vocab.forEach(v => v.words.forEach(w =>
    rows.push([w.word, w.zh + (w.example ? '\n' + w.example : ''), 'office-english ' + String(v.theme || '').replace(/\s+/g, '_')])));
  allPhrases().forEach(p =>
    rows.push([p.phrase, p.zh + (p.example ? '\n' + p.example : ''), 'office-english phrase ' + String(p.category || '').replace(/\s+/g, '_')]));
  return '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
}
function exportAnki() { downloadFile('office-english-anki.csv', ankiCsv(), 'text/csv;charset=utf-8'); }

/* ----- 學習紀錄頁 ----- */
function renderStats() {
  const log = store.get('activityLog', {});
  const todayKey = localDateKey();
  const streak = computeStreak(log, todayKey);
  const todayTotal = (log[todayKey] || {}).total || 0;
  const totalAll = Object.values(log).reduce((s, d) => s + (d.total || 0), 0);
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = localDateKey(d);
    days.push({ k, label: (d.getMonth() + 1) + '/' + d.getDate(), total: (log[k] || {}).total || 0 });
  }
  const maxDay = Math.max(1, ...days.map(d => d.total));
  const byType = {};
  Object.values(log).forEach(d => Object.entries(d.byType || {}).forEach(([t, n]) => byType[t] = (byType[t] || 0) + n));
  const typeRows = Object.entries(byType).sort((a, b) => b[1] - a[1])
    .map(([t, n]) => ({ label: ACTIVITY_LABELS[t] || t, correct: n, total: Math.max(1, totalAll) }));
  main.innerHTML = `
  <div class="stat-row">
    <div class="stat"><div class="num">🔥 ${streak} 天</div><div class="label">連續學習天數</div></div>
    <div class="stat"><div class="num">${todayTotal}</div><div class="label">今日練習動作</div></div>
    <div class="stat"><div class="num">${totalAll}</div><div class="label">累計練習動作</div></div>
  </div>
  <div class="card"><h2>近 14 天</h2>
    <div class="activity-chart">${days.map(d => `
      <div class="activity-col" title="${d.k}：${d.total}">
        <div class="activity-bar" style="height:${Math.max(3, Math.round(d.total / maxDay * 100))}%"></div>
        <div class="activity-label">${d.label}</div>
      </div>`).join('')}</div>
    ${totalAll ? '' : '<p class="muted">還沒有紀錄。完成任一練習（單字卡、聽寫、測驗…）就會開始累積。</p>'}
  </div>
  ${typeRows.length ? `<div class="card"><h2>練習類型分布</h2>${barsHtml(typeRows)}</div>` : ''}
  <div class="card"><h2>進度備份與匯出</h2>
    <p class="muted">進度只存在這台裝置的瀏覽器。換裝置或清瀏覽器資料前，先匯出備份。</p>
    <div class="btn-row">
      <button class="btn-primary" onclick="exportProgress()">⬇ 匯出進度 JSON</button>
      <label class="btn-like">⬆ 匯入進度 JSON<input type="file" accept=".json,application/json" hidden onchange="importProgressFile(this)"></label>
      <button onclick="exportAnki()">🃏 匯出 Anki CSV（單字＋片語）</button>
    </div>
    <p class="muted small">Anki CSV 欄位為 Front / Back / Tags，匯入 Anki 時對應到卡片正反面即可。</p>
  </div>`;
}

/* ----- 入口整合（導覽＋首頁） ----- */
views.dictation = renderDictation;
views.stats = renderStats;
(function addNavEntries() {
  const nav = document.getElementById('nav');
  if (!nav) return;
  [['dictation', '聽寫'], ['stats', '學習紀錄']].forEach(([view, label]) => {
    if (nav.querySelector('[data-view="' + view + '"]')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.view = view; b.textContent = label;
    b.onclick = () => go(view);
    (document.getElementById(view === 'stats' ? 'navPanelRecords' : 'navPanelPractice') || nav).appendChild(b);
  });
})();
(function wrapHome() {
  const orig = views.home;
  views.home = function () {
    orig();
    const log = store.get('activityLog', {});
    const streak = computeStreak(log, localDateKey());
    const todayTotal = (log[localDateKey()] || {}).total || 0;
    main.insertAdjacentHTML('afterbegin', `
      <div class="card home-strip">
        <div class="home-strip-main"><b>🔥 連續學習 ${streak} 天</b><span class="muted"> · 今日已練習 ${todayTotal} 次</span></div>
        <div class="btn-row" style="margin-top:0">
          <button class="btn-primary" onclick="go('dictation')">🎧 聽寫練習</button>
          <button onclick="go('shadowing')">🗣️ 跟讀練習</button>
          <button onclick="go('stats')">學習紀錄 / 備份</button>
        </div>
      </div>`);
  };
  if (currentView === 'home') views.home();
})();

/* ===== 階段 #17：跟讀錄音對照 / 匯入自有句子 / 語音辨識粗評 ===== */
const CUSTOM_LIMIT = 200, CUSTOM_MAX_LEN = 300;
function sanitizeCustomSentences(v) {
  if (!Array.isArray(v)) return [];
  const seen = new Set(), out = [];
  for (const item of v) {
    if (!item || typeof item !== 'object' || typeof item.text !== 'string') continue;
    const text = item.text.trim().slice(0, CUSTOM_MAX_LEN);
    if (!text) continue;
    const key = text.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: (typeof item.id === 'string' || typeof item.id === 'number') ? String(item.id).slice(0, 64) : 'c' + out.length,
      text,
      zh: typeof item.zh === 'string' ? item.zh.trim().slice(0, CUSTOM_MAX_LEN) : '',
      createdAt: typeof item.createdAt === 'string' ? item.createdAt.slice(0, 32) : ''
    });
    if (out.length >= CUSTOM_LIMIT) break;
  }
  return out;
}
function customSentences() { return sanitizeCustomSentences(store.get('customSentences', [])); }
function parseCustomSentences(raw, existing) {
  const seen = new Set((existing || []).map(s => s.text.toLowerCase().replace(/\s+/g, ' ')));
  const added = []; let skipped = 0, truncated = 0;
  String(raw || '').split(/\r?\n/).forEach(line => {
    const t = line.trim();
    if (!t) return;
    const m = t.split(/\t|\|/);
    let text = (m[0] || '').trim();
    const zh = m.slice(1).join(' ').trim().slice(0, CUSTOM_MAX_LEN);
    if (text.length > CUSTOM_MAX_LEN) { text = text.slice(0, CUSTOM_MAX_LEN).trim(); truncated++; }
    const key = text.toLowerCase().replace(/\s+/g, ' ');
    if (!text || seen.has(key) || (existing || []).length + added.length >= CUSTOM_LIMIT) { skipped++; return; }
    seen.add(key);
    added.push({ id: 'c' + Date.now().toString(36) + added.length + Math.floor(Math.random() * 1e4),
      text, zh, createdAt: new Date().toISOString() });
  });
  return { added, skipped, truncated };
}
function speechScore(expected, heard) {
  const a = normalizeDictation(expected).split(' ').filter(Boolean);
  if (!a.length) return 0;
  const matched = dictationDiff(expected, heard).filter(d => d.ok).length;
  return Math.round(matched / a.length * 100);
}

/* ----- 跟讀狀態與清理（錄音只存記憶體） ----- */
let shadow = null, shadowRecorder = null, shadowStream = null, shadowChunks = [],
  shadowBlobUrl = null, shadowAudio = null, shadowRecognition = null, shadowRecTimer = null;
function stopShadowRecognition() {
  if (shadowRecognition) { try { shadowRecognition.onresult = null; shadowRecognition.onend = null; shadowRecognition.onerror = null; shadowRecognition.abort(); } catch (e) {} shadowRecognition = null; }
}
function stopShadowRecording(discard) {
  if (shadowRecTimer) { clearTimeout(shadowRecTimer); shadowRecTimer = null; }
  if (shadowRecorder && shadowRecorder.state !== 'inactive') {
    if (discard) shadowRecorder.onstop = null;
    try { shadowRecorder.stop(); } catch (e) {}
  }
  shadowRecorder = null;
  if (shadowStream) { shadowStream.getTracks().forEach(t => t.stop()); shadowStream = null; }
}
function cleanupShadowing() {
  stopShadowRecognition();
  stopShadowRecording(true);
  if (shadowAudio) { try { shadowAudio.pause(); } catch (e) {} shadowAudio = null; }
  if (shadowBlobUrl) { URL.revokeObjectURL(shadowBlobUrl); shadowBlobUrl = null; }
  shadowChunks = [];
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
(function hookCleanup() {
  const origStop = stopTimers;
  stopTimers = function () { cleanupShadowing(); origStop(); };
  window.addEventListener('pagehide', cleanupShadowing);
})();
function shadowPool() {
  return [
    ...customSentences().map(s => ({ text: s.text, zh: s.zh || '自有句子', source: '自有句子' })),
    ...D.vocab.flatMap(v => v.words.map(w => ({ text: w.example, zh: w.word + '：' + w.zh, source: '單字例句' }))),
    ...allPhrases().map(p => ({ text: p.example, zh: p.phrase + '：' + p.zh, source: '片語例句' }))
  ].filter(x => x.text);
}
function shadowSpeak(text, rate, onend) {
  if (!('speechSynthesis' in window)) { alert('此瀏覽器不支援語音朗讀，建議使用 Chrome / Edge。'); if (onend) onend(); return; }
  speechSynthesis.cancel();
  const lang = resolveAccent();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang; u.rate = rate || rateValue();
  const v = pickVoice(lang) || enVoices()[0] || null;
  if (v) u.voice = v;
  if (onend) { u.onend = onend; u.onerror = onend; }
  speechSynthesis.speak(u);
}
function renderShadowing() {
  const pool = shadowPool().sort(() => Math.random() - 0.5);
  shadow = { pool, idx: 0, done: 0, heard: '', score: null };
  const recOk = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  const srOk = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  main.innerHTML = `<div class="card"><h2>🗣️ 跟讀練習</h2>
    <p class="muted">先聽原句，再錄下自己的聲音對照，或用語音辨識粗評聽懂率。錄音只存在這台裝置的記憶體，離開頁面即釋放，不上傳、不保存。</p>
    ${voiceControlsHtml()}
    ${recOk ? '' : '<p class="explain">此瀏覽器不支援錄音（MediaRecorder），跟讀錄音無法使用；仍可播放原句練習，建議改用 Chrome / Edge。</p>'}
    ${srOk ? '<p class="muted small">語音辨識由瀏覽器服務處理（非本站伺服器），結果為粗評，不是精準發音評分。</p>'
           : '<p class="muted small">此瀏覽器不支援語音辨識粗評，建議使用 Chrome / Edge；錄音對照不受影響。</p>'}
    <div id="shadowArea"></div></div>
  <div class="card"><h2>✍️ 匯入自有句子</h2>
    <p class="muted">貼上工作郵件、會議用語，一行一句；中文翻譯選填，用 Tab 或 | 分隔。自有句子會進入跟讀與聽寫題池，存在本機瀏覽器（上限 ${CUSTOM_LIMIT} 句、每句 ${CUSTOM_MAX_LEN} 字元）。</p>
    <textarea id="customInput" class="dict-input" rows="4" placeholder="Please review the attached report. | 請查看附件報告。&#10;Let's schedule a follow-up meeting next week."></textarea>
    <div class="btn-row"><button class="btn-primary" id="customAddBtn">加入句子</button>
    <button id="customClearBtn">清空自有句子</button></div>
    <p class="muted small" id="customMsg"></p>
    <div id="customList"></div></div>`;
  document.getElementById('customAddBtn').addEventListener('click', addCustomSentences);
  document.getElementById('customClearBtn').addEventListener('click', clearCustomSentences);
  renderCustomList();
  shadowNext(false);
}
function shadowCurrent() { return shadow.pool[shadow.idx % shadow.pool.length]; }
function shadowNext(autoPlay) {
  if (!shadow) return;
  cleanupShadowing();
  shadow.heard = ''; shadow.score = null;
  const cur = shadowCurrent();
  const recOk = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  const srOk = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  document.getElementById('shadowArea').innerHTML = `
    <div class="q-head" style="margin-top:16px"><span class="tag">${esc(cur.source)}</span>
    <span>已完成 ${shadow.done} 句</span></div>
    <div class="dict-card">
      <p class="shadow-sentence">${esc(cur.text)}</p>
      <p class="muted" style="text-align:center">${esc(cur.zh)}</p>
      <div class="btn-row" style="justify-content:center">
        <button class="btn-primary" id="shadowPlayBtn">🔊 播放原句</button>
        <button id="shadowSlowBtn">🐢 慢速</button>
        ${recOk ? '<button id="shadowRecBtn">🎙️ 開始錄音</button>' : ''}
        ${srOk ? '<button id="shadowSrBtn">🎤 語音辨識粗評</button>' : ''}
        <button id="shadowNextBtn">下一句 →</button>
      </div>
      <div id="shadowResult"></div>
    </div>`;
  document.getElementById('shadowPlayBtn').addEventListener('click', () => { stopShadowRecognition(); stopShadowRecording(true); shadowSpeak(cur.text); });
  document.getElementById('shadowSlowBtn').addEventListener('click', () => { stopShadowRecognition(); stopShadowRecording(true); shadowSpeak(cur.text, 0.6); });
  const recBtn = document.getElementById('shadowRecBtn');
  if (recBtn) recBtn.addEventListener('click', toggleShadowRecording);
  const srBtn = document.getElementById('shadowSrBtn');
  if (srBtn) srBtn.addEventListener('click', startShadowRecognition);
  document.getElementById('shadowNextBtn').addEventListener('click', () => { shadow.idx++; shadowNext(true); });
  if (autoPlay) shadowSpeak(cur.text);
}
async function toggleShadowRecording() {
  const btn = document.getElementById('shadowRecBtn');
  if (shadowRecorder && shadowRecorder.state === 'recording') { stopShadowRecording(false); return; }
  stopShadowRecognition();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  try {
    shadowStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    document.getElementById('shadowResult').innerHTML =
      '<div class="explain">麥克風授權被拒絕或無法使用。請在瀏覽器網址列旁的權限設定允許麥克風後再試；其他功能不受影響。</div>';
    return;
  }
  shadowChunks = [];
  shadowRecorder = new MediaRecorder(shadowStream);
  shadowRecorder.ondataavailable = e => { if (e.data && e.data.size) shadowChunks.push(e.data); };
  shadowRecorder.onstop = () => {
    if (shadowRecTimer) { clearTimeout(shadowRecTimer); shadowRecTimer = null; }
    if (shadowStream) { shadowStream.getTracks().forEach(t => t.stop()); shadowStream = null; }
    shadowRecorder = null;
    if (shadowBlobUrl) URL.revokeObjectURL(shadowBlobUrl);
    shadowBlobUrl = URL.createObjectURL(new Blob(shadowChunks, { type: 'audio/webm' }));
    shadowChunks = [];
    shadow.done++; logActivity('shadowing');
    const b = document.getElementById('shadowRecBtn');
    if (b) b.textContent = '🎙️ 重新錄音';
    document.getElementById('shadowResult').innerHTML = `
      <div class="explain"><b>錄好了，交替對照聽聽看：</b>
      <div class="btn-row" style="justify-content:center">
        <button id="shadowMineBtn">▶ 我的錄音</button>
        <button id="shadowCompareBtn">🔁 原句 → 我的錄音</button>
      </div>
      <audio id="shadowPlayer" controls src="${shadowBlobUrl}" style="width:100%;margin-top:8px"></audio></div>`;
    document.getElementById('shadowMineBtn').addEventListener('click', () => {
      if ('speechSynthesis' in window) speechSynthesis.cancel();
      const p = document.getElementById('shadowPlayer'); p.currentTime = 0; p.play();
    });
    document.getElementById('shadowCompareBtn').addEventListener('click', () => {
      const p = document.getElementById('shadowPlayer'); p.pause();
      shadowSpeak(shadowCurrent().text, null, () => { p.currentTime = 0; p.play(); });
    });
  };
  shadowRecorder.start();
  if (btn) btn.textContent = '⏹️ 停止錄音（最長 60 秒）';
  shadowRecTimer = setTimeout(() => stopShadowRecording(false), 60000);
}
function startShadowRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  stopShadowRecording(true);
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  stopShadowRecognition();
  const cur = shadowCurrent();
  const rec = new SR();
  shadowRecognition = rec;
  rec.lang = accent === 'random' ? 'en-US' : accent;
  rec.interimResults = false; rec.maxAlternatives = 1;
  const btn = document.getElementById('shadowSrBtn');
  if (btn) btn.textContent = '🎤 聆聽中…請跟讀';
  rec.onresult = e => {
    const heard = e.results[0][0].transcript;
    const score = speechScore(cur.text, heard);
    shadow.heard = heard; shadow.score = score; shadow.done++;
    logActivity('speaking');
    const diff = dictationDiff(cur.text, heard);
    document.getElementById('shadowResult').innerHTML = `
      <div class="explain"><b>聽懂率粗評：${score}%</b>（瀏覽器粗評，非精準發音評分）
      <p>辨識結果：${esc(heard)}</p>
      <p class="dict-diff">${diff.map(d => d.ok ? esc(d.word) : `<span class="dict-bad">${esc(d.word)}</span>`).join(' ')}</p>
      <p class="muted small">紅字為漏字／多字。原句：${esc(cur.text)}</p></div>`;
  };
  rec.onerror = e => {
    document.getElementById('shadowResult').innerHTML =
      `<div class="explain">語音辨識無法使用（${esc(e.error || 'error')}）。請確認麥克風權限與網路，建議使用 Chrome / Edge；錄音對照不受影響。</div>`;
  };
  rec.onend = () => { shadowRecognition = null; const b = document.getElementById('shadowSrBtn'); if (b) b.textContent = '🎤 語音辨識粗評'; };
  try { rec.start(); } catch (e) { rec.onerror({ error: 'start-failed' }); }
}
/* ----- 自有句子管理 ----- */
function renderCustomList() {
  const list = customSentences();
  const el = document.getElementById('customList');
  if (!el) return;
  el.innerHTML = list.length
    ? `<p class="muted small">目前 ${list.length} 句自有句子（已進入跟讀與聽寫題池）：</p>` +
      list.map(s => `<div class="custom-row"><span>${esc(s.text)}${s.zh ? `<span class="muted"> · ${esc(s.zh)}</span>` : ''}</span>
        <button type="button" data-del-custom="${esc(s.id)}">刪除</button></div>`).join('')
    : '<p class="muted small">尚無自有句子。</p>';
  el.querySelectorAll('[data-del-custom]').forEach(b =>
    b.addEventListener('click', () => deleteCustomSentence(b.dataset.delCustom)));
}
function addCustomSentences() {
  const input = document.getElementById('customInput');
  const existing = customSentences();
  const { added, skipped, truncated } = parseCustomSentences(input.value, existing);
  if (added.length) store.set('customSentences', [...existing, ...added]);
  input.value = '';
  document.getElementById('customMsg').textContent =
    `已加入 ${added.length} 句` + (skipped ? `，略過 ${skipped} 句（重複、空白或超過上限）` : '') +
    (truncated ? `，${truncated} 句超過 ${CUSTOM_MAX_LEN} 字元已截斷` : '') + '。新句子下一輪跟讀／聽寫就會出現。';
  renderCustomList();
  if (shadow) { const cur = shadowCurrent(); shadow.pool = [cur, ...shadowPool().sort(() => Math.random() - 0.5)]; shadow.idx = 0; }
}
function deleteCustomSentence(id) {
  store.set('customSentences', customSentences().filter(s => s.id !== id));
  renderCustomList();
}
function clearCustomSentences() {
  if (!customSentences().length) return;
  if (!confirm('確定清空全部自有句子？')) return;
  store.set('customSentences', []);
  renderCustomList();
}
views.shadowing = renderShadowing;
(function addShadowNav() {
  const nav = document.getElementById('nav');
  if (!nav || nav.querySelector('[data-view="shadowing"]')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.view = 'shadowing'; b.textContent = '跟讀';
  b.onclick = () => go('shadowing');
  (document.getElementById('navPanelPractice') || nav).appendChild(b);
})();


window.__studyTest = { normalizeDictation, dictationDiff, computeStreak, csvCell, ankiCsv, localDateKey, parseCustomSentences, sanitizeCustomSentences, speechScore };

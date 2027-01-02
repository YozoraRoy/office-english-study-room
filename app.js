'use strict';
const D = window.STUDY_DATA;
const main = document.getElementById('main');
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } },
  set(k, v) { try { const s = JSON.stringify(v); localStorage.setItem(k, s); return localStorage.getItem(k) === s; } catch (e) { return false; } }
};
function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
/* 改版 D 功能頁統一頁首（與首頁同一視覺語言，桌面優先） */
function pageHeadHtml(eyebrow, title, sub) {
  return `<header class="d-page-head"><span class="d-page-eyebrow">${esc(eyebrow)}</span><h1 class="d-page-title">${esc(title)}</h1>${sub ? `<p class="d-page-sub">${esc(sub)}</p>` : ''}</header>`;
}
const ICON_TINTS = ['t-blue','t-amber','t-rose','t-emerald','t-violet','t-orange'];
function iconTileHtml(name, i) {
  return `<span class="d-icon-tile ${ICON_TINTS[Math.abs(i || 0) % ICON_TINTS.length]}" aria-hidden="true">${lucideIcon(name)}</span>`;
}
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
/* 全站共用發音設定（模擬試題/單字卡/清單/生字本/小遊戲/查詞）：口音 + 語速 + 自動發音 + 遊戲回饋 */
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
function setShuffle(v) { shuffleOptions = v; store.set('shuffleOptions', v); views.test(); }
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
  return `<button type="button" class="speak-btn sentence-speak" data-speak-text="${esc(encodeURIComponent(clean))}" onclick="speakSentenceButton(event,this)">${SPEAK_ICON} ${esc(label || '朗讀整句')}</button>`;
}
function speakSentenceButton(event, el) {
  if (event) event.stopPropagation();
  try { speak(decodeURIComponent(el.dataset.speakText || '')); } catch (e) { speak(el.dataset.speakText || ''); }
}
/* 整句翻譯對照表（key 為正規化完整句）；缺翻譯不渲染、不以單字釋義冒充 */
function sentenceZhOf(text, override) {
  if (override) return override;
  const key = cleanSpeakText(text).replace(/\s+/g, ' ');
  return SENTENCE_ZH[key] || '';
}
function sentenceAnswerHtml(text, label, zhOverride) {
  const clean = cleanSpeakText(text);
  if (!clean) return '';
  const zh = sentenceZhOf(clean, zhOverride);
  return `<div class="sentence-answer"><span class="sentence-text">${esc(clean)}</span>${sentenceSpeakHtml(clean, label || '朗讀整句')}${zh ? `<div class="sentence-zh"><span class="example-label">翻譯</span>${esc(zh)}</div>` : ''}</div>`;
}
function questionSpeakHtml(q) {
  if (!q) return '';
  if (q.part === 5 || q.part == null) return sentenceAnswerHtml(questionSpeakText(q), '朗讀完整句');
  if (q.part <= 2) return sentenceAnswerHtml(q.prompt, '朗讀逐字稿') + sentenceAnswerHtml(q.options && q.options[q.answer], '朗讀正確選項');
  if (q.part <= 4) {
    return `<div class="btn-row">${sentenceSpeakHtml(q.prompt, '朗讀逐字稿')}${sentenceSpeakHtml(q.options && q.options[q.answer], '朗讀正確選項')}</div>`;
  }
  const label = q.part === 6 ? '朗讀完整文章' : '朗讀文章';
  return `<div class="btn-row">${sentenceSpeakHtml(questionSpeakText(q), label)}</div>`;
}

const PART_NAMES = {
  1: 'Part 1 照片描述', 2: 'Part 2 應答問題', 3: 'Part 3 簡短對話',
  4: 'Part 4 簡短獨白', 5: 'Part 5 句子填空', 6: 'Part 6 段落填空', 7: 'Part 7 閱讀理解'
};

/* Lucide 圖示（legacy 動態 HTML 用，路徑取自 @lucide/vue，ISC） */
const LUCIDE_ICONS = {"volume-2": "<path d=\"M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z\"/><path d=\"M16 9a5 5 0 0 1 0 6\"/><path d=\"M19.364 18.364a9 9 0 0 0 0-12.728\"/>", "book-open": "<path d=\"M12 5v16\"/><path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\"/>", "folder-open": "<path d=\"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2\"/>", "users": "<path d=\"M14 22v-1a3 3 0 0 0-3-3H5a3 3 0 0 0-3 3v1\"/><path d=\"M22 16v-1a3 3 0 0 0-3-3h-4\"/><circle cx=\"16\" cy=\"5\" r=\"3\"/><circle cx=\"8\" cy=\"11\" r=\"3\"/>", "wallet": "<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\"/>", "plane": "<path d=\"M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2\"/>", "megaphone": "<path d=\"M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z\"/><path d=\"M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14\"/><path d=\"M8 6v8\"/>", "factory": "<path d=\"M12 16h.01\"/><path d=\"M16 16h.01\"/><path d=\"M3 19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5a.5.5 0 0 0-.769-.422l-4.462 2.844A.5.5 0 0 1 15 10.5v-2a.5.5 0 0 0-.769-.422L9.77 10.922A.5.5 0 0 1 9 10.5V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z\"/><path d=\"M8 16h.01\"/>", "truck": "<path d=\"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2\"/><path d=\"M15 18H9\"/><path d=\"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14\"/><circle cx=\"17\" cy=\"18\" r=\"2\"/><circle cx=\"7\" cy=\"18\" r=\"2\"/>", "laptop": "<path d=\"M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z\"/><path d=\"M20.054 15.987H3.946\"/>", "bell-ring": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M22 8c0-2.3-.8-4.3-2-6\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/><path d=\"M4 2C2.8 3.7 2 5.7 2 8\"/>", "scale": "<path d=\"M12 3v18\"/><path d=\"m19 8 3 8a5 5 0 0 1-6 0zV7\"/><path d=\"M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1\"/><path d=\"m5 8 3 8a5 5 0 0 1-6 0zV7\"/><path d=\"M7 21h10\"/>", "handshake": "<path d=\"m11 17 2 2a1 1 0 1 0 3-3\"/><path d=\"m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4\"/><path d=\"m21 3 1 11h-2\"/><path d=\"M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3\"/><path d=\"M3 4h8\"/>", "landmark": "<path d=\"M10 18v-7\"/><path d=\"M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z\"/><path d=\"M14 18v-7\"/><path d=\"M18 18v-7\"/><path d=\"M3 22h18\"/><path d=\"M6 18v-7\"/>", "utensils": "<path d=\"M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2\"/><path d=\"M7 2v20\"/><path d=\"M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7\"/>", "heart-pulse": "<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/><path d=\"M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27\"/>", "tent": "<path d=\"M3.5 21 14 3\"/><path d=\"M20.5 21 10 3\"/><path d=\"M15.5 21 12 15l-3.5 6\"/><path d=\"M2 21h20\"/>", "shopping-bag": "<path d=\"M16 10a4 4 0 0 1-8 0\"/><path d=\"M3.103 6.034h17.794\"/><path d=\"M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z\"/>", "link": "<path d=\"m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13\"/><path d=\"m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11\"/><path d=\"m9 15 6-6\"/>", "building": "<path d=\"M12 10h.01\"/><path d=\"M12 14h.01\"/><path d=\"M12 6h.01\"/><path d=\"M16 10h.01\"/><path d=\"M16 14h.01\"/><path d=\"M16 6h.01\"/><path d=\"M8 10h.01\"/><path d=\"M8 14h.01\"/><path d=\"M8 6h.01\"/><path d=\"M9 22v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3\"/><rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"2\"/>"};
function lucideIcon(name, cls) {
  return '<svg class="lucide-inline ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (LUCIDE_ICONS[name] || '') + '</svg>';
}
const SPEAK_ICON = lucideIcon('volume-2');
/* 主題（淺/深）：改版 D 以淺色為預設，深色僅在使用者手動切換後套用 */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  const tb = document.getElementById('themeBtn'); if (tb) tb.setAttribute('aria-pressed', String(t === 'dark'));
}
(function initTheme() {
  const saved = store.get('theme', null);
  applyTheme(saved || 'light');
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
  if (!views[view]) view = 'home';
  currentView = view;
  stopTimers();
  if (typeof hideLookup === 'function') hideLookup();
  if (location.hash !== '#' + view) {
    try { history.pushState(null, '', '#' + view); } catch (e) { location.hash = view; }
  }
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
function openWordbook() {
  /* 非導覽列的生字本入口一律另開新分頁，保留目前練習頁面 */
  const url = location.href.split('#')[0] + '#wordbook';
  window.open(url, '_blank', 'noopener');
}
document.querySelectorAll('#nav button[data-view]').forEach(b => b.onclick = () => go(b.dataset.view));
/* 左上角品牌區回首頁（已在首頁時也回到頂部） */
const brandLink = document.querySelector('a.brand');
if (brandLink) brandLink.onclick = e => { e.preventDefault(); go('home'); };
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
  return `<ul class="opt-notes">${q.options.map((o, j) => {
    const n = optionNote(q, j);
    return `<li class="${n.ok ? 'ok' : 'bad'}"><div>${esc(n.text)}</div>${optionGlossRowHtml(o, j, q.answer, questionSpeakText(q))}</li>`;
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
      zh: w.zh, sentenceZh: sentenceZhOf(w.example), explain: `核心詞 ${w.word}（${w.zh}），主題「${w.theme}」。原例句：${w.example}` });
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
    ['Part 1–5、7 攻略', JSON.stringify(D.guides || []), '中：策略加分，前提是詞彙文法已具備', '保留，標命中詞']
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
  <section class="d-hero">
    <span class="d-hero-badge" style="display:inline-block;padding:6px 14px;border-radius:999px;font-weight:700">每天 15 分鐘 · 通勤也能學</span>
    <h1 class="d-hero-title">上班族的英文，<br>用<span style="color:#2563eb">零碎時間</span>練起來</h1>
    <p class="d-hero-sub">單字、文法、聽力、模擬題都在同一個地方，照著今日任務一步一步完成就好。</p>
    <div class="d-hero-cta"><button class="btn-primary d-cta-primary" onclick="go('plan')">開始今日任務 →</button>
    <button class="d-cta-secondary" onclick="go('guides')">先看功能</button></div>
    <div class="d-proof">
      <div><div class="d-proof-num">${allWords.length}</div><div class="d-proof-label">核心單字</div></div>
      <div><div class="d-proof-num">${allPhrases().length}</div><div class="d-proof-label">固定片語</div></div>
      <div><div class="d-proof-num">${allQuestions().length}</div><div class="d-proof-label">練習題</div></div>
      <div><div class="d-proof-num">${D.grammar.length}</div><div class="d-proof-label">文法單元</div></div>
    </div>
  </section>
  <div id="homeToday"></div>
  <div class="home-planbar">
    <button onclick="go('plan')"><b>A 300–500</b><span>打底：單字文法</span></button>
    <button onclick="go('plan')"><b>B 500–700</b><span>提速：聽讀模擬</span></button>
    <button onclick="go('plan')"><b>C 700–900</b><span>精準：錯題穩定</span></button>
  </div>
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
        <h3>Part 1–5、7 攻略</h3><p class="muted">聽力與閱讀解題步驟拆解，解析可一鍵跳回對應技巧。</p></button>
      <button class="card entry" onclick="go('wrong')"><div class="big">${wrong.length} 題</div>
        <h3>錯題本</h3><p class="muted">自動收錄錯題，重練到掌握。</p></button>
      <button class="card entry" onclick="openWordbook()"><div class="big">${savedWordList().length} 詞</div>
        <h3>生字本</h3><p class="muted">解答後加入的單字，獨立頁面反覆複習與匯出。</p></button>
    </div>
  </div>
  <div class="card"><h2>模擬試題題量分佈</h2>
    ${barsHtml(Object.keys(partCounts).map(p => ({ label: 'Part ' + p, correct: partCounts[p], total: allQuestions().length })))}
    <p class="muted small">縮編兩回＋片語專練共 ${allQuestions().length} 題（正式測驗為 200 題/回）；聽力 Part 1–4 以語音朗讀，逐字稿交卷後顯示。</p>
  </div>
  <section class="d-bottom-cta"><h2>今天的 15 分鐘，現在開始</h2>
  <p>進度保存在你的瀏覽器，隨時回來接著練，也可以匯出備份，換裝置不遺失。</p>
  <button class="btn-primary d-cta-primary" onclick="go('plan')">開始今日任務 →</button></section>` + coreDashboardHtml();
}

/* 攻略回連 */
function guideLinkHtml(q) {
  if (!D.guides || !(D.guides || []).some(g => g.part === q.part)) return '';
  const skill = q.skill || ({1:'主體與動作核對',2:'疑問詞與答案類型',3:'說話者與下一步行動',4:'短講目的與行動要求',5:'詞性與搭配判斷',7:'定位與同義改寫'}[q.part] || '解題步驟');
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
  main.innerHTML = pageHeadHtml('學習 · 攻略','解題攻略','原創技巧拆解：聽力 Part 1–4 與閱讀 Part 5、7。解析下方可一鍵跳回對應步驟，每篇攻略也可直接開始該 Part 練習。') + `<div class="card">
    ${coreBadgeHtml(JSON.stringify(guides), '攻略文本')}${coreChipsHtml(JSON.stringify(guides), 16)}</div>` +
    guides.map(g => `<div class="card"><h2>${esc(g.title)}</h2><p>${esc(g.intro)}</p>
      <div class="btn-row"><button class="btn-primary" onclick="startGuidePractice(${g.part})">做 Part ${g.part} 練習</button></div>
      ${g.steps.map((st, i) => `<div class="guide-step" id="step-${esc(st.id)}">
        <h3>步驟 ${i + 1}：${esc(st.name)}</h3><p>${esc(st.detail)}</p>
        ${st.example ? `<div class="passage">${esc(st.example)}</div>` : ''}
      </div>`).join('')}</div>`).join('');
}

/* ---------- 模擬試題 ---------- */
let test = null;
let answerMode = store.get('answerMode', 'practice');
function setAnswerMode(m) { answerMode = m; store.set('answerMode', m); views.test(); }
function renderTestSetup(host) {
  const root = host || main;
  const sets = [
    { id: 1, name: '第一回', qs: D.questions },
    { id: 2, name: '第二回', qs: D.questions2 || [] }
  ].filter(x => x.qs.length);
  const parts = [...new Set(allQuestions().map(q => q.part))].sort();
  root.innerHTML = pageHeadHtml('練習 · 模擬試題','模擬試題','一次一題作答，可用答題卡跳題、星號標記；遇到生字可選取查詞加入生字本，錯題自動進錯題本。') + `<div class="card">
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
      <span class="timer"><span id="timer">${fmt(test.seconds)}</span></span>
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
    <div class="explain"><b>解說：</b>${esc(q.explanation)}${answerWordHtml(q.options[q.answer], questionSpeakText(q))}${questionSpeakHtml(q)}</div>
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
      <div class="explain"><b>解說：</b>${esc(q.explanation)}${answerWordHtml(q.options[q.answer], questionSpeakText(q))}${questionSpeakHtml(q)}</div>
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
  const saved = savedWordList();
  return `<div class="card"><h3>生字本（${saved.length} 詞）</h3>
    <p class="muted">解答後加入或選字收藏的單字都在獨立的生字本頁面，可反覆複習或匯出 Anki。</p>
    <div class="btn-row"><button class="btn-primary" onclick="openWordbook()">開啟生字本</button><button onclick="exportWordbookAnki()">匯出生字本 Anki CSV</button></div></div>`;
}
function savedExample(i) { return (store.get('savedWords', [])[i] || {}).example || ''; }
function removeSaved(i) {
  const saved = savedWordList();
  saved.splice(i, 1);
  if (!writeSavedWords(saved)) { alert(SAVE_FAIL_MSG); return; }
  renderVocab();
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
const THEME_ART=[['book-open','核心詞彙'],['link','常用片語'],['folder-open','辦公行政'],['users','人事管理'],['wallet','財務會計'],['building','房屋地產'],['plane','商務旅行'],['megaphone','市場行銷'],['factory','研發生產'],['truck','採購物流'],['laptop','技術電腦'],['bell-ring','客戶服務'],['scale','合約法律'],['handshake','會議談判'],['landmark','政府政策'],['utensils','餐飲美食'],['heart-pulse','醫療健康'],['tent','活動展覽'],['shopping-bag','購物零售']];
function themeIconHtml(vi){ const a=THEME_ART[vi%THEME_ART.length]; return iconTileHtml(a[0], vi); }
/* 主題圖重做（#16）：移除鮮豔漸層與無關裝飾，改 D 版柔和底色＋白底圖示磚，與首頁功能卡一致 */
function themeArt(vi,cls){
  const a=THEME_ART[vi%THEME_ART.length];
  const tints=[['#eff6ff','#2563eb'],['#fffbeb','#d97706'],['#fff1f2','#e11d48'],['#ecfdf5','#059669'],['#f5f3ff','#7c3aed'],['#fff7ed','#ea580c']];
  const t=tints[Math.abs(vi)%tints.length];
  return `<svg class="theme-art ${cls||''}" viewBox="0 0 320 130" role="img" aria-label="${a[1]}情境圖" xmlns="http://www.w3.org/2000/svg">
    <rect width="320" height="130" fill="${t[0]}"/>
    <circle cx="286" cy="18" r="44" fill="${t[1]}" opacity=".08"/>
    <circle cx="24" cy="118" r="36" fill="${t[1]}" opacity=".08"/>
    <rect x="128" y="33" width="64" height="64" rx="16" fill="#ffffff"/>
    <g transform="translate(144,49) scale(1.35)" fill="none" stroke="${t[1]}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${LUCIDE_ICONS[a[0]] || ''}</g></svg>`;
}
/* 情境圖（2026-12-24 重繪）：依詞義＋例句選場景，原創 SVG 向量繪製，無外部素材。
   舊版只用中文釋義關鍵字對單一 emoji，未命中就落回主題圖示（核心主題＝星星），
   996 詞中 263 詞是預設圖、72 詞是星星。新版：專屬對照表 → 中文規則 → 例句英文規則 → 主題場景，
   不再有星星兜底；圖案是「主物＋情境道具＋狀態徽章」的記憶場景，正面不寫中文避免洩答。 */
const WORD_SCENE={};
('unclear:ambiguous,imply,otherwise,condition,proviso,precondition,prerequisite,in the event of,regardless of;'
+'clothes:rack,apron,try on,blinds,carpet,lanyard;'
+'people:census,rally,diverse,diversity,demographic,attendee,quorum,consist,population;'
+'cursor:cursor,homepage,browser,link,module,function,feature,interface;'
+'mail:inbox,mailbox,attachment,callback,extension,postage;'
+'prototype:mockup,formula,benchmark,calibration,threshold,prototype;'
+'forklift:forklift,crane,conveyor,assembly line;'
+'food:marinade,broth,bake,bland,spicy,snack,chef,cuisine,entree,appetizer,portion;'
+'ticket:voucher,ticket,check-in,terminal,standby;'
+'wedding:wedding,medal,ceremony;'
+'map:zoning,abroad,domestic,national,driveway,jurisdiction,constitution;'
+'travel:voyage,journey,trip,tour,commute,altitude;'
+'office:adapter,binder,cabinet,storage,bookshelf,clipboard,desk lamp,ergonomic,highlighter,keycard,laminator,mousepad,paperclip,shredder,partition,projector,spreadsheet,wastebasket,whiteboard,turnstile,workstation,counter,boutique;'
+'tech:firewall,wireless,sensor,biometric,broadband,compatible,firmware,encryption,graphics card,motherboard,security,access,domain;'
+'people2:hire,shift,career,morale,remote,tenure,absence,assignment,flexible,guideline,vacancy,workload,authority,performance,probation,workplace,acqui-hire,responsibility,gig,heir,former,session;'
+'money:net,audit,annual,credit,accumulate,deductible,forecast,overdue,revenue,withdraw,bookkeeping,depreciation,discount rate,outstanding,quarterly,transaction,amortization,liquidity,auction;'
+'building:broker,heating,entrance,facility,floor plan,construction,renovation,air conditioning,square footage;'
+'marketing:appeal,attract,brochure,launch,promote,behavior,convince,generate,incentive,influence,loyalty,outreach,purchase,differentiate,endorsement,exclusive,preference,subscription;'
+'factory:detect,upgrade,corrective,optimize,rework,rigorous,scientific,breakthrough,certification,durability,sturdy,stock,package,outsourcing;'
+'law:dispute,plaintiff,terminate,allegation,confidential,defamation,infringement,negligence,nondisclosure,settlement,confidentiality,embezzlement,void;'
+'meeting:adjourn,motion,rebuttal,concession,deliberation,flexibility;'
+'nature:emission,energy,relax,habit,rest;'
+'health:nurse,clinic,vitamin;'
+'event:parade,carnival,dismantle,exhibitor,fireworks,in honor of,in memory of;'
+'yoga:yoga;'
+'idea:definite,comprehensive,thorough,meticulous,remarkable,preliminary,eventually,immediate,frequent,convenient,inconvenient,familiar,identify,expose,exceed,affect,concern,current,depend,trust,merge,postpone,restock,respectively,in terms of,instead of,prior to,in charge of,in contrast to,in control of,in relation to,in return for,in search of,replace'
).split(';').forEach(g=>{const i=g.indexOf(':');g.slice(i+1).split(',').forEach(w=>WORD_SCENE[w]=g.slice(0,i));});
/* 情境圖 review 修復（2026-12-24）：逐詞覆寫不貼切場景，優先於規則 */
('appliance:air conditioning,desk lamp,fan,heating,lighting,plug,ventilation;'
+'badge:badge,certification,credential,keycard,lanyard;'
+'ballot:ballot,election,vote,voter;'
+'boat:ferry,port,voyage;'
+'building:agency,attic,auditorium,basement,blinds,brick,bureau,carpet,domestic,embassy,establish,exit,flooring,municipality,occupancy,partition,rent,turnstile,utilities;'
+'car:driveway,garage,parking lot,taxi;'
+'change:adjust,alternative,differentiate,exchange,in contrast to,instead of,merge,replace,replacement,swap;'
+'chartUp:advancement,efficient,extensive,performance,productivity,remarkable,trend;'
+'clothes:appropriate,durability,footwear,material,size;'
+'contract:agreement,breach,commit,deal,deed,guarantee,lease,obligation,on behalf of,precondition,prerequisite,proviso,renew,terminate,warranty;'
+'crane:construction,crane;'
+'dice:arbitrary;'
+'dispute:deadlock,dispute,impasse,oppose,rebuttal,stalemate,stance;'
+'doc:application,assignment,brochure,business card,catalog,comprehensive,document,edit,folder,manual,memo,memorandum,notebook,official,passport,photocopy,preliminary,proposal,qualification,reference,request,spreadsheet,valid,visa;'
+'education:guidance,mentor,program,training;'
+'event:banquet,ceremony,display,exhibit,expo,lineup,pavilion,rally,showcase,teardown,venue;'
+'factory:assembly line,conveyor,dismantle,equipment,fix,generate,maintenance,mechanism,operation,repair,undergo;'
+'faucet:faucet,plumbing;'
+'floorplan:floor plan,layout;'
+'food:flavor,formula,kitchen,produce;'
+'give:charity,giveaway,grant,in exchange for,in return for,incentive,sponsorship;'
+'health:diabetes,diet,dizzy,dosage,energy,ergonomic,fever,habit,headache,immunity,recover,vision,wound;'
+'idea:breakthrough,come up with,hypothesis,innovation,invent,invention,patent;'
+'lab:experiment,laboratory,scientific;'
+'law:acquit,arbitration,bail,comply,constitution,customs,enforce,evict,eviction,evidence,jurisdiction,liability,protection,verdict,veto,witness;'
+'link:affect,alliance,depend,in keeping with,in line with,in relation to,in response to,link,otherwise,outsourcing,regardless of;'
+'list:additional,agenda,aspect,assortment,condition,consist,criterion,detail,entire,guideline,in terms of,inspection,itinerary,method,norm,overall,process,protocol,requirement,respectively,square footage,standard,vacancy;'
+'lock:confidential,confidentiality,nondisclosure,privacy;'
+'logistics:bulk,courier,deliver,delivery,dispatch,distribute,distribution,freight,inventory,outbound,package,stock,storage,warehouse;'
+'mail:attach,envelope,forward,invite,notify,rsvp;'
+'map:altitude,destination,district,downtown,route;'
+'marketing:awareness,brand,campaign,commercial,conversion,demo,feature,goodwill,logo,popularity,product,promotional,testimonial,trademark;'
+'medal:award,medal,prize;'
+'meeting:attendee,bargaining,hybrid,in favor of,panelist,quorum,session;'
+'memorial:in memory of;'
+'mic:keynote,microphone,podium,speaker;'
+'money:acqui-hire,acquire,acquisition,calculate,coverage,estimate,exceed,hedge,reimbursement,solvency,substantial,waive;'
+'nature:carbon,conserve,expose,preserve;'
+'office:furniture,office,supply,workplace;'
+'people:attendance,audience,behalf,behavior,career,community,competitor,counterpart,crowd,empathy,endorsement,gig,hire,influence,loyalty,morale,onboarding,outreach,preference,prospect,queue,referral,supplier,trust;'
+'people2:allocate,assign,benefit,capable,competent,delegate,eligible,escalate,perk,promotion,qualify,undertake,welfare;'
+'person:arbitrator,authority,chairperson,confident,emcee,engineer,facilitator,heir,host,in charge of,in control of,mediator,negotiator,professional,receptionist,scientist,visitor;'
+'place:lounge;'
+'prototype:iteration;'
+'service:amenity,available,client,convenient,counter,customer,security;'
+'shopping:barcode,boutique,bundle,buyer,checkout,consumer,exclusive,flagship,outlet,preorder,procurement,purchase,rack,restock,subscription,voucher,wholesale;'
+'sleep:insomnia,relax,rest,sleep;'
+'stats:average,quantity;'
+'talk:advise,advocate,appeal,assert,clarification,convince,discussion,haggle,inquire,inquiry,recommend,reply,respond,review;'
+'target:accurate,adequate,approximately,benchmark,crucial,definite,target;'
+'tech:adapter,browser,configure,delete,demonstrate,detect,function,helpline,homepage,install,kiosk,module,mousepad,optimize,processor,projector,remote,settings,telephone,testing,upgrade,username,workstation;'
+'think:approach,attitude,attribute,complex,deliberation,familiar,research,resolve,strategy,survey;'
+'ticket:booking,cancel,coupon,fare;'
+'time:absence,advance,annual,anticipate,arrival,constant,current,delay,departure,eventually,expect,extend,flexibility,flexible,former,frequent,immediate,layover,overtime,patience,postpone,prior to,quarterly,shift,simultaneously,tenure;'
+'transit:commute,platform,subway,train,transport;'
+'trash:landfill,recycle,waste,wastebasket;'
+'travel:abroad,carrier,holiday,overhead,passenger,terminal;'
+'unclear:circumstance,inevitable;'
+'unlock:enable;'
+'warning:concern,difficulty,fault,in the event of,inconvenient,issue,precaution,prohibit,threshold;'
).split(';').forEach(g=>{if(!g)return;const i=g.indexOf(':');g.slice(i+1).split(',').forEach(w=>WORD_SCENE[w]=g.slice(0,i));});
/* 情境圖全量掃描修正（#10 方案A）：明顯不對25詞＋牽強換場景，逐詞覆寫優先於規則 */
('altitude:altitude;'
+'appliance:install,utilities;'
+'badge:biometric,customs,passport,security;'
+'balcony:balcony;'
+'ballot:in favor of;'
+'billboard:billboard;'
+'building:appraisal,available,commercial,entire;'
+'cancelX:cancel;'
+'change:affect,clawback;'
+'chartDown:amortization,depreciation;'
+'chartUp:demand,generate;'
+'circumstance:circumstance;'
+'clothes:blinds,label,rack;'
+'contract:coverage,heir,mortgage;'
+'corridor:corridor;'
+'cursor:browser,touchscreen;'
+'desktop:desktop;'
+'dispute:differ;'
+'doc:audit,bookkeeping,extensive,invoice,ledger,slip,statement;'
+'elevator:elevator;'
+'emission:emission,pollution;'
+'event:carpet,judge;'
+'eyes:apparent,evident;'
+'factory:engineer,renovation,teardown;'
+'ferry:ferry;'
+'flood:flood;'
+'floorplan:square footage;'
+'food:banquet;'
+'gate:gate;'
+'give:loyalty,perk,welfare;'
+'gov:minister;'
+'health:benefit;'
+'heater:heating;'
+'idea:contribute,design;'
+'janitor:janitor;'
+'lab:formula,scientist;'
+'laptop:laptop;'
+'law:trademark;'
+'lighting:lighting;'
+'list:ensure,precondition,prerequisite,quality,survey;'
+'lock:encryption;'
+'logistics:adequate,gig,sturdy,wholesale;'
+'mail:distribute,email,phishing,reply,subscription;'
+'marker:marker;'
+'marketing:appeal,showcase;'
+'meeting:acqui-hire,buy-in,outsourcing,party;'
+'mic:emcee,host;'
+'mockup:mockup;'
+'money:grant;'
+'office:desk lamp,lounge;'
+'overhead:overhead;'
+'patio:patio;'
+'people2:broker,confident,landlord,professional,signatory,supervisor,tenant;'
+'prohibit:prohibit;'
+'prototype:develop;'
+'rainEvent:despite;'
+'remoteWork:adapt;'
+'rooftop:rooftop;'
+'seat:seat;'
+'service:goodwill,hotel,lobby,receptionist;'
+'shoe:footwear;'
+'shopping:assortment,display,holiday,product;'
+'stairs:stairwell;'
+'stats:calculate,spreadsheet;'
+'suitcase:baggage,luggage;'
+'talk:debate,testimonial;'
+'target:calibration;'
+'tech:application,callback,convenient,demo,extension,feature,program;'
+'think:in search of;'
+'ticket:receipt,wristband;'
+'time:inconvenient,overdue;'
+'travel:domestic,layover;'
+'unclear:issue;'
+'unlock:access,login;'
+'videoMeet:hybrid;'
+'warning:downtime,escalate,expose,inevitable;'
+'yoga:energy,fitness,muscle,relax')
.split(';').forEach(g=>{if(!g)return;const i=g.indexOf(':');g.slice(i+1).split(',').forEach(w=>WORD_SCENE[w]=g.slice(0,i));});
const SCENE_RULES=[
 [/模稜|含糊|模糊|不清|暗示|意味/,'unclear'],
 [/爭議|糾紛|衝突|爭論|辯論|投訴|抱怨|反駁|指控|誹謗/,'dispute'],
 [/錢|金|費|價|成本|預算|帳|稅|薪|獎金|貸款|債務|基金|投資|股|利潤|收入|支出|付款|現金|支票|發票|收據|折扣|退款|財務|會計|審計|稽核|資產|負債|資本|利息|匯率|貨幣|銀行|存款|保險|賠償|罰款|小費|租金|押金|餘額|金額|赤字|盈餘|補助|津貼|福利|年金|營收|信用|提領|交易|拍賣|淨額|自付額|折現|攤銷|流動性|折舊|簿記/,'money'],
 [/增加|上升|成長|改善|擴大|提高|加強|加速|超越|超過|顯著|累積|預測/,'chartUp'],
 [/減少|下降|衰退|縮小|降低|減速|逾期|未清償|短缺|缺乏/,'chartDown'],
 [/會議|談判|協商|討論|簡報|演講|議程|主持|出席|投票|選舉|委員|代表|協議|共識|僵局|仲裁|調解|提案|決議|休會|動議|場次|讓步|審議|法定人數/,'meeting'],
 [/合約|條款|簽署|簽名|同意|授權|許可|保密|機密|但書|前提|先決/,'contract'],
 [/法律|法規|訴訟|法院|律師|控告|起訴|違約|違反|責任|義務|權利|證書|契據|專利|版權|商標|政策|政府|機關|議會|官方|規定|規範|標準|資格|證照|執照|原告|侵權|疏忽|管轄|憲法|侵占|和解|終止|無效/,'law'],
 [/電腦|軟體|硬體|網路|網站|郵件|資料|數據|檔案|程式|系統|伺服器|密碼|登入|下載|上傳|螢幕|鍵盤|印表機|裝置|技術|數位|線上|虛擬|自動|故障|當機|病毒|備份|版本|平台|介面|雲端|電子|充電|插頭|電池|訊號|連線|游標|首頁|瀏覽器|防火牆|無線|感測|生物辨識|寬頻|相容|韌體|加密|顯示卡|主機板|存取|網域|模組|功能|連結|安全/,'tech'],
 [/旅行|航班|飛機|機場|登機|行李|旅館|飯店|住宿|訂房|車票|票價|火車|公車|計程車|租車|護照|簽證|海關|目的地|行程|出差|觀光|遊客|導遊|地圖|路線|抵達|出發|延誤|轉機|座位|港口|渡輪|駕駛|停車|航程|旅程|旅遊|通勤|航廈|報到|候補|國外|國內|海拔/,'travel'],
 [/房屋|房地產|租賃|出租|承租|房東|房客|公寓|住宅|辦公室|大樓|建築|樓層|房間|廚房|浴室|陽台|庭院|花園|屋頂|家具|裝修|維修|冷氣|電梯|樓梯|走廊|大廳|倉庫|土地|社區|鄰居|物業|入口|設施|平面圖|建設|翻修|空調|面積|暖氣|經紀人|分區/,'building'],
 [/食物|餐|廚師|餐廳|菜單|烹飪|美味|食材|蔬菜|水果|海鮮|甜點|飲料|咖啡|茶|酒|早餐|午餐|晚餐|宴會|外燴|訂位|烘焙|麵包|蛋糕|食譜|口味|營養|飲食|辣|醃料|高湯|點心|料理|主菜|圍裙|份量/,'food'],
 [/健康|醫療|醫院|醫生|護士|護理|病人|疾病|症狀|疼痛|治療|藥|手術|檢查|診斷|疫苗|牙科|心理|壓力|運動|健身|睡眠|疲勞|受傷|過敏|氣喘|血壓|心臟|感染|衛生|消毒|口罩|急救|復健|體重|診所|維生素|瑜伽|休息|習慣/,'health'],
 [/購物|零售|商店|商場|顧客|消費者|商品|產品|標籤|貨架|走道|櫃台|櫃檯|收銀|結帳|退貨|換貨|特賣|促銷|優惠|品牌|包裝|尺寸|顏色|款式|服裝|鞋|禮物|紀念品|庫存|缺貨|售罄|訂購|配送|精品店|兌換券|試穿|補貨|陳列架|衣架/,'shopping'],
 [/市場|行銷|廣告|宣傳|銷售|推銷|客戶|調查|問卷|趨勢|競爭|市占|策略|社群|媒體|新聞|雜誌|電視|廣播|橫幅|海報|傳單|目錄|展示|展覽|發表會|贊助|公關|形象|口碑|評論|評價|評分|排名|暢銷|需求|吸引|型錄|推出|推廣|行為|信服|族群|誘因|忠誠|外展|購買|區隔|代言|獨家|偏好|訂閱|特色/,'marketing'],
 [/生產|製造|工廠|研發|研究|開發|設計|工程|品質|檢驗|測試|實驗|樣品|原型|零件|組裝|機器|原料|材料|產量|產能|效率|缺陷|瑕疵|創新|發明|流程|操作|出貨|偵測|配方|公式|升級|基準|矯正|最佳化|返工|嚴格|科學|門檻|突破|校準|耐用|認證|模型|樣機/,'factory'],
 [/採購|物流|供應|訂單|運送|貨運|卡車|條碼|追蹤|交貨|收貨|驗收|進口|出口|關稅|貨櫃|搬運|裝載|卸貨|運費|運輸|供應鏈|批發|經銷|代理|存貨|包裹|外包|產線|輸送帶|堆高機|起重機|吊車|堅固/,'logistics'],
 [/人事|員工|雇主|雇員|招募|招聘|面試|錄取|辭職|退休|升遷|晉升|薪資|培訓|訓練|考核|績效|主管|經理|同事|團隊|部門|職位|職缺|申請者|候選人|履歷|經驗|技能|專業|領導|加班|休假|請假|出勤|紀律|解雇|裁員|全職|兼職|實習|雇用|班別|與會者|職涯|士氣|遠端|任期|年資|缺席|任務|彈性|準則|空缺|工作量|權限|多元|表現|試用期|職場|職責|集會|人口|普查/,'people'],
 [/辦公|行政|文件|報告|備忘錄|信件|信封|郵寄|影印|列印|掃描|傳真|電話|日曆|預約|安排|通知|公告|表格|申請表|填寫|提交|審核|批准|歸檔|整理|辦公桌|文具|筆記本|資料夾|抽屜|識別證|名片|接待|訪客|轉接器|活頁夾|櫃子|儲存|附件|書架|夾板|檯燈|人體工學|螢光筆|門禁卡|護貝|信箱|滑鼠墊|迴紋針|碎紙|分機|隔板|郵資|投影|試算表|廢紙簍|白板|閘門|工作站|收件匣|回電/,'office'],
 [/活動|博覽|研討會|講座|工作坊|典禮|慶典|晚會|頒獎|獎項|比賽|競賽|表演|音樂會|戲劇|電影|藝術|博物館|節慶|假日|週年|開幕|閉幕|入場|門票|票券|舞台|音響|燈光|佈置|裝飾|邀請|嘉賓|募款|慈善|婚禮|獎牌|勳章|遊行|嘉年華|拆除|參展|煙火|地毯|掛繩|致敬|紀念/,'event'],
 [/服務|客服|協助|幫助|支援|諮詢|詢問|投訴|抱怨|問題|解決|回覆|回應|滿意|保固|禮貌|態度|等待|排隊|熱線|專線|售後|安裝|設定|教學|指導|說明|手冊|指南|更換|不便|方便|便利/,'service'],
 [/時間|日期|期限|截止|到期|延遲|提前|準時|遲到|日程|期間|階段|開始|結束|完成|進度|計畫|小時|分鐘|季節|春季|夏季|秋季|冬季|週末|平日|早晨|下午|晚上|夜晚|延後|最終|終於|立即|頻繁|經常|每年|每季|以前|前任|目前|現行/,'time'],
 [/天氣|氣候|雨|雪|颱風|微風|雲|晴|溫度|濕度|颱風|地震|洪水|火災|災害|環境|自然|植物|動物|海洋|河流|山|森林|公園|花|樹|空氣|污染|回收|節能|環保|永續|太陽能|能源|資源|垃圾|排放|精力|放鬆/,'nature'],
 [/教育|學習|學校|大學|學院|課程|學位|文憑|考試|測驗|成績|分數|論文|教授|老師|學生|學員|圖書館|書籍|教材|字典|語言|翻譯|口譯|閱讀|寫作|聽力|文法|單字|發音/,'education'],
 [/車輛|汽車|巴士|地鐵|捷運|腳踏車|機車|高速公路|橋|隧道|紅綠燈|路口|乘客|月台|車站|燃料|汽油|輪胎|引擎|煞車|安全帶|車道/,'car'],
 [/重要|主要|關鍵|核心|基本|必要|必須|可能|確定|明顯|清楚|複雜|簡單|困難|容易|快速|緩慢|有效|適當|正確|錯誤|準確|精確|大約|幾乎|完全|部分|全部|相同|不同|類似|獨特|普通|特殊|一般|具體|正式|公開|私人|商業|工業|明確|肯定|全面|綜合|徹底|詳盡|一絲不苟|嚴謹|顯著|非凡|初步|預備|熟悉|常見|條件|狀況|影響|擔憂|關切|涉及|組成|取決|依靠|信任|合併|否則|分別|各自|國家|全國/,'idea'],
 [/市長|州長|部長|會員|選民|證人|裁判|評審|引座員|管理員|清潔人員|聽眾|觀眾|群眾|倡導者|成員|人員|人物|客人|使用者|讀者|作者|編輯|記者|藝術家|音樂家|演員|歌手|選手|教練|志工|居民|公民|旅客|司機|農夫|工人|工程師|設計師|建築師|會計師|顧問|專家|學者|科學家|繼承人|零工/,'person'],
 [/場地|地點|位置|市中心|地下室|閣樓|車庫|休息室|貴賓室|大使館|旗艦店|場所|區域|地區|地帶|郊區|鄉村|城市|城鎮|村莊|首都|碼頭|廣場|街道|巷|大道|十字路口|角落|邊緣|中心|頂部|底部|內部|外部|前方|後方|旁邊|對面|附近|遠處/,'place'],
 [/溝通|對話|傳達|表達|陳述|聲明|宣告|宣布|告知|解釋|描述|敘述|提及|引用|回答|請求|要求|命令|指示|建議|勸告|說服|談話|聊天|回饋|意見|批評|讚美|道歉|感謝|祝賀|歡迎|告別|問候/,'talk'],
 [/思考|考慮|認為|相信|假設|推測|預期|期待|預料|意識|知情|理解|了解|知道|記得|忘記|分析|判斷|決定|選擇|比較|對照|評估|估計|計算|測量|觀察|注意|專注|聚焦|焦點|重點|細節|因素|要素|方面|層面|概念|想法|觀點|態度|信念|信心|耐心|同理心|隱私|願景|目標|目的|意圖|動機|識別|確認|找出|暴露|揭露/,'think'],
 [/達成|實現|履行|滿足|成功|成就|努力|嘗試|致力|承諾|保證|確保|勝任|能力|能幹|熟練|才華|優勢|好處|利益|價值|水準|程度|範圍|規模|數量|總數|比例|比率|百分比|平均|總計|合計|整體|多數|少數|額外|附加|替代|選項|方案|方法|方式|途徑|手段|工具|設備|儀器|器具|用品|物品|物件|物質|成分|元素|碳|磚|金屬|塑膠|玻璃|木材|布料|紙張/,'target'],
 [/副本|複製|記錄|紀錄|名單|清單|小冊子|說明書|摘要|大綱|草稿|原稿|稿件|文章|雜誌|報紙|訊息|簡訊|海報|傳單|標籤|貼紙|記號|符號|標誌|圖表|圖形|圖片|照片|影像|影片|錄音|錄影/,'doc'],
 [/漏|洩漏|損壞|破損|裂|斷線|斷裂|中斷|停電|斷線|危險|危害|風險|威脅|警告|警報|緊急|事故|意外|傷害|傷口/,'warning'],
 [/分配|分派|指派|委派|派遣|發送|轉寄|轉交|寄送|交付|呈交|提供|供應|給予|贈送|捐款|捐贈|貢獻|促成|合作|結盟|聯盟|夥伴|組織|機構|單位|局|處|委員會|協會|學會|基金會|公司|企業|集團|商譽|善意|信譽|名聲/,'give'],
 [/放棄|免除|否決|無罪|裁決|判決|驅逐|勒令|遵守|配合|符合|適應|調整|改變|轉變|轉換|取代|交換|互換|退還|歸還|償還|補償|彌補|修復|修理|維護|保養|保護|保存|節約|節省|浪費|消耗|使用|利用|應用|實施|執行|實行|進行|處理|應對|面對|克服|避免|預防|防止|阻止|禁止|允許|批准|接受|拒絕|反對|抗議|申訴/,'change'],
 [/大批|散裝|大量|眾多|許多|很多|很少|少數|足夠|充足|不足|過剩|多餘|次要|首要|根本|本質|特徵|特性|性質|屬性|特點|優點|缺點|長處|短處|強項|弱項|機會|挑戰|議題|主題|話題|內容|資訊|消息|事實|真相|證據|證明|跡象|徵兆|信號|指示|標示|標記/,'list'],
 [/因為|由於|因此|所以|然而|但是|雖然|儘管|如果|除非|為了|以便|根據|依照|關於|對於|除了|包括|例如|特別是|尤其|此外|另外|同時|首先|其次|最後|總之|事實上|實際上|顯然|無論|只要|一旦|自從|直到|代替|而不是|之前|負責|相反|掌控|控制|有關|回報|尋找|萬一|不論|不管/,'link']];
const SCENE_RULES_EN=[
 [/\b(clause|contract|agreement|terms|signature|sign|legal|court|lawyer|policy|regulation|permit|license)\b/,'contract'],
 [/\b(meeting|committee|board|agenda|discuss|negotiat|presentation|conference|session|vote)\b/,'meeting'],
 [/\b(price|cost|budget|payment|invoice|salary|profit|revenue|sales|discount|refund|bank|loan|tax|fee|charge|expense|financial|account)\b/,'money'],
 [/\b(flight|airport|hotel|travel|trip|ticket|train|bus|passenger|baggage|tour|journey|voyage)\b/,'travel'],
 [/\b(computer|software|website|online|email|internet|system|data|file|screen|printer|device|password|download|app)\b/,'tech'],
 [/\b(office|desk|document|report|form|file|folder|printer|paper|letter|mail|schedule|calendar)\b/,'office'],
 [/\b(customer|client|service|support|complaint|help|request|inquiry)\b/,'service'],
 [/\b(product|store|shop|retail|market|brand|advertis|promotion|campaign|consumer|purchase|order)\b/,'marketing'],
 [/\b(factory|machine|equipment|production|manufactur|quality|inspection|engineer|design|test|sample|material)\b/,'factory'],
 [/\b(delivery|shipment|warehouse|package|supplier|inventory|stock|shelf|shelves|truck|shipping)\b/,'logistics'],
 [/\b(employee|staff|manager|team|hire|training|interview|candidate|department|workplace|career)\b/,'people'],
 [/\b(building|room|floor|apartment|house|office space|rent|lease|construction|renovation|entrance|facility)\b/,'building'],
 [/\b(food|restaurant|menu|coffee|meal|lunch|dinner|breakfast|chef|kitchen|taste|soup|bread)\b/,'food'],
 [/\b(health|hospital|doctor|nurse|patient|medical|medicine|clinic|exercise|pain|treatment)\b/,'health'],
 [/\b(event|festival|ceremony|concert|exhibition|award|celebrat|wedding|parade|fireworks)\b/,'event'],
 [/\b(weather|rain|snow|environment|energy|park|tree|river|ocean|nature|recycle)\b/,'nature'],
 [/\b(school|student|course|class|exam|study|learn|teacher|university|training)\b/,'education'],
 [/\b(car|road|drive|parking|vehicle|traffic|station|commute)\b/,'car'],
 [/\b(deadline|schedule|time|date|delay|postpone|early|late|annual|quarterly|morning|evening)\b/,'time'],
 [/\b(question|answer|explain|describe|announce|inform|notice|message|talk|speak|discuss)\b/,'talk'],
 [/\b(check|review|inspect|examine|verify|confirm|identify|search|find|research|analyze)\b/,'think']];
const THEME_SCENE=['idea','link','office','people','money','building','travel','marketing','factory','logistics','tech','service','contract','meeting','law','food','health','event','shopping'];
function wordScene(w,vi){
  const key=String(w.word||'').toLowerCase();
  if(WORD_SCENE[key])return WORD_SCENE[key];
  const zh=w.zh||'';
  for(const [re,s] of SCENE_RULES)if(re.test(zh))return s;
  const en=((w.example||'')+' '+key).toLowerCase();
  for(const [re,s] of SCENE_RULES_EN)if(re.test(en))return s;
  return THEME_SCENE[vi>=0?vi%THEME_SCENE.length:0]||'idea';
}
function wordIcon(w,vi){return wordScene(w,vi);}
function wordSeed(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
/* 原創向量道具（100×100 座標盒），c=主色 a=輔色 */
const ART={
 doc:(c,a)=>`<rect x="22" y="8" width="56" height="84" rx="6" fill="#fff" stroke="${c}" stroke-width="5"/><path d="M62 8v16h16" fill="${a}"/><path d="M34 40h32M34 54h32M34 68h20" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
 person:(c,a)=>`<circle cx="50" cy="30" r="17" fill="${a}"/><path d="M18 92c3-24 16-34 32-34s29 10 32 34z" fill="${c}"/>`,
 bubbleQ:(c,a)=>`<path d="M14 16h72a8 8 0 018 8v38a8 8 0 01-8 8H44l-16 16V70H14a8 8 0 01-8-8V24a8 8 0 018-8z" fill="#fff" stroke="${c}" stroke-width="5"/><text x="50" y="58" font-size="42" font-weight="800" fill="${c}" text-anchor="middle">?</text>`,
 bubbleBang:(c,a)=>`<path d="M14 16h72a8 8 0 018 8v38a8 8 0 01-8 8H56l-16 16V70H14a8 8 0 01-8-8V24a8 8 0 018-8z" fill="${a}"/><text x="50" y="58" font-size="42" font-weight="800" fill="#fff" text-anchor="middle">!</text>`,
 coin:(c,a)=>`<circle cx="50" cy="50" r="38" fill="${a}" stroke="${c}" stroke-width="6"/><text x="50" y="66" font-size="44" font-weight="800" fill="${c}" text-anchor="middle">$</text>`,
 chart:(c,a)=>`<path d="M14 86h74M14 86V14" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M22 70l20-18 16 10 24-30" fill="none" stroke="${a}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M70 30h14v14" fill="none" stroke="${a}" stroke-width="7" stroke-linecap="round"/>`,
 chartDown:(c,a)=>`<path d="M14 86h74M14 86V14" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M22 28l20 18 16-8 24 30" fill="none" stroke="${a}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M70 56h14v14" fill="none" stroke="${a}" stroke-width="7" stroke-linecap="round" transform="rotate(90 77 63)"/>`,
 building:(c,a)=>`<rect x="24" y="14" width="52" height="78" rx="4" fill="${c}"/><path d="M36 28h10M54 28h10M36 44h10M54 44h10M36 60h10M54 60h10" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M44 92V76h12v16" fill="${a}"/>`,
 plane:(c,a)=>`<path d="M8 62L92 18l-22 58-18-20-24 14 6-22z" fill="${c}"/><path d="M52 56L92 18" stroke="${a}" stroke-width="5"/>`,
 truck:(c,a)=>`<rect x="6" y="26" width="52" height="40" rx="4" fill="${c}"/><path d="M58 40h20l14 14v12H58z" fill="${a}"/><circle cx="26" cy="74" r="10" fill="#334155"/><circle cx="74" cy="74" r="10" fill="#334155"/>`,
 box:(c,a)=>`<path d="M50 10l38 18v44L50 90 12 72V28z" fill="${a}"/><path d="M12 28l38 18 38-18M50 46v44" fill="none" stroke="${c}" stroke-width="5"/>`,
 phone:(c,a)=>`<rect x="30" y="6" width="40" height="88" rx="9" fill="${c}"/><rect x="37" y="18" width="26" height="52" rx="3" fill="#fff"/><circle cx="50" cy="82" r="5" fill="${a}"/>`,
 calendar:(c,a)=>`<rect x="12" y="16" width="76" height="72" rx="8" fill="#fff" stroke="${c}" stroke-width="5"/><path d="M12 38h76" stroke="${c}" stroke-width="5"/><path d="M30 8v16M70 8v16" stroke="${a}" stroke-width="7" stroke-linecap="round"/><circle cx="34" cy="56" r="5" fill="${a}"/><circle cx="52" cy="56" r="5" fill="${c}"/><circle cx="68" cy="72" r="5" fill="${a}"/>`,
 clock:(c,a)=>`<circle cx="50" cy="52" r="40" fill="#fff" stroke="${c}" stroke-width="6"/><path d="M50 52V30M50 52l16 10" stroke="${a}" stroke-width="7" stroke-linecap="round"/>`,
 scale:(c,a)=>`<path d="M50 12v64M26 88h48" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M16 26h68" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M16 26l-10 22h20zM84 26l-10 22h20z" fill="${a}"/><circle cx="50" cy="14" r="7" fill="${a}"/>`,
 gear:(c,a)=>`<g fill="${c}">${[0,45,90,135,180,225,270,315].map(d=>`<rect x="44" y="4" width="12" height="20" rx="3" transform="rotate(${d} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="30" fill="${c}"/><circle cx="50" cy="50" r="14" fill="${a}"/>`,
 cross:(c,a)=>`<rect x="14" y="14" width="72" height="72" rx="16" fill="#fff" stroke="${c}" stroke-width="5"/><path d="M42 28h16v14h14v16H58v14H42V58H28V42h14z" fill="${a}"/>`,
 cloche:(c,a)=>`<path d="M12 70a38 34 0 0176 0z" fill="${c}"/><circle cx="50" cy="30" r="7" fill="${a}"/><path d="M6 82h88" stroke="${a}" stroke-width="7" stroke-linecap="round"/>`,
 bag:(c,a)=>`<path d="M20 34h60l6 58H14z" fill="${c}"/><path d="M36 34a14 14 0 0128 0" fill="none" stroke="${a}" stroke-width="7"/>`,
 megaphone:(c,a)=>`<path d="M14 42v18h14l44 22V20L28 42z" fill="${c}"/><path d="M28 60l6 26h14l-8-24" fill="${a}"/><path d="M82 34a22 22 0 010 34" fill="none" stroke="${a}" stroke-width="6" stroke-linecap="round"/>`,
 leaf:(c,a)=>`<path d="M84 14C44 18 18 40 16 82c42-2 64-28 68-68z" fill="${c}"/><path d="M22 78C38 54 58 36 80 20" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round"/>`,
 book:(c,a)=>`<path d="M50 24C38 14 22 12 12 16v66c10-4 26-2 38 8 12-10 28-12 38-8V16c-10-4-26-2-38 8z" fill="${c}"/><path d="M50 24v66" stroke="${a}" stroke-width="5"/>`,
 car:(c,a)=>`<path d="M14 62l10-26a8 8 0 018-5h36a8 8 0 018 5l10 26v18H74v-8H26v8H14z" fill="${c}"/><path d="M30 40h40l6 16H24z" fill="#fff"/><circle cx="30" cy="80" r="9" fill="#334155"/><circle cx="72" cy="80" r="9" fill="#334155"/>`,
 house:(c,a)=>`<path d="M50 10l40 34H76v46H24V44H10z" fill="${c}"/><path d="M42 90V62h16v28" fill="${a}"/>`,
 shield:(c,a)=>`<path d="M50 6l34 12v28c0 24-14 40-34 48C30 86 16 70 16 46V18z" fill="${c}"/><path d="M34 50l11 11 22-24" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
 target:(c,a)=>`<circle cx="50" cy="50" r="40" fill="${c}"/><circle cx="50" cy="50" r="27" fill="#fff"/><circle cx="50" cy="50" r="14" fill="${a}"/>`,
 bulb:(c,a)=>`<circle cx="50" cy="42" r="30" fill="${a}"/><path d="M38 68h24M40 80h20" stroke="${c}" stroke-width="7" stroke-linecap="round"/><path d="M50 2v8M14 16l6 6M86 16l-6 6" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`,
 magnifier:(c,a)=>`<circle cx="42" cy="42" r="30" fill="rgba(255,255,255,.65)" stroke="${c}" stroke-width="8"/><path d="M64 64l24 24" stroke="${a}" stroke-width="11" stroke-linecap="round"/>`,
 key:(c,a)=>`<circle cx="34" cy="50" r="22" fill="none" stroke="${c}" stroke-width="9"/><path d="M52 50h40M78 50v16M92 50v12" stroke="${a}" stroke-width="9" stroke-linecap="round"/>`,
 ticket:(c,a)=>`<path d="M8 30h84v16a10 10 0 000 20v16H8V66a10 10 0 000-20z" fill="${a}" stroke="${c}" stroke-width="4"/><path d="M66 34v32" stroke="${c}" stroke-width="4" stroke-dasharray="5 6"/>`,
 shirt:(c,a)=>`<path d="M36 14l-24 14 10 18 10-5v48h36V41l10 5 10-18-24-14a14 14 0 01-28 0z" fill="${c}"/><path d="M36 14a14 14 0 0028 0" fill="${a}"/>`,
 window:(c,a)=>`<rect x="16" y="10" width="68" height="80" rx="4" fill="#e0f2fe" stroke="${c}" stroke-width="5"/><path d="M16 26h68M16 42h68M16 58h68M16 74h68" stroke="${a}" stroke-width="6"/>`,
 medal:(c,a)=>`<path d="M36 6h12l4 34H40zM64 6H52l-4 34h12z" fill="${c}"/><circle cx="50" cy="66" r="26" fill="${a}" stroke="${c}" stroke-width="5"/><path d="M50 52l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#fff"/>`,
 mail:(c,a)=>`<rect x="8" y="22" width="84" height="56" rx="7" fill="#fff" stroke="${c}" stroke-width="5"/><path d="M12 28l38 28 38-28" fill="none" stroke="${a}" stroke-width="6" stroke-linejoin="round"/>`,
 bell:(c,a)=>`<path d="M50 12a30 30 0 0130 30c0 20 6 26 12 32H8c6-6 12-12 12-32a30 30 0 0130-30z" fill="${a}"/><circle cx="50" cy="84" r="8" fill="${c}"/>`,
 flag:(c,a)=>`<path d="M24 92V8" stroke="${c}" stroke-width="7" stroke-linecap="round"/><path d="M24 12h54l-12 16 12 16H24z" fill="${a}"/>`,
 pin:(c,a)=>`<path d="M50 94S18 62 18 38a32 32 0 0164 0c0 24-32 56-32 56z" fill="${c}"/><circle cx="50" cy="38" r="13" fill="#fff"/>`,
 wrench:(c,a)=>`<path d="M64 8a24 24 0 00-22 34L14 70a12 12 0 1018 18l28-28a24 24 0 0034-22l-18 18-14-4-4-14z" fill="${c}"/>`,
 flask:(c,a)=>`<path d="M40 8h20M46 8v30L24 78a8 8 0 007 12h38a8 8 0 007-12L54 38V8" fill="none" stroke="${c}" stroke-width="6" stroke-linejoin="round"/><path d="M34 62h32l8 16H26z" fill="${a}"/>`,
 heart:(c,a)=>`<path d="M50 88S12 62 12 34a20 20 0 0138-8 20 20 0 0138 8c0 28-38 54-38 54z" fill="${a}"/>`,
 lock:(c,a)=>`<rect x="18" y="42" width="64" height="48" rx="8" fill="${c}"/><path d="M32 42V30a18 18 0 0136 0v12" fill="none" stroke="${a}" stroke-width="8"/><circle cx="50" cy="64" r="8" fill="#fff"/>`,
 globe:(c,a)=>`<circle cx="50" cy="50" r="40" fill="${a}"/><path d="M10 50h80M50 10c14 12 14 68 0 80M50 10c-14 12-14 68 0 80" fill="none" stroke="${c}" stroke-width="4"/>`,
 chair:(c,a)=>`<path d="M30 8v44M30 52h42v38M30 70h42" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/><rect x="24" y="46" width="54" height="12" rx="5" fill="${a}"/>`,
 shelf:(c,a)=>`<path d="M14 24h72M14 56h72M14 88h72" stroke="${c}" stroke-width="7" stroke-linecap="round"/><rect x="24" y="32" width="14" height="22" fill="${a}"/><rect x="46" y="64" width="18" height="22" fill="${a}"/><rect x="66" y="34" width="12" height="20" fill="${c}"/>`,
 lamp:(c,a)=>`<path d="M50 12l26 34H24z" fill="${a}"/><path d="M50 46v34M32 88h36" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`,
 link:(c,a)=>`<path d="M42 58a18 18 0 0026 0l14-14a18 18 0 10-26-26l-7 7" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/><path d="M58 42a18 18 0 00-26 0L18 56a18 18 0 1026 26l7-7" fill="none" stroke="${a}" stroke-width="9" stroke-linecap="round"/>`,
 check:(c,a)=>`<circle cx="50" cy="50" r="40" fill="${c}"/><path d="M32 52l12 12 24-28" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`,
 arrows:(c,a)=>`<path d="M18 34h52M56 20l14 14-14 14" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M82 70H30M44 56L30 70l14 14" fill="none" stroke="${a}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
 forklift:(c,a)=>`<path d="M70 8v70M70 78h24" stroke="${c}" stroke-width="7" stroke-linecap="round"/><rect x="66" y="52" width="28" height="24" fill="${a}"/><path d="M12 78V44h30l8 18h20v16z" fill="${c}"/><circle cx="28" cy="84" r="9" fill="#334155"/><circle cx="60" cy="84" r="9" fill="#334155"/>`,
 crane:(c,a)=>`<path d="M22 92V14h66M22 30l34-16M78 14v26" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="62" y="40" width="32" height="20" fill="${a}"/><path d="M8 92h84" stroke="${a}" stroke-width="6" stroke-linecap="round"/>`,
 yoga:(c,a)=>`<circle cx="50" cy="22" r="12" fill="${a}"/><path d="M50 36v24M50 44L26 30M50 44l24-14M50 60L28 84M50 60l22 24" stroke="${c}" stroke-width="8" stroke-linecap="round" fill="none"/>`,
 rings:(c,a)=>`<circle cx="38" cy="58" r="24" fill="none" stroke="${a}" stroke-width="8"/><circle cx="62" cy="58" r="24" fill="none" stroke="${c}" stroke-width="8"/><path d="M50 10l10 14H40z" fill="${a}"/>`,
 cursor:(c,a)=>`<path d="M30 8l44 44-26 4 14 28-14 6-13-27-18 16z" fill="${c}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`,
 list:(c,a)=>`<rect x="18" y="8" width="64" height="84" rx="7" fill="#fff" stroke="${c}" stroke-width="5"/><path d="M32 30l5 5 9-10M32 54l5 5 9-10M32 78l5 5 9-10" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round"/><path d="M54 30h16M54 54h16M54 78h16" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
  fan:(c,a)=>`<circle cx="50" cy="42" r="34" fill="none" stroke="${c}" stroke-width="6"/><path d="M50 42c-4-16 4-28 18-30 2 14-6 26-18 30zM50 42c16-4 28 4 30 18-14 2-26-6-30-18zM50 42c4 16-4 28-18 30-2-14 6-26 18-30zM50 42c-16 4-28-4-30-18 14-2 26 6 30 18z" fill="${a}"/><circle cx="50" cy="42" r="7" fill="${c}"/><path d="M50 76v10M34 92h32" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`,
  mic:(c,a)=>`<rect x="38" y="6" width="24" height="46" rx="12" fill="${c}"/><path d="M38 22h24M38 34h24" stroke="#fff" stroke-width="4"/><path d="M24 42a26 26 0 0052 0M50 68v18M34 92h32" fill="none" stroke="${a}" stroke-width="7" stroke-linecap="round"/>`,
  train:(c,a)=>`<rect x="18" y="10" width="64" height="62" rx="12" fill="${c}"/><rect x="28" y="22" width="44" height="24" rx="5" fill="#fff"/><circle cx="36" cy="60" r="6" fill="${a}"/><circle cx="64" cy="60" r="6" fill="${a}"/><path d="M30 72L18 92M70 72l12 20M24 84h52" stroke="${a}" stroke-width="6" stroke-linecap="round"/>`,
  boat:(c,a)=>`<path d="M50 8v48M50 12l26 34H50z" fill="${a}"/><path d="M14 62h72l-10 22H26z" fill="${c}"/><path d="M8 92c10-7 18-7 28 0s18 7 28 0 18-7 28 0" fill="none" stroke="${a}" stroke-width="6" stroke-linecap="round"/>`,
  ballot:(c,a)=>`<rect x="16" y="42" width="68" height="48" rx="6" fill="${c}"/><path d="M34 42V16h32v26" fill="#fff" stroke="${a}" stroke-width="5"/><path d="M42 28l6 6 11-12" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round"/><path d="M16 58h68" stroke="#fff" stroke-width="5"/>`,
  faucet:(c,a)=>`<path d="M26 92V36a14 14 0 0114-14h28v18H54" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/><path d="M40 12h28" stroke="${a}" stroke-width="8" stroke-linecap="round"/><path d="M58 52c8 12 12 18 12 25a12 12 0 11-24 0c0-7 4-13 12-25z" fill="${a}"/>`,
  trash:(c,a)=>`<path d="M24 28h52l-6 64H30z" fill="${c}"/><path d="M16 28h68M40 28v-10h20v10" stroke="${a}" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M40 44v34M60 44v34" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`,
  dice:(c,a)=>`<rect x="14" y="14" width="72" height="72" rx="16" fill="#fff" stroke="${c}" stroke-width="6"/><circle cx="34" cy="34" r="8" fill="${a}"/><circle cx="66" cy="34" r="8" fill="${c}"/><circle cx="50" cy="50" r="8" fill="${a}"/><circle cx="34" cy="66" r="8" fill="${c}"/><circle cx="66" cy="66" r="8" fill="${a}"/>`,
  calculator:(c,a)=>`<rect x="24" y="8" width="52" height="84" rx="8" fill="${c}"/><rect x="34" y="18" width="32" height="16" rx="3" fill="#fff"/><g fill="${a}"><circle cx="38" cy="48" r="5"/><circle cx="52" cy="48" r="5"/><circle cx="66" cy="48" r="5"/><circle cx="38" cy="64" r="5"/><circle cx="52" cy="64" r="5"/><circle cx="66" cy="64" r="5"/><circle cx="38" cy="80" r="5"/><circle cx="52" cy="80" r="5"/><circle cx="66" cy="80" r="5"/></g>`,
  moon:(c,a)=>`<path d="M68 10a40 40 0 104 62A32 32 0 0168 10z" fill="${a}"/><path d="M76 18l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="${c}"/>`,
  badge:(c,a)=>`<path d="M36 6l14 30 14-30" fill="none" stroke="${a}" stroke-width="7" stroke-linecap="round"/><rect x="26" y="36" width="48" height="56" rx="8" fill="#fff" stroke="${c}" stroke-width="5"/><circle cx="50" cy="56" r="10" fill="${a}"/><path d="M36 82c3-10 25-10 28 0" fill="${c}"/>`,
  floorplan:(c,a)=>`<rect x="12" y="12" width="76" height="76" fill="#fff" stroke="${c}" stroke-width="6"/><path d="M12 48h40V12M52 62h36M52 48v40" stroke="${a}" stroke-width="5" fill="none"/><path d="M24 76h16M64 30h14" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
  candle:(c,a)=>`<path d="M50 8c8 12 12 18 12 26a12 12 0 11-24 0c0-8 4-14 12-26z" fill="${a}"/><rect x="36" y="48" width="28" height="42" rx="5" fill="${c}"/><path d="M24 92h52" stroke="${a}" stroke-width="6" stroke-linecap="round"/>`,
  plug:(c,a)=>`<path d="M34 10v22M66 10v22" stroke="${c}" stroke-width="9" stroke-linecap="round"/><path d="M22 32h56v14a28 24 0 01-56 0z" fill="${a}"/><path d="M50 68v24" stroke="${c}" stroke-width="8" stroke-linecap="round"/>`,
  laptop:(c,a)=>`<rect x="18" y="18" width="64" height="44" rx="5" fill="#fff" stroke="${c}" stroke-width="5"/><path d="M10 74h80l-6 10H16z" fill="${a}"/><circle cx="50" cy="40" r="9" fill="${a}"/>`,
  monitor:(c,a)=>`<rect x="12" y="12" width="76" height="52" rx="5" fill="#fff" stroke="${c}" stroke-width="5"/><path d="M50 64v14M30 86h40" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M24 30h30M24 44h44" stroke="${a}" stroke-width="5" stroke-linecap="round"/>`,
  shoe:(c,a)=>`<path d="M12 68V44l22 12 26 8c14 3 24 6 28 12v10H12z" fill="${c}"/><path d="M12 86h76" stroke="${a}" stroke-width="7" stroke-linecap="round"/><path d="M34 52l8 8M46 58l8 7" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`,
  heater:(c,a)=>`<rect x="20" y="30" width="60" height="56" rx="6" fill="#fff" stroke="${c}" stroke-width="5"/><path d="M34 42v32M50 42v32M66 42v32" stroke="${a}" stroke-width="6" stroke-linecap="round"/><path d="M36 22c4-6-4-8 0-14M54 22c4-6-4-8 0-14" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round"/>`,
  xmark:(c,a)=>`<circle cx="50" cy="50" r="40" fill="${a}"/><path d="M34 34l32 32M66 34L34 66" stroke="#fff" stroke-width="9" stroke-linecap="round"/>`,
  rain:(c,a)=>`<path d="M28 52a18 18 0 1112-34 22 22 0 0142 6 16 16 0 01-6 28z" fill="${c}"/><path d="M32 66l-5 14M52 66l-5 14M72 66l-5 14" stroke="${a}" stroke-width="6" stroke-linecap="round"/>`,
  eye:(c,a)=>`<path d="M6 50c14-24 30-34 44-34s30 10 44 34c-14 24-30 34-44 34S20 74 6 50z" fill="#fff" stroke="${c}" stroke-width="5"/><circle cx="50" cy="50" r="15" fill="${a}"/><circle cx="50" cy="50" r="6" fill="${c}"/>`,
  suitcase:(c,a)=>`<rect x="18" y="30" width="64" height="56" rx="8" fill="${c}"/><path d="M38 30V18a6 6 0 016-6h12a6 6 0 016 6v12M36 30v56M64 30v56" fill="none" stroke="${a}" stroke-width="6"/>`,
  elevator:(c,a)=>`<rect x="24" y="8" width="52" height="84" rx="4" fill="#fff" stroke="${c}" stroke-width="5"/><path d="M50 8v84" stroke="${c}" stroke-width="4"/><path d="M42 34l-7 9 7 9M58 34l7 9-7 9" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  stairs:(c,a)=>`<path d="M12 88h20V70h20V52h20V34h16" fill="none" stroke="${c}" stroke-width="8" stroke-linejoin="round"/><path d="M18 62L82 20" stroke="${a}" stroke-width="5" stroke-linecap="round"/>`,
  prohibit:(c,a)=>`<circle cx="50" cy="50" r="40" fill="none" stroke="${a}" stroke-width="10"/><path d="M22 78L78 22" stroke="${a}" stroke-width="10" stroke-linecap="round"/><circle cx="50" cy="50" r="9" fill="${c}"/>`,
  smoke:(c,a)=>`<path d="M28 92V52h16v40zM52 92V64h18v28z" fill="${c}"/><path d="M34 44c-8-8 6-12 0-22M62 56c-8-8 6-12 0-22" fill="none" stroke="${a}" stroke-width="6" stroke-linecap="round"/>`,
  billboard:(c,a)=>`<rect x="8" y="14" width="84" height="48" rx="5" fill="${a}"/><path d="M20 34h44M20 48h30" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M34 62v26M66 62v26" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`,
  video:(c,a)=>`<rect x="10" y="22" width="58" height="44" rx="7" fill="${c}"/><path d="M68 40l22-13v34L68 48z" fill="${a}"/><circle cx="39" cy="44" r="11" fill="#fff"/>`,
  mop:(c,a)=>`<path d="M62 8L40 62" stroke="${c}" stroke-width="7" stroke-linecap="round"/><path d="M40 62l-14 26M40 62l0 28M40 62l14 26" stroke="${a}" stroke-width="6" stroke-linecap="round"/>`,
  waves:(c,a)=>`<path d="M6 38c12-12 24-12 36 0s24 12 36 0 14-8 16-4M6 62c12-12 24-12 36 0s24 12 36 0 14-8 16-4M6 86c12-12 24-12 36 0s24 12 36 0" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`,
  door:(c,a)=>`<rect x="28" y="8" width="44" height="84" rx="4" fill="${c}"/><rect x="37" y="18" width="26" height="30" fill="#fff"/><circle cx="64" cy="56" r="4" fill="${a}"/>`,
  marker:(c,a)=>`<path d="M64 10l26 26-42 42H22V52z" fill="${c}"/><path d="M52 22l26 26M14 92h72" stroke="${a}" stroke-width="6" stroke-linecap="round"/>`,
};
/* 場景：[底色1,底色2,主色,輔色,[[道具,x,y,縮放]...],徽章] */
const SCENES={
 unclear:['#eef2ff','#e0e7ff','#4f46e5','#f59e0b',[['doc',112,16,1.12],['bubbleQ',206,14,.92],['bubbleBang',34,26,.8]],'?'],
 dispute:['#fff1f2','#ffe4e6','#e11d48','#fb923c',[['person',52,34,1],['person',196,34,1],['bubbleBang',124,6,.78]],'!'],
 money:['#ecfdf5','#d1fae5','#059669','#fbbf24',[['coin',66,18,1.18],['chart',188,34,.92]],'$'],
 chartUp:['#ecfdf5','#d1fae5','#059669','#34d399',[['chart',104,16,1.18],['coin',222,58,.62]],'↗'],
 chartDown:['#fff7ed','#ffedd5','#ea580c','#f87171',[['chartDown',104,16,1.18],['coin',222,58,.62]],'↘'],
 meeting:['#eff6ff','#dbeafe','#2563eb','#f59e0b',[['person',40,38,.95],['person',196,38,.95],['doc',118,8,.92]],''],
 contract:['#f5f3ff','#ede9fe','#7c3aed','#f59e0b',[['doc',104,12,1.18],['key',214,56,.68]],'✓'],
 law:['#f8fafc','#e2e8f0','#334155','#b45309',[['scale',104,12,1.18],['building',224,60,.55]],''],
 tech:['#eef2ff','#e0e7ff','#4f46e5','#06b6d4',[['phone',118,10,1.12],['gear',216,58,.66],['cursor',40,52,.62]],''],
 travel:['#ecfeff','#cffafe','#0891b2','#f59e0b',[['plane',96,20,1.22],['pin',232,66,.55]],''],
 building:['#eff6ff','#dbeafe','#0284c7','#f59e0b',[['building',104,10,1.2],['house',222,62,.6]],''],
 food:['#fffbeb','#fef3c7','#d97706','#ef4444',[['cloche',104,22,1.18],['heart',230,20,.55]],''],
 health:['#ecfdf5','#d1fae5','#059669','#f472b6',[['cross',104,14,1.18],['heart',226,62,.6]],'+'],
 shopping:['#fdf2f8','#fce7f3','#db2777','#f59e0b',[['bag',108,14,1.18],['ticket',218,62,.68]],'%'],
 marketing:['#fff1f2','#ffe4e6','#e11d48','#f59e0b',[['megaphone',96,18,1.18],['chart',222,58,.62]],'!'],
 factory:['#f8fafc','#e2e8f0','#475569','#f97316',[['gear',104,14,1.18],['wrench',220,58,.66]],''],
 logistics:['#fffbeb','#fef3c7','#d97706','#2563eb',[['truck',92,24,1.22],['box',228,62,.6]],''],
 people:['#fff7ed','#ffedd5','#ea580c','#2563eb',[['person',48,32,1.02],['person',124,22,1.1],['person',200,32,1.02]],''],
 people2:['#fff7ed','#ffedd5','#ea580c','#0ea5e9',[['person',104,20,1.18],['doc',216,52,.66]],'✓'],
 office:['#f0fdf4','#dcfce7','#16a34a','#2563eb',[['doc',104,12,1.16],['lamp',222,48,.72],['chair',36,58,.66]],''],
 event:['#fdf4ff','#fae8ff','#c026d3','#f59e0b',[['flag',116,10,1.16],['medal',222,54,.68]],''],
 service:['#fdf2f8','#fce7f3','#db2777','#0ea5e9',[['person',96,22,1.12],['bell',218,48,.72]],''],
 time:['#eff6ff','#dbeafe','#2563eb','#f59e0b',[['clock',104,14,1.18],['calendar',220,54,.68]],''],
 nature:['#f0fdf4','#dcfce7','#16a34a','#84cc16',[['leaf',104,14,1.18],['globe',222,58,.64]],''],
 education:['#eff6ff','#dbeafe','#2563eb','#f59e0b',[['book',104,18,1.18],['bulb',228,18,.62]],''],
 car:['#f8fafc','#e2e8f0','#334155','#f59e0b',[['car',96,26,1.24],['pin',234,16,.52]],''],
 idea:['#fffbeb','#fef3c7','#d97706','#2563eb',[['bulb',112,12,1.18],['magnifier',214,54,.7]],'!'],
 person:['#eff6ff','#dbeafe','#2563eb','#f59e0b',[['person',110,16,1.18],['bubbleQ',222,20,.62]],''],
 place:['#ecfeff','#cffafe','#0891b2','#ef4444',[['pin',116,10,1.18],['building',222,58,.6]],''],
 talk:['#eff6ff','#dbeafe','#2563eb','#f472b6',[['bubbleQ',96,16,1.12],['person',222,52,.68]],''],
 think:['#f5f3ff','#ede9fe','#7c3aed','#f59e0b',[['magnifier',104,16,1.18],['bulb',228,16,.6]],'?'],
 target:['#fff1f2','#ffe4e6','#e11d48','#f59e0b',[['target',104,14,1.18],['chart',224,60,.6]],'✓'],
 doc:['#f8fafc','#e2e8f0','#475569','#2563eb',[['doc',104,12,1.18],['list',220,50,.7]],''],
 warning:['#fff7ed','#ffedd5','#ea580c','#dc2626',[['bubbleBang',110,14,1.14],['wrench',222,58,.64]],'!'],
 give:['#f0fdf4','#dcfce7','#16a34a','#f59e0b',[['box',104,18,1.16],['heart',228,18,.58]],''],
 change:['#eff6ff','#dbeafe','#2563eb','#f97316',[['arrows',104,20,1.18],['gear',228,62,.58]],''],
 list:['#f8fafc','#e2e8f0','#475569','#16a34a',[['list',104,12,1.18],['check',226,58,.62]],'✓'],
 link:['#eef2ff','#e0e7ff','#4f46e5','#06b6d4',[['link',104,18,1.18],['doc',228,60,.58]],''],
 clothes:['#fdf2f8','#fce7f3','#db2777','#0ea5e9',[['shirt',104,14,1.18],['window',224,52,.66]],''],
 ticket:['#fffbeb','#fef3c7','#d97706','#2563eb',[['ticket',96,30,1.24],['check',232,54,.6]],'✓'],
 wedding:['#fdf2f8','#fce7f3','#db2777','#f59e0b',[['rings',104,18,1.18],['heart',230,16,.58]],''],
 map:['#ecfeff','#cffafe','#0891b2','#f59e0b',[['globe',104,14,1.18],['pin',230,54,.62]],''],
 mail:['#eff6ff','#dbeafe','#2563eb','#f59e0b',[['mail',96,26,1.2],['phone',228,48,.66]],''],
 prototype:['#f5f3ff','#ede9fe','#7c3aed','#06b6d4',[['flask',104,14,1.18],['gear',224,58,.64]],''],
 forklift:['#fffbeb','#fef3c7','#d97706','#475569',[['forklift',92,18,1.22],['box',234,18,.56]],''],
 cursor:['#eef2ff','#e0e7ff','#4f46e5','#06b6d4',[['phone',118,10,1.12],['cursor',196,44,.86]],''],
 yoga:['#f0fdf4','#dcfce7','#16a34a','#f59e0b',[['yoga',104,14,1.18],['leaf',228,58,.6]],''],

  appliance:['#ecfeff','#cffafe','#0891b2','#38bdf8',[['fan',104,10,1.2],['plug',228,54,.66]],''],
  mic:['#fdf4ff','#fae8ff','#a21caf','#f59e0b',[['mic',110,10,1.2],['bubbleQ',222,44,.68]],''],
  transit:['#eff6ff','#dbeafe','#2563eb','#f59e0b',[['train',104,12,1.18],['pin',230,54,.6]],''],
  boat:['#ecfeff','#cffafe','#0369a1','#38bdf8',[['boat',100,16,1.22],['pin',232,14,.54]],''],
  ballot:['#f5f3ff','#ede9fe','#6d28d9','#f59e0b',[['ballot',104,16,1.18],['check',228,56,.62]],'✓'],
  faucet:['#ecfeff','#cffafe','#0284c7','#38bdf8',[['faucet',106,12,1.18],['wrench',228,58,.62]],''],
  trash:['#f0fdf4','#dcfce7','#16a34a','#84cc16',[['trash',108,14,1.16],['leaf',226,56,.64]],''],
  dice:['#fffbeb','#fef3c7','#d97706','#e11d48',[['dice',106,16,1.16],['bubbleQ',226,50,.66]],'?'],
  stats:['#eff6ff','#dbeafe','#2563eb','#06b6d4',[['calculator',110,10,1.18],['chart',220,54,.66]],''],
  sleep:['#eef2ff','#e0e7ff','#4338ca','#fbbf24',[['moon',108,14,1.18],['clock',224,54,.64]],''],
  badge:['#fdf2f8','#fce7f3','#db2777','#2563eb',[['badge',108,10,1.18],['check',228,58,.6]],'✓'],
  floorplan:['#f8fafc','#e2e8f0','#334155','#f59e0b',[['floorplan',106,14,1.16],['doc',228,56,.62]],''],
  memorial:['#fdf4ff','#fae8ff','#86198f','#f59e0b',[['candle',112,12,1.18],['heart',226,56,.6]],''],
  lab:['#f5f3ff','#ede9fe','#7c3aed','#06b6d4',[['flask',108,12,1.18],['magnifier',222,54,.68]],''],
  lock:['#f8fafc','#e2e8f0','#334155','#f59e0b',[['lock',106,16,1.16],['doc',226,52,.66]],''],
  medal:['#fffbeb','#fef3c7','#d97706','#e11d48',[['medal',108,12,1.18],['flag',226,52,.66]],''],
  unlock:['#ecfdf5','#d1fae5','#059669','#f59e0b',[['key',100,26,1.18],['check',228,54,.64]],'✓'],
 remoteWork:['#f0fdf4','#dcfce7','#16a34a','#2563eb',[['person',52,26,1.05],['house',196,18,1.05],['laptop',132,62,.72]],''],
 laptop:['#eef2ff','#e0e7ff','#4f46e5','#06b6d4',[['laptop',104,16,1.18],['cursor',228,54,.62]],''],
 desktop:['#eef2ff','#e0e7ff','#4f46e5','#06b6d4',[['monitor',104,12,1.18],['cursor',230,56,.6]],''],
 shoe:['#fdf2f8','#fce7f3','#db2777','#f59e0b',[['shoe',100,24,1.22],['bag',230,58,.6]],''],
 heater:['#fff7ed','#ffedd5','#ea580c','#f59e0b',[['heater',106,12,1.16],['house',228,56,.62]],''],
 lighting:['#fffbeb','#fef3c7','#d97706','#f59e0b',[['lamp',108,10,1.18],['bulb',228,16,.62]],''],
 cancelX:['#fff1f2','#ffe4e6','#e11d48','#f59e0b',[['ticket',92,28,1.2],['xmark',224,44,.72]],'✕'],
 rainEvent:['#eff6ff','#dbeafe','#2563eb','#f59e0b',[['rain',104,12,1.16],['flag',226,52,.66]],''],
 eyes:['#fffbeb','#fef3c7','#d97706','#2563eb',[['eye',100,20,1.2],['magnifier',226,54,.66]],''],
 suitcase:['#ecfeff','#cffafe','#0891b2','#f59e0b',[['suitcase',106,14,1.16],['pin',232,54,.6]],''],
 overhead:['#ecfeff','#cffafe','#0891b2','#f59e0b',[['suitcase',106,8,1.05],['plane',214,58,.68]],''],
 seat:['#ecfeff','#cffafe','#0891b2','#f59e0b',[['chair',108,12,1.16],['plane',222,54,.66]],''],
 elevator:['#f8fafc','#e2e8f0','#475569','#f59e0b',[['elevator',112,10,1.16],['building',228,56,.6]],''],
 stairs:['#f8fafc','#e2e8f0','#475569','#f59e0b',[['stairs',104,14,1.18],['door',230,52,.64]],''],
 corridor:['#f8fafc','#e2e8f0','#475569','#2563eb',[['door',84,12,1.12],['door',188,12,1.12]],''],
 balcony:['#f0fdf4','#dcfce7','#16a34a','#f59e0b',[['window',104,12,1.16],['leaf',228,54,.64]],''],
 patio:['#f0fdf4','#dcfce7','#16a34a','#f59e0b',[['chair',104,14,1.16],['leaf',226,50,.66]],''],
 rooftop:['#eff6ff','#dbeafe','#0284c7','#f59e0b',[['building',104,16,1.14],['leaf',228,14,.62]],''],
 gate:['#ecfeff','#cffafe','#0891b2','#f59e0b',[['door',104,10,1.16],['plane',220,52,.68]],''],
 altitude:['#ecfeff','#cffafe','#0891b2','#38bdf8',[['plane',100,12,1.2],['globe',228,56,.62]],''],
 billboard:['#fff1f2','#ffe4e6','#e11d48','#f59e0b',[['billboard',102,14,1.18],['megaphone',230,58,.6]],''],
 emission:['#f8fafc','#e2e8f0','#475569','#94a3b8',[['smoke',106,12,1.16],['leaf',230,56,.6]],''],
 prohibit:['#fff1f2','#ffe4e6','#e11d48','#dc2626',[['prohibit',108,12,1.16]],'✕'],
 videoMeet:['#eff6ff','#dbeafe','#2563eb','#f59e0b',[['video',100,20,1.18],['person',226,48,.7]],''],
 janitor:['#f0fdf4','#dcfce7','#16a34a','#0ea5e9',[['person',84,22,1.1],['mop',196,14,1.1]],''],
 flood:['#eff6ff','#dbeafe','#2563eb','#38bdf8',[['house',104,8,1.05],['waves',104,64,1.1]],''],
 circumstance:['#f5f3ff','#ede9fe','#7c3aed','#f59e0b',[['person',92,22,1.1],['globe',206,24,.95]],''],
 gov:['#f8fafc','#e2e8f0','#334155','#b45309',[['building',100,12,1.16],['scale',224,52,.66]],''],
 ferry:['#ecfeff','#cffafe','#0369a1','#38bdf8',[['boat',100,14,1.2],['person',232,52,.62]],''],
 marker:['#fffbeb','#fef3c7','#d97706','#2563eb',[['marker',106,12,1.16],['list',228,52,.64]],''],
 mockup:['#f5f3ff','#ede9fe','#7c3aed','#06b6d4',[['box',104,16,1.16],['bulb',228,16,.62]],''],
 crane:['#fff7ed','#ffedd5','#ea580c','#475569',[['crane',96,14,1.2]],'']
};
function wordArt(w,vi,cls){
  const scene=wordScene(w,vi),s=SCENES[scene]||SCENES.idea,seed=wordSeed(String(w.word||''));
  const id='wa'+seed.toString(36);
  const items=s[4].map(([k,x,y,sc])=>`<g transform="translate(${x} ${y}) scale(${sc})">${(ART[k]||ART.bulb)(s[2],s[3])}</g>`).join('');
  const badge=s[5]?`<circle cx="292" cy="26" r="17" fill="${s[3]}"/><text x="292" y="33" font-size="19" font-weight="800" fill="#fff" text-anchor="middle">${s[5]}</text>`:'';
  return `<svg class="word-art ${cls||''}" viewBox="0 0 320 140" role="img" aria-label="${esc(w.word)} 情境圖" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${s[0]}"/><stop offset="1" stop-color="${s[1]}"/></linearGradient></defs><rect width="320" height="140" rx="14" fill="url(#${id})"/><circle cx="42" cy="30" r="16" fill="rgba(255,255,255,.55)"/><circle cx="282" cy="104" r="22" fill="rgba(255,255,255,.4)"/><ellipse cx="160" cy="126" rx="118" ry="10" fill="rgba(15,23,42,.10)"/>${items}${badge}</svg>`;
}

function renderVocab() {
  const s = store.get('srs', {});
  const all = D.vocab.flatMap(v => v.words.map(w => ({ ...w, theme: v.theme })));
  const due = all.filter(w => !s[w.word] || s[w.word].due <= Date.now()).length;
  main.innerHTML = pageHeadHtml('學習 · 單字','單字卡','商務主題單字卡，翻卡複習採間隔重複（SRS）五級評分，快忘的自動排回來。') + `<div class="card d-panel">
    ${voiceControlsHtml({ auto: true })}
    ${levelFilterHtml(all)}
    <div class="btn-row">
      <button class="btn-primary" onclick="startSrs()">開始複習（一輪 20 張）</button>
    </div><div id="srsArea"></div></div>
    ${savedWordsHtml()}
    <div class="grid">${D.vocab.map((v, vi) => {
      const dueN = v.words.filter(w => !s[w.word] || s[w.word].due <= Date.now()).length;
      const mastered = v.words.filter(w => wordMastered(w, s)).length;
      return `<div class="card d-theme-card"><div class="d-card-head">${themeIconHtml(vi)}<h3>${esc(v.theme)}</h3><span class="tag d-due-tag">到期 ${dueN}</span></div>
        ${trioHtml(v.words.length, dueN, mastered)}
        <div class="btn-row"><button onclick="startSrs(${vi})">練這個主題</button>
        <button onclick="renderWordList(${vi})">單字清單</button></div></div>`;
    }).join('')}</div>`;
}
function startSrs(themeIdx) {
  const s = store.get('srs', {});
  let pool = D.vocab.flatMap((v, vi) => v.words.map(w => ({ ...w, theme: v.theme, vi })));
  if (themeIdx == null) pool = pool.concat(savedWordList().map(w => ({ ...w, theme: '生字本', vi: -1 })));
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


/* ===== #25 同義詞/反義詞/用法解析（原創整理） ===== */
const EXTRA_GLOSS = (() => {
  const idx = {};
  for (const k in WORD_EXTRA) {
    const e = WORD_EXTRA[k];
    for (const t of [...(e.s || []), ...(e.a || [])]) {
      const key = String(t[0]).toLowerCase();
      if (!idx[key]) idx[key] = { word: t[0], pos: t[1] || '', zh: t[2] || '' };
    }
  }
  return idx;
})();
function extraChipHtml(t) {
  const word = t[0], saved = isSavedWord(word);
  return `<span class="extra-chip"><b>${esc(word)}</b>` +
    `${t[1] ? `<span class="pos-inline">${esc(t[1])}</span>` : ''}` +
    `<span class="extra-zh">${esc(t[2] || '')}</span>` +
    speakBtnHtml(word, '發音') +
    `<button type="button" class="speak-btn save-word-btn extra-save${saved ? ' saved' : ''}" data-compact="1" data-word="${esc(encodeURIComponent(word))}" data-example="" title="${saved ? '已在生字本，點按移除' : '加入生字本'}" aria-label="${saved ? '已在生字本，點按移除' : '加入生字本'} ${esc(word)}" onclick="toggleSavedWord(event,this)">${saved ? '✓' : '＋'}</button></span>`;
}
function wordExtraHtml(w) {
  const e = WORD_EXTRA[w.word] || WORD_EXTRA[String(w.word || '').toLowerCase()];
  if (!e) return '';
  const syn = (e.s || []).map(extraChipHtml).join('');
  const ant = (e.a && e.a.length) ? e.a.map(extraChipHtml).join('')
    : '<span class="muted small">無直接反義詞</span>';
  return `<div class="word-extra" onclick="event.stopPropagation()">
    ${syn ? `<div class="extra-row"><span class="example-label">常見同義詞</span><span class="extra-chips">${syn}</span></div>` : ''}
    <div class="extra-row"><span class="example-label">常見反義詞</span><span class="extra-chips">${ant}</span></div>
    ${e.u ? `<div class="extra-row"><span class="example-label">用法解析</span><span class="extra-usage">${esc(e.u)}</span></div>` : ''}
  </div>`;
}

/* ===== 同義詞比較 modal（含本字差異與情境，原創整理） ===== */
function compareBtnHtml(w) {
  const e = WORD_EXTRA[w.word] || WORD_EXTRA[String(w.word || '').toLowerCase()];
  if (!e || !(e.s || []).length) return '';
  return `<button type="button" class="compare-btn" title="同義詞比較：差異與情境" aria-label="開啟 ${esc(w.word)} 同義詞比較" onclick="event.stopPropagation();openCompareModal()">比較</button>`;
}
function compareSaveBtn(word) {
  const saved = isSavedWord(word);
  return `<button type="button" class="speak-btn save-word-btn extra-save${saved ? ' saved' : ''}" data-compact="1" data-word="${esc(encodeURIComponent(word))}" data-example="" title="${saved ? '已在生字本，點按移除' : '加入生字本'}" aria-label="${saved ? '已在生字本，點按移除' : '加入生字本'} ${esc(word)}" onclick="toggleSavedWord(event,this)">${saved ? '✓' : '＋'}</button>`;
}
function compareRowHtml(word, pos, zh, note, isMain) {
  return `<div class="compare-row${isMain ? ' compare-main' : ''}">
    <div class="compare-word">${isMain ? '<span class="compare-badge">本字</span>' : ''}<b>${esc(word)}</b>
      ${pos ? `<span class="pos-inline">${esc(pos)}</span>` : ''}
      <span class="compare-zh">${esc(zh || '')}</span>
      <span class="compare-actions">${speakBtnHtml(word, '單字發音')}${compareSaveBtn(word)}</span></div>
    <div class="compare-note">${note}</div></div>`;
}
function compareEsc(e) { if (e.key === 'Escape') closeCompareModal(); }
function closeCompareModal() {
  const el = document.getElementById('compareModal');
  if (el) el.remove();
  document.removeEventListener('keydown', compareEsc);
}
function openCompareModal() {
  const w = srs && srs.queue && srs.queue[srs.idx];
  if (!w) return;
  const e = WORD_EXTRA[w.word] || WORD_EXTRA[String(w.word || '').toLowerCase()];
  if (!e || !(e.s || []).length) return;
  const c = WORD_COMPARE[w.word] || WORD_COMPARE[String(w.word || '').toLowerCase()] || {};
  closeCompareModal();
  const mainNote = [c.m ? `<p><span class="example-label">情境</span>${esc(c.m)}</p>` : '',
    e.u ? `<p><span class="example-label">用法</span>${esc(e.u)}</p>` : ''].join('');
  const rows = [compareRowHtml(w.word, posLabel(w), w.zh, mainNote, true)]
    .concat((e.s || []).map(t => compareRowHtml(t[0], t[1], t[2],
      `<p>${esc((c.s && c.s[t[0]]) || ('釋義聚焦「' + (t[2] || '') + '」，與本字語意相近但搭配與情境不同，替換前先看例句。'))}</p>`, false)))
    .join('');
  const ant = (e.a && e.a.length)
    ? `<div class="compare-ant"><span class="example-label">常見反義詞</span><span class="extra-chips">${e.a.map(extraChipHtml).join('')}</span></div>` : '';
  const exZh = w.example ? sentenceZhOf(w.example) : '';
  const example = w.example ? `<div class="compare-example"><span class="example-label">本字例句</span>
    <span>${esc(w.example)}</span>
    <button type="button" class="speak-btn sentence-speak" title="整句發音" onclick="event.stopPropagation();speak(srs.queue[srs.idx].example)">${SPEAK_ICON} 整句發音</button>
    ${exZh ? `<div class="sentence-zh"><span class="example-label">翻譯</span>${esc(exZh)}</div>` : ''}</div>` : '';
  const div = document.createElement('div');
  div.id = 'compareModal'; div.className = 'modal-overlay';
  div.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-label="${esc(w.word)} 同義詞比較">
    <div class="modal-head"><h3>${esc(w.word)} 同義詞比較</h3>
      <button type="button" class="modal-close" aria-label="關閉比較" onclick="closeCompareModal()">✕</button></div>
    <p class="muted small compare-legend">發音顏色：<span class="speak-btn word-speak legend-chip">${SPEAK_ICON} 單字發音</span>
      <span class="speak-btn sentence-speak legend-chip">${SPEAK_ICON} 整句發音</span>　「＋」加入生字本</p>
    <div class="compare-rows">${rows}</div>${example}${ant}</div>`;
  div.addEventListener('click', ev => { if (ev.target === div) closeCompareModal(); });
  document.body.appendChild(div);
  document.addEventListener('keydown', compareEsc);
  const closeBtn = div.querySelector('.modal-close');
  if (closeBtn) closeBtn.focus();
}

function renderFlash() {
  const el = document.getElementById('srsArea');
  if (!el) return;
  if (srs.idx >= srs.queue.length) {
    el.innerHTML = `<div class="explain"><b>本輪完成 </b>
      重來 ${srs.stats.again} · 困難 ${srs.stats.hard} · 良好 ${srs.stats.good} · 簡單 ${srs.stats.easy} · 跳過 ${srs.stats.skip}。
      重來的已在本輪稍後重現；跳過的不再排入複習。</div>
      <div class="btn-row"><button class="btn-primary" onclick="${srs.wordbook ? 'renderWordbook()' : srs.kind === 'phrase' ? 'renderPhrases()' : 'renderVocab()'}">回${srs.kind === 'phrase' ? '片語' : '主題'}總覽</button></div>`;
    return;
  }
  const w = srs.queue[srs.idx];
  el.innerHTML = `
    <p class="muted" style="margin-top:16px">${esc(w.theme)} · 第 ${srs.idx + 1} / ${srs.queue.length} 張</p>
    <div class="progress-track"><div class="progress-fill" style="width:${srs.idx / srs.queue.length * 100}%"></div></div>
    <div class="flash-wrap"><div class="flash${srs.flipped ? ' flipped' : ''}" onclick="flipCard()">
      <div class="flash-face">
        ${levelCorner(w.level)}${srs.kind==='vocab'?compareBtnHtml(w):''}
        ${srs.kind==='vocab'&&w.vi>=0?`<div class="flash-art">${wordArt(w,w.vi)}</div>`:''}
        <div class="word">${esc(w.word)}</div>
        ${posHtml(w)}
        ${w.example?`<div class="example"><span class="example-label">例句</span>${esc(w.example)}</div>`:''}
        <div class="flash-actions"><button class="speak-btn word-speak" title="單字發音" onclick="event.stopPropagation();speak('${esc(w.word).replace(/'/g, "\\'")}')">${SPEAK_ICON} 單字發音</button>${w.example ? `<button class="speak-btn sentence-speak" title="整句發音" onclick="event.stopPropagation();speak(srs.queue[srs.idx].example)">${SPEAK_ICON} 例句發音</button>` : ''}</div>
        <div class="muted small">點卡片翻面看釋義</div>
      </div>
      <div class="flash-face flash-back">
        ${levelCorner(w.level)}${srs.kind==='vocab'?compareBtnHtml(w):''}
        ${srs.kind==='vocab'?`<div class="flash-art flash-art-back">${wordArt(w,w.vi)}</div>`:''}
        <div class="zh">${esc(w.zh)}</div>
        ${w.example?`<div class="example"><span class="example-label">例句</span>${esc(w.example)}</div>${sentenceZhOf(w.example)?`<div class="example sentence-zh"><span class="example-label">翻譯</span>${esc(sentenceZhOf(w.example))}</div>`:''}`:''}
        <div class="flash-actions"><button class="speak-btn word-speak" title="單字發音" onclick="event.stopPropagation();speak(srs.queue[srs.idx].word)">${SPEAK_ICON} 單字發音</button>${w.example ? `<button class="speak-btn sentence-speak" title="整句發音" onclick="event.stopPropagation();speak(srs.queue[srs.idx].example)">${SPEAK_ICON} 朗讀例句</button>` : ''}</div>
        ${wordExtraHtml(w)}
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
/* 清單頁難度篩選與總覽的 levelFilter 分開：進清單預設全部，
   避免總覽選了金色等難度後，清單只剩幾字又看不出原因（2026-12-24 bug） */
let wordListLevel = 0, phraseListLevel = 0;
function listLevelFilterHtml(pool, current, fn, idx) {
  const counts = levelCounts(pool);
  const btn = (n, label) => `<button class="level-btn${current===n?' active':''}" onclick="${fn}(${idx},${n})">${label} ${counts[n]}</button>`;
  return `<div class="level-filter"><span class="muted">難度</span>${btn(0,'全部')}${LEVELS.map(m=>`<button class="level-btn${current===m.n?' active':''}" onclick="${fn}(${idx},${m.n})"><span class="level-dot" style="background:${m.color}"></span>${m.name} ${counts[m.n]}</button>`).join('')}</div>`;
}
function setWordListLevel(vi, n) {
  wordListLevel = n;
  const kw = (document.getElementById('wordSearch') || {}).value || '';
  renderWordList(vi, true);
  const el = document.getElementById('wordSearch');
  if (el && kw) { el.value = kw; filterWords(vi); }
}
function setPhraseListLevel(ci, n) {
  phraseListLevel = n;
  const kw = (document.getElementById('phraseSearch') || {}).value || '';
  renderPhraseList(ci, true);
  const el = document.getElementById('phraseSearch');
  if (el && kw) { el.value = kw; filterPhrases(ci); }
}
function renderWordList(vi, keepLevel) {
  if (!keepLevel) wordListLevel = 0;
  const v = D.vocab[vi];
  main.innerHTML = pageHeadHtml('學習 · 單字清單', v.theme, '這個主題的全部單字，可搜尋、依難度篩選，點發音聽讀音。') + `<div class="card">
    ${levelBreakdownHtml(v.words)}
    ${listLevelFilterHtml(v.words, wordListLevel, 'setWordListLevel', vi)}
    ${voiceControlsHtml({ auto: true })}
    <input type="search" id="wordSearch" placeholder="搜尋英文或中文…" oninput="filterWords(${vi})">
    <p class="muted" id="wordCount" style="margin:8px 0 0"></p>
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
  const total = D.vocab[vi].words.length;
  const words = D.vocab[vi].words.filter(w =>
    (!wordListLevel || w.level === wordListLevel) &&
    (!kw || w.word.toLowerCase().includes(kw) || w.zh.includes(kw)));
  const countEl = document.getElementById('wordCount');
  if (countEl) countEl.textContent = `顯示 ${words.length} / ${total} 字` +
    (wordListLevel ? `（${LEVELS[wordListLevel-1].name}色篩選中，點「全部」看完整清單）` : '') +
    (kw ? `（搜尋：${kw}）` : '');
  document.getElementById('wordTable').innerHTML = words.length
    ? `<table><tr><th>單字</th><th>釋義</th><th>例句</th><th></th></tr>${words.map(w =>
      `<tr><td><span class="word-art-thumb" aria-hidden="true">${wordArt(w,vi)}</span><b>${esc(w.word)}</b>${levelBadge(w.level)}</td><td>${esc(w.zh)}</td><td>${esc(w.example)}</td>
       <td><button class="speak-btn word-speak" title="單字發音" onclick="speak('${esc(w.word).replace(/'/g, "\\'")}')">${SPEAK_ICON} 單字</button>
       <button class="speak-btn sentence-speak" title="整句發音" onclick="speak(wordExample(${vi},'${esc(w.word).replace(/'/g, "\\'")}'))">${SPEAK_ICON} 例句</button></td></tr>`).join('')}</table>`
    : '<p class="muted">查無符合的單字，可清除搜尋或點「全部」難度。</p>';
}


/* ---------- 固定片語 ---------- */
function renderPhrases() {
  const s = store.get('phraseSrs', {});
  const all = allPhrases();
  const due = all.filter(i => !s[i.phrase] || s[i.phrase].due <= Date.now()).length;
  main.innerHTML = pageHeadHtml('學習 · 片語','固定片語','必考片語翻卡複習，採間隔重複（SRS）五級評分，快忘的自動排回來。') + `<div class="card d-panel">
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
      return `<div class="card d-theme-card"><div class="d-card-head">${iconTileHtml('link', ci)}<h3>${esc(c.category)}</h3><span class="tag d-due-tag">到期 ${dueN}</span></div>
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
function renderPhraseList(ci, keepLevel) {
  if (!keepLevel) phraseListLevel = 0;
  const c = D.phrases[ci];
  main.innerHTML = pageHeadHtml('學習 · 片語清單', c.category + '（' + c.items.length + ' 個）', '這一類的全部片語，可搜尋、依難度篩選。') + `<div class="card">
    ${listLevelFilterHtml(c.items, phraseListLevel, 'setPhraseListLevel', ci)}
    ${voiceControlsHtml({ auto: true })}
    <input type="search" id="phraseSearch" placeholder="搜尋英文或中文…" oninput="filterPhrases(${ci})">
    <p class="muted" id="phraseCount" style="margin:8px 0 0"></p>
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
  const total = D.phrases[ci].items.length;
  const items = D.phrases[ci].items.filter(i =>
    (!phraseListLevel || i.level === phraseListLevel) &&
    (!kw || i.phrase.toLowerCase().includes(kw) || i.zh.includes(kw)));
  const countEl = document.getElementById('phraseCount');
  if (countEl) countEl.textContent = `顯示 ${items.length} / ${total} 個` +
    (phraseListLevel ? `（${LEVELS[phraseListLevel-1].name}色篩選中，點「全部」看完整清單）` : '') +
    (kw ? `（搜尋：${kw}）` : '');
  document.getElementById('phraseTable').innerHTML = items.length
    ? `<table><tr><th>片語</th><th>釋義</th><th>例句</th><th></th></tr>${items.map(i =>
      `<tr><td><b>${esc(i.phrase)}</b>${levelBadge(i.level)}</td><td>${esc(i.zh)}</td><td>${esc(i.example)}</td>
       <td><button class="speak-btn word-speak" title="片語發音" onclick="speak('${esc(i.phrase).replace(/'/g, "\\'")}')">${SPEAK_ICON} 片語</button>
       <button class="speak-btn sentence-speak" title="整句發音" onclick="speak(phraseExample(${ci},'${esc(i.phrase).replace(/'/g, "\\'")}'))">${SPEAK_ICON} 例句</button></td></tr>`).join('')}</table>`
    : '<p class="muted">查無符合的片語，可清除搜尋或點「全部」難度。</p>';
}

/* ---------- 文法 ---------- */
function renderGrammar() {
  const gp = store.get('grammarProgress', {});
  main.innerHTML = pageHeadHtml('學習 · 文法','核心文法（' + D.grammar.length + ' 單元）','先讀講解，再做小測，點選選項立即顯示對錯。考點分基本與進階，先攻基本盤。') + `<div class="card">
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
    + optionsGlossHtml(q[1], q[2], fillBlank(q[0], q[1][q[2]])) + sentenceAnswerHtml(fillBlank(q[0], q[1][q[2]]), '朗讀完整句');
}

/* ---------- 字根 ---------- */
function renderRoots() {
  const seen = store.get('rootsSeen', {});
  const seenN = D.roots.filter(r => seen[r[0]]).length;
  main.innerHTML = pageHeadHtml('學習 · 字根','字根心智圖（' + D.roots.length + ' 組）','點字根卡展開衍生字並標記已學，來源語言標示幫助記憶錨點；標「核心」的例詞優先記。') + `<div class="card">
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
function renderGame(host) {
  const root = host || main;
  const excluded = store.get('gameExcluded', []);
  root.innerHTML = pageHeadHtml('練習 · 遊戲','單字快答遊戲','答對的單字自動退出題池，題池越練越精準；答對加分，超時視同答錯。') + `<div class="card">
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
    ${excluded.length ? `<button onclick="localStorage.removeItem('gameExcluded');views.game()">重置題池（還原 ${excluded.length} 詞）</button>` : ''}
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
      <span class="timer"><span id="gameTimer">${game.left}</span> 秒</span>
      <span>第 ${game.done + 1} / ${game.total} 題 · 分數 <b>${game.score}</b> · 連對 <b>${game.streak}</b></span>
    </div>
    <div class="progress-track" style="margin:10px 0">
      <div class="progress-fill" id="gameBar" style="width:100%"></div></div>
    ${game.mode === 'meaning'
      ? `<p class="question" style="font-size:30px;text-align:center">${esc(w.word)}
      <button class="speak-btn word-speak" title="單字發音" onclick="speak(game.cur.w.word)">${SPEAK_ICON}</button></p>`
      : `<p class="question" style="font-size:22px;text-align:center">聽發音，選${spell ? '正確拼字' : '正確釋義'}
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
  const area = document.getElementById('gameArea');
  if (area) area.insertAdjacentHTML('beforeend',
    game.mode === 'listen-spell'
      ? optionsGlossHtml(game.cur.options, game.cur.answer, game.cur.w.example)
      : answerWordHtml(game.cur.w.word, game.cur.w.example));
  setTimeout(() => { if (game && currentView === 'game') nextGameQ(); },
    game.mode === 'listen-spell' ? 2800 : gameSpeakFeedback ? 1500 : 700);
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
        <button class="speak-btn word-speak" title="單字發音" onclick="speak('${esc(w.word).replace(/'/g, "\\'")}')">${SPEAK_ICON}</button></td>
        <td>${esc(w.zh)}</td><td>${sentenceAnswerHtml(w.example, '朗讀例句')}</td></tr>`).join('')}
      </table>` : '<p class="correct">全部答對，太強了！</p>'}
    <div class="btn-row"><button class="btn-primary" onclick="views.game()">再來一局（調整參數）</button>
    <button onclick="go('vocab')">去複習單字卡</button></div>`;
  game = null;
}

/* ---------- 錯題本 ---------- */
function renderWrong() {
  const wrong = store.get('wrong', []);
  main.innerHTML = pageHeadHtml('複習 · 錯題','錯題本（' + wrong.length + ' 題）','答錯的題目自動收好，重練答對後標記已掌握移出。') + `<div class="card">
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
      <div class="explain"><b>解說：</b>${esc(q.explanation)}${answerWordHtml(q.options[q.answer], questionSpeakText(q))}${questionSpeakHtml(q)}</div>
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
    main.innerHTML = pageHeadHtml('分析 · 成績','成績分析','歷次正確率與各 Part 弱點一目了然，知道下一回先加強哪裡。') + `<div class="card">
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
  main.innerHTML = pageHeadHtml('分析 · 成績','成績分析','歷次正確率與各 Part 弱點一目了然，知道下一回先加強哪裡。') + `<div class="card">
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
  const already = isSavedWord(lookupCurrent.word);
  const div = document.createElement('div');
  div.id = 'lookupPop'; div.className = 'lookup-pop';
  div.innerHTML = `<div class="lookup-head"><b>${esc(lookupCurrent.word)}</b>
      ${lookupCurrent.theme ? `<span class="tag">${esc(lookupCurrent.theme)}</span>` : ''}
      <button class="speak-btn word-speak" title="單字發音" onclick="speak(lookupCurrent.word)">${SPEAK_ICON} 發音</button>
      <button class="speak-btn" onclick="hideLookup()">✕</button></div>
    <p>${esc(lookupCurrent.zh)}</p>
    ${lookupCurrent.example ? `<p class="muted">${esc(lookupCurrent.example)}</p>` : ''}
    <div class="btn-row">${already
      ? '<span class="correct">✓ 已在生字本</span>'
      : '<button class="btn-primary" onclick="saveLookup()">＋ 加入生字本（進 SRS 複習）</button>'}</div>`;
  document.body.appendChild(div);
}
function hideLookup() { const el = document.getElementById('lookupPop'); if (el) el.remove(); }
function saveLookup() {
  if (!lookupCurrent) return;
  const saved = savedWordList();
  if (!saved.some(x => x.word.toLowerCase() === lookupCurrent.word.toLowerCase())) {
    const g = glossOption(lookupCurrent.word);
    saved.push({ word: lookupCurrent.word, pos: g.pos || '', zh: lookupCurrent.zh,
      example: lookupCurrent.example || g.example || '', level: g.level || 0, theme: g.theme || '' });
    if (!writeSavedWords(saved)) { alert(SAVE_FAIL_MSG); return; }
  }
  try {
    const s = store.get('srs', {});
    if (s && typeof s === 'object' && !srsStateFor(s, lookupCurrent.word)) {
      s[lookupCurrent.word] = { interval: 1, due: Date.now(), seen: 0 }; store.set('srs', s);
    }
  } catch (e) {}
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
let ft = null;
function ftWrongStore() { return store.get('ftWrong', []); }
function allFastQuestions() { return [...FAST_Q, ...coreQuestions()]; }
function renderFastTrack(host) {
  const root = host || main;
  const modes = [...new Set(allFastQuestions().map(q => q.mode))];
  const hist = ftWrongStore();
  root.innerHTML = pageHeadHtml('練習 · 衝刺','快速衝刺','限時連答，選完立刻看觀念解析；答錯自動進歷史錯題庫。') + `<div class="card">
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
    ${ft.sec ? `<span class="timer"><span id="ftTimer">${ft.sec}</span> 秒</span>` : ''}</div>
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
  const ftFull = fillBlank(q.q, q.options[0]);
  document.getElementById('ftExplain').innerHTML = `
    <div class="explain"><b>${ok ? '✓ 答對' : j < 0 ? '超時' : '✗ 答錯'}。</b>
    正確答案：<b>${'ABCD'[ft.curAns]}. ${esc(q.options[0])}</b>
    ${optionsGlossHtml(ft.curOpts, ft.curAns, ftFull)}${sentenceAnswerHtml(ftFull, '朗讀完整句', q.sentenceZh || sentenceZhOf(fillBlank(q.q, q.options ? q.options[0] : '')) || (String(q.mode||'').includes('核心') ? '' : q.zh))}
    觀念解析：${esc(q.explain)}</div>
    <div class="btn-row"><button class="btn-primary" onclick="ft.idx++;ftNext()">${ft.idx + 1 >= ft.qs.length ? '看結果' : '下一題'}</button></div>`;
}
function ftCardHtml(q, i, histMode) {
  const opts = q.options;
  return `<div class="card"><div class="q-head"><span class="tag">Mode: ${esc(q.mode)}</span>
    <span class="tag">Level: ${q.level}</span>${q.status === 'pending' ? '<span class="tag">待考</span>' : ''}</div>
    ${optionsGlossHtml(opts, 0, fillBlank(q.q, opts[0]))}${sentenceAnswerHtml(fillBlank(q.q, opts[0]), '朗讀完整句', q.sentenceZh || sentenceZhOf(fillBlank(q.q, q.options ? q.options[0] : '')) || (String(q.mode||'').includes('核心') ? '' : q.zh))}
    <div class="explain">觀念解析<br>${esc(q.explain)}</div>
    ${histMode ? `<div class="btn-row"><button onclick="ftRemove(${i})">移除錯題</button>
      <button onclick="ftTogglePending(${i})">${q.status === 'pending' ? '取消待考' : '歸為待考'}</button></div>` : ''}
    </div>`;
}
function ftEnd() {
  stopTimers();
  const area = document.getElementById('ftArea');
  if (!area || !ft) return;
  area.innerHTML = `<div class="explain"><b>衝刺結束！</b>答對 ${ft.correct} / ${ft.qs.length} 題。</div>
    <div class="btn-row"><button class="btn-primary" onclick="views.fasttrack()">再來一輪</button>
    <button onclick="renderFtHistory()">歷史錯題庫</button></div>
    ${ft.wrong.length ? '<h3>本輪錯題</h3>' + ft.wrong.map((q, i) => ftCardHtml(q, i, false)).join('') : '<p class="correct">全部答對！</p>'}`;
  ft = null;
}
function renderFtHistory() {
  stopTimers();
  const hist = ftWrongStore();
  main.innerHTML = pageHeadHtml('複習 · 衝刺錯題','歷史錯題庫（' + hist.length + '）','快速衝刺答錯的題目都在這裡，可重練待考或移除。') + `<div class="card">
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
let sw = null;
function renderSwiper(host) {
  const root = host || main;
  root.innerHTML = pageHeadHtml('練習 · 語法','語法快手 Syntax Swiper','訓練直覺反射：正確向右滑，有錯誤向左滑，漏答視同錯誤。') + `<div class="card">
    <p class="muted">訓練直覺反射：正確向右滑（或按 ✓），有錯誤向左滑（或按 ✗）。漏答視同錯誤！
    正式測驗無改錯題型，本單元為輔助；「核心詞例句用字」練 Part 5/6 選詞，優先於純文法句。</p>
    <div class="game-params">
      <label>⏱️ 每題作答時間 <select id="swSec"><option>3</option><option selected>5</option><option>8</option><option>12</option></select> 秒</label>
      <label>本回題數 <select id="swCount"><option>10</option><option selected>20</option><option>30</option></select></label>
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
    <span class="timer"><span id="swTimer">${sw.sec}</span> 秒</span></div>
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
    <div class="explain"><b>${v === null ? '漏答（視同錯誤）' : ok ? '✓ 答對' : '✗ 答錯'}。</b>
    此句${s.ok ? '文法正確' : '有文法錯誤'}。${esc(s.explain)}
    ${sentenceAnswerHtml(s.s, s.ok ? '朗讀整句' : '朗讀原句（有錯誤）')}</div>
    <div class="btn-row"><button class="btn-primary" onclick="sw.idx++;swNext()">${sw.idx + 1 >= sw.qs.length ? '看結果' : '下一句'}</button></div>`;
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
    <div class="btn-row"><button class="btn-primary" onclick="views.swiper()">再來一局</button></div>
    ${sw.wrong.length ? '<h3>答錯／漏答的句子</h3>' + sw.wrong.map(s =>
      `<div class="card"><span class="tag">Level: ${s.level}</span>
       <p>${s.ok ? '✓ 文法正確' : '✗ 有文法錯誤'}。${esc(s.explain)}</p>${sentenceAnswerHtml(s.s, s.ok ? '朗讀整句' : '朗讀原句（有錯誤）')}</div>`).join('')
      : '<p class="correct">全部答對，太強了！</p>'}`;
  sw = null;
}

const views = {
  home: renderHome, test: renderTestSetup, vocab: renderVocab, phrases: renderPhrases,
  grammar: renderGrammar, roots: renderRoots, game: renderGame, fasttrack: renderFastTrack, swiper: renderSwiper,
  wrong: renderWrong, scores: renderScores, guides: renderGuides
};
/* 階段2：攻略/字根/文法/成績改 Vue 元件渲染（bundle 載入失敗時自動 fallback 舊渲染） */
if (window.__vuePages) { views.guides = window.__vuePages.renderGuides; views.roots = window.__vuePages.renderRoots; views.grammar = window.__vuePages.renderGrammar; views.scores = window.__vuePages.renderScores; views.vocab = window.__vuePages.renderVocab; views.phrases = window.__vuePages.renderPhrases; views.wrong = window.__vuePages.renderWrong; views.test = window.__vuePages.renderTest; views.game = window.__vuePages.renderGame; views.fasttrack = window.__vuePages.renderFastTrack; views.swiper = window.__vuePages.renderSwiper; views.home = window.__vuePages.renderHome; }

/* ===== 階段 #16：聽寫 / 學習統計 / 匯出匯入 / Anki（附加模組） ===== */
function logActivity(type, n) {
  try {
    const log = store.get('activityLog', {});
    const k = localDateKey();
    if (!log[k]) log[k] = { total: 0, byType: {} };
    log[k].total += (n || 1);
    log[k].byType[type] = (log[k].byType[type] || 0) + (n || 1);
    store.set('activityLog', log);
    if (typeof updateStreakPill === 'function') updateStreakPill();
  } catch (e) { /* 統計失敗不阻斷練習 */ }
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
function dictDiffHtml(diff){
  return diff.map(d=>{
    if(d.ok)return esc(d.word);
    if(d.kind==='sub')return `<span class="dict-sub"><s class="dict-bad">${esc(d.word)}</s>→<b class="dict-fix">${esc(d.expected)}</b></span>`;
    if(d.kind==='missed')return `<span class="dict-bad" title="漏寫">${esc(d.word)}</span>`;
    return `<s class="dict-bad" title="多寫">${esc(d.word)}</s>`;
  }).join(' ');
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
function renderDictation(host) {
  const root = host || main;
  root.innerHTML = pageHeadHtml('練習 · 聽寫','聽寫模式','聽例句或單字，打字寫下來；比對忽略大小寫與標點，縮寫與數字寫法都算對。') + `<div class="card">
    <p class="muted">聽例句或單字，打字寫下來。比對會忽略大小寫與標點，縮寫（don't / do not）與數字寫法（twenty / 20、$50 / fifty dollars）都算對。</p>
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
        <button class="btn-primary" onclick="speak(dictCurrent().text)">${SPEAK_ICON} 播放</button>
        <button onclick="speak(dictCurrent().text, 0.6)">慢速重播</button>
        <button onclick="dictHint()">提示</button>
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
    <div class="explain"><b>${ok ? '✓ 完全正確！' : '✗ 有差異，逐字對照如下（刪除線為你寫的，→ 後為正確字；紅字為漏寫）'}</b>
    <p class="dict-diff">${dictDiffHtml(diff)}</p>
    ${sentenceAnswerHtml(cur.text, '朗讀原句', sentenceZhOf(cur.text) || (cur.zh && cur.zh.includes('：') ? '' : cur.zh))}</div>
    <div class="btn-row" style="justify-content:center"><button class="btn-primary" onclick="dictAdvance()">下一題（Enter）</button></div>`;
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
    if (!validateProgressPayload(payload)) {
      alert('匯入失敗：不是本站匯出的進度檔（或版本不符），未覆寫任何進度。'); return;
    }
    let entries;
    try {
      entries = Object.entries(payload.data).filter(([k]) => PROGRESS_KEYS.includes(k)).map(([k, v]) => {
        const val = k === 'customSentences' && typeof sanitizeCustomSentences === 'function'
          ? sanitizeCustomSentences(v)
          : k === 'savedWords' && typeof sanitizeSavedWords === 'function'
            ? sanitizeSavedWords(v)
            : k === 'studyPlan' && typeof sanitizeStudyPlan === 'function' ? sanitizeStudyPlan(v)
            : k === 'studyReminder' && typeof sanitizeStudyReminder === 'function' ? sanitizeStudyReminder(v) : v;
        return [k, typeof val === 'string' ? val : JSON.stringify(val)];
      });
    } catch (e) { alert('匯入失敗：備份內容無法處理，未覆寫任何進度。'); return; }
    if (!entries.length) { alert('匯入失敗：備份檔沒有可匯入的進度項目，未覆寫任何進度。'); return; }
    if (!confirm('確定匯入？目前的學習進度將被這份備份取代（共 ' + entries.length + ' 項）。')) return;
    if (!applyProgressImport(localStorage, entries)) {
      alert('匯入失敗：寫入時發生錯誤，已還原原有進度。'); return;
    }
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
function renderStats(host) {
  const root = host || main;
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
  root.innerHTML = pageHeadHtml('分析 · 紀錄','學習紀錄','連續天數、練習量與類型分布，進度備份也在這裡。') + `
  <div class="stat-row">
    <div class="stat"><div class="num">${streak} 天</div><div class="label">連續學習天數</div></div>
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
      <button class="btn-primary" onclick="exportProgress()">匯出進度 JSON</button>
      <label class="btn-like">匯入進度 JSON<input type="file" accept=".json,application/json" hidden onchange="importProgressFile(this)"></label>
      <button onclick="exportAnki()">匯出 Anki CSV（單字＋片語）</button>
    </div>
    <p class="muted small">Anki CSV 欄位為 Front / Back / Tags，匯入 Anki 時對應到卡片正反面即可。</p>
  </div>`;
}

/* ----- 入口整合（導覽＋首頁） ----- */
views.dictation = renderDictation;
views.stats = renderStats;
if (window.__vuePages) { views.dictation = window.__vuePages.renderDictation; views.stats = window.__vuePages.renderStats; }
(function addNavEntries() {
  const nav = document.getElementById('nav');
  if (!nav) return;
  [['dictation', '聽寫'], ['stats', '學習紀錄']].forEach(([view, label]) => {
    if (nav.querySelector('[data-view="' + view + '"]')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.view = view; b.textContent = label;
    b.onclick = () => go(view);
    (document.getElementById(view === 'stats' ? 'navPanelFeatures' : 'navPanelPractice') || nav).appendChild(b);
  });
})();
(function wrapHome() {
  const orig = views.home;
  views.home = function () {
    orig();
    updateStreakPill();
  };
})();
function updateStreakPill() {
  const el = document.getElementById('streakPill');
  if (!el) return;
  const log = store.get('activityLog', {});
  const streak = computeStreak(log, localDateKey());
  const todayTotal = (log[localDateKey()] || {}).total || 0;
  el.textContent = '連續 ' + streak + ' 天';
  el.title = '今日已練習 ' + todayTotal + ' 次';
}
updateStreakPill();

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
function renderShadowing(host) {
  const root = host || main;
  const pool = shadowPool().sort(() => Math.random() - 0.5);
  shadow = { pool, idx: 0, done: 0, heard: '', score: null };
  const recOk = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  const srOk = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  root.innerHTML = pageHeadHtml('練習 · 跟讀','跟讀練習','先聽原句，再錄下自己的聲音對照，或用語音辨識粗評聽懂率。') + `<div class="card">
    <p class="muted">先聽原句，再錄下自己的聲音對照，或用語音辨識粗評聽懂率。錄音只存在這台裝置的記憶體，離開頁面即釋放，不上傳、不保存。</p>
    ${voiceControlsHtml()}
    ${recOk ? '' : '<p class="explain">此瀏覽器不支援錄音（MediaRecorder），跟讀錄音無法使用；仍可播放原句練習，建議改用 Chrome / Edge。</p>'}
    ${srOk ? '<p class="muted small">語音辨識由瀏覽器服務處理（非本站伺服器），結果為粗評，不是精準發音評分。</p>'
           : '<p class="muted small">此瀏覽器不支援語音辨識粗評，建議使用 Chrome / Edge；錄音對照不受影響。</p>'}
    <div id="shadowArea"></div></div>
  <div class="card"><h2>匯入自有句子</h2>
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
        <button class="btn-primary" id="shadowPlayBtn">${SPEAK_ICON} 播放原句</button>
        <button id="shadowSlowBtn">慢速</button>
        ${recOk ? '<button id="shadowRecBtn">開始錄音</button>' : ''}
        ${srOk ? '<button id="shadowSrBtn">語音辨識粗評</button>' : ''}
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
    if (b) b.textContent = '重新錄音';
    document.getElementById('shadowResult').innerHTML = `
      <div class="explain"><b>錄好了，交替對照聽聽看：</b>
      <div class="btn-row" style="justify-content:center">
        <button id="shadowMineBtn">▶ 我的錄音</button>
        <button id="shadowCompareBtn">原句 → 我的錄音</button>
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
  if (btn) btn.textContent = '聆聽中…請跟讀';
  rec.onresult = e => {
    const heard = e.results[0][0].transcript;
    const score = speechScore(cur.text, heard);
    shadow.heard = heard; shadow.score = score; shadow.done++;
    logActivity('speaking');
    const diff = dictationDiff(cur.text, heard);
    document.getElementById('shadowResult').innerHTML = `
      <div class="explain"><b>聽懂率粗評：${score}%</b>（瀏覽器粗評，非精準發音評分）
      <p>辨識結果：${esc(heard)}</p>
      <p class="dict-diff">${dictDiffHtml(diff)}</p>
      <p class="muted small">刪除線為辨識到的字，→ 後為正確字；紅字為漏字。原句：${esc(cur.text)}</p></div>`;
  };
  rec.onerror = e => {
    document.getElementById('shadowResult').innerHTML =
      `<div class="explain">語音辨識無法使用（${esc(e.error || 'error')}）。請確認麥克風權限與網路，建議使用 Chrome / Edge；錄音對照不受影響。</div>`;
  };
  rec.onend = () => { shadowRecognition = null; const b = document.getElementById('shadowSrBtn'); if (b) b.textContent = '語音辨識粗評'; };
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
if (window.__vuePages) views.shadowing = window.__vuePages.renderShadowing;
(function addShadowNav() {
  const nav = document.getElementById('nav');
  if (!nav || nav.querySelector('[data-view="shadowing"]')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.view = 'shadowing'; b.textContent = '跟讀';
  b.onclick = () => go('shadowing');
  (document.getElementById('navPanelPractice') || nav).appendChild(b);
})();


window.__studyTest = { normalizeDictation, dictationDiff, dictDiffHtml, computeStreak, csvCell, ankiCsv, localDateKey, parseCustomSentences, sanitizeCustomSentences, speechScore };
/* ===== 階段 #23：生字本獨立頁 / 持久化修復 / 全選項發音翻譯 ===== */
const APP_VERSION = 'v2027.01.02-56';

/* 新版更新提示：比對 version.json（no-store），有新版才提示，點了才重載，不打斷練習 */
(function setupUpdatePrompt() {
  if (!/^https?:$/.test(location.protocol) || typeof fetch !== 'function') return;
  let shownFor = '';
  const dismissed = v => { try { return sessionStorage.getItem('updatePromptDismissed') === v; } catch (e) { return false; } };
  function showUpdatePrompt(latest) {
    if (shownFor === latest || dismissed(latest) || document.getElementById('updatePrompt')) return;
    shownFor = latest;
    const bar = document.createElement('div');
    bar.id = 'updatePrompt'; bar.className = 'update-prompt'; bar.setAttribute('role', 'status');
    const text = document.createElement('span'); text.textContent = '有新版，點此更新';
    const go = document.createElement('button'); go.type = 'button'; go.className = 'btn-primary'; go.textContent = '更新';
    go.onclick = () => { location.href = location.pathname + '?u=' + Date.now() + location.hash; };
    const later = document.createElement('button'); later.type = 'button'; later.textContent = '稍後';
    later.onclick = () => { try { sessionStorage.setItem('updatePromptDismissed', latest); } catch (e) {} bar.remove(); };
    bar.append(text, go, later); document.body.appendChild(bar);
  }
  let checking = false;
  async function checkForUpdate() {
    if (checking || document.hidden) return; checking = true;
    try {
      const res = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && typeof data.version === 'string' && data.version && data.version !== APP_VERSION) showUpdatePrompt(data.version);
    } catch (e) { /* 偵測失敗不影響使用 */ } finally { checking = false; }
  }
  setTimeout(checkForUpdate, 1500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });
  window.addEventListener('focus', checkForUpdate);
  setInterval(checkForUpdate, 10 * 60 * 1000);
})();
const SAVE_FAIL_MSG = '無法儲存到生字本：瀏覽器未開放本機儲存或空間已滿（例如無痕模式），請關閉無痕模式或清理空間後再試。';
/* 補充詞彙表：只收本站題庫實際出現、詞庫/片語庫未命中的選項詞形。
   錯誤形式/錯誤搭配干擾項明確標示，不當正確單字教、不給加入生字本。 */
function wordPos(w) {
  const keep = srs; srs = null;
  try { return posLabel(w) || ''; } finally { srs = keep; }
}
function cleanZh(zh) {
  return String(zh || '').replace(/^(?:(?:n|v|adj|adv|prep|conj|pron)\.\s*(?:\/\s*)?)+/, '').trim();
}
function glossOption(raw) {
  const clean = String(raw || '').trim();
  const lower = clean.toLowerCase();
  if (!clean) return { word: clean, pos: '', zh: '', kind: 'empty', saveable: false, speakable: false };
  if (/[一-鿿]/.test(clean) && !/[A-Za-z]{2,}/.test(clean)) {
    return { word: clean, pos: '中文選項', zh: clean, kind: 'zh', saveable: false, speakable: false };
  }
  const sup = OPTION_GLOSS[lower];
  if (sup) {
    const isError = /^錯誤/.test(sup[0]);
    return { word: lower, pos: sup[0], zh: sup[1], kind: isError ? 'error' : 'word',
      saveable: !isError && clean.split(/\s+/).length <= 4,
      speakable: !/非標準/.test(sup[1]) };
  }
  const phrase = allPhrases().find(p => p.phrase.toLowerCase() === lower);
  if (phrase) {
    return { word: phrase.phrase, pos: PHRASE_POS_EX[phrase.phrase] || PHRASE_POS[phrase.category] || '片語',
      zh: cleanZh(phrase.zh), kind: 'phrase', saveable: true, speakable: true,
      example: phrase.example || '', theme: phrase.category || '', level: phrase.level || 0 };
  }
  const exact = wordDict[lower];
  if (exact) {
    return { word: exact.word, pos: wordPos(exact) || '單字', zh: cleanZh(exact.zh), kind: 'word',
      saveable: true, speakable: true, example: exact.example || '', theme: exact.theme || '', level: exact.level || 0 };
  }
  const extraHit = EXTRA_GLOSS[lower];
  if (extraHit) {
    return { word: extraHit.word, pos: extraHit.pos || '單字', zh: extraHit.zh, kind: 'word',
      saveable: true, speakable: true, example: '', theme: '同反義詞', level: 0 };
  }
  if (clean.split(/\s+/).length <= 3 && !/[.]$/.test(clean)) {
    const hit = lookupWord(clean);
    if (hit) {
      return { word: hit.word, pos: wordPos(hit) || '單字',
        zh: (lower === hit.word.toLowerCase() ? '' : `（${clean} 為 ${hit.word} 的變化形）`) + cleanZh(hit.zh),
        kind: 'word', saveable: true, speakable: true,
        example: hit.example || '', theme: hit.theme || '', level: hit.level || 0 };
    }
  }
  if (clean.split(/\s+/).length >= 4 || /[.]$/.test(clean)) {
    const sz = sentenceZhOf(clean);
    if (sz) return { word: clean, pos: '整句', zh: sz, kind: 'sentence', saveable: false, speakable: true };
    const kw = coreHits(clean).slice(0, 4)
      .map(w => `${w.word}（${cleanZh(w.zh)}）`).join('、');
    return { word: clean, pos: '整句選項，關鍵詞', zh: kw || '（整句選項）',
      kind: 'sentence', saveable: false, speakable: true };
  }
  return { word: lower, pos: clean.split(/\s+/).length > 1 ? '片語' : '單字', zh: '（詞庫未收錄）',
    kind: 'unknown', saveable: false, speakable: true };
}
function sanitizeSavedWords(v) {
  if (!Array.isArray(v)) return [];
  const seen = new Set(), out = [];
  for (const item of v) {
    if (!item || typeof item !== 'object' || typeof item.word !== 'string') continue;
    const word = item.word.trim();
    if (!word) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const g = glossOption(word);
    const zh = (typeof item.zh === 'string' && item.zh.trim() && !/詞庫未收錄/.test(item.zh))
      ? item.zh.trim() : (g.zh || item.zh || '');
    out.push({
      word,
      pos: (typeof item.pos === 'string' && item.pos.trim()) ? item.pos.trim() : (g.pos || ''),
      zh,
      example: typeof item.example === 'string' ? item.example : (g.example || ''),
      level: typeof item.level === 'number' ? item.level : (g.level || 0),
      theme: typeof item.theme === 'string' ? item.theme : (g.theme || '')
    });
  }
  return out;
}
function savedWordList() { return sanitizeSavedWords(store.get('savedWords', [])); }
function writeSavedWords(list) { return store.set('savedWords', sanitizeSavedWords(list)); }
function isSavedWord(word) {
  const key = String(word || '').trim().toLowerCase();
  return savedWordList().some(x => x.word.toLowerCase() === key);
}
function srsStateFor(s, word) {
  if (!s || typeof s !== 'object') return null;
  return s[word] || s[String(word || '').toLowerCase()] || null;
}
function saveWordBtnHtml(g, example) {
  if (!g.saveable) return '';
  const saved = isSavedWord(g.word);
  return `<button type="button" class="speak-btn save-word-btn${saved ? ' saved' : ''}" data-word="${esc(encodeURIComponent(g.word))}" data-example="${esc(encodeURIComponent(example || g.example || ''))}" onclick="toggleSavedWord(event,this)">${saved ? '✓ 已在生字本' : '＋ 加入生字本'}</button>`;
}
function speakBtnHtml(text, label) {
  return `<button type="button" class="speak-btn word-speak" title="${esc(label || '單字發音')}" aria-label="聽 ${esc(text)} 發音" data-word="${esc(encodeURIComponent(text))}" onclick="speakWordBtn(event,this)">${SPEAK_ICON}</button>`;
}
function answerWordHtml(raw, example) {
  const g = glossOption(raw);
  if (!g.saveable && !g.speakable) return '';
  if (g.kind === 'sentence' || g.kind === 'zh' || g.kind === 'empty') return '';
  return `<div class="answer-word"><span class="answer-word-main"><b>${esc(String(raw || '').trim())}</b>` +
    `${g.pos ? `<span class="pos-inline">${esc(g.pos)}</span>` : ''}` +
    `<span>${esc(g.zh)}</span></span>` +
    `${g.speakable ? speakBtnHtml(String(raw || '').trim(), '單字發音') : ''}` +
    `${saveWordBtnHtml(g, example)}</div>`;
}
function optionGlossRowHtml(opt, j, answerIdx, example) {
  const g = glossOption(opt);
  const isAns = j === answerIdx;
  return `<span class="opt-gloss-row"><span class="letter">${'ABCD'[j] || (j + 1)}</span>` +
    `<b>${esc(opt)}</b>${isAns ? '<span class="correct">✓ 正確</span>' : ''}` +
    `${g.speakable ? speakBtnHtml(opt, '選項發音') : ''}` +
    `${g.pos ? `<span class="pos-inline">${esc(g.pos)}</span>` : ''}` +
    `<span class="gloss-zh">${esc(g.zh)}</span>` +
    `${saveWordBtnHtml(g, isAns ? example : '')}</span>`;
}
function optionsGlossHtml(options, answerIdx, example) {
  if (!Array.isArray(options) || !options.length) return '';
  return `<div class="option-gloss"><h4>選項單字（發音／詞性／繁中）</h4><ul class="opt-notes">` +
    options.map((o, j) => `<li class="${j === answerIdx ? 'ok' : 'bad'}">${optionGlossRowHtml(o, j, answerIdx, example)}</li>`).join('') +
    `</ul></div>`;
}
function speakWordBtn(event, el) {
  if (event) event.stopPropagation();
  try { speak(decodeURIComponent(el.dataset.word || '')); } catch (e) { speak(el.dataset.word || ''); }
}
function refreshSaveButtons(word) {
  const saved = isSavedWord(word);
  document.querySelectorAll('.save-word-btn').forEach(b => {
    let w = '';
    try { w = decodeURIComponent(b.dataset.word || ''); } catch (e) {}
    if (w.toLowerCase() !== String(word).toLowerCase()) return;
    if (b.dataset.compact) {
      b.textContent = saved ? '✓' : '＋';
      b.title = saved ? '已在生字本，點按移除' : '加入生字本';
      b.setAttribute('aria-label', (saved ? '已在生字本，點按移除 ' : '加入生字本 ') + w);
    } else {
      b.textContent = saved ? '✓ 已在生字本' : '＋ 加入生字本';
    }
    b.classList.toggle('saved', saved);
  });
}
function toggleSavedWord(event, el) {
  if (event) event.stopPropagation();
  let word = '', example = '';
  try { word = decodeURIComponent(el.dataset.word || ''); example = decodeURIComponent(el.dataset.example || ''); } catch (e) {}
  const g = glossOption(word);
  if (!g.saveable) return;
  const canonical = g.word;
  let saved = savedWordList();
  const exists = saved.some(x => x.word.toLowerCase() === canonical.toLowerCase());
  if (exists) {
    saved = saved.filter(x => x.word.toLowerCase() !== canonical.toLowerCase());
  } else {
    saved.push({ word: canonical, pos: g.pos, zh: g.zh, example: example || g.example || '',
      level: g.level || 0, theme: g.theme || '' });
  }
  if (!writeSavedWords(saved)) { alert(SAVE_FAIL_MSG); refreshSaveButtons(canonical); return; }
  if (!exists) {
    try {
      const s = store.get('srs', {});
      if (s && typeof s === 'object' && !srsStateFor(s, canonical)) {
        s[canonical] = { interval: 1, due: Date.now(), seen: 0 };
        store.set('srs', s);
      }
    } catch (e) { /* SRS 初始化失敗不影響生字本本身 */ }
    if (typeof logActivity === 'function') logActivity('wordbook', 1);
  }
  refreshSaveButtons(canonical);
}
function wordbookAnkiCsv() {
  const rows = [['Front', 'Back', 'Tags']];
  savedWordList().forEach(w => rows.push([w.word,
    [w.pos || wordPos(w), w.zh, w.example || ''].filter(Boolean).join('\n'),
    'office-english wordbook ' + String(w.theme || '').replace(/\s+/g, '_')]));
  return '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
}
function exportWordbookAnki() {
  if (!savedWordList().length) { alert('生字本還是空的，先在解答後加入單字。'); return; }
  downloadFile('office-english-wordbook-anki.csv', wordbookAnkiCsv(), 'text/csv;charset=utf-8');
}
function renderWordbook() {
  const saved = savedWordList();
  const s = store.get('srs', {});
  const due = saved.filter(w => { const st = srsStateFor(s, w.word); return !st || st.due <= Date.now(); }).length;
  main.innerHTML = pageHeadHtml('複習 · 生字','生字本（' + saved.length + ' 詞）','你自己加入的詞組，間隔複習（SRS）反覆練。') + `<div class="card">
    <p class="muted">你自己加入的詞組，間隔複習（SRS）反覆練；到期 ${due} 詞。</p>
    <p class="muted small">生字保存在這台裝置這個網址的瀏覽器（localStorage）；換裝置、換網址或清瀏覽器資料不會自動同步，重要詞組請定期匯出備份。</p>
    <div class="btn-row">
      ${saved.length ? '<button class="btn-primary" onclick="startWordbookSrs()">開始複習生字本</button>' : ''}
      <button onclick="exportWordbookAnki()">匯出 Anki CSV（生字本）</button>
      <button onclick="exportProgress()">匯出進度 JSON（含生字本）</button>
      <label class="btn-like">匯入進度 JSON<input type="file" accept=".json,application/json" hidden onchange="importProgressFile(this)"></label>
    </div><div id="srsArea"></div></div>
    ${saved.length ? `<div class="card"><table><tr><th>單字</th><th>詞性 / 釋義</th><th>例句</th><th></th></tr>
      ${saved.map((w, i) => `<tr><td><b>${esc(w.word)}</b></td>
        <td>${(w.pos || wordPos(w)) ? esc(w.pos || wordPos(w)) + '<br>' : ''}${esc(w.zh)}</td>
        <td>${w.example ? sentenceAnswerHtml(w.example, '朗讀例句') : ''}</td>
        <td><button class="speak-btn word-speak" title="單字發音" onclick="speak(savedWordList()[${i}].word)">${SPEAK_ICON}</button>
        <button class="speak-btn" onclick="removeWordbook(${i})">移除</button></td></tr>`).join('')}
      </table></div>`
    : '<div class="card"><p class="muted">尚無生字。快速衝刺或模擬試題解答後點選項旁的「＋ 加入生字本」，或在單字卡反面的同義詞／反義詞旁點「＋」，就會收進來。</p></div>'}`;
}
function removeWordbook(i) {
  const saved = savedWordList(); saved.splice(i, 1);
  if (!writeSavedWords(saved)) { alert(SAVE_FAIL_MSG); return; }
  renderWordbook();
}
function startWordbookSrs() {
  const s = store.get('srs', {});
  let pool = savedWordList().map(w => ({ ...w, theme: '生字本', vi: -1 }));
  pool.sort((a, b) => (((srsStateFor(s, a.word) || {}).due || 0) - ((srsStateFor(s, b.word) || {}).due || 0)));
  pool = pool.filter(w => !(srsStateFor(s, w.word) || {}).skipped);
  if (!pool.length) { alert('生字本沒有可複習的單字。'); return; }
  srs = { queue: pool.slice(0, 20), idx: 0, flipped: false, stats: { again: 0, hard: 0, good: 0, easy: 0, skip: 0 }, kind: 'vocab', wordbook: true };
  renderFlash();
  document.getElementById('srsArea').scrollIntoView({ behavior: 'smooth' });
}
views.wordbook = renderWordbook;
if (window.__vuePages) views.wordbook = window.__vuePages.renderWordbook;


/* ===== #26 分階段學習計畫（300–500／500–700／700–900）＋攻略＋提醒 =====
   誠實原則：不承諾分數，只寫預期進步區間；升階看出口檢核，不看日曆。 */
const PLAN_STAGES = {
  A: { id:'A', band:'300–500', name:'打底', goal:'高頻職場字彙認讀、基本句型、聽懂短句關鍵字',
    mix:[['單字 SRS',40,'vocab'],['文法基礎單元',25,'grammar'],['聽寫短句',20,'dictation'],['固定片語',15,'phrases']],
    guides:['p1-1','p2-1','p5-1','p1-2','p2-2','p5-2','p3-1','p7-1','p1-3','p5-3','p7-2'],
    expected:'每日 60 分鐘 × 12 週約 84 小時，合理期待約 +50–100 分量級的進步（因人而異，可能更少），不保證跳到 500。',
    exit:'單字掌握率 ≥60%、待複習下降、文法前 8 單元小測 ≥75%、模擬正確率連續 2 次 ≥70%' },
  B: { id:'B', band:'500–700', name:'提速與正確率', goal:'同義詞辨析、文法易混點、聽力抓細節、閱讀速度',
    mix:[['單字＋同反義詞',30,'vocab'],['文法進階＋錯題',25,'wrong'],['聽寫＋跟讀',25,'dictation'],['模擬測驗',20,'test']],
    guides:['p2-3','p5-4','p3-2','p7-3','p4-1','p5-5','p3-3','p7-4','p4-2','p5-6','p2-4'],
    expected:'每日 60 分鐘 × 12 週約 84 小時，合理期待約 +50–100 分量級與 Part 5/7 速度提升，不保證跳到 700。',
    exit:'完整模擬連續 2 次 ≥75% 且 ≤60 分鐘、文法 16 單元小測 ≥85%、錯題重練且總數不累積' },
  C: { id:'C', band:'700–900', name:'精準與穩定', goal:'難字與搭配、長句解析、聽力推論、限時穩定輸出',
    mix:[['模擬＋錯題精修',40,'test'],['難字 SRS＋用法解析',25,'vocab'],['跟讀與匯入句子',20,'shadowing'],['文法盲點',15,'grammar']],
    guides:['p3-4','p7-5','p4-3','p5-7','p3-5','p7-6','p4-4','p7-7','p4-5','p1-4'],
    expected:'高分段進步更慢；12 週主要成果是限時穩定度、弱項收斂與減少失誤，不保證達到 900。',
    exit:'近 3 次模擬平均 ≥85%、分差 ≤10 個百分點、最弱 Part ≥75%、連續 2 週學習日達成 ≥80%' }
};
const PLAN_DAY_LABELS = ['日','一','二','三','四','五','六'];
function sanitizeStudyPlan(v) {
  if (!v || typeof v !== 'object' || !PLAN_STAGES[v.stage]) return null;
  const days = Array.isArray(v.days) ? [...new Set(v.days.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))] : [1,2,3,4,5];
  const obj = o => (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
  return { stage:v.stage, minutes:v.minutes === 60 ? 60 : 30, days:days.length ? days : [1,2,3,4,5],
    targetDate:typeof v.targetDate === 'string' ? v.targetDate.slice(0,10) : '',
    startDate:typeof v.startDate === 'string' ? v.startDate.slice(0,10) : localDateKey(),
    agreedAt:typeof v.agreedAt === 'string' ? v.agreedAt.slice(0,32) : '',
    guideDone:obj(v.guideDone), taskDone:obj(v.taskDone),
    screening:(v.screening && typeof v.screening === 'object') ? { score:Number(v.screening.score)||0, total:Number(v.screening.total)||12, at:String(v.screening.at||'').slice(0,32) } : null };
}
function sanitizeStudyReminder(v) {
  if (!v || typeof v !== 'object') return { enabled:false, time:'20:00', browser:false, lastNotified:'', pausedUntil:'' };
  return { enabled:!!v.enabled, time:/^\d{2}:\d{2}$/.test(v.time||'') ? v.time : '20:00',
    browser:!!v.browser, lastNotified:String(v.lastNotified||'').slice(0,10),
    pausedUntil:String(v.pausedUntil||'').slice(0,10) };
}
function studyPlan() { return sanitizeStudyPlan(store.get('studyPlan', null)); }
function studyReminder() { return sanitizeStudyReminder(store.get('studyReminder', null)); }
function saveStudyPlan(p) { store.set('studyPlan', sanitizeStudyPlan(p)); }
function saveStudyReminder(r) { store.set('studyReminder', sanitizeStudyReminder(r)); }
function planWeekIndex(plan) {
  const start = new Date((plan.startDate || localDateKey()) + 'T00:00:00');
  const diff = Math.floor((new Date(localDateKey() + 'T00:00:00') - start) / 86400000);
  return Math.max(0, Math.floor(diff / 7));
}
function planGuideStep(plan) {
  const ids = PLAN_STAGES[plan.stage].guides;
  const id = ids[Math.min(planWeekIndex(plan), ids.length - 1)];
  for (const g of (D.guides || [])) { const st = g.steps.find(s => s.id === id); if (st) return { part:g.part, ...st }; }
  return null;
}
function planTodayTasks(plan, dateKey) {
  const d = dateKey ? new Date(dateKey + 'T00:00:00') : new Date();
  const dow = d.getDay(), stage = PLAN_STAGES[plan.stage];
  if (!plan.days.includes(dow)) return [];
  const weekend = dow === 0 || dow === 6;
  const guideMin = plan.minutes >= 60 ? 15 : 10;
  const baseMin = Math.max(15, plan.minutes - guideMin); /* 攻略時間從配比撥出，不另加總時數 */
  const tasks = stage.mix.map(([label, pct, view], i) => ({
    id:'mix' + i, label:(weekend && i === stage.mix.length - 1 ? '週末複習：' : '') + label,
    minutes:Math.max(3, Math.round(baseMin * pct / 100)), view }));
  const step = planGuideStep(plan);
  if (step) tasks.push({ id:'guide-' + step.id, label:'攻略 Part ' + step.part + '「' + step.name + '」＋對應練習（讀完不算，要做練習）',
    minutes:plan.minutes >= 60 ? 15 : 10, view:'guides', guideId:step.id, part:step.part });
  return tasks;
}
function planTaskDoneMap(plan, dateKey) { return (plan.taskDone && plan.taskDone[dateKey]) || {}; }
let planNotice = '';
function planNextLearningDay(plan) {
  const d = new Date(localDateKey() + 'T00:00:00');
  for (let i = 1; i <= 7; i++) { d.setDate(d.getDate() + 1); if (plan.days.includes(d.getDay())) return new Date(d); }
  return d;
}
function planTaskStartBtn(t, label) {
  return t.guideId ? `<button onclick="goGuideStep('${t.guideId}')">${label || '看攻略步驟'}</button><button onclick="startGuidePractice(${t.part})">做 Part ${t.part} 練習</button>`
    : `<button class="btn-primary" onclick="go('${t.view}')">${label || '開始'}</button>`;
}
function addTodayToPlanDays() {
  const plan = studyPlan(); if (!plan) return;
  const dow = new Date().getDay();
  if (!plan.days.includes(dow)) plan.days = [...plan.days, dow].sort();
  saveStudyPlan(plan);
  planNotice = '已把今天加入學習日，下面就是今天的任務，點「開始」就能練。';
  views.plan(); focusPlanToday();
}
function focusPlanToday() {
  [60, 250].forEach(ms => setTimeout(() => {
    window.scrollTo(0, 0);
    const el = document.getElementById('planTodayCard');
    if (el) el.focus({ preventScroll: true });
  }, ms));
}
function planTodayHtml(plan) {
  const today = localDateKey(), tasks = planTodayTasks(plan, today), done = planTaskDoneMap(plan, today);
  const stage = PLAN_STAGES[plan.stage];
  if (!tasks.length) {
    const next = planNextLearningDay(plan), nextKey = localDateKey(next);
    const preview = planTodayTasks(plan, nextKey);
    const first = preview[0];
    return `<p class="muted">今天不是你選的學習日（${plan.days.map(d=>'週'+PLAN_DAY_LABELS[d]).join('、')}），下一個學習日是 <b>${nextKey}（週${PLAN_DAY_LABELS[next.getDay()]}）</b>。不用等到那天，現在就能先練第一個任務：</p>
    ${first ? `<div class="explain"><b>先做這個：</b>${esc(first.label)}（約 ${first.minutes} 分鐘）</div>
    <div class="btn-row">${planTaskStartBtn(first, '現在開始第一個任務')}<button onclick="addTodayToPlanDays()">把今天加入學習日</button><button onclick="go('vocab')">自由複習單字</button></div>` : ''}`;
  }
  const doneN = tasks.filter(t => done[t.id]).length;
  return `<p class="muted">階段 ${plan.stage}（${stage.band} ${stage.name}）· 每日 ${plan.minutes} 分鐘 · 第 ${planWeekIndex(plan)+1} 週 · 今日完成 ${doneN}/${tasks.length}</p>
    <div class="progress-track"><div class="progress-fill" style="width:${tasks.length?Math.round(doneN/tasks.length*100):0}%"></div></div>
    <ul class="plan-tasks">${tasks.map(t => `<li>
      <label><input type="checkbox" ${done[t.id]?'checked':''} onchange="togglePlanTask('${t.id}',this.checked)"> ${esc(t.label)} <span class="muted small">約 ${t.minutes} 分鐘</span></label>
      ${t.guideId ? `<button onclick="goGuideStep('${t.guideId}')">看攻略步驟</button><button onclick="startGuidePractice(${t.part})">做 Part ${t.part} 練習</button>`
        : `<button onclick="go('${t.view}')">開始</button>`}
    </li>`).join('')}</ul>
    ${doneN === tasks.length ? `<div class="explain"><b>今日任務全部完成。</b>下一步：看成績分析確認弱點，或自由複習單字，明天再照計畫繼續。</div>
    <div class="btn-row"><button class="btn-primary" onclick="go('scores')">看成績分析</button><button onclick="go('vocab')">自由複習單字</button></div>` : ''}`;
}
function togglePlanTask(id, checked) {
  const plan = studyPlan(); if (!plan) return;
  const today = localDateKey();
  plan.taskDone[today] = plan.taskDone[today] || {};
  if (checked) plan.taskDone[today][id] = 1; else delete plan.taskDone[today][id];
  if (id.startsWith('guide-')) { if (checked) plan.guideDone[id.slice(6)] = today; else delete plan.guideDone[id.slice(6)]; }
  saveStudyPlan(plan);
  if (currentView === 'plan') views.plan(); else if (currentView === 'home') views.home();
}
function startGuidePractice(part) { go('test'); startTest('part', part, 0); }
function goGuideStep(id) {
  go('guides');
  try { history.replaceState(null, '', '#guides/' + id); } catch (e) {}
  setTimeout(() => { const el = document.getElementById('step-' + id);
    if (el) { el.scrollIntoView({ behavior:'smooth', block:'center' }); el.classList.add('step-hl'); } }, 60);
}
function planMetrics(plan) {
  const srs = store.get('srs', {}), words = D.vocab.flatMap(v => v.words);
  const mastered = words.filter(w => wordMastered(w, srs)).length;
  const due = words.filter(w => !srs[w.word] || srs[w.word].due <= Date.now()).length;
  const gp = store.get('grammarProgress', {});
  const grammarPct = units => { let done=0,total=0;
    D.grammar.slice(0, units).forEach((g,gi)=>{ total+=g.quiz.length; done+=g.quiz.filter((_,qi)=>gp[gi+'-'+qi]).length; });
    return total ? Math.round(done/total*100) : 0; };
  const scores = store.get('scores', []).filter(s => s.total >= 20);
  const pcts = scores.map(s => Math.round(s.score / s.total * 100));
  const last3 = pcts.slice(-3);
  const weakest = (() => { const last = scores[scores.length-1]; if (!last || !last.byPart) return null;
    const vals = Object.values(last.byPart).filter(v=>v[1]>0).map(v=>Math.round(v[0]/v[1]*100));
    return vals.length ? Math.min(...vals) : null; })();
  const log = store.get('activityLog', {});
  let planned=0, hit=0;
  for (let i=0;i<14;i++){ const d=new Date(); d.setDate(d.getDate()-i);
    if (plan.days.includes(d.getDay())) { planned++; if ((log[localDateKey(d)]||{}).total) hit++; } }
  return { masteredPct: words.length?Math.round(mastered/words.length*100):0, due,
    grammar8:grammarPct(8), grammar16:grammarPct(16), pcts, last3, weakest,
    wrongN:store.get('wrong',[]).length, adherence: planned?Math.round(hit/planned*100):0,
    lastSeconds: scores.length ? (scores[scores.length-1].seconds||0) : 0 };
}
function planExitChecks(plan) {
  const m = planMetrics(plan), last2 = m.pcts.slice(-2);
  if (plan.stage === 'A') return [
    ['單字掌握率 ≥60%（目前 ' + m.masteredPct + '%）', m.masteredPct >= 60],
    ['文法前 8 單元小測 ≥75%（目前 ' + m.grammar8 + '%）', m.grammar8 >= 75],
    ['模擬正確率連續 2 次 ≥70%（目前 ' + (last2.join('%、')||'尚無') + (last2.length?'%':'') + '）', last2.length===2 && last2.every(p=>p>=70)]];
  if (plan.stage === 'B') return [
    ['模擬連續 2 次 ≥75%（目前 ' + (last2.join('%、')||'尚無') + (last2.length?'%':'') + '）', last2.length===2 && last2.every(p=>p>=75)],
    ['最近模擬 ≤60 分鐘（目前 ' + (m.lastSeconds?Math.round(m.lastSeconds/60)+' 分鐘':'尚無') + '）', !!m.lastSeconds && m.lastSeconds <= 3600],
    ['文法 16 單元小測 ≥85%（目前 ' + m.grammar16 + '%）', m.grammar16 >= 85]];
  const avg = m.last3.length ? Math.round(m.last3.reduce((a,b)=>a+b,0)/m.last3.length) : 0;
  const spread = m.last3.length ? Math.max(...m.last3)-Math.min(...m.last3) : 99;
  return [
    ['近 3 次模擬平均 ≥85%（目前 ' + (m.last3.length?avg+'%':'尚無') + '）', m.last3.length===3 && avg>=85],
    ['近 3 次分差 ≤10 個百分點（目前 ' + (m.last3.length?spread:'尚無') + '）', m.last3.length===3 && spread<=10],
    ['最弱 Part ≥75%（目前 ' + (m.weakest===null?'尚無':m.weakest+'%') + '）', m.weakest!==null && m.weakest>=75],
    ['近 2 週學習日達成 ≥80%（目前 ' + m.adherence + '%）', m.adherence>=80]];
}
function planSuggestion(plan) {
  const checks = planExitChecks(plan), m = planMetrics(plan);
  if (checks.every(c=>c[1]) && plan.stage !== 'C')
    return { kind:'up', text:'出口檢核已達標，建議升到下一階段（需你確認，不會自動改）。' };
  if (checks.every(c=>c[1])) return { kind:'keep', text:'出口檢核已達標，維持精準練習並安排正式測驗時間即可。' };
  if (plan.stage !== 'A' && m.pcts.length && m.pcts[m.pcts.length-1] < 50)
    return { kind:'down', text:'最近模擬正確率偏低，建議先維持本階段補弱項，或降一階打底（需你確認）。' };
  return { kind:'keep', text:'尚未達出口門檻，建議維持本階段；未達標就延長，不硬升階。' };
}
function planExpectedHtml() {
  return `<div class="card"><h2>先講清楚：照計畫練，預期得到什麼？</h2>
    <p>網路計畫落差很大：行銷型計畫常估數月跨一階，研究型估計約每提高 100 分需 200–300 小時，ETS 也沒有公布官方「幾小時換幾分」對照表。所以本站<b>不承諾分數</b>，只寫預期區間，升階看出口檢核、不看日曆。</p>
    ${Object.values(PLAN_STAGES).map(s=>`<p><b>階段 ${s.id}（${s.band} ${s.name}）</b>：${esc(s.expected)}<br><span class="muted small">出口檢核：${esc(s.exit)}</span></p>`).join('')}
    <p class="muted small">分數帶僅作學習路徑分流；本站為原創練習、非官方試題，不保證成績。</p></div>`;
}
/* ----- 5 分鐘快篩（12 題：字彙/文法/聽力各 4） ----- */
let planDraft = { stage:'A', minutes:30, days:[1,2,3,4,5], targetDate:'', screening:null };
let screening = null;
function shuffled(a){ const x=[...a]; for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];} return x; }
function startScreening() {
  const words = shuffled(D.vocab.flatMap(v=>v.words)).slice(0,4);
  const vocabQ = words.map(w=>{ const opts=shuffled([w.zh,...shuffled(D.vocab.flatMap(v=>v.words).filter(x=>x.zh!==w.zh)).slice(0,3).map(x=>x.zh)]);
    return { kind:'字彙', prompt:'「' + w.word + '」的意思是？', options:opts, answer:opts.indexOf(w.zh) }; });
  const grammarQ = shuffled(allQuestions().filter(q=>q.part===5)).slice(0,4)
    .map(q=>({ kind:'文法', prompt:q.prompt, options:q.options, answer:q.answer }));
  const listenQ = shuffled(allQuestions().filter(q=>q.part===2)).slice(0,4)
    .map(q=>({ kind:'聽力', prompt:'聽問題，選最適當的回應。', speakText:q.prompt, options:q.options, answer:q.answer }));
  screening = { qs:[...vocabQ,...grammarQ,...listenQ], idx:0, correct:0 };
  renderScreening();
}
function renderScreening() {
  const area = document.getElementById('screeningArea'); if (!area || !screening) return;
  if (screening.idx >= screening.qs.length) {
    const pct = Math.round(screening.correct / screening.qs.length * 100);
    const stage = pct < 50 ? 'A' : pct < 80 ? 'B' : 'C';
    planDraft.stage = stage; planDraft.screening = { score:screening.correct, total:screening.qs.length, at:new Date().toISOString() };
    area.innerHTML = `<div class="explain"><b>快篩結果：${screening.correct}/${screening.qs.length}（${pct}%）</b>，建議從階段 ${stage}（${PLAN_STAGES[stage].band}）開始。你仍可手動改階段。</div>`;
    screening = null;
    planNotice = `快篩結果：${planDraft.screening.score}/${planDraft.screening.total}（${pct}%），建議從階段 ${stage}（${PLAN_STAGES[stage].band}）開始。下一步：確認每日時間與學習日，再按最下方「同意並開始」。`;
    views.plan();
    [60, 250].forEach(ms => setTimeout(() => { const el = document.getElementById('planStep2'); if (el) el.scrollIntoView({ block:'start' }); }, ms));
    return;
  }
  const q = screening.qs[screening.idx];
  area.innerHTML = `<p class="muted">快篩 ${screening.idx+1}/${screening.qs.length} · ${q.kind}</p>
    <p class="question">${esc(q.prompt)}</p>
    ${q.speakText ? `<div class="btn-row"><button class="btn-primary" onclick="speak(screening.qs[screening.idx].speakText)">${SPEAK_ICON} 播放問題</button></div>` : ''}
    ${q.options.map((o,j)=>`<button class="opt" onclick="answerScreening(${j})"><span class="letter">${'ABCD'[j]}</span>${esc(o)}</button>`).join('')}`;
  if (q.speakText) speak(q.speakText);
}
function answerScreening(j) {
  if (!screening) return;
  if (j === screening.qs[screening.idx].answer) screening.correct++;
  screening.idx++; renderScreening();
}
/* ----- 提醒 ----- */
function planReminderDue() {
  const plan = studyPlan(), r = studyReminder();
  if (!plan || !r.enabled) return false;
  const today = localDateKey();
  if (r.pausedUntil && today <= r.pausedUntil) return false;
  if (!plan.days.includes(new Date().getDay())) return false;
  const now = new Date(), hm = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
  if (hm < r.time || r.lastNotified === today) return false;
  const tasks = planTodayTasks(plan, today), done = planTaskDoneMap(plan, today);
  return tasks.some(t=>!done[t.id]);
}
function checkPlanReminder() {
  const r = studyReminder();
  if (!planReminderDue() || !r.browser) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try { new Notification('上班族英文自習室', { body:'今天的學習任務還沒完成，花幾分鐘打開今日任務吧。' }); } catch(e) {}
  r.lastNotified = localDateKey(); saveStudyReminder(r);
}
function enableBrowserReminder() {
  if (!('Notification' in window)) { alert('這個瀏覽器不支援通知。建議改用 .ics 行事曆匯出，跨裝置最可靠。'); return; }
  Notification.requestPermission().then(p => {
    const r = studyReminder(); r.browser = p === 'granted'; r.enabled = true; saveStudyReminder(r);
    alert(p === 'granted' ? '瀏覽器通知已開啟。注意：關閉分頁後可能收不到，.ics 行事曆更可靠。' : '通知權限未開啟。可改用站內今日任務或 .ics 行事曆匯出。');
    views.plan();
  });
}
function setReminder(patch) { saveStudyReminder({ ...studyReminder(), ...patch }); views.plan(); }
function pauseReminder(days) {
  const d = new Date(); d.setDate(d.getDate() + days);
  setReminder({ pausedUntil: localDateKey(d) });
}
function exportPlanIcs() {
  const plan = studyPlan(), r = studyReminder(); if (!plan) return;
  const byday = plan.days.map(d=>['SU','MO','TU','WE','TH','FR','SA'][d]).join(',');
  const next = new Date(); let guard = 0;
  while (!plan.days.includes(next.getDay()) && guard++ < 8) next.setDate(next.getDate()+1);
  const dt = localDateKey(next).replace(/-/g,'') + 'T' + r.time.replace(':','') + '00';
  const stage = PLAN_STAGES[plan.stage];
  const ics = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//office-english-study-room//plan//ZH','BEGIN:VEVENT',
    'UID:study-plan-' + Date.now() + '@office-english-study-room','DTSTAMP:' + new Date().toISOString().replace(/[-:]/g,'').split('.')[0] + 'Z',
    'DTSTART:' + dt,'RRULE:FREQ=WEEKLY;BYDAY=' + byday,
    'SUMMARY:英文自習室今日任務（階段 ' + plan.stage + ' ' + stage.band + '，約 ' + plan.minutes + ' 分鐘）',
    'DESCRIPTION:打開上班族英文自習室完成今日任務。分數帶僅供分流，不保證成績。',
    'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:英文學習時間到了','END:VALARM',
    'END:VEVENT','END:VCALENDAR'].join('\r\n');
  downloadFile('english-study-reminder.ics', ics, 'text/calendar;charset=utf-8');
}
/* ----- 計畫頁 ----- */
function renderPlan(host) {
  const plan = studyPlan(), r = studyReminder();
  const root = host || main;
  if (!plan) {
    root.innerHTML = (host ? '' : pageHeadHtml('計畫','學習計畫','依目前程度分流，給你每日任務與週檢核，知道今天該做什麼。')) + `<div class="card" id="planSetup"><h2>三步建立你的計畫</h2>
      ${planNotice ? `<div class="explain" role="status">${esc(planNotice)}</div>` : ''}
      <h3>第 1 步：選擇你的階段</h3>
      <p class="muted">10 秒自評，或做 5 分鐘快篩（12 題：字彙／文法／聽力各 4）分流。&lt;50%→A、50–79%→B、≥80%→C，可手動改。</p>
      <div class="btn-row">${Object.values(PLAN_STAGES).map(s=>
        `<button class="${planDraft.stage===s.id?'btn-primary':''}" onclick="planDraft.stage='${s.id}';views.plan()">階段 ${s.id}：${s.band} ${s.name}</button>`).join('')}
        <button onclick="startScreening()">▶ 5 分鐘快篩</button></div>
      <div id="screeningArea"></div>
      ${planDraft.screening ? `<p class="muted">快篩 ${planDraft.screening.score}/${planDraft.screening.total}，已建議階段 ${planDraft.stage}。</p>` : ''}
      <h3 id="planStep2" style="margin-top:16px">第 2 步：每日時間與學習日</h3>
      <div class="btn-row">${[30,60].map(m=>`<button class="${planDraft.minutes===m?'btn-primary':''}" onclick="planDraft.minutes=${m};views.plan()">每日 ${m} 分鐘</button>`).join('')}</div>
      <p>${[1,2,3,4,5,6,0].map(d=>`<label class="plan-day"><input type="checkbox" ${planDraft.days.includes(d)?'checked':''} onchange="togglePlanDay(${d},this.checked)"> 週${PLAN_DAY_LABELS[d]}</label>`).join(' ')}</p>
      <p><label>目標日期（選填） <input type="date" value="${esc(planDraft.targetDate)}" onchange="planDraft.targetDate=this.value"></label></p>
      <h3>週計畫預覽（階段 ${planDraft.stage}）</h3>
      <ul>${PLAN_STAGES[planDraft.stage].mix.map(([label,pct])=>`<li>${esc(label)} ${pct}%（約 ${Math.max(5,Math.round(planDraft.minutes*pct/100))} 分鐘）</li>`).join('')}
      <li>練習攻略每週 1 步＋對應練習（10–15 分鐘，從上列配比撥出，不另加總時數）</li></ul>
      <p class="muted small">同意後才啟用提醒；提醒可暫停 7 天或完全關閉，每日最多 1 次。Email／LINE 需後端，現階段不提供、不承諾。</p>
      <h3 style="margin-top:16px">第 3 步：開始</h3>
      <p class="muted">按下後會直接帶你到今天的第一個任務，不用自己找。</p>
      <div class="btn-row"><button class="btn-primary" onclick="agreePlan()">同意並開始</button></div></div>` + planExpectedHtml();
    return;
  }
  const stage = PLAN_STAGES[plan.stage], checks = planExitChecks(plan), sug = planSuggestion(plan);
  const overdue = (() => { const d=new Date(); d.setDate(d.getDate()-1); const k=localDateKey(d);
    const t=planTodayTasks(plan,k), done=planTaskDoneMap(plan,k);
    return (plan.startDate && plan.startDate <= k && t.length && t.some(x=>!done[x.id])) ? k : ''; })();
  root.innerHTML = (host ? '' : pageHeadHtml('計畫','學習計畫','照著今日任務一步一步完成，週檢核看出口門檻。')) + `<div class="card" id="planTodayCard" tabindex="-1"><h2>今日任務</h2>
      ${planNotice ? `<div class="explain" role="status">${esc(planNotice)}</div>` : ''}
      ${overdue ? `<p class="muted">昨天（${overdue}）還有任務未完成，不用補打卡，今天照常進行即可。</p>` : ''}
      ${planTodayHtml(plan)}</div>
    <div class="card"><h2>週檢核與出口門檻</h2>
      <p class="muted">階段 ${plan.stage}（${stage.band} ${stage.name}）· ${esc(stage.goal)}${plan.targetDate ? ' · 目標日期 ' + esc(plan.targetDate) : ''}</p>
      <ul>${checks.map(([label,ok])=>`<li>${ok?'✓':'○'} ${esc(label)}</li>`).join('')}</ul>
      <div class="explain"><b>建議：</b>${esc(sug.text)}</div>
      <div class="btn-row">
        ${sug.kind==='up' ? `<button class="btn-primary" onclick="changePlanStage('${plan.stage==='A'?'B':'C'}')">確認升階</button>` : ''}
        ${sug.kind==='down' ? `<button onclick="changePlanStage('${plan.stage==='C'?'B':'A'}')">確認降一階</button>` : ''}
        <button onclick="go('test')">做模擬測驗檢核</button><button onclick="go('scores')">看成績分析</button>
      </div>
      <p class="muted small">${esc(stage.expected)}</p></div>
    <div class="card"><h2>提醒設定</h2>
      <p class="muted">站內今日任務永遠可用。瀏覽器通知僅在瀏覽器開啟且支援時有效，關閉分頁可能收不到；.ics 行事曆匯出跨裝置最可靠。每日最多 1 次，可暫停或關閉。</p>
      <p><label><input type="checkbox" ${r.enabled?'checked':''} onchange="setReminder({enabled:this.checked})"> 啟用提醒</label>
      <label style="margin-left:12px">時間 <input type="time" value="${esc(r.time)}" onchange="setReminder({time:this.value})"></label></p>
      ${r.pausedUntil && localDateKey() <= r.pausedUntil ? `<p class="muted">已暫停至 ${esc(r.pausedUntil)}。</p>` : ''}
      <div class="btn-row">
        <button onclick="enableBrowserReminder()">開啟瀏覽器通知${r.browser?'（已開啟）':''}</button>
        <button onclick="exportPlanIcs()">匯出 .ics 行事曆</button>
        <button onclick="pauseReminder(7)">暫停 7 天</button>
        <button onclick="setReminder({enabled:false,browser:false,pausedUntil:''})">完全關閉提醒</button>
      </div></div>
    <div class="card"><h2>計畫調整</h2>
      <div class="btn-row">${Object.values(PLAN_STAGES).map(s=>
        `<button class="${plan.stage===s.id?'btn-primary':''}" onclick="changePlanStage('${s.id}')">階段 ${s.id} ${s.band}</button>`).join('')}
        ${[30,60].map(m=>`<button class="${plan.minutes===m?'btn-primary':''}" onclick="changePlanMinutes(${m})">每日 ${m} 分鐘</button>`).join('')}
        <button onclick="resetPlan()">重設計畫</button></div>
      <p class="muted small">攻略完成紀錄：${Object.keys(plan.guideDone||{}).length} 步（${Object.keys(plan.guideDone||{}).join('、')||'尚無'}）。計畫與提醒設定會隨進度匯出／匯入備份。</p></div>`
    + planExpectedHtml();
}
function togglePlanDay(d, checked) {
  planDraft.days = checked ? [...new Set([...planDraft.days, d])] : planDraft.days.filter(x=>x!==d);
  if (!planDraft.days.length) planDraft.days = [d];
  views.plan();
}
function agreePlan() {
  saveStudyPlan({ stage:planDraft.stage, minutes:planDraft.minutes, days:planDraft.days,
    targetDate:planDraft.targetDate, startDate:localDateKey(), agreedAt:new Date().toISOString(),
    guideDone:{}, taskDone:{}, screening:planDraft.screening });
  saveStudyReminder({ ...studyReminder(), enabled:true });
  planNotice = '計畫已建立。' + (planTodayTasks(studyPlan(), localDateKey()).length
    ? '下面就是今天的任務，點第一個「開始」就能練。'
    : '今天不在你選的學習日裡，下面可以直接先練第一個任務，或把今天加入學習日。');
  views.plan(); focusPlanToday();
}
function changePlanStage(stage) { const p=studyPlan(); if(!p)return; p.stage=stage; p.startDate=localDateKey(); saveStudyPlan(p); views.plan(); }
function changePlanMinutes(m) { const p=studyPlan(); if(!p)return; p.minutes=m; saveStudyPlan(p); views.plan(); }
function resetPlan() { if (!confirm('確定重設計畫？今日任務與攻略完成紀錄會清除，學習進度不受影響。')) return;
  localStorage.removeItem('studyPlan'); planNotice=''; planDraft={stage:'A',minutes:30,days:[1,2,3,4,5],targetDate:'',screening:null}; views.plan(); }
views.plan = renderPlan;
if (window.__vuePages) views.plan = window.__vuePages.renderPlan;
(function addPlanNav() {
  const panel = document.getElementById('navPanelFeatures'); if (!panel || document.querySelector('#nav [data-view="plan"]')) return;
  const b=document.createElement('button'); b.type='button'; b.dataset.view='plan'; b.textContent='學習計畫';
  b.onclick=()=>go('plan'); panel.prepend(b);
})();
(function wrapHomePlan() {
  if (window.__vuePages) return; /* 階段3 Dashboard 已含今日任務卡 */
  const orig = views.home;
  views.home = function () {
    orig();
    const plan = studyPlan();
    const html = plan
      ? `<div class="card"><h2>今日任務（階段 ${plan.stage} ${PLAN_STAGES[plan.stage].band}）</h2>${planTodayHtml(plan)}
         <div class="btn-row"><button onclick="go('plan')">計畫與提醒設定</button></div></div>`
      : `<div class="card"><h2>分階段學習計畫</h2>
         <p class="muted">300–500／500–700／700–900 三階段，含練習攻略與提醒。不承諾分數，先看誠實預期再決定。</p>
         <div class="btn-row"><button class="btn-primary" onclick="go('plan')">看計畫與預期成果</button></div></div>`;
    (document.getElementById('homeToday')||main).insertAdjacentHTML('beforeend', html);
  };
})();
setInterval(checkPlanReminder, 60000);
setTimeout(checkPlanReminder, 3000);


/* hash 路由初始化：所有 views 註冊完畢後才啟動，#wordbook 可直達/書籤/上一頁 */
window.addEventListener('hashchange', () => {
  const view = location.hash.replace(/^#/, '');
  if (view.startsWith('guides/')) { goGuideStep(view.slice(7)); return; }
  if (views[view] && view !== currentView) go(view);
});
(function initRoute() {
  const view = location.hash.replace(/^#/, '');
  if (view.startsWith('guides/')) goGuideStep(view.slice(7));
  else if (views[view]) go(view);
  else {
    try { history.replaceState(null, '', '#home'); } catch (e) {}
    go('home');
  }
})();

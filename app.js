'use strict';
const D = window.STUDY_DATA;
const main = document.getElementById('main');
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } },
  set(k, v) { try { const s = JSON.stringify(v); localStorage.setItem(k, s); return localStorage.getItem(k) === s; } catch (e) { return false; } }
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
/* 整句翻譯對照表（key 為正規化完整句）；缺翻譯不渲染、不以單字釋義冒充 */
const SENTENCE_ZH = {"A balanced diet with vegetables helps office workers maintain steady energy daily.": "包含蔬菜的均衡飲食有助於上班族每天維持穩定精力。", "A banner on the homepage promoted the limited-time offer.": "首頁上的橫幅廣告宣傳了限時優惠。", "A brief outage interrupted service in the downtown area.": "短暫停電中斷了市中心地區的服務。", "A bright window display attracted shoppers passing the department store entrance.": "明亮的櫥窗展示吸引了經過百貨公司入口的購物者。", "A broker helped us find an office near the station.": "一位仲介幫我們在車站附近找到辦公室。", "A chef is adding sauce to a plate of food.": "一位廚師正在為一盤食物淋上醬汁。", "A chef is pouring sauce over a dish in a restaurant kitchen.": "一位廚師正在餐廳廚房裡把醬汁淋在一道菜上。", "A clawback clause lets the firm recover bonuses after restatements.": "追回條款讓公司能在財報重編後追回獎金。", "A clearer checkout page improved conversion.": "更清楚的結帳頁面提升了轉換率。", "A company vehicle will collect visitors from the station at noon.": "公司車輛將於中午到車站接訪客。", "A courier will collect the signed contracts this afternoon.": "快遞員今天下午會來收簽好的合約。", "A crane lifted the steel beams onto the truck.": "起重機將鋼樑吊到卡車上。", "A customer testimonial appears on the homepage.": "首頁上有一則客戶見證。", "A dinner was held in honor of the retiring director.": "大家舉辦了一場晚宴，表彰即將退休的董事。", "A driver will pick up the guests at the airport.": "司機將到機場接客人。", "A faster graphics card improves video editing performance.": "更快的顯示卡能提升影片剪輯效能。", "A fitness center is the most requested amenity among business travelers.": "健身中心是商務旅客最常要求的設施。", "A flexible approach helped the team solve the scheduling problem.": "彈性的做法幫助團隊解決了排班問題。", "A forklift moved pallets to the dock.": "一輛堆高機將棧板搬到裝卸區。", "A glass partition separates the meeting room from the open office.": "一面玻璃隔間將會議室與開放式辦公室隔開。", "A good manager knows when to delegate tasks to trusted colleagues.": "優秀的經理知道何時把工作交給值得信賴的同事。", "A gratuity of ten percent is included in the final bill.": "最終帳單已包含百分之十的小費。", "A landlord cannot evict a tenant without notice.": "房東未經通知不得驅逐房客。", "A large crowd gathered outside the theater before the show.": "演出前，劇院外聚集了大批人群。", "A larger monitor makes reviewing spreadsheets much easier on the eyes.": "較大的螢幕讓檢視試算表時眼睛輕鬆許多。", "A long queue formed outside the store before it opened.": "商店開門前，外面排起了長隊。", "A loyal customer asked whether the store offered free gift wrapping.": "一位忠實顧客詢問店家是否提供免費禮品包裝。", "A man is cleaning a whiteboard in a meeting room.": "一名男子正在會議室裡擦白板。", "A man is handing a document to a colleague.": "一名男子正在把文件交給同事。", "A man is wiping a whiteboard while colleagues watch from their seats.": "一名男子正在擦拭白板，同事們坐在座位上看著。", "A mentor will support new employees.": "一位導師將為新進員工提供協助。", "A minor defect in the screen led to a full refund.": "螢幕的一個小瑕疵導致了全額退款。", "A neutral mediator was appointed to settle the workplace dispute.": "已指派一位中立調解人來解決職場爭議。", "A new bylaw limits noise after ten at night.": "新的自治條例限制晚上十點後的噪音。", "A new mousepad improved the accuracy of the wireless mouse.": "新的滑鼠墊提升了無線滑鼠的精準度。", "A new product was launched.": "一款新產品上市了。", "A number of employees are working from home today.": "今天有不少員工在家工作。", "A positive attitude helps employees handle difficult customers.": "積極的態度有助於員工應對難纏的顧客。", "A preliminary report will be shared with investors next Tuesday.": "初步報告將於下週二與投資人分享。", "A provision in the contract allows early termination.": "合約中的一項條款允許提前終止。", "A quick fix restored the machine to service.": "一次快速維修讓機器恢復運作。", "A rebate provides an incentive to buy early.": "回饋金提供了提早購買的誘因。", "A recent survey showed employees prefer flexible hours over longer holidays.": "最近一項調查顯示，員工偏好彈性工時勝過較長的假期。", "A receptionist is answering a phone at the front desk.": "一位接待人員正在櫃檯接電話。", "A red carpet was rolled out in front of the hotel for the awards ceremony.": "飯店前鋪了紅地毯，迎接頒獎典禮。", "A reliable supplier notified us about possible delays well in advance.": "一家可靠的供應商提前通知我們可能延誤。", "A responsible employer provides safe equipment and regular breaks for staff.": "負責任的雇主會為員工提供安全的設備和定期休息。", "A routine inspection found no safety problems in the storage area.": "例行檢查發現儲藏區沒有安全問題。", "A scientist in our lab is testing a lighter battery material.": "我們實驗室的一名科學家正在測試更輕的電池材料。", "A security guard is on duty all night.": "保全人員整晚值勤。", "A sensor in the warehouse alerts staff when the temperature rises too high.": "倉庫裡的感測器會在溫度過高時提醒員工。", "A short walk after lunch gives me energy for afternoon meetings.": "午餐後散步一下，讓我有精神應付下午的會議。", "A simpler approval process reduced delays for small purchase requests significantly.": "更簡化的核准流程大幅減少了小額採購申請的延遲。", "A small boutique near the station sells handmade bags.": "車站附近一家小精品店販售手工包包。", "A small leak under the sink damaged the cabinet floor.": "水槽下方的小漏水損壞了櫥櫃底板。", "A small temperature adjustment improved the yield of the semiconductor line.": "微幅調整溫度提高了半導體生產線的良率。", "A stalemate over staffing levels delayed the merger announcement.": "人員配置水準的僵局延誤了合併公告。", "A summary of the survey results will be shared at Friday's meeting.": "調查結果摘要將在週五的會議上分享。", "A supplier delayed a key component.": "一家供應商延誤了關鍵零件的交貨。", "A supplier from Osaka.": "一位來自大阪的供應商。", "A survey will help determine what customers want most.": "一項調查將有助於了解顧客最想要什麼。", "A tidy workplace reduces accidents and makes daily tasks much easier.": "整潔的工作場所能減少事故，讓日常工作容易許多。", "A truck delivers fresh produce to the warehouse every morning.": "卡車每天早上把新鮮農產品送到倉庫。", "A valid ID is a requirement for entering the building.": "進入大樓必須持有有效身分證件。", "A weak network connection delayed our video call with the Tokyo office.": "網路連線不佳延誤了我們與東京辦公室的視訊通話。", "A witness described what happened at the scene.": "一名目擊者描述了現場發生的事。", "A woman is placing a laptop into a bag.": "一名女子正在把筆記型電腦放進包包裡。", "A woman is placing a laptop into a shoulder bag beside a desk.": "一名女子正在辦公桌旁把筆記型電腦放進肩背包。", "A woman is putting a laptop into a bag.": "一名女子正把筆電放進包包裡。", "A working prototype will be ready for review in May.": "可運作的原型將在五月準備好供審查。", "About forty so far.": "到目前為止大約四十個。", "Above all, safety must come first.": "最重要的是，安全必須放在第一位。", "Accurate bookkeeping makes the annual audit much easier.": "準確的記帳讓年度稽核輕鬆許多。", "Across the street.": "在街對面。", "Adequate sleep and balanced meals help maintain immunity during flu season.": "充足的睡眠和均衡的飲食有助於在流感季維持免疫力。", "Adjust the settings on your phone to receive notifications only during work hours.": "調整手機設定，讓你只在工作時間收到通知。", "Adults generally need seven hours of sleep to stay alert at work.": "成年人通常需要七小時睡眠，才能在工作時保持清醒。", "After a brief discussion, the team agreed on the launch date.": "經過簡短討論後，團隊同意了上市日期。", "After all, customer trust is our greatest asset.": "畢竟，顧客信任是我們最大的資產。", "After careful deliberation, the board approved the joint venture.": "經過仔細商議，董事會核准了這項合資事業。", "After finishing the report, he sat down to relax briefly.": "完成報告後，他坐下來短暫休息。", "After long discussion, the committee reached consensus on the hiring plan.": "經過長時間討論，委員會對招募計畫達成了共識。", "After the long flight, she needed rest before attending the business dinner.": "長途飛行後，她需要在參加商務晚餐前休息。", "After thirty years here, Mr. Chen will retire at the end of June.": "在這裡工作三十年後，陳先生將於六月底退休。", "Air pollution worsened during the dry season.": "乾季期間空氣污染惡化了。", "All delegates attended the plenary session on trade policy.": "所有代表都出席了有關貿易政策的大會全體會議。", "All department managers are expected to participate in the annual planning workshop.": "所有部門經理都應參加年度規劃工作坊。", "All departments must comply with the new safety rules.": "所有部門都必須遵守新的安全規定。", "All departments will take part in the annual review.": "所有部門都將參與年度審查。", "All directors must be present at the annual meeting.": "所有董事都必須出席年度會議。", "All employees must attend regardless of their position.": "所有員工不論職位都必須出席。", "All employees must submit their timesheets by Friday at noon.": "所有員工必須在週五中午前提交工時表。", "All expense claims must be filed in accordance with the updated reimbursement policy.": "所有費用申請都必須依照更新後的報銷政策提出。", "All in all, the conference was successful.": "總而言之，這場會議很成功。", "All managers must attend a meeting on Friday.": "所有經理必須參加週五的會議。", "All managers must participate in the workshop.": "所有經理都必須參加工作坊。", "All new models must undergo safety testing before they reach the market.": "所有新型號在上市前都必須通過安全測試。", "All prices listed in the catalog are subject to change without prior notice.": "目錄中列出的所有價格如有變更，恕不另行通知。", "All proceeds from the auction will be donated to a local charity.": "拍賣的所有收益都將捐給本地慈善機構。", "All products must meet the national safety standard.": "所有產品都必須符合國家安全標準。", "All refunds will be processed in accordance with the company policy.": "所有退款都將依照公司政策處理。", "All safety equipment must be inspected before workers enter the site.": "所有安全設備都必須在工人進入工地前檢查完畢。", "All staff members must attend the fire safety drill tomorrow.": "全體員工明天都必須參加消防安全演習。", "All staff should be aware of the new security procedures.": "全體員工都應了解新的安全程序。", "All visitors must wear an ID badge inside the building.": "所有訪客在建築物內都必須佩戴識別證。", "All winter coats are on sale this week.": "所有冬季大衣本週都在特價。", "Almost, I need one more slide.": "快好了，我還需要一張投影片。", "Although he had little experience, he performed the task well.": "儘管他經驗不多，他還是把這項工作做得很好。", "Although sales declined, profits remained stable.": "儘管銷售下滑，利潤仍保持穩定。", "Amortization of the software license is spread over five years.": "軟體授權的攤銷分攤於五年。", "An engineer inspected the bridge after the earthquake.": "地震後，一名工程師檢查了這座橋。", "An ergonomic chair can reduce back pain during long workdays.": "人體工學椅可以減輕長時間工作造成的背痛。", "An external audit confirmed that our financial records were accurate.": "外部稽核確認我們的財務紀錄正確無誤。", "An extra eighty dollars.": "額外八十美元。", "An official statement will be released tomorrow.": "官方聲明將於明天發布。", "An usher guided latecomers to their seats during a brief pause in the program.": "引座員在節目短暫停頓時，引導遲到者入座。", "Antivirus software can protect computers from a virus.": "防毒軟體可以保護電腦免受病毒侵害。", "Any amendment to the contract must be made in writing.": "合約的任何修訂都必須以書面為之。", "Anyone can make a mistake at work.": "任何人都可能在工作上犯錯。", "Apart from weekends, the shop opens daily.": "除了週末，這家店每天營業。", "Applicants must apply in person.": "申請人必須親自申請。", "Applicants must pay a fee for the test.": "申請人必須繳納考試費用。", "Applicants must present a valid credential at the interview.": "申請人必須在面試時出示有效證件。", "Applicants should be aware of the application deadline before preparing their documents.": "申請人在準備文件前應留意申請截止日。", "Applicants should be familiar with spreadsheet software.": "申請人應熟悉試算表軟體。", "Applicants with two years of experience qualify for the senior technician role.": "具備兩年經驗的應徵者符合資深技術員職位的資格。", "Apply for a visa at least one month before your business trip.": "請至少在商務旅行前一個月申請簽證。", "Are you attending the conference?": "你會參加這場會議嗎？", "Are you attending the trade show in Osaka?": "您會參加大阪的商展嗎？", "Are you familiar with the company's refund policy?": "你熟悉公司的退款政策嗎？", "Around six thirty.": "大約六點半。", "Arrive at the airport two hours early for international flights.": "搭乘國際航班請提前兩小時抵達機場。", "As a consequence, the meeting was postponed.": "因此，會議被延後了。", "As a matter of fact, profits doubled last year.": "事實上，去年的利潤翻了一倍。", "As long as quality is maintained, customers will return.": "只要維持品質，顧客就會回來。", "Aside from the price, the quality is excellent.": "除了價格之外，品質也很出色。", "At first, sales were slow.": "起初銷售很緩慢。", "At nine o'clock.": "九點鐘。", "At nine thirty sharp.": "九點半整。", "At the beginning, the team had only three members.": "一開始，團隊只有三名成員。", "At the same time, we must control costs.": "同時，我們必須控制成本。", "Attach the receipt to the form with a paperclip.": "用迴紋針把收據附在表格上。", "Attendance records are reviewed monthly.": "出勤紀錄每月都會審查。", "Auditors conducted a thorough check of every expense claim.": "稽核人員徹底檢查了每一筆費用報銷申請。", "Auditors reviewed the company's solvency before approving the loan.": "稽核人員在核准貸款前審查了公司的償債能力。", "Automation reduced manual assembly errors.": "自動化減少了人工組裝的錯誤。", "Bad weather caused a delay, so our flight landed two hours late.": "惡劣天氣造成延誤，我們的班機晚了兩小時降落。", "Bad weather forced us to postpone the outdoor team-building event.": "天氣不佳迫使我們延後戶外團隊建立活動。", "Bangkok remains a popular destination for regional sales meetings this year.": "曼谷今年仍是區域業務會議的熱門地點。", "Because of heavy rain.": "因為下大雨。", "Better distribution helped small stores receive fresh bread every single morning.": "更好的配送讓小型商店每天早上都能收到新鮮麵包。", "Bicycles are lined up outside a building.": "腳踏車在建築物外排成一列。", "Billing errors should be reported immediately.": "帳單錯誤應立即通報。", "Board approval is a prerequisite for signing the lease.": "董事會核准是簽署租約的先決條件。", "Boarding for flight 204 begins thirty minutes before departure.": "204 號班機將於起飛前三十分鐘開始登機。", "Both companies signed the deal after months of negotiation.": "兩家公司經過數月協商後簽署了這筆交易。", "Both parties signed the contract after reviewing the payment terms carefully.": "雙方仔細審閱付款條件後簽署了合約。", "Both parties signed the deed before a notary.": "雙方在公證人面前簽署了契約書。", "Both parties will sign a contract tomorrow.": "雙方明天將簽署合約。", "Both sides hope to reach an agreement soon.": "雙方希望很快能達成協議。", "Both sides signed the agreement after a final review.": "雙方在最後審閱後簽署了協議。", "Boxes are piled on a cart near a dock.": "箱子堆在碼頭附近的推車上。", "Boxes are stacked beside a delivery truck.": "箱子堆放在送貨卡車旁。", "Boxes are stacked on a cart near a warehouse loading dock.": "箱子堆放在倉庫裝卸區附近的推車上。", "Boxes move along the conveyor belt.": "箱子沿著輸送帶移動。", "Breakfast is served as a buffet in the hotel restaurant.": "飯店餐廳的早餐以自助餐形式供應。", "Bring an adapter for the projector cable.": "帶一個投影機線的轉接頭來。", "Business travel is our largest expense during the busy conference season.": "在會議旺季，商務差旅是我們最大的支出。", "Business travelers can use the lounge.": "商務旅客可以使用貴賓室。", "Buying in bulk can reduce unit costs.": "大量購買可以降低單位成本。", "Buying in bulk lowers the cost per unit.": "大量採購可以降低單位成本。", "By Friday afternoon.": "週五下午前。", "By contrast, exports declined slightly.": "相較之下，出口略有下滑。", "By the time we arrived, the meeting had ended.": "我們抵達時，會議已經結束了。", "Calculate the total including shipping fees.": "請計算包含運費的總額。", "Calibration of the scale is required every six months.": "磅秤必須每六個月校準一次。", "Call me as soon as you arrive at the office.": "你一到辦公室就打電話給我。", "Call me at extension two forty-five.": "請打分機二四五找我。", "Call the help desk if you need to troubleshoot a connection problem.": "如果需要排除連線問題，請致電服務台。", "Call the helpline for technical assistance.": "請撥打服務專線尋求技術協助。", "Can I reschedule my appointment for next week?": "我可以把預約改到下週嗎？", "Can I reschedule our meeting?": "我可以重新安排我們的會議嗎？", "Candidates may apply for the position online.": "候選人可以在線上應徵該職位。", "Candidates should bring a photo ID when they arrive for the interview.": "應徵者抵達面試時應攜帶附照片的身分證件。", "Candidates were selected on the basis of experience.": "候選人是依據經驗挑選的。", "Canned goods are located in the third aisle.": "罐頭食品位於第三條走道。", "Capital expenditure increased this year.": "今年資本支出增加了。", "Careful handling prevents product damage.": "小心搬運可防止產品損壞。", "Change your password regularly to protect your account from unauthorized access.": "定期變更密碼，以保護你的帳戶免遭未經授權的存取。", "Check the balance on your card before buying the train tickets.": "購買火車票前，先確認卡片餘額。", "Check the label for washing instructions before cleaning this uniform jacket.": "清洗這件制服外套前，先查看標籤上的洗滌說明。", "Check the mailbox downstairs for the package the courier mentioned yesterday.": "請到樓下信箱查看快遞員昨天提到的包裹。", "Check the tag for washing instructions.": "請查看標籤上的洗滌說明。", "Check your bank statement for errors.": "請檢查你的銀行對帳單是否有錯誤。", "Choose a carrier with flexible change policies.": "請選擇變更政策較彈性的航空公司。", "Clear communication is a valuable skill for anyone working with international clients.": "清晰的溝通是與國際客戶共事者的一項寶貴技能。", "Clear discipline policies prevent misunderstandings.": "明確的紀律政策可避免誤解。", "Click the link in the invitation to join tomorrow's online training session.": "點選邀請中的連結，加入明天的線上培訓課程。", "Client feedback helped us improve the design of our mobile app.": "客戶意見幫助我們改善了行動應用程式的設計。", "Coffee spilled on his keyboard, so several keys stopped working properly.": "咖啡灑在他的鍵盤上，導致好幾個按鍵無法正常運作。", "Collective bargaining sessions will resume next Monday morning.": "勞資集體協商將於下週一上午恢復。", "Community outreach helped introduce the service.": "社區推廣幫助介紹這項服務。", "Compliance with safety standards is checked during audits.": "稽核期間會檢查是否符合安全標準。", "Confidential papers go through the shredder.": "機密文件要送進碎紙機。", "Constant communication kept the project on schedule.": "持續溝通讓專案維持在進度上。", "Construction of the new library will finish next spring.": "新圖書館的興建將於明年春天完工。", "Contracts are stored in a blue binder.": "合約存放在一個藍色活頁夾中。", "Cost is only one aspect of the decision-making process.": "成本只是決策過程的一個面向。", "Could you do a favor for a colleague today?": "你今天能幫同事一個忙嗎？", "Could you forward the invoice to the accounting team for payment?": "可以請你把發票轉寄給會計團隊付款嗎？", "Could you review this proposal before noon?": "你可以在中午前審閱這份提案嗎？", "Could you send me the file today?": "你今天可以把檔案寄給我嗎？", "Couriers deliver documents to clients across the city every weekday afternoon.": "快遞員每個平日下午將文件送交全市各地的客戶。", "Customer acquisition costs fell after the referral program launched.": "推薦計畫推出後，顧客取得成本下降了。", "Customer service does.": "客服部門會。", "Customer service staff deal with complaints every day.": "客服人員每天都要處理投訴。", "Customers can check their orders on a mobile device.": "客戶可以在行動裝置上查看訂單。", "Customers can make a payment by credit card.": "客戶可以使用信用卡付款。", "Customers can pay by credit card or cash.": "顧客可以用信用卡或現金付款。", "Customers can track their orders online using a reference number.": "客戶可以使用參考編號在線上追蹤訂單。", "Customers expressed a preference for smaller sizes.": "顧客表達了對較小尺寸的偏好。", "Customers may cancel an order within 24 hours.": "客戶可以在 24 小時內取消訂單。", "Customers may pay in monthly installments.": "客戶可以按月分期付款。", "Customers may request a full refund within fourteen days of purchase.": "顧客可在購買後十四天內要求全額退款。", "Customers must pay a deposit when reserving equipment for the weekend.": "客戶預約週末使用設備時必須支付訂金。", "Customers receive a gift in exchange for completing the survey.": "顧客完成問卷後可獲得一份禮物。", "Customers receive a rebate after mailing in the form.": "顧客寄回表格後可領取回饋金。", "Customers seem to be tired of waiting in long lines.": "顧客似乎厭倦了排長隊等候。", "Customers should not have to put up with long waits.": "顧客不應該忍受長時間等待。", "Declare valuable items at customs.": "在海關申報貴重物品。", "Defective products will be replaced free of charge.": "瑕疵產品將免費更換。", "Delays disrupted the global supply chain.": "延誤打亂了全球供應鏈。", "Delivery dates depend on the availability of raw materials.": "交貨日期取決於原物料的供應情況。", "Delivery is free of charge for members.": "會員免運費。", "Demand for electric bicycles increased during the summer promotion period.": "夏季促銷期間，電動自行車的需求增加了。", "Demand slowed in winter; nevertheless, the retailer kept its full staff.": "冬季需求放緩；儘管如此，該零售商仍保留了全部員工。", "Despite of the delay, the project was completed on time.": "儘管延遲，專案仍準時完成。", "Despite the heavy traffic, she arrived at the office on time.": "儘管交通繁忙，她仍準時抵達辦公室。", "Despite the rain, the event continued outdoors.": "儘管下雨，活動仍在戶外繼續進行。", "Despite the rain, the outdoor event attracted many visitors.": "儘管下雨，戶外活動仍吸引了許多訪客。", "Despite the rain, the workers will carry on with construction.": "儘管下雨，工人仍將繼續施工。", "Developers fixed a bug that caused the app to freeze.": "開發人員修復了導致應用程式當機的錯誤。", "Did the hotel confirm our reservation?": "飯店確認我們的訂房了嗎？", "Did you finish the presentation?": "你完成簡報了嗎？", "Do not assume the client has received the invoice; please confirm.": "不要假設客戶已收到發票；請務必確認。", "Do not be afraid of asking questions.": "不要害怕提問。", "Do not change the dosage without asking your pharmacist.": "未詢問藥師前，不要更改劑量。", "Do not exceed the budget approved for this project.": "不要超過此專案核准的預算。", "Do not expose the equipment to direct sunlight.": "請勿讓設備直接曝曬在陽光下。", "Do not put off the meeting until next week.": "不要把會議延到下週。", "Do you have this jacket in a smaller size?": "這件外套有小一號的嗎？", "Domestic flights depart from Terminal 1.": "國內航班從第一航廈出發。", "Drinking water before breakfast is a simple habit that improves concentration.": "早餐前喝水是一個能提升專注力的簡單習慣。", "Drivers may receive a fine for parking in this area.": "駕駛人若在此區域停車，可能會收到罰單。", "Drivers who violate the rule will receive a fine.": "違反規定的駕駛人將被罰款。", "Due to rising costs, the company decided to reduce its travel budget.": "由於成本上升，公司決定削減差旅預算。", "Durability is a key attribute of this material.": "耐用性是這種材料的一項關鍵特性。", "During probation, new staff meet their mentor every Friday afternoon.": "試用期間，新員工每週五下午會與導師碰面。", "Each applicant must submit a résumé and two professional references by Friday.": "每位申請人必須在週五前提交履歷和兩位專業推薦人資料。", "Each attendee received a name badge and printed program at registration.": "每位與會者在報到時都拿到名牌和印好的議程。", "Each department will submit a report monthly.": "每個部門每月提交一份報告。", "Each diner received a printed menu at the door.": "每位用餐客人在門口都收到了一份印刷菜單。", "Each employee must submit their own timesheet.": "每位員工都必須繳交自己的工時表。", "Each exhibitor must submit a floor plan and electrical requirements two weeks before the show.": "每位參展商必須在展覽前兩週提交平面圖和電力需求。", "Each finalist received a medal at the ceremony.": "每位決賽選手都在典禮上獲得一面獎牌。", "Each iteration of the prototype reduced battery consumption by five percent.": "原型的每一次迭代都讓電池耗電量減少了百分之五。", "Each judge evaluated the presentations based on creativity and market potential.": "每位評審依創意與市場潛力來評估簡報。", "Each member receives priority support.": "每位會員都享有優先支援服務。", "Each module can be replaced without tools.": "每個模組都可以不用工具就更換。", "Each new user receives a temporary password during the first orientation day.": "每位新使用者在第一天的新人說明會上都會收到一組臨時密碼。", "Each of the applicants is required to submit a resume.": "每位申請人都必須提交履歷。", "Each panelist had five minutes to present a different perspective.": "每位座談來賓有五分鐘提出不同的觀點。", "Each party will receive a signed copy of the agreement.": "每一方都將收到一份已簽署的協議副本。", "Each passenger may check baggage weighing up to twenty-three kilograms free.": "每位乘客可免費託運重量不超過二十三公斤的行李。", "Each passenger must show identification before boarding the early morning flight.": "每位乘客在登上清晨班機前都必須出示身分證件。", "Each prospect received a free sample and a follow-up call.": "每位潛在顧客都收到了一份免費試用品，並接到後續追蹤電話。", "Each receivable must be collected within thirty days of invoicing.": "每筆應收帳款都必須在開立發票後三十天內收回。", "Each team held a brief caucus before returning to the table.": "每個團隊在回到談判桌前都先短暫開了小組會議。", "Each transaction is recorded automatically.": "每筆交易都會自動記錄。", "Each visitor was asked to complete a short survey before leaving the venue.": "每位訪客離開場地前都被要求填寫一份簡短問卷。", "Each voter must show identification at the polling station.": "每位選民都必須在投票所出示身分證件。", "Each workstation in the lab has two monitors and adjustable chairs.": "實驗室每個工作站都有兩台螢幕和可調式椅子。", "Early treatment often helps patients recover from back pain more quickly.": "早期治療通常能幫助患者更快從背痛中康復。", "Eighty dollars.": "八十美元。", "Either side may terminate the contract with thirty days' notice.": "任一方都可提前三十天通知終止合約。", "Empathy helps calm frustrated customers.": "同理心有助於安撫沮喪的顧客。", "Employees are encouraged to participate in the annual charity run.": "公司鼓勵員工參加年度慈善路跑。", "Employees are encouraged to take advantage of the free language courses offered by the company.": "鼓勵員工善用公司提供的免費語言課程。", "Employees can have lunch on the rooftop terrace.": "員工可以在屋頂露台吃午餐。", "Employees learned to recognize phishing emails that imitate delivery notices.": "員工學會辨識仿冒送貨通知的釣魚郵件。", "Employees may contribute to a retirement fund through monthly payroll deductions.": "員工可透過每月薪資扣款提撥退休基金。", "Employees may leave early to vote on election day.": "員工在選舉日可以提早離開去投票。", "Employees must hand in their reports by Friday.": "員工必須在星期五前繳交報告。", "Employees must respect the confidentiality of client information.": "員工必須尊重客戶資訊的保密性。", "Employees must submit their timesheets by Friday; it is a company rule.": "員工必須在週五前提交工時表；這是公司規定。", "Employees must wear ID cards in the building.": "員工在大樓內必須佩戴識別證。", "Employees receive a monthly travel allowance.": "員工每月可領交通津貼。", "Employees received a performance bonus.": "員工領到了績效獎金。", "Employees seem to be proud of the company's achievements.": "員工似乎以公司的成就為榮。", "Employees should be aware of the new safety rules.": "員工應該了解新的安全規定。", "Employees should set a goal each quarter.": "員工每季應設定一個目標。", "Employees should submit a vacation request at least two weeks in advance.": "員工應至少提前兩週提出休假申請。", "Employees tap their badges at the turnstile to enter.": "員工在閘門感應識別證進入。", "Employees use a keycard to enter the office after hours.": "員工在下班後使用門禁卡進入辦公室。", "Employees use biometric scanning to enter the secure data center.": "員工使用生物辨識掃描進入安全的資料中心。", "Empty the wastebasket before leaving the office on Friday.": "週五離開辦公室前，請倒空廢紙簍。", "Encryption protects customer payment data while it travels across the network.": "加密能保護顧客付款資料在網路傳輸時的安全。", "Engineers analyze test data to identify problems.": "工程師分析測試資料以找出問題。", "Engineers are working to develop a lighter material.": "工程師正致力開發更輕的材料。", "Engineers built a mockup to test the new design.": "工程師製作了模型來測試新設計。", "Engineers optimize the software to run faster on older devices.": "工程師優化軟體，讓它在較舊的裝置上執行得更快。", "Engineers traced the fault to a loose wire.": "工程師追查出故障是鬆脫的電線造成的。", "English is spoken in many countries.": "許多國家都說英語。", "Enter your username and password.": "輸入您的使用者名稱和密碼。", "Escalate unresolved cases to a supervisor.": "無法解決的案件請上呈主管處理。", "Even though it rained, the event continued.": "即使下雨，活動仍繼續進行。", "Every Friday.": "每週五。", "Every attendee received a blue lanyard and a printed program at the entrance.": "每位與會者在入口處都拿到藍色掛繩和印好的議程。", "Every citizen has the right to vote in local elections.": "每位公民都有權在地方選舉中投票。", "Every employee can contribute ideas for improving service.": "每位員工都可以提出改善服務的想法。", "Every new employee receives a laptop and access card on day one.": "每位新員工在到職第一天都會領到筆電與門禁卡。", "Every night automatically.": "每晚自動進行。", "Every transaction was recorded in the general ledger at month-end.": "每筆交易都在月底記錄於總分類帳中。", "Except for Monday, we are open every day.": "除了週一，我們每天都營業。", "Exporters hedge against currency swings with forward contracts.": "出口商以遠期合約避險匯率波動。", "Extra printer paper is stored in the cabinet beside the door.": "額外的印表機用紙存放在門邊的櫃子裡。", "Failure to deliver on time may be a breach of contract.": "未能準時交貨可能構成違約。", "Fans can preorder the new phone online starting Monday morning.": "粉絲可於週一早上開始在線上預購新手機。", "Farmers receive a subsidy for using efficient irrigation.": "農民因使用高效率灌溉而獲得補助。", "Feel free to browse while I check the stockroom.": "我去查看庫存室時，你可以隨意逛逛。", "Feel free to reach out to our support team.": "歡迎隨時聯絡我們的支援團隊。", "Fever is a common symptom when patients catch seasonal flu in winter.": "發燒是病人在冬季感染季節性流感時的常見症狀。", "Fireworks will light up the harbor at the end of the festival.": "節慶結束時，煙火將照亮港口。", "First of all, thank you for your support.": "首先，感謝您的支持。", "Follow the guideline when submitting reports.": "提交報告時請遵循準則。", "Follow the safety procedure when operating the machine.": "操作機器時請遵循安全程序。", "For dessert, we served fresh fruit with yogurt.": "甜點我們供應了新鮮水果配優格。", "For example, we offer free delivery in Taipei.": "例如，我們在台北提供免費配送。", "For instance, the new model uses less energy.": "例如，新機型耗能較少。", "For the sake of safety, helmets are required on site.": "為了安全起見，工地現場必須戴安全帽。", "For this reason, the office will close early.": "基於這個原因，辦公室將提早關閉。", "Founded in 1990, the company now employs over five hundred people.": "該公司成立於1990年，現在雇用五百多名員工。", "Free lunch is a popular perk at the new headquarters.": "免費午餐是新總部很受歡迎的福利。", "Free trials attract first-time buyers.": "免費試用吸引首次購買的顧客。", "Freight charges depend on weight.": "運費取決於重量。", "Frequent updates kept clients informed about the delay.": "頻繁更新讓客戶隨時掌握延誤情況。", "Fresh basil is the key ingredient in this sauce.": "新鮮羅勒是這款醬汁的關鍵食材。", "Friday at noon.": "週五中午。", "From now on, reports are due on Fridays.": "從現在起，報告須於週五繳交。", "Fuel prices climbed sharply; consequently, airfares were raised in June.": "燃料價格大幅上漲；因此，六月調漲了機票價格。", "Full disclosure was a precondition for further talks.": "完整揭露是進一步會談的前提條件。", "Full-time staff are eligible for benefits.": "全職員工有資格享有福利。", "Good credit can help you qualify for a lower loan rate.": "良好的信用有助於您取得較低的貸款利率。", "Good hygiene helps prevent the spread of illness in the office.": "良好的衛生習慣有助於防止疾病在辦公室傳播。", "Good service can make a difference.": "良好的服務能帶來改變。", "Good ventilation is essential in a commercial kitchen.": "良好的通風對商業廚房至關重要。", "Guests can enjoy coffee on the patio.": "賓客可以在露臺享用咖啡。", "Guests may check in after three in the afternoon.": "客人可在下午三點後辦理入住。", "Guests may choose any beverage from the drinks list.": "客人可以從飲料單中選擇任何飲品。", "Guests waited in the lobby while their rooms were prepared.": "客人在大廳等候，房間正在準備中。", "Had we knew about the delay, we would have informed the clients earlier.": "如果我們早知道會延遲，就會提早通知客戶。", "Had we known about the delay, we would have informed the clients earlier.": "要是我們早知道會延遲，就會更早通知客戶了。", "Has the client signed the contract yet?": "客戶已經簽署合約了嗎？", "Have you ever eaten sushi?": "你吃過壽司嗎？", "Having reviewed by legal, the proposal was approved.": "經法務審查後，這份提案獲得核准。", "Having sent the email, he called the client to confirm.": "寄出電子郵件後，他打電話給客戶確認。", "Having two competing bids gave the buyer more leverage in the talks.": "有兩份相互競爭的投標，讓買方在談判中更有籌碼。", "He accepted the offer with the proviso that travel costs be reimbursed.": "他接受了這項提議，條件是差旅費用須獲得核銷。", "He apologized for the delay.": "他為延遲道歉。", "He applied for a position in our customer service team last week.": "他上週應徵了我們客服團隊的一個職位。", "He called me last night.": "他昨晚打電話給我。", "He chose to turn down the job offer.": "他選擇婉拒這份工作邀約。", "He cleared his desk before leaving for a two-week vacation.": "他在出發度兩週假前清理了辦公桌。", "He did not delete the file on purpose.": "他不是故意刪除那個檔案的。", "He don't check his email every morning.": "他沒有每天早上查看電子郵件。", "He drinks a little coffee every morning before work.": "他每天早上上班前喝一點咖啡。", "He enjoys working with clients.": "他喜歡與客戶共事。", "He finished the project two days ago.": "他兩天前完成了專案。", "He gave a clear explanation of the process.": "他清楚說明了整個流程。", "He go to Tokyo last week.": "他上週去了東京。", "He is capable of managing several projects at the same time.": "他能同時管理好幾個專案。", "He is giving a paper to someone.": "他正在把一份文件遞給某人。", "He may be bad at remembering names, but he is excellent with numbers.": "他可能不擅長記名字，但對數字非常拿手。", "He must have missed the train; he is usually punctual.": "他一定是錯過了火車；他通常很守時。", "He must to submit the form today.": "他今天必須繳交表格。", "He needs several weeks to recover from surgery.": "他需要好幾週才能從手術中康復。", "He persuaded the client to extend the contract.": "他說服客戶延長合約。", "He prepared a brief rebuttal to the competitor's claims.": "他準備了一份簡短的反駁，回應競爭對手的主張。", "He put a carton of milk in his basket and headed to the counter.": "他把一盒牛奶放進籃子，走向櫃檯。", "He received an award for outstanding customer service.": "他因傑出的客戶服務獲得了獎項。", "He renewed his passport two months before the overseas business trip.": "他在海外出差前兩個月更新了護照。", "He runs faster than me.": "他跑得比我快。", "He seems to be fond of working with numbers.": "他似乎很喜歡和數字打交道。", "He stayed late to catch up on paperwork.": "他留下來加班，趕上落後的文書工作。", "He talks as if he had done the whole project by himself last year.": "他說得好像去年整個專案都是他一個人完成的一樣。", "He took a gig delivering meals on weekends.": "他接了一份週末送餐的兼職工作。", "He took a short break to relieve his headache.": "他短暫休息了一下，以緩解頭痛。", "He traveled to Osaka on business.": "他因公前往大阪出差。", "He waited on standby for an empty seat on the earlier flight.": "他候補等待較早班機的空位。", "He was promoted because of his excellent performance.": "他因表現出色而獲得晉升。", "He was questioned in connection with the missing documents.": "他因失蹤文件一事接受訊問。", "He will edit the proposal before sending it to the client.": "他會在把提案寄給客戶之前先編輯一遍。", "He wrote the customer's phone number in his notebook during lunch.": "他在午餐時把顧客的電話號碼寫進筆記本。", "Health insurance is an important benefit for full-time employees here.": "健康保險是這裡全職員工的一項重要福利。", "Heating costs rise sharply during the winter months.": "冬季暖氣費用大幅上升。", "Her achievement was recognized at the ceremony.": "她的成就在典禮上獲得表揚。", "Her computer froze during the presentation, so she restarted it quickly.": "她的電腦在簡報時當機，所以她迅速重新開機。", "Her confident presentation impressed the clients.": "她自信的簡報讓客戶印象深刻。", "Her experience in logistics helped the team solve the shipping problem quickly.": "她在物流方面的經驗幫助團隊迅速解決出貨問題。", "Her invention helps farmers save water during dry seasons.": "她的發明幫助農民在乾季節省用水。", "Her meticulous notes helped the team trace every change to the contract.": "她細心的筆記幫助團隊追蹤合約的每一處變更。", "Her presentation outlined three options for reducing costs.": "她的簡報概述了降低成本的三個選項。", "Her tenure at the company spans more than a decade.": "她在公司的任職時間已超過十年。", "Her workload increased during the audit.": "稽核期間她的工作量增加了。", "Higher fuel prices will affect transportation costs this year.": "燃料價格上漲將影響今年的運輸成本。", "His email seemed to imply that the deadline might change.": "他的電子郵件似乎暗示截止日期可能會變。", "His excellent performance this quarter earned him a special company award.": "他本季出色的表現為他贏得了一項特別的公司獎項。", "His expertise in logistics is valuable.": "他在物流方面的專業知識很有價值。", "His monthly income increased after he started working overtime regularly.": "他開始經常加班後，月收入增加了。", "His shoulders were sore after moving boxes all afternoon.": "搬了一下午箱子後，他的肩膀痠痛。", "Holiday sales begin in late November.": "節慶促銷在十一月下旬開始。", "Hotel occupancy reached ninety percent during the festival.": "節慶期間飯店住房率達到九成。", "How did the interview go yesterday?": "昨天的面試進行得如何？", "How do I get to the airport?": "我要如何前往機場？", "How long is the warranty?": "保固期有多長？", "How long will the system maintenance take?": "系統維護需要多久？", "How many people registered for the workshop?": "有多少人報名參加工作坊？", "How much does the extended warranty cost?": "延長保固的費用是多少？", "How much does the ticket cost?": "這張票多少錢？", "How often do you back up the sales data?": "你多久備份一次銷售資料？", "How often do you update the report?": "你多久更新一次報告？", "I am working here since 2020.": "我從 2020 年就在這裡工作。", "I know a person who speaks French.": "我認識一位會說法語的人。", "I need an report for the meeting.": "我需要一份會議報告。", "I recommend booking early because conference hotels fill up very quickly.": "我建議提早訂房，因為會議飯店很快就會客滿。", "I sent the revised contract by email to the client this morning.": "我今天早上用電子郵件把修訂後的合約寄給客戶了。", "I think it belongs to Daniel.": "我想那是 Daniel 的。", "I will always be thankful for the opportunity to work here.": "我永遠感謝有機會在這裡工作。", "I will get back to you after checking the schedule.": "我查看行程後會再回覆您。", "I will transfer the funds to your account this afternoon.": "我今天下午會把款項轉到你的帳戶。", "I wish I had attended the meeting yesterday; the discussion was important.": "我希望昨天有參加那場會議；討論內容很重要。", "IT runs a backup of all customer records every night at midnight.": "資訊部門每晚午夜備份所有客戶紀錄。", "IT will configure the new laptops for the sales team this afternoon.": "資訊科技部門今天下午會為業務團隊設定新的筆記型電腦。", "If I will see him tomorrow, I will tell him the news.": "如果我明天見到他，我會把消息告訴他。", "If plans change, please cancel your reservation at least one day ahead.": "如果計畫有變，請至少提前一天取消預訂。", "If she had left earlier, she would have caught the flight.": "如果她早點出發，就能趕上那班飛機了。", "If the flight is canceled, we need an alternative travel plan.": "如果航班取消，我們需要替代的旅行計畫。", "If the price were lower, we would order more units.": "如果價格較低，我們會訂購更多單位。", "If the shipment arrives tomorrow, we will notify customers immediately.": "如果貨物明天抵達，我們會立即通知顧客。", "If the size is wrong, you can exchange the shirt at any branch.": "如果尺寸不對，你可以在任何分店換襯衫。", "If we lower the price, more customers will buy the product.": "如果我們降低價格，更多客戶會購買產品。", "If you need help, call the support desk.": "如果你需要協助，請致電支援櫃檯。", "If you prefer less spicy food, please tell your server.": "如果你喜歡比較不辣的食物，請告訴你的服務人員。", "In addition to a competitive salary, the position includes annual performance bonuses.": "除了有競爭力的薪資外，這個職位還包括年度績效獎金。", "In addition to salary, employees receive bonuses.": "除了薪資外，員工還能領到獎金。", "In addition, the hotel offers free breakfast.": "此外，這家飯店提供免費早餐。", "In any case, we must finish by Friday.": "無論如何，我們必須在週五前完成。", "In any event, we will notify you by email.": "無論如何，我們都會以電子郵件通知你。", "In brief, sales improved this quarter.": "簡而言之，本季銷售有所改善。", "In case of fire, use the emergency exit.": "發生火災時，請使用緊急出口。", "In conclusion, the plan is both practical and affordable.": "總結來說，這個計畫既實用又負擔得起。", "In contrast to last quarter, profits rose sharply.": "與上一季相比，利潤大幅上升。", "In either case, payment is required in advance.": "無論哪種情況，都需要預先付款。", "In fact, demand exceeded our expectations.": "事實上，需求超出了我們的預期。", "In general, customers prefer online payment.": "一般來說，顧客偏好線上付款。", "In light of rising costs, the budget was revised.": "鑑於成本上升，預算已修訂。", "In order to save time, we booked online.": "為了節省時間，我們在線上預訂了。", "In other words, the deadline cannot be extended.": "換句話說，截止期限不能延長。", "In response to customer feedback, we have extended our support hours to weekends.": "因應顧客意見，我們已將客服時間延長至週末。", "In return for your loyalty, we offer a special discount.": "為感謝您的忠誠支持，我們提供特別折扣。", "In short, the project was a success.": "簡而言之，這個專案很成功。", "In spite of the high price, the product sold well.": "儘管價格高，這款產品仍賣得很好。", "In summary, the project met all its goals.": "總結來說，這個專案達成了所有目標。", "In terms of cost, the second supplier offers a much better deal than the first.": "就成本而言，第二家供應商的條件比第一家好得多。", "In the end, both sides reached an agreement.": "最後，雙方達成了協議。", "In the event of a delay, passengers will be notified by email.": "如有延誤，將以電子郵件通知乘客。", "In the meantime, please review the draft.": "同時，請檢視這份草稿。", "In the meeting, she will assert that quality matters more than speed.": "她將在會議中主張品質比速度更重要。", "In the same way, small firms can benefit from technology.": "同樣地，小型企業也能從科技中受益。", "In the supply cabinet.": "在用品櫃裡。", "In this respect, our service differs from competitors.": "在這方面，我們的服務與競爭對手不同。", "In view of the strong demand, we hired more staff.": "鑑於需求強勁，我們增聘了更多員工。", "Innovation in packaging reduced waste across the supply chain.": "包裝方面的創新減少了整個供應鏈的浪費。", "Inspectors check the quality of every shipment before it leaves the warehouse.": "檢驗人員在每批貨離開倉庫前都會檢查品質。", "Inspectors found a small flaw in the glass surface.": "檢查人員在玻璃表面發現了一個小瑕疵。", "Install antivirus software on every laptop before connecting to the office network.": "在連接辦公室網路前，請在每台筆記型電腦上安裝防毒軟體。", "Install the latest driver to fix the printer connection.": "安裝最新驅動程式以修復印表機連線問題。", "Interest will accumulate if payment is delayed.": "如果延遲付款，利息將會累積。", "Interested candidates may apply for the marketing manager position by submitting a résumé online.": "有興趣的候選人可透過線上提交履歷，應徵行銷經理職位。", "Investors may be concerned about rising interest rates.": "投資人可能擔心利率上升。", "Isn't the new office closer to the station?": "新辦公室不是離車站更近嗎？", "It became apparent that the project needed more time.": "很明顯，這個專案需要更多時間。", "It is customary to leave a tip for good service.": "為良好的服務留下小費是慣例。", "It is essential that every employee submit the form on time.": "每位員工準時提交表格至關重要。", "It is essential that every employee submits the form on time.": "每位員工準時提交表格至關重要。", "It took us two hours to finish the report.": "我們花了兩個小時完成報告。", "It was evident that the marketing campaign was working.": "很明顯，行銷活動正在發揮成效。", "It was renovated.": "它經過整修了。", "It went well; they offered me the job.": "進行得很順利；他們錄取我了。", "Keep a healthy snack at your desk for the afternoon.": "在辦公桌旁放一份健康的點心，下午可以吃。", "Keep the receipt if you need to return a recent purchase.": "如果需要退回最近購買的商品，請保留收據。", "Keep the slip in case you need a refund.": "請保留單據，以備需要退款時使用。", "Keep the wound clean and covered with a bandage.": "保持傷口清潔，並用繃帶覆蓋。", "Keep your receipt because the warranty covers parts for two full years.": "請保留收據，因為保固涵蓋零件整整兩年。", "Keep your receipt in case you need to return the item later.": "保留收據，以防之後需要退貨。", "Late payments may incur a penalty of five percent.": "逾期付款可能需繳納百分之五的罰款。", "Legal will draft the service agreement by Thursday afternoon.": "法務將在週四下午前擬好服務協議。", "Let us go over the contract before signing it.": "簽署合約前，我們先仔細看一遍。", "Light refreshment will be available during the break.": "休息時間將提供簡單的茶點。", "Limiting caffeine in the afternoon may ease insomnia for some adults.": "下午減少咖啡因攝取，可能有助於緩解部分成年人的失眠。", "List each qualification on your resume.": "在履歷上列出你的每一項資格。", "Litigation can be expensive, so mediation is often preferred.": "訴訟可能費用高昂，因此通常較偏好調解。", "Local farms produce fresh vegetables for nearby restaurants throughout the year.": "當地農場全年為附近餐廳生產新鮮蔬菜。", "Local manufacturers will exhibit their latest machinery at the industrial fair this autumn.": "當地製造商將在今年秋天的工業展覽會上展示最新機械。", "Local restaurants advertise lunch specials on social media every Monday morning.": "當地餐廳每週一上午在社群媒體上宣傳午餐特惠。", "Local service helps the brand differentiate itself from global rivals.": "在地服務有助於品牌與全球競爭對手區隔開來。", "Local zoning rules do not allow factories in this area.": "當地的分區規定不允許在此區設立工廠。", "Low latency is essential for real-time stock trading platforms.": "低延遲對即時股票交易平台至關重要。", "Lower the blinds to reduce glare on the screen.": "拉下百葉窗，以減少螢幕上的眩光。", "Maintain a professional tone in emails.": "在電子郵件中保持專業的語氣。", "Maintenance replaced the leaking faucet in the staff kitchen this morning.": "維修人員今早更換了員工廚房漏水的水龍頭。", "Managers assess each design before production.": "經理在生產前會評估每項設計。", "Managers counted inventory late Friday to prepare accurate monthly sales reports.": "經理們在週五傍晚清點庫存，以準備準確的月銷售報告。", "Managers must communicate changes clearly to their teams.": "主管必須向團隊清楚傳達變動事項。", "Managers must take responsibility for their teams.": "經理必須為自己的團隊負責。", "Managers should not set arbitrary deadlines without consulting the team.": "經理不應在未與團隊商量的情況下設定任意的期限。", "Managers will evaluate each proposal based on cost, quality, and delivery time.": "經理將根據成本、品質和交貨時間評估每份提案。", "Many clients came through a referral.": "許多客戶是透過轉介而來的。", "Many graduates seem to be interested in marketing jobs.": "許多畢業生似乎對行銷工作有興趣。", "March fifteenth.": "三月十五日。", "Market research suggests demand will grow next year.": "市場研究顯示，明年需求將會成長。", "Marketing will prepare the launch materials.": "行銷部門將準備上市宣傳資料。", "Members can take advantage of free delivery.": "會員可以享有免費配送。", "Members cast a ballot to choose the new chairperson.": "會員投票選出新任主席。", "Members have access to the online library.": "會員可以存取線上圖書館。", "Members receive a ten percent discount on weekdays before six o'clock.": "會員平日下午六點前可享九折優惠。", "Members receive exclusive discounts each month.": "會員每月可享有專屬折扣。", "Merge the two branches after the review is approved.": "審核通過後，合併這兩家分行。", "Monthly rent includes water but not electricity.": "每月租金包含水費，但不含電費。", "More than five hundred people registered for the charity event.": "超過五百人報名參加慈善活動。", "Morning exercise helps commuters feel awake before arriving at the office.": "晨間運動有助於通勤者在抵達辦公室前感到清醒。", "Most customers seem to be satisfied with the service.": "大多數顧客似乎對這項服務感到滿意。", "Most of the students passed the final exam.": "大多數學生都通過了期末考。", "Most shareholders voted in favor of the merger.": "大多數股東投票贊成合併。", "Most shareholders voted in favor of the plan to expand into Southeast Asia.": "大多數股東投票贊成擴展到東南亞的計畫。", "Move the cursor to the top of the document and click again.": "將游標移到文件頂端，再點一下。", "Mr. Chen is in charge of the overseas sales division.": "Chen 先生負責海外業務部門。", "Mr. Lin is in charge of the Taipei branch office.": "林先生負責台北分公司。", "Ms. Chen is.": "陳女士是。", "Ms. Chen signed the agreement on behalf of the marketing department.": "陳女士代表行銷部門簽署了協議。", "Ms. Ho is on leave until next Monday.": "何女士休假到下週一。", "Ms. Lee decided to resign after accepting an offer from another company.": "李小姐在接受另一家公司的錄取通知後，決定辭職。", "Ms. Lee will travel to Osaka for the trade fair next week.": "李小姐下週將前往大阪參加商展。", "Ms. Lin is responsible for training new customer service staff.": "林小姐負責培訓新的客服人員。", "Ms. Park has worked in human resources for more than ten years.": "Park 女士在人力資源部門工作已超過十年。", "Ms. Park signed the contract on behalf of the chief executive officer, who was traveling abroad.": "朴女士代表出國旅行中的執行長簽署了合約。", "Ms. Wang will take over the project in January.": "王小姐將在一月接手這個專案。", "My colleague kindly covered my shift while I attended a family event.": "我參加家庭活動時，同事好心幫我代班。", "Neither the manager nor the assistants are available now.": "經理和助理現在都不在。", "Neither the manager nor the assistants were aware of the schedule change.": "經理和助理都不知道行程有所變更。", "Net profit improved despite higher costs.": "儘管成本上升，淨利仍有所改善。", "New employees quickly adapt to the company's remote-work policy.": "新進員工很快就適應了公司的遠端工作政策。", "New employees seem to be eager to learn new skills.": "新員工似乎渴望學習新技能。", "New employees sign a nondisclosure agreement before accessing client data.": "新員工在存取客戶資料前要簽署保密協議。", "New hires complete onboarding during their first week.": "新進員工會在第一週完成到職培訓。", "New hires complete safety training before using any factory equipment alone.": "新進員工在獨自使用任何工廠設備前，都要先完成安全訓練。", "New jackets hang on the rack near the entrance.": "新外套掛在入口附近的架子上。", "New legislation limits single-use plastic bags.": "新法規限制一次性塑膠袋的使用。", "New safety regulation requires monthly equipment checks.": "新的安全法規要求每月檢查設備。", "New tools increased team productivity.": "新工具提升了團隊生產力。", "Next week.": "下週。", "No parking here.": "這裡禁止停車。", "No, but check the front desk.": "沒有，但可以去櫃檯問問。", "Not only did sales increase, but customer satisfaction also improved.": "銷售不僅增加，顧客滿意度也提升了。", "Not only sales increased, but customer satisfaction also improved.": "不僅銷售增加了，顧客滿意度也提升了。", "Not yet, but she will tomorrow.": "還沒，但她明天會。", "Nurses on the night shift receive an additional hourly allowance.": "夜班護理師可領取額外的時薪津貼。", "Of course, how about Thursday?": "當然，週四如何？", "Of course. Is Tuesday morning okay?": "當然。週二上午可以嗎？", "Offering a free replacement preserved goodwill after the delayed delivery.": "提供免費換貨，在延遲交貨後保住了商譽。", "Offering free shipping gives the store a clear advantage over competitors.": "提供免運費讓這家店比競爭對手更具明顯優勢。", "Old furniture is stored in the attic.": "舊家具存放在閣樓裡。", "Old plumbing caused repeated leaks in the basement.": "老舊的水管導致地下室反覆漏水。", "On average, we receive fifty orders a day.": "我們平均每天收到五十筆訂單。", "On the contrary, costs went down this year.": "相反地，今年成本下降了。", "On the one hand, prices are rising.": "一方面，價格正在上漲。", "On the other hand, online sales increased.": "另一方面，線上銷售增加了。", "One faulty component stopped the entire production line for three hours.": "一個故障的零件讓整條生產線停擺了三小時。", "One stipulation requires monthly progress reports from the vendor.": "其中一項條款要求廠商每月提交進度報告。", "Online banking is convenient for customers who travel often.": "網路銀行對經常出差的客戶來說很方便。", "Online banking saves time for small businesses.": "網路銀行為小型企業節省時間。", "Online check-in opens twenty-four hours early.": "線上報到於起飛前二十四小時開放。", "Online sales helped revenue grow despite slower growth in physical stores.": "儘管實體店成長放緩，線上銷售仍帶動營收成長。", "Online sales rose sharply after the website added same-day delivery options.": "網站在新增當日配送選項後，線上銷售額大幅上升。", "Only managers can access the payroll files stored on the shared drive.": "只有經理可以存取儲存在共用硬碟上的薪資檔案。", "Only managers have authority to approve leave.": "只有經理有權核准請假。", "Only staff in possession of a pass may enter the warehouse.": "只有持有通行證的員工才能進入倉庫。", "Open communication helps build trust between partners.": "開放的溝通有助於建立合作夥伴之間的信任。", "Open dialogue between departments helped resolve the scheduling conflict.": "部門之間的開放對話有助於解決排程衝突。", "Opinions differ on whether to expand into new markets.": "對於是否擴展到新市場，大家意見不一。", "Oranges provide vitamin C and make a refreshing snack during afternoon breaks.": "柳橙提供維生素 C，是下午休息時清爽的點心。", "Other than the manager, no one knew the password.": "除了經理以外，沒有人知道密碼。", "Our Taichung plant will manufacture waterproof jackets for a European outdoor retailer this spring.": "我們台中廠今年春天將為一家歐洲戶外用品零售商製造防水外套。", "Our accountant will calculate the tax owed before April ends.": "我們的會計師會在四月底前計算應繳稅額。", "Our attorney reviewed the document before we signed it.": "我們的律師在我們簽署前審閱了文件。", "Our branch plans to recruit three technicians before the busy summer season.": "我們的分公司計畫在夏季旺季前招募三名技術人員。", "Our business trip to Osaka includes meetings with two major suppliers.": "我們的大阪出差行程包括與兩家主要供應商開會。", "Our client asked for a bulk order discount.": "我們的客戶要求大量訂購的折扣。", "Our closest competitor lowered prices, so we improved customer support instead.": "我們最接近的競爭對手降價了，所以我們改為提升客戶支援服務。", "Our company is committed to reducing carbon emissions across all factories.": "我們公司致力於減少所有工廠的碳排放。", "Our company will display its new printer at the trade fair next month.": "我們公司將在下個月的商展上展示其新印表機。", "Our company will introduce its new solar panels at a technology expo in Taipei next month.": "我們公司下個月將在台北的一場科技博覽會上發表新的太陽能板。", "Our departure gate changed, so check the screens for updated information.": "我們的登機門換了，請查看螢幕上的最新資訊。", "Our departure was delayed by forty minutes because of heavy rain.": "我們因大雨延誤了四十分鐘才出發。", "Our finance chief met her counterpart to discuss currency risks.": "我們的財務長與對方同行會面，討論匯率風險。", "Our homepage now highlights this month's special offers.": "我們首頁現在主打本月特惠。", "Our host welcomed everyone and introduced the first speaker.": "我們的主持人歡迎大家，並介紹了第一位講者。", "Our landlord agreed to repair the leaking roof.": "房東同意修理漏水的屋頂。", "Our lead negotiator asked for a short break to review the revised prices.": "我們的首席談判代表要求短暫休息，以檢視修訂後的價格。", "Our logistics team coordinated deliveries from twelve suppliers for the three-day conference.": "物流團隊為這場為期三天的會議協調了十二家供應商的配送。", "Our manager approved the budget for new laptops this quarter.": "主管核准了本季購買新筆電的預算。", "Our new office is located downtown near the MRT.": "我們的新辦公室位於市中心，靠近捷運站。", "Our new office is only five minutes from the train station.": "我們的新辦公室距離火車站只有五分鐘路程。", "Our office is located between the central library and the post office.": "我們的辦公室位於中央圖書館和郵局之間。", "Our office opens at nine in the morning.": "我們辦公室早上九點開門。", "Our plan includes dental coverage for all full-time employees.": "我們的方案包含所有全職員工的牙科保障。", "Our prices are low in comparison with those of competitors.": "與競爭對手相比，我們的價格較低。", "Our pricing strategy focuses on long-term value.": "我們的定價策略著重長期價值。", "Our sales increased by ten percent last quarter.": "我們上一季的銷售額成長了百分之十。", "Our sales pipeline includes three large deals expected to close in June.": "我們的銷售管道包括三筆預計在六月成交的大訂單。", "Our staff will assist passengers who need wheelchairs at the departure gate.": "我們的員工會在登機門協助需要輪椅的乘客。", "Our team consists of five members.": "我們的團隊由五名成員組成。", "Our team is responsible for maintaining the company website.": "我們團隊負責維護公司網站。", "Our training program helps new hires learn company procedures in two weeks.": "我們的培訓計畫幫助新進員工在兩週內學會公司流程。", "Our updated catalog lists prices for every office chair model available.": "我們更新後的型錄列出了所有辦公椅型號的價格。", "Our website lists opening hours, prices, and directions for all three branches.": "我們的網站列出了三家分店的營業時間、價格與交通指引。", "Outbound trucks leave the distribution center every two hours on weekdays.": "平日出貨卡車每兩小時從配送中心出發一次。", "Outsourcing packaging helped the factory focus on product development.": "將包裝外包有助於工廠專注於產品開發。", "Overall satisfaction improved after the company shortened its refund process.": "公司縮短退款流程後，整體滿意度提升了。", "Overtime must be approved beforehand.": "加班必須事先核准。", "Packages are waiting to be loaded.": "包裹正等待裝載。", "Part-time employees are eligible for health benefits after six months of service.": "兼職員工在任職六個月後有資格享有健康福利。", "Part-time staff may be eligible for a bonus.": "兼職員工可能有資格領取獎金。", "Passengers are walking through an airport terminal.": "乘客正走過機場航廈。", "Passengers may board the plane thirty minutes before departure time.": "乘客可在起飛前三十分鐘登機。", "Payment must be made in cash at the counter.": "付款必須在櫃檯以現金支付。", "Payroll is processed on the last Friday.": "薪資在最後一個週五發放處理。", "People with diabetes should discuss meal timing with their physician.": "糖尿病患者應與醫師討論用餐時間。", "Personnel files are kept confidential.": "人事檔案保密保存。", "Physical therapy helped him recover quickly after his knee surgery.": "物理治療幫助他在膝蓋手術後迅速康復。", "Planned maintenance reduced unexpected downtime during the peak season.": "計畫性維護減少了旺季期間的意外停機時間。", "Planting trees helps protect the environment.": "種樹有助於保護環境。", "Please RSVP by Monday so we can confirm the final number of seats and meals.": "請在星期一前回覆是否出席，以便我們確認最終座位與餐點數量。", "Please answer the telephone if I am away from my desk.": "如果我不在座位上，請幫忙接電話。", "Please ask your supervisor before approving refunds over five thousand dollars.": "核准五千美元以上的退款前，請先詢問主管。", "Please attach a one-page summary to your monthly sales report.": "請在你的每月銷售報告後附上一頁摘要。", "Please attach the receipt to your email.": "請將收據附在您的電子郵件中。", "Please attach the updated report to your email before noon.": "請在中午前把更新後的報告附在電子郵件裡。", "Please book the meeting room in advance to secure your preferred time.": "請提前預訂會議室，以確保你想要的時段。", "Please bring your laptop to tomorrow's training session.": "請帶筆記型電腦參加明天的訓練課程。", "Please check the electricity bill before paying it this Friday afternoon.": "請在本週五下午繳費前，先確認電費帳單。", "Please check the figures thoroughly before sending the report to clients.": "在將報告寄給客戶前，請徹底檢查數字。", "Please check your account balance before making a large online purchase.": "在進行大額線上購物前，請先確認你的帳戶餘額。", "Please choose a window seat if you enjoy watching the clouds.": "如果您喜歡看雲，請選擇靠窗的座位。", "Please circulate the memorandum summarizing today's decisions.": "請傳閱彙整今天決議的備忘錄。", "Please compare the two proposals before Friday's meeting.": "請在週五會議前比較這兩份提案。", "Please comply with the safety regulations.": "請遵守安全規定。", "Please confirm a reservation by phone.": "請以電話確認預約。", "Please confirm the quantity of chairs you need for the conference room.": "請確認會議室需要的椅子數量。", "Please confirm your arrival time so we can arrange airport pickup.": "請確認您的抵達時間，以便我們安排機場接送。", "Please confirm your order in writing.": "請以書面確認您的訂單。", "Please confirm your seat today; otherwise, the reservation will be released.": "請今天確認你的座位；否則預約將被取消釋出。", "Please conserve water during the dry season.": "請在乾季節約用水。", "Please consider all options before signing the contract.": "簽約前請考量所有選項。", "Please contact us with regard to your order status.": "關於您的訂單狀態，請與我們聯繫。", "Please delete the outdated files from the shared folder.": "請刪除共用資料夾裡過時的檔案。", "Please describe where you feel pain so we can help.": "請描述你哪裡感到疼痛，我們才能協助你。", "Please direct any questions to the customer service department.": "如有任何問題，請洽客服部門。", "Please do not block the driveway in front of the garage.": "請勿擋住車庫前的車道。", "Please do your best on the exam.": "請在考試中盡力而為。", "Please drop off the package at the front desk.": "請把包裹放在櫃檯。", "Please ensure that all doors are locked before leaving.": "離開前請確保所有門都已上鎖。", "Please fill out the application form completely.": "請完整填寫申請表。", "Please find out when the shipment will arrive.": "請查明貨物何時會抵達。", "Please finish filling the form.": "請填完這份表格。", "Please finish this assignment before the client meeting on Thursday morning.": "請在週四上午的客戶會議前完成這項任務。", "Please follow the advice of your supervisor.": "請遵循主管的建議。", "Please follow up on the customer's request today.": "請今天跟進顧客的要求。", "Please handle the glassware carefully during the move.": "搬運過程中，請小心處理玻璃器皿。", "Please identify the source of the billing error.": "請找出帳單錯誤的來源。", "Please keep a copy of the signed form in your drawer.": "請在抽屜裡留一份已簽署表格的副本。", "Please keep client information confidential at all times.": "請隨時對客戶資訊保密。", "Please keep in touch after you move.": "搬家後請保持聯絡。", "Please keep the corridor clear in case of an emergency.": "請保持走廊暢通，以防發生緊急狀況。", "Please keep the hallway clear for safety reasons.": "基於安全考量，請保持走廊暢通。", "Please keep your contact information up to date.": "請保持聯絡資訊為最新狀態。", "Please keep your password confidential and do not share it with anyone.": "請將密碼保密，不要與任何人分享。", "Please keep your ticket until the conductor checks it on board.": "請保留您的車票，直到列車長在車上查票。", "Please leave a review after delivery.": "送達後請留下評價。", "Please look over the proposal before the meeting.": "請在會議前仔細看一下這份提案。", "Please make a reservation before visiting the restaurant.": "去餐廳前請先訂位。", "Please make an effort to arrive on time.": "請努力準時抵達。", "Please make sure the door is locked before leaving.": "離開前請確保門已上鎖。", "Please pay attention to the safety instructions before operating the new equipment.": "操作新設備前，請注意安全說明。", "Please pay attention to the safety instructions.": "請注意安全說明。", "Please photocopy the signed agreement.": "請影印已簽署的協議。", "Please place your napkin on your lap before eating.": "用餐前請把餐巾放在腿上。", "Please provide a professional reference.": "請提供一位專業推薦人。", "Please provide accurate measurements for the custom parts.": "請提供客製零件的準確尺寸。", "Please recycle glass bottles in the green bin.": "請將玻璃瓶回收到綠色回收桶。", "Please refill the printer with paper before the afternoon rush begins.": "請在下午尖峰時段開始前替印表機補充紙張。", "Please reply at your convenience.": "請在您方便時回覆。", "Please reply to this email by noon so we can confirm the order.": "請在中午前回覆這封電子郵件，以便我們確認訂單。", "Please report any absence in advance.": "如需請假，請事先通報。", "Please respond to this message if you cannot attend Monday's staff meeting.": "如果你無法參加週一的員工會議，請回覆這則訊息。", "Please return the book to the top shelf after reading.": "閱讀後請將書放回最上層書架。", "Please review every detail in the contract before signing it.": "簽署合約前，請仔細查看其中的每一項細節。", "Please review the document before you sign it.": "簽署文件前請先仔細查看。", "Please review the draft; moreover, send me your comments by noon.": "請檢視草稿；此外，請在中午前把你的意見寄給我。", "Please save the file under a clear name for easy searching.": "請用清楚的名稱儲存檔案，方便搜尋。", "Please send a sample to the buyer for quality approval tomorrow.": "請明天把樣品寄給買家做品質核准。", "Please send additional information about the pricing plans.": "請提供有關定價方案的更多資訊。", "Please send the invoice as soon as possible.": "請盡快寄送發票。", "Please send the invoice to me by email.": "請以電子郵件將發票寄給我。", "Please send the invoice to our accounting office by next Monday.": "請在下週一前將發票寄到我們的會計部門。", "Please send the report to me by Friday.": "請在週五前把報告寄給我。", "Please set a deadline for the project.": "請為專案設定截止期限。", "Please settle the outstanding balance soon.": "請盡快結清未付餘額。", "Please sign the document and return it by email before noon.": "請簽署文件並在中午前以電子郵件寄回。", "Please speak slowly so that everyone can understand.": "請慢慢說，讓大家都能聽懂。", "Please submit your application prior to the deadline.": "請在截止日期前提交申請。", "Please take a seat in the waiting room.": "請在等候室就座。", "Please take care of the booking arrangements.": "請處理訂房安排事宜。", "Please take notes during the presentation.": "請在簡報期間做筆記。", "Please update the printer firmware to fix the paper-feed error.": "請更新印表機韌體，以修復進紙錯誤。", "Please upload your receipt before Friday to receive reimbursement next week.": "請在星期五前上傳收據，以便下週領取報銷款。", "Please use the current version of the application form.": "請使用最新版的申請表。", "Please use the nearest exit in case of an emergency.": "緊急情況時請使用最近的出口。", "Please verify the amount before transferring funds.": "轉帳前請先確認金額。", "Please wear appropriate clothing for the client presentation.": "請為客戶簡報穿著合適的服裝。", "Please wear your badge at all times so security staff can verify your access level.": "請隨時佩戴識別證，讓保全人員能確認你的通行權限等級。", "Postage for international letters increased in January.": "國際信件的郵資在一月調漲了。", "Present this coupon to receive ten percent off.": "出示這張優惠券可享九折優惠。", "Price is an important factor when choosing a supplier.": "選擇供應商時，價格是一個重要因素。", "Price is not the only criterion for choosing a supplier.": "價格不是選擇供應商的唯一標準。", "Prices are reviewed from time to time.": "價格會不定期檢討調整。", "Prices may be subject to change without notice.": "價格可能變更，恕不另行通知。", "Production is two weeks behind schedule.": "生產進度落後時程兩週。", "Production slowed on Tuesday because two packaging machines needed urgent repairs.": "週二生產速度放慢，因為兩台包裝機需要緊急維修。", "Profits grew at the expense of employee morale.": "利潤成長是以犧牲員工士氣為代價。", "Profits may decline if raw material costs keep rising.": "如果原物料成本持續上漲，利潤可能會下降。", "Promotional materials will arrive next week.": "宣傳品將於下週送達。", "Public transport makes commuting cheaper for employees living outside downtown areas.": "大眾運輸讓住在市中心外圍的員工通勤更便宜。", "Pull the plug out before cleaning the machine.": "清潔機器前先把插頭拔掉。", "Put the signed forms into the blue folder on my desk.": "請把簽好的表格放進我桌上的藍色資料夾。", "Quarterly earnings exceeded forecasts.": "季盈餘超出了預測。", "Quarterly statements are sent to investors.": "季報表會寄給投資人。", "Rare artworks were sold at the auction to support the hospital foundation.": "稀有藝術品在拍賣會上售出，以支持醫院基金會。", "Read the manual before operating the printer.": "操作印表機前請先閱讀使用手冊。", "Recognition programs improve staff morale.": "表揚計畫能提升員工士氣。", "Reference manuals are stored on the bookshelf near the entrance.": "參考手冊放在入口附近的書架上。", "Regular customers may buy on credit.": "常客可以賒帳購買。", "Regular eye exams help protect your vision.": "定期眼睛檢查有助於保護視力。", "Regular maintenance keeps the machines running safely.": "定期維護能讓機器安全運轉。", "Regular walking benefits both physical health and mental focus during busy weeks.": "在忙碌的週次中，規律步行有益於身體健康和專注力。", "Remote work is a growing trend among younger office employees nationwide.": "遠距工作在全國年輕辦公室員工之間是日益流行的趨勢。", "Remote work is allowed twice a week.": "每週可居家辦公兩天。", "Renovation of the office will take about six weeks.": "辦公室翻修約需六週。", "Request a callback at your convenience.": "請在方便時要求回電。", "Researchers announced a breakthrough in battery technology.": "研究人員宣布在電池技術方面取得突破。", "Researchers hope to invent a cheaper battery.": "研究人員希望發明更便宜的電池。", "Restart the modem if the internet connection drops.": "如果網路連線中斷，請重新啟動數據機。", "Retail prices fell slightly after several competitors cut their fees.": "幾家競爭對手調降費用後，零售價格略為下跌。", "Retailers apply a markup to cover rent and staffing costs.": "零售商會加上加價，以涵蓋租金和人事成本。", "Reviewing the documents carefully, she signed the contract.": "她仔細查看文件後，簽署了合約。", "Reviews influence purchasing decisions.": "評論會影響購買決策。", "Reward points build loyalty among frequent guests at the hotel chain.": "獎勵點數能培養飯店集團常客的忠誠度。", "Rising prices are a major concern for our customers.": "價格上漲是我們顧客的一大憂慮。", "Rising shipping costs squeezed our profit margin this quarter.": "運費上漲壓縮了我們本季的利潤率。", "Roads downtown will close during the parade on Saturday morning.": "市中心的道路將在週六上午遊行期間封閉。", "Roughly two hours.": "大約兩個小時。", "Rules prohibit smoking inside public buildings.": "規定禁止在公共建築內吸菸。", "Safety checks are the norm at this factory.": "安全檢查是這家工廠的常態。", "Salaries were adjusted in line with inflation.": "薪資已依通貨膨脹進行調整。", "Sales fell owing to a shortage of raw materials.": "由於原物料短缺，銷售下滑。", "Sales in Taipei and Kaohsiung rose by 8 percent and 5 percent, respectively.": "台北和高雄的銷售額分別成長了百分之八和百分之五。", "Sales increased after the company launched its mobile app.": "公司推出行動應用程式後，銷售額增加了。", "Sales increased by 15 percent last quarter.": "上季銷售增加了百分之十五。", "Sales rose sharply last quarter.": "上一季銷售額大幅上升。", "Sales rose; as a result, the firm hired more staff.": "銷售額上升；因此，該公司聘用了更多員工。", "Sales staff earn a commission on each deal.": "業務人員在每筆交易中都能賺取佣金。", "Samples are analyzed in the laboratory within two days.": "樣品會在兩天內於實驗室完成分析。", "Seasonal demand rises before the holidays.": "節慶前季節性需求會上升。", "Seasonal merchandise arrived early and filled the storeroom shelves completely yesterday.": "季節性商品昨天提早到貨，完全填滿了儲藏室的貨架。", "Sensors can detect changes in temperature.": "感測器可以偵測溫度變化。", "Several bicycles are parked in a row outside an office building.": "幾輛腳踏車整齊地停在辦公大樓外。", "Several chairs are arranged around a conference table.": "幾張椅子圍著一張會議桌擺放。", "Several clients called to inquire about the updated delivery schedule.": "好幾位客戶來電詢問更新後的交貨時程。", "Several departments will be involved in the project.": "好幾個部門將參與這個專案。", "Several managers oppose moving the office this year.": "幾位經理反對今年搬遷辦公室。", "Severe weather closed the port.": "惡劣天氣導致港口關閉。", "Shareholders received a dividend after the company reported strong annual earnings.": "公司公布強勁的年度獲利後，股東領到了股利。", "She accepted the award on behalf of the entire department.": "她代表整個部門接受了這個獎項。", "She appears to be qualified for the position of accountant.": "她似乎具備會計師職位的資格。", "She applied for a bank loan to renovate her bakery.": "她申請銀行貸款來整修她的烘焙坊。", "She asked for clarification on the refund policy.": "她要求說明退款政策。", "She built a successful career in finance.": "她在金融業建立了成功的職涯。", "She can get along with her colleagues very well.": "她和同事相處得非常好。", "She can speaks three languages.": "她會說三種語言。", "She carried a clipboard during the inspection.": "她在檢查時拿著寫字板。", "She celebrated her promotion to manager with dinner for her team.": "她請團隊吃晚餐，慶祝自己升任經理。", "She clears her inbox every morning before the team meeting.": "她每天早上在團隊會議前都會清空收件匣。", "She commutes by train every morning.": "她每天早上搭火車通勤。", "She continues to be devoted to developing new products.": "她持續致力於開發新產品。", "She decided to apply for a position in sales.": "她決定應徵業務職位。", "She delivered the keynote at the annual forum.": "她在年度論壇上發表了主題演講。", "She didn't went to the seminar.": "她沒有去參加研討會。", "She felt dizzy after standing up too quickly.": "她站起來太快，感到頭暈。", "She followed the recipe carefully the first time she made the cake.": "她第一次做蛋糕時仔細照著食譜做。", "She found a real bargain during the winter sale.": "她在冬季促銷時找到了一件真正的便宜貨。", "She handed me her business card after the introduction.": "介紹完後，她把名片遞給我。", "She has a meeting with a client today.": "她今天要和一位客戶開會。", "She has already reviewed the contract.": "她已經審閱過合約了。", "She has extensive experience in international marketing.": "她在國際行銷方面擁有豐富的經驗。", "She has worked here since 2019.": "她從 2019 年起就在這裡工作。", "She has worked here since 2020.": "她從 2020 年就在這裡工作。", "She is an honest employee who always meets deadlines.": "她是一位誠實的員工，總能如期完成工作。", "She is going to present the plan tomorrow.": "她明天將提出這項計畫。", "She is known to be good at negotiating with suppliers.": "眾所周知，她很擅長與供應商談判。", "She is more taller than her assistant.": "她比她的助理高。", "She is packing a computer.": "她正在打包一台電腦。", "She is responsible for training new staff.": "她負責培訓新員工。", "She is taking a call.": "她正在接電話。", "She is the smartest student in class.": "她是班上最聰明的學生。", "She keeps spare batteries in the top drawer of her desk.": "她把備用電池放在辦公桌最上層的抽屜裡。", "She ordered an espresso before the morning meeting.": "她在晨會前點了一杯濃縮咖啡。", "She ordered colorful stationery for the children's art workshop next Saturday.": "她為下週六的兒童藝術工作坊訂了色彩繽紛的文具。", "She packed her luggage carefully the night before the early flight.": "她在搭早班飛機的前一晚仔細打包了行李。", "She placed the check inside an envelope and sealed it carefully.": "她把支票放進信封，並仔細封好。", "She prefers tea to coffee.": "她喜歡茶勝過咖啡。", "She prepared a comprehensive guide covering pricing, delivery, and returns.": "她準備了一份涵蓋定價、配送與退貨的完整指南。", "She prepared carefully for her interview with the regional sales director.": "她為與區域業務總監的面試做了充分準備。", "She responded to the first bid with a counteroffer slightly below the asking price.": "她以略低於開價的還價回應了第一次出價。", "She saved the presentation on her desktop for easy access.": "她把簡報存在桌面，方便取用。", "She speaks English fluently enough to lead international meetings.": "她的英語說得夠流利，能主持國際會議。", "She spoke confidently during the interview.": "她在面試時自信地發言。", "She stayed home because she had a high fever.": "她因為發高燒而留在家裡。", "She studied finance in college and now manages company investments.": "她大學主修財務，現在管理公司投資。", "She submitted a detailed proposal for upgrading the customer service system.": "她提交了一份詳細提案，建議升級客服系統。", "She submitted her application for the marketing position before the deadline yesterday.": "她在昨天的截止期限前提交了行銷職位的申請。", "She suggested postponing the meeting until Friday.": "她建議把會議延到週五。", "She suggested to postpone the meeting until Friday.": "她建議把會議延到週五。", "She travels abroad twice a year for trade shows.": "她一年出國兩次參加商展。", "She wants to study abroad.": "她想出國留學。", "She was in the middle of a meeting when the client called.": "客戶來電時，她正在開會。", "She will advocate for a longer trial period during the meeting.": "她將在會議中主張延長試用期。", "She will bring up the budget issue at the meeting.": "她會在會議上提出預算問題。", "She will look after the new interns.": "她將照顧新來的實習生。", "She will return to work two weeks after surgery.": "她將在手術兩週後返回工作崗位。", "Shipping cost increased sharply after fuel prices rose last month.": "上個月油價上漲後，運費大幅增加。", "Should I book a taxi now?": "我現在應該叫計程車嗎？", "Should we order more packaging supplies?": "我們應該再訂包裝用品嗎？", "Simmer the vegetables in broth for twenty minutes.": "將蔬菜放在高湯中燉煮二十分鐘。", "Single rooms are still available for the conference weekend in November.": "十一月會議週末仍有單人房可供預訂。", "Skilled programmers are in demand.": "熟練的程式設計師需求殷切。", "Small businesses can apply for a grant to hire trainees.": "小型企業可以申請補助金來聘用受訓人員。", "Small firms must cope with rising rent.": "小型企業必須應付不斷上漲的租金。", "Small investors should not take a chance with borrowed money.": "小額投資人不應拿借來的錢冒險。", "Smoking is not allowed anywhere on the premises.": "場地內任何地方都不允許吸菸。", "So far, the new system works well.": "到目前為止，新系統運作良好。", "Soft lighting created a welcoming atmosphere in the product display area.": "柔和的燈光在產品展示區營造出溫馨的氛圍。", "Some clients may be reluctant to sign long contracts.": "有些客戶可能不願簽署長期合約。", "Some delays are inevitable when a typhoon closes the harbor.": "當颱風導致港口關閉時，一些延誤是不可避免的。", "Some expenses are deductible for tax purposes.": "有些支出可申報稅務扣除。", "Some users have difficulty logging in.": "有些使用者登入時遇到困難。", "Sooner or later, the market will recover.": "市場遲早會復甦。", "Sorting waste makes recycling much easier.": "垃圾分類讓回收容易許多。", "Staff are expected to be committed to providing quality service.": "員工應致力於提供優質服務。", "Staff must keep up with changes in technology.": "員工必須跟上技術變化。", "Staff restock the shelves every evening after the store closes.": "員工每天在商店關門後補貨上架。", "Staff should not be worried about the reorganization.": "員工不必擔心組織重整。", "Storage rooms are located in the basement.": "儲藏室位於地下室。", "Store bags in the overhead compartment.": "將包包放在上方置物櫃中。", "Stores will promote the new tea with free tastings this weekend.": "店家本週末將以免費試喝推廣新茶。", "Stretching before exercise helps prevent muscle soreness.": "運動前伸展有助於預防肌肉痠痛。", "Strong leadership helped the team succeed.": "強而有力的領導幫助團隊獲得成功。", "Strong service helped the local brand win repeat orders from hotels.": "優質服務幫助這家本地品牌贏得飯店的回頭訂單。", "Students do research in the library.": "學生在圖書館做研究。", "Submit receipts to request reimbursement.": "提交收據以申請報銷。", "Submit the form no later than Friday.": "請不遲於週五提交表格。", "Supporters gathered at a rally downtown.": "支持者聚集在市中心參加集會。", "Sure, I'll email it this afternoon.": "好的，我下午會用電子郵件寄出。", "Sure, I'll look at it right away.": "好的，我馬上看。", "Taiwanese manufacturers export bicycle parts to markets across Europe and America.": "台灣製造商將自行車零件出口到歐洲和美洲各地市場。", "Take every precaution around heavy machinery.": "在重型機械周圍務必採取一切預防措施。", "Take the express train.": "搭乘特快列車。", "Take this medicine after meals and drink plenty of warm water.": "請在飯後服用此藥，並多喝溫水。", "Taking responsibility for mistakes helps build trust with customers and coworkers.": "為錯誤負責有助於建立與顧客和同事之間的信任。", "Talks reached a deadlock when neither team would move on the budget cap.": "當雙方都不願在預算上限上讓步時，談判陷入僵局。", "Tap the screen twice to enlarge the map on your phone.": "輕點螢幕兩下，放大手機上的地圖。", "Tea, please.": "請給我茶。", "Teardown of the booths will begin immediately after the exhibition closes on Sunday.": "展位拆除將於週日展覽結束後立即開始。", "Technical support is available by phone from nine until six on weekdays.": "技術支援平日上午九點到下午六點可透過電話聯繫。", "Technicians assemble each desk carefully before delivering it to the office.": "技術人員在把桌子送到辦公室前會仔細組裝好每一張。", "Technicians had to rework several units that failed the final inspection.": "技術人員必須重工幾台未通過最終檢驗的產品。", "Technicians tested the lighting on the stage an hour before the opening ceremony.": "技術人員在開幕典禮前一小時測試了舞台燈光。", "Technicians will install the new air conditioner in your office tomorrow afternoon.": "技術人員明天下午將在你的辦公室安裝新冷氣。", "Tenants have an obligation to keep the property in good condition.": "房客有義務保持房產狀況良好。", "Tenants must pay a security deposit equal to one month's rent.": "房客必須繳納相當於一個月租金的押金。", "Tenants received an eviction notice for repeatedly violating the lease.": "房客因一再違反租約而收到了驅逐通知。", "Test the microphone before the video conference begins.": "視訊會議開始前先測試麥克風。", "Testing will continue until the software is stable.": "測試將持續進行，直到軟體穩定為止。", "Thank you for your inquiry about our weekend cooking classes for beginners.": "感謝您詢問我們為初學者開設的週末烹飪課程。", "Thank you for your patience during repairs.": "感謝您在維修期間的耐心等候。", "Thanks to everyone's effort, the launch was a success.": "多虧大家的努力，這次上市很成功。", "Thanks to the new software, reports are finished much faster.": "多虧了新軟體，報告完成的速度快多了。", "That is to say, the offer expires tomorrow.": "也就是說，這項優惠明天到期。", "That works better for everyone.": "那樣對每個人都比較好。", "The IT team upgraded the server to handle more website traffic.": "資訊科技團隊升級了伺服器，以應付更多的網站流量。", "The accountant calculated depreciation for the new equipment.": "會計師計算了新設備的折舊。", "The accounting department does.": "是會計部門負責的。", "The air conditioning will be repaired tomorrow morning.": "冷氣明天上午會修好。", "The airline serves a hot meal on flights longer than three hours.": "航空公司在超過三小時的航班上供應熱餐。", "The ambiguous wording in the clause caused a dispute between the partners.": "條款中含糊的措辭引發了合夥人之間的爭議。", "The analysis shows that sales increased last quarter.": "分析顯示上一季銷售增加了。", "The annual report was released in March.": "年度報告於三月發布。", "The antivirus program quarantined the malware before it could spread.": "防毒程式在惡意軟體擴散前就將其隔離了。", "The apartment has a balcony overlooking the park.": "這間公寓有一個俯瞰公園的陽台。", "The app lets managers track orders and inventory simultaneously.": "這款應用程式讓經理能同時追蹤訂單和庫存。", "The application deadline is next Monday, so submit your documents soon.": "申請截止日是下週一，請盡快提交文件。", "The arbitrator will hear both sides before issuing a binding decision.": "仲裁人將聽取雙方意見後，再作出具約束力的裁決。", "The artist converted a warehouse loft into a studio.": "這位藝術家把倉庫閣樓改造成工作室。", "The assembly line is important for our team.": "這條生產線對我們團隊很重要。", "The assembly line produces 200 units per hour.": "這條生產線每小時生產兩百個單位。", "The assistant emailed a revised itinerary to everyone attending the conference.": "助理已將修訂後的行程表寄給所有與會者。", "The athlete gave the drink a public endorsement.": "這位運動員公開代言推薦了這款飲料。", "The attachment contains the final version of the report.": "附件包含報告的最終版本。", "The audience asked several questions after the talk.": "聽眾在演講後提出了幾個問題。", "The audit must be independent of the sales department.": "稽核必須獨立於業務部門。", "The auditor will point out any errors in the report.": "稽核人員會指出報告中的任何錯誤。", "The average response time dropped to under two hours.": "平均回覆時間已降到兩小時以內。", "The award ceremony will take place in the main auditorium.": "頒獎典禮將在主禮堂舉行。", "The bakery made a healthy profit during the holiday season this year.": "這家烘焙坊今年假期旺季獲利豐厚。", "The bakery on the corner sells fresh bread every morning.": "街角的麵包店每天早上販售新鮮麵包。", "The bank agreed to waive the late fee this month.": "銀行同意免除本月的逾期費用。", "The bank lowered interest rates to encourage more small business loans.": "銀行調降利率以鼓勵更多小型企業貸款。", "The bank ordered an appraisal before approving the loan.": "銀行在核准貸款前要求進行鑑價。", "The billboard near the station promotes our new phone.": "車站附近的看板正在宣傳我們的新手機。", "The board approved the motion to hire two additional engineers.": "董事會通過了增聘兩名工程師的提案。", "The board of directors will make a decision on the proposed merger next Friday.": "董事會將於下週五就擬議的合併案做出決定。", "The board requested that the budget be revised before Friday.": "董事會要求在週五前修訂預算。", "The board will hold a meeting next week.": "董事會下週將召開會議。", "The board will make a decision tomorrow.": "董事會明天將做出決定。", "The bonus will make up for the extra hours.": "獎金將補償額外的工作時數。", "The book which I bought is useful.": "我買的那本書很有用。", "The booth will showcase our latest devices.": "這個攤位將展示我們最新的裝置。", "The bridge was built in 1990.": "這座橋建於1990年。", "The bureau issued new guidelines for farmers.": "該局發布了針對農民的新指引。", "The bus fare to the airport is cheaper than a taxi.": "搭公車去機場的車資比計程車便宜。", "The business continues to be dependent on seasonal tourists.": "這門生意持續仰賴季節性觀光客。", "The buyer negotiated a lower price for bulk orders of office chairs.": "買方為辦公椅的大量訂購協商到較低的價格。", "The buyer's deposit will be held in escrow until the sale is completed.": "買方的訂金將由第三方託管，直到交易完成。", "The campaign raised brand awareness nationwide.": "這項活動提升了全國的品牌知名度。", "The car that he drives is new.": "他開的那輛車是新的。", "The cashier asked whether we needed a paper bag.": "收銀員問我們是否需要紙袋。", "The cashier scanned the barcode to check the price.": "收銀員掃描條碼以確認價格。", "The catering company will deliver lunch for eighty people.": "餐飲公司將為八十人配送午餐。", "The chair decided to adjourn the meeting until the budget figures were ready.": "主席決定休會，等預算數字準備好再繼續。", "The chairperson opened the meeting by reviewing the main goals.": "主席透過檢視主要目標為會議揭開序幕。", "The chef tasted the soup and added a little more salt.": "主廚嚐了湯，又加了一點鹽。", "The chicken soaked in a garlic marinade overnight before the banquet.": "宴會前，雞肉在蒜味醃料中浸泡了一夜。", "The chief executive stepped up to the podium to deliver the keynote address.": "執行長走上講台發表主題演講。", "The city carnival attracts thousands of visitors every summer.": "城市嘉年華每年夏天吸引數千名訪客。", "The city continues to be famous for its night markets.": "這座城市仍以夜市聞名。", "The city council approved the budget on Tuesday.": "市議會於週二核准了預算。", "The city plans to reduce waste sent to the landfill by expanding recycling.": "市政府計畫擴大回收，以減少送往掩埋場的廢棄物。", "The city will enforce the new parking rules from June.": "市政府將從六月起實施新的停車規定。", "The claim is supported by scientific research.": "這項主張有科學研究支持。", "The clinic offers a free flu vaccine to all senior citizens.": "診所為所有年長者提供免費流感疫苗。", "The committee reached a decision after a long discussion.": "委員會在長時間討論後做出了決定。", "The committee will consist of five senior managers.": "該委員會將由五位資深經理組成。", "The committee will evaluate the proposals next week before making a decision.": "委員會下週將評估這些提案，然後再做決定。", "The community center holds yoga classes every Tuesday evening.": "社區中心每週二晚上舉辦瑜珈課程。", "The community center offers classes for seniors.": "社區中心為年長者提供課程。", "The company applied for a patent on its new device.": "公司已為其新裝置申請專利。", "The company continues to look for skilled engineers.": "公司持續尋找具備專業技能的工程師。", "The company contributes to each employee's pension fund monthly.": "公司每月都會提撥款項到每位員工的退休金基金。", "The company denied the allegation in a public statement.": "該公司在公開聲明中否認了這項指控。", "The company entered the Southeast Asian market through a local partner.": "該公司透過當地合作夥伴進入東南亞市場。", "The company faces a lawsuit over the faulty product.": "公司因產品瑕疵面臨訴訟。", "The company follows strict environmental standards.": "公司遵循嚴格的環境標準。", "The company had to call off the product launch.": "公司不得不取消產品發表會。", "The company held a banquet to celebrate its twentieth anniversary.": "公司舉辦宴會慶祝成立二十週年。", "The company is in search of a qualified accountant.": "該公司正在尋找一位合格的會計師。", "The company is legally required to report the incident.": "公司依法必須通報這起事件。", "The company maintained a firm stance on data privacy.": "公司對資料隱私維持堅定的立場。", "The company may be liable for damages if it fails to warn customers about the risk.": "如果公司未警告顧客相關風險，可能須負損害賠償責任。", "The company may be liable for the damage.": "公司可能須對損害負責。", "The company offers a competitive salary plus health insurance and bonuses.": "公司提供具競爭力的薪資，加上健康保險與獎金。", "The company offers a fitness program for employees every Wednesday evening.": "公司每週三晚上為員工提供健身課程。", "The company opened its flagship store in a busy downtown shopping district.": "公司在熱鬧的市中心購物區開設了旗艦店。", "The company plans to acquire new equipment this year.": "公司計畫今年採購新設備。", "The company plans to expand into Asia next year.": "公司計畫明年擴展到亞洲。", "The company plans to expand its operations into Southeast Asia next year.": "公司計畫明年將業務擴展到東南亞。", "The company plans to launch a product in June.": "公司計畫在六月推出一款產品。", "The company planted a tree in memory of its founder.": "公司種了一棵樹，以紀念其創辦人。", "The company prepared a branded tote bag as a giveaway for early registrants.": "公司準備了品牌托特包，作為送給早期報名者的贈品。", "The company reduced its debt by selling an unused warehouse.": "公司透過出售一間閒置倉庫來降低債務。", "The company registered a shorter domain for its online store.": "該公司為其線上商店註冊了一個較短的網域。", "The company serves a diverse range of international clients.": "該公司服務多元的國際客戶。", "The company updated its privacy policy to protect customer information.": "公司更新了隱私政策，以保護客戶資訊。", "The company values diversity in hiring.": "公司重視招募的多元性。", "The company will commit additional funds to staff training.": "公司將投入額外資金用於員工訓練。", "The company will launch a new product next month.": "該公司將在下個月推出新產品。", "The company will replace outdated hardware in the main office.": "公司將更換總部辦公室老舊的硬體設備。", "The compensation package includes health coverage.": "薪酬方案包括健康保障。", "The constitution protects freedom of speech.": "憲法保護言論自由。", "The construction project remains on schedule.": "這項建設專案仍按進度進行。", "The consultant will advise us on how to reduce operating costs.": "顧問將就如何降低營運成本提供建議。", "The container arrived at the port.": "貨櫃已抵達港口。", "The contract limits the supplier's liability for delays.": "合約限制了供應商對延誤應負的責任。", "The contract will be void if either party breaks the terms.": "若任一方違反條款，合約即屬無效。", "The contractor gave us an estimate for repairing the office roof.": "承包商給了我們維修辦公室屋頂的估價。", "The cook tied an apron around her waist before starting.": "廚師在開始工作前將圍裙繫在腰上。", "The copier on the third floor is out of toner again.": "三樓的影印機又沒碳粉了。", "The cost is more or less the same.": "費用大致相同。", "The court found that negligence by the contractor caused the workplace accident.": "法院認定承包商的疏失造成了這起職場事故。", "The court issued an injunction to stop the factory from releasing untreated waste.": "法院發布禁制令，要求工廠停止排放未經處理的廢棄物。", "The courteous agent listened carefully and resolved the billing question within minutes.": "這位有禮貌的客服人員仔細聆聽，並在幾分鐘內解決了帳單問題。", "The coverage includes free repairs for two years.": "保障範圍包括兩年免費維修。", "The customer threatened to sue the company for damages.": "顧客揚言要控告公司求償。", "The deadline is more sooner than expected.": "截止期限比預期更早。", "The delay in shipping resulted in a significant loss of revenue last quarter.": "出貨延遲導致上季營收大幅損失。", "The delayed shipment eventually arrived on Monday morning.": "延遲的貨物終於在星期一早上抵達。", "The delayed shipment finally reached our warehouse early on Monday morning.": "延遲的貨物終於在週一清晨送達我們的倉庫。", "The demonstration convinced retailers to stock the item.": "這場展示說服了零售商進貨該商品。", "The dental clinic near the station accepts appointments on Saturday mornings.": "車站附近的牙科診所接受週六上午的預約。", "The design is in keeping with the brand image.": "這項設計與品牌形象相符。", "The design team worked overtime to meet the deadline for the product launch.": "設計團隊加班趕工，以趕上產品上市的截止日期。", "The desk lamp is important for our team.": "這盞檯燈對我們團隊很重要。", "The development team has made significant progress significant progress on the mobile app this month.": "開發團隊本月在行動應用程式方面取得了重大進展。", "The device passed rigorous safety testing before it reached the market.": "該裝置在上市前通過了嚴格的安全測試。", "The director appears to be pleased with the results.": "主任似乎對結果感到滿意。", "The director asked the team to work collaboratively on the urgent project.": "主任要求團隊通力合作處理這個緊急專案。", "The discount rate is important for our team.": "折扣率對我們團隊很重要。", "The dispute was resolved through arbitration instead of a trial.": "這場糾紛透過仲裁而非審判獲得解決。", "The doctor advised him to avoid coffee and take regular breaks.": "醫生建議他避免喝咖啡，並定期休息。", "The doctor will diagnose the problem after reviewing the test results.": "醫生在檢視檢查結果後會診斷問題。", "The document contains detailed information about pricing.": "文件包含有關定價的詳細資訊。", "The documents has been signed by the manager.": "這些文件已由經理簽署。", "The duplex near the station has a small garden and two parking spaces.": "車站附近的那棟雙併住宅有一個小花園和兩個停車位。", "The durability of the fabric was tested under harsh conditions.": "這種布料的耐用性在嚴苛條件下進行了測試。", "The elevator is out of service until Friday.": "電梯停用至星期五。", "The email was sent by mistake.": "這封電子郵件是誤寄的。", "The emcee introduced each speaker with a short biography.": "主持人以簡短的個人簡介介紹每位講者。", "The employee who joined last month is very efficient.": "上個月加入的那位員工非常有效率。", "The employees is in the conference room.": "員工們在會議室裡。", "The entire office will be closed during the holiday.": "整間辦公室在假期期間將關閉。", "The environmental agency published new air-quality data.": "環保機關公布了新的空氣品質數據。", "The equipment was returned in excellent condition.": "設備歸還時狀況極佳。", "The evaluation covers teamwork and accuracy.": "評量涵蓋團隊合作與準確性。", "The event generated positive publicity.": "這場活動帶來了正面的宣傳效果。", "The excursion includes a guided city tour.": "這趟短程旅行包含有導遊帶領的城市觀光。", "The executive sued the magazine for defamation over false allegations.": "這位高階主管因不實指控，以誹謗為由控告該雜誌。", "The experiment showed that the coating resisted heat well.": "實驗顯示，這種塗層的耐熱效果很好。", "The facilitator kept the workshop focused and on schedule.": "帶領人讓工作坊保持專注並按進度進行。", "The factory aims to reduce carbon emissions by 2030.": "工廠目標在 2030 年前減少碳排放。", "The factory announced a layoff affecting eighty workers.": "工廠宣布裁員，影響八十名工人。", "The factory increased output to meet demand.": "工廠提高了產量以滿足需求。", "The factory operates in compliance with safety regulations.": "工廠的運作符合安全法規。", "The factory outlet offers last year's models at lower prices.": "工廠直營店以較低價格販售去年的型號。", "The factory produces more goods than last year.": "工廠生產的商品比去年多。", "The factory produces parts that are used in electric vehicles.": "工廠生產用於電動車的零件。", "The factory reduced carbon emission by using cleaner fuel.": "工廠使用較乾淨的燃料，減少了碳排放。", "The ferry departs from the main pier.": "渡輪從主要碼頭出發。", "The filter sends unwanted spam to a separate folder.": "過濾器會把不想要的垃圾郵件送到另一個資料夾。", "The final decision will be announced on Friday.": "最終決定將於週五公布。", "The final price will depend on the quantity ordered.": "最終價格將取決於訂購數量。", "The final report is in agreement with the audit findings.": "最終報告與稽核結果一致。", "The finance director did.": "財務總監做了。", "The firewall blocks unauthorized access to the company network.": "防火牆會阻擋未經授權存取公司網路。", "The firm aims to use only sustainable materials by 2030.": "該公司目標在 2030 年前只使用永續材料。", "The firm continues to be engaged in international trade.": "公司持續從事國際貿易。", "The firm keeps cash reserves to maintain liquidity during slow seasons.": "該公司保留現金準備，以在淡季維持流動性。", "The firm lowered prices in response to customer complaints.": "公司因應顧客的投訴調降了價格。", "The firm plans to establish a branch office in Osaka.": "公司計畫在大阪設立分公司。", "The firm proved to be successful in entering the Japanese market.": "事實證明，該公司成功進入了日本市場。", "The firm raised capital for expansion.": "公司募集了擴張所需的資金。", "The firm will import coffee beans directly from farms in Vietnam.": "該公司將直接從越南農場進口咖啡豆。", "The firm will undertake a full review of its supply contracts this spring.": "該公司今年春天將全面檢視其供應合約。", "The fiscal year ends in December.": "會計年度在十二月結束。", "The flight was delayed due to heavy rain.": "航班因大雨而延誤。", "The flood closed several roads along the coast.": "洪水封閉了沿海多條道路。", "The floor plan shows two bedrooms and a large kitchen.": "平面圖顯示有兩間臥室和一間大廚房。", "The footwear section is on the second floor.": "鞋類區在二樓。", "The former manager now works for a consulting firm.": "前任經理現在在一家顧問公司工作。", "The former treasurer was charged with embezzlement after funds went missing.": "前財務主管在資金下落不明後，被控侵占公款。", "The formula was adjusted to reduce sugar content.": "配方經過調整，以降低含糖量。", "The founders sold a small share of equity to fund expansion.": "創辦人出售了一小部分股權，以籌措擴張資金。", "The fragile prototypes were packed in a wooden crate for transport to the venue.": "易碎的原型品裝在木箱中運送到會場。", "The goods will arrive by Monday at the latest.": "貨物最遲將於週一抵達。", "The government must take action on pollution.": "政府必須針對污染採取行動。", "The governor visited the flood-affected area.": "州長視察了受洪災影響的地區。", "The grilled salmon entree comes with seasonal vegetables.": "烤鮭魚主餐附當季蔬菜。", "The ground floor is reserved for commercial use.": "一樓保留作商業用途。", "The guest speaker opened the conference with a short talk.": "客座講者以一場簡短演講為會議揭開序幕。", "The guided tour includes lunch and visits to three historic temples.": "導覽行程包括午餐，以及參觀三座歷史悠久的寺廟。", "The historic building is made of red brick.": "這棟歷史建築以紅磚建成。", "The hotel adds a small charge for parking near the entrance.": "飯店對入口附近的停車收取小額費用。", "The hotel agreed to extend our stay by two nights.": "飯店同意讓我們多住兩晚。", "The hotel ballroom is a perfect venue for our annual conference.": "飯店宴會廳是我們舉辦年度會議的理想場地。", "The hotel ballroom is a popular wedding venue.": "飯店宴會廳是熱門的婚禮場地。", "The hotel continues to be known for its excellent service.": "這家飯店一直以優質服務聞名。", "The hotel is near the station; furthermore, it offers free airport shuttles.": "這家飯店靠近車站；此外，還提供免費機場接駁。", "The hotel manager listened carefully to the guest's complaint about noisy neighbors.": "飯店經理仔細聆聽了客人關於鄰居吵鬧的投訴。", "The hotel offers a complimentary breakfast for guests staying two nights or more.": "飯店為住宿兩晚以上的客人提供免費早餐。", "The hotel offers free internet access in every guest room and lobby.": "飯店在每間客房和大廳都提供免費網路。", "The hotel provides free wireless internet in every guest room upstairs.": "飯店樓上每間客房都提供免費無線網路。", "The hotel serves brunch on Sundays from nine until two.": "這家飯店週日上午九點到下午兩點供應早午餐。", "The house includes a garage for two cars.": "這間房子附有可停兩輛車的車庫。", "The ideal candidate should be familiar with inventory management software.": "理想候選人應熟悉庫存管理軟體。", "The information in these reports is confidential.": "這些報告中的資訊是機密的。", "The information is useful for the meeting.": "這些資訊對會議很有用。", "The information that you gave me were useful.": "你給我的資訊很有用。", "The instructions are easy to follow.": "這些說明很容易照著做。", "The intern assisted with market research.": "實習生協助市場調查。", "The investment should yield steady returns.": "這項投資應該能帶來穩定的報酬。", "The invoice is now thirty days overdue.": "這張發票現在已逾期三十天。", "The invoice must be paid within 30 days of receipt.": "發票必須在收到後 30 天內付款。", "The janitor unlocks the building at six every morning.": "管理員每天早上六點打開大樓的門鎖。", "The judge decided to acquit the defendant because the evidence was insufficient.": "法官因證據不足，決定宣判被告無罪。", "The judge set bail at fifty thousand dollars.": "法官將保釋金定為五萬美元。", "The jury reached a verdict after deliberating for three hours.": "陪審團討論三小時後做出了裁決。", "The kitchen was renovated with new appliances last year.": "廚房去年換裝了新家電並重新裝修。", "The landlord replaced the flooring before new tenants moved in.": "房東在新房客入住前更換了地板。", "The laptop battery lasts eight hours.": "這台筆電的電池可使用八小時。", "The largest payable this month is rent for the warehouse.": "本月最大的應付款項是倉庫租金。", "The latest upgrade adds support for larger files.": "最新升級新增了對較大檔案的支援。", "The latest version of the app fixes several bugs.": "這個 App 的最新版本修復了幾個錯誤。", "The law provides protection for consumers.": "法律為消費者提供保障。", "The lawyer presented new evidence during the hearing.": "律師在聽證會上提出了新的證據。", "The lease runs for three years from January.": "這份租約自一月起為期三年。", "The lecture was so boring that several students fell asleep.": "這堂講座太無聊了，好幾名學生都睡著了。", "The listing states the square footage of each room.": "這則刊登資訊列出了每個房間的面積。", "The locking mechanism prevents accidental opening.": "鎖定裝置可防止意外開啟。", "The logo is a registered trademark of the company.": "這個標誌是公司註冊的商標。", "The lunch portion is smaller than the dinner serving.": "午餐份量比晚餐份量小。", "The machine must be capable of printing 100 pages per minute.": "這台機器必須能夠每分鐘列印一百頁。", "The manager asked us to complete the survey by Monday.": "經理請我們在週一前完成這份問卷。", "The manager gave her approval yesterday.": "經理昨天給了她核准。", "The manager insisted that he goes to the conference.": "經理堅持他要去參加會議。", "The manager is off duty today.": "經理今天休假不在崗位上。", "The manager must be responsible for the final decision.": "經理必須對最終決定負責。", "The manager promised to resolve the billing issue by the end of today.": "經理承諾在今天結束前解決帳單問題。", "The manager sends a weekly report to the team.": "經理每週寄一份報告給團隊。", "The manager sent a written apology after the delivery arrived two days late.": "貨物晚到兩天後，經理寄出了書面道歉。", "The manager suggested that the deadline be extended.": "經理建議延長截止日期。", "The manager was pleased with the team's progress this quarter.": "經理對團隊本季的進展感到滿意。", "The manager which called you is in a meeting.": "打電話給你的那位經理正在開會。", "The manager will allocate more staff to the customer service desk.": "經理將調派更多人員到客服櫃檯。", "The manager will be available for questions after lunch.": "經理將在午餐後回答問題。", "The manual provides step-by-step guidance.": "手冊提供了逐步指導。", "The marathon secured sponsorship from two local banks.": "這場馬拉松獲得了兩家當地銀行的贊助。", "The markdown on last season's shoes is thirty percent.": "上一季鞋款降價百分之三十。", "The marker ran out of ink during the planning session.": "規劃會議期間，記號筆沒墨水了。", "The marketing department launched a new campaign for small business owners.": "行銷部門推出了一項針對小型企業主的新活動。", "The marketing team hosted a webinar to introduce the new software to potential clients.": "行銷團隊舉辦了一場網路研討會，向潛在客戶介紹新軟體。", "The mayor announced plans for a new public library.": "市長宣布興建新公共圖書館的計畫。", "The mediator helped both parties find a way past the impasse.": "調解人幫助雙方找到了突破僵局的方法。", "The meeting agenda includes budget approval and hiring plans for spring.": "會議議程包括預算核准和春季招募計畫。", "The meeting is about to start in ten minutes.": "會議即將在十分鐘後開始。", "The meeting starts in Monday morning.": "會議在星期一早上開始。", "The meeting was postponed because of the storm.": "會議因暴風雨延期。", "The meeting was postponed because several members were absent.": "會議因好幾位成員缺席而延期。", "The meeting was postponed because the manager was ill.": "會議因經理生病而延期。", "The meeting will last two hours at most.": "會議最多持續兩小時。", "The memo outlines the new policy.": "這份備忘錄概述了新政策。", "The merger brought substantial savings in shipping and warehousing costs.": "這次合併在運輸與倉儲成本上帶來了可觀的節省。", "The minister announced a plan to improve public transport.": "部長宣布了一項改善大眾運輸的計畫。", "The model's popularity grew after the review.": "評論刊出後，該型號的人氣上升了。", "The morning briefing covered yesterday's sales results and today's priorities.": "晨會簡報涵蓋了昨天的銷售成果與今天的優先事項。", "The morning flight to Tokyo arrives before lunch, which is convenient.": "早上飛往東京的航班在午餐前抵達，很方便。", "The municipality is responsible for collecting household waste.": "市政當局負責收集家戶垃圾。", "The museum now sells digital tickets through its mobile app and website.": "博物館現在透過手機 App 與網站販售電子票。", "The museum received a generous donation to fund its new exhibition wing.": "博物館收到一筆慷慨捐款，用於興建新的展覽翼樓。", "The national census is conducted every ten years to count the population.": "人口普查每十年舉行一次，以統計人口數量。", "The national park attracts millions of visitors each year.": "這座國家公園每年吸引數百萬名遊客。", "The national pavilion attracted thousands of visitors during the first weekend of the fair.": "國家館在展覽的第一個週末吸引了數千名遊客。", "The negotiation over delivery dates lasted two hours before both sides agreed.": "交貨日期的協商持續兩小時，雙方才達成協議。", "The new accounting software automatically generates invoices at month end.": "新的會計軟體會在月底自動產生發票。", "The new design seems to be similar to the previous one.": "新設計似乎與前一個相似。", "The new design should appeal to young professionals.": "新設計應該能吸引年輕專業人士。", "The new design uses fewer parts and is easier to repair.": "新設計使用較少零件，也更容易維修。", "The new factory created hundreds of jobs for residents of the nearby town.": "新工廠為附近城鎮居民創造了數百個工作機會。", "The new hospital opened last month beside the city's largest train station.": "新醫院上個月在該市最大的火車站旁開幕。", "The new law requires businesses to report emissions.": "新法律要求企業申報排放量。", "The new layout places the registration counters closer to the main entrance.": "新布局將報到櫃檯設置得更靠近主入口。", "The new library will serve residents of the district.": "新圖書館將服務該區居民。", "The new logo appears on every shopping bag.": "新標誌出現在每個購物袋上。", "The new manager is known for her practical approach to solving problems.": "新經理以務實解決問題的方法聞名。", "The new manager is now in control of daily operations.": "新經理現在負責日常營運。", "The new method reduces production time by twenty percent.": "新方法將生產時間縮短了百分之二十。", "The new model is superior in terms of battery life.": "新機型在電池續航力方面更勝一籌。", "The new model should meet expectations.": "新型號應該能符合期待。", "The new office needs broadband service that can handle video calls without interruption.": "新辦公室需要能支援視訊通話不中斷的寬頻服務。", "The new policy applies to all employees.": "新政策適用於所有員工。", "The new policy will affect all departments.": "新政策將影響所有部門。", "The new policy will benefit employees who work from home.": "新政策將惠及居家辦公的員工。", "The new policy will take effect at the beginning of next month.": "新政策將於下個月初生效。", "The new printer is on the second floor.": "新印表機在二樓。", "The new processor makes the laptop noticeably faster when editing large spreadsheets.": "新處理器讓筆電在編輯大型試算表時明顯更快。", "The new schedule offers flexibility for remote participants.": "新行程為遠端參加者提供了彈性。", "The new system can reduce processing time.": "新系統可以縮短處理時間。", "The new system is more efficient and uses less energy.": "新系統更有效率，耗能也更少。", "The new system is more efficient than the old one.": "新系統比舊系統更有效率。", "The new system will enable staff to work from home.": "新系統將讓員工可以在家工作。", "The new terminal offers faster check-in counters for international travelers.": "新航廈為國際旅客提供更快速的報到櫃檯。", "The newest feature lets users track expenses directly from their phones.": "最新功能讓使用者可以直接從手機追蹤支出。", "The nurse will explain how to take the medication.": "護理師將說明如何服用藥物。", "The office building has twenty-four-hour security.": "這棟辦公大樓有二十四小時保全。", "The office closed early because of the typhoon.": "辦公室因颱風提早關閉。", "The office is cleaned every day.": "辦公室每天都會打掃。", "The office is located near the station.": "辦公室位於車站附近。", "The office supply order includes pens, notebooks, and sticky notes.": "辦公用品訂單包括原子筆、筆記本和便利貼。", "The office will keep a record of all payments.": "辦公室會保存所有付款紀錄。", "The office will remain closed during the national holiday.": "辦公室在國定假日期間將維持關閉。", "The old equipment is in need of repair.": "舊設備需要維修。", "The one beside the reception desk.": "接待櫃檯旁邊的那一個。", "The one near the station.": "車站附近的那一個。", "The opening ceremony begins at ten in the morning.": "開幕典禮在上午十點開始。", "The operation runs twenty-four hours daily.": "這項作業全天二十四小時運作。", "The overnight journey gave the sales team time to review reports.": "這趟夜間旅程讓業務團隊有時間檢視報告。", "The pamphlet explains the tour schedule in detail.": "這本小冊子詳細說明了行程安排。", "The park was created to preserve local wildlife.": "這座公園的設立是為了保護當地野生動物。", "The parking lot behind the building holds fifty cars.": "大樓後方的停車場可停五十輛車。", "The payment clause states that invoices are due in thirty days.": "付款條款規定發票須在三十天內到期付款。", "The pharmacy across the street stays open until ten every night.": "街對面的藥局每天晚上營業到十點。", "The plaintiff claimed that the product caused financial loss.": "原告主張該產品造成了財務損失。", "The plan offers significant cost savings.": "這項計畫可大幅節省成本。", "The plane reached cruising altitude.": "飛機達到了巡航高度。", "The plant increased production capacity.": "工廠提高了產能。", "The policy is clear with respect to overtime pay.": "關於加班費的政策很明確。", "The popular size is currently out of stock.": "熱門尺寸目前缺貨。", "The presentation was shorter than expected.": "簡報比預期短。", "The presentation was so boring that several attendees fell asleep.": "簡報無聊到好幾位與會者都睡著了。", "The president threatened to veto the proposed budget.": "總統威脅要否決所提出的預算。", "The price depends on the quantity ordered.": "價格取決於訂購數量。", "The price includes tax and shipping.": "價格包含稅金和運費。", "The price list is out of date.": "價目表已經過期了。", "The pricing team must take into account rising material costs when setting next year's prices.": "設定明年價格時，定價團隊必須考量不斷上漲的材料成本。", "The principal reason for the delay was traffic.": "延遲的主要原因是交通問題。", "The problem requires immediate attention from the IT team.": "這個問題需要資訊團隊立即處理。", "The procurement team negotiated lower prices for recycled cardboard boxes.": "採購團隊為再生紙箱議得較低的價格。", "The product must meet requirements for safety.": "產品必須符合安全要求。", "The product received safety certification last year.": "該產品去年取得了安全認證。", "The product targets a younger demographic.": "這款產品以較年輕的族群為目標客群。", "The product was launch last month.": "產品上個月推出了。", "The program provides welfare support to low-income families.": "該計畫為低收入家庭提供福利支援。", "The program supports employees' mental health and well-being.": "該計畫支持員工的心理健康與福祉。", "The project continues to make progress.": "專案持續取得進展。", "The project is in danger of missing its deadline.": "這個專案有無法如期完成的風險。", "The projector displays slides on the wall.": "投影機把投影片投射在牆上。", "The promotion generated strong online traffic.": "這次促銷帶來了強勁的線上流量。", "The property includes a garden and a small garage.": "該房產包括一座花園和一間小車庫。", "The proposal, having been reviewed by legal, was approved.": "這份提案經法務審查後，已獲得核准。", "The quality of the products has improved this year.": "產品品質今年有所提升。", "The receptionist will sign in all visitors at the front desk.": "櫃檯接待人員會為所有訪客辦理簽到。", "The regional team exceeded its sales quota for the third month in a row.": "區域團隊連續第三個月超額達成銷售配額。", "The renovation will take approximately three weeks to complete.": "裝修工程大約需要三週才能完成。", "The report explains the plan in detail.": "報告詳細說明了這項計畫。", "The report has been submitted to the director.": "報告已提交給主管。", "The report must be submitted by Friday.": "報告必須在週五前提交。", "The report that you requested is ready.": "您要求的報告已經準備好了。", "The report was carefully reviewed by two independent experts.": "這份報告由兩位獨立專家仔細審查過。", "The report was written by the team.": "報告是由團隊撰寫的。", "The reservation system crashed during the holiday sale, frustrating many travelers.": "訂房系統在假日促銷期間當機，讓許多旅客感到沮喪。", "The restaurant applied for a permit to serve food outdoors.": "這家餐廳申請了戶外供餐許可證。", "The restaurant is known for friendly service and fresh local seafood dishes.": "這家餐廳以親切的服務和新鮮的當地海鮮料理聞名。", "The restaurant near the hotel serves fresh seafood.": "飯店附近的餐廳供應新鮮海鮮。", "The results appear to be consistent with earlier findings.": "結果似乎與先前的發現一致。", "The results were better than we had expected.": "結果比我們預期的還好。", "The retailer plans to expand its online store next year.": "這家零售商計畫明年擴大線上商店。", "The role offers clear advancement opportunities.": "這個職位提供明確的晉升機會。", "The room is set up for a meeting.": "房間已布置好開會了。", "The sales forecast looks optimistic.": "銷售預測看起來很樂觀。", "The sales team gave a live demo of the new app at their booth.": "業務團隊在攤位現場示範了這款新 App。", "The sales team held a morning huddle to set daily goals.": "業務團隊開了晨間短會，訂定當日目標。", "The sales team searched the database for customers who bought printers last year.": "業務團隊搜尋資料庫，找去年購買印表機的客戶。", "The sales team worked overtime to achieve its quarterly target.": "業務團隊加班以達成季度目標。", "The salesperson will demonstrate how the new software works.": "業務員將示範新軟體的運作方式。", "The schedule was changed at the request of the client.": "行程應客戶要求而變更。", "The school nurse keeps an action plan for students with asthma.": "學校護理師為患有氣喘的學生備有行動計畫。", "The search function helps users find products quickly.": "搜尋功能有助於使用者快速找到產品。", "The seminar was organized in cooperation with a local university.": "這場研討會是與當地一所大學合作舉辦的。", "The seminar will focus on customer retention.": "這場研討會將聚焦於顧客留存。", "The shipment arrived at last.": "貨物終於抵達了。", "The shop keeps extra stock before the busy holiday shopping season.": "這家店在繁忙的假日購物季前會備有額外庫存。", "The shop will repair your laptop and return it within three days.": "這家店會維修您的筆電，並在三天內交還。", "The signatory must print his name below the signature.": "簽署人必須在簽名下方正楷書寫姓名。", "The small bakery achieved remarkable growth within its first year online.": "這家小麵包店上線第一年就取得了顯著成長。", "The small cafe near our office only accepts cash on weekends.": "我們辦公室附近那家小咖啡廳週末只收現金。", "The software is designed to be compatible with most operating systems.": "這套軟體設計為與大多數作業系統相容。", "The software update will improve efficiency and reduce loading time.": "軟體更新將提升效率並縮短載入時間。", "The sole heir inherited the family business.": "唯一的繼承人繼承了家族企業。", "The soup tasted bland without salt or herbs.": "這湯沒加鹽或香草，味道很淡。", "The sponsor logos were printed on the backdrop behind the speakers' table.": "贊助商標誌印在講者桌後方的背板上。", "The sports facility includes a pool and a gym.": "體育設施包括游泳池和健身房。", "The spring campaign encouraged members to book rooms through the app.": "春季活動鼓勵會員透過 App 訂房。", "The startup bought used furniture to save money during its first year.": "這家新創公司第一年買二手家具來省錢。", "The store began to make a profit last year.": "這家店去年開始獲利。", "The store carries a wide assortment of office supplies.": "這家商店販售各式各樣的辦公用品。", "The store may run out of the popular model soon.": "這家店熱門型號可能很快就會缺貨。", "The store's location near the station attracts many customers.": "這家店位於車站附近，吸引了許多顧客。", "The strongest candidate answered every technical question with calm confidence.": "表現最出色的應徵者以沉著自信的態度回答了每個技術問題。", "The subscription includes monthly deliveries.": "訂閱方案包括每月配送。", "The subway is faster during rush hour.": "尖峰時段搭捷運比較快。", "The summer festival features local food and live music.": "夏季節慶有當地美食與現場音樂表演。", "The supervisor will assign each task to a different team member.": "主管會把每項任務指派給不同的團隊成員。", "The supplier made a concession on payment terms to keep the contract.": "供應商在付款條件上做出讓步，以保住合約。", "The supplier promised to fulfill the order within a week.": "供應商承諾在一週內完成這筆訂單。", "The survey was conducted for the purpose of improving service.": "這項調查是為了改善服務而進行的。", "The system may crash if too many users log in at once.": "如果太多使用者同時登入，系統可能會當機。", "The tax rules are too complex for most small businesses.": "稅務規定對大多數小型企業來說太複雜了。", "The team continues to be dedicated to improving customer satisfaction.": "團隊持續致力於提升客戶滿意度。", "The team finished the report ahead of schedule.": "團隊提前完成了報告。", "The team had difficulty finding a suitable venue.": "團隊很難找到合適的場地。", "The team must be ready for the product launch.": "團隊必須為產品上市做好準備。", "The team needs to come up with a new marketing plan.": "團隊需要想出一套新的行銷計畫。", "The team set a benchmark for response time before testing.": "團隊在測試前設定了回應時間的基準。", "The team took corrective action after finding defects in the first batch.": "團隊在第一批產品中發現缺陷後，採取了矯正措施。", "The team will carry out a market survey next month.": "團隊下個月將進行市場調查。", "The team worked hard to reach a goal.": "團隊努力工作以達成目標。", "The team worked overtime to meet a deadline.": "團隊加班以趕上截止日期。", "The teams met to resolve the scheduling conflict.": "兩個團隊開會解決行程衝突。", "The tech giant will acqui-hire the small design studio.": "這家科技巨頭將以收購聘用的方式招攬這家小型設計工作室的團隊。", "The technician replaced the motherboard in the desktop computer.": "技術人員更換了桌上型電腦的主機板。", "The technician will attempt to repair the printer this afternoon.": "技師今天下午會嘗試修理印表機。", "The tenant decided to renew a contract.": "房客決定續約。", "The tenant reported a broken window to the landlord.": "房客向房東通報窗戶破損。", "The touchscreen responds quickly to every tap.": "觸控螢幕對每一次點按都反應迅速。", "The train to the airport leaves every fifteen minutes.": "前往機場的火車每十五分鐘一班。", "The training manual provides detailed instructions for new staff.": "培訓手冊為新進員工提供了詳細說明。", "The training program consists of three online modules and one workshop.": "培訓計畫由三個線上模組和一場工作坊組成。", "The training session will cover new safety rules for warehouse staff.": "培訓課程將涵蓋倉庫人員的新安全規定。", "The two airlines formed an alliance to share routes.": "這兩家航空公司結成聯盟，共享航線。", "The two firms settled their dispute without going to court.": "這兩家公司在未訴諸法院的情況下解決了糾紛。", "The two sides hope to work out an agreement.": "雙方希望能達成協議。", "The two sides reached a settlement before the trial began.": "雙方在審判開始前達成了和解。", "The upgrade improved the efficiency of the production line.": "這次升級提升了生產線的效率。", "The vessel will arrive at the port on Thursday morning.": "船隻將於週四上午抵達港口。", "The virtual meeting will begin at 10 a.m. Taipei time.": "線上會議將於台北時間上午十點開始。", "The voyage across the Pacific took ten days.": "橫渡太平洋的航程花了十天。", "The waiter handed us a menu as soon as we sat down.": "我們一坐下，服務生就遞上菜單。", "The warehouse has adequate space for the incoming shipment.": "倉庫有足夠空間容納即將送達的貨物。", "The wholesale price applies only to orders above five hundred units.": "批發價僅適用於五百件以上的訂單。", "The winner of the design contest received a cash prize and a trophy.": "設計競賽的優勝者獲得了現金獎金和一座獎盃。", "The winter sale starts next Monday.": "冬季特賣將於下週一開始。", "The woman who works here is kind.": "在這裡工作的那位女士很親切。", "The worker reported a minor injury to his supervisor.": "該名工人向主管通報了一起輕傷。", "Their hypothesis was supported by the test results.": "他們的假設獲得測試結果支持。", "There isn't much time left to finish the report today.": "今天剩下完成報告的時間不多了。", "There was a lively debate about whether to expand into overseas markets.": "對於是否拓展海外市場，現場展開了熱烈辯論。", "There was a short line at the checkout this morning.": "今天早上結帳櫃檯前排了一小段隊伍。", "They are inside an airport.": "他們在機場裡面。", "They have worked here since three years.": "他們在這裡工作三年了。", "They insist on written confirmation before shipping the goods.": "他們堅持在出貨前要有書面確認。", "They plan to launch next month.": "他們計畫下個月推出。", "They plan to launch the updated software before the annual exhibition.": "他們計畫在年度展覽前推出更新版軟體。", "They plan to set up a branch in Kaohsiung.": "他們計畫在高雄設立分公司。", "They took out a mortgage to buy their first home.": "他們貸款買了人生第一間房子。", "They traveled to London last year.": "他們去年去了倫敦旅行。", "They was late for the interview.": "他們面試遲到了。", "They work in the marketing department.": "他們在行銷部門工作。", "This bag is heavier than that one.": "這個包比那個重。", "This book is worth reading.": "這本書值得一讀。", "This court has jurisdiction over cases in the district.": "本法院對該地區的案件具有管轄權。", "This is the best movie I have seen.": "這是我看過最好的電影。", "This is the hotel where we stayed.": "這是我們住過的飯店。", "This item is available in three colors.": "這款商品有三種顏色可選。", "This laptop is newer than mine.": "這台筆記型電腦比我的新。", "This lightweight material keeps jackets warm without adding much extra weight.": "這種輕量材料能讓外套保暖，又不會增加太多重量。", "This machine prints labels much faster than the older model did.": "這台機器列印標籤比舊型號快得多。", "This office is more bigger than the old one.": "這間辦公室比舊的大。", "This portable device measures air quality in offices within a few seconds.": "這台可攜式裝置能在幾秒內測量辦公室的空氣品質。", "This printer is compatible with all of our office computers.": "這台印表機與我們所有辦公室電腦相容。", "This product passed safety tests and will ship next month.": "這款產品通過了安全測試，將於下個月出貨。", "This quarter we will focus on improving customer retention.": "本季我們將專注於提升客戶留存率。", "This report is longer than the previous one.": "這份報告比上一份長。", "This restaurant is known for its traditional Thai cuisine.": "這家餐廳以其傳統泰國料理聞名。", "This room seems to be suitable for small meetings.": "這個房間似乎適合小型會議。", "This scenic route passes through mountains, lakes, and small quiet villages.": "這條風景路線經過山區、湖泊與寧靜的小村莊。", "This software is compatible with older operating systems.": "這款軟體與較舊的作業系統相容。", "This soup has a rich flavor with fresh herbs.": "這碗湯加了新鮮香草，風味濃郁。", "This sturdy crate can hold heavy machine parts.": "這個堅固的木箱可以裝載沉重的機器零件。", "This washing machine comes with a five-year guarantee on its motor.": "這台洗衣機的馬達享有五年保固。", "This year's budget appears to be different from last year's.": "今年的預算似乎和去年不同。", "This year's conference will be a hybrid event with both in-person and online sessions.": "今年的會議將採混合形式，包含實體與線上場次。", "This year's festival lineup includes several popular local bands.": "今年音樂節的演出陣容包括好幾組受歡迎的本地樂團。", "Through the online portal.": "透過線上入口網站。", "Tickets are available at a discount online.": "門票可在線上以折扣價購買。", "Tickets are available at the box office.": "票券可在售票處購買。", "Tickets are sold online.": "門票在線上販售。", "Tickets for the charity gala sold out within a week.": "慈善晚宴的門票在一週內就售完了。", "Timely delivery is crucial to maintaining client trust.": "準時交貨對維持客戶信任至關重要。", "To begin with, let us review last month's sales.": "首先，讓我們檢視上個月的銷售情況。", "To sum up, revenue grew in every region.": "總而言之，每個地區的營收都有成長。", "Today is hotter than yesterday.": "今天比昨天熱。", "Today's consumer compares reviews carefully before buying expensive home appliances online.": "現今的消費者在線上購買昂貴家電前，會仔細比較評論。", "Traffic on the highway is moving slowly.": "高速公路上的車流移動緩慢。", "Training pays off in the long run.": "培訓從長遠來看是值得的。", "Travel insurance covers medical expenses if you become ill abroad unexpectedly.": "如果你在國外意外生病，旅遊保險會涵蓋醫療費用。", "Travelers can print boarding passes at the kiosk beside the check-in counter.": "旅客可以在報到櫃檯旁的自助機台列印登機證。", "Travelers should be prepared for possible delays.": "旅客應為可能的延誤做好準備。", "Travelers should contact the embassy if they lose their passport abroad.": "旅客若在國外遺失護照，應聯絡大使館。", "Treat every caller with courtesy.": "以禮貌的態度對待每一位來電者。", "Turn on the fan to cool the meeting room.": "打開電扇讓會議室涼快一點。", "Two cities, namely Taipei and Taichung, were selected.": "台北和台中這兩個城市獲選。", "Two members happened to be absent from the meeting.": "有兩位成員恰好缺席了會議。", "Two people are checking flight information.": "兩個人正在查看航班資訊。", "Two travelers are looking at a departure board in an airport terminal.": "兩名旅客正在機場航廈看著出發資訊看板。", "Two years.": "兩年。", "Under no circumstance should passwords be shared with others.": "在任何情況下都不應與他人分享密碼。", "Units that exceed the temperature threshold are automatically rejected.": "超過溫度上限的產品會被自動淘汰。", "Up to now, we have received no complaints.": "到目前為止，我們尚未收到任何投訴。", "Update the spreadsheet with today's figures.": "用今天的數字更新試算表。", "Update your browser before opening the company's new expense reporting portal.": "開啟公司新的費用申報入口網站前，請先更新瀏覽器。", "Use a highlighter to mark the clauses that need legal review.": "用螢光筆標記需要法務審查的條款。", "Use the laminator to protect the safety signs from moisture.": "使用護貝機保護安全標誌免受潮氣影響。", "Use the stairwell if the elevator is not working.": "電梯不能用時請走樓梯間。", "Use this voucher for a free coffee at any branch.": "使用這張兌換券，可在任何分店免費換一杯咖啡。", "Users noticed a clear improvement in loading speed.": "使用者注意到載入速度有明顯改善。", "Using the logo without permission could lead to a trademark infringement claim.": "未經許可使用標誌可能導致商標侵權索賠。", "Utilities are billed separately at the end of each month.": "水電等公用事業費用在每月月底另外計費。", "Vendors often haggle over bulk discounts during contract talks.": "供應商在合約談判時常會為大量折扣討價還價。", "Visitors must check out before noon.": "訪客必須在中午前退房。", "Visitors must show identification at the security desk near the main entrance.": "訪客必須在主入口附近的警衛櫃檯出示身分證件。", "Visitors picked up a brochure describing the hotel's conference room packages.": "訪客拿了一份介紹飯店會議室方案的小冊子。", "Visitors should use the entrance on the east side.": "訪客應使用東側的入口。", "Visitors with a green wristband may re-enter the exhibition hall throughout the day.": "戴綠色手環的訪客全天可再次進入展覽廳。", "Volunteers will hand out brochures at the entrance.": "志工將在入口處發放宣傳冊。", "Voter turnout rose in this year's local election.": "今年地方選舉的投票率上升了。", "Wait on platform three for the express train to the airport.": "在三號月台等候前往機場的直達列車。", "We accept payment by credit card, bank transfer, or mobile app.": "我們接受信用卡、銀行轉帳或行動 App 付款。", "We analyzed consumer behavior before setting prices.": "我們在定價前分析了消費者行為。", "We anticipate strong demand during the holiday season.": "我們預期假期旺季需求強勁。", "We apologize for the inconvenient delay.": "我們為造成不便的延誤致歉。", "We are confident that sales will improve next quarter.": "我們有信心下一季銷售會改善。", "We back up customer data every night to prevent losses.": "我們每晚備份客戶資料，以防止遺失。", "We bake fresh bread in the cafe every morning.": "我們每天早上都在咖啡館烘烤新鮮麵包。", "We booked a hotel near the conference center to save travel time.": "我們訂了會議中心附近的飯店，以節省交通時間。", "We bundle the printer with ink cartridges to attract small offices.": "我們把印表機與墨水匣搭售，以吸引小型辦公室。", "We cannot vote until a quorum of directors is present.": "在達到法定人數的董事出席之前，我們無法投票。", "We chose email as opposed to fax.": "我們選擇使用電子郵件，而非傳真。", "We continue to be confident in the quality of our products.": "我們對產品品質持續抱有信心。", "We continue to be grateful for your continued support.": "我們持續感謝你的支持。", "We decided hiring two additional engineers.": "我們決定聘請兩名額外的工程師。", "We decided to hire two additional engineers.": "我們決定增聘兩名工程師。", "We decided to open a new office.": "我們決定開設一間新辦公室。", "We developed the app in partnership with a software firm.": "我們與一家軟體公司合作開發了這款應用程式。", "We dispatch orders within twenty-four hours.": "我們在二十四小時內出貨。", "We divided buyers into each market segment.": "我們把買家劃分到各個市場區隔。", "We do business with companies across Asia.": "我們與亞洲各地的公司做生意。", "We expect the report to be ready by the end of the week.": "我們預期報告會在本週結束前完成。", "We finished the report yesterday.": "我們昨天完成了報告。", "We handed out a flyer advertising the grand opening discount.": "我們發放了宣傳開幕折扣的傳單。", "We have a meeting every Monday morning.": "我們每週一早上開會。", "We have a short connection in Seoul.": "我們在首爾轉機的時間很短。", "We have a two-hour layover in Singapore on the way home.": "我們回程時在新加坡轉機停留兩小時。", "We have plenty of notebooks in stock.": "我們有充足的筆記本庫存。", "We have went to the trade show twice.": "我們去過商展兩次。", "We have worked with this supplier since 2021.": "我們從 2021 年起就與這家供應商合作。", "We hope to decrease waiting times at the front desk.": "我們希望減少櫃檯的等候時間。", "We look forward to meeting you in Taipei.": "我們期待在台北與您見面。", "We may adjust the delivery schedule if the supplier is delayed.": "如果供應商延遲，我們可能會調整交貨時程。", "We may modify the design based on customer feedback.": "我們可能會依顧客回饋修改設計。", "We must take into account the delivery time.": "我們必須把配送時間納入考量。", "We need a competent technician to inspect the equipment.": "我們需要一位稱職的技術人員來檢查設備。", "We need a definite answer from the client by tomorrow.": "我們需要在明天前得到客戶明確的答覆。", "We need a economical solution to this problem.": "我們需要一個經濟實惠的解決方案來處理這個問題。", "We need buy-in from department heads before launching.": "推出之前，我們需要各部門主管的支持。", "We need data in relation to last year's sales.": "我們需要與去年銷售相關的資料。", "We need to figure out why sales dropped.": "我們需要弄清楚銷售下滑的原因。", "We need to hire additional engineers for the project.": "我們需要為專案增聘工程師。", "We need to hire additional staff before the busy holiday season.": "我們需要在忙碌的假日季前增聘員工。", "We need your written consent before sharing the data.": "在分享資料前，我們需要您的書面同意。", "We offer flexible working hours.": "我們提供彈性工時。", "We ordered a shrimp appetizer to share before the main course.": "我們點了一道蝦子開胃菜，在主菜前一起分享。", "We ordered takeout for the team working late tonight.": "我們幫今晚加班的團隊訂了外帶餐點。", "We plan to hire two designers before the busy holiday season.": "我們計畫在忙碌的假期旺季前聘請兩名設計師。", "We plan to invite local suppliers to next month's product launch.": "我們打算邀請本地供應商參加下個月的產品發表會。", "We plan to open a new store in the near future.": "我們計畫在不久的將來開設新店。", "We plan to renew the lease for another two years.": "我們計畫將租約再續約兩年。", "We posted the vacancy online and received forty applications within two days.": "我們在線上刊登職缺，兩天內就收到了四十份申請。", "We reduced the travel budget to save money for new software.": "我們刪減差旅預算，把錢省下來買新軟體。", "We rely on suppliers to deliver on time.": "我們仰賴供應商準時交貨。", "We rented extra storage space for seasonal inventory during winter months.": "我們租了額外的倉儲空間存放冬季季節性庫存。", "We ship replacement parts within two business days after payment confirmation.": "我們在付款確認後兩個工作天內寄出替換零件。", "We shipped a free replacement because the monitor arrived with a cracked screen.": "因為螢幕送達時已經破裂，我們寄出了一台免費的替換品。", "We sincerely apologize for the delay caused by heavy traffic this morning.": "對於今天早上因交通壅塞造成的延遲，我們深感抱歉。", "We stayed at the hotel near the station that you recommended.": "我們住在你推薦的車站附近那家飯店。", "We took a taxi from the hotel to the conference center.": "我們從飯店搭計程車到會議中心。", "We value quality in particular.": "我們尤其重視品質。", "We visited the factory last week.": "我們上週參觀了工廠。", "We will distribute the report to all department heads.": "我們會把報告分發給所有部門主管。", "We will hire part-time staff rather than full-time staff.": "我們將聘用兼職員工，而非全職員工。", "We will look into the cause of the system error.": "我們將調查系統錯誤的原因。", "We will meet online instead of traveling to Taichung.": "我們將改為線上開會，不前往台中。", "We will meets the client tomorrow.": "我們明天將與客戶會面。", "We will notify all participants if the venue changes.": "如果地點變更，我們會通知所有參加者。", "We will replace the damaged screen at no additional cost to you.": "我們將免費為您更換損壞的螢幕，不收取額外費用。", "Wear gloves to avoid a safety hazard.": "請戴手套以避免安全危害。", "Weather can have an effect on sales.": "天氣可能會影響銷售。", "Were the company expands overseas, it would need more staff.": "若公司擴展到海外，就需要更多員工。", "Were the company to expand overseas, it would need more staff.": "如果公司要拓展海外業務，就需要更多員工。", "What caused the delay in shipping?": "出貨延誤的原因是什麼？", "What does the sign say?": "告示牌上寫了什麼？", "What happened to the old office?": "舊辦公室怎麼了？", "What is the deadline for submitting applications?": "提交申請的截止日期是什麼時候？", "What time does the training session begin?": "培訓課程幾點開始？", "What time should we leave?": "我們應該幾點出發？", "When does the workshop begin?": "工作坊什麼時候開始？", "When is the deadline?": "截止期限是什麼時候？", "When will the new software be installed?": "新軟體何時會安裝？", "When will the quarterly report be ready?": "季度報告何時會完成？", "Where can I find the printer paper?": "我在哪裡可以找到印表機紙張？", "Where is the nearest bank?": "最近的銀行在哪裡？", "Where should I submit the expense receipts?": "我應該把費用收據交到哪裡？", "Which department handles customer refunds?": "哪個部門負責處理顧客退款？", "Which department handles refunds?": "哪個部門負責退款？", "Which hotel did you book?": "您訂了哪家飯店？", "Which printer should I use for color documents?": "我該用哪台印表機印彩色文件？", "Who approved the budget?": "誰核准了預算？", "Who approved the new marketing budget?": "誰核准了新的行銷預算？", "Who called earlier?": "剛才是誰打電話來？", "Who is leading the project?": "誰在主導這個專案？", "Whose laptop is on the meeting table?": "會議桌上的筆電是誰的？", "Why did sales increase?": "銷售為什麼增加了？", "Why don't we move the meeting to Thursday?": "我們何不把會議移到星期四？", "Why was the flight delayed?": "航班為什麼延誤？", "Why was the product launch postponed?": "為什麼產品發表會被延後了？", "Workers follow a strict protocol when handling chemicals.": "員工處理化學品時遵循嚴格的作業程序。", "Workers moved heavy boxes into the warehouse using small electric forklifts.": "工人使用小型電動堆高機把沉重的箱子搬進倉庫。", "Workers need two hours to load boxes onto the delivery truck.": "工人需要兩個小時把箱子裝上送貨卡車。", "Workers should take a break every two hours.": "工作人員應每兩小時休息一次。", "Workers will dismantle the display stands once all visitors have left the hall.": "所有訪客離開展廳後，工人將拆除展示架。", "Would you be willing to work on weekends?": "您願意在週末工作嗎？", "Would you like coffee or tea?": "你想要咖啡還是茶？", "Would you like me to book a taxi for the airport?": "需要我幫您預訂前往機場的計程車嗎？", "Would you like to try on a larger size?": "您想試穿大一號的尺寸嗎？", "Would you mind opening the window for a moment?": "你介意開一下窗戶嗎？", "Write the agenda on the whiteboard.": "把議程寫在白板上。", "Yes, I received the confirmation email.": "是的，我收到確認電子郵件了。", "Yes, I registered yesterday.": "是的，我昨天註冊了。", "Yes, I'll be there for two days.": "是的，我會在那裡待兩天。", "Yes, it's only a five-minute walk.": "是的，步行只要五分鐘。", "Yes, please. For six o'clock.": "好的，麻煩了。訂六點的。", "Yes, traffic gets worse later.": "是的，稍後交通會更塞。", "Yes, we're almost out of boxes.": "是的，我們的箱子快用完了。", "You can download the application form from the human resources page.": "您可以從人力資源頁面下載申請表。", "You can pay by card or in cash at the counter.": "您可以在櫃檯刷卡或付現金。", "You can pick up your order at the service counter.": "您可以在服務櫃檯領取您的訂單。", "You can place an order on our website.": "您可以在我們的網站下單。", "You can sign up for the training course online.": "你可以在線上報名培訓課程。", "You can swap the shirt for a larger size.": "你可以把這件襯衫換成大一號的尺寸。", "You can withdraw cash from any ATM near the station entrance.": "你可以在車站入口附近的任何一台自動櫃員機提領現金。", "You had better book the tickets early during the holiday season.": "假日期間，您最好提早訂票。", "You had better submit the form today.": "您最好今天就提交表格。", "You haven't seen my access card, have you?": "你沒看到我的門禁卡，對吧？", "You may come across an old invoice in the file.": "你可能會在檔案中偶然發現一張舊發票。", "You may leave early provided that your work is done.": "只要工作完成，你可以提早離開。", "You may return unused items with the original receipt within thirty days.": "你可以在三十天內憑原始收據退回未使用的商品。", "You must submit an application by Friday.": "你必須在週五前提交申請。", "You need a license to operate this type of business.": "經營這類事業需要執照。", "You need at least two years of experience.": "您至少需要兩年的經驗。", "You should back up files on a regular basis.": "你應該定期備份檔案。", "You should make an appointment with the dentist.": "您應該向牙醫預約。", "Young professionals are the main target for this budget travel service.": "年輕專業人士是這項平價旅遊服務的主要目標客群。", "Your booking is confirmed, and a receipt was sent by email.": "您的訂位已確認，收據已透過電子郵件寄出。", "Your login expires after thirty minutes of inactivity for safety reasons.": "基於安全考量，你的登入狀態會在閒置三十分鐘後失效。", "Your package delivery is scheduled between nine and eleven tomorrow morning.": "你的包裹預定於明天上午九點到十一點之間配送。", "Your package should arrive at the front desk by Thursday morning.": "您的包裹應在週四早上前送達櫃檯。", "Your passport must remain valid for six months.": "您的護照必須保持六個月的效期。"};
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
      <button class="card entry" onclick="go('wordbook')"><div class="big">${savedWordList().length} 詞</div>
        <h3>生字本</h3><p class="muted">解答後加入的單字，獨立頁面反覆複習與匯出。</p></button>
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
    <p class="muted">選擇練習方式。作答時一次一題，可用答題卡跳題、星號標記；遇到生字可選取文字查詞並加入生字本。錯題自動進錯題本。</p>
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
    <div class="btn-row"><button class="btn-primary" onclick="go('wordbook')">開啟生字本</button><button onclick="exportWordbookAnki()">🃏 匯出生字本 Anki CSV</button></div></div>`;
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
      <div class="btn-row"><button class="btn-primary" onclick="${srs.wordbook ? 'renderWordbook()' : srs.kind === 'phrase' ? 'renderPhrases()' : 'renderVocab()'}">回${srs.kind === 'phrase' ? '片語' : '主題'}總覽</button></div>`;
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
        ${w.example?`<div class="example"><span class="example-label">例句</span>${esc(w.example)}</div>${sentenceZhOf(w.example)?`<div class="example sentence-zh"><span class="example-label">翻譯</span>${esc(sentenceZhOf(w.example))}</div>`:''}`:''}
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
    + optionsGlossHtml(q[1], q[2], fillBlank(q[0], q[1][q[2]])) + sentenceAnswerHtml(fillBlank(q[0], q[1][q[2]]), '朗讀完整句');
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
        <button class="speak-btn" title="單字發音" onclick="speak('${esc(w.word).replace(/'/g, "\\'")}')">🔊</button></td>
        <td>${esc(w.zh)}</td><td>${sentenceAnswerHtml(w.example, '朗讀例句')}</td></tr>`).join('')}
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
  const already = isSavedWord(lookupCurrent.word);
  const div = document.createElement('div');
  div.id = 'lookupPop'; div.className = 'lookup-pop';
  div.innerHTML = `<div class="lookup-head"><b>${esc(lookupCurrent.word)}</b>
      ${lookupCurrent.theme ? `<span class="tag">${esc(lookupCurrent.theme)}</span>` : ''}
      <button class="speak-btn" onclick="speak(lookupCurrent.word)">🔊 發音</button>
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
  const ftFull = fillBlank(q.q, q.options[0]);
  document.getElementById('ftExplain').innerHTML = `
    <div class="explain"><b>${ok ? '✓ 答對' : j < 0 ? '⏱ 超時' : '✗ 答錯'}。</b>
    正確答案：<b>${'ABCD'[ft.curAns]}. ${esc(q.options[0])}</b>
    ${optionsGlossHtml(ft.curOpts, ft.curAns, ftFull)}${sentenceAnswerHtml(ftFull, '朗讀完整句', q.sentenceZh || sentenceZhOf(fillBlank(q.q, q.options ? q.options[0] : '')) || (String(q.mode||'').includes('核心') ? '' : q.zh))}
    💡 觀念解析：${esc(q.explain)}</div>
    <div class="btn-row"><button class="btn-primary" onclick="ft.idx++;ftNext()">${ft.idx + 1 >= ft.qs.length ? '看結果' : '下一題'}</button></div>`;
}
function ftCardHtml(q, i, histMode) {
  const opts = q.options;
  return `<div class="card"><div class="q-head"><span class="tag">Mode: ${esc(q.mode)}</span>
    <span class="tag">Level: ${q.level}</span>${q.status === 'pending' ? '<span class="tag">待考</span>' : ''}</div>
    ${optionsGlossHtml(opts, 0, fillBlank(q.q, opts[0]))}${sentenceAnswerHtml(fillBlank(q.q, opts[0]), '朗讀完整句', q.sentenceZh || sentenceZhOf(fillBlank(q.q, q.options ? q.options[0] : '')) || (String(q.mode||'').includes('核心') ? '' : q.zh))}
    <div class="explain">💡 觀念解析<br>${esc(q.explain)}</div>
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
    <div class="btn-row"><button class="btn-primary" onclick="renderSwiper()">再來一局</button></div>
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
const NUM_WORDS={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
const ORD_WORDS={first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,seventh:7,eighth:8,ninth:9,tenth:10,eleventh:11,twelfth:12,thirteenth:13,fourteenth:14,fifteenth:15,sixteenth:16,seventeenth:17,eighteenth:18,nineteenth:19,twentieth:20,thirtieth:30,fortieth:40,fiftieth:50,sixtieth:60,seventieth:70,eightieth:80,ninetieth:90};
function normalizeNumbers(tokens){
  const out=[];let i=0;
  const isNumStart=t=>t in NUM_WORDS||t in ORD_WORDS||/^\d+$/.test(t);
  while(i<tokens.length){
    let t=tokens[i];
    if(/^\d+(st|nd|rd|th)$/.test(t)){out.push(t.replace(/(st|nd|rd|th)$/,''));i++;continue;}
    if(!(t in NUM_WORDS)&&!(t in ORD_WORDS)&&t!=='hundred'&&t!=='thousand'&&t!=='million'){out.push(t);i++;continue;}
    // parse number phrase
    let total=0,cur=0,seen=false,lastScale=1;
    while(i<tokens.length){
      t=tokens[i];
      if(t in NUM_WORDS){cur+=NUM_WORDS[t];seen=true;i++;}
      else if(t in ORD_WORDS){cur+=ORD_WORDS[t];seen=true;i++;break;}
      else if(t==='hundred'){cur=(cur||1)*100;seen=true;i++;}
      else if(t==='thousand'||t==='million'){const s=t==='thousand'?1000:1000000;total+=(cur||1)*s;cur=0;seen=true;i++;}
      else if(t==='and'&&seen&&i+1<tokens.length&&isNumStart(tokens[i+1])){i++;}
      else break;
    }
    if(!seen){out.push(tokens[i]);i++;continue;}
    let val=total+cur;
    // decimal: point + digit words
    if(tokens[i]==='point'&&i+1<tokens.length&&(tokens[i+1] in NUM_WORDS&&NUM_WORDS[tokens[i+1]]<10||/^\d+$/.test(tokens[i+1]))){
      i++;let dec='';
      while(i<tokens.length&&((tokens[i] in NUM_WORDS&&NUM_WORDS[tokens[i]]<10)||/^\d$/.test(tokens[i]))){dec+=tokens[i] in NUM_WORDS?NUM_WORDS[tokens[i]]:tokens[i];i++;}
      out.push(val+'.'+dec);
    }else out.push(String(val));
  }
  return out;
}
function normalizeDictation(s) {
  let t = String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[-–—]/g, ' ');
  t=t.replace(/\$\s*([\d,]+(?:\.\d+)?)/g,' $1 dollars ').replace(/([\d,]+(?:\.\d+)?)\s*%/g,' $1 percent ').replace(/,/g,'');
  Object.keys(CONTRACTIONS).forEach(k => { t = t.split(k).join(CONTRACTIONS[k]); });
  t=t.replace(/(\d)\.(\d)/g,'$1decimalpoint$2');
  const tokens=t.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean).map(w=>w.replace('decimalpoint','.').replace(/^dollars$/,'dollars').replace(/^dollar$/,'dollars'));
  return normalizeNumbers(tokens).join(' ');
}
function dictationDiff(expected, input) {
  const a = normalizeDictation(expected).split(' ').filter(Boolean);
  const b = normalizeDictation(input).split(' ').filter(Boolean);
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const raw = []; let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { raw.push({ word: a[i], ok: true }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { raw.push({ word: a[i], ok: false, kind: 'missed' }); i++; }
    else { raw.push({ word: b[j], ok: false, kind: 'extra' }); j++; }
  }
  while (i < a.length) raw.push({ word: a[i++], ok: false, kind: 'missed' });
  while (j < b.length) raw.push({ word: b[j++], ok: false, kind: 'extra' });
  // pair missed+extra within each differing block as substitutions
  const out=[];let k=0;
  while(k<raw.length){
    if(raw[k].ok){out.push(raw[k]);k++;continue;}
    const missed=[],extra=[];
    while(k<raw.length&&!raw[k].ok){(raw[k].kind==='missed'?missed:extra).push(raw[k].word);k++;}
    const n=Math.min(missed.length,extra.length);
    for(let x=0;x<n;x++)out.push({word:extra[x],expected:missed[x],ok:false,kind:'sub'});
    for(let x=n;x<missed.length;x++)out.push({word:missed[x],ok:false,kind:'missed'});
    for(let x=n;x<extra.length;x++)out.push({word:extra[x],ok:false,kind:'extra'});
  }
  return out;
}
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
function renderDictation() {
  main.innerHTML = `<div class="card"><h2>🎧 聽寫模式</h2>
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
        ? sanitizeCustomSentences(v)
        : k === 'savedWords' && typeof sanitizeSavedWords === 'function'
          ? sanitizeSavedWords(v) : v;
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
      <p class="dict-diff">${dictDiffHtml(diff)}</p>
      <p class="muted small">刪除線為辨識到的字，→ 後為正確字；紅字為漏字。原句：${esc(cur.text)}</p></div>`;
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


window.__studyTest = { normalizeDictation, dictationDiff, dictDiffHtml, computeStreak, csvCell, ankiCsv, localDateKey, parseCustomSentences, sanitizeCustomSentences, speechScore };
/* ===== 階段 #23：生字本獨立頁 / 持久化修復 / 全選項發音翻譯 ===== */
const APP_VERSION = 'v2026.12.24-24';
const SAVE_FAIL_MSG = '無法儲存到生字本：瀏覽器未開放本機儲存或空間已滿（例如無痕模式），請關閉無痕模式或清理空間後再試。';
/* 補充詞彙表：只收本站題庫實際出現、詞庫/片語庫未命中的選項詞形。
   錯誤形式/錯誤搭配干擾項明確標示，不當正確單字教、不給加入生字本。 */
const OPTION_GLOSS = {"$12.99 per pound":["名詞片語","每磅 12.99 美元"],"$3.50 each":["名詞片語","每個 3.50 美元"],"$4.20 per loaf":["名詞片語","每條（麵包）4.20 美元"],"3:00":["時間","三點"],"3:40":["時間","三點四十"],"4:00":["時間","四點"],"4:40":["時間","四點四十"],"a":["冠詞","一個（子音音素前）"],"a broken screen":["名詞片語","破掉的螢幕"],"a coffee bar":["名詞片語","咖啡吧"],"a customer survey":["名詞片語","顧客問卷調查"],"a factory shutdown":["名詞片語","工廠停工"],"a few":["數量詞","一些（可數，肯定）"],"a group discount":["名詞片語","團體折扣"],"a holiday":["名詞片語","假日"],"a job fair":["名詞片語","就業博覽會"],"a little":["數量詞","一點（不可數，肯定）"],"a lost password":["名詞片語","遺失的密碼"],"a marketing campaign":["名詞片語","行銷活動"],"a marketing seminar":["名詞片語","行銷研討會"],"a mechanical problem":["名詞片語","機械問題"],"a merger":["名詞片語","合併"],"a new logo":["名詞片語","新標誌"],"a paper schedule":["名詞片語","紙本時刻表"],"a photo id":["名詞片語","附照片證件"],"a product launch":["名詞片語","產品發表"],"a prototype":["名詞片語","原型"],"a receipt":["名詞片語","收據"],"a report":["名詞片語","報告"],"a request form":["名詞片語","申請表"],"a reservation receipt":["名詞片語","訂位收據"],"a restaurant":["名詞片語","餐廳"],"a slow printer":["名詞片語","很慢的印表機"],"a staff shortage":["名詞片語","人力短缺"],"a strike":["名詞片語","罷工"],"a student id":["名詞片語","學生證"],"a supplier contract":["名詞片語","供應商合約"],"a telephone hotline":["名詞片語","電話專線"],"a training course":["名詞片語","訓練課程"],"a weak battery":["名詞片語","沒電的電池"],"about":["介系詞／副詞","關於；大約"],"accuracy":["名詞","準確性"],"accurateness":["名詞","準確（較少用，常用 accuracy）"],"add":["動詞","增加；加入"],"addition":["名詞","增加；添加"],"advice":["名詞","建議（不可數）"],"afford":["動詞","負擔得起"],"after":["介系詞／連接詞","在……之後"],"after the conference":["介系詞片語","會議之後"],"ai 與 psd":["名詞片語","AI 與 PSD（檔案格式）"],"airport transfer":["名詞片語","機場接送"],"along of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"although":["連接詞","雖然；儘管"],"although of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"among":["介系詞","在……之中（三者以上）"],"an":["冠詞","一個（母音音素前）"],"an invoice":["名詞片語","一張發票"],"an online form":["名詞片語","線上表單"],"and":["連接詞","和；而且"],"apply at":["錯誤搭配","錯誤用法（干擾項）；正確為 apply to／apply for（向……申請／申請……）"],"apply to":["動詞片語","向……申請；適用於"],"apply with":["錯誤搭配","錯誤用法（干擾項）；正確為 apply to／apply for（向……申請／申請……）"],"approvable":["形容詞","可批准的（較少用）"],"approval":["名詞","批准"],"approve":["動詞","批准；贊成"],"approvingly":["副詞","贊許地"],"april":["名詞","四月"],"april 1":["日期","4 月 1 日"],"april 20":["日期","4 月 20 日"],"april 6":["日期","4 月 6 日"],"are":["動詞","是（複數／you）"],"arose":["動詞","出現；產生（過去式）"],"arrive":["動詞","抵達"],"arrive the deadline":["錯誤搭配","錯誤用法（干擾項）；正確為 meet the deadline（趕上期限）"],"arrived":["動詞","抵達（過去式）"],"arrives":["動詞","抵達（第三人稱單數）"],"arriving":["動詞","抵達（現在分詞）"],"at":["介系詞","在（地點／時間點）"],"at accordance with":["錯誤搭配","錯誤用法（干擾項）；正確為 in accordance with（依照）"],"at behalf of":["錯誤搭配","錯誤用法（干擾項）；正確為 on behalf of（代表）"],"at his hotel":["介系詞片語","在他住的飯店"],"at of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"at terms of":["錯誤搭配","錯誤用法（干擾項）；正確為 in terms of（就……而言）"],"at to":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"ate of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"attend":["動詞","出席；參加"],"attended":["動詞","出席（過去式）"],"attentive":["形容詞","專心的；體貼的"],"attentively":["副詞","專心地"],"authoritative":["形容詞","權威的"],"authoritatively":["副詞","權威地"],"authorization":["名詞","授權"],"authorize":["動詞","授權；批准"],"avail":["動詞","利用（avail oneself of）"],"availability":["名詞","可用性；空檔"],"availably":["副詞","可用地（非標準常用形，干擾項）"],"aware for":["錯誤搭配","錯誤用法（干擾項）；正確為 aware of（意識到）"],"aware of":["形容詞片語","意識到；知道"],"aware to":["錯誤搭配","錯誤用法（干擾項）；正確為 aware of（意識到）"],"aware with":["錯誤搭配","錯誤用法（干擾項）；正確為 aware of（意識到）"],"bad weather":["名詞片語","壞天氣"],"be":["動詞","是；在（原形）"],"because":["連接詞","因為"],"been":["動詞","是（過去分詞）"],"before":["介系詞／連接詞","在……之前"],"before friday":["介系詞片語","週五之前"],"beneficial":["形容詞","有益的"],"beneficially":["副詞","有益地"],"benefitment":["錯誤形式","非標準詞形（benefit 的錯誤名詞形，干擾項）"],"best":["形容詞／副詞","最好的；最好地（最高級）"],"better":["形容詞／副詞","更好的；更好地（比較級）"],"between":["介系詞","在……之間（兩者）"],"between of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"boarding passes":["名詞片語","登機證（複數）"],"bore":["動詞","使厭煩"],"bored":["形容詞","感到無聊的"],"boredom":["名詞","無聊"],"bores":["動詞","使厭煩（第三人稱單數）"],"boring":["形容詞","令人無聊的"],"boring is":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"borrow a spare":["動詞片語","借備用的"],"build":["動詞","建造"],"building of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"builds":["動詞","建造（第三人稱單數）"],"built":["動詞","建造（過去式／過去分詞）"],"but":["連接詞","但是"],"but of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"buy a laptop":["動詞片語","買筆電"],"by":["介系詞","藉由；在……旁；不晚於"],"by accordance with":["錯誤搭配","錯誤用法（干擾項）；正確為 in accordance with（依照）"],"by behalf of":["錯誤搭配","錯誤用法（干擾項）；正確為 on behalf of（代表）"],"by buying salmon":["介系詞片語","藉由買鮭魚"],"by four o'clock":["介系詞片語","四點前"],"by noon":["介系詞片語","中午前"],"by of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"by six o'clock":["介系詞片語","六點前"],"by terms of":["錯誤搭配","錯誤用法（干擾項）；正確為 in terms of（就……而言）"],"by two o'clock":["介系詞片語","兩點前"],"call":["動詞／名詞","打電話；電話"],"call a client":["動詞片語","打電話給客戶"],"called":["動詞","打電話（過去式）"],"calling":["動詞","打電話（現在分詞）"],"calls":["動詞／名詞","打電話（第三人稱）；電話（複數）"],"can to":["錯誤形式","情態動詞後不加 to（干擾項）"],"cancel the meeting":["動詞片語","取消會議"],"care":["名詞／動詞","照顧；關心"],"careful":["形容詞","小心的"],"carefully":["副詞","小心地"],"carefulness":["名詞","謹慎"],"caring":["形容詞","關懷的"],"catches":["動詞","抓住；趕上（第三人稱單數）"],"clarify":["動詞","澄清"],"clarity":["名詞","清晰"],"clear":["形容詞／動詞","清楚的；清除"],"clearing":["名詞／動詞","空地；清除（現在分詞）"],"clearly":["副詞","清楚地"],"closure":["名詞","關閉；停業"],"collaborate":["動詞","合作"],"collaboration":["名詞","合作"],"collaborative":["形容詞","合作的"],"collaboratively":["副詞","合作地"],"committed for":["錯誤搭配","錯誤用法（干擾項）；正確為 committed to（致力於）"],"committed of":["錯誤搭配","錯誤用法（干擾項）；正確為 committed to（致力於）"],"committed to":["形容詞片語","致力於；承諾"],"committed with":["錯誤搭配","錯誤用法（干擾項）；正確為 committed to（致力於）"],"compatibility":["名詞","相容性"],"compatibilize":["錯誤形式","非標準詞形（干擾項）"],"compatibly":["副詞","相容地"],"compete":["動詞","競爭"],"competition":["名詞","競爭；比賽"],"competitive":["形容詞","有競爭力的"],"competitively":["副詞","競爭地"],"complete":["動詞／形容詞","完成；完整的"],"complete of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"completed of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"completely":["副詞","完全地"],"completeness":["名詞","完整性"],"completing of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"completion":["名詞","完成"],"compliment":["名詞／動詞","讚美"],"complimentary":["形容詞","免費的；讚美的"],"complimentary is":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"compliments":["名詞","讚美（複數）"],"comprehend":["動詞","理解"],"comprehension":["名詞","理解"],"confide":["動詞","吐露；信賴"],"confidence":["名詞","信心"],"considerable":["形容詞","相當大的"],"considerably":["副詞","相當地"],"consideration":["名詞","考慮；體諒"],"consistency":["名詞","一致性"],"consistent":["形容詞","一致的"],"consistently":["副詞","一貫地"],"consists by":["錯誤搭配","錯誤用法（干擾項）；正確為 consists of（由……組成）"],"consists from":["錯誤搭配","錯誤用法（干擾項）；正確為 consists of（由……組成）"],"consists of":["動詞片語","由……組成"],"consists with":["錯誤搭配","錯誤用法（干擾項）；正確為 consists of（由……組成）"],"consolidate":["動詞","鞏固；合併"],"consolidatedly":["錯誤形式","非標準副詞形（干擾項）"],"consolidation":["名詞","鞏固；合併"],"consolidator":["名詞","整合者"],"cooking and dance":["名詞片語","烹飪與舞蹈"],"could":["情態助動詞","可以；能（過去／委婉）"],"covered drinks":["名詞片語","附蓋飲料"],"decide":["動詞","決定"],"decisive":["形容詞","果斷的；決定性的"],"decisively":["副詞","果斷地"],"depend at":["錯誤搭配","錯誤用法（干擾項）；正確為 depend on（依賴）"],"depend from":["錯誤搭配","錯誤用法（干擾項）；正確為 depend on（依賴）"],"depend in":["錯誤搭配","錯誤用法（干擾項）；正確為 depend on（依賴）"],"depend on":["動詞片語","依賴；取決於"],"dependable":["形容詞","可靠的"],"dependably":["副詞","可靠地"],"dependence":["名詞","依賴"],"despite of":["錯誤搭配","錯誤用法（干擾項）；正確為 despite／in spite of（儘管）"],"detailedly":["錯誤形式","非標準副詞形，應為 in detail（干擾項）"],"detailing of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"details of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"dispense":["動詞","分發；免除（dispense with）"],"do":["動詞／助動詞","做"],"do a decision":["錯誤搭配","錯誤用法（干擾項）；正確為 make a decision（做決定）"],"do advantage of":["錯誤搭配","錯誤用法（干擾項）；正確為 take advantage of（利用）"],"do attention to":["錯誤搭配","錯誤用法（干擾項）；正確為 pay attention to（注意）"],"do into account":["錯誤搭配","錯誤用法（干擾項）；正確為 take into account（考慮）"],"do the deadline":["錯誤搭配","錯誤用法（干擾項）；正確為 meet the deadline（趕上期限）"],"does":["動詞／助動詞","做（第三人稱單數）"],"done significant progress":["錯誤搭配","錯誤用法（干擾項）；正確為 made significant progress（取得重大進展）"],"during":["介系詞","在……期間"],"during of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"eat":["動詞","吃"],"eaten":["動詞","吃（過去分詞）"],"eats":["動詞","吃（第三人稱單數）"],"economic":["形容詞","經濟的（有關經濟）"],"economical":["形容詞","節省的；划算的"],"economics":["名詞","經濟學"],"economy":["名詞","經濟；節約"],"effect":["名詞","效果；影響"],"effective":["形容詞","有效的"],"effects are":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"efficaciousness":["名詞","有效性（較少用）"],"efficiencies are":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"eleven":["數詞","十一"],"eligible for":["形容詞片語","有資格獲得"],"eligible of":["錯誤搭配","錯誤用法（干擾項）；正確為 eligible for（有資格）"],"eligible to":["形容詞片語","有資格做（eligible to do）"],"eligible with":["錯誤搭配","錯誤用法（干擾項）；正確為 eligible for（有資格）"],"evaluative":["形容詞","評估的"],"evaluatively":["副詞","評估地（較少用）"],"every":["限定詞","每個"],"every friday":["副詞片語","每週五"],"expandedly":["錯誤形式","非標準副詞形（干擾項）"],"expansion":["名詞","擴張；擴建"],"expansive":["形容詞","廣闊的；擴張的"],"expansively":["副詞","廣闊地"],"expedite":["動詞","加速處理"],"expedition":["名詞","遠征；探險"],"expeditious":["形容詞","迅速的"],"expeditiously":["副詞","迅速地"],"familiar for":["錯誤搭配","錯誤用法（干擾項）；正確為 familiar with（熟悉）"],"familiar of":["錯誤搭配","錯誤用法（干擾項）；正確為 familiar with（熟悉）"],"familiar to":["形容詞片語","為……所熟悉"],"familiar with":["形容詞片語","熟悉"],"fast":["形容詞／副詞","快的；快速地"],"faster":["形容詞／副詞","更快的（比較級）"],"fastest of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"fastly":["錯誤形式","非標準副詞形，fast 本身即副詞（干擾項）"],"feasibility":["名詞","可行性"],"feasible":["形容詞","可行的"],"feasibleness":["名詞","可行（較少用，常用 feasibility）"],"feasibly":["副詞","可行地"],"few":["形容詞／代名詞","很少（可數）"],"fill":["動詞","填寫；裝滿"],"filled":["動詞","填寫（過去式）"],"filling":["動詞／名詞","填寫（現在分詞）；餡料"],"financial":["形容詞","財務的"],"financially":["副詞","財務上"],"financier":["名詞","金融家"],"finish":["動詞","完成"],"finished":["動詞","完成（過去式）"],"finished yesterday":["動詞片語","昨天完成（過去時間）"],"finishes":["動詞","完成（第三人稱單數）"],"finishing":["動詞","完成（現在分詞）"],"first floor":["名詞片語","一樓"],"flexibly":["副詞","彈性地"],"flexing":["動詞","彎曲（現在分詞）"],"flight information":["名詞片語","航班資訊"],"fluency":["名詞","流利"],"fluent":["形容詞","流利的"],"fluently":["副詞","流利地"],"fluently are":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"fluents":["錯誤形式","非標準複數形（干擾項）"],"food":["名詞","食物"],"for":["介系詞","為了；給；持續（期間）"],"for exam season":["介系詞片語","為了考試季"],"for of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"for renovations":["介系詞片語","為了整修"],"found":["動詞","創立；找到（過去式）"],"founded":["動詞","創立（過去式）"],"founding":["名詞／形容詞","創立；創始的"],"founds":["動詞","創立（第三人稱單數）"],"free breakfast":["名詞片語","免費早餐"],"free luggage storage":["名詞片語","免費行李寄存"],"friday":["名詞","週五"],"from":["介系詞","從……來"],"from of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"get":["動詞","得到；變得"],"get advantage from":["錯誤搭配","錯誤用法（干擾項）；正確為 take advantage of（利用）"],"get into account":["錯誤搭配","錯誤用法（干擾項）；正確為 take into account（考慮）"],"give a decision":["錯誤搭配","錯誤用法（干擾項）；正確為 make a decision（做決定）"],"good":["形容詞","好的"],"goods more":["錯誤形式","詞序錯誤（干擾項）"],"goods most":["錯誤形式","詞序錯誤（干擾項）"],"gotten significant progress":["錯誤搭配","錯誤用法（干擾項）；正確為 made significant progress（取得重大進展）"],"group discussions":["名詞片語","小組討論"],"grow":["動詞","成長；種植"],"growing":["形容詞／動詞","成長中的"],"grown":["動詞","成長（過去分詞）"],"growth":["名詞","成長"],"had":["動詞／助動詞","有；已經（過去式）"],"had attended":["動詞片語","已經出席（過去完成式）"],"had done":["動詞片語","已經做完（過去完成式）"],"had started":["動詞片語","已經開始（過去完成式）"],"has":["動詞／助動詞","有；已經（第三人稱單數）"],"has worked":["動詞片語","已經工作（現在完成式）"],"have":["動詞／助動詞","有；已經"],"heavier":["形容詞","更重的（比較級）"],"heaviest of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"heavily":["副詞","沉重地；大量地"],"heavy":["形容詞","重的"],"heavy snow":["名詞片語","大雪"],"her":["代名詞／所有格","她（受格）；她的"],"hers":["代名詞","她的（所有格代名詞）"],"herself":["代名詞","她自己"],"high prices":["名詞片語","高價格"],"hold the deadline":["錯誤搭配","錯誤用法（干擾項）；正確為 meet the deadline（趕上期限）"],"hot":["形容詞","熱的"],"hotel reservations":["名詞片語","飯店訂房"],"hotly":["副詞","激烈地"],"hotter":["形容詞","更熱的（比較級）"],"hottest of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"however":["副詞","然而"],"i":["代名詞","我（主格）"],"if":["連接詞","如果"],"impatient":["形容詞","不耐煩的"],"implement":["動詞","實施"],"implementable":["形容詞","可實施的"],"implementation":["名詞","實施"],"implementer":["名詞","實施者"],"importance":["名詞","重要性"],"important":["形容詞","重要的"],"importantly":["副詞","重要地"],"in":["介系詞","在……裡"],"in addition for":["錯誤搭配","錯誤用法（干擾項）；正確為 in addition to（除了……之外）"],"in addition of":["錯誤搭配","錯誤用法（干擾項）；正確為 in addition to（除了……之外）"],"in addition with":["錯誤搭配","錯誤用法（干擾項）；正確為 in addition to（除了……之外）"],"in charge at":["錯誤搭配","錯誤用法（干擾項）；正確為 in charge of（負責）"],"in charge for":["錯誤搭配","錯誤用法（干擾項）；正確為 in charge of（負責）"],"in charge with":["錯誤搭配","錯誤用法（干擾項）；正確為 in charge of（負責）"],"in favor for":["錯誤搭配","錯誤用法（干擾項）；正確為 in favor of（支持）"],"in favor to":["錯誤搭配","錯誤用法（干擾項）；正確為 in favor of（支持）"],"in favor with":["錯誤搭配","錯誤用法（干擾項）；正確為 in favor of（支持）"],"in of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"in response for":["錯誤搭配","錯誤用法（干擾項）；正確為 in response to（回應）"],"in response of":["錯誤搭配","錯誤用法（干擾項）；正確為 in response to（回應）"],"in response with":["錯誤搭配","錯誤用法（干擾項）；正確為 in response to（回應）"],"inadvertence":["名詞","疏忽"],"inadvertency":["名詞","疏忽（較少用）"],"inadvertent":["形容詞","無意的"],"inadvertently":["副詞","無意地"],"indispensability":["名詞","不可或缺"],"indispensable":["形容詞","不可或缺的"],"indispensably":["副詞","不可或缺地"],"install video equipment":["動詞片語","安裝視訊設備"],"instead":["副詞","反而；代替"],"into":["介系詞","進入……裡"],"is":["動詞","是（第三人稱單數）"],"is meeting":["動詞片語","正在開會／會面（現在進行式）"],"jpg 與 gif":["名詞片語","JPG 與 GIF（圖片格式）"],"june":["名詞","六月"],"larger windows":["名詞片語","更大的窗戶"],"late checkout":["名詞片語","延遲退房"],"launching of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"lifted":["動詞","舉起；解除（過去式）"],"little":["形容詞／代名詞","很少（不可數）"],"lock":["動詞／名詞","鎖"],"locked":["動詞","鎖上（過去式）"],"locking of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"locks":["動詞／名詞","鎖（第三人稱／複數）"],"low demand":["名詞片語","需求低"],"luggage tags":["名詞片語","行李吊牌"],"made significant progress":["動詞片語","取得重大進展"],"make":["動詞","做；製造"],"make advantage of":["錯誤搭配","錯誤用法（干擾項）；正確為 take advantage of（利用）"],"make into account":["錯誤搭配","錯誤用法（干擾項）；正確為 take into account（考慮）"],"many":["數量詞","許多（可數）"],"march":["名詞","三月"],"march 20":["日期","3 月 20 日"],"may":["情態助動詞","可以；可能"],"may 12–18":["日期","5 月 12–18 日"],"may 1–7":["日期","5 月 1–7 日"],"me":["代名詞","我（受格）"],"meal vouchers":["名詞片語","餐券"],"meet the client":["動詞片語","見客戶"],"meet the deadline":["動詞片語","趕上期限"],"meets":["動詞","見面；符合（第三人稱單數）"],"met":["動詞","見面（過去式）"],"meticulosity":["錯誤形式","非標準名詞形（干擾項）"],"meticulousness":["名詞","一絲不苟"],"might":["情態助動詞","可能"],"mine":["代名詞","我的（所有格代名詞）"],"monday":["名詞","週一"],"more":["數量詞／副詞","更多；更"],"more goods":["名詞片語","更多商品"],"moreover":["副詞","此外；而且"],"most":["數量詞／副詞","最多；最"],"most goods":["名詞片語","大多數商品"],"most of":["數量詞片語","大多數的"],"move their desks":["動詞片語","搬他們的桌子"],"much":["數量詞","許多（不可數）"],"much of":["數量詞片語","許多（不可數）"],"must":["情態助動詞","必須"],"must to":["錯誤形式","must 後接原形不加 to（干擾項）"],"musting":["錯誤形式","非標準詞形（干擾項）"],"musts":["錯誤形式","非標準詞形（干擾項）"],"my":["所有格","我的"],"near":["介系詞／形容詞","靠近；近的"],"nearer of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"nearly":["副詞","幾乎"],"nearness":["名詞","接近"],"negotiable":["形容詞","可協商的"],"negotiate":["動詞","協商"],"next month":["名詞片語","下個月"],"next week":["名詞片語","下週"],"oak street 公共停車場":["名詞片語","Oak Street 公共停車場"],"of":["介系詞","……的"],"on":["介系詞","在……上"],"on accordance with":["錯誤搭配","錯誤用法（干擾項）；正確為 in accordance with（依照）"],"on of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"on terms of":["錯誤搭配","錯誤用法（干擾項）；正確為 in terms of（就……而言）"],"one week":["名詞片語","一週"],"online orders":["名詞片語","線上訂單"],"open":["動詞／形容詞","打開；開著的"],"opened":["動詞","打開（過去式）"],"opening of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"or":["連接詞","或者"],"or of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"order":["名詞／動詞","訂單；順序；訂購"],"order office supplies":["動詞片語","訂辦公用品"],"ordered yesterday":["動詞片語","昨天訂購"],"ought":["情態助動詞","應該（ought to）"],"over than":["錯誤形式","錯誤搭配（干擾項）"],"participate at":["錯誤搭配","錯誤用法（干擾項）；正確為 participate in（參加）"],"participate for":["錯誤搭配","錯誤用法（干擾項）；正確為 participate in（參加）"],"participate in":["動詞片語","參加"],"participate to":["錯誤搭配","錯誤用法（干擾項）；正確為 participate in（參加）"],"passport photos":["名詞片語","證件照"],"patient":["形容詞／名詞","有耐心的；病人"],"patiently":["副詞","耐心地"],"pdf 與 png":["名詞片語","PDF 與 PNG（檔案格式）"],"phone calls":["名詞片語","電話通話"],"please":["動詞／副詞","使高興；請"],"pleased":["形容詞","高興的"],"pleasing":["形容詞","令人愉快的"],"pleasure":["名詞","愉快；榮幸"],"practical":["形容詞","實用的"],"practically":["副詞","實際上；幾乎"],"practice":["名詞／動詞","練習；實務"],"practitioner":["名詞","從業者"],"precedent":["名詞","先例"],"prepare":["動詞","準備"],"prepare a presentation":["動詞片語","準備簡報"],"prepares":["動詞","準備（第三人稱單數）"],"preparing":["動詞","準備（現在分詞）"],"principal":["形容詞／名詞","主要的；校長；本金"],"principally":["副詞","主要地"],"principle":["名詞","原則"],"principles":["名詞","原則（複數）"],"print the proposal":["動詞片語","列印提案"],"prior":["形容詞","先前的"],"prioritization":["名詞","優先排序"],"prioritize":["動詞","優先處理"],"priority":["名詞","優先事項"],"productive":["形容詞","有生產力的"],"productively":["副詞","有生產力地"],"profession":["名詞","職業；專業"],"professionalism":["名詞","專業素養"],"prompt":["形容詞／動詞","即時的；促使"],"prompting":["名詞／動詞","提示；促使（現在分詞）"],"promptly":["副詞","立即地"],"promptness":["名詞","迅速"],"provisional":["形容詞","暫時的"],"provisionally":["副詞","暫時地"],"provisionallys":["錯誤形式","非標準詞形（干擾項）"],"put a decision":["錯誤搭配","錯誤用法（干擾項）；正確為 make a decision（做決定）"],"put attention to":["錯誤搭配","錯誤用法（干擾項）；正確為 pay attention to（注意）"],"quick":["形容詞","快的"],"quicken":["動詞","加速"],"quickly":["副詞","快速地"],"quickness":["名詞","迅速"],"raised":["動詞","提高；籌集（過去式）"],"read":["動詞","閱讀"],"reading":["名詞／動詞","閱讀"],"reads":["動詞","閱讀（第三人稱單數）"],"recovery":["名詞","復原；恢復"],"reduce":["動詞","減少"],"reduced is":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"reducing product prices":["動名詞片語","降低產品價格"],"reduction":["名詞","減少"],"reductive":["形容詞","簡化的"],"reliability":["名詞","可靠性"],"reliable":["形容詞","可靠的"],"reliably":["副詞","可靠地"],"rely":["動詞","依賴（rely on）"],"remark":["名詞／動詞","評論"],"remarkably":["副詞","顯著地"],"remarking":["動詞","評論（現在分詞）"],"repair it themselves":["動詞片語","他們自己修理"],"responsible":["形容詞","負責的"],"responsible at":["錯誤搭配","錯誤用法（干擾項）；正確為 responsible for（負責）"],"responsible for":["形容詞片語","負責"],"responsible of":["錯誤搭配","錯誤用法（干擾項）；正確為 responsible for（負責）"],"responsible with":["錯誤搭配","錯誤用法（干擾項）；正確為 responsible for（負責）"],"responsibly":["副詞","負責地"],"resulted at":["錯誤搭配","錯誤用法（干擾項）；正確為 resulted in／from（導致／源於）"],"resulted from":["動詞片語","源於；由……造成"],"resulted in":["動詞片語","導致"],"resulted to":["錯誤搭配","錯誤用法（干擾項）；正確為 resulted in／from（導致／源於）"],"rose":["動詞／名詞","上升（過去式）；玫瑰"],"runway construction":["名詞片語","跑道施工"],"satisfaction":["名詞","滿意"],"satisfactorily":["副詞","令人滿意地"],"satisfactory":["形容詞","令人滿意的"],"satisfy":["動詞","使滿意；符合"],"scrutinize":["動詞","仔細檢查"],"scrutinizer":["名詞","檢查者"],"scrutinizingly":["副詞","仔細檢查地（較少用）"],"scrutiny":["名詞","仔細檢查"],"second floor cafeteria":["名詞片語","二樓餐廳"],"sell":["動詞","販賣"],"selling of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"sells":["動詞","販賣（第三人稱單數）"],"send":["動詞","寄送"],"sending":["動詞","寄送（現在分詞）"],"sends":["動詞","寄送（第三人稱單數）"],"sent":["動詞","寄送（過去式）"],"several":["數量詞","幾個；數個"],"shall":["情態助動詞","將；要不要（提議）"],"she":["代名詞","她（主格）"],"short":["形容詞","短的"],"shorter":["形容詞","更短的（比較級）"],"shortest of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"shortly":["副詞","不久；簡短地"],"should":["情態助動詞","應該"],"should to":["錯誤形式","should 後接原形不加 to（干擾項）"],"significance":["名詞","重要性；意義"],"significant":["形容詞","重大的"],"significantly":["副詞","顯著地"],"signify":["動詞","表示；意味"],"since":["介系詞／連接詞","自從；因為"],"smart":["形容詞","聰明的"],"smarter":["形容詞","更聰明的（比較級）"],"smartest":["形容詞","最聰明的（最高級）"],"smartly":["副詞","俐落地"],"so":["連接詞／副詞","所以；如此"],"so that of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"social media strategy":["名詞片語","社群媒體策略"],"sold":["動詞","販賣（過去式）"],"some":["數量詞","一些"],"speak":["動詞","說話"],"speaks":["動詞","說話（第三人稱單數）"],"spoke of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"spoken":["動詞","說（過去分詞）"],"start":["動詞","開始"],"started":["動詞","開始（過去式）"],"starting":["動詞","開始（現在分詞）"],"starts":["動詞","開始（第三人稱單數）"],"strategic":["形容詞","策略性的"],"strategically":["副詞","策略性地"],"strategist":["名詞","策略家"],"strength":["名詞","力量；強項"],"strengthen":["動詞","加強"],"strict":["形容詞","嚴格的"],"stricter":["形容詞","更嚴格的（比較級）"],"strictly":["副詞","嚴格地"],"strictness":["名詞","嚴格"],"stringency":["名詞","嚴格；緊縮"],"stringent":["形容詞","嚴格的"],"stringently":["副詞","嚴格地"],"stringentness":["名詞","嚴格（較少用）"],"strong":["形容詞","強壯的"],"strongly":["副詞","強烈地"],"studied":["動詞","學習（過去式）"],"study":["動詞／名詞","學習；研究"],"studying of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"subject for":["錯誤搭配","錯誤用法（干擾項）；正確為 subject to（受……約束）"],"subject of":["錯誤搭配","錯誤用法（干擾項）；正確為 subject to（受……約束）"],"subject to":["形容詞片語","受……約束；取決於"],"subject with":["錯誤搭配","錯誤用法（干擾項）；正確為 subject to（受……約束）"],"submission":["名詞","提交"],"submissive":["形容詞","順從的"],"submissively":["副詞","順從地"],"submit":["動詞","提交"],"submits":["動詞","提交（第三人稱單數）"],"submitted":["動詞","提交（過去式）"],"submitting":["動詞","提交（現在分詞）"],"submitting is":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"substance":["名詞","物質；實質"],"substantiate":["動詞","證實"],"succeed":["動詞","成功"],"success":["名詞","成功"],"successful":["形容詞","成功的"],"successfully":["副詞","成功地"],"summarize":["動詞","摘要"],"summarized":["動詞","摘要（過去式）"],"summarizing":["動詞","摘要（現在分詞）"],"sunday":["名詞","週日"],"take":["動詞","拿；花費（時間）"],"take attention to":["錯誤搭配","錯誤用法（干擾項）；正確為 pay attention to（注意）"],"taken significant progress":["錯誤搭配","錯誤用法（干擾項）；正確為 made significant progress（取得重大進展）"],"temporarily":["副詞","暫時地"],"temporariness":["名詞","暫時性"],"temporary":["形容詞","暫時的"],"temporize":["動詞","拖延應付"],"ten":["數詞","十"],"than":["連接詞／介系詞","比（比較級後）"],"that":["代名詞／連接詞","那；引導子句"],"the":["冠詞","這／那（定冠詞）"],"the agenda":["名詞片語","議程"],"the budget figures":["名詞片語","預算數字"],"the budget slides":["名詞片語","預算投影片"],"the client list":["名詞片語","客戶名單"],"the contract":["名詞片語","合約"],"the lobby":["名詞片語","大廳"],"the meeting agenda":["名詞片語","會議議程"],"the meeting starts":["子句","會議開始"],"the proposal":["名詞片語","提案"],"the sales charts":["名詞片語","銷售圖表"],"the travel schedule":["名詞片語","旅行行程表"],"the venue":["名詞片語","場地"],"their":["所有格","他們的"],"theirs":["代名詞","他們的（所有格代名詞）"],"them":["代名詞","他們（受格）"],"they":["代名詞","他們（主格）"],"thoroughly is":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"thoroughness":["名詞","徹底；周詳"],"three weeks":["名詞片語","三週"],"through":["介系詞","穿過；透過"],"throughout":["介系詞","遍及；自始至終"],"thursday":["名詞","週四"],"to":["介系詞","到；給（不定詞標記）"],"to baggage claim":["介系詞片語","到行李提領處"],"to complete":["不定詞","去完成"],"to fill of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"to finish":["不定詞","去完成"],"to gate 9":["介系詞片語","到 9 號登機門"],"to launch":["不定詞","去推出／發表"],"to of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"to open":["不定詞","去打開／開幕"],"to read":["不定詞","去閱讀"],"to start":["不定詞","去開始"],"to study":["不定詞","去學習"],"to submit":["不定詞","去提交"],"to work":["不定詞","去工作"],"to work of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"tonight":["副詞／名詞","今晚"],"transparence":["名詞","透明（較少用，常用 transparency）"],"transparency":["名詞","透明度"],"transparent":["形容詞","透明的"],"transparently":["副詞","透明地"],"travel insurance":["名詞片語","旅遊保險"],"tuesday":["名詞","週二"],"twelve":["數詞","十二"],"twenty":["數詞","二十"],"two days":["名詞片語","兩天"],"two for $5":["名詞片語","兩個 5 美元"],"two months":["名詞片語","兩個月"],"unless":["連接詞","除非"],"unless of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"unprecedented":["形容詞","前所未有的"],"unprecedentedness":["名詞","前所未有（較少用）"],"unprecedently":["錯誤形式","非標準副詞形（干擾項）"],"until":["介系詞／連接詞","直到"],"until 10 p.m. daily":["介系詞片語","每天到晚上十點"],"until of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"until to":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"update the software":["動詞片語","更新軟體"],"visit":["動詞／名詞","拜訪"],"visiting":["動詞","拜訪（現在分詞）"],"visits":["動詞／名詞","拜訪（第三人稱／複數）"],"was":["動詞","是（過去式，單數）"],"was prepared":["動詞片語","被準備好（過去被動式）"],"was speaking":["動詞片語","當時正在說（過去進行式）"],"well":["副詞／形容詞","好地；健康的"],"were":["動詞","是（過去式，複數）"],"what":["代名詞","什麼"],"when":["副詞／連接詞","何時；當……時"],"where":["副詞","在哪裡"],"whereas":["連接詞","然而；鑑於"],"which":["代名詞","哪一個；那（關係代名詞）"],"which of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"while":["連接詞","當……時；然而"],"while of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"who":["代名詞","誰（主格）"],"whom":["代名詞","誰（受格）"],"whom of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"whose":["代名詞／所有格","誰的"],"whose of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"will arrive":["動詞片語","將抵達"],"will attend":["動詞片語","將出席"],"will catch":["動詞片語","將趕上／抓住"],"will do":["動詞片語","將做"],"will have finished":["動詞片語","將已經完成（未來完成式）"],"will meet":["動詞片語","將見面／開會"],"will order":["動詞片語","將訂購"],"will send":["動詞片語","將寄送"],"will start":["動詞片語","將開始"],"will submit":["動詞片語","將提交"],"will work":["動詞片語","將工作／運作"],"with":["介系詞","和……一起；用"],"with behalf of":["錯誤搭配","錯誤用法（干擾項）；正確為 on behalf of（代表）"],"with of":["錯誤形式","文法錯誤的干擾形式（不合此題句構，勿當正確用法記）"],"within":["介系詞","在……之內"],"word 與 excel":["名詞片語","Word 與 Excel"],"work":["動詞／名詞","工作"],"work from home":["動詞片語","在家工作"],"worked":["動詞","工作（過去式）"],"worked yesterday":["動詞片語","昨天工作"],"working":["動詞／形容詞","工作（現在分詞）；運作中的"],"works":["動詞／名詞","工作（第三人稱）；作品"],"would":["情態助動詞","會；願意（假設／委婉）"],"would catch":["動詞片語","會趕上／抓住（假設）"],"would have caught":["動詞片語","本來會趕上（過去假設）"],"would order":["動詞片語","會訂購（假設）"],"write":["動詞","寫"],"writes":["動詞","寫（第三人稱單數）"],"writing":["名詞／動詞","寫作"],"written":["動詞","寫（過去分詞）"],"yet":["連接詞／副詞","然而；還（否定／疑問）"],"yoga and painting":["名詞片語","瑜珈與繪畫"],"—":["標點","破折號（無文字選項）"]};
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
  return `<button type="button" class="speak-btn" title="${esc(label || '發音')}" aria-label="聽 ${esc(text)} 發音" data-word="${esc(encodeURIComponent(text))}" onclick="speakWordBtn(event,this)">🔊</button>`;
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
    b.textContent = saved ? '✓ 已在生字本' : '＋ 加入生字本';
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
  main.innerHTML = `<div class="card"><h2>生字本（${saved.length} 詞）</h2>
    <p class="muted">你自己加入的詞組，間隔複習（SRS）反覆練；到期 ${due} 詞。</p>
    <p class="muted small">生字保存在這台裝置這個網址的瀏覽器（localStorage）；換裝置、換網址或清瀏覽器資料不會自動同步，重要詞組請定期匯出備份。</p>
    <div class="btn-row">
      ${saved.length ? '<button class="btn-primary" onclick="startWordbookSrs()">開始複習生字本</button>' : ''}
      <button onclick="exportWordbookAnki()">🃏 匯出 Anki CSV（生字本）</button>
      <button onclick="exportProgress()">⬇ 匯出進度 JSON（含生字本）</button>
      <label class="btn-like">⬆ 匯入進度 JSON<input type="file" accept=".json,application/json" hidden onchange="importProgressFile(this)"></label>
    </div><div id="srsArea"></div></div>
    ${saved.length ? `<div class="card"><table><tr><th>單字</th><th>詞性 / 釋義</th><th>例句</th><th></th></tr>
      ${saved.map((w, i) => `<tr><td><b>${esc(w.word)}</b></td>
        <td>${(w.pos || wordPos(w)) ? esc(w.pos || wordPos(w)) + '<br>' : ''}${esc(w.zh)}</td>
        <td>${w.example ? sentenceAnswerHtml(w.example, '朗讀例句') : ''}</td>
        <td><button class="speak-btn" title="單字發音" onclick="speak(savedWordList()[${i}].word)">🔊</button>
        <button class="speak-btn" onclick="removeWordbook(${i})">移除</button></td></tr>`).join('')}
      </table></div>`
    : '<div class="card"><p class="muted">尚無生字。快速衝刺或模擬試題解答後，點任一選項旁的「＋ 加入生字本」就會收進來。</p></div>'}`;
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

/* hash 路由初始化：所有 views 註冊完畢後才啟動，#wordbook 可直達/書籤/上一頁 */
window.addEventListener('hashchange', () => {
  const view = location.hash.replace(/^#/, '');
  if (views[view] && view !== currentView) go(view);
});
(function initRoute() {
  const view = location.hash.replace(/^#/, '');
  if (views[view]) go(view);
  else {
    try { history.replaceState(null, '', '#home'); } catch (e) {}
    go('home');
  }
})();

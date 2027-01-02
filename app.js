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
  <section class="home-hero">
    <div class="home-hero-left">
      <h1>上班族的英文自習室</h1>
      <p class="home-lead">不用想今天讀什麼。</p>
      <div class="btn-row"><button class="btn-primary" onclick="go('plan')">📅 建立我的計畫</button>
      <button onclick="go('guides')">🧭 練習攻略</button></div>
      <div class="home-steps">
        <div><b>1 選階段</b><span>自評或快篩分流</span></div>
        <div><b>2 做今日任務</b><span>依配比安排</span></div>
        <div><b>3 週檢核升階</b><span>看正確率升階</span></div>
      </div>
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
  </div>` + coreDashboardHtml();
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
  main.innerHTML = `<div class="card"><h2>解題攻略</h2>
    <p class="muted">原創技巧拆解：聽力 Part 1–4 與閱讀 Part 5、7。做完題目後，解析下方可一鍵跳回對應步驟複習；每篇攻略下方也可直接開始該 Part 練習。</p>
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
    <div class="btn-row"><button class="btn-primary" onclick="openWordbook()">開啟生字本</button><button onclick="exportWordbookAnki()">🃏 匯出生字本 Anki CSV</button></div></div>`;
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
 ['📚','#f6c453','#e67e22','核心詞彙'],['🔗','#7fb3d5','#1d6fb8','常用片語'],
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


/* ===== #25 同義詞/反義詞/用法解析（原創整理） ===== */
const WORD_EXTRA = {"adapt":{"a":[["resist","v.","抗拒改變"]],"s":[["adjust","v.","調整適應"],["get used to","v. phr.","習慣於"],["acclimate","v.","適應環境"]],"u":"adapt to＋名詞表適應新規範，如遠距政策；adapt A for B 則是改造用途。"},"bill":{"a":[],"s":[["invoice","n.","發票；請款單"],["statement","n.","對帳單"],["charge","n.","收費金額"]],"u":"pay the electricity bill 繳電費；作動詞是開帳單。"},"bulk":{"a":[["retail","adj.","零售的"],["small-scale","adj.","小批量的"]],"s":[["wholesale","adj.","批發的"],["large quantity","n. phr.","大批量"]],"u":"buy in bulk 大量購買；bulk order 大批訂單。"},"cash":{"a":[["credit","n.","信用付款；賒帳"]],"s":[["currency","n.","貨幣"],["funds","n.","資金"],["money","n.","金錢"]],"u":"accept cash 收現金，與 pay by card 對照。"},"copy":{"a":[["original","n.","原件；正本"]],"s":[["duplicate","n.","複本"],["replica","n.","複製品"],["printout","n.","列印本"]],"u":"keep a copy 留副本，勿與 original 正本混淆。"},"cost":{"a":[],"s":[["expense","n.","支出；費用"],["price","n.","價格"],["outlay","n.","開銷"]],"u":"shipping cost 運費；作動詞表花費多少錢。"},"deal":{"a":[],"s":[["agreement","n.","協議"],["transaction","n.","交易"],["contract","n.","合約"]],"u":"sign/close a deal 簽約成交；deal with 是處理。"},"debt":{"a":[],"s":[["liability","n.","負債"],["amount owed","n. phr.","欠款金額"]],"u":"pay off debt 還清債務；in debt 表負債中。"},"deed":{"a":[],"s":[["title document","n. phr.","產權文件"],["legal document","n. phr.","法律文件"]],"u":"sign the deed 簽契據，須在公證人面前進行。"},"demo":{"a":[],"s":[["demonstration","n.","示範演示"],["presentation","n.","簡報展示"],["trial","n.","試用"]],"u":"give a live demo 現場演示，demo 是縮寫。"},"edit":{"a":[],"s":[["revise","v.","修訂"],["correct","v.","改正"],["proofread","v.","校對"]],"u":"edit the proposal 寄出前修訂；edit out 刪段落。"},"fan":{"a":[],"s":[["ventilator","n.","通風設備"],["blower","n.","送風機"]],"u":"turn on the fan 開風扇；fan 另義為粉絲。"},"fine":{"a":[["reward","n.","獎勵"]],"s":[["penalty","n.","罰則；罰金"],["charge","n.","罰款金額"]],"u":"receive a fine for parking 因停車受罰；fine 亦好的。"},"focus":{"a":[["ignore","v.","忽視"],["neglect","v.","忽略"]],"s":[["concentrate on","v. phr.","專注於"],["emphasize","v.","強調"],["prioritize","v.","優先處理"]],"u":"focus on improving 專注改善，on 後加動名詞。"},"fund":{"a":[],"s":[["capital","n.","資本"],["reserves","n.","儲備金"],["financing","n.","融資資金"]],"u":"retirement fund 退休基金；funds 泛指資金。"},"gala":{"a":[],"s":[["charity event","n. phr.","慈善活動"],["ball","n.","舞會"],["banquet","n.","宴會"]],"u":"charity gala 慈善晚會門票售罄 sell out。"},"host":{"a":[["guest","n.","賓客"]],"s":[["presenter","n.","主持人"],["organizer","n.","主辦方"],["emcee","n.","司儀"]],"u":"host 歡迎來賓並介紹講者；作動詞 host an event 是主辦活動。"},"item":{"a":[],"s":[["product","n.","產品"],["article","n.","物品"],["object","n.","物件"]],"u":"item in three colors 商品有三色；亦指議程項。"},"law":{"a":[],"s":[["regulation","n.","法規"],["statute","n.","成文法"],["rule","n.","規則"]],"u":"law requires businesses to… 法律要求企業做。"},"leak":{"a":[],"s":[["drip","n.","滴漏"],["spill","n.","溢漏"]],"u":"leak under the sink 水槽下漏水；亦洩漏資料。"},"load":{"a":[["unload","v.","卸貨"]],"s":[["pack","v.","打包裝載"],["fill","v.","裝滿"],["pile","v.","堆放"]],"u":"load boxes onto the truck 把箱子裝上卡車。"},"loan":{"a":[],"s":[["advance","n.","預支款；貸款"],["credit","n.","信貸"],["mortgage","n.","房貸"]],"u":"apply for a bank loan 申請銀行貸款。"},"memo":{"a":[],"s":[["memorandum","n.","備忘錄全稱"],["notice","n.","通知"],["note","n.","便條"]],"u":"memo outlines policy 備忘錄概述公司新政策。"},"net":{"a":[["gross","adj.","毛額的；未扣除的"]],"s":[["after deductions","adj. phr.","扣除後的"],["final","adj.","最終的"]],"u":"net profit 是扣除成本稅費後的淨利，與 gross profit 毛利相對。"},"norm":{"a":[["exception","n.","例外"]],"s":[["standard","n.","標準"],["convention","n.","慣例"],["custom","n.","習俗"]],"u":"be the norm 是常態；social norms 社會規範。"},"pain":{"a":[["relief","n.","舒緩"],["comfort","n.","舒適"]],"s":[["ache","n.","痠痛"],["discomfort","n.","不適"],["soreness","n.","痠痛感"]],"u":"feel pain 描述疼痛位置；chest pain 胸痛。"},"perk":{"a":[["drawback","n.","缺點"]],"s":[["benefit","n.","福利"],["bonus","n.","額外好處"],["privilege","n.","特權待遇"]],"u":"free lunch is a perk 免費午餐屬員工福利。"},"plug":{"a":[],"s":[["connector","n.","連接頭"],["stopper","n.","塞子"]],"u":"pull the plug out 拔插頭；plug in 插電源。"},"rack":{"a":[],"s":[["stand","n.","架子"],["shelf","n.","層架"],["display stand","n. phr.","陳列架"]],"u":"hang on the rack 掛入口衣架；亦伺服器機架。"},"RSVP":{"a":[],"s":[["respond","v.","回覆"],["reply","v.","答覆"],["confirm attendance","v. phr.","確認出席"]],"u":"RSVP by Monday 是週一前回覆出席與否，好確認座位餐點，邀請函常見。"},"sale":{"a":[["purchase","n.","購買"]],"s":[["promotion","n.","促銷"],["clearance","n.","清倉特賣"],["discount event","n. phr.","折扣活動"]],"u":"on sale 特價中；for sale 待售中，勿混淆。"},"slip":{"a":[],"s":[["receipt","n.","收據"],["voucher","n.","憑證"],["record","n.","單據紀錄"]],"u":"keep the slip 保留單據退款；slip 另義滑倒。"},"spam":{"a":[],"s":[["junk mail","n. phr.","垃圾郵件"],["unsolicited mail","n. phr.","未經請求郵件"]],"u":"spam filter 把垃圾郵件分到另一資料夾。"},"sue":{"a":[],"s":[["file a lawsuit","v. phr.","提起訴訟"],["take legal action","v. phr.","採取法律行動"],["litigate","v.","打官司"]],"u":"sue A for damages 控告求償，固定句型。"},"swap":{"a":[["keep","v.","保留"]],"s":[["exchange","v.","交換"],["trade","v.","換取"],["replace","v.","更換"]],"u":"swap A for B 以舊換大一號尺寸的襯衫。"},"tag":{"a":[],"s":[["label","n.","標籤"],["price tag","n. phr.","價格牌"],["sticker","n.","貼紙標籤"]],"u":"check the tag 看衣物標籤的洗滌說明。"},"tax":{"a":[],"s":[["levy","n.","課稅"],["duty","n.","關稅；稅捐"],["charge","n.","稅費"]],"u":"calculate the tax owed 是計算應繳稅額；tax 作動詞表對…課稅。"},"tip":{"a":[],"s":[["gratuity","n.","小費正式說法"],["extra payment","n. phr.","額外付款"]],"u":"leave a tip 留小費；tip 另義實用訣竅。"},"achieve":{"a":[["fail","v.","失敗"],["miss","v.","未達成"]],"s":[["accomplish","v.","完成達成"],["attain","v.","達到"],["reach","v.","抵達目標"]],"u":"achieve a target 達成季目標，常搭配 goal／result。"},"acquit":{"a":[["convict","v.","定罪"]],"s":[["clear","v.","洗清罪名"],["exonerate","v.","證明無罪"],["absolve","v.","免除罪責"]],"u":"acquit the defendant 宣判被告無罪，與 convict 相對。"},"adjust":{"a":[],"s":[["modify","v.","修改調整"],["alter","v.","變更"],["adapt","v.","適應調整"]],"u":"adjust the schedule 調整交貨時程；adjust to 是適應。"},"advise":{"a":[["discourage","v.","勸阻"]],"s":[["recommend","v.","建議"],["counsel","v.","諮詢建議"],["suggest","v.","提議"]],"u":"advise us on costs 就成本給建議；advise A to V。"},"affect":{"a":[["leave unaffected","v. phr.","不造成影響"]],"s":[["influence","v.","影響"],["impact","v.","衝擊影響"],["alter","v.","改變"]],"u":"affect costs 影響成本；affect 動詞、effect 多名詞。"},"allocate":{"a":[["withhold","v.","扣留不撥"],["retain","v.","保留"]],"s":[["assign","v.","分派"],["distribute","v.","分配"],["allot","v.","撥給"]],"u":"allocate staff to desk 增派人力，allocate A to B。"},"apparent":{"a":[["unclear","adj.","不清楚的"],["hidden","adj.","隱藏的"]],"s":[["obvious","adj.","明顯的"],["clear","adj.","清楚的"],["evident","adj.","顯而易見的"]],"u":"it became apparent that… 明顯發現需更多時間。"},"approach":{"a":[],"s":[["method","n.","方法"],["strategy","n.","策略"],["technique","n.","技巧"]],"u":"a flexible approach 彈性作法；作動詞是接近／著手。"},"aspect":{"a":[],"s":[["side","n.","面向"],["feature","n.","特點"],["dimension","n.","層面"]],"u":"one aspect of the decision 只是決策的一個層面。"},"assign":{"a":[],"s":[["allocate","v.","分配"],["designate","v.","指定"],["appoint","v.","指派任命"]],"u":"assign tasks to members 分派任務，assign A to B。"},"assume":{"a":[["confirm","v.","確認屬實"]],"s":[["suppose","v.","假設"],["presume","v.","推定"],["expect","v.","預期"]],"u":"do not assume it arrived 勿假設已收到，先確認。"},"asthma":{"a":[],"s":[["breathing disorder","n. phr.","呼吸道疾病"]],"u":"students with asthma 氣喘學生需備應變計畫。"},"attach":{"a":[["detach","v.","拆下分離"],["remove","v.","移除"]],"s":[["enclose","v.","隨函附上"],["append","v.","附加"],["fasten","v.","固定繫上"]],"u":"attach the report to email 附報告，名詞 attachment。"},"attempt":{"a":[["give up","v. phr.","放棄"]],"s":[["try","v.","嘗試"],["endeavor","v.","努力嘗試"],["seek","v.","設法"]],"u":"attempt to repair 嘗試維修，較 try 正式。"},"attitude":{"a":[],"s":[["outlook","n.","看法心態"],["mindset","n.","思維模式"],["approach","n.","處事態度"]],"u":"positive attitude 正面態度；attitude toward 對…態度。"},"average":{"a":[],"s":[["mean","n.","平均值"],["typical","adj.","典型的"],["ordinary","adj.","普通的"]],"u":"average response time 平均回覆時間；on average 平均。"},"award":{"a":[["penalty","n.","處罰"]],"s":[["prize","n.","獎項"],["honor","n.","榮譽"],["recognition","n.","表彰"]],"u":"receive an award for service 因服務獲獎。"},"aware":{"a":[["unaware","adj.","未察覺的"],["ignorant","adj.","不知情的"]],"s":[["conscious","adj.","意識到的"],["informed","adj.","知情的"],["mindful","adj.","留意的"]],"u":"be aware of procedures 知悉新程序，後接名詞。"},"bakery":{"a":[],"s":[["bake shop","n. phr.","烘焙店"],["pastry shop","n. phr.","糕點店"]],"u":"bakery 賣新鮮麵包；baker 是麵包師，勿混淆。"},"ballot":{"a":[],"s":[["vote","n.","投票"],["ballot paper","n. phr.","選票"]],"u":"cast a ballot 投票選主席，cast 表投下選票。"},"banner":{"a":[],"s":[["advertisement","n.","廣告"],["sign","n.","標誌橫幅"],["poster","n.","海報"]],"u":"banner on the homepage 推廣限時優惠，網站橫幅廣告常見於頁首。"},"behalf":{"a":[],"s":[["representing","prep. phr.","代表"],["in place of","prep. phr.","代替"]],"u":"on behalf of the department 是代表整個部門領獎，固定片語勿拆。"},"breach":{"a":[["compliance","n.","遵守"],["fulfillment","n.","履行"]],"s":[["violation","n.","違反"],["infringement","n.","侵害違規"],["failure to comply","n. phr.","未遵守"]],"u":"breach of contract 是違約，逾期交貨可能構成，法律商務高頻搭配。"},"brick":{"a":[],"s":[["building block","n. phr.","建築磚塊"]],"u":"made of red brick 是紅磚建造，材質作不可數名詞，不加 a。"},"brunch":{"a":[],"s":[["late breakfast","n. phr.","晚吃的早餐"],["mid-morning meal","n. phr.","上午餐"]],"u":"serve brunch on Sundays 週日供應早午餐。"},"buffet":{"a":[],"s":[["self-service meal","n. phr.","自助餐"],["smorgasbord","n.","豐盛自助餐"]],"u":"served as a buffet 自助式供應，客人自行取餐。"},"bundle":{"a":[["unbundle","v.","拆開銷售"],["separate","v.","分開"]],"s":[["package","v.","打包銷售"],["combine","v.","組合"],["tie together","v. phr.","綁在一起"]],"u":"bundle A with B 搭售，如印表機配墨水匣。"},"bureau":{"a":[],"s":[["agency","n.","機構局處"],["department","n.","部門"],["office","n.","辦公室；處"]],"u":"bureau issued guidelines 是該局發布指引給農民，多指政府單位。"},"buy-in":{"a":[["resistance","n.","抗拒"],["opposition","n.","反對"]],"s":[["support","n.","支持"],["acceptance","n.","認同接受"],["commitment","n.","投入承諾"]],"u":"need buy-in from heads 需主管認同支持才推動。"},"buyer":{"a":[["seller","n.","賣家"],["vendor","n.","供應商"]],"s":[["purchaser","n.","購買者"],["customer","n.","顧客"],["procurement officer","n. phr.","採購人員"]],"u":"buyer negotiated lower price 是採購談到辦公椅大批訂單低價。"},"capable":{"a":[["incapable","adj.","無能力的"],["unable","adj.","無法做到的"]],"s":[["competent","adj.","能幹的"],["able","adj.","能夠的"],["qualified","adj.","合格勝任的"]],"u":"capable of managing 能管多專案，of 後加動名詞。"},"carbon":{"a":[],"s":[["carbon emissions","n. phr.","碳排放"]],"u":"reduce carbon emissions 減碳排，by 2030 表期限。"},"caucus":{"a":[],"s":[["meeting","n.","會議"],["discussion group","n. phr.","討論小組"],["committee session","n. phr.","委員會會議"]],"u":"brief caucus 回談判桌前先開核心小組會。"},"census":{"a":[],"s":[["population count","n. phr.","人口統計"],["survey","n.","調查"]],"u":"conduct a census 每十年做人口普查。"},"client":{"a":[],"s":[["customer","n.","顧客"],["patron","n.","常客；贊助者"],["account","n.","客戶帳戶"]],"u":"client 要大批折扣，偏專業服務的客戶關係。"},"commit":{"a":[["withhold","v.","保留不投入"],["withdraw","v.","撤回"]],"s":[["pledge","v.","承諾投入"],["allocate","v.","撥出"],["devote","v.","致力投入"]],"u":"commit funds to training 投入培訓；commit to 承諾。"},"compare":{"a":[],"s":[["contrast","v.","對照"],["evaluate","v.","評估比較"],["examine","v.","檢視"]],"u":"compare A with B 會前比較兩份提案優劣。"},"comply":{"a":[["violate","v.","違反"],["disobey","v.","不服從"]],"s":[["obey","v.","服從遵守"],["follow","v.","遵循"],["adhere to","v. phr.","遵守"]],"u":"comply with safety rules 遵守安全規則，固定搭配。"},"concern":{"a":[["reassurance","n.","安心保證"],["relief","n.","寬慰"]],"s":[["worry","n.","擔憂"],["anxiety","n.","焦慮"],["issue","n.","關切議題"]],"u":"a major concern 主要擔憂；concern for 關切對象。"},"consider":{"a":[["ignore","v.","忽視"],["disregard","v.","不理會"]],"s":[["think about","v. phr.","思考"],["review","v.","審視"],["weigh","v.","權衡"]],"u":"consider options before signing 簽前考慮選項。"},"consist":{"a":[],"s":[["comprise","v.","包含組成"],["be made up of","v. phr.","由…組成"],["include","v.","包括"]],"u":"consist of five managers 由五位經理組成。"},"constant":{"a":[["occasional","adj.","偶爾的"],["intermittent","adj.","間歇的"]],"s":[["continuous","adj.","持續的"],["ongoing","adj.","進行中的"],["steady","adj.","穩定的"]],"u":"constant communication 持續溝通使專案準時。"},"crowd":{"a":[["individual","n.","個人"]],"s":[["gathering","n.","聚集人群"],["audience","n.","觀眾"],["throng","n.","大群人"]],"u":"a large crowd gathered 大批群眾聚在劇院外。"},"crucial":{"a":[["unimportant","adj.","不重要的"],["minor","adj.","次要的"]],"s":[["critical","adj.","關鍵的"],["essential","adj.","必要的"],["vital","adj.","至關重要的"]],"u":"crucial to trust 對客戶信任至關重要。"},"current":{"a":[["outdated","adj.","過時的"],["former","adj.","前任的"]],"s":[["present","adj.","目前的"],["latest","adj.","最新的"],["up-to-date","adj.","最新版的"]],"u":"current version 現行版表格，勿交過時舊版。"},"cursor":{"a":[],"s":[["pointer","n.","指標游標"],["indicator","n.","指示標記"]],"u":"move the cursor 移動游標到文件頂端再點選。"},"debate":{"a":[["consensus","n.","共識"],["agreement","n.","協議一致"]],"s":[["discussion","n.","討論"],["argument","n.","辯論"],["deliberation","n.","審議"]],"u":"debate about expansion 辯論是否擴海外市場。"},"decline":{"a":[["increase","v.","增加"],["rise","v.","上升"]],"s":[["decrease","v.","減少"],["drop","v.","下降"],["fall","v.","下跌"]],"u":"profits decline 利潤下滑；decline 亦婉拒邀請。"},"delete":{"a":[["add","v.","新增"],["restore","v.","還原"]],"s":[["remove","v.","移除"],["erase","v.","抹除"],["clear","v.","清除"]],"u":"delete outdated files 刪除共用夾過時檔案。"},"dental":{"a":[],"s":[["oral","adj.","口腔的"],["tooth-related","adj.","牙齒相關的"]],"u":"dental coverage 全職員工的牙科保險給付。"},"depend":{"a":[["be independent of","v. phr.","不受…影響"]],"s":[["rely on","v. phr.","依靠"],["be determined by","v. phr.","由…決定"]],"u":"depend on quantity 取決於訂購量，固定搭配。"},"despite":{"a":[["because of","prep. phr.","由於"]],"s":[["in spite of","prep. phr.","儘管"],["regardless of","prep. phr.","不論"],["notwithstanding","prep.","儘管"]],"u":"despite the rain 儘管下雨；後接名詞非子句。"},"detail":{"a":[["overview","n.","總覽"],["summary","n.","摘要"]],"s":[["particular","n.","具體事項"],["point","n.","要點"],["specification","n.","規格細節"]],"u":"every detail 合約每細節；in detail 詳盡地。"},"differ":{"a":[["agree","v.","同意一致"],["match","v.","相符"]],"s":[["vary","v.","有所不同"],["diverge","v.","分歧"],["disagree","v.","意見不同"]],"u":"opinions differ on… 對擴張意見不一。"},"dosage":{"a":[],"s":[["dose","n.","一劑量"],["prescribed amount","n. phr.","處方劑量"]],"u":"change the dosage 改劑量前先詢問藥師。"},"effort":{"a":[["inaction","n.","不作為"]],"s":[["attempt","n.","嘗試"],["exertion","n.","費力付出"],["work","n.","努力工作"]],"u":"make an effort to V 努力做；thanks to…effort。"},"enable":{"a":[["prevent","v.","阻止"],["hinder","v.","妨礙"]],"s":[["allow","v.","允許使能"],["permit","v.","許可"],["make possible","v. phr.","使成為可能"]],"u":"enable staff to work from home 使能居家辦公。"},"energy":{"a":[["fatigue","n.","疲勞"],["exhaustion","n.","筋疲力盡"]],"s":[["stamina","n.","體力耐力"],["vigor","n.","活力"],["power","n.","能量"]],"u":"short walk gives me energy 是午餐後散步補精力應付下午會議。"},"ensure":{"a":[["jeopardize","v.","危及"],["neglect","v.","疏忽"]],"s":[["make sure","v. phr.","確保"],["guarantee","v.","保證"],["confirm","v.","確認"]],"u":"ensure that doors are locked 確保門已鎖好。"},"entire":{"a":[["partial","adj.","部分的"]],"s":[["whole","adj.","整體的"],["complete","adj.","完整的"],["total","adj.","全部的"]],"u":"entire office 全辦公室假期關閉，無一例外。"},"escrow":{"a":[],"s":[["trust account","n. phr.","信託託管帳戶"],["held deposit","n. phr.","託管押金"]],"u":"held in escrow 押金託管至交易完成為止。"},"exit":{"a":[["entrance","n.","入口"]],"s":[["way out","n. phr.","出口通道"],["doorway","n.","門口"],["departure point","n. phr.","離開處"]],"u":"nearest exit 緊急走最近出口，與 entrance 相對。"},"factor":{"a":[],"s":[["element","n.","要素"],["consideration","n.","考量"],["variable","n.","變數"]],"u":"important factor in choosing 選供應商的重要因素。"},"faucet":{"a":[],"s":[["tap","n.","水龍頭（英式）"],["spigot","n.","龍頭"]],"u":"leaking faucet 漏水的水龍頭須維修更換。"},"ferry":{"a":[],"s":[["boat","n.","船"],["shuttle boat","n. phr.","接駁渡船"]],"u":"ferry departs from… 渡輪自主要碼頭出發。"},"fever":{"a":[],"s":[["high temperature","n. phr.","高燒"],["elevated temperature","n. phr.","體溫升高"]],"u":"have a high fever 因高燒在家休息。"},"fiscal":{"a":[],"s":[["financial","adj.","財務的"],["budgetary","adj.","預算的"]],"u":"fiscal year 會計年度，例句十二月結束。"},"flavor":{"a":[["blandness","n.","淡而無味"]],"s":[["taste","n.","味道"],["savor","n.","風味"]],"u":"rich flavor with herbs 加香草後風味濃郁。"},"flyer":{"a":[],"s":[["leaflet","n.","傳單"],["handbill","n.","散發傳單"],["pamphlet","n.","小冊子"]],"u":"hand out a flyer 發傳單宣傳開幕折扣。"},"former":{"a":[["current","adj.","現任的"],["present","adj.","現在的"]],"s":[["previous","adj.","先前的"],["past","adj.","過去的"]],"u":"former manager 前經理，現任職顧問公司。"},"fulfill":{"a":[["fail to meet","v. phr.","未能履行"],["break","v.","違背"]],"s":[["complete","v.","完成"],["carry out","v. phr.","履行執行"],["satisfy","v.","滿足"]],"u":"fulfill the order within a week 是在一週內履行訂單交貨。"},"garage":{"a":[],"s":[["carport","n.","車棚"],["parking space","n. phr.","停車位"]],"u":"garage for two cars 附雙車位車庫，房產用語。"},"haggle":{"a":[["pay full price","v. phr.","付原價"]],"s":[["bargain","v.","討價還價"],["negotiate","v.","談判議價"]],"u":"haggle over discounts 為大批折扣討價還價。"},"huddle":{"a":[],"s":[["brief meeting","n. phr.","簡短會議"],["team meeting","n. phr.","團隊會議"],["gathering","n.","聚集商議"]],"u":"morning huddle 晨間短會訂目標、快速同步。"},"hybrid":{"a":[["in-person only","adj. phr.","純實體的"],["online-only","adj.","純線上的"]],"s":[["mixed","adj.","混合的"],["combined","adj.","結合的"],["blended","adj.","融合的"]],"u":"hybrid event 結合實體與線上場次，疫情後會議常見形式。"},"imply":{"a":[["state explicitly","v. phr.","明確說明"]],"s":[["suggest","v.","暗示意味"],["indicate","v.","顯示"],["hint","v.","暗示"]],"u":"imply the deadline may change 暗示期限可能變。"},"inbox":{"a":[["outbox","n.","寄件匣"]],"s":[["mailbox","n.","信箱"],["message folder","n. phr.","訊息資料夾"]],"u":"clear her inbox 每早清空收件匣處理郵件。"},"insist":{"a":[["yield","v.","讓步"],["concede","v.","退讓承認"]],"s":[["demand","v.","堅決要求"],["require","v.","要求"],["maintain","v.","堅持主張"]],"u":"insist on confirmation 堅持出貨前書面確認。"},"invent":{"a":[["imitate","v.","模仿"],["copy","v.","複製抄襲"]],"s":[["create","v.","創造"],["devise","v.","設計想出"],["design","v.","設計"]],"u":"invent a cheaper battery 是發明更便宜電池，強調首創而非改良。"},"invite":{"a":[["exclude","v.","排除在外"]],"s":[["ask","v.","邀請"],["welcome","v.","歡迎邀請"]],"u":"invite suppliers to… 邀供應商參加發表會。"},"judge":{"a":[["contestant","n.","參賽者"]],"s":[["evaluator","n.","評審者"],["panelist","n.","評審團成員"],["adjudicator","n.","裁決者"]],"u":"judge evaluated… 評審依創意與潛力評分。"},"kiosk":{"a":[],"s":[["booth","n.","攤位"],["stand","n.","攤台"],["self-service terminal","n. phr.","自助服務機"]],"u":"kiosk 印登機證，位於報到櫃台旁自助使用。"},"laptop":{"a":[["desktop","n.","桌上型電腦"]],"s":[["notebook computer","n. phr.","筆記型電腦"],["portable computer","n. phr.","可攜式電腦"]],"u":"bring your laptop to training 是帶筆電參加明日訓練課程。"},"ledger":{"a":[],"s":[["account book","n. phr.","帳簿"],["record book","n. phr.","紀錄簿"],["journal","n.","日記帳"]],"u":"general ledger 總分類帳，月底記錄所有交易。"},"liable":{"a":[["exempt","adj.","豁免的"]],"s":[["responsible","adj.","應負責的"],["accountable","adj.","須負責的"],["obligated","adj.","有義務的"]],"u":"liable for damages 未警告風險須負賠償責任。"},"lineup":{"a":[],"s":[["roster","n.","名單陣容"],["program","n.","節目表"],["list of performers","n. phr.","演出者名單"]],"u":"festival lineup 音樂節陣容含在地樂團。"},"lounge":{"a":[],"s":[["waiting room","n. phr.","等候室"],["rest area","n. phr.","休息區"],["VIP room","n. phr.","貴賓室"]],"u":"use the lounge 商務旅客可用貴賓休息室。"},"manual":{"a":[["automatic","adj.","自動的"]],"s":[["handbook","n.","手冊"],["guidebook","n.","指南手冊"],["hands-on","adj.","手動操作的"]],"u":"read the manual 指讀手冊；manual work 為手動作業。"},"margin":{"a":[],"s":[["profit margin","n.","利潤率"],["edge","n.","邊緣；微小優勢"],["allowance","n.","容許額度"]],"u":"profit margin 指利潤率，squeeze the margin 表被壓縮。"},"marker":{"a":[],"s":[["whiteboard marker","n.","白板筆"],["felt-tip pen","n.","簽字筆"],["indicator","n.","指標；標誌"]],"u":"文具義常與 run out of ink 搭配；抽象義可指判斷進度的標誌或指標。"},"markup":{"a":[["discount","n.","折扣"],["markdown","n.","降價"]],"s":[["price increase","n.","加價"],["surcharge","n.","附加費"],["margin","n.","加成利潤"]],"u":"apply a markup 指成本加價，與 markdown 降價相反。"},"mayor":{"a":[],"s":[["city mayor","n.","市長"],["municipal leader","n.","市政首長"]],"u":"指市政府首長，常接 announce plans 宣布市政計畫。"},"member":{"a":[["nonmember","n.","非會員"],["guest","n.","訪客；來賓"]],"s":[["membership holder","n.","持會員身分者"],["participant","n.","參與成員"],["affiliate","n.","附屬成員"]],"u":"each member 後接單數動詞；member of 表隸屬組織。"},"mental":{"a":[["physical","adj.","身體的；實體的"]],"s":[["psychological","adj.","心理的"],["emotional","adj.","情緒的"],["intellectual","adj.","智力的"]],"u":"mental health 為固定搭配指心理健康，修飾抽象狀態而非身體狀況。"},"method":{"a":[],"s":[["approach","n.","方法；做法"],["technique","n.","技巧；手法"],["procedure","n.","程序"]],"u":"method of doing 表做事方式，常強調省時或降成本。"},"mobile":{"a":[["stationary","adj.","固定的"],["landline","n.","市內電話"]],"s":[["portable","adj.","可攜式的"],["cell phone","n.","手機"],["movable","adj.","可移動的"]],"u":"mobile device 指行動裝置；名詞義在英式可指手機。"},"mockup":{"a":[["finished product","n.","成品"]],"s":[["prototype","n.","原型"],["model","n.","模型"],["sample design","n.","設計樣稿"]],"u":"build/create a mockup 指先做模型驗證設計，尚非可量產的成品。"},"modify":{"a":[["keep unchanged","v.","保持不變"],["preserve","v.","保留原狀"]],"s":[["adjust","v.","調整"],["revise","v.","修訂"],["alter","v.","改變"]],"u":"modify the design 表依回饋微調，較 change 正式。"},"module":{"a":[],"s":[["unit","n.","單元；組件"],["component","n.","零件；組成部分"],["section","n.","章節單元"]],"u":"指可獨立更換的模組，each module 後接單數動詞。"},"muscle":{"a":[],"s":[["muscle tissue","n.","肌肉組織"],["strength","n.","力量"]],"u":"muscle soreness 指肌肉痠痛，伸展有助預防發生。"},"notify":{"a":[],"s":[["inform","v.","告知"],["alert","v.","提醒；警示"],["advise","v.","通知；建議"]],"u":"notify sb. of sth. 表通知某人某事，勿加 to。"},"online":{"a":[["offline","adj./adv.","離線的"],["in person","adv.","親自到場"]],"s":[["on the internet","adv.","在網路上"],["web-based","adj.","網路版的"],["digital","adj.","數位的"]],"u":"track orders online 表上網查詢；亦作形容詞修飾名詞。"},"oppose":{"a":[["support","v.","支持"],["favor","v.","贊成"]],"s":[["object to","v.","反對"],["resist","v.","抵制"],["be against","v.","反對"]],"u":"oppose 直接接受詞或動名詞，如 oppose moving。"},"outage":{"a":[["restoration","n.","恢復供應"]],"s":[["blackout","n.","停電"],["interruption","n.","中斷"],["service disruption","n.","服務中斷"]],"u":"power outage 指停電，brief outage 表短暫中斷。"},"prize":{"a":[["penalty","n.","處罰"]],"s":[["award","n.","獎項"],["reward","n.","獎勵"],["trophy","n.","獎盃"]],"u":"win a prize 表得獎；cash prize 為現金獎。"},"quota":{"a":[],"s":[["target","n.","目標額"],["allocation","n.","分配額"],["limit","n.","限額"]],"u":"exceed a sales quota 表銷售超額，quota 為定額。"},"rally":{"a":[],"s":[["gathering","n.","集會"],["demonstration","n.","示威集會"],["assembly","n.","集會；大會"]],"u":"hold a rally 表舉行造勢集會，股價反彈亦可用。"},"relax":{"a":[["tense up","v.","緊繃"],["stress out","v.","感到壓力大"]],"s":[["unwind","v.","放鬆身心"],["rest","v.","休息"],["take it easy","v.","放輕鬆"]],"u":"sit down to relax 表坐下休息放鬆，後不接受詞時為不及物用法。"},"reply":{"a":[["ignore","v.","不理會"]],"s":[["respond","v.","回應"],["answer","v.","回答"],["write back","v.","回信"]],"u":"reply to an email 須加 to，表回覆電子郵件。"},"size":{"a":[],"s":[["dimension","n.","尺寸"],["measurement","n.","量測值"],["scale","n.","規模"]],"u":"in a smaller size 表小一號，購衣詢問尺寸常用。"},"spicy":{"a":[["mild","adj.","不辣的；溫和的"],["bland","adj.","清淡無味的"]],"s":[["hot","adj.","辣的"],["peppery","adj.","胡椒辛辣的"],["seasoned","adj.","調味重的"]],"u":"less spicy 表辣度降低，點餐時 tell your server 說明口味偏好。"},"usher":{"a":[],"s":[["attendant","n.","服務人員"],["guide","n.","引導人員"],["escort","n.","陪同引導者"]],"u":"usher sb. to a seat 表引領入座，劇院與婚禮場合常見此職稱。"},"valid":{"a":[["invalid","adj.","無效的"],["expired","adj.","已過期的"]],"s":[["effective","adj.","有效的"],["legitimate","adj.","合法有效的"],["current","adj.","現行有效的"]],"u":"remain valid for six months 表效期剩六個月，證件與票券常用。"},"venue":{"a":[],"s":[["location","n.","地點"],["site","n.","場地"],["place","n.","場所"]],"u":"venue for a conference 表會議場地，較 place 正式。"},"veto":{"a":[["approve","v.","批准"],["endorse","v.","背書支持"]],"s":[["reject","v.","否決"],["block","v.","阻擋通過"],["turn down","v.","拒絕"]],"u":"threaten to veto a budget 表揚言否決預算案。"},"virus":{"a":[],"s":[["germ","n.","病菌"],["malware","n.","惡意軟體"],["infection","n.","感染"]],"u":"電腦與生物皆可用 virus；antivirus software 指防毒軟體，勿拆寫。"},"visa":{"a":[],"s":[["entry permit","n.","入境許可"],["travel document","n.","旅行證件"]],"u":"apply for a visa 表申請簽證，須加 for；效期與入境次數常一併說明。"},"void":{"a":[["valid","adj.","有效的"],["binding","adj.","具約束力的"]],"s":[["invalid","adj.","無效的"],["null","adj.","無效的"],["cancel","v.","使作廢"]],"u":"be void if... 表條件觸發即失效；null and void 為合約固定片語。"},"vote":{"a":[["abstain","v.","棄權"]],"s":[["cast a ballot","v.","投票"],["elect","v.","選出"],["ballot","n.","選票；投票"]],"u":"vote for/against 表投贊成或反對票，勿混淆。"},"voter":{"a":[["candidate","n.","候選人"]],"s":[["elector","n.","選舉人"],["constituent","n.","選民；選區居民"]],"u":"each voter 後接單數動詞；polling station 為投票所，須出示證件。"},"waive":{"a":[["enforce","v.","強制執行"],["impose","v.","徵收；強加"]],"s":[["forgo","v.","放棄"],["exempt","v.","免除"],["drop","v.","取消收取"]],"u":"waive a fee/right 表免除費用或放棄權利，銀行與合約情境常見。"},"waste":{"a":[["conserve","v.","節約"],["recycle","v.","回收利用"]],"s":[["garbage","n.","垃圾"],["refuse","n.","廢棄物"],["squander","v.","浪費"]],"u":"sort waste 表分類廢棄物；waste time 則指浪費。"},"wound":{"a":[["healing","n.","癒合"]],"s":[["injury","n.","傷害"],["cut","n.","割傷"],["sore","n.","潰瘍；傷處"]],"u":"keep the wound clean 表保持傷口清潔並包紮。"},"yield":{"a":[["loss","n.","損失"]],"s":[["output","n.","產量"],["production rate","n.","生產率"],["return","n.","收益"]],"u":"製程 yield 指良率或產出率，improve the yield 表調整參數提升產出。"},"acquire":{"a":[["sell","v.","出售"],["lose","v.","失去"]],"s":[["obtain","v.","取得"],["purchase","v.","購得"],["gain","v.","獲得"]],"u":"acquire equipment 表購得設備，較 buy 更正式。"},"additional":{"a":[["less","adj.","較少的"]],"s":[["extra","adj.","額外的"],["further","adj.","進一步的"],["supplementary","adj.","補充的"]],"u":"additional information 表額外資訊，置於名詞前。"},"adequate":{"a":[["inadequate","adj.","不足的"],["insufficient","adj.","不充分的"]],"s":[["sufficient","adj.","足夠的"],["enough","adj.","足夠的"],["satisfactory","adj.","令人滿意的"]],"u":"adequate space 表空間足夠，adequate for 接用途。"},"adjourn":{"a":[["convene","v.","召開會議"],["resume","v.","恢復進行"]],"s":[["postpone","v.","延期"],["suspend","v.","暫停議程"],["recess","v.","休會"]],"u":"adjourn the meeting until... 表休會至某時再議。"},"advance":{"a":[["retreat","v.","退卻"],["delay","v.","延後"]],"s":[["progress","v.","推進"],["move forward","v.","向前推進"],["prepayment","n.","預付款"]],"u":"in advance 為固定片語表事先，如 book in advance 提前預訂。"},"advantage":{"a":[["disadvantage","n.","劣勢"],["drawback","n.","缺點"]],"s":[["benefit","n.","好處"],["edge","n.","優勢"],["strength","n.","強項"]],"u":"have an advantage over... 表勝過競爭對手。"},"advocate":{"a":[["oppose","v.","反對"],["discourage","v.","勸阻"]],"s":[["support","v.","支持"],["promote","v.","推廣"],["champion","v.","擁護"]],"u":"advocate for a policy 表提倡某項政策主張。"},"alliance":{"a":[["rivalry","n.","競爭關係"]],"s":[["partnership","n.","合作關係"],["coalition","n.","聯盟"],["association","n.","協會；聯合"]],"u":"form an alliance 表結盟，航空業常共享航線。"},"amenity":{"a":[],"s":[["facility","n.","設施"],["feature","n.","特色設施"],["convenience","n.","便利設施"]],"u":"飯店 amenity 指健身房、泳池等設施，複數 amenities 常列於訂房頁。"},"anticipate":{"a":[],"s":[["expect","v.","預期"],["foresee","v.","預見"],["predict","v.","預測"]],"u":"anticipate strong demand 表預期需求強勁，後接名詞或動名詞皆可。"},"appropriate":{"a":[["inappropriate","adj.","不適當的"],["unsuitable","adj.","不合適的"]],"s":[["suitable","adj.","合適的"],["proper","adj.","恰當的"],["fitting","adj.","相稱的"]],"u":"appropriate clothing for... 表合適場合服裝。"},"auction":{"a":[],"s":[["bidding sale","n.","競標拍賣"],["public sale","n.","公開拍賣"]],"u":"sold at auction 表經拍賣售出；proceeds 指拍賣所得款項。"},"audience":{"a":[["speaker","n.","講者"],["performer","n.","表演者"]],"s":[["spectators","n.","觀眾"],["listeners","n.","聽眾"],["attendees","n.","出席者"]],"u":"audience 集合名詞，問答情境 asked questions；勿與聽眾席座位混淆。"},"basement":{"a":[["attic","n.","閣樓"],["rooftop","n.","屋頂"]],"s":[["cellar","n.","地窖"],["lower level","n.","地下樓層"]],"u":"in the basement 表在地下室，倉儲與停車空間常設於此樓層。"},"callback":{"a":[],"s":[["return call","n.","回電"],["follow-up call","n.","後續來電"]],"u":"request a callback 表請對方在方便時回電。"},"charity":{"a":[],"s":[["nonprofit","n.","非營利組織"],["foundation","n.","基金會"],["philanthropy","n.","慈善事業"]],"u":"donate to a charity 表捐款給慈善機構。"},"checkout":{"a":[["entrance","n.","入口"]],"s":[["cash register","n.","收銀機"],["check-out counter","n.","結帳櫃檯"],["payment desk","n.","付款櫃檯"]],"u":"at the checkout 表在結帳櫃檯排隊；飯店 check-out 則指退房。"},"communicate":{"a":[],"s":[["convey","v.","傳達"],["inform","v.","告知"],["discuss","v.","溝通討論"]],"u":"communicate changes to teams 表向團隊傳達變更。"},"competent":{"a":[["incompetent","adj.","不勝任的"],["unqualified","adj.","不合格的"]],"s":[["capable","adj.","有能力的"],["qualified","adj.","具資格的"],["skilled","adj.","熟練的"]],"u":"a competent technician 表能勝任的技術人員。"},"complex":{"a":[["simple","adj.","簡單的"],["straightforward","adj.","易懂的"]],"s":[["complicated","adj.","複雜的"],["intricate","adj.","錯綜複雜的"],["facility","n.","綜合設施"]],"u":"too complex for... 表對某對象而言太複雜難懂。"},"condition":{"a":[],"s":[["state","n.","狀態"],["situation","n.","情況"],["requirement","n.","條件"]],"u":"in excellent condition 表設備狀況極為良好。"},"confident":{"a":[["uncertain","adj.","不確定的"],["doubtful","adj.","懷疑的"]],"s":[["assured","adj.","確信的"],["certain","adj.","肯定的"],["self-assured","adj.","自信的"]],"u":"be confident that... 表確信某事將發生，後接子句說明預期。"},"conserve":{"a":[["waste","v.","浪費"],["consume","v.","消耗"]],"s":[["save","v.","節省"],["preserve","v.","保護保存"],["protect","v.","保護"]],"u":"conserve water/energy 表節約用水用電，旱季與環保公告常見。"},"contribute":{"a":[],"s":[["donate","v.","捐獻"],["provide","v.","提供"],["help bring about","v.","促成"]],"u":"contribute ideas 表貢獻想法，to 後接對象。"},"convenient":{"a":[["inconvenient","adj.","不方便的"],["troublesome","adj.","麻煩的"]],"s":[["handy","adj.","方便的"],["accessible","adj.","易於使用的"],["practical","adj.","實用的"]],"u":"convenient for travelers 表對旅客十分便利。"},"courtesy":{"a":[["rudeness","n.","無禮"],["discourtesy","n.","失禮"]],"s":[["politeness","n.","禮貌"],["manners","n.","禮儀"],["kindness","n.","親切"]],"u":"treat callers with courtesy 表以禮對待來電者。"},"coverage":{"a":[["exclusion","n.","不承保項目"]],"s":[["protection","n.","保障"],["insurance cover","n.","保險保障"],["reporting","n.","報導涵蓋"]],"u":"coverage includes repairs 表保固涵蓋維修，須留意期限與除外項目。"},"decision":{"a":[["indecision","n.","猶豫不決"]],"s":[["choice","n.","抉擇"],["determination","n.","判定"],["resolution","n.","決議"]],"u":"make a decision 表做決定，勿用動詞 do。"},"decrease":{"a":[["increase","v./n.","增加"],["rise","v./n.","上升"]],"s":[["reduce","v.","減少"],["decline","v./n.","下降"],["drop","v./n.","下跌"]],"u":"decrease waiting times 表縮短顧客等待時間。"},"definite":{"a":[["indefinite","adj.","不明確的"],["vague","adj.","含糊的"]],"s":[["clear","adj.","明確的"],["certain","adj.","確定的"],["firm","adj.","確定的；堅定的"]],"u":"a definite answer 表明確答覆，常附回覆期限。"},"delegate":{"a":[["retain","v.","保留親自處理"]],"s":[["assign","v.","指派"],["entrust","v.","託付"],["hand over","v.","交辦"]],"u":"delegate tasks to colleagues 表委派任務給同事。"},"delivery":{"a":[["pickup","n.","自取"],["collection","n.","領取"]],"s":[["shipment","n.","出貨；運送"],["distribution","n.","配送"],["dispatch","n.","發送"]],"u":"delivery is scheduled 表已排定包裹配送時段。"},"demonstrate":{"a":[],"s":[["show","v.","展示"],["illustrate","v.","說明示範"],["prove","v.","證明"]],"u":"demonstrate how...works 表示範運作方式，產品發表與培訓常見。"},"desktop":{"a":[["laptop","n.","筆記型電腦"]],"s":[["desktop computer","n.","桌上型電腦"],["workstation","n.","工作站"],["screen","n.","電腦桌面畫面"]],"u":"save on her desktop 表存於電腦桌面；實體桌面則多用 desk 區分。"},"determine":{"a":[],"s":[["decide","v.","決定"],["identify","v.","查明"],["ascertain","v.","確定"]],"u":"determine what customers want 表查明顧客需求。"},"diabetes":{"a":[],"s":[["blood sugar disorder","n.","血糖代謝疾病"]],"u":"people with diabetes 表糖尿病患者，with 接病況。"},"diagnose":{"a":[],"s":[["identify","v.","辨識病因"],["detect","v.","檢測出"],["assess","v.","評估"]],"u":"diagnose the problem 表檢驗後診斷問題成因。"},"dialogue":{"a":[["monologue","n.","獨白"]],"s":[["conversation","n.","對話"],["discussion","n.","討論"],["exchange","n.","意見交流"]],"u":"open dialogue between teams 表團隊坦誠溝通。"},"difficulty":{"a":[["ease","n.","容易；輕鬆"]],"s":[["trouble","n.","困難"],["challenge","n.","挑戰"],["hardship","n.","艱困"]],"u":"have difficulty finding... 後接動名詞，表尋找某事物時遇到困難。"},"dispatch":{"a":[["receive","v.","接收"],["recall","v.","召回"]],"s":[["send out","v.","發送"],["ship","v.","出貨"],["assign","v.","派遣"]],"u":"dispatch orders within a day 表一日內出貨。"},"distribute":{"a":[["collect","v.","收集"],["gather","v.","彙集"]],"s":[["hand out","v.","分發"],["circulate","v.","傳閱"],["deliver","v.","配送"]],"u":"distribute reports to heads 表分發給主管們。"},"district":{"a":[],"s":[["area","n.","地區"],["zone","n.","區域"],["neighborhood","n.","社區；街區"]],"u":"residents of the district 表該行政區居民，公共設施服務範圍常用。"},"diverse":{"a":[["uniform","adj.","一致單一的"],["homogeneous","adj.","同質的"]],"s":[["varied","adj.","多樣的"],["wide-ranging","adj.","範圍廣的"],["mixed","adj.","混合多元的"]],"u":"a diverse range of clients 表客群多元廣泛。"},"domestic":{"a":[["international","adj.","國際的"],["foreign","adj.","外國的"]],"s":[["local","adj.","本地的"],["internal","adj.","國內內部的"],["household","adj.","家庭的"]],"u":"domestic flights 指國內線，與國際線分開。"},"donation":{"a":[],"s":[["contribution","n.","捐獻"],["gift","n.","捐贈"],["grant","n.","補助金"]],"u":"a generous donation 表大額捐款資助計畫。"},"downtime":{"a":[["uptime","n.","正常運作時間"]],"s":[["outage period","n.","停機期間"],["idle time","n.","閒置時間"],["maintenance window","n.","維護時段"]],"u":"reduce unexpected downtime 表減少非預期停機，旺季維運指標常用。"},"downtown":{"a":[["suburbs","n.","郊區"],["outskirts","n.","市郊"]],"s":[["city center","n.","市中心"],["central district","n.","中央商業區"]],"u":"located downtown 表位於市中心，作副詞不加 to。"},"driveway":{"a":[],"s":[["private road","n.","私人車道"],["entrance lane","n.","出入口車道"]],"u":"do not block the driveway 表請勿堵住車道。"},"duplex":{"a":[["single-family house","n.","獨棟單戶住宅"]],"s":[["two-family house","n.","雙戶住宅"],["semi-detached house","n.","半獨立式住宅"]],"u":"duplex 指一棟分兩戶的住宅，房產廣告常提停車位與花園。"},"embassy":{"a":[],"s":[["diplomatic mission","n.","外交使團"],["consulate","n.","領事館"]],"u":"contact the embassy 表護照遺失時聯絡大使館。"},"empathy":{"a":[["indifference","n.","漠不關心"],["apathy","n.","冷漠"]],"s":[["compassion","n.","同情關懷"],["understanding","n.","體諒"],["sympathy","n.","同情"]],"u":"empathy helps calm customers 表同理心安撫客訴。"},"escalate":{"a":[["de-escalate","v.","降級緩和"],["resolve","v.","解決"]],"s":[["raise","v.","提升處理層級"],["refer upward","v.","上報處理"],["intensify","v.","加劇"]],"u":"escalate cases to a supervisor 表案件轉主管。"},"espresso":{"a":[],"s":[["strong coffee","n.","濃咖啡"],["shot of espresso","n.","一份濃縮咖啡"]],"u":"order an espresso 表點一杯濃縮咖啡，冠詞 an 因母音開頭。"},"establish":{"a":[["close down","v.","關閉"],["abolish","v.","廢除"]],"s":[["set up","v.","設立"],["found","v.","創立"],["create","v.","建立"]],"u":"establish a branch in Osaka 表在大阪設分公司。"},"eviction":{"a":[["tenancy","n.","租賃關係"]],"s":[["removal","n.","遷出；驅離"],["expulsion","n.","驅逐"]],"u":"eviction notice 表勒令遷出通知，常因違反 lease 租約條款而發出。"},"evident":{"a":[["unclear","adj.","不清楚的"],["hidden","adj.","隱藏的"]],"s":[["clear","adj.","清楚的"],["obvious","adj.","明顯的"],["apparent","adj.","顯而易見的"]],"u":"it was evident that... 表顯而易見某事，that 子句說明觀察結論。"},"exceed":{"a":[["fall short of","v.","未達到"],["stay within","v.","保持在限額內"]],"s":[["surpass","v.","超越"],["go beyond","v.","超出"],["top","v.","高於"]],"u":"do not exceed the budget 表支出勿超過預算。"},"expand":{"a":[["shrink","v.","縮減"],["contract","v.","收縮"]],"s":[["grow","v.","成長擴大"],["extend","v.","擴展"],["broaden","v.","拓寬"]],"u":"expand its online store 表擴大線上商店規模，零售擴張計畫常用。"},"expect":{"a":[],"s":[["anticipate","v.","預期"],["await","v.","等待"],["foresee","v.","預見"]],"u":"expect it to be ready 表預期屆時準備就緒。"},"expose":{"a":[["cover","v.","遮蓋"],["protect","v.","保護"]],"s":[["reveal","v.","揭露"],["uncover","v.","揭開"],["subject to","v.","使遭受"]],"u":"expose equipment to sunlight 表使設備曝曬。"},"extend":{"a":[["shorten","v.","縮短"],["cut short","v.","提前結束"]],"s":[["prolong","v.","延長"],["lengthen","v.","拉長期限"],["expand","v.","擴大"]],"u":"extend a stay by two nights 表延長住宿兩晚。"},"familiar":{"a":[["unfamiliar","adj.","不熟悉的"],["unknown","adj.","未知的"]],"s":[["acquainted","adj.","熟悉的"],["well-known","adj.","眾所周知的"],["recognizable","adj.","可辨認的"]],"u":"be familiar with a policy 表熟悉政策，with 後接熟悉的事物。"},"feedback":{"a":[],"s":[["comments","n.","意見回饋"],["response","n.","回應"],["input","n.","意見投入"]],"u":"client feedback 表客戶回饋，屬不可數名詞。"},"fitness":{"a":[["inactivity","n.","缺乏活動"]],"s":[["exercise","n.","運動健身"],["physical health","n.","身體健康"],["wellness","n.","健康促進"]],"u":"fitness program 表健身課程，員工福利公告常註明每週固定時段。"},"flagship":{"a":[],"s":[["main store","n.","主力店"],["leading","adj.","領先的"],["premier","adj.","首要的"]],"u":"flagship store 指品牌旗艦店，通常位於精華商圈展示完整產品線。"},"flooring":{"a":[],"s":[["floor material","n.","地板材質"],["floorboards","n.","地板板材"]],"u":"replace the flooring 表更換地板材料，房東交屋前修繕項目之一。"},"footwear":{"a":[],"s":[["shoes","n.","鞋子"],["footgear","n.","足部用品"]],"u":"footwear section 表鞋類專區，不可數名詞，百貨樓層指引常用。"},"forklift":{"a":[],"s":[["lift truck","n.","堆高車"],["pallet truck","n.","棧板車"]],"u":"a forklift moved pallets 表堆高機搬運棧板，倉庫安全規範常提及。"},"forward":{"a":[["hold back","v.","扣留不送"]],"s":[["send on","v.","轉送"],["pass along","v.","轉交"],["relay","v.","轉達"]],"u":"forward the invoice to accounting 表轉寄發票。"},"frequent":{"a":[["rare","adj.","罕見的"],["infrequent","adj.","不常的"]],"s":[["regular","adj.","定期的"],["repeated","adj.","反覆的"],["common","adj.","常見的"]],"u":"frequent updates 表頻繁更新以掌握進度。"},"function":{"a":[["malfunction","v./n.","故障"]],"s":[["feature","n.","功能"],["purpose","n.","用途"],["operate","v.","運作"]],"u":"search function 表搜尋功能，助快速找產品。"},"goodwill":{"a":[["ill will","n.","惡意；反感"]],"s":[["reputation","n.","商譽"],["trust","n.","信任"],["kindness","n.","善意"]],"u":"preserve goodwill 表延誤後以補償挽回商譽。"},"governor":{"a":[],"s":[["state governor","n.","州長"],["provincial leader","n.","省級首長"]],"u":"governor 指州長，visited the area 表視察災區。"},"guidance":{"a":[],"s":[["advice","n.","建議指引"],["direction","n.","指導"],["instructions","n.","操作說明"]],"u":"step-by-step guidance 表手冊提供的逐步指引。"},"hallway":{"a":[],"s":[["corridor","n.","走廊"],["passageway","n.","通道"]],"u":"keep the hallway clear 表保持走廊暢通安全。"},"handling":{"a":[["mishandling","n.","處理不當"]],"s":[["processing","n.","處理"],["management","n.","管理處置"],["transport","n.","搬運"]],"u":"careful handling prevents damage 表小心搬運防損。"},"hardware":{"a":[["software","n.","軟體"]],"s":[["equipment","n.","設備"],["devices","n.","裝置"],["machinery","n.","機械設備"]],"u":"replace outdated hardware 表汰換老舊硬體設備。"},"hazard":{"a":[["safety","n.","安全"]],"s":[["danger","n.","危險"],["risk","n.","風險"],["threat","n.","威脅"]],"u":"safety hazard 表安全危害，須戴手套防護。"},"headache":{"a":[],"s":[["head pain","n.","頭部疼痛"],["migraine","n.","偏頭痛"]],"u":"relieve a headache 表休息以緩解頭痛不適。"},"helpline":{"a":[],"s":[["hotline","n.","專線電話"],["support line","n.","支援專線"],["call center","n.","客服中心"]],"u":"call the helpline for help 表撥專線尋求協助。"},"holiday":{"a":[["workday","n.","工作日"]],"s":[["vacation","n.","假期"],["festive season","n.","節慶季"],["day off","n.","休假日"]],"u":"holiday sales 表節慶促銷，形容詞置於名詞前修飾銷售檔期。"},"homepage":{"a":[],"s":[["home page","n.","網站首頁"],["main page","n.","主頁"],["landing page","n.","登陸頁"]],"u":"homepage highlights offers 表首頁主打特惠活動。"},"hygiene":{"a":[["contamination","n.","污染"]],"s":[["cleanliness","n.","清潔衛生"],["sanitation","n.","環境衛生"]],"u":"good hygiene prevents illness 表良好衛生防疾病。"},"identify":{"a":[["overlook","v.","忽略"],["misidentify","v.","誤認"]],"s":[["recognize","v.","辨認"],["pinpoint","v.","精確找出"],["determine","v.","確定"]],"u":"identify the source of error 表找出錯誤來源。"},"immediate":{"a":[["delayed","adj.","延遲的"],["gradual","adj.","逐步的"]],"s":[["instant","adj.","即時的"],["urgent","adj.","緊急的"],["prompt","adj.","迅速的"]],"u":"immediate attention 表需立即處理的急迫事項。"},"immunity":{"a":[["susceptibility","n.","易感染性"],["vulnerability","n.","脆弱性"]],"s":[["resistance","n.","抵抗力"],["protection","n.","防護力"]],"u":"maintain immunity 表流感季靠睡眠飲食維持。"},"injury":{"a":[["recovery","n.","康復"]],"s":[["harm","n.","傷害"],["wound","n.","傷口"],["damage","n.","損傷"]],"u":"report a minor injury 表向主管通報輕微受傷。"},"inquire":{"a":[["answer","v.","答覆"]],"s":[["ask","v.","詢問"],["enquire","v.","詢問"],["request information","v.","索取資訊"]],"u":"inquire about a schedule 表正式詢問時程安排。"},"insomnia":{"a":[],"s":[["sleeplessness","n.","失眠；無法入睡"]],"u":"常與 ease、suffer from 搭配；指長期睡不著，非偶爾熬夜。"},"janitor":{"a":[],"s":[["custodian","n.","管理員；清潔人員"],["caretaker","n.","看管人；管理員"]],"u":"指負責大樓清潔與開鎖的人，英式英語也常用 caretaker。"},"keynote":{"a":[],"s":[["keynote speech","n.","主題演講"],["main address","n.","主要致詞"]],"u":"deliver/give the keynote 指在論壇發表定調整場方向的演講。"},"kitchen":{"a":[],"s":[["cooking area","n.","烹飪區"]],"u":"renovate a kitchen 是裝修廚房；kitchenette 則指小廚房。"},"landfill":{"a":[],"s":[["dump","n.","垃圾場"],["waste site","n.","廢棄物處理場"]],"u":"waste sent to the landfill 指送去掩埋的廢棄物，常談減量。"},"latency":{"a":[],"s":[["delay","n.","延遲"],["lag","n.","反應遲滯"]],"u":"low latency 指系統反應快，交易與遊戲情境最常強調。"},"layover":{"a":[],"s":[["stopover","n.","中途停留"]],"u":"a two-hour layover in 地名，指轉機等待兩小時再續飛。"},"legally":{"a":[["illegally","adv.","非法地"]],"s":[["lawfully","adv.","合法地"],["by law","adv.","依法"]],"u":"legally required to do 指依法必須做，修飾義務而非意願。"},"location":{"a":[],"s":[["site","n.","地點；場址"],["venue","n.","活動地點"],["place","n.","地方"]],"u":"store's location near station 強調選址客流優勢。"},"malware":{"a":[],"s":[["malicious software","n.","惡意軟體"],["malicious code","n.","惡意程式碼"]],"u":"quarantine the malware 指防毒軟體先隔離，避免擴散感染。"},"marinade":{"a":[],"s":[["seasoning mixture","n.","調味醃料"]],"u":"soak in a marinade 指浸泡醃料；動詞 marinate 則是醃製。"},"markdown":{"a":[["markup","n.","加價幅度"]],"s":[["price reduction","n.","降價"],["discount","n.","折扣"]],"u":"markdown of thirty percent 指降價三成。"},"minister":{"a":[],"s":[["cabinet member","n.","內閣成員"],["secretary","n.","部長（美式）"]],"u":"指政府部會首長；宗教情境的 minister 則是牧師，勿混淆。"},"motion":{"a":[],"s":[["proposal","n.","提議；動議"]],"u":"approve the motion 指董事會表決通過提案，非物體的運動。"},"national":{"a":[["international","adj.","國際的"],["local","adj.","地方的"]],"s":[["nationwide","adj.","全國性的"],["domestic","adj.","國內的"]],"u":"national park 是國家公園；nationwide 更強調遍及全國。"},"official":{"a":[["unofficial","adj.","非官方的"],["informal","adj.","非正式的"]],"s":[["formal","adj.","正式的"],["authorized","adj.","經授權的"]],"u":"official statement 指官方聲明，具正式立場，勿與口頭說法混同。"},"outbound":{"a":[["inbound","adj.","進貨的；入境的"],["incoming","adj.","進來的"]],"s":[["outgoing","adj.","向外運送的"]],"u":"outbound trucks 指載貨離開配送中心的車，與 inbound 相對。"},"pamphlet":{"a":[],"s":[["brochure","n.","小冊子"],["leaflet","n.","傳單；小冊"]],"u":"pamphlet 多為薄冊說明行程或產品，leaflet 更偏單張傳單。"},"panelist":{"a":[],"s":[["discussant","n.","座談參與者"],["panel member","n.","座談成員"]],"u":"each panelist presents 指座談中每位成員輪流發表看法。"},"patience":{"a":[["impatience","n.","不耐煩"]],"s":[["tolerance","n.","容忍；耐心"],["endurance","n.","忍耐力"]],"u":"thank you for your patience 是維修或等待時常見的客套句。"},"pension":{"a":[],"s":[["retirement benefit","n.","退休給付"],["retirement fund","n.","退休基金"]],"u":"contribute to a pension fund 指雇主定期提撥退休金。"},"persuade":{"a":[["dissuade","v.","勸阻"],["discourage","v.","使打消念頭"]],"s":[["convince","v.","說服；使信服"],["talk into","v.","勸說做某事"]],"u":"persuade someone to do 指說服對方採取行動，後接不定詞。"},"phishing":{"a":[],"s":[["email scam","n.","電子郵件詐騙"],["online fraud","n.","網路詐騙"]],"u":"phishing emails 假冒通知騙取資料，recognize 是辨識關鍵字。"},"pipeline":{"a":[],"s":[["sales funnel","n.","銷售漏斗"],["deal pipeline","n.","案件管道"]],"u":"sales pipeline 指進行中的潛在訂單，非實體輸油管線。"},"plenary":{"a":[["breakout","adj.","分組的"]],"s":[["general","adj.","全體的"],["full","adj.","全體出席的"]],"u":"plenary session 是全體大會，相對分組會議。"},"postpone":{"a":[["advance","v.","提前"],["bring forward","v.","提前舉行"]],"s":[["delay","v.","延遲"],["put off","v.","延後"],["defer","v.","延期"]],"u":"postpone the event 指因故改期，後接活動或動名詞皆可。"},"preorder":{"a":[],"s":[["reserve in advance","v.","預先訂購"],["advance order","n.","預購訂單"]],"u":"preorder online starting Monday 指週一起開放線上預購。"},"privacy":{"a":[["publicity","n.","公開曝光"]],"s":[["confidentiality","n.","保密性"]],"u":"privacy policy 是隱私政策，說明企業如何處理客戶資料。"},"proposal":{"a":[],"s":[["plan","n.","計畫；方案"],["suggestion","n.","建議"]],"u":"submit a proposal for 指正式提出升級或合作方案供審核。"},"protocol":{"a":[],"s":[["procedure","n.","程序"],["guidelines","n.","作業準則"]],"u":"follow a strict protocol 指依嚴格規程操作，化學品情境尤重。"},"recover":{"a":[["worsen","v.","惡化"],["deteriorate","v.","變差"]],"s":[["recuperate","v.","康復"],["heal","v.","痊癒"],["get better","v.","好轉"]],"u":"recover from surgery 指術後康復，from 後接疾病或手術。"},"recycle":{"a":[["discard","v.","丟棄"],["throw away","v.","扔掉"]],"s":[["reuse","v.","再利用"],["reprocess","v.","回收再製"]],"u":"recycle bottles in the green bin 指依分類投入回收桶。"},"resolve":{"a":[["aggravate","v.","使惡化"]],"s":[["settle","v.","解決；平息"],["solve","v.","解決問題"]],"u":"resolve a conflict 指化解排程或意見衝突，強調達成共識。"},"restock":{"a":[["deplete","v.","耗盡庫存"]],"s":[["replenish","v.","補充庫存"],["refill","v.","重新填滿"]],"u":"restock the shelves 指打烊後補齊貨架，零售業高頻動詞。"},"review":{"a":[],"s":[["feedback","n.","評價意見"],["assessment","n.","評估"]],"u":"leave a review 指消費後留下評論；動詞義則是檢視文件。"},"session":{"a":[],"s":[["meeting","n.","會議"],["workshop","n.","研習場次"]],"u":"training session 指一場訓練課程，常接 cover 說明內容。"},"speaker":{"a":[],"s":[["presenter","n.","簡報者"],["lecturer","n.","演講者"]],"u":"guest speaker 是受邀演講者，負責會議開場。"},"standby":{"a":[],"s":[["reserve","n.","候補"],["waiting list","n.","候補名單"]],"u":"wait on standby 指候補空位；on standby 也可指隨時待命。"},"subsidy":{"a":[["tax","n.","稅負"]],"s":[["grant","n.","補助金"],["financial support","n.","財務補助"]],"u":"receive a subsidy for 指因採用節水等方式獲得政府補助。"},"summary":{"a":[["full text","n.","全文"]],"s":[["overview","n.","概覽"],["abstract","n.","摘要"]],"u":"a one-page summary 強調一頁濃縮重點，附在月報後供速讀。"},"surgery":{"a":[],"s":[["operation","n.","手術"],["surgical procedure","n.","外科手術"]],"u":"return after surgery 指術後復工，常搭 recover。"},"takeout":{"a":[["dine-in meal","n.","內用餐點"]],"s":[["takeaway","n.","外帶餐點"],["to-go meal","n.","外帶餐"]],"u":"order takeout 指訂外帶，英式英語多說 takeaway。"},"therapy":{"a":[],"s":[["treatment","n.","治療"],["rehabilitation","n.","復健"]],"u":"physical therapy 是物理治療，幫助術後康復。"},"try on":{"a":[],"s":[["try for size","v.","試穿確認尺寸"]],"u":"try on a larger size 指試穿大一號確認合身。"},"vaccine":{"a":[],"s":[["inoculation","n.","疫苗接種"],["immunization","n.","免疫接種"]],"u":"offer a free flu vaccine 指提供免費流感疫苗給長者施打。"},"verdict":{"a":[],"s":[["decision","n.","裁決"],["ruling","n.","裁定"]],"u":"reach a verdict 指陪審團達成裁決，deliberating 是商議過程。"},"virtual":{"a":[["in-person","adj.","面對面的"],["physical","adj.","實體的"]],"s":[["online","adj.","線上的"],["remote","adj.","遠端的"]],"u":"virtual meeting 是線上會議，常標明時區避免跨國誤會。"},"vision":{"a":[["blindness","n.","失明"]],"s":[["eyesight","n.","視力"],["sight","n.","視覺"]],"u":"protect your vision 指保護視力；企業情境則指願景。"},"voucher":{"a":[],"s":[["coupon","n.","優惠券"],["gift certificate","n.","禮券"]],"u":"use this voucher for 指憑券兌換免費咖啡，留意適用分店。"},"voyage":{"a":[],"s":[["journey","n.","旅程"],["sea trip","n.","海上航程"]],"u":"voyage across the Pacific 指橫越太平洋的長途航行。"},"webinar":{"a":[],"s":[["online seminar","n.","線上研討會"],["virtual workshop","n.","線上工作坊"]],"u":"host a webinar to introduce 指辦線上說明會介紹新軟體。"},"wedding":{"a":[],"s":[["marriage ceremony","n.","結婚典禮"]],"u":"wedding venue 是婚禮場地，飯店宴會廳常主打此用途。"},"welfare":{"a":[["hardship","n.","困苦"]],"s":[["well-being","n.","福祉"],["social support","n.","社會福利支持"]],"u":"welfare support to families 指提供低收入家庭的福利援助。"},"witness":{"a":[],"s":[["observer","n.","目擊者"],["bystander","n.","旁觀者"]],"u":"a witness described 指目擊者描述現場經過，常用於新聞報導。"},"zoning":{"a":[],"s":[["land-use planning","n.","土地使用規劃"]],"u":"zoning rules 不允許設廠，指分區管制限制土地用途。"},"abroad":{"a":[["at home","adv.","在國內"],["domestically","adv.","國內地"]],"s":[["overseas","adv.","在海外"],["internationally","adv.","國際地"]],"u":"travel abroad 指赴國外參展，abroad 後不接介系詞。"},"alternative":{"a":[],"s":[["option","n.","選項"],["substitute","n.","替代品"]],"u":"need an alternative plan 指航班取消時需備替代行程方案。"},"apron":{"a":[],"s":[["smock","n.","工作罩衫"]],"u":"tie an apron around her waist 指繫上圍裙準備下廚。"},"assert":{"a":[["deny","v.","否認"],["retract","v.","撤回說法"]],"s":[["claim","v.","主張"],["state firmly","v.","堅定陳述"]],"u":"assert that quality matters 指在會議中堅定主張品質優先。"},"attic":{"a":[["basement","n.","地下室"]],"s":[["loft","n.","閣樓"],["garret","n.","頂樓小房間"]],"u":"stored in the attic 指舊家具放頂樓儲藏，與地下室相對。"},"bake":{"a":[],"s":[["cook in an oven","v.","用烤箱烤"]],"u":"bake fresh bread 指烤麵包；烤肉類多用 roast，勿混用。"},"bland":{"a":[["flavorful","adj.","風味豐富的"],["tasty","adj.","美味的"]],"s":[["tasteless","adj.","無味的"],["flavorless","adj.","淡而無味的"],["dull","adj.","平淡的"]],"u":"soup tasted bland without salt 指少了鹽與香草而味道清淡。"},"blinds":{"a":[],"s":[["shades","n.","遮光簾"],["shutters","n.","百葉窗板"]],"u":"lower the blinds 指拉下百葉窗，減少螢幕反光。"},"broth":{"a":[],"s":[["stock","n.","高湯"],["soup base","n.","湯底"]],"u":"simmer vegetables in broth 指用高湯小火慢燉蔬菜。"},"bug":{"a":[],"s":[["glitch","n.","小故障"],["defect","n.","缺陷"]],"u":"fix a bug 指修復導致應用程式當機的程式缺陷。"},"bylaw":{"a":[],"s":[["regulation","n.","規章"],["ordinance","n.","地方法規"]],"u":"a bylaw limits noise 指地方法規限制夜間噪音，具強制力。"},"circumstance":{"a":[],"s":[["situation","n.","情況"],["condition","n.","狀況"]],"u":"under no circumstance 指在任何情況下都不應分享密碼。"},"comprehensive":{"a":[["partial","adj.","部分的"],["limited","adj.","有限的"]],"s":[["thorough","adj.","詳盡的"],["all-inclusive","adj.","包羅萬象的"],["complete","adj.","完整的"]],"u":"comprehensive guide 涵蓋定價、配送與退貨，強調面面俱到。"},"consequently":{"a":[],"s":[["therefore","adv.","因此"],["as a result","adv.","結果是"]],"u":"分號後接 consequently 表結果，如油價漲導致機票調漲。"},"crane":{"a":[],"s":[["hoist","n.","起重裝置"],["lifting crane","n.","吊車"]],"u":"a crane lifted steel beams 指吊車吊起鋼樑放上卡車。"},"dizzy":{"a":[["steady","adj.","穩定的"]],"s":[["lightheaded","adj.","頭昏的"],["unsteady","adj.","站不穩的"]],"u":"felt dizzy after standing up 指起身太快而頭暈，常見身體反應。"},"draft":{"a":[["finalize","v.","定稿"]],"s":[["compose","v.","撰寫"],["draw up","v.","起草"]],"u":"legal will draft the agreement 指法務起草協議，尚非定稿。"},"emcee":{"a":[],"s":[["host","n.","主持人"],["master of ceremonies","n.","司儀"]],"u":"emcee introduced each speaker 指主持人逐一介紹講者背景。"},"eventually":{"a":[["initially","adv.","起初"],["at first","adv.","最初"]],"s":[["finally","adv.","終於"],["in the end","adv.","最後"]],"u":"shipment eventually arrived 指延誤貨物終於送達，帶鬆一口氣感。"},"evict":{"a":[["allow to stay","v.","允許續住"]],"s":[["expel","v.","驅逐"],["force out","v.","勒令遷出"]],"u":"evict a tenant 指勒令房客遷出，須先給予通知。"},"extensive":{"a":[["limited","adj.","有限的"],["narrow","adj.","狹窄的"]],"s":[["broad","adj.","廣泛的"],["wide-ranging","adj.","範圍廣的"],["vast","adj.","大量的"]],"u":"extensive experience 指行銷經驗豐富且涉獵廣泛。"},"flood":{"a":[["drought","n.","乾旱"]],"s":[["inundation","n.","淹水"],["deluge","n.","洪流"]],"u":"flood closed coastal roads 指洪水迫使沿海道路封閉。"},"furthermore":{"a":[],"s":[["moreover","adv.","此外"],["in addition","adv.","另外"]],"u":"分號後用 furthermore 補強優點，如近車站又提供免費接駁。"},"gig":{"a":[],"s":[["temporary job","n.","臨時工作"],["freelance job","n.","接案工作"]],"u":"took a gig delivering meals 指週末接外送零工，非正職。"},"hedge":{"a":[["speculate","v.","投機"]],"s":[["offset risk","v.","抵銷風險"],["protect against","v.","防範損失"]],"u":"hedge against currency swings 指用遠期合約避開匯率波動。"},"heir":{"a":[],"s":[["successor","n.","繼承者"],["beneficiary","n.","受益人"]],"u":"sole heir 指唯一繼承人，接下家族企業經營權。"},"inevitable":{"a":[["avoidable","adj.","可避免的"],["preventable","adj.","可預防的"]],"s":[["unavoidable","adj.","無法避免的"],["certain to happen","adj.","必然發生的"]],"u":"delays are inevitable 指颱風封港時延誤難免。"},"loft":{"a":[],"s":[["open-plan apartment","n.","挑高開放式公寓"],["attic space","n.","閣樓空間"]],"u":"warehouse loft 改成 studio，指閣樓式工作室。"},"medal":{"a":[],"s":[["award","n.","獎項"],["decoration","n.","勳章"]],"u":"received a medal 指在頒獎典禮上獲頒獎牌。"},"merge":{"a":[["split","v.","分拆"],["separate","v.","分開"]],"s":[["combine","v.","合併"],["consolidate","v.","整併"],["unite","v.","聯合"]],"u":"merge the two branches 指審核通過後合併兩家分行。"},"modem":{"a":[],"s":[["broadband modem","n.","寬頻數據機"],["network device","n.","網路設備"]],"u":"restart the modem 指斷線時重新啟動數據機。"},"nevertheless":{"a":[],"s":[["however","adv.","然而"],["nonetheless","adv.","儘管如此"],["still","adv.","仍然"]],"u":"需求放緩 nevertheless 保留全員，表逆轉預期的讓步語氣。"},"otherwise":{"a":[],"s":[["or else","adv.","否則"],["if not","adv.","若不如此"]],"u":"confirm today; otherwise 指今天不確認，訂位就會被釋出。"},"overall":{"a":[["partial","adj.","部分的"],["specific","adj.","特定的"]],"s":[["general","adj.","整體的"],["total","adj.","總計的"]],"u":"overall satisfaction improved 指整體滿意度因退款簡化而提升。"},"port":{"a":[],"s":[["harbor","n.","港口"],["dock","n.","碼頭"]],"u":"arrive at the port 指船隻抵港，vessel 較正式。"},"preliminary":{"a":[["final","adj.","最終的"],["conclusive","adj.","定論的"]],"s":[["initial","adj.","初步的"],["preparatory","adj.","預備的"]],"u":"preliminary report 指初步報告，數據之後還可能修訂。"},"remarkable":{"a":[["ordinary","adj.","平凡的"],["unremarkable","adj.","不起眼的"]],"s":[["notable","adj.","顯著的"],["outstanding","adj.","傑出的"],["impressive","adj.","令人印象深刻的"]],"u":"remarkable growth in first year 指小店首年成長驚人。"},"respectively":{"a":[],"s":[["in that order","adv.","依序對應地"],["separately","adv.","分別地"]],"u":"兩地漲幅後加 respectively，表示數字依前述順序對應。"},"simultaneously":{"a":[["separately","adv.","分別地"],["one by one","adv.","逐一地"]],"s":[["at the same time","adv.","同時"],["concurrently","adv.","同步地"]],"u":"track both simultaneously 指同時追蹤訂單與庫存。"},"snack":{"a":[],"s":[["refreshment","n.","茶點"],["bite","n.","小點心"]],"u":"keep a healthy snack at your desk 指桌邊備下午點心。"},"sore":{"a":[["pain-free","adj.","無痛的"],["comfortable","adj.","舒適的"]],"s":[["aching","adj.","痠痛的"],["tender","adj.","觸痛的"]],"u":"shoulders were sore 指搬箱後肩膀痠痛不適。"},"substantial":{"a":[["minor","adj.","微小的"],["insignificant","adj.","微不足道的"]],"s":[["considerable","adj.","相當大的"],["significant","adj.","顯著的"],["large","adj.","大量的"]],"u":"substantial savings 指合併帶來運輸與倉儲的大幅節省。"},"thorough":{"a":[["superficial","adj.","表面的"],["cursory","adj.","粗略的"]],"s":[["comprehensive","adj.","全面的"],["meticulous","adj.","一絲不苟的"],["detailed","adj.","詳盡的"]],"u":"thorough check of every claim 指稽核逐筆詳查費用申請。"},"trust":{"a":[["distrust","n.","不信任"],["suspicion","n.","猜疑"]],"s":[["confidence","n.","信心"],["faith","n.","信任"]],"u":"build trust between partners 指開放溝通能建立夥伴信任。"},"undergo":{"a":[["avoid","v.","避開"]],"s":[["go through","v.","經歷"],["be subjected to","v.","接受檢驗"]],"u":"undergo safety testing 指新機型上市前必須接受安全測試。"},"undertake":{"a":[["abandon","v.","放棄"],["give up","v.","中止"]],"s":[["take on","v.","承擔"],["carry out","v.","執行"],["embark on","v.","著手進行"]],"u":"undertake a full review 指公司著手全面檢視供應合約。"},"yoga":{"a":[],"s":[["yoga practice","n.","瑜伽練習"]],"u":"holds yoga classes every Tuesday 指社區中心固定開瑜伽課。"},"ambiguous":{"a":[["clear","adj.","清楚的"],["unambiguous","adj.","明確無歧義的"]],"s":[["unclear","adj.","不明確的"],["vague","adj.","含糊的"]],"u":"ambiguous wording 指條款措辭含糊，容易引發爭議。"},"approximately":{"a":[["exactly","adv.","精確地"],["precisely","adv.","準確地"]],"s":[["roughly","adv.","大約"],["about","adv.","大約"],["nearly","adv.","將近"]],"u":"take approximately three weeks 指裝修約需三週，非精確天數。"},"arbitrary":{"a":[["reasoned","adj.","有依據的"],["systematic","adj.","有系統的"]],"s":[["random","adj.","隨意的"],["unreasoned","adj.","無依據的"]],"u":"arbitrary deadlines 指未諮詢團隊就武斷訂下的期限。"},"meticulous":{"a":[["careless","adj.","粗心的"],["sloppy","adj.","草率的"]],"s":[["careful","adj.","細心的"],["precise","adj.","精確的"],["thorough","adj.","詳盡的"]],"u":"meticulous notes 指細膩筆記，助追蹤合約變更。"},"because of":{"a":[["in spite of","prep.","儘管"]],"s":[["due to","prep.","由於"],["owing to","prep.","因為"]],"u":"closed early because of the typhoon，後接名詞表原因。"},"in favor of":{"a":[["against","prep.","反對"],["opposed to","prep.","反對的"]],"s":[["in support of","prep.","支持"],["for","prep.","贊成"]],"u":"voted in favor of the merger 指股東投票贊成合併案。"},"in honor of":{"a":[],"s":[["in tribute to","prep.","向……致敬"],["to commemorate","prep.","為紀念"]],"u":"held in honor of the director 指辦致敬晚宴。"},"in spite of":{"a":[["because of","prep.","因為"]],"s":[["despite","prep.","儘管"],["regardless of","prep.","不顧"]],"u":"in spite of high price 仍熱賣，後接名詞表讓步而非原因。"},"in terms of":{"a":[],"s":[["regarding","prep.","關於"],["with respect to","prep.","就……而言"]],"u":"superior in terms of battery life 指就電池續航而言更優。"},"instead of":{"a":[["in addition to","prep.","除了……還"]],"s":[["in place of","prep.","代替"],["rather than","prep.","而不是"]],"u":"meet online instead of traveling，後接動名詞表替代做法。"},"owing to":{"a":[["despite","prep.","儘管"]],"s":[["due to","prep.","由於"],["because of","prep.","因為"]],"u":"sales fell owing to shortage，正式寫法表下滑原因是缺料。"},"prior to":{"a":[["after","prep.","在……之後"],["following","prep.","繼……之後"]],"s":[["before","prep.","在……之前"],["ahead of","prep.","早於"]],"u":"submit prior to the deadline 是正式通知常見的截止前用語。"},"thanks to":{"a":[],"s":[["due to","prep.","多虧；由於"],["with the help of","prep.","藉助"]],"u":"thanks to new software 帶正面感謝，報告因此更快完成。"},"come up with":{"a":[],"s":[["think of","v.","想出"],["devise","v.","設計出"],["propose","v.","提出"]],"u":"come up with a marketing plan 指團隊要想出新行銷方案。"},"for the sake of":{"a":[["at the expense of","prep.","以犧牲……為代價"]],"s":[["for the purpose of","prep.","為了……目的"],["in the interest of","prep.","為了……利益"]],"u":"for the sake of safety 要求戴安全帽，強調出於安全考量。"},"in charge of":{"a":[["reporting to","v.","向……匯報"]],"s":[["responsible for","prep.","負責"],["managing","v.","管理"],["overseeing","v.","監督"]],"u":"is in charge of the branch 指負責台北分行，後接負責範圍。"},"in contrast to":{"a":[["in line with","prep.","與……一致"],["similar to","prep.","類似於"]],"s":[["unlike","prep.","不像"],["as opposed to","prep.","與……相對"]],"u":"in contrast to last quarter 指與上季對比，獲利大幅上升。"},"in control of":{"a":[["under the control of","prep.","受……控制"]],"s":[["in command of","prep.","掌控"],["managing","v.","管理"]],"u":"in control of operations 指已掌控日常營運。"},"in danger of":{"a":[["safe from","adj.","免於……危險"]],"s":[["at risk of","prep.","有……風險"],["threatened by","prep.","受……威脅"]],"u":"in danger of missing deadline，後接動名詞表恐趕不上期限。"},"in exchange for":{"a":[],"s":[["in return for","prep.","作為回報"],["as payment for","prep.","作為……代價"]],"u":"gift in exchange for survey 指填問卷換贈品。"},"in keeping with":{"a":[["out of keeping with","prep.","與……不符"],["inconsistent with","prep.","不一致"]],"s":[["consistent with","prep.","與……一致"],["in line with","prep.","符合"]],"u":"design in keeping with brand image 指設計符合品牌形象。"},"in line with":{"a":[["out of line with","prep.","與……不符"],["contrary to","prep.","與……相反"]],"s":[["consistent with","prep.","與……一致"],["according to","prep.","依照"]],"u":"adjusted in line with inflation 指薪資依通膨幅度調整。"},"in memory of":{"a":[],"s":[["in remembrance of","prep.","紀念"],["to commemorate","prep.","為紀念"]],"u":"in memory of founder 指種樹紀念已故創辦人。"},"in relation to":{"a":[["unrelated to","prep. phr.","與……無關"]],"s":[["regarding","prep.","關於"],["concerning","prep.","關於"],["related to","prep. phr.","與……相關"]],"u":"後接名詞，例句指索取與去年銷售相關的資料，正式書面常用。"},"in response to":{"a":[],"s":[["in reply to","prep. phr.","回覆"],["as a reaction to","prep. phr.","作為對……的反應"]],"u":"後接投訴、請求等名詞，說明降價是因應顧客意見而採取的行動。"},"in return for":{"a":[],"s":[["in exchange for","prep. phr.","作為交換"],["as payment for","prep. phr.","作為……的報酬"]],"u":"句首引出忠誠度，後面主句給折扣，形成付出與回報的對應。"},"in search of":{"a":[],"s":[["looking for","prep. phr.","尋找"],["seeking","prep.","尋求"]],"u":"be in search of 後接職缺人選，如合格會計師，語氣較正式。"},"in the event of":{"a":[],"s":[["in case of","prep. phr.","萬一"],["if there is","conj. phr.","若發生"]],"u":"後接延誤等名詞預告應變方式，通知、公告中常見此開頭。"},"on behalf of":{"a":[],"s":[["for","prep.","為；代表"],["representing","prep.","代表"]],"u":"簽約者代表部門而非個人，後接部門、公司或某人名稱。"},"on the basis of":{"a":[],"s":[["based on","prep. phr.","基於"],["according to","prep.","依照"]],"u":"說明甄選依據是經驗，後接名詞，強調決策有所憑據。"},"regardless of":{"a":[["subject to","prep. phr.","取決於；受……限制"]],"s":[["irrespective of","prep. phr.","不論"],["no matter","conj. phr.","無論"]],"u":"後接職位等名詞，表示出席義務不受身分高低影響。"},"with regard to":{"a":[],"s":[["regarding","prep.","關於"],["concerning","prep.","關於"],["about","prep.","關於"]],"u":"客服書信常用，後接訂單狀態，請對方就該主題聯繫。"},"in accordance with":{"a":[["contrary to","prep. phr.","違反；與……相反"]],"s":[["according to","prep.","依照"],["in line with","prep. phr.","符合"]],"u":"退款依公司政策辦理，後接規定、法律等，正式文件高頻。"},"with respect to":{"a":[],"s":[["regarding","prep.","關於"],["in terms of","prep. phr.","就……而言"]],"u":"限定討論範圍在加班費，政策就此點寫得清楚，避免泛談。"},"desk":{"a":[],"s":[["workstation","n.","工作桌位"],["table","n.","桌子"]],"u":"clear one's desk 指休假前整理桌面，也引申處理完待辦事項。"},"file":{"a":[],"s":[["document","n.","文件"],["record","n.","紀錄"]],"u":"save the file under a name 指以清楚檔名存檔，方便日後搜尋。"},"adapter":{"a":[],"s":[["connector","n.","連接器"],["converter","n.","轉換器"]],"u":"投影機線材規格不合時需轉接器，會議前備妥可避免延誤。"},"battery":{"a":[],"s":[["cell","n.","電池芯"],["power pack","n.","電池組"]],"u":"battery lasts eight hours 表續航八小時，lasts 描述電量。"},"binder":{"a":[],"s":[["folder","n.","資料夾"],["file","n.","檔案夾"]],"u":"合約收在藍色活頁夾，stored in a binder 強調歸檔存放。"},"cabinet":{"a":[],"s":[["cupboard","n.","櫥櫃"],["storage unit","n.","收納櫃"]],"u":"影印紙放在門邊櫃子，beside the door 交代存放位置。"},"computer":{"a":[],"s":[["PC","n.","個人電腦"],["machine","n.","電腦（口語）"]],"u":"computer froze 指當機凍結，restart it 是簡報中斷時的處置。"},"copier":{"a":[],"s":[["photocopier","n.","影印機"],["copy machine","n.","影印機"]],"u":"out of toner 指碳粉用完，影印機故障通知常見此說法。"},"drawer":{"a":[],"s":[["compartment","n.","抽屜格"],["storage drawer","n.","收納抽屜"]],"u":"top drawer 是最上層抽屜，放備用電池方便隨手取用。"},"folder":{"a":[],"s":[["binder","n.","活頁夾"],["file","n.","資料夾"]],"u":"put forms into the folder，紙本資料夾與電腦資料夾同字。"},"monitor":{"a":[],"s":[["screen","n.","螢幕"],["display","n.","顯示器"]],"u":"大螢幕看試算表較不傷眼，monitor 亦可作動詞「監控」。"},"office":{"a":[],"s":[["workplace","n.","工作場所"],["headquarters","n.","總部"]],"u":"five minutes from the station 表通勤距離，新辦公室選址賣點。"},"printer":{"a":[],"s":[["printing machine","n.","印表機"]],"u":"refill the printer with paper 指補紙，with 接耗材。"},"screen":{"a":[],"s":[["display","n.","螢幕"],["monitor","n.","螢幕"]],"u":"tap the screen twice 雙擊螢幕放大地圖，手機操作常用語。"},"server":{"a":[["client","n.","用戶端"]],"s":[["host computer","n.","主機"],["mainframe","n.","大型主機"]],"u":"升級伺服器以應付更多網站流量，handle traffic 是常見搭配。"},"storage":{"a":[],"s":[["storeroom","n.","儲藏室"],["warehouse space","n.","倉儲空間"]],"u":"rent extra storage space 租空間放季節庫存，不可數。"},"supply":{"a":[["demand","n.","需求"],["shortage","n.","短缺"]],"s":[["provisions","n.","用品"],["materials","n.","物資"]],"u":"office supply order 是用品訂單，常與 office 連用。"},"attachment":{"a":[],"s":[["attached file","n.","附加檔案"],["enclosure","n.","附件（信函）"]],"u":"附件含報告最終版，寄信時提醒對方查收的標準說法。"},"bookshelf":{"a":[],"s":[["bookcase","n.","書櫃"],["shelf","n.","架子"]],"u":"參考手冊放在入口旁書架，stored on the bookshelf 交代位置。"},"clipboard":{"a":[],"s":[["writing board","n.","寫字板"]],"u":"巡檢時手持夾板記錄，carry a clipboard 是現場檢查的典型畫面。"},"desk lamp":{"a":[],"s":[["table lamp","n.","桌燈"],["reading lamp","n.","閱讀燈"]],"u":"桌上檯燈補足照明，desk 作名詞修飾 lamp 表用途位置。"},"document":{"a":[],"s":[["file","n.","檔案"],["paperwork","n.","文件資料"]],"u":"sign and return by email簽後電郵回傳，before noon 前。"},"envelope":{"a":[],"s":[["mailing envelope","n.","郵寄信封"]],"u":"支票放入信封並封好，seal an envelope 是寄送前的動作。"},"ergonomic":{"a":[["uncomfortable","adj.","不舒適的"]],"s":[["body-friendly","adj.","符合人體工學的"],["adjustable","adj.","可調整的"]],"u":"人體工學椅減少久坐背痛，辦公家具廣告與採購規格常見。"},"firewall":{"a":[],"s":[["security barrier","n.","安全屏障"],["network protection","n.","網路防護"]],"u":"防火牆阻擋未授權存取，unauthorized access 是資安高頻詞組。"},"furniture":{"a":[],"s":[["furnishings","n.","家具陳設"],["office equipment","n.","辦公設備"]],"u":"furniture 不可數，不加 s；新創買二手家具節省首年開支。"},"highlighter":{"a":[],"s":[["marker pen","n.","標記筆"],["highlight pen","n.","螢光筆"]],"u":"用螢光筆標出需法務審閱的條款，mark the clauses 是搭配。"},"keyboard":{"a":[],"s":[["keypad","n.","鍵盤（小）"],["input device","n.","輸入裝置"]],"u":"咖啡灑上鍵盤致按鍵失靈，spill on 是意外潑灑的說法。"},"keycard":{"a":[],"s":[["access card","n.","門禁卡"],["swipe card","n.","感應卡"]],"u":"下班後以門禁卡進辦公室，after hours 指非上班時間。"},"laminator":{"a":[],"s":[["laminating machine","n.","護貝機"]],"u":"護貝安全標誌防潮，protect from moisture 說明護貝目的。"},"mailbox":{"a":[],"s":[["postbox","n.","郵筒；信箱"],["inbox","n.","收件匣"]],"u":"下樓查信箱找快遞包裹，實體信箱與電郵信箱同字需看情境。"},"microphone":{"a":[["speaker","n.","喇叭"]],"s":[["mic","n.","麥克風（口語）"]],"u":"視訊會議前先測試麥克風，test before the conference 是流程提醒。"},"mousepad":{"a":[],"s":[["mouse mat","n.","滑鼠墊"]],"u":"新滑鼠墊提升無線滑鼠準確度，improve accuracy 說明效果。"},"notebook":{"a":[],"s":[["notepad","n.","便條本"],["journal","n.","筆記本"]],"u":"把客戶電話寫進筆記本，write in a notebook 用介系詞 in。"},"paperclip":{"a":[],"s":[["clip","n.","夾子"],["fastener","n.","固定夾"]],"u":"attach receipt with a paperclip，with 後接所用工具。"},"password":{"a":[],"s":[["passcode","n.","密碼"],["access code","n.","存取碼"]],"u":"定期更換密碼防未授權存取，change regularly 是資安建議。"},"photocopy":{"a":[["original","n.","正本"]],"s":[["copy","v./n.","複印；副本"],["duplicate","v./n.","複製；副本"]],"u":"影印已簽協議，photocopy 作動詞直接接文件，名詞指影本。"},"shredder":{"a":[],"s":[["paper shredder","n.","碎紙機"],["document destroyer","n.","文件銷毀機"]],"u":"機密文件經碎紙機銷毀，go through the shredder 是固定說法。"},"software":{"a":[["hardware","n.","硬體"]],"s":[["program","n.","程式"],["application","n.","應用程式"]],"u":"會計軟體月底自動產生發票，software 不可數、不加 s。"},"telephone":{"a":[],"s":[["phone","n.","電話"]],"u":"answer the telephone 接電話，離開座位時請同事代接。"},"username":{"a":[],"s":[["user ID","n.","使用者代號"],["login name","n.","登入名稱"]],"u":"登入需同時輸入帳號與密碼，enter your username 是表單指示。"},"wireless":{"a":[["wired","adj.","有線的"]],"s":[["Wi-Fi","adj.","無線網路的"],["cordless","adj.","無線的"]],"u":"飯店提供免費無線網路，wireless internet 是住宿設施常見標示。"},"business card":{"a":[],"s":[["name card","n.","名片"],["calling card","n.","名片"]],"u":"介紹後遞上名片，hand someone a business card 是商務禮儀動作。"},"courier":{"a":[],"s":[["messenger","n.","快遞員"],["delivery service","n.","快遞服務"]],"u":"快遞下午來收已簽合約，collect the contracts 指上門取件。"},"equipment":{"a":[],"s":[["gear","n.","裝備"],["machinery","n.","機械設備"]],"u":"安全設備進場前須檢查，equipment 不可數，動詞用單數概念。"},"extension":{"a":[],"s":[["ext.","n.","分機（縮寫）"],["postponement","n.","延期"]],"u":"at extension 245 是分機號碼；另義「延期」須依情境分辨。"},"partition":{"a":[],"s":[["divider","n.","隔板"],["screen","n.","屏風"]],"u":"玻璃隔板分開會議室與開放辦公區，separate A from B。"},"postage":{"a":[],"s":[["mailing cost","n.","郵寄費用"],["stamp cost","n.","郵票費用"]],"u":"國際信件郵資一月調漲，postage for letters 表寄信費用。"},"projector":{"a":[],"s":[["projection device","n.","投影裝置"]],"u":"投影機把投影片投到牆上，display slides on the wall。"},"receptionist":{"a":[["visitor","n.","訪客"]],"s":[["front-desk staff","n.","櫃台人員"],["greeter","n.","接待人員"]],"u":"接待員在櫃台為訪客登記，sign in visitors 是其職責。"},"spreadsheet":{"a":[],"s":[["worksheet","n.","工作表"],["table","n.","表格"]],"u":"update the spreadsheet with figures，以今日數字更新。"},"stationery":{"a":[],"s":[["writing supplies","n.","書寫用品"],["office supplies","n.","辦公用品"]],"u":"stationery 是文具，勿與 stationary（靜止的）拼寫混淆。"},"wastebasket":{"a":[],"s":[["trash can","n.","垃圾桶"],["bin","n.","廢紙簍"]],"u":"週五下班前清空廢紙簍，empty 作動詞指倒空容器。"},"whiteboard":{"a":[],"s":[["marker board","n.","白板"],["dry-erase board","n.","可擦白板"]],"u":"把議程寫在白板上，write on the whiteboard 用介系詞 on。"},"turnstile":{"a":[],"s":[["entry gate","n.","入口閘門"],["barrier gate","n.","閘門"]],"u":"員工在旋轉閘門刷證件進入，tap badges 是感應動作。"},"workstation":{"a":[],"s":[["desk","n.","辦公桌位"],["work area","n.","工作區"]],"u":"實驗室每工作站配雙螢幕與可調椅，each 後接單數名詞。"},"bonus":{"a":[["penalty","n.","罰款"],["deduction","n.","扣款"]],"s":[["incentive pay","n.","獎勵金"],["extra payment","n.","額外給付"]],"u":"performance bonus 是績效獎金，依表現發放而非固定薪資。"},"hire":{"a":[["fire","v.","解雇"],["dismiss","v.","解雇"]],"s":[["employ","v.","雇用"],["recruit","v.","招募"]],"u":"旺季前雇用兩名設計師，hire 後直接接人，表正式聘用。"},"shift":{"a":[],"s":[["work period","n.","班次時段"],["rotation","n.","輪班"]],"u":"night shift 夜班另有時薪津貼，on the night shift 用 on。"},"staff":{"a":[["management","n.","管理階層"]],"s":[["employees","n.","員工"],["workforce","n.","勞動力"]],"u":"all staff members 全體員工，staff 作集合名詞通常不加 s。"},"agenda":{"a":[],"s":[["schedule","n.","議程表"],["program","n.","節目表"]],"u":"議程含預算核准與春季招募，includes 後列會議討論項目。"},"attendee":{"a":[["absentee","n.","缺席者"]],"s":[["participant","n.","參加者"],["delegate","n.","代表"]],"u":"與會者在報到時領名牌與節目表，attendee 由 attend 加 ee。"},"benefit":{"a":[["drawback","n.","缺點"],["disadvantage","n.","不利"]],"s":[["perk","n.","福利"],["advantage","n.","好處"]],"u":"健康保險是全職員工重要福利，benefit 在人事指員工福利。"},"briefing":{"a":[["debriefing","n.","事後檢討會"]],"s":[["update meeting","n.","簡報會議"],["orientation","n.","說明會"]],"u":"晨間簡報涵蓋昨日銷售與今日優先事項，covered 表包含內容。"},"career":{"a":[],"s":[["profession","n.","職業"],["working life","n.","職涯"]],"u":"build a career in finance，在金融業建立職涯，in 後接領域。"},"contract":{"a":[],"s":[["agreement","n.","協議"],["deal","n.","交易合約"]],"u":"審閱付款條件後雙方簽約，both parties 指合約兩造。"},"deadline":{"a":[],"s":[["due date","n.","截止日"],["time limit","n.","期限"]],"u":"申請期限下週一，submit documents soon 提醒儘早送件。"},"intern":{"a":[],"s":[["trainee","n.","受訓者"],["apprentice","n.","學徒"]],"u":"實習生協助市場研究，assist with research 是其工作內容。"},"layoff":{"a":[["hiring","n.","招募"],["recruitment","n.","招募"]],"s":[["job cut","n.","裁員"],["redundancy","n.","裁員（英）"]],"u":"工廠宣布裁員影響八十名工人，affecting 後接受影響人數。"},"manager":{"a":[["subordinate","n.","下屬"]],"s":[["supervisor","n.","主管"],["executive","n.","主管"]],"u":"經理核准本季新筆電預算，approve the budget 是權限展現。"},"mentor":{"a":[["mentee","n.","受指導者"]],"s":[["coach","n.","教練"],["adviser","n.","顧問"]],"u":"導師支援新員工，mentor 亦作動詞指指導後進。"},"morale":{"a":[],"s":[["spirit","n.","士氣"],["motivation","n.","士氣；動力"]],"u":"表揚制度提升員工士氣，improve staff morale 是人事目標。"},"recruit":{"a":[["dismiss","v.","解雇"]],"s":[["hire","v.","雇用"],["enlist","v.","招募"]],"u":"分行夏季前招募三名技師，recruit 強調尋找並吸納人才。"},"remote":{"a":[["on-site","adj.","現場的"],["in-person","adj.","面對面的"]],"s":[["off-site","adj.","異地的"],["virtual","adj.","線上的"]],"u":"remote work 每週允許兩天，allowed twice a week 表頻率。"},"resign":{"a":[["join","v.","加入"],["stay on","v. phr.","留任"]],"s":[["quit","v.","辭職"],["step down","v. phr.","卸任"]],"u":"接受他公司邀約後辭職，resign from 後接離開的職位或公司。"},"retire":{"a":[],"s":[["leave work","v. phr.","退休離職"],["step down","v. phr.","卸任"]],"u":"服務三十年後六月底退休，at the end of June 交代時間點。"},"skill":{"a":[],"s":[["ability","n.","能力"],["competence","n.","勝任能力"]],"u":"溝通是與國際客戶工作的重要技能，valuable skill 表受重視。"},"tenure":{"a":[],"s":[["term of service","n.","任期"],["length of service","n.","年資"]],"u":"任期逾十年，spans more than a decade 表時間跨度。"},"absence":{"a":[["presence","n.","出席"],["attendance","n.","出席"]],"s":[["nonattendance","n.","缺席"],["time off","n.","休假"]],"u":"缺席須事先通報，report in advance 是考勤規定用語。"},"applicant":{"a":[],"s":[["candidate","n.","候選人"],["job seeker","n.","求職者"]],"u":"申請者須繳履歷與兩封推薦，submit by Friday 表期限。"},"assignment":{"a":[],"s":[["task","n.","任務"],["project","n.","專案"]],"u":"週四客戶會議前完成任務，finish before 表交付時限。"},"candidate":{"a":[],"s":[["applicant","n.","申請者"],["contender","n.","競爭者"]],"u":"最強候選人沉著答完技術問題，strongest 表綜合評價最高。"},"colleague":{"a":[],"s":[["coworker","n.","同事"],["teammate","n.","隊友"]],"u":"同事代班讓我參加家庭活動，cover a shift 指代班。"},"credential":{"a":[],"s":[["qualification","n.","資格"],["certificate","n.","證書"]],"u":"面試時出示有效資格證明，present a credential 是查驗程序。"},"department":{"a":[],"s":[["division","n.","事業部"],["unit","n.","單位"]],"u":"行銷部門推出新活動，department 後常接 launched 等部門行動。"},"discipline":{"a":[["indiscipline","n.","無紀律"]],"s":[["rules","n.","紀律規範"],["self-control","n.","自律"]],"u":"明確紀律政策避免誤解，discipline 在人事亦指懲戒處分。"},"eligible":{"a":[["ineligible","adj.","不符合資格的"]],"s":[["qualified","adj.","合格的"],["entitled","adj.","有資格的"]],"u":"eligible for benefits，符合福利資格，for 後接可享權益。"},"employee":{"a":[["employer","n.","雇主"]],"s":[["staff member","n.","員工"],["worker","n.","工作者"]],"u":"新員工首日領筆電與門禁卡，on day one 指到職第一天。"},"employer":{"a":[["employee","n.","員工"]],"s":[["company","n.","公司"],["boss","n.","雇主；老闆"]],"u":"負責任雇主提供安全設備與休息，provides 後列其義務。"},"evaluate":{"a":[],"s":[["assess","v.","評估"],["appraise","v.","評價"]],"u":"依成本、品質、交期評估提案，based on 後列評判標準。"},"expertise":{"a":[["inexperience","n.","缺乏經驗"]],"s":[["know-how","n.","專業訣竅"],["specialist knowledge","n.","專業知識"]],"u":"物流專業知識寶貴，expertise in 後接專長領域。"},"flexible":{"a":[["rigid","adj.","僵化的"],["inflexible","adj.","不彈性的"]],"s":[["adaptable","adj.","能適應的"],["adjustable","adj.","可調整的"]],"u":"flexible working hours 彈性工時，是招募廣告常見福利。"},"guideline":{"a":[],"s":[["instruction","n.","指示"],["standard","n.","標準"]],"u":"繳交報告時遵循準則，follow the guideline 是合規要求。"},"interview":{"a":[],"s":[["job interview","n.","面試"],["meeting","n.","會談"]],"u":"為與區域業務總監面試做準備，prepare for an interview。"},"leadership":{"a":[],"s":[["management","n.","領導管理"],["guidance","n.","指導"]],"u":"強而有力的領導助團隊成功，strong leadership 是常見搭配。"},"onboarding":{"a":[["offboarding","n.","離職流程"]],"s":[["induction","n.","入職培訓"],["orientation","n.","新人說明"]],"u":"新進員工首週完成入職流程，complete onboarding 表走完程序。"},"overtime":{"a":[["regular hours","n.","正常工時"]],"s":[["extra hours","n.","額外工時"],["additional work","n.","加班工作"]],"u":"加班須事先核准，approved beforehand 強調不得先斬後奏。"},"personnel":{"a":[],"s":[["staff","n.","人員"],["employees","n.","員工"]],"u":"人事檔案保密，personnel files 是員工資料的正式說法。"},"position":{"a":[],"s":[["job","n.","工作"],["role","n.","職位"]],"u":"apply for a position 應徵職位，in 後接所屬團隊。"},"qualify":{"a":[["disqualify","v.","取消資格"]],"s":[["be eligible","v. phr.","符合資格"],["meet requirements","v. phr.","符合要求"]],"u":"兩年經驗者符合資深技師資格，qualify for 後接職位。"},"training":{"a":[],"s":[["instruction","n.","訓練指導"],["coaching","n.","培訓"]],"u":"新進員工操作設備前先完成安全訓練，before 表先後順序。"},"vacancy":{"a":[],"s":[["opening","n.","職缺"],["job opening","n.","職缺"]],"u":"線上刊登職缺兩天收到四十份申請，post a vacancy 是招募動作。"},"workload":{"a":[],"s":[["work burden","n.","工作負擔"],["amount of work","n.","工作量"]],"u":"稽核期間工作量增加，increased during the audit 交代時段。"},"achievement":{"a":[["failure","n.","失敗"]],"s":[["accomplishment","n.","成就"],["success","n.","成功"]],"u":"成就在典禮上獲表揚，was recognized 表受到肯定。"},"advancement":{"a":[["demotion","n.","降職"],["setback","n.","挫折"]],"s":[["promotion","n.","晉升"],["progress","n.","進展"]],"u":"職位提供明確晉升機會，advancement opportunities 是招募賣點。"},"attendance":{"a":[["absence","n.","缺席"]],"s":[["presence","n.","出席"],["turnout","n.","出席人數"]],"u":"考勤紀錄每月檢視，attendance records 是人事管理文件。"},"authority":{"a":[],"s":[["power","n.","權力"],["permission","n.","許可"]],"u":"只有經理有權核准休假，have authority to 後接動詞。"},"diversity":{"a":[["uniformity","n.","一致性"]],"s":[["variety","n.","多樣性"],["inclusion","n.","包容"]],"u":"公司重視招募多元性，values diversity in hiring 表企業價值。"},"evaluation":{"a":[],"s":[["assessment","n.","評估"],["appraisal","n.","考核"]],"u":"評估涵蓋團隊合作與準確度，covers 後列考核面向。"},"experience":{"a":[["inexperience","n.","缺乏經驗"]],"s":[["background","n.","背景經驗"],["expertise","n.","專業經驗"]],"u":"物流經驗助團隊迅速解決運輸問題，experience in 後接領域。"},"performance":{"a":[],"s":[["achievement","n.","表現成果"],["results","n.","績效"]],"u":"本季優異表現贏得公司獎，earned him an award 表獲獎。"},"probation":{"a":[],"s":[["trial period","n.","試用期"],["probationary period","n.","試用期"]],"u":"試用期間每週五與導師會面，during probation 引出期間安排。"},"professional":{"a":[["amateur","adj./n.","業餘的；業餘者"],["unprofessional","adj.","不專業的"]],"s":[["expert","adj./n.","專業的；專家"],["qualified","adj.","合格的"]],"u":"電郵保持專業語氣，maintain a professional tone 是職場要求。"},"promotion":{"a":[["demotion","n.","降職"]],"s":[["advancement","n.","晉升"],["upgrade","n.","升級"]],"u":"promotion to manager 升任經理，to 後接新職位名稱。"},"reference":{"a":[],"s":[["recommendation","n.","推薦函；推薦"],["referral","n.","轉介；推薦人"]],"u":"求職時 provide a reference 指提供推薦人聯絡方式，非參考資料。"},"supervisor":{"a":[["subordinate","n.","部屬"]],"s":[["manager","n.","經理；主管"],["superior","n.","上司"]],"u":"退款需先請示時用 ask your supervisor，強調直屬核准權限。"},"workplace":{"a":[],"s":[["office","n.","辦公室"],["work environment","n.","工作環境"]],"u":"tidy workplace 指整潔工作場所，泛指公司環境不只辦公桌。"},"acqui-hire":{"a":[],"s":[["acquire for talent","v.","為人才而收購"],["hire through acquisition","v.","藉收購招攬"]],"u":"acqui-hire 重點在買下團隊人才，而非產品或客戶名單。"},"productivity":{"a":[["inefficiency","n.","低效率"]],"s":[["efficiency","n.","效率"],["output","n.","產出"]],"u":"increase productivity 常指單位時間產出提升，不等於加班時數。"},"qualification":{"a":[["disqualification","n.","取消資格"]],"s":[["credential","n.","資格證明"],["requirement","n.","條件要求"]],"u":"履歷上 list qualifications，多指學歷證照與勝任條件。"},"responsibility":{"a":[["irresponsibility","n.","不負責任"]],"s":[["duty","n.","職責"],["accountability","n.","責任歸屬"]],"u":"take responsibility for mistakes 是承擔錯誤的固定搭配。"},"audit":{"a":[],"s":[["inspection","n.","查核"],["review","n.","審查"]],"u":"external audit 是外部稽核，重點查帳務是否準確合規。"},"account":{"a":[],"s":[["bank account","n.","銀行帳戶"],["profile","n.","帳號資料"]],"u":"check your account balance 先確認餘額，再做大額消費。"},"amount":{"a":[],"s":[["sum","n.","總額"],["quantity","n.","數量"]],"u":"verify the amount 用於轉帳前核對金額，amount 後常接 of。"},"annual":{"a":[["monthly","adj.","每月的"]],"s":[["yearly","adj.","每年的"],["year-end","adj.","年終的"]],"u":"annual report 是年度報告，通常在年初或三月發布。"},"banking":{"a":[],"s":[["financial services","n.","金融服務"],["online banking","n.","網路銀行"]],"u":"online banking 指線上辦理轉帳查詢，非銀行分行本身。"},"billing":{"a":[],"s":[["invoicing","n.","開立發票"],["charging","n.","收費作業"]],"u":"billing errors 是帳單錯誤，發現後應立即通報更正。"},"budget":{"a":[],"s":[["funds","n.","經費"],["spending plan","n.","支出計畫"]],"u":"reduce the travel budget 是刪減差旅預算以挪作他用。"},"capital":{"a":[["debt","n.","債務"]],"s":[["funds","n.","資金"],["investment money","n.","投資資金"]],"u":"raise capital 是募集擴張資金，勿與首都 capital 混淆。"},"charge":{"a":[],"s":[["fee","n.","費用"],["cost","n.","收費金額"]],"u":"add a charge for parking 指額外收取停車費，charge 可數。"},"credit":{"a":[["debit","n.","借記；扣款"]],"s":[["creditworthiness","n.","信用狀況"],["loan eligibility","n.","貸款資格"]],"u":"good credit 有助取得低利貸款，重點是信用紀錄良好。"},"deposit":{"a":[["withdrawal","n.","提款"]],"s":[["down payment","n.","訂金"],["security deposit","n.","押金"]],"u":"pay a deposit 預訂設備時先付訂金，與存款義需看情境。"},"income":{"a":[["expense","n.","支出"],["outgo","n.","支出"]],"s":[["earnings","n.","收入"],["revenue","n.","收益"]],"u":"monthly income 是每月收入，加班會使總額增加。"},"profit":{"a":[["loss","n.","虧損"]],"s":[["earnings","n.","盈餘"],["gain","n.","獲利"]],"u":"make a profit 指扣除成本後賺錢，假日季常是旺季。"},"receipt":{"a":[],"s":[["proof of purchase","n.","購買證明"],["sales slip","n.","銷售單據"]],"u":"keep your receipt 退貨時憑收據證明，勿與 recipe 混淆。"},"salary":{"a":[],"s":[["pay","n.","薪資"],["wage","n.","工資"]],"u":"competitive salary 加福利獎金，salary 多為月薪或年薪。"},"accumulate":{"a":[["decrease","v.","減少"],["disperse","v.","消散"]],"s":[["build up","v.","累積"],["pile up","v.","堆積"]],"u":"interest will accumulate 延遲付款利息會不斷累加。"},"balance":{"a":[],"s":[["remaining amount","n.","剩餘金額"],["account balance","n.","帳戶餘額"]],"u":"check the balance on your card 買票前先確認卡片餘額。"},"calculate":{"a":[["estimate","v.","估算"]],"s":[["compute","v.","計算"],["figure out","v.","算出"]],"u":"calculate the total including fees 總額須含運費一起算。"},"deductible":{"a":[["non-deductible","adj.","不可扣除的"]],"s":[["tax-deductible","adj.","可抵稅的"],["allowable","adj.","可扣除的"]],"u":"expenses are deductible 指報稅時可扣除，並非免費。"},"dividend":{"a":[],"s":[["payout","n.","配息"],["distribution","n.","分配款"]],"u":"receive a dividend 是股東領股利，源於公司盈餘分配。"},"earnings":{"a":[["losses","n.","虧損"]],"s":[["profit","n.","利潤"],["income","n.","收益"]],"u":"earnings exceeded forecasts 指季盈餘優於預期。"},"equity":{"a":[["debt","n.","負債"]],"s":[["ownership stake","n.","持股權益"],["shares","n.","股份"]],"u":"sell a share of equity 是出售部分股權換取擴張資金。"},"estimate":{"a":[["actual cost","n.","實際費用"]],"s":[["quotation","n.","報價"],["approximation","n.","估計值"]],"u":"contractor gave an estimate 是維修前概估，金額未必最終。"},"expense":{"a":[["income","n.","收入"],["savings","n.","節省"]],"s":[["cost","n.","成本"],["expenditure","n.","支出"]],"u":"largest expense 指最大開銷項目，差旅旺季尤其明顯。"},"finance":{"a":[],"s":[["financial management","n.","財務管理"],["funding","n.","資金籌措"]],"u":"study finance 是主修財務，後管理公司投資業務。"},"forecast":{"a":[["actual result","n.","實際結果"]],"s":[["projection","n.","預估"],["prediction","n.","預測"]],"u":"sales forecast looks optimistic 是銷售預測偏樂觀。"},"interest":{"a":[],"s":[["interest rate","n.","利率"],["borrowing cost","n.","借貸成本"]],"u":"lower interest rates 降息鼓勵借貸，此 interest 非興趣。"},"invoice":{"a":[],"s":[["bill","n.","帳單"],["statement","n.","對帳單"]],"u":"send the invoice to accounting 請款發票寄會計部門。"},"overdue":{"a":[["current","adj.","未逾期的"],["paid","adj.","已付清的"]],"s":[["late","adj.","遲繳的"],["past due","adj.","已逾期的"]],"u":"thirty days overdue 表示帳款已逾期三十天未付。"},"payable":{"a":[["receivable","n.","應收帳款"]],"s":[["amount owed","n.","應付金額"],["accounts payable","n.","應付帳款"]],"u":"largest payable 是本月最大應付款，如倉庫租金。"},"payment":{"a":[["nonpayment","n.","未付款"]],"s":[["remittance","n.","匯款"],["settlement","n.","結清款項"]],"u":"accept payment by card 說明可接受的付款方式。"},"payroll":{"a":[],"s":[["salary payment","n.","薪資發放"],["wage processing","n.","薪資作業"]],"u":"payroll is processed 指薪資在固定週五發放作業。"},"revenue":{"a":[["expense","n.","費用"]],"s":[["sales income","n.","銷售收入"],["turnover","n.","營業額"]],"u":"revenue grow 是營收成長，未扣除成本不等於利潤。"},"savings":{"a":[["spending","n.","支出"]],"s":[["cost savings","n.","成本節省"],["reserves","n.","儲備金"]],"u":"significant cost savings 指方案能省下可觀成本。"},"solvency":{"a":[["insolvency","n.","無償付能力"]],"s":[["financial soundness","n.","財務健全"],["ability to pay","n.","償債能力"]],"u":"review solvency 放貸前查公司能否長期償還債務。"},"statement":{"a":[],"s":[["bank statement","n.","銀行對帳單"],["financial report","n.","財務報表"]],"u":"check your bank statement 核對交易有無錯誤或盜刷。"},"transfer":{"a":[["receive","v.","接收"]],"s":[["remit","v.","匯款"],["move funds","v.","轉移資金"]],"u":"transfer funds to your account 下午把款項轉入帳戶。"},"withdraw":{"a":[["deposit","v.","存入"]],"s":[["take out","v.","提領"],["draw cash","v.","領現金"]],"u":"withdraw cash from an ATM 在提款機領現金。"},"allowance":{"a":[],"s":[["stipend","n.","津貼"],["benefit","n.","補助"]],"u":"monthly travel allowance 是每月差旅津貼，非基本薪資。"},"bookkeeping":{"a":[],"s":[["accounting records","n.","會計紀錄"],["record-keeping","n.","記帳作業"]],"u":"accurate bookkeeping 帳記得準，年終稽核較輕鬆。"},"commission":{"a":[],"s":[["sales commission","n.","銷售佣金"],["fee","n.","抽成費用"]],"u":"earn a commission on each deal 每成交一筆抽佣金。"},"compensation":{"a":[],"s":[["pay package","n.","薪酬福利"],["reimbursement","n.","補償金"]],"u":"compensation package 含薪資與健保等整體待遇。"},"depreciation":{"a":[["appreciation","n.","增值"]],"s":[["value decline","n.","價值減損"],["write-down","n.","帳面減值"]],"u":"calculate depreciation 新設備成本逐年攤提折舊。"},"discount rate":{"a":[],"s":[["discount factor rate","n.","折現因子利率"],["present-value rate","n.","現值折算率"]],"u":"discount rate 用來把未來現金流折算成現值。"},"expenditure":{"a":[["revenue","n.","營收"],["income","n.","收入"]],"s":[["spending","n.","支出"],["outlay","n.","開銷"]],"u":"capital expenditure 是資本支出，如購置設備廠房。"},"installment":{"a":[["lump sum","n.","一次付清"]],"s":[["monthly payment","n.","月付額"],["partial payment","n.","分期款"]],"u":"pay in monthly installments 分月付款，非一次繳清。"},"investment":{"a":[["divestment","n.","撤資"]],"s":[["capital outlay","n.","資本投入"],["asset purchase","n.","資產購置"]],"u":"investment should yield returns 投資預期帶來穩定報酬。"},"outstanding":{"a":[["settled","adj.","已結清的"],["paid","adj.","已付的"]],"s":[["unpaid","adj.","未付的"],["overdue","adj.","逾期的"]],"u":"settle the outstanding balance 結清未付餘額，此義非傑出。"},"quarterly":{"a":[["annually","adv.","每年地"]],"s":[["every three months","adv.","每三個月"],["three-monthly","adj.","每季的"]],"u":"quarterly statements 每季寄給投資人的報表。"},"receivable":{"a":[["payable","n.","應付帳款"]],"s":[["amount due","n.","應收金額"],["accounts receivable","n.","應收帳款"]],"u":"collect each receivable 開票後三十天內收回應收款。"},"transaction":{"a":[],"s":[["deal","n.","交易"],["payment record","n.","交易紀錄"]],"u":"each transaction is recorded 每筆交易自動留紀錄。"},"amortization":{"a":[],"s":[["cost allocation","n.","成本分攤"],["gradual write-off","n.","逐期攤銷"]],"u":"amortization spread over five years 授權費分五年攤銷。"},"clawback":{"a":[],"s":[["bonus recovery","n.","獎金追回"],["repayment clause","n.","追償條款"]],"u":"clawback clause 財報重編後公司可追回已發獎金。"},"liquidity":{"a":[["illiquidity","n.","流動性不足"]],"s":[["cash availability","n.","現金可用性"],["ready funds","n.","可用資金"]],"u":"maintain liquidity 淡季仍保留現金應付支出。"},"reimbursement":{"a":[],"s":[["repayment","n.","償還"],["refund","n.","退款"]],"u":"submit receipts for reimbursement 憑收據申請報銷。"},"lease":{"a":[],"s":[["rental agreement","n.","租賃合約"],["tenancy contract","n.","租約"]],"u":"lease runs for three years 租約自一月起為期三年。"},"patio":{"a":[],"s":[["terrace","n.","露台"],["courtyard","n.","庭院"]],"u":"coffee on the patio 在戶外露台喝咖啡，偏地面空間。"},"rent":{"a":[],"s":[["rental fee","n.","租金"],["lease payment","n.","租賃付款"]],"u":"monthly rent includes water 月租含水費不含電費。"},"balcony":{"a":[],"s":[["terrace","n.","陽台露台"],["veranda","n.","走廊式陽台"]],"u":"balcony overlooking the park 陽台可俯瞰公園景色。"},"broker":{"a":[],"s":[["agent","n.","仲介"],["intermediary","n.","中介人"]],"u":"broker helped find an office 仲介協助尋找站旁辦公室。"},"building":{"a":[],"s":[["property","n.","建築物"],["structure","n.","建物"]],"u":"office building has security 辦公大樓有全天保全。"},"corridor":{"a":[],"s":[["hallway","n.","走廊"],["passageway","n.","通道"]],"u":"keep the corridor clear 緊急時走廊須保持暢通。"},"heating":{"a":[["cooling","n.","冷卻；空調"]],"s":[["heating system","n.","供暖系統"],["warmth","n.","暖氣供應"]],"u":"heating costs rise in winter 冬季供暖費用大幅上升。"},"lobby":{"a":[],"s":[["entrance hall","n.","門廳"],["reception area","n.","接待區"]],"u":"waited in the lobby 房間準備好前先在大廳等候。"},"rooftop":{"a":[["basement","n.","地下室"]],"s":[["roof terrace","n.","屋頂露台"],["top of building","n.","樓頂"]],"u":"lunch on the rooftop terrace 在屋頂平台用午餐。"},"tenant":{"a":[["landlord","n.","房東"]],"s":[["renter","n.","承租人"],["lessee","n.","承租方"]],"u":"tenant reported to landlord 房客向房東通報破窗。"},"appraisal":{"a":[],"s":[["valuation","n.","估價"],["assessment","n.","評估鑑定"]],"u":"bank ordered an appraisal 核貸前先鑑定房屋價值。"},"commercial":{"a":[["residential","adj.","住宅的"]],"s":[["business","adj.","商業用途的"],["retail","adj.","零售的"]],"u":"reserved for commercial use 一樓劃作商業使用。"},"elevator":{"a":[],"s":[["lift","n.","電梯（英式）"]],"u":"elevator is out of service 電梯停用至週五，改走樓梯。"},"entrance":{"a":[["exit","n.","出口"]],"s":[["entry","n.","入口"],["doorway","n.","門口"]],"u":"use the entrance on east side 訪客走東側入口。"},"facility":{"a":[],"s":[["amenity","n.","設施"],["venue","n.","場館"]],"u":"sports facility includes pool 運動設施含泳池健身房。"},"floor plan":{"a":[],"s":[["layout","n.","格局圖"],["blueprint","n.","建築藍圖"]],"u":"floor plan shows bedrooms 平面圖標示房間與廚房配置。"},"landlord":{"a":[["tenant","n.","房客"]],"s":[["property owner","n.","房產所有人"],["lessor","n.","出租方"]],"u":"landlord agreed to repair 房東同意修漏水屋頂。"},"mortgage":{"a":[],"s":[["home loan","n.","房屋貸款"],["housing loan","n.","房貸"]],"u":"take out a mortgage 貸款買首間房，take out 為申辦。"},"occupancy":{"a":[["vacancy","n.","空置；空房"]],"s":[["occupancy rate","n.","入住率"],["usage rate","n.","使用率"]],"u":"occupancy reached ninety percent 節慶期間飯店近滿房。"},"plumbing":{"a":[],"s":[["piping system","n.","管線系統"],["water pipes","n.","水管"]],"u":"old plumbing caused leaks 老舊水管造成地下室漏水。"},"premises":{"a":[],"s":[["property","n.","房地產場所"],["site","n.","場地"]],"u":"on the premises 指在該場所範圍內，常用於禁菸規定。"},"property":{"a":[],"s":[["real estate","n.","房地產"],["asset","n.","資產"]],"u":"property includes a garden 該房產附花園與小車庫。"},"stairwell":{"a":[],"s":[["staircase area","n.","樓梯區"],["stairs","n.","樓梯"]],"u":"use the stairwell 電梯故障時改走樓梯間。"},"utilities":{"a":[],"s":[["utility bills","n.","水電費"],["public services","n.","公用事業"]],"u":"utilities billed separately 水電瓦斯費月底另行計收。"},"construction":{"a":[["demolition","n.","拆除"]],"s":[["building work","n.","營建工程"],["development","n.","開發建設"]],"u":"construction will finish 圖書館工程明春完工。"},"maintenance":{"a":[["neglect","n.","疏於維護"]],"s":[["upkeep","n.","保養維護"],["servicing","n.","維修保養"]],"u":"regular maintenance 定期保養讓機器安全運轉。"},"parking lot":{"a":[],"s":[["car park","n.","停車場（英式）"],["parking area","n.","停車區"]],"u":"parking lot holds fifty cars 樓後停車場可停五十輛。"},"renovation":{"a":[],"s":[["remodeling","n.","改建翻修"],["refurbishment","n.","整修翻新"]],"u":"renovation will take six weeks 辦公室翻修約需六週。"},"air conditioning":{"a":[["heating","n.","暖氣"]],"s":[["AC","n.","空調"],["cooling system","n.","冷氣系統"]],"u":"air conditioning will be repaired 明早維修冷氣系統。"},"security deposit":{"a":[],"s":[["rental deposit","n.","租賃押金"],["bond","n.","保證金"]],"u":"deposit equal to one month's rent 押金等同一個月租金。"},"square footage":{"a":[],"s":[["floor area","n.","樓地板面積"],["total area","n.","總面積"]],"u":"listing states square footage 房源標示各房面積大小。"},"ventilation":{"a":[],"s":[["airflow","n.","空氣流通"],["air circulation","n.","通風循環"]],"u":"good ventilation 商業廚房需良好通風排熱排煙。"},"board":{"a":[["disembark","v.","下機下船"],["alight","v.","下車"]],"s":[["get on","v.","登上"],["embark","v.","登機登船"]],"u":"board the plane 起飛前三十分鐘開始登機。"},"fare":{"a":[],"s":[["ticket price","n.","票價"],["transport cost","n.","交通費"]],"u":"bus fare to airport 機場巴士票價比計程車便宜。"},"gate":{"a":[],"s":[["departure gate","n.","登機門"],["boarding gate","n.","登機口"]],"u":"departure gate changed 登機門變更須看螢幕確認。"},"hotel":{"a":[],"s":[["lodging","n.","住宿"],["inn","n.","旅館"]],"u":"booked a hotel near venue 住會議中心附近省交通時間。"},"route":{"a":[],"s":[["path","n.","路線"],["itinerary","n.","行程路線"]],"u":"scenic route passes through 風景路線途經山湖村落。"},"seat":{"a":[],"s":[["chair","n.","座椅"],["place","n.","座位"]],"u":"window seat 靠窗座位適合欣賞雲景，訂票時選。"},"tour":{"a":[],"s":[["guided trip","n.","導覽行程"],["excursion","n.","短程旅遊"]],"u":"guided tour includes lunch 導覽行程含午餐與景點。"},"train":{"a":[],"s":[["rail service","n.","鐵路列車"],["railway train","n.","火車"]],"u":"train to airport leaves 機場列車每十五分鐘一班。"},"trip":{"a":[],"s":[["journey","n.","旅程"],["business travel","n.","商務出差"]],"u":"business trip to Osaka 赴大阪與供應商開會出差。"},"airport":{"a":[],"s":[["air terminal","n.","航廈"],["airfield","n.","機場場地"]],"u":"arrive at airport early 國際航班提前兩小時抵達。"},"altitude":{"a":[["depth","n.","深度"]],"s":[["height","n.","高度"],["elevation","n.","海拔"]],"u":"cruising altitude 是飛機巡航高度，達此高度較平穩。"},"arrival":{"a":[["departure","n.","出發"]],"s":[["landing","n.","抵達降落"],["coming","n.","到達"]],"u":"confirm arrival time 確認抵達時間以安排接機。"},"baggage":{"a":[],"s":[["luggage","n.","行李"],["checked bags","n.","托運行李"]],"u":"check baggage up to limit 托運行李免費上限二十三公斤。"},"boarding":{"a":[["disembarkation","n.","下機"]],"s":[["embarkation","n.","登機作業"],["getting on board","n.","登機"]],"u":"boarding begins 登機在起飛前三十分鐘開始。"},"booking":{"a":[["cancellation","n.","取消預訂"]],"s":[["reservation","n.","預訂"],["confirmed order","n.","已確認訂單"]],"u":"booking is confirmed 訂位已確認並寄送收據。"},"cancel":{"a":[["confirm","v.","確認"],["book","v.","預訂"]],"s":[["call off","v.","取消"],["revoke","v.","撤銷"]],"u":"cancel your reservation 計畫變更提前一天取消訂房。"},"carrier":{"a":[],"s":[["airline","n.","航空公司"],["transport provider","n.","承運業者"]],"u":"choose a carrier 選改票政策彈性的航空公司。"},"commute":{"a":[],"s":[["travel to work","v.","通勤上班"],["daily journey","n.","每日通勤"]],"u":"commutes by train 每早搭火車通勤，commute 可作動詞。"},"customs":{"a":[],"s":[["border inspection","n.","邊境查驗"],["customs office","n.","海關單位"]],"u":"declare items at customs 貴重物品入境須向海關申報。"},"delay":{"a":[["punctuality","n.","準時"]],"s":[["postponement","n.","延後"],["holdup","n.","耽擱"]],"u":"weather caused a delay 惡劣天氣使航班晚到兩小時。"},"flight":{"a":[],"s":[["air service","n.","航班服務"],["plane trip","n.","飛行旅程"]],"u":"morning flight to Tokyo 早班機午餐前抵東京很方便。"},"luggage":{"a":[],"s":[["baggage","n.","行李"],["bags","n.","行李包"]],"u":"packed her luggage 前一晚打包行李趕早班機。"},"taxi":{"a":[],"s":[["cab","n.","計程車"],["taxicab","n.","出租車"]],"u":"took a taxi from hotel 從飯店搭計程車到會場。"},"ticket":{"a":[],"s":[["pass","n.","票證"],["fare ticket","n.","車票"]],"u":"keep your ticket 查票前保留車票勿丟棄。"},"travel":{"a":[["stay","v.","停留"]],"s":[["go on a trip","v.","出差旅行"],["journey","v.","旅行"]],"u":"travel to Osaka 下週赴大阪參加商展，travel 後接 to。"},"check-in":{"a":[["check-out","n.","退房；離境報到"]],"s":[["registration","n.","報到登記"],["boarding check","n.","登機報到"]],"u":"online check-in opens 線上報到提前二十四小時開放。"},"departure":{"a":[["arrival","n.","抵達"]],"s":[["leaving","n.","離開出發"],["takeoff time","n.","起飛時間"]],"u":"departure was delayed 大雨使出發延誤四十分鐘。"},"highway":{"a":[],"s":[["expressway","n.","快速道路"],["freeway","n.","高速公路"]],"u":"traffic on highway 高速公路車流緩慢，留意塞車。"},"itinerary":{"a":[],"s":[["schedule","n.","行程表"],["travel plan","n.","旅行計畫"]],"u":"emailed revised itinerary 把修訂行程寄給與會者。"},"journey":{"a":[],"s":[["trip","n.","旅途"],["voyage","n.","航程"]],"u":"overnight journey 夜間旅程讓團隊有空看報告。"},"overhead":{"a":[["below","prep./adv.","在下方"],["underfoot","adv.","腳下的"]],"s":[["above","prep./adv.","在上方"],["overhead compartment","n.","頭頂置物櫃"]],"u":"overhead compartment指機上頭頂置物櫃，勿混費用義。"},"passenger":{"a":[],"s":[["traveler","n.","旅客"],["rider","n.","搭乘者"]],"u":"passenger搭機須show ID，駕駛則稱pilot。"},"passport":{"a":[],"s":[["travel document","n.","旅行證件"],["identification","n.","身分證明"]],"u":"renew a passport為換發護照，出國前辦理。"},"platform":{"a":[],"s":[["track","n.","月台／軌道"],["stage","n.","平台"]],"u":"wait on platform 3，在三號月台等車用on。"},"subway":{"a":[],"s":[["metro","n.","地鐵"],["underground","n.","地下鐵"]],"u":"take the subway搭地鐵，尖峰時段較快。"},"terminal":{"a":[],"s":[["station","n.","車站"],["hub","n.","樞紐站"]],"u":"airport terminal為航廈，設check-in櫃檯。"},"vehicle":{"a":[],"s":[["car","n.","汽車"],["automobile","n.","汽車"]],"u":"company vehicle為公務車，泛稱各類車輛。"},"connection":{"a":[["direct flight","n.","直飛航班"]],"s":[["transfer","n.","轉機"],["link","n.","連結"]],"u":"short connection in Seoul指首爾短暫轉機。"},"destination":{"a":[["origin","n.","出發地"],["departure point","n.","出發點"]],"s":[["endpoint","n.","終點"],["goal","n.","目的地／目標"]],"u":"popular destination為熱門目的地，對照origin。"},"excursion":{"a":[],"s":[["tour","n.","遊覽"],["outing","n.","短程出遊"],["trip","n.","旅行"]],"u":"excursion多為當日短程遊覽，含導覽行程。"},"brand":{"a":[],"s":[["label","n.","品牌"],["trademark","n.","商標"]],"u":"local brand贏得repeat orders，品牌忠誠為loyalty。"},"sales":{"a":[],"s":[["revenue","n.","營收"],["turnover","n.","營業額"]],"u":"online sales rose，線上銷售上升；sales team業務部。"},"trend":{"a":[],"s":[["tendency","n.","傾向"],["direction","n.","走向"]],"u":"growing trend among employees，員工間漸成趨勢。"},"appeal":{"a":[["repel","v.","使反感"],["deter","v.","嚇阻"]],"s":[["attract","v.","吸引"],["interest","v.","引起興趣"]],"u":"appeal to young buyers，吸引年輕買家固定用to。"},"attract":{"a":[["repel","v.","排斥"],["discourage","v.","勸阻"]],"s":[["draw","v.","吸引"],["appeal to","v.","吸引"]],"u":"attract buyers直接接受詞，與appeal to不同。"},"brochure":{"a":[],"s":[["pamphlet","n.","小冊子"],["leaflet","n.","傳單"],["booklet","n.","手冊"]],"u":"pick up a brochure，拿取介紹方案的型錄。"},"campaign":{"a":[],"s":[["promotion","n.","促銷活動"],["drive","n.","推廣活動"]],"u":"launch a campaign推出活動，spring campaign春季檔期。"},"catalog":{"a":[],"s":[["catalogue","n.","目錄"],["directory","n.","名錄"],["list","n.","清單"]],"u":"updated catalog lists prices，新目錄列明價格。"},"consumer":{"a":[["producer","n.","生產者"],["seller","n.","賣家"]],"s":[["buyer","n.","買家"],["shopper","n.","購物者"],["user","n.","使用者"]],"u":"consumer泛指最終消費者，常先比較評論。"},"customer":{"a":[["seller","n.","賣家"],["vendor","n.","供應商"]],"s":[["client","n.","客戶"],["buyer","n.","買家"],["patron","n.","常客"]],"u":"loyal customer為忠誠顧客，服務業多用client。"},"demand":{"a":[["supply","n.","供給"]],"s":[["need","n.","需求"],["requirement","n.","需要"]],"u":"demand for bikes rose，對單車需求上升用for。"},"feature":{"a":[],"s":[["function","n.","功能"],["characteristic","n.","特性"],["trait","n.","特徵"]],"u":"new feature lets users track，新功能供追蹤紀錄。"},"launch":{"a":[["withdraw","v.","撤回"],["discontinue","v.","停產"]],"s":[["introduce","v.","推出"],["release","v.","發布"],["roll out","v.","推出"]],"u":"launch software before展會，推出新版軟體。"},"market":{"a":[],"s":[["marketplace","n.","市場"],["sector","n.","產業領域"]],"u":"enter a market through partner，透過夥伴進軍市場。"},"product":{"a":[],"s":[["item","n.","商品"],["goods","n.","貨品"],["merchandise","n.","商品"]],"u":"product passed safety tests，產品通過安全檢測。"},"promote":{"a":[["demote","v.","降職／降級"]],"s":[["advertise","v.","宣傳"],["market","v.","行銷"],["push","v.","推廣"]],"u":"promote tea with tastings，以試飲推廣新茶。"},"rebate":{"a":[["surcharge","n.","附加費"]],"s":[["refund","n.","退款"],["cashback","n.","現金回饋"],["discount","n.","折扣"]],"u":"mail the form for a rebate，寄表申請返現。"},"retail":{"a":[["wholesale","n./adj.","批發"]],"s":[["direct sale","n.","直接銷售"]],"u":"retail prices為零售價，對照wholesale批發價。"},"sample":{"a":[],"s":[["specimen","n.","樣本"],["example","n.","範例"]],"u":"send a sample for approval，寄樣品供品質核准。"},"target":{"a":[],"s":[["audience","n.","目標受眾"],["goal","n.","目標"]],"u":"target audience為目標客群，行銷固定搭配。"},"advertise":{"a":[],"s":[["promote","v.","宣傳"],["publicize","v.","宣傳"]],"u":"advertise specials on social media，社群打廣告用on。"},"awareness":{"a":[["ignorance","n.","無知"],["unawareness","n.","未察覺"]],"s":[["recognition","n.","認知度"],["consciousness","n.","意識"]],"u":"raise brand awareness，提升品牌知名度用raise。"},"behavior":{"a":[],"s":[["conduct","n.","行為"],["habits","n.","習慣"],["actions","n.","舉動"]],"u":"consumer behavior指消費者行為，定價前先分析。"},"billboard":{"a":[],"s":[["signboard","n.","看板"],["advertising board","n.","廣告牌"]],"u":"billboard near station，車站旁大型廣告看板。"},"competitor":{"a":[["partner","n.","夥伴"],["ally","n.","盟友"]],"s":[["rival","n.","對手"],["contender","n.","競爭者"]],"u":"closest competitor降價，指最接近的競爭對手。"},"convince":{"a":[["dissuade","v.","勸阻"],["discourage","v.","使打消念頭"]],"s":[["persuade","v.","說服"],["assure","v.","使確信"]],"u":"convince retailers to stock，說服零售商進貨。"},"demographic":{"a":[],"s":[["age group","n.","年齡族群"],["population group","n.","人口族群"]],"u":"younger demographic指較年輕的人口族群。"},"discount":{"a":[["markup","n.","加價"],["surcharge","n.","附加費"]],"s":[["price cut","n.","降價"],["reduction","n.","減價"],["markdown","n.","標價下調"]],"u":"10% discount on weekdays，平日享九折優惠。"},"display":{"a":[["hide","v.","隱藏"],["conceal","v.","遮掩"]],"s":[["exhibit","v./n.","展出"],["showcase","v./n.","展示"],["presentation","n.","呈現"]],"u":"window display吸引路人，指櫥窗展示。"},"generate":{"a":[["reduce","v.","減少"],["eliminate","v.","消除"]],"s":[["produce","v.","產生"],["create","v.","創造"],["bring in","v.","帶來"]],"u":"generate online traffic，帶來大量線上流量。"},"incentive":{"a":[["deterrent","n.","嚇阻因素"],["penalty","n.","罰則"]],"s":[["motivation","n.","動機"],["reward","n.","獎勵"],["inducement","n.","誘因"]],"u":"incentive to buy early，提供提早購買的誘因。"},"influence":{"a":[],"s":[["affect","v.","影響"],["impact","v./n.","衝擊／影響"],["sway","v.","左右"]],"u":"reviews influence decisions，評論影響購買決定。"},"loyalty":{"a":[["disloyalty","n.","不忠"],["betrayal","n.","背叛"]],"s":[["devotion","n.","忠誠"],["faithfulness","n.","忠實"]],"u":"points build loyalty，獎勵點數建立顧客忠誠。"},"marketing":{"a":[],"s":[["promotion","n.","推廣"],["advertising","n.","廣告"]],"u":"marketing materials為行銷素材，部門亦稱Marketing。"},"outreach":{"a":[],"s":[["engagement","n.","互動接觸"],["community work","n.","社區工作"]],"u":"community outreach指社區外展推廣服務。"},"prospect":{"a":[],"s":[["potential customer","n.","潛在客戶"],["lead","n.","潛在商機"]],"u":"prospect收到sample，指潛在客戶收到樣品。"},"purchase":{"a":[["sale","n.","銷售"],["refund","n.","退貨退款"]],"s":[["buy","v./n.","購買"],["acquisition","n.","取得"]],"u":"return a purchase為退回購買品，較buy正式。"},"recommend":{"a":[["discourage","v.","勸阻"],["warn against","v.","警告勿做"]],"s":[["suggest","v.","建議"],["advise","v.","建議"],["endorse","v.","推薦背書"]],"u":"recommend booking early，後接動名詞勿用to V。"},"referral":{"a":[],"s":[["recommendation","n.","推薦"],["introduction","n.","引介"]],"u":"through a referral指經推薦而來，常設獎勵計畫。"},"seasonal":{"a":[["year-round","adj.","全年性的"]],"s":[["periodic","adj.","週期性的"]],"u":"seasonal demand節前上升，對照year-round全年。"},"segment":{"a":[["whole","n.","整體"]],"s":[["section","n.","區段"],["group","n.","群體"],["divide","v.","區隔"]],"u":"market segment為市場區隔，依客群分群。"},"showcase":{"a":[["hide","v.","隱藏"]],"s":[["display","v./n.","展示"],["exhibit","v./n.","展出"],["highlight","v.","突顯"]],"u":"booth showcases devices，展位展示最新設備。"},"strategy":{"a":[],"s":[["plan","n.","計畫"],["approach","n.","做法"],["tactic","n.","戰術"]],"u":"pricing strategy著重長期價值，focus on value。"},"survey":{"a":[],"s":[["poll","n.","民調"],["questionnaire","n.","問卷"],["study","n.","調查研究"]],"u":"conduct a survey進行調查，顯示員工偏好。"},"wholesale":{"a":[["retail","n./adj.","零售"]],"s":[["bulk","adj.","大批的"]],"u":"wholesale price適用大量訂單，對照零售價。"},"acquisition":{"a":[["loss","n.","流失"],["disposal","n.","處分"]],"s":[["obtaining","n.","取得"],["purchase","n.","收購"]],"u":"customer acquisition cost為獲客成本。"},"conversion":{"a":[],"s":[["transformation","n.","轉變"],["changeover","n.","轉換"]],"u":"improve conversion指提升訪客購買轉換率。"},"differentiate":{"a":[["merge","v.","合併"],["imitate","v.","模仿"]],"s":[["distinguish","v.","區別"],["set apart","v.","使與眾不同"]],"u":"differentiate itself from rivals，與對手區隔。"},"endorsement":{"a":[["opposition","n.","反對"],["criticism","n.","批評"]],"s":[["backing","n.","支持"],["approval","n.","認可"],["testimonial","n.","推薦見證"]],"u":"public endorsement為公開代言與背書。"},"exclusive":{"a":[["inclusive","adj.","包容的"],["shared","adj.","共享的"]],"s":[["sole","adj.","獨家的"],["private","adj.","專屬的"],["limited","adj.","限定的"]],"u":"exclusive discounts指會員專屬折扣。"},"merchandise":{"a":[],"s":[["goods","n.","貨品"],["products","n.","產品"],["stock","n.","存貨"]],"u":"seasonal merchandise到貨，不可數不加s。"},"popularity":{"a":[["unpopularity","n.","不受歡迎"],["obscurity","n.","默默無名"]],"s":[["appeal","n.","吸引力"],["fame","n.","名氣"]],"u":"gain popularity指受歡迎程度上升。"},"preference":{"a":[["dislike","n.","不喜歡"],["aversion","n.","厭惡"]],"s":[["liking","n.","喜好"],["choice","n.","選擇"],["favor","n.","偏愛"]],"u":"preference for smaller sizes，偏好較小尺寸用for。"},"promotional":{"a":[],"s":[["advertising","adj.","廣告的"],["marketing","adj.","行銷的"]],"u":"promotional materials為促銷素材，修飾名詞。"},"publicity":{"a":[["secrecy","n.","保密"],["obscurity","n.","無名"]],"s":[["exposure","n.","曝光"],["coverage","n.","報導"],["attention","n.","關注"]],"u":"positive publicity指正面媒體宣傳曝光。"},"sponsorship":{"a":[],"s":[["backing","n.","贊助支持"],["funding","n.","資金贊助"]],"u":"secure sponsorship from banks，取得銀行贊助。"},"testimonial":{"a":[["complaint","n.","抱怨"],["criticism","n.","批評"]],"s":[["endorsement","n.","推薦背書"],["review","n.","評價"],["recommendation","n.","推薦文"]],"u":"customer testimonial置於首頁，建立信任。"},"subscription":{"a":[["cancellation","n.","取消訂閱"]],"s":[["membership","n.","會員資格"],["enrollment","n.","訂購登記"]],"u":"cancel a subscription為取消訂閱，含每月配送。"},"fault":{"a":[],"s":[["defect","n.","缺陷"],["malfunction","n.","故障"],["flaw","n.","瑕疵"]],"u":"trace fault to loose wire，查出故障源於鬆線。"},"fix":{"a":[["break","v.","弄壞"],["damage","v.","損壞"]],"s":[["repair","v./n.","修理"],["solution","n.","解決辦法"],["remedy","n.","補救"]],"u":"quick fix restored service，快速修復恢復運作。"},"flaw":{"a":[["perfection","n.","完美"]],"s":[["defect","n.","缺陷"],["imperfection","n.","不完美處"],["blemish","n.","瑕疵"]],"u":"flaw in glass surface，玻璃表面有瑕疵用in。"},"accurate":{"a":[["inaccurate","adj.","不準確的"],["approximate","adj.","約略的"]],"s":[["precise","adj.","精確的"],["exact","adj.","準確的"],["correct","adj.","正確的"]],"u":"accurate measurements為準確量測，強調無誤。"},"assess":{"a":[],"s":[["evaluate","v.","評估"],["appraise","v.","評價"],["review","v.","審查"]],"u":"assess design before production，量產前評估。"},"design":{"a":[],"s":[["plan","n./v.","規劃"],["layout","n.","版面設計"],["structure","n.","結構"]],"u":"design uses fewer parts，設計用料更精簡。"},"detect":{"a":[["miss","v.","錯失"],["overlook","v.","忽略"]],"s":[["sense","v.","感測"],["identify","v.","辨識"],["spot","v.","發現"]],"u":"sensors detect temperature changes，感測溫度變化。"},"formula":{"a":[],"s":[["recipe","n.","配方"],["equation","n.","公式"],["composition","n.","成分組成"]],"u":"adjust formula to cut sugar，調整配方減糖。"},"patent":{"a":[],"s":[["copyright","n.","著作權"],["trademark","n.","商標"]],"u":"apply for a patent on device，為裝置申請專利。"},"testing":{"a":[],"s":[["trial","n.","試驗"],["inspection","n.","檢驗"],["evaluation","n.","評估"]],"u":"testing until stable，測試持續至系統穩定。"},"upgrade":{"a":[["downgrade","n./v.","降級"]],"s":[["improvement","n.","改進"],["update","n./v.","更新"],["enhancement","n.","強化"]],"u":"upgrade adds file support，升級支援更大檔案。"},"analysis":{"a":[],"s":[["examination","n.","檢視"],["review","n.","分析檢討"],["study","n.","研究"]],"u":"analysis shows growth，分析顯示成長；複數analyses。"},"analyze":{"a":[],"s":[["examine","v.","檢視"],["evaluate","v.","評估"],["study","v.","研究"]],"u":"analyze data to find problems，分析數據找問題。"},"assembly":{"a":[["disassembly","n.","拆解"]],"s":[["production","n.","生產組裝"],["construction","n.","組構"]],"u":"assembly line為裝配線，每小時產200件。"},"attribute":{"a":[],"s":[["quality","n.","特質"],["characteristic","n.","特性"],["feature","n.","特點"]],"u":"key attribute of material，材料關鍵特性。"},"benchmark":{"a":[],"s":[["standard","n.","標準"],["reference point","n.","參照基準"],["yardstick","n.","衡量標準"]],"u":"set a benchmark for speed，為速度訂定基準。"},"consensus":{"a":[["disagreement","n.","分歧"],["dissent","n.","異議"]],"s":[["agreement","n.","共識"],["accord","n.","一致"]],"u":"reach consensus on plan，就計畫達成共識。"},"corrective":{"a":[],"s":[["remedial","adj.","補救的"],["rectifying","adj.","矯正的"]],"u":"corrective action為發現缺陷後的矯正措施。"},"criterion":{"a":[],"s":[["standard","n.","標準"],["requirement","n.","要件"],["measure","n.","衡量標準"]],"u":"criterion for supplier，挑選準則；複數criteria。"},"defective":{"a":[["flawless","adj.","無瑕的"],["functional","adj.","功能正常的"]],"s":[["faulty","adj.","有故障的"],["flawed","adj.","有瑕疵的"]],"u":"defective items replaced free，瑕疵品免費更換。"},"develop":{"a":[],"s":[["create","v.","開發"],["design","v.","設計"],["build","v.","打造"]],"u":"develop lighter material，開發更輕的新材料。"},"efficiency":{"a":[["inefficiency","n.","無效率"],["waste","n.","浪費"]],"s":[["productivity","n.","生產力"],["effectiveness","n.","效能"]],"u":"improve line efficiency，提升產線運作效率。"},"efficient":{"a":[["inefficient","adj.","無效率的"],["wasteful","adj.","浪費的"]],"s":[["productive","adj.","高產的"],["effective","adj.","有效的"],["streamlined","adj.","精簡高效的"]],"u":"efficient system更省電，以少資源達成目標。"},"engineer":{"a":[],"s":[["technician","n.","技術人員"],["specialist","n.","專家"]],"u":"engineer inspected bridge，工程師檢查橋梁。"},"hypothesis":{"a":[["fact","n.","事實"],["proof","n.","證據"]],"s":[["assumption","n.","假設"],["theory","n.","理論"],["supposition","n.","推測"]],"u":"hypothesis supported by results，假設獲支持。"},"iteration":{"a":[],"s":[["version","n.","版本"],["revision","n.","修訂版"],["cycle","n.","迭代週期"]],"u":"each iteration cuts power use，每版迭代更省電。"},"laboratory":{"a":[],"s":[["lab","n.","實驗室"],["research center","n.","研究中心"]],"u":"analyzed in laboratory，樣本送實驗室分析。"},"mechanism":{"a":[],"s":[["device","n.","裝置"],["system","n.","機制"],["apparatus","n.","器械"]],"u":"locking mechanism prevents opening，防誤開。"},"optimize":{"a":[],"s":[["improve","v.","改善"],["streamline","v.","精簡優化"],["fine-tune","v.","微調"]],"u":"optimize software to run faster，優化效能。"},"procedure":{"a":[],"s":[["process","n.","流程"],["protocol","n.","規程"],["steps","n.","步驟"]],"u":"follow safety procedure，操作機器照程序。"},"prototype":{"a":[["final product","n.","最終產品"]],"s":[["model","n.","模型"],["sample","n.","樣機"],["mock-up","n.","模型樣品"]],"u":"working prototype待審查，指可運作原型。"},"research":{"a":[],"s":[["study","n./v.","研究"],["investigation","n.","調查"],["analysis","n.","分析"]],"u":"market research suggests growth，研究顯示成長。"},"rework":{"a":[],"s":[["redo","v.","重做"],["revise","v.","修訂"],["remake","v.","重製"]],"u":"rework failed units，重做未通過檢驗產品。"},"rigorous":{"a":[["lenient","adj.","寬鬆的"],["careless","adj.","草率的"]],"s":[["strict","adj.","嚴格的"],["thorough","adj.","徹底的"],["stringent","adj.","嚴苛的"]],"u":"rigorous safety testing，指嚴格安全測試。"},"scientific":{"a":[["unscientific","adj.","不科學的"]],"s":[["experimental","adj.","實驗的"],["empirical","adj.","實證的"]],"u":"scientific research支持主張，強調實證。"},"scientist":{"a":[],"s":[["researcher","n.","研究員"],["scholar","n.","學者"]],"u":"scientist tests battery material，測試電池材料。"},"standard":{"a":[["exception","n.","例外"]],"s":[["benchmark","n.","基準"],["norm","n.","規範"],["criterion","n.","準則"]],"u":"meet safety standard，符合標準用meet。"},"threshold":{"a":[],"s":[["limit","n.","上限"],["cutoff","n.","臨界點"],["boundary","n.","界線"]],"u":"exceed temperature threshold，超過門檻即剔除。"},"version":{"a":[["original","n.","原版"]],"s":[["edition","n.","版本"],["release","n.","發布版"],["variant","n.","變體"]],"u":"latest version fixes bugs，最新版修復錯誤。"},"breakthrough":{"a":[["setback","n.","挫折"]],"s":[["advance","n.","進展"],["discovery","n.","發現"],["innovation","n.","創新"]],"u":"breakthrough in batteries，電池技術大突破。"},"calibration":{"a":[],"s":[["adjustment","n.","校準調整"],["tuning","n.","調校"]],"u":"calibrate scale every 6 months，定期校準磅秤。"},"compliance":{"a":[["violation","n.","違規"],["noncompliance","n.","不合規"]],"s":[["conformity","n.","符合"],["adherence","n.","遵守"]],"u":"compliance with standards，符合標準用with。"},"durability":{"a":[["fragility","n.","脆弱性"]],"s":[["toughness","n.","堅韌度"],["longevity","n.","耐久性"],["sturdiness","n.","堅固性"]],"u":"durability tested in harsh conditions，耐用測試。"},"experiment":{"a":[],"s":[["test","n./v.","試驗"],["trial","n.","試驗"]],"u":"experiment showed heat resistance，實驗證耐熱。"},"improvement":{"a":[["decline","n.","衰退"],["deterioration","n.","惡化"]],"s":[["enhancement","n.","提升"],["upgrade","n.","升級改進"],["progress","n.","進步"]],"u":"improvement in loading speed，載入速度改善。"},"innovation":{"a":[["stagnation","n.","停滯"]],"s":[["novelty","n.","新穎事物"],["invention","n.","發明"],["breakthrough","n.","突破"]],"u":"packaging innovation cuts waste，包裝創新減廢。"},"invention":{"a":[],"s":[["creation","n.","創作發明"],["device","n.","裝置"],["innovation","n.","創新"]],"u":"invention helps save water，發明協助節水。"},"certification":{"a":[],"s":[["accreditation","n.","認證資格"],["approval","n.","核准"],["license","n.","執照"]],"u":"receive safety certification，取得安全認證。"},"label":{"a":[],"s":[["tag","n.","標籤"],["sticker","n.","貼紙"],["marking","n.","標示"]],"u":"check label for instructions，查看標籤說明。"},"ship":{"a":[["receive","v.","接收"]],"s":[["send","v.","寄送"],["dispatch","v.","發送"],["deliver","v.","運送交付"]],"u":"ship within 2 business days，兩工作天內出貨。"},"assemble":{"a":[["disassemble","v.","拆解"],["take apart","v.","拆開"]],"s":[["put together","v.","組裝"],["build","v.","建造"],["fit together","v.","拼裝"]],"u":"assemble desk before delivery，交付前組裝。"},"defect":{"a":[["perfection","n.","完美"]],"s":[["flaw","n.","瑕疵"],["fault","n.","缺陷"],["imperfection","n.","不完美"]],"u":"defect led to refund，螢幕瑕疵導致退款。"},"freight":{"a":[],"s":[["cargo","n.","貨物"],["shipping","n.","運送"],["transportation","n.","運輸"]],"u":"freight charges depend on weight，運費依重量。"},"import":{"a":[["export","v./n.","出口"]],"s":[["bring in","v.","引進進口"],["ship in","v.","運入"]],"u":"import beans from farms，自農場進口豆子。"},"machine":{"a":[],"s":[["device","n.","裝置"],["equipment","n.","設備"],["apparatus","n.","器械"]],"u":"machine prints labels faster，機器印標更快。"},"process":{"a":[],"s":[["procedure","n.","程序"],["workflow","n.","工作流程"],["system","n.","制度流程"]],"u":"approval process cuts delays，流程減少延誤。"},"produce":{"a":[["consume","v.","消費"],["destroy","v.","摧毀"]],"s":[["make","v.","製造"],["manufacture","v.","生產製造"],["generate","v.","產生"]],"u":"farms produce vegetables year-round，全年生產。"},"stock":{"a":[],"s":[["inventory","n.","庫存"],["supply","n.","存貨供應"]],"u":"in stock有貨、out of stock缺貨，節前備貨。"},"sturdy":{"a":[["fragile","adj.","易碎脆弱的"],["flimsy","adj.","不牢固的"]],"s":[["durable","adj.","耐用的"],["solid","adj.","堅固的"]],"u":"sturdy crate能承重，形容人指體格健壯。"},"truck":{"a":[],"s":[["lorry","n.","貨車（英式）"],["vehicle","n.","車輛"]],"u":"by truck以卡車運送，常與warehouse連用。"},"capacity":{"a":[],"s":[["capability","n.","能力產能"],["volume","n.","容量"]],"u":"production capacity產能，at full capacity滿載。"},"component":{"a":[],"s":[["part","n.","零件"],["element","n.","組成部分"]],"u":"faulty component故障零件，比part正式。"},"container":{"a":[],"s":[["vessel","n.","容器"],["shipping container","n.","貨櫃"]],"u":"貨櫃arrive at the port，也可指一般容器。"},"conveyor":{"a":[],"s":[["conveyor belt","n.","輸送帶"]],"u":"多作conveyor belt，move along表沿帶移動。"},"deliver":{"a":[["collect","v.","收取領取"],["pick up","v.","取貨"]],"s":[["ship","v.","運送"],["distribute","v.","配送分發"]],"u":"deliver A to B配送，也可指發表演說。"},"export":{"a":[["import","v.","進口"]],"s":[["ship abroad","v.","銷往海外"],["sell overseas","v.","外銷"]],"u":"export A to市場，名動詞重音不同。"},"factory":{"a":[],"s":[["plant","n.","工廠廠房"],["facility","n.","生產設施"]],"u":"plant偏大型廠區，created jobs創造就業。"},"inventory":{"a":[],"s":[["stock","n.","存貨"],["stockpile","n.","儲備物資"]],"u":"take inventory盤點，inventory level庫存量。"},"material":{"a":[],"s":[["substance","n.","物質材料"],["fabric","n.","布料"]],"u":"lightweight material輕材質，多不可數。"},"package":{"a":[],"s":[["parcel","n.","包裹"],["pack","n.","包裝包"]],"u":"包裹到front desk，動詞義為包裝。"},"shipment":{"a":[],"s":[["consignment","n.","託運貨物"],["delivery","n.","運送交付"]],"u":"delayed shipment延誤貨運，指整批貨。"},"supplier":{"a":[["buyer","n.","買方"],["customer","n.","顧客"]],"s":[["vendor","n.","供應商賣方"],["provider","n.","提供者"]],"u":"reliable supplier，提前notify延誤。"},"transport":{"a":[],"s":[["transportation","n.","運輸交通"],["transit","n.","運送大眾運輸"]],"u":"public transport大眾運輸，英式常用。"},"warehouse":{"a":[],"s":[["storage facility","n.","倉儲設施"],["depot","n.","倉庫站場"]],"u":"move into warehouse，常與forklift連用。"},"automation":{"a":[["manual work","n.","人工操作"]],"s":[["mechanization","n.","機械化"],["automated system","n.","自動化系統"]],"u":"以機器取代人工，reduced errors減錯。"},"distribution":{"a":[["collection","n.","收集"]],"s":[["delivery","n.","配送"],["circulation","n.","流通分發"]],"u":"distribution network配送網，通路分送。"},"inspection":{"a":[],"s":[["examination","n.","檢查"],["check","n.","查核"]],"u":"routine inspection例行檢查，conduct執行。"},"manufacture":{"a":[],"s":[["produce","v.","生產"],["make","v.","製造"]],"u":"為歐洲零售商代工製造防水外套，比make正式。"},"operation":{"a":[],"s":[["running","n.","營運"],["procedure","n.","作業程序"]],"u":"runs 24 hours全天營運，in operation運作中。"},"outsourcing":{"a":[["in-house production","n.","內部自製"]],"s":[["contracting out","n.","委外"],["subcontracting","n.","轉包外包"]],"u":"外包包裝，專注core business核心業務。"},"precaution":{"a":[],"s":[["safety measure","n.","安全措施"],["safeguard","n.","防護措施"]],"u":"take precaution採取預防，重機旁尤甚。"},"procurement":{"a":[],"s":[["purchasing","n.","採購"],["buying","n.","購買採買"]],"u":"procurement team採購部，negotiate議價。"},"production":{"a":[],"s":[["manufacturing","n.","製造生產"],["output","n.","產量"]],"u":"production slowed放緩，mass production量產。"},"quality":{"a":[],"s":[["standard","n.","品質水準"],["grade","n.","等級"]],"u":"check quality of貨，quality control品管。"},"quantity":{"a":[],"s":[["amount","n.","數量"],["number","n.","數目"]],"u":"confirm quantity of椅，可數名詞用。"},"assembly line":{"a":[],"s":[["production line","n.","生產線"]],"u":"work on assembly line在產線上工作。"},"supply chain":{"a":[],"s":[["distribution chain","n.","供應配送鏈"]],"u":"disrupt supply chain擾亂供應鏈。"},"crash":{"a":[["run smoothly","v.","順暢運作"]],"s":[["freeze","v.","凍結當機"],["break down","v.","故障崩潰"]],"u":"system crash當機，也可指撞車崩盤。"},"data":{"a":[],"s":[["information","n.","資訊"],["figures","n.","數據數字"]],"u":"back up data備份，多作不可數。"},"email":{"a":[],"s":[["message","n.","訊息信件"],["mail","n.","郵件"]],"u":"send by email寄送，attach file夾附件。"},"link":{"a":[],"s":[["connection","n.","連結關聯"],["hyperlink","n.","超連結"]],"u":"click the link點連結，link A to B。"},"login":{"a":[["logout","n.","登出"]],"s":[["sign-in","n.","登入"],["account access","n.","帳號存取"]],"u":"login expires失效，動詞寫log in。"},"user":{"a":[],"s":[["customer","n.","使用者顧客"],["operator","n.","操作者"]],"u":"new user領臨時密碼，user-friendly好用。"},"access":{"a":[["restriction","n.","限制"]],"s":[["entry","n.","進入權限"],["use","v.","使用存取"]],"u":"access files不加to，have access to才加。"},"backup":{"a":[],"s":[["copy","n.","備份副本"],["reserve","n.","備用"]],"u":"run a backup備份，動詞back up分寫。"},"browser":{"a":[],"s":[["web browser","n.","網頁瀏覽器"]],"u":"update browser後再開公司portal。"},"database":{"a":[],"s":[["data bank","n.","資料庫"],["records system","n.","紀錄系統"]],"u":"search database查客戶，of customers。"},"device":{"a":[],"s":[["gadget","n.","小裝置"],["equipment","n.","設備"]],"u":"portable/mobile device，equipment不可數。"},"digital":{"a":[["analog","adj.","類比的"],["physical","adj.","實體的"]],"s":[["electronic","adj.","電子的"],["online","adj.","線上的"]],"u":"digital tickets數位票，反義physical實體。"},"domain":{"a":[],"s":[["web address","n.","網址"],["field","n.","領域"]],"u":"register domain註冊網域，也指領域。"},"install":{"a":[["uninstall","v.","解除安裝"],["remove","v.","移除"]],"s":[["set up","v.","安裝設置"],["fit","v.","裝設"]],"u":"裝冷氣或軟體，名詞installation。"},"program":{"a":[],"s":[["software","n.","軟體程式"],["scheme","n.","計畫方案"]],"u":"training program培訓計畫，非程式義。"},"sensor":{"a":[],"s":[["detector","n.","偵測器"],["monitor","n.","監測器"]],"u":"sensor alerts警示，測溫防過熱。"},"system":{"a":[],"s":[["network","n.","系統網路"],["platform","n.","平台"]],"u":"reservation system訂位系統，crashed當機。"},"upload":{"a":[["download","v.","下載"]],"s":[["post","v.","上傳發布"],["submit online","v.","線上繳交"]],"u":"upload receipt上傳收據，方向勿混下載。"},"antivirus":{"a":[["virus","n.","病毒"]],"s":[["antivirus software","n.","防毒軟體"],["security software","n.","資安軟體"]],"u":"install antivirus，常修飾software。"},"biometric":{"a":[],"s":[["fingerprint-based","adj.","指紋辨識的"]],"u":"biometric scanning辨識掃描進機房。"},"broadband":{"a":[["dial-up","n.","撥接上網"]],"s":[["high-speed internet","n.","高速網路"]],"u":"broadband service寬頻，支撐視訊會議。"},"compatible":{"a":[["incompatible","adj.","不相容的"]],"s":[["consistent","adj.","一致相容的"],["suitable","adj.","適合的"]],"u":"compatible with相容，介系詞固定with。"},"configure":{"a":[],"s":[["set up","v.","設定"],["adjust","v.","調整配置"]],"u":"configure laptops設定，IT情境高頻。"},"download":{"a":[["upload","v.","上傳"]],"s":[["save","v.","下載儲存"],["retrieve","v.","取得檔案"]],"u":"download form from HR頁面下載表格。"},"firmware":{"a":[],"s":[["embedded software","n.","嵌入式軟體"]],"u":"update firmware修印表機進紙錯誤。"},"internet":{"a":[],"s":[["web","n.","網路"],["online network","n.","線上網路"]],"u":"free internet access，on the internet。"},"network":{"a":[],"s":[["connection","n.","網路連線"],["system","n.","網絡"]],"u":"weak connection延誤視訊，也指人脈。"},"processor":{"a":[],"s":[["CPU","n.","中央處理器"],["chip","n.","晶片"]],"u":"新processor加快筆電處理大型試算表的速度。"},"settings":{"a":[],"s":[["options","n.","選項設定"],["preferences","n.","偏好設定"]],"u":"adjust settings調整，常用複數形。"},"website":{"a":[],"s":[["site","n.","網站"],["web page","n.","網頁"]],"u":"網站列營業時間與價格，webpage指單一頁面。"},"application":{"a":[],"s":[["app","n.","應用程式"],["request form","n.","申請表"]],"u":"例句為求職申請，submit application。"},"driver":{"a":[],"s":[["software driver","n.","驅動程式"],["motorist","n.","駕駛人"]],"u":"例句指驅動程式，install latest driver。"},"encryption":{"a":[["decryption","n.","解密"]],"s":[["encoding","n.","編碼加密"],["data protection","n.","資料保護"]],"u":"encryption加密保護網路傳輸中的付款資料。"},"graphics card":{"a":[],"s":[["video card","n.","顯示卡"],["GPU","n.","圖形處理器"]],"u":"graphics card越快，影音編輯效能越順暢。"},"motherboard":{"a":[],"s":[["mainboard","n.","主機板"],["system board","n.","系統板"]],"u":"replace motherboard換桌機主機板。"},"security":{"a":[["risk","n.","風險"],["danger","n.","危險"]],"s":[["safety","n.","安全"],["protection","n.","防護"]],"u":"security desk警衛台，須show ID。"},"touchscreen":{"a":[],"s":[["touch display","n.","觸控顯示器"]],"u":"tap輕點、swipe滑動，觸控反應快。"},"troubleshoot":{"a":[],"s":[["diagnose","v.","診斷故障"],["fix","v.","修復"]],"u":"troubleshoot problem排障，找help desk。"},"issue":{"a":[["solution","n.","解決方案"]],"s":[["problem","n.","問題"],["concern","n.","疑慮事項"]],"u":"resolve billing issue，比problem正式。"},"assist":{"a":[["hinder","v.","阻礙"]],"s":[["help","v.","幫助"],["aid","v.","援助"]],"u":"assist passengers，assist with協助做。"},"refund":{"a":[["charge","n.","收費"]],"s":[["reimbursement","n.","償還退款"],["repayment","n.","償還"]],"u":"full refund全額退，十四天內申請。"},"repair":{"a":[["damage","v.","損壞"],["break","v.","弄壞"]],"s":[["fix","v.","修理"],["mend","v.","修補"]],"u":"repair laptop後歸還，repair cost維修費。"},"replace":{"a":[["keep","v.","保留"]],"s":[["substitute","v.","替代"],["swap","v.","交換更換"]],"u":"replace A with B，以新品換損壞品。"},"respond":{"a":[["ignore","v.","忽視不回"]],"s":[["reply","v.","回覆"],["answer","v.","回答"]],"u":"respond to message，介系詞to固定。"},"return":{"a":[["keep","v.","保留不退"]],"s":[["bring back","v.","退回"],["send back","v.","寄回"]],"u":"return items退貨，須附original receipt。"},"support":{"a":[["opposition","n.","反對"]],"s":[["assistance","n.","支援協助"],["help desk","n.","客服支援"]],"u":"technical support by phone電話支援。"},"apologize":{"a":[],"s":[["say sorry","v.","道歉"],["express regret","v.","表達歉意"]],"u":"apologize for delay，to person向人道歉。"},"apology":{"a":[],"s":[["regret","n.","歉意"],["excuse","n.","致歉說明"]],"u":"written apology書面道歉，send寄出。"},"available":{"a":[["unavailable","adj.","無法取得的"],["occupied","adj.","被佔用的"]],"s":[["vacant","adj.","空著可用的"],["accessible","adj.","可取得的"]],"u":"rooms available有空房，人有空亦可。"},"complaint":{"a":[["compliment","n.","讚美"],["praise","n.","稱讚"]],"s":[["grievance","n.","不滿申訴"],["criticism","n.","抱怨批評"]],"u":"complaint about noise，file提出投訴。"},"courteous":{"a":[["rude","adj.","粗魯的"],["discourteous","adj.","無禮的"]],"s":[["polite","adj.","有禮貌的"],["considerate","adj.","體貼的"]],"u":"courteous agent有禮，比polite正式。"},"exchange":{"a":[],"s":[["swap","v.","交換"],["trade","v.","交易交換"]],"u":"exchange A for B，換尺寸找分店。"},"guarantee":{"a":[],"s":[["warranty","n.","保固保證"],["assurance","n.","保證"]],"u":"come with guarantee，保固馬達五年。"},"inquiry":{"a":[["answer","n.","答覆"]],"s":[["question","n.","詢問"],["enquiry","n.","查詢（英式）"]],"u":"inquiry about課程，客服信感謝開頭。"},"request":{"a":[],"s":[["application","n.","申請"],["demand","n.","要求"]],"u":"submit vacation request，提前兩週。"},"service":{"a":[],"s":[["assistance","n.","服務協助"],["support","n.","支援服務"]],"u":"friendly service，customer service客服。"},"warranty":{"a":[],"s":[["guarantee","n.","保固"],["coverage","n.","保障範圍"]],"u":"warranty covers parts，under warranty期內。"},"inconvenient":{"a":[["convenient","adj.","方便的"]],"s":[["troublesome","adj.","麻煩不便的"],["awkward","adj.","不方便的"]],"u":"inconvenient delay，道歉信常用說法。"},"replacement":{"a":[["original","n.","原品"]],"s":[["substitute","n.","替代品"],["exchange item","n.","換貨品"]],"u":"free replacement免費換新，螢幕破裂。"},"clause":{"a":[],"s":[["provision","n.","條款規定"],["term","n.","條款條件"]],"u":"payment clause付款條款，states that說明。"},"consent":{"a":[["refusal","n.","拒絕"],["objection","n.","反對"]],"s":[["permission","n.","許可"],["approval","n.","同意核准"]],"u":"written consent書面同意，分享前取得。"},"dispute":{"a":[["agreement","n.","協議共識"],["settlement","n.","和解"]],"s":[["conflict","n.","衝突爭議"],["disagreement","n.","分歧"]],"u":"settle dispute庭外解決，dispute over。"},"enforce":{"a":[["ignore","v.","忽視不執行"]],"s":[["implement","v.","實施"],["apply","v.","執行適用"]],"u":"enforce rules執行規定，enforcement執法。"},"license":{"a":[],"s":[["permit","n.","許可證"],["authorization","n.","授權"]],"u":"license to operate營業執照，駕照亦同。"},"party":{"a":[],"s":[["side","n.","一方"],["participant","n.","參與方"]],"u":"each party合約各方，非派對義。"},"permit":{"a":[["ban","n.","禁令"]],"s":[["license","n.","執照許可"],["authorization","n.","授權書"]],"u":"apply for permit申請戶外供餐許可。"},"renew":{"a":[["terminate","v.","終止"],["expire","v.","到期失效"]],"s":[["extend","v.","延長續期"],["update","v.","更新"]],"u":"renew lease續租，renewal為續期名詞。"},"agreement":{"a":[["disagreement","n.","分歧"]],"s":[["contract","n.","合約"],["deal","n.","協議交易"]],"u":"sign after review，reach達成協議。"},"amendment":{"a":[],"s":[["revision","n.","修訂"],["modification","n.","修改"]],"u":"修訂須in writing書面，amend為動詞。"},"attorney":{"a":[],"s":[["lawyer","n.","律師"],["legal counsel","n.","法律顧問"]],"u":"attorney簽署前審文件，美式英語稱律師。"},"evidence":{"a":[],"s":[["proof","n.","證據"],["testimony","n.","證詞"]],"u":"present evidence提出證據，不可數。"},"lawsuit":{"a":[],"s":[["legal action","n.","法律訴訟"],["case","n.","案件"]],"u":"face/file lawsuit面臨或提起訴訟。"},"penalty":{"a":[["reward","n.","獎勵"]],"s":[["fine","n.","罰款"],["punishment","n.","處罰"]],"u":"incur penalty招致罰款，逾期計算。"},"plaintiff":{"a":[["defendant","n.","被告"]],"s":[["claimant","n.","原告索賠人"],["complainant","n.","申訴人"]],"u":"plaintiff主張損失，對造defendant被告。"},"signatory":{"a":[],"s":[["signer","n.","簽署者"]],"u":"signatory簽署人正楷填名，位於簽名下方。"},"terminate":{"a":[["renew","v.","續約"],["continue","v.","繼續"]],"s":[["end","v.","結束"],["cancel","v.","取消終止"]],"u":"terminate with notice通知後終止合約。"},"trademark":{"a":[],"s":[["brand mark","n.","商標標誌"],["logo","n.","標誌"]],"u":"registered trademark，侵權infringement。"},"violate":{"a":[["comply with","v.","遵守"],["obey","v.","服從"]],"s":[["break","v.","違反"],["breach","v.","違反違約"]],"u":"violate rule受罰，breach contract違約。"},"allegation":{"a":[["denial","n.","否認"]],"s":[["claim","n.","主張指控"],["accusation","n.","指控"]],"u":"deny allegation否認指控，未經證實。"},"arbitration":{"a":[["trial","n.","審判"]],"s":[["mediation","n.","調解"],["dispute resolution","n.","爭議解決"]],"u":"through arbitration仲裁，取代trial。"},"bail":{"a":[],"s":[["bond","n.","保釋金"],["release money","n.","保釋款"]],"u":"judge set bail法官定保釋金額。"},"confidential":{"a":[["public","adj.","公開的"]],"s":[["private","adj.","私密的"],["secret","adj.","機密的"]],"u":"keep confidential保密，勿外洩客戶資料。"},"defamation":{"a":[["praise","n.","讚揚"]],"s":[["slander","n.","口頭誹謗"],["libel","n.","文字誹謗"]],"u":"sue for defamation，不實指控損名譽。"},"infringement":{"a":[],"s":[["violation","n.","侵犯違反"],["breach","n.","侵害違約"]],"u":"trademark infringement，未授權用標誌。"},"liability":{"a":[["immunity","n.","豁免"]],"s":[["responsibility","n.","責任"],["obligation","n.","賠償義務"]],"u":"limit liability限責，liable for負責。"},"litigation":{"a":[["mediation","n.","調解"]],"s":[["lawsuit","n.","訴訟"],["legal proceedings","n.","法律程序"]],"u":"litigation昂貴，故常prefer mediation。"},"negligence":{"a":[["diligence","n.","勤勉謹慎"],["care","n.","謹慎"]],"s":[["carelessness","n.","粗心疏忽"],["oversight","n.","疏漏"]],"u":"negligence致工安事故，法院認定。"},"nondisclosure":{"a":[["disclosure","n.","揭露"]],"s":[["confidentiality","n.","保密"],["secrecy","n.","保密不公開"]],"u":"nondisclosure agreement保密協議，存取前簽署。"},"obligation":{"a":[["right","n.","權利"]],"s":[["duty","n.","義務"],["responsibility","n.","責任"]],"u":"obligation to維護物業，obliged須做。"},"protection":{"a":[["exposure","n.","暴露風險"]],"s":[["safeguard","n.","保護措施"],["security","n.","安全保障"]],"u":"consumer protection，法律提供保障。"},"provision":{"a":[],"s":[["clause","n.","條款"],["stipulation","n.","規定條款"]],"u":"provision允許提前終止，指條款。"},"regulation":{"a":[["deregulation","n.","放寬管制"]],"s":[["rule","n.","規定"],["law","n.","法規"]],"u":"safety regulation要求每月檢查設備。"},"settlement":{"a":[["dispute","n.","爭議"]],"s":[["resolution","n.","解決和解"],["agreement","n.","協議"]],"u":"reach settlement審判前和解。"},"confidentiality":{"a":[["disclosure","n.","揭露"]],"s":[["privacy","n.","隱私保密"],["secrecy","n.","機密性"]],"u":"respect confidentiality，保密協議常見。"},"embezzlement":{"a":[],"s":[["misappropriation","n.","挪用侵占"],["fraud","n.","詐欺"]],"u":"charged with侵占，資金去向不明。"},"injunction":{"a":[],"s":[["court order","n.","法院命令"],["restraining order","n.","限制令"]],"u":"issue an injunction指頒布禁制令，後接to加動詞說明所禁行為。"},"jurisdiction":{"a":[],"s":[["authority","n.","管轄權"],["control","n.","管轄範圍"]],"u":"have jurisdiction over cases，over不可省略。"},"impasse":{"a":[["breakthrough","n.","突破"]],"s":[["deadlock","n.","僵局"],["stalemate","n.","僵持"]],"u":"find a way past the impasse指調解後找到打破談判僵局的方法。"},"arbitrator":{"a":[],"s":[["mediator","n.","調解人"],["referee","n.","仲裁者"]],"u":"仲裁人的裁決具binding效力，與僅協助溝通的mediator不同。"},"bargaining":{"a":[],"s":[["negotiation","n.","協商"],["haggling","n.","討價還價"]],"u":"collective bargaining為勞資集體協商，勿只譯議價。"},"chairperson":{"a":[],"s":[["chair","n.","主席"],["moderator","n.","主持人"]],"u":"chairperson開場先review會議主要目標。"},"counterpart":{"a":[],"s":[["equivalent","n.","對應者"],["opposite number","n.","對口代表"]],"u":"her counterpart指另一方職位對等者，財務長對財務長即是。"},"deadlock":{"a":[["agreement","n.","協議"],["breakthrough","n.","突破"]],"s":[["impasse","n.","僵局"],["stalemate","n.","僵持局面"]],"u":"reach a deadlock指談判卡住，例句卡在budget cap預算上限。"},"facilitator":{"a":[],"s":[["moderator","n.","主持人"],["coordinator","n.","協調者"]],"u":"facilitator引導不偏題，keep on schedule。"},"leverage":{"a":[["disadvantage","n.","劣勢"]],"s":[["advantage","n.","優勢"],["bargaining power","n.","談判籌碼"]],"u":"more leverage in the talks指籌碼變多，兩家競標讓買方占優。"},"mediator":{"a":[],"s":[["arbitrator","n.","仲裁人"],["go-between","n.","中間人"]],"u":"neutral mediator受appointed調解職場爭議。"},"memorandum":{"a":[],"s":[["memo","n.","備忘錄"],["note","n.","紀錄"]],"u":"circulate the memorandum指傳閱備忘錄，複數可作memoranda。"},"negotiator":{"a":[],"s":[["bargainer","n.","談判者"],["representative","n.","代表"]],"u":"lead negotiator是首席談判代表，ask for a break爭取檢視時間。"},"proviso":{"a":[],"s":[["condition","n.","條件"],["stipulation","n.","約定條款"]],"u":"with the proviso that...表示附帶但書，例句條件為報銷旅費。"},"quorum":{"a":[],"s":[["minimum number","n.","最低人數"]],"u":"a quorum of directors指董事達法定人數，未達則cannot vote。"},"rebuttal":{"a":[],"s":[["counterargument","n.","反駁論點"],["response","n.","回應"]],"u":"prepare a rebuttal to claims，to後接要反駁的主張或指控。"},"stalemate":{"a":[["progress","n.","進展"]],"s":[["deadlock","n.","僵局"],["impasse","n.","僵局"]],"u":"a stalemate over staffing指因人力配置僵持，over接爭議點。"},"stance":{"a":[],"s":[["position","n.","立場"],["attitude","n.","態度"]],"u":"maintain a firm stance on...，on後接議題，如資料隱私。"},"concession":{"a":[["refusal","n.","拒絕讓步"]],"s":[["compromise","n.","妥協"],["allowance","n.","讓步條件"]],"u":"make a concession on payment terms，指在付款條件上讓步。"},"counteroffer":{"a":[["initial offer","n.","最初報價"]],"s":[["counterproposal","n.","反提案"],["counterbid","n.","還價"]],"u":"counteroffer低於asking price，即還價反提案。"},"deliberation":{"a":[["haste","n.","倉促"]],"s":[["consideration","n.","考量"],["discussion","n.","審議"]],"u":"after careful deliberation表深思熟慮後，常用於董事會決策。"},"discussion":{"a":[],"s":[["talk","n.","商談"],["debate","n.","討論"]],"u":"after a brief discussion表短暫討論後，agree on接共識事項。"},"negotiation":{"a":[],"s":[["bargaining","n.","議價協商"],["talks","n.","談判"]],"u":"negotiation over delivery dates，over後接協商主題。"},"stipulation":{"a":[],"s":[["requirement","n.","規定"],["condition","n.","條款條件"]],"u":"stipulation requires廠商每月提交進度報告。"},"clarification":{"a":[["confusion","n.","混淆"]],"s":[["explanation","n.","說明"],["elaboration","n.","進一步說明"]],"u":"ask for clarification on...，on接退款政策。"},"flexibility":{"a":[["rigidity","n.","僵化"]],"s":[["adaptability","n.","適應彈性"],["versatility","n.","靈活性"]],"u":"flexibility for remote participants，遠距更彈性。"},"precondition":{"a":[],"s":[["prerequisite","n.","先決條件"],["requirement","n.","前提要求"]],"u":"a precondition for further talks，指繼續談判前須先滿足。"},"prerequisite":{"a":[],"s":[["precondition","n.","前提條件"],["requirement","n.","必要條件"]],"u":"prerequisite for signing lease，簽約前須核准。"},"presentation":{"a":[],"s":[["briefing","n.","簡報"],["talk","n.","報告演講"]],"u":"presentation outlined三個降低成本方案。"},"grant":{"a":[["loan","n.","貸款"]],"s":[["subsidy","n.","補助"],["funding","n.","資助金"]],"u":"apply for a grant指申請補助金，通常不需償還，不同於loan。"},"agency":{"a":[],"s":[["organization","n.","機構"],["bureau","n.","政府局處"]],"u":"environmental agency為環保機關，公布空氣品質資料。"},"council":{"a":[],"s":[["committee","n.","委員會"],["board","n.","理事會"]],"u":"city council approved budget，市議會核准預算。"},"citizen":{"a":[["foreigner","n.","外國人"]],"s":[["resident","n.","居民"],["national","n.","國民"]],"u":"citizen has the right to vote，公民有投票權。"},"election":{"a":[],"s":[["vote","n.","投票"],["ballot","n.","選舉投票"]],"u":"voter turnout rose指投票率上升，local election為地方選舉。"},"emission":{"a":[["absorption","n.","吸收"]],"s":[["discharge","n.","排放"],["release","n.","釋出物"]],"u":"reduce carbon emission指減少碳排，cleaner fuel為手段。"},"preserve":{"a":[["destroy","v.","破壞"],["damage","v.","損害"]],"s":[["protect","v.","保護"],["conserve","v.","保育保存"]],"u":"preserve wildlife，公園為保育野生動物而建。"},"prohibit":{"a":[["allow","v.","允許"],["permit","v.","許可"]],"s":[["ban","v.","禁止"],["forbid","v.","不准"]],"u":"prohibit後接動名詞smoking，不接to加動詞。"},"community":{"a":[],"s":[["neighborhood","n.","社區鄰里"],["public","n.","大眾社群"]],"u":"community center為社區中心，提供長者課程。"},"constitution":{"a":[],"s":[["charter","n.","憲章"],["fundamental law","n.","根本法"]],"u":"constitution protects speech自由，憲法保障權利。"},"environment":{"a":[],"s":[["surroundings","n.","周遭環境"],["nature","n.","自然環境"]],"u":"protect the environment，種樹是具體環保行動。"},"environmental":{"a":[],"s":[["ecological","adj.","生態的"],["green","adj.","環保的"]],"u":"environmental standards指環保標準，strict強調嚴格遵循。"},"legislation":{"a":[],"s":[["law","n.","法律"],["regulation","n.","法規"]],"u":"new legislation limits...，立法限制某行為，limits後接對象。"},"pollution":{"a":[["cleanliness","n.","清潔"]],"s":[["contamination","n.","污染"],["smog","n.","霧霾"]],"u":"air pollution worsened指空污惡化，dry season為背景因素。"},"sustainable":{"a":[["unsustainable","adj.","不可持續的"]],"s":[["renewable","adj.","可再生的"],["eco-friendly","adj.","環保的"]],"u":"sustainable materials指永續材料，by 2030表達成期限。"},"municipality":{"a":[],"s":[["city government","n.","市政府"],["town","n.","自治市鎮"]],"u":"municipality負責collecting household waste。"},"requirement":{"a":[],"s":[["condition","n.","條件"],["necessity","n.","必需事項"]],"u":"a requirement for entering...，for後接進入大樓等動作。"},"chef":{"a":[],"s":[["cook","n.","廚師"],["head cook","n.","主廚"]],"u":"chef tasted the soup，主廚試味後再added salt調整。"},"diner":{"a":[],"s":[["customer","n.","顧客"],["guest","n.","用餐客人"]],"u":"each diner received a menu，diner指用餐者而非小餐館。"},"menu":{"a":[],"s":[["food list","n.","餐點表"],["bill of fare","n.","菜單"]],"u":"handed us a menu，服務生遞菜單，sat down後常見流程。"},"catering":{"a":[],"s":[["food service","n.","餐飲服務"],["banquet service","n.","宴會餐飲"]],"u":"catering company送午餐到場，供八十人用餐。"},"cuisine":{"a":[],"s":[["cooking","n.","料理"],["food","n.","菜餚"]],"u":"known for Thai cuisine，cuisine指某國或地區的菜系風格。"},"dessert":{"a":[["appetizer","n.","開胃菜"]],"s":[["sweet","n.","甜食"],["pudding","n.","布丁甜點"]],"u":"for dessert, we served...，for dessert表餐後甜點時段。"},"entree":{"a":[["appetizer","n.","前菜"],["dessert","n.","甜點"]],"s":[["main course","n.","主菜"],["main dish","n.","主餐"]],"u":"entree comes with vegetables，主菜附配菜。"},"napkin":{"a":[],"s":[["serviette","n.","餐巾"]],"u":"place your napkin on your lap，入座後將餐巾放腿上的禮儀。"},"recipe":{"a":[],"s":[["instructions","n.","做法說明"],["formula","n.","配方"]],"u":"followed the recipe carefully，指照食譜步驟仔細製作。"},"appetizer":{"a":[["dessert","n.","甜點"],["entree","n.","主菜"]],"s":[["starter","n.","前菜"],["hors d'oeuvre","n.","開胃小點"]],"u":"ordered a shrimp appetizer to share，前菜常供分食。"},"auditorium":{"a":[],"s":[["hall","n.","禮堂"],["theater","n.","劇場"]],"u":"take place in the main auditorium，頒獎典禮在主禮堂舉行。"},"banquet":{"a":[],"s":[["feast","n.","盛宴"],["formal dinner","n.","正式晚宴"]],"u":"held a banquet to celebrate...，held指舉辦宴會慶祝週年。"},"beverage":{"a":[],"s":[["drink","n.","飲料"],["refreshment","n.","飲品茶點"]],"u":"choose a beverage from list，較drink正式。"},"ceremony":{"a":[],"s":[["event","n.","典禮活動"],["ritual","n.","儀式"]],"u":"opening ceremony begins at ten，開幕典禮時間的常見說法。"},"festival":{"a":[],"s":[["celebration","n.","慶典"],["fair","n.","節慶市集"]],"u":"festival features美食與現場音樂，features表主打。"},"gratuity":{"a":[],"s":[["tip","n.","小費"],["service charge","n.","服務費"]],"u":"gratuity is included in the bill，指小費已含在帳單內。"},"ingredient":{"a":[],"s":[["component","n.","成分"],["element","n.","要素"]],"u":"key ingredient in this sauce，in後接料理，key表關鍵。"},"portion":{"a":[["whole","n.","整體"]],"s":[["serving","n.","一份"],["share","n.","份額"]],"u":"lunch portion is smaller，portion指單人份量大小。"},"restaurant":{"a":[],"s":[["eatery","n.","餐館"],["dining place","n.","用餐處"]],"u":"restaurant serves seafood，serves表供應餐點。"},"refreshment":{"a":[],"s":[["snack","n.","茶點"],["beverage","n.","飲品"]],"u":"refreshment於break休息時供應茶點飲品。"},"diet":{"a":[],"s":[["nutrition","n.","營養飲食"],["eating habits","n.","飲食習慣"]],"u":"balanced diet with vegetables，balanced強調營養均衡。"},"habit":{"a":[],"s":[["routine","n.","日常習慣"],["custom","n.","慣例"]],"u":"drinking water is a simple habit，動名詞開頭作主詞。"},"meal":{"a":[],"s":[["dish","n.","餐點"],["food","n.","食物"]],"u":"serves a hot meal on flights，長途航班供應熱餐。"},"nurse":{"a":[],"s":[["caregiver","n.","照護者"],["medical attendant","n.","護理人員"]],"u":"nurse說明how to take medication服藥方式。"},"rest":{"a":[["work","n.","工作"],["activity","n.","活動"]],"s":[["break","n.","休息"],["relaxation","n.","放鬆"]],"u":"needed rest before dinner，長途飛行後先休息再赴宴。"},"sleep":{"a":[["wakefulness","n.","清醒狀態"]],"s":[["rest","n.","睡眠休息"],["slumber","n.","沉睡"]],"u":"seven hours of sleep，成人維持專注所需。"},"clinic":{"a":[],"s":[["medical center","n.","醫療中心"],["health center","n.","健康中心"]],"u":"dental clinic accepts appointments，牙科診所接受預約。"},"doctor":{"a":[["patient","n.","病患"]],"s":[["physician","n.","醫師"],["medical practitioner","n.","執業醫生"]],"u":"doctor advised him to avoid coffee，advise句型。"},"health":{"a":[["illness","n.","疾病"]],"s":[["wellness","n.","健康狀態"],["fitness","n.","體適能"]],"u":"physical health and mental focus，身體與心理健康的並列。"},"exercise":{"a":[["inactivity","n.","缺乏活動"]],"s":[["workout","n.","鍛鍊"],["physical activity","n.","體能活動"]],"u":"morning exercise使通勤者到辦公室前清醒。"},"hospital":{"a":[],"s":[["medical center","n.","醫療中心"],["infirmary","n.","醫務室"]],"u":"hospital opened beside station，新院在車站旁啟用。"},"insurance":{"a":[],"s":[["coverage","n.","保障範圍"],["policy","n.","保單"]],"u":"travel insurance covers醫療費用，covers表承保。"},"medicine":{"a":[],"s":[["medication","n.","藥物"],["drug","n.","藥品"]],"u":"take medicine after meals，飯後服藥並多喝水。"},"pharmacy":{"a":[],"s":[["drugstore","n.","藥妝店"],["chemist","n.","藥局"]],"u":"pharmacy stays open until ten，營業至十點。"},"symptom":{"a":[],"s":[["sign","n.","徵兆"],["indication","n.","症狀表現"]],"u":"fever is a common symptom of flu，of後接疾病名稱。"},"treatment":{"a":[],"s":[["therapy","n.","療法"],["care","n.","醫療照護"]],"u":"early treatment助back pain患者更快復原。"},"vitamin":{"a":[],"s":[["nutrient","n.","營養素"],["supplement","n.","補充品"]],"u":"oranges provide vitamin C，provide指食物提供營養素。"},"badge":{"a":[],"s":[["ID card","n.","識別證"],["pass","n.","通行證"]],"u":"wear your badge at all times，展場全程佩戴以供查驗。"},"crate":{"a":[],"s":[["wooden box","n.","木箱"],["case","n.","運輸箱"]],"u":"packed in a wooden crate，易碎原型機裝箱運送至會場。"},"fair":{"a":[],"s":[["exhibition","n.","展覽會"],["expo","n.","博覽會"]],"u":"display at the trade fair，trade fair特指商展。"},"stage":{"a":[],"s":[["platform","n.","舞台平台"],["podium","n.","講台"]],"u":"tested lighting on the stage，開幕前測試舞台燈光。"},"carpet":{"a":[],"s":[["rug","n.","地毯"],["mat","n.","墊子"]],"u":"red carpet was rolled out，紅毯鋪設迎賓的固定說法。"},"event":{"a":[],"s":[["activity","n.","活動"],["occasion","n.","場合活動"]],"u":"register for charity event，for接報名活動。"},"expo":{"a":[],"s":[["exhibition","n.","展覽"],["trade fair","n.","商展"]],"u":"at a technology expo發表太陽能板新品。"},"layout":{"a":[],"s":[["floor plan","n.","平面配置"],["arrangement","n.","佈局安排"]],"u":"layout使報名櫃檯更靠近主要入口，優化動線。"},"parade":{"a":[],"s":[["procession","n.","遊行隊伍"],["march","n.","遊行"]],"u":"roads will close during the parade，遊行期間封路通知。"},"podium":{"a":[],"s":[["lectern","n.","講台"],["stage","n.","舞台"]],"u":"step up to podium發表keynote主題演講。"},"backdrop":{"a":[],"s":[["background","n.","背景"],["backing","n.","背景板"]],"u":"logos printed on the backdrop，贊助商標誌印於背板。"},"carnival":{"a":[],"s":[["festival","n.","嘉年華慶典"],["fair","n.","遊樂市集"]],"u":"carnival attracts visitors，嘉年華吸引大量遊客。"},"dismantle":{"a":[["assemble","v.","組裝"],["install","v.","安裝"]],"s":[["take apart","v.","拆卸"],["remove","v.","拆除"]],"u":"dismantle展台須待訪客離場後，撤場拆卸。"},"exhibit":{"a":[["hide","v.","隱藏"],["conceal","v.","掩蓋"]],"s":[["display","v.","展示"],["showcase","v.","展出"]],"u":"exhibit machinery at fair，在工業展展出機械。"},"exhibitor":{"a":[["visitor","n.","參觀者"]],"s":[["participant","n.","參展者"],["vendor","n.","廠商"]],"u":"exhibitor須繳floor plan與用電需求。"},"fireworks":{"a":[],"s":[["pyrotechnics","n.","煙火表演"]],"u":"fireworks light up harbor，煙火照亮港灣。"},"giveaway":{"a":[],"s":[["free gift","n.","贈品"],["promotional item","n.","宣傳贈品"]],"u":"tote bag as a giveaway for registrants，報名者贈品。"},"lanyard":{"a":[],"s":[["strap","n.","掛繩"],["cord","n.","吊繩"]],"u":"received a blue lanyard at entrance，入場領證件掛繩。"},"lighting":{"a":[["darkness","n.","黑暗"]],"s":[["illumination","n.","照明"],["lights","n.","燈光設備"]],"u":"soft lighting營造welcoming atmosphere氛圍。"},"logistics":{"a":[],"s":[["coordination","n.","後勤協調"],["supply chain","n.","供應鏈"]],"u":"logistics team統籌十二家供應商配送。"},"pavilion":{"a":[],"s":[["exhibition hall","n.","展館"],["hall","n.","主題館"]],"u":"national pavilion首週末吸引數千名訪客。"},"teardown":{"a":[["setup","n.","佈場"],["installation","n.","安裝"]],"s":[["dismantling","n.","拆卸撤場"],["removal","n.","拆除作業"]],"u":"teardown於exhibition closes後立即撤場。"},"visitor":{"a":[["host","n.","主辦方"],["exhibitor","n.","參展商"]],"s":[["guest","n.","訪客"],["attendee","n.","與會者"]],"u":"visitor離場前被要求complete survey問卷。"},"wristband":{"a":[],"s":[["bracelet pass","n.","入場手環"],["armband","n.","臂章手環"]],"u":"green wristband may re-enter，憑手環當日可再次入場。"},"aisle":{"a":[],"s":[["passageway","n.","通道"],["walkway","n.","走道"]],"u":"located in the third aisle，超市以第幾走道指引商品位置。"},"logo":{"a":[],"s":[["emblem","n.","標誌"],["trademark","n.","商標"]],"u":"logo appears on shopping bag，印在購物袋上。"},"shelf":{"a":[],"s":[["rack","n.","架子"],["bookcase","n.","書架"]],"u":"return book to top shelf，放回最上層架。"},"barcode":{"a":[],"s":[["code","n.","條碼編號"],["label","n.","標籤"]],"u":"scanned the barcode to check price，掃碼查價結帳。"},"bargain":{"a":[["rip-off","n.","敲竹槓的價格"]],"s":[["deal","n.","划算交易"],["discount item","n.","特價品"]],"u":"a real bargain指真划算，冬季特賣時找到。"},"basket":{"a":[],"s":[["shopping basket","n.","購物籃"],["container","n.","籃子"]],"u":"put...in his basket後提籃前往櫃檯結帳。"},"browse":{"a":[["purchase","v.","購買"]],"s":[["look around","v.","隨意瀏覽"],["window-shop","v.","逛櫥窗"]],"u":"feel free to browse，店員請顧客先隨意逛逛。"},"cashier":{"a":[["customer","n.","顧客"]],"s":[["checkout clerk","n.","收銀員"],["teller","n.","櫃員"]],"u":"cashier結帳時問是否需要紙袋，whether引導問句。"},"counter":{"a":[],"s":[["service desk","n.","服務櫃檯"],["checkout","n.","結帳櫃檯"]],"u":"pick up order at service counter，在服務櫃檯取貨。"},"coupon":{"a":[],"s":[["voucher","n.","優惠券"],["discount code","n.","折扣碼"]],"u":"present coupon享ten percent off，出示優惠券。"},"outlet":{"a":[],"s":[["factory store","n.","暢貨中心"],["branch","n.","分店"]],"u":"factory outlet以低價售last year's models。"},"queue":{"a":[],"s":[["line","n.","排隊隊伍"],["waiting line","n.","等候隊列"]],"u":"queue formed before opening，開店前已排長隊。"},"assortment":{"a":[],"s":[["variety","n.","多樣種類"],["selection","n.","精選組合"]],"u":"wide assortment of...表種類齊全，如辦公用品。"},"boutique":{"a":[["department store","n.","百貨公司"]],"s":[["specialty shop","n.","專門店"],["small store","n.","精品小店"]],"u":"small boutique sells handmade bags，精品店主打手工包。"}};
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
const WORD_COMPARE = {"adapt":{"m":"主動改變自己或做法，以配合新環境、新規範或新用途。","s":{"adjust":"偏微調細節使合適，如調時間、音量；適應新環境較少用。","get used to":"強調經過時間逐漸習慣，口語常見，不含改造用途。","acclimate":"多指適應氣候或新環境，較正式，日常政策少用。"}},"deed":{"m":"證明不動產所有權移轉的正式契據，常需簽署公證。","s":{"title document":"泛稱證明產權的文件，範圍比 deed 廣，不限契據形式。","legal document":"泛稱一切法律文件，合約、遺囑皆可，不專指產權。"}},"host":{"m":"接待賓客、主持活動或主辦聚會的人或單位。","s":{"presenter":"偏上台簡報或主持節目者，不負責接待賓客。","organizer":"偏幕後籌辦活動者，未必親自上台主持。","emcee":"專指典禮司儀，負責串場介紹，語境較舞台化。"}},"norm":{"m":"群體普遍接受、被視為常態的行為標準。","s":{"standard":"偏可衡量的品質或績效標準，較正式客觀。","convention":"偏約定俗成的慣例，如會議禮儀，未必成文。","custom":"偏長期傳承的習俗，多與文化節慶有關。"}},"spam":{"m":"大量寄送、收件人不想要的廣告或詐騙郵件。","s":{"junk mail":"同義但較口語，也可指實體廣告郵件。","unsolicited mail":"強調未經同意寄來，較正式，不必然是垃圾內容。"}},"adjust":{"m":"微調時間、金額、設定等，使之更合適或準確。","s":{"modify":"偏修改內容或設計，幅度可大可小，較正式。","alter":"偏改變原有狀態或外觀，帶明顯變化感。","adapt":"偏為配合新情境而調整或適應，改變目的更強。"}},"assume":{"m":"未經證實先認定某事為真，或承擔職責。","s":{"suppose":"語氣較 tentative，提出假設供討論，不那麼肯定。","presume":"依跡象推定為真，較正式，法律語境常見。","expect":"預期將來發生，帶期待感，不只是假設現況。"}},"bakery":{"m":"販售或製作麵包、糕點的店。","s":{"bake shop":"與 bakery 幾乎同義，較少見，多見於店名。","pastry shop":"偏賣蛋糕、派等糕點，麵包未必是主力。"}},"bundle":{"m":"把多項產品或服務綁在一起搭售。","s":{"package":"強調包裝成套裝方案銷售，行銷語境常見。","combine":"泛指合併組合，不必然涉及銷售綁定。","tie together":"口語說綁在一起，可指實體捆綁，非專指搭售。"}},"client":{"m":"接受專業服務的客戶，關係較長期、個人化。","s":{"customer":"泛指購買商品或服務的顧客，零售交易常見。","patron":"常客或贊助者，偏餐廳、藝術機構，較正式。","account":"指客戶帳戶或所屬公司，業務開發語境用。"}},"crowd":{"m":"聚集在一起的一大群人，常帶擁擠感。","s":{"gathering":"泛指聚會或聚集的人群，不強調人數眾多。","audience":"專指觀看表演、演講的觀眾，有共同焦點。","throng":"文學用語，指蜂擁的大群人，日常少用。"}},"depend":{"m":"結果取決於某條件，或依靠某人某物。","s":{"rely on":"偏信賴依靠某人或來源，取決於條件較少用。","be determined by":"強調由某因素決定，較正式，多用於結果。"}},"ensure":{"m":"採取行動確保某事一定發生或不出錯。","s":{"make sure":"同義口語版，日常提醒檢查時常用。","guarantee":"承諾保證結果，帶責任或賠償意味，語氣更強。","confirm":"查證確認事實屬實，不保證促成結果。"}},"fiscal":{"m":"與政府財政或會計年度有關的。","s":{"financial":"泛指財務金融，範圍廣，不限會計年度。","budgetary":"專指預算相關，如預算限制、預算年度。"}},"hybrid":{"m":"結合兩種形式，如實體加線上的混合會議。","s":{"mixed":"泛指混合組成，如混合結果，不專指雙模式。","combined":"強調合併在一起，如合併報表，較中性。","blended":"強調融合調和，如混成學習、調和咖啡。"}},"laptop":{"m":"可攜帶、摺疊式的個人電腦。","s":{"notebook computer":"與 laptop 同義，較正式，產品規格常見。","portable computer":"泛指可攜電腦，範圍廣，現已少用。"}},"markup":{"m":"在成本上加價的金額或比率。","s":{"price increase":"泛指漲價，不說明與成本的關係。","surcharge":"額外附加費，如燃料附加費，非成本加成。","margin":"偏售價與成本的利潤差，財務分析常用。"}},"module":{"m":"可獨立運作、更換或組合的模組單元。","s":{"unit":"泛指單位或組件，範圍廣，不強調可拆換。","component":"組成系統的零件，偏硬體或構成要素。","section":"文件或課程的章節段落，非功能模組。"}},"rally":{"m":"為支持某訴求而聚集的造勢集會。","s":{"gathering":"泛指聚會，無訴求或造勢意味。","demonstration":"偏抗議示威，公開表達不滿，語氣更強。","assembly":"正式集會或大會，如股東會、學校朝會。"}},"veto":{"m":"以權力正式否決提案，使其不能通過。","s":{"reject":"泛指拒絕接受，不限有權者正式否決。","block":"阻擋進程通過，手段不限於正式否決權。","turn down":"口語拒絕邀請、申請或提議，較日常。"}},"wound":{"m":"皮膚破損的傷口，多由外力造成。","s":{"injury":"泛指受傷，含扭傷骨折，不限皮膚破口。","cut":"專指割傷，傷口較小而明確。","sore":"潰瘍或長期疼痛的傷處，如口腔潰瘍。"}},"advocate":{"m":"公開提倡某政策或理念，積極爭取支持。","s":{"support":"泛指支持，態度可被動，不必公開倡議。","promote":"推廣產品或理念，行銷語境也常用。","champion":"熱烈擁護並帶頭推動，語氣比 advocate 更強。"}},"callback":{"m":"請對方稍後回撥的電話。","s":{"return call":"與 callback 同義，說法較直白正式。","follow-up call":"後續追蹤來電，未必是回覆未接來電。"}},"conserve":{"m":"節約使用資源，避免浪費或耗竭。","s":{"save":"泛指節省金錢時間資源，口語最常用。","preserve":"保護保存原狀，如保存食物、古蹟。","protect":"保護免受傷害，不強調節約用量。"}},"delegate":{"m":"把任務或權責委派給下屬或同事處理。","s":{"assign":"指派任務或座位，上下關係較明確。","entrust":"基於信任託付重要事項，語氣較重。","hand over":"交出控制權或物品，口語，含交接意味。"}},"difficulty":{"m":"做某事時遇到的困難或難處。","s":{"trouble":"泛指麻煩困擾，口語，也可指故障。","challenge":"具挑戰性的難題，帶正面克服意味。","hardship":"長期艱困處境，如經濟困頓，程度較重。"}},"downtown":{"m":"城市的商業中心區，作副詞不加 to。","s":{"city center":"與 downtown 同義，英式拼法 centre 也常見。","central district":"中央商業區，較正式，多見於規劃文件。"}},"eviction":{"m":"房東依法要求房客遷出住所。","s":{"removal":"泛指移除或遷離，不限租屋法律程序。","expulsion":"驅逐出組織或國家，程度重，非租屋用語。"}},"feedback":{"m":"使用者或客戶對產品服務的意見回饋。","s":{"comments":"具體留言意見，可數，偏文字評論。","response":"泛指回應反應，不限評價性意見。","input":"投入的意見或資料，會議討論常用。"}},"function":{"m":"產品的功能，或事物運作的方式。","s":{"feature":"產品特色功能，行銷強調賣點時用。","purpose":"用途目的，回答為何存在，非運作方式。","operate":"動詞指操作或運轉，如操作機器。"}},"headache":{"m":"頭部疼痛，也可比喻棘手麻煩。","s":{"head pain":"直白描述頭痛，醫療問診偶用，非慣用詞。","migraine":"偏頭痛，特定疾病，常伴噁心畏光。"}},"injury":{"m":"身體受傷，如工傷、運動傷害。","s":{"harm":"泛指傷害損害，含心理或名譽，較抽象。","wound":"皮膚破口的傷口，範圍比 injury 窄。","damage":"多指物品損壞或抽象損害，人體少用。"}},"layover":{"m":"轉機途中短暫停留等待下一班機。","s":{"stopover":"中途停留較久，常可入境觀光，超過一日。"}},"national":{"m":"國家的、全國性的，如國家公園。","s":{"nationwide":"強調遍及全國各地，如全國配送。","domestic":"國內的，相對於國際，如國內航班。"}},"phishing":{"m":"假冒機構騙取帳密個資的網路詐騙。","s":{"email scam":"泛指電郵詐騙，不限假冒騙取資料。","online fraud":"泛指一切網路詐欺，範圍最廣。"}},"recover":{"m":"病後或術後逐漸康復、恢復正常。","s":{"recuperate":"專指休養康復，較正式，強調休息過程。","heal":"傷口癒合或情感療癒，主詞常是傷處。","get better":"口語好轉，病情或情況皆可。"}},"subsidy":{"m":"政府給予的補助金，降低成本或鼓勵行為。","s":{"grant":"申請核准的補助款，常有特定用途，免償還。","financial support":"泛指財務支援，來源不限政府。"}},"virtual":{"m":"線上的、虛擬的，非實體面對面。","s":{"online":"強調連上網路進行，如線上課程，最常用。","remote":"遠端進行，強調不在同一地點，如遠端工作。"}},"zoning":{"m":"政府劃分土地用途的分區管制。","s":{"land-use planning":"土地使用規劃總稱，範圍比分區管制廣。"}},"blinds":{"m":"可調整角度遮光的百葉窗簾。","s":{"shades":"泛指遮光簾，美式常指捲簾。","shutters":"硬式百葉窗板，裝在窗內外，較耐久。"}},"dizzy":{"m":"頭暈目眩、站不穩的感覺。","s":{"lightheaded":"頭昏輕飄，多因起身太快或血糖低。","unsteady":"站立不穩，偏步態搖晃，不限頭暈。"}},"gig":{"m":"短期臨時工作或接案，非正職。","s":{"temporary job":"臨時工作，較正式，不含接案自由感。","freelance job":"自由接案工作，強調自僱身分。"}},"nevertheless":{"m":"儘管如此，轉折語氣較正式，逆轉預期。","s":{"however":"最常用然而，語氣中性，位置靈活。","nonetheless":"與 nevertheless 幾乎同義，同樣正式。","still":"口語仍然，置句中，轉折力較弱。"}},"snack":{"m":"正餐之間吃的小點心。","s":{"refreshment":"會議茶點飲料，較正式，多用複數。","bite":"口語一口小吃，如 grab a bite 隨便吃點。"}},"ambiguous":{"m":"措辭可作多種解讀、意思不明確。","s":{"unclear":"泛指不清楚，未必有多重解讀。","vague":"含糊籠統，缺乏細節，如 vague answer。"}},"in terms of":{"m":"就某方面而言，用來限定比較角度。","s":{"regarding":"關於某主題，書信開頭常用，不限比較。","with respect to":"就……而言，較正式，法律文件常見。"}},"in contrast to":{"m":"與某者形成對比，強調差異。","s":{"unlike":"不像某者，句首比較兩主體，較簡潔。","as opposed to":"與……相對，強調對立選擇，口語也用。"}},"in response to":{"m":"因應某事而採取行動或回覆。","s":{"in reply to":"專指回覆信件或訊息，書信語境用。","as a reaction to":"作為反應，偏情緒或市場反應，較被動。"}},"in accordance with":{"m":"依照規定、政策或法律辦理，正式用語。","s":{"according to":"依照或據說，口語書面皆可，範圍較廣。","in line with":"與某標準一致，強調符合而非遵照程序。"}},"computer":{"m":"處理資料的電腦，桌機筆電皆可泛稱。","s":{"PC":"個人電腦，常與 Mac 對比，指 Windows 系統。","machine":"口語代稱電腦，靠情境判斷，較隨意。"}},"server":{"m":"提供網站或資料服務的伺服器主機。","s":{"host computer":"主機，強調承載服務的電腦，較少用。","mainframe":"大型主機，銀行等大型機構專用，規模大。"}},"envelope":{"m":"裝信件或支票寄送的信封。","s":{"mailing envelope":"郵寄用信封，強調寄送用途，說法較完整。"}},"mailbox":{"m":"住家收信的實體信箱，或電郵信箱。","s":{"postbox":"英式郵筒或信箱，投遞信件處。","inbox":"電郵收件匣，專指數位收件夾。"}},"software":{"m":"電腦程式與應用軟體，不可數名詞。","s":{"program":"單一程式，也可作動詞編寫程式。","application":"應用程式，如手機 App，範圍較具體。"}},"partition":{"m":"分隔空間的隔板或隔間牆。","s":{"divider":"泛指分隔物，如辦公桌隔板，較輕便。","screen":"屏風式隔板，可移動，兼顧隱私。"}},"turnstile":{"m":"刷卡進出的旋轉閘門，控管人流。","s":{"entry gate":"入口閘門總稱，形式不限旋轉式。","barrier gate":"阻擋式閘門，車道或入口皆可。"}},"benefit":{"m":"員工福利或帶來的好處。","s":{"perk":"額外福利優待，如免費午餐，口語化。","advantage":"優勢好處，比較情境用，非人事福利。"}},"mentor":{"m":"長期指導後進職涯發展的導師。","s":{"coach":"教練，偏技能訓練與績效提升，短期目標。","adviser":"顧問，提供專業建議，不負責陪伴成長。"}},"absence":{"m":"缺席、不在場，考勤語境常見。","s":{"nonattendance":"未出席，正式用語，會議紀錄常見。","time off":"休假期間，強調請假休息，非單純缺席。"}},"eligible":{"m":"符合資格可享某權益或參加。","s":{"qualified":"具備所需資格能力，如 qualified candidate。","entitled":"依法有權享有，權利意味更強。"}},"leadership":{"m":"帶領團隊達成目標的領導力或領導層。","s":{"management":"管理階層或管理行為，偏營運管控。","guidance":"指導引導，偏提供方向建議。"}},"workload":{"m":"個人或團隊承擔的工作量。","s":{"work burden":"工作負擔，強調壓力沉重感。","amount of work":"工作量直白說法，較口語冗長。"}},"performance":{"m":"工作表現或產品性能績效。","s":{"achievement":"成就成果，強調已達成的具體成績。","results":"績效結果，偏數字成果，如銷售結果。"}},"productivity":{"m":"單位時間的產出效率，生產力。","s":{"efficiency":"效率，強調不浪費資源，範圍較廣。","output":"產出量本身，不含投入比較。"}},"billing":{"m":"開立帳單、收費的作業流程。","s":{"invoicing":"開立發票，偏文件開具，會計語境。","charging":"收費動作，泛指向客戶收取費用。"}},"receipt":{"m":"購買後取得的收據，退貨憑證。","s":{"proof of purchase":"購買證明總稱，收據或訂單皆可。","sales slip":"銷售單據，較舊式說法，零售常見。"}},"equity":{"m":"公司股權或資產扣除負債的淨值。","s":{"ownership stake":"持股權益，強調所有權比例。","shares":"股份單位，可數，交易買賣時用。"}},"payable":{"m":"應付帳款，尚未支付的欠款。","s":{"amount owed":"應付金額直白說法，日常溝通可用。","accounts payable":"應付帳款科目，會計報表正式用語。"}},"withdraw":{"m":"從帳戶提領現金，或撤回申請。","s":{"take out":"口語領錢或取出，日常最常用。","draw cash":"領取現金，偏銀行正式說法。"}},"installment":{"m":"分期付款的每一期款項。","s":{"monthly payment":"月付額，強調每月支付，不限分期購物。","partial payment":"部分付款，未必有固定期數安排。"}},"liquidity":{"m":"資產快速變現或手邊現金充裕程度。","s":{"cash availability":"現金可用性，直白說明資金是否夠用。","ready funds":"隨時可動用的資金，較少見說法。"}},"corridor":{"m":"建築內連接房間的走廊通道。","s":{"hallway":"走廊，美式住宅辦公室最常用。","passageway":"通道，泛指狹長通路，室內外皆可。"}},"entrance":{"m":"進入建築或場所的入口。","s":{"entry":"入口或進入權，較抽象，如 entry fee。","doorway":"門口通道，強調門框處空間。"}},"property":{"m":"房地產或個人財產資產。","s":{"real estate":"房地產專稱，買賣投資語境用。","asset":"資產總稱，含現金設備，不限房產。"}},"security deposit":{"m":"租屋押金，退租無損壞時退還。","s":{"rental deposit":"租賃押金同義說法，較直白。","bond":"保證金，澳紐租屋常用，另指債券。"}},"seat":{"m":"座位，如靠窗座位、預訂座位。","s":{"chair":"椅子實體家具，非編號座位。","place":"位置座位，口語，如 save my place。"}},"boarding":{"m":"乘客登機的程序與時間。","s":{"embarkation":"登機登船，正式用語，含登船。","getting on board":"上機上船的口語說法，較隨意。"}},"luggage":{"m":"旅行攜帶的行李，不可數名詞。","s":{"baggage":"與 luggage 同義，機場標示常用。","bags":"行李包，可數，口語指各件行李。"}},"journey":{"m":"較長途的旅程，強調過程。","s":{"trip":"旅途行程，短途出差旅遊最常用。","voyage":"海上或太空長途航程，較文學。"}},"connection":{"m":"轉機接駁的銜接航班。","s":{"transfer":"轉乘轉機，強調換乘動作，機場標示用。","link":"連結，泛指交通或網路連接，較抽象。"}},"brochure":{"m":"介紹產品服務的摺頁型錄。","s":{"pamphlet":"小冊子，偏資訊宣導，頁數較多。","leaflet":"單張傳單，資訊簡短，發放用。","booklet":"小手冊，裝訂成冊，如使用手冊。"}},"market":{"m":"銷售市場或交易市場。","s":{"marketplace":"交易平台或市集，電商語境常見。","sector":"產業領域，如科技業，範圍較窄。"}},"awareness":{"m":"對品牌或議題的認知與知名度。","s":{"recognition":"辨識認知度，如品牌辨識，行銷常用。","consciousness":"意識覺醒，偏心理或社會層面。"}},"generate":{"m":"產生流量、收入或電力等。","s":{"produce":"生產製造或產出，實體產品也用。","create":"創造新事物，強調從無到有。","bring in":"帶來收入客戶，口語商業用語。"}},"recommend":{"m":"推薦產品或建議採取某行動。","s":{"suggest":"建議提議，語氣較輕，不保證背書。","advise":"正式建議忠告，專業顧問語境。","endorse":"公開背書支持，名人代言常用，語氣強。"}},"acquisition":{"m":"取得客戶或收購公司資產。","s":{"obtaining":"取得的過程，泛用，較生硬。","purchase":"購買收購，強調買下交易。"}},"promotional":{"m":"促銷宣傳用的，如促銷素材。","s":{"advertising":"廣告的，偏付費廣告活動。","marketing":"行銷的，範圍廣，含策略研究。"}},"accurate":{"m":"準確無誤，符合事實或量測。","s":{"precise":"精確細緻，強調誤差極小、數據精細。","exact":"確切的，如 exact time，不多不少。","correct":"正確的，答案或做法無誤。"}},"analysis":{"m":"系統分析資料得出結論。","s":{"examination":"仔細檢視檢查，醫療考試也用。","review":"檢討回顧，偏事後評估。","study":"研究調查，規模較大、時間較長。"}},"defective":{"m":"產品有缺陷、功能不正常。","s":{"faulty":"有故障的，偏運作失靈，如 faulty wiring。","flawed":"有瑕疵的，計畫論證也可，範圍廣。"}},"mechanism":{"m":"機械裝置或運作機制。","s":{"device":"裝置設備，實體器具總稱。","system":"系統機制，偏整體運作架構。","apparatus":"器械設備，較正式，實驗室常見。"}},"scientist":{"m":"從事科學研究的科學家。","s":{"researcher":"研究員，學術企業皆可，範圍較廣。","scholar":"學者，偏人文學術領域。"}},"experiment":{"m":"驗證假設的實驗或試驗。","s":{"test":"測試檢驗，日常產品檢測常用。","trial":"試驗試用，如臨床試驗、免費試用。"}},"defect":{"m":"產品或系統的瑕疵缺陷。","s":{"flaw":"瑕疵缺點，性格計畫也可，較輕微。","fault":"故障或過錯，責任意味較強。","imperfection":"不完美之處，語氣委婉輕微。"}},"truck":{"m":"載貨卡車，美式常用說法。","s":{"lorry":"英式貨車說法，美國少用。","vehicle":"車輛總稱，含汽車機車，範圍廣。"}},"inventory":{"m":"庫存存貨或盤點清單。","s":{"stock":"存貨，零售倉儲最常用，也指股票。","stockpile":"儲備囤積物資，強調大量備存。"}},"distribution":{"m":"把貨物分送到各通路的配送。","s":{"delivery":"送達交付，強調送到收件人手上。","circulation":"流通發行，如報紙貨幣流通。"}},"quality":{"m":"產品品質水準，品管核心。","s":{"standard":"品質標準，強調達到的水準門檻。","grade":"等級，如食品等級，分類用。"}},"login":{"m":"登入帳號的動作或帳密，名詞。","s":{"sign-in":"登入同義，介面按鈕常見。","account access":"帳號存取權，強調權限而非動作。"}},"domain":{"m":"網站網域名稱，或專業領域。","s":{"web address":"網址總稱，含完整 URL，較口語。","field":"專業領域，如醫學領域，不指網域。"}},"broadband":{"m":"高速寬頻網路服務。","s":{"high-speed internet":"高速網路直白說法，廣告常用。"}},"settings":{"m":"手機或軟體的設定選項，常用複數。","s":{"options":"選項，偏可選擇的項目清單。","preferences":"偏好設定，個人化選擇，如語言偏好。"}},"touchscreen":{"m":"以手指觸控操作的螢幕。","s":{"touch display":"觸控顯示器同義，產品規格用語。"}},"return":{"m":"退回商品，或歸還物品。","s":{"bring back":"帶回退回，口語，親自拿回店裡。","send back":"寄回，郵寄退貨時用。"}},"guarantee":{"m":"廠商對產品品質的保證承諾。","s":{"warranty":"保固條款，期限範圍明訂，法律文件。","assurance":"保證確信，偏口頭承諾，較抽象。"}},"consent":{"m":"經同意許可，尤指書面同意。","s":{"permission":"許可准許，上級或家長批准常用。","approval":"核准同意，審核通過意味較強。"}},"amendment":{"m":"合約或法規的修訂條款。","s":{"revision":"修訂版本，文件修改總稱。","modification":"修改調整，產品設計也可，範圍廣。"}},"trademark":{"m":"受法律保護的註冊商標。","s":{"brand mark":"品牌標誌，行銷設計用語，非法律詞。","logo":"標誌圖案本身，未必已註冊保護。"}},"liability":{"m":"法律賠償責任或負債。","s":{"responsibility":"責任總稱，道德職責也可，較廣。","obligation":"義務責任，必須履行的承諾。"}},"settlement":{"m":"雙方和解協議，或款項結算。","s":{"resolution":"解決方案或決議，強調爭議落幕。","agreement":"協議總稱，未必是爭議和解。"}},"chairperson":{"m":"會議主席，性別中立說法。","s":{"chair":"主席簡稱，正式會議最常用。","moderator":"主持討論者，論壇座談常用，無決策權。"}},"proviso":{"m":"附帶但書條件，正式法律用語。","s":{"condition":"條件總稱，日常合約皆可。","stipulation":"約定條款，合約明訂要求。"}},"discussion":{"m":"交換意見的討論商議。","s":{"talk":"談話商談，口語，也指演講。","debate":"辯論，雙方立場對立，較激烈。"}},"grant":{"m":"政府或機構核發、免償還的補助金。","s":{"subsidy":"補貼補助，偏降低成本、鼓勵行為。","funding":"資助經費總稱，來源用途不限。"}},"community":{"m":"社區居民或共同興趣社群。","s":{"neighborhood":"鄰里街區，強調地理範圍。","public":"大眾公眾，範圍最廣，非特定社群。"}},"requirement":{"m":"必須滿足的要求或規定條件。","s":{"condition":"條件，前提或狀況皆可，較廣。","necessity":"必需品或必要性，強調不可或缺。"}},"napkin":{"m":"用餐擦嘴的餐巾，紙或布製。","s":{"serviette":"英式餐巾說法，正式餐廳常見。"}},"gratuity":{"m":"帳單上加收的小費，正式說法。","s":{"tip":"小費口語說法，客人自願給付。","service charge":"服務費，店家固定加收，非自願。"}},"nurse":{"m":"照護病人的護理師。","s":{"caregiver":"照護者，含家人看護，非專業職稱。","medical attendant":"護理人員泛稱，較少用，非正式職稱。"}},"insurance":{"m":"保險制度或保單保障。","s":{"coverage":"保障範圍，強調承保項目額度。","policy":"保單文件，具體合約一份。"}},"fair":{"m":"商展博覽會或市集活動。","s":{"exhibition":"展覽會，藝術產品展示皆可。","expo":"大型博覽會，國際規模，如世博。"}},"backdrop":{"m":"舞台或拍照用的背景板。","s":{"background":"背景總稱，照片或事件背景皆可。","backing":"背襯支撐物，偏材料而非佈景。"}},"lighting":{"m":"空間的燈光照明設計。","s":{"illumination":"照明，較正式技術用語。","lights":"燈具燈光，可數，日常說法。"}},"shelf":{"m":"置物貨架或書架的一層。","s":{"rack":"架子，掛放展示用，如衣架鞋架。","bookcase":"書櫃整體家具，含多層書架。"}},"outlet":{"m":"暢貨中心，或品牌分店門市。","s":{"factory store":"工廠直營暢貨店，強調折扣清倉。","branch":"分店分行，銀行連鎖皆可，無折扣意。"}},"bill":{"m":"日常帳單，收到後需繳費，如電費帳單。","s":{"invoice":"商家請款文件，列品項金額，較正式。","statement":"一段期間的交易彙總，用於對帳。","charge":"指收費金額本身，不指那張單據。"}},"demo":{"m":"現場操作產品給人看，強調實演效果。","s":{"demonstration":"demo全稱，正式場合或書面較常用。","presentation":"以簡報講解為主，未必實際操作產品。","trial":"讓人親自試用一段時間，非單看演示。"}},"item":{"m":"清單或賣場中的單一品項，泛用。","s":{"product":"公司生產銷售的產品，強調商品身分。","article":"較正式的物品說法，新聞法規常見。","object":"任何實體物件，不限商品或清單。"}},"pain":{"m":"身體疼痛的通稱，程度可輕可重。","s":{"ache":"持續隱隱痠痛，如頭痛、背痛。","discomfort":"輕微不適，未必到痛的程度。","soreness":"運動或按壓後的痠痛、觸痛感。"}},"sue":{"m":"直接對某人提告求償，後接對象。","s":{"file a lawsuit":"強調正式向法院遞狀起訴的動作。","take legal action":"範圍更廣，含警告、申訴等法律手段。","litigate":"正式用語，指進行訴訟程序整體。"}},"advise":{"m":"給專業建議，也可表正式通知。","s":{"recommend":"推薦某做法或人選，語氣較積極。","counsel":"深入輔導式建議，法律心理情境常見。","suggest":"輕描淡寫提議，權威感較弱。"}},"asthma":{"m":"氣喘，特定慢性呼吸道疾病名稱。","s":{"breathing disorder":"上位泛稱，涵蓋各種呼吸疾病，不專指氣喘。"}},"ballot":{"m":"投票行為或選票，正式選舉用語。","s":{"vote":"最泛用，可指投票、票數或表決。","ballot paper":"專指紙本選票那張紙。"}},"bureau":{"m":"政府局處單位，名稱常含此字。","s":{"agency":"泛指機構或政府機關，範圍較廣。","department":"部門或部會，層級通常較大。","office":"辦公室或處所，也可指小單位。"}},"commit":{"m":"承諾投入資源或致力於某事。","s":{"pledge":"公開許諾投入，宣示意味強。","allocate":"把預算資源分配出去，行政用語。","devote":"把時間心力專注投入，情感較強。"}},"crucial":{"m":"關鍵到成敗繫於此，語氣強。","s":{"critical":"同樣關鍵，也可表危急或批評的。","essential":"不可或缺，缺了就無法運作。","vital":"攸關存續，如生命或組織命脈。"}},"despite":{"m":"儘管某不利因素，結果仍發生。","s":{"in spite of":"意思相同，片語形式，稍口語。","regardless of":"不論如何都不受影響，強調無視。","notwithstanding":"正式書面語，法律公文常見。"}},"entire":{"m":"整個全部，無一遺漏，修飾整體。","s":{"whole":"同表整體，口語日常較常用。","complete":"強調完整無缺，也表已完成的。","total":"強調總量加總，如總金額人數。"}},"flavor":{"m":"食物整體風味，含香氣口感。","s":{"taste":"舌頭嚐到的味道，酸甜苦鹹為主。","savor":"品味享受的滋味，文學色彩較濃。"}},"imply":{"m":"話中暗示或事實意味著某結論。","s":{"suggest":"暗示可能性，證據較弱較委婉。","indicate":"跡象顯示，較客觀可查證。","hint":"故意給線索讓人猜，較含蓄。"}},"ledger":{"m":"會計分類帳，記錄各科目交易。","s":{"account book":"泛稱帳簿，日常記帳也可用。","record book":"一般紀錄簿，不限財務帳目。","journal":"日記帳，按日期先記再過帳。"}},"mayor":{"m":"市長，一座城市的行政首長。","s":{"city mayor":"加city強調市長，防混淆時用。","municipal leader":"市政首長的泛稱，非正式職稱。"}},"muscle":{"m":"肌肉組織，也可比喻實力。","s":{"muscle tissue":"醫學用語，專指肌肉組織本身。","strength":"力量能力，非肌肉本體。"}},"relax":{"m":"放鬆休息，也可使規則放寬。","s":{"unwind":"卸下緊張放鬆身心，口語生動。","rest":"休息恢復體力，強調停下活動。","take it easy":"口語勸人放輕鬆、別太拚。"}},"virus":{"m":"病毒，生物或電腦病毒皆可。","s":{"germ":"病菌泛稱，含細菌，口語常用。","malware":"惡意軟體總稱，病毒只是其一。","infection":"感染狀態或結果，非病原本身。"}},"yield":{"m":"產出率或良率，也指投資收益。","s":{"output":"產出總量，不強調投入比例。","production rate":"單位時間產量，強調速度。","return":"投資報酬，財務情境用。"}},"alliance":{"m":"為共同利益結盟，企業國家皆可。","s":{"partnership":"合作夥伴關係，商業合夥較常用。","coalition":"多方暫時聯盟，政治情境常見。","association":"協會組織，或一般的聯合關係。"}},"charity":{"m":"慈善機構，或慈善捐助行為。","s":{"nonprofit":"非營利組織泛稱，不限慈善。","foundation":"基金會，以基金運作公益。","philanthropy":"慈善事業理念，較抽象宏觀。"}},"contribute":{"m":"貢獻想法金錢，或促成某結果。","s":{"donate":"專指捐錢捐物給公益。","provide":"提供所需東西，不含貢獻意味。","help bring about":"促成結果，強調因果作用。"}},"delivery":{"m":"把貨送達收件人手中的配送。","s":{"shipment":"出貨或一批貨物，強調寄出端。","distribution":"分送到多個地點的配送網絡。","dispatch":"派送發出的動作，較正式。"}},"dispatch":{"m":"迅速派送貨物或派遣人員。","s":{"send out":"一般寄出發出，最口語泛用。","ship":"出貨運送，商業物流用語。","assign":"指派任務或人員，非寄送貨物。"}},"driveway":{"m":"住宅車庫前的私人車道。","s":{"private road":"私人道路泛稱，範圍較大。","entrance lane":"出入口車道，公共場所也可用。"}},"evident":{"m":"證據明顯到結論清楚可見。","s":{"clear":"清楚易懂，最泛用。","obvious":"明顯到人人看得出，略帶貶意。","apparent":"表面看來如此，可能非真相。"}},"fitness":{"m":"體適能與健身活動的總稱。","s":{"exercise":"運動行為本身，如跑步重訓。","physical health":"身體健康狀態，範圍更廣。","wellness":"身心整體健康促進，含心理層面。"}},"goodwill":{"m":"商譽信譽，或人與人間善意。","s":{"reputation":"外界評價名聲，好壞皆可。","trust":"信任感，商譽累積的結果。","kindness":"個人善意行為，不指商譽。"}},"helpline":{"m":"提供諮詢協助的服務專線。","s":{"hotline":"專線電話，緊急或投訴也常用。","support line":"客服支援專線，意思相近。","call center":"接聽電話的客服中心，非號碼本身。"}},"inquire":{"m":"正式詢問資訊，書面客服常用。","s":{"ask":"最泛用的問，口語日常。","enquire":"英式拼法，意思與inquire相同。","request information":"明確請求提供資料，較冗長正式。"}},"legally":{"m":"法律上而言，或合法地進行。","s":{"lawfully":"合法地，強調行為不違法。","by law":"依法規定，強調法源依據。"}},"official":{"m":"官方正式的，或指官員本人。","s":{"formal":"形式正式，不一定具官方身分。","authorized":"經授權許可的，強調權限來源。"}},"pipeline":{"m":"進行中的潛在案件或銷售進程。","s":{"sales funnel":"銷售漏斗，強調各階段篩選轉換。","deal pipeline":"專指交易案件管線，範圍較窄。"}},"recycle":{"m":"回收再製成新產品再利用。","s":{"reuse":"直接重複使用，不經再製加工。","reprocess":"回收後重新加工處理，工業用語。"}},"summary":{"m":"濃縮重點的摘要，省時速讀。","s":{"overview":"概覽全貌，較不深入細節。","abstract":"學術論文摘要，格式較嚴謹。"}},"vision":{"m":"視力，或組織的長遠願景。","s":{"eyesight":"專指看東西的視力好壞。","sight":"視覺能力或景象，範圍較廣。"}},"abroad":{"m":"到國外或在國外，副詞用法。","s":{"overseas":"海外，強調隔海的國外地區。","internationally":"國際層面地，如國際知名。"}},"broth":{"m":"熬煮出的湯汁，可直接飲用。","s":{"stock":"熬湯底用的高湯，通常再加工。","soup base":"湯底基底，火鍋拉麵常用。"}},"draft":{"m":"起草文件，或未定稿的草稿。","s":{"compose":"撰寫文章樂曲，強調創作。","draw up":"擬定合約計畫，正式文件常用。"}},"hedge":{"m":"用工具抵銷價格匯率風險。","s":{"offset risk":"抵銷風險的泛稱說法。","protect against":"防範損失，範圍不限金融。"}},"otherwise":{"m":"否則將有不良後果的警告。","s":{"or else":"口語版否則，威脅意味較強。","if not":"若不如此，條件說法較中性。"}},"sore":{"m":"肌肉痠痛或部位觸痛不適。","s":{"aching":"持續隱隱作痛的感覺。","tender":"一碰就痛，觸痛敏感。"}},"approximately":{"m":"大約接近某數，正式書面用。","s":{"roughly":"粗略估計，口語書面皆可。","about":"最口語的大約，日常常用。","nearly":"將近但還沒達到，偏向不足。"}},"instead of":{"m":"用某做法替代另一做法。","s":{"in place of":"代替某人某物，正式書面用。","rather than":"寧可選前者，帶偏好比較。"}},"in control of":{"m":"掌控局面或負責管理某事。","s":{"in command of":"指揮掌控，軍事或高層領導用。","managing":"正在管理處理，強調實際執行。"}},"in return for":{"m":"作為付出或幫忙的回報。","s":{"in exchange for":"交換條件，交易意味較強。","as payment for":"作為報酬給付，金錢色彩濃。"}},"with respect to":{"m":"關於某議題，正式限定範圍。","s":{"regarding":"關於，書信公文最常用。","in terms of":"就某面向而言，強調角度。"}},"copier":{"m":"辦公室影印機，日常說法。","s":{"photocopier":"全稱，正式或說明書用。","copy machine":"口語說法，意思相同。"}},"storage":{"m":"儲存空間或存放行為，不可數。","s":{"storeroom":"儲藏室，指那個房間本身。","warehouse space":"倉庫空間，商業租賃用語。"}},"ergonomic":{"m":"符合人體工學，減少身體負擔。","s":{"body-friendly":"對身體友善的通俗說法，非術語。","adjustable":"可調整的，只是工學設計一環。"}},"microphone":{"m":"麥克風，收音擴音設備全稱。","s":{"mic":"口語縮寫，日常對話常用。"}},"telephone":{"m":"電話全稱，正式或舊式說法。","s":{"phone":"日常最常用的電話說法。"}},"postage":{"m":"寄信包裹的郵資費用。","s":{"mailing cost":"郵寄總費用，含包裝等成本。","stamp cost":"郵票本身的價格，範圍較窄。"}},"workstation":{"m":"配齊設備的個人工作站位。","s":{"desk":"辦公桌或桌位，設備含義較少。","work area":"工作區域泛稱，範圍較大。"}},"briefing":{"m":"簡短彙報會議，同步最新資訊。","s":{"update meeting":"進度更新會議，定期性較強。","orientation":"新人或活動前說明會。"}},"morale":{"m":"團隊士氣與工作熱忱狀態。","s":{"spirit":"團隊精神鬥志，較抽象。","motivation":"做事的動力誘因，個人層面。"}},"applicant":{"m":"已正式提出申請的人。","s":{"candidate":"進入甄選的候選人，範圍較窄。","job seeker":"找工作的人，未必已投件。"}},"employee":{"m":"受雇於公司的員工身分。","s":{"staff member":"職員成員，集體感較強。","worker":"工作者泛稱，含勞工自雇者。"}},"onboarding":{"m":"新人到職融入的完整流程。","s":{"induction":"英式入職培訓，程序性較強。","orientation":"新人說明會，只是流程一環。"}},"achievement":{"m":"努力達成的成就或成果。","s":{"accomplishment":"完成的成就，強調做成某事。","success":"成功結果，範圍更廣泛。"}},"probation":{"m":"新人試用期，評估適任與否。","s":{"trial period":"試用期通俗說法，產品也可。","probationary period":"正式全稱，合約文件用。"}},"qualification":{"m":"勝任所需的資格條件證照。","s":{"credential":"資格證明文件，如證書學位。","requirement":"職缺要求的條件門檻。"}},"budget":{"m":"預先編列的支出預算額度。","s":{"funds":"可用經費資金，強調錢本身。","spending plan":"支出計畫，強調規劃安排。"}},"salary":{"m":"月薪年薪制固定薪資。","s":{"pay":"薪資總稱，口語最泛用。","wage":"時薪日薪工資，勞力工作常用。"}},"estimate":{"m":"事前概估金額，未必準確。","s":{"quotation":"廠商正式報價，具約束力較強。","approximation":"近似估計值，數學科學用語。"}},"payment":{"m":"付款行為或所付的款項。","s":{"remittance":"匯款，跨地轉帳給付。","settlement":"結清款項，了結債務帳目。"}},"allowance":{"m":"定期發放的津貼補助額。","s":{"stipend":"固定津貼，研究實習常見。","benefit":"福利補助泛稱，含保險假期。"}},"investment":{"m":"投入資金資產以求回報。","s":{"capital outlay":"資本支出，購置長期資產。","asset purchase":"資產購置行為，會計用語。"}},"reimbursement":{"m":"墊付後憑單據申請報銷。","s":{"repayment":"償還借款債務，範圍較廣。","refund":"退還已付款項，如退貨退款。"}},"heating":{"m":"供暖系統或暖氣費用。","s":{"heating system":"供暖設備系統本身。","warmth":"溫暖感覺，非供暖設備。"}},"facility":{"m":"具特定功能的設施或場所。","s":{"amenity":"便利設施，如泳池健身房。","venue":"舉辦活動的場館地點。"}},"stairwell":{"m":"樓梯所在的垂直空間通道。","s":{"staircase area":"樓梯區域的通俗說法。","stairs":"樓梯台階本身，最泛用。"}},"square footage":{"m":"以平方英尺計的室內面積。","s":{"floor area":"樓地板面積，建築術語。","total area":"總面積，含戶外也可用。"}},"tour":{"m":"有行程安排的旅遊或參觀。","s":{"guided trip":"有導遊帶領的行程。","excursion":"短程出遊，當日往返為主。"}},"booking":{"m":"已預訂的訂位或訂房紀錄。","s":{"reservation":"預訂保留，餐廳飯店常用。","confirmed order":"已確認訂單，購物情境用。"}},"taxi":{"m":"計程車，招攬載客的車輛。","s":{"cab":"口語計程車，美式日常用。","taxicab":"正式全稱，法規文件用。"}},"overhead":{"m":"頭頂上方的，如機上置物櫃。","s":{"above":"在上方，位置介系詞泛用。","overhead compartment":"專指頭頂置物櫃這個格間。"}},"destination":{"m":"旅程或運送的最終目的地。","s":{"endpoint":"路線終點，技術運輸用語。","goal":"目標，也可比喻人生目的地。"}},"campaign":{"m":"有主題期間的推廣活動。","s":{"promotion":"促銷推廣，強調優惠刺激。","drive":"推動某目標的募集活動。"}},"product":{"m":"公司生產銷售的產品。","s":{"item":"單一品項，清單賣場用。","goods":"貨品總稱，貿易物流用。","merchandise":"待售商品，零售業用語。"}},"behavior":{"m":"人或消費者的行為模式。","s":{"conduct":"行為舉止，較正式帶評價。","habits":"習慣性行為，長期養成。","actions":"具體舉動，一次性行為。"}},"incentive":{"m":"促使人行動的誘因獎勵。","s":{"motivation":"內在動機，不限外在獎勵。","reward":"事後給的獎勵回報。","inducement":"誘使的條件，正式用語。"}},"referral":{"m":"經人推薦轉介而來的客戶。","s":{"recommendation":"推薦背書，範圍較廣。","introduction":"引介認識，不含轉介流程。"}},"conversion":{"m":"訪客轉為購買者的轉換。","s":{"transformation":"徹底轉變，幅度較大。","changeover":"系統或流程切換轉換。"}},"publicity":{"m":"媒體宣傳帶來的曝光關注。","s":{"exposure":"曝光量，接觸人次概念。","coverage":"媒體報導本身的內容。","attention":"大眾關注，範圍最廣。"}},"assess":{"m":"評估狀況價值以做判斷。","s":{"evaluate":"系統評估成效，較全面。","appraise":"估價鑑定，資產績效用。","review":"審查檢視，未必下結論。"}},"analyze":{"m":"拆解數據資料找原因模式。","s":{"examine":"仔細檢視，未必深入分析。","evaluate":"評估好壞價值，下判斷。","study":"研究探討，時間較長。"}},"develop":{"m":"開發新產品或逐步發展。","s":{"create":"從無到有創造出來。","design":"設計規劃外觀功能。","build":"實際打造建造出來。"}},"optimize":{"m":"調整到最佳效能狀態。","s":{"improve":"一般改善，不求最佳。","streamline":"精簡流程去除冗贅。","fine-tune":"細微調整參數求精準。"}},"standard":{"m":"須符合的標準規格門檻。","s":{"benchmark":"比較用的基準參照點。","norm":"社會常態規範，非硬性標準。","criterion":"評判的單一準則條件。"}},"improvement":{"m":"品質效能變好的改善。","s":{"enhancement":"功能強化提升，產品用語。","upgrade":"升級換代，版本提升。","progress":"進展進步，過程概念。"}},"freight":{"m":"貨運運輸或其運費。","s":{"cargo":"運載的貨物本身。","shipping":"運送寄送行為泛稱。","transportation":"交通運輸總稱，含載客。"}},"capacity":{"m":"產能上限或容納容量。","s":{"capability":"能力本事，不指上限量。","volume":"體積容量，容器空間用。"}},"material":{"m":"製造用的材料或資料素材。","s":{"substance":"物質成分，科學用語。","fabric":"布料織物，服裝專用。"}},"inspection":{"m":"正式檢查是否符合規定。","s":{"examination":"檢查檢驗，醫療考試也用。","check":"一般查核，最口語泛用。"}},"quantity":{"m":"可數物品的數量多少。","s":{"amount":"數量金額，不可數也可用。","number":"數目個數，強調數字。"}},"user":{"m":"使用產品系統的人。","s":{"customer":"付費顧客，商業關係。","operator":"操作機器系統的人員。"}},"install":{"m":"安裝設備軟體使其可用。","s":{"set up":"設置架設，口語泛用。","fit":"裝設配適，強調合身安裝。"}},"compatible":{"m":"與其他系統相容可共用。","s":{"consistent":"一致不矛盾，邏輯層面。","suitable":"適合的，不專指相容。"}},"website":{"m":"整個網站，含多個頁面。","s":{"site":"網站簡稱，也指地點。","web page":"單一網頁，範圍較小。"}},"troubleshoot":{"m":"找出故障原因並排除。","s":{"diagnose":"診斷問題根源，未必修好。","fix":"修復解決，強調結果。"}},"support":{"m":"技術支援或支持協助。","s":{"assistance":"協助幫忙，正式泛稱。","help desk":"客服支援窗口單位。"}},"inquiry":{"m":"正式詢問，客服信件常用。","s":{"question":"一般問題，最泛用。","enquiry":"英式拼法，意思相同。"}},"dispute":{"m":"雙方爭議糾紛需解決。","s":{"conflict":"衝突對立，程度較強。","disagreement":"意見分歧，較溫和。"}},"attorney":{"m":"美式律師，代表當事人。","s":{"lawyer":"律師通稱，各國皆用。","legal counsel":"法律顧問，強調顧問角色。"}},"violate":{"m":"違反法規規則或權利。","s":{"break":"打破違反，口語泛用。","breach":"違反合約義務，正式用語。"}},"litigation":{"m":"訴訟程序整體，正式用語。","s":{"lawsuit":"單一訴訟案件。","legal proceedings":"法律程序總稱，範圍較廣。"}},"confidentiality":{"m":"保密義務與機密性要求。","s":{"privacy":"個人隱私，不限商業機密。","secrecy":"保密狀態，較一般用語。"}},"counterpart":{"m":"另一方職位對等的對口人。","s":{"equivalent":"對等相當的人或物。","opposite number":"英式對口代表說法。"}},"quorum":{"m":"會議表決所需的法定人數。","s":{"minimum number":"最低人數泛稱，非專門術語。"}},"negotiation":{"m":"雙方協商談判達成協議。","s":{"bargaining":"議價談條件，利益交換。","talks":"談判會談，新聞常用。"}},"agency":{"m":"政府機關或代理機構。","s":{"organization":"組織機構總稱，範圍最廣。","bureau":"政府局處，層級較具體。"}},"constitution":{"m":"國家根本大法憲法。","s":{"charter":"憲章章程，組織城市也用。","fundamental law":"根本法，憲法的描述說法。"}},"chef":{"m":"餐廳主廚，掌管廚房。","s":{"cook":"廚師泛稱，家庭烹飪也用。","head cook":"主廚的直白說法。"}},"recipe":{"m":"料理食譜，含材料步驟。","s":{"instructions":"操作說明，不限料理。","formula":"配方公式，工業產品用。"}},"ingredient":{"m":"料理食材或產品成分。","s":{"component":"組成部件，機械系統用。","element":"要素元素，抽象層面。"}},"rest":{"m":"休息恢復，或其餘部分。","s":{"break":"短暫休息空檔，如午休。","relaxation":"放鬆狀態，強調身心舒緩。"}},"medicine":{"m":"藥物，或醫學醫療領域。","s":{"medication":"處方藥物，醫療用語。","drug":"藥品，也可指毒品。"}},"stage":{"m":"表演舞台，或發展階段。","s":{"platform":"平台高台，功能較泛。","podium":"講台頒獎台，站立發言用。"}},"carnival":{"m":"嘉年華會，遊行慶典活動。","s":{"festival":"節慶活動總稱，範圍較廣。","fair":"市集遊樂會，展售性質。"}},"logistics":{"m":"後勤物流的統籌配送規劃。","s":{"coordination":"協調統籌，範圍不限物流。","supply chain":"供應鏈全程，生產到配送。"}},"barcode":{"m":"商品條碼，掃描辨識用。","s":{"code":"編號代碼泛稱，不限條碼。","label":"標籤貼紙，含文字圖案。"}},"queue":{"m":"排隊等候的隊伍。","s":{"line":"美式排隊隊伍說法。","waiting line":"等候隊列，直白描述。"}},"bulk":{"m":"強調大量或散裝形式，常談量大壓低單價。","s":{"wholesale":"指批發通路與價格層級，不只數量大；供貨給商家時用。","large quantity":"只說數量很多，不含散裝或批發含意；一般描述用量時用。"}},"edit":{"m":"泛指編修文字內容，含增刪、潤飾與調整結構。","s":{"revise":"偏依意見修訂、更新版本；改提案或規格時用。","correct":"只改錯誤使其正確；訂正錯字、數字時用。","proofread":"最後逐字校對找錯，不大改內容；送印前檢查時用。"}},"law":{"m":"最廣義的法律總稱，含制度與具體法規。","s":{"regulation":"多為主管機關訂的細部規範；談行業遵循規定時用。","statute":"專指立法通過的成文法條；引用法源時用。","rule":"範圍最廣，含內規與一般規則；不必然有法律效力。"}},"perk":{"m":"薪資外的額外福利，常帶吸引員工的小好處感。","s":{"benefit":"涵蓋健保、假別等正式福利，範圍較廣；談制度時用。","bonus":"多指額外獎金或意外好處；談績效給付時用。","privilege":"強調少數人專屬權利；談權限或特殊待遇時用。"}},"swap":{"m":"雙方互換或以一物換另一物，語氣較口語。","s":{"exchange":"較正式，可指交換物品、意見或貨幣；商務文件常用。","trade":"帶交易、以物易物意味；談換取利益或貿易時用。","replace":"只說換掉舊的，未必互換；更換零件或人員時用。"}},"affect":{"m":"動詞，表對人事物產生影響，程度可大可小。","s":{"influence":"偏間接、漸進地左右想法或行為；談說服與趨勢時用。","impact":"衝擊較強、較明顯；談重大效應時用。","alter":"強調使狀態改變；談改動設計或計畫時用。"}},"attach":{"m":"把檔案或物件附上、繫上，電郵附件最常用。","s":{"enclose":"隨信附上文件，偏紙本正式書信；寄合約副本時用。","append":"加在文末或清單尾端；附加附錄、資料列時用。","fasten":"實體固定、扣緊；綁安全帶、固定標籤時用。"}},"banner":{"m":"網站或活動的橫幅廣告，位置醒目、版面橫長。","s":{"advertisement":"所有廣告的通稱，不限形式；泛談宣傳時用。","sign":"標示資訊的招牌或標誌；指引方向、店名時用。","poster":"張貼的海報，偏紙本宣傳；活動張貼公告時用。"}},"buy-in":{"m":"相關人真心認同並願配合推動，不只是口頭同意。","s":{"support":"泛指支持或協助，投入程度未明；談表態力挺時用。","acceptance":"偏接受現況或方案，未必主動投入；談認可時用。","commitment":"強調承諾與持續投入；談長期承擔責任時用。"}},"compare":{"m":"並列檢視異同，常用於方案、價格與產品。","s":{"contrast":"特別凸顯差異點；對照優缺點或前後變化時用。","evaluate":"依標準評判價值高低；評選供應商時用。","examine":"仔細檢查單一對象，不必並列；查帳或檢視文件時用。"}},"current":{"m":"指現在有效、正在使用的版本或狀態。","s":{"present":"指此刻存在或出席，較靜態；談現況或在場時用。","latest":"強調最新發布的那一個；談最新消息、版本時用。","up-to-date":"強調資訊已更新到最新；形容資料、系統時用。"}},"detail":{"m":"整體中的具體小項，常用於合約與規格核對。","s":{"particular":"單一具體事項，較正式；逐項列明時用。","point":"要點或論點，未必細微；談重點事項時用。","specification":"技術規格細節，含尺寸標準；談產品規格時用。"}},"escrow":{"m":"由第三方代管款項，條件達成才撥付給賣方。","s":{"trust account":"託管資金的帳戶本身；談帳戶開立與管理時用。","held deposit":"被代管的那筆押金，強調款項；談金額去向時用。"}},"flyer":{"m":"單張宣傳傳單，常在街頭或店門口發放。","s":{"leaflet":"與傳單相近，英式較常用；資訊型單張文宣時用。","handbill":"強調親手散發的傳單，較舊式；街頭發放時用。","pamphlet":"多頁裝訂的小冊子；內容較多、需翻閱時用。"}},"inbox":{"m":"收到的郵件或訊息所在匣，強調待處理。","s":{"mailbox":"整個信箱或郵筒，範圍較廣；談帳號或實體信箱時用。","message folder":"泛指存放訊息的資料夾；整理分類訊息時用。"}},"liable":{"m":"依法須負賠償或責任，常見於合約與風險說明。","s":{"responsible":"泛指應負責，可為道德或職務；談分工歸屬時用。","accountable":"須向某人交代、接受檢視；談主管問責時用。","obligated":"因義務必須做，未必涉賠償；談被要求履行時用。"}},"member":{"m":"正式加入組織或方案的人，享有對應權益。","s":{"membership holder":"強調持有會籍身分；談資格證明時用。","participant":"實際參加活動的人，未必是會員；談出席者時用。","affiliate":"附屬單位或關係成員；談集團子公司時用。"}},"notify":{"m":"正式通知某人某事，常用於變更與結果告知。","s":{"inform":"泛指提供資訊告知；一般說明情況時用。","alert":"提醒注意危險或即時變化；發警示訊息時用。","advise":"正式告知兼建議，商務信常用；通知結果並建議時用。"}},"reply":{"m":"針對來信或問題回覆，須加 to 接對象。","s":{"respond":"回應範圍更廣，含反應與行動；回應需求時用。","answer":"回答問題或接聽電話；針對提問作答時用。","write back":"專指回信，較口語；書信往來時用。"}},"visa":{"m":"入境他國的官方簽證，載明效期與次數。","s":{"entry permit":"入境許可的泛稱，不限貼紙簽證；談許可文件時用。","travel document":"旅行證件總稱，含護照；泛談證件時用。"}},"acquire":{"m":"正式取得資產、公司或技能，較 buy 書面。","s":{"obtain":"泛指取得所需之物或資訊；申請取得許可時用。","purchase":"專指付錢買下；談採購交易時用。","gain":"獲得經驗、優勢等抽象事物；談累積收穫時用。"}},"amenity":{"m":"飯店或社區提供的便利設施，如泳池、健身房。","s":{"facility":"設施的通稱，含廠房設備；談場地設備時用。","feature":"特色功能或賣點，未必是實體設施；談產品特點時用。","convenience":"便利本身或便利設施；強調省時方便時用。"}},"checkout":{"m":"商店結帳處或結帳流程；飯店語境則指退房。","s":{"cash register":"收銀機本身；談設備或收銀台機器時用。","check-out counter":"結帳櫃檯的實體位置；指引排隊地點時用。","payment desk":"付款櫃檯，偏服務窗口；繳費處指引時用。"}},"convenient":{"m":"使用或前往都省事，強調對使用者方便。","s":{"handy":"隨手可用、位置順手，較口語；形容小工具時用。","accessible":"容易到達或取得，含無障礙；談交通與權限時用。","practical":"實用、合乎實際需求；談方案可行時用。"}},"demonstrate":{"m":"實際操作示範，也可表以證據證明。","s":{"show":"最泛用的展示、顯示；一般呈現時用。","illustrate":"用例子或圖表說明；解釋概念時用。","prove":"以證據證實真偽；談結論成立時用。"}},"distribute":{"m":"把物品或資訊分送給多人，也指經銷配送。","s":{"hand out":"親手發放給在場者；發講義、傳單時用。","circulate":"文件在群體間傳閱流傳；傳閱備忘錄時用。","deliver":"送達指定地點或對象；談物流交付時用。"}},"duplex":{"m":"一棟建築分兩戶的雙併住宅，各有出入口。","s":{"two-family house":"供兩戶居住的房子，說法直白；房產描述時用。","semi-detached house":"與鄰戶共用一面牆的半獨立屋；英式房產用語。"}},"exceed":{"m":"數量或程度超過上限，常用於預算與標準。","s":{"surpass":"超越他人或紀錄，帶比較勝出感；談績效突破時用。","go beyond":"超出範圍或預期，較口語；談超越職責時用。","top":"高於某數字，常接金額；報導數字創新高時用。"}},"flagship":{"m":"品牌最具代表性的旗艦店或主力產品。","s":{"main store":"主要門市，未必最具代表性；談營運據點時用。","leading":"領先同業的地位；形容品牌或技術時用。","premier":"首屈一指、最高等級；形容頂級服務時用。"}},"governor":{"m":"州或省的最高行政首長，由選舉或任命產生。","s":{"state governor":"明指美國州長；區分其他州級官員時用。","provincial leader":"省級領導人的泛稱；不限正式職稱時用。"}},"holiday":{"m":"節日或假日，也作節慶檔期的形容詞。","s":{"vacation":"個人休假旅遊期間；談請假出遊時用。","festive season":"節慶季的整段期間；談年終銷售檔期時用。","day off":"單日休假，不上班的日子；排班請假時用。"}},"insomnia":{"m":"長期難以入睡或睡不安穩的失眠狀態。","s":{"sleeplessness":"無法入睡的狀態，較一般用語；描述睡不著時用。"}},"location":{"m":"地點位置，常用於選址與地址說明。","s":{"site":"特定場址，含施工或營運地；談建廠地點時用。","venue":"舉辦活動的場地；談會議、表演地點時用。","place":"地方的通稱，最口語泛用；一般指稱地點時用。"}},"outbound":{"m":"向外送出或出境方向，與 inbound 相對。","s":{"outgoing":"向外發出，含郵件與人員外派；談外寄或外向時用。"}},"plenary":{"m":"全體代表共同出席的大會，區別於分組會議。","s":{"general":"全體的、一般的，範圍較廣；談全體會員時用。","full":"全員到齊或完整的；強調出席齊全時用。"}},"resolve":{"m":"化解衝突或問題，強調達成解決共識。","s":{"settle":"平息爭議、達成協議，也指結清；談和解時用。","solve":"解開難題或算出答案；談技術問題時用。"}},"surgery":{"m":"外科手術的通稱，也指手術治療過程。","s":{"operation":"單次手術，口語常用；談動手術安排時用。","surgical procedure":"正式的外科處置程序；醫療文件說明時用。"}},"voucher":{"m":"憑證兌換商品或服務的券，常註明期限。","s":{"coupon":"折價或優惠券，多為減價；談折扣優惠時用。","gift certificate":"禮券，具面額可抵消費；送禮或退貨換券時用。"}},"alternative":{"m":"原方案不可行時的替代選擇。","s":{"option":"眾多選項之一，未必是替代；談選擇清單時用。","substitute":"代替原物的替代品；談食材或零件替換時用。"}},"bug":{"m":"程式缺陷，導致功能異常或當機。","s":{"glitch":"短暫小故障，常自行恢復；談畫面閃爍時用。","defect":"產品瑕疵缺陷，偏品管用語；談製造不良時用。"}},"emcee":{"m":"活動主持人，負責串場與介紹講者。","s":{"host":"主持人通稱，也指主人；節目或聚會主持時用。","master of ceremonies":"司儀的正式全稱；典禮場合介紹時用。"}},"heir":{"m":"依法繼承財產或事業的人。","s":{"successor":"接任職位或事業的繼任者；談接班安排時用。","beneficiary":"受益人，領取保險或信託利益；談給付對象時用。"}},"overall":{"m":"看整體而非局部，作形容詞或總體而言。","s":{"general":"一般的、整體的，範圍較鬆；談普遍情況時用。","total":"總計的，強調加總數字；談總金額時用。"}},"substantial":{"m":"數量或程度相當可觀，具實質影響。","s":{"considerable":"相當大的，偏數量程度；談金額或時間時用。","significant":"顯著重要，具統計或影響意義；談變化時用。","large":"單純體積或數量大；一般描述大小時用。"}},"arbitrary":{"m":"未經依據、憑個人意思武斷決定。","s":{"random":"隨機、無規律，未必武斷；談隨機抽樣時用。","unreasoned":"沒有理由支持的；批評決策缺乏論證時用。"}},"owing to":{"m":"正式書面表原因，因某事導致結果。","s":{"due to":"同表由於，口語書面皆可；說明延誤原因時用。","because of":"最口語通用的因為；日常說明原因時用。"}},"in danger of":{"m":"面臨某種不良後果的危險，後接動名詞。","s":{"at risk of":"有風險，程度較中性；談健康或財務風險時用。","threatened by":"受外在威脅，後接威脅來源；談物種或安全時用。"}},"in search of":{"m":"正式表正在尋找人選或物品。","s":{"looking for":"最口語的尋找；日常找東西、找人時用。","seeking":"尋求機會或人選，較正式；徵才公告常用。"}},"desk":{"m":"辦公桌，也引申指某部門櫃檯。","s":{"workstation":"含電腦設備的個人工作站；談座位配置時用。","table":"桌子的通稱，不限辦公；餐桌、會議桌時用。"}},"drawer":{"m":"桌櫃中可拉出的抽屜，用於收納。","s":{"compartment":"分隔的格層或艙格；談收納分格時用。","storage drawer":"強調收納用途的抽屜；家具商品描述時用。"}},"supply":{"m":"供應的用品物資，常與 office 連用。","s":{"provisions":"糧食與必需品供應；談遠行或救災物資時用。","materials":"材料物資總稱；談生產原料時用。"}},"firewall":{"m":"阻擋未授權存取的網路安全屏障。","s":{"security barrier":"安全屏障的泛稱，含實體；談防護措施時用。","network protection":"網路防護的整體概念；談資安方案時用。"}},"mousepad":{"m":"墊在滑鼠下提升滑動與感應的墊子。","s":{"mouse mat":"同義，英式較常用；商品標示時可互換。"}},"username":{"m":"登入系統用的使用者名稱，與密碼成對。","s":{"user ID":"使用者代號，可為編號；談帳號識別碼時用。","login name":"登入時輸入的名稱；表單欄位標示時用。"}},"projector":{"m":"把影像投射到牆面或布幕的投影機。","s":{"projection device":"投影裝置的泛稱，較正式；設備清單時用。"}},"bonus":{"m":"薪資外依績效或節慶發放的獎金。","s":{"incentive pay":"激勵性薪酬，綁績效目標；談獎酬制度時用。","extra payment":"額外給付的泛稱；談補發款項時用。"}},"career":{"m":"長期職涯發展歷程，不只是一份工作。","s":{"profession":"需專業訓練的職業；談醫師、律師等行業時用。","working life":"整個工作生涯期間；回顧職場歲月時用。"}},"recruit":{"m":"主動尋找並吸納人才加入組織。","s":{"hire":"正式雇用、簽約任用；談錄取到職時用。","enlist":"招募入伍或加入團體；談徵召志工時用。"}},"assignment":{"m":"被指派交付的任務或作業，有期限。","s":{"task":"單項工作任務，範圍較小；日常待辦事項時用。","project":"較大型、有目標的專案；談跨部門計畫時用。"}},"employer":{"m":"雇用員工並負擔薪資義務的一方。","s":{"company":"公司組織本身；談任職單位時用。","boss":"直屬上司或老闆，較口語；談主管關係時用。"}},"overtime":{"m":"超出正常工時的加班時數或加班費。","s":{"extra hours":"額外工時的直白說法；談多做幾小時時用。","additional work":"額外工作量，不限工時；談追加任務時用。"}},"advancement":{"m":"職位晉升或事業發展的機會與進展。","s":{"promotion":"升職或促銷推廣；談人事升遷時用。","progress":"進展、進步的過程；談專案推進時用。"}},"professional":{"m":"展現專業態度，或指專業人士本身。","s":{"expert":"具專長的專家，程度更高；談權威意見時用。","qualified":"具備資格條件；談應徵資格符合時用。"}},"responsibility":{"m":"應承擔的職責與後果，常搭 take。","s":{"duty":"職務上應盡的義務；談崗位職責時用。","accountability":"責任歸屬與被問責；談治理與考核時用。"}},"capital":{"m":"投入營運或擴張的資本資金。","s":{"funds":"資金的通稱，用途不限；談可用款項時用。","investment money":"專供投資的資金；談投資額度時用。"}},"accumulate":{"m":"逐漸累積增加，如利息、灰塵或經驗。","s":{"build up":"逐漸累積形成，較口語；談壓力或庫存時用。","pile up":"堆積成堆，帶積壓感；談待辦文件時用。"}},"expense":{"m":"支出費用項目，如差旅、租金開銷。","s":{"cost":"成本或代價，含生產成本；談價格構成時用。","expenditure":"支出總額，較正式會計用語；談預算執行時用。"}},"payroll":{"m":"薪資發放作業，也指員工薪資總額。","s":{"salary payment":"薪資給付本身；談入帳金額時用。","wage processing":"薪資計算處理流程；談人資作業時用。"}},"bookkeeping":{"m":"日常記帳簿記，記錄每筆收支。","s":{"accounting records":"會計紀錄文件；談帳冊保存時用。","record-keeping":"紀錄保存的泛稱；談資料建檔時用。"}},"outstanding":{"m":"尚未結清的款項或餘額，非傑出義。","s":{"unpaid":"未付款的狀態；談帳單未繳時用。","overdue":"已逾期未付或未交；談催繳與遲交時用。"}},"lease":{"m":"租賃合約，載明租期與租金條件。","s":{"rental agreement":"租賃協議的直白說法；短期租屋租車時用。","tenancy contract":"租戶租約，偏英式房產；談承租關係時用。"}},"lobby":{"m":"飯店或大樓入口的接待大廳。","s":{"entrance hall":"入口門廳，偏建築空間；談玄關大廳時用。","reception area":"接待區，含櫃檯功能；談訪客等候區時用。"}},"floor plan":{"m":"顯示房間配置與動線的平面圖。","s":{"layout":"格局配置本身；談空間安排時用。","blueprint":"建築施工藍圖，技術性強；談工程圖面時用。"}},"utilities":{"m":"水電瓦斯等公用事業費用，常用複數。","s":{"utility bills":"水電費帳單本身；談繳費單據時用。","public services":"公共服務的泛稱，範圍更廣；談市政服務時用。"}},"ventilation":{"m":"室內空氣流通與換氣，廚房尤其重要。","s":{"airflow":"空氣流動本身；談風道與散熱時用。","air circulation":"空氣循環流動；談空調循環時用。"}},"train":{"m":"鐵路列車，依時刻表載客或載貨。","s":{"rail service":"鐵路運輸服務；談班次與路線營運時用。","railway train":"鐵路列車的全稱；需與訓練義區分時用。"}},"cancel":{"m":"取消預訂或活動，使其不再進行。","s":{"call off":"取消活動，較口語；臨時取消會議時用。","revoke":"正式撤銷許可或權利；談吊銷執照時用。"}},"ticket":{"m":"入場或搭乘憑證，查驗後保留。","s":{"pass":"通行證或定期票；談月票、入場證時用。","fare ticket":"車票，強調付費乘車；談票價憑證時用。"}},"passenger":{"m":"搭乘交通工具的乘客，不含駕駛。","s":{"traveler":"旅客的泛稱，不限搭乘中；談旅行者時用。","rider":"搭乘者，常用於公車捷運；談運量統計時用。"}},"excursion":{"m":"當日往返的短程遊覽，常含導覽。","s":{"tour":"有行程的遊覽或巡迴；談導覽團時用。","outing":"短程出遊，較休閒隨性；談公司郊遊時用。","trip":"旅行通稱，長短不限；泛談出門行程時用。"}},"catalog":{"m":"列明產品與價格的目錄冊或線上目錄。","s":{"catalogue":"英式拼法，同義；英式文件中使用。","directory":"名錄，列人或機構資訊；談電話簿、廠商名錄時用。","list":"清單的通稱，最泛用；一般列舉項目時用。"}},"promote":{"m":"推廣產品或活動，也指晉升職位。","s":{"advertise":"以廣告宣傳；談投放廣告時用。","market":"以行銷手法銷售推廣；談市場策略時用。","push":"大力推銷，較口語強勢；談主推商品時用。"}},"billboard":{"m":"路邊或車站旁的大型廣告看板。","s":{"signboard":"招牌看板的通稱；談店面招牌時用。","advertising board":"廣告牌的直白說法；談戶外廣告版面時用。"}},"influence":{"m":"影響想法或決定，可作動詞或名詞。","s":{"affect":"動詞表產生影響，較直接；談影響結果時用。","impact":"衝擊影響，程度較強；談重大效應時用。","sway":"左右搖擺式說服；談改變立場時用。"}},"seasonal":{"m":"隨季節變化的需求、商品或工作。","s":{"periodic":"週期性發生，不限季節；談定期檢測時用。"}},"differentiate":{"m":"使品牌或產品與對手形成區隔。","s":{"distinguish":"辨別區分兩者差異；談分辨真偽時用。","set apart":"使與眾不同、脫穎而出；談特色優勢時用。"}},"sponsorship":{"m":"企業贊助活動換取曝光的合作。","s":{"backing":"支持後盾，含資金或背書；談獲得力挺時用。","funding":"資金挹注本身；談經費來源時用。"}},"design":{"m":"產品或版面的設計構思與成品。","s":{"plan":"計畫或平面圖，範圍較廣；談規劃方案時用。","layout":"版面或空間配置；談排版格局時用。","structure":"結構架構；談組織或建築構造時用。"}},"assembly":{"m":"把零件組裝成成品的裝配過程。","s":{"production":"生產製造的整體；談產量產能時用。","construction":"建造組構，偏營建；談建築施工時用。"}},"efficiency":{"m":"以較少投入達成產出的效率。","s":{"productivity":"生產力，單位時間產出；談員工產能時用。","effectiveness":"達成目標的效能；談措施是否有效時用。"}},"procedure":{"m":"既定的操作程序步驟，須依序遵循。","s":{"process":"流程過程的通稱；談整體運作流程時用。","protocol":"正式規程或禮儀規範；談安全規程時用。","steps":"具體步驟列舉；談操作順序時用。"}},"threshold":{"m":"觸發判定或行動的門檻臨界值。","s":{"limit":"上限極限；談額度或速限時用。","cutoff":"截止或判定臨界點；談錄取分數線時用。","boundary":"界線範圍；談區域或職責邊界時用。"}},"innovation":{"m":"帶來新價值的創新做法或產品。","s":{"novelty":"新穎事物，帶新奇感；談新奇商品時用。","invention":"發明出全新事物；談專利發明時用。","breakthrough":"重大突破進展；談技術瓶頸攻克時用。"}},"import":{"m":"從國外進口商品或原料。","s":{"bring in":"引進、帶入，範圍較廣；談引進人才制度時用。","ship in":"以運輸方式運入；談貨物運抵時用。"}},"component":{"m":"組成產品的零件部件，較 part 正式。","s":{"part":"零件通稱，最常用；談維修換件時用。","element":"組成要素，含抽象成分；談成功要素時用。"}},"package":{"m":"寄送的包裹，也指整套方案組合。","s":{"parcel":"包裹，英式常用；談郵寄包裹時用。","pack":"包裝包或一包；談小包裝商品時用。"}},"manufacture":{"m":"工廠量產製造，較 make 正式。","s":{"produce":"生產產出，範圍較廣；談農產或內容產出時用。","make":"製造的通稱，最口語泛用；日常製作時用。"}},"assembly line":{"m":"工人分工依序組裝的流水產線。","s":{"production line":"生產線通稱，含非組裝製程；談產線運作時用。"}},"access":{"m":"存取檔案或進入系統的權限與途徑。","s":{"entry":"進入權或入口；談門禁進出時用。","use":"使用本身，未強調權限；談實際操作時用。"}},"program":{"m":"培訓計畫或電腦程式，依語境判讀。","s":{"software":"軟體程式總稱；談安裝應用軟體時用。","scheme":"計畫方案，英式常用；談政府方案時用。"}},"configure":{"m":"依需求設定設備或系統參數。","s":{"set up":"架設設定完成，較口語；談新機安裝時用。","adjust":"調整既有設定；談微調參數時用。"}},"application":{"m":"求職申請或應用程式，依語境判讀。","s":{"app":"手機應用程式的簡稱；談行動應用時用。","request form":"申請表格本身；談填表送件時用。"}},"issue":{"m":"待處理的問題事項，較 problem 正式。","s":{"problem":"問題通稱，帶困難負面感；談故障難題時用。","concern":"疑慮或關切事項；談客戶顧慮時用。"}},"apologize":{"m":"為過失或延誤正式道歉，搭 for 與 to。","s":{"say sorry":"口語說抱歉；日常小事致歉時用。","express regret":"表達遺憾歉意，較正式書面；公告致歉時用。"}},"request":{"m":"正式請求或申請，如休假申請。","s":{"application":"正式申請程序或表格；談申辦案件時用。","demand":"強硬要求，語氣較重；談提出條件時用。"}},"enforce":{"m":"強制執行法規或規定，使人遵守。","s":{"implement":"實施推行政策計畫；談新制上路時用。","apply":"適用或運用規定；談條款適用範圍時用。"}},"evidence":{"m":"支持主張的證據，不可數名詞。","s":{"proof":"證明事實的證據，較具定論性；談確鑿證明時用。","testimony":"證人證詞；談法庭作證時用。"}},"allegation":{"m":"未經證實的指控主張，常被否認。","s":{"claim":"主張或索賠，範圍較廣；談宣稱或理賠時用。","accusation":"明確指控某人犯錯；談公開指責時用。"}},"negligence":{"m":"應注意而未注意的疏忽過失，涉法律責任。","s":{"carelessness":"粗心大意，較日常；談做事不仔細時用。","oversight":"一時疏漏遺漏；談漏看細節時用。"}},"embezzlement":{"m":"侵占挪用託管公款的犯罪行為。","s":{"misappropriation":"挪用侵占的正式說法；談資金挪用時用。","fraud":"詐欺，範圍更廣含欺騙；談詐騙行為時用。"}},"deadlock":{"m":"雙方互不退讓、談判完全卡住的僵局。","s":{"impasse":"無路可走的僵局，較正式；談協商破局時用。","stalemate":"僵持局面，源自棋局；談勢均力敵對峙時用。"}},"rebuttal":{"m":"針對對方主張提出的反駁回應。","s":{"counterargument":"反駁的論點本身；談辯論論述時用。","response":"回應的通稱，不限反駁；談一般答覆時用。"}},"stipulation":{"m":"合約中明訂的規定條款條件。","s":{"requirement":"要求規定，範圍較廣；談資格條件時用。","condition":"條件條款；談前提或合約條件時用。"}},"council":{"m":"市議會或委員會，負責議決事務。","s":{"committee":"專責委員會，任務較專一；談專案小組時用。","board":"理事會或董事會；談公司治理時用。"}},"environment":{"m":"自然環境或周遭工作環境。","s":{"surroundings":"周遭環境景物；談居住周邊時用。","nature":"大自然本身；談生態保育時用。"}},"diner":{"m":"在餐廳用餐的客人，也指小餐館。","s":{"customer":"顧客通稱，不限用餐；談消費客人時用。","guest":"受邀客人或住客；談宴客與飯店客人時用。"}},"appetizer":{"m":"主菜前上桌的開胃前菜。","s":{"starter":"前菜，英式菜單常用；點餐時與 appetizer 互換。","hors d'oeuvre":"精緻開胃小點，常在宴會傳遞；談派對小食時用。"}},"portion":{"m":"單人一份的份量大小。","s":{"serving":"一份餐點的量；談營養標示份數時用。","share":"分得的份額；談分攤比例時用。"}},"sleep":{"m":"睡眠狀態或睡眠時數。","s":{"rest":"休息，含小憩放鬆；談休養恢復時用。","slumber":"沉睡，較文學用語；描述安睡時用。"}},"pharmacy":{"m":"販售藥品並提供藥師諮詢的藥局。","s":{"drugstore":"藥妝店，兼賣日用品；美式日常購物時用。","chemist":"藥局，英式說法；英式語境指藥房時用。"}},"carpet":{"m":"鋪滿地面的地毯，紅毯迎賓最常見。","s":{"rug":"小塊地毯，未鋪滿全室；談客廳地毯時用。","mat":"墊子，較小較薄；談門墊、瑜珈墊時用。"}},"dismantle":{"m":"把展台或設備拆卸分解以便撤場。","s":{"take apart":"拆開分解，較口語；談拆機器檢修時用。","remove":"移除拿走，未必拆解；談搬離物品時用。"}},"pavilion":{"m":"博覽會的主題展館或國家館。","s":{"exhibition hall":"展覽館舍通稱；談展場建築時用。","hall":"大廳或展館，範圍最廣；談場館空間時用。"}},"bargain":{"m":"價格划算的特價品或好交易。","s":{"deal":"交易或優惠方案；談談成條件時用。","discount item":"特價商品本身；談折扣品項時用。"}},"assortment":{"m":"種類多樣的商品組合，強調齊全。","s":{"variety":"多樣性本身；談種類豐富時用。","selection":"精選的品項組合；談店家選品時用。"}},"cash":{"m":"指實體紙鈔硬幣，付款時與刷卡、轉帳相對。","s":{"currency":"指某國貨幣制度或幣別，如外幣兌換，不特指手邊現金。","funds":"指可動用資金總額，偏帳面與預算，不限實體鈔票。","money":"金錢總稱，涵蓋存款與電子支付，範圍最廣。"}},"fan":{"m":"吹風降溫的風扇，會議室、住家常用。","s":{"ventilator":"強調換氣通風的設備，多用於建築或醫療。","blower":"強力送風的工業風機，風量大，非日常涼風扇。"}},"leak":{"m":"液體或氣體從縫隙漏出，也可指資料外洩。","s":{"drip":"一滴滴慢慢滴落，量小且節奏明顯。","spill":"液體潑灑溢出，量較大且多為意外傾倒。"}},"plug":{"m":"插入插座的插頭，也可指塞住孔洞的塞子。","s":{"connector":"泛指連接線材或零件的接頭，不限電源。","stopper":"專指塞住瓶口或排水孔的塞子，與電無關。"}},"tag":{"m":"附在商品或衣物上的小標籤，標示資訊。","s":{"label":"範圍較廣，瓶罐、檔案上的標示都可稱。","price tag":"專指標示售價的牌子，也可比喻價格本身。","sticker":"帶黏膠可貼上的貼紙標籤，撕貼方便。"}},"allocate":{"m":"把預算、人力等資源撥給特定用途或單位。","s":{"assign":"指派人或任務給某人，強調責任歸屬。","distribute":"把物品或資源分發給多人，強調散布。","allot":"按份額分配時間或金額，較正式、量已定。"}},"attempt":{"m":"正式地嘗試做難事，成敗未定。","s":{"try":"日常最常用，語氣輕鬆，嘗試或試吃試用皆可。","endeavor":"努力不懈地嘗試，書面正式，強調付出。","seek":"設法取得或達成，後接目標，少指單次嘗試。"}},"behalf":{"m":"固定片語 on behalf of，代表某人或組織行事。","s":{"representing":"代表身分出席或發言，動詞形式較靈活。","in place of":"代替缺席者做事，強調頂替而非代言。"}},"buyer":{"m":"買家，商務上常指負責採購談價的人。","s":{"purchaser":"正式書面用語，指實際付款購買者。","customer":"向店家買東西的顧客，偏零售消費情境。","procurement officer":"職稱專指公司採購專員，負責採購流程。"}},"comply":{"m":"遵守法規或規定，固定搭配 comply with。","s":{"obey":"服從命令或權威，帶上下關係，語氣較強。","follow":"遵循指示或步驟，日常通用，約束力較弱。","adhere to":"嚴格堅持原則或規範，書面正式。"}},"cursor":{"m":"螢幕上隨滑鼠或鍵盤移動的游標。","s":{"pointer":"多指箭頭形滑鼠指標，也可指指示棒。","indicator":"泛指指示標記或指標，不限螢幕游標。"}},"differ":{"m":"彼此不同，意見、價格、做法皆可。","s":{"vary":"隨情況而變化或各有不同，強調變動範圍。","diverge":"原本相近後逐漸分歧，路線或意見皆可。","disagree":"專指意見不一致或不同意某說法。"}},"exit":{"m":"建築物或場所的出口，緊急疏散時看標示。","s":{"way out":"口語說法，指離開的通道或出路。","doorway":"門口本身的空間，不一定通往戶外。","departure point":"出發或離開的地點，偏交通行程用語。"}},"former":{"m":"前任的，指曾任某職或先前提到的那個。","s":{"previous":"緊接在現在之前的那次或那個，強調順序。","past":"過去的，時間已逝，不專指職位前任。"}},"insist":{"m":"堅持要求或主張，不肯退讓，insist on。","s":{"demand":"強硬要求對方給予，語氣命令、帶權利感。","require":"規定上需要或要求，偏客觀條件。","maintain":"堅持主張某說法為真，偏辯論表態。"}},"lineup":{"m":"活動演出陣容或出場名單，音樂節、球隊常用。","s":{"roster":"正式名冊，如員工、球員名單，不限演出。","program":"節目流程表，含時間順序，不只是名單。","list of performers":"直白說法，單列演出者姓名，無陣容感。"}},"mental":{"m":"心理與精神層面，如 mental health 心理健康。","s":{"psychological":"心理學角度的，較學術，偏研究與治療。","emotional":"情緒感受方面的，如情緒支持。","intellectual":"智力與思維方面的，如智力挑戰。"}},"online":{"m":"在網路上進行或連線狀態，查詢、購物皆可。","s":{"on the internet":"強調在網際網路上，說法較完整口語。","web-based":"以網站為平台運作的系統或服務。","digital":"數位化的，範圍更廣，不一定連網。"}},"size":{"m":"衣服鞋子的尺碼或物品大小。","s":{"dimension":"長寬高等具體尺寸數據，技術規格常用。","measurement":"量測得到的數值或量測行為本身。","scale":"規模大小，如公司或計畫的規模。"}},"void":{"m":"合約或票券失效無效，null and void。","s":{"invalid":"不具效力或不符合規定，證件、輸入皆可。","null":"法律上自始無效，常與 void 連用。","cancel":"動詞，指主動取消或使作廢的動作。"}},"additional":{"m":"在原有之外額外增加的，正式書面常用。","s":{"extra":"日常口語的額外，如多一份、多收費。","further":"進一步的資訊或行動，強調後續追加。","supplementary":"補充性的，補足原有不足的部分。"}},"anticipate":{"m":"預期將發生並事先準備，帶因應意味。","s":{"expect":"認為會發生，日常通用，期待或預料皆可。","foresee":"預見未來發展，偏長遠判斷。","predict":"依數據或跡象預測結果，如天氣、銷量。"}},"communicate":{"m":"雙向溝通或傳達訊息給他人。","s":{"convey":"把想法、感受傳達出去，偏單向傳遞。","inform":"告知對方某事實，單向通知。","discuss":"雙方討論議題，交換意見。"}},"courtesy":{"m":"禮貌周到的態度，服務業對客常用。","s":{"politeness":"一般禮貌行為，不冒犯他人。","manners":"禮儀舉止，如餐桌禮儀、待人方式。","kindness":"出於善意的親切，不限禮節形式。"}},"desktop":{"m":"電腦桌面畫面，也指桌上型電腦。","s":{"desktop computer":"完整說法，專指桌上型主機設備。","workstation":"高性能工作站電腦，專業繪圖運算用。","screen":"螢幕畫面本身，不專指桌面圖示區。"}},"district":{"m":"有邊界的行政區或特定功能區。","s":{"area":"泛指一片地區，邊界模糊，日常最常用。","zone":"依用途劃分的區域，如禁區、工業區。","neighborhood":"住家周邊社區街區，帶生活感。"}},"embassy":{"m":"駐外大使館，處理外交與公民協助。","s":{"diplomatic mission":"外交使團總稱，含大使館與代表處。","consulate":"領事館，辦簽證、護照等領務，層級較低。"}},"expand":{"m":"擴大規模、業務或範圍，主動成長。","s":{"grow":"自然成長變大，植物、營收、公司皆可。","extend":"延長期限或延伸範圍，如延長合約。","broaden":"拓寬視野、客群或產品線，強調廣度。"}},"flooring":{"m":"地板材料總稱，裝修時選材施工。","s":{"floor material":"直白說法，指地板所用材質。","floorboards":"木地板的板條本身，偏木質材料。"}},"guidance":{"m":"指引協助，幫人做決定或完成步驟。","s":{"advice":"給人的建議意見，可採納可不採納。","direction":"指導方向或指示，也指方位。","instructions":"具體操作步驟說明，照做即可。"}},"homepage":{"m":"網站首頁，訪客進入後看到的主頁面。","s":{"home page":"同義分寫，意思完全相同。","main page":"主頁面，泛指主要頁面，不限網站入口。","landing page":"廣告或連結導向的專屬頁，目的在轉換。"}},"janitor":{"m":"負責大樓清潔與基本維護的管理員。","s":{"custodian":"美式較正式說法，也指保管人。","caretaker":"英式常用，也指照顧者或看管人。"}},"malware":{"m":"惡意軟體總稱，病毒、勒索軟體皆屬之。","s":{"malicious software":"完整展開說法，意思相同較正式。","malicious code":"惡意程式碼，強調程式本身而非軟體。"}},"pamphlet":{"m":"薄薄的小冊子，說明行程或產品資訊。","s":{"brochure":"較精美宣傳冊，旅遊、產品推廣常用。","leaflet":"單張或摺頁傳單，篇幅更小。"}},"postpone":{"m":"把活動延到之後舉行，改期。","s":{"delay":"使延遲發生，可能只是晚一點，未必改期。","put off":"口語延後，常帶拖延不想做的意味。","defer":"正式延期，如延後付款或入學。"}},"restock":{"m":"補齊貨架或庫存，零售業打烊後作業。","s":{"replenish":"補充耗損的物資，較正式，範圍廣。","refill":"重新填滿容器，如續杯、補墨水。"}},"takeout":{"m":"外帶餐點，美式說法，訂餐帶走吃。","s":{"takeaway":"英式說法，意思相同，地區差異。","to-go meal":"強調帶走吃的餐，口語點餐常用。"}},"voyage":{"m":"長途航行，尤指海上遠航。","s":{"journey":"泛指長途旅程，陸海空皆可。","sea trip":"直白指海上旅行，休閒感較重。"}},"apron":{"m":"下廚或工作時繫在身前的圍裙。","s":{"smock":"罩衫式工作服，覆蓋上身，防髒範圍更大。"}},"bylaw":{"m":"地方或組織的附則內規，具約束力。","s":{"regulation":"政府或機構的規章，範圍較廣。","ordinance":"地方政府頒布的法規條例，正式。"}},"eventually":{"m":"經過一段時間後終於發生，帶等待感。","s":{"finally":"終於，也可指最後一點，列舉收尾用。","in the end":"到頭來、最終結果，強調結局。"}},"inevitable":{"m":"不可避免、注定發生，如延誤、變化。","s":{"unavoidable":"無法避開，意思相近，較直白。","certain to happen":"直白說法，肯定會發生。"}},"port":{"m":"港口城市或港區，船隻停靠裝卸貨。","s":{"harbor":"可避風停船的水域，強調天然港灣。","dock":"碼頭泊位，船靠岸裝卸的具體位置。"}},"thorough":{"m":"徹底詳盡，不遺漏，稽核檢查常用。","s":{"comprehensive":"涵蓋全面，範圍完整無缺。","meticulous":"做事一絲不苟，強調人的細心態度。","detailed":"內容詳細，有許多細節。"}},"meticulous":{"m":"做事嚴謹細緻，連小處都不放過。","s":{"careful":"小心謹慎，日常通用，程度較輕。","precise":"精確無誤，強調數字或表達準確。","thorough":"徹底全面，強調不遺漏而非細心態度。"}},"prior to":{"m":"在……之前，正式通知與合約常用。","s":{"before":"日常最常用，時間先後皆可。","ahead of":"早於預定時間，帶提前完成的意味。"}},"in exchange for":{"m":"以某物交換另一物，互惠交易。","s":{"in return for":"作為回報，帶感謝或回饋意味。","as payment for":"作為付款代價，偏金錢或勞務抵償。"}},"in the event of":{"m":"萬一發生某事，公告預告應變方式。","s":{"in case of":"同義，緊急指示牌常用，如火災時。","if there is":"口語條件說法，後接名詞，較不正式。"}},"file":{"m":"電腦檔案或紙本卷宗，存取搜尋用。","s":{"document":"文件內容本身，偏文字資料。","record":"紀錄檔案，保存備查的資料。"}},"folder":{"m":"裝紙本文件的資料夾，或電腦資料夾。","s":{"binder":"活頁夾，打孔裝訂，可增減頁面。","file":"英式可指資料夾，也指其中檔案，易混淆。"}},"attachment":{"m":"電子郵件附件，隨信附加的檔案。","s":{"attached file":"直白說法，指已附加的檔案。","enclosure":"紙本信函的附件，正式書信常用。"}},"furniture":{"m":"家具總稱，不可數，桌椅櫃皆屬之。","s":{"furnishings":"家具與陳設裝飾，含窗簾地毯等。","office equipment":"辦公設備，如影印機，非家具。"}},"notebook":{"m":"紙本筆記本，也可指筆記型電腦。","s":{"notepad":"便條本，隨手記短訊息，頁面較小。","journal":"日誌或學術期刊，記錄較正式長期。"}},"wireless":{"m":"無線傳輸，如無線網路、無線耳機。","s":{"Wi-Fi":"專指無線網路技術名稱，範圍較窄。","cordless":"無電線的裝置，如無線電話、吸塵器。"}},"receptionist":{"m":"櫃台接待員，登記訪客、接電話。","s":{"front-desk staff":"櫃台人員總稱，不限單一職位。","greeter":"門口迎賓人員，負責招呼引導。"}},"hire":{"m":"正式雇用員工，簽約聘用。","s":{"employ":"雇用狀態或運用手段，較正式廣義。","recruit":"招募人才的過程，尋找與篩選。"}},"contract":{"m":"具法律效力的合約，雙方簽署。","s":{"agreement":"協議總稱，可口頭可書面，約束較鬆。","deal":"交易約定，口語，談成的生意。"}},"remote":{"m":"遠端工作或偏遠的，靠網路連線。","s":{"off-site":"不在公司現場的，異地舉行或工作。","virtual":"線上的虛擬形式，如線上會議。"}},"candidate":{"m":"求職或競選的候選人，已進入甄選。","s":{"applicant":"提出申請的人，尚未進入甄選名單。","contender":"有力競爭者，強調爭奪勝負。"}},"evaluate":{"m":"依標準評估價值或成效，做判斷。","s":{"assess":"評估狀況或風險，估量程度。","appraise":"鑑定價值，如房產、績效考核。"}},"personnel":{"m":"公司全體人員或人事部門，正式用語。","s":{"staff":"員工總稱，日常最常用。","employees":"受雇員工個人集合，強調雇傭關係。"}},"attendance":{"m":"出席紀錄或到場人數，考勤管理用。","s":{"presence":"人在場的狀態，不限紀錄。","turnout":"活動實際出席人數，強調參與熱度。"}},"promotion":{"m":"升遷職位，也可指促銷推廣。","s":{"advancement":"職涯晉升進展，較抽象正式。","upgrade":"升級設備或服務，非人事升遷。"}},"audit":{"m":"稽核帳務或流程，查核是否合規。","s":{"inspection":"現場檢查視察，如衛生、安全檢查。","review":"審查檢視，範圍廣，程度較輕。"}},"charge":{"m":"額外收取的費用，如停車費、服務費。","s":{"fee":"為服務支付的固定費用，如報名費。","cost":"成本或花費總額，買方角度支出。"}},"balance":{"m":"帳戶或卡片剩餘金額，查詢餘額。","s":{"remaining amount":"直白說法，剩下的金額。","account balance":"專指銀行帳戶餘額，說法完整。"}},"finance":{"m":"財務領域，含投資、融資與管理。","s":{"financial management":"財務管理實務，偏企業經營。","funding":"資金籌措與來源，如專案經費。"}},"revenue":{"m":"營收總額，未扣成本，非利潤。","s":{"sales income":"銷售帶來的收入，來源明確。","turnover":"營業額，英式常用，也指人員流動率。"}},"commission":{"m":"按成交抽取的佣金，業務獎金。","s":{"sales commission":"專指銷售佣金，說法完整。","fee":"一般服務費，不一定按比例抽成。"}},"quarterly":{"m":"每季一次的報表或會議，依季進行。","s":{"every three months":"直白說法，每三個月一次。","three-monthly":"英式形容詞，每季的。"}},"patio":{"m":"住宅旁地面露台，戶外用餐休憩。","s":{"terrace":"露台或陽台，可在屋頂或樓層外。","courtyard":"建築圍合的庭院，四周有牆。"}},"rooftop":{"m":"屋頂平台，可活動用餐的空間。","s":{"roof terrace":"屋頂露台，強調休憩功能。","top of building":"直白指樓頂，不限可活動平台。"}},"landlord":{"m":"出租房屋的房東，負責修繕。","s":{"property owner":"房產所有人，不一定出租。","lessor":"合約用語，出租方，法律正式。"}},"construction":{"m":"營建施工工程，蓋樓修路皆屬之。","s":{"building work":"建築工程，英式日常說法。","development":"開發建設，也指發展進展，範圍廣。"}},"board":{"m":"登機、登船、上火車，正式廣播用語。","s":{"get on":"口語上車，公車火車皆可。","embark":"正式登船登機，也指著手開始計畫。"}},"trip":{"m":"一趟出差或旅行，含往返行程。","s":{"journey":"長途旅程，強調路途過程。","business travel":"商務出差總稱，非單趟行程。"}},"carrier":{"m":"承運商，航空或貨運業者皆可。","s":{"airline":"專指航空公司，經營航線。","transport provider":"運輸服務業者總稱，範圍廣。"}},"travel":{"m":"旅行移動，動詞後接 to 加地點。","s":{"go on a trip":"出門旅行一趟，口語完整說法。","journey":"長途跋涉，文學或正式語感。"}},"passport":{"m":"出國護照，證明國籍與身分。","s":{"travel document":"旅行證件總稱，含簽證等。","identification":"身分證明文件，駕照身分證皆可。"}},"brand":{"m":"品牌形象與名稱，消費者認知的標誌。","s":{"label":"品牌標籤或旗下品牌，偏產品線。","trademark":"註冊商標，法律保護的標誌。"}},"consumer":{"m":"最終消費者，買來自己使用的人。","s":{"buyer":"實際購買者，商務採購也適用。","shopper":"正在購物的人，偏零售現場。","user":"使用者，用產品或服務，不一定購買。"}},"rebate":{"m":"購後申請返還的部分金額，折扣返現。","s":{"refund":"退貨或取消後退回全額或部分款項。","cashback":"消費回饋現金，刷卡或平台活動常見。","discount":"結帳當下直接折價，不需事後申請。"}},"competitor":{"m":"同市場競爭對手，爭客群與市占。","s":{"rival":"旗鼓相當的對手，競爭感強烈。","contender":"爭奪獎項或地位的競爭者。"}},"loyalty":{"m":"顧客或員工的忠誠度，長期支持。","s":{"devotion":"投入奉獻的忠誠，情感濃厚。","faithfulness":"忠實不二，婚姻或承諾情境常用。"}},"segment":{"m":"市場區隔或一段部分，依特徵分群。","s":{"section":"整體中的一個部分或章節。","group":"群體總稱，未必經區隔劃分。","divide":"動詞，指把整體劃分開來。"}},"endorsement":{"m":"名人代言背書，公開推薦產品。","s":{"backing":"背後支持援助，不一定公開代言。","approval":"認可批准，官方或上級同意。","testimonial":"使用者見證推薦文，親身經驗分享。"}},"testimonial":{"m":"顧客見證推薦，置於官網建立信任。","s":{"endorsement":"名人或權威背書，影響力較大。","review":"評價評論，可正可負，平台常見。","recommendation":"推薦建議，個人或文件皆可。"}},"detect":{"m":"偵測發現異常或變化，儀器感測。","s":{"sense":"感應察覺，靠感官或直覺。","identify":"辨識確認身分或問題所在。","spot":"一眼發現，視覺察覺，口語。"}},"attribute":{"m":"事物固有特性，如耐用、輕量。","s":{"quality":"特質品質，也指品質好壞。","characteristic":"區別於他者的典型特徵。","feature":"突出特點，常作產品賣點。"}},"efficient":{"m":"有效率，少資源達成目標，不浪費。","s":{"productive":"產出高，單位時間成果多。","effective":"有效果，達成預期目的，不論成本。","streamlined":"流程精簡順暢，去除冗餘步驟。"}},"prototype":{"m":"可運作的原型樣機，測試驗證用。","s":{"model":"模型或型號，不一定能運作。","sample":"樣品試用品，供試用或檢驗。","mock-up":"外觀模型，展示設計，不具功能。"}},"version":{"m":"軟體或文件的版本，更新迭代。","s":{"edition":"書籍刊物的版次，如修訂版。","release":"正式發布的版本，強調推出時點。","variant":"變體版本，同一產品的不同型式。"}},"invention":{"m":"發明新事物，解決問題的創作。","s":{"creation":"創作作品總稱，藝術設計皆可。","device":"具體裝置器具，發明的實體成果。","innovation":"創新做法或技術，強調新穎改進。"}},"machine":{"m":"機器設備，執行特定工作的裝置。","s":{"device":"小型裝置器具，電子產品常用。","equipment":"設備總稱，不可數，含工具器械。","apparatus":"器械儀器，科學或醫療正式用語。"}},"container":{"m":"貨櫃或容器，裝載運輸物品。","s":{"vessel":"容器或船隻，正式，裝液體常用。","shipping container":"專指海運貨櫃，說法完整。"}},"shipment":{"m":"整批託運貨物，運送中的貨。","s":{"consignment":"託運貨物，商業正式用語。","delivery":"運送交付行為或送達的包裹。"}},"operation":{"m":"營運作業，日常運作或手術皆可。","s":{"running":"經營運作狀態，如公司營運。","procedure":"作業程序步驟，依序執行。"}},"supply chain":{"m":"供應鏈，從原料到交付的整體鏈。","s":{"distribution chain":"配送鏈，偏成品分銷到通路。"}},"backup":{"m":"資料備份或備用支援，防遺失。","s":{"copy":"副本複本，不一定為備援目的。","reserve":"備用儲備，人力物資皆可。"}},"sensor":{"m":"感測器，偵測溫度、動作等變化。","s":{"detector":"偵測器，專測煙霧、金屬等特定物。","monitor":"監測器或螢幕，持續觀察顯示。"}},"download":{"m":"從網路下載檔案到裝置。","s":{"save":"儲存檔案，不限從網路取得。","retrieve":"取回資料，系統查詢取得。"}},"driver":{"m":"驅動程式，或駕駛人，依情境判斷。","s":{"software driver":"完整說法，專指驅動程式。","motorist":"駕駛汽車的人，交通新聞常用。"}},"assist":{"m":"正式協助他人完成任務，服務用語。","s":{"help":"日常幫助，最通用口語。","aid":"援助救助，災難或財務支援常用。"}},"apology":{"m":"道歉聲明或歉意表達，書面正式。","s":{"regret":"遺憾歉意，感受本身，非道歉行為。","excuse":"藉口或致歉說明，常帶推託意味。"}},"service":{"m":"服務品質或客服，餐飲旅宿常用。","s":{"assistance":"協助幫忙，具體幫人做事。","support":"支援服務，技術或售後協助。"}},"license":{"m":"執照或授權許可，營業駕駛皆需。","s":{"permit":"許可證，特定活動的准許文件。","authorization":"授權行為或授權書，正式。"}},"lawsuit":{"m":"民事訴訟，向法院提告求償。","s":{"legal action":"法律行動總稱，含訴訟與警告。","case":"案件總稱，法院審理的個案。"}},"arbitration":{"m":"仲裁，由第三方裁決爭議，取代訴訟。","s":{"mediation":"調解，第三方協助協商，無裁決權。","dispute resolution":"爭議解決總稱，含仲裁調解。"}},"nondisclosure":{"m":"保密不揭露，簽保密協議保護資料。","s":{"confidentiality":"保密性原則，資料不得外洩。","secrecy":"保密隱瞞，帶秘密不公開意味。"}},"injunction":{"m":"法院禁制令，命令停止某行為。","s":{"court order":"法院命令總稱，不限禁止行為。","restraining order":"限制令，禁止接近特定人。"}},"facilitator":{"m":"會議引導者，協助討論聚焦進行。","s":{"moderator":"主持人，掌控發言與秩序。","coordinator":"協調者，統籌人事物安排。"}},"stalemate":{"m":"談判僵持，雙方互不退讓無進展。","s":{"deadlock":"僵局，完全卡住無法前進。","impasse":"僵局困境，書面正式，尋求突破。"}},"clarification":{"m":"澄清說明，釐清疑問或誤解。","s":{"explanation":"一般說明解釋，範圍廣。","elaboration":"進一步詳細闡述，補充細節。"}},"citizen":{"m":"公民，享有投票等政治權利。","s":{"resident":"居民，住在該地，不一定有國籍。","national":"國民，法律上屬該國籍者。"}},"environmental":{"m":"環境相關的，環保標準與影響。","s":{"ecological":"生態系統方面的，科學角度。","green":"環保的，口語行銷常用，如綠色產品。"}},"menu":{"m":"餐廳菜單，或電腦功能選單。","s":{"food list":"直白說法，餐點清單。","bill of fare":"傳統正式菜單說法，較少用。"}},"auditorium":{"m":"禮堂演講廳，頒獎典禮場地。","s":{"hall":"大廳禮堂總稱，範圍廣。","theater":"劇場戲院，專為表演放映設計。"}},"restaurant":{"m":"餐廳，供應餐點內用服務。","s":{"eatery":"餐館小吃店，口語輕鬆說法。","dining place":"用餐處總稱，直白泛稱。"}},"clinic":{"m":"診所，門診看病，規模較醫院小。","s":{"medical center":"醫療中心，規模大科別多。","health center":"健康中心，預防保健與基本醫療。"}},"symptom":{"m":"疾病症狀，身體出現的異常表現。","s":{"sign":"徵兆跡象，醫師觀察到的客觀表現。","indication":"跡象顯示，泛指暗示某狀況。"}},"event":{"m":"活動盛事，慈善、展覽皆可。","s":{"activity":"活動行為，日常參與的項目。","occasion":"特殊場合時機，如慶祝場合。"}},"exhibit":{"m":"在展覽展出產品或作品。","s":{"display":"陳列展示，櫥窗貨架皆可。","showcase":"隆重展示亮點，強調宣傳效果。"}},"teardown":{"m":"展覽撤場，拆卸攤位設備。","s":{"dismantling":"拆卸分解，機械建築皆可。","removal":"移除搬走，範圍廣，不限拆卸。"}},"basket":{"m":"購物籃或籃子，提著裝物品。","s":{"shopping basket":"完整說法，專指購物籃。","container":"容器總稱，不限籃子形狀。"}},"boutique":{"m":"精品小店，販售特色手工商品。","s":{"specialty shop":"專門店，專賣單一類別商品。","small store":"小商店總稱，未必精品定位。"}},"account":{"m":"銀行或平台帳戶，消費前先查餘額。","s":{"bank account":"專指銀行帳戶，金融情境使用。","profile":"帳號個人資料頁，社群平台常見。"}},"adapter":{"m":"讓不同規格線材或插頭相接的轉接器。","s":{"connector":"連接器泛稱，不一定轉換規格。","converter":"轉換器，強調電壓或訊號的轉換。"}},"adequate":{"m":"數量或條件剛好足夠應付需求。","s":{"enough":"最口語的足夠，可放名詞前或形容詞後。","satisfactory":"達到可接受標準，帶品質評價意味。","sufficient":"足夠的正式說法，常接for或to不定詞。"}},"airport":{"m":"機場整體，國際航班須提前抵達報到。","s":{"air terminal":"航廈建築本身，旅客進出的大樓。","airfield":"飛行場地，偏跑道等設施區域。"}},"apparent":{"m":"情況逐漸變得明顯，讓人能察覺或推斷。","s":{"clear":"強調清楚易懂，也可用於說明或證據明確。","evident":"有證據顯示而顯而易見，較正式書面。","obvious":"明顯到不需推斷，語氣比apparent更直接強烈。"}},"appropriate":{"m":"合乎場合與身分的適當，如穿著得體。","s":{"fitting":"與情境相稱，常見於讚美或紀念場合。","proper":"符合禮儀規範，帶正確得體的意味。","suitable":"適合某用途或對象，強調契合程度。"}},"assert":{"m":"堅定主張某立場，如品質重於速度。","s":{"claim":"聲稱某事為真，未必有證據支持。","state firmly":"堅定陳述的片語，強調語氣堅決。"}},"attitude":{"m":"對人或事的心態與態度，如積極面對顧客。","s":{"approach":"處理事情的方式與態度，偏實際做法。","mindset":"根深的思維模式，影響判斷與行為方式。","outlook":"對未來或整體局勢的看法，偏長期觀點。"}},"authority":{"m":"有權決定或核准的權限，如經理核假。","s":{"permission":"獲得的許可，強調被允許做某事。","power":"權力泛稱，影響力層面也適用。"}},"available":{"m":"有空房可訂，或人有空可聯繫。","s":{"accessible":"可取得或可進入，強調無障礙。","vacant":"空置未被占用，房間職缺都適用。"}},"bail":{"m":"法官定的保釋金，繳納後暫時獲釋。","s":{"bond":"保釋保證金，法律文件正式用語。","release money":"保釋款的直白說法，較少正式使用。"}},"banquet":{"m":"正式宴會，慶祝公司週年等場合。","s":{"feast":"盛宴大餐，強調食物豐盛。","formal dinner":"正式晚宴的直白說法，意思相近。"}},"because of":{"m":"後接名詞說明原因，如因颱風提早關門。","s":{"due to":"較正式，常用於公告說明延誤原因。","owing to":"書面正式用語，日常口語較少用。"}},"benchmark":{"m":"訂定的基準標竿，用來比較績效。","s":{"reference point":"參照點，比較時的依據位置。","standard":"標準規範，須達到基本要求。","yardstick":"衡量標準的比喻說法，較生動。"}},"bookshelf":{"m":"放書與手冊的書架，常靠牆擺設。","s":{"bookcase":"帶櫃體的書櫃，體積通常較大。","shelf":"單層架板泛稱，不限放書用途。"}},"breach":{"m":"違反合約或義務，法律商務文件常見。","s":{"failure to comply":"未遵守要求的中性說法，語氣較不帶指控。","infringement":"侵害權利，如專利或版權侵權時使用。","violation":"泛指違反規定或法律，不限合約關係。"}},"breakthrough":{"m":"重大突破進展，如電池技術新發現。","s":{"advance":"進展進步，程度不如breakthrough重大。","discovery":"發現新事物，科學探索常見。","innovation":"創新成果，強調新方法或產品。"}},"browse":{"m":"隨意瀏覽商品，店員請顧客先逛逛。","s":{"look around":"四處看看的片語，日常口語常用。","window-shop":"只看櫥窗不買，強調逛而不購。"}},"browser":{"m":"網頁瀏覽器，開公司系統前先更新。","s":{"web browser":"網頁瀏覽器的完整說法，意思相同。"}},"business card":{"m":"商務場合交換的名片，印有聯絡資訊。","s":{"calling card":"較舊式的名片說法，現代較少用。","name card":"名片的另一說法，亞洲英語常見。"}},"calculate":{"m":"精確計算總額，須把運費等費用算入。","s":{"compute":"用電腦或公式計算，較技術正式。","figure out":"想辦法算出或搞懂，口語常用。"}},"capable":{"m":"有能力做到某事，常接of加動名詞。","s":{"able":"單純能夠做，常用be able to，較口語。","competent":"能勝任職務，強調專業表現達到標準。","qualified":"具備資格或證照，未必證明實際能力。"}},"catering":{"m":"餐飲外燴服務，送餐到活動現場。","s":{"banquet service":"宴會餐飲服務，正式場合為主。","food service":"餐飲服務泛稱，含食堂經營。"}},"certification":{"m":"取得安全或專業認證，證明符合標準。","s":{"accreditation":"機構資格認證，教育醫療常見。","approval":"核准許可，範圍比認證廣泛。","license":"執照許可證，營業駕駛都適用。"}},"check-in":{"m":"航班報到或飯店入住登記手續。","s":{"boarding check":"登機前的查驗，範圍較窄。","registration":"登記報到泛稱，活動會議也適用。"}},"circumstance":{"m":"某件事發生的情況條件，如任何情況下。","s":{"condition":"狀況或條件，也指健康狀態。","situation":"當下處境泛稱，日常最常用。"}},"colleague":{"m":"同公司或同領域的同事，可互相代班。","s":{"coworker":"一起工作的人，強調同職場共事。","teammate":"同一團隊成員，運動與專案都適用。"}},"commute":{"m":"每天往返住家與工作地點的通勤。","s":{"daily journey":"每日行程泛稱，不限通勤上班。","travel to work":"去上班的直白說法，意思相同。"}},"compensation":{"m":"整體薪酬待遇，含薪資與健保福利。","s":{"pay package":"薪酬福利組合，招募談判常用說法。","reimbursement":"費用償還，如差旅費核銷退款。"}},"competent":{"m":"專業能力足以勝任工作，如合格技師。","s":{"capable":"泛指有能力做某事，不限專業職務。","qualified":"具備資格證照，強調門檻條件已符合。","skilled":"技術熟練，強調長期訓練的專長。"}},"concern":{"m":"令人擔憂或關切的事，如價格上漲。","s":{"anxiety":"持續的焦慮不安，程度比worry更強。","issue":"待處理的議題，不一定帶擔憂情緒。","worry":"個人情緒上的擔心，較口語日常。"}},"conveyor":{"m":"輸送帶設備，箱子沿帶移動運送。","s":{"conveyor belt":"輸送帶的完整說法，最常見用法。"}},"convince":{"m":"說服對方相信並採取行動，如進貨。","s":{"assure":"向對方保證使其安心放心。","persuade":"勸說對方做某事，強調行動改變。"}},"copy":{"m":"文件或檔案的副本，留存備查時最常用。","s":{"duplicate":"強調與原件完全相同的一份，常用於正式文件或紀錄。","printout":"專指印表機印出的紙本，來源是電子檔。","replica":"指仿製的實物複製品，較少用於紙本文件。"}},"coverage":{"m":"保險或保固涵蓋的保障範圍與期限。","s":{"insurance cover":"專指保險保障，英式用法較常見。","protection":"泛指保護保障，不限保險契約範圍。","reporting":"新聞報導的涵蓋，媒體情境才適用。"}},"crash":{"m":"系統當機崩潰，也可指撞車或崩盤。","s":{"break down":"故障停擺，機器車輛都適用。","freeze":"畫面凍結無回應，未必完全當機。"}},"credit":{"m":"信用紀錄良好，有助取得低利貸款。","s":{"creditworthiness":"信用狀況評估，銀行審核用語。","loan eligibility":"貸款資格，強調是否符合申貸條件。"}},"customer":{"m":"購買商品的顧客，零售服務業常用。","s":{"buyer":"買家，強調購買行為的一方。","client":"接受專業服務的客戶，如律師顧問。","patron":"常客或贊助者，帶忠誠支持意味。"}},"deadline":{"m":"必須完成或送件的最後期限。","s":{"due date":"到期日或截止日，帳單作業都適用。","time limit":"允許的時間上限，考試競賽常見。"}},"debate":{"m":"雙方就議題公開辯論，立場彼此對立。","s":{"argument":"可指爭論，也可指支持論點的理由。","deliberation":"審慎商議權衡，常見於委員會決策。","discussion":"一般討論，不必有對立立場或勝負。"}},"determine":{"m":"查明事實或決定結果，如調查顧客需求。","s":{"ascertain":"經查證後確定，正式書面用語。","decide":"做出選擇決定，強調決策而非查證。","identify":"辨認出對象或問題，強調指出身分。"}},"diverse":{"m":"種類或背景多元，如國際客戶組成多樣。","s":{"mixed":"混合了不同成分，有時帶參雜意味。","varied":"樣式多變，強調不單調重複。","wide-ranging":"涵蓋範圍廣，常用於主題或影響。"}},"doctor":{"m":"醫生，給予避免咖啡等健康建議。","s":{"medical practitioner":"執業醫生的完整稱呼，較正式。","physician":"醫師的正式說法，文件證照常見。"}},"dosage":{"m":"藥物每次或每日應服的劑量與頻率。","s":{"dose":"單一次服用的量，如一劑藥。","prescribed amount":"醫師處方指定的量，強調依醫囑服用。"}},"election":{"m":"選舉活動，投票率反映參與程度。","s":{"ballot":"選票或投票程序，正式用語。","vote":"投票行為本身，或票數結果。"}},"empathy":{"m":"設身處地理解他人感受，安撫顧客情緒。","s":{"compassion":"同情並想幫助，帶行動關懷意味。","sympathy":"為他人遭遇感到難過，不必感同身受。","understanding":"體諒理解，範圍較廣也指理解力。"}},"encryption":{"m":"加密保護傳輸中的付款等敏感資料。","s":{"data protection":"資料保護泛稱，含法規與措施。","encoding":"編碼轉換，不一定為了保密安全。"}},"engineer":{"m":"工程師，負責設計檢查橋梁等工程。","s":{"specialist":"專家泛稱，不限工程領域。","technician":"技術人員，偏實際操作維修。"}},"evict":{"m":"房東依法勒令房客遷出，須先通知。","s":{"expel":"驅逐出組織或場所，範圍比evict廣。","force out":"逼迫離開的片語，不限租賃關係。"}},"exclusive":{"m":"僅限特定對象專屬，如會員折扣。","s":{"limited":"數量或時間有限，強調稀缺。","private":"私人的不公開，強調隱私性質。","sole":"唯一的，強調沒有其他競爭者。"}},"exhibitor":{"m":"參展廠商，須繳攤位平面圖與用電需求。","s":{"participant":"參與者泛稱，不一定設攤展出。","vendor":"廠商賣方，採購情境更常見。"}},"expect":{"m":"預期某事將發生，或期待他人做到。","s":{"anticipate":"預先料到並做準備，較正式。","await":"等待某事到來，強調等候狀態。","foresee":"預見未來發展，偏長遠判斷。"}},"expertise":{"m":"某領域的專業知識與經驗，如物流專長。","s":{"know-how":"實作訣竅，強調做事的方法經驗。","specialist knowledge":"專家知識的直白說法，較正式。"}},"expo":{"m":"大型博覽會，發表太陽能板等新品。","s":{"exhibition":"展覽泛稱，藝術展也適用。","trade fair":"商展，業者交易洽談為主。"}},"factor":{"m":"影響結果的因素，如選供應商時考量價格。","s":{"consideration":"決策時納入考量的事項，偏主觀權衡。","element":"組成整體的一部分，不一定影響結果。","variable":"可變動的變數，常見於研究與數據分析。"}},"fare":{"m":"搭乘交通工具的票價，如機場巴士。","s":{"ticket price":"票價泛稱，演唱會門票也適用。","transport cost":"交通成本總稱，含油資停車等。"}},"fine":{"m":"因違規被處的罰款，如違停或逾期繳費。","s":{"charge":"泛指應付費用，不一定帶處罰性質，須看上下文。","penalty":"範圍較廣，含罰金與其他處罰，合約違約也常用。"}},"firmware":{"m":"設備內建韌體，更新可修復印表機錯誤。","s":{"embedded software":"嵌入式軟體泛稱，韌體是其中一類。"}},"flexibility":{"m":"時間或安排的彈性，方便遠距參與。","s":{"adaptability":"適應變化的能力，強調調整本事。","versatility":"多功能靈活，產品人才都適用。"}},"footwear":{"m":"鞋類總稱，不可數，賣場樓層指引常見。","s":{"footgear":"足部穿戴用品總稱，較少見的說法。","shoes":"具體的鞋子，可數，日常最常用。"}},"forecast":{"m":"對未來銷售或天氣的預測估計。","s":{"prediction":"預言式預測，不一定有數據依據。","projection":"依數據推估的預測，財務報告常見。"}},"formula":{"m":"產品配方或數學公式，如調整減糖。","s":{"composition":"成分組成，描述由什麼構成。","equation":"數學方程式，強調等式關係。","recipe":"食譜配方，烹飪情境最常用。"}},"fulfill":{"m":"履行訂單、承諾或要求，使其實現。","s":{"carry out":"執行計畫或指示，強調實際落實行動。","complete":"把事情做完，強調完成而非履行義務。","satisfy":"滿足需求或條件，對象常是人或標準。"}},"hallway":{"m":"建築物內的走廊，須保持暢通安全。","s":{"corridor":"較長的走廊，醫院飯店等大型建築常見。","passageway":"通道泛稱，戶外或狹窄通路也適用。"}},"highlighter":{"m":"螢光筆，用來標出文件重點條款。","s":{"highlight pen":"螢光筆的另一說法，意思相同。","marker pen":"記號筆泛稱，顏色未必螢光透明。"}},"hygiene":{"m":"個人或環境衛生習慣，預防疾病傳播。","s":{"cleanliness":"清潔狀態，強調乾淨程度本身。","sanitation":"公共環境衛生設施，如污水處理。"}},"in keeping with":{"m":"與風格或形象一致相符，如設計符合品牌。","s":{"consistent with":"與數據或說法一致，邏輯層面常用。","in line with":"符合政策或預期，商務文件常見。"}},"invent":{"m":"首次創造出新事物或方法，強調首創。","s":{"create":"泛指創造，藝術與內容創作都適用。","design":"規劃外觀或結構，未必是全新發明。","devise":"想出計畫或方法，偏智力設計構思。"}},"jurisdiction":{"m":"法院管轄權，審理特定地區案件。","s":{"authority":"管轄權力泛稱，不限司法法院。","control":"管轄控制範圍，說法較籠統。"}},"keynote":{"m":"論壇開場定調的主題演講，由重要講者發表。","s":{"keynote speech":"完整說法，與keynote同義更明確。","main address":"主要致詞，未必是定調整場的主題演講。"}},"legislation":{"m":"新立法法規，限制某種行為或用品。","s":{"law":"法律泛稱，單條法規也適用。","regulation":"行政法規細則，執行層面規定。"}},"leverage":{"m":"談判籌碼，競標越多買方越占優勢。","s":{"advantage":"優勢泛稱，不限談判情境。","bargaining power":"談判實力的直白說法，意思相近。"}},"load":{"m":"把貨物裝上車輛或容器，強調裝載動作。","s":{"fill":"強調裝到滿，重點在容量而非搬運裝載。","pack":"先把物品收整打包，不一定裝上運輸工具。","pile":"把物品一層層堆高，未必裝進容器或車輛。"}},"loft":{"m":"挑高開放的閣樓式空間，常改作工作室。","s":{"attic space":"屋頂下閣樓空間，未必可居住使用。","open-plan apartment":"開放式格局公寓，不一定挑高或閣樓。"}},"lounge":{"m":"機場或飯店供休息等候的舒適空間。","s":{"VIP room":"專供貴賓使用的房間，強調身分限制。","rest area":"休息區，公路休息站等戶外場所也適用。","waiting room":"一般等候室，醫院車站常見，較不舒適。"}},"maintenance":{"m":"定期維護保養，讓機器安全運轉。","s":{"servicing":"送修保養服務，車輛設備常見。","upkeep":"維持良好狀態的保養，房屋也適用。"}},"marinade":{"m":"浸泡食材入味的醃料，如蒜味醃汁。","s":{"seasoning mixture":"調味混合物泛稱，不一定是液態醃料。"}},"marketing":{"m":"行銷部門與活動，準備上市推廣素材。","s":{"advertising":"廣告投放，付費媒體宣傳為主。","promotion":"促銷推廣活動，行銷的一環。"}},"method":{"m":"做事的方法，強調系統化的途徑。","s":{"approach":"著手處理的角度與方式，較彈性廣泛。","procedure":"固定步驟的程序，強調依序執行。","technique":"具體技巧手法，常用於專業操作。"}},"monitor":{"m":"電腦螢幕，也可作動詞表示監控。","s":{"display":"顯示器或顯示功能，技術文件常見。","screen":"螢幕畫面本身，手機平板都適用。"}},"mortgage":{"m":"買房的房屋貸款，須長期分期償還。","s":{"home loan":"房屋貸款的直白說法，意思相同。","housing loan":"房貸的另一說法，政府方案常見。"}},"obligation":{"m":"必須履行的義務，如房客維護房屋。","s":{"duty":"職責義務，道德法律層面都適用。","responsibility":"責任泛稱，範圍比obligation廣。"}},"on behalf of":{"m":"代表部門或公司行事，而非個人名義。","s":{"for":"最簡潔的代表說法，意思較廣泛。","representing":"代表某方出席或發言，強調身分角色。"}},"oppose":{"m":"公開反對計畫或提案，直接接受詞。","s":{"be against":"口語化的反對說法，日常對話常用。","object to":"提出異議，後接名詞或動名詞，較正式。","resist":"抵抗壓力或改變，帶實際抗拒行動。"}},"outsourcing":{"m":"把包裝等工作外包，專注核心業務。","s":{"contracting out":"委外辦理，政府企業都適用。","subcontracting":"轉包給下包商，工程營造常見。"}},"panelist":{"m":"座談會中輪流發表看法的成員之一。","s":{"discussant":"參與討論者，學術會議中常見用語。","panel member":"座談成員的直白說法，與panelist同義。"}},"paperclip":{"m":"迴紋針，暫時夾住收據與表格。","s":{"clip":"夾子泛稱，含髮夾或影片片段等義。","fastener":"固定扣件泛稱，工業零件也適用。"}},"party":{"m":"合約當事方，各方收到簽署副本。","s":{"participant":"參與者泛稱，不限合約關係。","side":"合約或談判的一方，說法較口語。"}},"penalty":{"m":"逾期等違規的罰款處罰，按比例計算。","s":{"fine":"具體罰款金額，交通違規常見。","punishment":"處罰泛稱，含非金錢的懲戒。"}},"platform":{"m":"車站月台，在指定月台等車搭乘。","s":{"stage":"舞台或平台，表演與數位平台都適用。","track":"軌道或月台編號，北美車站常見。"}},"position":{"m":"公司中的職位空缺，應徵時常用。","s":{"job":"工作泛稱，含職務內容與生計意味。","role":"扮演的角色職責，強調功能定位。"}},"preliminary":{"m":"初步階段的，之後還可能修訂，如初版報告。","s":{"initial":"最初的，強調時間順序上的第一。","preparatory":"為正式活動做準備的，強調預備性質。"}},"preorder":{"m":"商品上市前先下單預購，發售時優先取得。","s":{"advance order":"名詞指預購訂單本身，強調提前下單。","reserve in advance":"預先保留名額或商品，不限新品上市。"}},"process":{"m":"工作流程，如簡化核准減少延誤。","s":{"procedure":"固定程序步驟，強調照規定走。","system":"制度系統整體，範圍最廣。","workflow":"工作流程的流動順序，軟體工具常見。"}},"rack":{"m":"掛衣物或陳列商品的架子，也指伺服器機架。","s":{"display stand":"專為展示商品設計的陳列架，賣場最常見。","shelf":"有水平層板可放物品，不專指吊掛式架子。","stand":"泛稱支架或立架，形狀與用途比rack更廣。"}},"receivable":{"m":"應收帳款，開票後期限內須收回。","s":{"accounts receivable":"會計科目應收帳款的完整名稱。","amount due":"應付或應收的到期金額，視立場而定。"}},"reference":{"m":"求職時提供的推薦人，供雇主查證。","s":{"recommendation":"推薦函或推薦意見，文件形式常見。","referral":"轉介介紹，如客戶轉介或醫療轉診。"}},"refreshment":{"m":"休息時間供應的茶點與飲品。","s":{"beverage":"飲品泛稱，菜單上常見用語。","snack":"小吃點心，日常隨手吃的零食。"}},"refund":{"m":"退還已付款項，如十四天內全額退。","s":{"reimbursement":"償還墊付費用，如差旅核銷。","repayment":"償還借款，債務清償情境常用。"}},"rent":{"m":"每月租金，須確認含哪些水電費用。","s":{"lease payment":"依租約支付的款項，較正式。","rental fee":"租賃費用，租車租設備也適用。"}},"research":{"m":"市場或學術研究，顯示需求趨勢。","s":{"analysis":"分析數據，強調拆解解讀。","investigation":"調查事件真相，帶查案意味。","study":"研究報告或研讀，範圍較小具體。"}},"resign":{"m":"主動辭去職位，常因接受新工作邀約。","s":{"quit":"口語的辭職或放棄，範圍較廣。","step down":"卸任高層職位，強調交出權力位置。"}},"retail":{"m":"賣給一般消費者的零售，與批發相對。","s":{"direct sale":"直接銷售，不經中間商的販售方式。"}},"review":{"m":"消費後留下的評論，也可指檢視文件。","s":{"assessment":"系統性評估，較正式客觀。","feedback":"意見回饋泛稱，不一定公開發表。"}},"sales":{"m":"銷售業績或銷售部門，如線上銷售成長。","s":{"revenue":"營收金額，財務報表正式用語。","turnover":"營業額，英式英語常見說法。"}},"savings":{"m":"省下的金額或存下的儲蓄，如成本節省。","s":{"cost savings":"專指成本節省，方案效益評估常用。","reserves":"儲備金，企業或政府留存的資金。"}},"shift":{"m":"輪班的班別時段，如夜班有額外津貼。","s":{"rotation":"輪替制度本身，強調輪流安排。","work period":"工作時段泛稱，不強調輪班制度。"}},"showcase":{"m":"在展位展示最新產品，吸引參觀者。","s":{"display":"陳列展示泛稱，櫥窗陳列也適用。","exhibit":"展出展品，博物館展覽常見。","highlight":"突顯重點，不一定實體展示。"}},"spicy":{"m":"食物帶辣味，點餐時可要求降低辣度。","s":{"hot":"也可指溫度高，表辣時程度通常更強。","peppery":"帶胡椒辛香的辣，風味描述更具體。","seasoned":"調味豐富，不一定辣，可能只是鹹香。"}},"spreadsheet":{"m":"試算表，用來整理數字與計算，如更新業績。","s":{"table":"表格泛稱，文件中的表格也適用。","worksheet":"試算表中的單一工作表頁籤。"}},"stance":{"m":"對議題的堅定立場，如維護資料隱私。","s":{"attitude":"態度心態，較個人主觀感受。","position":"立場觀點，政策聲明中常見。"}},"subscription":{"m":"定期付費訂閱服務，含每月配送。","s":{"enrollment":"登記參加，課程活動報名常見。","membership":"會員資格，強調身分與權益。"}},"supplier":{"m":"供應貨物的供應商，提前通知延誤。","s":{"provider":"服務提供者，如網路電信業者。","vendor":"賣方廠商，採購合約中常見。"}},"system":{"m":"訂位或作業系統，當機影響使用者。","s":{"network":"網路系統，強調互相連接的架構。","platform":"平台，強調提供服務的基礎環境。"}},"tax":{"m":"政府依法課徵的稅，所得與消費都可能涉及。","s":{"charge":"泛指收費，不限政府課稅，範圍最廣。","duty":"常指進出口關稅，或特定商品的稅捐。","levy":"較正式的課徵用語，也可指徵收的稅費本身。"}},"tenant":{"m":"承租房屋的房客，向房東通報問題。","s":{"lessee":"租約中的承租方，法律文件用語。","renter":"承租人泛稱，租車租屋都適用。"}},"thanks to":{"m":"多虧某人或事物帶來正面結果，帶感謝。","s":{"due to":"中性說明原因，不帶感謝語氣。","with the help of":"藉助他人協助，強調有人幫忙。"}},"therapy":{"m":"治療或復健療程，如術後物理治療。","s":{"rehabilitation":"復健，專指恢復功能的訓練過程。","treatment":"治療泛稱，含藥物手術等各種方式。"}},"treatment":{"m":"醫療治療，及早治療助更快復原。","s":{"care":"醫療照護，強調照顧過程本身。","therapy":"療法療程，物理心理治療常見。"}},"trust":{"m":"相信對方可靠，合作關係的基礎。","s":{"confidence":"對能力或結果有信心，偏自我把握。","faith":"深層信念與信任，宗教或價值層面常見。"}},"visitor":{"m":"參觀者或訪客，離場前填寫問卷。","s":{"attendee":"與會出席者，會議活動情境。","guest":"受邀訪客，飯店宴會場合常用。"}},"vote":{"m":"在選舉或會議中投票表態贊成或反對。","s":{"ballot":"名詞指選票或投票程序本身。","cast a ballot":"正式說法，強調投下選票的動作。","elect":"投票選出某人擔任職位，強調結果。"}},"warranty":{"m":"產品保固，期限內免費維修零件。","s":{"coverage":"保障範圍，強調涵蓋哪些項目。","guarantee":"保證承諾泛稱，口頭保證也適用。"}},"webinar":{"m":"線上舉辦的研討會，介紹產品或分享知識。","s":{"online seminar":"線上研討會的直白說法，意思相同。","virtual workshop":"線上工作坊，強調實作互動參與。"}},"cost":{"m":"指做一事或取得物品所需付出的總成本。","s":{"expense":"偏實際花掉的支出，常用於報帳與預算項目。","price":"賣方標示的售價，不含買方其他花費。","outlay":"較正式，指一筆投入性開銷，尤指初期支出。"}},"focus":{"m":"把注意力或資源集中在單一目標上。","s":{"concentrate on":"更強調全神貫注，少談策略取捨。","emphasize":"是向他人強調重要性，不必親自專注執行。","prioritize":"先排先後順序，重點在取捨而非專注本身。"}},"loan":{"m":"向銀行等借入、須連本帶利償還的款項。","s":{"advance":"預先支付的款項，未必是正式借貸。","credit":"泛指信用額度或賒借能力，不一定已借款。","mortgage":"專指以房產抵押的長期房貸。"}},"RSVP":{"m":"邀請函用語，請受邀者回覆是否出席。","s":{"respond":"泛指回應任何訊息，不限出席與否。","reply":"口語回覆，較不正式，也不限邀請。","confirm attendance":"只確認會到場，未涵蓋婉拒的回覆。"}},"tip":{"m":"服務後額外給服務人員的小費。","s":{"gratuity":"正式用語，帳單或合約上常見。","extra payment":"泛指任何額外付款，未必是給服務者。"}},"approach":{"m":"處理問題的整體方式，也可指逐步接近。","s":{"method":"較具體、步驟明確的方法。","strategy":"著眼長遠目標的整體策略，層次更高。","technique":"執行時用的技巧，範圍最小。"}},"average":{"m":"數值平均，也可形容程度平常、不突出。","s":{"mean":"統計上的算術平均值，較學術。","typical":"具代表性的典型樣貌，非數值平均。","ordinary":"平凡普通，帶一點不特別的意味。"}},"brick":{"m":"燒製的磚塊，或泛指磚造材質。","s":{"building block":"泛指建築用砌塊，也可比喻基本組成。"}},"carbon":{"m":"化學元素碳，環保語境常代指碳排放。","s":{"carbon emissions":"專指排出的二氧化碳等溫室氣體。"}},"consider":{"m":"決定前仔細思量，也可表認為。","s":{"think about":"日常口語的想一想，較隨意。","review":"重新檢視資料或方案，帶審查意味。","weigh":"在利弊選項間權衡比較。"}},"decline":{"m":"數量或程度逐漸下滑，也可婉拒邀請。","s":{"decrease":"中性減少，可及物使之減少。","drop":"下降較突然或幅度明顯。","fall":"泛指下跌，常用於價格與溫度。"}},"effort":{"m":"為達成目標付出的心力與嘗試。","s":{"attempt":"一次嘗試的行動，未必費力。","exertion":"身體或精神的費力程度，較正式。","work":"泛指工作勞動，不專指努力程度。"}},"faucet":{"m":"美式說法，控制水流的水龍頭。","s":{"tap":"英式常用，也可指啤酒龍頭。","spigot":"多指戶外或桶身上的小龍頭。"}},"garage":{"m":"停放車輛的封閉車庫，也可指修車廠。","s":{"carport":"只有頂棚、無門牆的停車棚。","parking space":"單一停車格，不指建築物。"}},"invite":{"m":"正式或禮貌地請人參加活動。","s":{"ask":"口語邀請，如邀人吃飯，較隨意。","welcome":"歡迎到來，著重接待態度非邀請動作。"}},"manual":{"m":"說明手冊；作形容詞指手動操作。","s":{"handbook":"隨身查閱的精簡手冊。","guidebook":"旅遊或主題指南，非設備說明。","hands-on":"親自動手實作的經驗或操作。"}},"mobile":{"m":"可移動的，尤指行動裝置與通訊。","s":{"portable":"輕便可攜帶，不必連網。","cell phone":"專指手機這支裝置。","movable":"位置可搬動，如家具，非行動通訊。"}},"outage":{"m":"電力或服務暫時中斷的期間。","s":{"blackout":"大範圍停電，程度較嚴重。","interruption":"泛指任何中斷，不限電力。","service disruption":"服務受擾，程度可輕可重。"}},"usher":{"m":"劇院或婚禮中引領賓客入座的人。","s":{"attendant":"泛指服務人員，職務較廣。","guide":"帶路解說的導覽人員。","escort":"陪同護送者，強調隨行陪伴。"}},"voter":{"m":"有投票權並參與選舉的人。","s":{"elector":"正式法律用語，尤指選舉人團成員。","constituent":"選區居民，強調與民代的關係。"}},"adjourn":{"m":"會議暫停，延至另一時間再續。","s":{"postpone":"把尚未開始的事延後舉行。","suspend":"暫停進行中的議程或權利。","recess":"短暫休息休會，稍後通常續開。"}},"auction":{"m":"競價拍賣，價高者得。","s":{"bidding sale":"強調競標過程的拍賣說法。","public sale":"公開出售，未必採競價方式。"}},"complex":{"m":"組成繁多而難懂；也可指綜合建築群。","s":{"complicated":"因糾結而難處理，帶負面感。","intricate":"細節精巧錯綜，帶讚嘆意味。","facility":"泛指設施場所，不強調多棟組合。"}},"decision":{"m":"權衡後做出的決定或裁定。","s":{"choice":"在選項中做的抉擇。","determination":"經查證後的判定，較正式。","resolution":"會議正式通過的決議。"}},"diabetes":{"m":"血糖調節異常的慢性疾病。","s":{"blood sugar disorder":"描述性說法，涵蓋各類血糖異常。"}},"domestic":{"m":"國內的，也可指家庭相關的。","s":{"local":"本地的，範圍比全國更小。","internal":"內部的，如內部事務，非國境概念。","household":"家戶日常的，如家用品。"}},"escalate":{"m":"把案件上呈更高層級處理。","s":{"raise":"泛指提出或提高，不必上呈。","refer upward":"明確轉交上級，較直白。","intensify":"情勢加劇，非處理層級上升。"}},"expose":{"m":"使暴露於外，也可揭露真相。","s":{"reveal":"揭露隱藏的資訊或真相。","uncover":"揭開遮蓋物或查出隱情。","subject to":"使遭受不利影響，語氣較負面。"}},"forklift":{"m":"倉庫搬運棧板的堆高機。","s":{"lift truck":"同義正式名稱，工業文件常見。","pallet truck":"低位搬運棧板車，不能高舉。"}},"handling":{"m":"處理事務或搬運貨物的方式。","s":{"processing":"依流程加工或處理申請。","management":"管理處置，層次較高。","transport":"運送移動，強調地點轉移。"}},"identify":{"m":"辨認身分或找出問題所在。","s":{"recognize":"認出曾見過的人事物。","pinpoint":"精確定位到某一點。","determine":"查明後確定結論。"}},"kitchen":{"m":"烹調食物的廚房空間。","s":{"cooking area":"開放式烹飪區，未必獨立成間。"}},"markdown":{"m":"零售價下調的幅度。","s":{"price reduction":"泛指降價，不專指零售標價調整。","discount":"折扣優惠，可在結帳時給予。"}},"patience":{"m":"等待或面對延誤時保持平靜。","s":{"tolerance":"容忍不適或異見的程度。","endurance":"長期承受辛苦的耐力。"}},"privacy":{"m":"個人不受打擾、資料不外洩的權利。","s":{"confidentiality":"資訊保密義務，偏組織規範。"}},"session":{"m":"一段有始有終的課程或會議場次。","s":{"meeting":"討論為主的會議。","workshop":"實作研習，參與度較高。"}},"try on":{"m":"穿上衣物確認尺寸是否合身。","s":{"try for size":"專指試尺寸，不談款式喜好。"}},"wedding":{"m":"結婚典禮與慶祝活動。","s":{"marriage ceremony":"正式儀式本身，不含宴會。"}},"attic":{"m":"屋頂下方的閣樓儲藏空間。","s":{"loft":"可住人的挑高閣樓或開放空間。","garret":"狹小簡陋的頂樓小房間。"}},"comprehensive":{"m":"涵蓋各方面、無遺漏的全面。","s":{"thorough":"做得徹底仔細，強調深度。","all-inclusive":"費用或內容全包，常用於旅遊。","complete":"完整齊全，不缺任何部分。"}},"extensive":{"m":"範圍廣、數量多的廣泛。","s":{"broad":"涵蓋面寬，如廣泛議題。","wide-ranging":"種類跨度大，如多元主題。","vast":"數量或面積龐大，語氣更強。"}},"medal":{"m":"頒給成就者的獎牌或勳章。","s":{"award":"泛指獎項，未必是實體獎牌。","decoration":"軍功勳章，較正式莊重。"}},"remarkable":{"m":"值得注意、表現非凡的。","s":{"notable":"值得一提，未必驚人。","outstanding":"傑出突出，評價最高。","impressive":"令人印象深刻，著重感受。"}},"undergo":{"m":"接受檢查、治療或經歷變化。","s":{"go through":"口語經歷過程，可褒可貶。","be subjected to":"被迫接受，帶不情願意味。"}},"in favor of":{"m":"表態支持某方案或人選。","s":{"in support of":"支持立場，語氣較正式。","for":"簡短表贊成，如投票選項。"}},"come up with":{"m":"想出新點子或解決方案。","s":{"think of":"想到某事，未必是新創。","devise":"精心設計出方法或裝置。","propose":"正式提出供討論採納。"}},"in line with":{"m":"與標準或趨勢相符合一致。","s":{"consistent with":"前後一致不矛盾。","according to":"依照某來源或規定。"}},"on the basis of":{"m":"以某依據作為決策基礎。","s":{"based on":"較簡潔常用，意思相同。","according to":"依某說法或規定，未必是決策依據。"}},"battery":{"m":"儲存電力供裝置使用的電池。","s":{"cell":"單一電池芯，組成電池組。","power pack":"可拆換的電池組或行動電源。"}},"office":{"m":"辦公場所，也可指職位或辦事處。","s":{"workplace":"泛指工作場所，含工廠等。","headquarters":"企業總部，決策中心。"}},"clipboard":{"m":"附夾子的寫字板，巡檢記錄用。","s":{"writing board":"泛指寫字板，未必有夾子。"}},"keyboard":{"m":"電腦或樂器的按鍵盤。","s":{"keypad":"小型數字鍵盤，如門鎖。","input device":"泛指輸入裝置，含滑鼠。"}},"password":{"m":"登入帳戶的密碼字串。","s":{"passcode":"多為數字密碼，如手機解鎖。","access code":"進入系統或場所的存取碼。"}},"courier":{"m":"專人快遞文件包裹的服務或人員。","s":{"messenger":"傳遞訊息物品的人，較傳統。","delivery service":"泛指配送服務，不限專人快遞。"}},"stationery":{"m":"紙筆信封等文具用品總稱。","s":{"writing supplies":"書寫用品，範圍較窄。","office supplies":"辦公用品，含非書寫類。"}},"staff":{"m":"組織全體員工的集合稱呼。","s":{"employees":"個別員工的複數說法。","workforce":"整體勞動力，偏統計概念。"}},"intern":{"m":"在組織實習學習的實習生。","s":{"trainee":"受訓中的新進人員。","apprentice":"跟師傅學手藝的學徒。"}},"retire":{"m":"到齡或年資屆滿後退出職場。","s":{"leave work":"泛指離職，不限退休。","step down":"卸下職位，仍可繼續工作。"}},"credential":{"m":"證明資格身分的文件或條件。","s":{"qualification":"具備的資格條件本身。","certificate":"具體頒發的證書文件。"}},"flexible":{"m":"可依情況調整的彈性。","s":{"adaptable":"能適應新環境的人或物。","adjustable":"可調節設定，如座椅高度。"}},"qualify":{"m":"達到門檻而符合資格。","s":{"be eligible":"有資格申請或領取，較正式。","meet requirements":"符合所列要求，未必取得資格。"}},"diversity":{"m":"成員背景種類多元的狀態。","s":{"variety":"種類繁多，泛用於物品。","inclusion":"讓多元者被接納參與的做法。"}},"supervisor":{"m":"直接督導部屬工作的主管。","s":{"manager":"管理部門的經理，職權較大。","superior":"泛指上司，強調位階。"}},"amount":{"m":"不可數的總量或金額。","s":{"sum":"加總後的總額，尤指金錢。","quantity":"數量多寡，可用於可數物。"}},"deposit":{"m":"預付訂金、押金或存入款項。","s":{"down payment":"購房購車的頭期款。","security deposit":"防損壞欠款的保證押金。"}},"deductible":{"m":"報稅可扣除；保險指自付額。","s":{"tax-deductible":"專指可抵稅的支出。","allowable":"規定允許的，未必涉稅。"}},"interest":{"m":"借貸產生的利息，也可指興趣。","s":{"interest rate":"計算利息的百分比利率。","borrowing cost":"借款總成本，含手續費。"}},"solvency":{"m":"長期償還債務的財務能力。","s":{"financial soundness":"整體財務健全程度。","ability to pay":"直白說法，泛指付款能力。"}},"depreciation":{"m":"資產價值逐年攤提的折舊。","s":{"value decline":"泛指價值下滑現象。","write-down":"帳面價值一次調降認列。"}},"transaction":{"m":"一筆買賣或帳務交易紀錄。","s":{"deal":"口語交易協議，著重談成。","payment record":"付款紀錄本身，非交易行為。"}},"balcony":{"m":"建築外牆延伸的陽台平台。","s":{"terrace":"較寬敞的露台，常在屋頂。","veranda":"沿屋身的有頂走廊式陽台。"}},"appraisal":{"m":"專業鑑定資產價值或表現。","s":{"valuation":"估算價值的過程或結果。","assessment":"泛指評估，含風險與能力。"}},"occupancy":{"m":"房間或空間被占用的比率。","s":{"occupancy rate":"明確的入住率百分比。","usage rate":"設備或空間使用率，較泛。"}},"parking lot":{"m":"美式說法，露天停車場。","s":{"car park":"英式說法，含室內停車場。","parking area":"泛指停車區域，規模不限。"}},"gate":{"m":"機場登機門，也泛指大門。","s":{"departure gate":"專指出發航班登機門。","boarding gate":"登機口，強調登機處。"}},"altitude":{"m":"距海平面或地面的高度。","s":{"height":"泛指任何高度或身高。","elevation":"地表海拔高度，地理用語。"}},"customs":{"m":"查驗進出境貨物行李的海關。","s":{"border inspection":"邊境查驗程序本身。","customs office":"海關辦公單位或場所。"}},"departure":{"m":"離開出發的時刻或行為。","s":{"leaving":"泛指離開，較口語。","takeoff time":"專指飛機起飛時間。"}},"subway":{"m":"美式地鐵，地下鐵路系統。","s":{"metro":"多國通用的地鐵稱呼。","underground":"英式地鐵說法，如倫敦。"}},"trend":{"m":"一段時間內的發展趨勢。","s":{"tendency":"個人或事物傾向。","direction":"走向方向，未必成趨勢。"}},"demand":{"m":"市場對商品服務的需求量。","s":{"need":"基本需要，未必有購買力。","requirement":"必須滿足的條件要求。"}},"sample":{"m":"代表整體的樣品或樣本。","s":{"specimen":"科學檢驗的標本樣本。","example":"舉例說明，未必是實物。"}},"demographic":{"m":"依年齡收入等劃分的人口族群。","s":{"age group":"只依年齡劃分的族群。","population group":"泛指人口群體，較籠統。"}},"outreach":{"m":"主動接觸社區推廣服務。","s":{"engagement":"與受眾互動參與，雙向性強。","community work":"社區服務工作，範圍較廣。"}},"strategy":{"m":"達成長遠目標的整體策略。","s":{"plan":"具體計畫步驟，層次較低。","approach":"處理方式，較籠統。","tactic":"短期具體戰術手段。"}},"merchandise":{"m":"待售商品的總稱，不可數。","s":{"goods":"貨品，貿易語境常用。","products":"產品，強調製造產出。","stock":"庫存存貨，強調持有量。"}},"fault":{"m":"設備缺陷故障，或過錯責任。","s":{"defect":"製造上的缺陷瑕疵。","malfunction":"運作失常的故障狀態。","flaw":"小瑕疵，未必影響功能。"}},"patent":{"m":"保護發明創作的專利權。","s":{"copyright":"保護著作表達的著作權。","trademark":"保護品牌標識的商標權。"}},"consensus":{"m":"群體普遍同意的共識。","s":{"agreement":"雙方達成的協議或同意。","accord":"正式一致，常用於條約。"}},"hypothesis":{"m":"待驗證的科學假設。","s":{"assumption":"未經證實先假定的前提。","theory":"經反覆驗證的理論體系。","supposition":"憑推測的想法，較不嚴謹。"}},"rework":{"m":"不合格品返工重做修正。","s":{"redo":"泛指重新做一次。","revise":"修訂文字或計畫內容。","remake":"重新製作，尤指翻拍作品。"}},"calibration":{"m":"校準儀器使測量準確。","s":{"adjustment":"泛指調整，不限精密校準。","tuning":"微調至最佳狀態，如音準。"}},"label":{"m":"標示資訊的標籤或標記。","s":{"tag":"吊牌或標記，較小片。","sticker":"黏貼式貼紙。","marking":"印刻的標示記號。"}},"produce":{"m":"生產製造，也可指農產品。","s":{"make":"泛指製作，口語常用。","manufacture":"工廠量產製造。","generate":"產生電力、收入等抽象物。"}},"deliver":{"m":"把物品送達收件人處。","s":{"ship":"出貨運送，強調寄出。","distribute":"分發配送至多處。"}},"transport":{"m":"運輸系統或運送行為。","s":{"transportation":"美式交通運輸總稱。","transit":"大眾運輸或過境運送。"}},"precaution":{"m":"事先防範風險的預防措施。","s":{"safety measure":"保障安全的做法。","safeguard":"防護機制，保護免受損害。"}},"data":{"m":"可分析處理的資料數據。","s":{"information":"整理後有意義的資訊。","figures":"具體數字統計。"}},"database":{"m":"結構化儲存查詢的資料庫。","s":{"data bank":"大型資料庫，較舊說法。","records system":"紀錄管理系統，範圍較廣。"}},"upload":{"m":"把檔案傳送到伺服器。","s":{"post":"發布內容到平台供人看。","submit online":"線上繳交表單文件。"}},"internet":{"m":"全球互連的網際網路。","s":{"web":"瀏覽器存取的全球資訊網。","online network":"泛指線上網路，較籠統。"}},"graphics card":{"m":"處理影像輸出的顯示卡。","s":{"video card":"同義說法，較口語。","GPU":"卡上的圖形處理晶片。"}},"repair":{"m":"修復損壞物品使其可用。","s":{"fix":"口語修理，也指解決問題。","mend":"修補衣物或裂縫等小損壞。"}},"complaint":{"m":"對服務品質的不滿投訴。","s":{"grievance":"正式申訴，尤指職場權益。","criticism":"批評意見，未必正式投訴。"}},"inconvenient":{"m":"造成不便、時機不合適的。","s":{"troublesome":"帶來麻煩困擾的。","awkward":"尷尬或操作不順手的。"}},"permit":{"m":"官方核發的許可證。","s":{"license":"執照，尤指營業駕駛資格。","authorization":"授權書或授權行為。"}},"plaintiff":{"m":"提起民事訴訟的原告。","s":{"claimant":"提出索賠或申請的人。","complainant":"申訴人，刑事或行政程序。"}},"confidential":{"m":"須保密、不得外洩的機密。","s":{"private":"私人性質，未必涉機密。","secret":"秘密的，程度可更強。"}},"protection":{"m":"保護免受傷害或損失。","s":{"safeguard":"具體防護措施或機制。","security":"安全保障狀態或保全。"}},"impasse":{"m":"談判無法進展的僵局。","s":{"deadlock":"雙方互不相讓的僵持。","stalemate":"勢均力敵、無人能勝的局面。"}},"mediator":{"m":"協助雙方協商的調解人。","s":{"arbitrator":"仲裁人，裁決具約束力。","go-between":"傳話中間人，無專業角色。"}},"concession":{"m":"談判中做出的讓步條件。","s":{"compromise":"雙方各退一步的妥協。","allowance":"給予的優惠或寬限條件。"}},"precondition":{"m":"事情進行前須先滿足的前提。","s":{"prerequisite":"先修或先備的必要條件。","requirement":"泛指要求，時序性較弱。"}},"emission":{"m":"排放出的氣體或物質。","s":{"discharge":"排放廢水廢氣的行為。","release":"釋出物，含意外外洩。"}},"pollution":{"m":"空氣水源等受污染狀態。","s":{"contamination":"有害物質混入污染。","smog":"煙霧混合的霧霾現象。"}},"cuisine":{"m":"某地區特色的菜系料理。","s":{"cooking":"烹飪行為或家常菜。","food":"泛指食物菜餚。"}},"beverage":{"m":"正式用語，指飲料。","s":{"drink":"日常口語飲料，也可指酒。","refreshment":"茶點飲品，活動場合用。"}},"diet":{"m":"日常飲食內容或節食計畫。","s":{"nutrition":"營養攝取與科學概念。","eating habits":"飲食習慣模式。"}},"health":{"m":"身心健康的整體狀態。","s":{"wellness":"主動追求的健康生活狀態。","fitness":"體能適能程度。"}},"vitamin":{"m":"維持生理機能的維生素。","s":{"nutrient":"泛指所有營養素。","supplement":"額外服用的補充品。"}},"layout":{"m":"空間或版面的配置布局。","s":{"floor plan":"建築平面圖配置。","arrangement":"泛指安排布置方式。"}},"fireworks":{"m":"節慶施放的煙火表演。","s":{"pyrotechnics":"煙火技術與表演的專業說法。"}},"wristband":{"m":"入場識別用的手環。","s":{"bracelet pass":"手環式通行證說法。","armband":"戴在上臂的臂章或袖標。"}},"cashier":{"m":"商店結帳收款的收銀員。","s":{"checkout clerk":"同義，強調結帳櫃檯人員。","teller":"銀行櫃員，處理存提款。"}},"deal":{"m":"商務談判談成的交易或協議，口語常用。","s":{"agreement":"泛指雙方同意的安排，未必涉及買賣金額。","transaction":"強調一筆買賣或資金往來的實際交易行為。","contract":"具法律效力的書面合約，條款較deal正式明確。"}},"fund":{"m":"為特定用途累積或撥備的一筆資金。","s":{"capital":"企業營運或投資投入的資本，強調本金來源。","reserves":"為應急或未來支出預留的儲備金，不輕易動用。","financing":"籌措資金的過程或借貸安排，偏融資方式。"}},"memo":{"m":"公司內部傳達政策或事項的簡短備忘錄。","s":{"memorandum":"memo全稱，較正式，常見於文件標題。","notice":"對外或公開張貼的通知，告知對象較廣。","note":"隨手寫的短便條，內容簡略、非正式。"}},"sale":{"m":"商品特價販售期間，也泛指銷售行為。","s":{"promotion":"促銷活動統稱，可含贈品廣告，不限降價。","clearance":"清倉出清庫存，特價幅度通常較大。","discount event":"明確以折扣為主打的活動說法，較描述性。"}},"achieve":{"m":"經努力達成目標、成果或水準。","s":{"accomplish":"完成具體任務或計畫，強調做完。","attain":"達到某程度、地位或年齡，較正式。","reach":"抵達數值或階段，如reach a target，較中性。"}},"aspect":{"m":"事物的某個方面或層面，需整體考量。","s":{"side":"事情的一面，常帶正反角度，如good side。","feature":"產品或事物突出的特點、功能。","dimension":"更抽象的面向或規模層次，常用於分析。"}},"award":{"m":"因表現優異獲頒的獎項或榮譽。","s":{"prize":"競賽贏得的獎品或獎金，強調勝出所得。","honor":"榮譽本身或尊崇，未必有實體獎品。","recognition":"獲肯定表彰，強調被看見與認可。"}},"brunch":{"m":"晚起時合併早餐與午餐的一餐。","s":{"late breakfast":"只是較晚吃的早餐，份量內容仍像早餐。","mid-morning meal":"上午中段用餐的描述說法，非固定餐名。"}},"caucus":{"m":"正式會議前小組私下商議對策的會議。","s":{"meeting":"泛指任何會議，規模目的不限。","discussion group":"以討論為主的小組，未必做決策。","committee session":"委員會正式開會，程序較caucus正式。"}},"consist":{"m":"由若干部分組成，固定用consist of。","s":{"comprise":"整體包含各部分，主詞通常是整體。","be made up of":"口語說法，意思同consist of。","include":"包括其中一部分，不表示列出全部組成。"}},"delete":{"m":"刪除檔案、文字或資料，使其消失。","s":{"remove":"移除人事物，範圍最廣，不限數位資料。","erase":"抹除痕跡或記憶，強調擦掉不留痕。","clear":"清除內容但保留容器，如clear the list。"}},"enable":{"m":"提供條件使某事能做到或發生。","s":{"allow":"允許做某事，偏不禁止或給予機會。","permit":"正式許可，常見於規定或證照情境。","make possible":"使原本做不到的事成為可能，較直白。"}},"ferry":{"m":"定點載客或車輛渡水往返的渡輪。","s":{"boat":"船的泛稱，大小用途不限。","shuttle boat":"兩地間來回接駁的小型渡船。"}},"haggle":{"m":"為價格反覆討價還價，帶拉鋸感。","s":{"bargain":"同樣議價，也可指談到划算交易。","negotiate":"正式談判協商，範圍含條款不只價格。"}},"judge":{"m":"競賽或評選中評分裁定的人。","s":{"evaluator":"評估表現或計畫的人，偏審查分析。","panelist":"評審團或座談成員之一，非單獨裁決。","adjudicator":"正式裁決爭議者，常見於比賽或申訴。"}},"margin":{"m":"利潤率，也指邊緣或容許差距。","s":{"profit margin":"明確指營收扣除成本後的利潤百分比。","edge":"邊緣，或些微競爭優勢，如competitive edge。","allowance":"預留的容許量，如時間或誤差寬限。"}},"mockup":{"m":"展示外觀或版面的模型，功能未必完整。","s":{"prototype":"可實際測試功能的初步原型，較接近成品。","model":"模型泛稱，可指縮小複製品或範例。","sample design":"設計樣稿，偏圖面呈現而非實體模型。"}},"prize":{"m":"競賽勝出贏得的獎品、獎金或獎項。","s":{"award":"因成就獲頒的獎，評選性質較強。","reward":"對行為的獎勵回報，未必來自競賽。","trophy":"實體獎盃，象徵榮譽的紀念物。"}},"valid":{"m":"證件、票券或理由目前有效可用。","s":{"effective":"產生實際效果，或法規生效，如effective date。","legitimate":"合法正當的，強調有正當依據。","current":"現行、最新的，強調尚未被取代。"}},"waive":{"m":"主動免除費用或放棄權利要求。","s":{"forgo":"放棄享有的東西或機會，較書面。","exempt":"使免除義務或稅費，常被動受惠。","drop":"取消收取或撤銷，口語較直接。"}},"advance":{"m":"事先、提前，也可指預付款或推進。","s":{"progress":"進展推進，強調向前發展的過程。","move forward":"繼續推進計畫，口語常用片語。","prepayment":"事先支付的款項，名詞用法專指預付。"}},"audience":{"m":"現場聆聽演講或觀看表演的聽眾群。","s":{"spectators":"觀看比賽或活動的觀眾，偏看。","listeners":"用聽的聽眾，如廣播或演講。","attendees":"出席活動的人，不限是否聆聽觀看。"}},"condition":{"m":"狀況狀態，或達成某事的條件。","s":{"state":"某時所處狀態，較概括抽象。","situation":"周遭情勢處境，範圍較condition大。","requirement":"必須滿足的要求，條件中較強制者。"}},"decrease":{"m":"數量或程度減少下降，較正式。","s":{"reduce":"使減少，常主動採取措施降低。","decline":"逐漸下降衰退，多指趨勢自行下滑。","drop":"突然或明顯下跌，幅度感較強。"}},"diagnose":{"m":"檢查後判定疾病或問題成因。","s":{"identify":"辨認出問題或身分，不限醫療診斷。","detect":"檢測發現異常存在，未必判定成因。","assess":"評估狀況嚴重程度，不直接下診斷。"}},"donation":{"m":"無償捐贈的金錢或物品，助公益。","s":{"contribution":"貢獻或捐獻，也可指意見與心力。","gift":"贈送的禮物，未必公益捐贈。","grant":"機構核發的補助金，有申請審核程序。"}},"espresso":{"m":"高壓萃取的小杯濃縮咖啡。","s":{"strong coffee":"泛指濃咖啡，不限萃取方式。","shot of espresso":"一份濃縮咖啡的量，點餐計量用。"}},"extend":{"m":"延長期限、延伸長度或擴大範圍。","s":{"prolong":"延長持續時間，常帶拖長意味。","lengthen":"使變長，期限或實物長度皆可。","expand":"擴大規模、範圍或業務，非延長時間。"}},"forward":{"m":"將信件或文件轉寄給下一位處理者。","s":{"send on":"轉送出去，口語片語，意思相近。","pass along":"順手轉交訊息或物品，較隨意。","relay":"轉達訊息，強調傳遞內容不遺漏。"}},"hardware":{"m":"電腦實體設備或五金器材總稱。","s":{"equipment":"設備器材泛稱，不限電腦硬體。","devices":"個別裝置，如手機、感測器等。","machinery":"大型機械設備，工廠機具為主。"}},"immediate":{"m":"立即、即刻需處理，或直接的。","s":{"instant":"瞬間即時的，如instant reply即時回覆。","urgent":"緊急迫切，強調不能拖延的重要性。","prompt":"迅速及時的回應或行動，禮貌正式。"}},"landfill":{"m":"掩埋廢棄物的垃圾掩埋場。","s":{"dump":"垃圾場泛稱，較口語，也可指亂倒處。","waste site":"廢棄物處理場地統稱，範圍較廣。"}},"minister":{"m":"政府部會首長，宗教情境指牧師。","s":{"cabinet member":"內閣成員統稱，未必是部長職稱。","secretary":"美國部長稱呼，如Secretary of State。"}},"pension":{"m":"退休後定期領取的退休金。","s":{"retirement benefit":"退休給付統稱，含年金等福利。","retirement fund":"累積退休金的基金帳戶，非給付本身。"}},"proposal":{"m":"正式提出的方案或提案供審核。","s":{"plan":"計畫安排，尚未必提交他人核准。","suggestion":"建議想法，正式程度低於proposal。"}},"speaker":{"m":"在會議或活動上演講的人。","s":{"presenter":"簡報報告者，偏呈現資料內容。","lecturer":"講課的講師，學術或培訓情境常見。"}},"vaccine":{"m":"預防疾病的疫苗製劑本身。","s":{"inoculation":"接種疫苗的行為或過程。","immunization":"使獲得免疫的接種程序或結果。"}},"welfare":{"m":"社會福利援助，或人與動物的福祉。","s":{"well-being":"身心安康幸福狀態，偏個人感受。","social support":"社會支持援助，含情感與實質幫助。"}},"bake":{"m":"用烤箱烤麵包、蛋糕等食物。","s":{"cook in an oven":"說明用烤箱烹調，範圍含烤肉等。"}},"consequently":{"m":"因此，表前因導致的結果，較正式。","s":{"therefore":"因此，邏輯推論常用，語氣相近。","as a result":"結果是，片語較口語易懂。"}},"flood":{"m":"洪水氾濫，或大量湧入淹沒。","s":{"inundation":"淹水災情，正式用語，強調被水覆蓋。","deluge":"傾盆大雨或洪流，也比喻大量湧入。"}},"merge":{"m":"兩者合併成一，公司或分支皆可。","s":{"combine":"結合多種元素，未必成單一組織。","consolidate":"整併以強化效率，企業重組常用。","unite":"聯合團結，強調共同目標而非組織合併。"}},"respectively":{"m":"分別地，數字依前述順序一一對應。","s":{"in that order":"依那個順序，意思相同但較口語。","separately":"各自分開地，不強調順序對應。"}},"undertake":{"m":"承擔並著手進行大型或正式工作。","s":{"take on":"接下責任或工作，口語常用。","carry out":"執行已決定的計畫或任務。","embark on":"開始著手新旅程或計畫，強調起步。"}},"in honor of":{"m":"為向某人致敬或紀念而舉辦。","s":{"in tribute to":"向某人致敬，強調讚揚其貢獻。","to commemorate":"為紀念事件或人物，偏追思紀念。"}},"for the sake of":{"m":"為了某目的或考量而做某事。","s":{"for the purpose of":"為了某目的，較正式直白。","in the interest of":"為了某方利益或大局考量。"}},"in memory of":{"m":"紀念已故者或過去事件。","s":{"in remembrance of":"追思紀念，語氣更莊重哀悼。","to commemorate":"以活動或建物紀念，動詞片語。"}},"regardless of":{"m":"不論、不受某因素影響，後接名詞。","s":{"irrespective of":"同義較正式，書面文件常見。","no matter":"無論，後接疑問詞子句，如no matter what。"}},"binder":{"m":"可開合裝訂活頁紙的活頁夾。","s":{"folder":"資料夾，紙本或電腦資料夾皆可。","file":"檔案或檔案夾，範圍較binder廣。"}},"printer":{"m":"列印文件的印表機。","s":{"printing machine":"印刷機器統稱，含大型印刷設備。"}},"desk lamp":{"m":"放在書桌上照明的檯燈。","s":{"table lamp":"桌燈泛稱，放邊桌或床頭皆可。","reading lamp":"閱讀用燈，強調光線適合看書。"}},"keycard":{"m":"刷卡開門的門禁卡，飯店房卡亦是。","s":{"access card":"門禁卡統稱，強調通行權限。","swipe card":"需刷過讀卡機的感應刷卡。"}},"photocopy":{"m":"影印文件，或影印出的影本。","s":{"copy":"複印或副本，數位複製也用copy。","duplicate":"複製一份完全相同的，或複本。"}},"equipment":{"m":"設備器材總稱，不可數名詞。","s":{"gear":"裝備用品，戶外或運動裝備常用。","machinery":"大型機械設備，工廠機具為主。"}},"wastebasket":{"m":"辦公室丟廢紙的小垃圾簍。","s":{"trash can":"垃圾桶泛稱，大小用途不限。","bin":"垃圾桶，英式常用，也指儲物箱。"}},"agenda":{"m":"會議議程，列出討論事項順序。","s":{"schedule":"時間表行程表，範圍較議程廣。","program":"活動節目表或計畫，含表演順序。"}},"layoff":{"m":"公司因經營因素裁員資遣員工。","s":{"job cut":"裁減職位，強調職缺數量減少。","redundancy":"英式裁員說法，指職位多餘被裁撤。"}},"skill":{"m":"經學習練習習得的技能本領。","s":{"ability":"天生或整體能力，範圍較skill廣。","competence":"勝任工作的能力水準，正式用語。"}},"department":{"m":"公司或政府的部門單位。","s":{"division":"較大的事業部或分部，層級較高。","unit":"小型單位小組，規模通常較小。"}},"guideline":{"m":"指導原則準則，非硬性法規。","s":{"instruction":"具體指示說明，要求照做。","standard":"必須達到的標準規範，較具強制性。"}},"training":{"m":"訓練課程，培養工作技能。","s":{"instruction":"教學指導，偏講授說明。","coaching":"一對一或小組培訓輔導，偏引導。"}},"evaluation":{"m":"系統性評估表現或成效。","s":{"assessment":"評估判斷，考試測驗也常用。","appraisal":"員工績效考核，或資產估價。"}},"workplace":{"m":"工作場所職場，泛指工作環境。","s":{"office":"辦公室實體空間，範圍較窄。","work environment":"工作環境氛圍與條件，較抽象。"}},"annual":{"m":"每年一次的、年度的。","s":{"yearly":"每年的，口語與annual相近。","year-end":"年終的，指年底時點而非每年。"}},"income":{"m":"個人或家庭的收入所得。","s":{"earnings":"賺取的收入，公司盈餘也用此字。","revenue":"公司營收總額，未扣成本費用。"}},"dividend":{"m":"公司配發給股東的股利。","s":{"payout":"配息或支付款項，範圍較廣。","distribution":"分配款，基金或信託配息常用。"}},"invoice":{"m":"請款發票，列明金額明細待付款。","s":{"bill":"帳單，餐廳水電等應付金額。","statement":"對帳單，彙整一段期間交易紀錄。"}},"statement":{"m":"銀行對帳單或財務報表。","s":{"bank statement":"明確指銀行交易對帳單。","financial report":"財務報告，內容比對帳單完整。"}},"discount rate":{"m":"把未來現金流折算現值的折現率。","s":{"discount factor rate":"強調折現因子所用利率，較少見說法。","present-value rate":"以現值折算命名的利率，描述性說法。"}},"amortization":{"m":"無形資產或貸款逐期攤銷分攤。","s":{"cost allocation":"成本分攤到部門或產品，範圍較廣。","gradual write-off":"逐期沖銷帳面價值，描述性說法。"}},"broker":{"m":"仲介買賣雙方成交的經紀人。","s":{"agent":"代理人仲介，代表一方處理事務。","intermediary":"中介人，居中協調傳遞，較正式。"}},"commercial":{"m":"商業用途的，與住宅相對。","s":{"business":"商業的，修飾名詞如business hours。","retail":"零售的，專指賣給消費者通路。"}},"plumbing":{"m":"建築物水管與排水系統總稱。","s":{"piping system":"管線系統，工業管路也適用。","water pipes":"水管本身，指實體管子。"}},"renovation":{"m":"房屋或辦公室翻修整修工程。","s":{"remodeling":"改建格局或外觀，變動幅度較大。","refurbishment":"整修翻新設備裝潢，英式常用。"}},"hotel":{"m":"提供住宿服務的飯店旅館。","s":{"lodging":"住宿統稱，含民宿等各種形式。","inn":"小型旅館客棧，規模較hotel小。"}},"arrival":{"m":"抵達目的地，或抵達的人事物。","s":{"landing":"飛機降落抵達，專指飛行著陸。","coming":"到來，較口語，也指即將來臨。"}},"delay":{"m":"延誤耽擱，比預定時間晚。","s":{"postponement":"延後改期，主動決定推遲活動。","holdup":"耽擱阻礙，口語指造成延遲的事。"}},"highway":{"m":"高速公路，城際主要幹道。","s":{"expressway":"快速道路，交流道進出、限速較高。","freeway":"免費高速公路，美式常用說法。"}},"terminal":{"m":"機場航廈或車站站體建築。","s":{"station":"車站泛稱，火車捷運站皆可。","hub":"交通樞紐站，強調轉運中心地位。"}},"appeal":{"m":"吸引某族群，或提出訴求上訴。","s":{"attract":"吸引注意力或人潮，動詞較直接。","interest":"引起興趣，使人想了解。"}},"feature":{"m":"產品特色功能，或事物特徵。","s":{"function":"功能用途，強調能做什麼。","characteristic":"特性特質，描述人事物本質。","trait":"性格或外觀特徵，多指個人特質。"}},"target":{"m":"行銷鎖定的目標客群或目標。","s":{"audience":"受眾群體，接收訊息的人。","goal":"想達成的目標結果，非客群。"}},"discount":{"m":"價格折扣，減免部分金額。","s":{"price cut":"降價行動，強調調低售價。","reduction":"減少減價，範圍含數量下降。","markdown":"標價下調，零售清倉降價常用。"}},"prospect":{"m":"有望成交的潛在客戶。","s":{"potential customer":"潛在客戶直白說法，意思相同。","lead":"潛在商機線索，尚未確認意願者。"}},"survey":{"m":"問卷調查，了解意見或狀況。","s":{"poll":"民意調查，快速詢問立場比例。","questionnaire":"問卷本身，調查使用的表格。","study":"研究調查，方法較深入學術。"}},"popularity":{"m":"受歡迎程度，人氣高低。","s":{"appeal":"吸引力魅力，使人喜歡的特質。","fame":"名氣知名度，未必受人喜愛。"}},"fix":{"m":"修復故障，或解決問題的辦法。","s":{"repair":"修理損壞物品，恢復可用狀態。","solution":"解決方案，針對問題的答案。","remedy":"補救措施，矯正不良狀況。"}},"testing":{"m":"測試檢驗，確認品質或功能。","s":{"trial":"試驗試用，實際運行看效果。","inspection":"檢查檢驗，逐項查看是否合格。","evaluation":"評估成效，判斷價值或表現。"}},"corrective":{"m":"矯正改正的，針對錯誤採取措施。","s":{"remedial":"補救的，補強不足或修復損害。","rectifying":"正在矯正的，強調糾正錯誤行為。"}},"iteration":{"m":"反覆改進的版本或迭代過程。","s":{"version":"版本泛稱，未必經反覆改進。","revision":"修訂版，修改後的新版本。","cycle":"迭代週期，強調一輪循環過程。"}},"rigorous":{"m":"嚴格徹底的測試或標準。","s":{"strict":"嚴格遵守規則，不容放寬。","thorough":"徹底全面，不遺漏細節。","stringent":"嚴苛的規定，門檻高難達成。"}},"compliance":{"m":"遵守法規標準，合規狀態。","s":{"conformity":"符合規範或與他人一致。","adherence":"堅持遵守原則或規定，較正式。"}},"ship":{"m":"出貨運送商品給客戶。","s":{"send":"寄送傳送，範圍最廣。","dispatch":"派遣或發送，正式迅速出發感。","deliver":"送達交付，強調送到收件人手上。"}},"stock":{"m":"店家備存的存貨庫存。","s":{"inventory":"庫存清單或存貨總量，管理用語。","supply":"供應存量，強調可供應的量。"}},"export":{"m":"將商品出口銷往國外市場。","s":{"ship abroad":"運送到海外，強調運輸動作。","sell overseas":"外銷海外，強調銷售行為。"}},"warehouse":{"m":"存放貨物的大型倉庫。","s":{"storage facility":"倉儲設施統稱，含小型儲藏空間。","depot":"倉庫站場，車輛或物資集散地。"}},"procurement":{"m":"企業採購物資服務的流程部門。","s":{"purchasing":"採購行為，日常用語較口語。","buying":"購買採買，個人消費也適用。"}},"email":{"m":"電子郵件，寄送或信件本身。","s":{"message":"訊息信件，簡訊留言皆可。","mail":"郵件統稱，紙本信件也稱mail。"}},"device":{"m":"具有特定功能的裝置設備。","s":{"gadget":"小型新奇裝置，小玩意感。","equipment":"設備總稱，不可數、範圍較廣。"}},"antivirus":{"m":"防毒軟體，偵測清除惡意程式。","s":{"antivirus software":"全稱說法，明確指防毒軟體。","security software":"資安軟體統稱，含防火牆等。"}},"network":{"m":"電腦網路，或人脈關係網。","s":{"connection":"連線本身，如網路連接品質。","system":"系統網絡，範圍較network抽象廣泛。"}},"motherboard":{"m":"電腦主機板，連接各零件。","s":{"mainboard":"主機板同義說法，較少見。","system board":"系統板，伺服器等正式說法。"}},"replace":{"m":"以新品更換舊品或損壞品。","s":{"substitute":"替代代用，暫時頂替也適用。","swap":"互換交換，雙方對調物品。"}},"courteous":{"m":"有禮貌體貼，正式服務情境常用。","s":{"polite":"有禮貌的，日常通用說法。","considerate":"體貼周到，顧及他人感受。"}},"replacement":{"m":"更換用的替換品，或更換行為。","s":{"substitute":"替代品，功能相近可頂替者。","exchange item":"換貨品，退換流程中換得的商品。"}},"renew":{"m":"續約續期，使合約或證件延續。","s":{"extend":"延長期限，未必重新簽約。","update":"更新內容版本，非延續效期。"}},"signatory":{"m":"在文件上簽署的簽署人，正式用語。","s":{"signer":"簽署者，日常說法意思相同。"}},"defamation":{"m":"損害他人名譽的誹謗行為總稱。","s":{"slander":"口頭誹謗，以言語散布不實言論。","libel":"文字誹謗，出版或書面散布不實內容。"}},"provision":{"m":"合約或法規中的條款規定。","s":{"clause":"條款，合約中單一條文單位。","stipulation":"明訂的規定條件，較正式。"}},"arbitrator":{"m":"仲裁人，裁決具約束效力。","s":{"mediator":"調解人，協助溝通但不做裁決。","referee":"裁判仲裁者，比賽或爭議皆可。"}},"memorandum":{"m":"備忘錄全稱，傳閱決議事項。","s":{"memo":"簡稱，日常辦公室常用說法。","note":"紀錄便條，內容較簡略非正式。"}},"counteroffer":{"m":"對原報價提出的還價反提案。","s":{"counterproposal":"反提案，範圍含條件方案不只價格。","counterbid":"還價出價，競標議價情境常用。"}},"prerequisite":{"m":"做某事前必須具備的先決條件。","s":{"precondition":"前提條件，談判前先要求事項。","requirement":"必要條件要求，範圍較廣。"}},"preserve":{"m":"保護保存自然或文化資產。","s":{"protect":"保護免受傷害，範圍最廣。","conserve":"保育節約使用資源，避免耗竭。"}},"sustainable":{"m":"永續的，可長期維持不耗竭。","s":{"renewable":"可再生的，資源能自然補充。","eco-friendly":"環保友善的，減少環境負擔。"}},"dessert":{"m":"正餐後吃的甜點。","s":{"sweet":"甜食統稱，英式也可指甜點。","pudding":"布丁類甜點，英式泛指餐後甜點。"}},"ceremony":{"m":"正式典禮儀式，如開幕頒獎。","s":{"event":"活動泛稱，未必有儀式程序。","ritual":"儀式慣例，宗教或固定程序感強。"}},"habit":{"m":"個人養成的習慣行為。","s":{"routine":"日常例行作息，固定流程安排。","custom":"社會慣例風俗，群體共同習慣。"}},"exercise":{"m":"運動鍛鍊，維持體能健康。","s":{"workout":"一次鍛鍊課程或訓練活動。","physical activity":"體能活動統稱，含走路家事。"}},"badge":{"m":"佩戴的識別證或參展證。","s":{"ID card":"身分識別證，證明身分用途。","pass":"通行證，憑證進入特定區域。"}},"parade":{"m":"街道上的遊行隊伍活動。","s":{"procession":"行進隊伍，莊重儀式感較強。","march":"遊行行進，也指示威遊行。"}},"giveaway":{"m":"免費贈送的贈品，宣傳用途。","s":{"free gift":"免費禮物，直白說法意思相近。","promotional item":"宣傳贈品，印品牌標誌發放。"}},"aisle":{"m":"超市貨架間或座位間的走道。","s":{"passageway":"通道走廊，建築內通行空間。","walkway":"步道走道，戶外人行通道也適用。"}},"counter":{"m":"服務或結帳櫃檯，辦理業務處。","s":{"service desk":"服務台，專門處理諮詢服務。","checkout":"結帳櫃檯或結帳流程本身。"}},"debt":{"m":"指欠下待還的款項，常用於公司或個人負債情境。","s":{"liability":"會計用語，泛指帳上負債義務，範圍比借款型債務廣。","amount owed":"直指尚欠的具體金額，適合帳單或催款時說明數字。"}},"gala":{"m":"隆重正式的盛會，常為慈善募款而辦、需購票入場。","s":{"charity event":"泛指各類慈善活動，不必是晚宴形式，範圍較廣。","ball":"以跳舞為主的正式舞會，不一定有募款目的。","banquet":"重在正式宴席用餐，未必有表演或慈善募款。"}},"net":{"m":"扣除成本稅費後的淨額，如淨利、淨重、實領薪資。","s":{"after deductions":"把「扣除後」說白，適合向非財務人員解釋淨額。","final":"只強調最後結果，未必涉及扣除項目，語意較泛。"}},"slip":{"m":"小張單據或收據，購物退款、領貨時常需保留。","s":{"receipt":"專指付款證明，退款退貨時最常用，範圍較明確。","voucher":"可兌換商品或服務的憑證，重點在兌換權利。","record":"泛指紀錄文件，不限紙本小單，適合正式存檔。"}},"acquit":{"m":"法院宣判被告無罪，屬正式法律用語。","s":{"clear":"洗清嫌疑或罪名，可用於調查結論，不限法庭判決。","exonerate":"強調證明清白、還以公道，多用於冤案平反。","absolve":"免除罪責或義務，帶寬恕意味，亦用於道德責任。"}},"assign":{"m":"把任務或工作分派給特定的人負責。","s":{"allocate":"分配資源、預算或名額，重在份額而非指派人選。","designate":"正式指定某人或地點擔任特定用途，書面語氣較重。","appoint":"任命某人擔任職位，如經理、委員，層級較高。"}},"aware":{"m":"知悉某事實或情況，常用 be aware of 接名詞。","s":{"conscious":"意識到周遭或自身狀態，也可指神志清醒。","informed":"已被告知而掌握資訊，強調資訊來源與更新。","mindful":"留意並謹慎顧及，帶主動注意、體貼的意味。"}},"buffet":{"m":"自助式餐點，客人自行取用，如飯店早餐。","s":{"self-service meal":"直白說明自取用餐方式，適合向客人解釋形式。","smorgasbord":"菜色極豐盛多樣的自助餐，也可比喻琳瑯滿目的選項。"}},"census":{"m":"政府定期清點全國人口的官方普查。","s":{"population count":"泛指人口數量統計，不必是官方全面普查。","survey":"抽樣或問卷調查，範圍不限人口，也不必逐戶清點。"}},"constant":{"m":"持續不斷、頻頻發生，如持續溝通或不斷提醒。","s":{"continuous":"不間斷地連續進行，強調中間沒有停頓。","ongoing":"正在進行尚未結束，如進行中的專案或調查。","steady":"穩定不變、節奏均勻，重在平穩而非頻繁。"}},"dental":{"m":"與牙齒或牙科治療有關，如牙科保險給付。","s":{"oral":"泛指整個口腔，含牙齦舌頭，範圍比牙科廣。","tooth-related":"直白指與牙齒相關，適合非專業的一般說明。"}},"energy":{"m":"人的精力活力，也可指能源；此處指做事的勁頭。","s":{"stamina":"長時間撐住的體力耐力，如跑步或加班所需。","vigor":"充沛旺盛的活力，語氣較文雅，形容人或表現。","power":"力量或電力能量，偏物理與權力，非個人精神。"}},"fever":{"m":"體溫異常升高的發燒狀態，常伴隨生病。","s":{"high temperature":"口語說法指高燒，英式日常對話常見。","elevated temperature":"醫護正式說法，體溫偏高但未必達高燒程度。"}},"huddle":{"m":"團隊短暫碰頭的簡短會議，快速同步進度。","s":{"brief meeting":"泛稱時間短的會議，不強調站立或團隊默契。","team meeting":"團隊會議可長可短，議程通常較正式完整。","gathering":"泛指人們聚集，不一定是開會討論公事。"}},"kiosk":{"m":"小型攤位或自助服務機，如機場印登機證的機器。","s":{"booth":"展覽或市集的攤位，也指隔間式小亭。","stand":"街邊販售小攤，規模小、販售單一品項。","self-service terminal":"專指自助操作的機台，適合票務或報到設備。"}},"marker":{"m":"粗頭記號筆或白板筆，也可指進度指標。","s":{"whiteboard marker":"專用於白板、可擦拭，會議室書寫最常用。","felt-tip pen":"氈頭簽字筆，筆尖較細，用於紙面書寫標記。","indicator":"抽象的指標或跡象，用於判斷趨勢與進度。"}},"modify":{"m":"依需求小幅修改調整，如依回饋改設計。","s":{"adjust":"微調至合適狀態，如調整價格、座椅或參數。","revise":"修訂文件或計畫內容，常伴隨版本更新。","alter":"改變性質或外觀，幅度可大可小，語氣中性。"}},"quota":{"m":"預先訂定的配額或銷售定額，須達成或不得超過。","s":{"target":"想達成的目標數字，帶激勵性，未必是硬性配額。","allocation":"分配到的份額，如預算或名額的撥給。","limit":"上限額度，強調不可逾越的最高界線。"}},"venue":{"m":"舉辦活動或會議的正式場地。","s":{"location":"泛指地點位置，不強調活動用途。","site":"特定場所或工地、網站，偏實體位置。","place":"最口語通用的場所說法，正式程度最低。"}},"waste":{"m":"廢棄物，也可作浪費時間金錢之意。","s":{"garbage":"日常垃圾，尤指廚餘與生活廢棄物。","refuse":"正式用語指廢棄物，常見於清運告示。","squander":"動詞，揮霍浪費金錢或機會，帶責備意味。"}},"advantage":{"m":"相對競爭者或他人佔有的優勢好處。","s":{"benefit":"帶來的好處利益，不必與他人比較。","edge":"略勝一籌的微小優勢，商業競爭語境常用。","strength":"本身的強項長處，源自內部條件而非外部條件。"}},"basement":{"m":"建築物地下的樓層，常作倉儲或停車空間。","s":{"cellar":"地窖，偏舊式住宅儲酒或儲物的地下空間。","lower level":"委婉指地下樓層，商場樓層標示常用。"}},"confident":{"m":"對結果有信心或確信某事將發生。","s":{"assured":"篤定安心，確信無疑，語氣較正式沉穩。","certain":"完全確定事實，幾乎不留懷疑空間。","self-assured":"對自己能力有自信，形容人的態度氣場。"}},"definite":{"m":"明確肯定、不含糊，如明確的答覆或期限。","s":{"clear":"清楚易懂或明確無疑，適用範圍最廣。","certain":"確定會發生或屬實，重在事實確定性。","firm":"堅定不動搖，如確定的承諾或價格不議。"}},"dialogue":{"m":"雙方往來的對話交流，重視互相溝通。","s":{"conversation":"日常交談，輕鬆非正式，話題不限。","discussion":"就議題討論交換意見，目的性較強。","exchange":"意見或資訊的往來互換，強調雙向流動。"}},"downtime":{"m":"系統或設備無法運作的停機時間。","s":{"outage period":"服務中斷期間，如停電或系統故障時段。","idle time":"閒置未被利用的時間，人或機器皆可指。","maintenance window":"預先排定的維護時段，屬計畫性停機。"}},"establish":{"m":"正式建立設立機構、制度或關係。","s":{"set up":"口語設立或架設，如開店、裝設備皆可用。","found":"創立公司或組織，強調從無到有的創辦。","create":"創造出新事物，範圍最廣，不限機構制度。"}},"familiar":{"m":"熟悉某事物，或某事物為人所熟知常見。","s":{"acquainted":"與人相識或略知某事，程度較淺、較正式。","well-known":"眾所周知、名氣大，形容人或地點知名度。","recognizable":"一眼能辨認出來，強調外觀特徵鮮明。"}},"frequent":{"m":"頻繁經常發生，如頻繁更新或常客往來。","s":{"regular":"規律定期的，如每週例會，不只次數多。","repeated":"一再重複發生，帶反覆出現的意味。","common":"普遍常見，強調多數情況如此而非頻率。"}},"hazard":{"m":"可能造成傷害的危害源，如安全危害。","s":{"danger":"泛指危險處境，語氣直接、範圍最廣。","risk":"發生損失的可能性，強調機率與後果評估。","threat":"具威脅性的事物或言行，帶迫近的敵意。"}},"immunity":{"m":"身體抵抗疾病的免疫力，也可指法律豁免。","s":{"resistance":"抵抗力，身體或組織抵禦外來侵害的能力。","protection":"防護保護，泛指免受傷害的屏障或措施。"}},"latency":{"m":"系統反應延遲的時間，越低代表回應越快。","s":{"delay":"泛指任何延誤遲延，不限系統反應時間。","lag":"明顯跟不上的遲滯感，如畫面卡頓、進度落後。"}},"motion":{"m":"會議中正式提出的動議，須表決通過。","s":{"proposal":"泛指提案建議，不必經正式表決程序。"}},"persuade":{"m":"說服對方採取行動，常用 persuade 人 to 動詞。","s":{"convince":"使對方信服某事為真，重在改變想法。","talk into":"口語勸說對方做某事，帶哄勸意味。"}},"protocol":{"m":"處理事務須遵循的正式規程或禮儀規範。","s":{"procedure":"執行步驟程序，強調先後順序與做法。","guidelines":"指導原則準則，彈性較大、非硬性規定。"}},"standby":{"m":"候補等待空位，或隨時待命的狀態。","s":{"reserve":"備用的人員或物資，需要時才啟用。","waiting list":"候補名單，依序等候名額釋出。"}},"verdict":{"m":"陪審團或法院作出的正式裁決結果。","s":{"decision":"泛指任何決定，不限司法判決。","ruling":"法官就法律問題作出的裁定，偏程序事項。"}},"witness":{"m":"親眼目睹事件的人，法庭上作證的證人。","s":{"observer":"在場觀察者，不必出庭作證，立場較中立。","bystander":"恰好在旁的路人，未必看清或涉入事件。"}},"bland":{"m":"味道清淡無味，或內容平淡乏味。","s":{"tasteless":"完全沒味道，也可指品味低俗。","flavorless":"缺乏風味，專指食物飲品淡而無味。","dull":"沉悶無趣，形容人、活動或天氣皆可。"}},"crane":{"m":"吊起重物的起重機，工地常見。","s":{"hoist":"起重裝置泛稱，規模較小、垂直吊升為主。","lifting crane":"明指吊車本體，適合設備清單或工程文件。"}},"furthermore":{"m":"書面連接詞，補充更進一步的理由或優點。","s":{"moreover":"同樣表此外，語氣相近，正式寫作可互換。","in addition":"另外加上，較口語自然，列舉補充時常用。"}},"modem":{"m":"連接網路的數據機，斷線時常需重新啟動。","s":{"broadband modem":"寬頻專用數據機，電信合約文件常見。","network device":"泛稱網路設備，含路由器交換器等。"}},"simultaneously":{"m":"兩件事在同一時間同步進行。","s":{"at the same time":"口語說法，日常對話表達同時最自然。","concurrently":"正式用語，常見於系統程序或合約條款。"}},"yoga":{"m":"結合伸展呼吸與冥想的瑜伽練習。","s":{"yoga practice":"強調實際練習的過程與習慣，非課程名稱。"}},"in spite of":{"m":"儘管有不利因素，結果仍成立，後接名詞。","s":{"despite":"意思相同且較簡潔，正式寫作更常用。","regardless of":"不顧、不論，強調完全不受其影響。"}},"in charge of":{"m":"負責掌管某部門或事務，具主導權。","s":{"responsible for":"對結果負責任，範圍含過失承擔。","managing":"實際經營管理日常運作，動詞進行式。","overseeing":"監督督導他人執行，不必親自操作。"}},"in relation to":{"m":"與某事相關，正式書面連接用語。","s":{"regarding":"關於某主題，書信開頭交代事由常用。","concerning":"關於、涉及，語氣正式，常見於通知。","related to":"與之有關聯，口語書面皆可，較通俗。"}},"with regard to":{"m":"關於某事，客服與正式書信常用。","s":{"regarding":"同義且更簡潔，商務信件普遍使用。","concerning":"關於涉及，正式程度相近，可互換。","about":"最口語的關於，日常對話使用。"}},"cabinet":{"m":"有門的櫃子，存放文件或用品。","s":{"cupboard":"英式廚房櫥櫃，存放餐具食物為主。","storage unit":"泛稱收納櫃體，家具目錄常見說法。"}},"screen":{"m":"手機或電腦的顯示螢幕，可觸控操作。","s":{"display":"顯示裝置或畫面本身，技術規格常用。","monitor":"外接顯示器，桌上型電腦的螢幕本體。"}},"document":{"m":"正式文件，如合約、證明，需簽署或存檔。","s":{"file":"檔案統稱，含電子檔與紙本資料夾。","paperwork":"繁瑣的文件作業，帶行政負擔意味。"}},"laminator":{"m":"將文件護貝封膜的機器，防潮防損。","s":{"laminating machine":"完整說法，採購或設備標籤上常見。"}},"shredder":{"m":"碎紙機，銷毀機密文件防外洩。","s":{"paper shredder":"明指碎紙用途，辦公設備目錄常用。","document destroyer":"強調銷毀文件功能，保密規格較高。"}},"extension":{"m":"電話分機號碼，也可指期限延長。","s":{"ext.":"分機縮寫，名片或通訊錄標示號碼時用。","postponement":"延期推遲，專指時間延後而非分機。"}},"whiteboard":{"m":"可用白板筆書寫擦拭的會議白板。","s":{"marker board":"以記號筆書寫的板子，產品名稱常見。","dry-erase board":"強調乾擦特性，採購規格說明常用。"}},"attendee":{"m":"出席會議或活動的與會者。","s":{"participant":"實際參與活動的人，含發言互動者。","delegate":"代表組織出席的代表，具正式身分。"}},"manager":{"m":"負責團隊與業務的經理主管。","s":{"supervisor":"直接監督下屬的主管，層級通常較低。","executive":"高階主管，參與公司重大決策。"}},"tenure":{"m":"在職任期或服務年資的長短。","s":{"term of service":"任期期間，合約或公職任命文件常用。","length of service":"服務年資長度，人資計算福利時用。"}},"discipline":{"m":"紀律規範，也指違反規定時的懲戒。","s":{"rules":"具體規則條文，範圍較窄、較口語。","self-control":"自我克制自律，個人修養層面。"}},"interview":{"m":"求職面試，或媒體專訪的訪談。","s":{"job interview":"明指求職面試，履歷與招募情境使用。","meeting":"泛稱會面會議，不含甄選評估意味。"}},"vacancy":{"m":"職位空缺，也可指旅館空房。","s":{"opening":"職缺開缺，招募廣告常用、較口語。","job opening":"明指工作職缺，避免與空房混淆。"}},"experience":{"m":"累積的工作經驗或親身經歷。","s":{"background":"背景經歷總和，如學歷與職涯歷程。","expertise":"精深的專業能力，程度高於一般經驗。"}},"acqui-hire":{"m":"為招攬團隊人才而收購整家小公司。","s":{"acquire for talent":"直白說明收購目的在人才，新聞解釋常用。","hire through acquisition":"藉收購達成雇用，強調手段而非買產品。"}},"banking":{"m":"銀行業務與服務，如線上轉帳查詢。","s":{"financial services":"金融服務總稱，含保險證券，範圍更廣。","online banking":"網路銀行，專指線上辦理帳戶事務。"}},"profit":{"m":"扣除成本後的利潤盈餘。","s":{"earnings":"公司盈餘收益，財報公布數字常用。","gain":"獲利所得，含投資出售資產的收益。"}},"earnings":{"m":"公司公布的收益盈餘，常與預期比較。","s":{"profit":"利潤通稱，日常商業對話更常用。","income":"收入所得，個人薪資或公司營收皆可指。"}},"overdue":{"m":"款項或任務已超過期限未完成。","s":{"late":"遲到或遲繳，口語泛用、程度較輕。","past due":"帳款已逾期，催繳通知正式用語。"}},"transfer":{"m":"把款項轉入他人帳戶，或調動人員。","s":{"remit":"匯款至遠方或國外，正式金融用語。","move funds":"移動資金，直白說明資金調度動作。"}},"expenditure":{"m":"正式用語的支出，尤指政府或資本支出。","s":{"spending":"花費支出通稱，日常與新聞皆常用。","outlay":"一筆開銷金額，強調實際付出的款項。"}},"clawback":{"m":"追回已發獎金的條款，如財報重編後。","s":{"bonus recovery":"獎金追回本身，說明動作與對象。","repayment clause":"追償還款條款，範圍含各類款項。"}},"building":{"m":"建築物大樓，如辦公大樓。","s":{"property":"房地產物業，強調所有權與資產價值。","structure":"建物結構體，工程與法規文件常用。"}},"elevator":{"m":"載人上下樓的電梯，美式用語。","s":{"lift":"英式電梯說法，英國告示與對話使用。"}},"premises":{"m":"場所範圍內，如公司或店鋪的 premises。","s":{"property":"房地產本身，強調產權與租賃標的。","site":"特定地點場地，工地或活動地點。"}},"air conditioning":{"m":"調節室內溫度的空調冷氣系統。","s":{"AC":"空調縮寫，口語與遙控器標示常見。","cooling system":"冷卻系統泛稱，含工業降溫設備。"}},"route":{"m":"行進的路線，如公車路線或風景路線。","s":{"path":"小徑或路徑，也比喻達成目標的途徑。","itinerary":"行程表列的路線安排，含時間地點。"}},"baggage":{"m":"旅客行李，尤指托運的行李。","s":{"luggage":"行李通稱，英美皆常用、較口語。","checked bags":"已托運的行李，與隨身行李相對。"}},"flight":{"m":"一班航班或一段飛行旅程。","s":{"air service":"航空服務航線，強調營運的航線服務。","plane trip":"搭機旅行本身，口語描述旅程。"}},"itinerary":{"m":"詳細行程表，列明時間地點安排。","s":{"schedule":"時間表通稱，不限旅行行程。","travel plan":"旅行計畫，偏出發前的規劃構想。"}},"vehicle":{"m":"車輛統稱，含汽車機車等交通工具。","s":{"car":"汽車專指，日常最常用。","automobile":"汽車正式說法，文件與廣告常見。"}},"attract":{"m":"吸引顧客或注意，直接接受詞。","s":{"draw":"吸引人潮或目光，帶牽引聚集意味。","appeal to":"對某族群有吸引力，須加 to 接對象。"}},"launch":{"m":"正式推出新產品或服務上市。","s":{"introduce":"引進推出，強調首次亮相介紹。","release":"發布上市，軟體影音產品常用。","roll out":"逐步推出實施，含分階段上線。"}},"advertise":{"m":"打廣告宣傳產品或活動。","s":{"promote":"推廣促銷，手段不限廣告媒體。","publicize":"廣為宣傳讓大眾知曉，重在曝光。"}},"display":{"m":"展示陳列商品或資訊供人觀看。","s":{"exhibit":"展覽展出，博物館展會正式用語。","showcase":"亮點展示，突顯最佳特色吸引目光。","presentation":"簡報呈現，口頭報告搭配投影片。"}},"purchase":{"m":"購買，正式用語，也指購買的物品。","s":{"buy":"最口語的買，日常對話使用。","acquisition":"取得收購，企業併購或資產取得。"}},"wholesale":{"m":"批發，大量賣給零售商的價格或方式。","s":{"bulk":"大批大量，強調數量龐大而非通路。"}},"preference":{"m":"對某選項的偏好喜好。","s":{"liking":"喜好感情，口語表達喜歡某事物。","choice":"所做的選擇，結果而非偏好傾向。","favor":"偏愛偏袒，也可指恩惠好處。"}},"flaw":{"m":"產品或計畫中的缺陷瑕疵。","s":{"defect":"製造缺陷，品質檢驗正式用語。","imperfection":"不完美之處，語氣委婉、程度較輕。","blemish":"表面瑕疵斑點，外觀上的小缺陷。"}},"upgrade":{"m":"升級至更好版本或等級。","s":{"improvement":"改進改善，泛指變得更好。","update":"更新至最新狀態，不必提升等級。","enhancement":"功能強化增強，軟體更新說明常用。"}},"criterion":{"m":"評判選擇的準則標準，複數為 criteria。","s":{"standard":"標準水準，衡量品質的基準。","requirement":"必須滿足的要件條件。","measure":"衡量指標，用來評估成效的尺度。"}},"laboratory":{"m":"進行實驗檢驗的實驗室。","s":{"lab":"實驗室簡稱，口語與招牌常用。","research center":"研究中心，規模較大、機構層級。"}},"scientific":{"m":"科學的，以實證方法為依據。","s":{"experimental":"實驗性的，尚在試驗階段。","empirical":"實證的，基於觀察數據而非理論。"}},"durability":{"m":"物品耐用持久、不易損壞的程度。","s":{"toughness":"堅韌抗衝擊，材料不易破裂的性質。","longevity":"壽命長久，使用年限的長短。","sturdiness":"堅固牢靠，結構穩固不易搖晃。"}},"assemble":{"m":"把零件組裝成完整成品。","s":{"put together":"口語組裝拼湊，日常說明常用。","build":"建造打造，規模較大、從零建起。","fit together":"零件互相契合拼裝，強調吻合。"}},"sturdy":{"m":"堅固耐用能承重，形容人則指體格健壯。","s":{"durable":"耐用持久，長時間使用不易損壞。","solid":"堅實穩固，材質扎實或論據可靠。"}},"factory":{"m":"生產製造的工廠廠房。","s":{"plant":"大型廠區，含設備的生產據點。","facility":"設施場所泛稱，不限製造用途。"}},"automation":{"m":"以機器系統自動執行取代人工。","s":{"mechanization":"機械化，用機器取代人力但未必自動控制。","automated system":"自動化系統本體，設備與軟體的組合。"}},"production":{"m":"生產製造過程或產量。","s":{"manufacturing":"製造業生產，工廠加工製造為主。","output":"產出量，實際生產出的數量結果。"}},"link":{"m":"網頁連結，或事物間的關聯。","s":{"connection":"連結關係，人脈或網路連線皆可指。","hyperlink":"超連結，網頁上可點擊的連結專稱。"}},"digital":{"m":"數位的，以電子訊號儲存傳輸。","s":{"electronic":"電子的，含類比電子設備，範圍較廣。","online":"線上的，須連網才能使用或存取。"}},"biometric":{"m":"以指紋臉孔等身體特徵辨識身分。","s":{"fingerprint-based":"以指紋為基礎，專指指紋辨識方式。"}},"processor":{"m":"電腦處理運算的核心處理器。","s":{"CPU":"中央處理器縮寫，規格表常見標示。","chip":"晶片通稱，含記憶體等各類晶片。"}},"security":{"m":"安全防護，如警衛、門禁與資訊安全。","s":{"safety":"人身安全，避免事故傷害的狀態。","protection":"防護保護，抵禦威脅的措施屏障。"}},"respond":{"m":"回覆訊息或對情況作出反應，後接 to。","s":{"reply":"回覆答覆，針對來信或留言回應。","answer":"回答問題，針對提問給出答案。"}},"exchange":{"m":"換貨或交換，exchange A for B。","s":{"swap":"互換對調，口語、雙方各取所需。","trade":"交易交換，含買賣與商業往來。"}},"clause":{"m":"合約中的條款，規定特定事項。","s":{"provision":"條款規定，法律文件正式用語。","term":"條款條件，合約的各項約定內容。"}},"agreement":{"m":"雙方達成的協議共識。","s":{"contract":"具法律效力的合約，書面簽署為主。","deal":"交易協議，口語、商業談判常用。"}},"terminate":{"m":"正式終止合約或僱傭關係。","s":{"end":"結束通稱，口語、適用範圍最廣。","cancel":"取消原定安排，如訂單或預約。"}},"infringement":{"m":"侵害權利，如商標或著作權侵權。","s":{"violation":"違反規定或權利，範圍較廣。","breach":"違約或侵害，合約義務未履行。"}},"regulation":{"m":"政府制定的法規規定，須遵守。","s":{"rule":"規則規定，組織內部亦可訂定。","law":"法律，由立法機關制定、效力最高。"}},"bargaining":{"m":"議價談判，勞資集體協商亦用此字。","s":{"negotiation":"協商談判通稱，正式商務場合常用。","haggling":"討價還價，市集殺價的口語說法。"}},"negotiator":{"m":"代表一方進行談判協商的人。","s":{"bargainer":"談判議價者，較少用、偏議價情境。","representative":"代表身分泛稱，不限談判任務。"}},"deliberation":{"m":"深思熟慮的審議過程，決策前慎重考量。","s":{"consideration":"考量因素或考慮過程，範圍較廣。","discussion":"討論商議，交換意見的過程。"}},"presentation":{"m":"向聽眾報告的簡報發表。","s":{"briefing":"簡要匯報，傳達重點資訊為主。","talk":"演講報告，較輕鬆、學術場合常用。"}},"prohibit":{"m":"正式禁止，後接動名詞或人 from 動名詞。","s":{"ban":"明令禁止，政府或機構頒布禁令。","forbid":"不准禁止，權威者對下屬的命令。"}},"municipality":{"m":"市政府或自治市，負責地方事務。","s":{"city government":"市政府機構本身，行政機關說法。","town":"自治市鎮，規模較小的城鎮。"}},"entree":{"m":"西餐的主菜，美式菜單用語。","s":{"main course":"主菜完整說法，英式菜單亦常用。","main dish":"主餐菜餚，日常口語說法。"}},"festival":{"m":"節慶活動，如音樂節、美食節。","s":{"celebration":"慶祝活動泛稱，規模大小不限。","fair":"節慶市集，含攤位展售的嘉年華。"}},"meal":{"m":"一餐的餐點，如熱餐、套餐。","s":{"dish":"一道菜餚，餐點中的單一品項。","food":"食物通稱，不分餐次與份量。"}},"hospital":{"m":"提供住院與急診醫療的醫院。","s":{"medical center":"醫療中心，規模大、科別齊全。","infirmary":"醫務室，小型醫療站或校內診所。"}},"crate":{"m":"裝運貨物的木箱或運輸箱。","s":{"wooden box":"木箱直白說法，材質明確。","case":"箱盒容器，含保護性運輸箱。"}},"podium":{"m":"演講者站立的講台。","s":{"lectern":"放講稿的斜面講台，教堂教室常見。","stage":"舞台整體，表演或典禮的平台。"}},"lanyard":{"m":"掛證件或鑰匙的掛繩吊繩。","s":{"strap":"帶子繩帶泛稱，包包背帶亦可指。","cord":"細繩電線，材質較細的繩索。"}},"logo":{"m":"品牌標誌圖案，印於產品包裝。","s":{"emblem":"徽章標誌，機構團體的象徵圖案。","trademark":"註冊商標，具法律保護的標識。"}},"coupon":{"m":"出示可享折扣的優惠券。","s":{"voucher":"憑證券，可兌換商品或折抵金額。","discount code":"折扣碼，線上結帳輸入的代碼。"}}};
function compareBtnHtml(w) {
  const e = WORD_EXTRA[w.word] || WORD_EXTRA[String(w.word || '').toLowerCase()];
  if (!e || !(e.s || []).length) return '';
  return `<button type="button" class="compare-btn" title="同義詞比較：差異與情境" aria-label="開啟 ${esc(w.word)} 同義詞比較" onclick="event.stopPropagation();openCompareModal()">⚖️ 比較</button>`;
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
    <button type="button" class="speak-btn sentence-speak" title="整句發音" onclick="event.stopPropagation();speak(srs.queue[srs.idx].example)">🔊 整句發音</button>
    ${exZh ? `<div class="sentence-zh"><span class="example-label">翻譯</span>${esc(exZh)}</div>` : ''}</div>` : '';
  const div = document.createElement('div');
  div.id = 'compareModal'; div.className = 'modal-overlay';
  div.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-label="${esc(w.word)} 同義詞比較">
    <div class="modal-head"><h3>⚖️ ${esc(w.word)} 同義詞比較</h3>
      <button type="button" class="modal-close" aria-label="關閉比較" onclick="closeCompareModal()">✕</button></div>
    <p class="muted small compare-legend">發音顏色：<span class="speak-btn word-speak legend-chip">🔊 單字發音</span>
      <span class="speak-btn sentence-speak legend-chip">🔊 整句發音</span>　「＋」加入生字本</p>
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
        ${levelCorner(w.level)}${srs.kind==='vocab'?compareBtnHtml(w):''}
        ${srs.kind==='vocab'&&w.vi>=0?`<div class="flash-art">${wordArt(w,w.vi)}</div>`:''}
        <div class="word">${esc(w.word)}</div>
        ${posHtml(w)}
        ${w.example?`<div class="example"><span class="example-label">例句</span>${esc(w.example)}</div>`:''}
        <div class="flash-actions"><button class="speak-btn word-speak" title="單字發音" onclick="event.stopPropagation();speak('${esc(w.word).replace(/'/g, "\\'")}')">🔊 單字發音</button>${w.example ? `<button class="speak-btn sentence-speak" title="整句發音" onclick="event.stopPropagation();speak(srs.queue[srs.idx].example)">🔊 例句發音</button>` : ''}</div>
        <div class="muted small">點卡片翻面看釋義</div>
      </div>
      <div class="flash-face flash-back">
        ${levelCorner(w.level)}${srs.kind==='vocab'?compareBtnHtml(w):''}
        ${srs.kind==='vocab'?`<div class="flash-art flash-art-back">${wordArt(w,w.vi)}</div>`:''}
        <div class="zh">${esc(w.zh)}</div>
        ${w.example?`<div class="example"><span class="example-label">例句</span>${esc(w.example)}</div>${sentenceZhOf(w.example)?`<div class="example sentence-zh"><span class="example-label">翻譯</span>${esc(sentenceZhOf(w.example))}</div>`:''}`:''}
        <div class="flash-actions"><button class="speak-btn word-speak" title="單字發音" onclick="event.stopPropagation();speak(srs.queue[srs.idx].word)">🔊 單字發音</button>${w.example ? `<button class="speak-btn sentence-speak" title="整句發音" onclick="event.stopPropagation();speak(srs.queue[srs.idx].example)">🔊 朗讀例句</button>` : ''}</div>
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
  main.innerHTML = `<div class="card">${themeArt(vi,'theme-art-banner')}<h2>${esc(v.theme)}</h2>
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
       <td><button class="speak-btn word-speak" title="單字發音" onclick="speak('${esc(w.word).replace(/'/g, "\\'")}')">🔊 單字</button>
       <button class="speak-btn sentence-speak" title="整句發音" onclick="speak(wordExample(${vi},'${esc(w.word).replace(/'/g, "\\'")}'))">🔊 例句</button></td></tr>`).join('')}</table>`
    : '<p class="muted">查無符合的單字，可清除搜尋或點「全部」難度。</p>';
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
function renderPhraseList(ci, keepLevel) {
  if (!keepLevel) phraseListLevel = 0;
  const c = D.phrases[ci];
  main.innerHTML = `<div class="card"><h2>${esc(c.category)}（${c.items.length} 個）</h2>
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
       <td><button class="speak-btn word-speak" title="片語發音" onclick="speak('${esc(i.phrase).replace(/'/g, "\\'")}')">🔊 片語</button>
       <button class="speak-btn sentence-speak" title="整句發音" onclick="speak(phraseExample(${ci},'${esc(i.phrase).replace(/'/g, "\\'")}'))">🔊 例句</button></td></tr>`).join('')}</table>`
    : '<p class="muted">查無符合的片語，可清除搜尋或點「全部」難度。</p>';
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
      <button class="speak-btn word-speak" title="單字發音" onclick="speak(game.cur.w.word)">🔊</button></p>`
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
        <button class="speak-btn word-speak" title="單字發音" onclick="speak('${esc(w.word).replace(/'/g, "\\'")}')">🔊</button></td>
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
      <button class="speak-btn word-speak" title="單字發音" onclick="speak(lookupCurrent.word)">🔊 發音</button>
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
    if (typeof updateStreakPill === 'function') updateStreakPill();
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
const PROGRESS_KEYS = ['accent','answerMode','autoSpeak','ftWrong','gameExcluded','gameSpeakFeedback','grammarProgress','levelFilter','phraseSrs','rootsSeen','savedWords','scores','shuffleOptions','srs','theme','voiceRate','wrong','activityLog','customSentences','studyPlan','studyReminder'];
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
function validateProgressPayload(payload) {
  return !!payload && typeof payload === 'object' && !Array.isArray(payload)
    && payload.app === 'office-english-study-room' && payload.version === 1
    && !!payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data);
}
function applyProgressImport(storage, entries) {
  const snapshot = PROGRESS_KEYS.map(k => [k, storage.getItem(k)]);
  try {
    PROGRESS_KEYS.forEach(k => storage.removeItem(k));
    entries.forEach(([k, v]) => storage.setItem(k, v));
    return true;
  } catch (e) {
    try {
      PROGRESS_KEYS.forEach(k => storage.removeItem(k));
      snapshot.forEach(([k, v]) => { if (v !== null) storage.setItem(k, v); });
    } catch (e2) { /* 還原也失敗時無可再做，交由呼叫端提示 */ }
    return false;
  }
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
    updateStreakPill();
  };
})();
function updateStreakPill() {
  const el = document.getElementById('streakPill');
  if (!el) return;
  const log = store.get('activityLog', {});
  const streak = computeStreak(log, localDateKey());
  const todayTotal = (log[localDateKey()] || {}).total || 0;
  el.textContent = '🔥 連續 ' + streak + ' 天';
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
const APP_VERSION = 'v2027.01.02-44';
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
  return `<button type="button" class="speak-btn word-speak" title="${esc(label || '單字發音')}" aria-label="聽 ${esc(text)} 發音" data-word="${esc(encodeURIComponent(text))}" onclick="speakWordBtn(event,this)">🔊</button>`;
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
        <td><button class="speak-btn word-speak" title="單字發音" onclick="speak(savedWordList()[${i}].word)">🔊</button>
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
function planTodayHtml(plan) {
  const today = localDateKey(), tasks = planTodayTasks(plan, today), done = planTaskDoneMap(plan, today);
  const stage = PLAN_STAGES[plan.stage];
  if (!tasks.length) return `<p class="muted">今天不是你選的學習日（${plan.days.map(d=>'週'+PLAN_DAY_LABELS[d]).join('、')}）。休息或自由複習都可以，不用補打卡。</p>`;
  const doneN = tasks.filter(t => done[t.id]).length;
  return `<p class="muted">階段 ${plan.stage}（${stage.band} ${stage.name}）· 每日 ${plan.minutes} 分鐘 · 第 ${planWeekIndex(plan)+1} 週 · 今日完成 ${doneN}/${tasks.length}</p>
    <div class="progress-track"><div class="progress-fill" style="width:${tasks.length?Math.round(doneN/tasks.length*100):0}%"></div></div>
    <ul class="plan-tasks">${tasks.map(t => `<li>
      <label><input type="checkbox" ${done[t.id]?'checked':''} onchange="togglePlanTask('${t.id}',this.checked)"> ${esc(t.label)} <span class="muted small">約 ${t.minutes} 分鐘</span></label>
      ${t.guideId ? `<button onclick="goGuideStep('${t.guideId}')">看攻略步驟</button><button onclick="startGuidePractice(${t.part})">做 Part ${t.part} 練習</button>`
        : `<button onclick="go('${t.view}')">開始</button>`}
    </li>`).join('')}</ul>`;
}
function togglePlanTask(id, checked) {
  const plan = studyPlan(); if (!plan) return;
  const today = localDateKey();
  plan.taskDone[today] = plan.taskDone[today] || {};
  if (checked) plan.taskDone[today][id] = 1; else delete plan.taskDone[today][id];
  if (id.startsWith('guide-')) { if (checked) plan.guideDone[id.slice(6)] = today; else delete plan.guideDone[id.slice(6)]; }
  saveStudyPlan(plan);
  if (currentView === 'plan') renderPlan(); else if (currentView === 'home') views.home();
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
    screening = null; renderPlan(); return;
  }
  const q = screening.qs[screening.idx];
  area.innerHTML = `<p class="muted">快篩 ${screening.idx+1}/${screening.qs.length} · ${q.kind}</p>
    <p class="question">${esc(q.prompt)}</p>
    ${q.speakText ? `<div class="btn-row"><button class="btn-primary" onclick="speak(screening.qs[screening.idx].speakText)">🔊 播放問題</button></div>` : ''}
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
    renderPlan();
  });
}
function setReminder(patch) { saveStudyReminder({ ...studyReminder(), ...patch }); renderPlan(); }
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
function renderPlan() {
  const plan = studyPlan(), r = studyReminder();
  if (!plan) {
    main.innerHTML = planExpectedHtml() + `<div class="card"><h2>選擇你的階段</h2>
      <p class="muted">10 秒自評，或做 5 分鐘快篩（12 題：字彙／文法／聽力各 4）分流。&lt;50%→A、50–79%→B、≥80%→C，可手動改。</p>
      <div class="btn-row">${Object.values(PLAN_STAGES).map(s=>
        `<button class="${planDraft.stage===s.id?'btn-primary':''}" onclick="planDraft.stage='${s.id}';renderPlan()">階段 ${s.id}：${s.band} ${s.name}</button>`).join('')}
        <button onclick="startScreening()">▶ 5 分鐘快篩</button></div>
      <div id="screeningArea"></div>
      ${planDraft.screening ? `<p class="muted">快篩 ${planDraft.screening.score}/${planDraft.screening.total}，已建議階段 ${planDraft.stage}。</p>` : ''}
      <h3 style="margin-top:16px">每日時間與學習日</h3>
      <div class="btn-row">${[30,60].map(m=>`<button class="${planDraft.minutes===m?'btn-primary':''}" onclick="planDraft.minutes=${m};renderPlan()">每日 ${m} 分鐘</button>`).join('')}</div>
      <p>${[1,2,3,4,5,6,0].map(d=>`<label class="plan-day"><input type="checkbox" ${planDraft.days.includes(d)?'checked':''} onchange="togglePlanDay(${d},this.checked)"> 週${PLAN_DAY_LABELS[d]}</label>`).join(' ')}</p>
      <p><label>目標日期（選填） <input type="date" value="${esc(planDraft.targetDate)}" onchange="planDraft.targetDate=this.value"></label></p>
      <h3>週計畫預覽（階段 ${planDraft.stage}）</h3>
      <ul>${PLAN_STAGES[planDraft.stage].mix.map(([label,pct])=>`<li>${esc(label)} ${pct}%（約 ${Math.max(5,Math.round(planDraft.minutes*pct/100))} 分鐘）</li>`).join('')}
      <li>練習攻略每週 1 步＋對應練習（10–15 分鐘，從上列配比撥出，不另加總時數）</li></ul>
      <p class="muted small">同意後才啟用提醒；提醒可暫停 7 天或完全關閉，每日最多 1 次。Email／LINE 需後端，現階段不提供、不承諾。</p>
      <div class="btn-row"><button class="btn-primary" onclick="agreePlan()">同意並開始</button></div></div>`;
    return;
  }
  const stage = PLAN_STAGES[plan.stage], checks = planExitChecks(plan), sug = planSuggestion(plan);
  const overdue = (() => { const d=new Date(); d.setDate(d.getDate()-1); const k=localDateKey(d);
    const t=planTodayTasks(plan,k), done=planTaskDoneMap(plan,k);
    return t.length && t.some(x=>!done[x.id]) ? k : ''; })();
  main.innerHTML = `<div class="card"><h2>今日任務</h2>
      ${overdue ? `<p class="muted">昨天（${overdue}）還有任務未完成，不用補打卡，今天照常進行即可。</p>` : ''}
      ${planTodayHtml(plan)}</div>
    <div class="card"><h2>週檢核與出口門檻</h2>
      <p class="muted">階段 ${plan.stage}（${stage.band} ${stage.name}）· ${esc(stage.goal)}${plan.targetDate ? ' · 目標日期 ' + esc(plan.targetDate) : ''}</p>
      <ul>${checks.map(([label,ok])=>`<li>${ok?'✅':'⬜'} ${esc(label)}</li>`).join('')}</ul>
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
        <button onclick="exportPlanIcs()">⬇ 匯出 .ics 行事曆</button>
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
  renderPlan();
}
function agreePlan() {
  saveStudyPlan({ stage:planDraft.stage, minutes:planDraft.minutes, days:planDraft.days,
    targetDate:planDraft.targetDate, startDate:localDateKey(), agreedAt:new Date().toISOString(),
    guideDone:{}, taskDone:{}, screening:planDraft.screening });
  saveStudyReminder({ ...studyReminder(), enabled:true });
  renderPlan();
}
function changePlanStage(stage) { const p=studyPlan(); if(!p)return; p.stage=stage; p.startDate=localDateKey(); saveStudyPlan(p); renderPlan(); }
function changePlanMinutes(m) { const p=studyPlan(); if(!p)return; p.minutes=m; saveStudyPlan(p); renderPlan(); }
function resetPlan() { if (!confirm('確定重設計畫？今日任務與攻略完成紀錄會清除，學習進度不受影響。')) return;
  localStorage.removeItem('studyPlan'); planDraft={stage:'A',minutes:30,days:[1,2,3,4,5],targetDate:'',screening:null}; renderPlan(); }
views.plan = renderPlan;
(function addPlanNav() {
  const panel = document.getElementById('navPanelLearn'); if (!panel || panel.querySelector('[data-view="plan"]')) return;
  const b=document.createElement('button'); b.type='button'; b.dataset.view='plan'; b.textContent='學習計畫';
  b.onclick=()=>go('plan'); panel.prepend(b);
})();
(function wrapHomePlan() {
  const orig = views.home;
  views.home = function () {
    orig();
    const plan = studyPlan();
    const html = plan
      ? `<div class="card"><h2>📅 今日任務（階段 ${plan.stage} ${PLAN_STAGES[plan.stage].band}）</h2>${planTodayHtml(plan)}
         <div class="btn-row"><button onclick="go('plan')">計畫與提醒設定</button></div></div>`
      : `<div class="card"><h2>📅 分階段學習計畫</h2>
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

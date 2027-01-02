// 階段1：純邏輯（無 DOM），app.js 與單元測試共用；localStorage key 凍結
const CONTRACTIONS = { "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "can't": 'cannot', "won't": 'will not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not', "weren't": 'were not', "haven't": 'have not', "hasn't": 'has not', "i'm": 'i am', "it's": 'it is', "that's": 'that is', "we're": 'we are', "they're": 'they are', "you're": 'you are', "i'll": 'i will', "we'll": 'we will', "i've": 'i have', "we've": 'we have', "let's": 'let us' };
const NUM_WORDS={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
const ORD_WORDS={first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,seventh:7,eighth:8,ninth:9,tenth:10,eleventh:11,twelfth:12,thirteenth:13,fourteenth:14,fifteenth:15,sixteenth:16,seventeenth:17,eighteenth:18,nineteenth:19,twentieth:20,thirtieth:30,fortieth:40,fiftieth:50,sixtieth:60,seventieth:70,eightieth:80,ninetieth:90};
const PROGRESS_KEYS = ['accent','answerMode','autoSpeak','ftWrong','gameExcluded','gameSpeakFeedback','grammarProgress','levelFilter','phraseSrs','rootsSeen','savedWords','scores','shuffleOptions','srs','theme','voiceRate','wrong','activityLog','customSentences','studyPlan','studyReminder'];
function gradeInterval(g, cur) {
  const iv = (cur && cur.interval) || 0;
  if (g === 'hard') return iv >= 4 ? 2 : 1;
  if (g === 'good') return iv >= 7 ? 5 : iv >= 3 ? 4 : 3;
  if (g === 'easy') return Math.min(Math.max(7, Math.round(iv * 2.5)), 60);
  return 0;
}
function localDateKey(d) {
  const x = d ? new Date(d) : new Date();
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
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
if (typeof module !== 'undefined' && module.exports) module.exports = { PROGRESS_KEYS, gradeInterval, localDateKey, computeStreak, normalizeDictation, dictationDiff, validateProgressPayload, applyProgressImport };

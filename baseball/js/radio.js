'use strict';
/* ===================== 라디오 중계 3: 틀기와 화면 =====================
   radio-plan.js가 짠 방송을 radio-mix.js가 도막마다 소리 파일로 만들고, 여기서 <audio> 하나로 이어 틂.
   - <audio>라서 화면을 끄거나 다른 앱을 써도 이어지고, 자물쇠 화면·이어폰 단추로 멈추고 이을 수 있음 (Media Session). 아이폰의 무음 스위치와도 상관없음
   - 지금 도막과 다음 두 도막을 미리 만들어 두고, 지난 것은 지움
   - 듣던 자리는 기기에 저장(bb_radio). 같은 씨앗으로 다시 짜서 그 자리부터 이어 들음. 게임이 바뀌어 방송이 달라졌으면 처음부터
   - 라디오 화면(kind 'rd-…')을 떠나면 저절로 멈춤
   화면 두 가지를 같은 화면 정의(S)로 만듦: 화면 보며 하기는 아래 CAREER_SK에 등록한 그림, 소리와 글로 하기는 번호 선택지와 메모 글(#note).
   화면 낭독기가 중계와 겹쳐 떠들지 않게, 듣는 동안 바뀌는 글은 알림으로 읽히지 않고 자리만 바꿈(점자 단말기로 그 줄에 두면 따라 읽을 수 있음) */
const RAD = { cfg:null, segs:[], X:null, i:0, at:0, url:{}, gen:0, vol:'mid', rate:1, a:null, on:false, want:false, wait:false, busy:false, rec:null, until:null, ret:null, max:[0, 0], msg:'', saved:0, sil:'', sess:'', job:0 };
const RAD_KEY = 'bb_radio', RAD_SET = 'bb_radio_set';
const RAD_MIN = { pitch:{ 3:15, 5:25, 7:35, 9:45 }, pa:{ 3:10, 5:15, 7:20, 9:25 } };   // 듣는 시간 어림 (분, tests/radio.js가 잼)
const RAD_RATE = [[0.85, '느리게'], [1, '보통'], [1.2, '빠르게'], [1.4, '아주 빠르게']];
const radSet = () => { const x = ls.get(RAD_SET, null) || {}, ok = k => k && (k === 'center' ? typeof CENTER !== 'undefined' && !!CENTER : TEAMS.some(t => t.key === k));
  const any = not => { const L = TEAMS.map(t => t.key).filter(k => k !== not); return L[Math.floor(Math.random() * L.length)]; };
  const a = ok(x.a) ? x.a : any(x.b), b = ok(x.b) && x.b !== a ? x.b : any(a);
  const c = { a, b, inn:[3, 5, 7, 9].includes(x.inn) ? x.inn : 3, pace: x.pace === 'pa' ? 'pa' : 'pitch', ana: ['often', 'off'].includes(x.ana) ? x.ana : 'some' };
  if(c.a !== x.a || c.b !== x.b) ls.set(RAD_SET, { ...x, ...c }); return c; };
const radPut = o => ls.set(RAD_SET, { ...(ls.get(RAD_SET, null) || {}), ...o });
const radNames = c => [teamInfo(c.a), teamInfo(c.b)];
const radHalf = s => `${s.inn || s.i}회${(s.top != null ? s.top : s.t) ? '초' : '말'}`;
const radHere = () => !!(UI.S && /^rd-/.test(UI.S.kind || '') && UI.S.kind !== 'rd-setup');
const radPlaying = () => RAD.on && RAD.want;
const radPace = c => c.pace === 'pa' ? '타석 위주' : '공마다';

/* ---------- 방송 준비 ---------- */
async function radPlan(cfg, gen){
  await castLoadIndex(); if(!CAST.idx || !CAST.idx.c_hello){ CAST.idx = null; CAST.idxP = null; throw new Error('녹음 목록을 받지 못함'); }
  if(!RDP.tab){ const t = await fetch(new URL('voice/radio.json', document.baseURI).href).then(r => r.json()); rdTable(t);
    // 목록에 아직 없는 새 녹음은 한 번 풀어서 길이를 잼
    const need = ['c_rd_open', 'c_rd_join1', 'c_rd_join2', 'c_rd_break1', 'c_rd_break2', 'c_rd_nohit', 'team_center', 'team_center_s', ...Array.from({ length:30 }, (_, i) => `sn_${String(i + 1).padStart(2, '0')}`)].filter(k => CAST.idx[k] && !RDP.tab[k]);
    await Promise.all(need.map(rdMeasure)); }
  if(gen !== RAD.gen) return null;
  const P = rdStart(cfg), segs = []; let s;
  while((s = rdNext(P))){ segs.push(s); await rdBreath(); if(gen !== RAD.gen) return null; }
  P.X.caps = segs.flatMap(s => s.chap.map(c => ({ cap:c[1] })));   // 결과 글의 주요 장면 (result.js)
  return { segs, X:P.X };
}
const radSig = segs => `${segs.length}:${Math.round(segs.reduce((a, s) => a + s.len * 7 + s.voice.length, 0))}`;

/* ---------- 소리 틀기 ---------- */
function radAudio(){
  if(RAD.a) return RAD.a;
  const a = RAD.a = document.createElement('audio'); a.preload = 'auto'; a.setAttribute('playsinline', ''); a.preservesPitch = true;
  RAD.sil = URL.createObjectURL(new Blob([rdWavHead(RD_HZ), new Int16Array(RD_HZ)], { type:'audio/wav' }));
  a.addEventListener('ended', radEnded);
  a.addEventListener('loadedmetadata', () => { a.playbackRate = RAD.wait || RAD.rec ? 1 : RAD.rate; if(!RAD.wait && !RAD.rec && RAD.seek != null){ try{ a.currentTime = RAD.seek; }catch(e){} RAD.seek = null; } });
  // 전화가 오거나 다른 앱이 소리를 가져가면 기기가 멈춤: 단추 모양을 맞추고 그 자리에서 기다림
  a.addEventListener('pause', () => setTimeout(() => { if(RAD.a.paused && RAD.want && !RAD.a.ended && !RAD.swap){ RAD.want = false; radSave(); radShow(); } }, 120));
  a.addEventListener('playing', () => { RAD.swap = 0; if(!RAD.want && RAD.on && !RAD.wait){ RAD.want = true; radShow(); } });
  return a;
}
function radGo(){ const a = RAD.a; if(!a || !RAD.want) return; RAD.swap = 1; const p = a.play(); if(p && p.catch) p.then(() => { RAD.swap = 0; }, e => { RAD.swap = 0; if(e && e.name === 'NotAllowedError'){ RAD.want = false; radShow(); } }); }
const radT = () => RAD.wait || RAD.rec || RAD.seek != null || !RAD.a ? RAD.at : RAD.a.currentTime;
// 도막 i의 t초로. 아직 안 만들어졌으면 소리 없는 파일을 틀어 두고 기다림 (그래야 화면이 꺼져 있어도 이어서 틀 수 있음)
function radLoad(i, t = 0){
  const a = radAudio(), s = RAD.segs[i]; if(!s) return; if(RAD.rec){ URL.revokeObjectURL(RAD.rec.u); RAD.rec = null; }
  RAD.i = i; RAD.at = Math.max(0, Math.min(t, s.len - 0.3)); const u = RAD.url[i];
  if(u){ RAD.wait = false; a.loop = false; RAD.seek = RAD.at; a.src = u.u; a.defaultPlaybackRate = a.playbackRate = RAD.rate; }
  else { RAD.wait = true; RAD.seek = null; a.loop = true; if(a.src !== RAD.sil) a.src = RAD.sil; }
  radGo(); radWork(); radTick(true);
}
async function radWork(){
  if(RAD.busy) return; RAD.busy = true;
  try{
    for(;;){
      const ok = k => RAD.url[k] && RAD.url[k].vol === RAD.vol, n = [RAD.i, RAD.i + 1, RAD.i + 2].find(k => RAD.segs[k] && !ok(k)); if(n == null || !RAD.on) break;
      const gen = RAD.gen, vol = RAD.vol, s = RAD.segs[n], stop = () => gen !== RAD.gen || vol !== RAD.vol || n < RAD.i || n > RAD.i + 2 || !RAD.on || (n !== RAD.i && !ok(RAD.i) && !!RAD.segs[RAD.i]);
      const u = await rdRender(s, RD_VOL[vol], stop); if(!u) continue;
      if(s.miss > 0.25){ URL.revokeObjectURL(u); if(n === RAD.i && RAD.wait){ RAD.want = false; RAD.a.pause(); RAD.msg = '소리 파일을 받지 못했습니다. 인터넷 연결을 확인하고 이어 듣기를 누르세요.'; radShow(); } break; }
      const old = RAD.url[n]; RAD.url[n] = { u, vol }; RAD.msg = '';
      if(n === RAD.i && !RAD.rec){ const t = radT(); radSwapIn(n, t); }
      if(old) setTimeout(() => URL.revokeObjectURL(old.u), 500);
      Object.keys(RAD.url).forEach(k => { if(+k < RAD.i - 1 || +k > RAD.i + 2){ URL.revokeObjectURL(RAD.url[k].u); delete RAD.url[k]; } });
    }
  } finally { RAD.busy = false; }
}
function radSwapIn(n, t){ const was = RAD.wait; RAD.wait = false; const a = RAD.a; RAD.at = t; RAD.seek = t; a.loop = false; a.src = RAD.url[n].u; a.defaultPlaybackRate = a.playbackRate = RAD.rate; radGo(); if(was) radTick(true); }
function radClear(){ Object.values(RAD.url).forEach(x => URL.revokeObjectURL(x.u)); RAD.url = {}; }
function radEnded(){
  if(RAD.rec){ const r = RAD.rec; RAD.want = r.was; radLoad(r.i, r.t); radShow(); return; }
  if(RAD.wait) return;
  if(RAD.until) return radUntil();
  if(RAD.i + 1 < RAD.segs.length){ RAD.max = [RAD.i + 1, 0]; radLoad(RAD.i + 1, 0); return; }
  radFinish();
}
function radFinish(){
  RAD.on = false; RAD.want = false; RAD.done = true; radClear(); ls.del ? ls.del(RAD_KEY) : ls.set(RAD_KEY, null); if(RAD.a) RAD.a.pause();
  radMedia(); if(typeof keepAwake === 'function') keepAwake(); if(radHere()) go(radEndScreen, 'auto');
}

/* ---------- 조작 ---------- */
function radToggle(){ if(!RAD.on) return; const a = RAD.a; if(RAD.want){ RAD.want = false; a.pause(); radSave(); } else { RAD.want = true; RAD.msg = ''; if(!RAD.url[RAD.i] && !RAD.rec) radLoad(RAD.i, RAD.at); else radGo(); } radShow(); }
function radPause(){ if(!RAD.a) return; RAD.want = false; RAD.a.pause(); radSave(); }
function radSeek(d){
  if(!RAD.on) return; let i = RAD.i, t = radT() + d; RAD.until = null;
  if(t < 0){ if(i > 0){ i--; t = Math.max(0, RAD.segs[i].len + t); } else t = 0; } else if(t > RAD.segs[i].len - 0.5){ if(i + 1 < RAD.segs.length){ i++; t = 0; } else t = RAD.segs[i].len - 1; }
  if(i === RAD.i && !RAD.wait && !RAD.rec && RAD.url[i]){ RAD.at = t; if(RAD.a.readyState) RAD.a.currentTime = t; else RAD.seek = t; radTick(true); } else radLoad(i, t);
}
const radHeads = () => RAD.segs.map((s, i) => s.part ? -1 : i).filter(i => i >= 0);
// 이닝 옮기기(반 이닝씩). -1: 이번 공격의 처음(처음 4초 안이면 그 앞 공격), 1: 다음 공격
function radInn(d){
  if(!RAD.on) return; const H = radHeads(), k = H.filter(i => i <= RAD.i).length - 1; RAD.until = null;
  if(d > 0){ if(k + 1 < H.length){ radMax(H[k + 1], 0); radLoad(H[k + 1], 0); } else if(VIEW.a11y) speak('마지막 공격입니다.'); return; }
  radLoad(RAD.i > H[k] || radT() > 4 ? H[k] : H[Math.max(0, k - 1)], 0);
}
function radMax(i, t){ if(i > RAD.max[0] || (i === RAD.max[0] && t > RAD.max[1])) RAD.max = [i, t]; }
function radVol(v){ if(!RD_VOL[v] && v !== 'off' || v === RAD.vol) return; RAD.vol = v; radPut({ vol:v }); radWork(); }
function radRate(r){ RAD.rate = r; radPut({ rate:r }); if(RAD.a && !RAD.rec){ RAD.a.defaultPlaybackRate = RAD.a.playbackRate = r; } radMedia(); }
// 지금 상황을 캐스터 목소리로 한 번에: 몇 회, 점수, 아웃, 주자, 볼카운트, 타자. 끝나면 듣던 자리로 돌아감 (멈춰 있었으면 그대로 멈춤)
async function radRecap(){
  if(!RAD.on || RAD.rec || RAD.wait) return; const s = radSnap(), r = s.r, was = RAD.want, at = radT(), i = RAD.i, gen = RAD.gen, k = t => rdTeam(RAD.X.teams[t]);
  const M = { seg:{ inn:1, top:true, part:0, voice:[], fx:[], len:1 }, vEnd:0.15 }, w = r[0] >= r[1] ? 0 : 1;
  rdSay(M, 0, s.over ? 'end' : [`inn_${Math.min(12, s.i)}${s.t ? 't' : 'b'}`, k(s.t ? 0 : 1), 'j_attack']);
  rdSay(M, 0.35, 'j_score', numClip(r[w]), 'j_vs', numClip(r[1 - w]), r[0] === r[1] ? 'j_tie' : [k(w), 'j_lead']);
  if(!s.over){ rdSay(M, 0.35, s.o ? `out_${s.o}` : 'out_0', s.on.some(Boolean) ? runClip(s.on.map(x => x ? 1 : null)) : 'run_none'); rdSay(M, 0.3, rdCount({ balls:s.b, strikes:s.s })); rdSay(M, 0.35, `bat_${s.n}`); }
  M.seg.len = M.vEnd + 0.5;
  RAD.at = at; const u = await rdRender(M.seg, 0, () => gen !== RAD.gen || !RAD.on); if(!u || i !== RAD.i || RAD.rec) return;
  RAD.at = radT(); RAD.rec = { i, t: Math.max(0, RAD.at - 1.5), was, u }; RAD.want = true; RAD.a.loop = false; RAD.a.src = u; RAD.a.defaultPlaybackRate = RAD.a.playbackRate = 1; radGo(); radShow();
}
/* 명장면: 이미 들은 데까지만 보여 줌(결과를 미리 알리지 않게). 들은 뒤에는 듣던 자리로 */
function radChaps(all){
  const out = [], [mi, mt] = RAD.max;
  RAD.segs.forEach((s, i) => s.chap.forEach(([t, cap]) => { if(all || i < mi || (i === mi && t + 8 < mt)) out.push({ i, t, cap: cap.replace(/^\d+회[초말] · /, ''), h: radHalf(s) }); }));
  return out;
}
// 주요 장면 몇 개만: 끝내기·홈런·타점이 먼저, 모자라면 나머지. 보여 줄 때는 나온 순서대로
function radBest(L, n){ const w = c => /끝내기/.test(c.cap) ? 4 : /홈런/.test(c.cap) ? 3 : /타점|득점/.test(c.cap) ? 2 : 1; return L.map((c, i) => [c, i]).sort((a, b) => w(b[0]) - w(a[0]) || b[1] - a[1]).slice(0, n).sort((a, b) => a[1] - b[1]).map(x => x[0]); }
function radChap(c){ if(!c) return; RAD.ret = RAD.done ? 'end' : RAD.ret && RAD.until ? RAD.ret : [RAD.i, radT()]; RAD.on = true; RAD.want = true; RAD.until = [c.i, c.t + 20]; radLoad(c.i, c.t); }
function radUntil(){ const r = RAD.ret; RAD.until = null; RAD.ret = null; if(r === 'end'){ RAD.on = false; RAD.want = false; RAD.a.pause(); radShow(); return; } if(r) radLoad(r[0], r[1]); }

/* ---------- 지금 자리의 상황·말 ---------- */
function radSnap(){ const s = RAD.segs[RAD.i], t = radT() + 0.05; let x = s.snap[0]; for(const y of s.snap) if(y[0] <= t) x = y; return x[1]; }
// 말하고 있는 문장: 조각들을 사람과 사이로 묶어 한 줄로
function radCaps(s){
  if(s.cap) return s.cap; const L = []; 
  s.voice.forEach(([n, t]) => { const x = RDP.tab[n]; if(!x) return; const a = t + x[1], e = t + x[0] - x[2], w = rdWho(n), P = L[L.length - 1];
    if(P && P.w === w && a - P.e < 0.34 && P.x.length + x[3].length < 40){ P.e = e; P.x += ' ' + x[3]; } else L.push({ t:a, e, w, x:x[3] }); });
  L.forEach(c => { c.x = c.x.replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1').trim(); }); return s.cap = L;
}
function radCap(){ const s = RAD.segs[RAD.i], t = radT(); let c = null; for(const x of radCaps(s)) if(x.t <= t + 0.05) c = x; else break; return c; }
// 지금까지의 기록(선수 이름이 있는 글)
function radLog(){ const out = [], [mi, mt] = RAD.done ? [1e9, 0] : RAD.max; RAD.segs.forEach((s, i) => s.text.forEach(([t, x, k, l]) => { if(i < mi || (i === mi && t <= mt)) out.push({ s:x, k, l }); })); return out; }
const radSit = () => rdSitText(radSnap(), radNames(RAD.cfg).map(t => t.short));
function radNote(){ if(!RAD.segs.length) return ['방송을 준비하고 있습니다.']; const L = radLog().map(radTxt).filter(x => x.s), l = L[L.length - 1];
  if(!briefOn()) return [RAD.msg || radSit(), ...(l ? [`방금: ${l.s}`] : [])];
  const s = radSnap(), N = radNames(RAD.cfg), on = s.on.map((x, i) => x ? i + 1 : '').filter(Boolean); return [RAD.msg || (s.over ? `경기 끝. ${N[0].short} ${s.r[0]}, ${N[1].short} ${s.r[1]}.` : `${s.i}회${s.t ? '초' : '말'} ${N[0].short} ${s.r[0]}, ${N[1].short} ${s.r[1]}.`), ...(s.over ? [] : [`${s.o}아웃, ${on.length === 3 ? '만루' : on.length ? on.join(', ') + '루' : '주자 없음'}, ${s.b}-${s.s}, ${s.n}번 ${s.bn}.`]), ...(l ? [l.s] : [])]; }
const radTxt = x => briefOn() ? { s:briefLine(x.l), k:x.k } : x;

/* ---------- 자물쇠 화면과 이어폰 단추 ---------- */
function radMedia(){
  const m = navigator.mediaSession; if(!m) return;
  try{
    if(!RAD.on){ m.playbackState = 'none'; m.metadata = null; RAD.sess = ''; ['play', 'pause', 'seekbackward', 'seekforward', 'previoustrack', 'nexttrack', 'seekto', 'stop'].forEach(k => { try{ m.setActionHandler(k, null); }catch(e){} }); return; }
    const N = radNames(RAD.cfg), s = RAD.segs.length ? radSnap() : null;
    const t = s ? `${radHalf(s)}, ${N[0].short} ${s.r[0]} 대 ${s.r[1]} ${N[1].short}` : `${N[0].short} 대 ${N[1].short}`;
    if(RAD.sess !== t){
      if(!RAD.sess){ const set = (k, f) => { try{ m.setActionHandler(k, f); }catch(e){} };
        set('play', () => { if(!RAD.want) radToggle(); }); set('pause', () => { if(RAD.want) radToggle(); }); set('stop', () => { if(RAD.want) radToggle(); });
        set('seekbackward', () => radSeek(-10)); set('seekforward', () => radSeek(10)); set('previoustrack', () => radInn(-1)); set('nexttrack', () => radInn(1)); set('seekto', d => { if(d.seekTime != null) radSeek(d.seekTime - radT()); }); }
      RAD.sess = t; m.metadata = new MediaMetadata({ title:t, artist:'손잡다 야구 라디오 중계', album:`${N[0].name} 대 ${N[1].name}`, artwork:[{ src: new URL('icon-512.png', document.baseURI).href, sizes:'512x512', type:'image/png' }] });
    }
    m.playbackState = RAD.want ? 'playing' : 'paused';
    if(m.setPositionState && RAD.segs.length && !RAD.wait && !RAD.rec){ const d = RAD.segs[RAD.i].len; m.setPositionState({ duration:d, position: Math.min(d, Math.max(0, radT())), playbackRate:RAD.rate }); }
  }catch(e){}
}

/* ---------- 저장과 이어 듣기 ---------- */
function radSave(){ if(!RAD.on || !RAD.segs.length || RAD.until) return; RAD.saved = Date.now(); ls.set(RAD_KEY, { cfg:RAD.cfg, i:RAD.i, t:Math.round(radT() * 10) / 10, max:RAD.max, sig:radSig(RAD.segs), h:radHalf(RAD.segs[RAD.i]) }); }
function radSaved(){ const x = ls.get(RAD_KEY, null); return x && x.cfg && teamInfo(x.cfg.a) && teamInfo(x.cfg.b) && (x.cfg.a !== 'center' && x.cfg.b !== 'center' || (typeof CENTER !== 'undefined' && CENTER)) ? x : null; }
// 누르는 순간 안에서 소리를 열어야 휴대폰이 허락하므로, 먼저 소리 없는 파일을 틀고 나서 방송을 짬
async function radBegin(cfg, pos, via){
  const gen = ++RAD.gen, s0 = ls.get(RAD_SET, null) || {}; radClear();
  Object.assign(RAD, { cfg, segs:[], X:null, i:0, at:0, on:true, want:true, wait:true, rec:null, until:null, ret:null, done:false, max:[0, 0], msg:'', sess:'', vol: s0.vol && s0.vol in RD_VOL ? s0.vol : 'mid', rate: RAD_RATE.some(r => r[0] === s0.rate) ? s0.rate : 1 });
  const a = radAudio(); a.loop = true; a.src = RAD.sil; radGo();
  try{ if(typeof wakeLock !== 'undefined' && wakeLock) wakeLock.release(); }catch(e){}   // 듣는 동안은 화면이 저절로 꺼져도 됨
  go(radPlayScreen, 'init'); radMedia();
  if(via === 'click' && VIEW.a11y) setTimeout(() => $('#q').focus({ preventScroll:true }), 40);
  // 화면을 읽어 줄 낭독기가 없으면(기기 음성·녹음 안내) 단추를 한 번 알려 주고 시작
  const tell = selfVoice() && VIEW.a11y && !RAD.told ? '1번은 멈추기와 이어 듣기, 2번은 지금 상황, 3번은 10초 뒤로입니다.' : '';
  if(tell){ RAD.told = true; selfSay(tell); }
  const t0 = performance.now(); let r = null;
  try{ r = await radPlan(cfg, gen); }catch(e){ console.warn('라디오 방송 짜기 실패', e); }
  if(gen !== RAD.gen) return;
  if(!r || !r.segs.length){ RAD.on = false; RAD.want = false; a.pause(); radMedia(); go(radioScreen, 'init'); return stay('방송을 준비하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'); }
  if(tell) while(performance.now() - t0 < 9000 && ((typeof GUIDE !== 'undefined' && (GUIDE.src || GUIDE.utt || GUIDE.q.length)) || performance.now() - t0 < 1200 || (SET.voice === 'tts' && ttsOK() && speechSynthesis.speaking))) await new Promise(f => setTimeout(f, 200));
  if(gen !== RAD.gen) return;
  RAD.segs = r.segs; RAD.X = r.X; let i = 0, t = 0;
  if(pos){ if(pos.sig === radSig(r.segs) && r.segs[pos.i]){ i = pos.i; t = Math.max(0, pos.t - 3); RAD.max = Array.isArray(pos.max) ? pos.max : [i, t]; } else RAD.msg = '게임이 새로 바뀌어 이 경기는 처음부터 들려 드립니다.'; }
  radLoad(i, t); radShow();
}
function radLeave(){ if(RAD.on){ radPause(); if(RAD.until){ RAD.until = null; } } RAD.on = false; RAD.gen++; radClear(); radMedia(); if(typeof keepAwake === 'function') keepAwake(); }

/* ---------- 0.25초마다: 화면 글 바꾸기, 저장, 떠났는지 보기 ---------- */
function radTick(now){
  if(!RAD.on) return;
  if(!radHere()){ radLeave(); return; }
  if(!RAD.segs.length) return;
  const t = radT();
  if(!RAD.rec && !RAD.wait){ RAD.at = t; if(!RAD.until) radMax(RAD.i, t); if(RAD.until && RAD.i === RAD.until[0] && t >= RAD.until[1]) return radUntil(); }
  if(Date.now() - RAD.saved > 5000 && RAD.want) radSave();
  radLive(); if(now || !RAD.mt || performance.now() - RAD.mt > 1000){ RAD.mt = performance.now(); radMedia(); }
}
const radHtml = (id, h) => { const e = document.getElementById(id); if(!e || e.__h === h) return false; e.innerHTML = h; e.__h = h; return true; };
// 말 칸이 넘치면 글자를 한 단계씩 줄임
function radCapFit(){ const e = document.getElementById('rdCap'); if(!e) return; e.classList.remove('s1', 's2', 's3', 's4'); for(const c of ['s1', 's2', 's3', 's4']) if(e.scrollHeight > e.clientHeight + 1) e.classList.add(c); }
function radLive(){
  if(UI.S.kind !== 'rd-play') return;
  if(VIEW.gfx){ radHtml('rdBoard', radBoardHTML()); if(radHtml('rdCap', radCapHTML())) radCapFit(); radHtml('rdInn', radInnHTML()); return; }
  const nt = $('#note'), L = radNote(); if(nt.children.length !== L.length){ nt.innerHTML = L.map(x => `<p>${esc(x)}</p>`).join(''); nt.hidden = false; } else L.forEach((x, i) => { if(nt.children[i].textContent !== x) nt.children[i].textContent = x; });
}
// 화면을 새로 그림 (멈춤·이어 듣기처럼 단추가 바뀔 때)
function radShow(){ if(radHere()) rerender(); }
if(typeof window !== 'undefined' && window.setInterval && typeof document !== 'undefined'){
  setInterval(() => { try{ radTick(); }catch(e){ console.warn(e); } }, 250);
  document.addEventListener('visibilitychange', () => { if(document.hidden && RAD.on) radSave(); });
  window.addEventListener('pagehide', () => { if(RAD.on) radSave(); });
  document.addEventListener('keydown', e => {
    if(!RAD.on || !UI.S || UI.S.kind !== 'rd-play' || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input, textarea, button, select, #dlg.open, .chat'))) return;
    if(e.key === ' '){ e.preventDefault(); radToggle(); } else if(e.key === 'ArrowLeft'){ e.preventDefault(); radSeek(-10); } else if(e.key === 'ArrowRight'){ e.preventDefault(); radSeek(10); }
  });
}

/* ---------- 화면 정의 ---------- */
const radMins = c => `약 ${RAD_MIN[c.pace][c.inn]}분`;
function radioScreen(){
  const c = radSet(), sv = radSaved(), N = radNames(c), set = o => { radPut(o); };
  return { kind:'rd-setup', skTitle:'라디오 중계', cfg:c, saved:sv, side: RAD.side || 'a', q:'라디오로 들을 경기를 정하세요.',
    note: VIEW.a11y ? ['컴퓨터 두 팀의 경기를 라디오처럼 이어서 들려줍니다. 시작하면 화면을 꺼도 들을 수 있고, 이어폰 단추로도 멈추고 이을 수 있습니다.'] : undefined,
    back: v => go(homeScreen, v),
    set:(k, v) => { if(k === 'side'){ RAD.side = v; return; } if(k === 'team'){ const o = (RAD.side || 'a') === 'a' ? 'b' : 'a'; set(c[o] === v ? { a:c.b, b:c.a } : { [RAD.side || 'a']: v }); return; } set({ [k]: k === 'inn' ? Number(v) : v }); },
    opts:[
      { n:1, key:'start', t:'듣기 시작', s:`${N[0].short} 대 ${N[1].short}, ${c.inn}이닝, ${radPace(c)}, ${radMins(c)}`, act: v => radBegin({ ...c, seed: (Date.now() >>> 0) % 1000000007, style: SET.castStyle || null }, null, v) },
      { n:2, key:'resume', hide: !sv, t:'이어 듣기', s: sv ? `${teamInfo(sv.cfg.a).short} 대 ${teamInfo(sv.cfg.b).short}, ${sv.h}부터` : '', act: v => radBegin(sv.cfg, sv, v) },
      { n:3, key:'a', t:`원정 팀: ${N[0].name}`, act: v => go(() => radTeamScreen('a'), v) },
      { n:4, key:'b', t:`홈 팀: ${N[1].name}`, act: v => go(() => radTeamScreen('b'), v) },
      { n:5, key:'inn', t:`이닝: ${c.inn}이닝`, act: () => { set({ inn:cycle([3, 5, 7, 9], c.inn) }); stay(`${radSet().inn}이닝, ${radMins(radSet())}`); } },
      { n:6, key:'pace', t:`중계 방식: ${radPace(c)}`, s: c.pace === 'pa' ? '타석의 결과를 중심으로 빠르게 들려줍니다.' : '공 하나하나를 모두 들려줍니다.', act: () => { set({ pace: c.pace === 'pa' ? 'pitch' : 'pa' }); stay(`${radPace(radSet())}, ${radMins(radSet())}`); } },
      { n:7, key:'ana', t:`해설위원: ${{ often:'자주', some:'보통', off:'없음' }[c.ana]}`, act: () => { set({ ana:cycle(['some', 'often', 'off'], c.ana) }); stay(`해설위원 ${{ often:'자주', some:'보통', off:'없음' }[radSet().ana]}`); } },
    ] };
}
function radTeamScreen(side){
  const c = radSet(), keys = [...(typeof CENTER !== 'undefined' && CENTER ? ['center'] : []), ...TEAMS.map(t => t.key)];
  return { kind:'rd-team', skTitle:'팀 고르기', q: side === 'a' ? '원정 팀을 고르세요.' : '홈 팀을 고르세요.', back: v => go(radioScreen, v),
    opts: keys.map((k, i) => ({ n:i + 1, t: teamInfo(k).name + (c[side] === k ? ' (지금)' : ''), act: v => { const o = side === 'a' ? 'b' : 'a'; radPut(c[o] === k ? { a:c.b, b:c.a } : { [side]:k }); go(radioScreen, v); } })) };
}
function radPlayScreen(){
  const N = radNames(RAD.cfg), run = RAD.want, ready = RAD.segs.length > 0;
  return { kind:'rd-play', skTitle:'라디오 중계', q:`라디오 중계. ${N[0].short} 대 ${N[1].short}.`, note: VIEW.a11y ? radNote() : undefined, back: v => { radLeave(); go(radioScreen, v); },
    opts:[
      { n:1, key:'pp', t: run ? '멈추기' : '이어 듣기', act: () => radToggle() },
      { n:2, key:'sit', hide: !ready, t:'지금 상황 듣기', s:'이닝, 점수, 아웃, 주자, 볼카운트를 말해 주고 중계를 이어 갑니다.', act: () => radRecap() },
      { n:3, key:'b10', hide: !ready, t:'10초 뒤로', act: () => radSeek(-10) },
      { n:4, key:'f10', hide: !ready, t:'10초 앞으로', act: () => radSeek(10) },
      { n:5, key:'prev', hide: !ready, t:'이번 공격 처음부터', s:'공격이 막 시작됐을 때 누르면 그 앞 공격으로 갑니다.', act: () => radInn(-1) },
      { n:6, key:'next', hide: !ready, t:'다음 공격으로', act: () => radInn(1) },
      { n:7, key:'log', hide: !ready, t:'기록 읽기', s:'지금까지 나온 결과를 선수 이름과 함께 글로 봅니다.', act: v => go(radLogScreen, v) },
      { n:8, key:'hl', hide: !ready, t:'명장면 다시 듣기', act: v => go(radHlScreen, v) },
      { n:9, key:'snd', t:'소리와 빠르기', s:`관중과 응원 ${RD_VOLN[RAD.vol]}, 빠르기 ${(RAD_RATE.find(r => r[0] === RAD.rate) || RAD_RATE[1])[1]}`, act: v => go(radSndScreen, v) },
      { n:10, key:'quit', t:'그만 듣기', s:'들은 자리를 저장합니다. 나중에 이어 들을 수 있습니다.', act: v => { radLeave(); go(radioScreen, v); } },
    ] };
}
const radBackOpt = (n, t = '라디오로 돌아가기') => ({ n, key:'bk', t, act: v => go(RAD.done && !RAD.until ? radEndScreen : radPlayScreen, v) });
const radBack = v => go(RAD.done ? radEndScreen : radPlayScreen, v);
function radSndScreen(){
  const rn = (RAD_RATE.find(r => r[0] === RAD.rate) || RAD_RATE[1])[1];
  return { kind:'rd-snd', skTitle:'소리와 빠르기', q:'소리와 빠르기를 정하세요. 듣는 동안 바로 바뀝니다.', back: radBack, set:(k, v) => { if(k === 'vol') radVol(v); else radRate(Number(v)); }, opts:[
    { n:1, t:`관중과 응원 소리: ${RD_VOLN[RAD.vol]}`, s:'작게나 끔으로 하면 중계하는 말이 더 또렷하게 들립니다.', act: () => { radVol(cycle(['mid', 'big', 'off', 'low'], RAD.vol)); stay(`관중과 응원 ${RD_VOLN[RAD.vol]}`); } },
    { n:2, t:`빠르기: ${rn}`, act: () => { radRate(cycle(RAD_RATE.map(r => r[0]), RAD.rate)); stay(`빠르기 ${RAD_RATE.find(r => r[0] === RAD.rate)[1]}`); } },
    radBackOpt(3),
  ] };
}
function radHlScreen(){
  const L = (VIEW.gfx ? radBest(radChaps(RAD.done), 8) : radChaps(RAD.done).slice(-12)).reverse();
  return { kind:'rd-hl', skTitle:'명장면', list:L, q: L.length ? '다시 들을 장면을 고르세요.' : '아직 명장면이 없습니다. 득점이나 홈런이 나오면 여기에 모입니다.', back: radBack, opts:[
    ...L.map((c, i) => ({ n:i + 1, key:'h' + i, t:`${c.h}, ${c.cap}`, act: v => { radChap(c); go(RAD.done ? radHlScreen : radPlayScreen, v === 'click' ? 'init' : 'init'); } })), radBackOpt(L.length + 1)] };
}
function radLogScreen(){
  const L = radLog();
  return { kind:'rd-log', skTitle:'기록', q:`지금까지 기록 ${L.length}줄입니다. 맨 위가 가장 최근입니다.`, say: L.map(radTxt).filter(x => x.s).slice(-60).reverse(), back: radBack, opts:[radBackOpt(1)] };
}
function radEndScreen(){
  const N = radNames(RAD.cfg), r = RAD.X.teams.map(runsOf), w = r[0] === r[1] ? '비겼습니다' : `${N[r[0] > r[1] ? 0 : 1].name} 승리`, L = radChaps(true);
  return { kind:'rd-end', skTitle:'중계 끝', q:`중계가 끝났습니다. ${N[0].short} ${r[0]} 대 ${r[1]} ${N[1].short}, ${w}.`, back: v => go(radioScreen, v), opts:[
    { n:1, key:'new', t:'다른 경기 듣기', act: v => go(radioScreen, v) },
    { n:2, key:'hl', hide: !L.length, t:'명장면 다시 듣기', s:`${L.length}개`, act: v => go(radHlScreen, v) },
    { n:3, key:'log', t:'기록 읽기', act: v => go(radLogScreen, v) },
    { n:4, key:'again', t:'처음부터 다시 듣기', act: v => radBegin(RAD.cfg, null, v) },
    { n:5, key:'send', hide: typeof resultShare !== 'function', t:'결과를 글로 보내기', s:'점수와 주요 장면을 카카오톡이나 문자로 보냅니다.', act: v => resultShare(RAD.X, v) },
    { n:6, key:'home', t:'처음 화면으로', act: v => go(homeScreen, v) },
  ] };
}

/* ---------- 화면 보며 하기 그림 ---------- */
const radO = (S, k) => (S.opts || []).find(o => o.key === k && !o.hide);
const radPic = (i, c) => sheetPic('icons-ext', i, c);
function radSetupSkin(S){
  const c = S.cfg, N = radNames(c), keys = [...(typeof CENTER !== 'undefined' && CENTER ? ['center'] : []), ...TEAMS.map(t => t.key)];
  const slot = (k, T, lab) => `<button type="button" class="rd-sl${S.side === k ? ' on' : ''}" data-sk="set" data-k="side" data-v="${k}" aria-pressed="${S.side === k}" style="--tc:${T.color}">${emb(T, 'big')}<span><small>${lab}</small><b>${esc(T.short)}</b></span></button>`;
  const re = radO(S, 'resume'), go1 = radO(S, 'start');
  return `<div class="rd rd-su">
    <div class="rd-vs">${slot('a', N[0], '원정')}<i aria-hidden="true">VS</i>${slot('b', N[1], '홈')}</div>
    ${suTeams(keys, c[S.side], 'team')}
    <div class="rd-segs">${suSeg('이닝', 'inn', [3, 5, 7, 9].map(n => [n, n + '회', RAD_MIN[c.pace][n] + '분']), c.inn)}
      <div class="rd-two">${suSeg('중계', 'pace', [['pitch', '공마다'], ['pa', '타석 위주']], c.pace)}${suSeg('해설', 'ana', [['off', '없음'], ['some', '보통'], ['often', '자주']], c.ana)}</div></div>
    <div class="rd-go${re ? ' two' : ''}">${re ? `<button type="button" class="rd-re" data-sk="opt" data-n="${re.n}">${sheetPic('icons-op', 14, 'gico')}<span><b>이어 듣기</b><small>${esc(teamInfo(S.saved.cfg.a).short)} 대 ${esc(teamInfo(S.saved.cfg.b).short)} ${esc(S.saved.h)}</small></span></button>` : ''}
      <button type="button" class="crplay" data-sk="opt" data-n="${go1.n}"><span class="pp">▶</span><span><b>듣기 시작</b><small>${esc(radMins(c))}</small></span></button></div></div>`;
}
const radNm = T => `<b class="${T.short.length > 4 ? 'l5' : T.short.length > 3 ? 'l4' : ''}">${esc(T.short)}</b>`;   // 긴 팀 이름은 글자를 줄여 다 보이게
const radLamp = (l, n, max, c) => `<span class="rd-lp ${c}"><b>${l}</b>${Array.from({ length:max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
function radBoardHTML(){
  const N = radNames(RAD.cfg); if(!RAD.segs.length) return `<div class="rd-sc">${[0, 1].map(k => `<span class="rd-tm">${emb(N[k], 'big')}${radNm(N[k])}</span>`).join('<span class="rd-in"><strong>준비 중</strong></span>')}</div>`;
  const s = radSnap(), tm = k => `<span class="rd-tm${!s.over && (s.t ? 0 : 1) === k ? ' at' : ''}">${emb(N[k], 'big')}${radNm(N[k])}</span><strong class="rd-r">${s.r[k]}</strong>`;
  const t1 = tm(1).replace(/^(.*<\/span>)(<strong.*)$/, '$2$1');
  return `<div class="rd-sc">${tm(0)}<span class="rd-in"><strong>${s.over ? '경기 끝' : radHalf(s)}</strong></span>${t1}</div>
    <div class="rd-st"><span class="rd-dia" role="img" aria-label="${s.on.some(Boolean) ? '주자 ' + s.on.map((x, i) => x ? i + 1 + '루' : '').filter(Boolean).join(', ') : '주자 없음'}"><i class="b2${s.on[1] ? ' on' : ''}"></i><i class="b3${s.on[2] ? ' on' : ''}"></i><i class="b1${s.on[0] ? ' on' : ''}"></i></span>
      <span class="rd-ls">${radLamp('B', s.b, 3, 'b')}${radLamp('S', s.s, 2, 's')}${radLamp('O', s.o, 2, 'o')}</span>
      <span class="rd-bp">${s.over ? '' : `<span><small>타자 ${s.n}번</small><b>${esc(s.bn)}</b></span><span><small>투수</small><b>${esc(s.pn)}</b></span>`}</span></div>`;
}
function radCapHTML(){
  if(RAD.msg) return `<p class="rd-m">${esc(RAD.msg)}</p>`;
  if(!RAD.segs.length || RAD.wait) return '<p class="rd-m">방송을 준비하고 있습니다.</p>';
  if(RAD.rec) return `<small>지금 상황</small><p>${esc(radSit())}</p>`;
  const c = radCap(); return c ? `<small class="${c.w}">${c.w === 'a' ? '해설' : '캐스터'}</small><p>${esc(c.x)}</p>` : '<small>손잡다 야구</small><p>곧 중계를 시작합니다.</p>';
}
// 이닝 줄: 들은 데까지 점수를 보여 주고, 누르면 그 공격의 처음으로. 아직 안 들은 공격은 눌러지지 않음
function radInnHTML(){
  const C = RAD.cfg, H = radHeads(), by = {}; H.forEach(i => { const s = RAD.segs[i]; if(s.kind !== 'open') by[s.inn + (s.top ? 't' : 'b')] = i; });
  const cur = RAD.segs.length ? RAD.segs[RAD.i] : null, maxI = RAD.max[0], n = Math.max(C.inn, ...H.filter(i => i <= maxI).map(i => RAD.segs[i].inn));
  const from = Math.max(1, n - 8), N = radNames(C), cell = (k, top) => { const i = by[k + (top ? 't' : 'b')], ok = i != null && i <= maxI, on = cur && cur.kind !== 'open' && cur.inn === k && cur.top === top, past = ok && H.some(h => h > i && h <= maxI);
    const last = ok ? RAD.segs.map((s, j) => j).filter(j => RAD.segs[j].inn === k && RAD.segs[j].top === top && RAD.segs[j].kind !== 'open').pop() : 0, a = ok ? RAD.segs[i].snap[0][1].r[top ? 0 : 1] : 0, sn = ok ? RAD.segs[last].snap : null, z = past ? sn[sn.length - 1][1].r[top ? 0 : 1] - a : null;
    return `<button type="button" class="${on ? 'on' : ok ? 'ok' : ''}" data-rd="${ok ? i : ''}" ${ok ? '' : 'disabled'} aria-label="${k}회${top ? '초' : '말'}${z != null ? ` ${z}점` : ''}">${z != null ? z : on ? '●' : ''}</button>`; };
  const ks = Array.from({ length:n - from + 1 }, (_, i) => i + from);
  return `<div class="rd-tb" style="--n:${ks.length}"><span></span>${ks.map(k => `<em>${k}</em>`).join('')}${[true, false].map(top => `<span>${esc(N[top ? 0 : 1].short)}</span>${ks.map(k => cell(k, top)).join('')}`).join('')}</div>`;
}
function radPlaySkin(S){
  const b = (k, cls, h, lab) => { const o = radO(S, k); return o ? `<button type="button" class="${cls}" data-sk="opt" data-n="${o.n}" aria-label="${esc(lab || o.t)}">${h}</button>` : `<button type="button" class="${cls}" disabled aria-label="${esc(lab || '')}">${h}</button>`; };
  const t = (k, pic, lab) => { const o = radO(S, k); return `<button type="button" class="hb-b"${o ? ` data-sk="opt" data-n="${o.n}"` : ' disabled'}>${pic}<b>${lab}</b></button>`; };
  return `<div class="rd rd-pl">
    <div class="rd-bd"><div id="rdBoard">${radBoardHTML()}</div></div>
    <div class="rd-cp" id="rdCap">${radCapHTML()}</div>
    <div class="rd-sd"><div id="rdInn">${radInnHTML()}</div>
    <div class="rd-tr">${b('prev', 'rd-t', `${skIco('next', 'fl')}<small>이전 공격</small>`, '이번 공격 처음부터')}${b('b10', 'rd-t', '<b>-10</b><small>초</small>', '10초 뒤로')}${b('pp', 'rd-t pp' + (RAD.want ? ' run' : ''), skIco(RAD.want ? 'pause' : 'play'), RAD.want ? '멈추기' : '이어 듣기')}${b('f10', 'rd-t', '<b>+10</b><small>초</small>', '10초 앞으로')}${b('next', 'rd-t', `${skIco('next')}<small>다음 공격</small>`, '다음 공격으로')}</div>
    <div class="hb c4">${t('sit', radPic(0, 'gico'), '지금 상황')}${t('hl', sheetPic('awards', 7, 'gico'), '명장면')}${t('log', sheetPic('icons-op', 11, 'gico'), '기록')}${t('snd', sheetPic('icons-ui', 6, 'gico'), '소리')}</div></div></div>`;
}
function radSndSkin(S){
  const o = radO(S, 'bk');
  return `<div class="rd rd-sn"><div class="su panel">${suSeg('관중과 응원 소리', 'vol', ['off', 'low', 'mid', 'big'].map(k => [k, RD_VOLN[k]]), RAD.vol)}${suSeg('빠르기', 'rate', RAD_RATE.map(([v, n]) => [v, n.replace('아주 빠르게', '더 빠르게')]), RAD.rate)}</div>
    <p class="rd-nt">말소리를 더 또렷하게 듣고 싶으면 관중과 응원을 작게 해 보세요.</p>
    <button type="button" class="crplay" data-sk="opt" data-n="${o.n}"><span class="pp">▶</span><span><b>라디오로</b></span></button></div>`;
}
function radHlSkin(S){
  const o = radO(S, 'bk');
  return `<div class="rd rd-hl">${S.list.length ? `<div class="rd-hg">${S.list.map((c, i) => `<button type="button" class="card rd-hc" data-sk="opt" data-n="${i + 1}"><i>${esc(c.h)}</i><b>${esc(c.cap)}</b><span aria-hidden="true">▶</span></button>`).join('')}</div>` : `<div class="rd-em">${sheetPic('awards', 7, 'gico')}<p>아직 명장면이 없습니다.<br>득점이나 홈런이 나오면 여기에 모입니다.</p></div>`}
    <button type="button" class="crplay" data-sk="opt" data-n="${o.n}"><span class="pp">▶</span><span><b>${RAD.done ? '돌아가기' : '라디오로'}</b></span></button></div>`;
}
function radEndSkin(S){
  const N = radNames(RAD.cfg), T = RAD.X.teams, r = T.map(runsOf), n = Math.max(RAD.X.innings, ...T.map(t => t.R.length)), ks = Array.from({ length:n }, (_, i) => i).slice(-9), w = r[0] === r[1] ? -1 : r[0] > r[1] ? 0 : 1;
  const row = k => `<tr><th>${emb(N[k], 'sm')}${esc(N[k].short)}</th>${ks.map(i => `<td>${T[k].R[i] != null ? T[k].R[i] : ''}</td>`).join('')}<td class="r">${r[k]}</td><td>${T[k].H}</td><td>${T[k].E}</td></tr>`;
  const t = (k, pic, lab, c = '') => { const o = radO(S, k); return o ? `<button type="button" class="hb-b ${c}" data-sk="opt" data-n="${o.n}">${pic}<b>${lab}</b></button>` : ''; };
  const L = radBest(radChaps(true), 3);
  return `<div class="rd rd-ed"><div class="rd-bd"><div class="rd-sc"><span class="rd-tm${w === 0 ? ' at' : ''}">${emb(N[0], 'big')}${radNm(N[0])}</span><strong class="rd-r">${r[0]}</strong><span class="rd-in"><strong>${w < 0 ? '무승부' : '경기 끝'}</strong></span><strong class="rd-r">${r[1]}</strong><span class="rd-tm${w === 1 ? ' at' : ''}">${emb(N[1], 'big')}${radNm(N[1])}</span></div></div>
    <div class="ls-wrap"><table class="ls${ks.length > 5 ? ' n9' : ''}"><thead><tr><th></th>${ks.map(i => `<th>${i + 1}</th>`).join('')}<th class="r">R</th><th>H</th><th>E</th></tr></thead><tbody>${row(0)}${row(1)}</tbody></table></div>
    ${L.length ? `<ol class="rd-top">${L.map(c => `<li><i>${esc(c.h)}</i><b>${esc(c.cap)}</b></li>`).join('')}</ol>` : ''}
    <div class="hb c3 act">${t('send', sheetPic('icons-life', 12, 'gico'), '결과 보내기', 'pri')}${t('hl', sheetPic('awards', 7, 'gico'), '명장면')}${t('log', sheetPic('icons-op', 11, 'gico'), '기록')}${t('again', sheetPic('icons-op', 14, 'gico'), '다시 듣기')}${t('new', radPic(2, 'gico'), '다른 경기')}${t('home', sheetPic('icons-ui', 0, 'gico'), '처음 화면')}</div></div>`;
}
function radLogSkin(S){ const o = radO(S, 'bk'); return `<div class="rd rd-lg">${S.say.length ? listHTML(S.say) : '<div class="rd-em"><p>아직 기록이 없습니다.</p></div>'}<button type="button" class="crplay" data-sk="opt" data-n="${o.n}"><span class="pp">▶</span><span><b>${RAD.done ? '돌아가기' : '라디오로'}</b></span></button></div>`; }
if(typeof CAREER_SK !== 'undefined') Object.assign(CAREER_SK, { 'rd-setup':radSetupSkin, 'rd-play':radPlaySkin, 'rd-snd':radSndSkin, 'rd-hl':radHlSkin, 'rd-end':radEndSkin, 'rd-log':radLogSkin });
if(typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-rd]'); if(b && b.dataset.rd && RAD.on){ RAD.until = null; radLoad(+b.dataset.rd, 0); } });

'use strict';
/* ===================== 배경음악 =====================
   경기 밖에서만 틂: 처음 화면·경기 준비·온라인 대기실·리그·내 구단·미니게임 목록은 main(Play Ball), 선수 육성은 career(Late Practice).
   경기(관전·상황 도전·미니게임 한 판 포함)가 시작되면 3초쯤에 걸쳐 사그라들고, 끝나면 중계가 말을 마친 뒤 천천히 돌아옴.
   - 화면 보며 하기는 노래(-vocal), 소리와 글로 하기이거나 읽어 주기를 켰으면 가사가 읽는 말과 겹치지 않게 연주곡(-inst). 두 판은 박자가 같아 바꿔도 이어짐
   - 안내·중계·음성 대화가 나오는 동안 작아짐. 화면 낭독기가 언제 읽는지는 다 알 수 없어서, 소리와 글로 하기는 늘 절반 크기
   - 무엇을 틀지(bgmWant)는 지금 상태(G·UI.S)만 보고 정함: 경기로 들어가는 길이 여럿이어도 따로 부를 필요가 없음

   ---------- 트는 방법 ----------
   노래 한 곡을 통째로 풀면 65MB라 휴대폰에 무거움. 파일(bgm/*.mp3)은 프레임 하나가 꼭 384바이트·0.024초이고 프레임끼리 데이터를 빌리지 않게 만들어 둠(tools/bgm_build.sh).
   그래서 15.36초씩 잘라 그때그때 풀고, 소리 시계에 맞춰 빈틈없이 이어 붙임. 조각마다 앞 3프레임은 버림(푸는 프로그램마다 다른 처음 밀림이 모든 조각에서 같아짐).
   끝나면 마디 수에 딱 맞는 때(len)에 처음 조각을 겹쳐 걸어 박자가 끊기지 않음. 지금 것과 다음 것만 풀어 둠(한 조각 약 6MB).
   <audio>를 쓰지 않는 까닭: 아이폰에서 크기를 못 바꾸고, 반복할 때 틈이 나고, 휴대폰 알림 창에 재생 단추가 뜸 */
const BGM_FR = 384, BGM_FS = 0.024, BGM_PRE = 3, BGM_N = 640, BGM_SL = BGM_N * BGM_FS, BGM_X = BGM_FS;
// n: 파일의 프레임 수 · len: 반복 길이(초) = 마디 × 4박 × 60 ÷ 빠르기
const BGM_SONG = { main:{ n:6963, len: 76 * 4 * 60 / 110 }, career:{ n:6863, len: 60 * 4 * 60 / 88 } };
const BGM_LV = { big:0.5, mid:0.3, low:0.15, off:0 }, BGM_NAME = { big:'크게', mid:'보통', low:'작게', off:'끔' };
const BGM = { v:null, offAt:0, area:'main', data:{}, pos:{}, bus:null, lv:0, why:'', overG:null, overAt:0, hear:null, hearAt:0, lastWhy:'' };
const bgmSet = () => BGM_LV[SET.bgm] != null ? SET.bgm : 'mid';
// 노래가 아니라 연주곡을 쓰는 때
const bgmInst = () => VIEW.a11y || SET.voice !== 'off';

/* ---------- 지금 무엇을 틀지 ---------- */
// 캐스터·해설이 말하는 중인지
const bgmCast = () => { const c = SFX.ctx; return !!c && typeof CAST !== 'undefined' && CAST.src.length > 0 && CAST.until > c.currentTime; };
// 선수 육성 안인지. 육성과 리그가 같이 쓰는 화면이 많아서, 첫 화면들에서만 정하고 나머지는 들어온 곳을 그대로 이어 감
function bgmArea(S){
  const k = S.kind || '', g = typeof G !== 'undefined' ? G : null;
  if(S.hero || k === 'lg-home') BGM.area = 'main';
  else if(g && (g.career || g.focus)) BGM.area = 'career';
  else if(typeof LSRC !== 'undefined' && LSRC === 'career' && (/^(cr-|sg-)/.test(k) || (typeof careerHome === 'function' && UI.make === careerHome))) BGM.area = 'career';
  return BGM.area;
}
// 틀 곡 이름('main-vocal' 등). 틀지 않을 때는 ''이고 BGM.why에 까닭(off·hide·match)
function bgmWant(){
  const S = UI.S; BGM.why = '';
  if(!S || !SET.view || bgmSet() === 'off'){ BGM.why = 'off'; return ''; }
  const a = bgmArea(S), k = S.kind || '', g = typeof G !== 'undefined' ? G : null;
  if(document.hidden){ BGM.why = 'hide'; return ''; }
  if(typeof RAD !== 'undefined' && RAD.on){ BGM.why = 'match'; return ''; }   // 라디오 중계를 듣는 동안 (radio.js)
  // 경기 중: 더 보기·설정을 열어도 경기 중. 감독 모드의 경기 전 준비(G.pre)는 아직 시작 전이라 그대로 틂
  if(g && !g.over && !g.pre && !S.hero) BGM.why = 'match';
  else if(k === 'mg-play' || (k === 'as-derby' && S.D && !S.D.champ) || (typeof hlScreen === 'function' && UI.make === hlScreen)) BGM.why = 'match';   // 미니게임 한 판·홈런 더비·명장면 다시 보기
  else if(g && g.over && S.board){   // 경기 끝 화면: 마지막 중계와 함성이 지나간 뒤에
    if(BGM.overG !== g){ BGM.overG = g; BGM.overAt = performance.now(); }
    if(bgmCast() || performance.now() - BGM.overAt < 4000) BGM.why = 'match';
  }
  return BGM.why ? '' : `${a}-${bgmInst() ? 'inst' : 'vocal'}`;
}
// 다른 소리가 나는 동안 줄이는 정도 (1이면 그대로)
function bgmDuck(){
  const c = SFX.ctx, now = c.currentTime; let d = 1;
  if(typeof VC !== 'undefined' && VC.on) d *= 0.25;
  const guide = typeof GUIDE !== 'undefined' && !!(GUIDE.src || GUIDE.utt || GUIDE.q.length);
  let tts = false; try{ tts = selfVoice() && speechSynthesis.speaking; }catch(e){}
  if(guide || tts || bgmCast() || (typeof CHEER !== 'undefined' && CHEER.srUntil > now)) d *= 0.3;
  if(typeof RV !== 'undefined' && RV.root) d *= 0.35;   // 카드 뽑기 영상
  const h = typeof MG !== 'undefined' ? MG.hear : null;   // 미니게임 신호 소리 들어 보기 (약 8초)
  if(h !== BGM.hear){ BGM.hear = h; BGM.hearAt = now; }
  if(h && now - BGM.hearAt < 8) d *= 0.1;
  return d;
}

/* ---------- 파일과 조각 ---------- */
const bgmKey = song => song.split('-')[0];
function bgmFail(D){ D.st = 0; D.buf = null; D.got = 0; D.retry = Date.now() + 30000; }   // 못 받으면 30초 뒤에 다시. 게임은 그대로
function bgmData(song){
  const D = BGM.data[song] ||= { st:0, got:0, buf:null, bufs:{}, dec:{}, retry:0, bad:0 };
  if(D.st || Date.now() < D.retry || D.bad > 3) return D;
  const size = BGM_SONG[bgmKey(song)].n * BGM_FR; D.st = 1;
  fetch(new URL(`bgm/${song}.mp3`, document.baseURI).href).then(async r => {
    if(!r.ok) throw new Error('bgm ' + r.status);
    const out = new Uint8Array(size);
    if(r.body && r.body.getReader){   // 다 받기 전에도 앞 조각부터 틂
      D.buf = out; const rd = r.body.getReader();
      for(;;){ const x = await rd.read(); if(x.done) break; if(D.got + x.value.length > size) throw new Error('bgm size'); out.set(x.value, D.got); D.got += x.value.length; }
    } else { const a = new Uint8Array(await r.arrayBuffer()); if(a.length !== size) throw new Error('bgm size'); out.set(a); D.buf = out; D.got = size; }
    if(D.got !== size) throw new Error('bgm size');
  }).catch(() => bgmFail(D));
  return D;
}
const bgmSlices = song => Math.ceil((BGM_SONG[bgmKey(song)].n - BGM_PRE) / BGM_N);
// j번째 조각을 풀어 둔 것. 아직이면 풀기를 시작하고 null
function bgmSlice(song, j){
  const D = bgmData(song); if(D.bufs[j]) return D.bufs[j];
  const n = BGM_SONG[bgmKey(song)].n, a = j * BGM_N, b = Math.min(a + BGM_PRE + BGM_N + 3, n);
  if(!D.buf || D.dec[j] || D.got < b * BGM_FR || D.bad > 3) return null;
  const c = SFX.ctx, ab = D.buf.slice(a * BGM_FR, b * BGM_FR).buffer; D.dec[j] = true;
  new Promise((ok, no) => { const p = c.decodeAudioData(ab, ok, no); if(p && p.then) p.then(ok, no); })
    .then(x => { D.bufs[j] = x; }, () => { D.bad++; }).then(() => { delete D.dec[j]; });
  return null;
}

/* ---------- 틀기 · 이어 붙이기 · 끄기 ---------- */
function bgmBus(c){
  if(BGM.bus) return BGM.bus;
  BGM.bus = c.createGain(); BGM.bus.gain.value = 0; BGM.lv = 0;
  BGM.bus.connect(SFX.master || c.destination);   // 효과음의 압축기는 거치지 않음: 큰 효과음에 음악이 출렁이지 않게
  return BGM.bus;
}
function bgmPos(v){ const L = BGM_SONG[bgmKey(v.song)].len, p = SFX.ctx.currentTime - v.base; return ((p % L) + L) % L; }
// 다음 조각들을 미리 걸어 둠 (4초 앞까지)
function bgmFeed(v){
  const c = SFX.ctx, now = c.currentTime, I = BGM_SONG[bgmKey(v.song)], M = bgmSlices(v.song), D = bgmData(v.song);
  for(let guard = 0; guard < M; guard++){
    const ts = v.base + v.j * BGM_SL; if(ts > now + 4) break;
    const last = v.j === M - 1, len = Math.min(BGM_N + 1, I.n - BGM_PRE - v.j * BGM_N) * BGM_FS, at = Math.max(ts, now + 0.03), off = at - ts;
    if(off < (last ? len : BGM_SL) - 0.1){
      const b = bgmSlice(v.song, v.j); if(!b) break;   // 아직 받는 중이면 다음 번에. 늦으면 그만큼 건너뛴 자리부터
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.connect(g); g.connect(v.g);
      if(v.j || off > 0.001){ g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + BGM_X); }
      if(!last){ g.gain.setValueAtTime(1, ts + BGM_SL); g.gain.linearRampToValueAtTime(0, ts + BGM_SL + BGM_X); }   // 다음 조각과 같은 소리가 0.024초 겹침
      s.start(at, BGM_PRE * BGM_FS + off, len - off);
      v.src.push(s); s.onended = () => { const i = v.src.indexOf(s); if(i >= 0) v.src.splice(i, 1); };
    }
    if(last){ v.j = 0; v.base += I.len; } else v.j++;
  }
  Object.keys(D.bufs).forEach(k => { if(+k !== v.j) delete D.bufs[k]; });
  bgmSlice(v.song, v.j);   // 다음 것을 미리 풂
}
function bgmStart(song, pos, fade){
  const c = SFX.ctx, t = c.currentTime + 0.05, g = c.createGain(), v = { song, g, src:[], j: Math.floor(pos / BGM_SL), base: t - pos };
  g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(1, t + fade); g.connect(bgmBus(c));
  BGM.v = v; bgmFeed(v);
}
function bgmStop(fade){
  const v = BGM.v, c = SFX.ctx; if(!v) return; BGM.v = null;
  BGM.offAt = c.currentTime + fade;   // 응원가(cheer.js)가 이때를 기다림
  const now = c.currentTime, g = v.g.gain, x = g.value;
  BGM.pos[bgmKey(v.song)] = { p: bgmPos(v), at: Date.now() };
  g.cancelScheduledValues(now); g.setValueAtTime(x, now); g.setTargetAtTime(0, now, fade / 4);
  v.src.forEach(s => { try{ s.stop(now + fade); }catch(e){} });
  setTimeout(() => { try{ v.g.disconnect(); }catch(e){} }, fade * 1000 + 800);
  const D = BGM.data[v.song]; if(D) D.bufs = {};
}
// 잠깐 멈췄던 곡은 멈춘 자리부터, 1분 반이 넘었으면 처음부터
function bgmFrom(song){
  const v = BGM.v, k = bgmKey(song); if(v && bgmKey(v.song) === k) return bgmPos(v);   // 노래 ↔ 연주곡: 같은 자리
  const x = BGM.pos[k]; return x && Date.now() - x.at < 90000 ? x.p : 0;
}
function bgmTick(){
  const c = SFX.ctx; if(!c || c.state !== 'running') return;   // 첫 터치 전에는 소리를 만들지 않음
  const w = bgmWant(), v = BGM.v;
  if(!w){ if(v) bgmStop(BGM.why === 'match' ? 3.2 : 0.5); BGM.lastWhy = BGM.why; return; }
  const lv = BGM_LV[bgmSet()] * (VIEW.a11y ? 0.5 : 1) * bgmDuck(), B = bgmBus(c);
  if(Math.abs(lv - BGM.lv) > 0.002){ B.gain.cancelScheduledValues(c.currentTime); B.gain.setTargetAtTime(lv, c.currentTime, v && lv < BGM.lv ? 0.1 : v ? 0.6 : 0.01); BGM.lv = lv; }
  if(v && v.song === w){ bgmFeed(v); return; }
  const p = bgmFrom(w);
  if(bgmSlice(w, Math.floor(p / BGM_SL))){
    const fade = v ? 1.8 : BGM.lastWhy === 'match' ? 3 : 1.2;
    if(v) bgmStop(fade);
    bgmStart(w, p, fade); BGM.lastWhy = '';
  } else if(v) bgmFeed(v);   // 새 곡을 받는 동안은 앞 곡을 그대로
}
if(typeof window !== 'undefined' && window.setInterval && typeof document !== 'undefined'){
  const run = () => { try{ bgmTick(); }catch(e){} };
  setInterval(run, 200);
  // 휴대폰은 누르는 순간이 아니라 손을 뗄 때 소리를 켤 수 있는 기기가 있어서 그때도 켬 (speech.js는 pointerdown)
  ['pointerup', 'touchend', 'click', 'keyup'].forEach(ev => document.addEventListener(ev, () => { const c = audio(); if(c && c.state !== 'running' && c.state !== 'closed') c.resume().then(run).catch(() => {}); }, { capture:true, passive:true }));
  // 다른 앱으로 가거나 화면을 끄면 바로 조용히, 돌아오면 멈춘 자리부터
  const hush = () => { if(SFX.ctx && BGM.v) try{ bgmStop(0.2); }catch(e){} };
  document.addEventListener('visibilitychange', () => { if(document.hidden) hush(); else run(); });
  window.addEventListener('pagehide', hush);
}
/* 시험 주소(?dbg=1&bgm=1): 지금 트는 곡·응원가·자리·크기와 실제로 나가는 소리의 세기를 왼쪽 위에 적음. 세기는 소리 장치에서 재므로 귀 없이도 끊김과 사그라듦을 확인할 수 있음 */
(function(){
  if(typeof location === 'undefined' || !/[?&]dbg=1/.test(location.search) || !/[?&]bgm=1/.test(location.search)) return;
  let an = null, an2 = null, box = null; const his = [], hi2 = [], db = an => { const a = new Float32Array(an.fftSize); an.getFloatTimeDomainData(a); let s = 0; a.forEach(x => { s += x * x; }); return Math.max(-99, Math.round(10 * Math.log10(s / a.length + 1e-10))); };
  setInterval(() => {
    const c = SFX.ctx; if(!box && document.body){ box = document.createElement('div'); box.id = 'bgmDbg'; box.style.cssText = 'position:fixed;left:0;top:0;max-width:100%;z-index:99999;background:#000;color:#ff0;font:11px/1.3 monospace;padding:2px 4px;pointer-events:none'; document.body.appendChild(box); }
    if(c && BGM.bus && !an){ an = c.createAnalyser(); an.fftSize = 8192; BGM.bus.connect(an); }
    if(an){ his.push(db(an)); if(his.length > 40) his.shift(); }
    if(c && CHEER.bed && !an2){ an2 = c.createAnalyser(); an2.fftSize = 8192; CHEER.bed.connect(an2); }
    if(an2){ hi2.push(db(an2)); if(hi2.length > 24) hi2.shift(); }
    if(box) box.textContent = `BGM ${BGM.v ? BGM.v.song + ' ' + bgmPos(BGM.v).toFixed(1) : '-' + BGM.why} 크기${BGM.lv.toFixed(2)} ctx:${c ? c.state + c.sampleRate : 'X'} dB ${his.join(' ')} | 응원 ${c ? CHEER.src.filter(x => x.t0 <= c.currentTime).map(x => `${x.name}@${(c.currentTime - x.t0).toFixed(0)}×${x.g.gain.value.toFixed(2)}`).join('+') : ''} ${CHEER.key} 내팀${typeof G !== 'undefined' && G ? cheerSide() : '-'} dB ${hi2.join(' ')}`;
  }, 250);
})();

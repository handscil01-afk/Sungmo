'use strict';
/* ===================== 중계 음성 (녹음한 캐스터 목소리 조각 이어 붙이기) =====================
   읽어 주기가 '중계 음성'이면 경기 결과는 화면 낭독기 대신 캐스터 목소리로 중계함.
   voice/index.json의 variants에 같은 문장의 녹음이 여러 개면(이름-2) 번갈아 골라 매번 조금씩 다르게 들림.
   공을 친 결과는 뜸 들이는 중계 시간표에 맞춰: '쳤습니다! 높이 뜹니다! 오른쪽으로!' → (타구가 떨어질 때) '잡았습니다! 아웃!' */
const CAST = { idx:null, styles:{}, buf:{}, loading:{}, until:0, last:{}, said:[], src:[] };
// 중계 음성: 설정의 '중계 음성'이 켜져 있고 효과음이 켜져 있을 때 (두 모드 모두 기본 켬)
// 결과 전달이 '글만'이면 캐스터 목소리로 결과를 말하지 않음
function castOn(){ if(CAST.cap) return true; return SET.cast !== false && SET.snd !== false && SET.deliver !== 'text'; }
// 설정을 켤 때 들려 주는 예시
function castSample(){ castLoadIndex().then(() => {
  const ids = CAST.idx && CAST.idx.c_hello ? ['c_hello', anaRate() && CAST.idx.a_hello ? 'a_hello' : null, 'playball'].filter(Boolean) : ['intro', 'playball'];
  Promise.all(ids.map(castLoad)).then(() => { castStop(); castPlay(ids, 0.1); }); }); }
function castLoadIndex(){
  if(CAST.idx || CAST.idxP) return CAST.idxP;
  CAST.idxP = fetch(new URL('voice/index.json', document.baseURI).href).then(r => r.json()).then(j => { CAST.idx = j.variants || {}; CAST.styles = j.styles || {}; }).catch(() => { CAST.idx = {}; });
  return CAST.idxP;
}
function castFile(id){
  const n = CAST.idx && CAST.idx[id]; if(!n) return null;
  // 지난번과 다른 녹음을 고름
  // 해설 스타일(SET.castStyle): voice/index.json의 styles에 그 스타일의 같은 아이디 녹음이 있으면 voice/<스타일>/ 쪽을 씀. 없는 줄은 기본(차분) 녹음
  const sty = SET.castStyle && SET.castStyle !== 'calm' && CAST.styles && CAST.styles[SET.castStyle] && CAST.styles[SET.castStyle][id] ? SET.castStyle : null;
  const cnt = sty ? CAST.styles[sty][id] : n;
  // 같은 문장의 녹음이 여럿이면 최근에 쓴 절반은 빼고 고름
  const old = cnt > 1 ? (CAST.last[id] || []).slice(-Math.floor(cnt / 2)) : [], pool = [];
  for(let j = 1; j <= cnt; j++) if(!old.includes(j)) pool.push(j);
  const k = pool[Math.floor(Math.random() * pool.length)];
  CAST.last[id] = [...(CAST.last[id] || []), k].slice(-6);
  return (sty ? sty + '/' : '') + (k === 1 ? id : `${id}-${k}`);
}
function castLoad(name){
  const c = audio(); if(!c || CAST.buf[name] || CAST.loading[name]) return CAST.loading[name];
  CAST.loading[name] = fetch(new URL(`voice/${name}.mp3`, document.baseURI).href).then(r => r.arrayBuffer())
    .then(ab => new Promise((ok, no) => { const p = c.decodeAudioData(ab, ok, no); if(p && p.then) p.then(ok, no); }))
    .then(b => { CAST.buf[name] = b; }).catch(() => {});
  return CAST.loading[name];
}
// 처음 누를 때 모든 조각을 미리 불러 둠 (약 2.7MB)
function castPreload(){
  castLoadIndex().then(() => {
    Object.entries(CAST.idx || {}).forEach(([id, n]) => { for(let k = 1; k <= n; k++) castLoad(k === 1 ? id : `${id}-${k}`); });
    const sty = SET.castStyle && CAST.styles[SET.castStyle];   // 고른 스타일의 녹음도 미리
    if(sty) Object.entries(sty).forEach(([id, n]) => { for(let k = 1; k <= n; k++) castLoad(`${SET.castStyle}/${k === 1 ? id : `${id}-${k}`}`); });
  });
}
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if(castOn()) castPreload(); }, { capture:true, once:true }));
// 중계 소리의 전체 음량 조절기: 안내 음성(질문·선택지)을 읽는 동안 중계를 작게 함(덕킹)
function castMaster(c){
  if(!CAST.master || CAST.masterCtx !== c){ const m = c.createGain(); m.gain.value = 1; m.connect(c.destination); CAST.master = m; CAST.masterCtx = c; }
  return CAST.master;
}
// sec초 동안 중계를 작게 (중계가 나오는 중일 때만 호출됨). 설정 SET.duck(기본 켬)이 꺼져 있으면 하지 않음.
// 기기 음성(tts)은 끝나는 때를 알 수 있어서 넉넉한 sec를 주고, 끝나면 castUnduck()로 일찍 되돌림
function castDuck(sec){
  if(SET.duck === false) return;
  const c = audio(); if(!c || !CAST.until || CAST.until <= c.currentTime) return;
  const g = castMaster(c).gain; if(!g.setTargetAtTime) return;
  const t = c.currentTime;
  try{ g.cancelScheduledValues(t); g.setTargetAtTime(0.35, t, 0.05); g.setTargetAtTime(1, t + sec, 0.3); }catch(e){}
}
function castUnduck(){
  const c = SFX.ctx; if(!c || !CAST.master) return;
  const g = CAST.master.gain; if(!g.setTargetAtTime) return;
  try{ g.cancelScheduledValues(c.currentTime); g.setTargetAtTime(1, c.currentTime, 0.3); }catch(e){}
}
// 조각들을 at초 뒤부터 이어서 틂 (앞 중계가 아직 나오는 중이면 끝난 뒤에). 끝나는 시각을 돌려줌
// late(초)를 주면: 앞 조각 때문에 정한 시각보다 late초 넘게 늦어지면 말하지 않음 (화면보다 밀린 말은 빼서 중계가 늦어지지 않게)
function castPlay(ids, at = 0, late = null){
  if(CAST.cap) return CAST.cap.play(ids, at, late);   // 라디오 중계가 소리를 내지 않고 차례와 시각만 받아 적는 중 (radio-plan.js)
  const c = audio(); if(!c || !castOn()) return 0;
  if(c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {});   // 멈춰 있으면(음성 대화·다른 앱 소리 뒤) 다시 켬
  let t = Math.max(c.currentTime + at, CAST.until);
  if(late != null && t > c.currentTime + at + late) return Math.max(0, CAST.until - c.currentTime);
  ids.filter(Boolean).forEach(id => {
    const name = castFile(id); if(!name) return;
    const b = CAST.buf[name]; if(!b){ castLoad(name); return; }
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; g.gain.value = 1; s.connect(g); g.connect(castMaster(c)); s.start(t); s.t0 = t; s.t1 = t + b.duration;
    CAST.src.push(s); s.onended = () => { const i = CAST.src.indexOf(s); if(i >= 0) CAST.src.splice(i, 1); };
    t += b.duration + 0.08;
  });
  CAST.until = t;
  return t - c.currentTime;
}
// 지난 중계가 아직 남아 있으면 끊고 지금 장면부터 (빠르게 진행해도 중계가 밀리지 않게)
function castDur(id){ if(CAST.cap) return CAST.cap.dur(id); const b = CAST.buf[id]; return b ? b.duration + 0.08 : 0.7; }
// 중계하지 않은 결과(건너뛰기·중계 끔)도 '이미 본 것'으로 적어 둠: 나중에 옛 견제·판독을 말하지 않게
function castSeen(){}   // 예전에는 본 공·플레이 번호를 적어 뒀지만, 이제 결과마다 사건 목록이 따로 오므로 할 일이 없음 (호출하는 곳은 그대로 둠)
function castStop(){ if(CAST.cap) return; CAST.src.splice(0).forEach(s => { try{ s.stop(); }catch(e){} }); CAST.until = 0; }
// 녹음이 있는 조각만 골라서 (아직 녹음하지 않은 새 말은 건너뜀)
// 최근에 고른 말은 피함: 요즘 24번 안에 안 쓴 것 가운데 고르고, 다 썼으면 오래된 절반 가운데서 고름 (같은 말이 연달아 나오지 않게)
const pick1 = (...ids) => {
  const have = CAST.idx ? ids.filter(id => id && CAST.idx[id]) : ids.filter(Boolean), all = have.length ? have : ids, S = CAST.said, L = [...new Set(all)];
  let P = L.filter(id => !S.includes(id));
  if(!P.length) P = L.slice().sort((a, b) => S.lastIndexOf(a) - S.lastIndexOf(b)).slice(0, Math.max(1, Math.ceil(L.length / 2)));
  const id = P[Math.floor(Math.random() * P.length)];
  if(L.length > 1) CAST.said = [...S, id].slice(-24);
  return id;
};
// 번호로 이어지는 아이디 묶음: ids('r_foul', 1, 12) → r_foul1 … r_foul12 (녹음이 없는 것은 pick1이 뺌)
const idsOf = (p, a, b) => Array.from({ length: b - a + 1 }, (_, i) => p + (a + i));
// 해설: 설정(자주·가끔·끔)에 따라 확률을 곱함. 녹음이 없으면 말하지 않음
const anaRate = () => ({ often:1.7, some:1, off:0 })[SET.analyst || 'some'];
const ana = (p, ...ids) => Math.random() < Math.min(0.95, p * anaRate()) ? pick1(...ids) : null;
const numClip = n => n >= 0 && n <= 20 ? `num_${n}` : null;   // 녹음: 영~이십
const runClip = b => { const k = [0, 1, 2].filter(i => b[i] != null).map(i => i + 1).join(''); return ({ '':'run_none', 1:'run_1', 2:'run_2', 3:'run_3', 12:'run_12', 13:'run_13', 23:'run_23', 123:'run_full' })[k]; };
const teamClip = (T, long) => { const id = `team_${T.key}`; return long || (CAST.idx && !CAST.idx[id + '_s'] && CAST.idx[id]) ? id : id + '_s'; };   // 짧은 이름 녹음이 없으면 긴 이름

// 이닝 끝 해설: inningLog의 한 줄(e)에서 상황을 가려 말함. 실점한 이닝에는 '깔끔하게'를 말하지 않음.
// 새 녹음이 아직 없으면(a_inn_*) 맞는 옛 녹음(a_inning1 깔끔하게, a_inning2 실점 없이)만 쓰고, 둘 다 안 맞으면 말하지 않음
function inningTalk(e){
  if(!e) return null;
  const quiet = e.hits + e.walks + e.errors === 0;
  if(e.runs >= 3) return ana(0.7, 'a_inn_big');
  if(e.runs > 0) return ana(0.5, e.runs === 1 ? 'a_inn_run1' : 'a_inn_runs');
  if(quiet) return ana(0.4, e.ks >= 3 ? 'a_inn_k' : 'a_inning1', 'a_inning1');
  if(e.dp > 0) return ana(0.6, 'a_inn_dp', 'a_inning2');
  if(e.lob >= 3) return ana(0.6, 'a_inn_lob', 'a_inning2');
  return ana(0.4, 'a_inn_escape', 'a_inning2');
}
/* 경기 결과 하나(res)를 중계로: gameNext가 부름.
   공 하나의 시간표(timeline.js)대로: 투구 동작 중 "던졌습니다" → 공이 미트에 들어가는 순간 "스트라이크!/볼." → 볼카운트
   / 친 공은 맞는 순간부터 "쳤습니다! 높이 뜹니다!" → 잡히거나 떨어지는 순간 결과 → 득점 → 새 타자·주자·아웃 안내.
   조각은 겹치지 않게 이어서 틂. 다음 선택은 중계가 끝날 때까지 기다림(game.js). 돌려주는 값: { at 결과를 말하는 시각, end 다 끝나는 시각 } (초) */
function castResult(res, opt = {}){
  if(!castOn() || !res || typeof G === 'undefined' || !G) return null;
  castLoadIndex();
  // 결과는 글이 아니라 사건 목록(res.events, engine.js의 ev)에서 읽음.
  // 여러 공을 한꺼번에 진행한 결과(맡기기·자동)면 마지막 공의 사건만 보고 판정을 말함 (앞 공의 파울·득점을 섞지 않게)
  const evAll = res.events || [], lastP = evAll.map(e => e.k).lastIndexOf('pitch'), evs = lastP > 0 ? evAll.slice(lastP) : evAll;
  const isE = (list, k, f, v) => list.some(e => e.k === k && (f == null || e[f] === v));
  const pa = r => isE(evs, 'pa', 'r', r), call = c => isE(evs, 'call', 'c', c);
  // 예전 효과 이름(fx)과 같은 이름으로 물어볼 수 있게 한 묶음 (이름은 그대로, 읽는 곳은 사건)
  const has = n => ({ pitch: () => isE(evs, 'pitch'), hit: () => pa('b1'), b2: () => pa('b2'), b3: () => pa('b3'), hr: () => pa('hr'), out: () => pa('out'), safe: () => pa('safe'),
    k: () => pa('k'), ball: () => pa('bb'), ballc: () => call('ball'), strike: () => call('strike'), foul: () => call('foul'), score: () => isE(evs, 'score'),
    batBig: () => evs.some(e => e.k === 'contact' && e.big), batF: () => evs.some(e => e.k === 'contact' && e.foul), batter: () => isE(evs, 'batter'), change: () => isE(evs, 'inning') })[n]();
  const hasAll = n => ({ start: () => evAll.some(e => e.k === 'game' && e.e === 'start'), change: () => isE(evAll, 'inning'), pchange: () => isE(evAll, 'pchange'), batter: () => isE(evAll, 'batter') })[n](), A = G.anim;
  const whiffed = call('whiff'), pl = evs.find(e => e.k === 'play');
  const plan = [];   // [시각(초), [조각…], 늦어도 되는 초(없으면 꼭 말함)] 시각 순서대로
  const at = (t, ...ids) => { ids = ids.flat(3).filter(Boolean); if(ids.length) plan.push([t, ids, null]); };
  // 덧붙이는 말: 앞 말 때문에 late초 넘게 밀리면 빼 버림 (화면은 벌써 다음 장면인데 지난 장면을 말하지 않게)
  const atL = (t, late, ...ids) => { ids = ids.flat(3).filter(Boolean); if(ids.length) plan.push([t, ids, late]); };
  const rec = id => !!(CAST.idx && CAST.idx[id]);
  // 경기 시작: 캐스터·해설 소개 (녹음이 있으면), 두 팀, 플레이볼
  if(hasAll('start')){
    const hello = CAST.idx && CAST.idx.c_hello ? ['c_hello', 'c_with', anaRate() ? 'a_hello' : null] : ['intro'];
    const preview = anaRate() && CAST.idx && CAST.idx.c_ask && Math.random() < 0.5 * anaRate() ? ['c_ask', pick1('a_preview1', 'a_preview2', 'a_preview3')] : [];
    at(0, ...hello, teamClip(G.teams[0], true), 'j_vs', teamClip(G.teams[1], true), ...preview, 'playball');
    CAST.score = [0, 0];
  }
  const contact = evs.some(e => e.k === 'contact' && !e.bunt), pitched = !!A && (has('pitch') || contact);
  const tl = pitched ? playTL(A, evs) : null;
  let resAt = 0, hitAt = null;   // hitAt: 안타가 정해지는(함성이 터질) 시각
  if(pitched){
    // 던질 때: 구종 이름이나 "던졌습니다!" (공을 놓는 순간 끝나게)
    // 히트 앤드 런이 걸린 공이면 "히트 앤드 런!"(녹음이 있을 때)을 던지는 말 대신 말함
    const hrCall = isE(evs, 'hitrun') && CAST.idx && (CAST.idx.c_hitrun1 || CAST.idx.c_hitrun2) && Math.random() < 0.7 ? pick1('c_hitrun1', 'c_hitrun2') : null;
    const thr = hrCall || (G.mode !== 'simple' && A.t && Math.random() < 0.45 ? `pt_${A.t}` : pick1(...idsOf('p_throw', 1, 10)));
    at(Math.max(0, tl.contact - 0.05 - castDur(thr)), thr);   // 공이 도착하기 전에 끝나게
    const ps = A.bb && A.bb.ps;
    if(A.res === 'inplay' && A.bb){
      const bb = A.bb, fence = (G.park && G.park.fence && G.park.fence[bb.fi]) || 110, ev = (ps && ps.ev) || [];
      const dive = ev.find(e => e.k === 'dive'), caught = ev.find(e => e.k === 'catch');
      const bunt = !!(ps && ps.bunt), fly = bunt ? ['r_bunt'] : [];
      if(!bunt){
        // 첫마디: 잘 맞았든 빗맞았든 같은 말들 가운데서 고름 (첫마디만 듣고 결과를 알 수 없게). '제대로·빗맞았습니다'처럼 힌트가 되는 말은 가끔만
        const hint = Math.random() < 0.22 ? (has('batBig') ? 'c_hit5' : pick1('c_soft1', 'c_soft2')) : null;
        const open = hint || pick1(...idsOf('c_hit', 1, 4), ...idsOf('c_open', 1, 8));
        const kind = bb.type === 'gb' ? pick1(...idsOf('c_ground', 1, 4)) : bb.type === 'ld' ? 'c_liner' : pick1(...idsOf('c_high', 1, 4));
        // 타구가 가는 곳: 야수 이름 녹음(pos_<포지션>_to 앞으로 · _at 쪽으로)이 있으면 그것을, 없으면 왼쪽·가운데·오른쪽
        const dirId = pl && pl.pos ? `pos_${pl.pos}_${bb.type === 'gb' ? 'to' : 'at'}` : null;
        const dir = dirId && CAST.idx && CAST.idx[dirId] ? dirId : ['c_left', 'c_center', 'c_right'][bb.fi ?? 1];
        // 말하는 순서도 그때그때 다르게: 쳤다 → 어떤 타구 → 어디로 / 쳤다 → 어디로 → 어떤 타구 / 바로 어떤 타구 → 어디로 / 바로 어디로
        const o = Math.random();
        fly.push(...(o < 0.45 ? [open, kind, dir] : o < 0.7 ? [open, dir, kind] : o < 0.9 ? [kind, dir] : [dir, kind]));
        if(bb.type === 'fb' && (bb.d || 0) >= fence - 18) fly.push(pick1(...idsOf('c_far', 1, 5)), 'c_back');
        else if(bb.type !== 'gb') fly.push(pick1('c_chase', ...idsOf('c_sus', 1, 6)));
        else if(Math.random() < 0.5 && rec('c_sus1')) fly.push(pick1(...idsOf('c_sus', 1, 6)));
        if(dive) fly.push('c_dive');
      }
      // 안타는 공이 떨어지는(내야를 빠져나가는) 순간에 "안타!", 그 뒤 베이스 승부(홈 송구 등)는 일어나는 순간마다
      const isHit = !!ps && (has('hit') || has('b2') || has('b3'));
      let hitT = null;
      hitAt = null;
      if(isHit){
        hitT = hitMoment(A);   // timeline.js (함성과 같은 시각)
      }
      // 결과 전까지 들어가는 만큼만 (첫 마디는 꼭)
      const room = (hitT != null ? hitT : tl.result - tl.contact) - (hitT != null ? 0 : 0) - 0.1, fit = [];
      let used = 0;
      fly.forEach((id, i) => { const d = castDur(id); if(i === 0 || used + d <= room){ fit.push(id); used += d; } });
      at(tl.contact, fit);
      const post = [], dpFallback = !pl && isE(evs, 'play', 'kind', 'dp');
      let later = null;   // 나중에(타자 주자가 도착할 때) 말할 것
      // 안타 말: 땅볼이 빠져나간 안타에는 "떨어집니다"를, 뜬 타구에는 "내야를 빠져나갑니다"를 쓰지 않음
      const hitWord = () => ps && ps.kind === 'ifh' ? (bunt && rec('r_bunt_hit1') ? pick1('r_bunt_hit1', 'r_bunt_hit2', 'r_safe3') : pick1('r_safe2', 'r_safe3', 'r_hit4', 'r_hit5', 'r_hit8'))
        : bb.type === 'gb' ? pick1(...idsOf('r_hit', 2, 6), 'r_hit8', 'r_hit9', 'r_hit11') : pick1('r_hit1', 'r_hit3', 'r_hit4', 'r_hit5', ...idsOf('r_hit', 7, 10));
      const pk = pl ? pl.kind : ps ? ps.kind : (dpFallback ? 'dp' : '');
      if(pl && pl.outs >= 3) post.push('r_tp');   // 삼중살
      else if(pk === 'dp' || pk === 'ldp') post.push(pick1('r_dp', 'r_dp2'));
      else if(pk === 'err') post.push(pl && pl.err === 'throw' ? pick1('r_error2', 'r_error3') : pick1('r_error1', 'r_error3'));
      else if(has('hr')){ const on = ps ? (ps.rm || []).filter(m => m.to === 3).length : 0;
        post.push(isE(evs, 'score', 'walkoff', true) && CAST.idx && CAST.idx.r_walkoff_hr ? 'r_walkoff_hr' : on >= 3 ? 'r_hr_grand' : pick1('r_hr1', 'r_hr2', 'r_hr3', 'r_hr4', 'r_hr5', 'r_hr6'));
        if(on === 1 || on === 2) post.push(CAST.idx && CAST.idx[on === 1 ? 'r_hr_two' : 'r_hr_three'] ? (on === 1 ? 'r_hr_two' : 'r_hr_three') : null);
        if(on >= 3 || isE(evs, 'score', 'walkoff', true) || isE(evs, 'score', 'lc', true)) post.push(pick1('r_wow1', 'r_wow2', 'r_wow3')); }
      // 2루타·3루타는 공이 떨어질 때 "안타!"까지만 말하고, 타자 주자가 그 베이스에 닿는 순간에 "2루타!"·"3루타!"를 말함 (치자마자 알 수 없으므로)
      else if(has('b3') || has('b2')){ later = has('b3') ? pick1('r_triple', 'r_triple2', 'r_triple3') : pick1(pl && pl.wall ? 'r_double' : null, 'r_double2', 'r_double3', 'r_double4');   // "펜스까지 굴러갑니다"는 담장을 맞고 나온 타구일 때만
        post.push(dive && !caught ? 'r_sigh2' : null, hitWord()); }
      else if(has('hit')) post.push(dive && !caught ? 'r_sigh2' : null, hitWord());
      else if(has('out')){
        // 누가 잡았는지(pos_<포지션>_c)와 어디로 던지는지(thr_<베이스>)는 결과에 몰아 말하지 않고 그 일이 일어나는 순간에 (늦으면 뺌)
        // 타구 방향을 '1루수 앞으로'처럼 야수 이름으로 이미 말했으면 '1루수가 잡았습니다'는 되풀이하지 않음
        const named = fit.some(id => /^pos_/.test(id)), fe = ev.find(e => e.k === 'field' || e.k === 'pickup');
        const who = pl && pl.pos && rec(`pos_${pl.pos}_c`) ? `pos_${pl.pos}_c` : null;
        if(bb.type === 'gb'){
          if(who && !named && fe) atL(tl.contact + fe.t, 0.3, who);
          if(pl && pl.kind === 'go' && pl.tgt != null && rec(`thr_${pl.tgt}`) && fe) atL(tl.contact + fe.t + 0.2, 0.35, `thr_${pl.tgt}`);
          post.push(pl && pl.kind !== 'go' ? pick1('r_groundout2', 'r_groundout3', 'r_groundout5') : pick1(...idsOf('r_groundout', 1, 6)));   // "1루에서 아웃"은 타자가 1루에서 아웃될 때만 (선행 주자를 2루·3루·홈에서 잡았을 때는 아님)
        }
        else if(caught && (caught.dive || caught.far)) post.push(pick1('r_supercatch1', 'r_supercatch2', 'r_supercatch3'));
        // 뜬공·직선타: 야수 이름을 아직 말하지 않았으면 '중견수가 잡았습니다'가 곧 결과 (잡았습니다를 두 번 말하지 않음)
        else if(who && !named && Math.random() < 0.6) post.push(who);
        else post.push(Math.random() < 0.25 ? 'r_out_sad' : pick1('r_catch1', 'r_catch2', 'r_catch3', 'r_catch5', 'r_catch8', ...(bb.type === 'ld' ? [] : ['r_catch4', 'r_catch6', 'r_catch7'])));   // "평범한 뜬공"은 직선타에는 쓰지 않음
      }
      else if(has('safe')) post.push(pick1('r_safe1', 'r_safe2', 'r_safe3'));
      if(isHit && hitT != null){
        resAt = tl.contact + hitT; hitAt = resAt; at(resAt, post);
        if(later) at(Math.max(resAt + 0.35, tl.contact + (ps.runT || hitT + 1)), later);   // 타자 주자가 2루·3루에 닿는 순간
        // 그 뒤 베이스 승부: 홈에서 세이프면 득점, 아웃이면 "아웃! 잡아냅니다", 그 밖의 세이프는 "세이프!"
        (ps.call || []).filter(c => c.base != null && !c.catch && c.t > hitT + 0.2 && !(c.base === 0 && !c.out)).sort((a, b) => a.t - b.t)
          .forEach(c => at(tl.contact + c.t, c.out ? 'r_steal_out' : c.base === 3 ? pick1(...idsOf('r_score', 1, 5)) : pick1('r_safe1', 'r_safe3')));
        CAST.scoreSaid = (ps.call || []).some(c => c.base === 3 && !c.out && c.t > hitT + 0.2);
      } else {
        resAt = tl.result; at(resAt, post, later);
        // 아웃·실책 사이에 3루 주자가 들어오면(희생타 따위) 홈을 밟는 순간에 득점 (결과보다 앞서면 결과 바로 뒤)
        const home = ps && (ps.call || []).filter(c => c.base === 3 && !c.out).sort((a, b) => a.t - b.t)[0];
        if(home && !has('hr')){ at(Math.max(resAt + 0.05, tl.contact + home.t), pick1('r_score2', 'r_score3', 'r_score1')); CAST.scoreSaid = true; }
      }
    } else {
      // 공이 미트에 들어가는(또는 방망이가 헛도는) 순간 판정, 이어서 볼카운트
      resAt = tl.contact;
      const call = [];
      const x = A.x || 0, y = A.y || 0, zd = Math.max(Math.abs(x), Math.abs(y));
      if(has('batF') || has('foul')){
        resAt = tl.contact + 0.35;
        // 파울도 절반쯤은 안에 들어간 타구와 같은 첫마디로 시작 (첫마디만 듣고 파울인지 알 수 없게)
        if(Math.random() < 0.5){ const open = pick1(...idsOf('c_hit', 1, 4), ...idsOf('c_open', 1, 8)); at(tl.contact, open); resAt = tl.contact + Math.max(0.35, castDur(open)); }
        call.push(has('out') ? pick1('r_catch1', 'r_catch2', 'r_catch7') : pick1(...idsOf('r_foul', 1, 12)));
      }
      else if(has('k')) call.push(A.res === 'whiff' ? pick1('r_k_swing', 'r_k_swing2', 'r_k_swing3', 'r_k_swing4') : 'r_k_look');
      else if(whiffed) call.push(pick1(...idsOf('r_whiff', 1, 7), A.t === 'FB' ? 'r_whiff8' : null));
      else if(A.res === 'hbp') call.push('r_hbp');
      else if(has('ball')) call.push(pick1('r_walk', 'r_walk2', 'r_walk3'));
      // 코스를 말하는 줄은 공이 정말 그곳으로 왔을 때만 (높은 공에 "낮습니다"라고 하지 않게)
      else if(has('strike')) call.push(pick1('r_strike1', 'r_strike2', 'r_strike3', 'r_strike5', 'r_strike8', zd > 0.75 ? 'r_strike4' : null, zd > 0.75 ? 'r_strike7' : null, zd < 0.4 ? 'r_strike6' : null, y < -0.45 ? 'r_strike9' : null));
      else if(has('ballc')) call.push(pick1('r_ball1', 'r_ball2', 'r_ball6', 'r_ball8', 'r_ball9', y < -0.9 ? 'r_ball3' : null, y < -1.35 ? 'r_ball10' : null, y > 0.9 ? 'r_ball4' : null, x > 0.9 ? 'r_ball5' : null, x < -0.9 ? 'r_ball7' : null));
      const gameEnd = evAll.find(e => e.k === 'game' && e.e === 'end');
      const endPA = has('batter') || has('change') || !!gameEnd || has('k') || has('ball');
      // 몰린 카운트: 투 스트라이크(타자)·쓰리 볼(투수)이 되는 공에서 가끔 한마디
      if(!endPA && has('strike') && G.strikes === 2 && Math.random() < 0.35) call.push('c_twostrike');
      if(!endPA && has('ballc') && G.balls === 3 && Math.random() < 0.35) call.push('c_threeball');
      if(call.includes('c_twostrike') || call.includes('c_threeball')) CAST.agree = true;   // 해설이 '그렇죠'로 받을 수 있음
      if(!endPA && (G.balls || G.strikes) && SET.castCount === 'always') call.push(G.balls === 3 && G.strikes === 2 ? 'full' : [`cnt_b${G.balls}`, `cnt_s${G.strikes}`]);
      at(resAt, call);
    }
  }
  // 도루·견제·판독 (공이 미트에 들어간 뒤)
  // 이번 결과의 사건에 들어 있는 플레이만: 이 공을 던진 뒤에 일어났으면 공이 미트에 들어간 뒤, 던지기 전(견제)이나 공 없이(판독 결과)면 맨 앞
  const kinds = evAll.map(e => e.k), pIdx = Math.max(kinds.lastIndexOf('steal'), kinds.lastIndexOf('pick'), kinds.lastIndexOf('review'), kinds.lastIndexOf('reviewEnd'), kinds.lastIndexOf('wp'));
  const P = pIdx >= 0 ? evAll[pIdx] : null;
  if(P){
    const t = tl && pIdx > kinds.lastIndexOf('pitch') ? tl.contact + 0.2 : 0;
    if(P.k === 'steal') at(t, 'r_steal_go', P.safe ? pick1('r_steal_safe', 'r_steal_safe2', 'r_steal_safe3') : pick1('r_steal_out', 'r_steal_fail1', 'r_steal_fail2'), P.safe ? ana(0.4, 'a_run1', 'a_run2', 'a_steal2') : rec('a_steal3') ? ana(0.4, 'a_steal3') : null);
    else if(P.k === 'pick') at(t, 'r_pickoff', P.safe ? 'r_safe1' : 'r_steal_out');
    else if(P.k === 'review') at(t, 'r_review', ana(0.5, 'a_review1', 'a_watch'));
    else if(P.k === 'reviewEnd') at(t, P.flip ? 'r_overturn' : 'r_stand');
    else if(P.k === 'wp') at(t, 'r_sigh1');
  }
  // 해설: 결과에 맞장구·한마디 (설정 '해설'에 따라 가끔)
  if(pitched){
    const ps = A.bb && A.bb.ps, ev = (ps && ps.ev) || [], caught = ev.find(e => e.k === 'catch');
    const sc = G.teams.map(runsOf), prev = CAST.score || sc, bi = batIdx(G), diff = d => d[bi] - d[1 - bi];
    let line = null;
    const brk = A.t && !['FB', 'SI'].includes(A.t);   // 변화구
    // (가끔 기준) 타석이 끝나는 결과는 대부분, 공 하나하나에도 서너 공에 한 번쯤 한마디
    if(has('hr')) line = ana(0.95, 'a_hr1', 'a_hr2', 'a_hr3', 'a_hr4', 'a_wow');
    else if(caught && (caught.dive || caught.far)) line = ana(0.95, 'a_def1', 'a_def2', 'a_def3', 'a_def4', 'a_wow', 'a_oh');
    else if(has('b2') || has('b3')) line = ana(0.85, ...idsOf('a_hit', 1, 5), 'a_run1');
    else if(ps && ps.bunt && has('hit')) line = rec('a_bunt1') ? ana(0.8, 'a_bunt1', 'a_bunt2') : ana(0.6, 'a_run1', 'a_run2');
    else if(has('hit')) line = ana(0.7, ...idsOf('a_hit', 1, 5));   // '맞습니다·그렇죠'처럼 받는 말은 캐스터가 의견을 말했을 때만 (결과 뒤에는 어색함)
    else if(pl && (pl.kind === 'dp' || pl.kind === 'ldp')) line = ana(0.9, 'a_dp1', 'a_dp2');
    else if(pl && pl.kind === 'err') line = ana(0.9, 'a_error1', 'a_error2', 'a_ah');
    else if(has('k')) line = A.res === 'whiff' ? ana(0.65, 'a_k1', 'a_k2', 'a_k4', brk ? 'a_whiff1' : 'a_k1') : ana(0.65, 'a_k1', 'a_k3', 'a_k4', 'a_pitch_good');   // 코너워크는 지켜본 삼진, 따라 나간 방망이는 변화구 헛스윙
    else if(has('ball') && A.res !== 'hbp') line = ana(0.7, 'a_walk1', 'a_walk2', 'a_walk3', 'a_ball2', 'a_ball1');
    else if(has('out') && A.res === 'inplay'){
      // 잘 맞은 타구가 잡히면 '잘 맞았는데요·정면으로', 빗맞은 타구면 '급했어요', 땅볼·뜬공 말은 그 타구일 때만
      const t = A.bb && A.bb.type, hard = has('batBig') || t === 'ld';
      line = hard ? ana(0.55, 'a_out1', 'a_out2', 'a_dp2') : ana(0.5, 'a_out3', 'a_out4', 'a_out5', t === 'gb' ? 'a_gb1' : t === 'fb' ? 'a_fly1' : 'a_dp2', 'a_dp2');
    }
    else if((has('batF') || has('foul')) && G.strikes === 2) line = ana(0.4, 'a_foul1', 'a_foul2', 'a_foul3', 'a_foul4');
    else if(has('ballc') && G.balls === 3 && G.strikes === 2) line = ana(0.8, 'a_full1', 'a_full2');
    else if(has('ballc') && G.balls >= 2) line = ana(0.35, 'a_ball1', 'a_ball2', 'a_ball3');
    else if(has('ballc')) line = ana(0.2, 'a_ball1', 'a_ball2', 'a_ball3', 'a_ball4', 'a_watch');
    else if(whiffed) line = ana(0.25, 'a_k2', brk ? 'a_whiff1' : 'a_pitch_good');
    else if(has('strike')) line = ana(0.25, 'a_pitch_good', 'a_k3');
    else if(has('batF') || has('foul')) line = ana(0.15, 'a_foul2', 'a_foul3', 'a_foul4', 'a_watch');
    // 투수가 많이 던졌으면 가끔 체력 이야기
    if(!line && curPitcher(G).n >= 80) line = ana(0.12, 'a_tired1', 'a_tired2');
    // 점수 흐름: 역전·동점이 먼저
    if(has('score')){
      if(diff(prev) < 0 && diff(sc) > 0) line = ana(0.9, 'a_comeback1', 'a_flow1') || line;
      else if(diff(sc) === 0 && diff(prev) < 0) line = ana(0.8, 'a_tie1') || line;
      else if(!line) line = ana(0.4, 'a_score1', 'a_score2', 'a_score3');
    }
    // 이닝이 끝나는 공이면 이닝 평가 해설이 곧 이어지므로, 홈런·호수비·점수 흐름이 아닌 한마디는 뺌 (해설이 연달아 두 번 말하지 않게)
    // 캐스터가 '투 스트라이크, 타자가 몰렸습니다'처럼 의견을 말한 공에는 해설이 받는 말('그렇죠')을 할 수 있음
    if(!line && CAST.agree) line = ana(0.5, 'a_yes3', 'a_yes1', 'a_yes2');
    CAST.agree = false;
    if(hasAll('change') && !opt.noAfter && !has('hr') && !(caught && (caught.dive || caught.far)) && !has('score')) line = null;
    if(typeof line === 'string') atL(resAt + 0.01, has('hr') ? 4 : 2.2, line);
    CAST.score = sc;
  }
  // 송구를 묻는 순간("송구 선택!")과 던지지 않기로 한 순간, 히트 앤드 런이 걸린 공의 해설 한마디 (녹음이 있을 때만)
  if(isE(evAll, 'throwq') && CAST.idx && CAST.idx.thr_ask) at(0, 'thr_ask');
  { const th = evAll.filter(e => e.k === 'throw').pop(); if(th && th.chosen && th.base < 0 && CAST.idx && CAST.idx.thr_none) at(resAt, 'thr_none'); }
  if(isE(evs, 'hitrun') && pitched) atL(resAt + 0.02, 1.2, ana(0.3, 'a_hitrun1', 'a_hitrun2'));
  // 득점
  if(has('score') && !has('hr') && !CAST.scoreSaid) at(resAt, pick1('r_score1', 'r_score2', 'r_score5'));
  CAST.scoreSaid = false;
  // 끝·공수 교대·새 타자 안내 (앞 중계가 끝난 뒤). 육성처럼 바로 건너뛸 때는 빼고, 건너뛴 뒤 지금 상황을 따로 말함(castSkip)
  const after = [];
  if(!opt.noAfter){
  const gameEnd = evAll.find(e => e.k === 'game' && e.e === 'end');   // 경기가 끝났다는 말은 이 결과에 경기 끝 사건이 있을 때만
  if(gameEnd){
    after.push(gameEnd.walkoff ? pick1('r_walkoff', 'r_walkoff2') : 'end', 'j_score', teamClip(G.teams[0]), numClip(runsOf(G.teams[0])), 'j_vs', numClip(runsOf(G.teams[1])), teamClip(G.teams[1]));
    const w = runsOf(G.teams[0]) === runsOf(G.teams[1]) ? -1 : runsOf(G.teams[0]) > runsOf(G.teams[1]) ? 0 : 1;
    if(w >= 0 && CAST.idx && CAST.idx.c_winner) after.push('c_winner', teamClip(G.teams[w], true));
    // 해설을 켰으면 해설도 늘 인사함. "이겼습니다! 선수들 정말 잘했어요"(a_end1)는 인사가 아니라서, 승부가 났을 때 가끔 인사 앞에 붙임
    if(anaRate()) after.push(w >= 0 ? ana(0.4, 'a_end1') : null, pick1('a_bye'));
    after.push(CAST.idx && CAST.idx.c_thanks ? 'c_thanks' : null);
  }
  else {
    if(hasAll('change')){
      // 이닝이 어떻게 끝났는지(inningLog)를 보고 말함: 삼자범퇴·위기 넘김·실점·병살·잔루 만루·삼진
      const half = evAll.filter(e => e.k === 'inning').pop(), tied = runsOf(G.teams[0]) === runsOf(G.teams[1]), lead = runsOf(G.teams[0]) > runsOf(G.teams[1]) ? 0 : 1, gap = Math.abs(runsOf(G.teams[0]) - runsOf(G.teams[1]));
      after.push(inningTalk(half), 'change', `inn_${Math.min(12, G.inning)}${G.top ? 't' : 'b'}`, teamClip(batTeam(G)), 'j_attack',
        'j_score', teamClip(G.teams[0]), numClip(runsOf(G.teams[0])), 'j_vs', numClip(runsOf(G.teams[1])), teamClip(G.teams[1]));
      // 지금 누가 앞서는지, 후반·마지막 이닝, 점수 차에 따른 한마디 (녹음이 없는 줄은 건너뜀)
      if(tied){ after.push(Math.random() < 0.6 ? 'j_tie' : null); if(G.inning >= 5 && Math.random() < 0.3 * anaRate()) after.push('c_even', ana(0.6, 'a_yes3', 'a_close1')); }
      else if(Math.random() < 0.5) after.push(teamClip(G.teams[lead]), 'j_lead');
      if(G.top && G.inning === G.innings - 2 && G.innings >= 5) after.push('c_late', ana(0.4, 'a_late1', 'a_yes1'));
      if(G.top && G.inning >= G.innings) after.push('c_last');
      if(gap >= 5 && G.inning >= 4) after.push(ana(0.5, 'a_big1'));
      else if(gap >= 1 && gap <= 3 && G.inning >= G.innings - 2 && Math.random() < 0.3) after.push(ana(0.6, 'a_behind1'));
    }
    if(hasAll('pchange')) after.push('r_pitcher_change', ana(0.5, 'a_change1'));
    if((hasAll('batter') && !hasAll('start')) || hasAll('change')){
      after.push(`bat_${batTeam(G).bi + 1}`);
      if(G.bases.some(x => x != null)) after.push(runClip(G.bases));
      if(G.outs) after.push(`out_${G.outs}`);
      // 득점권이면 캐스터가 짚고 해설이 받음, 만루·후반 접전은 해설 한마디
      if(G.bases[1] != null || G.bases[2] != null){
        if(G.bases.every(x => x != null)) after.push(Math.random() < 0.5 ? 'c_loaded' : null, ana(0.4, 'a_loaded1', 'a_pinch1'));
        else if(G.outs < 2 && G.bases[1] != null && G.bases[2] != null && Math.random() < 0.4) after.push('c_pinch', ana(0.4, 'a_pinch1', 'a_yes4'));
        else if(G.inning >= 7 && Math.abs(runsOf(G.teams[0]) - runsOf(G.teams[1])) <= 1 && Math.random() < 0.3) after.push('c_crucial', ana(0.4, 'a_yes2', 'a_careful'));
        else if(Math.random() < 0.3 * anaRate() && CAST.idx && CAST.idx.c_scoring) after.push('c_scoring', pick1('a_chance2', 'a_yes1', 'a_yes3'));   // 캐스터가 '득점 기회'를 말했으니 해설은 같은 말(득점권입니다)을 되풀이하지 않고 받음
      }
      else if(G.inning >= 7 && Math.abs(runsOf(G.teams[0]) - runsOf(G.teams[1])) <= 1) after.push(ana(0.4, 'a_close1', 'a_late1'));
      else if(G.outs === 2) after.push(ana(0.25, 'a_twoout1', 'a_careful'));
      else if(G.bases[0] != null) after.push(ana(0.25, 'a_steal1', 'a_careful'));
    }
  }
  }
  // 시각 순서대로 이어서 틂 (앞 조각이 안 끝났으면 끝난 뒤에). 안내(after)는 언제나 맨 끝: 도루·득점 중계가 공수 교대 안내 뒤로 밀리지 않게
  plan.sort((a, b) => a[0] - b[0]);
  // 새로 말할 것이 없으면(온라인에서 차례만 바뀐 상태 따위) 하던 중계를 끊지 않음
  if(!plan.length && !after.length) return null;
  castStop();
  if(!CAST.cap && typeof shutUp === 'function' && typeof selfVoice === 'function' && selfVoice()) shutUp();   // 안내를 읽던 중이면 멈추고 중계부터 (겹치지 않게)
  if(after.length) plan.push([plan.length ? plan[plan.length - 1][0] : resAt, after.flat(3).filter(Boolean), null]);
  let end = 0;
  plan.forEach(([t, ids, late]) => { end = castPlay(ids, t, late); });
  return { at: resAt, end, hit: hitAt };
}

// 지금 상황 조각: 이닝 · 점수 · 아웃 · 주자 · 타자 (볼카운트 포함 여부는 count)
function situationClips(count){
  const out = [`inn_${Math.min(12, G.inning)}${G.top ? 't' : 'b'}`, teamClip(batTeam(G)), 'j_attack',
    'j_score', teamClip(G.teams[0]), numClip(runsOf(G.teams[0])), 'j_vs', numClip(runsOf(G.teams[1])), teamClip(G.teams[1]),
    `out_${G.outs}`, runClip(G.bases), `bat_${batTeam(G).bi + 1}`];
  if(count && (G.balls || G.strikes)) out.push(G.balls === 3 && G.strikes === 2 ? 'full' : [`cnt_b${G.balls}`, `cnt_s${G.strikes}`]);
  return out.flat();
}
// 육성에서 내 차례까지 건너뛴 뒤: 앞 중계에 이어서 지금 상황(경기가 끝났으면 끝과 점수). 다 끝나는 시각(초)을 돌려줌
function castSkip(){
  if(!castOn() || !G) return 0;
  castLoadIndex();
  // 건너뛴 사이에 경기가 끝났어도 "끝내기!"처럼 마지막 장면을 외치지 않음(내가 한 타석이 마지막이 아니었으므로). 끝났다는 사실과 점수만 말함
  const ids = G.over ? ['end', 'j_score', teamClip(G.teams[0]), numClip(runsOf(G.teams[0])), 'j_vs', numClip(runsOf(G.teams[1])), teamClip(G.teams[1])] : situationClips(true);
  castSeen();
  return castPlay(ids, 0.3);
}
// 고르는 데 오래 걸리면(6초) 볼카운트·아웃·주자를 한 번 말함. 고르면(다음 결과) castResult가 멈춤
function castIdleArm(){
  clearTimeout(CAST.idleT);
  if(!castOn() || (SET.castCount || 'idle') !== 'idle' || typeof G === 'undefined' || !G || G.over) return;
  const key = `${G.at}:${G.pitchNo}:${G.balls}:${G.strikes}:${G.outs}`;
  const fire = () => {
    if(!G || G.over || key !== `${G.at}:${G.pitchNo}:${G.balls}:${G.strikes}:${G.outs}` || CAST.idleKey === key) return;
    // 안내 목소리(녹음·기기 음성)가 아직 질문·선택지를 읽는 중이면 끝난 뒤로 미룸 (겹치지 않게)
    const busy = (typeof GUIDE !== 'undefined' && (GUIDE.src || (GUIDE.q && GUIDE.q.length))) || (typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking);
    if(busy){ CAST.idleT = setTimeout(fire, 1500); return; }
    CAST.idleKey = key;
    const ids = [G.bases.some(x => x != null) ? 'p_set3' : pick1('p_set1', 'p_set2')];   // 오래 고르는 동안 투구 전 뜸
    if(G.balls || G.strikes) ids.push(G.balls === 3 && G.strikes === 2 ? 'full' : [`cnt_b${G.balls}`, `cnt_s${G.strikes}`]);
    ids.push(`out_${G.outs}`, runClip(G.bases));
    castPlay(ids.flat(), 0);
  };
  CAST.idleT = setTimeout(fire, 6000);
}
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => clearTimeout(CAST.idleT), { capture:true }));

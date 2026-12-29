// 중계 음성 시험: 브라우저·소리 없이 castResult를 가짜 오디오로 돌려, 정해 둔 경기 장면 20개에서
// '어떤 조각을 어떤 순서로 말하는지'를 caster.snap.json과 견줌.
// 사용법: node baseball/tests/caster.js            (저장해 둔 스냅샷과 비교)
//         node baseball/tests/caster.js --update   (의도한 변화일 때 스냅샷을 새로 저장)
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
const SNAP = path.join(__dirname, 'caster.snap.json');
const UPDATE = process.argv.includes('--update');

// ---- 브라우저가 없어도 caster.js가 돌아가게 하는 가짜 환경 ----
const IDX = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'voice', 'index.json'), 'utf8')).variants;
const dur = name => 0.5 + ([...name].reduce((s, c) => s + c.charCodeAt(0), 0) % 12) / 10;   // 조각 길이: 이름으로 정한 고정값
const played = [];   // [시작 시각, 조각 이름]
const ctx = {
  currentTime: 0, state: 'running', resume(){ return Promise.resolve(); }, destination: {},
  createGain(){ return { gain:{ value:1 }, connect(){} }; },
  createBufferSource(){ const s = { buffer:null, connect(){}, start(t){ played.push([Math.round(t * 100) / 100, s.buffer.id]); }, stop(){}, onended:null }; return s; },
};
globalThis.document = { addEventListener(){}, baseURI:'http://localhost/baseball/' };
globalThis.SET = { cast:true, snd:true, analyst:'some', castCount:'idle' };
globalThis.audio = () => ctx;
// 난수를 고정 (장면마다 같은 값부터 시작)
let seed = 1;
const seedRandom = s => { seed = s >>> 0 || 1; };
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

['data.js', 'engine.js', 'playsim.js', 'timeline.js', 'ai.js', 'caster.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
CAST.idx = IDX; CAST.idxP = Promise.resolve();
Object.entries(IDX).forEach(([id, n]) => { for(let k = 1; k <= n; k++){ const name = k === 1 ? id : `${id}-${k}`; CAST.buf[name] = { duration: dur(name), id: name }; } });

// ---- 장면 고르기: 정해 둔 씨앗의 경기를 돌리며 장면 종류마다 먼저 나오는 것을 모음 ----
function label(G, res){
  const fx = res.fx || [], A = G.anim, ps = A && A.bb && A.bb.ps, P = G.play;
  if(fx.includes('start')) return '경기 시작';
  if(G.over) return G.walkoff ? '끝내기' : '경기 끝';
  if(fx.includes('hr')) return '홈런';
  if(ps && (ps.kind === 'dp' || ps.kind === 'ldp')) return '병살';
  if(ps && ps.kind === 'err') return '실책';
  if(fx.includes('b3')) return '3루타';
  if(fx.includes('b2')) return '2루타';
  if(fx.includes('hit')) return '안타';
  if(P && P.n !== label.pn && P.k === 'steal'){ return '도루'; }
  if(P && P.n !== label.pn && P.k === 'pick'){ return '견제'; }
  if(P && P.n !== label.pn && P.k === 'review'){ return '판독 신청'; }
  if(fx.includes('pchange')) return '투수 교체';
  if(fx.includes('k')) return A && A.res === 'whiff' ? '헛스윙 삼진' : '서서 삼진';
  if(fx.includes('ball') && !fx.includes('ballc')) return '볼넷·사구';
  if(fx.includes('change')) return '공수 교대';
  if(fx.includes('score')) return '득점';
  if(A && A.res === 'inplay' && fx.includes('out')) return A.bb.type === 'gb' ? '땅볼 아웃' : '뜬공 아웃';
  if(fx.includes('batF') || fx.includes('foul')) return '파울';
  if(fx.some(n => /^whiff/.test(n))) return '헛스윙';
  if(fx.includes('strike')) return '스트라이크';
  if(fx.includes('ballc')) return '볼';
  return null;
}
const scenes = [];   // { name, label, fn() }
const want = new Set(), seen = {};
for(let gs = 1; gs <= 14 && scenes.length < 20; gs++){
  const G = newGame({ mode:'detail', innings:3, teams:['star', 'thunder'].map((k, i) => (TEAMS[(gs + i * 3) % TEAMS.length]).key), ctrl:['cpu', 'cpu'], seed: 500 + gs });
  globalThis.G = G;
  let res = flush(G), guard = 0, step = 0;
  const take = r => {
    const lb = label(G, r); if(G.play) label.pn = G.play.n;
    if(lb && !seen[lb] && scenes.length < 20){ seen[lb] = 1; scenes.push({ label: lb, game: gs, step }); }
  };
  take(res);
  while(!G.over && guard++ < 3000){
    step++;
    res = G.review ? resolveReview(G, aiChallenge(G)) : playStep(G, aiDefChoice(G), aiOffChoice(G));
    take(res);
  }
}

// ---- 고른 장면을 다시 돌려, 그 장면의 중계 조각을 기록 ----
function record(sc, i){
  const G = newGame({ mode:'detail', innings:3, teams:['star', 'thunder'].map((k, j) => (TEAMS[(sc.game + j * 3) % TEAMS.length]).key), ctrl:['cpu', 'cpu'], seed: 500 + sc.game });
  globalThis.G = G; label.pn = 0;
  CAST.until = 0; CAST.last = {}; CAST.said = []; CAST.score = null; CAST.animN = undefined; CAST.playN = undefined;
  let res = flush(G), guard = 0;
  for(let st = 0; ; st++){
    const isScene = st === sc.step;
    if(isScene){ played.length = 0; seedRandom(1000 + i); }
    // 장면 전까지의 중계도 같은 순서로 불러 상태(앞 점수, 본 플레이)를 맞춤
    const out = castResult(res);
    if(isScene) return { label: sc.label, game: sc.game, step: sc.step, ret: out && { at: Math.round(out.at * 100) / 100, end: Math.round(out.end * 100) / 100 }, clips: played.map(p => p.join(' ')) };
    played.length = 0;
    if(G.over || guard++ > 3000) throw new Error('장면을 찾지 못함 ' + sc.label);
    res = G.review ? resolveReview(G, aiChallenge(G)) : playStep(G, aiDefChoice(G), aiOffChoice(G));
  }
}
const snap = scenes.map(record);

// ---- 이닝 끝 해설이 이닝 상황과 맞는지 (새 녹음 아이디까지 있는 것처럼 꾸며서) ----
const POSN = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'], isE2 = (r, k) => (r.events || []).some(e => e.k === k);
const NEWIDS = ['a_inn_big', 'a_inn_run1', 'a_inn_runs', 'a_inn_k', 'a_inn_dp', 'a_inn_lob', 'a_inn_escape'];
const innErrs = [], seenCat = {};
{
  const real = CAST.idx; CAST.idx = { ...real }; NEWIDS.forEach(id => { CAST.idx[id] = 1; CAST.buf[id] = { duration: dur(id), id }; });
  globalThis.SET.analyst = 'often';
  for(let gs = 100; gs < 130; gs++){
    const G = newGame({ mode:'detail', innings:4, teams:[TEAMS[gs % 10].key, TEAMS[(gs + 4) % 10].key], ctrl:['cpu', 'cpu'], seed: 900 + gs });
    globalThis.G = G; CAST.until = 0; CAST.last = {}; CAST.said = []; CAST.score = null;
    let res = flush(G), guard = 0;
    while(!G.over && guard++ < 3000){
      res = G.review ? resolveReview(G, aiChallenge(G)) : playStep(G, aiDefChoice(G), aiOffChoice(G));
      const half = (res.events || []).filter(e => e.k === 'inning').pop(); if(!half || G.over) continue;
      played.length = 0; seedRandom(gs * 7 + guard); castResult(res);
      const ids = played.map(p => p[1].replace(/-\d+$/, '')), quiet = half.hits + half.walks + half.errors === 0;
      const has = id => ids.includes(id), tag = `${gs}번 경기 ${half.inning}${half.top ? '초' : '말'}(득점 ${half.runs} 안타 ${half.hits} 볼넷 ${half.walks} 실책 ${half.errors} 병살 ${half.dp} 잔루 ${half.lob} 삼진 ${half.ks})`;
      if(has('a_inning1')){ seenCat.clean = 1; if(half.runs || !quiet) innErrs.push(`${tag}: 삼자범퇴가 아닌데 "깔끔하게"`); }
      if(has('a_inning2') || has('a_inn_dp') || has('a_inn_lob') || has('a_inn_escape')){ seenCat.escape = 1; if(half.runs || quiet) innErrs.push(`${tag}: 실점했거나 출루가 없는데 "실점 없이 막음" 계열`); }
      if(has('a_inn_big')){ seenCat.big = 1; if(half.runs < 3) innErrs.push(`${tag}: 대량 실점 해설이 맞지 않음`); }
      if(has('a_inn_run1')){ seenCat.run1 = 1; if(half.runs !== 1) innErrs.push(`${tag}: 1실점 해설이 맞지 않음`); }
      if(has('a_inn_runs')){ if(half.runs !== 2) innErrs.push(`${tag}: 2실점 해설이 맞지 않음`); }
      if(has('a_inn_k') && !(quiet && half.ks >= 3)) innErrs.push(`${tag}: 삼진 해설이 맞지 않음`);
      if(has('a_inn_dp') && !half.dp) innErrs.push(`${tag}: 병살 해설인데 병살이 없음`);
      if(has('a_inn_lob') && half.lob < 3) innErrs.push(`${tag}: 잔루 해설인데 잔루가 적음`);
    }
  }
  CAST.idx = real; globalThis.SET.analyst = 'some';
  ['clean', 'escape', 'run1'].forEach(k => { if(!seenCat[k]) innErrs.push(`이닝 끝 해설 시험: ${k} 경우가 한 번도 나오지 않음`); });
}
// ---- 새 녹음 아이디(수비수·송구·히트 앤드 런)가 있는 것처럼 꾸며서, 맞는 때에 나오는지 ----
{
  const real = CAST.idx; CAST.idx = { ...real };
  const NEW2 = ['thr_ask', 'thr_none', 'c_hitrun1', 'c_hitrun2', 'a_hitrun1', 'a_hitrun2', ...POSN.flatMap(k => [`pos_${k}_c`, `pos_${k}_to`, `pos_${k}_at`]), 'thr_0', 'thr_1', 'thr_2', 'thr_3'];
  NEW2.forEach(id => { CAST.idx[id] = 1; CAST.buf[id] = { duration: dur(id), id }; });
  globalThis.SET.analyst = 'often';
  const seen2 = {};
  for(let gs = 200; gs < 240; gs++){
    const G = newGame({ mode:'detail', innings:3, teams:[TEAMS[gs % 10].key, TEAMS[(gs + 5) % 10].key], ctrl:['human', 'human'], easy:1, seed: 1300 + gs });
    globalThis.G = G; CAST.until = 0; CAST.last = {}; CAST.said = []; CAST.score = null;
    flush(G); let guard = 0, step = 0;
    while(!G.over && guard++ < 2500){
      let res, forced = null;
      if(G.pendingThrow){ const p = G.pendingThrow; forced = p.opts.some(o => o.base < 0) && step++ % 2 ? -1 : p.auto; res = resolveThrow(G, forced); }
      else if(G.review) res = resolveReview(G, false);
      else { const O = aiOffChoice(G); if(G.bases[0] != null && G.bases[1] == null && ['swing', 'power', 'contact'].includes(O.k) && step % 3 === 0) O.hr = true; res = playStep(G, aiDefChoice(G), O); step++; }
      played.length = 0; seedRandom(gs * 13 + guard);
      const asked = isE2(res, 'throwq'); castResult(res);
      const ids = played.map(p => p[1].replace(/-\d+$/, '')), pl = (res.events || []).find(e => e.k === 'play'), A = G.anim;
      if(asked){ seenCat2('ask'); if(!ids.includes('thr_ask')) innErrs.push(`${gs}번 경기: 송구를 묻는데 "송구 선택!"이 없음`); }
      else if(ids.includes('thr_ask')) innErrs.push(`${gs}번 경기: 묻지 않는데 "송구 선택!"`);
      if(forced === -1){ seenCat2('none'); if(!ids.includes('thr_none')) innErrs.push(`${gs}번 경기: 던지지 않기로 했는데 thr_none이 없음`); }
      else if(ids.includes('thr_none')) innErrs.push(`${gs}번 경기: 던졌는데 thr_none`);
      if((res.events || []).some(e => e.k === 'hitrun')){ seenCat2('hitrun'); if(ids.some(i => /^c_hitrun/.test(i))) seenCat2('hitrunSaid'); }
      else if(ids.some(i => /^c_hitrun/.test(i))) innErrs.push(`${gs}번 경기: 히트 앤드 런이 아닌데 "히트 앤드 런!"`);
      if(pl && pl.pos && A && A.res === 'inplay'){
        const want = `pos_${pl.pos}_${A.bb && A.bb.type === 'gb' ? 'to' : 'at'}`, other = `pos_${pl.pos}_${A.bb && A.bb.type === 'gb' ? 'at' : 'to'}`;
        if(ids.includes(want)) seenCat2('pos'); if(ids.includes(other)) innErrs.push(`${gs}번 경기: 땅볼/뜬공에 맞지 않는 방향 말 ${other}`);
        if(ids.some(i => /^pos_/.test(i) && !i.startsWith(`pos_${pl.pos}_`))) innErrs.push(`${gs}번 경기: 다른 야수(${ids.filter(i => /^pos_/.test(i)).join(',')})를 말함. 실제 ${pl.pos}`);
      }
    }
  }
  CAST.idx = real; globalThis.SET.analyst = 'some';
  ['ask', 'none', 'hitrun', 'hitrunSaid', 'pos'].forEach(k => { if(!seen2[k]) innErrs.push(`새 녹음 연결 시험: ${k} 경우가 한 번도 나오지 않음`); });
  console.log(`새 녹음 연결 시험: ${Object.keys(seen2).join(', ')} 확인`);
  function seenCat2(k){ seen2[k] = 1; }
}
// ---- 2루타·3루타는 타자 주자가 그 베이스에 닿은 뒤에 말하는지, 경기 끝 외침은 경기가 그 결과에서 끝날 때만 하는지 ----
{
  const seenX = {};
  for(let gs = 300; gs < 340; gs++){
    const G = newGame({ mode:'detail', innings:3, teams:[TEAMS[gs % 10].key, TEAMS[(gs + 2) % 10].key], ctrl:['cpu', 'cpu'], easy:1, seed: 2300 + gs });
    globalThis.G = G; CAST.until = 0; CAST.last = {}; CAST.said = []; CAST.score = null;
    flush(G); let guard = 0;
    while(!G.over && guard++ < 2500){
      const res = G.review ? resolveReview(G, aiChallenge(G)) : playStep(G, aiDefChoice(G), aiOffChoice(G));
      const evs = res.events || [], pa = r => evs.some(e => e.k === 'pa' && e.r === r);
      played.length = 0; seedRandom(gs * 17 + guard); castResult(res);
      const A = G.anim, ps = A && A.bb && A.bb.ps, tl = ps ? playTL(A, evs) : null;
      const base = p => p[1].replace(/-\d+$/, '');
      const xbh = played.filter(p => /^r_(double|triple)\d?$/.test(base(p))), hit = played.filter(p => /^r_(hit\d+|bunt_hit\d)$/.test(base(p)));
      if(ps && (pa('b2') || pa('b3')) && ps.runT){
        seenX.xbh = 1;
        xbh.forEach(x => { if(x[0] < tl.contact + ps.runT - 0.01) innErrs.push(`${gs}번 경기: ${base(x)}를 타자 주자가 도착하기 전(${x[0]}초 < ${(tl.contact + ps.runT).toFixed(2)}초)에 말함`); });
        if(xbh.length && hit.length && xbh[0][0] < hit[0][0]) innErrs.push(`${gs}번 경기: 안타 말보다 장타 말이 먼저`);
        if(xbh.length) seenX.said = 1;
      }
      if(!(pa('b2') || pa('b3')) && xbh.length) innErrs.push(`${gs}번 경기: 장타가 아닌데 2루타·3루타를 말함`);
      const endsNow = evs.some(e => e.k === 'game' && e.e === 'end'), walk = evs.some(e => e.k === 'game' && e.walkoff);
      if(played.some(p => /^r_walkoff/.test(base(p))) && !walk) innErrs.push(`${gs}번 경기: 끝내기가 아닌데 끝내기를 외침`);
      // 경기가 끝나면 해설도 늘 인사하고, 그다음에 캐스터가 인사함
      if(endsNow && played.some(p => base(p) === 'c_thanks')){ const i = played.findIndex(p => /(^|\/)a_bye$/.test(base(p))), j = played.findIndex(p => base(p) === 'c_thanks'); seenX.bye = (seenX.bye || 0) + 1; if(i < 0 || j < i) innErrs.push(`${gs}번 경기: 끝날 때 해설이 인사하지 않음`); }
      if(played.some(p => base(p) === 'end') && !endsNow) innErrs.push(`${gs}번 경기: 경기가 이 결과에서 끝나지 않았는데 끝났다고 말함`);
      // 말이 실제 상황과 맞는지: 1루에서 아웃은 타자가 1루에서 아웃일 때만, "떨어집니다"는 땅볼 안타에 쓰지 않음 등
      const plE = evs.find(e => e.k === 'play'), typ = A && A.bb && A.bb.type, has1 = id => played.some(p => base(p) === id);
      if(has1('r_groundout1') && !(plE && plE.kind === 'go')) innErrs.push(`${gs}번 경기: 타자가 1루에서 아웃이 아닌데 "1루에서 아웃"`);
      if(has1('r_hit6') && typ !== 'gb') innErrs.push(`${gs}번 경기: 땅볼이 아닌데 "내야를 빠져나갑니다"`);
      if(has1('r_hit1') && typ === 'gb') innErrs.push(`${gs}번 경기: 땅볼 안타에 "떨어집니다"`);
      if(played.some(p => base(p) === 'r_double') && !(plE && plE.wall)) innErrs.push(`${gs}번 경기: 담장을 맞지 않았는데 "펜스까지 굴러갑니다"`);
      if(has1('r_catch4') && typ === 'ld') innErrs.push(`${gs}번 경기: 직선타에 "평범한 뜬공"`);
      if(has1('r_groundout1') || has1('r_hit6') || has1('r_catch4')) seenX.rules = 1;
      if(walk) seenX.walk = 1;
    }
  }
  ['xbh', 'said', 'walk', 'rules', 'bye'].forEach(k => { if(!seenX[k]) innErrs.push(`장타·끝내기 시험: ${k} 경우가 한 번도 나오지 않음`); });
  console.log(`장타·끝내기 시험: ${Object.keys(seenX).join(', ')} 확인`);
}
// ---- 4차 대본(voice/script4.txt)을 모두 녹음한 것처럼 꾸며서: 상황에 안 맞는 말이 없고, 첫마디로 결과가 짐작되지 않고, 같은 말이 되풀이되지 않는지 ----
function variety(full){
  const real = CAST.idx, all = fs.readFileSync(path.join(__dirname, '..', 'voice', 'script4.txt'), 'utf8').trim().split('\n').map(l => l.split('\t')[2]);
  CAST.idx = { ...real };
  if(full) all.forEach(id => { const m = id.match(/^(.*)-(\d+)$/), b = m ? m[1] : id, k = m ? +m[2] : 1; CAST.idx[b] = Math.max(CAST.idx[b] || 0, k); CAST.buf[id] = { duration: dur(id), id }; });
  globalThis.SET.analyst = 'often';
  const first = {}, said = new Set(), rep = { n:0, same:0 }; let lastFirst = '', nHit = 0, nIn = 0;
  for(let gs = 400; gs < 460; gs++){
    const G = newGame({ mode:'detail', innings:5, teams:[TEAMS[gs % 10].key, TEAMS[(gs + 3) % 10].key], ctrl:['cpu', 'cpu'], easy:1, seed: 3300 + gs });
    globalThis.G = G; CAST.until = 0; CAST.last = {}; CAST.said = []; CAST.score = null;
    flush(G); let guard = 0; seedRandom(gs * 19);
    while(!G.over && guard++ < 2500){
      const wasSteal = G.log.length, res = G.review ? resolveReview(G, aiChallenge(G)) : playStep(G, aiDefChoice(G), aiOffChoice(G));
      const evs = res.events || [], A = G.anim; if(!evs.some(e => e.k === 'pitch')) continue;
      played.length = 0; ctx.currentTime += 60; castResult(res);
      const ids = played.map(p => p[1].replace(/-\d+$/, '')), has1 = id => ids.includes(id), typ = A.res === 'inplay' && A.bb && A.bb.type, pa = r => evs.some(e => e.k === 'pa' && e.r === r), foul = evs.some(e => e.k === 'call' && e.c === 'foul');
      played.forEach(p => said.add(p[1]));
      const bad = (c, m) => { if(c) innErrs.push(`${gs}번 경기: ${m} (공 ${A.x.toFixed(2)}, ${A.y.toFixed(2)})`); };
      bad(has1('r_ball3') && !(A.y < -0.9), '낮지 않은데 "낮습니다"'); bad(has1('r_ball4') && !(A.y > 0.9), '높지 않은데 "높게 빠집니다"'); bad(has1('r_ball5') && !(A.x > 0.9), '바깥쪽이 아닌데 "바깥으로"'); bad(has1('r_ball7') && !(A.x < -0.9), '몸쪽이 아닌데 "몸쪽으로"');
      bad(has1('r_strike6') && Math.max(Math.abs(A.x), Math.abs(A.y)) >= 0.4, '한가운데가 아닌데 "한가운데"'); bad(has1('r_whiff8') && A.t !== 'FB', '빠른 공이 아닌데 "빠른 공에 밀렸습니다"');
      bad((has1('r_hit7') || has1('r_hit10')) && typ === 'gb', '땅볼 안타에 뜬 타구 말'); bad(has1('r_hit11') && typ !== 'gb', '뜬 타구에 "내야를 뚫습니다"'); bad((has1('r_catch6') || has1('r_catch7')) && typ === 'ld', '직선타에 맞지 않는 말');
      bad((has1('r_bunt_hit1') || has1('r_bunt_hit2')) && !(pa('b1') && A.bb.ps.bunt), '번트 안타가 아닌데 "번트 안타"'); bad(ids.some(i => /^r_steal_fail/.test(i)) && !evs.some(e => e.k === 'steal' && !e.safe), '도루 실패가 아닌데 "도루 실패"');
      bad(ids.some(i => /^r_groundout[1246]$/.test(i) && i !== 'r_groundout2') && !(evs.find(e => e.k === 'play') || {}).kind === 'go', '1루 아웃이 아닌데 1루 아웃 말');
      // 공이 맞은 뒤의 첫마디
      if((A.res === 'inplay' && !(A.bb.ps && A.bb.ps.bunt)) || (foul && A.res === 'foul')){
        const f = ids.find(i => /^(c_|pos_|r_)/.test(i)); if(!f) continue;
        const hit = pa('b1') || pa('b2') || pa('b3') || pa('hr') ? 1 : 0; nIn++; nHit += hit;
        const x = first[f] ||= { n:0, hit:0 }; x.n++; x.hit += hit; rep.n++; if(f === lastFirst) rep.same++; lastFirst = f;
      }
    }
  }
  CAST.idx = real; globalThis.SET.analyst = 'some'; ctx.currentTime = 0;
  const base = nHit / nIn, open = Object.entries(first).filter(([k, v]) => /^c_(hit[1-4]|open)/.test(k) && v.n >= 60);
  const top = Math.max(...Object.values(first).map(v => v.n)) / nIn;
  console.log(`말 다양성(${full ? '4차 녹음까지' : '지금 녹음만'}): 첫마디 ${Object.keys(first).length}가지, 가장 흔한 첫마디 ${(top * 100).toFixed(0)}%, 바로 앞과 같은 첫마디 ${(rep.same / rep.n * 100).toFixed(1)}%, 안타일 확률 전체 ${(base * 100).toFixed(0)}% · 첫마디별 ${open.map(([k, v]) => `${k} ${(v.hit / v.n * 100).toFixed(0)}`).join(', ')}`);
  open.forEach(([k, v]) => { if(Math.abs(v.hit / v.n - base) > 0.14) innErrs.push(`첫마디 ${k}만 듣고 안타인지 짐작됨: ${(v.hit / v.n * 100).toFixed(0)}% (전체 ${(base * 100).toFixed(0)}%)`); });
  if(rep.same / rep.n > 0.05) innErrs.push(`같은 첫마디가 연달아 나오는 비율이 높음 ${(rep.same / rep.n * 100).toFixed(1)}%`);
  if(full){ const never = all.filter(id => !said.has(id) && !/^c_ph/.test(id)); if(never.length) innErrs.push('4차 대본에서 한 번도 안 나온 줄: ' + never.join(', ')); }
}
variety(false); variety(true);
console.log(`이닝 끝 맥락 시험: ${Object.keys(seenCat).join(', ')} 확인, 어긋남 ${innErrs.length}건`);

// ---- 점검: 스냅샷과 별개로 늘 지켜야 하는 것 ----
const errs = [...innErrs];
if(snap.length !== 20) errs.push(`장면이 ${snap.length}개 (20개여야 함)`);
snap.forEach(s => {
  let prevEnd = -1;
  s.clips.forEach(c => {
    const [t, name] = c.split(' '), base = name.replace(/-\d+$/, '');
    if(!IDX[base] && !IDX[name]) errs.push(`${s.label}: 녹음 목록에 없는 조각 ${name}`);
    if(+t < prevEnd - 0.001) errs.push(`${s.label}: 조각이 겹침 ${c} (앞 조각이 ${prevEnd}에 끝남)`);
    prevEnd = +t + dur(name) + 0.08;
  });
  if(s.label !== '파울' && s.label !== '볼' && !s.clips.length) errs.push(`${s.label}: 아무 말도 하지 않음`);
});

if(UPDATE){
  fs.writeFileSync(SNAP, JSON.stringify(snap, null, 1) + '\n');
  console.log(`스냅샷 저장: ${snap.length}장면, 조각 ${snap.reduce((n, s) => n + s.clips.length, 0)}개`);
} else if(!fs.existsSync(SNAP)){
  errs.push('caster.snap.json이 없음: --update로 저장');
} else {
  const old = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
  snap.forEach((s, i) => {
    const o = old[i];
    if(!o) { errs.push(`${s.label}: 저장한 스냅샷에 없는 장면`); return; }
    if(JSON.stringify(o) !== JSON.stringify(s)) errs.push(`장면 ${i + 1} ${s.label} 달라짐:\n    저장: ${o.clips.join(', ')}\n    지금: ${s.clips.join(', ')}`);
  });
  if(old.length !== snap.length) errs.push(`장면 수 ${old.length} → ${snap.length}`);
}
snap.forEach((s, i) => console.log(`${String(i + 1).padStart(2)}. ${s.label.padEnd(8)} 조각 ${s.clips.length}개: ${s.clips.map(c => c.split(' ')[1]).join(' ')}`));
if(errs.length){ console.log('\n중계 시험 오류:\n  ' + errs.join('\n  ')); process.exit(1); }
console.log('\n중계 시험 통과' + (UPDATE ? ' (스냅샷 새로 저장)' : ' (스냅샷과 같음)'));

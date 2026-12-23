// 육성 이야기 더하기(career-saga2.js) 시험: 새 이야기·사람 이야기·그날의 일·도전 과제·히로인 글을 모두 불러 보고 undefined/NaN/빈 글·선택지 없음·유형별 차이·8시즌 긴 진행에서 나오는 양을 확인
// 사용법: node baseball/tests/saga2.js [시즌 수 8] [씨앗]
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
globalThis.document = { documentElement:{ classList:{ add(){}, remove(){}, toggle(){}, contains(){ return false; } }, dataset:{} }, querySelector(){ return null; }, addEventListener(){}, baseURI:'http://x/' };
globalThis.location = { search:'', hostname:'localhost' };
['util.js', 'data.js', 'engine.js', 'playsim.js', 'timeline.js', 'ai.js', 'league.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
vm.runInThisContext(`
var LSRC = 'career', STORE = { L:null }, NEW = { len:24, mode:'simple', kind:'career' }, SAID = [];
function LG(){ return STORE.L; } function setLG(L){ STORE.L = L; } function saveLeague(){}
function leagueNews(L){ const n = L.newsRead || 0; L.newsRead = L.news.length; return L.news.slice(n); }
function go(make, via, lines){ if(lines) SAID.push(...lines); } function stay(m){ if(m) SAID.push(m); } function playFx(){} function speak(){} function openDlg(){} function note(){}
const myRank = L => standings(L).find(x => x.T.key === L.my); function loadSaved(){ return null; } function batLine(p){ return p.name + ': 기록'; } function pitLine(p){ return p.name + ': 기록'; }
function careerText(r){ const c = r.cs || {}; return r.pit ? '통산 ' + (c.w || 0) + '승 ' + (c.l || 0) + '패' : '통산 ' + (c.h || 0) + '안타 ' + (c.hr || 0) + '홈런'; }
function homeScreen(){} function standScreen(){} function bagScreen(){} function awardLines(){ return []; } function seriesText(){ return ''; }
`);
['career-grow.js', 'career.js', 'career-life.js', 'career-story.js', 'career-trust.js', 'career-saga.js', 'career-saga2.js', 'career-end.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));

const SEASONS = +process.argv[2] || 8, SEED = +process.argv[3] || 3;
const errs = [], log = [], EVN = {};
const fail = m => { if(errs.length < 25) errs.push(m); };
let rs = SEED; const rndk = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
const size = T => [T.bat.length, T.bench.length, T.sp.length, T.rp.length].join('/');

function newCareer(pit, seed){
  const L0 = (Object.assign(NEWC, { name:'이야기선수', pit, pos:'SS', type: pit ? 'heat' : 'power', role:'sp', team:'star' }), careerNew());
  L0.rng = seed >>> 0 || 1; L0.mv = 2; setLG(L0); return L0;
}
// 첫 화면에 나오는 이야기 장면을 모두 넘김 (선택지는 무작위). 돌려주는 값: 본 장면 수
function scenes(L, seen){
  let n = 0;
  for(let k = 0; k < 40; k++){
    const S = careerHome();
    if(!S || !S.saga) return n;
    if(!S.opts.length){ fail('장면에 선택지가 없음: ' + S.q); return n; }
    if(/undefined|NaN|\[object/.test(S.q + S.opts.map(o => o.t).join())) fail('장면 글에 빈 값: ' + S.q.slice(0, 80));
    seen[S.q.split('.')[0]] = (seen[S.q.split('.')[0]] || 0) + 1;
    const o = S.opts[Math.floor(rndk() * S.opts.length)];
    o.act('key'); n++;
  }
  fail('장면이 끝나지 않음'); return n;
}
// 하루 (career.js 시험과 같은 정책을 줄임)
function playDay(L){
  const c = life(L), p = myP(L);
  if(c.event){ const e = EVENTS.find(x => x.id === c.event); EVN[c.event] = (EVN[c.event] || 0) + 1; delete c.event; if(e) e.opts[Math.floor(rndk() * e.opts.length)][1](L, c, p); }
  if(c.offer) signContract(L, c.offer);
  if(L.phase === 'done'){ const r = nextSeasonCore(L); return r.retire ? 'retire' : 'season'; }
  if(c.camp > 0) c.camp = 0;
  if(!c.hurt){ if((c.fatigue || 0) > 55) trainDay(L, null); else { const list = isPit(p) ? PIT_TRAIN : BAT_TRAIN, t = list[Math.floor(rndk() * list.length)]; trainDay(L, t[0], t[2]); } }
  if(c.where === 'minor' && L.phase === 'season'){ const { o } = minorGameOpts(L, 'detail'); const G2 = newGame(o); simMine(G2, c.id); careerGrowFromGame(L, G2, true); leagueAdvance(L, null); }
  else if(c.hurt > 0 || L.phase !== 'season') leagueAdvance(L, null);
  else { const g = myGameToday(L); if(g){ const G2 = newGame(leagueGameOpts(L, g.a, g.h, ['cpu', 'cpu'], 'manager', 'pitch')); simMine(G2, c.id); careerGrowFromGame(L, G2, false); leagueAdvance(L, G2); } else leagueAdvance(L, null); }
  careerAfterDay(L);
  return null;
}
// 사람 만나기: 아는 사람 가운데 하나와 이야기·데이트·고백
function meetSomeone(L){
  const s = SG(L), ids = Object.keys(s.met); if(!ids.length) return;
  const id = s.lover || ids[Math.floor(rndk() * ids.length)], S = heroMeet(id);
  const can = S.opts.filter(o => !o.hide && o.n !== 9 && o.n !== 2);
  const o = can.find(x => x.n === 5) || can.find(x => x.n === 4) || can[Math.floor(rndk() * can.length)];
  if(o) o.act('key');
}
function toTeam(L){ const p = myP(L); if(isPit(p)){ p.vel = 165; p.ctl = 95; p.stf = 95; p.sta = 95; } else statKeys(p).forEach(k => { p[k] = 95; }); delete C(L).downUntil; promote(L); if(C(L).where !== 'team') fail('시험: 1군 승격이 안 됨'); return L; }
const bad = t => /undefined|NaN|\[object|null/.test(String(t));
const NEWSTORY = ['firstnight', 'slump2', 'rivalduel', 'crossroads', 'captain', 'losing', 'record', 'passing', 'lastchamp'];
const NEWCH = ['bpc', 'keeper', 'listener', 'trans', 'ump', 'club', 'snack', 'analyst'];
const numsOk = (L, tag) => { const c = C(L), p = myP(L); [c.money, c.fame, c.trust, c.mates, p.cond, c.fatigue].forEach((v, i) => { if(!Number.isFinite(v)) fail(`${tag}: 숫자가 이상함 ${i} ${v}`); }); statKeys(p).forEach(k => { if(!Number.isFinite(p[k])) fail(`${tag}: 능력치 ${k}=${p[k]}`); }); };
const sceneOk = (sc, tag) => {
  if(!sc) return fail(`${tag}: 장면이 없음`);
  if(!sc.text || bad(sc.text) || (sc.more || []).some(bad)) fail(`${tag}: 장면 글이 이상함 ${String(sc.text).slice(0, 40)}`);
  if(!sc.opts || sc.opts.length < 1 || sc.opts.length > 4) fail(`${tag}: 선택지 수 ${sc.opts && sc.opts.length}`);
  if(!sc.name && !sc.who) fail(`${tag}: 말하는 사람이 없음`);
  if(sc.who && sc.who !== 'h' && sc.who !== 'me' && typeof WHO0 !== 'undefined' && !WHO0.includes(sc.who)) fail(`${tag}: 그림 이름표가 없음 ${sc.who}`);
  sc.opts.forEach(o => { if(!o[0] || bad(o[0])) fail(`${tag}: 선택지 글이 이상함`); if(o[0].length > 40) fail(`${tag}: 선택지가 너무 김 ${o[0]}`); });
  const long = [sc.text, ...(sc.more || [])].join(' ').length; return long;
};
const fresh = (pit, seed, setup) => { const L = toTeam(newCareer(pit, seed)), c = life(L), p = myP(L); c.fame = 60; c.money = 8000; c.trust = 70; c.mates = 70; L.phase = 'season'; L.day = 30; p.seasons = 6; p.age = 34; (setup || (() => {}))(L, c, p); return L; };
const lens = [];
const WHO0 = Object.values(PEOPLE).map(x => x.who).filter(Boolean);
// 1. 메인 이야기: 장면마다 선택지를 하나씩 모두 눌러 봄 (타자·투수, 유형별)
{
  const types = { false:['contact', 'power', 'speed', 'glove'], true:['heat', 'ctl', 'break'] };
  let n = 0;
  for(const pit of [false, true]) for(const type of types[pit]) for(const id of NEWSTORY){
    const st = STORY.find(x => x.id === id); if(!st){ fail('이야기가 없음 ' + id); continue; }
    const probe = fresh(pit, 300, (L, c) => { c.type = type; });
    const sc0 = st.scene(probe, C(probe), myP(probe)); sceneOk(sc0, `${id}/${type}`);
    for(let i = 0; i < sc0.opts.length; i++){
      const L = fresh(pit, 300 + i, (L, c) => { c.type = type; }), sc = st.scene(L, C(L), myP(L)), r = sc.opts[i][1](L, C(L), myP(L)); n++;
      if(!Array.isArray(r) || r.some(bad)) fail(`${id}/${type} 선택지 ${i + 1} 결과가 이상함: ${JSON.stringify(r)}`);
      lens.push([id, [sc.text, ...(sc.more || [])].join(' ').length]); numsOk(L, `${id}/${type}`);
    }
  }
  // 조건: 처음 상태에서는 아무것도 한꺼번에 터지지 않음
  const L0 = newCareer(false, 11), c0 = C(L0), s0 = SG(L0); toTeam(L0); L0.phase = 'season'; L0.day = 2; myP(L0).seasons = 0; myP(L0).age = 20; sgCheck(L0);
  const early = NEWSTORY.filter(x => s0.st[x]); if(early.length) fail('새 이야기가 처음부터 나옴: ' + early.join(','));
  log.push(`  메인 이야기 새 ${NEWSTORY.length}개(전체 ${STORY.length}): 선택지 ${n}번 눌러 봄(타자·투수·유형 7가지), 처음엔 안 나옴`);
}
// 2. 사람 이야기: 무작위로 오가며(100번) 모든 장면·선택지를 한 번 이상, 결말 둘 이상, 타자·투수
{
  const cov = [];
  for(const id of NEWCH){
    const ch = CHAINS.find(x => x.id === id); if(!ch){ fail('사람 이야기가 없음 ' + id); continue; }
    if(ch.steps.length < 3 || ch.steps.length > 5) fail(`${id}: 장면 수 ${ch.steps.length}`);
    const seenTxt = new Set(), seenOpt = new Set(), ends = new Set(); let scn = 0;
    for(const pit of [false, true]){
      const L = fresh(pit, 400 + id.length, (L, c) => { c.rival = null; }), c = C(L), p = myP(L);
      for(let w = 0; w < 70; w++){
        const st = { step:0, at:0, f:{}, wait:1 };
        for(let k = 0; k < ch.steps.length; k++){
          let sc; try { sc = ch.steps[k].scene(L, c, p, st); } catch(e){ fail(`${id} 장면 ${k + 1} 오류 ${e.message}`); break; }
          if(!sc){ break; }
          const len = sceneOk(sc, `${id}#${k + 1}`); lens.push([id + '#' + (k + 1), len]);
          seenTxt.add(k + ':' + sc.text); scn++;
          const oi = Math.floor(rndk() * sc.opts.length); seenOpt.add(`${k}:${sc.text.slice(0, 12)}:${oi}`);
          c.money = Math.max(c.money, 3000);
          let r; try { r = sc.opts[oi][1](L, c, p); } catch(e){ fail(`${id} 선택지 오류 ${e.message}`); break; }
          if(!Array.isArray(r) || r.some(bad)) fail(`${id}#${k + 1} 결과 이상 ${JSON.stringify(r)}`);
          if(k === ch.steps.length - 1) ends.add(sc.text);
        }
        numsOk(L, id);
      }
    }
    // 장면 안 모든 선택지 한 번씩
    ch.steps.forEach((step, k) => { const probes = new Set(); for(let t = 0; t < 40; t++){ const st = { step:k, at:0, f:{ r:[0, 1, 2][t % 3], n:t % 3, h:t % 3, v:t % 3, w:t % 3, s:t % 3, m:t % 3, d:t % 3, e:t % 3, g:t % 3, a:t % 3, b:t % 3, i:t % 3, q:t % 3, k:1 + t % 3, t:t % 3 }, wait:1 }; const L = fresh(t % 2 === 1, 500 + t), c = C(L); let sc; try { sc = step.scene(L, c, myP(L), st); } catch(e){ fail(`${id} 장면 ${k + 1} 오류`); continue; } if(!sc) continue; probes.add(sc.text);
      sc.opts.forEach((o, oi) => { let r; try { r = o[1](L, c, myP(L)); } catch(e){ fail(`${id}#${k + 1} 선택지 ${oi + 1} 오류 ${e.message}`); return; } if(!Array.isArray(r) || r.some(bad)) fail(`${id}#${k + 1} 선택지 ${oi + 1} 결과 이상 ${JSON.stringify(r)}`); }); }
      if(k === ch.steps.length - 1 && probes.size < 2) fail(`${id}: 마지막 장면의 결말이 하나뿐`); });
    if(ends.size < 2) fail(`${id}: 무작위로 돌려도 결말이 ${ends.size}개뿐`);
    cov.push(`${id}(${ch.steps.length}장면, 결말 ${ends.size})`);
  }
  log.push(`  새 사람 이야기 ${NEWCH.length}묶음(전체 ${CHAINS.length}): ${cov.join(' ')}`);
}
// 3. 그날의 일 새 22개: 모든 선택지를 유형 7가지 × 타자·투수 × 상태 두 가지로 누름
{
  const OLD = new Set(['senior', 'fan', 'sponsor', 'press', 'cold', 'rival', 'coach', 'birthday', 'family', 'fanmeet', 'charity', 'tvnews', 'variety', 'mentor', 'slumptalk', 'jinx', 'auction', 'hometown', 'rainday', 'mateb', 'clubday', 'uniform', 'vol', 'photo', 'letter', 'visit', 'sunrise', 'dinner', 'secret']);
  const NEWEV = EVENTS.filter(e => !OLD.has(e.id)); let n = 0, diff = 0;
  const types = [['contact', 'power', 'speed', 'glove'], ['heat', 'ctl', 'break']];
  for(const e of NEWEV){
    if(e.opts.length < 2 || e.opts.length > 3) fail('그날의 일 선택지 수: ' + e.id);
    if(!EV_WHO[e.id]) fail('그날의 일에 사람 그림이 없음: ' + e.id);
    if(typeof EV_BG_MORE === 'object' && !EV_BG_MORE[e.id]) fail('그날의 일 배경이 없음: ' + e.id);
    for(const pit of [false, true]) for(const type of types[pit ? 1 : 0]) for(const cond of [-2, 1]) e.opts.forEach((o, i) => {
      const L = fresh(pit, 600 + i, (L, c, p) => { c.type = type; p.cond = cond; c.fatigue = cond < 0 ? 60 : 5; });
      const c = C(L), p = myP(L); if(!e.ok(L, c)) { L.phase = 'done'; }
      const q = e.q(L, p); if(bad(q) || q.length > 140) fail(`그날의 일 ${e.id} 문장 ${q.slice(0, 30)}`);
      const r = o[1](L, c, p); n++;
      if(!Array.isArray(r) || r.some(bad) || !r.filter(Boolean).length) fail(`그날의 일 ${e.id} 선택지 ${i + 1} 결과 ${JSON.stringify(r)}`);
      if(o[0].length > 40) fail(`그날의 일 ${e.id} 선택지가 김: ${o[0]}`);
      numsOk(L, e.id);
    });
  }
  // 유형에 따라 결과가 갈리는 선택지 수 (같은 선택지를 거포·교타자로 눌러 글이 다른 것)
  for(const e of NEWEV) e.opts.forEach((o, i) => { const outs = new Set(); for(const type of ['power', 'contact', 'speed']) for(const mates of [30, 80]){ const L = fresh(false, 700, (L, c) => { c.type = type; c.mates = mates; }); try { outs.add(o[1](L, C(L), myP(L)).join('|').replace(/\d+/g, '#')); } catch(e2){} } if(outs.size > 1) diff++; });
  if(EVENTS.length < 50) fail(`그날의 일 ${EVENTS.length}개`);
  log.push(`  그날의 일 새 ${NEWEV.length}개(전체 ${EVENTS.length}): 선택지 ${n}번(유형·타자·투수·컨디션) 눌러 봄, 상태에 따라 결과가 갈리는 선택지 ${diff}개`);
}
// 4. 도전 과제 · 히로인 글 · 국가대표 문장
{
  const NEWC = ['h300', 'hr10', 'bb100', 'g3h', 'gsb2', 'w10', 'k200', 'hd30', 'k8', 'ip6', 'fame300', 'rich3', 'mates90', 'trust90', 'ev60', 'goal5', 'medal3', 'st10', 'seas10', 'age38', 'met4'];
  NEWC.forEach(id => { const ch = CHAL.find(x => x.id === id); if(!ch) fail('도전 과제 없음 ' + id); else if(!ch.n || bad(ch.n)) fail('도전 과제 이름 ' + id); });
  if(new Set(CHAL.map(x => x.id)).size !== CHAL.length) fail('도전 과제 id가 겹침');
  // 조건을 채운 선수로 달성되는지 (타자·투수)
  let got = 0;
  for(const pit of [false, true]){
    const L = fresh(pit, 800), c = C(L), s = SG(L), p = myP(L); p.seasons = 12; p.age = 39;
    p.cs = pit ? { w:60, k:900, hd:40, sv:60, g:300, out:2000 } : { h:700, hr:120, bb:300, sb:90, g:700, ab:2500, pa:3000, rbi:400 }; p.ss = {};
    c.fame = 400; c.money = 90000; c.mates = 95; c.trust = 95; c.evN = 80; s.goalWins = 6; s.medals = [{ m:'gold' }, { m:'gold' }, { m:'silver' }]; ['sky', 'chae', 'jiyu', 'seo'].forEach(id => meet(L, id));
    ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].forEach(k => { s.st[k] = 1; });
    const ln = pit ? { pit:true, st:{ k:9, r:0, out:21 } } : { bat:true, st:{ h:3, hr:0, rbi:0, sb:2 } };
    chalCheck(L, { ln, minor:false });
    got += NEWC.filter(id => s.done.includes(id)).length;
  }
  if(got < 17) fail(`새 도전 과제가 조건을 채워도 ${got}개만 달성됨`);
  log.push(`  도전 과제 ${CHAL.length}개(새 ${NEWC.length}): 조건을 채우면 타자·투수 합쳐 ${got}개 달성`);
  // 히로인
  for(const id of Object.keys(HEROES)){
    [HTALK[id], HDATE[id], HGOOD[id], ...HMSG[id]].forEach(a => { if(!a || new Set(a).size !== a.length) fail(`${id}: 히로인 글이 비었거나 겹침`); a.forEach(t => { if(bad(t) || t.length > 130) fail(`${id}: 글이 이상함 ${t.slice(0, 20)}`); }); });
  }
  log.push(`  히로인 글(대화·데이트·문자·활약 말): 사람마다 ${Object.keys(HEROES).map(id => `${HEROES[id].n} 대화${HTALK[id].length} 데이트${HDATE[id].length} 활약${HGOOD[id].length}`).join(' / ')}`);
  [NAT_BAT, NAT_PIT].forEach((D, i) => { ['sit', 'ok', 'no'].forEach(k => { if(new Set(D[k]).size !== D[k].length) fail(`국가대표 ${k} 문장이 겹침`); }); 'abcd'.split('').forEach(k => { if(!D.hint[k] || !D.hint[k].length) fail('국가대표 힌트 없음 ' + k); }); });
  log.push(`  국가대표 상황: 타자 ${NAT_BAT.sit.length}·투수 ${NAT_PIT.sit.length}, 결과 문장 ${NAT_BAT.ok.length + NAT_BAT.no.length}·${NAT_PIT.ok.length + NAT_PIT.no.length}`);
}
// 5. 옛 저장: 새 칸이 없는 저장에서 새 조건을 훑어도 오류가 없음
{
  const L = newCareer(false, 900); toTeam(L); delete C(L).sg; delete C(L).evSeen; delete C(L).mates; delete C(L).trust; L.phase = 'season'; L.day = 40; let ok = true;
  try { for(let i = 0; i < 20; i++){ sgCheck(L); L.day++; STORY.forEach(st => st.when(L, C(L), myP(L), SG(L))); } } catch(e){ ok = false; fail('옛 저장 조건 오류 ' + e.message); }
  log.push(`  옛 저장(sg·evSeen·trust 없음)에서 이야기 조건 훑기: ${ok ? '오류 없음' : '오류'}`);
}
// 6. 긴 진행(8시즌 × 타자·투수 × 씨앗 2): 새 이야기·사람 이야기·그날의 일이 실제로 얼마나 나오는지
{
  const EVSEEN = {};
  const sum = [];
  for(const [pit, seed] of [[false, 31], [true, 32], [false, 33], [true, 34]]){
    const L = newCareer(pit, seed), s = SG(L), c = C(L); let season = 1, days = 0, sc = 0; const evs = {};
    while(season <= 8 && days < 20000){
      days++; sc += scenes(L, {}); if(c.where !== 'abroad' && rndk() < 0.25) meetSomeone(L);
      if(c.event){ evs[c.event] = 1; }
      const r = playDay(L); if(r === 'retire') break; if(r === 'season') season++;
    }
    const ns = NEWSTORY.filter(x => s.st[x]).length, nc = NEWCH.filter(x => s.ch[x]).length, nd = NEWCH.filter(x => s.ch[x] && s.ch[x].done).length;
    sum.push(`${pit ? '투수' : '타자'}${seed}: ${season - 1}시즌 새 메인 ${ns}/9 새 사람 시작 ${nc}/8 끝 ${nd}`);
    if(ns < 3) fail(`${pit ? '투수' : '타자'}: 8시즌에 새 메인 이야기가 ${ns}개뿐`);
  }
  log.push('  긴 진행 ' + sum.join(' · '));
}
const mx = lens.sort((a, b) => b[1] - a[1]).slice(0, 8);
log.push(`  가장 긴 장면(글자 수): ${mx.map(x => x[0] + ' ' + x[1]).join(', ')}`);
console.log(log.join('\n'));
if(errs.length){ console.log('시험 오류:\n  ' + errs.join('\n  ')); process.exit(1); }
console.log('모두 통과');

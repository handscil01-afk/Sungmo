// 육성 이야기 모드 시험(화면 없이): 이야기 장면·히로인·사람 이야기·특수 능력·시즌 목표·도전 과제·국가대표·해외 진출을 여러 시즌 자동 진행
// 확인: 오류 없음 · 명단 크기 유지 · 해외에서 돌아오면 1군 명단에 있음 · 특수 능력이 경기 계산에 들어가도 NaN 없음
// 사용법: node baseball/tests/saga.js [시즌 수=8] [씨앗]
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
function homeScreen(){} function standScreen(){} function bagScreen(){} function awardLines(){ return []; } function seriesText(){ return ''; }
`);
['career-grow.js', 'career.js', 'career-life.js', 'career-story.js', 'career-trust.js', 'career-saga.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));

const SEASONS = +process.argv[2] || 8, SEED = +process.argv[3] || 3;
const errs = [], log = [];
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
  if(c.event){ const e = EVENTS.find(x => x.id === c.event); delete c.event; if(e) e.opts[0][1](L, c, p); }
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
function learnSkills(L){
  for(let i = 0; i < 3; i++){ const S = skillScreen(0), o = S.opts.filter(x => !x.hide && x.n < 8)[0]; if(!o) return; const sp0 = SG(L).sp; o.act('key'); if(SG(L).sp === sp0) return; }
}
function run(pit, seed){
  const L = newCareer(pit, seed), c = C(L), seen = {}, T = L.teams[L.my], s0 = size(T), who = pit ? '투수' : '타자';
  let season = 1, days = 0, nScenes = 0, abroadSeasons = 0, returned = false;
  while(season <= SEASONS && days < 20000){
    days++;
    nScenes += scenes(L, seen);
    // 몇 시즌 뒤에는 국가대표·해외 진출이 나오도록 실력과 인기를 올림
    if(season >= 4 && !c.abT && c.where === 'team'){ const p = myP(L); c.fame = Math.max(c.fame, 60); p.seasons = Math.max(p.seasons || 0, 3); }
    if(c.where === 'abroad'){
      const S = careerHome();
      if(L.phase === 'done' && C(L).ab.season >= 1){ abroadSeasons = C(L).ab.season; const o = S.opts.find(x => x.n === (abroadSeasons >= 2 ? 2 : 1)); o.act('key'); if(abroadSeasons >= 2){ returned = true; if(c.where !== 'team') fail(`${who}: 해외에서 돌아왔는데 1군이 아님 (${c.where})`); else if(!allPlayers(L.teams[L.my]).includes(myP(L))) fail(`${who}: 돌아왔는데 1군 명단에 없음`); if(size(L.teams[L.my]) !== s0) fail(`${who}: 귀국 뒤 명단 크기가 바뀜`); } season++; continue; }
      const o = S.opts[Math.floor(rndk() * 3)]; o.act('key');
      if(rndk() < 0.3) meetSomeone(L);
      continue;
    }
    if(rndk() < 0.25) meetSomeone(L);
    if(SG(L).sp >= 3) learnSkills(L);
    if(SG(L).sp >= 8){ const S = spTrainScreen(); S.opts[Math.floor(rndk() * (S.opts.length - 1))].act('key'); }
    const r = playDay(L);
    if(r === 'retire') break;
    if(r === 'season'){ season++; if(size(T) !== s0) fail(`${who}: 명단 크기가 바뀜 ${s0} → ${size(T)}`); }
    const p = myP(L); if(!p) { fail(`${who}: ${days}일째 내 선수를 찾지 못함 (${c.where})`); break; }
    if(c.where === 'team' && !allPlayers(L.teams[L.my]).includes(p)) fail(`${who}: 1군인데 명단에 없음`);
  }
  const s = SG(L), p = myP(L);
  if(!s.st.intro) fail(`${who}: 입단식 이야기가 나오지 않음`);
  if(Object.keys(s.met).length < 3) fail(`${who}: 만난 히로인이 ${Object.keys(s.met).length}명뿐`);
  if(!Object.keys(s.ch).length) fail(`${who}: 사람 이야기가 하나도 시작되지 않음`);
  if(!s.medals.length) fail(`${who}: 국가대표 대회가 한 번도 없음`);
  if(!c.abT) fail(`${who}: 해외 진출 제안이 없음`);
  if(!(p.sk || []).length) fail(`${who}: 특수 능력을 하나도 배우지 못함`);
  if(!s.goal) fail(`${who}: 시즌 목표가 없음`);
  if(/NaN|undefined/.test(SAID.join('|'))) fail(`${who}: 말한 글에 빈 값: ` + SAID.filter(x => /NaN|undefined/.test(x)).slice(0, 3).join(' / '));
  log.push(`  ${who}: ${season - 1}시즌 ${days}일, 장면 ${nScenes}개, 히로인 ${Object.entries(s.aff).map(([k, v]) => `${HEROES[k].n} ${v}`).join(', ')}, 연인 ${s.lover ? HEROES[s.lover].n : '없음'}${s.married ? '(결혼)' : ''}`);
  log.push(`    특수 능력: ${skillText(p)}, 포인트 ${s.sp}, 도전 과제 ${s.done.length}개, 목표 달성 ${s.goalWins || 0}번, 사람 이야기 ${Object.entries(s.ch).map(([k, v]) => k + (v.done ? '✓' : v.step)).join(' ')}`);
  log.push(`    국가대표: ${s.medals.map(m => `${m.name} ${m.m}`).join(', ')} · 해외 ${abroadSeasons}시즌${returned ? ', 귀국' : ''} · 명단 ${size(L.teams[L.my])}`);
  return L;
}
run(false, SEED); run(true, SEED + 10);

// 특수 능력: 모든 능력을 단 선수로 컴퓨터끼리 경기해도 계산이 멀쩡한지
{
  const L = newCareer(false, 5), T = L.teams[L.my];
  T.bat.forEach(b => { b.sk = SKILLS.filter(k => k.for !== 'pit').map(k => k.id); });
  [...T.sp, ...T.rp].forEach(q => { q.sk = SKILLS.filter(k => k.for !== 'bat').map(k => k.id); });
  let runs = 0;
  for(let i = 0; i < 6; i++){ const keys = Object.keys(L.teams).filter(k => k !== L.my), G = leagueSim(L, L.my, keys[i % keys.length]); const r = runsOf(G.teams[0]) + runsOf(G.teams[1]); if(!Number.isFinite(r)) fail('특수 능력: 점수가 숫자가 아님'); runs += r; }
  log.push(`  특수 능력 경기 6번: 두 팀 점수 합 ${runs}`);
}
// ---------- 새 콘텐츠 시험 (그날의 일 · 히로인 · 가족 · 사람 이야기 · 해외 · 국가대표 · 특수 능력 · 도전 과제) ----------
// 선수를 바로 1군으로 올림 (능력치를 크게 올려 승격 규칙을 통과)
function toTeam(L){ const p = myP(L); if(isPit(p)){ p.vel = 165; p.ctl = 95; p.stf = 95; p.sta = 95; } else statKeys(p).forEach(k => { p[k] = 95; }); delete C(L).downUntil; promote(L); if(C(L).where !== 'team') fail('시험: 1군 승격이 안 됨'); return L; }
const NEW_EV = ['fanmeet', 'charity', 'tvnews', 'variety', 'mentor', 'slumptalk', 'jinx', 'auction', 'hometown', 'rainday', 'mateb', 'clubday', 'uniform', 'vol', 'photo', 'letter', 'visit', 'sunrise'];
const bad = t => /undefined|NaN|\[object|null/.test(String(t));
// 1. 그날의 일: 가짜 시간을 돌려 조건에 맞는 일이 고루 나오는지, 선택지마다 결과가 멀쩡한지
{
  if(EVENTS.length < 25) fail(`그날의 일이 ${EVENTS.length}가지뿐 (25가지 이상이어야 함)`);
  const cnt = {};
  for(const pit of [false, true]) for(const fame of [5, 30, 80]) for(const phase of ['season', 'done']){
    const L = toTeam(newCareer(pit, 40 + fame + (pit ? 1 : 0))), c = life(L); c.fame = fame; c.money = 3000; c.mates = 80; L.phase = phase; L.day = 20; myP(L).seasons = 4; myP(L).cond = -1;
    for(let i = 0; i < 400; i++){ delete c.event; rollEvent(L); if(c.event) cnt[c.event] = (cnt[c.event] || 0) + 1; }
  }
  const miss = EVENTS.filter(e => !cnt[e.id]).map(e => e.id);
  if(miss.length) fail('나오지 않은 그날의 일: ' + miss.join(','));
  log.push(`  그날의 일 ${EVENTS.length}가지(새 ${NEW_EV.length}): ` + EVENTS.map(e => `${e.id}${cnt[e.id] || 0}`).join(' '));
  // 선택지마다 결과가 문자열 배열이고 빈 값이 없는지 (조건을 모두 열어 둔 선수로)
  for(const pit of [false, true]){
    const L = toTeam(newCareer(pit, 77)), c = life(L); c.fame = 60; c.money = 5000; c.mates = 80; L.phase = 'season'; L.day = 12;
    EVENTS.forEach(e => {
      if(!bad(e.q(L, myP(L))) === false) fail('이벤트 문장에 빈 값: ' + e.id);
      if(e.opts.length < 2) fail('이벤트 선택지가 둘보다 적음: ' + e.id);
      e.opts.forEach((o, i) => { const r = o[1](L, c, myP(L)); if(!Array.isArray(r) || bad(r.join(' '))) fail(`이벤트 ${e.id} 선택지 ${i + 1} 결과가 이상함: ${JSON.stringify(r)}`); });
    });
  }
}
// 2. 히로인: 단계별 인사말·이야기 나누기·데이트·연인 뒤 이야기·고백/청혼 대사 개수
{
  for(const id of Object.keys(HEROES)){
    const n = [HTALK[id].length, HDATE[id].length, HLOVE[id].length, HLS[id].length];
    if(n[0] < 8 || n[1] < 8 || n[2] < 5 || n[3] < 3) fail(`${id}: 이야기·데이트·고백 뒤 이야기가 모자람 ${n}`);
    HMSG[id].forEach((a, k) => { if(k < 3 && a.length < 2) fail(`${id}: 인사말 단계 ${k}가 2개 미만`); if(k >= 4 && a.length < 3) fail(`${id}: 인사말 단계 ${k}가 3개 미만`); });
    HSC[id].forEach((d, k) => { if(d.opts.length < 2) fail(`${id}: 호감도 이야기 ${k}의 선택지가 둘보다 적음`); });
    const L = newCareer(false, 90), s = SG(L), c = life(L); c.money = 9000; meet(L, id); s.aff[id] = 80; s.lover = id;
    for(let k = 0; k < 3; k++){ const sc = sgBuild(L, { t:'love', id, lv:k }); if(!sc || bad(sc.text + sc.more.join())) fail(`${id}: 연인 이야기 ${k}가 안 나옴`); else sc.opts.forEach(o => { const r = o[1](L, c, myP(L)); if(bad(r.join(' '))) fail(`${id}: 연인 이야기 ${k} 결과 빈 값`); }); }
  }
  log.push(`  히로인: 이야기 ${HTALK.sky.length}·데이트 ${HDATE.sky.length}·고백 뒤 ${HLS.sky.length}장면·고백/청혼 대사 ${HLOVE.sky.length}개`);
}
// 3. 결혼 뒤 가족 이야기: 모든 장면이 모든 히로인으로 만들어지고, 긴 시간 진행에서 신혼→기념일→아이 탄생→첫걸음→첫 야구공→경기장→리틀야구가 차례로 나옴
{
  for(const id of Object.keys(HEROES)){
    const L = newCareer(false, 91), s = SG(L), c = life(L); c.money = 9000; meet(L, id); s.aff[id] = 100; s.lover = s.married = id; const f = famOf(L); f.kids.push({ name:'다온', born:1 }); L.season = 9;
    FAM.forEach(sc => { const o = sc.scene(L, c, myP(L), f, id); if(bad(o.text + (o.more || []).join()) || !o.opts.length) fail(`${id}: 가족 장면 ${sc.id}가 이상함`); o.opts.forEach(op => { const r = op[1](L, c, myP(L)); if(!Array.isArray(r) || bad(r.join(' '))) fail(`${id}: 가족 ${sc.id} 결과가 이상함`); }); });
    if(!sagaEpilogue(L).some(t => t.includes(HEROES[id].n))) fail(`${id}: 은퇴식 글에 가족이 없음`);
  }
  const famSeen = {};
  for(const [pit, id, pick] of [[false, 'sky', 0], [true, 'jiyu', 3]]){
    const L = toTeam(newCareer(pit, 120 + pick)), c = life(L), s = SG(L); c.money = 20000; meet(L, id); s.aff[id] = 96; s.lover = id; s.loveDays = 30; s.ls = {};
    scenes(L, {}); heroAct(id, 'wed', 'key');
    if(!s.married) fail(`가족 시험: ${id}와 결혼이 안 됨`);
    let seen = [], days = 0, retired = false;
    while(days++ < 3000){
      let guard = 0;
      for(; guard < 30; guard++){ const S = careerHome(); if(!S || !S.saga) break; seen.push(S.title); const o = /해외 진출 제안/.test(S.title) ? S.opts[S.opts.length - 1] : S.opts[Math.min(pick, S.opts.length - 1)]; o.act('key'); }
      if(FAM.every(x => (s.fam.seen || {})[x.id]) && seen.length >= FAM.length) break;
      const r = playDay(L); if(r === 'retire'){ retired = true; break; }
      if(L.season > 16) break;
    }
    chalCheck(L, {}); const k = s.fam.kids[0];
    FAM.forEach(sc => { if(!s.fam.seen[sc.id]) fail(`가족 시험: ${id}: 「${sc.n}」이 나오지 않음 (${L.season}시즌)`); });
    if(!k) fail(`가족 시험: ${id}: 아이가 태어나지 않음`); else if(pick === 3 && k.name !== '우리 아이') fail('가족 시험: 이름을 정하지 않았는데 이름이 있음'); else if(pick === 0 && k.name !== KID_NAMES[0]) fail('가족 시험: 고른 이름이 다름');
    if(!((s.cg || {})[id] || []).includes('family')) fail('가족 시험: 가족 일러스트가 앨범에 기록되지 않음');
    const fs = familyScreen(); if(bad(fs.q) || !fs.sg.kids.length) fail('가족 화면이 이상함: ' + fs.q.slice(0, 60));
    if(!sagaMenu().opts.some(o => o.sgi === 'family' && !o.hide)) fail('이야기 메뉴에 가족 단추가 없음');
    const ep = sagaEpilogue(L); if(!ep.some(t => /아이|꽃다발|유니폼|박수/.test(t)) || ep.some(bad)) fail('은퇴식 가족 글이 이상함: ' + ep.join('/'));
    if(!s.done.includes('kid') || !s.done.includes('little')) fail('아이 도전 과제가 달성되지 않음');
    FAM.forEach(x => famSeen[x.id] = (famSeen[x.id] || 0) + 1);
    log.push(`  가족(${HEROES[id].n}, ${pit ? '투수' : '타자'}): ${L.season}시즌, 본 장면 ${FAM.map(x => `${x.n}${s.fam.seen[x.id] || '-'}`).join(' ')} · 아이 ${k ? k.name : '없음'} · 은퇴 글 ${ep.length}줄`);
  }
  // 결혼하지 않았으면 가족 단추가 없음
  const L0 = newCareer(false, 93); if(sagaMenu().opts.some(o => o.sgi === 'family' && !o.hide)) fail('결혼 전인데 가족 단추가 있음');
}
// 4. 새 사람 이야기: 끝까지 가는지 (선택지는 무작위로 세 번씩)
{
  const NEW_CH = ['teacher2', 'rivalp', 'hurtmate', 'junho2', 'dad'], res = [];
  if(CHAINS.length < 12) fail(`사람 이야기가 ${CHAINS.length}묶음뿐 (12묶음 이상이어야 함)`);
  for(const id of NEW_CH) for(let t = 0; t < 3; t++){
    const L = newCareer(t === 1, 200 + t), c = life(L), s = SG(L); c.money = 5000; L.day = 15; toTeam(L); if(id === 'rivalp') rivalPick(L);
    scenes(L, {}); s.ch[id] = { step:0, at:0, f:{}, wait:1 }; sgQ(L, { t:'chain', id });
    let n = 0;
    for(let k = 0; k < 12 && !s.ch[id].done; k++){
      const S = careerHome();
      if(S && S.saga){ if(!S.opts.length) fail(`사람 이야기 ${id}: 선택지 없음`); if(bad(S.q)) fail(`사람 이야기 ${id}: 글에 빈 값 ${S.q.slice(0, 60)}`); if(t === 2 ? false : false) continue; S.opts[Math.floor(rndk() * S.opts.length)].act('key'); n++; }
      else { s.ch[id].at = 0; chainDay(L); }
    }
    if(!s.ch[id].done) fail(`사람 이야기 ${id}가 끝까지 가지 않음 (${n}장면)`); else res.push(`${id}${n}`);
    if(CHAINS.find(x => x.id === id).steps.length < 2 || CHAINS.find(x => x.id === id).steps.length > 3) fail(`사람 이야기 ${id}: 단계 수가 이상함`);
  }
  log.push(`  새 사람 이야기 ${NEW_CH.length}묶음 모두 끝까지: ${res.join(' ')}`);
}
// 5. 해외 사건·국가대표 승부처: 종류 수와 빈 값
{
  if(AB_EV.length < 12) fail(`해외 사건이 ${AB_EV.length}개뿐`);
  const L = newCareer(false, 94), c = life(L), p = myP(L); c.where = 'abroad'; c.ab = { lg:'us', team:'오스틴 스타즈', season:1, month:2, adapt:40, st:{}, tot:{}, hist:[] }; c.fame = 80;
  AB_EV.forEach(e => { const sc = e.scene(L, c, p); if(bad(sc.text) || !sc.opts.length) fail('해외 사건 이상: ' + e.id); sc.opts.forEach(o => { const r = o[1](L, c, p) || []; if(bad(r.join(' '))) fail('해외 사건 결과 빈 값: ' + e.id); }); });
  if(NAT_BAT.sit.length < 8 || NAT_PIT.sit.length < 8) fail('국가대표 상황 문장이 모자람');
  if(NAT_BAT.opts.length < 4 || NAT_PIT.opts.length < 4) fail('국가대표 선택지가 4개 미만');
  const seenSit = new Set(), seenHint = new Set();
  for(const pit of [false, true]) for(let i = 0; i < 80; i++){ const L2 = newCareer(pit, 300 + i); SG(L2).nat = natNew(L2); const sc = natScene(L2); seenSit.add(sc.text); seenHint.add(sc.more[0]); if(bad(sc.text) || sc.opts.length < 4) fail('국가대표 장면 이상'); }
  if(seenSit.size < 20) fail(`국가대표 상황 문장 조합이 ${seenSit.size}가지뿐`);
  log.push(`  해외 사건 ${AB_EV.length}개 · 국가대표 상황 문장 타자 ${NAT_BAT.sit.length}·투수 ${NAT_PIT.sit.length}, 선택지 ${NAT_BAT.opts.length}개, 나온 장면 조합 ${seenSit.size}가지`);
}
// 6. 새 특수 능력 여섯 개: 있는 선수에게만 효과
{
  const L = newCareer(false, 95), a = Object.keys(L.teams).find(k => k !== L.my);
  const mk = () => newGame(leagueGameOpts(L, a, L.my, ['cpu', 'cpu'], 'manager', 'pitch'));
  const NEWSK = ['steal', 'lefty', 'twoout', 'comeback', 'grounder', 'rubber'];
  NEWSK.forEach(id => { const k = skillOf(id); if(!k || k.cost < 2 || k.cost > 3 || bad(k.d)) fail('새 특수 능력이 이상함: ' + id); });
  // 도루: 도루 장인 주자의 도루 성공률이 높음
  const rate = sk => { let ok = 0; const N = 600; for(let i = 0; i < N; i++){ const G = mk(); const T = batTeam(G); G.bases = [0, null, null]; T.bat[0].sk = sk; if(stealSim(G, 0, {}).safe) ok++; } return ok / N; };
  const r0 = rate(undefined), r1 = rate(['steal']);
  if(!(r1 > r0 + 0.04)) fail(`도루 장인 효과가 없음: 일반 ${r0.toFixed(2)} 장인 ${r1.toFixed(2)}`);
  // 나머지는 skillMod를 직접 확인: 조건이 맞을 때만 값이 있고, 없는 선수는 0
  const G = mk(), T = batTeam(G), F = fieldTeam(G), B = T.bat[0], P = curPitcher(G);
  B.sk = ['lefty', 'twoout', 'comeback']; P.sk = ['grounder', 'comeback'];
  P.hand = 'L'; G.outs = 0; if(skillMod(G, B, 'bq') !== 0 || skillMod(G, B, 'bq', {}) !== 10) { /* 왼손 투수일 때 lefty 10 */ }
  const bqAt = (hand, outs) => { P.hand = hand; G.outs = outs; G.inning = 3; return skillMod(G, B, 'bq', {}); };
  if(bqAt('L', 0) !== 10 || bqAt('R', 0) !== 0 || bqAt('R', 2) !== 9 || bqAt('L', 2) !== 19) fail(`좌투수 킬러·투아웃 집중 값이 이상함 ${bqAt('L', 0)} ${bqAt('R', 0)} ${bqAt('R', 2)} ${bqAt('L', 2)}`);
  B.sk = ['comeback']; G.inning = G.innings; G.outs = 0;
  const bi = batIdx(G);     const setRuns = (a0, h0) => { [a0, h0].forEach((v, i) => { const t = G.teams[i]; t.R = [v]; }); };
  setRuns(0, 0); const eq = skillMod(G, B, 'bq', {});
  if(bi === 0) setRuns(0, 3); else setRuns(3, 0); const behind = skillMod(G, B, 'bq', {});
  if(bi === 0) setRuns(3, 0); else setRuns(0, 3); const ahead = skillMod(G, B, 'bq', {});
  if(!(behind > 0 && eq === 0 && ahead === 0)) fail(`역전의 명수: 지고 있을 때만 효과여야 함 (같음 ${eq}, 짐 ${behind}, 이김 ${ahead})`);
  G.inning = 2; if(skillMod(G, B, 'bq', {}) !== 0) fail('역전의 명수: 초반에는 효과가 없어야 함');
  if(skillMod(G, P, 'gb') !== 0.12) fail('땅볼 유도 값이 이상함');
  P.sk = []; if(skillMod(G, P, 'gb') !== 0) fail('땅볼 유도가 없는 투수에게 효과가 있음');
  // 연투 체질: 35구를 던져도 쉬지 않고, 사흘 연속도 괜찮음(나흘째 쉼). 없는 투수는 쉼
  const R1 = { sk:['rubber'], streak:0 }, R0 = { streak:0 };
  if(relieverRest(R0, 35) !== 1) fail('연투 체질이 없는 불펜이 35구 뒤 쉬지 않음');
  const rest = [relieverRest(R1, 35), relieverRest(R1, 20), relieverRest(R1, 20), relieverRest(R1, 20)];
  if(rest.join() !== '0,0,0,1') fail(`연투 체질: 35구 후에도 쉬지 않고 나흘째에 쉬어야 함 ${rest}`);
  if(relieverRest(R1, 51) !== 1) fail('연투 체질: 51구 던지면 쉬어야 함');
  // 효과가 없는 선수에게는 값이 0 (능력이 없으면 skillMod가 호출되지도 않음)
  const R = { sk:[] }; if(skillMod(G, R, 'bq', {}) !== 0) fail('능력이 없는데 값이 있음');
  // 경기 전체: 새 능력을 모두 준 팀과 안 준 팀이 NaN 없이 끝까지 감
  let nan = 0, games = 0;
  for(let i = 0; i < 8; i++){ const L2 = newCareer(i % 2 === 1, 400 + i), T2 = L2.teams[L2.my]; T2.bat.forEach(b => { b.sk = NEWSK.filter(x => skillOf(x).for !== 'pit'); }); [...T2.sp, ...T2.rp].forEach(q => { q.sk = NEWSK.filter(x => skillOf(x).for !== 'bat'); });
    const keys = Object.keys(L2.teams).filter(k => k !== L2.my), G2 = leagueSim(L2, L2.my, keys[i % keys.length]); games++; const r = runsOf(G2.teams[0]) + runsOf(G2.teams[1]); const badNum = (G2.teams || []).some(T => [...T.bat, ...T.bench, ...(T.pit || [])].some(q => Object.values(q.st || {}).some(v => typeof v === 'number' && !Number.isFinite(v)))); if(!Number.isFinite(r) || badNum) nan++; }
  if(nan) fail(`새 특수 능력 경기에 NaN ${nan}번`);
  log.push(`  새 특수 능력 6개: 도루 성공률 일반 ${r0.toFixed(2)} → 도루 장인 ${r1.toFixed(2)}, 좌투수 킬러·투아웃·역전·땅볼·연투 체질 값 확인, 새 능력 경기 ${games}번 NaN 없음`);
}
// 7. 도전 과제: 새 과제가 있고 조건을 채우면 달성됨
{
  const NEWC = ['story10', 'storyall', 'lovest', 'kid', 'famst', 'little', 'sk3', 'sk6', 'steal30', 'ev30'];
  NEWC.forEach(id => { if(!CHAL.find(x => x.id === id)) fail('도전 과제가 없음: ' + id); });
  const L = toTeam(newCareer(false, 96)), c = life(L), s = SG(L), p = myP(L); c.evN = 30; p.sk = ['clutch', 'late', 'first', 'cut', 'power', 'eagle'];
  CHAINS.forEach(ch => { s.ch[ch.id] = { step:9, done:true }; });
  s.married = 'sky'; s.fam = { at:1, kids:[{ name:'다온', born:1 }], seen:{ stadium:2, little:7 } };
  const out = chalCheck(L, {}); const got = NEWC.filter(id => s.done.includes(id));
  if(got.length < 8) fail(`새 도전 과제 ${got.length}/${NEWC.length}개만 달성됨: ${got.join(',')}`);
  log.push(`  도전 과제 ${CHAL.length}개(새 ${NEWC.length}): 조건을 채우면 ${got.length}개 달성`);
}
// 6. 플레이 점검 반영: 그날의 일 시즌 한 번·연달아 금지, 연애 속도(고백 10일·청혼 30일), 가족 장면 하루 하나·신혼 다음 날, 해외 제안 거절 뒤 2시즌 쉼, 시즌 목표 글
{
  // 그날의 일: 한 시즌 안에서 중복 없이(후보가 남아 있는 동안), 연달아 같은 일 없음
  const L = toTeam(newCareer(false, 97)), c = life(L); L.phase = 'season'; L.day = 12; c.fame = 50;
  const ids = []; let guard = 0;
  while(ids.length < 14 && guard++ < 4000){ delete c.event; c.retired = false; const r0 = L.rng; L.rng = (L.rng * 31 + guard) >>> 0; c.event = undefined; rollEvent(L); if(c.event) ids.push(c.event); }
  const nCand = EVENTS.filter(e => e.ok(L, c)).length;
  if(ids.length < 8) fail(`그날의 일 시험: 나온 일이 너무 적음 ${ids.length}`);
  const first = ids.slice(0, Math.min(nCand, ids.length)); if(new Set(first).size !== first.length) fail(`그날의 일: 같은 시즌에 같은 일이 되풀이됨 ${first.join(',')}`);
  ids.forEach((id, i) => { if(i && id === ids[i - 1]) fail(`그날의 일: 같은 일이 연달아 나옴 ${id}`); });
  // 옛 저장(evSeen·evLast 없음)도 문제없이
  const L1 = toTeam(newCareer(false, 98)), c1 = life(L1); L1.phase = 'season'; L1.day = 12; delete c1.evSeen; delete c1.evLast; for(let i = 0; i < 300 && !c1.event; i++){ L1.rng = (L1.rng * 17 + i) >>> 0; rollEvent(L1); } if(!c1.event) fail('옛 저장에서 그날의 일이 안 나옴');
  // 연애 속도
  const L2 = toTeam(newCareer(false, 99)), s2 = SG(L2), c2 = life(L2); c2.money = 20000; meet(L2, 'jiyu'); s2.q = []; s2.aff.jiyu = 80;
  if(canConfess(L2, 'jiyu')) fail('첫 만남 직후에 고백할 수 있음');
  s2.met.jiyu = sgDay(L2) - 10; if(!canConfess(L2, 'jiyu')) fail('첫 만남 10일 뒤에도 고백할 수 없음');
  heroAct('jiyu', 'love', 'key'); if(s2.lover !== 'jiyu') fail('고백이 안 됨');
  s2.aff.jiyu = 99; heroAct('jiyu', 'wed', 'key'); if(s2.married) fail('연인이 된 직후에 청혼이 됨');
  const meetScr = heroMeet('jiyu'); const wedOpt = meetScr.opts.find(o => o.n === 5); if(!wedOpt || !/30일/.test(wedOpt.s)) fail('청혼 단추가 이유를 알려 주지 않음');
  const kinds = []; for(let i = 0; i < 31; i++){ L2.day++; loveCheck(L2); } if(s2.loveDays !== 31 || (s2.ls.jiyu || 0) !== 3) fail(`연애 장면 4·14·30일: ${s2.loveDays}일 ${s2.ls.jiyu}장면`);
  heroAct('jiyu', 'wed', 'key'); if(s2.married !== 'jiyu') fail('연인 30일 뒤에 청혼이 안 됨');
  // 신혼은 결혼 다음 날, 가족 장면은 하루에 하나
  const f2 = famOf(L2), nq = () => s2.q.length;
  const q0 = nq(); famCheck(L2); if(nq() !== q0) fail('신혼 장면이 결혼 당일에 나옴');
  L2.day++; famCheck(L2); if(nq() !== q0 + 1 || !f2.seen.newly) fail('신혼 장면이 결혼 다음 날 안 나옴');
  f2.kids.push({ name:'다온', born:1 }); L2.season = 6; f2.seen.anniv = 2; f2.seen.baby = 2;
  L2.day++; famCheck(L2); const q1 = nq(); famCheck(L2); if(nq() !== q1) fail('같은 날 가족 장면이 둘 이상 나옴');
  // 리틀야구는 4살부터
  const kl = FAM.find(x => x.id === 'little'); f2.seen.stadium = 5; f2.kids[0].born = L2.season - 3; if(kl.when(L2, c2, myP(L2), s2, f2)) fail('3살 아이가 리틀야구에 들어감'); f2.kids[0].born = L2.season - 4; if(!kl.when(L2, c2, myP(L2), s2, f2)) fail('4살 아이가 리틀야구에 못 들어감');
  // 해외 제안 거절 뒤 두 시즌은 안 나옴
  const L3 = toTeam(newCareer(false, 100)), s3 = SG(L3), p3 = myP(L3); p3.seasons = 5; p3.age = 28; C(L3).fame = 99; L3.season = 5; s3.abNo = 5; const ab = []; [5, 6, 7, 8].forEach(se => { L3.season = se; ab.push(abroadEligible(L3) ? 1 : 0); });
  if(ab.join() !== '0,0,0,1') fail(`해외 제안 거절 뒤 간격이 다름 ${ab}`);
  // 시즌 목표 글
  const L4 = toTeam(newCareer(false, 101)); const s4 = SG(L4); s4.goal = { season:L4.season, tier:1, k:'hit', target:9, text:'안타 9개 치기', paid:false }; const gl = goalLine(L4); if(/달성!\.|지금 \d+\/\d+, /.test(gl) || bad(gl)) fail('시즌 목표 글이 어색함: ' + gl);
  log.push(`  플레이 점검 반영: 그날의 일 ${ids.length}번 중복·연속 없음, 연애 속도·가족 하루 하나·리틀야구 4살·해외 거절 간격 확인, 목표 글 「${gl}」`);
}
console.log(`[육성 이야기] ${SEASONS}시즌 자동 진행 (타자·투수)\n` + log.join('\n'));
if(errs.length){ console.log('이야기 시험 오류:\n  ' + errs.join('\n  ')); process.exit(1); }
console.log('이야기 시험 통과');

// 선수 육성 시험(화면 없이): 새 선수로 여러 시즌을 자동 진행하고(훈련·경기·부상·계약·장비), 옛 저장 형식을 불러와 한 시즌 진행함.
// 확인: 능력치가 잠재력(+장비 상한)을 넘지 않음 · 연봉·돈이 폭주하지 않음 · NaN 없음 · 피로 0~100 · 부상이 나으면 능력치가 돌아옴
// 사용법: node baseball/tests/career.js [시즌 수=10] [씨앗]
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
globalThis.document = { documentElement:{ classList:{ add(){}, remove(){}, toggle(){}, contains(){ return false; } }, dataset:{} }, querySelector(){ return null; }, addEventListener(){}, baseURI:'http://x/' };
globalThis.location = { search:'', hostname:'localhost' };
['util.js', 'data.js', 'engine.js', 'playsim.js', 'timeline.js', 'ai.js', 'league.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
// 화면 쪽 함수는 가짜로 (league-ui.js의 저장 틀과 같은 모양)
vm.runInThisContext(`
var LSRC = 'career', STORE = { L:null }, NEW = { len:18, mode:'simple', kind:'career' };
function LG(){ return STORE.L; } function setLG(L){ STORE.L = L; } function saveLeague(){}
function leagueNews(L){ const n = L.newsRead || 0; L.newsRead = L.news.length; return L.news.slice(n); }
function go(){} function stay(){} function playFx(){} function speak(){} function openDlg(){} function note(){}
const myRank = L => standings(L).find(x => x.T.key === L.my); function loadSaved(){ return null; } function batLine(p){ return p.name + ': 기록'; } function pitLine(p){ return p.name + ': 기록'; }
`);
['career-grow.js', 'career.js', 'career-life.js', 'career-story.js', 'career-trust.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));

const SEASONS = +process.argv[2] || 10, SEED = +process.argv[3] || 5;
const errs = [], log = [];
const fail = m => { if(errs.length < 25) errs.push(m); };
const keysOf = p => isPit(p) ? ['vel', 'ctl', 'stf', 'sta'] : ['con', 'pow', 'eye', 'spd', 'def'];

function newCareer(pit, seed){
  const L0 = (Object.assign(NEWC, { name:'시험선수', pit, pos:'SS', type: pit ? 'heat' : 'power', role:'sp', team:'star' }), careerNew());
  L0.rng = seed >>> 0 || 1; L0.mv = 2; setLG(L0); return L0;
}
function check(L, where){
  const c = C(L), p = myP(L);
  keysOf(p).forEach(k => {
    if(!Number.isFinite(p[k])) fail(`${where}: ${k}이 숫자가 아님`);
    const extra = Object.values(c.applied || {}).reduce((s, d) => s + Math.max(0, d[k] || 0), 0);
    if(p.pot && p[k] > Math.max(p.pot[k], 0) + extra + 0.0001 && p[k] > potCap(k) - 0) fail(`${where}: ${k} ${p[k]}가 한계 ${p.pot[k]}(+장비 ${extra})를 넘음`);
  });
  if(!(c.fatigue >= 0 && c.fatigue <= 100)) fail(`${where}: 피로 ${c.fatigue}`);
  if(!(c.money >= 0 && c.money < 200000)) fail(`${where}: 돈 ${c.money}`);
  if(!(c.salary >= 3000 && c.salary <= 15000)) fail(`${where}: 연봉 ${c.salary}`);
  const gearPos = Object.values(c.applied || {}).reduce((s, d) => s + Object.values(d).filter(v => v > 0).reduce((a, b) => a + b, 0), 0);
  if(gearPos > GEAR_CAP + 4) fail(`${where}: 장비 효과 합 ${gearPos}가 상한 ${GEAR_CAP}을 넘음`);
}
// 하루: 정책은 "피곤하면 쉬고, 아니면 훈련, 돈이 모이면 장비 사고 강화, 이벤트·계약은 첫 선택"
function playDay(L, rndk){
  const c = life(L), p = myP(L);
  if(c.event){ const e = EVENTS.find(x => x.id === c.event); delete c.event; if(e) e.opts[0][1](L, c, p); }
  if(c.offer){ const can = faEligible(L, p); if(can && rndk() < 0.5){ const fa = faOffers(L); signContract(L, fa[Math.floor(rndk() * fa.length)]); c.offer && delete c.offer; } else signContract(L, c.offer); }
  if(L.phase === 'done'){ const r = nextSeasonCore(L); return r.retire ? 'retire' : 'season'; }
  if(!c.hurt){ if((c.fatigue || 0) > 55) trainDay(L, null); else { const list = isPit(p) ? PIT_TRAIN : BAT_TRAIN, t = list[Math.floor(rndk() * list.length)]; trainDay(L, t[0], t[2]); } }
  // 돈이 넉넉하면 더 좋은 집으로 이사함
  { const nx = (c.home || 0) + 1; if(HOMES[nx] && c.money > HOMES[nx][1] * 1.5){ c.money -= HOMES[nx][1]; c.home = nx; } }
  // 돈이 넉넉하면 개인 코치를 고용하고 기부함 (돈 쓸 곳)
  if(L.phase === 'season' && c.coach !== L.season && c.money > c.salary * 0.5 && c.where !== 'minor') c.coach = L.season;
  if(c.donated !== L.season && c.money > c.salary * 0.4 && c.where !== 'minor'){ c.money -= Math.round(c.salary * 0.1); c.donated = L.season; c.fame += 4; }
  // 돈이 있으면 장비 구입·강화·수리
  if(c.money > 400 && rndk() < 0.3){
    const it = ITEMS.filter(x => fits(x, p) && !c.owned.includes(x.id) && x.price <= c.money)[0];
    if(it){ c.money -= it.price; c.owned.push(it.id); equip(L, it); }
    else for(const id of c.owned){ const itm = itemOf(id), st = gearState(c, id); if(st.dur < 60 && c.money >= repairCost(itm)){ c.money -= repairCost(itm); st.dur = 100; refreshGear(L); } else if(st.lv < 3 && c.money >= enhanceCost(itm, st)){ c.money -= enhanceCost(itm, st); st.lv++; refreshGear(L); } }
  }
  if(c.where === 'minor' && L.phase === 'season'){
    const { opp, o } = minorGameOpts(L, 'detail'); const G2 = newGame(o); simMine(G2, c.id); careerGrowFromGame(L, G2, true);
    leagueAdvance(L, null);
  } else if(c.hurt > 0 || L.phase !== 'season'){ leagueAdvance(L, null); }
  else { const g = myGameToday(L); if(g){ const G2 = newGame(leagueGameOpts(L, g.a, g.h, ['cpu', 'cpu'], 'manager', 'pitch')); simMine(G2, c.id); careerGrowFromGame(L, G2, false); leagueAdvance(L, G2); } else leagueAdvance(L, null); }
  careerAfterDay(L);
  return null;
}
function run(pit, seed, seasons){
  const L = newCareer(pit, seed); let season = 1, days = 0, hurtDays = 0, injuries = 0, moved = 0, first = myP(L), startOvr = pit ? ratingPit(first) : ratingBat(first), rs = seed >>> 0 || 1;
  const rndk = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
  let team0 = L.my;
  while(season <= seasons && days < 40000){
    days++;
    const wasHurt = C(L).hurt, r = playDay(L, rndk);
    if(C(L).injury && !wasHurt) injuries++;
    if(C(L).hurt > 0) hurtDays++;
    if(L.my !== team0){ moved++; team0 = L.my; }
    check(L, `${pit ? '투수' : '타자'} ${season}시즌 ${days}일`);
    if(r === 'retire') break;
    if(r === 'season'){ const p = myP(L); log.push(`  ${pit ? '투수' : '타자'} ${season}시즌 끝: ${p.age}세 ${CURVES[p.curve].name} 능력 ${(pit ? ratingPit(p) : ratingBat(p)).toFixed(1)}(처음 ${startOvr.toFixed(1)}) 연봉 ${won(C(L).salary)} 돈 ${won(C(L).money)} ${teamInfo(L.my).name}`); season++; }
  }
  // 부상 중인 능력 저하가 낫고 나면 돌아오는지: 다 나은 상태에서 injury 기록이 없어야 함
  if(!C(L).hurt && C(L).injury) fail('다 나았는데 부상 기록이 남음');
  log.push(`  ${pit ? '투수' : '타자'}: ${days}일, 부상 ${injuries}번(쉰 날 ${hurtDays}), 이적 ${moved}번`);
  return L;
}
run(false, SEED, SEASONS); run(true, SEED + 1, SEASONS);

// ---- 옛 저장 불러오기: 새 칸이 없는 육성 저장 ----
{
  const L = newCareer(false, SEED + 2), c = L.career, p = myP(L);
  const base = { con:p.con, pow:p.pow };
  // 옛 방식: 장비 효과를 능력치에 직접 더해 둠, 새 칸 없음
  c.equip.bat = 'bat3'; c.owned = ['bat3']; p.con += 2; p.pow += 2;
  ['v', 'fatigue', 'gs', 'applied', 'contract'].forEach(k => delete c[k]); delete p.pot; delete p.curve; delete L.mv;
  migrate('league', L);
  if(L.mv !== 2 || c.v !== 2) fail('옛 저장: 새 형식으로 바뀌지 않음');
  if(!p.pot || !p.curve || !c.contract || c.fatigue !== 0) fail('옛 저장: 새 칸이 채워지지 않음');
  if(p.con !== base.con + 2 || p.pow !== base.pow + 2) fail(`옛 저장: 장비 효과가 달라짐 (${p.con} ${p.pow})`);
  unequip(L, 'bat'); if(p.con !== base.con || p.pow !== base.pow) fail(`옛 저장: 장비를 벗어도 원래 능력치로 돌아오지 않음 (${p.con} ${p.pow})`);
  let rs = 9; const rndk = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; }, s0 = L.season;
  for(let d = 0; d < 3000 && L.season === s0; d++){ if(playDay(L, rndk) === 'season') break; check(L, `옛 저장 ${d}일`); }
  log.push('  옛 저장: 불러온 뒤 한 시즌 진행 통과');
}
// 이야기: 라이벌·승격 경쟁·스프링캠프·감독 이어 가기
{
  const L = newCareer(false, 77), c = C(L);
  const r = rival(L);
  if(!r || r.T.key === L.my || !!r.p.vel !== isPit(myP(L))) fail('이야기: 라이벌이 다른 팀의 같은 종류 선수가 아님');
  const g = promoteGap(L); if(!g || !(g.need > 0)) fail('이야기: 2군 승격 경쟁 값이 없음');
  if(!careerStatus(L).some(l => /라이벌/.test(l)) || !careerStatus(L).some(l => /승격 경쟁/.test(l))) fail('이야기: 상태 글에 라이벌·승격 경쟁이 없음');
  while(L.phase !== 'done'){ leagueAdvance(L, null); }
  const out = nextSeasonCore(L).out;
  if(!out.some(l => /라이벌/.test(l))) fail('이야기: 시즌 끝에 라이벌 결과가 없음');
  if(c.camp !== CAMP_DAYS) fail('이야기: 새 시즌에 스프링캠프가 시작되지 않음');
  delete c.offer; delete c.event;
  let S = careerHome(); if(S.kind !== 'cr-camp') fail('이야기: 캠프 중인데 첫 화면이 캠프가 아님 ' + S.kind);
  const f0 = c.fame; S.opts.find(o => o.key === 'scrim').act('key'); if(!(c.fame > f0)) fail('이야기: 연습 경기 뒤 인기가 오르지 않음');
  for(let i = 0; i < 5 && c.camp > 0; i++) careerHome().opts.find(o => o.key === 'rest').act('key');
  if(c.camp) fail('이야기: 캠프가 끝나지 않음');
  if(careerHome().kind !== 'cr-home') fail('이야기: 캠프 뒤 라커룸으로 돌아오지 않음');
  log.push(`  이야기: 라이벌 ${r && r.p.name}(${r && r.T.key}), ${out.find(l => /라이벌/.test(l))}, 캠프 ${CAMP_DAYS}일 통과`);
}
// 감독 신뢰도·동료 관계·강등: 오르내림, 경고 → 2군 강등 → 7일 뒤 재승격, 명단 크기 유지 (타자·투수)
for(const pit of [false, true]){
  const L = newCareer(pit, 91 + pit), c = life(L), who = pit ? '투수' : '타자';
  if(c.trust !== 50 || c.mates !== 50) fail(`신뢰도(${who}): 처음 값이 50이 아님`);
  const size = T => [T.bat.length, T.bench.length, T.sp.length, T.rp.length].join('/'), T = L.teams[L.my], s0 = size(T);
  // 승격시켜 1군으로
  const p0 = myP(L); keysOf(p0).forEach(k => { p0[k] = k === 'vel' ? 158 : 95; }); promote(L);
  if(c.where === 'minor') fail(`신뢰도(${who}): 시험용 승격이 안 됨`);
  const p = myP(L);
  // 좋은 경기 → 신뢰도 오름, 나쁜 경기 → 내림
  const t0 = c.trust;
  trustGame(L, pit ? { pit:p, used:true, st:{ out:9, r:0, h:2, bb:0, k:6 } } : { bat:p, st:{ pa:4, ab:4, h:3, hr:1, rbi:2 } }, { decision:{} });
  if(!(c.trust > t0)) fail(`신뢰도(${who}): 좋은 경기 뒤에 오르지 않음`);
  const t1 = c.trust;
  trustGame(L, pit ? { pit:p, used:true, st:{ out:2, r:5 } } : { bat:p, st:{ pa:4, ab:4, h:0 } }, { decision:{} });
  if(!(c.trust < t1)) fail(`신뢰도(${who}): 부진한 경기 뒤에 내리지 않음`);
  // 성실 훈련 (사흘 이어) → 오름, 피곤하지 않은데 이어 쉬기 → 내림
  const t2 = c.trust; for(let i = 0; i < 3; i++) trustTrain(L, keysOf(p)[0]); if(!(c.trust > t2)) fail(`신뢰도(${who}): 성실 훈련으로 오르지 않음`);
  c.fatigue = 0; const t3 = c.trust; trustTrain(L, null); trustTrain(L, null); if(!(c.trust < t3)) fail(`신뢰도(${who}): 휴식 남용으로 내리지 않음`);
  // 이벤트 선택에 동료 관계 효과
  const m0 = c.mates; EVENTS.find(e => e.id === 'birthday').opts[0][1](L, c, p); if(!(c.mates > m0)) fail(`신뢰도(${who}): 생일 이벤트로 동료 관계가 오르지 않음`);
  // 부진 10경기 + 낮은 신뢰도 → 경고 → 강등
  c.trust = 20; c.recent = Array.from({ length:10 }, () => pit ? { out:3, r:4 } : { ab:4, h:0 });
  L.day = 5; let warned = false, down = false;
  for(let d = 0; d < 60 && !down; d++){ L.day++; trustDay(L); if(c.warned) warned = true; if(c.where === 'minor') down = true; c.recent = Array.from({ length:10 }, () => pit ? { out:3, r:4 } : { ab:4, h:0 }); c.trust = Math.min(c.trust, 20); }
  if(!warned) fail(`신뢰도(${who}): 강등 전에 경고가 없음`);
  if(!down) fail(`신뢰도(${who}): 부진해도 2군으로 내려가지 않음`);
  if(size(T) !== s0) fail(`신뢰도(${who}): 강등 뒤 명단 크기가 바뀜 ${s0} → ${size(T)}`);
  if(allPlayers(T).includes(c.p)) fail(`신뢰도(${who}): 강등된 선수가 아직 1군 명단에 있음`);
  if(myP(L) !== c.p) fail(`신뢰도(${who}): 강등 뒤 내 선수를 찾지 못함`);
  // 7일 안에는 승격하지 않고, 지나면 기존 규칙으로 다시 올라옴
  if(promote(L).length) fail(`신뢰도(${who}): 강등 바로 뒤에 다시 승격함`);
  L.day += 8; const up = promote(L);
  if(!up.length || c.where === 'minor') fail(`신뢰도(${who}): 7일 뒤 재승격이 안 됨`);
  if(size(T) !== s0) fail(`신뢰도(${who}): 재승격 뒤 명단 크기가 바뀜`);
  if(!careerStatus(L).some(l => /감독 신뢰도/.test(l))) fail(`신뢰도(${who}): 상태 글에 신뢰도가 없음`);
  log.push(`  신뢰도(${who}): 오르내림·경고·강등·재승격 통과, 명단 ${size(T)}`);
}
// 구종·투구폼 연습 (12-12): 새 구종 익히기 · 다섯째 구종은 버려야 함 · 새 폼 익히기 · 주 폼 바꾸면 구속이 바뀜 · 경기에서 던진 공으로 익숙해짐
{
  const L = newCareer(true, 77), c = C(L), p = myP(L);
  ensureForms(p);
  if(!(p.forms.length === 1 && p.forms[0].g === FORM_BASE)) fail('구종·폼: 처음 투구폼이 하나가 아님');
  const before = p.pitches.length, newT = Object.keys(PITCH).find(t => !p.pitches.some(x => x.t === t));
  for(let i = 0; i < 6 && p.pitches.length === before; i++){ c.fatigue = 0; trainSkillDay(L, 'pt:' + newT); }
  if(before < PITCH_MAX && !p.pitches.some(x => x.t === newT)) fail('구종·폼: 새 구종을 여섯 번 연습해도 익히지 못함');
  while(p.pitches.length < PITCH_MAX){ const t = Object.keys(PITCH).find(t => !p.pitches.some(x => x.t === t)); p.pitches.push({ t, g:40 }); }
  const fifth = Object.keys(PITCH).find(t => !p.pitches.some(x => x.t === t));
  for(let i = 0; i < 8; i++){ c.fatigue = 0; trainSkillDay(L, 'pt:' + fifth); }
  if(p.pitches.length > PITCH_MAX) fail('구종·폼: 구종이 상한을 넘음');
  const sc = pitchTrainScreen(), opt = sc.opts.find(o => o.t === '새 구종: ' + PITCH[fifth].name);
  if(!opt || !/버릴 구종/.test(opt.s)) fail('구종·폼: 준비된 다섯째 구종에 버리기 안내가 없음');
  const dsc = dropPitchScreen(fifth); if(dsc.opts.some(o => /직구/.test(o.t))) fail('구종·폼: 직구를 버릴 수 있음');
  dsc.opts[0].act('key'); if(!p.pitches.some(x => x.t === fifth) || p.pitches.length !== PITCH_MAX) fail('구종·폼: 구종을 바꿔 익히지 못함');
  for(let i = 0; i < 6 && p.forms.length === 1; i++){ c.fatigue = 0; trainSkillDay(L, 'fm:side'); }
  if(p.forms.length !== 2 || p.forms[1].f !== 'side') fail('구종·폼: 사이드암을 익히지 못함');
  const v0 = p.vel; mainFormScreen().opts[0].act('key');
  if(p.forms[0].f !== 'side' || p.vel !== v0 - 6 || p.form !== 1) fail(`구종·폼: 주 투구폼 바꾸기 (${p.forms[0].f}, ${v0}→${p.vel}, 그림 ${p.form})`);
  const g0 = p.forms[1].g, n0 = p.pitches.find(x => x.t === 'FB').g;
  for(let i = 0; i < 4; i++) careerGrowFromGame(L, { teams:[{ bat:[], gone:[], pit:[{ id:c.id, used:true, st:{ out:18, h:5, r:2, bb:2, k:6 }, ptc:{ FB:60, [fifth]:30 }, ftc:{ side:40, over:50 } }] }, { bat:[], gone:[], pit:[] }], decision:{} }, true);
  if(!(p.forms[1].g > g0) || !(p.pitches.find(x => x.t === 'FB').g >= n0)) fail('구종·폼: 경기에서 던진 폼이 익숙해지지 않음');
  log.push(`  구종·폼 연습: ${p.pitches.map(x => PITCH[x.t].name + x.g).join(' ')} / ${p.forms.map(x => FORM[x.f].name + x.g).join(' ')} 통과`);
}
console.log(`[육성] ${SEASONS}시즌 자동 진행 (타자·투수)\n` + log.join('\n'));
if(errs.length){ console.log('육성 시험 오류:\n  ' + errs.join('\n  ')); process.exit(1); }
console.log('육성 시험 통과');

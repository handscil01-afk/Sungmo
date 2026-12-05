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
console.log(`[육성 이야기] ${SEASONS}시즌 자동 진행 (타자·투수)\n` + log.join('\n'));
if(errs.length){ console.log('이야기 시험 오류:\n  ' + errs.join('\n  ')); process.exit(1); }
console.log('이야기 시험 통과');

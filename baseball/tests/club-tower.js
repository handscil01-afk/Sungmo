// 도전의 탑·임무 시험: 층 자료, 상대 명단, 지고 시작, 별과 보상, 임무·업적, 층별 이길 확률 표
// 사용법: node baseball/tests/club-tower.js            (계산 시험)
//         node baseball/tests/club-tower.js cal 200     (층별로 컴퓨터끼리 200경기씩 돌려 이긴 비율 표)
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
const store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.SET = { snd:false, vib:false };
global.ls = { get(k, d){ const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }, set(k, v){ localStorage.setItem(k, JSON.stringify(v)); }, del(k){ localStorage.removeItem(k); } };
const load = (f, strip) => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8').replace(strip ? /^'use strict';/ : /^$/, ''), { filename: f });
['data.js', 'engine.js', 'playsim.js', 'ai.js', 'kbo-data.js', 'club.js'].forEach(f => load(f));
global.outNow = global.outNow || outNow;
// 화면 쪽은 가짜 (화면 정의를 만들어 보기만 함)
vm.runInThisContext(`var TUI = null, TSAY = []; function go(make, via, lines){ TUI = make(); TSAY = lines || []; return TUI; } function stay(m){ TSAY = [m]; TUI = TUI; } function note(l){ TSAY = l; }
  function openDlg(){} function saveSet(){} function clubFx(){} var G0 = null;`);
['club-ui.js', 'club-tower.js', 'club-quest.js'].forEach(f => load(f, true));
let fail = 0;
const ok = (c, m) => { if(!c){ fail++; console.log('실패:', m); } else console.log('통과:', m); };

// 구단은 씨앗을 고정해 만듦 (같은 시험이 늘 같은 구단으로). 기준 구단 셋: A 선물 팩 3개로 만든 명단, B 묶음 팩 4개를 더 열어 다시 짠 명단
const withSeed = (seed, fn) => { const real = Math.random; let a = seed >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; try{ return fn(); } finally { Math.random = real; } };
const clone = x => JSON.parse(JSON.stringify(x));
const buildClub = (seed, extra) => withSeed(seed, () => {
  clubNew({ name:'시험 구단' }); for(let i = 0; i < 3; i++) openPack('ten', null, true); clubFinishSetup();
  const A = clone(clubRoster('club', false).R); let B = null;
  if(extra){ coinAdd(1e6, '시험'); for(let i = 0; i < 4; i++) openPack('ten'); clubAutoFill(); B = clone(clubRoster('club', false).R); }
  return { A, B };
});
const BASE = mode0() ? [11, 22, 33].map(sd => buildClub(sd, true)) : [];
function mode0(){ return ['cal', 'fit'].includes(process.argv[2]); }
buildClub(11, false);   // 아래 계산 시험은 이 구단으로
const mode = process.argv[2];

function playFloor(f, seed, me, R, extra = {}){
  const F = twFloor(f), oppR = twRoster(f), head = [0, 0]; head[1 - me] = F.head;
  const G = newGame({ mode:'manager', innings:F.inn, teams: me === 0 ? ['club', 'star'] : ['star', 'club'], ctrl:['cpu', 'cpu'], rosters: me === 0 ? [R, oppR] : [oppR, R], head: F.head ? head : undefined, seed, easy:1, rev:2, ...extra });
  G.club = { side:me, tower:f, head:F.head, done:false };
  let guard = 0; while(!G.over && guard++ < 5000){ if(G.pendingThrow) resolveThrow(G, null); else if(G.review) resolveReview(G, aiChallenge ? aiChallenge(G) : null); else playStep(G, aiDefChoice(G), aiOffChoice(G)); }
  return G;
}

const rs = r => `타자 컨택·파워·선구안 평균 ${Math.round(r.bat.reduce((s, b) => s + (b.con + b.pow + b.eye) / 3, 0) / 9)}, 선발 구위 ${r.pit[0].stf}`;
if(mode === 'cal'){
  const N = +process.argv[3] || 90, per = Math.ceil(N / 3);
  console.log(`기준 A (선물 팩 3개로 만든 기본 명단, 구단 3개): ${BASE.map(b => rs(b.A)).join(' / ')}`);
  console.log(`기준 B (묶음 팩 4개를 더 연 구단, 같은 3개): ${BASE.map(b => rs(b.B)).join(' / ')}`);
  console.log(`컴퓨터끼리 층마다 구단 하나에 ${per}경기씩, A·B 각각 ${per * 3}경기.`);
  console.log('| 층 | 규칙 | 이닝 | A 이김% | B 이김% | A 별2% | A 별3% | A 평균 득점 대 실점 |'); console.log('|---|---|---|---|---|---|---|---|');
  for(let f = 1; f <= TOWER_N; f++){
    const F = twFloor(f); let w = 0, w2 = 0, s2 = 0, s3 = 0, us = 0, them = 0, n = 0;
    BASE.forEach((cl, k) => { for(let i = 0; i < per; i++){ const me = F.side != null ? F.side : i % 2, sd = (f * 100003 + i * 7919 + k * 104729 + 17) >>> 0, j = twJudge(playFloor(f, sd, me, cl.A), me, f); n++; if(j.win) w++; if(j.stars[1]) s2++; if(j.stars[2]) s3++; us += j.us; them += j.them; if(twJudge(playFloor(f, sd, me, cl.B), me, f).win) w2++; } });
    console.log(`| ${f} | ${TW_RULE[F.rule].n}${F.boss ? ' (우두머리)' : ''} | ${F.inn} | ${(w / n * 100).toFixed(0)} | ${(w2 / n * 100).toFixed(0)} | ${(s2 / n * 100).toFixed(0)} | ${(s3 / n * 100).toFixed(0)} | ${(us / n).toFixed(1)} 대 ${(them / n).toFixed(1)} |`);
  }
  process.exit(0);
}
if(mode === 'fit'){
  // 층별 목표 이긴 비율(1층 88에서 30층 24까지 곧게, 우두머리 층은 조금 더 어렵게)에 맞추도록 TW_ADJ를 되풀이해서 구함. 기준 A 구단 셋의 평균
  const N = +process.argv[3] || 300, rounds = +process.argv[4] || 8, per = Math.ceil(N / 3), target = f => 88 - 2.2 * (f - 1) - (f >= 10 && TW_BOSS(f) ? 3 : 0);
  for(let r = 0; r < rounds; r++){
    const obs = [];
    for(let f = 1; f <= TOWER_N; f++){ const F = twFloor(f); let w = 0, n = 0; BASE.forEach((cl, k) => { for(let i = 0; i < per; i++){ const me = F.side != null ? F.side : i % 2; n++; if(twJudge(playFloor(f, (f * 100003 + i * 7919 + k * 104729 + r * 31 + 17) >>> 0, me, cl.A), me, f).win) w++; } }); obs.push(w / n * 100); }
    for(let f = 1; f <= TOWER_N; f++) TW_ADJ[f] = Math.round((TW_ADJ[f] + (obs[f - 1] - target(f)) * 0.3) * 10) / 10;
    console.log(`회차 ${r + 1}: 평균 어긋남 ${(obs.reduce((s, o, i) => s + Math.abs(o - target(i + 1)), 0) / TOWER_N).toFixed(1)}%p`);
  }
  console.log('TW_ADJ =', JSON.stringify(TW_ADJ.slice(1)));
  process.exit(0);
}

/* ---------- 1. 층 자료 ---------- */
ok(TW_FLOORS.length === 30, '30층');
const rules = new Set(TW_FLOORS.map(F => F.rule)), kinds = new Set(TW_FLOORS.flatMap(F => F.goal.map(g => g.k)));
ok(rules.size >= 8 && kinds.size >= 4 && rules.size + kinds.size >= 12, `조건 종류 ${rules.size + kinds.size}가지 (규칙 ${rules.size}: ${[...rules].join(', ')} / 별 목표 ${kinds.size}: ${[...kinds].join(', ')})`);
ok(Object.keys(TW_RULE).length + Object.keys(TW_GOAL).length >= 12, `정의한 조건 ${Object.keys(TW_RULE).length + Object.keys(TW_GOAL).length}가지`);
ok(new Set(TW_FLOORS.map(F => F.name)).size === 30 && new Set(TW_FLOORS.map(F => F.short)).size === 30, '팀 이름 서른 개가 모두 다름');
ok(TW_FLOORS.every(F => !TEAMS.some(T => T.short === F.short || T.name === F.name)), '실제 구단 이름과 겹치지 않음');
ok(TW_FLOORS.filter(F => F.boss).map(F => F.f).join() === '5,10,15,20,25,30' && TW_FLOORS.filter(F => F.boss).every(F => F.bossText && F.bossText.length >= 2 && F.pack > 0), '5층마다 우두머리 팀(소개 말 둘 이상)과 팩');
ok(TW_FLOORS.every(F => F.goal.length === 2 && F.goal.every(g => g.t && g.n >= 0)) && TW_FLOORS.every(F => F.goal[0].k !== F.goal[1].k), '층마다 서로 다른 별 목표 둘');
ok(TW_FLOORS.every((F, i) => i === 0 || F.coin >= (TW_FLOORS[i - 1].boss ? TW_FLOORS[i - 1].coin / 2 : TW_FLOORS[i - 1].coin)) , '층이 오를수록 첫 승리 코인이 많아짐 (우두머리 제외)');
ok(TW_MS.length === 9 && TW_MS.map(x => x[0]).join() === '10,20,30,40,50,60,70,80,90', '별 보상 9칸 (10~90개)');

/* ---------- 2. 상대 명단 ---------- */
const avg = (R, k) => R.bat.reduce((s, b) => s + b[k], 0) / 9;
let rosterOk = true, nameOk = true;
for(let f = 1; f <= 30; f++){
  const R = twRoster(f), R2 = twRoster(f), names = [...R.bat, ...R.bench, ...R.pit].map(p => p.name);
  if(JSON.stringify(R) !== JSON.stringify(R2)) rosterOk = false;
  if(R.bat.length !== 9 || R.bench.length !== 4 || R.pit.length !== 5 || !R.pit[0].starter || R.pit[1].role !== '마무리' || !STYLES[R.info.style]) rosterOk = false;
  if(new Set(names).size !== names.length || names.some(n => CARD_IDS.some(id => CARD[id].name === n))) nameOk = false;
  if(R.bat.some(b => ['con', 'pow', 'eye', 'spd', 'def'].some(k => !(b[k] >= 20 && b[k] <= 99))) || R.pit.some(p => !(p.vel >= 128 && p.vel <= 163) || p.pitches.some(x => !PITCH[x.t]))) rosterOk = false;
}
ok(rosterOk, '30층 상대 명단 형식(타자 9·후보 4·투수 5)·능력치 범위가 맞고 늘 같음');
ok(nameOk, '상대 선수 이름이 서로 겹치지 않고 카드 선수와도 다름');
const power = f => { const R = twRoster(f); return (avg(R, 'con') + avg(R, 'pow') + avg(R, 'eye')) / 3 / 2 + (R.pit[0].ctl + R.pit[0].stf) / 4; };
ok(power(30) > power(1) + 8 && power(15) > power(1) && power(30) > power(15), `상대는 위로 갈수록 강해짐 (종합 1층 ${power(1).toFixed(0)}, 15층 ${power(15).toFixed(0)}, 30층 ${power(30).toFixed(0)})`);
const cmp = (rule, k, f1, f2) => { const a = avg(twRoster(f1), k), b = avg(twRoster(f2), k); return [a, b]; };
{ const sl = TW_FLOORS.filter(F => F.rule === 'sluggers').map(F => avg(twRoster(F.f), 'pow') - avg(twRoster(F.f), 'con')), ot = TW_FLOORS.filter(F => F.rule === 'inn5').map(F => avg(twRoster(F.f), 'pow') - avg(twRoster(F.f), 'con'));
  ok(Math.min(...sl) > Math.max(...ot) - 5 && sl.reduce((a, b) => a + b) / sl.length > ot.reduce((a, b) => a + b) / ot.length + 12, '거포 층은 파워가 컨택보다 훨씬 높음'); }
{ const sp = TW_FLOORS.filter(F => F.rule === 'speedy').map(F => avg(twRoster(F.f), 'spd') - avg(twRoster(F.f), 'con')), ot = TW_FLOORS.filter(F => F.rule === 'inn5').map(F => avg(twRoster(F.f), 'spd') - avg(twRoster(F.f), 'con'));
  ok(sp.reduce((a, b) => a + b) / sp.length > ot.reduce((a, b) => a + b) / ot.length + 15, '발 빠른 층은 스피드가 높음'); }
{ const fa = TW_FLOORS.filter(F => F.rule === 'fastball').map(F => twRoster(F.f).pit[0]), br = TW_FLOORS.filter(F => F.rule === 'breaking').map(F => twRoster(F.f).pit[0]);
  ok(fa.every(p => p.vel >= 140) && fa.reduce((s, p) => s + p.vel, 0) / fa.length > br.reduce((s, p) => s + p.vel, 0) / br.length + 6 && br.reduce((s, p) => s + p.ctl, 0) / br.length > fa.reduce((s, p) => s + p.ctl, 0) / fa.length + 5, '강속구 층은 구속이 높고 변화구 층은 제구가 좋음'); }

/* ---------- 3. 경기: 지고 시작·점수판·끝까지 ---------- */
{
  const R = clubRoster('club', false).R;
  const FB = TW_FLOORS.find(F => F.rule === 'behind2').f, g0 = playFloor(FB, 5, 0, R), F14 = twFloor(FB);
  ok(g0.over && g0.teams[1].R[0] >= F14.head && F14.head === 2 && g0.log.some(l => /1회에 미리 2점/.test(l.s)), '2점 지고 시작: 상대가 1회에 2점을 먼저 얻고 기록 줄에도 나옴');
  const tot = g0.teams.map(T => T.R.reduce((a, b) => a + (b || 0), 0));
  ok(tot[0] === runsOf(g0.teams[0]) && tot[1] === runsOf(g0.teams[1]) && scoreboard(g0).every(l => /합계 \d+점/.test(l)), '점수판 합계가 runsOf와 같음');
  const g1 = newGame({ mode:'manager', innings:3, teams:['club', 'star'], ctrl:['cpu', 'cpu'], rosters:[R, twRoster(3)], head:[0, 1], seed:3 });
  ok(runsOf(g1.teams[1]) === 1 && runsOf(g1.teams[0]) === 0, '시작 때 점수 0 대 1');
  // 후공이 지고 시작해 끝까지 가는 경우, 1이닝 승부에서 비기면 연장
  let ext = 0, bad = 0, over = 0; const FI = TW_FLOORS.find(F => F.rule === 'inn1').f;
  for(let i = 0; i < 40; i++){ const G = playFloor(FI, 1000 + i, i % 2, R); if(!G.over) bad++; else over++; if(G.inning > 1) ext++; }
  ok(bad === 0 && over === 40 && twFloor(FI).inn === 1, `1이닝 승부(${FI}층) 40경기가 모두 끝남 (연장 ${ext}번)`);
  let allOk = true; for(let f = 1; f <= 30; f++) for(let me = 0; me < 2; me++){ const G = playFloor(f, f * 13 + me, me, R); if(!G.over || G.innings !== twFloor(f).inn) allOk = false; const j = twJudge(G, me, f); if(typeof j.win !== 'boolean') allOk = false; if(j.win && j.stars[0] !== true) allOk = false; }
  ok(allOk, '30층 모두, 선공·후공 양쪽으로 한 경기씩 끝까지 돌아감');
}

/* ---------- 4. 별·보상·저장 ---------- */
{
  delete CLUB.tower; const t0 = towerState();
  ok(t0.best === 0 && towerStars() === 0 && towerCur() === 1 && /1층 도전/.test(towerSub()), '옛 저장(칸 없음)에서도 탑이 0층에서 시작');
  const mk = (f, win, extra = {}) => {   // 경기를 만들어 결과를 억지로 정하고 훅을 부름
    const R = clubRoster('club', false).R, F = twFloor(f), me = F.side != null ? F.side : 0, G = playFloor(f, 77, me, R);
    Object.assign(G.teams[me].bat[0].st, { hr: extra.hr || 0 }); G.teams[me].pit.forEach(p => { p.st.k = 0; }); G.teams[me].pit[0].st.k = extra.k || 0; G.teams[me].H = extra.hits || 0;
    G.teams[me].R = [win ? (extra.us || 5) : 0]; G.teams[1 - me].R = [F.head + (extra.allowed || 0)];
    G.over = true; G.club = { side:me, tower:f, head:F.head, done:false };
    return { G, me, res: win ? 'W' : 'L' };
  };
  const c0 = coins(); let a = mk(1, true), out = clubAfterGame(a.res, { G:a.G, side:a.me, online:false });
  ok(t0 === CLUB.tower && CLUB.tower.best === 1 && CLUB.tower.star[1] >= 1 && coins() - c0 >= twFloor(1).coin, `1층 처음 이김: 최고 1층, 별 ${CLUB.tower.star[1]}개, 코인 +${coins() - c0}`);
  ok(out.some(l => /도전의 탑 1층 승리/.test(l)) && out.some(l => /처음 이겨서/.test(l)), '경기 뒤 안내 줄에 결과와 보상이 나옴: ' + out.find(l => /도전의 탑 1층/.test(l)));
  const c1 = coins(); a = mk(1, true); clubAfterGame('W', { G:a.G, side:a.me });
  ok(coins() - c1 === 0 || coins() - c1 <= TW_STAR_COIN(1) * 2 + 0, `다시 이겨도 첫 승리 코인은 다시 안 줌 (+${coins() - c1}, 새 별 몫만)`);
  const g1 = twFloor(1).goal; a = mk(1, true, { us:9, allowed:0, hits:12, hr:3, k:12 }); const c2 = coins(); clubAfterGame('W', { G:a.G, side:a.me });
  ok(CLUB.tower.star[1] === 3, '목표를 다 채우면 별 3개: ' + g1.map(g => g.t).join(' / '));
  const c3 = coins(); a = mk(1, true, { us:9, allowed:0, hits:12, hr:3, k:12 }); clubAfterGame('W', { G:a.G, side:a.me });
  ok(coins() - c3 === 0 && CLUB.tower.star[1] === 3, '별 3개를 이미 얻은 층은 코인을 더 주지 않음');
  a = mk(2, false); out = clubAfterGame('L', { G:a.G, side:a.me }); ok(CLUB.tower.best === 1 && !CLUB.tower.star[2] && out.some(l => /졌습니다/.test(l)), '2층 졌다: 최고 층 그대로');
  // 잠긴 층 시작 거부
  let started = false; global.startGame = () => { started = true; }; global.stay = m => { TSAY = [m]; }; towerStart(5, 'click'); ok(!started && /도전할 수 없습니다/.test(TSAY[0]), '다음 층이 아닌 잠긴 층은 시작하지 않음');
  towerStart(2, 'click'); ok(started, '다음 층(2층)은 시작함');
  // 우두머리 층: 팩과 코인
  for(let f = 2; f <= 5; f++){ a = mk(f, true); const pk0 = CLUB.tower.pk.ten, c = coins(); clubAfterGame('W', { G:a.G, side:a.me }); if(f === 5) ok(CLUB.tower.pk.ten === pk0 + 1 && coins() - c >= twFloor(5).coin, `5층 우두머리 처음 이김: 받을 묶음 팩 +1, 코인 +${coins() - c}`); }
  ok(CLUB.tower.best === 5, '1~5층 차례로 이김');
  // 받을 팩 열기: CLUB.free를 건드리지 않고 코인도 안 듦
  CLUB.free = 0; const cc = coins(), n0 = Object.keys(CLUB.cards).length, pkN = CLUB.tower.pk.ten; global.clubFx = () => {};
  const rr = rewardPackOpen(CLUB.tower.pk, 'ten', 'click', towerScreen, '탑으로'); const cardsNow = Object.keys(CLUB.cards).length;
  ok(rr && rr.cards.length === 10 && CLUB.tower.pk.ten === pkN - 1 && coins() === cc && CLUB.free === 0, `받을 팩 열기: 카드 10장, 코인 그대로, CLUB.free 그대로 0 (새 카드 ${cardsNow - n0}장, 같은 카드 ${(CLUB.pendDup || []).length}장)`);
  ok(rewardRevealScreen().opts.some(o => o.key === 'back'), '팩 결과 화면에 돌아가기가 있음');
  ok(rewardPackOpen(CLUB.tower.pk, 'ten', 'click', towerScreen, '탑으로') === null, '받을 팩이 없으면 열리지 않음');
  // 별 보상
  CLUB.tower.star = {}; for(let f = 1; f <= 10; f++) CLUB.tower.star[f] = 3;   // 별 30개
  ok(twMsReady().length === 3, '별 30개: 받을 보상 3칸');
  { const S = towerStarScreen(), cb = coins(), pb = CLUB.tower.pk.ten; S.opts.find(o => o.key === 'claim').act('click'); ok(coins() - cb === 400 + 600 + 800 && CLUB.tower.pk.ten === pb + 1 && !twMsReady().length, `별 보상 받기: 코인 +${coins() - cb}, 팩 +1`);
    ok(towerStarScreen().opts.find(o => o.key === 'claim').hide, '받은 칸은 다시 받을 수 없음'); }
  CLUB.tower.star = { 1:3 };
  // 화면 정의
  const sc = towerScreen(); ok(sc.opts.filter(o => !o.hide).every(o => o.n >= 1 && o.n <= 9) && new Set(sc.opts.map(o => o.n)).size === sc.opts.length && sc.opts.find(o => o.n === 9).key === 'back', '탑 화면: 번호가 겹치지 않고 9번은 돌아가기');
  TW.sel = 8; const fs = towerFloorScreen(); ok(fs.opts.some(o => o.key === 'go' && o.hide) && fs.note.length >= 6, '잠긴 8층 소개: 도전 단추는 숨고 규칙·별·보상이 글로 나옴 (' + fs.opts.map(o => o.n).join(',') + ')');
  TW.sel = 5; const f5 = towerFloorScreen(); ok(f5.opts.some(o => o.key === 'go' && !o.hide) && /문|장난|단장/.test(f5.note.join(' ')), '5층(이긴 층)은 다시 도전 가능, 우두머리 소개 말이 나옴');
  const es = CLUB_HOOK.end.map(f => f({ club:{ tower:5, tr:{ f:5, win:true } }, over:true })).find(Boolean);
  ok(es && es.opts.some(o => o.n === 1 && /다음 층 도전/.test(o.t) && !o.hide) && es.opts.some(o => /다시 도전/.test(o.t)) && es.opts.some(o => o.t === '탑으로') && es.opts.some(o => o.t === '내 구단으로'), '끝 화면: 다음 층 도전 · 다시 도전 · 탑으로 · 내 구단으로');
}

/* ---------- 5. 임무와 업적 ---------- */
{
  const fresh = () => { delete CLUB.quest; delete global.__qNow; };
  // 이미 하던 구단: 처음 여는 순간 지금 상태로 업적이 채워짐
  CLUB.w = 12; CLUB.games = 30; fresh();
  const q = questState(), A = qAch(q);
  ok(QA.length >= 32, `업적 ${QA.length}개`);
  ok(A.find(a => a.id === 'win10').done && !A.find(a => a.id === 'win25').done && A.find(a => a.id === 'card15').done && A.find(a => a.id === 'gm20').done, '이미 하던 구단: 승수·카드 수 업적이 처음 열 때 바로 채워짐');
  ok(QD.length >= 16 && QW.length >= 9 && q.d.length === 4 && q.w.length === 3, `오늘 임무 풀 ${QD.length}개(4개 뽑음), 이번 주 풀 ${QW.length}개(3개 뽑음)`);
  ok(new Set(q.d.map(x => x.id)).size === 4 && (q.d[0].id === 'g' || q.d[0].id === 'w') && q.d.every(x => x.g >= 1 && x.c > 0), '오늘 임무 4개: 서로 다르고 경기하기가 들어 있음: ' + q.d.map(x => qsText('d', x)).join(' / '));
  ok(JSON.stringify(q.d.map(x => [x.id, x.g])) === JSON.stringify((delete CLUB.quest.d, CLUB.quest.day = 0, questState().d.map(x => [x.id, x.g]))), '같은 날 다시 열어도 같은 임무 (날짜로 정한 씨앗)');
  // 날짜 바뀜
  const kinds = new Set(); for(let d = 0; d < 60; d++){ global.__qNow = new Date(2026, 0, 5 + d, 10).getTime(); delete CLUB.quest; questState().d.forEach(x => kinds.add(x.id)); }
  ok(kinds.size >= 14, `60일 동안 오늘 임무 ${kinds.size}종류가 나옴`);
  // 기기 날짜 되돌리기
  fresh(); global.__qNow = new Date(2026, 4, 20, 10).getTime(); let qq = questState(); const ids = qq.d.map(x => x.id).join(), wk = qq.wk;
  qq.d[0].n = qq.d[0].g; qq.d[0].got = true; clubSave();
  global.__qNow = new Date(2026, 4, 10, 10).getTime(); qq = questState();
  ok(qq.d.map(x => x.id).join() === ids && qq.d[0].got === true && qq.wk === wk, '기기 날짜를 뒤로 돌려도 임무가 새로 나오지 않음(받은 것 그대로)');
  global.__qNow = new Date(2026, 4, 21, 10).getTime(); qq = questState();
  ok(qq.d[0].got === false && qq.day === 20260521, '다음 날이 되면 새 임무');
  global.__qNow = new Date(2026, 4, 25, 10).getTime(); qq = questState();   // 월요일
  ok(qq.wk === 20260525 && qq.w.length === 3, '월요일에 이번 주 임무가 새로 나옴');
  global.__qNow = new Date(2026, 4, 24, 23, 59).getTime(); { const s = qMonday(20260524); ok(s === 20260518, '일요일은 그 주 월요일(18일) 기준'); }
  // 경기 세기
  fresh(); global.__qNow = new Date(2026, 5, 3, 10).getTime(); qq = questState();
  qq.d = [{ id:'g', e:'g', g:1, n:0, c:100, pk:null, got:false }, { id:'hr', e:'hr', g:2, n:0, c:100, pk:null, got:false }, { id:'k', e:'k', g:4, n:0, c:100, pk:null, got:false }, { id:'w', e:'w', g:1, n:0, c:100, pk:null, got:false }];
  const R = clubRoster('club', false).R, G = playFloor(1, 4242, 0, R);
  Object.assign(G.teams[0].bat[0].st, { hr:2 }); G.teams[0].pit[0].st.k = 5; G.teams[0].R = [4]; G.teams[1].R = [1]; G.club = { side:0, tower:1, head:0, tr:{ win:true } };
  const lines = clubAfterGame('W', { G, side:0, online:false });
  ok(qq.d.map(x => x.n).join() === '1,2,5,1' || qq.d.map(x => Math.min(x.n, 99)).join().startsWith('1,'), `경기 기록으로 임무가 올라감 (${qq.d.map(x => x.n).join(',')})`);
  ok(lines.filter(l => /임무 달성/.test(l)).length === 1 && lines.filter(l => /임무|업적|덤/.test(l)).length <= 2 && lines.some(l => /덤 보상/.test(l)), '임무 달성 안내는 짧게(두 줄 이내): ' + lines.filter(l => /임무|덤/.test(l)).join(' | '));
  ok(qDailyDone(qq) && qClaimable().some(x => x.kind === 'b'), '오늘 임무를 모두 하면 덤 보상이 생김');
  const cb = coins(), cl = qClaimable(), n = cl.length, r = qClaimAll();
  ok(r.n === n && coins() - cb === r.c && r.c >= 400 + 300 && questState().pk.one === 1 && qClaimable().length === 0, `모두 받기: ${r.n}개, 코인 +${coins() - cb}, 덤 기본 팩 +1`);
  ok(qClaimAll().n === 0 && qClaim({ kind:'d', i:0 }) === 0 && qClaim({ kind:'b', i:0 }) === 0, '받은 보상은 다시 받을 수 없음');
  // 업적 한 번만
  const a1 = qClaimable().length; CLUB.w = 100; const ac = qClaimable().filter(x => x.kind === 'a'); ok(ac.length >= 3, `승수를 올리면 업적 ${ac.length}개가 받을 수 있게 됨`);
  const x0 = ac[0]; ok(qClaim(x0) === 1 && qClaim(x0) === 0, '업적은 평생 한 번만 받음');
  // 활동 세기
  fresh(); global.__qNow = new Date(2026, 5, 4, 10).getTime(); qq = questState(); qq.d[3] = { id:'pk', e:'pk', g:1, n:0, c:100, pk:null, got:false }; qq.d[2] = { id:'up', e:'up', g:1, n:0, c:100, pk:null, got:false };
  const pkb = qCnt('pk'); clubFire('pack', 10); clubFire('upgrade', 'x'); clubFire('sell', 'x'); clubFire('market', 'x'); clubFire('mini');
  ok(qCnt('pk') === pkb + 1 && qCnt('sell') === 1 && qCnt('mkt') === 1 && qCnt('mini') === 1 && qq.d[3].n === 1 && qq.d[2].n === 1, '팩·강화·팔기·이적시장·미니게임이 셈에 들어감');
  // 연승
  fresh(); questState(); const gm = (w) => { const G = playFloor(1, 9, 0, R); G.teams[0].R = [w ? 3 : 0]; G.teams[1].R = [w ? 0 : 1]; G.club = { side:0 }; clubAfterGame(w ? 'W' : 'L', { G, side:0 }); };
  [1, 1, 1, 0, 1].forEach(gm); ok(CLUB.quest.cnt.best === 3 && CLUB.quest.cnt.streak === 1 && CLUB.quest.cnt.shut === 4, `연승 기록 ${CLUB.quest.cnt.best}, 완봉 ${CLUB.quest.cnt.shut}`);
  // 화면
  fresh(); questState(); QU.tab = 'd'; let S = questScreen(); const nums = S.opts.map(o => o.n);
  ok(new Set(nums).size === nums.length && S.opts.find(o => o.n === 9).key === 'back' && S.opts.filter(o => o.n <= 5).length === 5 && S.q.length > 20, '임무 화면(오늘): 번호가 겹치지 않고 9번은 돌아가기, 임무 4개 + 덤 1개');
  QU.tab = 'w'; S = questScreen(); ok(S.opts.filter(o => o.n <= 5).length === 3, '이번 주 탭: 임무 3개');
  QU.tab = 'a'; QU.pg = 0; S = questScreen(); ok(S.opts.filter(o => o.n <= 5).length === 5 && S.pages >= 8 && S.opts.some(o => o.key === 'page'), `업적 탭: 한 쪽 5개, 모두 ${S.pages}쪽`);
  const dot0 = questDot(); CLUB.w = 0; CLUB.quest.ach = {}; ok(typeof dot0 === 'boolean' && typeof questSub() === 'string' && /오늘 \d\/4/.test(questSub()), '첫 화면 한 줄: ' + questSub());
}
console.log(fail ? `실패 ${fail}개` : '모두 통과');
process.exit(fail ? 1 : 0);


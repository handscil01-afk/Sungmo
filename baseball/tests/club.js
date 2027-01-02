// 내 구단 계산 확인: 카드 자료, 뽑기 확률과 보장, 묶음 팩 보장, 같은 카드, 경기용 명단, 경기 뒤 이벤트(사건은 가상 선수만), 온라인 명단 확인
// 사용법: node baseball/tests/club.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
const store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.SET = { snd:false, vib:false };
global.ls = { get(k, d){ const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }, set(k, v){ localStorage.setItem(k, JSON.stringify(v)); }, del(k){ localStorage.removeItem(k); } };
['data.js', 'engine.js', 'playsim.js', 'ai.js', 'kbo-data.js', 'club.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
vm.runInThisContext(fs.readFileSync(path.join(dir, 'net-team.js'), 'utf8').replace(/^'use strict';/, ''), { filename:'net-team.js' });
let fail = 0;
const ok = (c, m) => { if(!c){ fail++; console.log('실패:', m); } else console.log('통과:', m); };

// 1. 카드 자료
const ids = Object.keys(CARD), by = g => ids.filter(id => CARD[id].gr === g).length;
ok(ids.length > 250, `카드 ${ids.length}장 (타자 ${KBO.bat.length}, 투수 ${KBO.pit.length}, 가상 ${FICT.length})`);
ok(GR_ORDER.every(g => by(g) > 0), `등급마다 카드가 있음: ${GR_ORDER.map(g => `${GRADE[g].name} ${by(g)}`).join(', ')}`);
ok(ids.every(id => { const c = CARD[id], cap = GR_CAP[c.gr]; return (c.kind === 'b' ? ['con', 'pow', 'eye', 'spd', 'def'] : ['ctl', 'stf']).every(k => c[k] >= 15 && c[k] <= cap); }), '모든 카드 능력치가 등급 최고값 안');
ok(ids.filter(id => CARD[id].fic).every(id => CARD[id].gr !== 'L'), '가상 유망주에는 레전드가 없음');

// 2. 뽑기 확률 (많이 돌려 비율 확인, 보장은 끔)
const N = 200000, cnt = { N:0, R:0, E:0, L:0 };
for(let i = 0; i < N; i++) cnt[rollGrade()]++;
GR_ORDER.forEach(g => { const p = cnt[g] / N * 100; ok(Math.abs(p - GRADE[g].p) < Math.max(0.3, GRADE[g].p * 0.05), `${GRADE[g].name} 확률 ${p.toFixed(2)}% (정한 값 ${GRADE[g].p}%)`); });

// 3. 구단 만들기와 팩 열기
clubNew({ name:'시험 구단' });
ok(CLUB.name === '시험 구단' && CLUB.free === 3 && !clubReady(), '처음엔 이름만 정하고 선물 팩 3개');
for(let i = 0; i < 3; i++){ const r = openPack('ten', null, true); ok(r.cards && r.cards.length === 10, `선물 팩 ${i + 1} 열기`); }
ok(openPack('ten', null, true).err, '선물 팩은 3개까지');
global.outNow = global.outNow || outNow;
vm.runInThisContext(fs.readFileSync(path.join(dir, 'club-ui.js'), 'utf8').replace(/^'use strict';/, ''), { filename:'club-ui.js' });
const msg = clubFinishSetup(); console.log('   ', msg);
ok(clubReady(), '명단 만들기 뒤 경기 준비 끝');
ok(CLUB.bat.length === 9 && CLUB.bench.length === 4 && CLUB.pit.length === 5, '기본 명단 9 + 4 + 5');
ok(CLUB.bat.filter(b => CARD[b.id] && canPlay(CARD[b.id], b.pos)).length >= 6, `제 자리 타자 ${CLUB.bat.filter(b => canPlay(CARD[b.id], b.pos)).length}명`);
ok(CARD[CLUB.pit[0]].starter, '선발은 선발형 투수');
ok(coins() === 1000, `처음 코인 ${coins()} (선물 팩은 코인을 쓰지 않음)`);
ok(Object.values(CARD).every(c => LETTER[c.letter]), '모든 카드에 글자 등급');
coinAdd(1e7, '시험');
// 보장: 레전드가 안 나오게 막고 50장째 확인
const realRand = Math.random; let calls = 0;
Math.random = () => { calls++; return 0.0001; };   // 늘 첫 등급(일반)
CLUB.pity = 0; let legAt = 0;
for(let i = 1; i <= PITY_N + 10 && !legAt; i++){ const r = openPack('one'); if(r.cards[0].gr === 'L'){ legAt = i; ok(r.cards[0].pity, '보장 표시'); } }
ok(legAt === PITY_N, `SS 보장이 ${legAt}번째에 나옴 (${PITY_N}번째여야 함)`);
// 묶음 팩: 모두 일반이 나오게 해도 마지막은 레어 이상
CLUB.pity = 0; const t = openPack('ten');
ok(t.cards.length === 10 && t.cards.some(x => x.gr !== 'N'), `묶음 팩 10장 가운데 레어 이상 ${t.cards.filter(x => x.gr !== 'N').length}장`);
Math.random = realRand;
// 포지션 팩
['C', 'SS', 'OF', 'SP', 'RP'].forEach(p => { const r = openPack('pos', p), c = CARD[r.cards[0].id]; ok(packFilter(p)(c), `포지션 팩 ${p}: ${c.name} ${c.pos}`); });
// 같은 카드
const own = Object.keys(CLUB.cards)[0]; const before = CLUB.cards[own].mat || 0; dupKeep(own); ok(CLUB.cards[own].mat === before + 1, '같은 카드 강화 재료');
const c0 = coins(); dupCoin(own); ok(coins() === c0 + GRADE[CARD[own].gr].dupe, '같은 카드 코인으로');
// 강화
const m = upgrade(own, 'mat'); ok(CLUB.cards[own].lv === 1, '재료로 강화: ' + m);
for(let i = 0; i < 6; i++) upgrade(own, 'coin');
ok(CLUB.cards[own].lv === UP_MAX, `강화는 ${UP_MAX}단계까지`);

// 4. 경기용 명단과 경기
let r = clubRoster('club');
ok(r && r.R.bat.length === 9 && r.R.pit.length >= 1 && r.R.info.name === CLUB.name, '경기용 명단');
CLUB.st[CLUB.bat[0].id] = { inj: 3 }; r = clubRoster('club');
ok(r.R.bat[0].id !== CLUB.bat[0].id && r.notes.length, '다친 선수는 후보가 대신: ' + r.notes[0]);
const G = newGame({ mode:'manager', innings:3, teams:['club', 'whale'], ctrl:['cpu', 'cpu'], rosters:[r.R, null], seed: 7 });
ok(G.teams[0].name === CLUB.name && G.teams[0].grown === 'club', '경기에 내 구단 이름이 나옴');
let guard = 0; while(!G.over && guard++ < 3000) G.review ? resolveReview(G, aiChallenge ? aiChallenge(G) : null) : playStep(G, aiDefChoice(G), aiOffChoice(G));
ok(G.over, '내 구단 경기가 끝까지 감');

// 5. 이벤트: 많이 돌려 실제 선수에게 사건·징계가 붙지 않는지
const realIds = new Set(ids.filter(id => !CARD[id].fic));
CLUB.bench[0] = 'f05'; clubGive('f05');
let caseReal = 0, caseFic = 0, markets = 0;
for(let g = 0; g < 400; g++){
  const lines = clubAfterGame(['W', 'L', 'D'][g % 3]);
  lines.forEach(l => { if(/징계/.test(l)){ const who = ids.find(id => l.includes(CARD[id].name + ' 선수')); if(who && realIds.has(who)) caseReal++; else caseFic++; } if(/이적시장이 열렸/.test(l)) markets++; });
  while(CLUB.news.length) newsAnswer(0, g % 2 === 0);
  if(!CLUB.bench.includes('f05') && !inRoster('f05')){ clubGive('f05'); CLUB.bench[0] = 'f05'; }
}
ok(caseReal === 0, `실제 선수 사건·징계 ${caseReal}건 (가상 선수 ${caseFic}건)`);
ok(markets === 40, `이적시장 ${markets}번 열림 (400경기)`);
ok(CLUB.bat.every(b => CARD[b.id] && CLUB.cards[b.id]) && CLUB.pit.every(id => CARD[id] && CLUB.cards[id]), '이벤트 뒤에도 명단이 모두 가진 카드');

// 6. 온라인 명단 확인
const R1 = grownRoster('club', true);
ok(R1 && R1.key === 'club1' && R1.info.name === CLUB.name, '방장 쪽 내 구단 명단 club1');
const bad = JSON.parse(JSON.stringify(R1)); bad.bat[0].pow = 99; bad.bat[0].con = 99;
const g0 = CARD[bad.bat[0].id].gr, cl = rosterClean(bad);
ok(cl && cl.bat[0].pow <= GR_CAP[g0], `등급 최고값을 넘는 능력치는 깎음 (${g0} ${cl.bat[0].pow})`);
const bad2 = JSON.parse(JSON.stringify(R1)); bad2.bat[0].id = 'zzz';
ok(rosterClean(bad2) === null, '없는 카드는 받지 않음');
ok(TEAM_EXTRA.club1 && TEAM_EXTRA.club1.name === CLUB.name, '상대 기기에 팀 이름 등록');

console.log(fail ? `실패 ${fail}개` : '모두 통과');
process.exit(fail ? 1 : 0);

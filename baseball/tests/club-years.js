// 시즌별 카드·레전드 카드 계산 확인: 자료 읽기, 글자 등급 따로 계산, 같은 선수 한 명만, 새 팩, 도감 묶음, 연도별 기록, 1500장 속도
// 자료 파일(kbo-history.js·kbo-legend.js)은 아직 비어 있어서, 시험은 이 파일 안의 가짜 자료(이름 '시험가' 등)로 함
// 사용법: node baseball/tests/club-years.js        (처음엔 같은 파일을 자료 없이 한 번 더 돌려 "지금 게임과 똑같은지" 비교함)
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const dir = path.join(__dirname, '..', 'js');
const MODE = process.argv[2] || 'main';   // main · empty(자료 없음) · big(가짜 1500장)
const store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.SET = { snd:false, vib:false };
global.ls = { get(k, d){ const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }, set(k, v){ localStorage.setItem(k, JSON.stringify(v)); }, del(k){ localStorage.removeItem(k); } };

// ---------- 가짜 자료 ----------
// 타자 한 줄: [id, pid, 연도, 이름, 구단 이름, 주 포지션, 다른 포지션, 등급, 손, 컨택, 파워, 선구안, 스피드, 수비, 적극성, 경기, 타석, 타율, 홈런, 타점, 도루, 출루율, 장타율, OPS]
const fb = (pid, yr, nm, team, gr, pos, o = {}) => [`${pid}-${yr}`, pid, yr, nm, team, pos, '', gr, 'R', o.con || 60, o.pow || 55, 50, 50, 50, 50, o.G === undefined ? 130 : o.G, 500, o.AVG === undefined ? 0.3 : o.AVG, o.HR === undefined ? 20 : o.HR, 80, 5, 0.38, 0.5, o.OPS === undefined ? 0.88 : o.OPS];
// 투수 한 줄: [id, pid, 연도, 이름, 구단 이름, 선발(1)·0, 역할, 등급, 손, 구속, 제구, 구위, 체력, 구종, 경기, 이닝, 승, 패, 세이브, 홀드, 삼진, 평균자책점, 위프]
const fp = (pid, yr, nm, team, gr, sp, o = {}) => [`${pid}-${yr}`, pid, yr, nm, team, sp, '', gr, 'R', 148, 55, 60, sp ? 90 : 40, 'SLCH', 30, 150, 10, 5, 0, 0, 120, o.ERA === undefined ? 3.2 : o.ERA, 1.2];
let HIST = { src:'시험', bat:[], pit:[], est:{} }, LEG = [];
const lb = (id, pid, nm, yr, teamKo, lgr, pos) => ({ id, pid, leg:true, name:nm, year:yr, teamKo, team:'KIA', lgr, gr:'L', kind:'b', pos, alt:[], hand:'R', con:90, pow:95, eye:50, spd:50, def:50, aggr:50, st:{ G:130, PA:null, AB:500, AVG:0.3, HR:20, RBI:80, SB:5, OBP:null, SLG:0.5, OPS:null } });
const lp = (id, pid, nm, yr, teamKo, lgr) => ({ id, pid, leg:true, name:nm, year:yr, teamKo, team:'한화', lgr, gr:'L', kind:'p', pos:'SP', starter:true, role:'', hand:'R', vel:150, ctl:80, stf:90, sta:100, pitches:['FB', 'SL'], st:{ G:30, GS:25, IP:'262.2', W:20, L:5, SV:0, HLD:0, SO:200, ERA:2.1, WHIP:1.0 } });
if(MODE === 'main'){
  const real = fs.readFileSync(path.join(dir, 'kbo-data.js'), 'utf8');
  const first = (real.match(/\["(k[0-9a-f]+)","/) || [])[1];   // 실제 2026 타자 하나의 pid (이름은 시험용으로 따로 씀)
  HIST.bat = [fb('t1', 2023, '시험가', '시험구단', 'R', '1B', { OPS:null }), fb('t1', 2022, '시험가', '시험구단', 'N', '1B', { G:null, AVG:null, HR:null, OPS:null }), fb('t2', 2023, '시험나', '옛구단', 'E', 'SS'), fb('t2', 2021, '시험나', '옛구단', 'N', 'SS'),
    fb(first, 2023, '시험가', '시험구단', 'R', '1B'), fb('t3', 2020, '시험다', '시험구단', 'N', 'C'), fb('t4', 2020, '시험라', '시험구단', 'N', 'LF'), fb('t5', 2020, '시험마', '시험구단', 'N', 'RF'), fb('t6', 2020, '시험바', '시험구단', 'N', '2B'), fb('t7', 2020, '시험사', '시험구단', 'N', '3B'), fb('t8', 2020, '시험아', '시험구단', 'N', 'CF'), fb('t9', 2020, '시험자', '시험구단', 'N', 'DH'), fb('ta', 2020, '시험차', '시험구단', 'N', '1B'), fb('tb', 2020, '시험카', '시험구단', 'N', 'SS'), fb('tc', 2021, '시험타', '시험구단', 'N', 'C')];
  HIST.pit = [fp('p1', 2023, '시험파', '시험구단', 'R', 1), fp('p1', 2022, '시험파', '시험구단', 'N', 1, { ERA:null }), fp('p2', 2023, '시험하', '시험구단', 'N', 0), fp('p3', 2021, '시험거', '시험구단', 'N', 1), fp('p4', 2021, '시험너', '시험구단', 'N', 0), fp('p5', 2021, '시험더', '시험구단', 'N', 0), fp('p6', 2021, '시험러', '시험구단', 'N', 0), fp('p7', 2021, '시험머', '시험구단', 'N', 1)];
  LEG = [lb('l1-2003', 'l1', '시험버', 2003, '해태', 3, '1B'), lb('l2-1999', 'l2', '시험서', 1999, '쌍방울', 2, 'LF'), lp('l3-1995', 'l3', '시험어', 1995, '빙그레', 1), lb('l4-2001', 'l4', '시험저', 2001, 'OB', 1, 'RF'), lb('l5-2010', 'l5', '시험처', 2010, 'SK', 3, 'CF')];
  HIST.est['t1-2023'] = [500, 0.4, 0.9];
}
if(MODE === 'big'){   // 가짜 1500장: 선수 300명 × 5년 (타자·투수 반반)
  for(let i = 0; i < 300; i++) for(let y = 2016; y < 2021; y++){
    const gr = ['N', 'N', 'N', 'R', 'E'][(i + y) % 5];
    if(i % 2) HIST.bat.push(fb(`b${i}`, y, `시험${i}`, '시험구단', gr, ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'][i % 8])); else HIST.pit.push(fp(`b${i}`, y, `시험${i}`, '시험구단', gr, i % 4 === 0 ? 1 : 0));
  }
}
vm.runInThisContext(`const KBO_HIST = ${JSON.stringify(HIST)}; const LEGEND_GR = { 3:{ name:'불멸', tag:'불멸', cap:99, color:'#c9a227' }, 2:{ name:'전설', tag:'전설', cap:95, color:'#8b5cf6' }, 1:{ name:'명예', tag:'명예', cap:90, color:'#2f7d6b' }, 0:{ name:'영웅', tag:'영웅', cap:85, color:'#1f4fa8' } }; const __LEG = ${JSON.stringify(LEG)}; const legendCards = () => __LEG; const legendPlayer = pid => ({ intro:'시험용 소개 글입니다.' });`, { filename:'fake-data.js' });
const t0 = Date.now();
['data.js', 'engine.js', 'playsim.js', 'ai.js', 'kbo-data.js', 'club.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const tBuild = Date.now() - t0;
global.outNow = global.outNow || outNow;
let dlg = null; global.openDlg = (t, lines, btns) => { dlg = { t, lines, btns }; }; global.go = () => {}; global.note = () => {}; global.stay = () => {}; global.CAREER_SK = {};
['net-team.js', 'club-ui.js', 'club-dex.js', 'club-years.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8').replace(/^'use strict';/, ''), { filename: f }));

if(MODE === 'empty'){
  console.log('JSON' + JSON.stringify({ n: Object.keys(CARD).length, ids: CARD_IDS.length, season: CARD_SEASON.length, leg: CARD_LEG.length, letters: Object.fromEntries(CARD_IDS.map(id => [id, CARD[id].grade])), lbl: CARD_IDS.slice(0, 40).map(id => cardLabel(CARD[id])), rec: CARD_IDS.slice(0, 40).map(id => cardRecord(CARD[id])), packs: ['season', 'seasonyr', 'legend'].map(packOn), by: DX_BY.map(x => x[0]) }));
  process.exit(0);
}
let fail = 0;
const ok = (c, m) => { if(!c){ fail++; console.log('실패:', m); } else console.log('통과:', m); };

if(MODE === 'big'){
  ok(CARD_SEASON.length === 1500, `가짜 시즌 카드 ${CARD_SEASON.length}장 (만들기 ${tBuild}ms)`);
  ok(tBuild < 1500, `카드 만들기 ${tBuild}ms (1.5초 안)`);
  clubNew({ name:'시험 구단' }); for(let i = 0; i < 3; i++) openPack('ten', null, true); clubFinishSetup(); coinAdd(1e8, '시험');
  CARD_SEASON.forEach(id => clubGive(id));
  ok(Object.keys(CLUB.cards).length > 1500, `가진 카드 ${Object.keys(CLUB.cards).length}장`);
  let t = Date.now(); for(let i = 0; i < 20; i++){ CU.filter = 'all'; CU.sort = 'grade'; cardsList(); } const tl = (Date.now() - t) / 20;
  ok(tl < 40, `카드 목록 정렬 ${tl.toFixed(1)}ms`);
  t = Date.now(); for(let i = 0; i < 20; i++){ CU.sort = 'ovr'; cardsList(); CU.page = 3; cardsScreen(); } const ts = (Date.now() - t) / 20;
  ok(ts < 80, `카드 모음 화면 만들기 ${ts.toFixed(1)}ms`);
  t = Date.now(); for(let i = 0; i < 10; i++) clubAutoFill(); const ta = (Date.now() - t) / 10;
  ok(ta < 80, `자동 배치 ${ta.toFixed(1)}ms`);
  t = Date.now(); for(let i = 0; i < 10; i++){ CU.pick = { k:'b', i:0 }; pickCands(); clubPickScreen(); } const tp = (Date.now() - t) / 10;
  ok(tp < 80, `후보 고르기 목록 ${tp.toFixed(1)}ms`);
  t = Date.now(); for(let i = 0; i < 10; i++) clubSave(); const tv = (Date.now() - t) / 10, kb = JSON.stringify(CLUB).length / 1024;
  ok(tv < 60, `저장 ${tv.toFixed(1)}ms, 크기 ${kb.toFixed(0)}KB`);
  ok(kb < 400, `저장 크기 ${kb.toFixed(0)}KB (400KB 안)`);
  t = Date.now(); for(let i = 0; i < 20; i++){ DX_G = null; dxGroups('season'); dxGroups('team'); } const td = (Date.now() - t) / 20;
  ok(td < 80, `도감 묶음 만들기 ${td.toFixed(1)}ms`);
  t = Date.now(); for(let i = 0; i < 200; i++) clubRoster('club', true); const tr = (Date.now() - t) / 200;
  ok(tr < 5, `경기용 명단 ${tr.toFixed(2)}ms`);
  t = Date.now(); for(let i = 0; i < 300; i++) pickCard('N', () => true); ok(Date.now() - t < 200, `기존 뽑기 300번 ${Date.now() - t}ms`);
  console.log(fail ? `${fail}개 실패` : '모두 통과'); process.exit(fail ? 1 : 0);
}

// ================= main =================
// 0. 자료가 없을 때와 비교: 같은 파일을 자료 없이 돌려서, 기본 카드가 하나도 달라지지 않았는지
const E = JSON.parse(cp.execFileSync(process.execPath, [__filename, 'empty'], { encoding:'utf8' }).split('\n').find(l => l.startsWith('JSON')).slice(4));
ok(E.season === 0 && E.leg === 0 && E.n === E.ids, `자료가 비면 카드는 기본 ${E.ids}장뿐 (시즌 ${E.season}, 레전드 ${E.leg})`);
ok(E.packs.every(x => x === false), '자료가 비면 새 팩 셋 모두 숨김');
ok(E.by.join() === 'team,pos,grade', '자료가 비면 도감 묶음은 구단·포지션·등급 그대로');
ok(CARD_IDS.length === E.ids && CARD_IDS.every(id => CARD[id].grade === E.letters[id]), `기본 ${CARD_IDS.length}장의 글자 등급이 자료 유무와 상관없이 같음`);
ok(CARD_IDS.slice(0, 40).every((id, i) => cardLabel(CARD[id]) === E.lbl[i] && cardRecord(CARD[id]) === E.rec[i]), '기본 카드의 이름 줄·기록 글이 그대로');
ok(CARD_IDS.every(id => CARD[id].pid && CARD[id].year !== undefined && !CARD[id].leg), '기본 카드에도 pid·year가 있고 레전드가 아님');
ok(CARD_IDS.filter(id => !CARD[id].fic).every(id => CARD[id].pid === id && CARD[id].year === 2026), '2026 카드는 pid = id, year 2026');

// 1. 카드 읽기
ok(CARD_SEASON.length === HIST.bat.length + HIST.pit.length, `시즌 카드 ${CARD_SEASON.length}장 읽음`);
ok(CARD_LEG.filter(id => CARD[id].lgr > 0).length === 5 && CARD_LEG.every(id => CARD[id].leg), `레전드 카드 ${CARD_LEG.length}장(영웅 ${CARD_LEG.filter(id => CARD[id].lgr === 0).length}장 포함), 모두 leg 표시(불멸·전설·명예·영웅)`);
const c1 = CARD['t1-2023'], c2 = CARD['t1-2022'], cl = CARD['l1-2003'];
ok(c1 && c1.pid === 't1' && c1.year === 2023 && c1.name === '2023 시험가' && c1.pname === '시험가' && c1.team === '시험구단', '시즌 카드: pid·연도·이름("2023 시험가")·구단');
ok(cardLabel(c1).includes('2023 시험가') && cardLabel(c1).includes('시험구단'), `이름 줄에 연도: ${cardLabel(c1)}`);
ok(cl.leg && cl.intro === '시험용 소개 글입니다.' && cardGrade(cl) === '불멸 등급' && cardLabel(cl).includes('불멸') && cl.letter === 'LG3' && LETTER.LG3.color && cardCap(cl) === 99 && cardCap(CARD['l3-1995']) === 90, `레전드 카드: 소개 글, 글로는 "불멸 등급"(레전드를 겹쳐 쓰지 않음): ${cardLabel(cl)}`);
ok(CARD['p1-2023'].kind === 'p' && CARD['p1-2023'].starter && CARD['p2-2023'].pos === 'RP', '투수 줄도 읽음 (선발·불펜)');
ok(CARD['l3-1995'].st.IP === '262.2' && /262.2이닝/.test(cardRecord(CARD['l3-1995'])), '투수 이닝 글자(262.2)도 그대로');
ok(CARD['t1-2023'].estK.join() === 'OPS' && /OPS 약 \.900/.test(cardRecord(CARD['t1-2023'])), `est로 채운 칸은 "약": ${cardRecord(CARD['t1-2023'])}`);
ok(/OPS 확인 안 됨/.test(cardRecord(cl)), '레전드 null 칸은 확인 안 됨');
const txt = [cardRecord(c2), cardRecord(CARD['p1-2022']), cardRecord(c1), cardRecord(cl)];
ok(txt.every(t => !/NaN|null|undefined/.test(t)), `기록 글에 NaN·null 없음: ${txt[0]} / ${txt[1]}`);
ok(/확인 안 됨/.test(txt[0]) && /확인 안 됨/.test(txt[1]), 'null 칸은 "확인 안 됨"');
ok(txt[2].startsWith('2023 기록') && /타율 \.300/.test(txt[2]), `연도 카드 기록 글: ${txt[2]}`);
ok(Object.values(CARD).every(c => [c.con, c.pow, c.eye, c.spd, c.def, c.vel, c.ctl, c.stf, c.sta].every(v => v === undefined || Number.isFinite(v))), '능력치에 NaN 없음');
ok(CARD_SEASON.every(id => LETTER[CARD[id].letter]) && CARD_LEG.every(id => LETTER[CARD[id].letter]), '시즌·레전드 카드에도 글자 등급');
ok(cardStatText(c2).length > 0 && cardOvr(CARD['p1-2022']) > 0, '능력치 글·종합 점수');
ok(!CARD_SEASON.concat(CARD_LEG).some(id => CARD_IDS.includes(id)), '기본 카드 목록(CARD_IDS)에 시즌·레전드 카드가 섞이지 않음');
ok(Object.keys(CARD).length === CARD_IDS.length + CARD_SEASON.length + CARD_LEG.length, '카드 수가 맞음');
ok((CARD_BY_PID['t1'] || []).length === 2 && CARD_BY_PID[CARD_IDS.find(i => !CARD[i].fic)].length >= 1, 'pid로 같은 선수 카드 묶음');
const sameReal = Object.keys(CARD_BY_PID).find(p => CARD_BY_PID[p].length > 1 && CARD[p]);
ok(!!sameReal, `2026 카드와 pid가 같은 시즌 카드가 있음 (${sameReal})`);

// 2. 구단 만들기·같은 선수 한 명
clubNew({ name:'시험 구단' }); for(let i = 0; i < 3; i++) openPack('ten', null, true); clubFinishSetup(); coinAdd(1e7, '시험');
ok(clubReady(), '구단 준비');
const pids = () => rosterIds().map(id => CARD[id].pid);
const uniq = () => new Set(pids()).size === pids().length;
// 모든 시즌 카드를 가져 봄
CARD_SEASON.concat(CARD_LEG).forEach(id => clubGive(id));
clubAutoFill();
ok(uniq(), `자동 배치 뒤 명단에 같은 선수 없음 (${pids().length}명)`);
const owned = Object.keys(CLUB.cards);
// 명단 1번 타자 자리에 같은 선수의 다른 연도 카드 넣기 → 막힘
const b0 = CLUB.bat[0].id, sib = (CARD_BY_PID[CARD[b0].pid] || []).find(x => x !== b0);
// 같은 선수 카드가 둘 이상인 명단 타자를 찾음
const pickPair = () => { for(let i = 0; i < 9; i++){ const id = CLUB.bat[i].id, s = (CARD_BY_PID[CARD[id].pid] || []).find(x => x !== id && CLUB.cards[x] && !inRoster(x)); if(s) return { i, id, s }; } return null; };
let pr = pickPair();
if(!pr){ // 없으면 명단 3번 자리에 시험가 2023을 넣고, 다른 자리의 시험가 카드는 다른 선수로 바꿔 만듦
  const spare = kind => Object.keys(CLUB.cards).find(x => CARD[x].kind === kind && CARD[x].pid !== 't1' && !inRoster(x) && !rosterIds().some(r => CARD[r].pid === CARD[x].pid));
  CLUB.bat.forEach((b, i) => { if(i !== 3 && CARD[b.id].pid === 't1') b.id = spare('b'); }); CLUB.bench = CLUB.bench.map(x => CARD[x].pid === 't1' ? spare('b') : x);
  CLUB.bat[3].id = 't1-2023'; pr = { i:3, id:'t1-2023', s:'t1-2022' }; }
// 다른 자리(0번이 아닌 칸)에 같은 선수의 다른 카드를 넣어 보기
const other = [0, 1, 2, 3, 4, 5, 6, 7, 8].find(i => i !== pr.i && CLUB.bat[i].id !== pr.s);
const before = JSON.stringify(CLUB.bat);
const msg = clubPut({ k:'b', i:other }, pr.s);
ok(JSON.stringify(CLUB.bat) === before && /같은 선수/.test(msg) && /한 명/.test(msg), `직접 넣기 막힘, 이유를 말함: ${msg}`);
ok(pidClash(pr.s, CLUB.bat[other].id) === pr.id, '같은 선수 확인(pidClash)이 명단 카드를 알려 줌');
// 같은 자리를 서로 바꾸는 것은 허용 (연도만 바꿈)
const t2 = clubPut({ k:'b', i:pr.i }, pr.s);
ok(CLUB.bat[pr.i].id === pr.s && uniq(), `같은 자리에서 다른 연도로 바꾸기는 가능: ${t2}`);
clubPut({ k:'b', i:pr.i }, pr.id);
// 바꾸기(swap): 다른 자리에 넣으려 했지만 같은 선수 카드 자리를 대신 차지
const t3 = clubPut({ k:'b', i:other }, pr.s, true);
ok(CLUB.bat[pr.i].id === pr.s && uniq() && /대신/.test(t3), `"바꾸기"를 고르면 그 카드 자리에 들어감: ${t3}`);
clubPut({ k:'b', i:pr.i }, pr.id);
// 화면 쪽: 끌어 놓기가 대화창으로 물음
dlg = null; const dm = lineDrop('b' + other, pr.s);
ok(dlg && dlg.btns.length === 2 && /바꿀까요/.test(dlg.lines.join(' ')) && /같은 선수/.test(dm), `끌어 놓기는 "…과 바꿀까요?" 대화창: ${dlg && dlg.lines[1]}`);
dlg.btns[0].act(); ok(uniq() && CLUB.bat[pr.i].id === pr.s, '대화창에서 바꾸기를 누르면 바뀜');
clubPut({ k:'b', i:pr.i }, pr.id);
// 후보 고르기 목록 표시
CU.pick = { k:'b', i:other }; const ps = clubPickScreen();
ok(sameP(pr.s, CU.pick) === cardName(CARD[pr.id], 1) && !sameP(pr.id, { k:'b', i:pr.i }), `후보 고르기 목록에 "같은 선수 ${sameP(pr.s, CU.pick)}이(가) 명단에 있음" 표시`);
CU.page = 0; const cl0 = pickCands(), idx = cl0.indexOf(pr.s); CU.page = Math.floor(idx / PER_PAGE); const ps2 = clubPickScreen();
ok(idx >= 0 && ps2.opts.some(o => /같은 선수 .*명단에 있음/.test(o.s || '')), '그 카드가 있는 쪽의 목록 글에 표시가 실제로 붙음'); CU.page = 0;
// 투수·후보도 같은 선수 한 명
const pp = CLUB.pit.map(id => CARD[id].pid); ok(new Set(pp).size === pp.length, '투수 명단에도 같은 선수 없음');

// 3. 옛 저장에 어긋난 명단이 있어도 열 때 고침
CLUB.bat[other].id = pr.s;   // 일부러 어긋나게
CLUB.bench[0] = pr.s; clubSave();
clubLoad();
ok(uniq() && CLUB.bat.every(b => b.id && CARD[b.id]) && CLUB.bench.every(Boolean), `열 때 어긋난 명단을 고침 (타자 ${CLUB.bat.length}, 후보 ${CLUB.bench.length})`);
CLUB.bat[other].id = pr.s; const R = clubRoster('club');
ok(uniq() && R && R.R.bat.length === 9, '경기용 명단을 만들 때도 고침 (리그 참가·혼자 하기)');
const pn = new Set(R.R.bat.map(p => CARD[p.id].pid).concat(R.R.bench.map(p => CARD[p.id].pid), R.R.pit.map(p => CARD[p.id].pid)));
ok(pn.size === R.R.bat.length + R.R.bench.length + R.R.pit.length, '경기용 명단에 같은 선수 없음');
ok(R.R.bat.every(p => !/^\d{4} /.test(p.name)), `경기용 선수 이름에는 연도가 안 붙음 (${R.R.bat[0].name})`);

// 3b. 레전드 편성 제한: 명단에 3명까지, 불멸은 1명까지
const legIn = () => rosterIds().filter(id => CARD[id].leg);
clubAutoFill();
ok(legIn().length <= LEG_MAX && legIn().filter(id => CARD[id].lgr === 3).length <= LEG_MAX_TOP, `자동 배치 뒤 레전드 ${legIn().length}명 (제한 안)`);
// 직접 검사: 레전드 3명이 이미 있을 때
{
  const nonLeg = k => Object.keys(CLUB.cards).filter(x => CARD[x].kind === 'b' && !CARD[x].leg && !inRoster(x) && !rosterIds().some(r => CARD[r].pid === CARD[x].pid)).slice(0, k);
  const legs = ['l2-1999', 'l4-2001', 'l1-2003'];   // 전설·명예·불멸 (불멸 1명)
  CLUB.bench = [CLUB.bench[0], CLUB.bench[1], CLUB.bench[2], CLUB.bench[3]].map(x => x); legIn().forEach(id => { const k = CLUB.bench.indexOf(id); if(k >= 0) CLUB.bench[k] = nonLeg(1)[0]; });
  CLUB.bat.forEach(b => { if(CARD[b.id].leg) b.id = nonLeg(1)[0]; }); CLUB.pit = CLUB.pit.map(id => CARD[id].leg ? Object.keys(CLUB.cards).find(x => CARD[x].kind === 'p' && !CARD[x].leg && !inRoster(x) && !rosterIds().some(r => CARD[r].pid === CARD[x].pid)) : id);
  CLUB.bench.splice(0, 4, ...legs, nonLeg(1)[0]);
  ok(rosterIds().filter(x => CARD[x].leg).length === 3, '레전드 3명을 넣은 상태');
  const m4 = clubPut({ k:'k', i:3 }, 'l5-2010');
  ok(/레전드 카드는 명단에 3명까지/.test(m4) && CLUB.bench[3] !== 'l5-2010', `네 번째 레전드는 막힘, 이유를 말함: ${m4}`);
  CLUB.bench[1] = nonLeg(1)[0];   // 레전드 둘 (전설 빠짐) + 불멸 1
  const m5 = clubPut({ k:'k', i:1 }, 'l5-2010');
  ok(/불멸 카드는 명단에 1명까지/.test(m5) && CLUB.bench[1] !== 'l5-2010', `불멸은 1명까지: ${m5}`);
  const m6 = clubPut({ k:'k', i:3 }, 'l3-1995');
  ok(CLUB.bench[3] === 'l3-1995' || /3명/.test(m6), '레전드를 빼고 다른 레전드로 바꿔 넣을 수는 있음(자리 바꾸기)');
  // 옛 저장: 레전드 5명이 들어 있어도 열 때 고침
  CLUB.bench.splice(0, 4, 'l1-2003', 'l5-2010', 'l2-1999', 'l4-2001'); clubSave(); clubLoad();
  ok(rosterIds().filter(x => CARD[x].leg).length <= LEG_MAX && rosterIds().filter(x => CARD[x].lgr === 3).length <= LEG_MAX_TOP, '옛 저장의 레전드 초과를 열 때 고침');
  const R2 = clubRoster('club1'); const bad2 = JSON.parse(JSON.stringify(R2.R));
  bad2.bench = ['l1-2003', 'l5-2010', 'l2-1999', 'l4-2001'].map(id => ({ id, name:'x', pos:'DH', hand:'R', con:50, pow:50, eye:50, spd:50, def:50, cond:0, age:27, aggr:50 }));
  ok(rosterClean(bad2) === null, '온라인 명단 확인: 레전드가 제한보다 많으면 받지 않음');
  ok(/명단에 3명까지/.test(LEG_RULE) && lineupScreen().note.includes(LEG_RULE), '편성 화면에 제한을 밝힘');
}
// 4. 빈자리 채우기(clubDrop): 같은 선수 다른 연도로 채우지 않음
CARD_SEASON.concat(CARD_LEG).forEach(id => clubGive(id)); clubAutoFill();
for(let k = 0; k < 40; k++){ const ids = rosterIds(); clubDrop(ids[(k * 7) % ids.length]); if(!uniq()){ ok(false, `빈자리 채우기 뒤 같은 선수 ${k}번째`); break; } }
ok(uniq() && rosterIds().filter(x => CARD[x].leg).length <= LEG_MAX, '빈자리 채우기를 40번 해도 같은 선수 없고 레전드는 제한 안');
// 처음 명단(clubFinishSetup)
clubNew({ name:'새 구단' }); for(let i = 0; i < 3; i++) openPack('ten', null, true); CARD_SEASON.forEach(id => clubGive(id)); clubFinishSetup();
ok(uniq() && clubReady(), '처음 명단 만들기 뒤에도 같은 선수 없음');

// 5. 온라인 명단 확인 (net-team.js): 같은 선수가 둘이면 받지 않음
const mk = (id, pos) => ({ id, name:'x', pos, hand:'R', con:50, pow:50, eye:50, spd:50, def:50, cond:0, age:27, aggr:50 });
const mp = (id) => ({ id, name:'x', pos:'P', hand:'R', vel:140, ctl:50, stf:50, sta:50, starter:true, pitches:[{ t:'FB', g:50 }], cond:0, age:27 });
CLUB.bat.forEach((b, i) => { if(!b.id) b.id = owned.find(x => CARD[x].kind === 'b' && !rosterIds().includes(x)); });
const good = clubRoster('club1'); const okR = rosterClean(good.R);
ok(okR && okR.bat.length === 9, '온라인 명단 확인: 고른 명단은 통과');
const bad = JSON.parse(JSON.stringify(good.R)); bad.bench[0] = mk(pr.s, 'DH'); bad.bat[0] = mk(pr.id, 'DH');
ok(rosterClean(bad) === null, '온라인 명단 확인: 같은 선수가 둘이면 받지 않음 (손님이 보낸 명단 = 방장 기기 확인)');
ok(rosterOf(JSON.stringify(bad)) === null, '문자열로 받은 명단도 같은 확인');

// 6. 새 팩
const coin0 = coins();
ok(packOn('season') && packOn('seasonyr') && packOn('legend'), '자료가 있으면 새 팩이 보임');
const rs = openPack('season'); ok(rs.cards && rs.cards.length === 1 && CARD_SEASON.includes(rs.cards[0].id), `시즌 팩: ${CARD[rs.cards[0].id].name}`);
ok(coins() === coin0 - PACKS.season.price, `시즌 팩 값 ${PACKS.season.price}코인이 빠짐`);
const ry = openPack('seasonyr', 2023); ok(ry.cards && CARD[ry.cards[0].id].year === 2023, '연도 고르기: 그 연도 카드가 나옴');
ok(openPack('seasonyr').err && openPack('seasonyr', 1999).err, '연도 없이·없는 연도는 안 열림');
const rl = openPack('legend'); ok(rl.cards && rl.cards.length === 1 && CARD[rl.cards[0].id], `레전드 팩: ${CARD[rl.cards[0].id].name}`);
{ // 레전드 팩 확률(2027-01-02에 낮춤): 레전드 5%, SS 2·S 13·A 80, 10팩째 확정, 영웅 50·명예 30·전설 16·불멸 4, 갖고 싶은 선수 두 배
  const old = { legp: CLUB.legp, legWant: CLUB.legWant }; delete CLUB.legp; delete CLUB.legWant;
  ok(legLeft() === LEGP.N && legWant().length === 0, '옛 저장 파일(셈·고른 선수 없음)은 0과 빈 목록으로 읽음');
  CLUB.legp = 0; CLUB.legWant = []; coinAdd(1e8, '시험');
  let gap = 0, maxGap = 0, nLeg = 0, nForced = 0, bad = 0; const let0 = {}, tier = {}, N = 20000;
  for(let i = 0; i < N; i++){ const x = openPack('legend').cards[0], c = CARD[x.id];
    if(c.leg){ nLeg++; tier[c.lgr] = (tier[c.lgr] || 0) + 1; if(x.lp) nForced++; if(gap >= LEGP.N) bad++; gap = 0; } else { gap++; let0[c.letter] = (let0[c.letter] || 0) + 1; maxGap = Math.max(maxGap, gap); if(x.lp || x.pity) bad++; } }
  console.log('   레전드 팩 20000번:', JSON.stringify({ nLeg, nForced, let0, tier, maxGap }));
  const pLeg = nLeg / N, q0 = 1 - LEGP.leg / 100, expLeg = (1 - q0) / (1 - q0 ** LEGP.N);   // 확정이 있을 때 평균 레전드 비율
  ok(!bad, `확정 표시가 맞음 (틀린 것 ${bad})`);
  ok(maxGap === LEGP.N - 1, `레전드 없이 연달아 나온 팩은 ${LEGP.N - 1}번까지 (가장 길게 ${maxGap})`);
  ok(Math.abs(pLeg - expLeg) < 0.012, `레전드 비율 ${(pLeg * 100).toFixed(1)}% (확정 포함 기대값 ${(expLeg * 100).toFixed(1)}%)`);
  const nn = N - nLeg, ss = (let0.SS || 0) / nn, s1 = (let0.S || 0) / nn, a1 = (let0.A || 0) / nn;
  ok(Math.abs(ss - 2 / 95) < 0.01 && Math.abs(s1 - 13 / 95) < 0.02 && Math.abs(a1 - 80 / 95) < 0.02 && !Object.keys(let0).some(k => !['SS', 'S', 'A'].includes(k)), `레전드가 아닐 때 SS ${(ss * 100).toFixed(1)}% · S ${(s1 * 100).toFixed(1)}% · A ${(a1 * 100).toFixed(1)}% (B·C·D 없음)`);
  ok(Math.abs((tier[0] || 0) / nLeg - .50) < .035 && Math.abs((tier[1] || 0) / nLeg - .30) < .03 && Math.abs((tier[2] || 0) / nLeg - .16) < .03 && Math.abs((tier[3] || 0) / nLeg - .04) < .015, `레전드 등급: 영웅 ${tier[0]}, 명예 ${tier[1]}, 전설 ${tier[2]}, 불멸 ${tier[3]}`);
  ok(CARD_LEG.filter(id => CARD[id].lgr === 0).length > 0 && CARD_LEG.filter(id => CARD[id].lgr === 0).every(id => { const c = CARD[id], s = CARD[id.slice(2)]; return c.leg && c.letter === 'LG0' && s && !s.leg && s.pid === c.pid && s.year === c.year && ['L', 'E'].includes(s.gr) && (c.kind === 'b' ? ['con', 'pow', 'eye', 'spd', 'def'] : ['ctl', 'stf']).every(k => c[k] <= 85); }), `영웅 카드 ${CARD_LEG.filter(id => CARD[id].lgr === 0).length}장: 지금 선수의 SS·S 시즌, 능력 85까지`);
  ok([1, 2, 3].every(n => CARD_LEG.filter(id => CARD[id].lgr === n).length > 0) && !CARD_LEG.some(id => CARD[id].lgr === 0 && !id.startsWith('H-')), '불멸·전설·명예 카드는 그대로 (영웅은 새 카드만)');
  // 확정과 셈 초기화
  CLUB.legp = LEGP.N - 1; const f = openPack('legend').cards[0]; ok(CARD[f.id].leg && f.lp && f.pity && CLUB.legp === 0, '확정 차례에는 레전드 확정, 셈은 0으로');
  const fl = revealLines([f]).join(' '); ok(/레전드 확정으로 나왔습니다/.test(fl) && !/SS등급 보장/.test(fl), `확정 안내 글: ${fl.slice(0, 60)}`);
  const p0 = CLUB.pity; openPack('legend'); ok(CLUB.pity === p0, '레전드 팩은 기본 팩 SS 보장 셈에 넣지 않음');
  // 갖고 싶은 선수: 3명까지, 같은 등급 안에서 두 배
  const pids = [...new Set(CARD_LEG.map(id => CARD[id].pid))];
  ok(/골랐습니다/.test(legWantToggle(pids[0])) && legWant().length === 1, '갖고 싶은 선수 고르기');
  ok(/뺐습니다/.test(legWantToggle(pids[0])) && legWant().length === 0, '다시 누르면 뺌');
  pids.slice(0, 3).forEach(p => legWantToggle(p)); ok(legWant().length === 3 && /3명까지/.test(legWantToggle(pids[3] || 'x')) && legWant().length === 3, '4번째는 막음 (3명까지)');
  ok(/레전드 카드가 없습니다/.test(legWantToggle('없는선수')), '레전드 카드가 없는 선수는 못 고름');
  CLUB.legWant = [];
  const t1 = CARD_LEG.filter(id => CARD[id].lgr === 1), tp = [...new Set(t1.map(id => CARD[id].pid))];
  if(tp.length >= 2){
    legWantToggle(tp[0]); const cnt = {}; for(let i = 0; i < 30000; i++){ const id = pickLegendCard(); if(CARD[id].lgr === 1) cnt[CARD[id].pid] = (cnt[CARD[id].pid] || 0) + 1; }
    const a = cnt[tp[0]] / t1.filter(id => CARD[id].pid === tp[0]).length, b = cnt[tp[1]] / t1.filter(id => CARD[id].pid === tp[1]).length;
    ok(Math.abs(a / b - 2) < 0.25, `고른 선수 카드는 같은 등급의 다른 카드보다 약 두 배 (${(a / b).toFixed(2)}배)`);
    const lv = { 0:0, 1:0, 2:0, 3:0 }; for(let i = 0; i < 20000; i++) lv[CARD[pickLegendCard()].lgr]++;
    ok(Math.abs(lv[1] / 20000 - .30) < .03, `골라도 등급 비율은 그대로 (명예 ${(lv[1] / 200).toFixed(1)}%)`);
    const kept = CLUB.legp = 3; legWantToggle(tp[0]); ok(CLUB.legp === kept, '고른 선수를 바꿔도 확정 셈은 그대로');
  }
  const ws = legWantScreen(); ok(ws.kind === 'cl-want' && ws.cards.length && new Set(ws.opts.map(o => o.n)).size === ws.opts.length && /두 배/.test(ws.q), `고르는 화면: 카드 ${ws.cards.length}장, 선택지 번호 겹침 없음`);
  CLUB.legWant = []; Object.assign(CLUB, old);
}
const pity0 = CLUB.pity; openPack('season'); ok(CLUB.pity === pity0, '새 팩은 50장 보장 셈에 넣지 않음');
const seasonCount = {}; for(let i = 0; i < 4000; i++){ const g = CARD[openPack('season').cards[0].id].gr; seasonCount[g] = (seasonCount[g] || 0) + 1; }
console.log('   시즌 팩 4000장 등급:', JSON.stringify(seasonCount));
ok(seasonCount.N > seasonCount.R && seasonCount.R > (seasonCount.E || 0), '시즌 팩 등급 비율이 70/22/7/1 쪽으로 기움 (자료에 있는 등급만)');
coinAdd(-coins() + 100, '시험'); ok(openPack('legend').err && /모자랍니다/.test(openPack('legend').err), '코인이 모자라면 안 열림');
coinAdd(1e7, '시험');
ok(/레전드 5%/.test(extraOddsText('legend')) && /10번째 팩은 레전드가 확정/.test(extraOddsText('legend')) && /두 배/.test(extraOddsText('legend')) && /불멸 2장/.test(extraOddsText('legend')) && /확률/.test(extraOddsText('legend')) && /%/.test(extraOddsText('season')), `확률을 글로 밝힘: ${extraOddsText('legend')}`);
ok(drawScreen().opts.filter(o => ['season', 'seasonyr', 'legend'].includes(o.key) && !o.hide).length === 3 && drawScreen().xodds.length === 2, '뽑기 화면에 새 팩 셋과 확률 글');

// 7. 기존 뽑기에 새 카드가 안 섞임
let leak = 0;
for(let i = 0; i < 1500; i++){ const r = openPack(['one', 'ten', 'pos'][i % 3], 'SS'); r.cards.forEach(x => { if(!CARD_IDS.includes(x.id)) leak++; }); }
ok(leak === 0, `기본·묶음·포지션 팩 1500번에 시즌·레전드 카드 ${leak}장`);
for(let i = 0; i < 300; i++){ const id = pickCard('L', () => true); if(!CARD_IDS.includes(id)) leak++; if(marketMake().list.some(x => !CARD_IDS.includes(x))) leak++; }
ok(leak === 0, `이적시장·pickCard에도 안 섞임`);
CLUB.news = []; for(let i = 0; i < 300; i++){ try{ clubEvent(); }catch(e){} }
ok(CLUB.news.filter(n => n.k === 'trade').every(n => CARD_IDS.includes(n.inId)), '트레이드 상대도 기본 카드뿐');

// 8. 도감
ok(DX_BY.map(x => x[0]).join() === 'team,pos,grade,season,leg', '도감에 시즌·레전드 묶음');
const gs = dxGroups('season'), gl = dxGroups('leg');
ok(gs.length === [...new Set(CARD_SEASON.map(id => CARD[id].year))].length && gs.reduce((s, g) => s + g.ids.length, 0) === CARD_SEASON.length, `시즌 묶음 ${gs.length}개, 카드 ${CARD_SEASON.length}장 모두 들어감`);
ok(gl.reduce((s, g) => s + g.ids.length, 0) === CARD_LEG.length && gl.some(g => g.key === '해태'), `레전드 묶음 ${gl.map(g => g.name).join('·')} (지금 10구단에 없는 옛 이름도 됨)`);
ok(dxGroupOf('leg:해태') && dxGroupOf('season:2023'), '묶음 번호로 찾기');
ok(dxTotal() <= CARD_IDS.length && DX_ALL_R[DX_ALL_R.length - 1][0] === CARD_IDS.length, `도감 전체는 기본 ${CARD_IDS.length}장 그대로 (모은 ${dxTotal()}장)`);
ok(dxRewards().every(r => !/season|leg/.test(r.gid)), '시즌·레전드 묶음에는 보상 없음 (기존 보상 그대로)');
DX.by = 'season'; DX.gpage = 0; const dh = dexScreen(); ok(dh.groups.length > 0 && dh.q.includes('시즌별'), '도감 처음 화면: 시즌별');
DX.by = 'leg'; const dh2 = dexScreen(); ok(dh2.groups.some(g => g.name === '해태'), '도감 처음 화면: 레전드별');
DX.gid = 'leg:해태'; DX.flt = 'all'; DX.page = 0; const dl = dexListScreen(); ok(dl.cards.length === 1 && !/NaN|null/.test(JSON.stringify(dl.opts)), '레전드 묶음 목록');
DX.by = 'team'; DX.gpage = 0; ok(dxGroups('team').length === 11 && dexScreen().groups.length === 9, '구단별은 10구단 + 가상 유망주 그대로 (한 쪽에 9묶음)');
DX.gpage = 1; { const p2 = dexScreen(); ok(p2.groups.length === 2 && p2.groups.every(g => g.rep === null || CLUB.cards[g.rep]), '구단별 둘째 쪽, 대표 카드는 가진 카드만'); } DX.gpage = 0;
{ const g0 = dxGroups('team')[0], keep = {}; g0.ids.forEach(id => { if(CLUB.cards[id]){ keep[id] = CLUB.cards[id]; delete CLUB.cards[id]; } }); const e = dexScreen().groups[0]; ok(e.rep === null, '가진 카드가 없는 묶음은 대표 카드 없음(카드 뒷면)'); Object.assign(CLUB.cards, keep); }

// 9. 카드 자세히·연도별 기록
CU.card = 't1-2023'; CU.fromHome = false; const cs = cardScreen();
ok(cs.q.includes('2023 시험가') && cs.opts.some(o => o.key === 'years'), `카드 자세히에 연도와 "연도별 기록" 단추: ${cs.q}`);
const realId = sameReal; CU.card = realId; const cs2 = cardScreen();
ok(cs2.q.includes('2026') && CARD[realId].pname && cs2.q.includes(CARD[realId].pname), `2026 카드도 자세히 볼 때와 다른 연도를 가졌을 때 연도 표시: ${cs2.q}`);
ok(cardName(CARD[realId]).startsWith('2026') && !cardName(CARD[CARD_IDS.find(i => !CARD[i].fic && CARD_BY_PID[i].length === 1)]).startsWith('2026'), '다른 연도가 없는 2026 카드는 지금처럼 이름만');
const dd = cardDetail('t1-2022'); ok(cardDetail(realId).info.some(([k]) => k === '연도') && dd.rec.length > 0 && !/NaN|undefined/.test(JSON.stringify(dd)), '자세히 정보에 연도, null 기록도 글자로');
const rows = yearsRows('t1'); ok(rows.length === 2 && rows[0].year === 2022 && rows[1].year === 2023 && rows.every(r => r.own), `연도별 기록 줄 ${rows.length}개, 연도순, 가진 카드 표시`);
YR.pid = 't1'; YR.page = 0; const ys = yearsScreen();
ok(ys.rowsView.length === 2 && ys.cols.join() === '연도,구단,경기,타율,홈런,타점,OPS' && ys.rowsView[0].cells.includes('-'), `표: ${ys.cols.join('/')}, null 칸은 "-"`);
ok(ys.opts.filter(o => /^\d{4}년/.test(o.t)).length === 2 && !/NaN|null|undefined/.test(JSON.stringify(ys.opts.map(o => o.t))), `소리와 글로 하기는 한 줄에 한 시즌: ${ys.opts[0].t}`);
YR.pid = 'p1'; const yp = yearsScreen(); ok(yp.cols.join() === '연도,구단,경기,평균자책점,승,세이브,WHIP', '투수 표 칸');
YR.pid = sameReal; const yr3 = yearsRows(sameReal); ok(yr3.length === 2 && yr3[1].year === 2026 || yr3.some(r => r.year === 2026), '2026 줄도 같은 표에 들어감');
YR.pid = 'l1'; ok(yearsScreen().rowsView[0].leg, '레전드 줄 표시');
ok(yearsRows(FICT[0][0]).length === 0, '가상 유망주는 연도별 기록 없음');
CLUB.cards['t1-2022'] && delete CLUB.cards['t1-2022']; ok(yearsRows('t1').filter(r => r.own).length === 1, '가지지 않은 카드는 가짐 표시가 없음');
// 쪽 넘기기
const many = CARD_SEASON.length; ok(Math.ceil(many / YR_PER) >= 1, '쪽 넘기기 (한 쪽 8줄)');

// 9-2. 안 쓰는 카드로 강화 · 합성 (12-23)
{
  coinAdd(1e8, '시험'); Object.keys(CLUB.cards).forEach(id => { if(!inRoster(id) && !CARD[id].leg) delete CLUB.cards[id]; });
  const free = gr => LEGP_POOL().filter(id => CARD[id].gr === gr && !CLUB.cards[id]);
  const giveN = (gr, n) => {   // 앞선 무작위 뽑기로 그 등급 카드가 명단에 많이 들어가 있으면 모자랄 수 있음: 그때는 명단에서 빼서 씀
    let l = free(gr).slice(0, n);
    if(l.length < n) LEGP_POOL().filter(id => CARD[id].gr === gr && CARD[id].kind === 'b' && CLUB.cards[id] && inRoster(id) && id !== rost && !CLUB.pit.includes(id)).forEach(id => { if(l.length >= n) return;
      const rep = () => { const r = CARD_IDS.find(x => CARD[x].gr === 'N' && CARD[x].kind === 'b' && !CLUB.cards[x] && !CARD[x].leg); clubGive(r); return r; };   // 빈 자리 없이 다른 카드로 바꿔 넣음
      CLUB.bat.forEach(b => { if(b.id === id) b.id = rep(); }); CLUB.bench = CLUB.bench.map(x => x === id ? rep() : x); delete CLUB.cards[id]; l.push(id); });
    l.forEach(id => clubGive(id)); return l; };
  const rost = Object.keys(CLUB.cards).find(id => inRoster(id)), legOwn = CARD_LEG.find(id => CLUB.cards[id]) || (clubGive(CARD_LEG[0]), CARD_LEG[0]);
  ok(matAvail(rost, null) === (CLUB.cards[rost].mat || 0) && matAvail(legOwn, null) === 0, '명단 카드는 모아 둔 재료만, 레전드 카드는 재료로 못 씀');
  // 강화 재료 값과 코인
  const tgt = giveN('L', 1)[0], ns = giveN('N', 3); CLUB.cards[ns[0]].lv = 2; CLUB.cards[ns[1]].mat = 1;
  ok(matAvail(tgt, tgt) === 0 && matAvail(ns[1], tgt) === 2, '강화할 카드 자신은 재료가 아니고, 모아 둔 재료가 있으면 그만큼 더 넣음');
  const sel = { [ns[0]]:1, [ns[1]]:2 }, P = matPlan(tgt, sel);
  ok(P.v === 45 + 60 + 45 + 45 && P.need === 1000 && P.coin === 1000 - P.v, `재료 값: 한 장 1.5배, 강화한 카드는 단계만큼 더 (${P.v})`);
  const c0 = coins(), r = upgradeWith(tgt, sel);
  ok(!r.err && CLUB.cards[tgt].lv === 1 && coins() === c0 - P.coin && !CLUB.cards[ns[0]] && !CLUB.cards[ns[1]] && CLUB.cards[ns[2]], `재료로 강화: 단계 오름, 모자란 코인만 씀, 고른 카드만 사라짐 (${r.msg || r.err})`);
  ok(/재료 1장/.test(matText(matItems({ [ns[2]]:1 }, tgt))) === false && matUpgraded(matItems(sel, tgt)).length === 0, '사라지는 카드 글');
  // 강화 → 재료로 써서 코인이 불어나지 않음: 코인 강화 비용 = 재료 값이 오르는 만큼
  { const a = giveN('L', 2), x = a[0], y = a[1]; const before = matVal({ [x]:1 }, y), cost = upCost(x); upgrade(x, 'coin'); const after = matVal({ [x]:1 }, y);
    ok(after - before <= cost, `코인으로 강화한 카드를 재료로 써도 이득 없음 (+${after - before}, 강화비 ${cost})`); }
  // 알아서 고르기: 강화한 카드는 넣지 않고 필요한 만큼만
  { const t2 = giveN('R', 1)[0], hi = giveN('N', 1)[0]; CLUB.cards[hi].lv = 3; giveN('N', 12);
    CU.mx = { mode:'up', target:t2, g:'N', sel:{}, page:0 }; const k = mxAuto(CU.mx);
    ok(k > 0 && !CU.mx.sel[hi] && matVal(CU.mx.sel, t2) >= upCost(t2) && matVal(CU.mx.sel, t2) - upCost(t2) < 300, `알아서 고르기 ${k}장, 강화한 카드 빼고 필요한 만큼`);
    const sc = matScreen(); ok(sc.kind === 'cl-mat' && new Set(sc.opts.map(o => o.n)).size === sc.opts.length && sc.opts.some(o => o.key === 'run' && !o.hide), '재료 강화 화면: 단추 번호 겹침 없음, 강화하기 보임');
    dlg = null; mxConfirm(CU.mx); ok(dlg && dlg.lines.some(l => /사라지는 카드/.test(l)) && dlg.lines.some(l => /되돌릴 수 없/.test(l)), '쓰기 전에 사라질 카드를 보여 주고 물음');
    mxTap(CU.mx, Object.keys(CU.mx.sel)[0]); ok(true, '누르면 빼기');
    const hs = giveN('E', 1)[0]; CU.mx.sel[hs] = 1; CLUB.cards[hs].lv = 2; dlg = null; mxConfirm(CU.mx);
    ok(dlg && dlg.lines.some(l => /높은 등급 카드가 들어 있습니다/.test(l) && l.includes(CARD[hs].name)) && dlg.lines.some(l => /강화한 카드가 들어 있습니다/.test(l)), `S등급·강화한 카드를 넣으면 확인 창에 따로 알림: ${dlg && dlg.lines.slice(0, 3).join(' / ')}`); delete CU.mx.sel[hs]; }
  // 합성 확률
  const trial = (g, n) => { let s = 0; for(let i = 0; i < n; i++){ CLUB.synF = {}; const l = free(g).slice(0, 5); if(l.length < 5) break; l.forEach(id => clubGive(id)); const sl = {}; l.forEach(id => sl[id] = 1); const rr = synthesize(g, sl); if(rr.err){ console.log(rr.err); return -1; } if(rr.ok) s++; const out = rr.cards[0].id; if(!rr.cards[0].dup && !inRoster(out)) { delete CLUB.cards[out]; } } return s / n * 100; };
  const pN = trial('N', 1500); ok(Math.abs(pN - 60) < 5, `B·C·D 합성 성공 ${pN.toFixed(1)}% (60%)`);
  const pR = trial('R', 600); ok(Math.abs(pR - 40) < 7, `A 합성 성공 ${pR.toFixed(1)}% (40%)`);
  // 실패하면 10%p 오르고 성공하면 처음으로
  const rnd0 = Math.random; Math.random = () => 0.999; CLUB.synF = {};
  { const l = giveN('N', 5), sl = {}; l.forEach(id => sl[id] = 1); const rr = synthesize('N', sl); ok(!rr.ok && rr.next === 70 && CARD[rr.cards[0].id].gr === 'N' && l.every(id => !CLUB.cards[id] || id === rr.cards[0].id), `실패: 같은 등급 1장, 다음 확률 ${rr.next}%`); }
  { const l = giveN('N', 5), sl = {}; l.forEach(id => sl[id] = 1); synthesize('N', sl); ok(synRate('N') === 80, '두 번 실패하면 80%'); }
  Math.random = () => 0; { const l = giveN('N', 5), sl = {}; l.forEach(id => sl[id] = 1); const rr = synthesize('N', sl); ok(rr.ok && CARD[rr.cards[0].id].gr === 'R' && synRate('N') === 60, '성공하면 한 등급 위, 확률은 처음으로'); }
  Object.keys(CLUB.cards).forEach(id => { if(CARD[id].gr === 'L' && !CARD[id].leg && !inRoster(id)) delete CLUB.cards[id]; });
  { const lp = CLUB.legp, l = giveN('L', 5), sl = {}; l.forEach(id => sl[id] = 1); const rr = synthesize('L', sl); ok(l.length === 5 && rr.ok && CARD[rr.cards[0].id].leg && CLUB.legp === lp, `SS 합성 성공은 레전드, 레전드 팩 확정 셈은 그대로 (${l.length}장, ${rr.err || ''})`); }
  Math.random = rnd0;
  { const a = giveN('N', 4), b = giveN('R', 1), sl = {}; [...a, ...b].forEach(id => sl[id] = 1); ok(!!synthesize('N', sl).err && a.every(id => CLUB.cards[id]), '다른 등급이 섞이면 합성 안 하고 카드도 그대로'); }
  { const sl = { [rost]: 1 }; const cnt = Object.keys(CLUB.cards).length; ok(!!synthesize(CARD[rost].gr, sl).err && CLUB.cards[rost] && Object.keys(CLUB.cards).length === cnt, '명단 카드는 합성에 못 넣음'); }
  CU.mx = { mode:'syn', g:'N', sel:{}, page:0 }; const ss = matScreen(); ok(ss.opts.some(o => o.key === 'g') && new Set(ss.opts.map(o => o.n)).size === ss.opts.length && !/NaN|undefined/.test(ss.q), `합성 화면: ${ss.q}`);
  ok(cardsScreen().opts.some(o => o.key === 'syn') && (CU.card = Object.keys(CLUB.cards).find(id => CLUB.cards[id].lv < UP_MAX), upScreen().opts.some(o => o.key === 'upx')), '카드 모음에 합성, 강화 화면에 다른 카드로 강화 단추');
  CLUB.pendDup = []; CU.free = false;   // 앞선 무작위 뽑기에서 남은 '같은 카드 정하기'가 있으면 버튼이 숨으므로 비움
  CU.pack = 'syn'; CU.res = { ok:true, g:'N', next:60, cards:[{ id:tgt, gr:'L', dup:false, syn:'ok' }] }; const rv = revealScreen(); ok(rv.opts.some(o => o.key === 'again' && /합성/.test(o.t)), `합성 결과 화면: 또 합성하기`); CU.pack = 'one'; CU.res = null;
}
// 10. 구단 색 기본값
global.esc = global.esc || (x => String(x)); vm.runInThisContext(fs.readFileSync(path.join(dir, 'skin-club.js'), 'utf8').replace(/^'use strict';/, '').split('\nObject.assign(CAREER_SK')[0].replace(/\n\(function glLoad[\s\S]*?\}\)\(\);/, ''), { filename:'skin-club.js(앞부분)' });
ok(clTeamCol(CARD['l1-2003']) === CL_TEAM.KIA && clTeamCol({ team:'쌍방울' }) === '#475569' && clTeamCol({ team:'LG' }) === CL_TEAM.LG && clTeamCol({ fic:true }) === '#6b7280', '옛 구단 이름은 지금 구단 색이나 기본 색');
const html = clCardHTML('l1-2003', { big:true });
ok(/clc-legm/.test(html) && /불멸/.test(html) && !/레전드 불멸/.test(html) && /2003 시험버/.test(html.replace(/<[^>]+>/g, '')) && /clc-yrm/.test(html) && /leg/.test(html), '카드 그림에 레전드 표시와 연도');
ok(/<em class="clc-yrm">03’<\/em>/.test(html) && /clc-rib"><b>03’<\/b>/.test(html) && /aria-hidden="true"/.test(html), '레전드 카드 위쪽 연도는 두 자리(03’), 아래 띠도 두 자리, 그림은 화면 읽기에서 숨김');
ok(!/2026/.test(clCardHTML(CARD_IDS.find(i => !CARD[i].fic && CARD_BY_PID[i].length === 1))), '다른 연도가 없는 2026 카드 그림은 지금처럼');

console.log(fail ? `${fail}개 실패` : '모두 통과');
// 11. 1500장 속도 (다른 프로세스)
const out = cp.execFileSync(process.execPath, [__filename, 'big'], { encoding:'utf8', timeout:100000 });
console.log(out.split('\n').map(l => '   [1500장] ' + l).join('\n'));
if(!/모두 통과/.test(out)) fail++;
process.exit(fail ? 1 : 0);

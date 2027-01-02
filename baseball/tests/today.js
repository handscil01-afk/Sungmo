// 오늘의 승부 시험: 상황 63개를 컴퓨터가 양쪽을 골라 끝까지 돌려 시작 상태·문장·점수 계산·저장을 확인하고, 같은 날은 같은 결과가 나오는지, 연속 기록·링크·순위·모임 대회 계산을 확인함.
// 사용법: node baseball/tests/today.js [상황마다 판 수(기본 40)] [--table]
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['data.js', 'engine.js', 'playsim.js', 'ai.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
vm.runInThisContext(`var G = null, FAKE = {}, COINS = 0, SET = { name:'' }, UI = {}, GS = {}; var ls = { get:(k, d) => FAKE[k] === undefined ? d : JSON.parse(FAKE[k]), set:(k, v) => { FAKE[k] = JSON.stringify(v); }, del:k => { delete FAKE[k]; } };
  function coinAdd(d){ COINS += d; return COINS; } const coins = () => COINS; const esc = s => s; var location = { origin:'https://x', pathname:'/b/' }; const VIEW = { gfx:true, a11y:false };`);
['scene.js', 'today-data.js', 'today.js', 'party.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const run = c => vm.runInThisContext(c), N = +process.argv.slice(2).find(a => /^\d+$/.test(a)) || 40, table = process.argv.includes('--table'), err = [];
const ok = (c, m) => { if(!c) err.push(m); };
run(`function tdPlay(def, diff, seed, td, rt){
  G = tdBuild(def, diff, seed, td); let guard = 0; const first = flush(G), S = G.scene, sc = G.teams.map(runsOf);
  const chk = w => { const on = G.bases.filter(x => x != null); if(new Set(on).size !== on.length) throw new Error(w + ' 같은 주자');
    if(w === '시작' && on.includes(batTeam(G).bi)) throw new Error('타자가 이미 베이스에');
    G.log.forEach(l => { if(/undefined|NaN|null|\\{h/.test(l.s)) throw new Error(w + ' 문장: ' + l.s); }); if(G.outs > 3) throw new Error('아웃 ' + G.outs); };
  chk('시작'); const s = def.s;
  if(sc[1] !== s.sc[0] || sc[0] !== s.sc[1] || G.inning !== s.inn || G.outs !== s.outs || G.top !== (s.role !== 'bat')) throw new Error('시작 상황 다름 ' + [sc, G.inning, G.outs, G.top]);
  if(s.b.some((x, i) => !!x !== (G.bases[i] != null))) throw new Error('주자 다름');
  if(s.cnt && (G.balls !== s.cnt[0] || G.strikes !== s.cnt[1])) throw new Error('카운트 다름');
  while(!G.over){ if(++guard > 2000) throw new Error('끝나지 않음');
    let r = G.review ? resolveReview(G, aiChallenge(G)) : G.pendingThrow ? resolveThrow(G, null) : playStep(G, aiDefChoice(G), aiOffChoice(G)); tdJudge(r); chk('진행');
    if(rt && guard === 2 && !G.over) G = JSON.parse(JSON.stringify(G)); }
  const R = G.scene.td.res; if(!R || !(R.v >= 0 && R.v <= 100)) throw new Error('점수 이상 ' + JSON.stringify(R));
  const sum = Math.max(0, Math.min(100, R.parts.reduce((a, p) => a + p[1], 0))); if(sum !== R.v) throw new Error('점수 합 다름');
  return { v:R.v, steps:guard, log:G.log.map(l => l.s).join('|'), parts:R.parts };
}`);
const play = run('tdPlay'), rows = [], names = new Set();
const free = { m:'free', d:'20270102', k:0, title:'시험', short:'연습' };
for(let dow = 0; dow < 7; dow++) for(let ty = 0; ty < 3; ty++){
  const L = run(`TD_THEME[${dow}][TD_TYPES[${ty}].k]`); ok(L.length === 3, `${dow}/${ty} 상황 수 ${L.length}`);
  L.forEach((R, v) => {
    ok(!names.has(R[0]), '이름 겹침 ' + R[0]); names.add(R[0]); ok(R[0].length <= 12, '이름이 김 ' + R[0]); ok(R[1].length <= 100, `이야기가 김 ${R[0]} ${R[1].length}`);
    if(ty === 0) ok(R[2] <= 8, '공격은 8회까지 ' + R[0]);
    let a = 0, st = 0, z = 0, hi = 0;
    for(let i = 0; i < N; i++){ try{ const def = run('tdDef')(dow, ty, v, 's' + i), r = play(def, 1, run('tdHash')(`${dow}${ty}${v}${i}`), { ...free, k:ty }, i % 2); a += r.v; st += r.steps; if(!r.v) z++; if(r.v >= 100) hi++; }catch(e){ err.push(`${R[0]}: ${e.message}`); break; } }
    rows.push([dow, ty, v, R[0], Math.round(a / N), Math.round(st / N), Math.round(z / N * 100), Math.round(hi / N * 100)]);
  });
}
if(table) rows.forEach(r => console.log(`${'일월화수목금토'[r[0]]} ${['공격', '타석', '수비'][r[1]]} ${r[2]} ${r[3].padEnd(14, '　')} 평균 ${r[4]} · 고르기 ${r[5]}번 · 0점 ${r[6]}% · 100점 ${r[7]}%`));
[0, 1, 2].forEach(ty => { const x = rows.filter(r => r[1] === ty); console.log(`${['공격', '한 타석', '수비'][ty]}: 평균 ${Math.round(x.reduce((a, r) => a + r[4], 0) / x.length)}점 (${Math.min(...x.map(r => r[4]))}~${Math.max(...x.map(r => r[4]))}), 고르기 ${Math.round(x.reduce((a, r) => a + r[5], 0) / x.length)}번`); });
if(N >= 200) rows.forEach(r => { const [lo, hi] = [[30, 65], [22, 55], [35, 70]][r[1]]; ok(r[4] >= lo && r[4] <= hi, `균형: ${r[3]} 평균 ${r[4]}`); });

// 날짜: 같은 날은 같은 승부·같은 주사위, 다음 날은 다름. 요일마다 주제, 3주 돌기
const T = run('tdDayDef'), sd = run('tdSeed');
['20270102', '20270103', '20270228', '20271231'].forEach(d => [0, 1, 2].forEach(k => { const a = T(d, k), b = T(d, k); ok(JSON.stringify(a) === JSON.stringify(b), '같은 날 다른 승부');
  const p = play(a, 1, sd(d, k), { ...free, k }), q = play(b, 1, sd(d, k), { ...free, k }, true); ok(p.log === q.log && p.v === q.v, `같은 날 같은 선택인데 결과가 다름 ${d} ${k}`); }));
ok(run(`tdAdd('20270228', 1)`) === '20270301' && run(`tdAdd('20271231', 1)`) === '20280101' && run(`tdAdd('20280228', 1)`) === '20280229', '날짜 더하기');
ok(run(`tdDow('20270102')`) === 6 && run(`tdDow('20270103')`) === 0, '요일');
ok(run(`tdWeek('20270103') + 1 === tdWeek('20270104')`), '주는 월요일에 바뀜');
{ const s = new Set(); for(let i = 0; i < 21; i++) s.add(T(run(`tdAdd('20270104', ${i})`), 0).id); ok(s.size === 21, '3주 동안 서로 다른 공격 상황 ' + s.size); }

// 기록: 첫 점수만, 셋을 마치면 코인, 연속과 7일 선물
const rec = (d, k, v) => { run(`G = { scene:{ td:{ d:'${d}', k:${k} } } }`); return run('tdRecord')(run('G'), v); };
rec('20270102', 0, 40); rec('20270102', 0, 90); ok(run(`tdLoad().days['20270102'][0]`) === 40, '두 번째 점수는 기록하지 않음'); ok(run('COINS') === 0, '하나만 하고 코인을 받음');
rec('20270102', 1, 50); rec('20270102', 2, 60); ok(run('COINS') === 175, '코인 ' + run('COINS')); ok(run(`tdStreak(tdLoad(), '20270102')`) === 1, '연속 1');
for(let i = 1; i < 7; i++) [0, 1, 2].forEach(k => rec(run(`tdAdd('20270102', ${i})`), k, 0)); ok(run('COINS') === 175 + 600 + 500, '7일 선물 ' + run('COINS'));
ok(run(`tdStreak(tdLoad(), '20270109')`) === 7 && run(`tdStreak(tdLoad(), '20270110')`) === 0, '하루 빠지면 끊김');

// 링크
run(`BB_TODAY = '2027-01-02'; SET.name = '정 팀장';`);
const url = run(`tdUrl('20270102', [40, 50, 60], tdCleanName(SET.name))`), P = run('tdParse'); ok(/^https:\/\/x\/b\/\?td=20270102-40-50-60&n=%/.test(url), url);
const x = P(run(`tdShareText('20270102', [40, 50, 60])`) + '\n' + url); ok(x && x.n === '정 팀장' && x.s.join() === '40,50,60', '링크 읽기 ' + JSON.stringify(x));
ok(!P('안녕') && !P('?td=20270102-400-5-6') && !P('?td=20271345-1-2-3'), '잘못된 링크'); ok(!/[<>&"']/.test(P('?td=20270102-1-2-3&n=%3Cimg%20src%3Dx%3E').n), '이름 거르기');
ok(/내가 보낸/.test(run('tdReceive')(x)), '내 결과'); run('tdReceive')({ d:'20270102', s:[90, 90, 90], n:'가' }); run('tdReceive')({ d:'20270102', s:[10, 10, 10], n:'나' }); run('tdReceive')({ d:'20270102', s:[100, 90, 90], n:'가' });
const B = run(`tdBoard(tdLoad(), '20270102')`); ok(B.length === 3 && B[0].n === '가' && B[0].v === 280 && B[1].me && B[2].r === 3, '순위 ' + JSON.stringify(B));
ok(/순위에는 넣지/.test(run('tdReceive')({ d:'20270101', s:[1, 1, 1], n:'다' })), '지난 날 링크');

// 모임 대회
if(fs.existsSync(path.join(dir, 'party.js'))) require('./today-party.js')({ run, ok, play });
if(err.length){ console.log('오류 ' + err.length + '개:\n' + err.slice(0, 30).join('\n')); process.exit(1); }
console.log(`오늘의 승부 시험 통과: 상황 ${rows.length}개 × ${N}판`);

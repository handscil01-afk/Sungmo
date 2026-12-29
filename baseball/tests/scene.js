// 상황 도전 40개 시험: 모든 도전을 난이도 세 가지로 여러 번 끝까지 돌려 (컴퓨터가 양쪽을 고름)
// 시작 상태가 어긋나지 않는지(주자·점수·이닝 기록·NaN), 끝나면 목표가 정해져 있는지, 저장(JSON)·이어하기가 되는지, 코인·별·열림 규칙을 확인하고 성공률 표를 냄.
// 사용법: node baseball/tests/scene.js [도전당 판 수(기본 40)] [--table] [--only a1,b3]
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['data.js', 'engine.js', 'playsim.js', 'ai.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
// 화면 쪽은 가짜 (저장·코인만 시험)
vm.runInThisContext(`var G = null, FAKE = {}, COINS = { n:0, log:[] }; var ls = { get:(k, d) => FAKE[k] === undefined ? d : JSON.parse(FAKE[k]), set:(k, v) => { FAKE[k] = JSON.stringify(v); }, del:k => { delete FAKE[k]; } };
  function coinAdd(d, why){ COINS.n += d; COINS.log.push([d, why]); return COINS.n; } const coins = () => COINS.n;`);
vm.runInThisContext(fs.readFileSync(path.join(dir, 'scene.js'), 'utf8'), { filename: 'scene.js' });
const N = +process.argv.slice(2).find(a => /^\d+$/.test(a)) || 40;
const only = (process.argv.find(a => a === '--only') ? process.argv[process.argv.indexOf('--only') + 1] : '').split(',').filter(Boolean);
const err = [];
const run = code => vm.runInThisContext(code);

// 한 판을 끝까지: 경기 상태 확인 (sim.js와 같은 규칙) + 시작 점수 대비 득점 사건 일치
run(`
function scPlay(def, diff, seed, roundtrip){
  G = sceneBuild(def, diff, seed);
  const first = flush(G);
  const R0 = [runsOf(G.teams[0]), runsOf(G.teams[1])], S = G.scene;
  let guard = 0, evRuns = 0, evHalves = 0, steps = 0;
  const check = where => {
    const on = G.bases.filter(x => x != null);
    if(new Set(on).size !== on.length) throw new Error(where + ' 같은 주자가 두 베이스에: ' + JSON.stringify(G.bases));
    if(on.some(i => !(i >= 0 && i < 9))) throw new Error(where + ' 주자 번호 이상: ' + JSON.stringify(G.bases));
    if(!G.over && on.includes(batTeam(G).bi) && G.balls + G.strikes === 0 && G.pitchNo === 0) throw new Error(where + ' 타자가 이미 베이스에 있음');
    if(G.outs > 3 || G.balls > 3 || G.strikes > 2){ if(!G.over) throw new Error(where + ' 카운트 이상 ' + [G.outs, G.balls, G.strikes]); }
    G.teams.forEach((T, ti) => { if(!(T.bi >= 0 && T.bi < 9)) throw new Error(where + ' 타순 이상'); if(T.pi < 0 || T.pi >= T.pit.length) throw new Error(where + ' 투수 번호 이상');
      T.R.forEach(x => { if(!(x >= 0)) throw new Error(where + ' 이닝 점수 이상 ' + JSON.stringify(T.R)); }); if([T.H, T.BB, T.E].some(x => !(x >= 0))) throw new Error(where + ' 안타·볼넷·실책 이상'); });
    G.log.forEach(l => { if(/undefined|NaN|null/.test(l.s)) throw new Error(where + ' 문장 이상: ' + l.s); });
    const P = curPitcher(G); if(!P.used) throw new Error(where + ' 마운드 투수가 used가 아님');
  };
  first.lines.forEach(l => { if(/undefined|NaN|null/.test(l.s)) throw new Error('시작 문장 이상: ' + l.s); });
  check('시작');
  // 이닝별 점수 합 = 점수
  G.teams.forEach((T, i) => { if(T.R.reduce((a, b) => a + (b || 0), 0) !== R0[i]) throw new Error('이닝별 점수 합이 시작 점수와 다름 ' + JSON.stringify(T.R) + ' ' + R0[i]); });
  const rtAt = roundtrip ? 1 + Math.floor(Math.random() * 6) : -1;
  while(!G.over){
    if(++guard > 3000) throw new Error('끝나지 않는 도전 ' + def.id);
    let res = G.review ? resolveReview(G, aiChallenge(G)) : G.pendingThrow ? resolveThrow(G, null) : playStep(G, aiDefChoice(G), aiOffChoice(G));
    res = sceneJudge(res);
    (res.events || []).forEach(e => { if(e.k === 'score') evRuns += e.n; if(e.k === 'inning') evHalves++; });
    check('진행 ' + (++steps));
    if(steps === rtAt && !G.over){ G = JSON.parse(JSON.stringify(G)); check('저장 뒤'); }   // 도중 저장·이어하기
  }
  const res = G.scene.res;
  if(!res) throw new Error('끝났는데 결과가 없음 ' + def.id);
  if(typeof res.ok !== 'boolean' || !(res.mask >= 0 && res.mask < 8)) throw new Error('결과 이상 ' + JSON.stringify(res));
  if(!res.ok && res.mask) throw new Error('실패인데 별이 있음');
  if(G.winner !== (runsOf(G.teams[0]) > runsOf(G.teams[1]) ? 0 : runsOf(G.teams[1]) > runsOf(G.teams[0]) ? 1 : -1)) throw new Error('승자 이상');
  const tot = G.teams.map(runsOf), evTot = evRuns + R0[0] + R0[1];
  if(evTot !== tot[0] + tot[1]) throw new Error('득점 사건 합이 점수와 다름 ' + evTot + ' ' + (tot[0] + tot[1]) + ' ' + def.id);
  G.teams.forEach((T, i) => { const rs = T.R.reduce((a, b) => a + (b || 0), 0); if(rs !== tot[i]) throw new Error('이닝별 점수 합 ' + rs + ' ≠ 점수 ' + tot[i]); });
  if(G.coinDone !== true) throw new Error('coinDone이 꺼짐 (혼자 하기 코인에 섞임)');
  if(G.league || G.career || G.club || G.allstar || G.focus) throw new Error('다른 기록 표시가 붙음');
  return { ok: res.ok, mask: res.mask, steps, G };
}
`);
const play = (def, diff, seed, rt) => run('scPlay')(def, diff, seed, rt);
const defs = run('SC_DEFS').filter(d => !only.length || only.includes(d.id));
if(!only.length && defs.length !== 40) err.push(`도전이 ${defs.length}개 (40개여야 함)`);
// 정의 확인
const chCount = [0, 0, 0, 0];
defs.forEach(d => {
  chCount[d.ch]++;
  if(!d.n || !d.st || !d.g || !d.r || !d.opp || !d.ex || d.ex.length !== 2 || !d.ex.every(k => run('SC_EX')[k])) err.push(`${d.id}: 정의 모자람`);
  if(d.st.split(/(?<=[.!?])\s+/).length < 2 || d.st.split(/(?<=[.!?])\s+/).length > 3) err.push(`${d.id}: 사연이 2~3문장이 아님`);
  if(/[\u{1F300}-\u{1FAFF}]/u.test(d.st + d.n + d.g)) err.push(`${d.id}: 이모지`);
  if(d.s.sc.some(x => x < 0) || d.s.b.length !== 3) err.push(`${d.id}: 시작 상황 이상`);
  const c = run(`scCoinOf(scDef('${d.id}'), 1)`); if(c < 80 || c > 400) err.push(`${d.id}: 코인 ${c}이 80~400 밖`);
});
if(!only.length && chCount.some(x => x !== 10)) err.push('장마다 10개가 아님: ' + chCount);
// 실존 선수·팀을 떠올리는 말이 없는지 (가상 팀 key만 씀)
const realWords = /삼성|두산|롯데|기아|KIA|LG|한화|키움|SSG|NC|KT|류현진|이정후|김하성|오타니/;
defs.forEach(d => { if(realWords.test(d.st + d.n + d.g + d.hero)) err.push(`${d.id}: 실제 팀·선수 이름 같은 말`); });

// 여러 번 끝까지
const table = [];
const t0 = Date.now();
defs.forEach(d => {
  const row = { id:d.id, n:d.n, rate:[0, 0, 0], ex:[0, 0], len:0, steps:0 };
  for(let diff = 0; diff < 3; diff++){
    let w = 0;
    for(let i = 0; i < N; i++){
      try{
        const r = play(d, diff, 7000 + i * 31 + diff * 3 + d.ch * 1000, i % 4 === 0);
        if(r.ok){ w++; if(diff === 1){ row.ex[0] += r.mask & 2 ? 1 : 0; row.ex[1] += r.mask & 4 ? 1 : 0; } }
        if(diff === 1) row.steps += r.steps;
      }catch(e){ err.push(`${d.id} 난이도${diff} 판${i}: ${e.message}`); break; }
    }
    row.rate[diff] = Math.round(w / N * 100);
  }
  row.steps = Math.round(row.steps / N);
  table.push(row);
});
const lines = table.map(r => `${r.id.padEnd(4)} ${r.n.padEnd(14, '　')} 쉬움 ${String(r.rate[0]).padStart(3)}% 보통 ${String(r.rate[1]).padStart(3)}% 어려움 ${String(r.rate[2]).padStart(3)}%  (보통에서 별2 ${Math.round(r.ex[0] / N * 100)}% 별3 ${Math.round(r.ex[1] / N * 100)}%, 한 판 ${r.steps}걸음)`);
if(process.argv.includes('--table') || only.length) console.log(lines.join('\n'));
// 성공률 범위: 보통 20~65%를 목표로 하고, 100판이라 흔들리므로 12% 아래만 막음, 쉬움 ≥ 보통 ≥ 어려움 (표본 오차 허용)
if(!only.length || process.argv.includes('--rates')) table.forEach(r => {
  if(r.rate[1] < 12 || r.rate[1] > 65) err.push(`${r.id}: 보통 성공률 ${r.rate[1]}%가 12~65% 밖`);
  if(r.rate[0] + 20 < r.rate[1] || r.rate[1] + 20 < r.rate[2]) err.push(`${r.id}: 난이도 순서가 이상함 ${r.rate}`);
});

// 저장·별·코인·열림 규칙
run(`FAKE = {}; COINS = { n:0, log:[] };`);
const rec = (id, diff, ok, mask) => run(`sceneRecord(scDef('${id}'), ${diff}, ${ok}, ${mask})`);
let r = rec('a1', 1, false, 0); if(r.coin) err.push('실패했는데 코인');
r = rec('a1', 1, true, 1); const c1 = run(`scCoinOf(scDef('a1'), 1)`); if(r.coin !== c1 || !r.first) err.push(`처음 깰 때 코인 ${r.coin} ≠ ${c1}`);
r = rec('a1', 1, true, 7); if(r.coin) err.push('다시 깼는데 코인');
if(run(`scStars(scRec(scSave(), 'a1').s)`) !== 3) err.push('별 합치기 이상');
r = rec('a1', 2, true, 1); const c2 = run(`scCoinOf(scDef('a1'), 2)`); if(r.coin !== c2 - c1) err.push(`높은 난이도 차액 코인 ${r.coin} ≠ ${c2 - c1}`);
r = rec('a1', 0, true, 1); if(r.coin) err.push('낮은 난이도로 다시 깼는데 코인');
if(!run(`scOpen(scSave(), scDef('a3'))`) || run(`scOpen(scSave(), scDef('a5'))`) !== true && false) err.push('열림 규칙 이상');
// 한 장에서 안 깬 도전 3개까지 열림: a1을 깼으니 a2, a3, a4 열림 (a5는 잠김)
['a2', 'a3', 'a4'].forEach(id => { if(!run(`scOpen(scSave(), scDef('${id}'))`)) err.push(id + ' 열려야 함'); });
if(run(`scOpen(scSave(), scDef('a5'))`)) err.push('a5는 잠겨야 함');
if(!run(`scOpen(scSave(), scDef('b1'))`) || !run(`scOpen(scSave(), scDef('d1'))`)) err.push('다른 장 첫 도전은 열려 있어야 함');
// 장을 다 깨면 큰 보상 한 번
let bigs = 0; run(`scChOf(0)`).forEach(d => { const x = rec(d.id, 1, true, 1); bigs += x.big ? 1 : 0; });
if(bigs !== 1) err.push('장 완료 보상이 ' + bigs + '번 나옴');
if(rec('a2', 1, true, 1).big) err.push('장 완료 보상이 또 나옴');
if(!/깸|도전/.test(run('sceneSub()'))) err.push('sceneSub 이상');
// 옛 저장(칸 없음)
run(`FAKE = {}; FAKE.bb_scene = JSON.stringify({ v:1, c:{} })`); if(!run('sceneSub()')) err.push('빈 저장 오류');
run(`FAKE = { bb_scene:'{"x":1}' }`); if(!run('sceneSub()')) err.push('옛 저장 오류');

console.log(`상황 도전 ${defs.length}개 × 난이도 3 × ${N}판 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
if(err.length){ console.log('오류:\n' + [...new Set(err)].slice(0, 40).join('\n')); process.exit(1); }
console.log('상황 도전 시험 통과');

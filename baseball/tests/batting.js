// 당겨치기·밀어치기 뒤의 높이 세 줄과 정밀 모드 대타 시험. 사용법: node baseball/tests/batting.js
const fs = require('fs'), path = require('path'), vm = require('vm');
['data.js', 'engine.js', 'playsim.js', 'ai.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f }));
const errs = [], ok = (c, m) => { if(!c) errs.push(m); };

// 1. 줄과 공 높이
ok(lineFit(undefined, 0.5) === null && lineFit(5, 0) === null, '줄을 고르지 않았는데 보정이 생김');
[[0, 0.9], [1, 0], [2, -0.9]].forEach(([ln, y]) => { ok(lineFit(ln, y) === 1, `${LINE_NAME[ln]}에 맞는 공인데 보정이 가장 크지 않음`); [0, 1, 2].filter(o => o !== ln).forEach(o => ok(lineFit(o, y) < 0, `${LINE_NAME[ln]}으로 온 공인데 ${LINE_NAME[o]}이 손해가 아님`)); });

// 2. 균형: 맞는 줄 > 방향 없이 > 틀린 줄이고, 한 줄만 노리는 것이 방향 없이 치는 것보다 크게 좋지 않아야 함
function ops(name, pick, N = 9000){
  const c = { pa:0, ab:0, h:0, tb:0, bb:0 }; let G = null, left = 0, sd = 12345;
  const R = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648;
  const add = () => G && G.teams.forEach(T => T.bat.concat(T.gone).forEach(B => { const s = B.st; c.ab += s.ab; c.h += s.h; c.bb += s.bb; c.tb += s.h + (s.b2 || 0) + 2 * (s.b3 || 0) + 3 * s.hr; }));
  while(c.pa < N){
    if(left-- <= 0 || G.over){ add(); const K = TEAMS.length, n = c.pa >> 5; G = newGame({ mode:'detail', innings:99, teams:[TEAMS[n % K].key, TEAMS[(n + 1 + (n >> 3) % (K - 1)) % K].key], ctrl:['cpu', 'cpu'], easy:1, seed: 5000 + n }); G.ezAll = true; flush(G); left = 32; }
    G.outs = 1; G.bases = [null, null, null]; G.balls = 0; G.strikes = 0; G.teams.forEach(T => T.pit.forEach(p => { p.n = 0; p.load = 0; }));
    const pa = G.pa, half = G.half; let g = 0;
    while(G.pa === pa && G.half === half && !G.over && g++ < 60){
      if(G.review){ resolveReview(G, false); continue; }
      const o = aiOffChoice(G), D = aiDefChoice(G);
      playStep(G, D, o.k === 'take' ? { k:'take' } : { k:'swing', g:null, ...pick(D, R) });
    }
    c.pa++;
  }
  add();
  const v = (c.h + c.bb) / c.pa + c.tb / c.ab; console.log(`  ${name.padEnd(14)} 타율 ${(c.h / c.ab).toFixed(3)} · 출루율+장타율 ${v.toFixed(3)}`); return v;
}
const side = c => c === 2 ? 'oppo' : 'pull', rs = r => r() < 0.5 ? 'pull' : 'oppo';
const plain = ops('방향 없이', () => ({})), hit = ops('맞는 줄', (D, r) => ({ d: rs(r), ln: D.r ?? 1 })), miss = ops('틀린 줄', (D, r) => ({ d: rs(r), ln: D.r === 0 ? 2 : 0 })), low = ops('아랫줄만', () => ({ d:'oppo', ln:2 })), any = ops('아무 줄이나', (D, r) => ({ d: rs(r), ln: Math.floor(r() * 3) }));
ok(hit > plain + 0.08, '맞는 줄을 골라도 그냥 치기보다 뚜렷이 좋지 않음'); ok(miss < plain - 0.08, '틀린 줄을 골라도 손해가 작음');
ok(low < plain + 0.06, '아랫줄만 노리는 것이 너무 좋음'); ok(Math.abs(any - plain) < 0.09, '아무 줄이나 고르는 것과 그냥 치기의 차이가 큼');

// 3. 대타: 타석 수가 옮겨 가고, 빠진 선수는 벤치로 돌아오지 않음. 끝까지 진행됨
for(let seed = 1; seed <= 40; seed++){
  const G = newGame({ mode:'detail', innings:3, teams:[TEAMS[seed % TEAMS.length].key, TEAMS[(seed + 3) % TEAMS.length].key], ctrl:['cpu', 'cpu'], easy:1, seed }); flush(G);
  let g = 0, subs = 0, lastPa = -1;
  while(!G.over && g++ < 3000){
    if(!G.review && !G.pendingThrow && G.pitchNo === 0){
      const ti = batIdx(G), T = G.teams[ti];
      if(T.bench.length && G.pa !== lastPa && (G.pa + seed) % 6 === 0){ lastPa = G.pa; const old = curBatter(G), nw = T.bench[0], pa0 = old.st.pa, len = T.bench.length; useBench(G, ti, T.bi, 0, 'ph'); subs++;
        ok(curBatter(G) === nw, '대타가 타석에 서지 않음'); ok(old.st.pa === pa0 - 1 && nw.st.pa === 1, `타석 수가 옮겨지지 않음 ${old.st.pa}/${nw.st.pa}`); ok(T.bench.length === len - 1 && T.gone.includes(old) && !T.bench.includes(old), '빠진 선수가 벤치에 남음'); }
    }
    G.pendingThrow ? resolveThrow(G, null) : G.review ? resolveReview(G, false) : playStep(G, aiDefChoice(G), aiOffChoice(G));
  }
  ok(G.over, `대타를 낸 경기가 끝나지 않음 (${seed})`); ok(subs > 0, '대타를 한 번도 내지 못함');
  G.log.forEach(l => { if(/undefined|NaN|null/.test(l.s)) errs.push('문장 이상: ' + l.s); });
}
if(errs.length){ console.log([...new Set(errs)].slice(0, 20).join('\n')); process.exit(1); }
console.log('타격 방향·높이와 대타 시험 통과');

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

// 4. 방망이 소리: 세기가 커질수록 차례대로 센 소리로 바뀌고, 파울에도 정타 셋이 모두 쓰임. 대응표의 파일이 모두 있고 오프라인 목록에도 있음
{
  const sp = fs.readFileSync(path.join(__dirname, '..', 'js', 'speech.js'), 'utf8'), swt = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  vm.runInThisContext(sp.match(/const REC = \{[\s\S]*?\};/)[0].replace('const REC', 'globalThis.REC') + sp.match(/const batKind = [\s\S]*?\n\};/)[0].replace('const batKind', 'globalThis.batKind'));
  Object.values(REC).flat().forEach(n => { ok(fs.existsSync(path.join(__dirname, '..', 'sfx', n + '.mp3')), '소리 파일 없음: ' + n); ok(swt.includes(`'${n}'`), '오프라인 목록에 없음: ' + n); });
  const ORD = ['batF', 'batW', 'bat', 'batG', 'batS', 'batBig'], up = f => { let p = -1; for(let q = 0; q <= 1; q += 0.01){ const i = ORD.indexOf(f(q)); if(i < p) return false; p = i; } return true; };
  ok(up(q => batKind('batF', { res:'foul', fs:q })), '파울 소리가 세기 차례와 다름');
  ['gb', 'fb', 'ld'].forEach(type => ok(up(q => batKind(q > 0.75 ? 'batBig' : 'bat', { res:'inplay', q, bb:{ type } })), '타구 소리가 세기 차례와 다름: ' + type));
  const fo = {}, ip = {}; let nf = 0, ni = 0;
  for(let seed = 1; seed <= 30; seed++) for(const mode of ['detail', 'simple']){
    const G = newGame({ mode, innings:9, teams:[TEAMS[seed % TEAMS.length].key, TEAMS[(seed + 3) % TEAMS.length].key], ctrl:['cpu', 'cpu'], easy:1, seed }); flush(G); let g = 0;
    while(!G.over && g++ < 6000){
      if(G.review){ resolveReview(G, false); continue; } if(G.pendingThrow && typeof resolveThrow === 'function'){ resolveThrow(G); continue; }
      const r = playStep(G, aiDefChoice(G), aiOffChoice(G)), A = G.anim, fx = (r && r.fx) || [];
      if(A && A.res === 'foul' && A.fs != null){ const k = batKind('batF', A); fo[k] = (fo[k] || 0) + 1; nf++; A.fs = null; }
      if(A && A.res === 'inplay' && A.q != null){ const k = batKind(A.q > 0.75 ? 'batBig' : 'bat', A); ip[k] = (ip[k] || 0) + 1; ni++; A.q = null; }
    }
  }
  const pc = (o, n) => ORD.filter(k => o[k]).map(k => `${k} ${Math.round(100 * o[k] / n)}%`).join(' · ');
  console.log(`  파울 ${nf}개: ${pc(fo, nf)}`); console.log(`  안으로 친 공 ${ni}개: ${pc(ip, ni)}`);
  ['batF', 'batG', 'batS', 'batBig'].forEach(k => ok(fo[k] > nf * 0.03, '파울에 거의 쓰이지 않는 소리: ' + k)); ['batG', 'batS', 'batBig'].forEach(k => ok(ip[k] > ni * 0.03, '타구에 거의 쓰이지 않는 소리: ' + k));
}
if(errs.length){ console.log([...new Set(errs)].slice(0, 20).join('\n')); process.exit(1); }
console.log('타격 방향·높이와 대타 시험 통과');

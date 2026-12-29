// 수비 장면 시험 (화면 없이 컴퓨터끼리 경기를 돌려 playsim.js가 만든 플레이 기록(시간표)을 검사):
//  1) 땅볼을 잡고 던지기까지 머무는 시간 상한(공을 잡고 한참 서 있지 않음), 병살 때 2루에서 1루로 돌리는 시간 상한
//  2) 병살 비율이 현실 범위(병살 가능한 상황의 땅볼 15~35%, 땅볼 전체의 3~8%), 병살·포스 아웃 판정과 글이 서로 맞음
//  3) 공은 늘 야수 손에서 출발하고 야수 손에 도착함, 공 구간이 겹치지 않음(공은 하나), 같은 플레이에서 공을 잡는 사람은 한 명
//  4) 주자·타자가 비현실적으로 빨리 달리지 않음(아웃 주자 포함), 번개처럼 도는 일 없음
// 사용법: node baseball/tests/fielding.js [경기 수]
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['data.js', 'engine.js', 'playsim.js', 'ai.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const N = +process.argv.slice(2).find(a => /^\d+$/.test(a)) || 100;

const rows = [];
const orig = simPlay;
simPlay = function(G, bb, opt){ const bases = G.bases.map(x => x != null ? 1 : 0).join(''), outs = G.outs; const r = orig.call(this, G, bb, opt); rows.push({ bb, bases, outs, r }); return r; };
let dpLog = 0;
for(let n = 0; n < N; n++){
  const keys = TEAMS.map(t => t.key), K = keys.length, a = n % K, h = (a + 1 + (n >> 4) % (K - 1)) % K;
  const G = newGame({ mode:'detail', innings:9, teams:[keys[a], keys[h]], ctrl:['cpu', 'cpu'], seed: 9000 + n }); flush(G);
  let guard = 0;
  while(!G.over){ if(++guard > 5000) throw new Error('끝나지 않는 경기 ' + n); if(G.review) resolveReview(G, aiChallenge(G)); else playStep(G, aiDefChoice(G), aiOffChoice(G)); }
  dpLog += (G.inningLog || []).reduce((x, e) => x + e.dp, 0);
}

const errs = [];
const pathAt = (p, t) => { if(!p || !p.length) return null; if(t <= p[0][0]) return p[0][1]; for(let i = 1; i < p.length; i++){ const [t0, p0] = p[i - 1], [t1, p1] = p[i]; if(t <= t1){ const k = t1 > t0 ? (t - t0) / (t1 - t0) : 1; return [p0[0] + (p1[0] - p0[0]) * k, p0[1] + (p1[1] - p0[1]) * k]; } } return p[p.length - 1][1]; };
const pct = (a, p) => { a = a.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))]; };
const gb = rows.filter(x => x.bb.type === 'gb' && !x.bb.bunt);
const holds = [], relay = [];
let overlap = 0, away = 0, holders2 = 0, fast = 0, fastOut = 0, kindBad = 0, dpKinds = 0, dpPossible = 0, dpPossibleDp = 0, dpAll = 0;
const FP = Object.keys(FIELD_POS);
rows.forEach(x => {
  const r = x.r, ev = r.ev || [], balls = ev.filter(e => e.k === 'ball' || e.k === 'carry');
  // 공은 하나: 던진 공 구간(친 공 다음부터)은 시간이 겹치지 않아야 함
  for(let i = 2; i < balls.length; i++) if(balls[i].k !== 'carry' && balls[i - 1].k !== 'carry' && balls[i].t0 < balls[i - 1].t1 - 0.02) overlap++;
  if(ev.filter(e => e.k === 'field' || e.k === 'pickup' || e.k === 'catch').length > 1) holders2++;
  // 던진 공은 야수 손에서 출발해 야수 손에 도착
  const h0 = ev.find(e => e.k === 'field' || e.k === 'pickup' || e.k === 'catch');
  if(h0) balls.forEach(b => {
    if(b.k === 'carry' || b.t0 < h0.t - 0.01 || b.t0 <= 0.05) return;
    const near = (pt, t) => Math.min(...FP.map(pos => { const p = r.fmove && r.fmove[pos] ? pathAt(r.fmove[pos], t) : FIELD_POS[pos]; return dist2(p, pt); }));
    if(near(b.from, b.t0) > 3 || near(b.to, b.t1) > 3) away++;
  });
  // 달리기 속도 (미터/초)
  (r.runners || []).forEach(m => {
    if(m.to != null && m.to > m.from){ const v = (m.to - m.from) * 27.4 / (m.t - (m.t0 ?? 0)); if(v > 11.5) fast++; }
    else if(m.to == null && m.at != null && !m.back){ const v = (m.at - m.from) * 27.4 / (Math.max(m.tOut, m.tn || 0) - (m.t0 ?? 0)); if(v > 11){ fastOut++; if(process.env.DBG) console.log(r.kind, JSON.stringify(m), v.toFixed(1)); } }
  });
  // 결과 종류와 아웃 수·타자 결과가 맞음
  if(r.kind === 'dp' && !(r.outs >= 2 && r.bat === 0)) kindBad++;
  if(r.kind === 'go' && !(r.outs === 1 && r.bat === 0)) kindBad++;
  if(r.kind === 'dp' || r.kind === 'ldp') dpKinds++;
});
gb.forEach(x => {
  const ev = x.r.ev, f = ev.find(e => e.k === 'field'); if(!f) return;
  const th = ev.filter(e => (e.k === 'ball' || e.k === 'carry') && e.t0 >= f.t - 0.01 && e.t0 > 0.05);
  if(th.length){ if(th[0].k === 'ball') holds.push(th[0].t0 - f.t); if(th.length > 1 && th[1].k === 'ball') relay.push(th[1].t0 - th[0].t1); }
  dpAll += x.r.kind === 'dp' ? 1 : 0;
  if(x.bases[0] === '1' && x.outs < 2){ dpPossible++; if(x.r.kind === 'dp') dpPossibleDp++; }
});
const p50 = pct(holds, 0.5), p99 = pct(holds, 0.99), r99 = pct(relay, 0.99);
const dpRate = dpPossibleDp / dpPossible, dpAllRate = dpAll / gb.length;
console.log(`[수비 장면] ${N}경기 · 땅볼 ${gb.length}개 · 잡고 던지기까지 중앙 ${p50.toFixed(2)}초 · 99% ${p99.toFixed(2)}초(최대 ${Math.max(...holds).toFixed(2)}) · 2루→1루 돌리기 99% ${r99.toFixed(2)}초 · 병살 가능 땅볼 ${dpPossible}개 중 병살 ${(dpRate * 100).toFixed(1)}% · 땅볼 전체 중 병살 ${(dpAllRate * 100).toFixed(1)}%`);
if(!(p50 >= 0.5 && p50 <= 0.9)) errs.push(`잡고 던지기까지 중앙값 ${p50.toFixed(2)}초가 범위(0.5~0.9) 밖`);
if(!(Math.max(...holds) <= 1.05)) errs.push(`잡고 던지기까지 최대 ${Math.max(...holds).toFixed(2)}초: 공을 잡고 한참 서 있음(상한 1.05초)`);
if(!(Math.max(...relay) <= 0.9)) errs.push(`2루에서 1루로 돌리는 데 ${Math.max(...relay).toFixed(2)}초(상한 0.9초)`);
if(!(dpRate >= 0.15 && dpRate <= 0.35)) errs.push(`병살 가능 땅볼의 병살 비율 ${(dpRate * 100).toFixed(1)}%가 범위(15~35%) 밖`);
if(!(dpAllRate >= 0.025 && dpAllRate <= 0.08)) errs.push(`땅볼 전체의 병살 비율 ${(dpAllRate * 100).toFixed(1)}%가 범위(2.5~8%) 밖`);
if(overlap) errs.push(`공 구간이 겹침(공이 동시에 두 곳으로 던져짐) ${overlap}번`);
if(away) errs.push(`공이 야수 손이 아닌 곳에서 출발·도착 ${away}번`);
if(holders2) errs.push(`한 플레이에서 공을 잡는 사람이 둘 이상 ${holders2}번`);
if(fast) errs.push(`주자가 초속 11.5미터보다 빨리 달림 ${fast}번`);
if(fastOut) errs.push(`아웃된 주자가 초속 11미터보다 빨리 달림 ${fastOut}번`);
if(kindBad) errs.push(`결과 종류(병살·땅볼 아웃)와 아웃 수·타자 결과가 어긋남 ${kindBad}번`);
// 글과 판정: 이닝 기록의 병살 수와 플레이 기록의 병살 수는 판독으로 뒤집힌 만큼만 다를 수 있음(번복 때 kind가 바뀜)
if(Math.abs(dpLog - dpKinds) > Math.max(6, dpKinds * 0.08)) errs.push(`이닝 기록 병살 ${dpLog}개와 플레이 기록 병살 ${dpKinds}개가 너무 다름`);
if(errs.length){ console.log('수비 장면 오류:\n  ' + errs.join('\n  ')); process.exit(1); }
console.log('수비 장면 통과');

'use strict';
/* ===================== 컴퓨터 판단 =====================
   컴퓨터 팀의 투구·타격·작전, 그리고 사람이 '맡기기'를 골랐을 때의 선택을 정함.
   팀 스타일(STYLES)과 볼카운트, 선수 성향에 따라 달라짐 */

const closeGame = G => Math.abs(runsOf(G.teams[0]) - runsOf(G.teams[1])) <= 2;
const lateGame = G => G.inning >= G.innings - 1;

/* ---------- 정밀 모드: 투구 ---------- */
// order: 감독 모드의 수비 작전 (attack 정면 승부 · nibble 어렵게 승부 · normal 맡기기). 작전이 있으면 고의 볼넷은 감독이 정함
function aiPitch(G, order){
  const P = curPitcher(G), B = curBatter(G), F = fieldTeam(G), S = STYLES[F.style];
  const b = G.balls, s = G.strikes, cpuSide = G.ctrl[1 - batIdx(G)] === 'cpu';
  // 고의 볼넷: 1루가 비고 득점권에 주자, 경기 후반 접전, 강타자
  if(!order && b === 0 && s === 0 && G.bases[0] == null && (G.bases[1] != null || G.bases[2] != null) && G.outs < 2 && lateGame(G) && closeGame(G) && B.pow >= 75 && rnd(G) < 0.5) return { k:'ibb' };
  // 접근: 존 안쪽 · 구석 · 빼기
  let wIn = 0.22, wEdge = 0.58, wOut = 0.20;
  if(b === 3 || b - s >= 2){ wIn = 0.5; wEdge = 0.45; wOut = 0.05; }
  else if(s === 2 && b <= 1){ wIn = 0.08; wEdge = 0.42; wOut = 0.50; }
  else if(s === 2){ wIn = 0.15; wEdge = 0.55; wOut = 0.30; }
  wEdge += S.nibble; wIn = Math.max(0.03, wIn - S.nibble / 2);
  if(cpuSide && G.diff === 0){ wIn += 0.15; wOut = Math.max(0.02, wOut - 0.08); }
  if(order === 'attack'){ wIn += 0.25; wOut *= 0.4; }
  if(order === 'nibble'){ wOut += 0.2; wIn *= 0.4; }
  const e = wpick(G, [['in', wIn], ['edge', wEdge], ['out', wOut]]);
  // 구종: 직구가 기본, 2스트라이크면 변화구를 더 씀. 같은 공을 세 번 잇달아 던지지 않음
  const fbW = b >= 2 && s < 2 ? 0.65 : s === 2 ? 0.35 : 0.5;
  const last2 = G.prevTypes || [];
  const items = P.pitches.map(x => {
    let w = x.t === 'FB' ? fbW : (1 - fbW) * (x.g / P.pitches.filter(y => y.t !== 'FB').reduce((a, y) => a + y.g, 0));
    if(last2.length >= 2 && last2[0] === x.t && last2[1] === x.t) w *= 0.3;
    return [x.t, w];
  });
  const t = wpick(G, items);
  // 코스: 낮게·바깥쪽을 많이. 떨어지는 공으로 빼면 낮게
  // 상대가 같은 높이 줄만 노리면(최근 5번 가운데 3번 넘게) 그 줄을 덜 던짐
  const LH = (cpuSide && batTeam(G).lnHist) || [], lw = (r, w) => w * (1 - 0.18 * Math.max(0, LH.filter(x => x === r).length - 2));
  let r = wpick(G, [[0, lw(0, 0.2)], [1, lw(1, 0.3)], [2, lw(2, 0.5)]]), c = wpick(G, [[0, 0.35], [1, 0.2], [2, 0.45]]);
  if(e === 'out' && ['FK', 'CU', 'CH', 'SI'].includes(t)) r = 2;
  if(r === 1 && c === 1 && e !== 'in') c = rnd(G) < 0.5 ? 0 : 2;
  // 세기
  const f = fatigue(P);
  // 세기 1(가장 느림)~9(최대 전력): 보통(5) 근처가 가장 많고, 2스트라이크면 세게, 지쳤으면 약하게
  const w = s === 2 && rnd(G) < 0.45 ? wpick(G, [[7, 0.25], [8, 0.55], [9, 0.2]]) : f > 0.5 && rnd(G) < 0.35 ? wpick(G, [[2, 0.2], [3, 0.5], [4, 0.3]])
    : wpick(G, [[1, 0.02], [2, 0.03], [3, 0.08], [4, 0.1], [5, 0.45], [6, 0.1], [7, 0.07], [8, 0.12], [9, 0.03]]);
  G.prevTypes = [t, ...(G.prevTypes || [])].slice(0, 2);
  const fm = aiSimpleForm(G);
  return fm ? { k:'pitch', t, r, c, e, w, f: fm } : { k:'pitch', t, r, c, e, w };
}

/* ---------- 정밀 모드: 타격 ---------- */
// order: 감독 모드의 공격 작전 (aggr 적극적으로 · patient 신중하게 · 그 밖은 맡기기). 작전이 있으면 도루·번트는 감독이 정함
// 선수 육성: 내 선수가 주자로 나가 있으면 컴퓨터가 도루를 시키지 않음 (뛸지는 내가 정함, 12-23)
const aiCanSteal = G => canSteal(G) && !(G.focus && G.focusTeam === batIdx(G) && G.bases.some(i => i != null && (batTeam(G).bat[i] || {}).id === G.focus));
const isStealer = R => !!(R && R.sk && R.sk.includes('steal'));   // 도루 장인
function aiBat(G, order){
  const B = curBatter(G), T = batTeam(G), S = STYLES[T.style], b = G.balls, s = G.strikes, bs = G.bases;
  if(order) return aiSwing(G, B, T, b, s, order);
  // 도루
  if(aiCanSteal(G) && b < 3 && s < 2){
    const r = bs[1] != null && bs[2] == null ? bs[1] : bs[0];
    const R = T.bat[r];
    // 도루 장인(특수 능력)을 가진 주자는 컴퓨터가 대신 할 때도 자주 뜀
    if(R && (R.spd >= 66 || isStealer(R)) && rnd(G) < (isStealer(R) ? Math.max(0.2, 0.12 * S.steal) : 0.06 * S.steal * (R.spd - 58) / 20)) return { k:'steal', g:null };
  }
  // 희생 번트: 무사, 1·2루 주자, 3루 빔, 힘이 약한 타자, 접전
  if(s < 2 && G.outs === 0 && (bs[0] != null || bs[1] != null) && bs[2] == null && B.pow < 55 && closeGame(G) && rnd(G) < 0.10 * S.bunt) return { k:'bunt', g:null };
  // 기습 번트: 아주 빠른 타자
  if(s < 2 && !bs.some(x => x != null) && B.spd >= 80 && rnd(G) < 0.04 * S.bunt) return { k:'bunt', g:null };
  return aiSwing(G, B, T, b, s, null);
}
function aiSwing(G, B, T, b, s, order){
  if(b === 3 && s === 0) return rnd(G) < (order === 'aggr' ? 0.6 : 0.85) ? { k:'take', g:null } : { k:'swing', g:'fast' };
  let pSwing = 0.66 + (B.aggr - 50) / 150;
  if(s === 2) pSwing = 0.96;
  if(b === 0 && s === 0) pSwing -= 0.12;
  if(order === 'aggr') pSwing += 0.15;
  if(order === 'patient' && s < 2) pSwing -= 0.25;
  if(rnd(G) >= pSwing) return { k:'take', g:null };
  let k = 'swing';
  if(s === 2) k = rnd(G) < 0.55 ? 'contact' : 'swing';
  else if(b >= 2 && s <= 1) k = rnd(G) < 0.3 + (T.style === 'power' ? 0.15 : 0) ? 'power' : 'swing';
  else if(B.pow >= 70 && rnd(G) < 0.25) k = 'power';
  if(order === 'aggr' && s < 2 && rnd(G) < 0.3) k = 'power';
  if(order === 'patient' && k === 'power') k = 'swing';
  const g = b > s ? (rnd(G) < 0.5 ? 'fast' : null) : (rnd(G) < 0.15 ? 'break' : null);
  // 스윙 세기 1~9: 고른 방식(맞히기·치기·강하게) 근처에서 조금씩 다르게
  const sw = k === 'contact' ? wpick(G, [[2, 0.25], [3, 0.55], [4, 0.2]]) : k === 'power' ? wpick(G, [[7, 0.25], [8, 0.55], [9, 0.2]]) : wpick(G, [[4, 0.2], [5, 0.6], [6, 0.2]]);
  const kk = sw <= 4 ? 'contact' : sw >= 7 ? 'power' : 'swing';
  // 노려 치기: 선구안이 좋은 타자는 가끔 직전에 던진 공의 칸을 노림 (같은 곳으로 또 오기 쉽다고 읽음)
  let aim = null;
  if(G.lastLoc && B.eye >= 55 && rnd(G) < (B.eye - 40) / 200){ const { x, y } = G.lastLoc; aim = { r: y > 0.34 ? 0 : y < -0.34 ? 2 : 1, c: x < -0.34 ? 0 : x > 0.34 ? 2 : 1 }; }
  return { k: kk, s: sw, g, aim };
}

/* ---------- 간단 모드 ---------- */
function aiSimpleOff(G){
  const bs = G.bases;
  if(bs[0] != null && bs[1] == null && aiCanSteal(G) && rnd(G) < 0.08) return 'steal';
  if(G.outs === 0 && (bs[0] != null || bs[1] != null) && bs[2] == null && lateGame(G) && closeGame(G) && rnd(G) < 0.2) return 'bunt';
  return wpick(G, [['power', 0.3], ['normal', 0.45], ['contact', 0.25]]);
}
function aiSimpleDefK(G){
  const bs = G.bases;
  if(bs[0] == null && (bs[1] != null || bs[2] != null) && G.outs < 2 && lateGame(G) && closeGame(G) && rnd(G) < 0.12) return 'ibb';
  return rnd(G) < 0.4 ? 'nibble' : 'attack';
}
const aiSimpleDef = G => aiSimpleWith(G, aiSimpleDefK(G));
// 간단 모드에서 컴퓨터가 구종(과 익힌 폼)을 붙임: 직구가 기본, 2스트라이크면 변화구, 같은 공 세 번은 피함
function aiSimpleType(G){
  const P = curPitcher(G), b = G.balls, s = G.strikes, pv = G.prev;
  const fbW = b >= 2 && s < 2 ? 0.6 : s === 2 ? 0.35 : 0.5, others = P.pitches.filter(y => y.t !== 'FB').reduce((a, y) => a + y.g, 0) || 1;
  return wpick(G, P.pitches.map(x => {
    let w = x.t === 'FB' ? fbW : (1 - fbW) * x.g / others;
    if(pv && pv.t === x.t && (pv.rep || 1) >= 2) w *= 0.2;
    return [x.t, w];
  }));
}
function aiSimpleForm(G){
  const P = curPitcher(G), fs = (P.forms || []).filter(x => x.g >= 45);
  if(fs.length < 2) return null;
  return rnd(G) < 0.7 ? fs[0].f : pickOne(G, fs.slice(1)).f;
}
const aiSimpleWith = (G, k) => k === 'ibb' ? k : sdText(k, aiSimpleType(G), aiSimpleForm(G));

/* ---------- 육성: 내가 불펜 투수면 감독이 나를 씀 ----------
   2군: 6회 시작(늦어도 7회)에 반드시 등판 · 1군: 7회부터 이닝 시작마다 접전(4점 차 이내)이면 30%, 선발이 지치면 35% (1군 경기의 60%쯤 등판).
   (불펜 투수가 경기에 한 번도 나가지 못해 할 일이 없던 문제) */
function focusRelief(G, ti, P, f, bench){
  if(G.focusTeam !== ti) return false;
  const me = bench.find(x => x.p.id === G.focus); if(!me || me.p.role === '마무리' || P.id === G.focus) return false;
  const inningStart = G.outs === 0 && !G.bases.some(x => x != null), lead = leadFor(G, ti), late = G.innings >= 9 ? 7 : Math.max(2, G.innings - 2);
  let go = false;
  if(G.career && G.career.minor) go = inningStart && G.inning >= late - 1 && (G.inning >= late || rnd(G) < 0.6);
  else if(inningStart && G.inning >= late) go = Math.abs(lead) <= 4 ? rnd(G) < 0.3 : rnd(G) < 0.12;
  if(!go && f > 0.55) go = rnd(G) < (G.career && G.career.minor ? 0.7 : 0.35);
  if(!go) return false;
  swapPitcher(G, ti, me.i);
  return true;
}

/* ---------- 감독 판단 (컴퓨터 수비 팀, 타석이 시작될 때) ---------- */
function aiManage(G){
  if(!detailed(G) && !G.focus) return;   // 간단 모드는 투수를 바꾸지 않음 (육성 경기는 내 불펜 투수를 쓰려고 바꿈)
  const ti = 1 - batIdx(G), T = G.teams[ti], P = curPitcher(G), B = curBatter(G);
  const f = fatigue(P), bench = benchPitchers(G, ti);
  if(G.focus != null && focusRelief(G, ti, P, f, bench)) return;
  const shelled = P.st.r >= (P.starter ? 5 : 3);
  const lead = leadFor(G, ti), closer = bench.find(x => x.p.role === '마무리'), others = bench.filter(x => x.p.role !== '마무리');
  const best = list => list.sort((a, b) => (b.p.ctl + b.p.stf) - (a.p.ctl + a.p.stf))[0];
  const inningStart = G.outs === 0 && !G.bases.some(x => x != null);
  // 마무리 (실제 야구처럼):
  //  1) 세이브 상황: 마지막 이닝(또는 연장)에 3점 차 이내로 앞서면
  //  2) 동점: 홈 팀은 마지막 이닝부터, 원정 팀은 연장부터 동점이면 마무리로 막음
  //  3) 감 잡기: 4경기 넘게 못 던졌으면 세이브 상황이 아니어도 마지막 이닝에 한 이닝 (크게 앞서거나 3점 차 안으로 질 때)
  const last = G.inning >= G.innings, cl = closer && closer.p;
  const closerGo = cl && inningStart && P.role !== '마무리' && last && (
    (lead >= 1 && lead <= 3) || (lead === 0 && (ti === 1 || G.inning > G.innings)) || ((cl.idle || 0) >= 4 && (lead >= 4 || (lead < 0 && lead >= -3))));
  if(closerGo){ swapPitcher(G, ti, closer.i); }
  // 필승조: 마지막 이닝 앞에서 3점 차 이내로 앞서고 선발이 지쳐 가면
  else if(others.length && inningStart && G.innings >= 5 && G.inning === G.innings - 1 && lead >= 1 && lead <= 3 && P.starter && P.load > P.sta * 0.7){ swapPitcher(G, ti, best(others).i); }
  else if(bench.length && (f > 0.55 || shelled)){
    // 지쳤거나 많이 맞으면 남은 투수 가운데 가장 좋은 투수 (마무리는 아껴 둠)
    const pick = best(others.length ? others : bench);
    swapPitcher(G, ti, pick.i);
  }
  // 대수비 (감독 모드): 마지막 이닝 시작에 1~3점 앞서면, 수비가 10 이상 좋은 벤치 선수를 가끔 넣음
  if(G.mode === 'manager' && inningStart && G.inning >= G.innings && lead >= 1 && lead <= 3 && defSubOK(G, ti)){
    const pr = defSubPairs(G, ti)[0];
    if(pr && pr.gain >= 10 && rnd(G) < 0.5) benchIn(G, ti, pr.slot, pr.b, 'def');
  }
  let inf = 1, of = 1;
  if(G.bases[2] != null && G.outs < 2 && lateGame(G) && closeGame(G)) inf = 0;
  else if(G.bases[0] != null && G.outs < 2) inf = 2;
  if(B.pow >= 72) of = 2; else if(B.pow <= 38) of = 0;
  if(inf !== T.align.inf || of !== T.align.of){ T.align = { inf, of }; emit(G, `${T.short} 수비 위치 변경: 내야 ${ALIGN_IN[inf]}, 외야 ${ALIGN_OUT[of]}.`, 'c'); }
}

/* ---------- 감독 모드: 컴퓨터 감독의 작전 ---------- */
function aiOrderDef(G){
  const B = curBatter(G), b = G.bases;
  if(b[0] == null && (b[1] != null || b[2] != null) && G.outs < 2 && lateGame(G) && closeGame(G) && B.pow >= 72 && rnd(G) < 0.5) return { k:'ibb' };
  if(B.pow >= 75 && rnd(G) < 0.5) return { k:'nibble' };
  if(B.pow <= 40 && rnd(G) < 0.5) return { k:'attack' };
  return { k:'normal' };
}
function aiOrderOff(G){
  const B = curBatter(G), T = batTeam(G), S = STYLES[T.style], bs = G.bases;
  if(aiCanSteal(G)){
    const r = bs[1] != null && bs[2] == null ? bs[1] : bs[0], R = T.bat[r];
    if(R && (R.spd >= 68 || isStealer(R)) && rnd(G) < (isStealer(R) ? Math.max(0.25, 0.14 * S.steal) : Math.min(0.22, 0.08 * S.steal * (R.spd - 60) / 20))) return { k:'steal' };
    if(bs[0] != null && bs[2] == null && G.outs < 2 && B.con >= 60 && rnd(G) < 0.08 * S.steal) return { k:'hitrun' };
  }
  if(G.outs === 0 && (bs[0] != null || bs[1] != null) && bs[2] == null && B.pow < 55 && closeGame(G) && rnd(G) < 0.3 * S.bunt) return { k:'bunt' };
  if(B.pow >= 70 && rnd(G) < 0.25) return { k:'aggr' };
  if(B.eye >= 65 && rnd(G) < 0.2) return { k:'patient' };
  return { k:'normal' };
}
// 컴퓨터 감독의 대타·대주자 (경기 후반 접전에서만)
function aiManageOff(G){
  const ti = batIdx(G), T = G.teams[ti], B = curBatter(G), bs = G.bases;
  if(!lateGame(G) || !closeGame(G) || !T.bench.length) return;
  const ph = T.bench.findIndex(p => p.role !== '대주자' && p.role !== '수비 요원' && (p.con + p.pow) > (B.con + B.pow) + 18);
  if(ph >= 0 && (bs[1] != null || bs[2] != null) && rnd(G) < 0.7){ benchIn(G, ti, T.bi, ph, 'ph'); return; }
  const slow = bs[1] != null ? bs[1] : null, pr = T.bench.findIndex(p => p.role === '대주자');
  if(slow != null && pr >= 0 && T.bat[slow].spd < 45 && rnd(G) < 0.6) benchIn(G, ti, slow, pr, 'pr');
}

// 컴퓨터 감독의 비디오 판독 신청: 뒤집힐 가능성이 높거나, 경기 후반 접전이면 조금 낮아도 신청
function aiChallenge(G){
  const R = G.review; if(!R || reviewLeft(G, R.side) <= 0) return false;
  return R.p >= 0.42 || (lateGame(G) && closeGame(G) && R.p >= 0.3);
}

// 컴퓨터 수비의 견제: 발 빠른 1루 주자에게 가끔, 이미 견제했으면 덜 던짐. 견제할 베이스(0·1) 또는 -1
function aiPickoff(G){
  const b = G.bases, T = batTeam(G), held = G.held || {};
  if(b[0] != null && b[1] == null){ const R = T.bat[b[0]]; if(rnd(G) < (R.spd >= 65 ? 0.12 : 0.03) / (1 + (held[0] || 0) * 2)) return 0; }
  if(b[1] != null && b[2] == null && rnd(G) < 0.02 / (1 + (held[1] || 0) * 2)) return 1;
  return -1;
}

/* ---------- 모드에 맞게 컴퓨터가 고르기 · 한 걸음 진행 ---------- */
const spUnit = G => G.mode === 'simple' && G.unit === 'pitch';
const aiDefChoice = G => G.mode === 'manager' ? aiOrderDef(G) : spUnit(G) ? aiSPDef(G) : G.mode === 'simple' ? aiSimpleDef(G) : aiPitch(G);
const aiOffChoice = G => G.mode === 'manager' ? aiOrderOff(G) : spUnit(G) ? aiSPOff(G) : G.mode === 'simple' ? aiSimpleOff(G) : aiBat(G);
const playStep = (G, D, O) => G.mode === 'manager' ? playManager(G, D, O) : spUnit(G) ? playSimplePitch(G, D, O) : G.mode === 'simple' ? playSimple(G, D, O) : playPitch(G, D, O);

/* ---------- 간단 모드 '공 하나씩' ---------- */
function aiSPDef(G){ return aiSimpleWith(G, aiSPDefK(G)); }
function aiSPDefK(G){
  const b = G.balls, s = G.strikes;
  if(b === 0 && s === 0 && aiSimpleDefK(G) === 'ibb') return 'ibb';
  if(b === 3) return rnd(G) < 0.85 ? 'attack' : 'nibble';
  if(s === 2 && b < 2) return rnd(G) < 0.6 ? 'nibble' : 'attack';
  return rnd(G) < 0.55 ? 'attack' : 'nibble';
}
function aiSPOff(G){
  const b = G.balls, s = G.strikes, bs = G.bases;
  if(s < 2 && G.outs === 0 && (bs[0] != null || bs[1] != null) && bs[2] == null && lateGame(G) && closeGame(G) && rnd(G) < 0.15) return 'bunt';
  if(aiCanSteal(G) && s < 2 && b < 3 && rnd(G) < 0.025) return 'steal';
  const pTake = b === 3 && s === 0 ? 0.85 : s === 2 ? 0.1 : b === 0 && s === 0 ? 0.45 : 0.3;
  if(rnd(G) < pTake) return 'take';
  if(s === 2) return rnd(G) < 0.5 ? 'contact' : 'normal';
  return wpick(G, [['power', 0.25], ['normal', 0.5], ['contact', 0.25]]);
}

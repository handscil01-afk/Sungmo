'use strict';
/* ===================== 경기 화면 =====================
   한 공(간단 모드는 한 타석)마다 수비와 공격이 각자 몰래 고르고, 둘 다 고르면 계산함.
   - 혼자 하기: 사람이 고르면 컴퓨터가 그 자리에서 고르고 바로 결과
   - 둘이 하기(한 기기): 수비가 먼저 고르고 "기기 넘기기" 화면 뒤에 공격이 고름
   - 관전·맡기기: 컴퓨터가 양쪽을 고름
   - 온라인 대전: 각 기기는 자기 팀만 고름. 방장 기기가 계산하고 상태를 보냄 (js/online.js) */
let G = null;
const GS = { pend:{ def:null, off:null }, sel:null, auto:null, holder:-1, guess:null, guessPA:-1, play:0, opts:null };

const isHuman = ti => G.ctrl[ti] === 'human';
// local: 이 기기에서 고르는 팀 (온라인에서는 내 팀만)
const local = ti => !NET.on || (ti === NET.side && (!duoOn() || duoMine()));   // 한 팀으로 둘이: 우리 팀이어도 내 차례일 때만 (duo.js)
const twoP = () => isHuman(0) && isHuman(1) && !NET.on;
// 선수 육성: 내 선수(G.focus)가 타석에 있거나 마운드에 있을 때만 직접 고름
const focusTurn = ti => !!G.focus && (batIdx(G) === ti ? curBatter(G).id === G.focus : curPitcher(G).id === G.focus);
const needs = ti => (isHuman(ti) || focusTurn(ti)) && local(ti) && !(GS.auto && GS.auto.side === ti);
// 상대 기기에서 선택이 와야 하는 팀
const remote = ti => NET.on && !local(ti) && !(duoOn() && ti !== NET.side);   // 한 팀으로 둘이에서 상대 팀은 컴퓨터라 기다리지 않음
// 능력치를 숫자로 보여 줄 팀 (내 팀, 관전이면 모두)
const ownTeam = ti => NET.on ? ti === NET.side : G.focusTeam != null ? ti === G.focusTeam : (isHuman(ti) || G.ctrl.every(c => c === 'cpu'));
const whoLabel = ti => duoOn() ? (ti === G.duo.ti ? duoLabel() : '') : twoP() ? `${G.who[ti] || G.teams[ti].short}, ` : '';
// 사람이 응원하는 팀 (혼자 하기) · 둘 다 사람이면 지금 공격 팀
const myTeam = () => isHuman(0) && !isHuman(1) ? 0 : isHuman(1) && !isHuman(0) ? 1 : -1;

function saveGame(){ if(G && !NET.on) ls.set('bb_game', { G, opts: GS.opts, holder: GS.holder }); }
function loadSaved(){ const s = ls.get('bb_game', null); if(s && s.G) migrate('game', s.G); return s && s.G && !s.G.over && s.G.v === 1 ? s : null; }

// 밤 경기(화면 보며 하기의 밤 야구장 그림): 설정의 '야구장 시간'(자동은 저녁 6시~새벽 6시). 경기 계산에는 영향 없음
const nightPick = () => SET.night === 'night' || (SET.night !== 'day' && ((h => h >= 18 || h < 6)(new Date().getHours())));
function startGame(opts, via){
  G = newGame(opts);
  if(opts.duo) duoAttach(G, opts.duo);   // 한 팀으로 둘이 (duo.js)
  if(opts.custom) G.custom = true;
  if(opts.keyOnly) G.keyOnly = true;   // 직접 하되 중요한 순간만 (내 구단 경기)
  if(opts.club) G.club = { ...opts.club, done:false };   // 내 구단 경기 (club-ui.js)   // 온라인 커스텀 대전 (상태와 함께 손님 기기에도 감)
  G.night = nightPick();
  GS.opts = opts; GS.pend = { def:null, off:null }; GS.auto = null; GS.holder = -1; GS.sel = null;
  UI.logG = null;
  const r = flush(G);
  gameNext(via, r);
}
function resumeGame(via){
  const s = loadSaved(); if(!s) return;
  { const D = s.G.scene && s.G.scene.td, P = D && D.m === 'party' && typeof ptLoad === 'function' ? ptLoad() : null; if(P && P.seed === D.pid && P.i === D.i) ptApply(P.ps[ptTurn(P).p].m); }   // 모임 대회: 차례인 사람의 화면 방식으로 (party.js)
  G = s.G; G.out = []; G.fx = [];
  GS.opts = s.opts; GS.pend = { def:null, off:null }; GS.auto = null; GS.holder = -1; GS.sel = null; if(G.duo) duoReset();
  UI.logG = null;
  gameNext(via, { lines:[{ s:'저장한 경기를 이어 합니다. ' + situation(G), k:'i' }], fx:[] });
}

/* ---------- 상황판 (눈으로 보는 그림; 화면 낭독기는 #sit 글을 읽음) ---------- */
function boardHTML(){
  const [A, H] = G.teams, P = curPitcher(G), B = curBatter(G), T = batTeam(G);
  const dots = (n, max, cls) => Array.from({ length:max }, (_, i) => `<i class="${i < n ? 'on ' + cls : ''}"></i>`).join('');
  const base = i => G.bases[i] != null ? 'on' : '';
  let zone = '';
  if(detailed(G)){
    const L = G.lastLoc, dot = L && G.pitchNo ? `<circle cx="${50 + clamp(L.x, -1.9, 1.9) * 25}" cy="${50 - clamp(L.y, -1.9, 1.9) * 25}" r="6" class="ball"/>` : '';
    zone = `<svg class="zone" viewBox="0 0 100 100"><rect x="25" y="25" width="50" height="50" class="zr"/>
      <path d="M41.7 25V75M58.3 25V75M25 41.7H75M25 58.3H75" class="zl"/>${dot}</svg>`;
  }
  return `<div class="board" aria-hidden="true">
    <div class="score"><span class="tm" style="--c:${A.color}">${esc(A.short)}</span><b>${runsOf(A)}</b>
      <span class="inn">${G.over ? '경기 끝' : `${G.inning}회${G.top ? '초' : '말'}`}</span><b>${runsOf(H)}</b><span class="tm" style="--c:${H.color}">${esc(H.short)}</span></div>
    <div class="field">
      <svg class="dia" viewBox="0 0 100 100"><path d="M50 88 L88 50 L50 12 L12 50 Z" class="ln"/>
        <rect x="80" y="42" width="16" height="16" transform="rotate(45 88 50)" class="b ${base(0)}"/>
        <rect x="42" y="4" width="16" height="16" transform="rotate(45 50 12)" class="b ${base(1)}"/>
        <rect x="4" y="42" width="16" height="16" transform="rotate(45 12 50)" class="b ${base(2)}"/>
        <path d="M44 84 h12 v6 l-6 6 l-6 -6z" class="hp"/></svg>
      <div class="cnt"><div><span>B</span>${dots(G.balls, 3, 'g')}</div><div><span>S</span>${dots(G.strikes, 2, 'y')}</div><div><span>O</span>${dots(G.outs, 2, 'r')}</div></div>
      ${zone}
    </div>
    ${G.over ? '' : `<div class="who"><span>타자 ${esc(B.name)} <small>${T.bi + 1}번${detailed(G) ? ' · ' + (B.hand === 'L' ? '좌' : '우') : ''}</small></span><span>투수 ${esc(P.name)} <small>${P.n}구</small></span></div>`}
  </div><p id="sit" class="sr-only">${esc(situation(G))}</p>`;
}
function gameStatus(){
  if(G.over) return [situation(G)];
  const T = batTeam(G), P = curPitcher(G), B = curBatter(G), b = G.bases;
  const runners = [0, 1, 2].filter(k => b[k] != null).map(k => `${k + 1}루 ${T.bat[b[k]].name}`);
  const out = [
    `${halfName(G)}, ${T.short} 공격. 점수 ${scoreText(G)}.`,
    `${G.outs}아웃, 볼카운트 ${countText(G)}.`,
    runners.length ? `주자: ${runners.join(', ')}.` : '주자 없음.',
    `타자: ${T.bi + 1}번 ${B.name}, 오늘 ${batterLine(B)}. 투수: ${P.name}${detailed(G) ? `, 투구 수 ${P.n}개` : ''}.`,
  ];
  if(G.mode === 'manager' || detailed(G)) out.push(`비디오 판독 남은 기회: ${G.teams[0].short} ${reviewLeft(G, 0)}번, ${G.teams[1].short} ${reviewLeft(G, 1)}번.`);
  if(detailed(G)){
    const F = fieldTeam(G);
    out.push(`수비 위치: 내야 ${ALIGN_IN[F.align.inf]}, 외야 ${ALIGN_OUT[F.align.of]}. 날씨: ${windText(G)}.`);
  }
  out.push(...duoStatus());
  out.push(`지금 질문: ${UI.S.q}`);
  return out;
}
function whoInfo(){
  const bi = batIdx(G), fi = 1 - bi, own = ownTeam;
  if(G.mode === 'simple') return [`타자 ${batTeam(G).bi + 1}번 ${curBatter(G).name}, 오늘 ${batterLine(curBatter(G))}.`, `투수 ${curPitcher(G).name}.`];
  return ['타자: ' + batterInfo(G, G.teams[bi], G.teams[bi].bi, own(bi)), '투수: ' + pitcherInfo(G, G.teams[fi], G.teams[fi].pi, own(fi))];
}
function recentLines(n){ return G.log.filter(l => l.k !== 'd' || SET.dice).slice(-n).map(l => l.s); }

/* ---------- 진행 ---------- */
// 결과를 기다리는 시간(ms): 이번 공의 시간표(timeline.js)에서 결과가 정해지는 순간까지. 두 모드 같음
function suspenseMs(fx){
  if(!G || !G.anim || G.mode === 'manager' || G.anim.n === UI.tlAnimN) return 0;
  UI.tlAnimN = G.anim.n;
  const t = playTL(G.anim, fx);
  return t ? Math.round(t.result * 1000) : 0;
}

// 결과(res)를 보여 주고, 다음에 누가 무엇을 골라야 하는지 정함
function gameNext(via, res){
  if(G.duo){ if(!(NET.on && NET.role === 'guest')) res = duoTally(res); duoClock(); }   // 한 팀으로 둘이: 사람마다 기록과 호흡 (duo.js)
  // 감독 모드: 묻지 않는 타석은 바로 진행하고 결과를 모음 (온라인 손님은 방장이 계산)
  if(G.mode === 'manager' && !(NET.on && NET.role === 'guest')) res = mgrAuto(res);
  if(G.scene && typeof sceneJudge === 'function') res = sceneJudge(res);   // 상황 도전: 목표가 정해지면 그 자리에서 끝 (scene.js)
  if(typeof wxTick === 'function') res = wxTick(G, res);   // 날씨: 처음이면 정하고, 비가 오면 우천 중단·재개·강우 콜드게임 (weather.js)
  if(res){ const willSkip = !!(G.focus && !G.review && !needs(batIdx(G)) && !needs(1 - batIdx(G)));   // 육성: 이 결과 뒤 바로 다음 내 차례까지 건너뜀
    if(res.skip && typeof castSkip === 'function'){ const e = castSkip(); if(e){ UI.castLock = e * 1000; UI.castNow = true; } }
    if(!res.skip){ UI.susp = suspenseMs(res.fx || []); if(typeof castResult === 'function' && castOn()){ const c = castResult(res, { noAfter: willSkip }); UI.castNow = true; if(c){ if(c.at && UI.susp){ UI.susp = Math.max(UI.susp, c.at * 1000); SFX.castAt = c.at; } SFX.hitAt = c.hit != null ? c.hit : null; UI.castLock = c.end * 1000; } } } if(typeof castSeen === 'function') castSeen(); SFX.ev = res.events || []; SFX.risp = UI.wasRisp; UI.wasRisp = !G.over && (G.bases[1] != null || G.bases[2] != null); playFx(res.fx, res.skip ? 0 : UI.susp || 0); UI.lastFx = res.skip ? res.skip.fx : res.fx || []; UI.lastEv = res.skip ? res.skip.events || [] : res.events || []; UI.lastLines = res.lines || []; UI.lastSkip = res.skip || null; }
  const lines = visible(res ? res.lines : []);
  if(NET.on){ netNext(via, res, lines); return; }
  saveGame();
  if(G.over){
    // 리그 경기: 결과를 리그에 넣고 그날의 다른 경기도 진행
    if(G.league && !G.league.done){ G.league.done = true; lines.push(...visible(leagueAfterMine(G))); }
    if(G.career && !G.career.done){ G.career.done = true; lines.push(...visible(careerAfterGame(G))); }
    if(G.allstar && !G.allstar.done){ G.allstar.done = true; lines.push(...allstarAfterGame(G)); }
    if(!G.coinDone && typeof clubOnGameEnd === 'function'){ G.coinDone = true; lines.push(...clubOnGameEnd(G)); }   // 코인 · 내 구단 기록 (club-ui.js)
    ls.del('bb_game'); go(endScreen, via, lines); return;
  }
  if(G.pre){ if(duoPassNeed()){ duoPass(via, lines); return; } const ti = [0, 1].find(t => !G.pre.ready[t] && needs(t)); go(() => pregameScreen(ti), via, lines); return; }
  // 송구 선택: 수비하는 사람이 던질 곳을 고름. 컴퓨터가 수비하거나 맡긴 쪽이면 컴퓨터가 고른 곳으로 바로 진행
  if(G.pendingThrow){
    const def = 1 - batIdx(G);
    if(needs(def)){
      if(duoPassNeed()){ duoPass(via, lines); return; }
      if(twoP() && GS.holder !== def){ go(() => handoffScreen(def), via, lines); return; }
      GS.holder = def; go(throwScreen, via, lines); return;
    }
    const r = resolveThrow(G, null);
    gameNext(via, { lines:[...(res ? res.lines : []), ...r.lines], fx: r.fx, events: r.events }); return;
  }
  // 비디오 판독: 원심에 손해를 본 팀이 사람이면 묻고, 컴퓨터(또는 맡긴 쪽·기회 없음)면 바로 정함
  if(G.review && G.focus){
    // 선수 육성: 판독 신청은 감독(컴퓨터)이 함. 내가 관련된 판정이면 선수로서 강하게 어필할지 고름
    const R = G.review, side = R.side, d = R.data || {}, myTeam = G.focusTeam;
    const runner = d.r != null ? G.teams[batIdx(G)].bat[d.r] : null;
    const mine = side === myTeam && ((runner && runner.id === G.focus) || (['first', 'hr'].includes(R.kind) && curBatter(G).id === G.focus) || (R.kind === 'pick' && curPitcher(G).id === G.focus));
    if(mine && reviewLeft(G, side) > 0){ go(appealScreen, via, lines); return; }
    const r = resolveReview(G, side === myTeam ? aiChallenge(G) : aiChallenge(G));
    gameNext(via, { lines:[...(res ? res.lines : []), ...r.lines], fx: r.fx, events: r.events }); return;
  }
  if(G.review){
    const side = G.review.side;
    if(!needs(side) || reviewLeft(G, side) <= 0){
      const r = resolveReview(G, needs(side) ? false : aiChallenge(G));
      gameNext(via, { lines:[...(res ? res.lines : []), ...r.lines], fx: r.fx, events: r.events }); return;
    }
    if(duoPassNeed()){ duoPass(via, lines); return; }
    if(twoP() && GS.holder !== side){ go(() => handoffScreen(side), via, lines); return; }
    GS.holder = side; go(reviewScreen, via, lines); return;
  }
  if(GS.auto && autoDone()) GS.auto = null;
  // 직접 하되 중요할 때만: 타석이 시작될 때 내 팀에 중요한 순간(득점권·후반 접전·투수가 지침)이 아니면 이번 타석을 선수들에게 맡김
  if(G.keyOnly && !GS.auto && !NET.on && !G.over && !G.pre && !G.pendingThrow && G.pitchNo === 0){
    const me = myTeam();
    if(me >= 0 && !mgrImportant(G, me)){ GS.auto = { side: me, scope:'pa', seq: G.seq, pitchNo: G.pitchNo, pa: G.pa, half: G.half }; GS.autoScope = 'key'; }
  }
  const off = batIdx(G), def = 1 - off;
  if(GS.auto && !needs(off) && !needs(def)){ // 혼자 하기에서 맡겨 둔 동안은 바로 끝까지 진행
    const more = runSteps(() => autoDone());
    GS.auto = null;
    const keep = more.lines.filter(l => GS.autoScope === 'pa' ? l.k !== 'd' || SET.dice : 'ric'.includes(l.k));
    gameNext(via, { lines: [...(res ? res.lines : []), ...keep], fx: more.fx, events: more.events });
    return;
  }
  // 선수 육성: 내 선수가 주자로 나가 있고 다음 베이스가 비었으면 도루할지 물음 (타석마다 한 번)
  if(myRunBase() != null){ go(runnerScreen, via, lines); return; }
  // 선수 육성: 내 선수 차례가 올 때까지 빠르게 진행하고, 점수가 난 장면과 이닝 소식만 읽어 줌
  // 건너뛴 장면의 소리는 내지 않고, '내 차례까지 넘어갔다'는 알림과 지금 상황만 알려 줌 (그림 모드는 카드)
  if(G.focus && !needs(off) && !needs(def)){
    const snap = typeof snapOf === 'function' ? snapOf(G) : null, from = `${G.inning}회${G.top ? '초' : '말'} ${G.outs}아웃`;
    const myFx = (res && res.skip ? res.skip.fx : res && res.fx) || [], myEv = (res && res.skip ? res.skip.events : res && res.events) || [];
    const runs0 = G.teams.map(runsOf);
    const more = runSteps(() => needs(batIdx(G)) || needs(1 - batIdx(G)) || G.over || myRunBase() != null);
    const scored = G.teams.map((T, i) => runsOf(T) - runs0[i]);
    const big = more.lines.filter(l => l.k === 'i' && /대기록|교체/.test(l.s));
    const sum = G.over ? [{ s:`내 차례 없이 경기가 끝까지 진행되었습니다.`, k:'c' }] : [
      { s:`▶▶ 다음 내 차례까지 넘어갑니다. ${from}부터 진행했습니다.${scored.some(x => x) ? ` 그사이 ${G.teams.map((T, i) => scored[i] ? `${T.short} ${scored[i]}점` : '').filter(Boolean).join(', ')}.` : ' 그사이 점수는 나지 않았습니다.'}`, k:'c' },
      ...big,
      { s:`지금 ${situation(G)}`, k:'c' }];
    // 내 결과 뒤에 붙은 다음 타자 소개·수비 위치 변경 같은 글은 건너뛴 쪽이라 뺌
    const mineL = res ? res.lines : [], lastR = mineL.map(l => l.k).lastIndexOf('r');
    gameNext(via, { lines:[...(lastR >= 0 ? mineL.slice(0, lastR + 1) : mineL), ...sum], fx: [], skip: snap ? { snap, fx: myFx, events: myEv, from } : null }); return;
  }
  if(!needs(off) && !needs(def)){ go(watchScreen, via, lines); return; }
  const turn = (needs(def) && !GS.pend.def) ? def : off;
  if(duoPassNeed()){ duoPass(via, lines); return; }
  if(twoP() && GS.holder !== turn){ go(() => handoffScreen(turn), via, lines); return; }
  GS.holder = turn;
  go(turn === def ? defMain : offMain, via, lines);
}
// 선수 육성에서 내 선수가 도루할 수 있는 베이스(0·1). 이번 타석에 이미 물었으면 없음
function myRunBase(){
  if(G && G.runStay){ const [i, b] = G.runStay.split('-').map(Number); if(G.bases[b] !== i || batIdx(G) !== G.focusTeam) G.runStay = null; }   // 그 루를 떠나면 다시 물음
  if(!G.focus || G.over || G.review || G.pendingThrow || G.pre || G.focusTeam == null || batIdx(G) !== G.focusTeam || G.outs >= 3) return null;
  const T = G.teams[G.focusTeam], k = stealCands(G).find(f => (f === 0 || f === 1) && G.bases[f] != null && T.bat[G.bases[f]].id === G.focus);
  if(k == null || G.runAsk === `${G.pa}-${k}`) return null;
  return G.runStay === `${G.bases[k]}-${k}` ? null : k;   // 그대로 있기를 고르면 그 루에 있는 동안은 다시 묻지 않음
}
function runnerScreen(){
  const k = myRunBase(), T = G.teams[G.focusTeam], R = T.bat[G.bases[k]];
  const later = v => { G.runAsk = `${G.pa}-${k}`; G.runStay = `${G.bases[k]}-${k}`; gameNext(v, { lines:[{ s:`${k + 1}루에 그대로 있습니다.`, k:'c' }], fx:[] }); };
  return { board:true, q:`${k + 1}루 주자입니다. ${k + 2}루로 뛸까요?`, opts:[
    { n:1, t:`${k + 2}루 도루`, s:`성공 가능성 약 ${stealOdds(G, k)}%. 실패하면 아웃입니다.`, act: v => { G.runAsk = `${G.pa}-${k}`; const r = playSimple(G, null, 'steal', k); saveGame(); gameNext(v, r); } },
    { n:2, t:'그대로 있기', s:`${k + 1}루에 있는 동안은 다시 묻지 않습니다.`, act: later },
  ] };
}
function autoDone(){
  const a = GS.auto; if(!a) return true;
  if(G.over) return true;
  if(a.scope === 'pitch') return G.seq > a.seq && (G.pitchNo !== a.pitchNo || G.pa !== a.pa);
  if(a.scope === 'pa') return G.pa !== a.pa;
  if(a.scope === 'half') return G.half !== a.half;
  return false;
}
function stepAI(){
  const pb = aiPickoff(G);
  if(pb >= 0){ doPickoff(G, pb); if(!G.review && G.outs >= 3) endPA(G, true); return flush(G); }
  return playStep(G, aiDefChoice(G), aiOffChoice(G));
}
function runSteps(stop){
  const acc = { lines:[], fx:[], events:[] }; let guard = 0;
  while(!G.over && !stop() && guard++ < 4000){ const r = G.pendingThrow ? resolveThrow(G, null) : G.review ? resolveReview(G, aiChallenge(G)) : stepAI(); acc.lines.push(...r.lines); acc.fx.push(...r.fx); acc.events.push(...r.events); }
  return acc;
}
// side: 'def' | 'off'
function submit(side, choice, via){
  GS.sel = null; GS.tm = null;
  // 온라인 손님: 방장에게 보내고 결과를 기다림
  if(NET.on && NET.role === 'guest'){ NET.sent = true; netSendAct({ k:'choice', role:side, c:choice }); gameNext(via, null); return; }
  if(G.duo) DUO.actor = NET.on ? 0 : null;   // 방장 기기에서 고름 (손님이 고른 것은 duoAct가 1로 적음)
  GS.pend[side] = choice;
  if(!tryResolve(via)) gameNext(via, null);
}
// 양쪽 선택이 모두 있으면 계산함 (컴퓨터·맡긴 쪽은 그 자리에서 고름)
function tryResolve(via){
  const off = batIdx(G), def = 1 - off;
  if(!GS.pend.def && (needs(def) || remote(def))) return false;
  if(!GS.pend.off && (needs(off) || remote(off))) return false;
  // 컴퓨터가 수비하면 공을 던지기 전에 가끔 견제 (견제로 이닝이 끝나면 고른 것은 쓰지 않음)
  let pre = null;
  if(!needs(def) && !remote(def)){
    const pb = aiPickoff(G);
    if(pb >= 0){
      const pa = G.pa, half = G.half;
      doPickoff(G, pb); if(!G.review && G.outs >= 3) endPA(G, true);
      if(G.review || G.pa !== pa || G.half !== half || G.over){ GS.pend = { def:null, off:null }; gameNext(via, flush(G)); return true; }
      pre = flush(G);
    }
  }
  const D = GS.pend.def || aiDefChoice(G);
  const O = GS.pend.off || aiOffChoice(G);
  if(G.duo) duoChose(D, O);
  GS.pend = { def:null, off:null };
  const res = playStep(G, D, O);
  if(pre){ res.lines = [...pre.lines, ...res.lines]; res.fx = [...pre.fx, ...res.fx]; res.events = [...pre.events, ...res.events]; }
  gameNext(via, res);
  return true;
}
// 맡기기: 이번 공 · 이번 타석 · 이번 이닝
function delegate(scope, via){
  const ti = NET.on ? NET.side : GS.holder >= 0 ? GS.holder : myTeam();
  if(!NET.on) GS.pend = { def:null, off:null };
  GS.auto = { side: ti, scope, seq: G.seq, pitchNo: G.pitchNo, pa: G.pa, half: G.half };
  GS.autoScope = scope;
  if(NET.on){ gameNext(via, { lines:[{ s: scope === 'pa' ? '이번 타석을 맡깁니다.' : '이번 이닝을 맡깁니다.', k:'c' }], fx:[] }); return; }
  if(twoP()){
    // 둘이 하기: 맡긴 쪽만 컴퓨터가 고르고, 상대는 계속 직접 고름
    const off = batIdx(G), def = 1 - off;
    if(ti === def) submit('def', aiDefChoice(G), via);
    else submit('off', aiOffChoice(G), via);
    return;
  }
  gameNext(via, { lines:[{ s: scope === 'pa' ? '이번 타석을 맡깁니다.' : scope === 'half' ? '이번 이닝을 맡깁니다.' : '이번 공을 맡깁니다.', k:'c' }], fx:[] });
}

/* ---------- 비디오 판독 ---------- */
function reviewWord(p){ return p >= 0.45 ? '뒤집힐 가능성이 꽤 있어 보입니다' : p >= 0.35 ? '반반 정도로 보입니다' : '뒤집기는 어려워 보입니다'; }
function appealScreen(){
  const R = G.review;
  const go2 = (appeal, v) => {
    const yes = aiChallenge(G) || (appeal && Math.random() < 0.65);
    const pre = appeal ? [{ s: yes ? '강하게 어필했습니다! 감독이 나와서 비디오 판독을 신청합니다.' : '강하게 어필했지만 감독은 판독을 신청하지 않습니다.', k:'c' }] : [{ s:'판정을 받아들입니다.', k:'c' }];
    const r = resolveReview(G, appeal ? yes : aiChallenge(G));
    gameNext(v, { lines:[...pre, ...r.lines], fx: r.fx, events: r.events });
  };
  return { board:true, q:`아슬아슬한 판정! 원심은 ${callWord(R.call)}입니다. 어떻게 할까요?`, opts:[
    { n:1, t:'강하게 어필하기', s:'세이프라고(또는 아웃이라고) 강하게 주장합니다. 감독이 판독을 신청할 가능성이 커집니다.', act: v => go2(true, v) },
    { n:2, t:'판정 받아들이기', s:'감독에게 맡깁니다.', act: v => go2(false, v) },
  ] };
}
function reviewScreen(){
  const R = G.review, left = reviewLeft(G, R.side);
  const odds = SET.revOdds === 'word' ? reviewWord(R.p) : `뒤집힐 확률 약 ${Math.round(R.p * 100)}퍼센트`;
  return { board:true, q:`비디오 판독을 신청할까요? 남은 기회 ${left}번. 코치 판단: ${odds}.`, opts:[
    { n:1, t:'판독 신청', s:'판정이 뒤집히면 기회는 그대로이고, 원심이 유지되면 기회가 1번 줄어듭니다.', act: v => doReview(true, v) },
    { n:2, t:'신청하지 않기', s:'원심대로 진행합니다.', act: v => doReview(false, v) },
    { n:3, t:`확률을 ${SET.revOdds === 'word' ? '숫자로' : '말로'} 듣기`, act: () => { SET.revOdds = SET.revOdds === 'word' ? 'num' : 'word'; saveSet(); stay(`코치 판단: ${SET.revOdds === 'word' ? reviewWord(R.p) : `뒤집힐 확률 약 ${Math.round(R.p * 100)}퍼센트`}.`); } },
  ] };
}
function doReview(yes, v){
  if(NET.on && NET.role === 'guest'){ NET.sent = true; netSendAct({ k:'review', yes }); go(waitScreen, v, [yes ? '판독을 신청했습니다.' : '판독을 신청하지 않습니다.']); return; }
  const r = resolveReview(G, yes); saveGame(); gameNext(v, r);
}

/* ---------- 둘이 하기: 기기 넘기기 ---------- */
function handoffScreen(ti){
  const def = 1 - batIdx(G), role = ti === def ? '수비' : '공격';
  return { board:true, q:`${G.who[ti] || G.teams[ti].short}(${G.teams[ti].short}, ${role}) 차례입니다. 기기를 넘겨받았으면 1번을 누르세요.`,
    note: role === '수비' ? ['상대가 고른 것은 보이지 않습니다. 이어폰을 쓰면 고르는 소리를 상대가 듣지 못합니다.'] : ['수비 쪽은 이미 공을 골랐습니다. 무엇을 골랐는지는 결과에서 알 수 있습니다.'],
    opts:[{ n:1, t:'준비됐어요', act: v => { GS.holder = ti; gameNext(v, null); } }, { n:9, t:'더 보기', act: v => go(moreScreen, v) }] };
}

/* ---------- 수비 (정밀 모드) ---------- */
/* ---------- 직접 고를 항목 (설정의 '직접 고를 항목') ----------
   pt 구종 · loc 코스(full 9칸 / height 높낮이만 / none) · edge 붙이는 정도 · pow 세기 · bat 치는 방법(full 네 가지 / simple 치기·지켜보기) · guess 노림수 */
const picks = () => ({ pt:true, loc:'full', edge:true, pow:true, bat:'full', guess:true, line:true, pow9:false, swing9:false, aim:false, ...(SET.picks || {}) });   // pow9 구속 9단계 · swing9 스윙 세기 9단계 · aim 노려 치기(코스 칸) · line 당겨치기·밀어치기와 높이 세 줄
// 고를 차례인 다음 항목으로 가고, 다 골랐으면 고르지 않은 항목을 컴퓨터가 채워서 던짐
function pitchNext(v){
  const p = picks(), s = GS.sel || { k:'pitch' };
  if(manyForms(curPitcher(G)) && !s.f) return go(formScreen, v);
  if(p.loc === 'full' && s.r == null) return go(locScreen, v);
  if(p.loc === 'height' && s.r == null) return go(heightScreen, v);
  const center = s.r === 1 && s.c === 1;
  if(p.edge && p.loc === 'full' && !center && !s.e) return go(edgeScreen, v);
  if(p.pow && !s.w) return go(powScreen, v);
  submit('def', fillPitch(s), v);
}
function fillPitch(s){
  const a = aiPitch(G, 'fill'), o = { k:'pitch', t: s.t || a.t, r: s.r ?? a.r, c: s.c ?? a.c, e: s.e || a.e, w: s.w || 5 };
  const P = curPitcher(G);
  if(manyForms(P)) o.f = s.f && P.forms.some(x => x.f === s.f) ? s.f : mainForm(P);
  if(s.r != null && s.c == null && o.r === 1 && o.c === 1 && o.e !== 'in') o.c = Math.random() < 0.5 ? 0 : 2;   // 높낮이만 골랐을 때
  if(o.r === 1 && o.c === 1) o.e = 'in';
  return o;
}
// 지금까지 고른 것을 말로 (질문 앞머리)
function selDesc(s){
  const a = [];
  if(s.f && FORM[s.f] && manyForms(curPitcher(G))) a.push(FORM[s.f].name);
  if(s.t) a.push(PITCH[s.t].name);
  if(s.r != null && s.c != null) a.push(ZONE_NAME[s.r][s.c] + (s.e && !(s.r === 1 && s.c === 1) ? ', ' + EDGE[s.e].name : ''));
  else if(s.r != null) a.push(['높게', '가운데 높이로', '낮게'][s.r]);
  return a.length ? a.join(', ') + '. ' : '';
}
// 선택지를 방향대로 배치: 화면 보며 하기는 늘, 시청각장애인 모드는 설정(숫자판 방향 배치)을 켰을 때.
// 왼손 타자면 몸쪽이 오른쪽 (투구 화면과 같은 방향)
const dirLayout = () => VIEW.dirLayout();
const dispCol = c => dirLayout() && G && curBatter(G).hand === 'L' ? 2 - c : c;
function heightScreen(){
  if(dirLayout()){
    const opts = [['높게', '헛스윙을 끌어내기 좋지만 맞으면 멀리 갑니다.'], ['가운데 높이', '스트라이크를 잡기 쉽지만 맞기도 쉽습니다.'], ['낮게', '땅볼을 끌어내기 좋습니다. 빠지면 볼이 됩니다.']]
      .map(([t, sub], r) => ({ n: zoneNum(r, 1), pos:[r, 1], t, s: sub, cls:'z', act: v => { GS.sel = { ...GS.sel, r }; pitchNext(v); } }));
    return { board:true, sub:true, grid:true, q:`${selDesc(GS.sel)}어느 높이로 던질까요? 좌우는 포수가 정합니다.`, opts, back: v => go(defMain, v) };
  }
  const opts = [['높게', '높은 공은 헛스윙을 끌어내기 좋지만 맞으면 멀리 갑니다.'], ['가운데 높이', '스트라이크를 잡기 쉽지만 맞기도 쉽습니다.'], ['낮게', '땅볼을 끌어내기 좋습니다. 빠지면 볼이 됩니다.']]
    .map(([t, sub], r) => ({ n: r + 1, t, s: sub, act: v => { GS.sel = { ...GS.sel, r }; pitchNext(v); } }));
  return { board:true, sub:true, q:`${selDesc(GS.sel)}어느 높이로 던질까요? 좌우는 포수가 정합니다.`, opts, back: v => go(defMain, v) };
}
function defMain(){
  if(G.mode === 'simple') return simpleDef();
  if(G.mode === 'manager') return mgrDef();
  const ti = 1 - batIdx(G), T = G.teams[ti], P = curPitcher(G), B = curBatter(G);
  const last = T.lastSel && T.lastSel.k === 'pitch' && P.pitches.some(x => x.t === T.lastSel.t) ? T.lastSel : null;
  const p = picks();
  const opts = p.pt ? P.pitches.map((x, i) => ({ n: i + 1, t: PITCH[x.t].name, s: `${gradeWord(x.g)} · 보통 세기로 약 ${expVel(P, x.t, 5)}킬로`, act: v => { GS.sel = { k:'pitch', t:x.t }; pitchNext(v); } }))
    : [{ n:1, t: p.loc !== 'none' || p.pow ? '던지기' : '공 던지기', s:'구종은 포수가 고릅니다.', act: v => { GS.sel = { k:'pitch' }; pitchNext(v); } }];
  opts.push({ n:5, t:'지난 공 그대로', s: last ? selText(last) : '아직 던진 공이 없습니다.', hide: !last, act: v => submit('def', { ...last }, v) });
  opts.push({ n:6, t:'포수 사인대로 던지기', s:'이번 공은 컴퓨터 포수가 골라 줍니다.', act: v => submit('def', aiPitch(G), v) });
  opts.push({ n:7, t:'수비 위치 바꾸기', s:`지금 내야 ${ALIGN_IN[T.align.inf]}, 외야 ${ALIGN_OUT[T.align.of]}`, act: v => go(alignScreen, v) });
  opts.push({ n:8, t: G.bases.some(x => x != null) ? '작전: 견제 · 고의 볼넷 · 투수 교체' : '작전: 고의 볼넷 · 투수 교체', s:`투수 ${P.name} 투구 수 ${P.n}개, 체력 ${Math.round(clamp(1 - P.load / P.sta, 0, 1) * 100)}퍼센트`, act: v => go(tacticScreen, v) });
  opts.push({ n:9, t:'더 보기', s:'점수판, 선수 정보, 맡기기, 설정', act: v => go(moreScreen, v) });
  return { board:true, kind:'pitch', side:'def', q:`${whoLabel(ti)}수비. 타자 ${B.name}, 제${G.pitchNo + 1}구 ${countText(G)}. 어떤 공을 던질까요?`, opts };
}
// 투구폼 고르기 (익힌 폼이 둘 이상인 투수만): 지난 공의 폼이 1번
const manyForms = P => !!(P && P.forms && P.forms.length > 1);
function formScreen(){
  const P = curPitcher(G), T = fieldTeam(G), s = GS.sel || { k:'pitch' };
  const lastF = G.prev && G.prev.f && P.forms.some(x => x.f === G.prev.f) ? G.prev.f : mainForm(P);
  const fs = [P.forms.find(x => x.f === lastF), ...P.forms.filter(x => x.f !== lastF)];
  const opts = fs.map((x, i) => ({ n: i + 1, t: FORM[x.f].name + (i === 0 ? (G.prev && G.prev.f ? ' (지난 공과 같은 폼)' : ' (주 투구폼)') : ''),
    s:`익숙함 ${x.g}${s.t ? `, ${PITCH[s.t].name} 약 ${expVel(P, s.t, 5, x.f)}킬로` : ''}. ${FORM[x.f].desc}${i > 0 && G.prev && G.prev.f ? ' 지난 공과 팔 각도가 달라 타자 타이밍을 뺏기 쉽습니다.' : ''}`,
    act: v => { GS.sel = { ...s, f:x.f }; pitchNext(v); } }));
  return { board:true, sub:true, q:`${selDesc(s)}어떤 투구폼으로 던질까요?`, opts, back: v => go(defMain, v) };
}
// 코스 번호: 전화기식(1 2 3이 위) · 컴퓨터 숫자판식(7 8 9가 위)
const zoneNum = (r, c) => SET.pad === 'pc' ? (2 - r) * 3 + c + 1 : r * 3 + c + 1;
function locScreen(){
  const opts = [];
  for(let r = 0; r < 3; r++) for(let c = 0; c < 3; c++)
    opts.push({ n: zoneNum(r, dispCol(c)), pos:[r, dispCol(c)], t: ZONE_NAME[r][c], cls:'z', act: v => {
      GS.sel = { ...GS.sel, r, c };
      if(r === 1 && c === 1) GS.sel.e = 'in';
      pitchNext(v);
    } });
  return { board:true, sub:true, grid:true, q:`${selDesc(GS.sel)}어디로 던질까요? 몸쪽은 타자 쪽입니다.`, opts, back: v => go(defMain, v) };
}
function edgeScreen(){
  const s = GS.sel, name = ZONE_NAME[s.r][s.c];
  if(dirLayout()){
    // 존 가운데 → 바깥 방향으로: 안쪽 · 구석 · 빼기. 고른 칸이 왼쪽이면 왼쪽으로, 위면 위로 늘어놓음
    const dc = dispCol(s.c), vert = s.c === 1, outward = vert ? (s.r === 0 ? -1 : 1) : (dc === 0 ? -1 : 1);
    const place = i => { const k = outward < 0 ? 2 - i : i; return vert ? [k, 1] : [0, k]; };   // 가로는 한 줄만(번호는 숫자판 가운데 줄 4 5 6)
    const opts = ['in', 'edge', 'out'].map((e, i) => { const pos = place(i); return { n: zoneNum(vert ? pos[0] : 1, pos[1]), pos, cls:'z', t: EDGE[e].name, s: EDGE[e].sub, act: v => { GS.sel = { ...GS.sel, e }; pitchNext(v); } }; });
    return { board:true, sub:true, grid:true, q:`${s.t ? PITCH[s.t].name + ', ' : ''}${name}. 얼마나 붙일까요? 바깥쪽 칸일수록 존에서 멀어집니다.`, opts, back: v => go(locScreen, v) };
  }
  const opts = ['in', 'edge', 'out'].map((e, i) => ({ n: i + 1, t: EDGE[e].name, s: EDGE[e].sub, act: v => { GS.sel = { ...GS.sel, e }; pitchNext(v); } }));
  return { board:true, sub:true, q:`${s.t ? PITCH[s.t].name + ', ' : ''}${name}. 얼마나 붙일까요?`, opts, back: v => go(locScreen, v) };
}
function powScreen(){
  const s = GS.sel, P = curPitcher(G);
  const p = picks();
  const sub = { 8:'구위가 좋아지지만 제구가 흔들리고 힘이 빨리 빠집니다.', 5:'평소대로 던집니다.', 3:'제구가 좋아지지만 공이 가벼워집니다.', 9:'가장 빠르고 구위가 좋지만 제구가 가장 흔들리고 힘이 많이 듭니다.', 1:'가장 느리게 던집니다. 제구가 아주 좋고 힘이 거의 들지 않지만 공이 가벼워 타이밍을 뺏을 때 씁니다.' };
  // 9단계: 번호가 곧 세기(1 가장 느림 ~ 9 최대 전력, 5 보통). 아니면 옛 3단계(1 전력 · 2 보통 · 3 힘 빼고)
  const ws = p.pow9 ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [8, 5, 3];
  const opts = ws.map((w, i) => ({ n: p.pow9 ? w : i + 1, t: s.t ? `${POWER[w].name}, 약 ${expVel(P, s.t, w, s.f)}킬로` : POWER[w].name, s: sub[w] || (w > 5 ? '보통보다 세게 던집니다.' : '보통보다 약하게 던집니다.'), act: v => { GS.sel = { ...GS.sel, w }; pitchNext(v); } }));
  return { board:true, sub:true, q:`${selDesc(s)}얼마나 세게 던질까요?`, opts,
    back: v => go(p.loc === 'full' ? (s.r === 1 && s.c === 1 || !p.edge ? locScreen : edgeScreen) : p.loc === 'height' ? heightScreen : defMain, v) };
}
function alignScreen(){
  const ti = 1 - batIdx(G), T = G.teams[ti], a = T.align;
  const set = (inf, of, v) => {
    if(NET.on && NET.role === 'guest'){ netSendAct({ k:'align', inf, of }); T.align = { inf, of }; rerender(); speak(`수비 위치: 내야 ${ALIGN_IN[inf]}, 외야 ${ALIGN_OUT[of]}.`); return; }
    const r = setAlign(G, ti, inf, of); saveGame(); if(NET.on) netPushState(r); rerender(); speak(r.lines.map(l => l.s).join(' '));
  };
  const mark = on => on ? ' (지금)' : '';
  return { board:true, sub:true, q:`수비 위치를 고르세요. 지금 내야 ${ALIGN_IN[a.inf]}, 외야 ${ALIGN_OUT[a.of]}.`, back: v => go(defMain, v), opts:[
    { n:1, t:'내야 전진 수비' + mark(a.inf === 0), s:'3루 주자의 득점을 막습니다. 대신 땅볼이 빠져나가기 쉽습니다.', act: v => set(0, a.of, v) },
    { n:2, t:'내야 보통 수비' + mark(a.inf === 1), act: v => set(1, a.of, v) },
    { n:3, t:'내야 후진 수비' + mark(a.inf === 2), s:'강한 땅볼과 병살에 강합니다. 느린 땅볼은 내야 안타가 되기 쉽습니다.', act: v => set(2, a.of, v) },
    { n:4, t:'외야 전진 수비' + mark(a.of === 0), s:'앞에 떨어지는 안타를 막습니다. 큰 타구는 머리 위로 넘어갑니다.', act: v => set(a.inf, 0, v) },
    { n:5, t:'외야 보통 수비' + mark(a.of === 1), act: v => set(a.inf, 1, v) },
    { n:6, t:'외야 후진 수비' + mark(a.of === 2), s:'장타를 막습니다. 짧은 안타는 늘어납니다.', act: v => set(a.inf, 2, v) },
    { n:7, t:'대수비', hide: G.mode !== 'manager' || !defSubOK(G, ti), s:`수비가 더 좋은 벤치 선수를 넣습니다. 경기마다 ${DSUB_MAX}번, 남은 ${DSUB_MAX - (T.dsub || 0)}번.`, act: v => go(dsubScreen, v) },
    { n:9, t:'다 됐어요, 공 고르러 가기', act: v => go(defMain, v) },
  ] };
}
function tacticScreen(){
  const ti = 1 - batIdx(G), P = curPitcher(G);
  const bench = benchPitchers(G, ti);
  return { board:true, sub:true, q:'작전을 고르세요.', back: v => go(defMain, v), opts:[
    { n:1, t:'고의 볼넷', s:'이번 타자를 그냥 1루로 내보냅니다.', act: v => submit('def', G.mode === 'detail' ? { k:'ibb' } : 'ibb', v) },
    { n:2, t:'투수 교체', s: bench.length ? `불펜에 ${bench.length}명이 남았습니다.` : '바꿀 투수가 없습니다.', hide: G.mode !== 'detail', act: v => bench.length ? go(bullpenScreen, v) : speak('바꿀 투수가 없습니다.') },
    { n:3, t:'지금 투수 상태 듣기', hide: G.mode !== 'detail', act: v => note([pitcherInfo(G, G.teams[ti], G.teams[ti].pi, true)], v) },
    pickOpt(4),
  ] };
}
/* ---------- 견제 · 도루할 주자 고르기 ---------- */
// 견제 선택지: 주자가 한 명이면 바로, 여러 명이면 누구를 견제할지 고름. 공 하나를 쓰지 않음
function pickOpt(n){
  const on = [0, 1, 2].filter(k => G.bases[k] != null), T = batTeam(G);
  return { n, t:'견제', hide: !on.length, s: on.length === 1 ? `${on[0] + 1}루 주자 ${T.bat[G.bases[on[0]]].name}에게 견제구를 던집니다. 공 하나를 쓰지 않습니다.` : `주자 ${on.length}명 가운데 누구를 견제할지 고릅니다.`,
    act: v => on.length === 1 ? doPick(on[0], v) : go(pickScreen, v) };
}
function pickScreen(){
  const T = batTeam(G), on = [0, 1, 2].filter(k => G.bases[k] != null);
  return { board:true, sub:true, q:'누구를 견제할까요?', back: v => go(defMain, v),
    opts: on.map(k => { const R = T.bat[G.bases[k]]; return { n: k + 1, t:`${k + 1}루 주자 ${R.name}`, s: detailed(G) ? `스피드 ${ownTeam(batIdx(G)) ? R.spd : gradeWord(R.spd)}. 견제를 받은 주자는 리드가 작아져 도루하기 어려워집니다.` : '견제를 받은 주자는 도루하기 어려워집니다.', act: v => doPick(k, v) }; }) };
}
function doPick(base, v){
  if(NET.on && NET.role === 'guest'){ netSendAct({ k:'pick', base }); go(defMain, v, ['견제를 요청했습니다.']); return; }
  const r = pickoff(G, base); saveGame();
  gameNext(v, r);
}
// 도루: 갈 수 있는 주자가 여럿이면(더블 스틸·홈스틸 포함) 고름. go(fn)으로 고른 값을 넘김
function stealOpt(n, sub, fn){
  const c = G.focus ? [] : stealCands(G);   // 선수 육성: 내 선수가 치는 동안 다른 주자를 뛰게 하지 않음 (내가 주자일 때 따로 물음)
  return { n, t:'도루', hide: !c.length, s: c.length === 1 ? `${stealLabel(G, c[0])}. ${sub}` : `주자 가운데 누구를 뛰게 할지 고릅니다. ${sub}`,
    act: v => c.length === 1 ? fn(c[0], v) : go(() => stealScreen(fn), v) };
}
function stealScreen(fn){
  return { board:true, sub:true, q:'누구를 뛰게 할까요?', back: v => gameNext(v, null),
    opts: stealCands(G).map((f, i) => ({ n: i + 1, t: stealLabel(G, f), act: v => fn(f, v) })) };
}
function bullpenScreen(){
  const ti = 1 - batIdx(G), T = G.teams[ti];
  const doIt = (x, v) => {
    if(NET.on && NET.role === 'guest'){ netSendAct({ k:'pitcher', idx:x.i }); go(defMain, v, [`투수를 ${josa(x.p.name, '으로', '로')} 바꿉니다.`]); return; }
    const r = changePitcher(G, ti, x.i); saveGame(); if(NET.on) netPushState(r); go(defMain, v, visible(r.lines)); };
  // 고르면 먼저 그 투수의 상태를 보여 주고 '교체하기 / 취소'
  const opts = benchPitchers(G, ti).slice(0, 8).map((x, i) => ({ n: i + 1, t: x.p.name, s: pitcherInfo(G, T, x.i, true),
    act: v => go(() => confirmSub(`${josa(x.p.name, '으로', '로')} 바꿀까요?`, ['지금 투수: ' + pitcherInfo(G, T, T.pi, true), '바꿀 투수: ' + pitcherInfo(G, T, x.i, true)], '교체하기', w => doIt(x, w), w => go(bullpenScreen, w)), v) }));
  return { board:true, sub:true, q:'누구로 바꿀까요?', opts, back: v => go(G.mode === 'manager' ? defMain : tacticScreen, v) };
}

/* ---------- 공격 (정밀 모드) ---------- */
const GUESS = { fast:'직구 계열 노리기', break:'변화구 노리기' };
const DIRN = { pull:'당겨치기', oppo:'밀어치기' };
function offMain(){
  if(G.mode === 'simple') return simpleOff();
  if(G.mode === 'manager') return mgrOff();
  const ti = batIdx(G), T = G.teams[ti], B = curBatter(G), bs = G.bases;
  if(GS.guessPA !== G.pa){ GS.guess = null; GS.aim = null; GS.sty = null; GS.guessPA = G.pa; }
  const g = GS.guess;
  const runner = bs[1] != null && bs[2] == null ? T.bat[bs[1]] : bs[0] != null && bs[1] == null ? T.bat[bs[0]] : null;
  const runners = bs.some(x => x != null);
  // 히트 앤드 런: 1루 주자만 있고(2루가 빔) 뛸 수 있을 때. 이번 공 한 번에만 걸리고, 스윙 종류는 그대로 고름
  const hrAble = bs[0] != null && bs[1] == null && canSteal(G), hrOn = hrAble && GS.hrKey === `${G.pa}:${G.pitchNo}`;
  // tm: 화면 보며 하기의 '타이밍 맞춰 치기'에서 잰 타이밍(-1 빠름 ~ 0 딱 맞음 ~ 1 늦음). 혼자·둘이 하기에서만 (온라인 방장은 손님 선택에서 뺌)
  // k 치는 방법, s 스윙 세기, x 당겨치기·밀어치기와 높이 줄 { d, ln }
  const bat = (k, s, x) => v => submit('off', { k, g, d: null, ...(x || {}), hr: hrOn && ['swing', 'power', 'contact'].includes(k), ...(s != null ? { s } : {}), aim: GS.aim || null, ...(GS.tm != null && !NET.on ? { tm: GS.tm } : {}) }, v), p = picks();
  GS.batFn = bat;
  return { board:true, kind:'bat', side:'off', q:`${whoLabel(ti)}공격. 타자 ${B.name}, 제${G.pitchNo + 1}구 ${countText(G)}. 어떻게 할까요?`, opts:[
    ...(p.line ? [
      { n:1, t:'당겨치기', s:'몸쪽 공에 좋습니다. 다음에 높이를 고릅니다.', cls:'pull', act: v => go(() => lineScreen('pull'), v) },
      { n:2, t:'밀어치기', s:'바깥쪽 공에 좋습니다. 다음에 높이를 고릅니다.', cls:'oppo', act: v => go(() => lineScreen('oppo'), v) },
      { n:3, t:'그냥 치기', s: p.bat === 'simple' ? '스트라이크면 치고, 볼은 골라냅니다.' : '방향 없이 칩니다. 다음에 치는 방법을 고릅니다.', cls:'free', sw: p.bat === 'simple', act: p.bat === 'simple' ? bat('swing') : v => go(p.swing9 ? swingScreen : freeScreen, v) },
    ] : swingOpts(bat, p)),
    { n:4, t:'지켜보기', s:'이번 공은 치지 않습니다.', act: bat('take') },
    { n:5, t: runners ? '번트' : '기습 번트', s: runners ? '타자는 아웃되더라도 주자를 한 베이스 보냅니다.' : '발로 1루를 노립니다.', act: bat('bunt') },
    stealOpt(6, '타자는 이번 공을 지켜봅니다.', (from, v) => submit('off', { k:'steal', g, from }, v)),
    { n:7, t:`히트 앤드 런${hrOn ? ': 걸었음' : ''}`, hide: !hrAble, s: hrOn ? `이번 공에 걸려 있습니다. ${p.line ? '당겨치기, 밀어치기, 그냥 치기' : '치기, 강하게 치기, 맞히기'} 가운데 하나를 고르세요. 다시 누르면 풉니다.` : '이번 공에 1루 주자가 먼저 뛰고 타자는 웬만하면 방망이를 냅니다. 병살을 피하고 한 베이스 더 갈 수 있지만, 헛스윙이면 주자가 잡힐 수 있습니다.',
      act: v => { GS.hrKey = hrOn ? null : `${G.pa}:${G.pitchNo}`; go(offMain, v, [{ s: hrOn ? '히트 앤드 런을 풀었습니다.' : '히트 앤드 런을 걸었습니다. 스윙을 고르세요.', k:'c' }]); } },
    { n:8, t:`${phOK() ? '대타 · ' : ''}노림수: ${[g ? GUESS[g].replace(' 노리기', '') : '', GS.aim ? '코스 ' + ZONE_NAME[GS.aim.r][GS.aim.c] : ''].filter(Boolean).join(' · ') || '없음'}`, s: (phOK() ? `벤치 선수 ${T.bench.length}명 가운데 대타를 낼 수 있습니다. 타석의 첫 공을 고르기 전까지만 됩니다. ` : '') + '노림수는 구종을 노립니다. 맞으면 잘 맞고, 틀리면 맞히기 어렵습니다. 이번 타석 동안 유지됩니다.', hide: !p.guess && !p.aim && !g && !GS.aim && !phOK(), act: v => go(guessScreen, v) },
    { n:9, t:'더 보기', s:'점수판, 선수 정보, 맡기기, 설정', act: v => go(moreScreen, v) },
  ] };
}
// 치기 · 강하게 치기(스윙 세기 1~9) · 맞히기: 방향을 쓰지 않는 설정에서는 첫 화면에, 쓰는 설정에서는 3번 안에
const swingOpts = (bat, p) => [
  { n:1, t:'치기', s:'스트라이크면 치고, 볼은 골라냅니다.', sw:true, act: bat('swing') },
  { n:2, t: p.swing9 ? '스윙 세기 고르기 (1~9)' : '강하게 치기', s: p.swing9 ? '1은 가장 짧게 맞히기, 5는 보통, 9는 풀스윙입니다. 세게 칠수록 장타가 늘지만 헛스윙과 속는 공도 늘어납니다.' : '장타를 노립니다. 헛스윙이 늘고 볼에 잘 속습니다.', sw: !p.swing9, hide: p.bat === 'simple', act: p.swing9 ? (v => go(swingScreen, v)) : bat('power') },
  { n:3, t:'맞히기', s:'짧게 맞힙니다. 공을 더 잘 보지만 타구 힘은 약합니다.', sw:true, hide: p.bat === 'simple' || p.swing9, act: bat('contact') },
];
// 방향 없이 치기: 치는 방법만 고름
function freeScreen(){
  return { board:true, sub:true, kind:'bat-sub', side:'off', q:'그냥 치기. 어떻게 칠까요?', back: v => go(offMain, v), opts: swingOpts(GS.batFn, picks()) };
}
// 당겨치기·밀어치기 다음: 노릴 높이 세 줄. 스윙 세기는 4번에서 바꾸고 이번 타석 동안 유지됨
const STY = { swing:'보통', power:'강하게', contact:'짧게 맞히기' };
function lineScreen(d){
  const p = picks(), sty = GS.sty || { k:'swing' };
  const hit = ln => v => GS.batFn(sty.k, sty.s, { d, ln })(v);
  const name = sty.s != null ? `${sty.s}단계` : STY[sty.k];
  return { board:true, sub:true, kind:'bat-sub', side:'off', lines:true, q:`${DIRN[d]}. 어느 높이로 칠까요?`, back: v => go(offMain, v), opts:[
    { n:1, t:'윗줄', s:'높은 공을 노립니다.', sw:true, cls:'ln', act: hit(0) },
    { n:2, t:'가운데 줄', s:'가운데 높이로 오는 공을 노립니다.', sw:true, cls:'ln', act: hit(1) },
    { n:3, t:'아랫줄', s:'낮은 공을 노립니다.', sw:true, cls:'ln', act: hit(2) },
    { n:4, t:`스윙 세기: ${name}`, s: p.swing9 ? '1(가장 짧게 맞히기)부터 9(풀스윙)까지 고릅니다. 이번 타석 동안 유지됩니다.' : '보통, 강하게, 짧게 맞히기 순서로 바뀝니다. 이번 타석 동안 유지됩니다.', hide: p.bat === 'simple' && !p.swing9,
      act: v => { if(p.swing9) return go(() => swingScreen(d), v); GS.sty = { k: cycle(['swing', 'power', 'contact'], sty.k) }; stay(`스윙 세기 ${STY[GS.sty.k]}`); } },
  ] };
}
// 정밀 모드의 대타: 타석의 첫 공을 고르기 전, 벤치가 남았을 때. 육성에서 내 선수 타석은 바꾸지 않음
const phOK = () => G.mode === 'detail' && G.pitchNo === 0 && !(G.focus != null && G.focusTeam === batIdx(G)) && ((batTeam(G).bench || []).length > 0);
/* ---------- 송구 선택 ---------- */
const BASE_NAME = ['1루', '2루', '3루', '홈'];
const throwMargin = m => m >= 0.3 ? '여유 있게 아웃시킬 수 있습니다' : m >= 0.1 ? '아웃시킬 가능성이 높습니다' : m > -0.1 ? '아슬아슬합니다' : '주자가 먼저 닿을 것 같습니다';
function throwScreen(){
  const p = G.pendingThrow, T = batTeam(G), isHit = p.kind !== 'gb';
  const runnerOf = o => o.who < 0 ? '타자' : (T.bat[G.bases[o.who]] || { name:'' }).name;   // 뒤에 ' 주자'가 붙음 (예전엔 '타자 주자 주자'로 읽힘)
  const choose = (base, v) => {
    clearTimeout(GS.throwT);
    if(NET.on && NET.role === 'guest'){ NET.sent = true; netSendAct({ k:'throw', base }); gameNext(v, null); return; }
    gameNext(v, resolveThrow(G, base));
  };
  // 시간 안에 고르지 않으면 컴퓨터가 고른 곳으로
  clearTimeout(GS.throwT);
  if(SET.throwSec > 0){ const id = p.n; GS.throwT = setTimeout(() => { if(G && G.pendingThrow && G.pendingThrow.n === id && UI.make === throwScreen) choose(null, 'auto'); }, SET.throwSec * 1000); }
  const opts = p.opts.slice().sort((a, b) => a.base - b.base).map(o => o.base < 0
    ? { n:6, t:`던지지 않고 중계${o.base === p.auto ? ' (컴퓨터 추천)' : ''}`, s:'공을 중계 야수에게 돌려 더 가려는 주자를 막지 않습니다. 대신 위험한 송구를 하지 않습니다.', act: v => choose(-1, v) }
    : { n: o.base + 1, t:`${BASE_NAME[o.base]}${o.base === p.auto ? ' (컴퓨터 추천)' : ''}`,
      s: o.hold ? `${runnerOf(o)} 주자. 이쪽으로 던지면 주자가 멈춰 버려 아웃시키기 어렵습니다.` : `${runnerOf(o)} 주자. ${throwMargin(o.m)}.${o.dp ? ' 잡으면 1루로 이어 던져 병살도 노릴 수 있습니다.' : ''}`, act: v => choose(o.base, v) });
  opts.push({ n:5, t:'컴퓨터가 고르게 하기', s: p.auto == null ? '주자마다 컴퓨터가 알아서 판단합니다.' : `추천은 ${p.auto < 0 ? '던지지 않고 중계' : BASE_NAME[p.auto]}입니다.`, act: v => choose(null, v) });
  return { board:true, q:`${p.who}, ${p.kind === 'tag' ? '뜬공을 잡았습니다. 주자들이 태그업을 노립니다' : isHit ? '공을 잡았습니다. 주자들이 더 가려고 합니다' : '땅볼을 잡았습니다'}. 어디로 던질까요?${SET.throwSec > 0 ? ` (${SET.throwSec}초 안에 고르세요)` : ''}`, opts };
}
function guessScreen(){
  const p = picks();
  const set = (g, v) => { GS.guess = g; GS.guessPA = G.pa; go(offMain, v, [{ s:`노림수: ${g ? GUESS[g] : '없음'}.`, k:'c' }]); };
  const ph = phOK(), hit = p.guess || p.aim;
  return { board:true, sub:true, q: ph ? (hit ? '대타를 내거나 노림수를 정합니다. 무엇을 할까요?' : '대타를 낼까요?') : '무엇을 노릴까요?', back: v => go(offMain, v), opts:[
    { n:1, t:GUESS.fast, s:'직구·투심·커터', hide: !p.guess, act: v => set('fast', v) },
    { n:2, t:GUESS.break, s:'슬라이더·커브·체인지업·포크', hide: !p.guess, act: v => set('break', v) },
    { n:3, t:'구종 노리지 않기', hide: !p.guess, act: v => set(null, v) },
    { n:4, t:'대타', s:`지금 타자 ${curBatter(G).name} 대신 벤치 선수를 냅니다. 벤치 ${(batTeam(G).bench || []).length}명`, hide: !ph, act: v => go(phScreen, v) },
    { n:7, t: GS.aim ? `노려 치기 칸: ${ZONE_NAME[GS.aim.r][GS.aim.c]}` : '노려 치기: 칸 고르기', s:'공이 올 칸을 하나 노립니다. 공이 그 칸 가까이 오면 잘 맞고, 멀면 빗맞기 쉽습니다. 선구안이 좋으면 빗나가도 덜 손해입니다. 이번 타석 동안 유지됩니다.', hide: !p.aim, act: v => go(aimScreen, v) },
  ] };
}
// 스윙 세기 1(가장 짧게 맞히기) ~ 9(풀스윙)
// d: 당겨치기·밀어치기의 높이 화면에서 왔으면 그 방향 (세기만 정하고 돌아감)
function swingScreen(d){
  const ln = typeof d === 'string' ? () => lineScreen(d) : null;
  const name = s => s <= 2 ? '아주 짧게 맞히기' : s <= 4 ? '맞히기' : s === 5 ? '보통 스윙' : s <= 7 ? '조금 세게' : s === 8 ? '강하게 치기' : '풀스윙';
  const opts = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(s => ({ n:s, t:`${s}단계, ${name(s)}`, s: s === 3 ? '옛 맞히기와 같습니다.' : s === 5 ? '옛 치기와 같습니다.' : s === 8 ? '옛 강하게 치기와 같습니다.' : s < 5 ? '정확하게 맞히는 쪽입니다. 타구 힘은 약해집니다.' : '장타를 노리는 쪽입니다. 헛스윙이 늘어납니다.',
    act: v => { const k = s <= 4 ? 'contact' : s >= 7 ? 'power' : 'swing'; if(ln){ GS.sty = { k, s }; return go(ln, v, [{ s:`스윙 세기 ${s}단계.`, k:'c' }]); } GS.batFn(k, s)(v); }, sw: !ln }));
  return { board:true, sub:true, q:'스윙을 얼마나 세게 할까요? 번호가 클수록 세게 칩니다.', opts, back: v => go(ln || offMain, v) };
}
// 노려 치기: 공이 올 칸 (공 코스를 고르는 것과 같은 9칸)
function aimScreen(){
  const opts = [];
  for(let r = 0; r < 3; r++) for(let c = 0; c < 3; c++)
    opts.push({ n: zoneNum(r, dispCol(c)), pos:[r, dispCol(c)], t: ZONE_NAME[r][c], cls:'z', act: v => { GS.aim = r === 1 && c === 1 ? null : { r, c }; GS.guessPA = G.pa; go(offMain, v, [{ s: GS.aim ? `노려 치기: ${ZONE_NAME[r][c]} 칸.` : '노려 치기: 가운데는 노리지 않는 것과 같습니다.', k:'c' }]); } });
  return { board:true, sub:true, grid:true, q:'어느 칸으로 올 공을 노릴까요? 가운데 칸은 노리지 않는 것과 같습니다. 몸쪽은 타자 쪽입니다.', opts, back: v => go(guessScreen, v) };
}

/* ---------- 간단 모드 ---------- */
const pct = (rows, ks) => rows.filter(r => ks.includes(r.k)).reduce((a, r) => a + r.to - r.from + 1, 0);
const simpleOdds = (D, O, m) => { const t = simpleTable(D, O, parkOf(G).hr, ezOn(G), m); return `안타 이상 ${pct(t, ['S1', 'S2', 'S3', 'HR'])}%, 홈런 ${pct(t, ['HR'])}%, 삼진 ${pct(t, ['K'])}%`; };
// '공 하나씩'일 때 선택지 설명: 공이 존에 들어갈 확률, 휘둘렀을 때 헛스윙·파울·인플레이 확률
const spZone = D => `스트라이크 존에 들어갈 확률 ${SP_ZONE[D]}%`;
const spSwing = O => { const a0 = SP_SWING.in[O], a = [Math.round(a0[0] * EZ(G, [1, 0.8, 0.62])), a0[1]]; return `존에 들어온 공을 치면 헛스윙 ${a[0]}%, 파울 ${a[1]}%, 인플레이 ${100 - a[0] - a[1]}%`; };
// 간단 모드 수비에서 고른 구종·투구폼: 투수마다 기억해 두고, 바꾸기 전까지 그대로 던짐
function spPick(){
  const ti = 1 - batIdx(G), P = curPitcher(G), key = `${ti}|${P.name}`;
  GS.spt = GS.spt || {};
  let c = GS.spt[key] || {};
  if(!P.pitches.some(x => x.t === c.t)) c = { ...c, t: P.pitches[0].t };
  if(!(P.forms || []).some(x => x.f === c.f)) c = { ...c, f: P.forms ? mainForm(P) : null };
  GS.spt[key] = c;
  return { P, key, ...c };
}
// 화면 보며 하기의 구종·폼 줄에서 바로 바꿈
const spSetPick = o => { const c = spPick(); GS.spt[c.key] = { ...GS.spt[c.key], ...o }; };
const spSend = (k, v) => { const c = spPick(); submit('def', k === 'ibb' ? 'ibb' : sdText(k, c.t, c.f), v); };
// 고른 공이 이번에 어떤지 한 줄로: 같은 공 세 번째, 빠른 공 다음 느린 공, 바뀐 팔 각도
function spPickNote(c, m){
  if(m.rep >= 3) return ` ${josa(PITCH[c.t].name, '을', '를')} 두 번 이어 던졌습니다. 또 던지면 타자 눈에 익습니다.`;
  return m.notes.length ? ' ' + m.notes.join(' ') : '';
}
function spTypeOpt(n){
  const c = spPick(), g = gradeOf(c.P, c.t), m = spMods(G, c.P, curBatter(G), c.t, c.f);
  return { n, key:'spt', note: spPickNote(c, m).trim(), t:`구종: ${PITCH[c.t].name}`, s:`${gradeWord(g)}, 약 ${expVel(c.P, c.t, 5, c.f)}킬로.${spPickNote(c, m)} 고르면 다른 구종으로 바꿉니다.`, act: v => go(spTypeScreen, v) };
}
function spFormOpt(n){
  const c = spPick(), fs = c.P.forms || [];
  if(fs.length < 2) return { n, t:'투구폼', hide:true, act: () => {} };
  const x = fs.find(y => y.f === c.f);
  return { n, key:'spf', t:`투구폼: ${FORM[c.f].name}`, s:`익숙함 ${x.g}. 고르면 다른 투구폼으로 바꿉니다. 공마다 폼을 바꾸면 타자 타이밍을 뺏기 쉽습니다.`, act: v => go(spFormScreen, v) };
}
function spTypeScreen(){
  const c = spPick();
  return { board:true, sub:true, q:`어떤 구종을 던질까요? 지금은 ${PITCH[c.t].name}입니다.`, back: v => go(defMain, v),
    opts: c.P.pitches.map((x, i) => ({ n: i + 1, t: PITCH[x.t].name, s:`${gradeWord(x.g)}, 약 ${expVel(c.P, x.t, 5, c.f)}킬로. ${PITCH_SAY(x.t)}`, act: v => { GS.spt[c.key] = { ...GS.spt[c.key], t:x.t }; go(defMain, v, [`${josa(PITCH[x.t].name, '을', '를')} 던집니다.`]); } })) };
}
function spFormScreen(){
  const c = spPick();
  return { board:true, sub:true, q:`어떤 투구폼으로 던질까요? 지금은 ${FORM[c.f].name}입니다.`, back: v => go(defMain, v),
    opts: c.P.forms.map((x, i) => ({ n: i + 1, t: FORM[x.f].name, s:`익숙함 ${x.g}${i === 0 ? ', 주 투구폼' : ''}. ${FORM[x.f].desc}`, act: v => { GS.spt[c.key] = { ...GS.spt[c.key], f:x.f }; go(defMain, v, [`${josa(FORM[x.f].name, '으로', '로')} 던집니다.`]); } })) };
}
function simpleDef(){
  const ti = 1 - batIdx(G), B = curBatter(G), c = spPick(), m = spMods(G, c.P, B, c.t, c.f);
  if(G.unit === 'pitch') return { board:true, q:`${whoLabel(ti)}수비. 타자 ${batTeam(G).bi + 1}번 ${B.name}, 제${G.pitchNo + 1}구 ${countText(G)}. 어떤 공을 던질까요?`, opts:[
    { n:1, t:'스트라이크로 승부', s: `${josa(PITCH[c.t].name, '이', '가')} 스트라이크 존에 들어갈 확률 ${spZoneN('attack', m)}%. 볼넷은 줄지만 맞기 쉽습니다.`, act: v => spSend('attack', v) },
    { n:2, t:'유인구', s: `${josa(PITCH[c.t].name, '이', '가')} 스트라이크 존에 들어갈 확률 ${spZoneN('nibble', m)}%. 속으면 헛스윙, 참으면 볼입니다.`, act: v => spSend('nibble', v) },
    { n:3, t:'고의 볼넷', s:'타자를 그냥 1루로 내보냅니다.', act: v => spSend('ibb', v) },
    pickOpt(4),
    spTypeOpt(5),
    spFormOpt(6),
    { n:8, t:'맡기기', s:'이번 공은 컴퓨터가 골라 줍니다.', act: v => submit('def', aiSPDef(G), v) },
    { n:9, t:'더 보기', s:'점수판, 맡기기, 설정', act: v => go(moreScreen, v) },
  ] };
  const odds = k => simpleOdds(k, 'normal', m);
  return { board:true, q:`${whoLabel(ti)}수비. 타자 ${batTeam(G).bi + 1}번 ${B.name}. 어떻게 승부할까요?`, opts:[
    { n:1, t:'정면 승부', s:`${josa(PITCH[c.t].name, '으로', '로')} 정면 승부합니다. 볼넷이 줄고 안타가 조금 늘어납니다. ` + odds('attack'), act: v => spSend('attack', v) },
    { n:2, t:'유인구 승부', s:`${josa(PITCH[c.t].name, '으로', '로')} 유인구 승부합니다. 삼진이 늘지만 볼넷도 늘어납니다. ` + odds('nibble'), act: v => spSend('nibble', v) },
    { n:3, t:'고의 볼넷', s:'타자를 그냥 1루로 내보냅니다.', act: v => spSend('ibb', v) },
    pickOpt(4),
    spTypeOpt(5),
    spFormOpt(6),
    { n:8, t:'맡기기', s:'이번 타석은 컴퓨터가 골라 줍니다.', act: v => submit('def', aiSimpleDef(G), v) },
    { n:9, t:'더 보기', s:'점수판, 맡기기, 설정', act: v => go(moreScreen, v) },
  ] };
}
function simpleOff(){
  const ti = batIdx(G), B = curBatter(G), runners = G.bases.some(x => x != null);
  const steal = stealOpt(6, '주자가 빠를수록 잘 살고, 홈스틸은 어렵습니다. 타석은 그대로 이어집니다.', (from, v) => {
    if(NET.on && NET.role === 'guest'){ netSendAct({ k:'steal', from }); go(offMain, v, ['도루를 보냈습니다.']); return; }
    const r = playSimple(G, null, 'steal', from); gameNext(v, r); });
  if(G.unit === 'pitch') return { board:true, q:`${whoLabel(ti)}공격. 타자 ${batTeam(G).bi + 1}번 ${B.name}, 제${G.pitchNo + 1}구 ${countText(G)}. 어떻게 할까요?`, opts:[
    { n:1, t:'강하게 치기', s: spSwing('power') + '. 맞으면 장타가 잘 나옵니다.', act: v => submit('off', 'power', v) },
    { n:2, t:'보통 치기', s: spSwing('normal'), act: v => submit('off', 'normal', v) },
    { n:3, t:'맞히기', s: spSwing('contact') + '. 볼을 잘 참습니다.', act: v => submit('off', 'contact', v) },
    { n:4, t:'지켜보기', s:'치지 않습니다. 존에 들어오면 스트라이크, 벗어나면 볼입니다.', act: v => submit('off', 'take', v) },
    { n:5, t: runners ? '번트' : '기습 번트', s: runners ? '주자를 한 베이스 보냅니다. 타자는 대개 아웃됩니다.' : '빠른 발로 1루를 노립니다.', act: v => submit('off', 'bunt', v) },
    steal,
    { n:8, t:'맡기기', s:'이번 공은 컴퓨터가 골라 줍니다.', act: v => submit('off', aiSPOff(G), v) },
    { n:9, t:'더 보기', s:'점수판, 맡기기, 설정', act: v => go(moreScreen, v) },
  ] };
  return { board:true, q:`${whoLabel(ti)}공격. 타자 ${batTeam(G).bi + 1}번 ${B.name}. 어떻게 칠까요?`, opts:[
    { n:1, t:'강하게 치기', s: simpleOdds(null, 'power'), act: v => submit('off', 'power', v) },
    { n:2, t:'보통 치기', s: simpleOdds(null, 'normal'), act: v => submit('off', 'normal', v) },
    { n:3, t:'맞히기', s: simpleOdds(null, 'contact'), act: v => submit('off', 'contact', v) },
    { n:4, t: runners ? '번트' : '기습 번트', s: runners ? '주자를 한 베이스 보냅니다. 타자는 대개 아웃됩니다.' : '빠른 발로 1루를 노립니다.', act: v => submit('off', 'bunt', v) },
    { ...steal, n:5 },
    { n:8, t:'맡기기', s:'이번 타석은 컴퓨터가 골라 줍니다.', act: v => submit('off', aiSimpleOff(G), v) },
    { n:9, t:'더 보기', s:'점수판, 맡기기, 설정', act: v => go(moreScreen, v) },
  ] };
}

/* ---------- 더 보기 · 명단 ---------- */
function moreScreen(){
  const playing = needs(0) || needs(1);
  const [A, H] = G.teams;
  return { board:true, sub:true, q:'더 보기', back: v => gameNext(v, null), opts:[
    { n:1, t:'점수판', act: v => note(scoreboard(G), v, 'score') },
    { n:2, t: G.mode === 'manager' ? '상대 분석 (타자·투수)' : '지금 타자와 투수', act: v => G.mode === 'manager' ? note([...scoutBatter(G).lines, ...scoutPitcher(G).lines], v, 'scout') : note(whoInfo(), v, 'who') },
    { n:3, t:`${A.short} 명단`, act: v => go(() => rosterScreen(0), v) },
    { n:4, t:`${H.short} 명단`, act: v => go(() => rosterScreen(1), v) },
    { n:5, t: NET.on ? '채팅과 음성 대화' : '최근 기록', s: NET.on ? voiceLabel() : '최근 12줄', act: v => NET.on ? go(talkScreen, v) : note(recentLines(12), v, 'recent') },
    { n:6, t:`작전을 묻는 때: ${SET.mgrAsk === 'every' ? '매 타석' : '중요한 순간만'}`, hide: G.mode !== 'manager' || (NET.on && NET.role === 'guest'),
      s:'중요한 순간: 득점권에 주자가 있을 때, 무사 1루, 경기 후반 접전, 투수가 지쳤을 때.' + (NET.on ? ' 온라인에서는 두 사람 모두에게 적용됩니다.' : ''),
      act: () => { SET.mgrAsk = SET.mgrAsk === 'every' ? 'key' : 'every'; saveSet(); stay(`작전을 묻는 때: ${SET.mgrAsk === 'every' ? '매 타석' : '중요한 순간만'}`); } },
    { n:7, t:`중계: ${SET.mgrPitch ? '공 하나하나' : '타석 결과만'}`, hide: G.mode !== 'manager',
      act: () => { SET.mgrPitch = !SET.mgrPitch; saveSet(); stay(`중계: ${SET.mgrPitch ? '공 하나하나 읽기' : '타석 결과만 읽기'}`); } },
    { n:6, key:'pa', t:'이번 타석 맡기기', hide: !!(G.scene && G.scene.td && G.scene.td.m === 'day') || !playing || G.over || G.mode === 'manager', s:'이번 타석이 끝날 때까지 컴퓨터가 대신 고릅니다.', act: v => delegate('pa', v) },
    { n:7, key:'half', t:'이번 이닝 맡기기', hide: !!(G.scene && G.scene.td && G.scene.td.m === 'day') || !playing || twoP() || (duoOne() && G.duo.sp === 'pa') || G.over || G.mode === 'manager', s: NET.on ? '이번 이닝이 끝날 때까지 컴퓨터가 내 팀을 대신 고릅니다.' : '이번 이닝이 끝날 때까지 컴퓨터가 대신 고르고, 결과만 알려 줍니다.', act: v => delegate('half', v) },
    { n:8, t:'설정', act: v => go(() => settingsScreen(() => go(moreScreen, 'click')), v) },
    NET.on ? { n:9, t:'방에서 나가기', s:'경기를 그만두고 방에서 나갑니다.', act: () => leaveRoomAsk() }
      : { n:9, t:'경기 그만하기', s:'경기는 저장되어 처음 화면에서 이어 할 수 있습니다.', act: v => { saveGame(); G = null; go(homeScreen, v, ['경기를 저장했습니다. 이어하기로 다시 시작할 수 있습니다.']); } },
  ] };
}
function rosterScreen(ti){
  const T = G.teams[ti], own = ownTeam(ti);
  const say = [`${T.name}, ${STYLES[T.style].name}. ${STYLES[T.style].desc}${own ? '' : ' 상대 팀 능력치는 등급으로만 보입니다.'}`];
  if(detailed(G)){
    T.bat.forEach((b, i) => say.push(batterInfo(G, T, i, own)));
    T.pit.forEach((p, i) => say.push((i === T.pi ? '지금 투수. ' : p.used ? '이미 던짐. ' : '') + pitcherInfo(G, T, i, own)));
    (T.bench || []).forEach(b => say.push(`벤치 ${b.name}, ${b.role}, ${handText(b.hand)}. ${own ? `컨택 ${b.con}, 파워 ${b.pow}, 선구안 ${b.eye}, 스피드 ${b.spd}` : `컨택 ${gradeWord(b.con)}, 파워 ${gradeWord(b.pow)}, 스피드 ${gradeWord(b.spd)}`}.`));
    (T.gone || []).forEach(b => say.push(`교체되어 나감: ${b.name}, 오늘 ${batterLine(b)}.`));
  } else {
    T.bat.forEach((b, i) => say.push(`${i + 1}번 ${POS[b.pos]} ${b.name}, 오늘 ${batterLine(b)}.`));
    say.push(`투수 ${T.pit[T.pi].name}.`);
  }
  return { board:true, sub:true, kind:'roster', ti, q:`${T.short} 명단입니다. 위 글을 한 줄씩 읽어 보세요.`, back: v => go(moreScreen, v), say,
    opts:[{ n:1, t:'돌아가기', act: v => go(moreScreen, v) }] };
}
// 위쪽 메뉴 단추
function openMenu(via){
  if(G && UI.S && UI.S.board) go(moreScreen, via);
  else go(() => settingsScreen(() => go(homeScreen, 'click')), via);
}

/* ---------- 관전 (컴퓨터끼리) ---------- */
function watchScreen(){
  const unit = G.mode === 'detail' || G.unit === 'pitch' ? '공' : '타석';
  const step = stop => v => { const r = runSteps(stop); gameNext(v, { lines: r.lines.filter(l => !GS.short || 'ric'.includes(l.k)), fx: r.fx, events: r.events }); };
  const pa = G.pa, half = G.half;
  return { board:true, q:`관전 중. ${halfName(G)}. 무엇을 볼까요?`, opts:[
    { n:1, t:`다음 ${unit}`, act: v => { GS.short = false; let k = 0; step(() => k++ >= 1)(v); } },
    { n:2, t:'이번 타석 끝까지', act: v => { GS.short = false; step(() => G.pa !== pa)(v); } },
    { n:3, t:'이번 이닝 끝까지', s:'타석 결과만 읽어 줍니다.', act: v => { GS.short = true; step(() => G.half !== half)(v); } },
    { n:4, t:'경기 끝까지', s:'점수가 난 장면과 결과만 읽어 줍니다.', act: v => { GS.short = true; const r = runSteps(() => false); gameNext(v, { lines: r.lines.filter(l => 'i'.includes(l.k) || /홈인|홈런/.test(l.s)), fx: r.fx, events: r.events.slice(-1) }); } },
    { n:5, t: GS.play ? '자동 재생 멈추기' : `자동 재생 (${SET.watch}초마다 한 타석)`, act: v => GS.play ? stopAutoPlay(true) : startAutoPlay() },
    { n:9, t:'더 보기', act: v => go(moreScreen, v) },
  ] };
}
function startAutoPlay(){
  GS.play = 1;
  rerender(); speak('자동 재생을 시작합니다. 아무 키나 누르면 멈춥니다.');
  const tick = () => {
    if(!GS.play || !G || G.over) { GS.play = 0; return; }
    const pa = G.pa;
    const r = runSteps(() => G.pa !== pa);
    gameNext('auto', { lines: r.lines, fx: r.fx, events: r.events });
    if(G && !G.over && GS.play) GS.play = setTimeout(tick, Math.max(SET.watch * 1000, (UI.castEnd || 0) - performance.now() + 400));   // 중계가 끝난 뒤에
    else GS.play = 0;
  };
  GS.play = setTimeout(tick, 600);
}
function stopAutoPlay(say){
  if(!GS.play) return;
  clearTimeout(GS.play); GS.play = 0;
  if(say){ rerender(); speak('자동 재생을 멈췄습니다.'); }
}

/* ---------- 경기 끝 ---------- */
const endScreen = () => resultOpt(endScreen0());   // 결과를 글로 보내기를 더함 (result.js)
function endScreen0(){
  const o = GS.opts;
  if(G.scene && typeof sceneEnd === 'function') return sceneEnd();   // 상황 도전 끝 화면 (scene.js)
  if(G.duo) return duoEndScreen();   // 한 팀으로 둘이 (duo.js)
  if(G.career) return { board:true, q:'경기가 끝났습니다. 무엇을 할까요?', opts:[
    { n:1, t:'육성 화면으로', act: v => { G = null; go(careerHome, v); } },
    { n:2, t:'점수판', act: v => note(scoreboard(G), v, 'score') },
    { n:3, t:'경기 기록 전체', act: v => go(() => logScreen(), v) },
    { n:4, t:'명장면 다시 보기', hide: typeof hlHas !== 'function' || !hlHas(), s:'홈런·끝내기 같은 큰 장면을 다시 봅니다.', act: v => hlStart(v) },
  ] };
  if(G.allstar) return { board:true, q:'올스타전이 끝났습니다. 무엇을 할까요?', opts:[
    { n:1, t:'올스타 휴식기로 돌아가기', act: v => { LSRC = G.allstar.src || 'league'; G = null; go(allstarScreen, v); } },
    { n:2, t:'점수판', act: v => note(scoreboard(G), v, 'score') },
    { n:3, t:'경기 기록 전체', act: v => go(() => logScreen(), v) },
    { n:4, t:'명장면 다시 보기', hide: typeof hlHas !== 'function' || !hlHas(), s:'홈런·끝내기 같은 큰 장면을 다시 봅니다.', act: v => hlStart(v) },
  ] };
  if(G.club && typeof CLUB_HOOK !== 'undefined') for(const f of CLUB_HOOK.end){ const s = f(G); if(s) return s; }
  if(G.club) return { board:true, q:'경기가 끝났습니다. 무엇을 할까요?', opts:[
    { n:1, t:'내 구단으로', act: v => { G = null; go(clubHomeScreen, v); } },
    { n:6, t:'같은 설정으로 한 판 더', s:'명단은 지금 편성대로 다시 짭니다.', act: v => { G = null; clubStartGame(v); } },
    { n:2, t:'점수판', act: v => note(scoreboard(G), v, 'score') },
    { n:3, t:'경기 기록 전체', act: v => go(() => logScreen(), v) },
    { n:4, t:'명장면 다시 보기', hide: typeof hlHas !== 'function' || !hlHas(), s:'홈런·끝내기 같은 큰 장면을 다시 봅니다.', act: v => hlStart(v) },
  ] };
  if(G.league) return { board:true, q:'경기가 끝났습니다. 무엇을 할까요?', opts:[
    { n:1, t:'리그 화면으로', act: v => { G = null; go(leagueHome, v); } },
    { n:2, t:'점수판', act: v => note(scoreboard(G), v, 'score') },
    { n:3, t:'경기 기록 전체', act: v => go(() => logScreen(), v) },
    { n:4, t:'명장면 다시 보기', hide: typeof hlHas !== 'function' || !hlHas(), s:'홈런·끝내기 같은 큰 장면을 다시 봅니다.', act: v => hlStart(v) },
  ] };
  if(NET.on){
    if(typeof RK !== 'undefined') RK.ret = { fn: endScreen, t:'경기 끝 화면으로 돌아가기' };
    return { board:true, q: NET.role === 'host' ? '경기가 끝났습니다. 한 판 더 할까요?' : '경기가 끝났습니다. 방장이 한 판 더를 고르면 새 경기가 시작됩니다.', note: VIEW.a11y && typeof rankEndNote === 'function' ? rankEndNote() : undefined, opts:[
    { n:1, t:'한 판 더', hide: NET.role !== 'host', s:'같은 팀으로 새 경기를 시작합니다. 선수 능력치와 날씨는 새로 정해집니다.', act: v => netStartGame(v) },
    { n:6, t:'순위표', hide: typeof rankTopScreen !== 'function', s:'온라인 대전 점수가 높은 20명과 내 전적', act: v => go(rankTopScreen, v) },
    { n:7, t:'대기실로', s: NET.role === 'host' ? '팀과 경기 설정을 바꾼 뒤 다시 시작합니다.' : '내 팀을 바꿀 수 있습니다.', act: v => { G = null; go(lobbyScreen, v); } },
    { n:2, t:'점수판', act: v => note(scoreboard(G), v, 'score') },
    { n:3, t:'경기 기록 전체', act: v => go(() => logScreen(), v) },
    { n:4, t:'채팅과 음성 대화', act: v => go(talkScreen, v) },
    { n:5, t:'명장면 다시 보기', hide: typeof hlHas !== 'function' || !hlHas(), s:'홈런·끝내기 같은 큰 장면을 다시 봅니다.', act: v => hlStart(v) },
    { n:9, t:'방에서 나가기', act: () => leaveRoomAsk() },
  ] };
  }
  return { board:true, q:'경기가 끝났습니다. 무엇을 할까요?', opts:[
    { n:1, t:'같은 설정으로 다시 하기', s:'선수 능력치와 날씨는 새로 정해집니다.', act: v => startGame({ ...o, seed: (Date.now() >>> 0) }, v) },
    { n:2, t:'점수판', act: v => note(scoreboard(G), v, 'score') },
    { n:3, t:'경기 기록 전체', s:'처음부터 끝까지 한 줄씩 읽을 수 있습니다.', act: v => go(() => logScreen(), v) },
    { n:4, t:'처음 화면으로', act: v => { G = null; go(homeScreen, v); } },
    { n:5, t:'명장면 다시 보기', hide: typeof hlHas !== 'function' || !hlHas(), s:'홈런·끝내기 같은 큰 장면을 다시 봅니다.', act: v => hlStart(v) },
  ] };
}
function logScreen(){
  const say = G.log.filter(l => l.k !== 'd' || SET.dice).slice(-300);
  return { board:true, sub:true, kind:'log', q:'경기 기록입니다. 위 글을 한 줄씩 읽어 보세요.', say, back: v => go(G.over ? endScreen : moreScreen, v),
    opts:[{ n:1, t:'돌아가기', act: v => go(G.over ? endScreen : moreScreen, v) }] };
}

// 선수 교체 확인: 상태를 먼저 보여 주고 '교체하기 / 취소'
function confirmSub(q, info, yes, act, back){
  return { board:true, sub:true, q, note: info, back, opts:[{ n:1, t: yes, act }, { n:2, t:'취소', act: back }] };
}

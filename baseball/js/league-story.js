'use strict';
/* ===================== 리그 감독 이야기 =====================
   리그 모드(감독)에 이야기와 할 거리를 더함: 구단주 목표·신임, 감독실의 하루(고르는 일 46가지), 팀 사기, 라이벌, 시즌 결산, 감독 칭호.
   저장은 L.story 한 칸에만 씀(옛 저장은 처음 볼 때 만듦). 육성(L.career가 있는 저장)은 같은 리그 엔진을 쓰므로 여기 모든 함수가 곧바로 빠져나감.
   계산은 화면 없이 돌아가서 Node 시험(tests/league-story.js)에서도 씀. 난수는 L.story.r 자기 씨앗만 씀(경기 난수 rnd(L)를 건드리지 않음).
   부르는 곳(기존 파일에 한 줄씩): leagueAdvance → lgDay(L) · leagueNextSeason → lgNext(L) · leagueGameOpts → lgRoster(L, key, 명단) ·
     leagueHome → lgDue(L)/lgDueScreen(L)과 감독실 단추(번호 12) · leagueStatus → lgStatusLine(L)
   내 구단(L.my==='club')·센터 팀(L.my==='center')은 실존 선수 카드나 사용자가 만든 선수가 있으므로, 선수 이름 없이 "한 선수"로만 씀 */
const LG_GOAL_LV = [
  { key:'steady',    lv:1, name:'안정',  coin:300, cap:1, trust:6,  miss:-10 },
  { key:'normal',    lv:2, name:'보통',  coin:450, cap:2, trust:9,  miss:-8 },
  { key:'challenge', lv:3, name:'도전',  coin:700, cap:3, trust:14, miss:-4 },
];
const LG_TITLES = ['수습 감독', '신임 감독', '지도자', '알짜 감독', '승부사', '명장', '대감독', '전설의 감독'];
const LG_TITLE_AT = [0, 6, 15, 30, 50, 80, 120, 180];   // 감독 점수: 시즌 3 · 우승 12 · 포스트시즌 4 · 달성한 목표 3 · (승-패)/8
const LG_SMALL = {   // 작은 목표
  ls:    { text:S => `연패는 ${S.lsMax}연패까지만`, ok:(L, S) => S.st.ls <= S.lsMax },
  ws:    { text:S => `${S.wsMin}연승 이상 한 번`, ok:(L, S) => S.st.ws >= S.wsMin },
  rival: { text:() => '라이벌과 맞대결에서 이기는 경기가 더 많게', ok:(L, S) => S.rival && S.rival.w > S.rival.l },
  ans:   { text:S => `감독실 일에 ${S.ansMin}번 이상 답하기`, ok:(L, S) => S.st.ans >= S.ansMin },
  fans:  { text:() => '시즌 끝 팬 인기 60 이상', ok:(L, S) => S.fans >= 60 },
  home:  { text:() => '홈 경기 승이 패보다 많게', ok:(L, S) => S.st.hw > S.st.hl },
};
const LG_SMALL_KEYS = ['ls', 'ws', 'rival', 'ans', 'fans', 'home'];
const LG_QUOTE = {
  great: ['기대 이상입니다. 올해 구단의 얼굴은 감독님이었습니다.', '목표를 훌쩍 넘었군요. 내년 예산 이야기를 기분 좋게 할 수 있겠습니다.'],
  good:  ['약속을 지켜 주셨습니다. 이대로만 가 주세요.', '나쁘지 않은 한 해였습니다. 팬들도 만족하는 눈치입니다.'],
  miss:  ['아쉽습니다. 목표에 닿지 못했습니다. 내년에는 달라질 거라 믿습니다.', '결과가 기대에 못 미쳤습니다. 이유를 듣고 싶지만, 일단 다음 시즌을 봅시다.'],
  bad:   ['솔직히 실망입니다. 신임이 많이 줄었습니다. 다음 시즌은 다르길 바랍니다.', '이 성적으로는 설명할 말이 없습니다. 반등이 필요합니다.'],
};

/* ---------- 상태 ---------- */
const lgOn = L => !!(L && !L.career && L.my && L.teams && L.teams[L.my]);
const lgClubLike = L => L.my === 'club' || L.my === 'center';   // 이름이 있는 실존 선수 카드·사용자 선수가 있을 수 있음
function lgS(L){
  if(!lgOn(L)) return null;
  let S = L.story;
  if(!S || typeof S !== 'object'){
    S = L.story = { v:1, r:((L.rng || 1) * 2654435761 + Date.now()) >>> 0 || 7, trust:50, morale:50, cond:50, fans:50, goal:null, rival:null, hist:[], log:[], paid:{}, ev:{ pend:[], slots:[], deck:[], seen:{}, gap:10, season:0 },
      tot:{ seasons:0, w:0, l:0, d:0, post:0, champ:0, goals:0, trustMax:50, crises:0, answered:0 }, st:{ cur:0, ws:0, ls:0, hw:0, hl:0, ans:0 }, crisis:null, recap:null, force:null, support:0, evalSeason:0, cnt:null, cntSeason:0, best:null };
    if(L.phase === 'done') S.evalSeason = L.season;   // 옛 저장이 시즌 끝에 열렸으면 이번 시즌은 평가하지 않음
    lgNewSeason(L, S);
  }
  // 옛 모양에서 빠진 칸 채우기 (나중에 칸이 늘어도 오류가 없게)
  S.ev ||= { pend:[], slots:[], deck:[], seen:{}, gap:10, season:0 }; S.ev.pend ||= []; S.ev.slots ||= []; S.ev.deck ||= []; S.ev.seen ||= {};
  S.hist ||= []; S.log ||= []; S.paid ||= {}; S.tot ||= { seasons:0, w:0, l:0, d:0, post:0, champ:0, goals:0, trustMax:50, crises:0, answered:0 };
  S.st ||= { cur:0, ws:0, ls:0, hw:0, hl:0, ans:0 };
  ['trust', 'morale', 'cond', 'fans'].forEach(k => { if(typeof S[k] !== 'number' || isNaN(S[k])) S[k] = 50; });
  return S;
}
const lgR = S => { S.r = (S.r + 0x6D2B79F5) >>> 0; let t = S.r; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lgPick = (S, a) => a[Math.floor(lgR(S) * a.length)];
const lgClamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const lgGame = S => S.st;
// 전력: 타순 9명 + 선발 5명의 가치 합 (순위 목표를 전력에 맞추려고 씀)
function lgPow(T){ const f = typeof fov === 'function' ? fov : p => p.vel ? (p.ctl + p.stf) / 2 : (p.con + p.pow + p.eye) / 3; return [...T.bat.slice(0, 9), ...T.sp].reduce((s, p) => s + f(p), 0); }
function lgStrength(L){ const l = Object.keys(L.teams).sort((a, b) => lgPow(L.teams[b]) - lgPow(L.teams[a])); return { list:l, rank: l.indexOf(L.my) + 1 }; }

/* ---------- 새 시즌 준비: 목표 · 라이벌 · 일 날짜 ---------- */
function lgNewSeason(L, S){
  S.st = { cur:0, ws:0, ls:0, hw:0, hl:0, ans:0 };
  S.cnt = null; S.cntSeason = L.season; S.best = null; S.tradeDone = false;
  S.morale = Math.round(lgClamp((S.morale + 50) / 2 + (S.support || 0))); S.cond = Math.round(lgClamp((S.cond + 50) / 2 + (S.support || 0))); S.support = 0;
  // 라이벌: 전력이 비슷한 팀 가운데 지난 시즌과 다른 팀
  const sr = lgStrength(L), near = sr.list.filter(k => k !== L.my && Math.abs(sr.list.indexOf(k) - (sr.rank - 1)) <= 3 && !(S.rival && S.rival.key === k && sr.list.length > 3));
  const rk = lgPick(S, near.length ? near : sr.list.filter(k => k !== L.my));
  S.rival = { season:L.season, key:rk, w:0, l:0, d:0 };
  // 구단주 목표 세 가지(안정·보통·도전) + 작은 목표 둘씩
  const r0 = sr.rank, len = L.len;
  const big = {
    challenge: r0 <= 3 ? { k:'champ', text:'한국시리즈 우승' } : { k:'rank', v:Math.max(1, r0 - 3), text:`정규 시즌 ${Math.max(1, r0 - 3)}위 이내` },
    normal: r0 <= 3 ? { k:'rank', v:2, text:'정규 시즌 2위 이내' } : r0 <= 7 ? { k:'post', text:'포스트시즌 진출(5위 이내)' } : { k:'rank', v:r0 - 1, text:`정규 시즌 ${r0 - 1}위 이내` },
    steady: { k:'wins', v: Math.round(len * (r0 <= 6 ? 0.5 : 0.45)), text:`${Math.round(len * (r0 <= 6 ? 0.5 : 0.45))}승 이상(승률 ${r0 <= 6 ? '5할' : '4할 5푼'} 안팎)` },
  };
  S.lsMax = len <= 18 ? 4 : 5; S.wsMin = len <= 18 ? 3 : 4; S.ansMin = Math.max(2, Math.ceil(lgSlotCount(L) / 2));
  const off = (L.season + 3) % LG_SMALL_KEYS.length;
  const opts = LG_GOAL_LV.slice().reverse().map((g, i) => ({ ...g, big: big[g.key], small: [0, 1].map(j => LG_SMALL_KEYS[(off + i * 2 + j) % LG_SMALL_KEYS.length]) }));
  S.goal = { season:L.season, r0, opts: S.force ? opts.filter(o => o.key === S.force) : opts, pick:null, defer:false };
  if(S.force){ S.goal.pick = 0; S.force = null; }
  S.ev.pend = [];   // 지난 시즌에 답하지 못한 일은 지나감
  S.ev.season = L.season; S.ev.gap = len / lgSlotCount(L);
  const n = lgSlotCount(L); S.ev.slots = [...Array(n)].map((_, i) => Math.max(1, Math.round(len * (i + 1) / (n + 1)))).filter((d, i, a) => a.indexOf(d) === i);
}
const lgSlotCount = L => ({ 18:6, 36:10, 72:15, 144:20 }[L.len] || lgClamp(Math.round(L.len / 7.2), 6, 20));
const lgGoalOf = S => S.goal && S.goal.pick != null ? S.goal.opts[S.goal.pick] : null;
const lgBigOk = (L, o, rank, post, champ, w) => o.big.k === 'champ' ? champ : o.big.k === 'rank' ? rank <= o.big.v : o.big.k === 'post' ? post : w >= o.big.v;
const lgSmallText = (S, k) => LG_SMALL[k].text(S);
const lgGoalLine = (S, o) => `${o.name} 목표: ${o.big.text}. 작은 목표: ${o.small.map(k => lgSmallText(S, k)).join(', ')}.`;

/* ---------- 경기 능력치에 아주 작게 반영 (±2 안) ---------- */
function lgBoost(S){ return lgClamp(Math.round(((S.morale - 50) * 0.6 + (S.cond - 50) * 0.4) / 20), -2, 2); }
function lgRoster(L, key, R){
  if(!lgOn(L) || key !== L.my) return R;
  const S = lgS(L), d = lgBoost(S); if(!d) return R;
  const c = v => lgClamp(v + d, 20, 99);
  return { ...R, bat: R.bat.map(p => ({ ...p, con:c(p.con), pow:c(p.pow), eye:c(p.eye) })), bench: R.bench.map(p => ({ ...p, con:c(p.con), pow:c(p.pow), eye:c(p.eye) })),
    pit: R.pit.map(p => ({ ...p, ctl:c(p.ctl), stf:c(p.stf) })) };
}

/* ---------- 하루가 지날 때 (leagueAdvance 끝에서) ---------- */
function lgDay(L){
  const S = lgS(L); if(!S) return;
  try{
    const T = L.teams[L.my], n = T.w + T.l + T.d;
    if(S.cnt == null || S.cntSeason !== L.season){ S.cnt = n; S.cntSeason = L.season; }
    else if(n > S.cnt){ S.cnt = n; lgResult(L, S, T.last[T.last.length - 1]); }
    if(L.phase === 'season') lgEvents(L, S);
    if(L.phase === 'done' && S.evalSeason !== L.season) lgEval(L, S);
  }catch(e){ if(typeof console !== 'undefined') console.warn('감독 이야기 실패', e); }
}
function lgResult(L, S, r){
  const st = S.st, g = (L.sched[Math.max(0, Math.min(L.day, L.sched.length) - 1)] || []).find(x => (x.a === L.my || x.h === L.my) && x.ra != null);
  const w = r === 'W', l = r === 'L';
  st.cur = w ? (st.cur > 0 ? st.cur + 1 : 1) : l ? (st.cur < 0 ? st.cur - 1 : -1) : 0;
  st.ws = Math.max(st.ws, st.cur); st.ls = Math.max(st.ls, -st.cur);
  S.morale = lgClamp(S.morale + (w ? (st.cur >= 3 ? 3 : 2) : l ? (st.cur <= -3 ? -3 : -2) : 0));
  S.morale += (50 - S.morale) * 0.03; S.cond += (50 - S.cond) * 0.08;
  S.fans = lgClamp(S.fans + (w ? 0.4 : l ? -0.3 : 0));
  if(!g) return;
  const home = g.h === L.my, my = home ? g.rh : g.ra, ot = home ? g.ra : g.rh, opp = home ? g.a : g.h;
  if(home){ if(w) st.hw++; else if(l) st.hl++; }
  if(S.rival && opp === S.rival.key) S.rival[w ? 'w' : l ? 'l' : 'd']++;
  const score = my - ot + (S.rival && opp === S.rival.key ? 2 : 0);
  if(w && (!S.best || score > S.best.score)) S.best = { season:L.season, day:L.day, opp, my, ot, home, rival: !!(S.rival && opp === S.rival.key), score };
}

/* ---------- 감독실의 하루: 일 고르기 · 쌓기 · 지나가기 ---------- */
// 선수 이름: 내 구단·센터 팀은 이름 없이 일반 표현, 컴퓨터가 만든 선수가 있는 팀은 이름과 함께
function lgWho(L, S, kind){
  const gen = { bat:'한 타자', pit:'한 투수', vet:'한 베테랑 선수', rk:'한 젊은 선수' }[kind] || '한 선수';
  if(lgClubLike(L)) return gen;
  const T = L.teams[L.my], all = allPlayers(T);
  const pool = kind === 'pit' ? [...T.sp, ...T.rp] : kind === 'vet' ? all.filter(p => (p.age || 27) >= 31) : kind === 'rk' ? all.filter(p => (p.age || 27) <= 24 || p.rookie) : [...T.bat, ...T.bench];
  const p = pool.length ? lgPick(S, pool) : null;
  return p ? `${p.name} 선수` : gen;
}
const lgTpl = (t, p) => t.replace(/\{p(이|은|을|과|의)?\}/g, (m, j) => !j ? p : j === '이' ? josa(p, '이', '가') : j === '은' ? josa(p, '은', '는') : j === '을' ? josa(p, '을', '를') : j === '과' ? josa(p, '과', '와') : p + '의');
const lgFx = s => { const o = {}; String(s || '').replace(/([mcfo])([+-]\d+)/g, (a, k, v) => { o[k] = (o[k] || 0) + +v; return a; }); return o; };
const LG_FXN = { m:'팀 사기', c:'선수 컨디션', f:'팬 인기', o:'구단주 신임' };
function lgFxHint(s){ const o = lgFx(s), a = []; ['m', 'c', 'f', 'o'].forEach(k => { if(o[k]) a.push(`${LG_FXN[k]} ${Math.abs(o[k]) >= 3 ? '많이' : '조금'} ${o[k] > 0 ? '오름' : '내림'}`); }); return a.join(', ') || '달라지는 것 없음'; }
function lgApply(S, s){
  const o = lgFx(s);
  if(o.m) S.morale = lgClamp(S.morale + o.m); if(o.c) S.cond = lgClamp(S.cond + o.c); if(o.f) S.fans = lgClamp(S.fans + o.f); if(o.o) S.trust = lgClamp(S.trust + o.o);
  return o;
}
function lgCond(L, S, c){
  const T = L.teams[L.my], st = S.st;
  switch(c){
    case 'ls3': return st.cur <= -3; case 'ws4': return st.cur >= 4; case 'low': return S.morale < 40; case 'high': return S.morale >= 65;
    case 'rival': return !!(S.rival && (L.sched || []).slice(L.day, L.day + 6).some(d => (d || []).some(g => (g.a === L.my && g.h === S.rival.key) || (g.h === L.my && g.a === S.rival.key))));
    case 'late': return L.day >= L.len * 0.6; case 'early': return L.day < L.len * 0.4;
    case 'top': return lgRank(L) <= 3; case 'bot': return lgRank(L) >= 8; default: return true;
  }
}
const lgRank = L => (standings(L).find(x => x.T.key === L.my) || { rank:5 }).rank;
function lgEvents(L, S){
  const E = S.ev;
  if(E.season !== L.season){ E.season = L.season; E.slots = []; }
  while(E.slots.length && L.day >= E.slots[0]){ E.slots.shift(); lgPush(L, S); }
  // 오래된 일은 저절로 지나감 (쌓이는 건 최대 2개)
  const old = E.pend.filter(p => L.day - p.day > E.gap * 2.2 || p.season !== L.season);
  old.forEach(p => lgPass(S, p, L)); E.pend = E.pend.filter(p => !old.includes(p));
  while(E.pend.length > 2) lgPass(S, E.pend.shift(), L);
}
function lgPass(S, p, L){ S.log.unshift({ season:p.season, day:p.day, id:p.id, pick:-1 }); S.log.length = Math.min(S.log.length, 40); }
function lgPush(L, S){
  const E = S.ev;
  if(!E.deck.length || E.deck.some(i => !LG_EV[i])) E.deck = LG_EV.map((_, i) => i).sort(() => lgR(S) - 0.5);
  const okList = E.deck.filter(i => lgCond(L, S, LG_EV[i].cond)), special = okList.filter(i => LG_EV[i].cond !== 'any');
  let idx = special.length && lgR(S) < 0.6 ? special[0] : okList.length ? okList[0] : E.deck[0];
  E.deck.splice(E.deck.indexOf(idx), 1);
  const ev = LG_EV[idx];
  E.pend.push({ id:ev.id, day:L.day, season:L.season, p: lgWho(L, S, ev.pk), n:E.seen[ev.id] || 0 });
}
const lgEvById = id => LG_EV.find(e => e.id === id);
// 일에 답함: 돌려주는 값 { res:결과 글, fx:바뀐 값, ok:(확률 선택지) }
function lgChoose(L, S, pend, oi){
  const ev = lgEvById(pend.id), o = ev.opts[oi]; if(!o) return null;
  let fx = o.fx, res = o.res || '그렇게 하기로 했습니다.', ok = null;
  if(o.pct){ ok = lgR(S) * 100 < o.pct; if(!ok){ fx = o.fx2; res = o.res2 || '뜻대로 되지 않았습니다.'; } }
  const d = lgApply(S, fx);
  S.ev.seen[ev.id] = (S.ev.seen[ev.id] || 0) + 1; S.st.ans++; S.tot.answered++;
  S.ev.pend = S.ev.pend.filter(x => x !== pend);
  S.log.unshift({ season:pend.season, day:pend.day, id:ev.id, pick:oi }); S.log.length = Math.min(S.log.length, 40);
  return { res: lgTpl(res, pend.p), fx:d, ok };
}

/* ---------- 일 46가지 ----------
   lgE(번호이름, 말하는 사람(WHO), 배경, 나오는 때, 선수 종류, 제목, 글, ...선택지)
   선택지: [글, 바뀌는 값, 결과 글] 또는 확률 있는 것 [글, 성공 때 값, 성공 결과, 성공 %, 실패 때 값, 실패 결과]
   값: m 팀 사기 · c 선수 컨디션 · f 팬 인기 · o 구단주 신임 (작게 ±1~4). 나오는 때: any · ls3 연패 · ws4 연승 · low 사기 낮음 · high 사기 높음 · rival 라이벌전 앞 · late · early · top · bot */
const lgE = (id, who, bg, cond, pk, title, text, ...opts) => ({ id, who, bg, cond, pk, title, text, opts: opts.map(o => ({ t:o[0], fx:o[1], res:o[2], pct:o[3], fx2:o[4], res2:o[5] })) });
const LG_EV = [
  lgE('bench', 'mate', 'locker', 'any', 'bat', '출장 불만', '{p이} 찾아왔습니다. 벤치에만 앉아 있어 답답하다고 합니다.',
    ['곧 기회를 주겠다고 약속한다', 'm+3 o-1', '"기대하겠습니다." {p은} 표정이 밝아졌습니다.'], ['지금은 팀 사정을 차근차근 설명한다', 'm-1 o+1', '{p은} 아쉬워했지만 고개를 끄덕였습니다.'], ['2군 경기에서 감을 키우자고 한다', 'c+2 m-2', '{p은} 말없이 훈련장으로 향했습니다.']),
  lgE('slump', 'mate', 'locker', 'any', 'bat', '슬럼프 면담', '{p이} 요즘 계속 안타를 치지 못해 고개를 숙이고 있습니다.',
    ['하루 푹 쉬게 한다', 'c+4 m+1', '"머리를 비우고 오겠습니다." 쉬고 나니 표정이 풀렸습니다.'], ['특타를 같이 한다', 'm+2 c-2', '땀을 흠뻑 흘렸습니다. 마음은 가벼워졌습니다.'], ['그냥 믿고 계속 내보낸다', 'm+3 o-1', '"믿어 주셔서 고맙습니다." 팀 분위기도 따뜻해졌습니다.']),
  lgE('rookie', 'rookie', 'locker', 'any', 'rk', '신인 칭찬', '{p이} 훈련에서 눈에 띄게 잘하고 있습니다. 어떻게 해 줄까요?',
    ['선수단 앞에서 크게 칭찬한다', 'm+3 f+1', '라커룸에 박수가 터졌습니다. 신인의 얼굴이 빨개졌습니다.'], ['조용히 불러서 격려한다', 'm+2', '"더 열심히 하겠습니다." 신인의 눈빛이 달라졌습니다.'], ['더 엄하게 대한다', 'm-1 o+1', '신인은 긴장했지만 훈련 시간을 늘렸습니다.']),
  lgE('coachfight', 'coach', 'office', 'any', 'bat', '코치 의견 충돌', '타격 코치와 투수 코치가 훈련 시간을 두고 맞서고 있습니다. 서로 오늘 운동장을 더 쓰고 싶답니다.',
    ['타격 코치 손을 들어 준다', 'm+1 c-1', '타자들은 신이 났고 투수들은 입이 나왔습니다.'], ['투수 코치 손을 들어 준다', 'c+1 m-1', '투수들은 공을 잘 던졌고 타자들은 조금 아쉬워했습니다.'], ['시간을 반씩 나눈다', 'm+2 o-1', '두 코치 모두 완전히 만족하진 않았지만 큰 다툼은 없었습니다.']),
  lgE('interview', 'press', 'press', 'any', 'bat', '언론 인터뷰', '기자가 "올해 목표가 무엇입니까?" 하고 묻습니다.',
    ['"우승을 노리겠습니다!"', 'f+3 o+2 m-1', '기사 제목이 커졌습니다. 선수들은 부담도 느낍니다.'], ['"한 경기씩 최선을 다하겠습니다."', 'o+1', '무난한 답이었습니다. 기사는 짧게 나왔습니다.'], ['"선수들이 잘하고 있습니다."', 'm+3 f+1', '선수들이 기사를 돌려 보며 웃었습니다.']),
  lgE('lossmeet', 'coach', 'locker', 'ls3', 'bat', '연패 미팅', '연패가 이어지고 있습니다. 분위기가 가라앉았습니다. 미팅을 어떻게 할까요?',
    ['선수들끼리 이야기할 시간을 준다', 'm+4', '선수들이 서로 어깨를 두드렸습니다. 분위기가 조금 풀렸습니다.'], ['호되게 꾸짖는다', 'm-3 o+1', '긴장은 했지만 선수들의 얼굴이 굳었습니다.'], ['내일 훈련을 쉬게 한다', 'c+5 m+1 o-1', '모두 푹 쉬었습니다. 구단에서는 말이 나왔습니다.']),
  lgE('bus', 'mate', 'camp', 'any', 'bat', '원정 버스', '늦은 밤, 원정 경기를 마치고 버스로 돌아가는 길입니다. 선수들이 지쳐 보입니다.',
    ['신나는 노래를 튼다', 'm+3 c-1', '버스 안이 웃음소리로 가득 찼습니다.'], ['불을 끄고 조용히 쉬게 한다', 'c+3', '모두 눈을 붙였습니다. 다음 날 몸이 가벼웠습니다.'], ['오늘 경기 영상을 같이 본다', 'o+1 c-2', '배운 건 많았지만 모두 더 피곤해졌습니다.']),
  lgE('fanmeet', 'fan', 'stage', 'any', 'bat', '팬 간담회', '팬 모임에서 감독님을 초대했습니다. 어떻게 할까요?',
    ['직접 가서 이야기를 듣는다', 'f+4 c-1', '팬들의 질문에 하나하나 답했습니다. 박수가 길게 이어졌습니다.'], ['선수 대표를 보낸다', 'f+2 m+1', '선수들이 팬과 사진을 찍고 돌아왔습니다.'], ['영상 편지로 인사한다', 'f+1', '짧은 영상이 팬 모임에서 상영되었습니다.']),
  lgE('rumor', 'agent', 'office', 'any', 'bat', '트레이드 소문', '다른 팀과 {p의} 트레이드 이야기가 돈다는 기사가 났습니다.',
    ['"사실이 아닙니다." 분명히 부인한다', 'm+2', '선수단이 안심했습니다.'], ['아무 말도 하지 않는다', 'm-2 f+1', '소문은 퍼졌고 선수들이 수군거렸습니다.'], ['선수단 앞에서 직접 설명한다', 'm+3 o-1', '솔직한 설명에 선수들이 믿음을 보였습니다. 구단은 조금 불편해했습니다.']),
  lgE('comeback', 'coach', 'locker', 'any', 'pit', '부상 복귀 시점', '다친 {p이} 빨리 돌아오고 싶어 합니다. 트레이너는 조금 더 쉬자고 합니다.',
    ['바로 복귀시킨다', 'm+4 c+1', '몸 상태는 괜찮았습니다. 팀이 활기를 띠었습니다.', 60, 'c-5 m-1', '몸이 아직 덜 풀려 다시 쉬어야 했습니다.'], ['일주일 더 쉬게 한다', 'c+4 m-1', '충분히 회복했습니다. 선수는 조금 아쉬워했습니다.'], ['2군 경기부터 뛰게 한다', 'c+2 m+1', '실전 감각을 되찾았습니다.']),
  lgE('rotation', 'analyst', 'office', 'any', 'pit', '선발 순서 논의', '분석원이 선발 순서를 바꿔 보자고 합니다. 에이스를 라이벌전에 맞추자는 이야기입니다.',
    ['에이스를 맞춰 쓴다', 'o+1 c-1', '중요한 경기에 힘을 모았습니다. 다른 투수들은 등판 간격이 벌어졌습니다.'], ['순서는 그대로 둔다', 'c+1 m+1', '선수들이 안정적으로 던졌습니다.'], ['선발 투수들 의견을 듣는다', 'm+3 o-1', '투수들이 존중받는다고 느꼈습니다.']),
  lgE('taunt', 'press', 'press', 'rival', 'bat', '라이벌 감독의 도발', '라이벌 팀 감독이 "우리가 한 수 위"라고 말했다고 기자가 전합니다.',
    ['"경기장에서 보여 드리겠습니다."', 'm+3 f+2 o-1', '짧은 한마디가 크게 보도되었습니다. 선수들이 불끈했습니다.'], ['웃으며 넘긴다', 'o+1 f+1', '여유 있는 모습이 좋은 인상을 남겼습니다.'], ['그 기사를 라커룸에 붙인다', 'm+4', '선수들이 기사를 읽고 눈빛이 달라졌습니다.']),
  lgE('ground', 'keeper', 'camp', 'any', 'bat', '구장 정비', '구장 관리인이 잔디 상태가 좋지 않다고 알려 줍니다.',
    ['구단에 정비 예산을 요청한다', 'o-1 c+3', '정비가 이루어져 선수들의 몸이 덜 힘들어졌습니다.'], ['선수들과 같이 잔디를 손본다', 'm+2', '모두 장갑을 끼고 땀을 흘렸습니다. 팀워크가 돈독해졌습니다.'], ['이대로 경기를 한다', 'c-2 o+1', '비용은 아꼈지만 선수들이 불편해했습니다.']),
  lgE('kids', 'kidfan', 'park', 'any', 'bat', '유소년 야구단 방문', '유소년 야구단 어린이들이 구장에 놀러 왔습니다.',
    ['사인회를 연다', 'f+4 c-1', '어린이들이 사인을 받고 환하게 웃었습니다.'], ['같이 캐치볼을 한다', 'f+3 m+2 c-1', '선수들도 어린 시절이 떠올라 즐거워했습니다.'], ['코치를 보내 인사만 한다', 'f+1', '짧지만 따뜻한 인사였습니다.']),
  lgE('vet', 'legend', 'locker', 'any', 'vet', '베테랑의 쓴소리', '{p이} 어린 선수들의 훈련 태도를 두고 한마디 하고 싶어 합니다.',
    ['베테랑에게 맡긴다', 'm+2', '따끔한 조언이 오갔습니다. 어린 선수들이 눈을 반짝였습니다.'], ['감독이 직접 이야기한다', 'o+1 m-1', '분위기가 딱딱해졌지만 규율이 섰습니다.'], ['따로 불러 차 한잔 한다', 'm+1 c+1', '서로 속 이야기를 나눴습니다.']),
  lgE('family', 'mate', 'locker', 'any', 'bat', '한 선수의 부탁', '{p이} 집안일이 생겨 하루만 쉬고 싶다고 어렵게 말을 꺼냈습니다.',
    ['흔쾌히 보내 준다', 'm+3 c+1', '"감사합니다. 꼭 보답하겠습니다." 선수단이 감독을 다시 보았습니다.'], ['경기 뒤에 가도 되겠느냐고 묻는다', 'm-1 o+1', '선수는 사정을 이해하고 경기 뒤에 떠났습니다.'], ['코치와 상의해 결정한다', 'm+1', '코치들과 의논해 하루를 쉬게 했습니다.']),
  lgE('data', 'analyst', 'office', 'any', 'bat', '새 분석 방식', '분석원이 새로운 데이터 분석 방식을 도입하자고 합니다. 처음에는 시간이 좀 걸립니다.',
    ['지금 바로 도입한다', 'o+1 c-1 m-1', '배울 게 많아 처음엔 피곤했습니다. 구단은 만족했습니다.'], ['다음 시즌으로 미룬다', 'm+1', '급한 불부터 끄기로 했습니다.'], ['선발진에만 먼저 써 본다', 'o+1 m+1', '작게 시작해 반응을 보기로 했습니다.']),
  lgE('paper1', 'press', 'press', 'ls3', 'bat', '위기설 보도', '"감독 위기설"이라는 기사가 났습니다. 기자가 소감을 묻습니다.',
    ['"책임은 제가 집니다."', 'o+2 m+1 f+1', '선수들이 감독을 다시 보게 되었습니다.'], ['"선수들은 잘하고 있습니다."', 'm+3 o-1', '선수들은 감동했지만 구단은 걱정했습니다.'], ['말을 아낀다', 'f-1', '기사는 짧게 끝났습니다.']),
  lgE('party', 'mate', 'cafe', 'high', 'bat', '승리 뒤 회식', '연승 분위기를 타고 선수들이 회식을 하고 싶어 합니다.',
    ['모두 함께 간다', 'm+4 c-2', '웃음이 끊이지 않았습니다. 다음 날 몸은 조금 무거웠습니다.'], ['각자 푹 쉬게 한다', 'c+3', '다들 일찍 자고 개운하게 일어났습니다.'], ['가족과 보내게 한다', 'm+2 c+1', '선수들이 가족과 따뜻한 시간을 보냈습니다.']),
  lgE('owner', 'gm', 'office', 'any', 'bat', '구단주의 안부', '단장이 "구단주께서 팀 분위기를 궁금해하십니다."라고 전합니다.',
    ['있는 그대로 보고한다', 'o+2', '솔직한 보고에 구단주가 고개를 끄덕였습니다.'], ['자신 있다고만 말한다', 'o+1 m+1', '밝은 이야기만 전했습니다. 선수단이 힘을 얻었습니다.'], ['더 지원이 필요하다고 말한다', 'o-1 c+3', '조금 눈치가 보였지만 트레이닝 지원이 나왔습니다.']),
  lgE('letter', 'fan', 'park', 'any', 'bat', '어린 팬의 편지', '어린 팬이 손으로 쓴 편지를 보냈습니다. "꼭 이겨 주세요."',
    ['선수단 앞에서 읽어 준다', 'm+3 f+1', '라커룸이 조용해졌다가 박수가 나왔습니다.'], ['답장을 직접 쓴다', 'f+3', '답장을 받은 아이의 가족이 SNS에 올렸습니다.'], ['소중히 간직한다', 'm+1', '편지는 감독실 책상에 놓였습니다.']),
  lgE('rain', 'coach', 'camp', 'any', 'bat', '비 오는 날 훈련', '비가 와서 야외 훈련이 어렵습니다. 코치가 방법을 묻습니다.',
    ['실내에서 가볍게 훈련한다', 'm+1 c-1', '실내 훈련장이 북적였습니다.'], ['모두 쉬게 한다', 'c+3', '선수들이 모처럼 느긋하게 쉬었습니다.'], ['자체 청백전을 연다', 'm+2 c-2', '선수들이 경쟁하며 웃고 떠들었습니다.']),
  lgE('morning', 'coach', 'camp', 'low', 'bat', '아침 훈련', '요즘 선수들이 지쳐 보입니다. 코치가 아침 훈련을 줄이자고 합니다.',
    ['아침 훈련을 줄인다', 'c+4 m+1 o-1', '선수들이 한결 밝아졌습니다.'], ['그대로 유지한다', 'o+1 m-2', '"정신력이 중요합니다." 선수들의 표정이 어두웠습니다.'], ['선수들에게 고르게 한다', 'm+3', '모두가 직접 정해서 책임감이 생겼습니다.']),
  lgE('scout', 'analyst', 'office', 'any', 'bat', '상대 분석', '분석원이 다음 상대의 약점을 정리해 왔습니다. 누구에게 알려 줄까요?',
    ['선수 모두에게 공유한다', 'o+1 c-1 m+1', '선수들이 열심히 읽었습니다.'], ['선발 투수와 포수에게만 알려 준다', 'c+1', '꼭 필요한 사람에게 간단히 전했습니다.'], ['감독이 머릿속에 담아 둔다', 'o+1 m-1', '작전은 날카로워졌지만 선수들은 몰랐습니다.']),
  lgE('ump', 'press', 'press', 'any', 'bat', '판정 논란', '어제 판정이 아쉬웠다는 이야기가 나옵니다. 기자가 감독님의 생각을 묻습니다.',
    ['"침착하게 받아들이겠습니다."', 'o+1 f+1', '성숙한 모습이 칭찬을 받았습니다.'], ['"솔직히 아쉬웠습니다."', 'm+3 f+1 o-2', '선수들은 속이 시원했지만 구단은 곤란해했습니다.'], ['"심판은 심판의 일을 합니다."', 'o+1', '단정한 한마디로 마무리됐습니다.']),
  lgE('local', 'anchor', 'stage', 'any', 'bat', '지역 방송 출연', '지역 방송에서 감독님을 초대했습니다. 생방송입니다.',
    ['직접 나간다', 'f+4 c-2', '재치 있는 답변으로 팬이 늘었습니다.'], ['코치를 대신 보낸다', 'f+2', '코치가 무난하게 이야기했습니다.'], ['정중히 거절한다', 'c+1 f-1', '방송국은 아쉬워했습니다.']),
  lgE('newbie', 'rookie', 'locker', 'early', 'rk', '신인의 적응', '{p은} 아직 팀이 낯설어 혼자 밥을 먹고 있습니다.',
    ['선배와 짝을 지어 준다', 'm+2', '선배가 챙겨 주니 표정이 풀렸습니다.'], ['감독이 직접 식사를 같이 한다', 'm+3 c-1', '"감독님과 밥을 먹다니!" 신인은 무척 기뻐했습니다.'], ['알아서 적응하게 둔다', 'm-1', '신인은 한동안 조용했습니다.']),
  lgE('retire', 'legend', 'locker', 'late', 'vet', '베테랑의 고민', '{p이} 올 시즌을 마치면 선수 생활을 정리할지 고민된다고 털어놓았습니다.',
    ['끝까지 선택을 존중한다', 'm+2', '"마지막까지 최선을 다하겠습니다." 베테랑이 웃었습니다.'], ['남은 경기에서 중요한 역할을 맡긴다', 'm+3 c-1', '선수는 "한 번 더 불태우겠습니다"라고 답했습니다.'], ['시즌이 끝나고 다시 이야기하자고 한다', 'o+1', '지금은 경기에 집중하기로 했습니다.']),
  lgE('schedule', 'coach', 'office', 'late', 'bat', '빡빡한 일정', '이번 주 경기가 연달아 있어서 선수들이 힘들어 합니다.',
    ['휴식일을 한 번 더 끼운다', 'c+4 m-1', '몸이 가벼워졌습니다. 몇몇은 감을 잃을까 걱정했습니다.'], ['그대로 밀고 간다', 'm+1 c-3', '선수들이 이를 악물었습니다.'], ['선수마다 따로 관리한다', 'c+2 o-1', '관리가 복잡했지만 불만은 적었습니다.']),
  lgE('shower', 'keeper', 'locker', 'any', 'bat', '시설 불만', '선수들이 샤워실 온수가 잘 나오지 않는다고 합니다.',
    ['구단에 고쳐 달라고 요청한다', 'o-1 m+2 c+1', '며칠 뒤 새 보일러가 들어왔습니다.'], ['관리인과 임시로 고친다', 'm+2', '임시로 고쳤습니다. 선수들이 고마워했습니다.'], ['조금만 참아 달라고 한다', 'm-2 o+1', '선수들의 표정이 굳었습니다.']),
  lgE('charity', 'fan', 'park', 'any', 'bat', '지역 봉사', '지역 복지 시설에서 선수단 방문을 요청했습니다.',
    ['선수 몇 명과 직접 간다', 'f+3 m+1 c-1', '선수들이 어르신들과 이야기하고 사진을 찍었습니다.'], ['구단 이름으로 기부한다', 'f+2 o+1', '기부 소식이 짧게 보도되었습니다.'], ['시즌 뒤로 미룬다', 'c+1 f-1', '시즌이 끝난 뒤에 가기로 약속했습니다.']),
  lgE('mascot', 'fan', 'stage', 'any', 'bat', '마스코트 행사', '구단 마스코트와 선수단이 함께하는 홈 경기 이벤트를 준비하고 있습니다.',
    ['선수들이 참여한다', 'f+3 m+2 c-1', '관중석이 들썩였습니다.'], ['마스코트만 나가게 한다', 'f+2', '아이들이 즐거워했습니다.'], ['경기에 집중하자고 한다', 'c+1 f-1', '구단 직원들이 아쉬워했습니다.']),
  lgE('critic', 'press', 'press', 'any', 'bat', '해설위원의 비판', '해설위원이 우리의 작전을 날카롭게 비판했습니다.',
    ['"경기를 보고 말씀하십시오."', 'm+2 f+1 o-1', '선수들이 속이 시원하다 했지만 해설위원은 불쾌해했습니다.'], ['"맞는 말씀입니다."', 'o+1 f+1', '솔직한 태도가 좋은 평가를 받았습니다.'], ['신경 쓰지 않는다', 'm+1', '선수들에게는 "우리 야구를 하자"고만 했습니다.']),
  lgE('survey', 'mental', 'office', 'low', 'bat', '분위기 조사', '심리 상담 코치가 선수들의 마음 상태를 간단히 조사했습니다.',
    ['결과를 모두에게 공개한다', 'm+3 o-1', '서로의 마음을 알게 되었습니다.'], ['비공개로 감독만 본다', 'c+1 m+1', '세심하게 필요한 대화를 따로 했습니다.'], ['일주일에 한 번 대화 시간을 만든다', 'm+2 c-1', '매주 짧은 대화를 하기로 했습니다.']),
  lgE('pitchcount', 'coach', 'camp', 'any', 'pit', '투구수 논쟁', '투수 코치는 {p의} 투구수를 아끼자고 하고, {p은} 더 던지고 싶어 합니다.',
    ['코치 의견을 따른다', 'c+3 m-1', '선수는 아쉬워했지만 팔은 건강했습니다.'], ['선수 의견을 존중한다', 'm+3 c-2', '선수는 힘차게 던졌습니다.', 70, 'c-4 m-1', '던지는 중에 팔이 무거워 일찍 교체했습니다.'], ['경기 중 상황을 보고 정한다', 'o+1', '감독의 감을 믿어 보기로 했습니다.']),
  lgE('hero', 'press', 'press', 'high', 'bat', '승리 인터뷰', '연승 중입니다. 기자들이 비결을 묻습니다.',
    ['"모두 선수들 덕분입니다."', 'm+3 f+1', '선수들이 겸손한 감독에게 감동했습니다.'], ['"구단 지원 덕분입니다."', 'o+2', '구단주가 흐뭇해했습니다.'], ['"팬 여러분의 응원 덕분입니다."', 'f+3']),
  lgE('promo', 'gm', 'office', 'any', 'bat', '관중 늘리기', '단장이 이번 달 관중을 늘릴 방법이 없느냐고 묻습니다.',
    ['이벤트에 선수들을 내보낸다', 'f+3 o+1 c-1', '이벤트가 성공해 관중이 늘었습니다.'], ['성적이 최고의 이벤트라고 답한다', 'm+1 o-1', '단장은 쓴웃음을 지었습니다.'], ['어린이 팬 초청을 제안한다', 'f+2 o+1', '구단이 좋은 생각이라며 받아들였습니다.']),
  lgE('rivalprep', 'analyst', 'office', 'rival', 'bat', '라이벌전 작전', '곧 라이벌과 붙습니다. 분석원이 작전 회의를 제안합니다.',
    ['정면 승부로 간다', 'm+3 c-1', '"한번 붙어 봅시다!" 선수들의 눈이 빛났습니다.'], ['수비와 불펜 위주로 간다', 'c+1 o+1', '차분하게 준비했습니다.'], ['평소와 똑같이 한다', 'm+1', '특별한 준비는 없었습니다. 선수들은 편하게 잤습니다.']),
  lgE('rivalgreet', 'rival', 'locker', 'rival', 'bat', '라이벌 팀의 인사', '라이벌 팀 코치가 훈련장에서 반갑게 인사를 건넸습니다.',
    ['웃으며 악수한다', 'f+2 o+1', '두 팀의 매너가 팬들에게 좋은 인상을 남겼습니다.'], ['짧게 고개만 끄덕인다', 'm+1', '선수들도 긴장을 풀지 않았습니다.'], ['대화를 피한다', 'm+2 f-1', '선수들은 "이번엔 반드시 이긴다"며 눈을 마주쳤습니다.']),
  lgE('slogan', 'mate', 'locker', 'early', 'bat', '팀 구호', '선수들이 올해 팀 구호를 직접 정하고 싶다고 합니다.',
    ['선수들끼리 투표해서 정한다', 'm+4', '재미있는 구호가 뽑혔고 모두 웃었습니다.'], ['감독이 하나 제안한다', 'm+2 o+1', '정직하고 힘 있는 구호였습니다.'], ['구단에 맡긴다', 'o+1 m-1', '평범한 구호가 걸렸습니다.']),
  lgE('video', 'analyst', 'office', 'any', 'bat', '훈련 영상', '구단 홍보팀이 훈련 장면을 영상으로 올리자고 합니다.',
    ['좋은 장면만 올린다', 'f+3', '영상이 많이 퍼졌습니다.'], ['웃긴 장면도 올린다', 'f+4 m+1 o-1', '팬들이 선수들의 친근함에 환호했습니다.'], ['올리지 않는다', 'c+1', '훈련은 조용히 이어졌습니다.']),
  lgE('fan2', 'fan', 'stage', 'ws4', 'bat', '연승 기념', '연승 기념으로 팬들이 응원 현수막을 만들어 왔습니다.',
    ['선수단 전체가 인사하러 간다', 'f+4 m+2', '관중석이 환호로 가득 찼습니다.'], ['감독만 나가 감사 인사를 한다', 'f+2'], ['다음 홈 경기에서 걸어 달라고 한다', 'f+1 m+1']),
  lgE('holiday', 'gm', 'office', 'late', 'bat', '감독의 휴가', '단장이 "조금 쉬셔도 됩니다."라고 말합니다. 시즌 막판입니다.',
    ['잠깐 쉰다', 'c+2 m+1 o-1', '마음을 가다듬고 돌아왔습니다.'], ['계속 일한다', 'o+1 m-1', '구단은 열정을 높이 샀습니다.'], ['코치들에게 하루 맡긴다', 'm+1 o-1']),
  lgE('bat1', 'coach', 'camp', 'any', 'bat', '타격 폼 고민', '{p이} 타격 폼을 바꾸겠다고 합니다. 코치들 의견은 반반입니다.',
    ['바꿔 보라고 한다', 'm+2 c-1', '새로운 폼으로 연습하는 모습이 즐거워 보였습니다.', 55, 'm-2 c-2', '폼이 맞지 않아 감을 잃고 원래대로 돌아왔습니다.'], ['지금 폼을 유지시킨다', 'c+1 o+1', '선수는 아쉬워했지만 기본기를 다졌습니다.'], ['시즌이 끝난 뒤에 하자고 한다', 'o+1']),
  lgE('trade2', 'gm', 'office', 'bot', 'bat', '구단의 걱정', '순위가 많이 아래입니다. 단장이 "계획이 있으십니까?"라고 묻습니다.',
    ['젊은 선수를 키우겠다고 한다', 'o+1 m+1', '긴 안목의 이야기에 구단이 조금 안심했습니다.'], ['다음 달 반등을 약속한다', 'o+2 m-1', '약속을 지켜야 하는 부담이 생겼습니다.'], ['지원이 더 필요하다고 한다', 'o-1 c+3']),
  lgE('dugout', 'senior', 'locker', 'any', 'vet', '더그아웃 분위기', '{p이} 더그아웃에서 큰 소리로 응원을 이끌고 있습니다.',
    ['더 크게 하라고 격려한다', 'm+3 c-1', '더그아웃이 시끌벅적했습니다.'], ['적당히 하라고 한다', 'c+1 o+1', '분위기는 조금 차분해졌습니다.'], ['함께 목소리를 낸다', 'm+4 c-2', '감독의 외침에 모두가 깜짝 놀라며 크게 웃었습니다.']),
  lgE('mvpbuzz', 'press', 'press', 'top', 'bat', '우승 후보 보도', '언론이 우리를 우승 후보로 꼽았습니다. 기자가 소감을 묻습니다.',
    ['"과분한 평가입니다."', 'm+1 o+1', '선수들이 겸손함을 배웠습니다.'], ['"우승이 목표입니다."', 'f+3 o+2 m-1', '기대가 커졌습니다. 부담도 커졌습니다.'], ['"아직 갈 길이 멉니다."', 'c+1 o+1', '팀이 들뜨지 않았습니다.']),
];

/* ---------- 시즌 끝 평가: 구단주 신임 · 보상 · 결산 ---------- */
// 코인은 이 기기의 코인 장부(bb_coin의 paid)에 키를 남겨 한 번만 줌 (같은 시즌 보상은 되풀이로 받을 수 없음)
function lgCoin(L, S, key, amt, why){
  if(amt <= 0 || S.paid[key]) return 0;
  S.paid[key] = amt;
  try{
    if(typeof coinState === 'function' && typeof coinAdd === 'function'){
      const c = coinState(), k = `lgs:${typeof saveCid === 'function' ? saveCid(L, 'league') : 'x'}:${key}`; c.paid ||= {};
      if(c.paid[k]) return 0;
      c.paid[k] = amt; ls.set('bb_coin', c); coinAdd(amt, why);
    }
  }catch(e){}
  return amt;
}
function lgTitleOf(S){
  const t = S.tot, sc = Math.floor(t.seasons * 3 + t.champ * 12 + t.post * 4 + t.goals * 3 + Math.max(0, t.w - t.l) / 8);
  let i = 0; LG_TITLE_AT.forEach((a, k) => { if(sc >= a) i = k; });
  return { i, name:LG_TITLES[i], score:sc, next: LG_TITLE_AT[i + 1], nextName: LG_TITLES[i + 1] };
}
function lgEval(L, S){
  S.evalSeason = L.season;
  const T = L.teams[L.my], rank = finalRank(L), post = !!(L.post && L.post.seeds.includes(L.my)), champ = L.champ === L.my, picked = lgGoalOf(S);
  const o = picked || (S.goal && S.goal.opts[Math.min(1, S.goal.opts.length - 1)]); if(!o) return;
  const bigOk = lgBigOk(L, o, rank, post, champ, T.w), smalls = o.small.map(k => ({ k, text: lgSmallText(S, k), ok: !!LG_SMALL[k].ok(L, S) }));
  const nOk = smalls.filter(x => x.ok).length, before = S.trust, titleBefore = lgTitleOf(S).i;
  let dt = (bigOk ? o.trust : o.miss) + nOk * 2 + (champ ? 4 : 0);
  if(!picked) dt = Math.round(dt / 2);
  const rv = S.rival, rivalWin = !!(rv && rv.w > rv.l);
  if(rivalWin) dt += 1;
  S.trust = lgClamp(S.trust + dt);
  const rewards = [];
  if(picked){
    let coin = (bigOk ? o.coin : 0) + nOk * 100;
    if(bigOk){ if(typeof capOf === 'function'){ L.cap = capOf(L) + o.cap; rewards.push(`연봉 총액 상한이 ${o.cap}억 원 늘었습니다(지금 ${typeof eok === 'function' ? eok(L.cap) : L.cap}).`); } if(S.trust >= 70) S.support = 3; }
    const got = lgCoin(L, S, `s${L.season}`, coin, '리그 구단주 목표 보상'); if(got) rewards.push(`구단주 보상 코인 ${got}개.`);
  } else rewards.push('이번 시즌은 목표를 정하지 않아 보상이 없습니다.');
  if(rivalWin){ const g = lgCoin(L, S, `r${L.season}`, 100, '리그 라이벌전 우세'); rewards.push(`라이벌 ${teamName(rv.key)}에게 ${rv.w}승 ${rv.l}패로 앞서 팬들이 열광했습니다${g ? `. 코인 ${g}개.` : '.'}`); S.fans = lgClamp(S.fans + 3); }
  if(S.support) rewards.push('구단이 훈련 지원을 약속했습니다. 다음 시즌에 팀 사기와 컨디션이 조금 더 높게 시작합니다.');
  const t = S.tot; t.seasons++; t.w += T.w; t.l += T.l; t.d += T.d; if(post) t.post++; if(champ) t.champ++; if(bigOk) t.goals++; t.trustMax = Math.max(t.trustMax, S.trust);
  // 올해의 우리 선수
  let star = null, sv = -1; allPlayers(T).forEach(p => { const v = typeof mvpScore === 'function' ? mvpScore(p) : 0; if(v > sv){ sv = v; star = p; } });
  const starLine = star ? (star.vel ? `${star.name}: ${(star.ss || {}).w || 0}승 ${(star.ss || {}).l || 0}패${(star.ss || {}).sv ? ` ${star.ss.sv}세이브` : ''}, 평균자책점 ${(star.ss || {}).out ? eraOf(star.ss).toFixed(2) : '-'}` : `${star.name}: 타율 ${avgText(avgOf(star.ss || {}))}, 홈런 ${(star.ss || {}).hr || 0}, 타점 ${(star.ss || {}).rbi || 0}`) : '';
  const b = S.best, bestLine = b ? `${b.day}일째 ${b.home ? '홈' : '원정'}에서 ${teamName(b.opp)}를 ${b.my} 대 ${b.ot}로 이겼습니다${b.rival ? '(라이벌전)' : ''}.` : '';
  const q = LG_QUOTE[dt >= 14 ? 'great' : bigOk ? 'good' : dt <= -8 ? 'bad' : 'miss'];
  const quote = q[(L.season + S.tot.seasons) % q.length];
  const tt = lgTitleOf(S);
  S.recap = { season:L.season, picked: !!picked, goalName:o.name, goalText:o.big.text, bigOk, smalls, dt, trust:S.trust, before, rewards, rank, w:T.w, l:T.l, d:T.d, champ, post, best:bestLine, star: starLine ? { name:star.name, line:starLine } : null,
    quote, title:tt.name, titleUp: tt.i > titleBefore, seen:false };
  S.hist.push({ season:L.season, goal:o.name, ok:bigOk, small:nOk, dt, trust:S.trust, rank });
  if(S.hist.length > 30) S.hist.shift();
  if(S.trust <= 10){ S.crisis = { season:L.season, done:false }; S.tot.crises++; }
}

/* ---------- 첫 화면에서 해야 할 일 (목표 고르기 · 결산 보기 · 마지막 기회) ---------- */
function lgDue(L){
  if(typeof window !== 'undefined' && window.LGSTORY_OFF) return null;   // 시험에서 구단주 목표 화면을 건너뛸 때
  const S = lgS(L); if(!S) return null;
  if(L.phase === 'done' && S.recap && S.recap.season === L.season && !S.recap.seen) return 'recap';
  if(S.crisis && !S.crisis.done && (L.phase === 'done' || L.phase === 'season')) return 'crisis';
  if(L.phase === 'season' && S.goal && S.goal.season === L.season && S.goal.pick == null && !S.goal.defer && S.goal.opts.length > 1 && L.day < L.len * 0.5) return 'goal';
  return null;
}
const lgDueScreen = L => { const d = lgDue(L); return d === 'recap' ? lgRecapScreen() : d === 'crisis' ? lgCrisisScreen() : lgGoalPick(); };
const lgOpt = (L, n) => { const S = lgS(L); if(!S) return null; const un = S.ev.pend.length + (S.goal && S.goal.pick == null && S.goal.opts.length > 1 && L.phase === 'season' ? 1 : 0);
  return { n, key:'gm', t: un ? '감독실에 일이 있습니다' : '감독실', s:`팀 사기 ${Math.round(S.morale)}, 구단주 신임 ${Math.round(S.trust)}. 선수 면담, 인터뷰, 구단주 목표, 라이벌, 시즌 결산`, unread: un, act: v => go(lgOffice, v) }; };
const LG_RIVAL_LINE = ['라이벌전입니다. 오늘만큼은 지고 싶지 않습니다.', '올해 우리를 가장 신경 쓰는 팀과의 만남입니다.', '라이벌 팀 선수들도 눈빛이 다릅니다.', '관중석이 일찍부터 가득 찼습니다.', '맞대결 기록이 걸린 경기입니다.'];
function lgStatusLine(L){
  const S = lgS(L); if(!S) return '';
  let s = `팀 사기 ${Math.round(S.morale)}, 구단주 신임 ${Math.round(S.trust)}.`;
  const g = L.phase === 'season' ? myGameToday(L) : null;
  if(g && S.rival && (g.a === S.rival.key || g.h === S.rival.key)) s += ` 오늘은 라이벌 ${teamName(S.rival.key)}전입니다. ${LG_RIVAL_LINE[(L.day + L.season) % LG_RIVAL_LINE.length]} (이번 시즌 ${S.rival.w}승 ${S.rival.l}패)`;
  return s;
}
// 새 시즌: leagueNextSeason 끝에서
function lgNext(L){ const S = lgS(L); if(!S) return; try{ lgNewSeason(L, S); }catch(e){ if(typeof console !== 'undefined') console.warn('감독 이야기 새 시즌 실패', e); } }

/* ---------- 화면 ---------- */
const lgMeters = S => [['팀 사기', S.morale], ['선수 컨디션', S.cond], ['팬 인기', S.fans], ['구단주 신임', S.trust]].map(([k, v]) => [k, Math.round(v)]);
const lgMeterText = S => lgMeters(S).map(([k, v]) => `${k} ${v}`).join(', ');
function lgOffice(){
  const L = LG(), S = lgS(L), g = lgGoalOf(S), pend = S.ev.pend, rv = S.rival, tt = lgTitleOf(S);
  const say = [`감독실입니다. ${lgMeterText(S)}.`, pend.length ? `답할 일이 ${pend.length}개 있습니다.` : '지금 답할 일은 없습니다.',
    g ? `구단주 목표(${g.name}): ${g.big.text}.` : S.goal && S.goal.opts.length > 1 && L.phase === 'season' ? '아직 이번 시즌 구단주 목표를 고르지 않았습니다.' : '', rv ? `라이벌: ${teamName(rv.key)}, 이번 시즌 ${rv.w}승 ${rv.l}패.` : '', `감독 칭호: ${tt.name}.`].filter(Boolean);
  const back = v => go(lhome(), v);
  return { kind:'lg-gm', skTitle:'감독실', q:'감독실입니다. 무엇을 할까요?', say, note:[], back, opts:[
    { n:1, key:'gm-ev', t: pend.length ? `답할 일 보기 (${pend.length}개)` : '답할 일', s: pend.length ? pend.map(p => lgEvById(p.id).title).join(', ') : '며칠에 한 번 일이 생깁니다. 쌓아 둘 수 있는 일은 최대 두 개입니다.', unread: pend.length, act: v => pend.length ? go(() => lgEventScreen(0), v) : stay('지금 답할 일은 없습니다.') },
    { n:2, key:'gm-goal', t:'구단주 목표', s: g ? g.big.text : '이번 시즌 목표 고르기', act: v => go(() => (S.goal && S.goal.pick == null && S.goal.opts.length > 1 && L.phase === 'season' ? lgGoalPick() : lgGoalView()), v) },
    { n:3, key:'gm-rival', t:'라이벌', s: rv ? `${teamName(rv.key)}, 이번 시즌 ${rv.w}승 ${rv.l}패` : '', act: v => go(lgRivalScreen, v) },
    { n:4, key:'gm-recap', t:'지난 시즌 결산', hide: !S.recap, s: S.recap ? `${S.recap.season}시즌` : '', act: v => go(() => lgRecapScreen(true), v) },
    { n:5, key:'gm-rec', t:'감독 기록과 칭호', s:`지금 칭호 ${tt.name}`, act: v => go(lgCareerScreen, v) },
    { n:9, t:'돌아가기', act: back } ] };
}
function lgEventScreen(i){
  const L = LG(), S = lgS(L), pend = S.ev.pend[i]; if(!pend) return lgOffice();
  const ev = lgEvById(pend.id), text = lgTpl(ev.text, pend.p), back = v => go(lgOffice, v);
  return { kind:'lg-talk', skTitle:ev.title, who:ev.who, bg:ev.bg, title:ev.title, text, q:`${ev.title}. ${text} 어떻게 할까요?`, back, opts:[
    ...ev.opts.map((o, k) => ({ n:k + 1, t:o.t, s: o.pct ? `성공 ${o.pct}%이면 ${lgFxHint(o.fx)}. 실패하면 ${lgFxHint(o.fx2)}.` : lgFxHint(o.fx), act: v => lgAnswer(pend, k, v) })),
    { n:9, t:'나중에 하기', s:'일은 잠시 쌓아 둘 수 있지만 오래되면 저절로 지나갑니다.', act: back } ] };
}
function lgAnswer(pend, k, v){
  const L = LG(), S = lgS(L), ev = lgEvById(pend.id), pick = ev.opts[k].t, r = lgChoose(L, S, pend, k);
  if(!r) return go(lgOffice, v);
  saveLeague();
  const hint = ['m', 'c', 'f', 'o'].filter(x => r.fx[x]).map(x => `${LG_FXN[x]} ${r.fx[x] > 0 ? '+' : ''}${r.fx[x]}`);
  go(() => ({ kind:'lg-talk', skTitle:ev.title, who:ev.who, bg:ev.bg, title:ev.title, after:true, chips:hint, text:r.res, q:`${pick}. ${r.res}${hint.length ? ` ${hint.join(', ')}.` : ''}`, opts:[
    { n:1, t: LG().story.ev.pend.length ? '다음 일 보기' : '감독실로', act: v2 => go(LG().story.ev.pend.length ? () => lgEventScreen(0) : lgOffice, v2) }] }), v);
}
function lgGoalPick(){
  const L = LG(), S = lgS(L), G0 = S.goal, back = v => go(lhome(), v);
  const text = `${L.season}시즌 목표를 정해 주십시오. 우리 팀 전력은 리그 ${G0.r0}위로 봅니다. 높은 목표일수록 보상이 큽니다.`;
  return { kind:'lg-talk', skTitle:'구단주 목표', who:'gm', bg:'office', title:'구단주 목표', text, q:`구단주 목표입니다. ${text} 하나를 고르세요.`, back, opts:[
    ...G0.opts.map((o, k) => ({ n:k + 1, t:`${o.name}: ${o.big.text}`, s:`작은 목표: ${o.small.map(x => lgSmallText(S, x)).join(', ')}. 달성하면 신임 +${o.trust}, 연봉 총액 상한 +${o.cap}억 원, 코인 ${o.coin}개. 못 하면 신임 ${o.miss}.`,
      act: v => { G0.pick = k; saveLeague(); go(() => ({ kind:'lg-talk', skTitle:'구단주 목표', who:'gm', bg:'office', after:true, title:'구단주 목표', text:`좋습니다. ${o.name} 목표, ${o.big.text}. 기대하겠습니다.`, q:`${o.name} 목표를 골랐습니다. ${o.big.text}. 구단주가 기대하겠다고 합니다.`,
        opts:[{ n:1, t:'리그 첫 화면으로', act: v2 => go(lhome(), v2) }, { n:2, t:'감독실로', act: v2 => go(lgOffice, v2) }] }), v); } })),
    { n:9, t:'나중에 고르기', s:'감독실에서 시즌 절반이 되기 전까지 고를 수 있습니다.', act: v => { G0.defer = true; saveLeague(); back(v); } } ] };
}
function lgGoalView(){
  const L = LG(), S = lgS(L), g = lgGoalOf(S), r = myRank(L), T = L.teams[L.my], st = S.st;
  const say = g ? [`${L.season}시즌 구단주 목표(${g.name}): ${g.big.text}.`, `지금 정규 시즌 ${r.rank}위, ${T.w}승 ${T.l}패.`, ...g.small.map(k => `작은 목표: ${lgSmallText(S, k)}. ${{ ls:`지금까지 최장 ${st.ls}연패`, ws:`지금까지 최장 ${st.ws}연승`, rival:`라이벌 전적 ${S.rival.w}승 ${S.rival.l}패`, ans:`답한 일 ${st.ans}번`, fans:`지금 팬 인기 ${Math.round(S.fans)}`, home:`홈 ${st.hw}승 ${st.hl}패` }[k]}.`),
    `보상: 신임 +${g.trust}, 연봉 총액 상한 +${g.cap}억 원, 코인 ${g.coin}개 (시즌 끝에 평가).`] : ['이번 시즌은 구단주 목표를 고르지 않았습니다.'];
  return { kind:'lg-goal', skTitle:'구단주 목표', q:'구단주 목표입니다.', say, back: v => go(lgOffice, v), opts:[{ n:9, t:'돌아가기', act: v => go(lgOffice, v) }] };
}
function lgRivalScreen(){
  const L = LG(), S = lgS(L), rv = S.rival, st = standings(L), x = st.find(y => y.T.key === rv.key);
  const say = [`이번 시즌 라이벌은 ${teamName(rv.key)}입니다. 전력이 비슷한 팀입니다.`, `이번 시즌 맞대결 ${rv.w}승 ${rv.l}패${rv.d ? ` ${rv.d}무` : ''}. 그 팀은 지금 ${x.rank}위.`,
    '시즌이 끝날 때 맞대결에서 이기는 경기가 더 많으면 코인 100개와 신임 +1, 팬 인기 보너스를 받습니다.', ...(S.best && S.best.rival ? [`가장 좋았던 라이벌전: ${S.best.day}일째 ${S.best.my} 대 ${S.best.ot} 승리.`] : [])];
  return { kind:'lg-rival', skTitle:'라이벌', q:'라이벌입니다.', say, back: v => go(lgOffice, v), opts:[{ n:9, t:'돌아가기', act: v => go(lgOffice, v) }] };
}
function lgRecapScreen(again){
  const L = LG(), S = lgS(L), R = S.recap; if(!R) return lgOffice();
  const say = [`${R.season}시즌 감독 결산입니다. 정규 시즌 ${R.rank}위, ${R.w}승 ${R.l}패${R.d ? ` ${R.d}무` : ''}${R.champ ? ', 한국시리즈 우승' : R.post ? ', 포스트시즌 진출' : ''}.`,
    `구단주 목표(${R.goalName}): ${R.goalText}. ${R.bigOk ? '달성!' : '달성하지 못했습니다.'}`, ...R.smalls.map(x => `작은 목표: ${x.text}. ${x.ok ? '달성' : '못 함'}.`),
    `구단주 신임 ${Math.round(R.before)}에서 ${Math.round(R.trust)}로 ${R.dt >= 0 ? '+' : ''}${R.dt}.`, ...R.rewards, R.best ? `가장 좋았던 경기: ${R.best}` : '', R.star ? `올해의 우리 선수: ${R.star.line}.` : '',
    `구단주 한마디: "${R.quote}"`, `감독 칭호: ${R.title}${R.titleUp ? '. 칭호가 올랐습니다!' : '.'}`].filter(Boolean);
  const done = v => { R.seen = true; saveLeague(); go(again ? lgOffice : lhome(), v); };
  return { kind:'lg-recap', skTitle:'시즌 결산', R, q:'시즌 결산입니다. 위 글을 한 줄씩 읽어 보세요.', say, back: again ? done : null, opts:[{ n:1, t: again ? '감독실로' : '확인', act: done }] };
}
function lgCrisisScreen(){
  const L = LG(), S = lgS(L), back = v => go(lhome(), v);
  const text = '구단주님이 감독님을 불렀습니다. "신임이 바닥났습니다. 그래도 해임하지는 않겠습니다. 마지막 기회를 드리죠." 리그 저장은 그대로 남습니다.';
  const fin = (v, why, lines) => { S.crisis.done = true; saveLeague(); go(() => ({ kind:'lg-talk', skTitle:'마지막 기회', who:'gm', bg:'office', after:true, title:'마지막 기회', text:lines, q:`${why}. ${lines}`, opts:[{ n:1, t:'리그 첫 화면으로', act: v2 => go(lhome(), v2) }] }), v); };
  return { kind:'lg-talk', skTitle:'마지막 기회', who:'gm', bg:'office', title:'해임 위기', text, q:`해임 위기입니다. ${text} 어떻게 할까요?`, opts:[
    { n:1, t:'안정 목표 하나만 받고 다시 시작한다', s:'신임 25로 시작. 다음 시즌 목표는 "안정" 하나입니다.', act: v => { S.trust = 25; S.force = 'steady'; fin(v, '안정 목표를 받았습니다', '신임이 25로 올랐습니다. 다음 시즌은 안정 목표 하나만 맡습니다.'); } },
    { n:2, t:'선수단을 정비하겠다고 약속한다', s:'신임 20, 팀 사기와 컨디션이 조금 오름. 연봉 총액 상한이 1억 원 줄어듭니다.', act: v => { S.trust = 20; S.morale = lgClamp(S.morale + 5); S.cond = lgClamp(S.cond + 5); if(typeof capOf === 'function') L.cap = Math.max(10, capOf(L) - 1); fin(v, '정비를 약속했습니다', '신임 20. 구단이 지켜보고 있습니다.'); } },
    { n:3, t:'도전 목표로 자리를 건다', s:'신임 30으로 시작. 다음 시즌 목표는 "도전" 하나입니다. 못 이루면 큰 손해입니다.', act: v => { S.trust = 30; S.force = 'challenge'; fin(v, '도전 목표를 받았습니다', '신임 30. 승부를 걸었습니다.'); } },
  ] };
}
function lgCareerScreen(){
  const L = LG(), S = lgS(L), t = S.tot, tt = lgTitleOf(S);
  const say = [`감독 칭호: ${tt.name} (감독 점수 ${tt.score}${tt.next ? `, 다음 ${tt.nextName}까지 ${tt.next - tt.score}점` : ', 가장 높은 칭호'}).`,
    `통산 ${t.seasons}시즌, ${t.w}승 ${t.l}패${t.d ? ` ${t.d}무` : ''}, 한국시리즈 우승 ${t.champ}번, 포스트시즌 ${t.post}번, 목표 달성 ${t.goals}번.`,
    `구단주 신임 지금 ${Math.round(S.trust)}, 가장 높았을 때 ${Math.round(t.trustMax)}. 마지막 기회를 받은 일 ${t.crises}번.`,
    '칭호: ' + LG_TITLES.map((n, i) => `${i + 1}단계 ${n}(${LG_TITLE_AT[i]}점)${i === tt.i ? ' 지금' : ''}`).join(', ') + '.', '감독 점수 = 시즌 3점, 우승 12점, 포스트시즌 4점, 목표 달성 3점, 승이 패보다 많은 수 8당 1점.',
    ...S.hist.slice(-6).reverse().map(h => `${h.season}시즌: ${h.rank}위, ${h.goal} 목표 ${h.ok ? '달성' : '실패'}, 신임 ${Math.round(h.trust)}.`)];
  return { kind:'lg-car', skTitle:'감독 기록과 칭호', q:'감독 기록과 칭호입니다.', say, back: v => go(lgOffice, v), opts:[{ n:9, t:'돌아가기', act: v => go(lgOffice, v) }] };
}

/* ---------- 화면 보며 하기 그림 ---------- */
const lgMeterHTML = S => `<div class="lgm" role="group" aria-label="${esc(lgMeterText(S))}">${lgMeters(S).map(([k, v]) => `<span><small>${esc(k)}</small><b>${v}</b><i style="--w:${v}%"></i></span>`).join('')}</div>`;
function lgTalkSkin(S0){
  const L = LG(), S = lgS(L); if(!S) return null;
  const col = teamInfo(L.my).color, w = (typeof WHO === 'object' && WHO[S0.who]) || [], nm = w[2] || '';
  const bg = typeof bgUrl === 'function' ? bgUrl(S0.bg || 'office') : '';
  const opts = (S0.opts || []).filter(o => !o.hide).map(o => `<button type="button" class="vn-o${o.n === 9 ? ' back' : ''}${/성공 \d+%/.test(o.s || '') ? ' lgpc' : ''}" data-sk="opt" data-n="${o.n}"><span class="tx"><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span></button>`).join('');
  const chips = (S0.chips || []).length ? `<div class="vn-chips">${S0.chips.map(c => `<span class="${/-\d/.test(c) ? 'dn' : ''}">${esc(c)}</span>`).join('')}</div>` : '';
  return `<div class="vn lgt" style="background-image:url(${bg})"><div class="vn-top">${lgMeterHTML(S)}</div>
    <div class="vn-stage"><span class="vn-them">${typeof talkChar === 'function' ? talkChar({ who:S0.who }, L, col) : ''}</span></div>
    <div class="vn-box" style="--tc:${col}">${nm ? `<b class="vn-name" style="--nc:#23417e">${esc(nm)}</b>` : ''}<span class="vn-txt">${esc(S0.text || '')}</span>${chips}</div>
    <div class="vn-opts lgo${(S0.opts || []).length > 4 ? ' many' : ''}">${opts}</div></div>`;
}
function lgGmSkin(S0){
  const L = LG(), S = lgS(L); if(!S) return null;
  const g = lgGoalOf(S), rv = S.rival, tt = lgTitleOf(S);
  const tile = (key, ico, lab, sub) => { const o = (S0.opts || []).find(x => x.key === key && !x.hide); return o ? `<button type="button" class="hb-b lgb" data-sk="opt" data-n="${o.n}">${typeof hubIco === 'function' ? hubIco(ico) : ''}<b>${esc(lab)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${o.unread ? `<em class="lgdot" aria-label="${o.unread}개">${o.unread}</em>` : ''}</button>` : ''; };
  return `${lgMeterHTML(S)}<div class="lgc"><span><small>구단주 목표</small><b>${esc(g ? g.big.text : '아직 고르지 않음')}</b></span><span><small>라이벌</small><b>${rv ? esc(teamName(rv.key)) + ` ${rv.w}승 ${rv.l}패` : '-'}</b></span><span><small>감독 칭호</small><b>${esc(tt.name)}</b></span></div>
    <div class="hb c3 lgbtns n${(S0.opts || []).filter(o => !o.hide && o.n !== 9).length}">${tile('gm-ev', 'chat', '답할 일', S.ev.pend.length ? `${S.ev.pend.length}개` : '없음')}${tile('gm-goal', 'me', '구단주 목표')}${tile('gm-rival', 'rec', '라이벌')}${tile('gm-recap', 'champ', '시즌 결산')}${tile('gm-rec', 'career', '기록과 칭호')}</div>`;
}
function lgRecapSkin(S0){
  const R = S0.R; if(!R) return null; const L = LG();
  const row = (ok, t) => `<li class="${ok ? 'ok' : 'no'}"><b>${ok ? '달성' : '못 함'}</b><span>${esc(t)}</span></li>`;
  return `<div class="lgr"><div class="lgr-h"><small>${R.season}시즌 감독 결산</small><b>${R.rank}위 · ${R.w}승 ${R.l}패${R.champ ? ' · 우승' : R.post ? ' · 포스트시즌' : ''}</b></div>
    <ul class="lgr-g">${row(R.bigOk, `${R.goalName} 목표: ${R.goalText}`)}${R.smalls.map(x => row(x.ok, x.text)).join('')}</ul>
    <div class="lgr-t"><span><small>구단주 신임</small><b>${Math.round(R.before)} → ${Math.round(R.trust)}</b></span><span><small>변화</small><b>${R.dt >= 0 ? '+' : ''}${R.dt}</b></span><span><small>감독 칭호</small><b>${esc(R.title)}${R.titleUp ? ' 올랐어요!' : ''}</b></span></div>
    ${R.best ? `<p class="lgr-p"><small>가장 좋았던 경기</small>${esc(R.best)}</p>` : ''}${R.star ? `<p class="lgr-p"><small>올해의 우리 선수</small>${esc(R.star.line)}</p>` : ''}
    <p class="lgr-q"><small>구단주 한마디</small>"${esc(R.quote)}"</p>${R.rewards.length ? `<ul class="lgr-r">${R.rewards.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <div class="vn-opts lgo">${(S0.opts || []).filter(o => !o.hide).map(o => `<button type="button" class="vn-o" data-sk="opt" data-n="${o.n}"><span class="tx"><b>${esc(o.t)}</b></span></button>`).join('')}</div></div>`;
}
if(typeof CAREER_SK !== 'undefined') Object.assign(CAREER_SK, { 'lg-talk':lgTalkSkin, 'lg-gm':lgGmSkin, 'lg-recap':lgRecapSkin });

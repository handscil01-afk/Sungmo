'use strict';
/* ===================== 리그 =====================
   10개 팀이 일정대로 시즌을 치르고, 상위 5팀이 KBO 방식 포스트시즌을 치름.
   선수는 시즌 내내 같은 사람이고 기록이 쌓임 (ss: 시즌 기록). 화면과 따로 동작하며 Node 시험에서도 씀.
   L(리그 상태)은 JSON으로 이 기기에 저장함. 난수 씨앗도 L 안에 있어서 rnd(L)로 씀 */
const LEAGUE_LEN = [18, 36, 72, 144];
const ROLE_BAT = ['장타 대타', '교타 대타', '대주자', '수비 요원'];

// 경기용으로만 쓰는 값은 빼고 리그에 둘 선수 정보만 남김
function leaguePlayer(p, role){
  const q = { ...p };
  ['st', 'n', 'load', 'used', 'warned', 'seen', 'gs', 'entryLead', 'exitLead'].forEach(k => delete q[k]);
  if(role) q.role = role;
  q.ss = {};
  return q;
}
// 예전에 만든 리그를 불러올 때 빠진 값 채우기
function leagueFix(L){ Object.values(L.teams).forEach(T => allPlayers(T).forEach(p => giveAge(L, p))); if(L.clubInfo && typeof TEAM_EXTRA !== 'undefined' && !TEAM_EXTRA.club) TEAM_EXTRA.club = L.clubInfo; }   // 내 구단을 지웠어도 리그에서는 그때 이름·색으로
// 처음 만든 리그의 선수 나이: 21~34세
function giveAge(L, p){ if(!p.age) p.age = 21 + Math.floor(rnd(L) * 14); }
function leagueTeam(L, key){
  if(key === 'center' && CENTER) return leagueCenterTeam(L);
  if(key === 'club' && typeof CLUB !== 'undefined' && CLUB) return leagueClubTeam(L);
  const S = STYLES[teamInfo(key).style];
  const bat = bestOrder([...Array(9)].map((_, i) => leaguePlayer(makeBatter(L, S, i, 0))));
  const bench = BENCH_ROLES.map(b => leaguePlayer(makeBench(L, S, b, 0)));
  const sp = [...Array(5)].map(() => leaguePlayer(makePitcher(L, S, true, 0), '선발'));
  const rp = [...Array(6)].map((_, i) => leaguePlayer(makePitcher(L, S, false, 0), i === 0 ? '마무리' : '불펜'));
  const T = { key, bat, bench, sp, rp, rot:0, w:0, l:0, d:0, rs:0, ra:0, last:[] };
  allPlayers(T).forEach(p => giveAge(L, p));
  return T;
}
// 우리 센터 팀의 리그 명단: 사용자가 만든 9명·투수 5명에, 모자라는 선발·불펜·벤치는 컴퓨터가 채움
function leagueCenterTeam(L){
  const S = STYLES[centerInfo().style], ps = (CENTER.pit || []).slice(0, 5);
  const bat = CENTER.bat.slice(0, 9).map((c, i) => leaguePlayer(centerBatter(L, S, c, i)));
  const bench = BENCH_ROLES.map(b => leaguePlayer(makeBench(L, S, b, 0)));
  const spC = ps.filter(p => p.role === '선발'), rpC = ps.filter(p => p.role !== '선발');
  const sp = [...spC.map(c => leaguePlayer(centerPitcher(L, S, c, true), '선발'))];
  while(sp.length < 5) sp.push(leaguePlayer(makePitcher(L, S, true, 0), '선발'));
  rpC.sort((a, b) => (b.role === '마무리') - (a.role === '마무리'));
  const rp = rpC.map((c, i) => leaguePlayer(centerPitcher(L, S, c, false), i === 0 && c.role === '마무리' ? '마무리' : '불펜'));
  while(rp.length < 6) rp.push(leaguePlayer(makePitcher(L, S, false, 0), '불펜'));
  if(!rp.some(p => p.role === '마무리')) rp[0].role = '마무리';
  const T = { key:'center', bat, bench, sp: sp.slice(0, 5), rp: rp.slice(0, 6), rot:0, w:0, l:0, d:0, rs:0, ra:0, last:[] };
  allPlayers(T).forEach(p => giveAge(L, p));
  return T;
}
// 내 구단의 리그 명단 (12-23): 편성 화면의 타순 9명·후보·투수 5명(KBO 선수 카드)으로, 모자라는 선발·불펜·벤치는 컴퓨터가 채움
//   리그를 만들 때의 명단과 능력치로 시즌을 치름 (센터 팀과 같은 방식)
function leagueClubTeam(L){
  const r = clubRoster('club').R, S = STYLES.balance;
  const bat = r.bat.map((c, i) => leaguePlayer({ ...makeBatter(L, S, i, 0), ...c }));
  const bench = BENCH_ROLES.map((b, i) => leaguePlayer(r.bench[i] ? { ...makeBench(L, S, b, 0), ...r.bench[i], role: b.role || r.bench[i].role } : makeBench(L, S, b, 0)));
  const ps = r.pit.map((c, i) => ({ c, st: i === 0 || c.starter }));
  const sp = ps.filter(x => x.st).map(x => leaguePlayer({ ...makePitcher(L, S, true, 0), ...x.c, starter:true }, '선발'));
  while(sp.length < 5) sp.push(leaguePlayer(makePitcher(L, S, true, 0), '선발'));
  const rp = ps.filter(x => !x.st).map((x, i) => leaguePlayer({ ...makePitcher(L, S, false, 0), ...x.c, starter:false }, i === 0 ? '마무리' : '불펜'));
  while(rp.length < 6) rp.push(leaguePlayer(makePitcher(L, S, false, 0), '불펜'));
  if(!rp.some(p => p.role === '마무리')) rp[0].role = '마무리';
  const T = { key:'club', bat, bench, sp: sp.slice(0, 5), rp: rp.slice(0, 6), rot:0, w:0, l:0, d:0, rs:0, ra:0, last:[] };
  allPlayers(T).forEach(p => giveAge(L, p));
  return T;
}
// 리그에 드는 팀: 우리 센터 팀이나 내 구단으로 하면 손잡다 핸즈 자리에 들어감
const leagueKeys = my => TEAMS.map(t => t.key === 'star' && (my === 'center' || my === 'club') ? my : t.key);
// o: { my:내 팀, len:팀당 경기 수, mode, unit, inn:이닝, seed }
function leagueNew(o){
  const L = { v:1, rng: (o.seed >>> 0) || 1, names:[], season:1, my:o.my, len:o.len, mode:o.mode, unit:o.unit || 'pitch', inn:o.inn || 9,
    day:0, phase:'season', teams:{}, sched:[], post:null, awards:null, champ:null, news:[] };
  leagueKeys(o.my).forEach(k => { L.teams[k] = leagueTeam(L, k); });
  if(o.my === 'club' && typeof clubInfo === 'function' && typeof CLUB !== 'undefined' && CLUB) L.clubInfo = clubInfo();
  L.sched = makeSchedule(L);
  return L;
}
// 원형 일정: 9일이면 모든 팀이 서로 한 번씩. 한 바퀴마다 홈·원정을 바꿈
function makeSchedule(L){
  const keys = Object.keys(L.teams), n = keys.length, rounds = [];
  let arr = keys.slice();
  for(let r = 0; r < n - 1; r++){
    const day = [];
    for(let i = 0; i < n / 2; i++){ const a = arr[i], b = arr[n - 1 - i]; day.push(r % 2 ? [a, b] : [b, a]); }
    rounds.push(day);
    arr = [arr[0], arr[n - 1], ...arr.slice(1, n - 1)];
  }
  const out = [];
  for(let c = 0; c < L.len / (n - 1); c++) rounds.forEach(day => out.push(day.map(([a, h]) => c % 2 ? { a:h, h:a } : { a, h })));
  return out;
}
const allPlayers = T => [...T.bat, ...T.bench, ...T.sp, ...T.rp];
const findPlayer = (L, id) => { for(const k in L.teams){ const p = allPlayers(L.teams[k]).find(x => x.id === id); if(p) return { p, T: L.teams[k] }; } return null; };
const teamName = key => teamInfo(key).short;

/* ---------- 순위 ---------- */
const pctOf = T => (T.w + T.l) ? T.w / (T.w + T.l) : 0;
function standings(L){
  const list = Object.values(L.teams).slice().sort((a, b) => pctOf(b) - pctOf(a) || b.w - a.w || (b.rs - b.ra) - (a.rs - a.ra));
  const top = list[0];
  return list.map((T, i) => ({ T, rank: i + 1, gb: ((top.w - T.w) + (T.l - top.l)) / 2 }));
}
const pctText = T => pctOf(T).toFixed(3).replace(/^0/, '');
function streakText(T){
  const l = T.last; if(!l.length) return '';
  const x = l[l.length - 1]; let n = 0;
  for(let i = l.length - 1; i >= 0 && l[i] === x; i--) n++;
  return x === 'W' ? `${n}연승` : x === 'L' ? `${n}연패` : `${n}무`;
}
function recentText(T){ const r = T.last.slice(-10); return `최근 ${r.length}경기 ${r.filter(x => x === 'W').length}승 ${r.filter(x => x === 'L').length}패${r.includes('D') ? ` ${r.filter(x => x === 'D').length}무` : ''}`; }
const gbText = gb => gb === 0 ? '선두' : `${gb}경기 차`;

// 불펜 투수가 던진 뒤 다음 경기를 쉬어야 하는지(1) 아닌지(0). 30구 이상이거나 이틀 연속이면 쉼. 특수 능력 「연투 체질」은 50구, 나흘 연속까지 괜찮음
function relieverRest(P, n){
  const rb = (P.sk || []).includes('rubber');
  P.streak = (P.streak || 0) + 1;
  const rest = n >= (rb ? 50 : 30) || P.streak >= (rb ? 4 : 2) ? 1 : 0;
  if(rest) P.streak = 0;
  return rest;
}

/* ---------- 경기 만들기 ---------- */
// 오늘 선발(로테이션)과 쉬지 않아도 되는 불펜으로 경기 명단을 만듦
function gameRoster(L, key){
  const T = L.teams[key], st = T.sp[T.rot % T.sp.length];
  let rp = T.rp.filter(p => !p.rest);
  if(rp.length < 3) rp = T.rp.slice();   // 불펜이 너무 모자라면 쉬어야 할 투수도 대기
  return { key, bat: T.bat, bench: T.bench, pit: [st, ...rp] };
}
const rosterFx = (L, key, R) => typeof lgRoster === 'function' ? lgRoster(L, key, R) : R;   // 팀 사기·컨디션 (league-story.js, 감독 모드만)
function leagueGameOpts(L, a, h, ctrl, mode, unit){
  return { mode, unit, innings: L.inn, teams:[a, h], ctrl, rosters:[rosterFx(L, a, gameRoster(L, a)), rosterFx(L, h, gameRoster(L, h))], seed: (rnd(L) * 4294967296) >>> 0 };
}
// 컴퓨터끼리 한 경기 (감독 모드 계산: 대타·투수 교체·판독까지 컴퓨터가 함)
function leagueSim(L, a, h){
  const G = newGame(leagueGameOpts(L, a, h, ['cpu', 'cpu'], 'manager'));
  let guard = 0;
  while(!G.over && guard++ < 2000){
    if(G.review) resolveReview(G, aiChallenge(G));
    else playStep(G, aiDefChoice(G), aiOffChoice(G));
  }
  flush(G);
  return G;
}

/* ---------- 경기 결과 반영 ---------- */
const addTo = (o, k, v) => { o[k] = (o[k] || 0) + (v || 0); };
function leagueApply(L, G, post){
  const dec = G.decision || {};
  G.teams.forEach((GT, i) => {
    const T = L.teams[GT.key], O = G.teams[1 - i], rs = runsOf(GT), ra = runsOf(O);
    if(!post){
      T.rs += rs; T.ra += ra;
      const r = rs > ra ? 'W' : rs < ra ? 'L' : 'D';
      T[r === 'W' ? 'w' : r === 'L' ? 'l' : 'd']++;
      T.last.push(r); if(T.last.length > 20) T.last.shift();
    }
    T.rot++;
    const key = post ? 'ps' : 'ss';
    // 타자: 이 경기에 나온 모든 선수 (교체되어 나간 선수 포함)
    [...GT.bat, ...GT.gone].forEach(b => {
      if(!b.st.pa) return;
      const f = findPlayer(L, b.id); if(!f) return;
      if(!post) milestone(L, f.p, T, { h:b.st.h, hr:b.st.hr, rbi:b.st.rbi, sb:b.st.sb });
      const s = f.p[key] ||= {};
      addTo(s, 'g', 1); ['pa', 'ab', 'h', 'hr', 'rbi', 'bb', 'k', 'r', 'sb'].forEach(k => addTo(s, k, b.st[k]));
    });
    // 투수: 던진 사람만. 불펜은 30구 이상 던졌거나 이틀 연속이면 다음 경기를 쉼
    const used = new Set(GT.pit.filter(p => p.used).map(p => p.id));
    GT.pit.forEach(p => {
      const f = findPlayer(L, p.id); if(!f) return;
      const P = f.p;
      if(!used.has(p.id)){ if(P.role !== '선발'){ P.streak = 0; P.rest = 0; P.idle = (P.idle || 0) + 1; } return; }
      const s = P[key] ||= {};
      addTo(s, 'g', 1); if(p.gs) addTo(s, 'gs', 1);
      ['out', 'h', 'r', 'ur', 'bb', 'k', 'hr'].forEach(k => addTo(s, k, p.st[k]));
      if(!post) milestone(L, P, T, { w: dec.w === p.id ? 1 : 0, sv: dec.s === p.id ? 1 : 0, k: p.st.k });
      if(dec.w === p.id) addTo(s, 'w', 1);
      if(dec.l === p.id) addTo(s, 'l', 1);
      if(dec.s === p.id) addTo(s, 'sv', 1);
      if((dec.h || []).includes(p.id)) addTo(s, 'hd', 1);
      if(P.role !== '선발'){ P.rest = relieverRest(P, p.n); P.idle = 0; }   // idle: 등판하지 않고 지난 경기 수 (마무리 감 잡기 등판)
    });
    // 오늘 명단에 없던(쉰) 불펜은 회복
    const inGame = new Set(GT.pit.map(p => p.id));
    T.rp.forEach(P => { if(!inGame.has(P.id)){ P.rest = 0; P.streak = 0; P.idle = (P.idle || 0) + 1; } });
    // 내 팀은 경기를 시작할 때의 타순을 다음 경기에도 씀 (감독 모드의 경기 전 준비)
    if(GT.key === L.my && GT.startIds && GT.startIds.length === 9){
      const pool = [...T.bat, ...T.bench], byId = id => pool.find(p => p.id === id);
      const nb = GT.startIds.map(byId);
      if(nb.every(Boolean)){ T.bat = nb; T.bench = pool.filter(p => !GT.startIds.includes(p.id)); }
    }
  });
}
// 대기록(사이클링 히트·노히트 노런·퍼펙트게임)을 리그에 남김
function leagueFeats(L, G){
  (G.feats || []).forEach(f => { (L.feats ||= []).push({ ...f, season: L.season, day: L.day + 1 }); L.news.push(f.text); });
}
// 통산 이정표: 통산 기록(cs)과 이번 시즌(ss)을 더한 값이 기준을 넘는 순간 소식으로 알림
const MILESTONE = { hr:[50, 100, 200, 300, 400, 500], h:[500, 1000, 1500, 2000, 2500, 3000], rbi:[500, 1000, 1500], sb:[100, 200, 300, 400],
  w:[50, 100, 150, 200], sv:[100, 200, 300, 400], k:[500, 1000, 1500, 2000, 2500] };
const MS_UNIT = { hr:'호 홈런', h:'안타', rbi:'타점', sb:'도루', w:'승', sv:'세이브', k:'탈삼진' };
function milestone(L, p, T, add){
  for(const k in add){
    const d = add[k] || 0; if(!d) continue;
    const before = ((p.cs || {})[k] || 0) + ((p.ss || {})[k] || 0), after = before + d;   // ss에 더하기 전에 부름
    (MILESTONE[k] || []).forEach(t => { if(before < t && after >= t){ const text = `대기록! ${teamName(T.key)} ${p.name}, 통산 ${t}${MS_UNIT[k]}을 달성했습니다!`; L.news.push(text); (L.feats ||= []).push({ kind:'ms', text, id:p.id, name:p.name, team:T.key, season:L.season, day:L.day + 1 }); } });
  }
}
// 날마다 컨디션이 조금씩 바뀜 (절반은 어제와 같음)
function leagueNewDay(L){ Object.values(L.teams).forEach(T => allPlayers(T).forEach(p => { if(rnd(L) < 0.5) p.cond = condRoll(L); })); }

/* ---------- 오늘의 경기 ---------- */
// 정규 시즌이면 그날 5경기, 포스트시즌이면 지금 시리즈의 다음 경기 하나
function todayGames(L){
  if(L.phase === 'season') return L.sched[L.day] || [];
  if(L.phase === 'post' && L.post && !L.post.done){ const S = L.post.cur; return [seriesGame(S)]; }
  return [];
}
const myGameToday = L => todayGames(L).find(g => g.a === L.my || g.h === L.my) || null;
// 하루 진행: 내 경기 결과(G)가 있으면 그것을 쓰고, 나머지는 컴퓨터끼리. 결과 문장을 돌려줌
function leagueAdvance(L, myG){
  const games = todayGames(L), out = [];
  if(!games.length) return out;
  leagueNewDay(L);
  const post = L.phase === 'post';
  games.forEach(g => {
    const mine = myG && (g.a === L.my || g.h === L.my);
    // 우천 취소 (weather.js, 브라우저에서만): 결과 없이 시즌 끝에 다시 함
    if(!mine && !post && typeof wxRainout === 'function' && wxRainout(L, g)){ wxPostpone(L, g); out.push(wxCancelText(g)); return; }
    const G = mine ? myG : leagueSim(L, g.a, g.h);
    g.ra = runsOf(G.teams[0]); g.rh = runsOf(G.teams[1]);
    leagueApply(L, G, post);
    leagueFeats(L, G);
    out.push(`${teamName(g.a)} ${g.ra} 대 ${g.rh} ${teamName(g.h)}`);
    if(post) seriesResult(L, g, G);
  });
  if(!post && typeof cpuTradeDay === 'function') cpuTradeDay(L);   // 컴퓨터 구단끼리 트레이드 (office.js)
  if(!post){ L.day++; if(typeof paperDay === 'function') paperDay(L); if(L.day >= L.sched.length) startPost(L); }   // 7일마다 주간 리그 신문 (paper.js)
  if(typeof badgeCheck === 'function') badgeCheck(L);   // 업적 배지 (badges.js)
  if(typeof lgDay === 'function') lgDay(L);   // 감독 이야기 (league-story.js, 육성은 안 함)
  return out;
}

/* ---------- 포스트시즌 (KBO 방식) ----------
   와일드카드 결정전: 4위·5위, 4위가 1승을 안고 시작해 먼저 2승 (비기면 4위 쪽 1승)
   준플레이오프: 3위 대 와일드카드 승자, 5전 3선승 · 플레이오프: 2위 대 준플레이오프 승자, 5전 3선승
   한국시리즈: 1위 대 플레이오프 승자, 7전 4선승. 높은 순위 팀이 1·2(·5)차전(한국시리즈는 1·2·6·7차전)을 홈에서 함 */
const ROUND = {
  wc:   { name:'와일드카드 결정전', need:2, home:'HHH', next:'semi' },
  semi: { name:'준플레이오프', need:3, home:'HHLLH', next:'po' },
  po:   { name:'플레이오프', need:3, home:'HHLLH', next:'ks' },
  ks:   { name:'한국시리즈', need:4, home:'HHLLLHH', next:null },
};
function startPost(L){
  const st = standings(L);
  L.phase = 'post';
  L.final = st.map(x => x.T.key);
  L.post = { seeds: L.final.slice(0, 5), done:false, log:[] };
  L.post.cur = newSeries('wc', L.final[3], L.final[4], 1);
  L.news.push(`정규 시즌 끝! 1위 ${teamName(L.final[0])}. 포스트시즌에는 ${L.post.seeds.map((k, i) => `${i + 1}위 ${teamName(k)}`).join(', ')}, 다섯 팀이 나갑니다.`);
}
// 우리 팀 남은 정규 시즌 경기 수 (L.sched는 날마다 경기 목록)
const myLeft = L => (L.sched || []).slice(L.day).reduce((n, day) => n + (day || []).filter(g => g.a === L.my || g.h === L.my).length, 0);
// 정규 시즌 최종 순위 (포스트시즌·시즌 끝에만)
const finalRank = L => L.final ? L.final.indexOf(L.my) + 1 : 0;
/* 포스트시즌 대진: 단계마다 맞붙는 두 팀, 시리즈 승수, 이긴 팀, 상태(done 끝 · now 진행 중 · wait 기다림) */
const ROUND_ORDER = ['wc', 'semi', 'po', 'ks'];
const ROUND_TBD = { semi:'와일드카드 승자', po:'준플레이오프 승자', ks:'플레이오프 승자' };
function postBracket(L){
  if(!L.post || !L.final) return [];
  const s = L.final, P = L.post, res = P.res || {}, cur = P.cur, over = L.phase === 'done' || P.done;
  const ci = cur ? ROUND_ORDER.indexOf(cur.round) : -1, fixed = { wc:s[3], semi:s[2], po:s[1], ks:s[0] };
  let prev = s[4];
  return ROUND_ORDER.map((r, i) => {
    const R = ROUND[r], nx = ROUND_ORDER[i + 1];
    let b;
    if(res[r]) b = { hi:res[r].hi, lo:res[r].lo, w:res[r].w, win:res[r].win };
    else if(!over && i === ci) b = { hi:cur.hi, lo:cur.lo, w:cur.w, win:null };
    else {   // 예전 저장(결과를 따로 두지 않음): 시리즈 기록 글에서 이긴 팀을 찾음
      const line = (over || i < ci) && (P.log || []).find(x => x.startsWith(`${R.name}: `));
      const win = !line ? (!nx && over ? L.champ : null) : s.find(k => line.startsWith(`${R.name}: ${teamName(k)}`)) || null;
      b = { hi:fixed[r], lo:prev, w:null, win };
    }
    prev = b.win || null;
    const state = b.win ? 'done' : !over && i === ci ? 'now' : 'wait';
    const lab = k => `${s.indexOf(k) + 1}위 ${teamName(k)}`;
    const vs = `${lab(b.hi)} 대 ${b.lo ? lab(b.lo) : ROUND_TBD[r]}`;
    const text = state === 'done' ? `${R.name}: ${vs}. ${josa(teamName(b.win), '이', '가')} 이겼습니다${b.w ? `, ${b.w[b.win]}승 ${b.w[b.win === b.hi ? b.lo : b.hi]}패` : ''}.`
      : state === 'now' ? `${R.name}(지금 진행 중, 먼저 ${R.need}승): ${vs}. ${teamName(b.hi)} ${b.w[b.hi]}승, ${teamName(b.lo)} ${b.w[b.lo]}승.`
      : `${R.name}(먼저 ${R.need}승): ${vs}.`;
    return { round:r, name:R.name, need:R.need, hi:b.hi, lo:b.lo, w:b.w, win:b.win, tbd:ROUND_TBD[r], state, text };
  });
}
const newSeries = (round, hi, lo, hiStart) => ({ round, hi, lo, w:{ [hi]: hiStart || 0, [lo]: 0 }, n:0, mvp:{} });
function seriesGame(S){
  const R = ROUND[S.round], homeHi = (R.home[S.n] || 'H') === 'H';
  return { a: homeHi ? S.lo : S.hi, h: homeHi ? S.hi : S.lo, label: `${R.name} ${S.n + 1}차전` };
}
function seriesText(L){
  const S = L.post && L.post.cur; if(!S) return '';
  const R = ROUND[S.round];
  return `${R.name}: ${teamName(S.hi)} ${S.w[S.hi]}승, ${teamName(S.lo)} ${S.w[S.lo]}승 (먼저 ${R.need}승).`;
}
function seriesResult(L, g, G){
  const S = L.post.cur, R = ROUND[S.round];
  S.n++;
  const win = g.ra > g.rh ? g.a : g.rh > g.ra ? g.h : null;
  if(win) S.w[win]++;
  else if(S.round === 'wc') S.w[S.hi]++;   // 와일드카드 결정전은 비기면 4위 쪽
  // 시리즈 MVP 후보: 안타·홈런·타점
  G.teams.forEach(T => [...T.bat, ...T.gone].forEach(b => { S.mvp[b.id] = (S.mvp[b.id] || 0) + b.st.h + b.st.hr * 2 + b.st.rbi; }));
  const done = [S.hi, S.lo].find(k => S.w[k] >= R.need);
  if(!done) return;
  const lose = done === S.hi ? S.lo : S.hi;
  (L.post.res = L.post.res || {})[S.round] = { hi:S.hi, lo:S.lo, w:{ ...S.w }, win:done };   // 대진표용
  L.post.log.push(`${R.name}: ${josa(teamName(done), '이', '가')} ${S.w[done]}승 ${S.w[lose]}패로 이겼습니다.`);
  L.news.push(`${R.name} 끝! ${teamName(done)} 승리, ${S.w[done]}승 ${S.w[lose]}패.`);
  if(!R.next){ endSeason(L, done, S); return; }
  const seedOf = k => L.final.indexOf(k);
  const opp = { semi: L.final[2], po: L.final[1], ks: L.final[0] }[R.next];
  const [hi, lo] = seedOf(opp) < seedOf(done) ? [opp, done] : [done, opp];
  L.post.cur = newSeries(R.next, hi, lo, 0);
}

/* ---------- 시상 ---------- */
const ipText = out => `${Math.floor(out / 3)}${out % 3 ? ` ${out % 3}/3` : ''}이닝`;
const avgOf = s => s && s.ab ? s.h / s.ab : 0;
const eraOf = s => s && s.out ? Math.max(0, s.r - (s.ur || 0)) * 27 / s.out : 99;   // 평균자책점 = 자책점(실점 − 비자책점) × 9이닝 ÷ 이닝
// 타율 0.312를 "3할 1푼 2리"로
function avgText(v){
  const m = Math.round(v * 1000); if(m >= 1000) return '10할';
  const a = Math.floor(m / 100), b = Math.floor(m / 10) % 10, c = m % 10;
  return `${a ? a + '할' : ''}${b ? ` ${b}푼` : ''}${c ? ` ${c}리` : ''}`.trim() || '0';
}
function leaders(L, stat, n = 10){
  const games = Math.max(1, ...Object.values(L.teams).map(T => T.w + T.l + T.d));
  const rows = [];
  for(const k in L.teams){
    const T = L.teams[k];
    if(['avg', 'hr', 'rbi', 'h', 'sb'].includes(stat)) [...T.bat, ...T.bench].forEach(p => {
      const s = p.ss || {}; if(stat === 'avg' && (s.pa || 0) < games * 3.1) return;
      const v = stat === 'avg' ? avgOf(s) : (s[stat] || 0); if(v > 0) rows.push({ p, T, v });
    });
    else [...T.sp, ...T.rp].forEach(p => {
      const s = p.ss || {}; if(stat === 'era' && (s.out || 0) < games * 3) return;
      const v = stat === 'era' ? eraOf(s) : (s[stat] || 0); if(stat === 'era' || v > 0) rows.push({ p, T, v });
    });
  }
  rows.sort((a, b) => stat === 'era' ? a.v - b.v : b.v - a.v);
  return rows.slice(0, n);
}
const TITLE_NAME = { avg:'타격왕', hr:'홈런왕', rbi:'타점왕', h:'최다 안타', sb:'도루왕', era:'평균자책점 1위', w:'다승왕', sv:'세이브왕', hd:'홀드왕', k:'탈삼진왕' };
function mvpScore(p){
  const s = p.ss || {};
  if(p.vel) return s.out ? (s.w || 0) * 6 + (s.sv || 0) * 3 + (s.k || 0) * 0.3 + Math.max(0, 5 - eraOf(s)) * (s.out / 27) * 2 : 0;
  return (s.h || 0) + (s.hr || 0) * 3 + (s.rbi || 0) + (s.sb || 0) * 0.5 + (s.bb || 0) * 0.5;
}
const STAT_NAME = { avg:'타율', hr:'홈런', rbi:'타점', h:'안타', sb:'도루', era:'평균자책점', w:'승리', sv:'세이브', hd:'홀드', k:'탈삼진' };
const statVal = (stat, v) => stat === 'avg' ? avgText(v) : stat === 'era' ? v.toFixed(2) : `${v}${{ hr:'개', rbi:'점', h:'개', sb:'개', w:'승', sv:'세이브', hd:'홀드', k:'개' }[stat] || ''}`;
function endSeason(L, champ, S){
  L.post.done = true; L.phase = 'done'; L.champ = champ;
  const titles = ['avg', 'hr', 'rbi', 'h', 'sb', 'era', 'w', 'sv', 'hd', 'k'].map(st => { const t = leaders(L, st, 1)[0]; return t ? { st, id: t.p.id, name: t.p.name, team: t.T.key, v: t.v } : null; }).filter(Boolean);
  // 정규 시즌 MVP: 타자는 안타·홈런·타점·도루, 투수는 승·세이브·평균자책점으로 점수를 매김
  let mvp = null, mv = -1;
  for(const k in L.teams){
    const T = L.teams[k], bonus = L.final.indexOf(k) < 3 ? 1.05 : 1;
    allPlayers(T).forEach(p => { const v = mvpScore(p) * bonus; if(v > mv){ mv = v; mvp = { id:p.id, name:p.name, team:k }; } });
  }
  let ks = null, kv = -1;
  Object.entries(S.mvp).forEach(([id, v]) => { const f = findPlayer(L, id); if(f && f.T.key === champ && v > kv){ kv = v; ks = { id, name: f.p.name, team: champ }; } });
  // 신인왕: 이번 시즌 처음 뛴 신인 가운데
  let roy = null, rv = -1;
  for(const k in L.teams) allPlayers(L.teams[k]).forEach(p => { if(!p.rookie) return; const v = mvpScore(p); if(v > rv){ rv = v; roy = { id:p.id, name:p.name, team:k }; } });
  L.awards = { mvp, ksMvp: ks, roy: rv > 0 ? roy : null, titles };
  const give = (a, what) => { if(!a) return; const f = findPlayer(L, a.id); if(f) (f.p.awards ||= []).push(`${L.season}시즌 ${what}`); };
  give(mvp, 'MVP'); give(ks, '한국시리즈 MVP'); give(L.awards.roy, '신인왕');
  titles.forEach(t => give(t, TITLE_NAME[t.st]));
  if(typeof awardsGG === 'function') awardsGG(L);   // 골든글러브 (badges.js)
  L.news.push(`한국시리즈 우승: ${teamInfo(champ).name}!`);
  seasonRecords(L);
}

/* ---------- 시즌 기록 · 다음 시즌 ---------- */
// 한 시즌 최고 기록: 넘으면 소식으로 알림 (첫 시즌은 조용히 기록만)
function seasonRecords(L){
  L.rec ||= {};
  ['avg', 'hr', 'rbi', 'h', 'sb', 'era', 'w', 'sv', 'hd', 'k'].forEach(st => {
    const t = leaders(L, st, 1)[0]; if(!t) return;
    const old = L.rec[st], better = !old || (st === 'era' ? t.v < old.v : t.v > old.v);
    if(!better) return;
    if(old) L.news.push(`시즌 ${STAT_NAME[st]} 신기록! ${teamName(t.T.key)} ${t.p.name}, ${statVal(st, t.v)}. 이전 기록은 ${old.season}시즌 ${old.name}의 ${statVal(st, old.v)}.`);
    L.rec[st] = { v: t.v, name: t.p.name, team: t.T.key, season: L.season };
  });
}
const sumStats = (a, b) => { const o = { ...(a || {}) }; for(const k in (b || {})) o[k] = (o[k] || 0) + b[k]; return o; };
// 나이에 따라 성장·하락: 젊으면 오르고, 서른을 넘기면 조금씩 떨어짐 (발은 일찍 떨어짐)
/* 성장 유형과 잠재력: 선수마다 능력별 상한(pot)과 성장 곡선(조숙·보통·대기만성)이 있어, 어디까지 클지와 언제 크는지가 다름.
   처음 필요할 때 만들어 두므로(옛 저장 포함) 저장 형식은 칸만 더해짐 */
const CURVES = { early:{ name:'조숙형', shift:2 }, normal:{ name:'보통', shift:0 }, late:{ name:'대기만성형', shift:-2 } };
const potKeys = p => p.vel ? ['vel', 'ctl', 'stf', 'sta'] : ['con', 'pow', 'eye', 'spd', 'def'];
const potCap = k => k === 'vel' ? 162 : k === 'sta' ? 120 : 99;
function ensureGrowth(L, p){
  if(p.pot) return p;
  const u = rnd(L); p.curve ||= u < 0.2 ? 'early' : u < 0.8 ? 'normal' : 'late';
  const a = p.age || 25, room = a <= 22 ? 14 : a <= 25 ? 9 : a <= 29 ? 4 : 1;
  p.pot = {};
  // 잠재력은 능력별 상한(60~99, 구속은 140~162): 어린 선수일수록 높은 곳까지 갈 수 있고, 나이 든 선수는 지금 값 가까이
  potKeys(p).forEach(k => {
    const young = a <= 25, target = k === 'vel' ? 140 + rnd(L) * 20 : 62 + rnd(L) * 30, near = p[k] + room * (0.4 + rnd(L) * 1.2) * (k === 'vel' ? 0.3 : 1);
    p.pot[k] = clamp(Math.round(young ? Math.max(near, target) : near), p[k], potCap(k));
  });
  return p;
}
// 나이에 곡선을 더한 '성장 나이' (조숙형은 일찍 꺾이고 대기만성형은 늦게까지 큼)
const growAge = p => (p.age || 25) + CURVES[p.curve || 'normal'].shift;
function develop(L, p){
  ensureGrowth(L, p);
  const a = p.age, ga = a <= 30 ? growAge(p) : a, base = ga <= 23 ? 3 : ga <= 26 ? 1.5 : ga <= 30 ? 0 : ga <= 33 ? -1.5 : -3;
  // 늘어나는 해에는 잠재력(pot)을 넘지 못하고, 줄어드는 해에는 상한과 상관없이 줄어듦
  const lim = (k, v) => base > 0 ? Math.min(v, Math.max(p[k], p.pot[k] || 99)) : v;
  const ch = (k, extra = 0) => { p[k] = lim(k, clamp(Math.round(p[k] + base + extra + gauss(L) * 2.5), 20, 99)); };
  if(p.vel){
    ch('ctl'); ch('stf'); p.vel = lim('vel', clamp(Math.round(p.vel + base / 2 + gauss(L) * 0.8), 128, 162));
    (p.pitches || []).forEach(x => { x.g = clamp(Math.round(x.g + base + gauss(L) * 2), 20, 99); });
  } else { ch('con'); ch('pow'); ch('eye'); ch('def'); ch('spd', a >= 28 ? -1.5 : 0); }
}
function retireChance(p){
  const a = p.age, r = p.vel ? (p.ctl + p.stf) / 2 : (p.con + p.pow + p.eye) / 3;
  let c = a < 33 ? 0 : [0.1, 0.2, 0.35, 0.5, 0.7][a - 33] ?? 0.9;
  if(a >= 30 && r < 40) c += 0.3;
  return c;
}
// 명예의 전당 기준: 리그 길이(경기 수·이닝)에 맞춰 줄이고, 5시즌 이상 뛴 선수만
function hofCheck(L, p){
  if((p.seasons || 0) < 5) return false;
  const sc = (L.len / 144) * (L.inn / 9), c = p.cs || {}, mvps = (p.awards || []).filter(x => /시즌 MVP$/.test(x)).length;
  if(mvps >= 2) return true;
  return p.vel ? (c.w || 0) >= 130 * sc || (c.sv || 0) >= 250 * sc || (c.k || 0) >= 1800 * sc
               : (c.h || 0) >= 1800 * sc || (c.hr || 0) >= 300 * sc;
}
function rookieFor(L, T, kind, idx, old){
  const S = STYLES[teamInfo(T.key).style];
  let p;
  if(kind === 'bat'){ p = leaguePlayer(makeBatter(L, S, idx, -6)); p.pos = old.pos; }
  else if(kind === 'bench') p = leaguePlayer(makeBench(L, S, BENCH_ROLES[idx % BENCH_ROLES.length], -6));
  else p = leaguePlayer(makePitcher(L, S, kind === 'sp', -6), old.role);
  p.age = 20 + Math.floor(rnd(L) * 4); p.rookie = true;
  return p;
}
function leagueNextSeason(L){
  const st = standings(L), me = st.find(x => x.T.key === L.my);
  (L.history ||= []).push({ season: L.season, champ: L.champ, first: st[0].T.key, awards: L.awards,
    my: { rank: me.rank, w: me.T.w, l: me.T.l, d: me.T.d, post: !!(L.post && L.post.seeds.includes(L.my)), champ: L.champ === L.my } });
  L.retired ||= []; L.hof ||= [];
  let nRet = 0;
  const news = [];
  Object.values(L.teams).forEach(T => {
    const groups = [['bat', T.bat], ['bench', T.bench], ['sp', T.sp], ['rp', T.rp]];
    groups.forEach(([kind, arr]) => arr.forEach((p, i) => {
      p.cs = sumStats(p.cs, p.ss); p.ps = {}; p.ss = {};
      p.seasons = (p.seasons || 0) + 1; p.rookie = false; giveAge(L, p); p.age++;
      p.rest = 0; p.streak = 0;
      if(rnd(L) < retireChance(p) && !(L.career && p.id === L.career.id)){   // 육성 중인 내 선수는 스스로 은퇴를 고름
        const hof = hofCheck(L, p);
        L.retired.push({ id:p.id, name:p.name, team:T.key, pit: !!p.vel, pos: p.vel ? p.role : POS[p.pos], age:p.age, seasons:p.seasons, cs:p.cs, awards:p.awards || [], hof, season:L.season });
        nRet++;
        if(hof){ L.hof.push({ id:p.id, name:p.name, team:T.key, pit: !!p.vel, cs:p.cs, awards:p.awards || [], season:L.season }); news.push(`명예의 전당 헌액! ${teamName(T.key)}에서 ${p.seasons}시즌을 뛴 ${p.name}.`); }
        arr[i] = rookieFor(L, T, kind, i, p);
      } else develop(L, p);
    }));
    // 마무리: 불펜 가운데 가장 좋은 투수
    T.rp.forEach(p => { p.role = '불펜'; });
    T.rp.slice().sort((a, b) => (b.ctl + b.stf) - (a.ctl + a.stf))[0].role = '마무리';
    T.w = T.l = T.d = T.rs = T.ra = 0; T.last = []; T.rot = 0;
  });
  L.season++; L.day = 0; L.phase = 'season'; L.post = null; L.awards = null; L.champ = null; L.final = null;
  L.sched = makeSchedule(L);
  L.news.push(`${L.season}시즌이 시작됩니다. 은퇴한 선수 ${nRet}명 자리에 신인이 들어왔습니다.`, ...news);
  if(typeof lgNext === 'function') lgNext(L);   // 감독 이야기 새 시즌 (league-story.js)
}
// 통산 순위: 지금 뛰는 선수(통산 + 이번 시즌)와 은퇴 선수
function careerLeaders(L, stat, n = 10){
  const rows = [];
  for(const k in L.teams) allPlayers(L.teams[k]).forEach(p => { const v = ((p.cs || {})[stat] || 0) + ((p.ss || {})[stat] || 0); if(v > 0) rows.push({ name:p.name, team:k, v, active:true }); });
  (L.retired || []).forEach(r => { const v = (r.cs || {})[stat] || 0; if(v > 0) rows.push({ name:r.name, team:r.team, v, active:false }); });
  return rows.sort((a, b) => b.v - a.v).slice(0, n);
}

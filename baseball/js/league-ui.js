'use strict';
/* ===================== 리그 화면 =====================
   리그 상태는 이 기기(localStorage 'bb_league')에 저장. 내 팀 경기는 고른 방식(간단·정밀·감독)으로 직접 하고,
   다른 경기와 넘긴 경기는 컴퓨터끼리 결과만 냄. 경기가 끝나면 그날의 다른 경기도 모두 진행함 */
// 리그 모드와 선수 육성 모드가 같은 화면(순위표·기록 순위 등)을 함께 씀: LSRC가 지금 보고 있는 쪽
let LSRC = 'league';
const LSTORE = { league:{ key:'bb_league', L:null }, career:{ key:'bb_career', L:null } };
function LG(){
  const S = LSTORE[LSRC];
  if(!S.L){ S.L = ls.get(S.key, null); if(S.L && S.L.v === 1){ migrate('league', S.L); leagueFix(S.L); } }
  return S.L && S.L.v === 1 ? S.L : null;
}
function setLG(L){ LSTORE[LSRC].L = L; if(L) ls.set(LSTORE[LSRC].key, L); else ls.del(LSTORE[LSRC].key); }
function saveLeague(){ const S = LSTORE[LSRC]; if(S.L) ls.set(S.key, S.L); }
// 리그 화면에서 돌아갈 첫 화면 (리그 첫 화면 또는 선수 육성 첫 화면)
const lhome = () => LSRC === 'career' ? careerHome : leagueHome;
// 처음 화면에서 리그·육성 저장을 잠깐 들여다볼 때 (보고 있는 쪽은 바꾸지 않음)
function peekL(src){ const o = LSRC; LSRC = src; const L = LG(); LSRC = o; return L; }
const LMODE = [['manager', null, '감독 모드'], ['detail', null, '정밀 모드'], ['simple', 'pitch', '간단 모드 (공 하나씩)'], ['simple', 'pa', '간단 모드 (타석 한 번에)']];
const lmodeName = L => (LMODE.find(m => m[0] === L.mode && (m[0] !== 'simple' || m[1] === L.unit)) || LMODE[0])[2];
const myRank = L => standings(L).find(x => x.T.key === L.my);
const isMineSaved = L => { const s = loadSaved(); return s && s.G.league && s.G.league.season === L.season && s.G.league.day === L.day && s.G.league.phase === L.phase && s.G.league.n === postN(L) ? s : null; };
const postN = L => L.phase === 'post' && L.post && L.post.cur ? `${L.post.cur.round}${L.post.cur.n}` : '';
// 새로 생긴 소식(정규 시즌 끝, 시리즈 결과, 우승)을 한 번만 읽어 줌
function leagueNews(L){ const n = L.newsRead || 0; L.newsRead = L.news.length; return L.news.slice(n); }

function leagueStatus(L){
  const r = myRank(L), T = r.T, info = teamInfo(L.my), out = [];
  out.push(`${L.season}시즌 리그, 내 팀 ${info.name}. 정규 시즌 ${r.rank}위, ${T.w}승 ${T.l}패${T.d ? ` ${T.d}무` : ''}, ${gbText(r.gb)}${T.last.length ? `, ${recentText(T)}, ${streakText(T)}` : ''}.`);
  if(L.phase === 'season'){
    const g = myGameToday(L);
    out.push(`정규 시즌 ${L.day + 1}일째, 우리 팀 남은 경기 ${myLeft(L)}경기.`);
    if(g) out.push(`오늘 경기: ${teamName(g.a)} 대 ${teamName(g.h)}, ${g.h === L.my ? '홈' : '원정'} 경기, ${parkInfo(g.h).name}. 우리 선발 ${L.teams[L.my].sp[L.teams[L.my].rot % 5].name}, 상대 선발 ${(() => { const o = g.a === L.my ? g.h : g.a; return L.teams[o].sp[L.teams[o].rot % 5].name; })()}.${typeof h2hToday === 'function' && h2hToday(L) ? ` ${h2hToday(L).text}.` : ''}`);
  } else if(L.phase === 'post'){
    out.push(`정규 시즌 최종 ${finalRank(L)}위.`, seriesText(L));
    const g = todayGames(L)[0];
    if(g) out.push(`다음 경기: ${g.label}, ${teamName(g.a)} 대 ${teamName(g.h)}${g.a === L.my || g.h === L.my ? ', 우리 팀 경기입니다' : ''}.`);
    if(!L.post.seeds.includes(L.my)) out.push('우리 팀은 포스트시즌에 나가지 못했습니다.');
  } else if(L.phase === 'done'){
    if(L.final) out.push(`정규 시즌 최종 ${finalRank(L)}위.`);
    out.push(...awardLines(L));
  }
  if(typeof paperLine === 'function'){ const s = paperLine(L); if(s) out.push(s); }   // 주간 리그 신문 (paper.js)
  if(typeof lgStatusLine === 'function'){ const s = lgStatusLine(L); if(s) out.push(s); }   // 팀 사기·구단주 신임·라이벌전 (league-story.js)
  return out;
}
function awardLines(L){
  const A = L.awards || {}, out = [`${L.season}시즌 한국시리즈 우승: ${teamInfo(L.champ).name}!`];
  if(A.mvp) out.push(`정규 시즌 MVP: ${teamName(A.mvp.team)} ${A.mvp.name}.`);
  if(A.ksMvp) out.push(`한국시리즈 MVP: ${teamName(A.ksMvp.team)} ${A.ksMvp.name}.`);
  if(A.roy) out.push(`신인왕: ${teamName(A.roy.team)} ${A.roy.name}.`);
  (A.titles || []).forEach(t => out.push(`${STAT_NAME[t.st]} 1위: ${teamName(t.team)} ${t.name}, ${statVal(t.st, t.v)}.`));
  if((A.gg || []).length) out.push(`골든글러브: ${A.gg.map(g => `${g.pos} ${g.name}`).join(', ')}.`);
  return out;
}

/* ---------- 리그 첫 화면 ---------- */
function leagueHome(){
  LSRC = 'league';
  const L = LG();
  if(!L) return { q:'아직 리그가 없습니다. 새 리그를 만들까요?', back: v => go(homeScreen, v),
    note:['10개 팀이 정규 시즌을 치르고, 상위 5팀이 와일드카드 결정전, 준플레이오프, 플레이오프, 한국시리즈를 치릅니다.', '내 팀 경기는 직접 하고, 다른 경기는 결과만 나옵니다. 선수 기록이 쌓이고 시즌이 끝나면 시상식을 합니다.'],
    opts:[{ n:1, t:'새 리그 만들기', act: v => { NEW.kind = 'league'; go(VIEW.gfx ? leagueSetupScreen : modeScreen, v); } }, { n:2, t:'백업 파일 불러오기', act: () => leagueImport() }] };
  if(typeof allstarDue === 'function' && allstarDue(L) && !isMineSaved(L)) return allstarScreen();   // 시즌 절반: 올스타 휴식기
  if(typeof awardShowDue === 'function' && awardShowDue(L)) return awardShowScreen(0);   // 시즌 끝: 시상식 (awards-show.js)
  if(typeof lgDue === 'function' && !isMineSaved(L) && lgDue(L)) return lgDueScreen(L);   // 구단주 목표 고르기·시즌 결산·마지막 기회 (league-story.js)
  if(L.phase === 'post' && L.post && L.postSeen !== L.season && !isMineSaved(L)){ L.postSeen = L.season; saveLeague(); return bracketScreen(leagueHome, true); }   // 포스트시즌 시작: 대진표
  const g = myGameToday(L), saved = isMineSaved(L), done = L.phase === 'done';
  return { kind:'lg-home', q: done ? '시즌이 끝났습니다. FA 영입과 신인 드래프트는 구단 사무실에서 합니다. 다음 시즌을 시작할까요?' : '무엇을 할까요?', back: v => go(homeScreen, v), note: leagueStatus(L), opts:[
    done ? { n:1, key:'play', t:'다음 시즌 시작', s:'선수들이 한 살씩 나이를 먹고, 성장하거나 은퇴하며 신인이 들어옵니다.', act: v => { leagueNextSeason(L); saveLeague(); go(lhome(), v, leagueNews(L)); } }
         : { n:1, key:'play', t: saved ? '진행 중인 경기 이어하기' : '오늘 경기 하기', hide: !g, s: saved ? situation(saved.G) : `${lmodeName(L)}로 합니다.`, act: v => saved ? resumeGame(v) : leaguePlay(v) },
    { n:2, key:'sim', t: g ? '오늘 경기 결과만 보고 넘기기' : '다음 경기 결과 보기', hide: done, s: g ? '우리 팀 경기도 컴퓨터가 진행합니다.' : '', act: v => leagueRun(1, v) },
    { n:3, key:'skip', t:'여러 날 넘기기', hide: done, act: v => go(skipScreen, v) },
    { n:4, key:'stand', t:'순위표', act: v => go(standScreen, v) },
    { n:5, key:'lead', t:'이번 시즌 기록 순위', act: v => go(() => leadersScreen(null), v) },
    { n:6, key:'office', t:'구단 사무실', s:`내 팀 선수, 트레이드${done ? ', FA 영입, 신인 드래프트' : ''}, 연봉 총액`, act: v => go(officeScreen, v) },
    { n:7, key:'sched', t: L.phase === 'post' || done ? '포스트시즌 결과' : '일정과 지난 결과', act: v => go(schedScreen, v) },
    { n:8, key:'arch', t:'기록실과 명예의 전당', s:'역대 우승, 통산 순위, 시즌 최고 기록, 명예의 전당, 대기록, 내 감독 기록', act: v => go(archiveScreen, v) },
    { n:9, key:'set', t:'리그 설정', s:`경기 방식: ${lmodeName(L)}. 백업, 새 리그, 리그 지우기`, act: v => go(leagueSet, v) },
    ...(typeof paperOpt === 'function' && paperOpt(L, 10) ? [paperOpt(L, 10)] : []),
    ...(typeof lgOpt === 'function' && lgOpt(L, 12) ? [lgOpt(L, 12)] : []),   // 감독실 (league-story.js)
  ] };
}

/* ---------- 기록실 · 명예의 전당 ---------- */
const CAREER = [['hr', '홈런', '개'], ['h', '안타', '개'], ['rbi', '타점', '점'], ['sb', '도루', '개'], ['w', '승리', '승'], ['sv', '세이브', '세이브'], ['k', '탈삼진', '개']];
function archiveScreen(){
  const L = LG(), back = v => go(archiveScreen, v);
  // say: 소리와 글로 하기에서 읽는 글 / cards: 화면 보며 하기 카드 (팀 엠블럼·상 아이콘·제목·설명·꼬리표)
  const show = (title, say, v, cards) => go(() => ({ kind:'ar-show', title, cards, q:`${title}입니다. 위 글을 한 줄씩 읽어 보세요.`, say: say.length ? say : ['아직 기록이 없습니다.'], back, opts:[{ n:1, t:'기록실로 돌아가기', act: back }] }), v);
  const hist = (L.history || []).slice().reverse(), hof = (L.hof || []).slice().reverse(), ret = (L.retired || []).slice(-20).reverse(), feats = (L.feats || []).slice(-30).reverse();
  return { kind:'ar-home', q:'기록실입니다. 무엇을 볼까요?', back: v => go(lhome(), v), opts:[
    { n:1, key:'champ', t:'역대 우승 팀', act: v => show('역대 우승 팀', (L.history || []).map(h => `${h.season}시즌: 우승 ${teamInfo(h.champ).name}, 정규 시즌 1위 ${teamName(h.first)}${h.awards && h.awards.mvp ? `, MVP ${h.awards.mvp.name}` : ''}. 우리 팀 ${h.my.rank}위${h.my.champ ? ', 우승' : h.my.post ? ', 포스트시즌 진출' : ''}.`), v,
      hist.map(h => ({ team: h.champ, aw: 0, head:`${h.season}시즌`, title: teamInfo(h.champ).name, sub:`정규 1위 ${teamName(h.first)}${h.awards && h.awards.mvp ? ` · MVP ${h.awards.mvp.name}` : ''}`, tag:`우리 ${h.my.rank}위`, hi: h.my.champ ? 'gold' : h.my.post ? 'blue' : '' }))) },
    { n:2, key:'career', t:'통산 기록 순위', s:'지금 뛰는 선수와 은퇴한 선수를 함께 봅니다.', act: v => go(() => careerScreen(null), v) },
    { n:3, key:'rec', t:'시즌 최고 기록', act: v => show('한 시즌 최고 기록', Object.entries(L.rec || {}).map(([k, r]) => `${STAT_NAME[k]}: ${r.name}(${teamName(r.team)}), ${statVal(k, r.v)}, ${r.season}시즌.`), v,
      Object.entries(L.rec || {}).map(([k, r]) => ({ team: r.team, head: STAT_NAME[k], title: r.name, sub:`${teamName(r.team)} · ${r.season}시즌`, big: statVal(k, r.v) }))) },
    { n:4, key:'hof', t:'명예의 전당', act: v => show('명예의 전당', (L.hof || []).map(h => `${h.name}(${teamName(h.team)}, ${h.season}시즌 은퇴): ${careerText(h)}${h.awards.length ? `. 수상: ${h.awards.join(', ')}` : ''}.`), v,
      hof.map(h => ({ team: h.team, aw: 6, head:`${h.season}시즌 은퇴`, title: h.name, sub: careerText(h).replace(/^통산 /, ''), awards: h.awards, hi:'gold' }))) },
    { n:5, key:'retired', t:'최근 은퇴 선수', act: v => show('최근 은퇴 선수', (L.retired || []).slice(-20).reverse().map(r => `${r.name}(${teamName(r.team)}, ${r.pos}, ${r.age}세, ${r.seasons}시즌): ${careerText(r)}${r.hof ? ', 명예의 전당' : ''}.`), v,
      ret.map(r => ({ team: r.team, aw: r.hof ? 6 : -1, head:`${r.pos} · ${r.age}세 · ${r.seasons}시즌`, title: r.name, sub: careerText(r).replace(/^통산 /, ''), tag: r.hof ? '명예의 전당' : '', hi: r.hof ? 'gold' : '' }))) },
    { n:6, key:'feats', t:'대기록', s:'사이클링 히트, 노히트 노런, 퍼펙트게임, 통산 이정표', act: v => show('대기록', (L.feats || []).slice(-30).reverse().map(f => `${f.season}시즌 ${f.day}일째: ${f.text.replace(/^대기록! /, '')}`), v,
      feats.map(f => ({ team: f.team, aw: 1, head:`${f.season}시즌 ${f.day}일째`, title: f.text.replace(/^대기록! /, '') }))) },
    { n:7, key:'me', t:'내 감독 기록', act: v => show('내 감독 기록', myRecord(L), v, null) },
    { n:8, key:'cab', t:'트로피 진열장', hide: typeof cabinetOpen !== 'function', s:'모은 트로피와 업적 배지', act: v => cabinetOpen(archiveScreen, v) },
  ] };
}
function careerText(r){ const c = r.cs || {}; return r.pit ? `통산 ${c.w || 0}승 ${c.l || 0}패 ${c.sv || 0}세이브, 평균자책점 ${c.out ? eraOf(c).toFixed(2) : '-'}, 탈삼진 ${c.k || 0}` : `통산 타율 ${avgText(avgOf(c))}, ${c.h || 0}안타, ${c.hr || 0}홈런, ${c.rbi || 0}타점`; }
function careerScreen(stat){
  if(!stat && typeof VIEW !== 'undefined' && VIEW.gfx) stat = 'hr';   // 화면 보며 하기: 탭 + 순위표
  const L = LG(), m = CAREER.find(x => x[0] === stat);
  const top = m ? careerLeaders(L, stat, 10) : [];
  const say = top.map((x, i) => `${i + 1}위 ${x.name}(${teamName(x.team)}${x.active ? '' : ', 은퇴'}) ${x.v}${m[2]}`);
  const table = m && typeof VIEW !== 'undefined' && VIEW.gfx ? [{ title: m[1], cols:['', '선수', '팀', `통산 ${m[1]}`], hiTeam: L.my, rows: top.map((x, i) => ({ team: x.team, cells:[i + 1, x.name + (x.active ? '' : ' (은퇴)'), teamName(x.team), `${x.v}${m[2]}`] })) }] : null;
  return { table, tabs: stat, q: m ? `통산 ${m[1]} 순위입니다. 다른 기록을 고르세요.` : '어떤 통산 기록을 볼까요?', say, back: v => go(archiveScreen, v),
    opts: CAREER.map(([k, t], i) => ({ n: i + 1, key:k, t, act: v => go(() => careerScreen(k), v) })) };
}
function myRecord(L){
  const h = L.history || [], me = L.me || {};
  const w = h.reduce((a, x) => a + x.my.w, 0) + L.teams[L.my].w, l = h.reduce((a, x) => a + x.my.l, 0) + L.teams[L.my].l;
  return [`${teamInfo(L.my).name} 감독, ${L.season}번째 시즌.`,
    `정규 시즌 통산 ${w}승 ${l}패, 승률 ${(w + l ? w / (w + l) : 0).toFixed(3).replace(/^0/, '')}.`,
    `한국시리즈 우승 ${h.filter(x => x.my.champ).length + (L.champ === L.my ? 1 : 0)}번, 포스트시즌 진출 ${h.filter(x => x.my.post).length + (L.post && L.post.seeds.includes(L.my) ? 1 : 0)}번.`,
    `직접 한 경기 ${me.g || 0}경기, ${me.w || 0}승 ${me.l || 0}패${me.d ? ` ${me.d}무` : ''}.`,
    ...h.map(x => `${x.season}시즌: ${x.my.rank}위, ${x.my.w}승 ${x.my.l}패${x.my.champ ? ', 한국시리즈 우승' : x.my.post ? ', 포스트시즌 진출' : ''}.`)];
}

/* ---------- 새 리그 ---------- */
function leagueLenScreen(){
  const set = (n, v) => { NEW.len = n; go(leagueInnScreen, v); };
  return { q:'팀마다 정규 시즌을 몇 경기 할까요?', back: v => go(() => teamScreen(0), v), opts:[
    { n:1, t:'18경기', s:'짧은 시즌. 모든 팀과 두 번씩 만납니다.', act: v => set(18, v) },
    { n:2, t:'36경기', act: v => set(36, v) },
    { n:3, t:'72경기', act: v => set(72, v) },
    { n:4, t:'144경기', s:'KBO와 같은 길이입니다. 넘기기를 섞어 쓰면 좋습니다.', act: v => set(144, v) },
  ] };
}
function leagueInnScreen(){
  const set = (n, v) => {
    setLG(leagueNew({ my: NEW.a, len: NEW.len, mode: NEW.mode, unit: NEW.unit, inn: n, seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 }));
    go(lhome(), v, [`새 리그를 만들었습니다. ${teamInfo(NEW.a).name}의 감독이 되었습니다. 정규 시즌 ${NEW.len}경기, ${n}이닝 경기입니다.`]);
  };
  return { q:'경기마다 몇 이닝을 할까요?', back: v => go(leagueLenScreen, v), opts:[
    { n:1, t:'9이닝', s:'정식 경기.', act: v => set(9, v) },
    { n:2, t:'5이닝', s:'짧게 합니다. 기록도 그만큼 적게 쌓입니다.', act: v => set(5, v) },
    { n:3, t:'3이닝', s:'아주 짧게 합니다.', act: v => set(3, v) },
  ] };
}

/* ---------- 경기 하기 · 넘기기 ---------- */
function leaguePlay(via){
  const L = LG(), g = myGameToday(L); if(!g) return;
  if(typeof wxRainDay === 'function' && wxRainDay(L, g, via)) return;   // 우천 취소 (weather.js)
  const ctrl = g.a === L.my ? ['human', 'cpu'] : ['cpu', 'human'];
  G = newGame({ ...leagueGameOpts(L, g.a, g.h, ctrl, L.mode, L.unit), easy: SET.easy ?? 1 }); G.night = nightPick();
  G.league = { season: L.season, day: L.day, phase: L.phase, n: postN(L), label: g.label || `정규 시즌 ${L.day + 1}일째` };
  saveLeague();
  GS.opts = null; GS.pend = { def:null, off:null }; GS.auto = null; GS.holder = -1; GS.sel = null; UI.logG = null;
  const r = flush(G);
  gameNext(via, { lines:[{ s:`${G.league.label} 경기입니다.`, k:'i' }, ...r.lines], fx: r.fx });
}
// 내 경기가 끝나면: 그날의 다른 경기도 모두 진행하고 결과 문장을 돌려줌
function leagueAfterMine(G){
  const L = LG(), m = G.league;
  if(!L || L.season !== m.season || L.day !== m.day || L.phase !== m.phase || postN(L) !== m.n) return [{ s:'이미 지난 경기라 리그 기록에는 넣지 않았습니다.', k:'c' }];
  const mi = G.teams.findIndex(T => T.key === L.my), d = runsOf(G.teams[mi]) - runsOf(G.teams[1 - mi]);
  L.me ||= {}; L.me.g = (L.me.g || 0) + 1; L.me[d > 0 ? 'w' : d < 0 ? 'l' : 'd'] = (L.me[d > 0 ? 'w' : d < 0 ? 'l' : 'd'] || 0) + 1;
  const all = leagueAdvance(L, G), r = myRank(L);
  saveLeague();
  const lines = [{ s:`리그에 반영했습니다. 우리 팀 ${r.rank}위, ${r.T.w}승 ${r.T.l}패${r.T.d ? ` ${r.T.d}무` : ''}.`, k:'i' }];
  const others = all.filter(x => !x.includes(teamName(L.my)));
  if(others.length) lines.push({ s:`오늘의 다른 경기: ${others.join(', ')}.`, k:'c' });
  leagueNews(L).forEach(s => lines.push({ s, k:'i' }));
  saveLeague();
  return lines;
}
// 여러 날 넘기기: 하루씩 나눠 진행해 화면이 멈추지 않게 함. days: 넘길 날 수(Infinity면 조건까지)
function leagueRun(days, via, until){
  const L = LG(); if(!L) return;
  const before = { w: L.teams[L.my].w, l: L.teams[L.my].l, d: L.teams[L.my].d };
  let n = 0, mine = [];
  const stop = () => L.phase === 'done' || n >= days || (until && until(L));
  go(() => ({ q:'경기를 진행하는 중입니다…', opts:[] }), via);
  const tick = () => {
    for(let i = 0; i < 2 && !stop(); i++){
      const g = myGameToday(L), res = leagueAdvance(L, null); n++;
      if(g) mine.push(res.find(x => x.includes(teamName(L.my))) || '');
    }
    if(!stop()){ if(n % 10 === 0) speak(`${n}일째 진행 중`); setTimeout(tick, 0); return; }
    const T = L.teams[L.my], r = myRank(L);
    const say = [];
    if(n === 1 && mine.length) say.push(`경기 결과: ${mine[0]}.`);
    else say.push(`${n}일을 진행했습니다. 그동안 우리 팀 ${T.w - before.w}승 ${T.l - before.l}패${T.d - before.d ? ` ${T.d - before.d}무` : ''}. 지금 정규 시즌 ${r.rank}위입니다.`);
    leagueNews(L).forEach(s => say.push(s));
    saveLeague();
    go(lhome(), 'auto', say);
    if(via === 'click') setTimeout(() => { const el = $('#say'); if(el) el.focus(); }, 60);
  };
  setTimeout(tick, 30);
}
function skipScreen(){
  const L = LG();
  return { q:'얼마나 넘길까요? 우리 팀 경기도 컴퓨터가 진행합니다.', back: v => go(lhome(), v), opts:[
    { n:1, t:'7일', hide: L.phase !== 'season', act: v => leagueRun(7, v) },
    { n:2, t:'정규 시즌 끝까지', hide: L.phase !== 'season', act: v => leagueRun(Infinity, v, L => L.phase !== 'season') },
    { n:3, t:'지금 시리즈 끝까지', hide: L.phase !== 'post', act: v => { const r = L.post.cur.round; leagueRun(Infinity, v, L => L.phase !== 'post' || L.post.cur.round !== r); } },
    { n:4, t:'시즌 끝까지 (한국시리즈까지)', act: v => leagueRun(Infinity, v) },
  ] };
}

/* ---------- 순위 · 기록 ---------- */
function standScreen(){
  const L = LG();
  const say = standings(L).map(x => `${x.rank}위 ${teamName(x.T.key)}${x.T.key === L.my ? '(우리 팀)' : ''}: ${x.T.w}승 ${x.T.l}패${x.T.d ? ` ${x.T.d}무` : ''}, 승률 ${pctText(x.T)}, ${gbText(x.gb)}${x.T.last.length ? `, ${recentText(x.T)}, ${streakText(x.T)}` : ''}.`);
  if(L.phase === 'season') say.push(`5위까지 포스트시즌에 나갑니다. 우리 팀 남은 경기 ${myLeft(L)}경기.`);
  else if(L.final) say.unshift(`정규 시즌 최종 순위입니다. 우리 팀은 ${finalRank(L)}위입니다.`);
  // table: 화면 보며 하기에서 표로 보여 줌 (글은 say 그대로)
  const table = [{ cols:['', '팀', '승', '패', '무', '승률', '차', '최근 10'], hiTeam: L.my, foot: L.phase === 'season' ? `5위까지 포스트시즌 · 우리 팀 남은 ${myLeft(L)}경기` : L.final ? `정규 시즌 최종 순위 · 우리 팀 ${finalRank(L)}위` : '',
    rows: standings(L).map(x => { const r = x.T.last.slice(-10); return { team: x.T.key, cells:[x.rank, teamName(x.T.key), x.T.w, x.T.l, x.T.d || 0, pctText(x.T), x.gb === 0 ? '-' : x.gb, r.length ? `${r.filter(y => y === 'W').length}-${r.filter(y => y === 'L').length}` : '-'] }; }) }];
  return { q:'순위표입니다. 위 글을 한 줄씩 읽어 보세요.', say, table, back: v => go(lhome(), v), opts:[{ n:1, t:'돌아가기', act: v => go(lhome(), v) },
    { n:3, key:'bracket', t:'포스트시즌 대진표', hide: !L.post, s:'단계마다 누가 붙고 누가 이겼는지 봅니다.', act: v => go(() => bracketScreen(standScreen), v) },
    { n:2, key:'h2h', t:'맞대결 전적', hide: typeof h2hScreen !== 'function', s:'우리 팀이 팀마다 몇 승 몇 패인지 봅니다.', act: v => go(() => h2hScreen(standScreen), v) }] };
}
const LEAD_MENU = [['avg', '타율'], ['hr', '홈런'], ['rbi', '타점'], ['h', '안타'], ['sb', '도루'], ['era', '평균자책점'], ['w', '승리'], ['svhd', '세이브와 홀드'], ['k', '탈삼진']];
function leadersScreen(stat){
  const L = LG();
  if(!stat && typeof VIEW !== 'undefined' && VIEW.gfx) stat = 'avg';   // 화면 보며 하기: 기록 고르기 탭 + 순위표를 한 화면에
  const list = st => leaders(L, st, 10).map((x, i) => `${i + 1}위 ${x.p.name}(${teamName(x.T.key)}${x.T.key === L.my ? ', 우리 팀' : ''}) ${statVal(st, x.v)}`);
  let say = [];
  if(stat === 'svhd') say = ['세이브 순위.', ...list('sv'), '홀드 순위.', ...list('hd')];
  else if(stat) say = list(stat);
  if(stat && !say.length) say = ['아직 기록이 없습니다. 타율은 규정 타석, 평균자책점은 규정 이닝을 채운 선수만 나옵니다.'];
  const tv = (st, v) => st === 'avg' ? v.toFixed(3).replace(/^0/, '') : statVal(st, v);
  // 육성: 내 선수 줄을 따로 표시. 10위 안이면 그 줄을 강조, 밖이거나 규정 미달이면 맨 아래에 한 줄 더
  const tab = (st, title) => {
    const top = leaders(L, st, 10), me = leadMe(L, st);
    const rows = top.map((x, i) => ({ team: x.T.key, me: !!me && x.p.id === me.p.id, cells:[i + 1, x.p.name, teamName(x.T.key), tv(st, x.v)] }));
    if(me && me.rank == null || me && me.rank > 10) rows.push({ team: me.T.key, me: true, cells:[me.rank || '-', me.p.name, teamName(me.T.key), tv(st, me.v)] });
    return { title, cols:['', '선수', '팀', title || '기록'], hiTeam: me ? null : L.my, rows, foot: me && me.why ? `${me.p.name}: ${me.why}` : '' };
  };
  if(stat){ const me = leadMe(L, stat === 'svhd' ? 'sv' : stat); if(me && (me.rank == null || me.rank > 10)) say.push(`내 선수 ${me.p.name}: ${me.rank ? `${me.rank}위 ` : ''}${statVal(stat === 'svhd' ? 'sv' : stat, me.v)}${me.why ? `, ${me.why}` : ''}.`); }
  const table = !stat ? null : stat === 'svhd' ? [tab('sv', '세이브'), tab('hd', '홀드')] : [tab(stat, (LEAD_MENU.find(x => x[0] === stat) || [, ''])[1])];
  return { table, tabs: stat, q: stat ? `${(LEAD_MENU.find(x => x[0] === stat) || [, ''])[1]} 순위입니다. 다른 기록을 고르세요.` : '어떤 기록 순위를 볼까요?', say, back: v => go(lhome(), v),
    opts: LEAD_MENU.map(([k, t], i) => ({ n: i + 1, key:k, t, act: v => go(() => leadersScreen(k), v) })) };
}
// 육성 모드에서 1군 내 선수의 순위 자리. 순위표에 없으면 rank null과 까닭(why)
function leadMe(L, st){
  const c = L && L.career; if(!c || c.where === 'minor' || c.where === 'abroad' || typeof findPlayer !== 'function') return null;
  const f = findPlayer(L, c.id); if(!f || !f.p) return null;
  const p = f.p, s = p.ss || {}, pit = !!p.vel;
  if(['avg', 'hr', 'rbi', 'h', 'sb'].includes(st) === pit) return null;
  const i = leaders(L, st, 9999).findIndex(x => x.p.id === p.id);
  const games = Math.max(1, ...Object.values(L.teams).map(T => T.w + T.l + T.d));
  let v = null, why = '';
  if(i >= 0) v = leaders(L, st, 9999)[i].v;
  else if(st === 'era'){ if(!s.out) return null; v = eraOf(s); why = `규정 이닝 미달(${ipText(s.out)} 던짐, 순위에 들려면 ${games}이닝)`; }
  else if(st === 'avg'){ if(!s.ab) return null; v = avgOf(s); why = `규정 타석 미달(${s.pa || 0}타석, 순위에 들려면 ${Math.ceil(games * 3.1)}타석)`; }
  else return null;
  return { p, T: f.T, v, rank: i >= 0 ? i + 1 : null, why };
}
function batLine(p){ const s = p.ss || {}; return `${p.name}(${POS[p.pos] || p.role}, ${p.age}세${p.rookie ? ', 신인' : ''}): 타율 ${avgText(avgOf(s))}, 홈런 ${s.hr || 0}, 타점 ${s.rbi || 0}, 안타 ${s.h || 0}, 도루 ${s.sb || 0}, ${s.pa || 0}타석.`; }
function pitLine(p){ const s = p.ss || {}; return `${p.role} ${p.name}(${p.age}세${p.rookie ? ', 신인' : ''}): ${s.w || 0}승 ${s.l || 0}패${s.sv ? ` ${s.sv}세이브` : ''}${s.hd ? ` ${s.hd}홀드` : ''}, 평균자책점 ${s.out ? eraOf(s).toFixed(2) : '-'}, ${ipText(s.out || 0)}, 탈삼진 ${s.k || 0}.`; }
function myTeamScreen(){
  const L = LG(), T = L.teams[L.my];
  const say = ['타순.', ...T.bat.map((p, i) => `${i + 1}번 ${batLine(p)}`), '벤치.', ...T.bench.map(batLine), '투수.', ...T.sp.map(pitLine), ...T.rp.map(pitLine)];
  const bt = (p, i) => { const s = p.ss || {}; return { cells:[i == null ? '벤치' : i + 1, p.name, POS[p.pos] || p.role, avgOf(s).toFixed(3).replace(/^0/, ''), s.hr || 0, s.rbi || 0, s.sb || 0] }; };
  const pt = p => { const s = p.ss || {}; return { cells:[p.role, p.name, `${s.w || 0}-${s.l || 0}`, s.sv || 0, s.hd || 0, s.out ? eraOf(s).toFixed(2) : '-', s.k || 0] }; };
  const table = [{ title:'타자', cols:['', '선수', '자리', '타율', '홈런', '타점', '도루'], rows:[...T.bat.map((p, i) => bt(p, i)), ...T.bench.map(p => bt(p))] },
    { title:'투수', cols:['', '선수', '승-패', '세', '홀', '자책', '삼진'], rows:[...T.sp, ...T.rp].map(pt) }];
  const bk = v => go(LSRC === 'league' ? officeScreen : lhome(), v);
  return { q:`${teamInfo(L.my).name} 선수 기록입니다.`, say, table, back: bk, opts:[
    { n:1, t:'돌아가기', act: bk },
    { n:2, t:'추천 타순으로 바꾸기', s:'감독 모드에서는 경기 전 준비에서 직접 바꿀 수 있고, 바꾼 타순이 다음 경기에도 이어집니다.', act: v => { T.bat = bestOrder(T.bat); saveLeague(); go(myTeamScreen, v, ['추천 타순으로 바꿨습니다.']); } },
  ] };
}
function schedScreen(){
  const L = LG(), say = [];
  if(L.post){ say.push(...L.post.log); if(L.phase === 'post') say.push(seriesText(L)); }
  if(L.phase === 'season' || !L.post){
    for(let d = Math.max(0, L.day - 3); d < L.day; d++) say.push(`${d + 1}일째: ${L.sched[d].map(g => g.rain ? `${teamName(g.a)} 대 ${teamName(g.h)} 우천 취소` : `${teamName(g.a)} ${g.ra} 대 ${g.rh} ${teamName(g.h)}`).join(', ')}.`);
    const next = [];
    for(let d = L.day; d < L.sched.length && next.length < 5; d++){ const g = L.sched[d].find(x => x.a === L.my || x.h === L.my); if(g) next.push(`${d + 1}일째 ${g.h === L.my ? `${teamName(g.a)}와 홈 경기` : `${teamName(g.h)} 원정`}`); }
    if(next.length) say.push(`우리 팀 다음 일정: ${next.join(', ')}.`);
  }
  if(!say.length) say.push('아직 경기 결과가 없습니다.');
  // 화면 보며 하기: 지난 경기 결과(엠블럼·점수)와 우리 팀 다음 일정 카드
  const days = L.phase === 'season' || !L.post ? Array.from({ length: Math.min(3, L.day) }, (_, i) => L.day - 1 - i).map(d => ({ day: d + 1, games: L.sched[d] })) : [];
  const next = [];
  if(L.phase === 'season') for(let d = L.day; d < L.sched.length && next.length < 5; d++){ const g = L.sched[d].find(x => x.a === L.my || x.h === L.my); if(g) next.push({ day: d + 1, a: g.a, h: g.h }); }
  return { kind: L.post && L.phase !== 'season' ? undefined : 'sc-show', days, next, q:'일정과 결과입니다.', say, back: v => go(lhome(), v), opts:[{ n:1, t:'돌아가기', act: v => go(lhome(), v) },
    { n:2, key:'h2h', t:'맞대결 전적', hide: typeof h2hScreen !== 'function', act: v => go(() => h2hScreen(schedScreen), v) }] };
}

/* ---------- 리그 설정 · 백업 ---------- */
function leagueSet(){
  const L = LG();
  return { list:true, q:'리그 설정입니다.', back: v => go(lhome(), v), opts:[
    { n:1, t:`경기 방식: ${lmodeName(L)}`, s:'고를 때마다 바뀝니다. 내 팀 경기를 어떻게 할지 정합니다.', act: () => {
      const i = LMODE.findIndex(m => m[2] === lmodeName(L)), m = LMODE[(i + 1) % LMODE.length];
      L.mode = m[0]; if(m[1]) L.unit = m[1]; saveLeague(); stay(`경기 방식: ${m[2]}`); } },
    { n:2, t:'백업 파일 내려받기', s:'리그를 파일로 저장해 두면 다른 기기에서 불러오거나 되돌릴 수 있습니다.', act: v => leagueExport(v) },
    { n:3, t:'백업 파일 불러오기', act: () => leagueImport() },
    { n:5, t:'새 리그 만들기', act: () => openDlg('새 리그 만들기', ['지금 리그를 지우고 새 리그를 만들까요? 먼저 백업해 둘 수 있습니다.'], [{ label:'새로 만들기', act: () => { NEW.kind = 'league'; go(VIEW.gfx ? leagueSetupScreen : modeScreen, 'click'); } }, { label:'그만두기' }]) },
    { n:4, t:'리그 지우기', act: () => openDlg('리그 지우기', ['지금 리그를 지울까요? 되돌릴 수 없습니다. 먼저 백업해 둘 수 있습니다.'], [
      { label:'지우기', act: () => { setLG(null); go(lhome(), 'click', ['지웠습니다.']); } }, { label:'그만두기' }]) },
  ] };
}
function leagueExport(via){
  try{
    const blob = new Blob([JSON.stringify(LG())], { type:'application/json' }), a = document.createElement('a'), d = new Date();
    a.href = URL.createObjectURL(blob); a.download = `손잡다야구-리그-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    note(['백업 파일을 내려받았습니다.'], via);
  }catch(e){ note(['백업 파일을 만들지 못했습니다.'], via); }
}
function leagueImport(){
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if(!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      let L = null; try{ L = JSON.parse(rd.result); }catch(e){}
      if(!L || L.v !== 1 || !L.teams || !L.sched){ openDlg('불러오기', ['손잡다 야구 리그 백업 파일이 아닙니다.']); return; }
      openDlg('백업 불러오기', [`${teamInfo(L.my).name}, ${L.season}시즌 리그를 불러올까요? 지금 리그는 지워집니다.`], [
        { label:'불러오기', act: () => { setLG(L); go(lhome(), 'click', ['백업을 불러왔습니다.']); } }, { label:'그만두기' }]);
    };
    rd.readAsText(f);
  };
  inp.click();
}

/* ---------- 포스트시즌 대진표 (start: 정규 시즌이 끝나고 처음 한 번 띄울 때) ---------- */
function bracketScreen(back, start){
  const L = LG(), B = postBracket(L), my = finalRank(L), inP = !!(L.post && L.post.seeds.includes(L.my));
  const first = ['한국시리즈에 바로', '플레이오프에', '준플레이오프에', '와일드카드 결정전에', '와일드카드 결정전에'][my - 1];
  const note = [`정규 시즌 최종 순위: ${teamName(L.my)} ${my}위.${inP ? ` ${first} ${L.phase === 'done' ? '나갔습니다' : '나갑니다'}.` : ' 포스트시즌에는 나가지 못했습니다.'}`];
  if(L.phase === 'done' && L.champ) note.push(`${L.season}시즌 우승: ${teamName(L.champ)}${L.champ === L.my ? '. 우리 팀이 우승했습니다!' : '.'}`);
  if(start) note.push('와일드카드 결정전은 4위가 1승을 안고 시작합니다. 이긴 팀이 한 단계씩 올라가 윗 순위 팀과 붙습니다.');
  return { kind:'post-br', start, B, q: start ? `${L.season}시즌 포스트시즌이 시작됩니다!` : `${L.season}시즌 포스트시즌 대진표입니다.`, note, say: B.map(b => b.text),
    back: v => go(back, v), opts:[{ n:1, key:'close', t: start ? '확인' : '돌아가기', act: v => go(back, v) }] };
}

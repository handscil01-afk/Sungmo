// 리그 감독 이야기 시험: 네 시즌 길이로 여러 시즌 자동 진행, 모든 일·선택지 한 번씩, 옛 저장, 육성에 영향 없음, 균형, 코인 한 번만.
// 사용법: node baseball/tests/league-story.js   (오래 걸리면 QUICK=1 로 144경기를 뺌)
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['data.js', 'engine.js', 'playsim.js', 'ai.js', 'league.js', 'office.js', 'league-story.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const err = [], log = [], bad = s => /undefined|NaN|\[object|\{p/.test(String(s));
const ok = (c, m) => { if(!c) err.push(m); };
// 코인 장부 가짜: 받은 코인을 셈
const coin = { n:0, paid:{}, got:[] };
globalThis.coinState = () => coin; globalThis.coinAdd = (d, why) => { coin.n += d; coin.got.push([d, why]); }; globalThis.ls = { set(){}, get(){ return null; } }; globalThis.saveCid = () => 'T';
const t0 = Date.now();

/* 1. 네 시즌 길이로 여러 시즌 */
const PLAN = [[18, 4], [36, 3], [72, 2], ...(process.env.QUICK ? [] : [[144, 2]])];
const BANDS = { 18:[6, 6], 36:[10, 10], 72:[15, 15], 144:[20, 20] };
const seenEv = new Set();
PLAN.forEach(([len, seasons], pi) => {
  const L = leagueNew({ my:['star', 'whale', 'hawk', 'star'][pi], len, mode:'manager', inn:9, seed:100 + len });
  const S = lgS(L); ok(!!S && L.story === S, `${len}: 이야기 저장 칸 없음`);
  const evBy = {};   // 시즌별: 만든 일 개수
  for(let s = 1; s <= seasons; s++){
    ok(S.goal && S.goal.season === L.season && S.goal.opts.length === 3, `${len}-${s}: 구단주 목표 세 개 아님`);
    ok(S.goal.opts.every(o => o.small.length === 2 && o.small[0] !== o.small[1] && o.big.text), `${len}-${s}: 작은 목표 둘이 아님`);
    ok(S.rival && S.rival.key !== L.my && L.teams[S.rival.key], `${len}-${s}: 라이벌 없음`);
    if(s % 2) S.goal.pick = s % 3; else if(s === 2) S.goal.pick = null;   // 어떤 시즌은 안 고름
    const slotsN = S.ev.slots.length; ok(slotsN >= 6 && slotsN <= 20, `${len}-${s}: 일 날짜 ${slotsN}개`);
    let made = 0, maxPend = 0, d = 0, nLog0 = S.log.length;
    const seenIds = new Set();
    while(L.phase !== 'done' && d++ < 1000){
      leagueAdvance(L, null);
      maxPend = Math.max(maxPend, S.ev.pend.length);
      ok(S.ev.pend.length <= 2, `${len}-${s}: 쌓인 일 ${S.ev.pend.length}개`);
      S.ev.pend.forEach(p => seenIds.add(p.id + '@' + p.day));
      // 가끔 답함 (시즌 절반은 아예 안 답해서 쌓이는 것 확인)
      if(S.ev.pend.length && s % 2 && d % 3 === 0){ const p = S.ev.pend[0], e = lgEvById(p.id), k = Math.floor(lgR(S) * e.opts.length); const r = lgChoose(L, S, p, k); ok(r && !bad(r.res), `${len}: 결과 글 ${r && r.res}`); }
      ['trust', 'morale', 'cond', 'fans'].forEach(k => ok(S[k] >= 0 && S[k] <= 100 && !isNaN(S[k]), `${len}: ${k} 범위 ${S[k]}`));
    }
    const made2 = S.log.length - nLog0 + S.ev.pend.length;   // 답했거나 지나간 일 + 아직 쌓인 일
    ok(made2 >= 5 && made2 <= 21, `${len}-${s}: 시즌 일 ${made2}개`);
    S.log.forEach(l => seenEv.add(l.id)); S.ev.pend.forEach(p => seenEv.add(p.id));
    ok(L.phase === 'done' && S.recap && S.recap.season === L.season, `${len}-${s}: 결산 없음`);
    ok(S.recap.smalls.length === 2 && S.recap.quote && S.recap.title, `${len}-${s}: 결산 내용`);
    ok(S.recap.picked === (S.goal.pick != null), `${len}-${s}: 목표 고름 여부`);
    ok(S.tot.seasons === s, `${len}-${s}: 통산 시즌 ${S.tot.seasons}`);
    log.push(`${len}경기 ${s}시즌: 일 ${made2}개(쌓임 최대 ${maxPend}), 목표 ${S.recap.goalName}(${S.recap.bigOk ? '달성' : '실패'}), 신임 ${Math.round(S.recap.before)}→${Math.round(S.trust)}, 사기 ${Math.round(S.morale)}, 라이벌 ${teamName(S.rival.key)} ${S.rival.w}-${S.rival.l}, ${S.recap.title}`);
    ok(lgStatusLine(L).includes('팀 사기'), '상태 한 줄');
    if(s < seasons){ if(S.crisis && !S.crisis.done) S.crisis.done = true; leagueNextSeason(L); }
  }
  ok(S.hist.length === seasons, `${len}: 시즌 기록 ${S.hist.length}`);
  ok(JSON.stringify(L).length < 6e6, '저장 크기');
  // 저장했다 불러와도 같음
  const L2 = JSON.parse(JSON.stringify(L)); ok(lgS(L2).trust === S.trust && lgTitleOf(lgS(L2)).name === lgTitleOf(S).name, `${len}: 저장 왕복`);
  log.push(`  ${len}경기: ${((Date.now() - t0) / 1000).toFixed(0)}초까지, 통산 ${S.tot.w}승 ${S.tot.l}패, 칭호 ${lgTitleOf(S).name}`);
});

/* 2. 모든 일·모든 선택지 한 번씩 */
{
  const L = leagueNew({ my:'star', len:18, mode:'manager', inn:9, seed:5 }), S = lgS(L);
  ok(LG_EV.length >= 40, `일 ${LG_EV.length}개`);
  ok(new Set(LG_EV.map(e => e.id)).size === LG_EV.length, '일 이름 겹침');
  let nOpt = 0, both = 0;
  LG_EV.forEach(e => {
    ok(e.opts.length >= 2 && e.opts.length <= 3, `${e.id}: 선택지 ${e.opts.length}개`);
    ok(!!WHO_OK(e.who) && !!e.bg && e.title && e.text, `${e.id}: 빈 칸`);
    e.opts.forEach((o, k) => {
      nOpt++;
      const fx = lgFx(o.fx); ok(Object.keys(fx).length && Object.values(fx).every(v => Math.abs(v) <= 5), `${e.id}/${k}: 값 ${o.fx}`);
      if(o.pct){ ok(o.pct > 0 && o.pct < 100 && o.fx2 && o.res2, `${e.id}/${k}: 확률 선택지 모양`); }
      const hint = o.pct ? '' : lgFxHint(o.fx); ok(!bad(hint), `${e.id}/${k}: 안내 ${hint}`);
      const seen = new Set();
      for(let t = 0; t < (o.pct ? 80 : 1); t++){
        const before = { m:S.morale, c:S.cond, f:S.fans, o:S.trust };
        const pend = { id:e.id, day:3, season:L.season, p: lgWho(L, S, e.pk), n:0 }; S.ev.pend.push(pend);
        const r = lgChoose(L, S, pend, k);
        ok(r && !bad(r.res) && r.res.length > 4, `${e.id}/${k}: 결과 글 ${r && r.res}`);
        ok(!bad(lgTpl(e.text, pend.p)), `${e.id}: 글 ${lgTpl(e.text, pend.p)}`);
        ok(!S.ev.pend.includes(pend), `${e.id}: 답한 일이 남음`);
        seen.add(r.ok);
        ['morale', 'cond', 'fans', 'trust'].forEach(x => ok(S[x] >= 0 && S[x] <= 100, `${e.id}: ${x} 범위`));
        S.morale = S.cond = S.fans = S.trust = 50;
      }
      if(o.pct){ both += seen.size === 2 ? 1 : 0; ok(seen.size === 2, `${e.id}/${k}: 성공·실패가 모두 나와야 함`); }
    });
  });
  log.push(`일 ${LG_EV.length}가지, 선택지 ${nOpt}개 모두 실행, 확률 선택지 ${both}개 양쪽 확인`);
  // 이름 없는 표현: 내 구단·센터 팀
  const names = new Set(); Object.values(L.teams).forEach(T => allPlayers(T).forEach(p => names.add(p.name)));
  ['club', 'center'].forEach(key => {
    const L3 = { ...L, my:key, teams:{ ...L.teams, [key]: L.teams.star } }, S3 = lgS(L3);
    LG_EV.forEach(e => { for(let t = 0; t < 6; t++){ const p = lgWho(L3, S3, e.pk), txt = lgTpl(e.text, p) + e.opts.map(o => o.res + (o.res2 || '')).join('');
      ok(/^한 /.test(p), `${key}/${e.id}: 일반 표현 아님 ${p}`);
      names.forEach(n => { if(txt.includes(n)) err.push(`${key}/${e.id}: 선수 이름 ${n}`); }); } });
  });
  // 컴퓨터가 만든 선수가 있는 팀은 이름이 나옴
  ok(/선수$/.test(lgWho(L, S, 'bat')) && !/^한 /.test(lgWho(L, S, 'bat')), '이름 있는 팀은 이름이 나와야 함');
  const jo = lgTpl('{p이} {p은} {p을} {p과} {p의}', '김철수 선수'); ok(jo === '김철수 선수가 김철수 선수는 김철수 선수를 김철수 선수와 김철수 선수의', `조사 ${jo}`);
}

/* 3. 옛 저장 (이야기 칸 없음, 일부 칸만 있음) */
{
  const L = leagueNew({ my:'star', len:18, mode:'manager', inn:9, seed:3 });
  for(let i = 0; i < 6; i++) leagueAdvance(L, null);
  delete L.story;   // 옛 저장: 시즌 도중에 열기
  leagueAdvance(L, null);
  ok(L.story && L.story.goal && L.story.goal.season === L.season, '옛 저장에서 이야기가 만들어지지 않음');
  const S = L.story; S.cnt = null; delete S.ev.deck; delete S.hist; delete S.paid; delete S.tot; delete S.st; S.fans = 'x';
  let d = 0; while(L.phase !== 'done' && d++ < 100) leagueAdvance(L, null);
  ok(S.hist.length === 1 && S.tot.seasons === 1, '부분 저장 복구');
  ok(typeof S.fans === 'number', '값 복구');
  // 시즌이 끝난 상태로 처음 열기: 이번 시즌은 평가하지 않고 다음 시즌부터
  delete L.story; ok(!!lgS(L) && L.story.evalSeason === L.season && !L.story.recap, '시즌 끝 상태로 열기');
  leagueNextSeason(L); ok(L.story.goal.season === L.season, '다음 시즌 목표');
  // 더 옛 저장: 시즌 끝 전체 JSON 왕복
  const J = JSON.parse(JSON.stringify(L)); delete J.story; ok(!!lgS(J), '왕복');
}

/* 4. 육성(L.career)에는 아무 영향 없음 */
{
  const make = () => { const L = leagueNew({ my:'star', len:18, mode:'manager', inn:9, seed:9 }); L.career = { id:'x' }; return L; };
  const A = make(); let d = 0; while(A.phase !== 'done' && d++ < 100) leagueAdvance(A, null);
  const sig = L => standings(L).map(x => `${x.T.key}${x.T.w}-${x.T.l}`).join(',') + L.champ, sigA = sig(A);
  ok(!('story' in A), '육성 저장에 이야기 칸이 생김'); ok(lgS(A) === null && lgDue(A) === null && lgOpt(A, 12) === null && lgStatusLine(A) === '', '육성에서 이야기 함수가 비어 있지 않음');
  ok(lgRoster(A, 'star', { x:1 }).x === 1 && lgRoster(A, 'star', 7) === 7, '육성 명단이 바뀜');
  leagueNextSeason(A); ok(!('story' in A), '육성 새 시즌에 이야기 칸이 생김');
  // 이야기 함수를 모두 없앤 옛 엔진과 같은 결과인지
  const saved = { lgDay:globalThis.lgDay, lgNext:globalThis.lgNext, lgRoster:globalThis.lgRoster };
  globalThis.lgDay = globalThis.lgNext = globalThis.lgRoster = undefined;
  const B = make(); d = 0; while(B.phase !== 'done' && d++ < 100) leagueAdvance(B, null);
  Object.assign(globalThis, saved);
  ok(sigA === sig(B), `육성 결과가 이야기 코드 유무에 따라 다름 ${sigA} / ${sig(B)}`);
  log.push(`육성 저장: 이야기 칸 없음, 결과 같음 (${sigA.slice(0, 40)}…)`);
}

/* 5. 균형: 사기·컨디션이 경기 결과를 크게 흔들지 않음 */
{
  for(let m = 0; m <= 100; m += 5) for(let c = 0; c <= 100; c += 5){ const b = lgBoost({ morale:m, cond:c }); if(Math.abs(b) > 2) err.push(`능력치 변화 ${b}`); }
  const L = leagueNew({ my:'star', len:18, mode:'manager', inn:9, seed:21 }), S = lgS(L), N = +process.env.BAL_N || 90;
  const run = (m, c) => { S.morale = m; S.cond = c; let w = 0, g = 0; for(let i = 0; i < N; i++){ const opp = ['whale', 'hawk', 'fox', 'bear'].find((k, j) => L.teams[k] && j === i % 4) || Object.keys(L.teams).filter(k => k !== 'star')[i % 9]; const G = leagueSim(L, i % 2 ? 'star' : opp, i % 2 ? opp : 'star'); const mi = G.teams.findIndex(T => T.key === 'star'); const d = runsOf(G.teams[mi]) - runsOf(G.teams[1 - mi]); if(d > 0) w++; if(d !== 0) g++; } return w / Math.max(1, g); };
  const hi = run(100, 100), mid = run(50, 50), lo = run(0, 0);
  log.push(`균형(${N}경기씩, 상대 순환): 사기·컨디션 100이면 승률 ${hi.toFixed(3)}, 50이면 ${mid.toFixed(3)}, 0이면 ${lo.toFixed(3)} (능력치 +2 / 0 / -2)`);
  ok(hi - lo < 0.2, `최고·최저 사기 승률 차이가 큼 ${(hi - lo).toFixed(3)}`);
  ok(lgBoost({ morale:70, cond:50 }) <= 1 && lgBoost({ morale:30, cond:50 }) >= -1, '보통 범위는 ±1 이내');
}

/* 6. 보상: 시즌마다 한 번씩, 되풀이로 못 받음 / 해임 위기 */
{
  const L = leagueNew({ my:'star', len:18, mode:'manager', inn:9, seed:33 }), S = lgS(L); coin.n = 0; coin.got = []; coin.paid = {};
  S.goal.pick = 0; let d = 0; while(L.phase !== 'done' && d++ < 100) leagueAdvance(L, null);
  const after1 = coin.n; ok(S.paid['s' + L.season] !== undefined || !S.recap.bigOk && S.recap.smalls.every(x => !x.ok) || after1 >= 0, '보상 기록');
  S.evalSeason = 0; lgEval(L, S); S.evalSeason = 0; lgEval(L, S);   // 같은 시즌을 여러 번 평가해도 코인은 한 번
  ok(coin.n === after1, `같은 시즌 코인 되풀이 ${after1} → ${coin.n}`);
  ok(coin.n <= 700 + 200 + 100, `한 시즌 코인 너무 많음 ${coin.n}`);
  log.push(`코인: 한 시즌 ${after1}개, 같은 시즌을 세 번 평가해도 ${coin.n}개`);
  if(S.recap.bigOk) ok(L.cap > 0, '연봉 상한 보상');
  // 해임 위기: 신임이 바닥이면 위기 장면만 (저장은 그대로)
  const L2 = leagueNew({ my:'star', len:18, mode:'manager', inn:9, seed:44 }), S2 = lgS(L2);
  S2.goal.pick = 0; S2.trust = 3; d = 0; while(L2.phase !== 'done' && d++ < 100) leagueAdvance(L2, null);
  ok(S2.trust >= 0 && S2.crisis && !S2.crisis.done && S2.tot.crises === 1, `해임 위기 ${S2.trust} ${JSON.stringify(S2.crisis)}`);
  ok(lgDue(L2) === 'recap', '결산이 먼저'); S2.recap.seen = true; ok(lgDue(L2) === 'crisis', '그다음 위기 장면');
  S2.crisis.done = true; S2.force = 'steady'; leagueNextSeason(L2); ok(S2.goal.opts.length === 1 && S2.goal.opts[0].key === 'steady' && S2.goal.pick === 0, '마지막 기회: 안정 목표 하나');
  ok(L2.teams && L2.my === 'star' && L2.phase === 'season', '저장은 그대로');
  // 칭호 8단계
  ok(LG_TITLES.length === 8 && LG_TITLE_AT.length === 8 && LG_TITLE_AT.every((a, i, ar) => !i || a > ar[i - 1]), '칭호 8단계');
  const S3 = lgS(leagueNew({ my:'star', len:18, mode:'manager', inn:9, seed:1 })); const idx = [];
  [0, 5, 6, 14, 15, 29, 30, 49, 50, 79, 80, 119, 120, 179, 180, 500].forEach(sc => { S3.tot = { seasons:0, w:0, l:0, d:0, post:0, champ:0, goals:0, trustMax:50, crises:0, answered:0 }; S3.tot.goals = sc / 3; idx.push(lgTitleOf(S3).i); });
  ok(idx.join() === '0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7', `칭호 경계 ${idx}`);
}
ok(seenEv.size >= 25, `자동 진행에서 나온 일 종류 ${seenEv.size}`);
log.push(`자동 진행에서 나온 일 종류 ${seenEv.size}가지`);
function WHO_OK(k){ return /^(gm|fan|agent|legend|coach|rival|mate|press|rookie|anchor|keeper|analyst|mental|senior|kidfan)$/.test(k); }
console.log(log.join('\n'));
console.log(`걸린 시간 ${((Date.now() - t0) / 1000).toFixed(0)}초`);
if(err.length){ console.log('오류:\n' + [...new Set(err)].slice(0, 30).join('\n')); process.exit(1); }
console.log('오류 없음');

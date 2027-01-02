'use strict';
/* ===================== 오늘의 승부 =====================
   날마다 바뀌는 짧은 승부 셋(공격 한 이닝 · 한 타석 · 수비 한 이닝)으로 100점씩 300점을 겨룸. 처음 화면 13번.
   - 같은 날이면 누구에게나 같은 상황·같은 상대·같은 주사위: 날짜로 씨앗을 정하고(tdSeed), 타격 난이도와 상대 수준도 보통으로 고정함.
   - 상황은 today-data.js, 시작 상태는 상황 도전의 sceneBuild를 그대로 씀. G.scene.td = { m:'day'|'free'|'party', d:날짜, k:승부 번호, type, name, … }가 저장에 같이 들어가 이어하기가 됨.
   - 날마다 첫 번째로 끝낸 점수만 기록(m 'day'). 도중에 나가면 그 자리부터 이어 함(bb_today_run): 같은 승부를 처음부터 다시 해서 점수를 고르지 못하게. 기록한 뒤에는 연습(m 'free', 다른 주사위)으로 몇 번이고.
   - 결과 보내기: 글과 링크(?td=날짜-점수-점수-점수&n=이름). 서버 없이 링크에 점수를 실어 보내고, 받은 기기에서 오늘의 순위에 나란히 보임.
   - 저장 'bb_today' = { v:1, days:{ 'YYYYMMDD':[공격, 타석, 수비] }, fr:{ 날짜:[{ n, s }] }, paid:{ 날짜:코인 }, run:{ cur, best, last, total } }
   - 모임 대회(party.js)가 같은 승부를 여러 사람이 돌아가며 함 */
const TD_TYPES = [
  { k:'atk', t:'공격', full:'공격 한 이닝', ico:['icons-play', 0], g:'이번 이닝에 점수를 많이 내기', rule:'10점에서 시작합니다. 1득점에 20점, 안타와 볼넷에 10점, 홈런은 10점을 더 줍니다.' },
  { k:'pa', t:'한 타석', full:'한 타석', ico:['icons-play', 1], g:'이 타석에서 가장 좋은 결과 내기', rule:'홈런 100점, 3루타 80점, 2루타 70점, 안타 50점, 볼넷 35점입니다. 들어온 주자마다 15점, 공 하나를 볼 때마다 2점을 더합니다.' },
  { k:'def', t:'수비', full:'수비 한 이닝', ico:['icons-ui', 15], g:'이번 이닝을 잘 막아 내기', rule:'70점에서 시작합니다. 삼진마다 10점을 더하고, 안타에 10점, 볼넷에 5점, 1실점에 20점을 뺍니다.' },
];
const TD_ORD = ['첫 번째', '두 번째', '세 번째'];
const TD_DOW = ['일', '월', '화', '수', '목', '금', '토'];
const TD_COIN = { done:100, per:0.5, week:500 };   // 셋을 모두 하면 100 + 점수의 절반, 7일 연속마다 500

/* ---------- 날짜와 씨앗 ---------- */
const tdHash = s => { let h = 2166136261; for(const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
// 오늘 날짜 'YYYYMMDD' (이 기기의 시각). 시험에서는 globalThis.BB_TODAY = '2027-01-02'
function tdToday(){
  if(typeof globalThis !== 'undefined' && globalThis.BB_TODAY) return String(globalThis.BB_TODAY).replace(/-/g, '');
  const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}
const tdUTC = d => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8));
const tdDayNo = d => Math.round(tdUTC(d) / 86400000);
const tdAdd = (d, n) => { const x = new Date(tdUTC(d) + n * 86400000); return `${x.getUTCFullYear()}${String(x.getUTCMonth() + 1).padStart(2, '0')}${String(x.getUTCDate()).padStart(2, '0')}`; };
const tdDow = d => new Date(tdUTC(d)).getUTCDay();
const tdDateText = d => `${+d.slice(4, 6)}월 ${+d.slice(6, 8)}일 ${TD_DOW[tdDow(d)]}요일`;
const tdValid = d => /^20\d{6}$/.test(d) && tdAdd(d, 0) === d;
const tdTheme = d => TD_THEME[tdDow(d)];
// 그 주의 번호 (월요일에 바뀜): 상황 세 개를 주마다 돌려 씀
const tdWeek = d => Math.floor((tdDayNo(d) + 3) / 7);

/* ---------- 승부 만들기 ---------- */
// 이야기 속 이름과 조사
const tdFill = (s, h) => s.replace(/\{h(이|은|을)?\}/g, (_, j) => !j ? h : josa(h, j, { '이':'가', '은':'는', '을':'를' }[j]));
// 한 상황을 상황 도전과 같은 모양의 정의로. salt: 같은 상황이라도 상대 팀과 이름을 바꾸는 값
function tdDef(dow, ty, v, salt){
  const T = TD_TYPES[ty], R = TD_THEME[dow][T.k][v], [n, st, inn, outs, b, us, th, slot, tune, easy, x = {}] = R;
  const h = tdHash(`${salt}/${dow}/${ty}/${v}`), hero = TD_HERO[h % TD_HERO.length];
  const opps = TEAMS.filter(t => t.key !== SC_ME), opp = opps[(h >>> 8) % opps.length].key, bat = T.k !== 'def';
  const s = { inn, role: bat ? 'bat' : 'field', outs, b: b.split('').map(Number), sc:[us, th] };
  if(bat) s.slot = slot; else { s.fslot = slot; s.pit = x.pit || 'ace'; }
  if(bat) s.opit = x.opit || 'ace';
  if(x.cnt) s.cnt = x.cnt;
  if(x.ph) s.ph = true;
  return { id:`td-${dow}-${ty}-${v}`, n, st: tdFill(st, hero), g: T.g, home:true, opp, tune, easy, hero, s, x, ty, dow, v };
}
const tdDayDef = (d, k) => tdDef(tdDow(d), k, tdWeek(d) % TD_THEME[tdDow(d)][TD_TYPES[k].k].length, d);
const tdSeed = (d, k) => tdHash(`손잡다-${d}-${k}`) || 1;
// 경기 상태: diff 상대 수준(오늘의 승부는 늘 보통)
function tdBuild(def, diff, seed, td){
  def = { ...def, head:`${td.title}. ${def.n}.` };
  const G = sceneBuild(def, diff, seed);
  // 빠른 주자: 1루에 있는 사람의 발
  const sp = def.x.spd || def.x.fspd; if(sp && G.bases[0] != null) batTeam(G).bat[G.bases[0]].spd = sp;
  const B = batTeam(G).bat[batTeam(G).bi];
  G.scene.td = { ...td, def, type: def.ty, st0:{ ...B.st } };
  return G;
}

/* ---------- 점수 ---------- */
// 지금까지의 점수와 그 까닭. 돌려주는 값 { v:0~100, parts:[['2득점', 40], …] }
function tdScore(G){
  const S = G.scene, d = scDelta(G), ty = S.td.type, parts = [], add = (t, v) => { if(v) parts.push([t, v]); };
  if(ty === 0){
    add('기본 점수', 10); add(`${d.rUs}득점`, d.rUs * 20); add(`안타 ${d.hUs}개`, d.hUs * 10); add(`볼넷 ${d.bbUs}개`, d.bbUs * 10); add(`홈런 ${d.hrUs}개`, d.hrUs * 10);
  } else if(ty === 1){
    const U = G.teams[S.me], B = [...U.bat, ...(U.gone || [])].find(x => x.id === S.hid), s = (B && B.st) || {}, s0 = S.td.st0 || {};
    const got = k => (s[k] || 0) - (s0[k] || 0), on = G.bases.some(i => i != null && U.bat[i] && U.bat[i].id === S.hid);
    if(got('b4') > 0 || got('hr') > 0) add('홈런', 100); else if(got('b3') > 0) add('3루타', 80); else if(got('b2') > 0) add('2루타', 70); else if(got('h') > 0) add('안타', 50);
    else if(d.bbUs > 0) add('볼넷', 35); else if(on) add('출루', 20);   // 실책·야수 선택
    add(`주자 ${d.rUs}명 홈인`, d.rUs * 15);
    add(`공 ${d.nOp}개를 봄`, Math.min(20, d.nOp * 2));
  } else {
    add('기본 점수', 70); add(`삼진 ${d.kUs}개`, d.kUs * 10); add(`안타 ${d.hOp}개`, d.hOp * -10); add(`볼넷 ${d.bbOp}개`, d.bbOp * -5); add(`${d.rOp}실점`, d.rOp * -20);
  }
  return { v: clamp(parts.reduce((a, p) => a + p[1], 0), 0, 100), parts };
}
// 끝났는지: 공격·수비는 그 이닝이 끝날 때, 한 타석은 타석이 끝날 때
function tdOver(G){
  const S = G.scene; if(G.over || G.half > S.half0) return true;
  if(S.td.type !== 1) return false;
  const T = batTeam(G); return T.bi !== S.slot || G.teams[S.me] !== T;
}
const tdStars = v => v >= 90 ? 3 : v >= 60 ? 2 : v >= 30 ? 1 : 0;
const tdStarTxt = v => '★'.repeat(tdStars(v)) + '☆'.repeat(3 - tdStars(v));
const tdSum = s => (s || []).reduce((a, x) => a + (x || 0), 0);
const tdCount = s => (s || []).filter(x => x != null).length;
const tdGrade = t => t >= 250 ? '전설의 하루' : t >= 200 ? '오늘의 주인공' : t >= 150 ? '든든한 하루' : t >= 100 ? '한 걸음 더' : '내일이 기대되는 하루';
const tdPartsText = ps => ps.map(([t, v]) => `${t} ${v < 0 ? `마이너스 ${-v}` : v}점`).join(', ');

// game.js gameNext → scene.js sceneJudge가 부름
function tdJudge(res){
  const g = G, S = g.scene, D = S.td; if(D.res) return res;
  if(!tdOver(g)){ if(D.m === 'day') ls.set('bb_today_run', { d:D.d, k:D.k, G:g, opts:GS.opts }); return res; }
  const sc = tdScore(g); D.res = sc;
  if(!g.over){
    if(res && res.lines) res = { ...res, lines: res.lines.filter(l => !(/^\d+회(초|말), .+의 공격입니다\.$/.test(l.s) || /^\d번 타자 /.test(l.s))) };   // 하지 않을 다음 이닝·다음 타자 소개는 뺌
    if(g.hs && !g.hs.done) halfEnd(g);
    g.over = true; const a = runsOf(g.teams[0]), h = runsOf(g.teams[1]); g.winner = a > h ? 0 : h > a ? 1 : -1;
    fx(g, 'end'); ev(g, { k:'game', e:'end', walkoff:!!g.walkoff, winner:g.winner });
  }
  emit(g, `${D.short} 끝! ${sc.v}점입니다. ${tdPartsText(sc.parts) || '더한 점수가 없습니다'}.`, 'i');
  if(D.m === 'day') tdRecord(g, sc.v).forEach(s => emit(g, s, 'i'));
  else if(D.m === 'party' && typeof ptRecord === 'function') ptRecord(g, sc.v).forEach(s => emit(g, s, 'i'));
  const r = flush(g);
  return res ? { ...res, lines:[...(res.lines || []), ...r.lines], fx:[...(res.fx || []), ...r.fx], events:[...(res.events || []), ...r.events] } : r;
}

/* ---------- 저장 ---------- */
const tdSave0 = () => ({ v:1, days:{}, fr:{}, paid:{}, run:{ cur:0, best:0, last:'', total:0 } });
function tdLoad(){ const v = ls.get('bb_today', null), b = tdSave0(); return v && typeof v === 'object' && v.days ? { ...b, ...v, run:{ ...b.run, ...(v.run || {}) } } : b; }
const tdOf = (sv, d) => sv.days[d] || [null, null, null];
// 이어지는 날: 어제까지 했으면 이어지고, 하루라도 빠지면 0부터
const tdStreak = (sv, d) => sv.run.last === d || sv.run.last === tdAdd(d, -1) ? sv.run.cur : 0;
function tdTrim(o, n){ const ks = Object.keys(o).sort(); while(ks.length > n) delete o[ks.shift()]; }
// 오늘의 승부 하나를 기록. 돌려주는 값: 알릴 글
function tdRecord(g, v){
  const D = g.scene.td, sv = tdLoad(), s = tdOf(sv, D.d).slice(), out = [];
  ls.del('bb_today_run');
  if(s[D.k] != null) return ['이미 기록한 승부라 점수는 그대로입니다.'];
  s[D.k] = v; sv.days[D.d] = s;
  if(tdCount(s) === 3 && !sv.paid[D.d]){
    const R = sv.run, tot = tdSum(s);
    R.cur = R.last === tdAdd(D.d, -1) ? R.cur + 1 : 1; R.last = D.d; R.best = Math.max(R.best, R.cur); R.total++;
    let c = TD_COIN.done + Math.round(tot * TD_COIN.per); const wk = R.cur % 7 === 0; if(wk) c += TD_COIN.week;
    sv.paid[D.d] = c; D.coin = c;
    out.push(`오늘의 승부를 모두 마쳤습니다. 모두 ${tot}점, ${tdGrade(tot)}!${R.cur > 1 ? ` ${R.cur}일 연속입니다.` : ''}`);
    try{ const n = coinAdd(c, '오늘의 승부'); out.push(`코인 ${c}개를 받았습니다.${wk ? ` ${R.cur}일 연속 선물 ${TD_COIN.week}개가 들어 있습니다.` : ''} 가진 코인 ${n}.`); }catch(e){}
  }
  tdTrim(sv.days, 120); tdTrim(sv.paid, 120);
  ls.set('bb_today', sv);
  return out;
}

/* ---------- 결과 보내기와 받기 ---------- */
const tdCleanName = n => String(n || '').replace(/[<>&"'\u0000-\u001f]/g, '').trim().slice(0, 12);
function tdUrl(d, s, name){ return `${location.origin}${location.pathname}?td=${d}-${s.map(x => x || 0).join('-')}${name ? `&n=${encodeURIComponent(name)}` : ''}`; }
function tdShareText(d, s){
  const sv = tdLoad(), st = tdStreak(sv, d);
  return `손잡다 야구, 오늘의 승부\n${tdDateText(d)}, ${tdTheme(d).k}\n${TD_TYPES.map((T, i) => `${T.t} ${s[i] || 0}점`).join(', ')}\n모두 ${tdSum(s)}점${st > 1 ? `, ${st}일 연속` : ''}\n같은 승부에 도전해 보세요.`;
}
async function tdShareOut(text, url, via, title){
  try{ if(navigator.share){ await navigator.share(url ? { title, text, url } : { title, text }); return; } }catch(e){ if(e && e.name === 'AbortError') return; }
  try{ await navigator.clipboard.writeText(url ? `${text}\n${url}` : text); note(['결과를 복사했습니다. 카카오톡이나 문자에 붙여 넣어 보내세요.'], via); }
  catch(e){ note([...text.split('\n'), ...(url ? [url] : [])], via); }
}
function tdShare(via){
  const d = TDS.d || tdToday(), s = tdOf(tdLoad(), d);
  if(tdCount(s) < 3) return stay('셋을 모두 마친 뒤에 보낼 수 있습니다.');
  const send = v => tdShareOut(tdShareText(d, s), tdUrl(d, s, tdCleanName(SET.name)), v, '손잡다 야구 오늘의 승부');
  if(!tdCleanName(SET.name)) return go(() => tdNameScreen(v => { go(tdHomeScreen, v); send(v); }), via);
  send(via);
}
// 받은 글이나 주소에서 점수를 찾음. 없으면 null
function tdParse(t){
  const m = /[?&]td=(\d{8})-(\d{1,3})-(\d{1,3})-(\d{1,3})(?:&n=([^&\s#]+))?/.exec(String(t || '')); if(!m || !tdValid(m[1])) return null;
  const s = [m[2], m[3], m[4]].map(Number); if(s.some(x => x > 100)) return null;
  let n = ''; try{ n = tdCleanName(decodeURIComponent(m[5] || '')); }catch(e){}
  return { d:m[1], s, n: n || '이름 없는 친구' };
}
function tdReceive(x){
  const sv = tdLoad(), today = tdToday();
  if(x.d !== today) return `${tdDateText(x.d)}의 결과입니다. ${x.n}, 모두 ${tdSum(x.s)}점. 오늘의 승부가 아니라 순위에는 넣지 않았습니다.`;
  const mine = tdOf(sv, today); if(x.n === tdCleanName(SET.name) && tdCount(mine) === 3 && mine.every((v, i) => v === x.s[i])) return '내가 보낸 결과입니다.';
  const L = (sv.fr[today] || []).filter(f => f.n !== x.n); L.push({ n:x.n, s:x.s }); sv.fr[today] = L.slice(-20); tdTrim(sv.fr, 7); ls.set('bb_today', sv);
  return `${x.n} 님의 결과를 받았습니다. 모두 ${tdSum(x.s)}점입니다. ${tdCount(mine) === 3 ? `나는 ${tdSum(mine)}점입니다.` : '같은 승부에 도전해 보세요.'}`;
}
// 오늘 겨루는 사람들 (나 포함, 점수 순)
function tdBoard(sv, d){
  const L = (sv.fr[d] || []).map(f => ({ n:f.n, v:tdSum(f.s) })), m = tdOf(sv, d);
  if(tdCount(m)) L.push({ n: tdCleanName(SET.name) || '나', v: tdSum(m), me:true, part: tdCount(m) < 3 });
  L.sort((a, b) => b.v - a.v); L.forEach((x, i) => { x.r = i && L[i - 1].v === x.v ? L[i - 1].r : i + 1; }); return L;
}

/* ---------- 화면 ---------- */
const TDS = { d:null };
function tdSub(){
  const d = tdToday(), sv = tdLoad(), s = tdOf(sv, d), n = tdCount(s), st = tdStreak(sv, d);
  return n === 3 ? `오늘 ${tdSum(s)}점${st > 1 ? `, ${st}일 연속` : ''}. 내일 새 승부가 옵니다.` : n ? `${tdTheme(d).k}, ${n}/3 마침` : `${tdTheme(d).k}. 모두에게 같은 승부 셋${st > 1 ? `, ${st}일 연속 중` : ''}`;
}
function tdRunSaved(d){ const r = ls.get('bb_today_run', null); return r && r.G && r.d === d && r.G.scene && r.G.scene.td && !r.G.over && tdOf(tdLoad(), d)[r.k] == null ? r : null; }
function tdHomeScreen(msg){
  const d = tdToday(), sv = tdLoad(), s = tdOf(sv, d), T = tdTheme(d), n = tdCount(s), nxt = s.findIndex(x => x == null), run = tdRunSaved(d), st = tdStreak(sv, d), B = tdBoard(sv, d);
  TDS.d = d;
  const defs = TD_TYPES.map((_, k) => tdDayDef(d, k)), back = v => go(homeScreen, v), pt = typeof ptLoad === 'function' ? ptLoad() : null;
  const say = [...(typeof msg === 'string' ? [msg] : []), `${tdDateText(d)}, ${T.k}. ${T.d}`, ...TD_TYPES.map((t, k) => `${TD_ORD[k]} 승부, ${t.full}, ${defs[k].n}: ${s[k] != null ? `${s[k]}점` : k === nxt ? '지금 할 차례' : '아직'}.`),
    n === 3 ? `오늘은 모두 ${tdSum(s)}점, ${tdGrade(tdSum(s))}입니다. 내일은 ${tdTheme(tdAdd(d, 1)).k}입니다.` : n ? `지금까지 ${tdSum(s)}점입니다.` : '승부마다 100점, 모두 300점입니다. 오늘은 누구에게나 같은 승부가 나옵니다.',
    `${st ? `${st}일 연속` : '연속 기록 없음'}, 가장 길게 ${sv.run.best}일, 모두 ${sv.run.total}일 했습니다.`];
  if(B.length > 1) say.push(`오늘의 순위: ${B.map(x => `${x.r}위 ${x.n} ${x.v}점${x.part ? '(하는 중)' : ''}`).join(', ')}.`);
  return { kind:'td-home', skTitle:'오늘의 승부', msg: typeof msg === 'string' ? msg : '', q: n === 3 ? '오늘의 승부를 모두 마쳤습니다.' : `${TD_ORD[nxt]} 승부를 ${run ? '이어서 ' : ''}할까요?`, say, back, d, s, defs, nxt, board:null, rank:B, opts:[
    { n:1, key:'go', hide: n === 3, t: `${TD_ORD[Math.max(0, nxt)]} 승부 ${run ? '이어서 하기' : '하기'}`, s: n === 3 ? '' : `${TD_TYPES[nxt].full}, ${defs[nxt].n}`, act: v => run ? tdResume(run, v) : go(() => tdInfoScreen(nxt), v) },
    { n:2, key:'share', hide: n < 3, t:'결과 보내기', s:'카카오톡이나 문자로 점수와 도전 링크를 보냅니다.', act: v => tdShare(v) },
    { n:3, key:'party', t: pt ? '하던 모임 대회 이어 하기' : '모임 대회', s: pt ? ptSub(pt) : '한 기기로 2명에서 8명까지 돌아가며 겨룹니다. 사람마다 화면 방식과 난이도를 따로 정합니다.', act: v => go(ptEntry, v) },
    { n:4, key:'recv', t:'받은 결과 넣기', s:'친구가 보낸 글을 붙여 넣으면 오늘의 순위에 함께 보입니다.', act: v => go(tdRecvScreen, v) },
    { n:5, key:'name', t:`순위에 쓸 이름: ${tdCleanName(SET.name) || '없음'}`, act: v => go(() => tdNameScreen(w => go(tdHomeScreen, w)), v) },
    ...TD_TYPES.map((t, k) => ({ n: 6 + k, key:'r' + k, hide: s[k] == null, t:`${TD_ORD[k]} 승부 연습하기`, s:`${t.full}, ${defs[k].n}. 오늘 기록 ${s[k]}점은 그대로이고 주사위만 새로 굴립니다.`, act: v => go(() => tdInfoScreen(k), v) })),
    { n:9, key:'back', t:'처음 화면으로', act: back },
  ] };
}
function tdNameScreen(next){
  return { q:`순위와 보내는 글에 쓸 이름을 적어 주세요.${SET.name ? ` 지금 이름은 ${SET.name}입니다.` : ''}`, skTitle:'이름', focusCmd:true, back: v => go(tdHomeScreen, v),
    onText: (t, v) => { t = tdCleanName(t); if(!t) return; SET.name = t; saveSet(); next(v || 'key'); },
    opts:[{ n:1, t:'지금 이름 그대로 쓰기', hide: !tdCleanName(SET.name), act: v => next(v) }] };
}
function tdRecvScreen(){
  return { q:'친구가 보낸 글이나 링크를 붙여 넣고 확인을 누르세요.', skTitle:'받은 결과 넣기', focusCmd:true, long:true, back: v => go(tdHomeScreen, v),
    onText: (t, v) => { const x = tdParse(t); if(!x) return stay('점수가 든 링크를 찾지 못했습니다. 글 전체를 그대로 붙여 넣어 주세요.'); const m = tdReceive(x); go(() => tdHomeScreen(m), v || 'key'); },
    opts:[{ n:9, t:'돌아가기', act: v => go(tdHomeScreen, v) }] };
}
// 승부 하나의 안내: 이야기, 시작 상황, 점수 세는 법
function tdInfoScreen(k){
  const d = TDS.d && TDS.d === tdToday() ? TDS.d : (TDS.d = tdToday()), s = tdOf(tdLoad(), d), def = tdDayDef(d, k), T = TD_TYPES[k], sit = scSit(def), done = s[k] != null, back = v => go(tdHomeScreen, v);
  return { kind:'td-info', skTitle:`${TD_ORD[k]} 승부`, q:`${def.n}. ${done ? '연습으로 시작할까요?' : '시작할까요?'}`, back, def, sit, ty:k, done, rec:s[k], opp: teamInfo(def.opp).name,
    note:[def.st, `시작 상황: ${sit.txt}`, `상대는 ${teamInfo(def.opp).name}입니다.`, `목표: ${T.g}. ${T.rule}`, done ? `오늘 기록은 ${s[k]}점입니다. 연습 점수는 기록하지 않습니다.` : '처음 끝낸 점수가 오늘의 기록이 됩니다. 도중에 나가도 그 자리부터 이어 할 수 있습니다.'],
    opts:[
      { n:1, key:'go', t: done ? '연습 시작' : '시작하기', act: v => tdStart(d, k, done, v) },
      { n:9, key:'back', t:'돌아가기', act: back }] };
}
function tdBegin(g, diff, via){
  G = g;
  GS.opts = { scene: G.scene.id, diff }; GS.pend = { def:null, off:null }; GS.auto = null; GS.holder = -1; GS.sel = null; UI.logG = null;
  gameNext(via, flush(G));
}
function tdStart(d, k, free, via){
  const T = TD_TYPES[k], td = { m: free ? 'free' : 'day', d, k, title:`오늘의 승부, ${T.full}`, short: free ? '연습' : `${TD_ORD[k]} 승부` };
  tdBegin(tdBuild(tdDayDef(d, k), 1, free ? (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 : tdSeed(d, k), td), 1, via);
}
function tdResume(run, via){ ls.set('bb_game', { G:run.G, opts:run.opts, holder:-1 }); resumeGame(via); }
// 끝 화면 (game.js endScreen → scene.js sceneEnd가 부름)
function tdEnd(){
  const D = G.scene.td; if(D.m === 'party' && typeof ptEnd === 'function') return ptEnd();
  const r = D.res || { v:0, parts:[] }, free = D.m === 'free', s = tdOf(tdLoad(), D.d), n = tdCount(s), nxt = s.findIndex(x => x == null), all = !free && n === 3, same = D.d === tdToday();
  return { kind:'td-end', board:true, q:`${D.short}: ${r.v}점. ${tdPartsText(r.parts)}.${all ? ` 오늘은 모두 ${tdSum(s)}점, ${tdGrade(tdSum(s))}입니다.` : ''} 무엇을 할까요?`, td:D, res:r, all, tot:tdSum(s), head: free ? '연습 점수' : `${TD_ORD[D.k]} 승부`, opts:[
    { n:1, key:'next', hide: free || all || !same, t: nxt >= 0 ? `${TD_ORD[nxt]} 승부로` : '', act: v => { G = null; go(() => tdInfoScreen(nxt), v); } },
    { n:1, key:'share', hide: !all, t:'결과 보내기', s:'카카오톡이나 문자로 점수와 도전 링크를 보냅니다.', act: v => { const d = D.d; G = null; TDS.d = d; go(tdHomeScreen, v); tdShare(v); } },
    { n:1, key:'again', hide: !free, t:'한 번 더 연습', act: v => { const x = D; G = null; tdStart(x.d, x.k, true, v); } },
    { n:2, key:'home', t:'오늘의 승부 화면으로', act: v => { G = null; go(tdHomeScreen, v); } },
    { n:3, t:'명장면 다시 보기', hide: typeof hlHas !== 'function' || !hlHas(), s:'홈런 같은 큰 장면을 다시 봅니다.', act: v => hlStart(v) },
    { n:4, t:'경기 기록 전체', act: v => go(() => logScreen(), v) },
    { n:9, key:'main', t:'처음 화면으로', act: v => { G = null; go(homeScreen, v); } },
  ] };
}
// 받은 링크로 열었을 때 (app.js): 점수를 담고 오늘의 승부 화면을 엶
function tdOpenLink(x, via){
  const m = tdReceive(x);
  try{ history.replaceState(null, '', location.pathname); }catch(e){}
  go(() => tdHomeScreen(m), via, VIEW.gfx ? [] : undefined);
}

/* ---------- 화면 보며 하기 ---------- */
const tdPic = (ico, cls) => typeof sheetPic === 'function' && PIC_SHEET[ico[0]] ? sheetPic(ico[0], ico[1], cls) : '';
const tdBtn = (o, ico, label, cls = '') => o ? `<button type="button" class="hb-b ${cls}" data-sk="opt" data-n="${o.n}">${tdPic(ico, 'gico')}<b>${esc(label || o.t)}</b></button>` : '';
function tdHomeSkin(S){
  const sv = tdLoad(), T = tdTheme(S.d), opt = k => (S.opts || []).find(o => o.key === k && !o.hide), n = tdCount(S.s), tot = tdSum(S.s), st = tdStreak(sv, S.d);
  const cards = TD_TYPES.map((t, k) => { const v = S.s[k], now = k === S.nxt, o = v != null ? opt('r' + k) : now ? opt('go') : null, tag = o ? 'button' : 'div';
    return `<${tag} ${o ? `type="button" data-sk="opt" data-n="${o.n}"` : ''} class="tdy-c${v != null ? ' done' : now ? ' now' : ' wait'}">${tdPic(t.ico, 'tdy-ic')}<small>${esc(t.t)}</small><b>${esc(S.defs[k].n)}</b>${v != null ? `<strong>${v}<i>점</i></strong><span class="tdy-st" aria-hidden="true">${tdStarTxt(v)}</span>` : `<em>${now ? '지금 차례' : '다음에'}</em>`}</${tag}>`; }).join('');
  // 이번 주 (월요일부터)
  const mon = tdAdd(S.d, -((tdDow(S.d) + 6) % 7));
  const wk = [0, 1, 2, 3, 4, 5, 6].map(i => { const d = tdAdd(mon, i), s = sv.days[d], c = tdCount(s), on = c === 3;
    return `<span class="tdy-d${on ? ' on' : ''}${d === S.d ? ' today' : ''}"><small>${TD_DOW[tdDow(d)]}</small><b>${c ? tdSum(s) : d > S.d ? '' : '·'}</b></span>`; }).join('');
  const rk = S.rank.length > 1 ? `<ol class="tdy-rk">${tdTop(S.rank).map(x => `<li class="${x.me ? 'me' : ''}"><i>${x.r}</i><b>${esc(x.n)}</b><em>${x.v}점</em></li>`).join('')}</ol>` : '';
  const g = opt('go');
  return `<div class="tdy">${S.msg ? `<div class="toast">${esc(S.msg)}</div>` : ''}
    <div class="tdy-hd d${tdDow(S.d)}">${tdPic(T.ico, 'tdy-hp')}<span><small>${esc(tdDateText(S.d))}</small><b>${esc(T.k)}</b>${n ? '' : `<em>${esc(T.d)}</em>`}</span>${n ? `<strong>${tot}<i>/300</i></strong>` : ''}</div>
    <div class="tdy-cs">${cards}</div>
    ${g ? `<button type="button" class="crplay tdy-go" data-sk="opt" data-n="${g.n}"><span class="pp">▶</span><span><b>${esc(g.t.replace(/ 하기$/, ' 시작'))}</b></span></button>` : `<p class="tdy-gr"><b>${esc(tdGrade(tot))}</b><small>내일은 ${esc(tdTheme(tdAdd(S.d, 1)).k)}입니다</small></p>`}
    ${rk}
    <div class="tdy-wk" role="group" aria-label="이번 주 점수"><span class="tdy-sk"><b>${st}</b><small>일 연속</small></span>${wk}</div>
    <div class="hb c${opt('share') ? 4 : 3} act">${tdBtn(opt('share'), ['icons-life', 12], '결과 보내기', 'pri')}${tdBtn(opt('party'), ['icons-ui', 2], ptLoad() ? '대회 잇기' : '모임 대회')}${tdBtn(opt('recv'), ['icons-saga', 4], '받은 결과')}${tdBtn(opt('name'), ['icons-saga', 5], tdCleanName(SET.name) || '내 이름')}</div></div>`;
}
// 순위는 석 줄까지: 위에서부터, 내가 그 아래면 마지막 줄에 나
function tdTop(L, n = 3){ const a = L.slice(0, n), me = L.find(x => x.me); if(me && !a.includes(me)) a[n - 1] = me; return a; }
function tdSitHTML(sit){
  return `<div class="sc-board" role="group" aria-label="${esc('시작 상황. ' + sit.txt)}"><div class="sc-bl"><b class="sc-in">${sit.inn}회 ${sit.top ? '초' : '말'}</b>${scOutDots(sit.outs)}<small>${sit.outs}아웃</small></div>${scDia(sit)}
      <div class="sc-sc"><span><small>우리</small><b>${sit.us}</b></span><span><small>상대</small><b>${sit.th}</b></span><em>${sit.bat ? '공격' : '수비'}</em></div></div>`;
}
const TD_RULE = [[['시작', '10'], ['1득점', '+20'], ['안타·볼넷', '+10'], ['홈런', '+10']], [['홈런', '100'], ['2루타', '70'], ['안타', '50'], ['볼넷', '35'], ['홈인', '+15'], ['공 하나', '+2']], [['시작', '70'], ['삼진', '+10'], ['안타', '-10'], ['볼넷', '-5'], ['실점', '-20']]];
const tdRuleHTML = ty => `<div class="tdy-ru">${TD_RULE[ty].map(([a, b]) => `<span${/^-/.test(b) ? ' class="mi"' : ''}><small>${esc(a)}</small><b>${esc(b.replace('-', '−'))}</b></span>`).join('')}</div>`;
function tdInfoSkin(S){
  const opt = k => (S.opts || []).find(o => o.key === k && !o.hide), g = opt('go'), T = TD_TYPES[S.ty];
  return `<div class="tdy tdy-in"><div class="tdy-hh">${tdPic(T.ico, 'tdy-hp')}<span><small>${esc(T.full)}</small><b>${esc(S.def.n)}</b></span></div>
    <p class="tdy-sy">${esc(S.def.st)}</p>${tdSitHTML(S.sit)}<p class="tdy-op">상대 <b>${esc(S.opp)}</b></p>${tdRuleHTML(S.ty)}
    <button type="button" class="crplay tdy-go" data-sk="opt" data-n="${g.n}"><span class="pp">▶</span><span><b>${esc(g.t)}</b></span></button>
    <p class="tdy-nt">${S.done ? `오늘 기록은 ${S.rec}점. 연습은 기록하지 않습니다.` : '처음 끝낸 점수가 오늘의 기록이 됩니다.'}</p></div>`;
}
// 경기 끝 그림 위 (skin-hub.js finalCardHTML이 부름): 점수가 뒤진 채 끝나도 '패배'로 보이지 않게 별로
function tdFinHTML(){
  const D = G.scene.td, r = D.res; if(!r) return '';
  return `<div class="fin tdy-fin" role="status"><span class="fin-h">${esc(D.short)} 끝</span><strong aria-hidden="true">${tdStarTxt(r.v)}</strong><b>${r.v}점</b></div>`;
}
// 경기 끝 아래쪽 (skin-hub.js endDeckHTML이 부름)
function tdDeckHTML(S){
  const r = S.res, w = (S.opts || []).filter(o => !o.hide && o.key !== 'status');
  const ico = o => o.key === 'share' ? ['icons-life', 12] : o.key === 'home' ? ['icons-life', 11] : o.key === 'again' ? ['icons-op', 14] : o.key === 'board' ? ['icons-ui', 2] : o.key === 'main' || o.key === 'quit' ? ['icons-ui', 0] : /명장면/.test(o.t) ? ['awards', 7] : /기록/.test(o.t) ? ['icons-op', 11] : ['icons-play', 11];
  const short = o => o.t.replace('오늘의 승부 화면으로', '승부 화면').replace('명장면 다시 보기', '명장면').replace('경기 기록 전체', '경기 기록').replace('처음 화면으로', '처음 화면').replace('한 번 더 연습', '한 번 더');
  return `<div class="tdy-rs"><div class="tdy-rh"><span><small>${esc(S.head)}</small><b>${esc(S.td.def.n)}</b></span><strong>${r.v}<i>점</i></strong><span class="tdy-st" aria-hidden="true">${tdStarTxt(r.v)}</span></div>
    <div class="tdy-ru">${r.parts.map(([t, v]) => `<span${v < 0 ? ' class="mi"' : ''}><small>${esc(t)}</small><b>${v < 0 ? '−' + -v : v}</b></span>`).join('') || '<span><small>더한 점수</small><b>0</b></span>'}</div>
    ${S.line ? `<p class="tdy-al">${S.line}</p>` : S.all ? `<p class="tdy-al"><b>오늘 ${S.tot}점</b> ${esc(tdGrade(S.tot))}</p>` : ''}</div>
    <div class="hb c2 end tdy-eb">${w.map((o, i) => `<button type="button" class="hb-b${i === 0 ? ' pri' : ''}" data-sk="opt" data-n="${o.n}">${tdPic(ico(o), 'gico')}<b>${esc(short(o))}</b></button>`).join('')}</div>`;
}
if(typeof CAREER_SK !== 'undefined') Object.assign(CAREER_SK, { 'td-home':tdHomeSkin, 'td-info':tdInfoSkin });
if(typeof TXT_PIC !== 'undefined') TXT_PIC.unshift([/^오늘의 승부/, 'icons-life', 11], [/^모임 대회|^하던 모임 대회/, 'icons-ui', 2]);

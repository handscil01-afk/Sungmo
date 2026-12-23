'use strict';
/* ===================== 내 구단: 임무와 구단 업적 =====================
   저장: CLUB.quest = { last:본 가장 늦은 날짜(숫자), day:오늘 날짜, d:[오늘 임무], bonus:덤 보상 받음, wk:이번 주 월요일 날짜, w:[이번 주 임무],
     ach:{ 받은 업적 }, seen:{ 알린 업적 }, cnt:{ 평생 셈 }, pk:{ ten, one: 받을 팩 }, init }
   - 오늘 임무 4개(날짜가 바뀌면 새로), 이번 주 임무 3개(월요일부터), 업적은 평생 한 번
   - 기기 날짜를 뒤로 돌려도 본 가장 늦은 날짜(last)보다 앞으로 가지 않음. 임무는 날짜로 정한 씨앗에서 뽑으므로 다시 열어도 같음
   - 셈: CLUB_HOOK.after(경기 한 번, 우리 팀 기록) · CLUB_HOOK.act(pack·upgrade·sell·market·mini).
     카드 수·승수·강화처럼 지금 상태에서 알 수 있는 업적은 상태로 셈해서, 이미 하던 구단도 처음 열 때 바로 채워짐 */

/* ---------- 날짜 (기기 날짜를 뒤로 돌려 다시 받는 것을 막음) ---------- */
const qNowDate = () => typeof __qNow !== 'undefined' ? new Date(__qNow) : new Date();
const qYmd = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
const qDate = n => new Date(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100, 12);
function qMonday(n){ const d = qDate(n), k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return qYmd(d); }
const qRng = seed => twRng(seed);

/* ---------- 임무 목록 ---------- */
// e: 셈 이름 · ch: 목표 수 후보(날마다 하나) · c: 코인 · pk: 받는 팩 · max: 가장 큰 값으로 셈(연승)
const QD = [
  { id:'g',    e:'g',    ch:[1, 2, 3],  c:120, t:n => `내 구단 경기 ${n}번 하기` },
  { id:'w',    e:'w',    ch:[1, 2],     c:150, t:n => `내 구단 경기 ${n}번 이기기` },
  { id:'h',    e:'h',    ch:[5, 8, 12], c:130, t:n => `안타 ${n}개 치기 (여러 경기 합쳐서)` },
  { id:'hr',   e:'hr',   ch:[1, 2],     c:150, t:n => `홈런 ${n}개 치기 (여러 경기 합쳐서)` },
  { id:'k',    e:'k',    ch:[4, 7, 10], c:130, t:n => `삼진 ${n}개 잡기 (여러 경기 합쳐서)` },
  { id:'r',    e:'r',    ch:[4, 7, 10], c:130, t:n => `점수 ${n}점 내기 (여러 경기 합쳐서)` },
  { id:'big',  e:'big',  ch:[1],        c:200, t:n => '3점 이상 차이로 이기기', hard:1 },
  { id:'low',  e:'low',  ch:[1],        c:180, t:n => '3점 이하만 내주고 이기기', hard:1 },
  { id:'hrw',  e:'hrw',  ch:[1],        c:180, t:n => '홈런을 치고 이기기', hard:1 },
  { id:'shut', e:'shut', ch:[1],        c:250, t:n => '점수를 내주지 않고 이기기', hard:1 },
  { id:'bigr', e:'bigr', ch:[1],        c:170, t:n => '한 경기에서 5점 이상 내기', hard:1 },
  { id:'h7',   e:'h7',   ch:[1],        c:170, t:n => '한 경기에서 안타 7개 이상 치기', hard:1 },
  { id:'k5g',  e:'k5g',  ch:[1],        c:170, t:n => '한 경기에서 삼진 5개 이상 잡기', hard:1 },
  { id:'tg',   e:'tg',   ch:[1, 2],     c:150, t:n => `도전의 탑에 ${n}번 도전하기`, tw:1 },
  { id:'tw',   e:'tw',   ch:[1],        c:220, t:n => '도전의 탑에서 한 층 이기기', tw:1, hard:1 },
  { id:'pk',   e:'pk',   ch:[1],        c:100, t:n => '카드팩 열기 (받을 팩도 됩니다)' },
  { id:'up',   e:'up',   ch:[1],        c:120, t:n => '카드 강화하기' },
  { id:'mini', e:'mini', ch:[1, 2, 3],  c:100, t:n => `미니게임 ${n}번 하기` },
];
const QW = [
  { id:'g',    e:'g',    ch:[8, 12],    c:600, t:n => `내 구단 경기 ${n}번 하기` },
  { id:'w',    e:'w',    ch:[4, 6],     c:800, t:n => `내 구단 경기 ${n}번 이기기` },
  { id:'hr',   e:'hr',   ch:[5, 8],     c:700, t:n => `홈런 ${n}개 치기` },
  { id:'k',    e:'k',    ch:[25, 35],   c:700, t:n => `삼진 ${n}개 잡기` },
  { id:'h',    e:'h',    ch:[30, 45],   c:700, t:n => `안타 ${n}개 치기` },
  { id:'tw',   e:'tw',   ch:[2, 3],     c:900, t:n => `도전의 탑에서 ${n}번 이기기`, tw:1 },
  { id:'streak', e:'streak', max:1, ch:[3], c:900, pk:'ten', t:n => '3연승 하기' },
  { id:'shut', e:'shut', ch:[1],        c:800, t:n => '점수를 내주지 않고 이기기', hard:1 },
  { id:'pk',   e:'pk',   ch:[3, 5],     c:600, t:n => `카드팩 ${n}번 열기` },
  { id:'up',   e:'up',   ch:[2, 3],     c:600, t:n => `카드 강화 ${n}번 하기` },
  { id:'mini', e:'mini', ch:[8, 12],    c:600, t:n => `미니게임 ${n}번 하기` },
  { id:'big',  e:'big',  ch:[2],        c:900, t:n => '3점 이상 차이로 2번 이기기', hard:1 },
];
const Q_BONUS = { c:300, pk:'one' };   // 오늘 임무를 모두 하면 덤

/* ---------- 업적 ---------- */
// v: 지금 값 · g: 목표 · c: 코인 · pk: 팩. 값은 가능하면 구단 상태로 셈 (이미 하던 구단도 바로 채워짐)
const qHave = f => CLUB ? Object.keys(CLUB.cards).filter(id => CARD[id] && f(CARD[id], CLUB.cards[id])).length : 0;
const qCnt = k => { const q = questState(); return q ? q.cnt[k] || 0 : 0; };
const qStars = () => typeof towerStars === 'function' && CLUB ? towerStars() : 0;
const qBest = () => CLUB && CLUB.tower ? CLUB.tower.best || 0 : 0;
const QA = [
  ['win1', '첫 승리', '내 구단 경기에서 1승', () => CLUB.w, 1, 150], ['win5', '5승', '내 구단 경기에서 5승', () => CLUB.w, 5, 300],
  ['win10', '10승', '내 구단 경기에서 10승', () => CLUB.w, 10, 500], ['win25', '25승', '내 구단 경기에서 25승', () => CLUB.w, 25, 800, 'ten'],
  ['win50', '50승', '내 구단 경기에서 50승', () => CLUB.w, 50, 1500], ['win100', '100승', '내 구단 경기에서 100승', () => CLUB.w, 100, 3000, 'ten'],
  ['gm20', '경기 20번', '내 구단 경기를 20번 하기', () => CLUB.games, 20, 300], ['gm100', '경기 100번', '내 구단 경기를 100번 하기', () => CLUB.games, 100, 1200],
  ['card15', '카드 15장', '카드를 15장 모으기', () => Object.keys(CLUB.cards).length, 15, 200], ['card30', '카드 30장', '카드를 30장 모으기', () => Object.keys(CLUB.cards).length, 30, 400],
  ['card60', '카드 60장', '카드를 60장 모으기', () => Object.keys(CLUB.cards).length, 60, 900], ['card100', '카드 100장', '카드를 100장 모으기', () => Object.keys(CLUB.cards).length, 100, 2000, 'ten'],
  ['a5', 'A등급 5장', 'A등급 이상 카드를 5장 가지기', () => qHave(c => ['A', 'S', 'SS'].includes(c.letter)), 5, 400], ['a15', 'A등급 15장', 'A등급 이상 카드를 15장 가지기', () => qHave(c => ['A', 'S', 'SS'].includes(c.letter)), 15, 1200],
  ['s3', 'S등급 3장', 'S등급 이상 카드를 3장 가지기', () => qHave(c => ['S', 'SS'].includes(c.letter)), 3, 600], ['s10', 'S등급 10장', 'S등급 이상 카드를 10장 가지기', () => qHave(c => ['S', 'SS'].includes(c.letter)), 10, 2000, 'ten'],
  ['ss1', 'SS등급 1장', 'SS등급 카드를 1장 가지기', () => qHave(c => c.letter === 'SS'), 1, 800], ['ss3', 'SS등급 3장', 'SS등급 카드를 3장 가지기', () => qHave(c => c.letter === 'SS'), 3, 2500, 'ten'],
  ['up1', '첫 강화', '카드를 한 번 강화하기', () => qHave((c, o) => (o.lv || 0) >= 1), 1, 150], ['up5', '5단계 카드', '카드 하나를 5단계까지 강화하기', () => qHave((c, o) => (o.lv || 0) >= UP_MAX), 1, 700],
  ['up5b', '5단계 카드 3장', '5단계 카드를 3장 만들기', () => qHave((c, o) => (o.lv || 0) >= UP_MAX), 3, 2000, 'ten'],
  ['hr10', '홈런 10개', '내 구단 경기에서 홈런 10개', () => qCnt('hr'), 10, 300], ['hr50', '홈런 50개', '내 구단 경기에서 홈런 50개', () => qCnt('hr'), 50, 1000], ['hr150', '홈런 150개', '내 구단 경기에서 홈런 150개', () => qCnt('hr'), 150, 2500, 'ten'],
  ['k20', '삼진 20개', '내 구단 경기에서 삼진 20개 잡기', () => qCnt('k'), 20, 300], ['k100', '삼진 100개', '내 구단 경기에서 삼진 100개 잡기', () => qCnt('k'), 100, 1000], ['k300', '삼진 300개', '내 구단 경기에서 삼진 300개 잡기', () => qCnt('k'), 300, 2500, 'ten'],
  ['sh1', '완봉승', '점수를 내주지 않고 이기기', () => qCnt('shut'), 1, 400], ['sh5', '완봉승 5번', '점수를 내주지 않고 5번 이기기', () => qCnt('shut'), 5, 1500],
  ['st3', '3연승', '내 구단 경기 3연승', () => qCnt('best'), 3, 400], ['st5', '5연승', '내 구단 경기 5연승', () => qCnt('best'), 5, 900], ['st10', '10연승', '내 구단 경기 10연승', () => qCnt('best'), 10, 3000, 'ten'],
  ['tw5', '탑 5층', '도전의 탑 5층을 이기기', qBest, 5, 400], ['tw10', '탑 10층', '도전의 탑 10층을 이기기', qBest, 10, 800], ['tw20', '탑 20층', '도전의 탑 20층을 이기기', qBest, 20, 2000, 'ten'], ['tw30', '탑 꼭대기', '도전의 탑 30층을 이기기', qBest, 30, 5000, 'ten'],
  ['ts30', '탑의 별 30개', '도전의 탑에서 별 30개 모으기', qStars, 30, 1000], ['ts60', '탑의 별 60개', '도전의 탑에서 별 60개 모으기', qStars, 60, 2500], ['ts90', '탑의 별 90개', '도전의 탑에서 별 90개 모두 모으기', qStars, 90, 6000, 'ten'],
  ['mk1', '이적시장 첫 영입', '이적시장에서 선수 데려오기', () => qCnt('mkt'), 1, 300], ['mk5', '이적시장 5명', '이적시장에서 선수 5명 데려오기', () => qCnt('mkt'), 5, 1000],
  ['pk5', '카드팩 5번', '카드팩을 5번 열기', () => qCnt('pk'), 5, 300], ['pk20', '카드팩 20번', '카드팩을 20번 열기', () => qCnt('pk'), 20, 800], ['pk50', '카드팩 50번', '카드팩을 50번 열기', () => qCnt('pk'), 50, 2000, 'ten'],
  ['sl1', '카드 정리', '카드를 팔아 코인으로 바꾸기', () => qCnt('sell'), 1, 150], ['sl10', '카드 정리 10장', '카드를 10장 팔기', () => qCnt('sell'), 10, 600],
  ['mg10', '미니게임 10번', '미니게임을 10번 하기', () => qCnt('mini'), 10, 400], ['mg50', '미니게임 50번', '미니게임을 50번 하기', () => qCnt('mini'), 50, 1200],
].map(([id, t, d, v, g, c, pk]) => ({ id, t, d, v, g, c, pk: pk || null }));

/* ---------- 저장 ---------- */
function questState(){
  const C = CLUB; if(!C) return null;
  const q = C.quest || (C.quest = {});
  if(!q.cnt) q.cnt = {}; if(!q.ach) q.ach = {}; if(!q.seen) q.seen = {}; if(!q.pk) q.pk = { ten:0, one:0 };
  if(typeof q.pk.one !== 'number') q.pk.one = 0; if(typeof q.pk.ten !== 'number') q.pk.ten = 0;
  if(!q.init){   // 처음 여는 구단: 로그에 남은 팩·이적시장 기록으로 평생 셈을 조금 채움 (없는 것은 지금부터 셈)
    q.init = 1; const lg = C.log || [];
    q.cnt.pk = lg.filter(x => /팩을 열어/.test(x)).length; q.cnt.mkt = lg.filter(x => /이적시장에서 .* 데려왔습니다/.test(x)).length;
    QA.forEach(a => { try{ if(a.v() >= a.g) q.seen[a.id] = 1; }catch(e){} });   // 이미 채운 업적은 '방금 달성' 안내를 하지 않음
  }
  qRoll(q);
  return q;
}
// 날짜가 바뀌었으면 오늘·이번 주 임무를 새로 뽑음
function qRoll(q){
  const now = qYmd(qNowDate()), today = Math.max(now, q.last || 0);
  q.last = today;
  if(q.day !== today || !q.d){ q.day = today; q.bonus = false; q.d = qPick(QD, 4, today * 7 + 3, 'd'); }
  const mon = qMonday(today);
  if(q.wk !== mon || !q.w){ q.wk = mon; q.w = qPick(QW, 3, mon * 11 + 5, 'w'); }
}
// 씨앗으로 뽑기: 첫째는 경기하기·이기기, 어려운 한 경기짜리는 둘까지, 탑 임무는 하나까지
function qPick(pool, n, seed, kind){
  const r = qRng(seed), a = pool.slice();
  for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  const out = [], first = a.find(x => x.id === 'g' || x.id === 'w'); out.push(first); let hard = first.hard ? 1 : 0, tw = 0;
  for(const x of a){
    if(out.length >= n) break;
    if(out.includes(x) || (x.hard && hard >= (kind === 'd' ? 2 : 2)) || (x.tw && tw >= 1)) continue;
    if(x.id === 'g' || x.id === 'w') continue;   // 경기하기와 이기기는 둘 중 하나만
    out.push(x); if(x.hard) hard++; if(x.tw) tw++;
  }
  return out.map(x => ({ id:x.id, e:x.e, g: x.ch[Math.floor(r() * x.ch.length)], n:0, c:x.c, pk:x.pk || null, max:!!x.max, got:false }));
}
const qDef = (kind, id) => (kind === 'd' ? QD : QW).find(x => x.id === id);
const qsText = (kind, it) => qDef(kind, it.id).t(it.g);
const qDone = it => it.n >= it.g;
const qDailyDone = q => q.d.every(qDone);
function qAch(q){ return QA.map(a => { let v = 0; try{ v = a.v(); }catch(e){} return { ...a, now: Math.min(v, a.g), done: v >= a.g, got: !!q.ach[a.id] }; }); }
// 세는 일 하나: 오늘·이번 주 임무에 더함
function qAdd(e, n){
  const q = questState(); if(!q || !(n > 0)) return [];
  const hit = [];
  [['d', q.d], ['w', q.w]].forEach(([kind, list]) => list.forEach(it => { if(it.e !== e) return; const was = qDone(it); it.n = it.max ? Math.max(it.n, n) : it.n + n; if(!was && qDone(it)) hit.push(qsText(kind, it)); }));
  return hit;
}

/* ---------- 경기와 활동 세기 ---------- */
function qGameFacts(res, G, me){
  const U = G.teams[me], O = G.teams[1 - me], head = (G.club && G.club.head) || 0, us = runsOf(U), them = runsOf(O), allowed = them - head, win = res === 'W';
  const all = [...U.bat, ...(U.gone || [])], hr = all.reduce((s, b) => s + (b.st.hr || 0), 0), k = U.pit.reduce((s, p) => s + (p.st.k || 0), 0);
  return { win, us, allowed, hr, k, hits:U.H, tower: !!(G.club && G.club.tower), twin: !!(G.club && G.club.tr && G.club.tr.win) };
}
CLUB_HOOK.after.push((res, ctx) => {
  const G = ctx && ctx.G; if(!CLUB || !G || ctx.online) return [];
  const q = questState(); if(!q) return [];
  try{
    const f = qGameFacts(res, G, ctx.side), before = q.d.concat(q.w).filter(qDone).length, hit = [], dayWas = qDailyDone(q);
    const add = (e, n) => hit.push(...qAdd(e, n));
    add('g', 1); if(f.win) add('w', 1); add('h', f.hits); add('hr', f.hr); add('k', f.k); add('r', f.us);
    if(f.win && f.us - f.allowed >= 3) add('big', 1); if(f.win && f.allowed <= 3) add('low', 1); if(f.win && f.hr >= 1) add('hrw', 1); if(f.win && f.allowed === 0) add('shut', 1);
    if(f.us >= 5) add('bigr', 1); if(f.hits >= 7) add('h7', 1); if(f.k >= 5) add('k5g', 1);
    if(f.tower) add('tg', 1); if(f.tower && f.twin) add('tw', 1);
    // 평생 셈
    const c = q.cnt; c.hr = (c.hr || 0) + f.hr; c.k = (c.k || 0) + f.k; if(f.win && f.allowed === 0) c.shut = (c.shut || 0) + 1;
    c.streak = f.win ? (c.streak || 0) + 1 : 0; c.best = Math.max(c.best || 0, c.streak); add('streak', c.streak);
    // 업적: 새로 채운 것
    const ach = qAch(q).filter(a => a.done && !q.seen[a.id]); ach.forEach(a => { q.seen[a.id] = 1; });
    const names = [...hit.map(t => `'${t}'`), ...ach.map(a => `업적 '${a.t}'`)];
    const bonus = !dayWas && qDailyDone(q);
    clubSave();
    const out = [];
    if(names.length) out.push(`임무 달성 ${names.length}개: ${names[0]}${names.length > 1 ? ' 외' : ''}. 보상은 임무 화면에서 받습니다.`);
    if(bonus) out.push('오늘 임무를 모두 마쳤습니다. 덤 보상도 있습니다.');
    return out.slice(0, 2);
  }catch(e){ console.warn('임무 세기 실패', e); return []; }
});
CLUB_HOOK.act.push((ev, d) => {
  if(!CLUB) return;
  const q = questState(); if(!q) return;
  const c = q.cnt, map = { pack:['pk', 'pk'], upgrade:['up', 'up'], sell:['sell', 'sell'], market:['mkt', 'mkt'], mini:['mini', 'mini'] }, m = map[ev];
  if(!m) return;
  c[m[0]] = (c[m[0]] || 0) + 1; qAdd(m[1], 1);
  clubSave();
});

/* ---------- 보상 받기 ---------- */
function qGrant(q, c, pk){ if(c) coinAdd(c, '임무 보상'); if(pk) q.pk[pk] = (q.pk[pk] || 0) + 1; }
const qRw = (c, pk) => [c ? `${c}코인` : '', pk ? `${pk === 'ten' ? '묶음' : '기본'} 팩 1개` : ''].filter(Boolean).join('과 ');
// 받을 수 있는 것 목록: [{ kind:'d'|'w'|'a'|'b', i, c, pk, t }]
function qClaimable(){
  const q = questState(), out = [];
  q.d.forEach((it, i) => { if(qDone(it) && !it.got) out.push({ kind:'d', i, c:it.c, pk:it.pk, t:qsText('d', it) }); });
  if(qDailyDone(q) && !q.bonus) out.push({ kind:'b', i:0, c:Q_BONUS.c, pk:Q_BONUS.pk, t:'오늘 임무 모두 마침' });
  q.w.forEach((it, i) => { if(qDone(it) && !it.got) out.push({ kind:'w', i, c:it.c, pk:it.pk, t:qsText('w', it) }); });
  qAch(q).forEach(a => { if(a.done && !a.got) out.push({ kind:'a', id:a.id, c:a.c, pk:a.pk, t:a.t }); });
  return out;
}
function qClaim(x){
  const q = questState();
  if(x.kind === 'd'){ if(q.d[x.i].got) return 0; q.d[x.i].got = true; }
  else if(x.kind === 'w'){ if(q.w[x.i].got) return 0; q.w[x.i].got = true; }
  else if(x.kind === 'b'){ if(q.bonus) return 0; q.bonus = true; }
  else { if(q.ach[x.id]) return 0; q.ach[x.id] = 1; }
  qGrant(q, x.c, x.pk); return 1;
}
function qClaimAll(){
  const l = qClaimable(); let c = 0; const pk = { ten:0, one:0 };
  l.forEach(x => { if(qClaim(x)){ c += x.c || 0; if(x.pk) pk[x.pk]++; } });
  clubSave();
  return { n:l.length, c, pk };
}
const questDot = () => { try{ return !!CLUB && (qClaimable().length > 0 || (questState().pk.ten + questState().pk.one) > 0); }catch(e){ return false; } };
function questSub(){
  if(!CLUB) return '';
  const q = questState(), n = qClaimable().length, pk = q.pk.ten + q.pk.one;
  return `오늘 ${q.d.filter(qDone).length}/${q.d.length}, 이번 주 ${q.w.filter(qDone).length}/${q.w.length}${n ? `, 받을 보상 ${n}개` : ''}${pk ? `, 받을 팩 ${pk}개` : ''}`;
}

/* ---------- 화면 ---------- */
const QU = { tab:'d', pg:0 };
const Q_TABS = [['d', '오늘'], ['w', '이번 주'], ['a', '업적']], Q_PER = 5;
// 받을 팩 열기 (기본 팩은 일반 팩 규칙으로 한 장)
function qOpenPack(v){
  const q = questState(), key = q.pk.ten > 0 ? 'ten' : 'one';
  return rewardPackOpen(q.pk, key, v, questScreen, '임무로 돌아가기');
}
function questScreen(){
  const q = questState(), tab = QU.tab, pk = q.pk.ten + q.pk.one, claim = qClaimable();
  let items = [];
  if(tab === 'd'){ items = q.d.map((it, i) => ({ t:qsText('d', it), now:Math.min(it.n, it.g), g:it.g, c:it.c, pk:it.pk, got:it.got, done:qDone(it), x:{ kind:'d', i } }));
    items.push({ t:`덤 보상: 오늘 임무 모두 마치기`, now:q.d.filter(qDone).length, g:q.d.length, c:Q_BONUS.c, pk:Q_BONUS.pk, got:q.bonus, done:qDailyDone(q), x:{ kind:'b', i:0 }, bonus:true }); }
  else if(tab === 'w') items = q.w.map((it, i) => ({ t:qsText('w', it), now:Math.min(it.n, it.g), g:it.g, c:it.c, pk:it.pk, got:it.got, done:qDone(it), x:{ kind:'w', i } }));
  const A = qAch(q).sort((a, b) => (b.done && !b.got) - (a.done && !a.got) || a.got - b.got), pages = Math.ceil(A.length / Q_PER);
  if(QU.pg >= pages) QU.pg = 0;
  if(tab === 'a') items = A.slice(QU.pg * Q_PER, QU.pg * Q_PER + Q_PER).map(a => ({ t:a.t, d:a.d, now:a.now, g:a.g, c:a.c, pk:a.pk, got:a.got, done:a.done, x:{ kind:'a', id:a.id } }));
  const tn = Object.fromEntries(Q_TABS), TN = { d:'오늘 임무', w:'이번 주 임무', a:'업적' };
  const msg = it => it.got ? '받았습니다.' : it.done ? `받을 수 있습니다. 보상 ${qRw(it.c, it.pk)}.` : `${it.now}/${it.g}. 보상 ${qRw(it.c, it.pk)}.`;
  const doneD = q.d.filter(qDone).length, doneW = q.w.filter(qDone).length, ach = A.filter(a => a.done).length;
  return { kind:'cl-quest', skTitle:'임무', tab, pg:QU.pg, pages, items, A, ach, doneD, doneW, qs:q, pk, nClaim:claim.length,
    set:(k, v) => { if(k === 'tab'){ QU.tab = v; QU.pg = 0; } else if(k === 'pg') QU.pg = (+v + pages) % pages; },
    q:`임무입니다. 지금 ${TN[tab]} 쪽입니다. 오늘 ${doneD}/${q.d.length}, 이번 주 ${doneW}/${q.w.length}, 업적 ${ach}/${QA.length}. 받을 보상 ${claim.length}개${pk ? `, 받을 팩 ${pk}개` : ''}.${tab === 'a' ? ` 업적 ${QU.pg + 1}쪽, 모두 ${pages}쪽.` : ''}`,
    note: tab === 'd' ? ['오늘 임무는 날짜가 바뀌면 새로 나옵니다. 받지 않은 보상은 사라집니다.'] : tab === 'w' ? ['이번 주 임무는 월요일에 새로 나옵니다.'] : undefined,
    back: v => go(clubHomeScreen, v), opts:[
      ...items.map((it, i) => ({ n:i + 1, key:'q' + i, t:`${it.t}: ${it.got ? '받음' : it.done ? '보상 받기' : `${it.now}/${it.g}`}`, s: it.d ? `${it.d}. ${msg(it)}` : msg(it),
        act: v => { if(it.got || !it.done){ stay(`${it.t}. ${msg(it)}`); return; } const x = qClaimable().find(y => y.kind === it.x.kind && (y.i === it.x.i && y.id === it.x.id)); if(x && qClaim(x)){ clubSave(); go(questScreen, v, [`${it.t}: ${qRw(it.c, it.pk)}을 받았습니다.`]); } else stay('이미 받았습니다.'); } })),
      { n:6, key:'tab', t:`다른 탭 보기: ${tn[tab]}에서 ${tn[Q_TABS[(Q_TABS.findIndex(x => x[0] === tab) + 1) % 3][0]]}으로`, act: () => { QU.tab = Q_TABS[(Q_TABS.findIndex(x => x[0] === tab) + 1) % 3][0]; QU.pg = 0; stay(`${TN[QU.tab]} 쪽입니다.`); } },
      { n:7, key:'all', t:`모두 받기 (${claim.length}개)`, hide: !claim.length, act: v => { const r = qClaimAll(); go(questScreen, v, [`보상 ${r.n}개를 받았습니다. ${qRw(r.c, null)}${r.c ? '' : ''}${r.pk.ten ? ` 묶음 팩 ${r.pk.ten}개` : ''}${r.pk.one ? ` 기본 팩 ${r.pk.one}개` : ''}.`]); } },
      { n:8, key:'page', t:`업적 다음 쪽 (${QU.pg + 1}/${pages})`, hide: tab !== 'a' || pages < 2, act: () => { QU.pg = (QU.pg + 1) % pages; stay(`업적 ${QU.pg + 1}쪽입니다.`); } },
      { n:10, key:'open', t:`받을 팩 열기 (${pk}개)`, hide: !pk, s:'코인 없이 팩을 엽니다. 확률과 보장은 같습니다.', act: v => qOpenPack(v) },
      { n:9, key:'back', t:'내 구단으로', act: v => go(clubHomeScreen, v) },
    ] };
}

/* ---------- 화면 보며 하기 그림 ---------- */
function questSkin(S){
  const o = k => hubOpt(S, k), tabs = Q_TABS.map(([k, n]) => `<button type="button" role="tab" class="qs-tab${S.tab === k ? ' on' : ''}" data-sk="set" data-k="tab" data-v="${k}" aria-selected="${S.tab === k}">${n}${k === 'd' && S.doneD ? `<i>${S.doneD}/${S.qs.d.length}</i>` : k === 'w' && S.doneW ? `<i>${S.doneW}/${S.qs.w.length}</i>` : k === 'a' ? `<i>${S.ach}/${QA.length}</i>` : ''}</button>`).join('');
  const rw = (c, pk) => `<span class="qs-rw"><b>${c}</b> 코인${pk ? ` + ${pk === 'ten' ? '묶음' : '기본'} 팩` : ''}</span>`;
  const rows = S.items.map((it, i) => { const op = o('q' + i), pc = Math.round(it.now / it.g * 100);
    return `<div class="qs-it${it.got ? ' got' : it.done ? ' done' : ''}${it.bonus ? ' bonus' : ''}"><div class="qs-tx"><b>${esc(it.t)}</b>${it.d ? `<small>${esc(it.d)}</small>` : ''}<span class="qs-bar" role="img" aria-label="${it.now} / ${it.g}"><i style="width:${pc}%"></i></span></div>
      <div class="qs-rt"><span class="qs-n">${it.now}/${it.g}</span>${rw(it.c, it.pk)}</div>
      ${it.got ? '<span class="qs-ok">받음</span>' : `<button type="button" class="qs-go" data-sk="opt" data-n="${op.n}" ${it.done ? '' : 'disabled aria-disabled="true"'}>${it.done ? '받기' : '진행 중'}</button>`}</div>`; }).join('');
  const say = (S.say || []).map(x => x.s || x).filter(Boolean), all = o('all'), op = o('open'), pg = o('page');
  return `<div class="qs-w"><div class="qs-tabs" role="tablist" aria-label="임무 종류">${tabs}</div>
    ${say.length ? `<div class="tw-say" role="status">${say.map(x => `<p>${esc(x)}</p>`).join('')}</div>` : ''}
    <div class="qs-list${S.tab === 'a' ? ' ach' : ''}">${rows}</div>
    ${S.tab === 'a' && S.pages > 1 ? `<div class="qs-pg"><button type="button" class="tw-pc" data-sk="set" data-k="pg" data-v="${S.pg - 1}" aria-label="이전 쪽">이전</button><span>${S.pg + 1} / ${S.pages}</span><button type="button" class="tw-pc" data-sk="set" data-k="pg" data-v="${S.pg + 1}" aria-label="다음 쪽">다음</button></div>` : ''}
    ${S.tab === 'd' ? '<p class="qs-hint">날짜가 바뀌면 새 임무가 나옵니다. 받지 않은 보상은 사라집니다.</p>' : ''}
    <div class="tw-foot">${all ? `<button type="button" class="tw-b" data-sk="opt" data-n="${all.n}">모두 받기 ${S.nClaim}</button>` : ''}${op ? `<button type="button" class="tw-b" data-sk="opt" data-n="${op.n}">팩 열기 ${S.pk}</button>` : ''}<button type="button" class="tw-b q" data-sk="opt" data-n="${o('back').n}">내 구단으로</button></div></div>`;
}
(function reg(){
  const f = () => { if(typeof CAREER_SK !== 'undefined') Object.assign(CAREER_SK, { 'cl-quest':questSkin }); };
  if(typeof window === 'undefined') return;
  if(document.readyState === 'complete') f(); else window.addEventListener('load', f);
})();

// 카드 도감·묶음 효과·구단 키우기·팬·소식 계산 확인 (club-dex.js, club-town.js)
// 사용법: node baseball/tests/club-town.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
const store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.SET = { snd:false, vib:false };
global.ls = { get(k, d){ const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }, set(k, v){ localStorage.setItem(k, JSON.stringify(v)); }, del(k){ localStorage.removeItem(k); } };
['data.js', 'engine.js', 'playsim.js', 'ai.js', 'kbo-data.js', 'club.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
['club-ui.js', 'club-dex.js', 'club-town.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8').replace(/^'use strict';/, ''), { filename: f }));
let fail = 0, pass = 0;
const ok = (c, m) => { if(!c){ fail++; console.log('실패:', m); } else { pass++; console.log('통과:', m); } };
const realRand = Math.random;
const seedRand = s => { let a = s >>> 0; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
seedRand(12345);

// ---------- 준비 ----------
clubNew({ name:'시험 구단' });
for(let i = 0; i < 3; i++) openPack('ten', null, true);
clubFinishSetup();
coinAdd(1e7, '시험');
ok(clubReady(), '구단 준비');

// ---------- 1. 도감 ----------
dxEnsure();
const have0 = Object.keys(CLUB.cards).length;
ok(Object.keys(CLUB.dex.seen).length >= have0, `도감에 지금 가진 카드 ${have0}장이 들어 있음`);
const sellable = Object.keys(CLUB.cards).find(id => !inRoster(id));
sellCard(sellable);
ok(!CLUB.cards[sellable] && CLUB.dex.seen[sellable] === 1, '팔아도 도감에 남음');
// 모든 길: 뽑기·이적시장·트레이드·빈자리 채우기
const before = new Set(Object.keys(CLUB.dex.seen));
const r = openPack('ten'); ok(r.cards.every(x => CLUB.dex.seen[x.id]), '뽑기로 받은 카드가 도감에 적힘');
CLUB.market = marketMake(); const mid = CLUB.market.list[0]; marketBuy(mid); ok(CLUB.dex.seen[mid] === 1 && CLUB.cards[mid], '이적시장으로 산 카드가 도감에 적힘');
const act = CLUB.bat[0].id, inId = CARD_IDS.find(id => !CLUB.cards[id] && CARD[id].kind === CARD[act].kind);
CLUB.news.push({ at:Date.now(), k:'trade', id:act, inId, from:'시험' }); newsAnswer(CLUB.news.length - 1, true);
ok(CLUB.dex.seen[inId] === 1, '트레이드로 받은 카드가 도감에 적힘');
const dropId = CLUB.pit[2]; const seenN = Object.keys(CLUB.dex.seen).length; clubDrop(dropId);
ok(Object.keys(CLUB.dex.seen).length >= seenN && CLUB.dex.seen[dropId] === 1, '계약이 끝나 떠난 카드도 도감에 남고, 빈자리 채우기 카드도 적힘');
// 옛 저장: dex 칸이 없는 저장
const old = JSON.parse(JSON.stringify(CLUB)); delete old.dex; delete old.town; delete old.packq; CLUB = old;
dxEnsure(); twEnsure();
ok(Object.keys(CLUB.cards).every(id => CLUB.dex.seen[id]) && CLUB.town.fans === 0 && CLUB.packq.one === 0, '옛 저장(칸 없음)에서도 오류 없이 지금 가진 카드로 채워짐');
// 묶음 합계
['team', 'pos', 'grade'].forEach(by => { const gs = dxGroups(by); ok(gs.reduce((s, g) => s + g.ids.length, 0) === CARD_IDS.length, `${by}별 묶음 ${gs.length}개, 카드 합계 ${CARD_IDS.length}`); });
ok(dxGroups('team').length === 11 && dxGroups('grade').length === 6, '10구단 + 가상 유망주, 등급 6가지');
// 보상
const R = dxRewards(); ok(new Set(R.map(r => r.k)).size === R.length, `보상 ${R.length}개, 키가 모두 다름`);
ok(R.filter(r => r.gid.startsWith('team:')).length === 33 && R.filter(r => r.gid === 'all').length === 6, '구단 보상 11×3, 전체 보상 6');
ok(R.every(r => r.coin > 0 && r.coin <= 3000), '보상 코인은 1~3000');
const tot0 = R.reduce((s, r) => s + r.coin + (r.pack ? PACKS[r.pack].price : 0), 0);
console.log(`    보상을 모두 받으면 코인 ${R.reduce((s, r) => s + r.coin, 0)} + 카드팩 ${R.filter(r => r.pack).length}개 (값으로 ${tot0})`);
// 전부 모은 것처럼
const c1 = coins(); let rw = R.find(r => dxState(r) === 'wait');
ok(!dxClaim(rw.k).ok, '모자라면 받을 수 없음');
CARD_IDS.forEach(id => { CLUB.dex.seen[id] = 1; });
ok(dxClaimable().length === R.length, `전부 모으면 보상 ${R.length}개를 받을 수 있음`);
const first = R[0], c2 = coins(), a = dxClaim(first.k); ok(a.ok && coins() === c2 + first.coin, '보상을 받으면 코인이 늘어남');
ok(!dxClaim(first.k).ok && coins() === c2 + first.coin, '같은 보상은 한 번만');
const pk0 = packQN(); dxClaimAll(); ok(dxClaimable().length === 0 && CLUB.packq.ten >= 1 && packQN() > pk0, `모두 받으면 남은 보상이 없고 카드팩 ${packQN()}개가 쌓임`);
ok(dexDot() === true, '카드팩이 쌓이면 표시가 켜짐');
// 되돌림: 도감을 원래대로 (이후 시험은 지금 가진 카드 기준)
CLUB.dex = null; CLUB.packq = null; dxEnsure();

// ---------- 2. 묶음 효과 ----------
ok(DX_FX.length >= 15, `묶음 효과 ${DX_FX.length}종류 (15 이상)`);
const POSN = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
const preds = [() => true, c => c.gr === 'N', c => c.fic, c => c.hand === 'L', c => c.kind === 'b' && c.spd >= DX_TH.spd, c => c.kind === 'b' && c.pow >= DX_TH.pow, c => c.kind === 'b' && c.eye >= DX_TH.eye,
  c => c.kind === 'b' && c.def >= DX_TH.def, c => ['E', 'L'].includes(c.gr), c => c.kind === 'p' && c.vel >= DX_TH.vel, ...KBO.teams.map(t => c => c.team === t), ...KBO.teams.map(t => c => c.team === t), c => c.kind === 'p' && c.hand === 'L'];
const pickOf = (l, used) => l.filter(x => !used.has(x)).sort(() => Math.random() - .5)[0];
function randLineup(pred){
  const used = new Set(), bat = [], pit = [];
  POSN.forEach(pos => { const all = CARD_IDS.filter(id => CARD[id].kind === 'b' && canPlay(CARD[id], pos)), pref = all.filter(id => pred(CARD[id]));
    const id = pickOf(pref.length ? pref : all, used) || pickOf(all, used); used.add(id); bat.push({ id, pos }); });
  const sp = CARD_IDS.filter(id => CARD[id].starter), rp = CARD_IDS.filter(id => CARD[id].kind === 'p' && !CARD[id].starter);
  const pf = l => l.filter(id => pred(CARD[id]));
  [sp, rp, rp, rp, rp].forEach(l => { const p = pf(l), id = pickOf(p.length ? p : l, used); used.add(id); pit.push(id); });
  return { bat, pit };
}
const useLineup = L => { CLUB.bat = L.bat; CLUB.pit = L.pit; [...L.bat.map(b => b.id), ...L.pit].forEach(id => { if(!CLUB.cards[id]) CLUB.cards[id] = { lv:0, mat:0, got:Date.now(), ct:30 }; }); CLUB.bench = []; };
const onCnt = {}, nearCnt = {}; DX_FX.forEach(e => { onCnt[e.k] = 0; nearCnt[e.k] = 0; });
let maxStat = 0, maxSum = 0, boosted = 0;
for(let i = 0; i < 30000; i++){
  useLineup(randLineup(preds[i % preds.length]));
  const st = dxFxState(); st.forEach(s => { if(s.on) onCnt[s.e.k]++; else if(s.near) nearCnt[s.e.k]++; });
  if(i % 7 === 0){ const X = dxCtx(); X.all.forEach(x => { const d = dxDelta({ id:x.id }, x.c, X), v = Object.values(d); if(v.length) boosted++; maxStat = Math.max(maxStat, ...v, 0); maxSum = Math.max(maxSum, v.reduce((s, y) => s + y, 0)); }); }
}
DX_FX.forEach(e => ok(onCnt[e.k] > 0, `효과 '${e.name}': 걸린 명단 ${onCnt[e.k]}번, 아깝게 모자란 명단 ${nearCnt[e.k]}번`));
ok(maxStat <= DX_CAP && maxSum <= DX_SUM && boosted > 0, `한 능력치 최대 +${maxStat} (상한 ${DX_CAP}), 한 선수 합계 최대 +${maxSum} (상한 ${DX_SUM})`);
// 실제 경기용 명단에 들어가는지: boost=true일 때만
useLineup(randLineup(c => c.gr === 'N'));
CLUB.bat = CLUB.bat.slice(); const base = clubRoster('club', false).R, plus = clubRoster('club', true).R;
const sumOf = R => R.bat.reduce((s, p) => s + p.con + p.pow + p.eye + p.spd + p.def, 0) + R.pit.reduce((s, p) => s + p.ctl + p.stf, 0);
ok(sumOf(plus) > sumOf(base) && dxFxOn().length > 0, `언더독 명단: 효과 ${dxFxOn().map(s => s.e.name).join(', ')}, 능력치 합계 ${sumOf(base)} → ${sumOf(plus)} (boost 때만)`);
ok(sumOf(clubRoster('club', false).R) === sumOf(base) && plus.bat.every(p => p.con <= 99 && p.pow <= 99), '온라인·리그용 명단(boost 없음)에는 안 들어가고 99를 넘지 않음');
ok(/묶음 효과 \d+개/.test(dxLineNote()), '편성 화면 한 줄: ' + dxLineNote());
// 화면 정의
['dexScreen', 'dexFxScreen', 'dexRewScreen'].forEach(n => { const S = global[n] ? global[n]() : eval(n + '()'); ok(S.kind && S.q && S.opts.length >= 4 && new Set(S.opts.map(o => o.n)).size === S.opts.length, `${n}: kind ${S.kind}, 선택지 ${S.opts.length}개, 번호 겹침 없음`); });
DX.gid = 'team:KIA'; { const S = dexListScreen(); ok(S.cards.length === DX_PER && S.opts.some(o => o.n === 9), `카드 목록 한 쪽 ${S.cards.length}장, ${S.pages}쪽`); }
ok(typeof dexSub() === 'string' && dexSub().includes('묶음 효과'), 'dexSub: ' + dexSub());

// ---------- 3. 구단 키우기 ----------
clubNew({ name:'키우기 시험' }); for(let i = 0; i < 3; i++) openPack('ten', null, true); clubFinishSetup(); coinAdd(1e7, '시험'); twEnsure();
TW_FAC.forEach(f => { ok(f.cost.length === TW_MAX && f.cost.every((c, i) => c > 0 && (!i || c > f.cost[i - 1])), `${f.name}: 5단계 값 ${f.cost.join('/')} (올라감)`); ok(twEff(f.k, 3).length > 10, `${f.name} 3단계 문구: ${twEff(f.k, 3).slice(0, 50)}…`); });
const cc = coins(); coinAdd(-coins() + 100, '시험');
ok(!townUp('ground').ok && twLv('ground') === 0, '코인이 모자라면 못 올림');
coinAdd(1e6, '시험'); let cs = coins();
for(let l = 1; l <= TW_MAX; l++){ const k = twFac('ground').cost[l - 1], r2 = townUp('ground'); ok(r2.ok && coins() === cs - k && twLv('ground') === l, `구장 ${l}단계 ${k}코인`); cs = coins(); }
ok(!townUp('ground').ok && twLv('ground') === TW_MAX, '5단계가 끝');
['train', 'clinic', 'scout', 'shop', 'lab'].forEach(k => townUp(k));
// 팬 상점 하루 한 번
const s0 = coins(); const t1 = twShopTake(); ok(t1.ok && coins() === s0 + TW_SHOP[1], `팬 상점 하루 수입 ${TW_SHOP[1]}코인`); ok(!twShopTake().ok, '같은 날 두 번은 못 받음');
// 훈련장 · 분석실
ok(typeof TW_TRAIN[5].b.con === 'number', '훈련장 5단계 숫자');
const lab = { club:true, teams:['club', 'thunder'], rosters:[clubRoster('club', false).R, null] }; const pc = lab.rosters[0].pit[0].ctl; twLabApply(lab);
ok(lab.rosters[0].pit[0].ctl === pc + TW_LAB[twLv('lab')] || lab.rosters[0].pit[0].ctl === 99, `분석실: 장타 팀 상대로 투수 제구 +${TW_LAB[twLv('lab')]} (${pc} → ${lab.rosters[0].pit[0].ctl})`);
// 경기 뒤: 팬, 단계, 홈 경기 수입 (경기 코인 하루 횟수와 같이)
CLUB.town.fans = 0; CLUB.town.stg = 0; CLUB.town.streak = 0;
const cstate = coinState(); cstate.solo = 0; cstate.day = todayKey(); ls.set('bb_coin', cstate);
let paidGames = 0, incomeSum = 0;
for(let i = 0; i < 14; i++){ const b0 = coins(); coinSolo('W', true); const had = TW.paid; const lines = clubAfterGame('W', { G:null, side:1, online:false }); if(had) paidGames++; if(lines.some(l => /구장 홈 경기 수입/.test(l))) incomeSum++; }
ok(paidGames === COIN_RULE.soloMax && incomeSum === COIN_RULE.soloMax, `홈 경기 수입은 하루 ${COIN_RULE.soloMax}번까지 (14번 중 ${incomeSum}번)`);
const af = clubAfterGame('W', { G:null, side:0, online:false }); ok(!af.some(l => /구장 홈/.test(l)), '원정 경기에는 홈 수입 없음');
ok(CLUB.town.fans > 0 && CLUB.town.stg === twStageOf(CLUB.town.fans), `이기면 팬이 늘고 단계 보상이 한 번씩 (팬 ${CLUB.town.fans}명, 단계 ${CLUB.town.stg + 1})`);
const f0 = CLUB.town.fans; clubAfterGame('L', { G:null, side:1, online:false }); ok(CLUB.town.fans === f0 + TW_FAN.lose, `지면 팬이 ${-TW_FAN.lose}명 줄음`);
CLUB.town.fans = 0; clubAfterGame('L', { G:null, side:1, online:false }); ok(CLUB.town.fans === 0, '팬은 0 밑으로 안 내려감');
ok(TW_STAGE.length === 8 && TW_STAGE.every((s, i) => !i || s[0] > TW_STAGE[i - 1][0]), '별명 8단계: ' + TW_STAGE.map(s => s[1]).join(' → '));
// 단계 보상은 한 번만
CLUB.town.fans = 20000; CLUB.town.stg = 0; const cb = coins(), pk1 = packQN(); clubAfterGame('W', { G:null, side:0, online:false });
const rewTot = TW_STAGE.slice(1).reduce((s, x) => s + x[2], 0) + 0; ok(coins() - cb >= rewTot && CLUB.town.stg === 7 && packQN() === pk1 + 3, `팬 단계 7개 보상 합계 ${rewTot}코인과 카드팩 3개`);
const cb2 = coins(); clubAfterGame('W', { G:null, side:0, online:false }); ok(coins() === cb2, '이미 받은 팬 단계 보상은 다시 안 줌');
// 의무실
const vic = CLUB.bat[1].id; CLUB.st[vic] = { inj:5 }; CLUB.town.injSeen = {}; const lines = clubAfterGame('W', { G:null, side:0, online:false });
ok(CLUB.st[vic] && CLUB.st[vic].inj <= 4 - TW_CLINIC[twLv('clinic')] + 1 && CLUB.st[vic].inj >= 1, `의무실 ${twLv('clinic')}단계: 부상 5경기가 ${CLUB.st[vic] ? CLUB.st[vic].inj : 0}경기 남음`);
// 이적시장
const rf = TW_SCOUT.refund[twLv('scout')]; CLUB.market = marketMake(); ok(CLUB.market.list.length === 6 + TW_SCOUT.extra[twLv('scout')], `스카우트실 ${twLv('scout')}단계: 후보 ${CLUB.market.list.length}명`);
{ const id = CLUB.market.list.find(x => !CLUB.cards[x]), p = GRADE[CARD[id].gr].buy, c0 = coins(); marketBuy(id); ok(coins() === c0 - p + Math.floor(p * rf / 100), `이적시장 ${p}코인 중 ${rf}% 돌려받음`); }
// 화면 정의
['townScreen', 'townFacScreen', 'townFansScreen'].forEach(n => { const S = eval(n + '()'); ok(S.kind && S.q && S.opts.some(o => o.n === 9) && new Set(S.opts.map(o => o.n)).size === S.opts.length, `${n}: kind ${S.kind}, 선택지 ${S.opts.length}개`); });
ok(townSub().includes('팬'), 'townSub: ' + townSub());

// ---------- 4. 소식 ----------
const nChoice = Object.keys(TW_CHOICE).length, nPlain = TW_PLAIN.length;
const baseKinds = 6;
ok(nChoice + nPlain >= 20 && nChoice > (nChoice + nPlain) / 2, `새 소식 ${nChoice + nPlain}종류 (고를 거리 ${nChoice}, 바로 ${nPlain}), 합쳐 ${baseKinds + nChoice + nPlain}종류`);
ok(CLUB_HOOK.event.filter(e => e.k.startsWith('tw_')).length === nChoice + nPlain, '모두 CLUB_HOOK.event에 등록됨');
let minCoin = 0, maxCoin = 0, errs = 0, ansN = 0, noId = 0;
for(const k of Object.keys(TW_CHOICE)){
  [true, false].forEach(yes => {
    for(let i = 0; i < 400; i++){
      CLUB.news = []; coinAdd(5000 - coins() + 5000, '시험'); const c0 = coins();
      const E = CLUB_HOOK.event.find(e => e.k === 'tw_' + k); try{ const t = E.run(); const n = CLUB.news[0];
        if(!n || n.id !== undefined) noId++;
        const tx = newsText(n), yb = CLUB_HOOK.news[n.k].yes(n), nb = CLUB_HOOK.news[n.k].no(n);
        if(!tx || !yb || !nb || /undefined|NaN/.test(tx + yb + nb + t)) errs++;
        const r = newsAnswer(0, yes); ansN++; if(!r || /undefined|NaN/.test(r)) errs++;
        if(CLUB.news.length) errs++;
        const d = coins() - c0; minCoin = Math.min(minCoin, d); maxCoin = Math.max(maxCoin, d);
      }catch(e){ errs++; console.log(e.stack); }
    }
  });
}
ok(errs === 0 && noId === 0, `고르는 소식 ${nChoice}종류 × 예·아니오 ${ansN}번 답함: 오류 ${errs}, id 없는 소식 ${noId}`);
ok(minCoin >= -300 && maxCoin <= 500, `코인 이득·손해는 ${minCoin}~+${maxCoin} (범위 -300~+500)`);
// 확률 합계 100, 문구에 확률이 보임
Object.entries(TW_CHOICE).forEach(([k, D]) => { const n = D.init ? D.init() : {}; ['yes', 'no'].forEach(w => { const o = D[w](n); if(o.outs.reduce((s, x) => s + x.p, 0) !== 100) ok(false, `${k} ${w} 확률 합이 100이 아님`); }); });
ok(Object.entries(TW_CHOICE).every(([k, D]) => { const n = D.init ? D.init() : {}; return ['yes', 'no'].every(w => { const o = D[w](n); return o.outs.length === 1 ? /확실히/.test(twOptText(o)) : /\d+%/.test(twOptText(o)); }); }), '선택 단추 글에 확률이나 "확실히"가 적혀 있음');
// 코인이 모자라면 답을 미룸(null) → 안내
CLUB.news = []; CLUB_HOOK.event.find(e => e.k === 'tw_signing').run(); coinAdd(-coins(), '시험');
{ const r = newsAnswer(0, true); ok(CLUB.news.length === 1 && /모자라/.test(r), '코인이 모자라면 소식이 그대로 남고 안내: ' + r.slice(0, 40)); }
// 가만히 두면 사라짐
{ const n = CLUB.news[0]; n.until = CLUB.games + 1; clubAfterGame('D', { G:null, side:0, online:false }); ok(!CLUB.news.includes(n), '답하지 않은 소식은 정해진 경기 뒤 저절로 지나감'); }
// id 없는 소식 + 기존 함수 안전
{ CLUB.news = []; coinAdd(5000, '시험'); CLUB_HOOK.event.find(e => e.k === 'tw_tryout').run(); const n = CLUB.news[0]; let bad = false;
  try{ newsText(n); const S = newsScreen(); if(!S.q || S.opts.length < 2) bad = true; const g = Object.keys(CLUB.cards).length; newsAnswer(0, true); clubDrop(CLUB.pit[3]); }catch(e){ bad = true; console.log(e.stack); }
  ok(!bad, 'id 없는 소식도 newsText·newsScreen·newsAnswer·clubDrop이 안전'); }
// 가상 인물 카드를 모두 가졌을 때도 안전
{ FICT.forEach(f => clubGive(f[0])); CLUB.news = []; coinAdd(5000, '시험'); CLUB_HOOK.event.find(e => e.k === 'tw_tryout').run(); const c0 = coins(); const r = newsAnswer(0, true); ok(/300코인/.test(r) && coins() === c0 - 200 + 300, '가상 유망주를 모두 가졌으면 300코인으로 대신'); }
// 바로 일어나는 소식
let pe = 0; for(const e of TW_PLAIN){ for(let i = 0; i < 100; i++){ const c0 = coins(); const t = CLUB_HOOK.event.find(x => x.k === 'tw_' + e.k).run(); if(t === undefined || /undefined|NaN/.test(t)) pe++; const d = coins() - c0; if(d < -300 || d > 500) pe++; } }
ok(pe === 0, `바로 일어나는 소식 ${nPlain}종류 ×100번: 오류 0, 코인 변화 범위 안`);
// 실존 선수에게는 나쁜 이야기가 없음: 이름이 들어가는 소식은 좋은 일뿐
ok(!TW_PLAIN.some(e => /부상|징계|음주|논란|슬럼프|이적 요청/.test(String(e.run))), '새 소식 글에 부상·징계·논란 말이 없음');
// 소식 무게: 기존 소식이 얼마나 줄어드는지
{ const old = [['inj', 20], ['slump', 15], ['hot', 15], ['leave', 8], ['trade', 10], ['case', 6]], oldW = old.reduce((s, x) => s + x[1], 0);
  CLUB.news = []; const ev = CLUB_HOOK.event.filter(e => !e.ok || e.ok()), newW = ev.reduce((s, e) => s + e.w, 0);
  ok(newW < oldW, `새 소식 무게 합 ${newW.toFixed(1)} / 기존 ${oldW}: 부상 확률 ${(20 / oldW * 35).toFixed(1)}% → ${(20 / (oldW + newW) * 35).toFixed(1)}% (경기마다), 전체 확률 35%는 그대로`); }
// 경기 1만 번: 소식이 나오는 비율
{ seedRand(777); let ev = 0, N = 10000, kinds = {}; coinAdd(1e6, '시험');
  for(let i = 0; i < N; i++){ CLUB.news = CLUB.news.slice(-2); const before = CLUB.log.length; const t = clubEvent(); if(Math.random() < 0.35 && t) ev++; }
  console.log('    (참고) 경기 1만 번 가운데 소식이 말로 나온 비율은 clubAfterGame 안의 35%에 달림'); }

// ---------- 5. 백업 ----------
CLUB.dex.got['all:30'] = 1; CLUB.town.lv.shop = 3; CLUB.town.fans = 4321; packQAdd('one', 2);
const bk = JSON.parse(JSON.stringify(clubExportData())); CLUB = null; ls.del('bb_club');
ok(clubImportData(bk) && CLUB.dex.got['all:30'] === 1 && CLUB.town.lv.shop === 3 && CLUB.town.fans === 4321 && CLUB.packq.one >= 2, '백업을 내려받아 불러오면 도감·구단 키우기·카드팩이 그대로');
const bk2 = JSON.parse(JSON.stringify(clubExportData())); delete bk2.club.dex; delete bk2.club.town; clubImportData(bk2); dxEnsure(); twEnsure();
ok(CLUB.dex && CLUB.town && townScreen().opts.length > 5 && dexScreen().opts.length > 5, '새 칸이 없는 옛 백업을 불러와도 화면이 열림');
Math.random = realRand;

// ---------- 6. 균형 ----------
{ console.log('\n    [균형표] 값이 돌아오는 데 걸리는 경기 수 (경기 코인: 이기면 400, 지면 150, 하루 최대 10번)');
  console.log('    구장: 홈 경기마다 얻는 수입(이긴 경기) / 누적 값 / 그 수입만으로 값을 되찾는 경기 수 (승률 60%, 홈에서만 경기, 팬 수는 아래)');
  [[600, 1], [1400, 2], [2800, 3], [5000, 4], [8500, 5]].forEach(([fans, lv]) => { const win = twGroundIncome(fans, lv, 'W'), lose = twGroundIncome(fans, lv, 'L'), avg = win * 0.6 + lose * 0.4, cum = twFac('ground').cost.slice(0, lv).reduce((s, x) => s + x, 0);
    console.log(`      ${lv}단계 팬 ${String(fans).padStart(5)}명: 수입 ${win}코인 (평균 ${avg.toFixed(0)}), 누적 ${cum}코인, 되찾기 ${Math.ceil(cum / avg)}경기 (경기 코인 평균 ${(400 * 0.6 + 150 * 0.4)}의 ${(avg / 310 * 100).toFixed(0)}% 더)`); });
  console.log('    팬 상점: 하루 수입 / 누적 값 / 되찾는 날 수'); TW_SHOP.slice(1).forEach((n, i) => { const cum = twFac('shop').cost.slice(0, i + 1).reduce((s, x) => s + x, 0); console.log(`      ${i + 1}단계 ${n}코인, 누적 ${cum}코인, ${Math.ceil(cum / n)}일`); });
  const per10 = 10 * (400 * 0.6 + 150 * 0.4);
  console.log(`    하루 경기 코인 최대 약 ${per10}코인(승률 60%) 대비 구장 최대 추가 수입(5단계, 팬 1만 명) ${twGroundIncome(10000, 5, 'W')}코인×10 = ${twGroundIncome(10000, 5, 'W') * 10}코인, 팬 상점 최대 ${TW_SHOP[5]}코인`);
  const allCost = TW_FAC.reduce((s, f) => s + f.cost.reduce((a, b) => a + b, 0), 0); console.log(`    시설 6개를 모두 5단계로 올리는 값 ${allCost}코인 (경기 코인만으로 약 ${Math.ceil(allCost / 310)}경기)`);
  ok(twGroundIncome(10000, 5, 'W') <= 400 * 0.8, '구장 수입이 승리 코인(400)의 80%를 넘지 않음 (폭주 방지)'); }

console.log(`\n통과 ${pass}, 실패 ${fail}`);
process.exit(fail ? 1 : 0);

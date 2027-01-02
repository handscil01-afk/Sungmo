// 트레이드 시장 시험: 진짜 게임(jsdom) 여러 대 + Firebase 에뮬레이터 + 진짜 SDK. account.mjs와 같은 방법으로, firebase·jsdom이 설치된 폴더에 이 파일을 복사해 실행함
//   GAME=<저장소 폴더> firebase emulators:exec --only database,auth --project handscil-sports "node trade.mjs"   (규칙은 sports-day/database.rules.json)
// 보는 것: 서버 규칙(남의 물건 고치기·두 번 팔기·조건 속이기), 사기·바꾸기·빌리기, 두 사람이 함께 누름, 거래 도중 꺼짐, 한 계정 두 기기, 옛 저장으로 되돌림,
//          내놓은 카드를 다른 기기에서 써 버림, 기한, 주인이 꺼져 있을 때 돌아옴, 규칙 게시 전 화면. 끝마다 카드와 코인의 합이 그대로인지 셈
import fs from 'fs'; import path from 'path'; import http from 'http'; import { JSDOM, VirtualConsole } from 'jsdom';
import { initializeApp } from 'firebase/app'; import * as AU from 'firebase/auth'; import * as R from 'firebase/database';
const ROOT = process.env.GAME || '.', NS = 'handscil-sports-default-rtdb', DBH = 'http://127.0.0.1:9000', DAY = 864e5;
const api = (p, o) => fetch(`${DBH}/${p}.json?ns=${NS}`, { headers:{ Authorization:'Bearer owner' }, ...o }), aget = async p => (await api(p)).json(), aset = (p, v) => api(p, { method:'PUT', body:JSON.stringify(v) });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let bad = 0, nOk = 0;
const check = (t, c, x = '') => { if(c) nOk++; else bad++; console.log(c ? '통과' : '실패', t, c ? '' : typeof x === 'string' ? x.slice(0, 400) : JSON.stringify(x)?.slice(0, 400)); };
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { if(e){ r.statusCode = 404; return r.end(); } r.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); r.end(b); }); });
await new Promise(r => srv.listen(8898, r));
let nApp = 0; const errs = [];
function fb(){ const app = initializeApp({ apiKey:'x', projectId:'handscil-sports', databaseURL:`${DBH}?ns=${NS}` }, 't' + nApp++), auth = AU.getAuth(app); AU.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings:true }); const db = R.getDatabase(app); R.connectDatabaseEmulator(db, '127.0.0.1', 9000); return { app, auth, db }; }
const mail = id => 'u' + Buffer.from(id).toString('hex') + '@handscil-sports.firebaseapp.com';
// 기기 한 대: 게임을 통째로 띄우고 Firebase만 에뮬레이터 것으로 바꿔 끼움
async function device(id, { store = {}, make = true } = {}){
  const f = fb(); let user; try{ user = (await AU.createUserWithEmailAndPassword(f.auth, mail(id), 'abc123')).user; }catch(e){ user = (await AU.signInWithEmailAndPassword(f.auth, mail(id), 'abc123')).user; }
  const vc = new VirtualConsole(); vc.on('jsdomError', e => { const m = String(e.detail?.stack || e.message); if(!/not implemented|Could not load/i.test(m)) errs.push(m.slice(0, 300)); });
  const d = await JSDOM.fromURL('http://localhost:8898/baseball/', { runScripts:'dangerously', resources:'usable', pretendToBeVisual:true, virtualConsole:vc, beforeParse(w){
    Object.entries({ bb_set: JSON.stringify({ view:'a11y', voice:'sr', cast:false, snd:false, mv:3, name:id }), bb_acc: JSON.stringify({ id }), ...store }).forEach(([k, v]) => w.localStorage.setItem(k, v));
    w.fetch = () => Promise.reject(new Error('404')); w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get:(t, k) => k in t ? t[k] : () => ({ addColorStop(){}, width:10, data:[] }), set:(t, k, v) => (t[k] = v, true) }); w.matchMedia = () => ({ matches:false, addEventListener(){}, addListener(){} }); w.scrollTo = () => {}; } });
  await new Promise(r => d.window.addEventListener('load', r)); const w = d.window, E = s => w.eval(s);
  w.__F = { R, db:f.db, AU, auth:f.auth, uid:user.uid, st:{ offset:0 }, ref: p => R.ref(f.db, 'baseball/rooms/' + p), now: () => Date.now() + (w.__off || 0), TS: R.serverTimestamp() };
  E('FB = __F; fbInit = async () => __F;');
  if(make && !store.bb_club) E(`clubNew({ name:'${id}' }); CLUB.free = 0; CLUB.pity = 0; ['L','E','R','N'].forEach(g => CARD_IDS.filter(x => CARD[x].gr === g && !CARD[x].fic).slice(0, 14).forEach(x => clubGive(x))); coinAdd(50000 - coins(), '시험'); clubFinishSetup(); CLUB.news = []; clubSave();`);
  const D = { id, w, E, uid:user.uid, f, db:f.db,
    idle: async () => { for(let i = 0; i < 200; i++){ await sleep(25); if(E(`UI.make !== tmkWaitScreen && !TMK.busy && !TMK.load && !CLOUD.busy`)) return; } errs.push(id + ' 끝나지 않음 ' + E('UI.S.q')); },
    sync: async () => { E(`CLOUD.lastAt = 0; go(tmkHome, 'key'); TMK.at = 0; go(tmkHome, 'key')`); await D.idle(); return E('UI.S.q'); },
    free: (gr, n = 0) => E(`Object.keys(CLUB.cards).filter(x => CARD[x].gr === '${gr}' && !tmkNoGo(x))[${n}]`),
    put: async o => { E(`tmkPutStart('${o.c}', 'key'); Object.assign(TMK.put, ${JSON.stringify(o)}); tmkPut(TMK.put, 'key')`); await D.idle(); return D.last(); },
    last: async () => { const l = (await aget('baseball/market/items')) || {}; return Object.keys(l).sort().pop(); },
    buy: async (lid, pay) => { await D.sync(); const ok = E(`!!(TMK.cur = TMK.items.find(r => r.id === '${lid}'))`); if(!ok) return '없음'; return D.press(pay); },
    press: async pay => { E(`tmkBuy(TMK.cur, ${pay ? `'${pay}'` : 'TMK.cur.k === "swap" ? TMK.cur.wc : null'}); document.querySelector('[data-dlg="0"]').click()`); await D.idle(); return D.say(); },
    say: () => E(`[...(UI.S.say || []).map(l => l.s || l), ...(UI.S.note || [])].join(' ')`),
    off: async lid => { E(`tmkOff(TMK.mine.find(r => r.id === '${lid}'))`); await D.idle(); return D.say(); },
    n: c => E(`CLUB.cards['${c}'] ? 1 + (CLUB.cards['${c}'].mat || 0) : 0`), coin: () => E('coins()'), card: c => JSON.parse(E(`JSON.stringify(CLUB.cards['${c}'] || null)`)),
    snap: () => ({ bb_club: w.localStorage.getItem('bb_club'), bb_coin: w.localStorage.getItem('bb_coin'), bb_cloud: w.localStorage.getItem('bb_cloud') }),
    load: s => { Object.entries(s).forEach(([k, v]) => v == null ? w.localStorage.removeItem(k) : w.localStorage.setItem(k, v)); E('clubLoad()'); },
    ok: () => E(`clubReady() && new Set(rosterIds().map(x => CARD[x].pid)).size === rosterIds().length && rosterIds().every(x => CLUB.cards[x]) && !!clubRoster()`) };
  return D;
}
const sum = (...ds) => { const o = { coin:0, n:0 }; ds.forEach(d => { o.coin += d.coin(); o.n += d.E(`Object.values(CLUB.cards).filter(x => !x.loan).reduce((s, x) => s + 1 + (x.mat || 0), 0)`); }); return o; };

/* ---------- 1. 서버 규칙 ---------- */
{ const a = fb(), b = fb(), z = fb(); const ua = (await AU.createUserWithEmailAndPassword(a.auth, 'r1@a.com', 'abc123')).user.uid, ub = (await AU.createUserWithEmailAndPassword(b.auth, 'r2@a.com', 'abc123')).user.uid, uz = (await AU.signInAnonymously(z.auth)).user.uid, T = R.serverTimestamp();
  const base = { by:ua, n:'가', k:'sell', c:'x1', v:0, p:100, g:0, dur:7, st:'open', at:T }, ref = (d, id) => R.ref(d.db, 'baseball/market/items/' + id);
  const yes = async (t, p) => { try{ await p; check('규칙 허락: ' + t, true); }catch(e){ check('규칙 허락: ' + t, false, String(e)); } }, no = async (t, p) => { try{ await p; check('규칙 막음: ' + t, false, '허락됨'); }catch(e){ check('규칙 막음: ' + t, /PERMISSION/i.test(e.code || e.message), String(e)); } };
  await yes('팔기 올리기', R.set(ref(a, 'a1'), base)); await yes('카드로 바꾸기 올리기', R.set(ref(a, 'a2'), { ...base, k:'swap', wc:'y1', p:0, g:50 })); await yes('등급으로 바꾸기 올리기', R.set(ref(a, 'a3'), { ...base, k:'swap', wg:'S', p:10 })); await yes('빌려주기 올리기', R.set(ref(a, 'a4'), { ...base, k:'loan', d:3, p:0 })); await yes('빌려주기 둘째', R.set(ref(a, 'a5'), { ...base, k:'loan', d:3, p:5 })); await yes('팔기 둘째', R.set(ref(a, 'a6'), base));
  await no('계정 없는 사람이 올리기', R.set(ref(z, 'z1'), { ...base, by:uz })); await no('남의 이름으로 올리기', R.set(ref(b, 'b1'), base)); await no('이미 팔린 것으로 올리기', R.set(ref(a, 'b2'), { ...base, st:'sold', to:ub, tn:'나', ta:T })); await no('값 없는 팔기', R.set(ref(a, 'b3'), { ...base, p:0 })); await no('너무 큰 값', R.set(ref(a, 'b4'), { ...base, p:1000001 })); await no('조건 없는 바꾸기', R.set(ref(a, 'b5'), { ...base, k:'swap' })); await no('기간 없는 빌려주기', R.set(ref(a, 'b6'), { ...base, k:'loan' })); await no('모르는 칸', R.set(ref(a, 'b7'), { ...base, x:1 })); await no('지난 시각으로 올리기', R.set(ref(a, 'b8'), { ...base, at:5 })); await no('15일 빌려주기', R.set(ref(a, 'b9'), { ...base, k:'loan', d:15 }));
  const dl = { to:ub, tn:'나', ta:T };
  await no('내 것 내가 사기', R.update(ref(a, 'a1'), { ...dl, to:ua, st:'sold' })); await no('값을 바꿔 사기', R.update(ref(b, 'a1'), { ...dl, st:'sold', p:1 })); await no('카드를 바꿔 사기', R.update(ref(b, 'a1'), { ...dl, st:'sold', c:'zz' })); await no('계정 없이 사기', R.update(ref(z, 'a1'), { ...dl, to:uz, st:'sold' })); await no('남 대신 사기', R.update(ref(b, 'a1'), { ...dl, to:'other', st:'sold' })); await no('팔기를 빌리기로', R.update(ref(b, 'a1'), { ...dl, st:'lent' })); await no('산 시각 속이기', R.update(ref(b, 'a1'), { ...dl, ta:5, st:'sold' })); await no('남의 물건 내리기', R.update(ref(b, 'a1'), { st:'off' })); await no('지우기', R.remove(ref(a, 'a1')));
  await yes('사기', R.update(ref(b, 'a1'), { ...dl, st:'sold' })); await no('팔린 것 또 사기', R.update(ref(b, 'a1'), { ...dl, st:'sold' })); await no('팔린 것 내리기', R.update(ref(a, 'a1'), { st:'off' })); await no('팔린 것 다시 올리기', R.update(ref(a, 'a1'), { st:'open' }));
  await no('다른 카드로 바꾸기', R.update(ref(b, 'a2'), { ...dl, st:'sold', pc:'y2', pv:0 })); await no('카드 안 내고 바꾸기', R.update(ref(b, 'a2'), { ...dl, st:'sold' })); await yes('정한 카드로 바꾸기', R.update(ref(b, 'a2'), { ...dl, st:'sold', pc:'y1', pv:2 })); await yes('등급으로 바꾸기', R.update(ref(b, 'a3'), { ...dl, st:'sold', pc:'s1', pv:0, ps:true }));
  await yes('빌리기', R.update(ref(b, 'a4'), { ...dl, st:'lent' })); await no('주인이 먼저 거두기', R.update(ref(a, 'a4'), { st:'back' })); await no('빌린 날 늘리기', R.update(ref(b, 'a4'), { ta:T })); await yes('먼저 돌려주기', R.update(ref(b, 'a4'), { st:'back' })); await no('돌려준 것 또 빌리기', R.update(ref(b, 'a4'), { ...dl, st:'lent' })); await yes('내리기', R.update(ref(a, 'a5'), { st:'off' })); await no('내린 것 사기', R.update(ref(b, 'a5'), { ...dl, st:'lent' }));
  await aset('baseball/market/items/a6/at', Date.now() - 8 * DAY); await no('기한 지난 것 사기', R.update(ref(b, 'a6'), { ...dl, st:'sold' })); await yes('기한 지난 것 내리기', R.update(ref(a, 'a6'), { st:'off' }));
  const c = fb(); (await AU.createUserWithEmailAndPassword(c.auth, 'r3@a.com', 'abc123')); await R.set(ref(a, 'a7'), base); const both = await Promise.allSettled([R.update(ref(b, 'a7'), { ...dl, st:'sold' }), R.update(ref(c, 'a7'), { ...dl, to:c.auth.currentUser.uid, st:'sold' })]); check('규칙: 둘이 함께 사면 한 사람만', both.filter(x => x.status === 'fulfilled').length === 1);
  await aset('baseball/market', null); }

/* ---------- 2. 사고팔기·바꾸기·빌리기 ---------- */
const A = await device('판매자'), B = await device('구매자'), C = await device('셋째');
check('시장 열림', /트레이드 시장입니다/.test(await A.sync()), A.E('UI.S.q')); await B.sync(); await C.sync();
let s0 = sum(A, B, C);
{ const c = A.free('E'), nA = A.n(c), nB = B.n(c), cA = A.coin(), cB = B.coin(); A.E(`CLUB.cards['${c}'].lv = 2; clubSave()`);
  const lid = await A.put({ c, k:'sell', p:1234 }); check('올리면 카드가 맡겨짐', A.n(c) === nA - 1 && /내놓았습니다/.test(A.say()), A.say());
  await A.sync(); await A.sync(); check('여러 번 들어와도 한 번만 빠짐', A.n(c) === nA - 1);
  const t = await B.buy(lid); check('산 사람에게 카드와 강화 단계', B.n(c) === nB + 1 && B.card(c).lv === 2 && B.coin() === cB - 1234, [t, B.card(c), B.coin()]);
  await A.sync(); check('판 사람에게 코인', A.coin() === cA + 1234 && A.n(c) === nA - 1, A.coin()); await A.sync(); await B.sync(); check('두 번 받지 않음', A.coin() === cA + 1234 && B.coin() === cB - 1234); }
{ const c = A.free('R'), pay = B.free('E', 3), cA = A.coin(), cB = B.coin(), n = [A.n(c), B.n(c), A.n(pay), B.n(pay)];
  const lid = await A.put({ c, k:'swap', wc:pay, wg:null, dir:'give', p:300 }); check('얹어 줄 코인도 맡겨짐', A.coin() === cA - 300);
  const t = await B.buy(lid); await A.sync(); check('정한 카드로 바꾸고 코인을 얹음', A.n(c) === n[0] - 1 && B.n(c) === n[1] + 1 && A.n(pay) === n[2] + 1 && B.n(pay) === n[3] - 1 && A.coin() === cA - 300 && B.coin() === cB + 300, [t, A.coin(), B.coin()]); }
{ const c = A.free('N'), wg = B.E(`CARD['${B.free('E', 1)}'].letter`), cA = A.coin(), cB = B.coin(); const lid = await A.put({ c, k:'swap', wg, dir:'more', p:200 }); await B.sync(); B.E(`TMK.cur = TMK.items.find(r => r.id === '${lid}')`); const pay = B.E('tmkPays(TMK.cur)[0]'), n = [A.n(pay), B.n(pay)]; const t = await B.press(pay); await A.sync(); check('등급으로 바꾸고 코인을 더 받음', A.n(pay) === n[0] + 1 && B.n(pay) === n[1] - 1 && A.coin() === cA + 200 && B.coin() === cB - 200, t); }
check('카드와 코인의 합이 그대로', JSON.stringify(sum(A, B, C)) === JSON.stringify(s0), [s0, sum(A, B, C)]);
let loanC, loanL;
{ const c = loanC = A.E(`CARD_LEG.find(x => CARD[x].kind === 'b' && !CLUB.cards[x])`); A.E(`clubGive('${c}'); CLUB.cards['${c}'].lv = 1; clubSave()`); s0 = sum(A, B, C); const cA = A.coin(), cB = B.coin();
  const lid = loanL = await A.put({ c, k:'loan', d:3, p:500 }); check('빌려주려고 내놓으면 못 씀', A.n(c) === 0); const t = await B.buy(lid); const o = B.card(c); check('빌림: 단계와 기한', o && o.lv === 1 && o.loan && Math.abs(o.loan.due - Date.now() - 3 * DAY) < 60000 && B.coin() === cB - 500, [t, o]);
  await A.sync(); check('빌려준 값', A.coin() === cA + 500 && A.n(c) === 0 && /빌려준|빌렸습니다/.test(A.say() + A.E('CLUB.log[0]')));
  check('빌린 카드는 팔기·강화·재료·시장이 안 됨', B.E(`/빌린/.test(sellCard('${c}')) && /빌린/.test(upgrade('${c}', 'coin')) && matAvail('${c}', null) === 0 && /빌린/.test(tmkNoGo('${c}')) && !!upgradeWith('${c}', {}).err`) && !!B.card(c));
  B.E(`(() => { const i = CLUB.bat.findIndex(b => b.pos === 'DH'); clubPut({ k:'b', i }, '${c}'); })()`); check('빌린 카드는 명단에 넣어 경기에 나감', B.E(`inRoster('${c}') && clubRoster().R.bat.some(p => p.id === '${c}')`), B.E(`legBlock('${c}')`)); await B.E('cloudSync()'); }

/* ---------- 3. 겹침과 끊김 ---------- */
{ const c = A.free('E', 2), lid = await A.put({ c, k:'sell', p:700 }); await B.sync(); await C.sync(); const n = [B.n(c), C.n(c)], k = [B.coin(), C.coin()]; for(const d of [B, C]) d.E(`TMK.cur = TMK.items.find(r => r.id === '${lid}')`);
  const r = await Promise.all([B.press(), C.press()]); const got = [B.n(c) - n[0], C.n(c) - n[1]]; check('두 사람이 함께 눌러도 한 사람만 사고, 못 산 사람은 그대로', got[0] + got[1] === 1 && (B.coin() - k[0]) + (C.coin() - k[1]) === -700 && r.some(x => /먼저 거래/.test(x)), [r, got]); await A.sync(); }
{ // 서버에는 팔렸는데 기기에 적기 전에 꺼짐
  const c = A.free('R', 1), lid = await A.put({ c, k:'sell', p:400 }), st = B.snap(), n = B.n(c), k = B.coin(); await B.buy(lid); B.load({ ...st }); check('꺼졌다 켠 것처럼 되돌림', B.n(c) === n && B.coin() === k); await B.sync(); check('다시 들어오면 카드와 값이 한 번 맞춰짐', B.n(c) === n + 1 && B.coin() === k - 400, [B.n(c), B.coin()]); await A.sync(); }
{ // 올리는 도중 꺼짐
  await A.sync(); await A.E('cloudSync()'); const c = A.free('R', 2), st = A.snap(), n = A.n(c); await A.put({ c, k:'sell', p:410 }); A.load(st); check('올린 뒤 되돌리면 카드가 잠깐 보임', A.n(c) === n); await A.sync(); check('다시 들어오면 맡긴 카드가 빠짐', A.n(c) === n - 1); await A.E('cloudSync()'); }
{ // 한 계정 두 기기: 옛 구단이 든 기기
  const c = A.free('N', 3); await A.E('cloudSync()'); const A2 = await device('판매자', { store: A.snap() }); await A2.sync(); const n = A2.n(c); const lid = await A.put({ c, k:'sell', p:300 }); await A.E('cloudSync()'); await A2.sync(); check('다른 기기에도 맡긴 것이 보임 (묻지 않고 이어짐)', A2.n(c) === n - 1 && !A2.E('!!CLOUD.conflict') && A2.E('tmkOpenMine().length') >= 1, [A2.n(c), A2.E('UI.S.q')]);
  // 두 기기에서 따로 바뀜: A2가 옛 구단에서 그 카드를 팔아 버림
  const c2 = A.free('N', 4), old = A2.snap(); const l2 = await A.put({ c:c2, k:'sell', p:350 }); await A.E('cloudSync()'); A2.load(old); A2.E(`sellCard('${c2}')`); const k2 = A2.coin(); A2.E(`CLOUD.conflict = null; CLOUD.lastAt = 0`); await A2.E('cloudSync()'); check('서로 다르면 어느 구단을 쓸지 물음', A2.E('!!CLOUD.conflict'));
  const loc = A2.snap(); await aset('baseball/saves/' + A.uid + '/club', JSON.parse(JSON.stringify(loc.bb_club))); await aset('baseball/saves/' + A.uid + '/coin', loc.bb_coin); A2.E('CLOUD.conflict = null'); await A2.sync(); await A2.sync();
  const it = await aget('baseball/market/items/' + l2); check('이미 써 버린 카드의 물건은 저절로 내려감 (카드가 두 장이 되지 않음)', it.st === 'off' && A2.n(c2) === 0 && A2.coin() === k2, [it.st, A2.n(c2), A2.coin() - k2]);
  // 먼저 팔린 뒤에 들어온 때: 값을 주지 않음
  const c3 = A2.free('N', 2), old3 = A2.snap(), l3 = await A2.put({ c:c3, k:'sell', p:360 }); await C.buy(l3); A2.load(old3); A2.E(`sellCard('${c3}')`); const k3 = A2.coin(); await A2.E('cloudSync()'); A2.E('CLOUD.conflict = null'); await aset('baseball/saves/' + A.uid + '/club', A2.snap().bb_club); await aset('baseball/saves/' + A.uid + '/coin', A2.snap().bb_coin); await A2.sync(); check('써 버린 카드가 팔렸으면 값을 또 받지 않음', A2.coin() === k3 && A2.n(c3) === 0, [A2.coin() - k3]);
  A.load(A2.snap()); A.E('CLOUD.conflict = null'); await A.sync(); }
{ // 내리기와 사기가 겹침
  const c = A.free('R', 3), lid = await A.put({ c, k:'sell', p:420 }); await B.sync(); await A.sync(); const s = sum(A, B, C); B.E(`TMK.cur = TMK.items.find(r => r.id === '${lid}')`); await Promise.all([B.press(), A.off(lid)]); await A.sync(); await B.sync(); const e = sum(A, B, C), st = (await aget('baseball/market/items/' + lid)).st; check(`내리기와 사기가 겹쳐도 하나만 됨 (${st})`, e.n === s.n + 1 && e.coin === s.coin, [s, e, st]); }
{ // 얹을 코인까지 맡기고 내리기, 기한 지나기
  const c = A.free('E', 1), n = A.n(c), k = A.coin(), lid = await A.put({ c, k:'swap', wg:'SS', dir:'give', p:900 }); await A.off(lid); check('내리면 카드와 코인이 돌아옴', A.n(c) === n && A.coin() === k, [A.n(c), A.coin() - k]); const l2 = await A.put({ c, k:'sell', p:500 }); await aset(`baseball/market/items/${l2}/at`, Date.now() - 8 * DAY + 1000); await B.sync(); check('기한이 지난 물건은 안 보임', !B.E(`TMK.items.some(r => r.id === '${l2}')`)); A.E(`CLUB.made = Date.now() - 30 * ${DAY}; clubSave()`); await A.sync(); check('기한이 지나면 돌아옴', A.n(c) === n, A.n(c)); }

/* ---------- 4. 빌려준 카드가 돌아옴 ---------- */
{ const c = loanC; await aset(`baseball/market/items/${loanL}/ta`, Date.now() - 3 * DAY - 1000); await A.sync(); check('빌린 사람이 꺼져 있어도 기한이 지나면 주인에게 돌아옴', A.n(c) === 1 && A.card(c).lv === 1, A.card(c)); await A.sync(); check('한 번만 돌아옴', A.n(c) === 1);
  check('빌린 사람 기기에는 아직 있음', !!B.card(c)); B.E(`CLUB.cards['${c}'].loan.due = Date.now() - 1`); B.E('clubRoster()'); check('인터넷 없이도 기한이 되면 명단에서 빠지고 빈자리를 채움', !B.card(c) && B.ok(), B.card(c)); await B.sync(); check('서버와 맞춰도 그대로', !B.card(c)); }
{ const c = A.free('E', 0), lid = await A.put({ c, k:'loan', d:7, p:0 }); const has = B.n(c); if(has) B.E(`CLUB.cards['${c}'] && !inRoster('${c}') && delete CLUB.cards['${c}']; clubSave()`); if(!B.n(c)){ await B.buy(lid); B.E(`dupKeep('${c}')`); B.E(`tmkBack('${lid}')`); await B.idle(); await A.sync(); check('먼저 돌려주면 주인에게 가고, 그사이 얻은 같은 카드는 내 것으로 남음', A.n(c) >= 1 && B.n(c) === 1 && !B.card(c).loan, [A.n(c), B.card(c)]); } else console.log('건너뜀: 이미 가진 카드'); }
{ const c = A.E(`Object.keys(CLUB.cards).find(x => inRoster(x))`); A.E(`dupKeep('${c}')`); const o = A.card(c), lid = await A.put({ c, k:'sell', p:610 }); check('모아 둔 같은 카드를 내놓으면 내 카드와 명단은 그대로', A.card(c).mat === o.mat - 1 && A.card(c).lv === o.lv && A.E(`inRoster('${c}')`)); await A.off(lid); check('내리면 재료로 돌아옴', A.card(c).mat === o.mat); }
{ A.E('coinAdd(-coins() + 100)'); const c = C.free('E'), lid = await C.put({ c, k:'sell', p:5000 }); const t = await A.buy(lid); check('코인이 모자라면 못 삼', /모자랍니다/.test(t) && A.coin() === 100, t); await C.off(lid); }
check('명단이 모두 온전함 (같은 선수 한 명, 가진 카드만)', A.ok() && B.ok() && C.ok());

/* ---------- 5. 계정 없음 · 다른 계정 · 규칙 게시 전 ---------- */
{ C.w.localStorage.setItem('bb_acc', 'null'); C.E(`TMK.at = 0; go(tmkHome, 'key')`); check('계정이 없으면 안내', /계정이 있어야/.test(C.E('UI.S.q'))); C.w.localStorage.setItem('bb_acc', '{"id":"셋째"}'); C.E(`CLUB.tmkOwn = 'zz'; TMK.at = 0; go(tmkHome, 'key')`); await C.idle(); check('다른 계정에서 거래하던 구단이면 막음', /다른 계정에서/.test(C.E('UI.S.q')), C.E('UI.S.q')); C.E(`CLUB.tmkOwn = '${C.uid}'; tmkReset()`);
  C.E(`TMK.db = { ...TMK_REAL, q: async () => { throw Object.assign(new Error('x'), { code:'PERMISSION_DENIED' }); } }; go(tmkHome, 'key')`); await C.idle(); check('규칙을 게시하기 전에는 기다리는 화면, 구단은 그대로', /문을 열기 전/.test(C.E('UI.S.q')) && C.ok(), C.E('UI.S.q')); C.E(`go(clubHomeScreen, 'key')`); check('구단 첫 화면도 그대로 열림', /무엇을 할까요/.test(C.E('UI.S.q')), C.E('UI.S.q')); }
if(errs.length){ bad++; console.log('오류', [...new Set(errs)].slice(0, 6).join('\n')); }
console.log(bad ? `실패 ${bad}개 (통과 ${nOk})` : `모두 통과 (${nOk}개)`); process.exit(bad ? 1 : 0);

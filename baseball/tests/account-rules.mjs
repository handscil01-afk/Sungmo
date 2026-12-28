// 계정 합치기 서버 규칙 시험 (에뮬레이터, account.mjs와 같은 방법으로 실행): 남이 합치기·잘못된 합·두 번 합치기·지우기를 막는지
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously, createUserWithEmailAndPassword, signInWithEmailAndPassword, EmailAuthProvider, linkWithCredential, signOut } from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator, ref, set, get, update, serverTimestamp } from 'firebase/database';
const NS = 'handscil-sports-default-rtdb', DBH = 'http://127.0.0.1:9000';
const admin = async (path, val) => { const r = await fetch(`${DBH}/${path}.json?ns=${NS}`, { method:'PUT', headers:{ Authorization:'Bearer owner' }, body:JSON.stringify(val) }); if(!r.ok) throw new Error(await r.text()); };
const aget = async path => (await fetch(`${DBH}/${path}.json?ns=${NS}`, { headers:{ Authorization:'Bearer owner' } })).json();
let n = 0;
function dev(){ const app = initializeApp({ apiKey:'x', projectId:'handscil-sports', databaseURL:`${DBH}?ns=${NS}` }, 'd' + (n++)); const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings:true }); const db = getDatabase(app); connectDatabaseEmulator(db, '127.0.0.1', 9000); return { app, auth, db }; }
const ok = async (name, p) => { try{ await p; console.log('PASS', name); }catch(e){ console.log('FAIL', name, e.code || e.message); } };
const no = async (name, p) => { try{ await p; console.log('FAIL(allowed)', name); }catch(e){ console.log(/PERMISSION/i.test(e.code || e.message) ? 'PASS' : 'FAIL?', 'denied', name, e.code || ''); } };
const row = (w, l, d, r) => ({ name:'조원석', w, l, d, g:w + l + d, r, last:'1234/1234567890', at:1 });
const mail = 'u' + Buffer.from('조원석').toString('hex') + '@handscil-sports.firebaseapp.com';
// 1) 기기1: 익명 → 계정 만들기 (uid 그대로)
const d1 = dev(); const a1 = (await signInAnonymously(d1.auth)).user.uid;
await admin(`baseball/players/${a1}`, row(5, 3, 0, 1040));
const linked = await linkWithCredential(d1.auth.currentUser, EmailAuthProvider.credential(mail, '123456'));
console.log(linked.user.uid === a1 ? 'PASS link keeps uid' : 'FAIL link uid'); const U = a1;
// 2) 기기2: 익명 기록 있음 → vouch → 로그인 → 합치기
const d2 = dev(); const A = (await signInAnonymously(d2.auth)).user.uid;
await admin(`baseball/players/${A}`, row(2, 4, 1, 980)); await admin(`baseball/players_c/${A}`, row(1, 0, 0, 1016));
// 남이 합치기 시도 (vouch 없음)
const d3 = dev(); const X = (await createUserWithEmailAndPassword(d3.auth, 'x@handscil-sports.firebaseapp.com', '123456')).user.uid;
await no('stranger merged/A without vouch', set(ref(d3.db, `baseball/merged/${A}`), X));
await no('stranger delete players/A', set(ref(d3.db, `baseball/players/${A}`), null));
await ok('A vouch to U email', set(ref(d2.db, `baseball/vouch/${A}`), { to: mail, at: serverTimestamp() }));
await no('stranger merged/A with vouch to U', set(ref(d3.db, `baseball/merged/${A}`), X));
await signInWithEmailAndPassword(d2.auth, mail, '123456');
console.log(d2.auth.currentUser.uid === U ? 'PASS login uid' : 'FAIL login uid');
const mk = (P, me, a, rr) => ({ ...me, w:me.w + a.w, l:me.l + a.l, d:me.d + a.d, g:me.g + a.g, r:rr, mf:A, at:serverTimestamp() });
const me = await aget(`baseball/players/${U}`), aa = await aget(`baseball/players/${A}`), ac = await aget(`baseball/players_c/${A}`);
// 잘못된 합: 거부
await no('bad sum', update(ref(d2.db, 'baseball'), { [`players/${U}`]: { ...mk('players', me, aa, me.r), w: me.w + aa.w + 1, g: me.g + aa.g + 1 }, [`merged/${A}`]: U, [`players/${A}`]: null }));
await no('r from nowhere', update(ref(d2.db, 'baseball'), { [`players/${U}`]: mk('players', me, aa, 3000), [`merged/${A}`]: U, [`players/${A}`]: null }));
await ok('merge both boards', update(ref(d2.db, 'baseball'), { [`players/${U}`]: mk('players', me, aa, me.r), [`players_c/${U}`]: { ...ac, mf:A, at:serverTimestamp() }, [`merged/${A}`]: U, [`players/${A}`]: null, [`players_c/${A}`]: null }));
console.log('U row', JSON.stringify(await aget(`baseball/players/${U}`)), 'A row', JSON.stringify(await aget(`baseball/players/${A}`)), 'Uc', JSON.stringify(await aget(`baseball/players_c/${U}`)));
await no('merge again', update(ref(d2.db, 'baseball'), { [`players/${U}`]: mk('players', me, aa, me.r), [`merged/${A}`]: U }));
// 기록 없는 계정에 합치기 (U2 줄 없음) + 점수는 A 것
const d4 = dev(); const B = (await signInAnonymously(d4.auth)).user.uid; await admin(`baseball/players/${B}`, row(3, 1, 0, 1050));
const mail2 = 'u' + Buffer.from('미카엘').toString('hex') + '@handscil-sports.firebaseapp.com';
const d5 = dev(); const U2 = (await createUserWithEmailAndPassword(d5.auth, mail2, '654321')).user.uid;
await ok('B vouch', set(ref(d4.db, `baseball/vouch/${B}`), { to: mail2, at: serverTimestamp() }));
await signInWithEmailAndPassword(d4.auth, mail2, '654321');
const bb = await aget(`baseball/players/${B}`);
await ok('merge into empty account', update(ref(d4.db, 'baseball'), { [`players/${U2}`]: { ...bb, mf:B, at:serverTimestamp() }, [`merged/${B}`]: U2, [`players/${B}`]: null }));
await no('self row delete without merge', set(ref(d4.db, `baseball/players/${U2}`), null));
process.exit(0);

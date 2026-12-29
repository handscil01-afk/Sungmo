// 계정 구단 저장 시험: account.mjs와 같은 방법으로 실행 (firebase emulators:exec … "node baseball/tests/cloud.mjs")
// 계정 구단 저장(cloud.js) 시험: 에뮬레이터 + 진짜 SDK. 폰 먼저·PC 먼저·둘 다 구단 있음·동시에 바뀜·규칙
import fs from 'fs'; import vm from 'vm';
import { initializeApp } from 'firebase/app';
import * as AU from 'firebase/auth';
import * as R from 'firebase/database';
const NS = 'handscil-sports-default-rtdb', DBH = 'http://127.0.0.1:9000';
const aget = async path => (await fetch(`${DBH}/${path}.json?ns=${NS}`, { headers:{ Authorization:'Bearer owner' } })).json();
const SRC = ['account.js', 'cloud.js'].map(f => fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8').replace(/^const /gm, 'var ').replace(/^'use strict';/, '')).join('\n');
let n = 0;
async function device(name, club){
  const app = initializeApp({ apiKey:'x', projectId:'handscil-sports', databaseURL:`${DBH}?ns=${NS}` }, 'c' + (n++));
  const auth = AU.getAuth(app); AU.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings:true });
  const db = R.getDatabase(app); R.connectDatabaseEmulator(db, '127.0.0.1', 9000);
  const store = {}, log = [];
  const ctx = { console, TextEncoder, TextDecoder, Error, Promise, String, Object, Uint8Array, parseInt, JSON, Date, setTimeout:(f) => 0, clearTimeout(){},
    SET:{ name:'' }, saveSet(){}, TEST:false, NET:{ on:false }, josa:(w, a) => w + a, netErr: e => 'NET:' + (e.code || e.message),
    speak: t => log.push('speak:' + t), stay: t => log.push('stay:' + t), go: (f, v, say) => { ctx.UI.make = f; log.push('go:' + (f.name || 'anon') + (say && say.length ? ' | ' + say.join(' ') : '')); },
    UI:{ make:null }, onlineHome(){}, homeScreen(){}, clubHomeScreen(){ const g = ctx.cloudGate(); return g || { q:'home' }; },
    rkQ: () => [], rankSync: async () => {}, rkName: s => s || '이름 없음', rkPid: () => 'pid' + name,
    RK:{ uid:null, vs:{}, vsAt:{}, done:{}, bd:{ n:{}, c:{} } }, FB:null, CLUB:null, window:null };
  ctx.ls = { get:(k, d) => k in store ? JSON.parse(store[k]) : d, set:(k, v) => { store[k] = JSON.stringify(v); if((k === 'bb_club' || k === 'bb_coin') && ctx.cloudDirty) ctx.cloudDirty(); } };
  ctx.clubLoad = () => { ctx.CLUB = ctx.ls.get('bb_club', null); };
  ctx.fbInit = async () => { if(ctx.FB) return ctx.FB; const user = auth.currentUser || (await AU.signInAnonymously(auth)).user; ctx.accSync(user); ctx.FB = { R, db, AU, auth, uid:user.uid, TS:R.serverTimestamp() }; return ctx.FB; };
  ctx.RKDB = { async uid(){ return (await ctx.fbInit()).auth.currentUser.uid; }, ts(){ return R.serverTimestamp(); },
    async get(p){ return (await R.get(R.ref(db, 'baseball/' + p))).val(); }, async set(p, v){ await R.set(R.ref(db, 'baseball/' + p), v); }, async update(o){ await R.update(R.ref(db, 'baseball'), o); } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  if(club){ store.bb_club = JSON.stringify(club); store.bb_coin = JSON.stringify({ n: club.coin }); ctx.clubLoad(); }
  ctx.log = log; ctx.store = store; ctx.auth = auth;
  ctx.run = async (mode, id, pw) => { Object.assign(ctx.ACC, { mode, id, pw, old:'', force:false }); log.length = 0; await ctx.fbInit(); await ctx.accRun('click'); return log.join(' / '); };
  ctx.change = c => { const k = ctx.ls.get('bb_club'); k.cards[c] = 1; ctx.ls.set('bb_club', k); };
  return ctx;
}
const club = (name, ids, coin) => ({ v:1, name, cards:Object.fromEntries(ids.map(i => [i, 1])), bat:[], coin });
const check = (t, c, x = '') => console.log(c ? 'PASS' : 'FAIL', t, typeof x === 'string' ? x.slice(0, 160) : JSON.stringify(x).slice(0, 160));
const cname = d => d.ls.get('bb_club', null) && d.ls.get('bb_club').name;
// A) 폰 먼저: 폰에 구단 → 계정 만들기(올림) → PC(구단 없음) 로그인 → 받음
let ph = await device('ph', club('폰구단', ['a', 'b', 'c'], 500));
let out = await ph.run('new', 'chief1', 'abc123');
check('A phone create pushes', /이 기기 구단을 계정에 저장했습니다/.test(out), out);
let pc = await device('pc');
out = await pc.run('in', 'chief1', 'abc123');
check('A pc login pulls', /계정에 저장된 구단을 불러왔습니다/.test(out) && cname(pc) === '폰구단' && pc.ls.get('bb_coin').n === 500, out);
// 폰에서 바뀜 → 폰 올림 → PC가 구단에 들어가면 받음
ph.change('d'); await ph.cloudSync();
pc.CLOUD.lastAt = 0; pc.CLUB = pc.ls.get('bb_club'); pc.clubHomeScreen(); await pc.CLOUD.busy;
check('A later change reaches pc', Object.keys(pc.ls.get('bb_club').cards).length === 4);
// B) PC 먼저: PC(구단 없음) 계정 만들기 → 폰(구단 있음) 로그인 → 올림 → PC 내 구단 → 대기 화면 뒤 받음
pc = await device('pc2'); out = await pc.run('new', 'chief2', 'abc123');
check('B pc create (no club) says nothing about club', !/구단/.test(out), out);
ph = await device('ph2', club('폰구단2', ['x', 'y'], 300));
out = await ph.run('in', 'chief2', 'abc123'); check('B phone login pushes', /이 기기 구단을 계정에 저장했습니다/.test(out), out);
pc.CLOUD.lastAt = 0; pc.UI.make = pc.clubHomeScreen; const scr = pc.clubHomeScreen(); check('B pc shows wait screen', /불러오는 중/.test(scr.q || ''), scr.q);
await pc.CLOUD.busy; await new Promise(r => setTimeout(r, 50));
check('B pc got phone club', cname(pc) === '폰구단2' && pc.log.some(l => /go:clubHomeScreen/.test(l)), pc.log.join(' / '));
// C) 둘 다 구단: PC Q 계정 만들기 → 폰 P 로그인 → 고르기, 아무것도 안 덮음
pc = await device('pc3', club('PC구단', ['q1'], 100)); out = await pc.run('new', 'chief3', 'abc123');
ph = await device('ph3', club('폰구단3', ['p1', 'p2', 'p3'], 900));
out = await ph.run('in', 'chief3', 'abc123'); check('C phone login conflict', /서로 다른 구단/.test(out), out);
let sv = await aget('baseball/saves/' + pc.auth.currentUser.uid);
check('C nothing overwritten', JSON.parse(sv.club).name === 'PC구단' && cname(ph) === '폰구단3');
const pick = ph.clubHomeScreen(); check('C phone club home asks', /구단 고르기/.test(pick.q) && pick.opts.length === 3, pick.note);
ph.change('p4'); check('C local change while undecided does not push', JSON.parse((await aget('baseball/saves/' + pc.auth.currentUser.uid)).club).name === 'PC구단');
pick.opts[1].act('click'); await new Promise(r => setTimeout(r, 800));
sv = await aget('baseball/saves/' + pc.auth.currentUser.uid);
check('C push phone club, server keeps prev', JSON.parse(sv.club).name === '폰구단3' && JSON.parse(sv.prev.club).name === 'PC구단', Object.keys(sv));
const r3 = await pc.cloudSync(); check('C pc pulls phone club + backup', r3 === 'pulled' && cname(pc) === '폰구단3' && pc.ls.get('bb_club_bak').club.name === 'PC구단', r3);
// D) 두 기기가 따로 바뀜 → 고르기
pc.change('z1'); ph.change('z2'); const rp = await ph.cloudSync(); const rc = await pc.cloudSync();
check('D both changed: first pushes, second conflicts', rp === 'pushed' && rc === 'conflict', [rp, rc]);
const pk = pc.clubHomeScreen(); pk.opts[0].act('click');
check('D pick account club', cname(pc) === '폰구단3' && pc.ls.get('bb_club').cards.z2 && !pc.ls.get('bb_club').cards.z1 && pc.ls.get('bb_club_bak').club.cards.z1);
// E) 규칙
const anon = await device('an'); await anon.fbInit(); const au = anon.auth.currentUser.uid;
try{ await anon.RKDB.set('saves/' + au, { club:'{}', coin:'{}', at:R.serverTimestamp() }); check('E anon cannot save', false); }catch(e){ check('E anon cannot save', /PERMISSION/i.test(e.code || e.message)); }
try{ await anon.RKDB.get('saves/' + pc.auth.currentUser.uid); check('E others cannot read', false); }catch(e){ check('E others cannot read', /PERMISSION/i.test(e.code || e.message)); }
// F) 나가기 뒤에는 올리지 않음
out = await ph.run('out'); ph.change('after'); const rf = await ph.cloudSync(); check('F after logout off', rf === 'off', rf);
process.exit(0);

// 계정 시험: Firebase 에뮬레이터(데이터베이스 9000, 인증 9099)를 켜 둔 채로, firebase·firebase-tools가 설치된 곳에서 실행함.
//   firebase emulators:exec --only database,auth --project handscil-sports "node baseball/tests/account.mjs"  (database.rules는 sports-day/database.rules.json)
// js/account.js를 진짜 Firebase SDK(npm firebase)와 함께 돌려 아이디·이메일 계정 만들기, 같은 아이디 거부, 틀린 비밀번호, 다른 기기 기록 합치기,
// 비밀번호 바꾸기·찾기(메일 링크), 복구 이메일 등록, 나가기, 합치기 다시 하기를 확인함.
import fs from 'fs'; import vm from 'vm';
import { initializeApp } from 'firebase/app';
import * as AU from 'firebase/auth';
import * as R from 'firebase/database';
const NS = 'handscil-sports-default-rtdb', DBH = 'http://127.0.0.1:9000';
const admin = async (path, val) => { const r = await fetch(`${DBH}/${path}.json?ns=${NS}`, { method:'PUT', headers:{ Authorization:'Bearer owner' }, body:JSON.stringify(val) }); if(!r.ok) throw new Error(await r.text()); };
const aget = async path => (await fetch(`${DBH}/${path}.json?ns=${NS}`, { headers:{ Authorization:'Bearer owner' } })).json();
let n = 0;
async function device(name){
  const app = initializeApp({ apiKey:'x', projectId:'handscil-sports', databaseURL:`${DBH}?ns=${NS}` }, 'dev' + (n++));
  const auth = AU.getAuth(app); AU.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings:true });
  const db = R.getDatabase(app); R.connectDatabaseEmulator(db, '127.0.0.1', 9000);
  const store = {}, log = [];
  const ctx = { console, TextEncoder, TextDecoder, Error, Promise, String, Object, Uint8Array, parseInt, JSON,
    ls:{ get:(k, d) => k in store ? JSON.parse(store[k]) : d, set:(k, v) => { store[k] = JSON.stringify(v); } },
    SET:{ name:'' }, saveSet(){}, TEST:false, NET:{ on:false }, josa:(w, a, b) => w + a, netErr: e => 'NET:' + (e.code || e.message),
    speak: t => log.push('speak:' + t), stay: t => log.push('stay:' + t), go: (f, v, say) => { log.push('go:' + (f.name || 'anon') + (say && say.length ? ' | ' + say.join(' ') : '')); },
    onlineHome(){}, rkQ: () => [], rankSync: async () => {}, rkName: s => s || '이름 없음', rkPid: () => 'pid' + name,
    RK:{ uid:null, vs:{}, vsAt:{}, done:{}, bd:{ n:{}, c:{} } }, FB:null };
  ctx.fbInit = async () => {
    if(ctx.FB) return ctx.FB;
    const user = auth.currentUser || (await AU.signInAnonymously(auth)).user;
    ctx.accSync(user);
    ctx.FB = { R, db, AU, auth, uid:user.uid, TS:R.serverTimestamp() }; return ctx.FB;
  };
  ctx.RKDB = { async uid(){ return (await ctx.fbInit()).auth.currentUser.uid; }, ts(){ return R.serverTimestamp(); },
    async get(p){ return (await R.get(R.ref(db, 'baseball/' + p))).val(); }, async set(p, v){ await R.set(R.ref(db, 'baseball/' + p), v); },
    async update(o){ await R.update(R.ref(db, 'baseball'), o); } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL('../js/account.js', import.meta.url), 'utf8').replace(/^const /gm, 'var ').replace(/^'use strict';/, ''), ctx);
  ctx.log = log; ctx.store = store; ctx.auth = auth;
  ctx.run = async (mode, id, pw, old) => { Object.assign(ctx.ACC, { mode, id, pw, old:old || '', force:false }); log.length = 0; await ctx.accRun('click'); return log.join(' / '); };
  return ctx;
}
const require_src = fs.readFileSync(new URL('../js/account.js', import.meta.url), 'utf8').replace(/^const /gm, 'var ').replace(/^'use strict';/, '');
const row = (w, l, d, r, last = '1234/1234567890') => ({ name:'조원석', w, l, d, g:w + l + d, r, last, at:1 });
const check = (name, cond, extra = '') => console.log(cond ? 'PASS' : 'FAIL', name, extra);
// 기기1: 기록 있는 익명 → 계정 만들기
const d1 = await device('1'); const F1 = await d1.fbInit(); const u1 = F1.uid;
await admin(`baseball/players/${u1}`, row(5, 3, 0, 1040));
let out = await d1.run('new', '조원석', 'abc123');
check('create', /계정 조원석/.test(out) && d1.accCur() === '조원석' && d1.auth.currentUser.uid === u1, out);
check('name set', d1.SET.name === '조원석');
out = await d1.run('new', '조원석', 'abc123'); check('create again refused', /이미 계정/.test(out), out);
// 기기2: 같은 아이디로 만들려 하면 거부
const d2 = await device('2'); await d2.fbInit();
out = await d2.run('new', '조원석', 'zzz999'); check('dup id refused', /이미 다른 계정이 쓰는/.test(out), out);
// 기기2: 기록 있음 → 틀린 비밀번호
const u2 = d2.FB.uid; await admin(`baseball/players/${u2}`, row(2, 4, 1, 980)); await admin(`baseball/players_c/${u2}`, row(1, 0, 0, 1016));
out = await d2.run('in', '조원석', 'wrong1'); check('wrong pw', /맞지 않습니다/.test(out) && d2.auth.currentUser.uid === u2 && d2.ACC.step === 'id', out);
// 바른 비밀번호 → 합치기
out = await d2.run('in', '조원석', 'abc123');
const P = await aget(`baseball/players/${u1}`), PC = await aget(`baseball/players_c/${u1}`), old = await aget(`baseball/players/${u2}`);
check('login+merge', /7경기 기록을 계정에 합쳤습니다/.test(out) && d2.auth.currentUser.uid === u1, out);
check('sums', P.w === 7 && P.l === 7 && P.d === 1 && P.g === 15 && P.r === 1040 && old === null && PC && PC.g === 1 && PC.r === 1016, JSON.stringify(P));
check('RK reset', d2.RK.uid === null && d2.FB.uid === u1);
// 기기3: 기록 없음 → 로그인만
const d3 = await device('3'); await d3.fbInit();
out = await d3.run('in', ' 조 원석 ', 'abc123'); check('login no records (spaces ignored)', /들어왔습니다\.$/.test(out) && d3.auth.currentUser.uid === u1, out);
// 비밀번호 바꾸기: 틀린 지금 비밀번호, 바른 것
out = await d3.run('pw', '조원석', 'new777', 'nope00'); check('pw change wrong old', /지금 비밀번호가 맞지 않습니다/.test(out), out);
out = await d3.run('pw', '조원석', 'new777', 'abc123'); check('pw change', /바꿨습니다/.test(out), out);
// 나가기 → 새 익명
out = await d3.run('out'); check('logout', /나갔습니다/.test(out) && d3.auth.currentUser.isAnonymous && d3.accCur() === '' && d3.FB.uid !== u1, out);
// 예전 비밀번호로는 못 들어감, 새 비밀번호로 들어감
out = await d3.run('in', '조원석', 'abc123'); check('old pw refused', /맞지 않습니다/.test(out), out);
out = await d3.run('in', '조원석', 'new777'); check('new pw ok', /들어왔습니다/.test(out), out);
// 영어 아이디·잘못된 아이디
const d4 = await device('4'); await d4.fbInit();
check('bad id', !d4.accOkId('a') && !d4.accOkId('조원석!') && d4.accOkId('mikael7') && d4.accOkId(d4.accNorm('Mikael 7')));
check('id roundtrip', d4.accIdOf(d4.accEmail('관악구')) === '관악구' && d4.accIdOf(d4.accEmail('Mikael')) === 'mikael');
// 합치기 중 실패 → 다시 해 보기 (bb_accm)
const d5 = await device('5'); await d5.fbInit(); const u5 = d5.FB.uid; await admin(`baseball/players/${u5}`, row(1, 1, 0, 1000));
d5.accMerge = async () => { throw new Error('offline'); };
out = await d5.run('in', '조원석', 'new777'); check('merge fail message', /아직 합치지 못했습니다/.test(out) && d5.ls.get('bb_accm', null).a === u5, out);
// 다시 해 보기: 진짜 accMerge로
const real = await device('6'); d5.accMerge = real.accMerge; // 같은 코드 (d5 맥락이 아님) → d5 맥락에서 다시 정의
vm.runInContext(require_src, d5);
await d5.accRetryMerge(); await new Promise(r => setTimeout(r, 1500));
const P2 = await aget(`baseball/players/${u1}`), o5 = await aget(`baseball/players/${u5}`);
check('retry merge', P2.g === 17 && o5 === null && d5.ls.get('bb_accm', null) === null, JSON.stringify(P2));
out = await d3.run('new', '관악', 'abc123'); check('create while logged in', /이미 계정으로 들어와 있습니다/.test(out) && !/NET:/.test(out), out);

// ===== 이메일 계정 =====
const OOB = async () => (await (await fetch('http://127.0.0.1:9099/emulator/v1/projects/handscil-sports/oobCodes')).json()).oobCodes;
const e1 = await device('e1'); await e1.fbInit(); const ue1 = e1.FB.uid; await admin(`baseball/players/${ue1}`, row(1, 0, 0, 1016));
out = await e1.run('new', 'Mikael@Example.com', 'mail123'); check('create with email', /mikael@example\.com/.test(out) && e1.accCur() === 'mikael@example.com' && e1.SET.name === '' && /비밀번호 찾기/.test(out), out);
const e2 = await device('e2'); await e2.fbInit();
out = await e2.run('in', 'mikael@example.com', 'mail123'); check('login with email', /들어왔습니다/.test(out) && e2.auth.currentUser.uid === ue1, out);
e2.ACC.mail = ''; out = await e2.run('out');
// 비밀번호 찾기
Object.assign(e2.ACC, { mode:'find', mail:'mikael@example.com' }); e2.log.length = 0; await e2.accRun('click'); out = e2.log.join(' / ');
check('find sends mail', /링크를 보냈습니다/.test(out), out);
const codes = (await OOB()).filter(c => c.requestType === 'PASSWORD_RESET' && c.email === 'mikael@example.com');
check('reset code exists', codes.length === 1);
await AU.confirmPasswordReset(e2.auth, codes[0].oobCode, 'newmail9');
out = await e2.run('in', 'mikael@example.com', 'newmail9'); check('login after reset', /들어왔습니다/.test(out) && e2.auth.currentUser.uid === ue1, out);
// 없는 이메일로 찾기: 같은 안내 (있는지 알려 주지 않음)
Object.assign(e2.ACC, { mode:'find', mail:'nobody@example.com' }); e2.log.length = 0; await e2.accRun('click'); out = e2.log.join(' / ');
check('find unknown mail same message', /링크를 보냈습니다/.test(out), out);
// 아이디 계정에 복구 이메일 등록
const e3 = await device('e3'); await e3.fbInit();
out = await e3.run('new', '관악구', 'gwan123'); check('id account', /관악구/.test(out));
Object.assign(e3.ACC, { mode:'mail', old:'wrong00', mail:'gwanak@example.com' }); e3.log.length = 0; await e3.accRun('click'); out = e3.log.join(' / ');
check('add mail wrong pw', /지금 비밀번호가 맞지 않습니다/.test(out) && e3.ACC.step === 'old', out);
Object.assign(e3.ACC, { mode:'mail', old:'gwan123', mail:'gwanak@example.com' }); e3.log.length = 0; await e3.accRun('click'); out = e3.log.join(' / ');
check('add mail sends verify', /확인 메일을 보냈습니다/.test(out), out);
const vc = (await OOB()).filter(c => c.requestType === 'VERIFY_AND_CHANGE_EMAIL');
check('verify code', vc.length === 1, JSON.stringify(vc.map(c => c.email)));
await AU.applyActionCode(e3.auth, vc[0].oobCode);
const e4 = await device('e4'); await e4.fbInit();
out = await e4.run('in', '관악구', 'gwan123'); check('old id login stops', /맞지 않습니다/.test(out), out);
out = await e4.run('in', 'gwanak@example.com', 'gwan123'); check('new email login', /들어왔습니다/.test(out) && e4.accCur() === 'gwanak@example.com', out);
// 이메일 계정으로 다른 기기 기록 합치기 (vouch to 진짜 이메일)
const e5 = await device('e5'); await e5.fbInit(); const ue5 = e5.FB.uid; await admin(`baseball/players/${ue5}`, row(2, 2, 0, 990));
out = await e5.run('in', 'gwanak@example.com', 'gwan123'); check('merge into email account', /4경기 기록을 계정에 합쳤습니다/.test(out), out);
process.exit(0);

'use strict';
/* ===================== 온라인 계정: 아이디와 비밀번호 =====================
   왜: 지금까지 온라인 기록의 주인은 기기마다 새로 생기는 익명 로그인(uid)이라, 다른 기기에서 들어가면 순위표에 새 사람으로 올라감.
   그래서 아이디와 비밀번호로 들어가는 계정을 둠 (Firebase 이메일·비밀번호 로그인. Firebase 콘솔에서 이 로그인 방식을 켜야 함).
   - 아이디: 한글·영어·숫자 2~10자. Firebase에는 'u' + 아이디의 UTF-8 16진수 + '@handscil-sports.firebaseapp.com' 꼴의 주소로 넣음
     (진짜 메일 주소가 아님. 그래서 아이디 계정은 비밀번호 찾기 메일을 못 받음: 잊으면 관리자가 Firebase 콘솔에서 바꿔 줌)
   - 이메일: 이메일 주소로 계정을 만들면 그 주소가 곧 로그인 주소. '비밀번호 찾기'는 Firebase가 그 주소로 새 비밀번호를 정하는 링크를 보냄
     아이디 계정도 '복구 이메일 등록'(verifyBeforeUpdateEmail)을 하면 확인 링크를 누른 뒤부터 그 이메일 계정이 됨
     (아이디로 로그인하면서 메일 주소를 남이 못 보게 하려면 서버 기능이 필요해서 이렇게 함, 2026-12-28 팀장님 결정)
   - 계정 만들기: 지금 기기의 익명 로그인에 아이디·비밀번호를 붙임 → uid가 그대로라 이 기기 기록이 그대로 계정 기록이 됨
   - 계정으로 들어가기(다른 기기): 이 기기 익명 기록(players·players_c)이 있으면 먼저 vouch/{이 기기 uid}에 '이 계정으로 간다'를 적고,
     로그인한 뒤 계정 줄에 승·패·무를 더하고 이 기기 줄은 지움 (merged/{이 기기 uid} = 계정 uid). 점수는 경기를 더 많이 한 줄의 점수를 이어 씀.
     서버 규칙(sports-day/database.rules.json baseball.vouch·merged·players.mf)이 더한 값이 맞는지, 한 번만 합치는지 확인함.
     상대별 전적(h2h)은 합치지 않음 (예전 기기 번호 아래에 남음)
   - 계정에서 나가기: 이 기기는 새 익명 로그인으로 돌아감 (기록은 계정에 남음)
   이 기기(localStorage): bb_acc { id } 지금 들어와 있는 아이디 · bb_accm { a } 로그인은 됐지만 아직 못 합친 예전 기기 번호 */
const ACC_DOM = 'handscil-sports.firebaseapp.com';
const ACC = { mode:'', step:'', id:'', pw:'', old:'', force:false };
const accNorm = s => String(s || '').normalize('NFC').replace(/\s+/g, '').toLowerCase();
const accOkId = id => /^[0-9a-z가-힣]{2,10}$/.test(id);
const accIsMail = s => String(s || '').includes('@');
const accOkMail = m => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m) && m.length <= 100 && !m.endsWith('@' + ACC_DOM);
// 아이디는 'u'+16진수@… 꼴의 가짜 주소로, 이메일 주소는 그대로 로그인 주소로 씀 (이메일 계정만 비밀번호 찾기 메일을 받을 수 있음)
const accEmail = id => accIsMail(id) ? accNorm(id) : 'u' + [...new TextEncoder().encode(accNorm(id))].map(b => b.toString(16).padStart(2, '0')).join('') + '@' + ACC_DOM;
function accIdOf(email){
  const m = /^u([0-9a-f]+)@/.exec(String(email || '').toLowerCase());
  if(!m || m[1].length % 2) return '';
  try{ return new TextDecoder('utf-8', { fatal:true }).decode(new Uint8Array(m[1].match(/../g).map(h => parseInt(h, 16)))); }catch(e){ return ''; }
}
const accCur = () => { const a = ls.get('bb_acc', null); return a && typeof a.id === 'string' ? a.id : ''; };
function accSync(user){
  if(!user || user.isAnonymous) ls.set('bb_acc', null);
  else ls.set('bb_acc', { id: accIdOf(user.email) || String(user.email || '계정').toLowerCase() });
}
// 로그인한 사람이 바뀌면 순위표·내 전적에 남은 예전 사람의 값을 비움
function accAfterSwitch(uid){
  if(FB) FB.uid = uid;
  if(typeof tmkReset === 'function') tmkReset();   // 트레이드 시장에서 보던 예전 계정의 거래를 비움
  if(typeof RK === 'object'){
    RK.uid = null; RK.vs = {}; RK.vsAt = {}; RK.done = {};
    ['n', 'c'].forEach(b => Object.assign(RK.bd[b], { me:null, meAt:0, rank:0, top:null, topAt:0 }));
  }
}
function accErr(e){
  if(e && !e.code && /[가-힣]/.test(e.message || '')) return e.message;   // 이 파일이 만든 안내
  const c = String((e && (e.code || e.message)) || e || '');
  if(/invalid-credential|wrong-password|user-not-found|invalid-login|invalid-email/.test(c)) return '아이디나 이메일, 또는 비밀번호가 맞지 않습니다.';
  if(/too-many-requests/.test(c)) return '여러 번 틀려서 잠시 막혔습니다. 몇 분 뒤에 다시 해 주세요.';
  if(/operation-not-allowed|admin-restricted|configuration-not-found/.test(c)) return '서버에서 아이디 로그인이 아직 켜지지 않았습니다. 관리자에게 알려 주세요.';
  if(/email-already-in-use|credential-already-in-use/.test(c)) return '이미 다른 계정이 쓰는 아이디나 이메일입니다. 다른 것으로 정해 주세요.';
  if(/weak-password/.test(c)) return '비밀번호는 6자 이상이어야 합니다.';
  if(/missing-email|invalid-recipient/.test(c)) return '이메일 주소 모양이 맞지 않습니다.';
  if(/requires-recent-login/.test(c)) return '보안을 위해 다시 들어가야 합니다. 계정에서 나갔다가 다시 들어와 주세요.';
  if(/acc\/rules/.test(c)) return '서버 규칙이 아직 바뀌지 않아 이 기기 기록을 계정에 합칠 수 없습니다. 관리자에게 알려 주세요.';
  if(/network/.test(c)) return '인터넷에 연결되지 않았습니다.';
  return netErr(e);
}

/* ---------- 화면 ---------- */
function accHome(){
  const id = accCur(), back = v => go(onlineHome, v);
  const mail = accIsMail(id);
  if(id) return { q:`계정 ${id}입니다. 이 기기는 이 계정으로 들어와 있습니다. 다른 기기에서도 같은 ${mail ? '이메일과' : '아이디와'} 비밀번호로 들어가면 같은 기록이 이어집니다.${mail ? '' : ' 복구 이메일을 등록해 두면 비밀번호를 잊었을 때 메일로 찾을 수 있습니다.'}`, back, opts:[
    { n:1, t:'비밀번호 바꾸기', s:'지금 비밀번호를 한 번 적고 새 비밀번호를 정합니다.', act: v => accStart('pw', v) },
    { n:2, t:'이 기기에서 계정 나가기', s:'이 기기는 계정 없이 새로 시작합니다. 기록은 계정에 그대로 남습니다.', act: v => go(accOutAsk, v) },
    { n:3, t:'복구 이메일 등록', hide: mail, s:'등록하면 그 이메일로 로그인하고, 비밀번호를 잊었을 때 메일로 찾을 수 있습니다.', act: v => accStart('mail', v) },
  ] };
  return { q:'온라인 계정입니다. 지금은 계정이 없어서 온라인 기록이 이 기기에만 묶여 있습니다. 다른 기기로 들어가면 순위표에 새 사람으로 올라갑니다. 아이디나 이메일과 비밀번호로 계정을 쓰면 어느 기기에서든 같은 기록이 이어집니다.', back, opts:[
    { n:1, t:'계정 만들기', s:'이 기기에서 쌓은 기록을 그대로 가지고 아이디나 이메일과 비밀번호를 정합니다.', act: v => accStart('new', v) },
    { n:2, t:'계정으로 들어가기', s:'다른 기기에서 만든 계정으로 들어갑니다. 이 기기에서 쌓은 기록은 그 계정에 합쳐집니다.', act: v => accStart('in', v) },
    { n:3, t:'비밀번호 찾기', s:'이메일로 만든 계정은 그 메일로 새 비밀번호를 정하는 링크를 받습니다.', act: v => accStart('find', v) },
  ] };
}
function accStart(mode, via){
  if(typeof NET !== 'undefined' && NET.on){ stay('방에서 나온 뒤에 할 수 있습니다.'); return; }
  Object.assign(ACC, { mode, step: mode === 'pw' || mode === 'mail' ? 'old' : mode === 'find' ? 'mail' : 'id', id: mode === 'pw' || mode === 'mail' ? accCur() : '', pw:'', old:'', mail:'', force:false });
  go(accInput, via);
}
function accInput(){
  const m = ACC.mode, s = ACC.step, back = v => { ACC.pw = ACC.old = ''; go(accHome, v); };
  const ask = (q, secret, fn) => ({ q, secret, focusCmd:true, back, opts:[], onText: (t, v) => fn(String(t || '').trim(), v) });
  const next = (step, v, msg) => { ACC.step = step; go(accInput, v === 'key' ? 'click' : v, msg ? [msg] : []); };
  if(s === 'id') return ask(m === 'new' ? '계정 정하기. 쓸 아이디나 이메일 주소를 명령 칸에 적고 입력을 누르세요. 이메일 주소로 만들면 비밀번호를 잊었을 때 그 메일로 찾을 수 있습니다. 아이디는 한글, 영어, 숫자로 2자에서 10자까지 됩니다.'
      : '아이디나 이메일 적기. 계정을 만들 때 쓴 아이디나 이메일 주소를 명령 칸에 적고 입력을 누르세요.', false, (t, v) => {
    const id = accNorm(t);
    if(accIsMail(id)){ if(!accOkMail(id)){ speak('이메일 주소 모양이 맞지 않습니다. 다시 적어 주세요.'); return; } }
    else if(!accOkId(id)){ speak('아이디는 한글, 영어, 숫자로 2자에서 10자까지입니다. 띄어쓰기와 기호는 쓸 수 없습니다. 이메일 주소는 골뱅이(@)가 들어가야 합니다. 다시 적어 주세요.'); return; }
    ACC.id = id; next('pw', v, `${accIsMail(id) ? '이메일' : '아이디'}는 ${id}입니다.`);
  });
  if(s === 'mail') return ask(m === 'find' ? '비밀번호 찾기. 계정을 만들 때 쓴 이메일 주소를 명령 칸에 적고 입력을 누르세요. 그 메일로 새 비밀번호를 정하는 링크를 보냅니다.'
      : '복구 이메일 등록. 쓸 이메일 주소를 명령 칸에 적고 입력을 누르세요. 그 메일로 확인 링크를 보냅니다.', false, (t, v) => {
    const ml = accNorm(t);
    if(!accIsMail(ml)){ speak(m === 'find' ? '아이디로 만든 계정은 메일로 찾을 수 없습니다. 관리자에게 비밀번호를 바꿔 달라고 해 주세요. 이메일로 만든 계정이면 이메일 주소를 적어 주세요.' : '이메일 주소를 적어 주세요.'); return; }
    if(!accOkMail(ml)){ speak('이메일 주소 모양이 맞지 않습니다. 다시 적어 주세요.'); return; }
    ACC.mail = ml; accRun(v);
  });
  if(s === 'old') return ask('지금 비밀번호 적기. 지금 쓰는 비밀번호를 명령 칸에 적고 입력을 누르세요. 적는 글자는 화면에서 점으로 가려집니다.', true, (t, v) => { if(!t) return; ACC.old = t; next(m === 'mail' ? 'mail' : 'pw', v); });
  if(s === 'pw') return ask(m === 'in' ? `비밀번호 적기. ${ACC.id} 계정의 비밀번호를 명령 칸에 적고 입력을 누르세요. 적는 글자는 화면에서 점으로 가려집니다.`
      : `${m === 'pw' ? '새 ' : ''}비밀번호 정하기. 비밀번호를 명령 칸에 적고 입력을 누르세요. 6자 이상이어야 합니다. 적는 글자는 화면에서 점으로 가려집니다.`, true, (t, v) => {
    if(t.length < 6){ speak('비밀번호는 6자 이상이어야 합니다. 다시 적어 주세요.'); return; }
    ACC.pw = t;
    if(m === 'in') accRun(v); else next('pw2', v);
  });
  if(s === 'pw2') return ask('비밀번호 확인. 같은 비밀번호를 한 번 더 명령 칸에 적고 입력을 누르세요.', true, (t, v) => {
    if(t !== ACC.pw){ ACC.pw = ''; next('pw', v, '두 비밀번호가 다릅니다. 처음부터 다시 정해 주세요.'); return; }
    accRun(v);
  });
  return accHome();
}
function accOutAsk(){
  return { q:`이 기기에서 계정 ${accCur()}에서 나갈까요? 나가면 이 기기는 계정 없이 새로 시작하고, 기록은 계정에 그대로 남습니다. 다시 들어오려면 ${accIsMail(accCur()) ? '이메일과' : '아이디와'} 비밀번호가 필요합니다.`, back: v => go(accHome, v), opts:[
    { n:1, t:'나가기', act: v => accRun(v, 'out') },
    { n:2, t:'그대로 두기', act: v => go(accHome, v) },
  ] };
}
// 아직 서버에 못 올린 경기 결과가 있으면 로그인을 바꾸기 전에 물어봄 (로그인이 바뀌면 그 결과는 올릴 수 없음)
function accPendAsk(){
  const n = rkQ().length;
  return { q:`아직 서버에 올리지 못한 경기 결과가 ${n}개 있습니다. 지금 로그인을 바꾸면 그 경기는 순위표에 들어가지 않습니다. 인터넷이 잘 되는 곳에서 잠시 뒤에 하면 함께 올라갑니다.`, back: v => go(accHome, v), opts:[
    { n:1, t:'잠시 뒤에 하기', act: v => go(accHome, v) },
    { n:2, t:'그래도 계속하기', act: v => { ACC.force = true; accRun(v, ACC.mode === 'out' ? 'out' : undefined); } },
  ] };
}

/* ---------- 서버 ---------- */
async function accRun(via, what){
  const mode = what || ACC.mode;
  ACC.id = accNorm(ACC.id);
  if(what) ACC.mode = what;
  const wait = { new:'계정을 만드는 중입니다…', in:'계정으로 들어가는 중입니다…', pw:'비밀번호를 바꾸는 중입니다…', out:'계정에서 나가는 중입니다…', find:'메일을 보내는 중입니다…', mail:'확인 메일을 보내는 중입니다…' }[mode];
  go(() => ({ q: wait, opts:[] }), via === 'key' ? 'click' : via);
  let msg;
  try{
    if((mode === 'in' || mode === 'out') && !ACC.force){
      if(typeof rankSync === 'function') await rankSync().catch(() => {});
      if(typeof rkQ === 'function' && rkQ().length){ go(accPendAsk, 'click'); return; }
    }
    msg = mode === 'new' ? await accCreate() : mode === 'in' ? await accLogin() : mode === 'pw' ? await accChangePw() : mode === 'find' ? await accFind() : mode === 'mail' ? await accAddMail() : await accOut();
  }catch(e){
    const m = accErr(e), wrong = /맞지 않습니다/.test(m);
    ACC.pw = ACC.old = '';
    if(mode === 'out' || /켜지지|연결|허락|규칙|이미 계정|들어와 있지/.test(m)){ go(accHome, 'click', [m]); return; }
    // 다시 적을 곳으로: 비밀번호 바꾸기는 지금 비밀번호부터, 들어가기는 아이디부터(아이디와 비밀번호 가운데 무엇이 틀렸는지 서버가 알려 주지 않음)
    ACC.step = mode === 'pw' || mode === 'mail' && wrong ? 'old' : mode === 'mail' || mode === 'find' ? 'mail' : mode === 'new' && /비밀번호는/.test(m) ? 'pw' : 'id';
    go(accInput, 'click', [(mode === 'pw' || mode === 'mail') && wrong ? '지금 비밀번호가 맞지 않습니다. 다시 적어 주세요.' : m]);
    return;
  }
  ACC.pw = ACC.old = ''; ACC.force = false;
  if(typeof cloudAfterLogin === 'function' && (mode === 'new' || mode === 'in')){ try{ msg += await cloudAfterLogin(); }catch(e){} }   // 내 구단도 계정에 맞춤 (cloud.js)
  if(mode === 'out' && typeof cloudOut === 'function') cloudOut();
  go(onlineHome, 'click', [msg]);
}
async function accCreate(){
  const F = await fbInit(), u = F.auth.currentUser;
  if(!u || !u.isAnonymous) throw new Error('이미 계정으로 들어와 있습니다.');
  await F.AU.linkWithCredential(u, F.AU.EmailAuthProvider.credential(accEmail(ACC.id), ACC.pw));
  accSync(F.auth.currentUser);
  const mail = accIsMail(ACC.id);
  if(!SET.name && !mail){ SET.name = ACC.id.slice(0, 12); saveSet(); }   // 이메일 주소는 상대에게 보이는 이름으로 쓰지 않음
  return `계정 ${josa(ACC.id, '을', '를')} 만들었습니다. 이 기기 기록이 그대로 계정 기록이 됩니다. 다른 기기에서는 온라인 대전의 계정 메뉴에서 이 ${mail ? '이메일과' : '아이디와'} 비밀번호로 들어가세요.${mail ? ' 비밀번호를 잊으면 계정 메뉴의 비밀번호 찾기를 쓰세요.' : ' 복구 이메일을 등록해 두면 비밀번호를 잊었을 때 메일로 찾을 수 있습니다.'}`;
}
async function accLogin(){
  const F = await fbInit(), AU = F.AU, A = F.auth.currentUser, email = accEmail(ACC.id);
  // 이 기기에 익명 기록이 있으면, 로그인하기 전에 '이 기기 기록은 이 계정으로 간다'를 서버에 적어 둠 (로그인한 뒤에는 이 기기 번호로 쓸 수 없음)
  let rows = { players:null, players_c:null };
  if(A && A.isAnonymous){
    const [pn, pc] = await Promise.all([RKDB.get('players/' + A.uid), RKDB.get('players_c/' + A.uid)]);
    rows = { players:pn, players_c:pc };
    if(pn || pc){
      try{ await RKDB.set('vouch/' + A.uid, { to: email, at: RKDB.ts() }); }
      catch(e){ if(/PERMISSION/i.test(String(e.code || e.message))){ const x = new Error('rules'); x.code = 'acc/rules'; throw x; } throw e; }
    }
  }
  const cr = await AU.signInWithEmailAndPassword(F.auth, email, ACC.pw);
  accSync(cr.user); accAfterSwitch(cr.user.uid);
  if(!SET.name && !accIsMail(ACC.id)){ SET.name = ACC.id.slice(0, 12); saveSet(); }
  let tail = '';
  if(rows.players || rows.players_c){
    ls.set('bb_accm', { a: A.uid });
    try{ const g = await accMerge(A.uid, rows); tail = ` 이 기기에서 한 ${g}경기 기록을 계정에 합쳤습니다.`; }
    catch(e){ tail = ' 이 기기 기록은 아직 합치지 못했습니다. 다음에 온라인 대전에 들어오면 다시 합칩니다.'; }
  }
  return `계정 ${josa(ACC.id, '으로', '로')} 들어왔습니다.${tail}`;
}
// 예전 기기 번호 a의 순위표 줄을 지금 계정 줄에 더함 (rows가 없으면 서버에서 다시 읽음)
async function accMerge(a, rows){
  const uid = await RKDB.uid();
  if(!rows) rows = { players: await RKDB.get('players/' + a), players_c: await RKDB.get('players_c/' + a) };
  const up = {}; let games = 0;
  for(const P of ['players', 'players_c']){
    const x = rows[P]; if(!x) continue;
    const me = await RKDB.get(P + '/' + uid), n = (o, k) => (o && typeof o[k] === 'number' ? o[k] : 0);
    const w = n(me, 'w') + n(x, 'w'), l = n(me, 'l') + n(x, 'l'), d = n(me, 'd') + n(x, 'd');
    const keepMine = me && n(me, 'g') >= n(x, 'g');
    up[`${P}/${uid}`] = { name: (me && me.name) || x.name || rkName(SET.name), w, l, d, g: w + l + d, r: keepMine ? me.r : x.r, last: (keepMine ? me.last : x.last) || x.last, at: RKDB.ts(), pid: rkPid(), mf: a };
    up[`${P}/${a}`] = null;
    if(P === 'players') games += n(x, 'g');
  }
  if(!Object.keys(up).length){ ls.set('bb_accm', null); return 0; }
  up[`merged/${a}`] = uid;
  await RKDB.update(up);
  ls.set('bb_accm', null);
  return games || (rows.players_c && rows.players_c.g) || 0;
}
// 로그인은 됐는데 합치기를 못 한 기록이 있으면 다시 해 봄 (온라인 대전 화면에 들어올 때)
function accRetryMerge(){
  const m = ls.get('bb_accm', null);
  if(!m || !m.a || !accCur() || (typeof TEST !== 'undefined' && TEST)) return;
  accMerge(m.a).catch(e => { if(/PERMISSION/i.test(String(e.code || e.message))) ls.set('bb_accm', null); });
}
async function accChangePw(){
  const F = await fbInit(), AU = F.AU, u = F.auth.currentUser;
  if(!u || u.isAnonymous) throw new Error('계정으로 들어와 있지 않습니다.');
  await AU.reauthenticateWithCredential(u, AU.EmailAuthProvider.credential(u.email, ACC.old));
  await AU.updatePassword(u, ACC.pw);
  return '비밀번호를 바꿨습니다. 다른 기기에서도 새 비밀번호로 들어가세요.';
}
// 비밀번호 찾기: 이메일 계정이면 Firebase가 그 메일로 새 비밀번호를 정하는 링크를 보냄 (계정이 없는 주소인지는 알려 주지 않음)
async function accFind(){
  const F = await fbInit();
  F.auth.languageCode = 'ko';
  try{ await F.AU.sendPasswordResetEmail(F.auth, ACC.mail); }
  catch(e){ if(!/user-not-found/.test(String(e.code || ''))) throw e; }   // 없는 주소라도 같은 안내 (어떤 주소에 계정이 있는지 알려 주지 않음)
  return `${ACC.mail} 주소로 만든 계정이 있으면 그 메일로 새 비밀번호를 정하는 링크를 보냈습니다. 메일의 링크를 눌러 새 비밀번호를 정한 뒤, 계정으로 들어가기에서 이메일과 새 비밀번호로 들어가세요. 메일이 안 보이면 스팸 메일함도 확인해 주세요.`;
}
// 복구 이메일 등록: 아이디 계정의 로그인 주소를 진짜 이메일로 바꿈 (메일의 확인 링크를 눌러야 바뀜). 바뀐 뒤에는 그 이메일로 들어감
async function accAddMail(){
  const F = await fbInit(), AU = F.AU, u = F.auth.currentUser;
  if(!u || u.isAnonymous) throw new Error('계정으로 들어와 있지 않습니다.');
  await AU.reauthenticateWithCredential(u, AU.EmailAuthProvider.credential(u.email, ACC.old));
  F.auth.languageCode = 'ko';
  await AU.verifyBeforeUpdateEmail(u, ACC.mail);
  return `${ACC.mail} 주소로 확인 메일을 보냈습니다. 메일의 링크를 누르면 등록이 끝나고, 그다음부터는 아이디 대신 이 이메일과 비밀번호로 들어갑니다. 등록이 끝나면 이 기기에서도 한 번 다시 들어가야 할 수 있습니다.`;
}
async function accOut(){
  const F = await fbInit(), AU = F.AU, id = accCur();
  await AU.signOut(F.auth);
  const u = (await AU.signInAnonymously(F.auth)).user;
  accSync(u); accAfterSwitch(u.uid);
  return `이 기기에서 계정 ${id}에서 나갔습니다.`;
}

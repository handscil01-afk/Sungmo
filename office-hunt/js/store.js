'use strict';
/* ===================== 저장소 (Firebase Realtime Database) =====================
   경로는 ROOT(office1) 아래 기준
   meta                 { master, n, at }    마스터 기기·이름 (누구나 읽음, 비었을 때 처음 시작한 기기가 씀)
   secret/key           초대 키 (마스터만 읽고 씀)      secret/recovery  마스터 복구 코드 (마스터만)
   recover/<기기>       복구 코드를 넣어 마스터를 되찾을 때 쓰는 칸 (본인만)
   members/<기기>       { key, at }          초대 키를 맞게 넣은 기기 = 직원 (본인·마스터만 읽음)
   banned/<기기>        내보낸 기기 (다시 가입 못 함)
   roster/<기기>        { n, dev, seen, at } 직원 이름·기기·마지막 접속 (직원이 읽음)
   live/<기기>          { at }               지금 접속 중 표시
   config/conditions    조건 문구 {t, by, n, at}     config/labels 상태 이름 {ag:{}, ls:{}, by, n, at}
   agencies/<번호>      부동산 한 곳 (칸마다 따로 고쳐서 동시에 고쳐도 안 부딪힘)  agencyNotes/<부동산>/<메모>
   listings/<번호>      매물 한 건                                         listingNotes/<매물>/<메모>
   log/<번호>           활동 기록 {by, n, at, t, ref, rn}
   서버 규칙(sports-day/database.rules.json 의 office1)이 직원인지, by 가 내 번호인지 매번 확인함 */
let DB = null;

async function firebaseDB(){
  const base = new URL('vendor/', document.baseURI).href;
  const A = await import(base + 'firebase-app.js');
  const [AU, R] = await Promise.all([import(base + 'firebase-auth.js'), import(base + 'firebase-database.js')]);
  const app = A.initializeApp(FIREBASE_CONFIG);
  const auth = AU.getAuth(app);
  if(EMU) AU.connectAuthEmulator(auth, 'http://' + location.hostname + ':9099', { disableWarnings:true });
  // 익명 로그인: 기기(브라우저)마다 고유한 번호가 생기고, 서버 규칙이 이 번호로 직원·마스터를 확인함
  const user = await new Promise((res, rej) => {
    const off = AU.onAuthStateChanged(auth, u => {
      if(u){ off(); res(u); }
      else AU.signInAnonymously(auth).catch(e => { off(); rej(e); });
    }, rej);
  });
  const db = R.getDatabase(app, RTDB_URL);
  if(EMU) R.connectDatabaseEmulator(db, location.hostname, 9000);
  const r = p => R.ref(db, ROOT + (p ? '/' + p : ''));
  const st = { connected:false, offset:0 };
  const pres = new Map();
  const putPresence = (p, v) => { R.onDisconnect(r(p)).remove().catch(() => {}); R.set(r(p), v()).catch(() => {}); };
  R.onValue(R.ref(db, '.info/connected'), s => {
    st.connected = !!s.val();
    if(st.connected) pres.forEach((v, p) => putPresence(p, v));
    onNetChange();
  });
  R.onValue(R.ref(db, '.info/serverTimeOffset'), s => { st.offset = s.val() || 0; });
  return {
    mode:'firebase', uid:user.uid, st,
    now: () => Date.now() + st.offset,
    ts: () => R.serverTimestamp(),
    on(p, cb, err){ return R.onValue(r(p), s => cb(s.val()), e => { if(err) err(e); }); },
    get: p => R.get(r(p)).then(s => s.val()),
    set: (p, v) => R.set(r(p), v),
    update: (p, o) => R.update(r(p), o),
    remove: p => R.remove(r(p)),
    key: p => R.push(r(p)).key,
    presence(p, v){ pres.set(p, v); if(st.connected) putPresence(p, v); return () => { pres.delete(p); R.onDisconnect(r(p)).cancel().catch(() => {}); R.remove(r(p)).catch(() => {}); }; },
  };
}

/* 연습 모드: 이 브라우저(localStorage)에만 저장. 탭마다 다른 기기처럼 동작하고, 탭끼리는 바로 반영됨.
   서버 규칙 중 가입·마스터 부분만 흉내 내서, 연습 모드에서도 초대 키가 맞아야 가입됨 */
function demoDB(){
  const KEY = 'off1demo_tree';
  const read = () => { try{ return JSON.parse(localStorage.getItem(KEY)) || {}; }catch(e){ return {}; } };
  let tree = read();
  let myUid = ss.get('demo_uid'); if(!myUid){ myUid = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); ss.set('demo_uid', myUid); }
  const parts = p => String(p || '').split('/').filter(Boolean);
  const get = p => { let o = tree; for(const k of parts(p)){ if(o == null || typeof o !== 'object') return null; o = o[k]; } return o === undefined ? null : clone(o); };
  const put = (p, v) => {
    const ks = parts(p); if(!ks.length){ tree = v ? clone(v) : {}; return; }
    let o = tree;
    for(let i = 0; i < ks.length - 1; i++){ if(o[ks[i]] == null || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
    if(v == null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = clone(v);
  };
  const denied = () => Object.assign(new Error('PERMISSION_DENIED'), { code:'PERMISSION_DENIED' });
  const master = () => (get('meta') || {}).master;
  const isMaster = () => master() === myUid;
  const isMember = () => isMaster() || get('members/' + myUid) != null;
  // 쓰기 검사 (서버 규칙의 핵심만)
  const canWrite = (p, v) => {
    const k = parts(p);
    if(k[0] === 'meta'){
      const m = master();
      return !m || m === myUid || (get('secret/recovery') && get('recover/' + myUid) === get('secret/recovery'));
    }
    if(k[0] === 'secret' || k[0] === 'banned') return isMaster();
    if(k[0] === 'recover') return isMaster() || (k[1] === myUid && (v == null || v === get('secret/recovery')));
    if(k[0] === 'members'){
      if(isMaster()) return true;
      if(k[1] !== myUid || get('banned/' + myUid)) return false;
      return get('members/' + myUid) != null || (get('secret/key') && v && v.key === get('secret/key'));
    }
    if(k[0] === 'roster') return isMember() && (isMaster() || k[1] === myUid);
    return isMember();
  };
  const canRead = p => {
    const k = parts(p);
    if(k[0] === 'secret') return isMaster();
    if(k[0] === 'members') return k[1] === myUid || isMaster();
    if(k[0] === 'recover') return k[1] === myUid;
    if(!k.length || k[0] === 'meta' || k[0] === 'banned') return true;
    return isMember();
  };
  const subs = new Set();
  const fire = () => setTimeout(() => subs.forEach(s => s.run()), 0);
  const save = () => { try{ localStorage.setItem(KEY, JSON.stringify(tree)); }catch(e){} fire(); };
  addEventListener('storage', e => { if(e.key === KEY){ tree = read(); fire(); } });
  const sub = (p, cb, err) => {
    const s = { last:undefined, run(){ if(!canRead(p)){ if(s.last !== 'denied'){ s.last = 'denied'; if(err) err(denied()); } return; } const v = JSON.stringify(get(p)); if(v !== s.last){ s.last = v; cb(JSON.parse(v)); } } };
    subs.add(s); setTimeout(() => s.run(), 0); return () => subs.delete(s);
  };
  let seq = 0;
  const gone = [];
  addEventListener('pagehide', () => { gone.forEach(p => put(p, null)); try{ localStorage.setItem(KEY, JSON.stringify(tree)); }catch(e){} });
  setTimeout(onNetChange, 0);
  return {
    mode:'demo', uid:myUid, st:{ connected:true, offset:0 },
    now: () => Date.now(),
    ts: () => Date.now(),
    on: sub,
    async get(p){ if(!canRead(p)) throw denied(); return get(p); },
    async set(p, v){ if(!canWrite(p, v)) throw denied(); put(p, v); save(); },
    async update(p, o){
      for(const [k, v] of Object.entries(o)) if(!canWrite(parts(p).concat(parts(k)).join('/'), v)) throw denied();
      for(const [k, v] of Object.entries(o)) put(parts(p).concat(parts(k)).join('/'), v);
      save();
    },
    async remove(p){ if(!canWrite(p, null)) throw denied(); put(p, null); save(); },
    key: () => Date.now().toString(36).padStart(9, '0') + String(seq++).padStart(4, '0') + myUid.slice(-3),
    presence(p, v){ put(p, v()); save(); gone.push(p); return () => { put(p, null); save(); }; },
  };
}
const isDenied = e => !!e && /permission.denied/i.test(String(e.code || '') + ' ' + String(e.message || ''));
function onNetChange(){
  const c = DB && DB.st.connected;
  $$('.net').forEach(p => { p.textContent = !DB ? '연결 중' : DB.mode === 'demo' ? '연습 모드' : c ? '연결됨' : '연결 끊김'; p.className = 'pill net ' + (!DB ? 'warn' : c ? 'ok' : 'bad'); });
  if(typeof netChanged === 'function') netChanged(c);
}

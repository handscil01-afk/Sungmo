'use strict';
/* ===================== 상태 · 구독 · 저장 ===================== */
const S = {
  uid:'', meta:undefined, member:undefined, banned:false, secret:null,
  roster:{}, live:{}, cfg:{}, agencies:{}, listings:{}, aNotes:{}, lNotes:{}, log:{},
  name:'', dev:'', loaded:{}, started:false, rosterReady:false,
};
const isMaster = () => !!(S.meta && S.meta.master === S.uid);
const isStaff = () => isMaster() || !!S.member;
const me = () => ({ by:S.uid, n:S.name });
const cfgLabels = () => (S.cfg && S.cfg.labels) || {};

let dataOff = [];
/* 직원이 되면(마스터 포함) 자료를 모두 구독 */
function startData(){
  if(S.started) return; S.started = true;
  const watch = (key, path, store, extra) => dataOff.push(DB.on(path, v => {
    const old = S[store]; S[store] = v || {}; S.loaded[key] = true;
    if(extra) extra(v);
    onData(key, old, S[store]);
  }, e => { S.loaded[key] = true; if(!isDenied(e)) toast('자료를 불러오지 못했습니다'); }));
  watch('roster', 'roster', 'roster', () => { S.rosterReady = true; if(typeof route === 'function') route(); });
  watch('live', 'live', 'live');
  watch('cfg', 'config', 'cfg');
  watch('agencies', 'agencies', 'agencies');
  watch('listings', 'listings', 'listings');
  watch('aNotes', 'agencyNotes', 'aNotes');
  watch('lNotes', 'listingNotes', 'lNotes');
  watch('log', 'log', 'log');
  if(isMaster()) watchSecret();
  // 지금 접속 중 표시 + 마지막 접속 시각
  dataOff.push(DB.presence('live/' + S.uid, () => ({ at:DB.ts() })));
  seenTimer = setInterval(touchSeen, 3 * 60 * 1000);
}
let seenTimer = null;
/* 직원 자격을 잃었을 때(내보냄·마스터 복구로 바뀜 등) 구독을 모두 끊고 처음 상태로 */
function stopData(){
  dataOff.forEach(f => { try{ f(); }catch(e){} }); dataOff = [];
  if(secretOff){ try{ secretOff(); }catch(e){} secretOff = null; }
  clearInterval(seenTimer); seenTimer = null;
  S.started = false; S.rosterReady = false; S.loaded = {}; S.secret = null;
  Object.assign(S, { roster:{}, live:{}, cfg:{}, agencies:{}, listings:{}, aNotes:{}, lNotes:{}, log:{} });
}
let secretOff = null;
function watchSecret(){
  if(secretOff) return;
  secretOff = DB.on('secret', v => { S.secret = v || null; if(typeof paintSettingsMaster === 'function') paintSettingsMaster(); }, () => {});
}
function touchSeen(){
  if(!S.name || !isStaff() || document.visibilityState === 'hidden') return;
  DB.update('roster/' + S.uid, { seen:DB.ts() }).catch(() => {});
}
const SIG = { agencies:v => JSON.stringify(v), listings:v => JSON.stringify(v), aNotes:v => JSON.stringify(v), lNotes:v => JSON.stringify(v), log:v => v.at };
/* 자료가 바뀔 때: 어느 항목이 바뀌었는지 가려서 화면 쪽에 알림 */
function onData(key, old, cur){
  if(SIG[key] && S.loaded.firstDone){
    const ids = new Set();
    for(const k in cur) if(!old[k] || SIG[key](old[k]) !== SIG[key](cur[k])) ids.add(k);
    for(const k in old) if(!cur[k]) ids.add(k);
    if(ids.size){
      let foreign = false, who = '';
      ids.forEach(k => {
        const r = cur[k];
        if(!r){ foreign = true; return; }
        if(key === 'aNotes' || key === 'lNotes'){
          const oo = old[k] || {};
          for(const nid in r) if(!oo[nid] || JSON.stringify(oo[nid]) !== JSON.stringify(r[nid])) if(r[nid].by !== S.uid){ foreign = true; who = r[nid].n || who; }
          for(const nid in oo) if(!r[nid]) foreign = true;
        } else if(r.by !== S.uid){ foreign = true; who = r.n || who; }
      });
      dataChanged(key, ids, foreign, who);
    }
  }
  if(typeof dataApplied === 'function') dataApplied(key);
}
function allLoaded(){ return ['roster', 'cfg', 'agencies', 'listings', 'aNotes', 'lNotes', 'log'].every(k => S.loaded[k]); }

/* ===================== 저장 ===================== */
function clean(o){ const r = {}; for(const k in o){ const v = o[k]; r[k] = (v === undefined || v === '' || (Array.isArray(v) && !v.length)) ? null : v; } return r; }
async function write(up, okMsg){
  try{
    const p = DB.update('', up);
    if(DB.st.connected){ await p; if(okMsg !== false) toast(okMsg || '저장했습니다'); }
    else { toast('연결이 끊겨 있어요. 연결되면 저장돼요'); p.catch(() => {}); }
    return true;
  }catch(e){
    toast(isDenied(e) ? '저장하지 못했습니다. 직원 권한이 없거나 서버 규칙이 아직 게시되지 않았어요' : '저장하지 못했습니다. 인터넷 연결을 확인해 주세요');
    return false;
  }
}
/* "최근" 기록: 실제로 한 일(상태 변경·메모·담당·확인·고침·매물 추가 등)만 act 에 남김. 불러오기는 남기지 않음 */
const ro = w => { w = String(w || '').trim(); const c = w.charCodeAt(w.length - 1); if(c < 0xAC00 || c > 0xD7A3) return '로'; const j = (c - 0xAC00) % 28; return (j === 0 || j === 8) ? '로' : '으로'; };
const actObj = what => ({ n:S.name, by:S.uid, at:DB.ts(), what });
const hasAct = r => !!(r && r.act && r.act.n && r.act.at);
const agTitle = a => ((a.dong ? a.dong + ' ' : '') + (a.name || '')).trim();
const lsTitle = l => ((l.addr || '주소 없음') + '').trim();
function logEntry(up, t, ref, rn){
  up['log/' + DB.key('log')] = { by:S.uid, n:S.name, at:DB.ts(), t, ref:ref || '', rn:rn || '' };
}
function saveAgency(id, fields, logT, okMsg, what){
  const up = {}; const cur = S.agencies[id] || {};
  const f = clean({ ...fields, by:S.uid, n:S.name, at:DB.ts() });
  for(const k in f) up['agencies/' + id + '/' + k] = f[k];
  if(what) up['agencies/' + id + '/act'] = actObj(what);
  if(logT) logEntry(up, logT, 'a:' + id, agTitle({ ...cur, ...fields }));
  return write(up, okMsg);
}
function saveListing(id, fields, logT, okMsg, what){
  const up = {}; const cur = S.listings[id] || {};
  const f = clean({ ...fields, by:S.uid, n:S.name, at:DB.ts() });
  for(const k in f) up['listings/' + id + '/' + k] = f[k];
  if(what) up['listings/' + id + '/act'] = actObj(what);
  if(logT) logEntry(up, logT, 'l:' + id, lsTitle({ ...cur, ...fields }));
  return write(up, okMsg);
}
function noteBucket(kind){ return kind === 'a' ? 'agencyNotes' : 'listingNotes'; }
function notesOf(kind, id){ const o = (kind === 'a' ? S.aNotes : S.lNotes)[id] || {}; return Object.entries(o).map(([k, v]) => ({ k, ...v })).sort((a, b) => (a.at || 0) - (b.at || 0)); }
function titleOf(kind, id){ return kind === 'a' ? agTitle(S.agencies[id] || {}) : lsTitle(S.listings[id] || {}); }
/* 메모를 쓰면 그 부동산·매물의 "최근"도 갱신 (서버 규칙상 by·n·at 도 함께 씀) */
function stampParent(up, kind, id, what){
  if(!(kind === 'a' ? S.agencies : S.listings)[id]) return;
  const p = (kind === 'a' ? 'agencies/' : 'listings/') + id;
  up[p + '/by'] = S.uid; up[p + '/n'] = S.name; up[p + '/at'] = DB.ts(); up[p + '/act'] = actObj(what);
}
async function addNote(kind, id, text){
  const k = DB.key(noteBucket(kind) + '/' + id);
  const up = {}; up[noteBucket(kind) + '/' + id + '/' + k] = { t:text, by:S.uid, n:S.name, at:DB.ts() };
  logEntry(up, '메모 남김', kind + ':' + id, titleOf(kind, id));
  stampParent(up, kind, id, '메모 남김');
  return write(up, '메모를 남겼습니다');
}
async function editNote(kind, id, nid, text){
  const old = (kind === 'a' ? S.aNotes : S.lNotes)[id]?.[nid]; if(!old) return false;
  const up = {}; up[noteBucket(kind) + '/' + id + '/' + nid] = { t:text, by:S.uid, n:S.name, at:old.at, ed:DB.ts() };
  return write(up, '메모를 고쳤습니다');
}
async function delNote(kind, id, nid){
  const up = {}; up[noteBucket(kind) + '/' + id + '/' + nid] = null;
  return write(up, '메모를 지웠습니다');
}

/* ===================== 여러 곳 한꺼번에 고치기 (배분·단체문자 표시) =====================
   60곳씩 나눠 update 하고 진행을 알림. 서버 규칙상 곳마다 by·n·at 도 내 것으로 함께 씀(그래서 "최근 고침"은 쓰지 않음).
   fieldsOf(id, a) → 고칠 칸 묶음, extraOf(id) → 같이 쓸 다른 경로(메모 등). 반환: 저장한 곳 수 */
async function bulkAgencies(ids, fieldsOf, onProgress, extraOf){
  let done = 0;
  for(let i = 0; i < ids.length; i += 60){
    const up = {}, chunk = ids.slice(i, i + 60);
    chunk.forEach(id => {
      const f = clean({ ...fieldsOf(id, S.agencies[id] || {}), by:S.uid, n:S.name, at:DB.ts() });
      for(const k in f) up['agencies/' + id + '/' + k] = f[k];
      if(extraOf) Object.assign(up, extraOf(id));
    });
    if(!(await write(up, false))) break;
    done += chunk.length;
    if(onProgress) onProgress(done, ids.length);
  }
  return done;
}

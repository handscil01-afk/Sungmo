'use strict';
/* ===================== 계정에 구단 저장 =====================
   왜(2026-12-28): 계정으로 합친 것은 순위표 기록뿐이고, 내 구단(bb_club)과 코인(bb_coin)은 기기 안에만 있어서
   센터장님이 폰에서 만든 구단이 다른 기기에서 안 보였음. 계정으로 들어와 있으면 구단과 코인을 서버(baseball/saves/{uid})에도 두고,
   다른 기기에서 같은 계정으로 들어오면 불러옴.
   - 서버 { club: 구단 JSON 글, coin: 코인 JSON 글, at: 저장 시각, n: 선수 수, dev: 기기 번호, prev: 덮어쓰기 전 구단(고르기로 덮을 때만) }
   - 이 기기(localStorage) bb_cloud { uid, at: 마지막으로 맞춘 서버 시각, dirty: 그 뒤 이 기기에서 바뀜 } · bb_club_bak: 계정 구단으로 바꾸기 전 이 기기 구단
   - 맞추는 법: 서버에 없으면 올림 / 이 기기에 없으면 받음 / 둘이 같으면 그대로 / 마지막으로 맞춘 뒤 한쪽만 바뀌었으면 그쪽을 따름
     / 둘 다 따로 바뀌었거나 처음 맞추는데 서로 다르면 덮어쓰지 않고 '내 구단'에 들어갈 때 어느 쪽을 쓸지 물어봄 (고르지 않은 쪽은 백업으로 남김)
   - 시험 모드와 계정 없는 기기에서는 하지 않음. 서버 규칙은 sports-day/database.rules.json baseball.saves */
const CLOUD = { busy:null, conflict:null, later:false, done:false, err:'', t:0, applying:false, lastAt:0 };
const cloudOn = () => !(typeof TEST !== 'undefined' && TEST) && typeof accCur === 'function' && !!accCur();
const cloudMeta = () => ls.get('bb_cloud', null) || {};
function cloudLocal(){ const club = ls.get('bb_club', null); return club && club.cards ? { club, coin: ls.get('bb_coin', null) || {} } : null; }
const cloudStr = loc => ({ club: JSON.stringify(loc.club), coin: JSON.stringify(loc.coin || {}) });
const cloudCount = club => club && club.cards ? Object.keys(club.cards).length : 0;
// 구단이나 코인이 바뀔 때마다(util.js ls.set) 부름: 몇 초 뒤 한꺼번에 올림
function cloudDirty(){
  if(CLOUD.applying || !cloudOn()) return;
  const m = cloudMeta(); if(!m.dirty){ m.dirty = true; ls.set('bb_cloud', m); }
  clearTimeout(CLOUD.t); CLOUD.t = setTimeout(() => { cloudSync().catch(() => {}); }, 4000);
}
async function cloudPush(uid, loc, prev){
  const s = cloudStr(loc), d = { club: s.club, coin: s.coin, at: RKDB.ts(), n: cloudCount(loc.club), dev: typeof rkPid === 'function' ? rkPid() : '' };
  if(prev && prev.club) d.prev = { club: prev.club, coin: prev.coin || '{}', at: prev.at || 0 };
  await RKDB.set('saves/' + uid, d);
  const at = await RKDB.get('saves/' + uid + '/at');
  ls.set('bb_cloud', { uid, at, dirty:false });
  return 'pushed';
}
function cloudApply(sv, uid){
  const loc = cloudLocal();
  if(loc){ const s = cloudStr(loc); if(s.club !== sv.club || s.coin !== sv.coin) ls.set('bb_club_bak', { club: loc.club, coin: loc.coin, at: Date.now() }); }   // 이 기기 구단은 지우지 않고 백업으로 둠
  CLOUD.applying = true;
  try{ ls.set('bb_club', JSON.parse(sv.club)); ls.set('bb_coin', JSON.parse(sv.coin || '{}')); }
  finally{ CLOUD.applying = false; }
  ls.set('bb_cloud', { uid, at: sv.at, dirty:false });
  if(typeof clubLoad === 'function') clubLoad();
  return 'pulled';
}
// 서버와 이 기기를 맞춤. 돌려주는 값: pushed·pulled·same·conflict·none(구단이 어디에도 없음)·off
function cloudSync(){
  if(!cloudOn()) return Promise.resolve('off');
  if(CLOUD.busy) return CLOUD.busy;
  CLOUD.busy = (async () => {
    try{
      const uid = await RKDB.uid(), sv = await RKDB.get('saves/' + uid), loc = cloudLocal(), m = cloudMeta();
      CLOUD.err = '';
      if(!sv || !sv.club) return loc ? cloudPush(uid, loc, null) : 'none';
      if(!loc) return cloudApply(sv, uid);
      const s = cloudStr(loc);
      if(s.club === sv.club && s.coin === sv.coin){ ls.set('bb_cloud', { uid, at: sv.at, dirty:false }); CLOUD.conflict = null; return 'same'; }
      if(m.uid === uid){
        if(m.at === sv.at) return m.dirty ? cloudPush(uid, loc, null) : 'same';   // 서버는 그대로, 이 기기만 바뀜
        if(!m.dirty) return cloudApply(sv, uid);   // 다른 기기에서 바뀜, 이 기기는 그대로
      }
      CLOUD.conflict = { uid, sv };
      return 'conflict';
    }catch(e){ CLOUD.err = typeof netErr === 'function' ? netErr(e) : String(e); return 'err'; }
    finally{ CLOUD.done = true; CLOUD.lastAt = Date.now(); }
  })().finally(() => { CLOUD.busy = null; });
  return CLOUD.busy;
}
// 계정으로 들어오거나 만든 뒤: 구단을 맞추고 한 줄 안내를 돌려줌
async function cloudAfterLogin(){
  CLOUD.conflict = null; CLOUD.later = false; CLOUD.done = false;
  const r = await cloudSync();
  if(r === 'pulled') return ' 계정에 저장된 구단을 불러왔습니다.';
  if(r === 'pushed') return ' 이 기기 구단을 계정에 저장했습니다. 다른 기기에서도 이 구단이 보입니다.';
  if(r === 'conflict') return ' 이 기기와 계정에 서로 다른 구단이 있습니다. 내 구단에 들어가면 어느 쪽을 쓸지 고릅니다.';
  if(r === 'err') return ` 구단은 아직 계정에 저장하지 못했습니다. (${CLOUD.err})`;
  return '';
}
function cloudOut(){ CLOUD.conflict = null; CLOUD.later = false; CLOUD.done = false; CLOUD.err = ''; }

/* ---------- 내 구단에 들어갈 때 (club-ui.js clubHomeScreen 맨 앞) ---------- */
function cloudGate(){
  CLOUD.waiting = false;
  if(!cloudOn()) return null;
  if(CLOUD.conflict && !CLOUD.later) return cloudPickScreen();
  const old = Date.now() - CLOUD.lastAt > 20000;
  if(typeof CLUB !== 'undefined' && !CLUB && (!CLOUD.done || old)){   // 이 기기에 구단이 없으면 계정 구단을 먼저 불러 봄 (그사이 다른 기기에서 올렸을 수 있음)
    CLOUD.waiting = true;
    cloudSync().then(() => { if(CLOUD.waiting && UI.make === clubHomeScreen){ CLOUD.waiting = false; go(clubHomeScreen, 'click'); } });
    return cloudWaitScreen();
  }
  if(old && !CLOUD.busy) cloudSync().then(r => { if(r === 'pulled' && UI.make === clubHomeScreen) stay('다른 기기에서 바뀐 구단을 불러왔습니다.'); else if(r === 'conflict' && UI.make === clubHomeScreen) go(cloudPickScreen, 'click'); }).catch(() => {});   // 다른 기기에서 바뀌었는지 뒤에서 확인
  return null;
}
function cloudWaitScreen(){ return { q:'계정에 저장된 구단을 불러오는 중입니다…', back: v => go(homeScreen, v), opts:[] }; }
function cloudDesc(club, coin, at){
  const n = cloudCount(club), c = coin && typeof coin.n === 'number' ? coin.n : 0;
  return `${(club && club.name) || '이름 없는 구단'}, 선수 ${n}명, 코인 ${c.toLocaleString('ko-KR')}개${at ? `, ${new Date(at).toLocaleDateString('ko-KR')} 저장` : ''}`;
}
function cloudPickScreen(){
  const k = CLOUD.conflict, loc = cloudLocal();
  if(!k || !loc) return clubHomeScreen();
  let svClub = null, svCoin = null; try{ svClub = JSON.parse(k.sv.club); svCoin = JSON.parse(k.sv.coin || '{}'); }catch(e){}
  return { q:'구단 고르기. 이 기기와 계정에 서로 다른 구단이 있습니다. 어느 쪽을 쓸까요? 고르지 않은 쪽은 지우지 않고 백업으로 남겨 둡니다.', back: v => { CLOUD.later = true; go(homeScreen, v); },
    note:[`이 기기 구단: ${cloudDesc(loc.club, loc.coin)}.`, `계정 구단: ${cloudDesc(svClub, svCoin, k.sv.at)}.`],
    opts:[
      { n:1, t:`계정 구단 쓰기: ${(svClub && svClub.name) || '이름 없음'}, 선수 ${cloudCount(svClub)}명`, s:`${cloudDesc(svClub, svCoin)}. 이 기기 구단은 백업으로 남습니다.`, act: v => { cloudApply(k.sv, k.uid); CLOUD.conflict = null; go(clubHomeScreen, v, ['계정에 저장된 구단을 불러왔습니다.']); } },
      { n:2, t:`이 기기 구단 올리기: ${loc.club.name || '이름 없음'}, 선수 ${cloudCount(loc.club)}명`, s:`${cloudDesc(loc.club, loc.coin)}. 계정에 있던 구단은 서버에 백업으로 남습니다.`, act: v => {
        go(() => ({ q:'계정에 올리는 중입니다…', opts:[] }), v);
        cloudPush(k.uid, loc, k.sv).then(() => { CLOUD.conflict = null; go(clubHomeScreen, 'click', ['이 기기 구단을 계정에 올렸습니다. 다른 기기에서도 이 구단이 보입니다.']); })
          .catch(e => { CLOUD.later = true; go(clubHomeScreen, 'click', [`올리지 못했습니다. ${typeof netErr === 'function' ? netErr(e) : ''}`]); });
      } },
      { n:3, t:'나중에 고르기', s:'이번에는 이 기기 구단으로 합니다. 고를 때까지 계정에는 올리지 않습니다.', act: v => { CLOUD.later = true; go(clubHomeScreen, v); } },
    ] };
}
// 처음 켤 때: 계정으로 들어와 있는 기기면 구단을 맞춤 (Firebase는 이때 처음 불러옴)
if(typeof window !== 'undefined' && window && window.addEventListener) window.addEventListener('load', () => setTimeout(() => { if(cloudOn()) cloudSync().catch(() => {}); }, 2500));

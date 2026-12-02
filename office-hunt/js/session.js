'use strict';
/* ===================== 처음 들어오기: 마스터 시작 · 초대 링크 · 이름 =====================
   - 마스터: office1/meta 가 비어 있을 때 처음 "마스터로 시작"을 누른 기기
   - 직원: 마스터가 보낸 링크(#k=초대키)로 들어오면 자동 등록, 링크가 없으면 키를 붙여 넣음
   - 마스터 기기를 잃으면 복구 코드로 다른 기기가 마스터를 되찾음 */
const hashKey = () => { const m = /[#&]k=([A-Za-z0-9_-]{20,100})/.exec(location.hash || ''); return m ? m[1] : ''; };
const clearHash = () => { try{ history.replaceState(history.state, '', location.pathname + location.search); }catch(e){} };
const normRecovery = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const fmtRecovery = s => s.replace(/(.{5})(?=.)/g, '$1-');
const genRecovery = () => randKey(20, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
const keyFromInput = s => { s = String(s || '').trim(); const m = /[#&?]k=([A-Za-z0-9_-]{20,100})/.exec(s); return m ? m[1] : (/^[A-Za-z0-9_-]{20,100}$/.test(s) ? s : ''); };

let gateState = { joining:false, err:'', tried:false };
function gateEl(){ return $('#gate'); }
function showGate(html, focusSel){
  $('#app').hidden = true; const g = gateEl(); g.hidden = false;
  g.innerHTML = `<div class="gate-wrap">
    <div class="installBanner install" hidden><img src="icon-192.png" alt=""><div class="install-t"><b>홈 화면에 설치해 두세요</b><span>설치하면 다음부터 주소를 치지 않고 아이콘으로 바로 열립니다.</span>
      <div class="row"><button class="btn sm primary" data-act="install">설치하기</button><button class="btn sm fsonly" data-act="fs">전체화면</button><button class="btn sm ghost" data-act="installLater">다음에</button></div></div></div>
    ${html}
    <p class="gate-foot"><button class="btn sm instonly" data-act="install">홈 화면에 설치하기</button> <span class="pill net warn">연결 중</span></p></div>`;
  paintInstall(); onNetChange();
  const f = g.querySelector(focusSel || 'h1'); if(f){ if(!/^(INPUT|TEXTAREA)$/.test(f.tagName)) f.tabIndex = -1; f.focus(); }
}
const gateMsg = (t, extra = '') => showGate(`<h1>사무실 찾기</h1><p class="lead" role="status">${esc(t)}</p>${extra}`);

async function boot(){
  gateMsg('연결하는 중입니다.');
  try{ DB = DEMO ? demoDB() : await firebaseDB(); }
  catch(e){ gateMsg('서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.', '<div class="row"><button class="btn primary" onclick="location.reload()">다시 시도</button></div>'); return; }
  S.uid = DB.uid; applyView(); S.dev = deviceInfo(); S.name = ls.get('name_' + (DEMO ? S.uid : 'x'), '');
  DB.on('meta', v => { S.meta = v || null; S.metaLoaded = true; route(); }, () => { S.metaLoaded = true; route(); });
  DB.on('members/' + S.uid, v => { S.member = v || null; S.memberLoaded = true; route(); }, () => { S.member = null; S.memberLoaded = true; route(); });
  DB.on('banned/' + S.uid, v => { S.banned = !!v; route(); }, () => {});
}

let appShown = false, nameWait = false;
function route(){
  if(!S.metaLoaded || !S.memberLoaded) return;
  if(gateState.joining) return;                      // 가입·마스터 시작 결과를 기다리는 동안은 화면을 바꾸지 않음(서버가 거절하면 되돌려지므로)
  if(isStaff()){
    startData();
    const mine = S.roster[S.uid];
    if(!S.rosterReady) return;                       // 직원 이름표를 읽는 중
    if(!mine || !mine.n){ if(!nameWait || !gateEl().querySelector('#nameForm')) gateName(isMaster() && !mine); return; }
    S.name = mine.n; ls.set('name_' + (DEMO ? S.uid : 'x'), S.name);
    if(!appShown && !viewSaved()){ if(!viewWait || !gateEl().querySelector('#viewChoose')) gateView(); return; }   // 보는 방식을 아직 안 골랐으면(새 직원·예전 기기) 한 번 물음
    viewWait = false;
    if(!appShown) showApp();
    return;
  }
  if(S.started) stopData();
  if(appShown){ appShown = false; $('#app').hidden = true; if(typeof forceCloseDetail === 'function' && D) forceCloseDetail(); closeModal(); }
  if(nameWait && gateEl().querySelector('#nameForm[data-master="1"]')) return;   // 마스터로 시작하려고 이름을 쓰는 중
  if(S.banned){ gateMsg('이 기기는 마스터가 팀에서 내보냈습니다. 다시 들어오려면 마스터에게 문의하세요.'); return; }
  const key = hashKey();
  if(!S.meta){ gateStartMaster(); return; }
  if(key && !gateState.tried){ gateState.tried = true; gateState.joining = true; gateMsg('초대 링크로 들어가는 중입니다.'); joinWithKey(key); return; }
  gateInvite();
}
async function joinWithKey(key){
  try{ await DB.set('members/' + S.uid, { key, at:DB.ts() }); clearHash(); gateState.joining = false; gateState.err = ''; route(); }
  catch(e){
    gateState.joining = false;
    gateState.err = isDenied(e) ? '초대 링크가 맞지 않거나 새로 만들어져 예전 링크가 되었습니다. 마스터에게 새 링크를 받으세요.' : '들어가지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.';
    gateInvite();
  }
}

/* 마스터가 아직 없을 때 */
function gateStartMaster(){
  showGate(`<h1>사무실 찾기</h1>
    <p class="lead">동작구에서 노유자시설 사무실을 찾는 일을 직원들이 함께 기록하는 도구입니다.</p>
    <p>아직 마스터가 정해지지 않았습니다. 이 기기를 <b>마스터</b>로 시작하면, 직원을 초대하는 링크를 만들고 직원을 관리할 수 있습니다. 처음 누른 기기 하나만 마스터가 됩니다.</p>
    <div class="row"><button class="btn primary big" data-act="startMaster">마스터로 시작</button></div>
    ${gateKeyBox()}`);
}
function gateKeyBox(open){
  return `<details class="box"${open ? ' open' : ''}><summary>초대 키를 가지고 있어요</summary>
    <form id="keyForm" class="stack"><div class="field"><label for="keyIn">초대 링크 또는 초대 키 붙여 넣기</label><input id="keyIn" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
    <div class="row"><button class="btn primary" type="submit">들어가기</button></div></form></details>`;
}
function gateInvite(){
  const err = gateState.err;
  showGate(`<h1>사무실 찾기</h1>
    <p class="lead"><b>마스터에게 받은 초대 링크로 들어오세요.</b></p>
    <p>이 도구는 초대받은 직원만 쓸 수 있습니다. 카카오톡 등으로 받은 링크를 누르면 비밀번호 없이 바로 들어옵니다.</p>
    ${err ? `<p class="msg" role="alert">${esc(err)}</p>` : ''}
    ${gateKeyBox(true)}
    <details class="box"><summary>마스터 기기를 잃어버렸어요 (복구 코드)</summary>
      <form id="recForm" class="stack"><p class="muted">마스터가 처음 시작할 때 받은 복구 코드를 넣으면, 이 기기가 새 마스터가 됩니다. 예전 기기는 마스터 권한을 잃습니다.</p>
      <div class="field"><label for="recIn">복구 코드</label><input id="recIn" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>
      <div class="row"><button class="btn" type="submit">마스터 되찾기</button></div></form></details>`);
}

/* 이름 입력 (필수) */
function gateName(forMaster){
  nameWait = true;
  showGate(`<h1 id="nameH">${forMaster ? '마스터 이름을 입력하세요' : '이름을 입력하세요'}</h1>
    <p>다른 직원들이 누가 입력했는지 알 수 있도록 모든 기록에 이름이 함께 남습니다. 이 기기 정보(<b>${esc(S.dev)}</b>)도 함께 기록됩니다.</p>
    <form id="nameForm" class="stack" data-master="${forMaster ? 1 : ''}"><div class="field"><label for="nameIn">이름 (필수, 20자까지)</label><input id="nameIn" type="text" maxlength="20" required autocomplete="name" value="${esc(S.name)}"></div>
    <p id="nameErr" class="msg" role="alert" hidden></p>
    <div class="row"><button class="btn primary big" type="submit">${forMaster ? '마스터로 시작하기' : '들어가기'}</button></div></form>`, '#nameIn');
}
async function submitName(form){
  const name = form.querySelector('#nameIn').value.trim().slice(0, 20); const err = form.querySelector('#nameErr');
  if(!name){ err.hidden = false; err.textContent = '이름을 입력해 주세요.'; form.querySelector('#nameIn').focus(); return; }
  const forMaster = !!form.dataset.master && !isMaster();
  form.querySelector('button[type=submit]').disabled = true;
  gateState.joining = true;
  try{
    if(forMaster){
      const rc = genRecovery(), key = randKey(32);
      await DB.set('meta', { master:S.uid, n:name, at:DB.ts() });
      S.meta = { master:S.uid, n:name, at:Date.now() };
      await DB.update('', { 'secret/key':key, 'secret/recovery':rc, ['roster/' + S.uid]:{ n:name, dev:S.dev, seen:DB.ts(), at:DB.ts() } });
      S.newRecovery = rc;
    } else {
      await DB.update('', { ['roster/' + S.uid]:{ n:name, dev:S.dev, seen:DB.ts(), at:DB.ts() } });
    }
    S.name = name; nameWait = false; gateState.joining = false; route();
  }catch(e){
    gateState.joining = false;
    form.querySelector('button[type=submit]').disabled = false;
    err.hidden = false; err.textContent = forMaster && isDenied(e) ? '이미 다른 기기가 마스터로 시작했습니다. 마스터에게 초대 링크를 받으세요.' : '저장하지 못했습니다. 다시 시도해 주세요.';
    if(forMaster && isDenied(e)){ gateState.tried = false; S.metaLoaded = false; }
  }
}
async function recoverMaster(code){
  code = normRecovery(code);
  if(code.length < 12){ gateState.err = '복구 코드를 확인해 주세요.'; gateInvite(); return; }
  try{
    await DB.set('recover/' + S.uid, code);
    await DB.set('meta', { master:S.uid, n:S.name || '마스터', at:DB.ts() });
    // 새 마스터가 되면 복구 코드를 바꾸고 쓴 코드 칸을 지움
    const rc = genRecovery();
    await DB.update('', { 'secret/recovery':rc, ['recover/' + S.uid]:null });
    S.newRecovery = rc; S.recovered = true;
    if(S.meta) S.meta.master = S.uid;
  }catch(e){ gateState.err = isDenied(e) ? '복구 코드가 맞지 않습니다.' : '복구하지 못했습니다. 인터넷 연결을 확인해 주세요.'; gateInvite(); }
}

document.addEventListener('submit', e => {
  const f = e.target;
  if(f.id === 'nameForm'){ e.preventDefault(); submitName(f); }
  else if(f.id === 'keyForm'){ e.preventDefault(); const k = keyFromInput(f.querySelector('#keyIn').value); if(!k){ gateState.err = '초대 링크나 초대 키를 확인해 주세요.'; gateInvite(); return; } gateState.joining = true; gateMsg('들어가는 중입니다.'); joinWithKey(k); }
  else if(f.id === 'recForm'){ e.preventDefault(); recoverMaster(f.querySelector('#recIn').value); }
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act="startMaster"]'); if(b){ gateName(true); }
});
// 같은 창에서 새 초대 링크를 다시 누르면(주소 뒤 #k=만 바뀜) 다시 들어가 봄
addEventListener('hashchange', () => { if(hashKey() && !isStaff() && DB){ gateState.tried = false; gateState.joining = false; gateState.err = ''; route(); } });

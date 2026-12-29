'use strict';
/* ===================== 설정 화면 · 마스터 메뉴 · CSV ===================== */
let setBuilt = false, condBase = '', labBase = {};

function inviteLink(){
  if(!S.secret || !S.secret.key) return '';
  return location.origin + location.pathname + location.search + '#k=' + S.secret.key;
}
function staffHtml(){
  const ppl = Object.entries(S.roster).filter(([, r]) => r && r.n).sort((a, b) => (b[1].seen || 0) - (a[1].seen || 0));
  if(!ppl.length) return '<p class="muted">아직 직원이 없습니다.</p>';
  return '<ul class="items staff">' + ppl.map(([u, r]) => {
    const on = !!S.live[u], mst = S.meta && S.meta.master === u;
    const kick = isMaster() && !mst && u !== S.uid ? `<button type="button" class="btn sm danger" data-act="kick" data-uid="${esc(u)}" aria-label="${esc(r.n)} 내보내기">내보내기</button>` : '';
    return `<li class="item row-item"><div class="item-main plain"><span class="t1">${esc(r.n)}${mst ? ' <span class="tag">마스터</span>' : ''}${u === S.uid ? ' <span class="tag">나</span>' : ''}</span>${srComma}<span class="t3">${esc(r.dev || '')}${r.dev ? ' · ' : ''}${on ? '지금 접속 중' : '마지막 접속 ' + esc(fullTime(r.seen))}</span></div>${kick}</li>`;
  }).join('') + '</ul>';
}
function paintStaff(){ const b = $('#staffBox'); if(b) setHtmlSafe(b, staffHtml()); }
function masterHtml(){
  if(!S.secret) return '<p class="muted">불러오는 중입니다.</p>';
  const link = inviteLink();
  return `<p>이 <b>초대 링크</b>를 직원에게만 보내세요. 누르면 바로 직원으로 등록됩니다.</p>
    <div class="field"><label for="invLink">초대 링크</label><input id="invLink" type="text" readonly value="${esc(link)}"></div>
    <div class="btngrid"><button type="button" class="btn primary" data-act="inviteShare">초대 링크 보내기</button><button type="button" class="btn" data-act="inviteCopy">초대 링크 복사</button>
    <button type="button" class="btn" data-act="rekey">초대 키 새로 만들기</button><button type="button" class="btn" data-act="showRecovery">마스터 복구 코드 보기</button></div>`;
}
function paintSettingsMaster(){
  const b = $('#masterBox'); if(!b) return;
  setHtmlSafe(b, masterHtml());
  const i = $('#invLink'); if(i && S.secret && i.value !== inviteLink()) i.value = inviteLink();   // 초점이 안에 있어 다시 못 그렸어도 링크 값은 바꿈
}

/* ----- 설정 하위 탭 ----- */
const SET_TABS = [
  { k:'view', n:'화면', i:'view' }, { k:'me', n:'내 정보', i:'assignee' }, { k:'text', n:'문구', i:'memo' }, { k:'data', n:'자료', i:'log' }, { k:'master', n:'마스터', i:'center', master:true },
];
const DX_TABS = [{ k:'file', n:'파일' }, { k:'sms', n:'뿌리오' }, { k:'hlp', n:'번호 찾기 도우미' }];
const TX_TABS = [{ k:'cond', n:'조건 문구' }, { k:'ag', n:'부동산 상태' }, { k:'ls', n:'매물 상태' }];
const setTabList = () => SET_TABS.filter(t => !t.master || isMaster());
function selectSetTab(k, focus){
  const list = setTabList(); if(!list.some(t => t.k === k)) k = 'view';
  list.forEach(t => {
    const on = t.k === k, b = $('#stab-' + t.k); if(!b) return;
    b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $('#sp-' + t.k).hidden = !on;
  });
  ls.set('settab', k);
  if(focus){ const h = $('#sh-' + k); if(h) h.focus(); }
}
function selectTx(k, focus){
  TX_TABS.forEach(t => {
    const on = t.k === k, b = $('#xtab-' + t.k); if(!b) return;
    b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $('#tx-' + t.k).hidden = !on;
  });
  $('#labForm').hidden = k === 'cond';
  ls.set('txtab', k);
  if(focus){ const p = k === 'cond' ? $('#condTa') : $('#tx-' + k + ' input'); if(p) p.focus(); }
}
function selectDataTab(k, focus){
  if(!DX_TABS.some(t => t.k === k)) k = 'file';
  DX_TABS.forEach(t => { const on = t.k === k, b = $('#ytab-' + t.k); if(!b) return; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $('#dx-' + t.k).hidden = !on; });
  ls.set('dxtab', k);
  if(k === 'sms'){ const b = $('#dx-sms'); if(!b.contains(document.activeElement)) b.innerHTML = ppHtml(); selectPpTab(ls.get('pptab', 'get'), false); }
  if(k === 'hlp') paintHelper();
  if(focus){ const p = k === 'sms' ? $('#ppTabs [aria-selected=true]') : $('#dx-' + k + ' select, #dx-' + k + ' input, #dx-' + k + ' button'); if(p) p.focus(); }
}
/* 방향키: 탭 줄 안에서 옮기면 바로 그 탭이 열리고 초점은 탭 줄에 남음 */
function subTabKey(e){
  const tab = e.target.closest('[role=tab]'); if(!tab) return;
  const tabs = $$('[role=tab]', tab.closest('[role=tablist]')); let i = tabs.indexOf(tab), n = -1;
  if(e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tabs.length;
  else if(e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i + tabs.length - 1) % tabs.length;
  else if(e.key === 'Home') n = 0; else if(e.key === 'End') n = tabs.length - 1;
  if(n < 0) return;
  e.preventDefault(); const t = tabs[n];
  if(t.dataset.stab) selectSetTab(t.dataset.stab, false); else if(t.dataset.ytab) selectDataTab(t.dataset.ytab, false); else if(t.dataset.atab) asgSelectTab(t.dataset.atab, false); else if(t.dataset.ptab) selectPpTab(t.dataset.ptab, false); else selectTx(t.dataset.xtab, false);
  t.focus();
}

function buildSettings(){
  const box = $('#setBox');
  const cond = S.cfg.conditions ? S.cfg.conditions.t : DEFAULT_COND; condBase = cond;
  const labs = cfgLabels(); labBase = {};
  const labInput = (grp, o) => { const v = (labs[grp] && labs[grp][o.k]) || ''; labBase[grp + '_' + o.k] = v; return `<div class="field"><label for="lb_${grp}_${o.k}">${esc(o.n)}</label><input id="lb_${grp}_${o.k}" data-grp="${grp}" data-k="${o.k}" type="text" maxlength="20" value="${esc(v)}" placeholder="${esc(o.n)}"></div>`; };
  const radio = (name, v, label, small) => `<label class="rad"><input type="radio" name="${name}" value="${v}"> <span>${small ? `<b>${label}</b><small class="muted">${small}</small>` : label}</span></label>`;
  const panel = (k, inner) => `<section id="sp-${k}" class="setpanel" role="tabpanel" aria-labelledby="stab-${k}" hidden><h2 id="sh-${k}" tabindex="-1">${SET_TABS.find(t => t.k === k).n}</h2>${inner}</section>`;
  const fsz = ls.get('fsize', 'm');
  box.innerHTML = `
  <div id="setTabs" class="subtabs" role="tablist" aria-label="설정 나누기">${setTabList().map(t => `<button type="button" id="stab-${t.k}" class="stab" role="tab" aria-selected="false" aria-controls="sp-${t.k}" tabindex="-1" data-stab="${t.k}">${ico(t.i, 20)}<span>${t.n}</span></button>`).join('')}</div>
  ${panel('view', `<div class="setgrid">
    <fieldset class="fs wide"><legend>보는 방식</legend><div class="radios g2">${['visual', 'sr'].map(k => radio('viewmode', k, VIEW_INFO[k].n, VIEW_INFO[k].s)).join('')}</div></fieldset>
    <fieldset class="fs"><legend>밝기</legend><div class="radios g3">${['auto', 'light', 'dark'].map(k => radio('theme', k, THEME_INFO[k])).join('')}</div></fieldset>
    <fieldset class="fs"><legend>글자 크기</legend><div class="radios g3">${[['m', '보통'], ['l', '크게'], ['xl', '아주 크게']].map(([k, n]) => radio('fsize', k, n)).join('')}</div></fieldset>
    <div class="wide pwa-row">${pwaSettingsHtml()}</div></div>`)}
  ${panel('me', `<form id="nameChg" class="namechg"><div class="field"><label for="meName">내 이름</label><input id="meName" type="text" maxlength="20" required value="${esc(S.name)}"></div><button class="btn" type="submit">이름 바꾸기</button></form>
    <p class="muted small">이 기기: ${esc(S.dev)}${DEMO ? ' · 연습 모드(이 브라우저 안에서만 저장)' : ''}</p>
    <h3 id="staffH">접속한 직원</h3><div id="staffBox"></div>`)}
  ${panel('text', `<div id="txTabs" class="subtabs" role="tablist" aria-label="고칠 문구 고르기">${TX_TABS.map(t => `<button type="button" id="xtab-${t.k}" class="stab" role="tab" aria-selected="false" aria-controls="tx-${t.k}" tabindex="-1" data-xtab="${t.k}">${t.n}</button>`).join('')}</div>
    <div id="tx-cond" role="tabpanel" aria-labelledby="xtab-cond" hidden><form id="condForm" class="stack"><div class="field"><label for="condTa">조건 문구 (위쪽 조건 보기·문자에 쓰임)</label><textarea id="condTa" rows="8">${esc(cond)}</textarea></div>
      <p id="condMeta" class="muted small"></p><p id="condNotice" class="notice" role="status" hidden></p>
      <div class="row wrap"><button class="btn primary" type="submit">조건 문구 저장</button><button type="button" class="btn" data-act="condReset">기본 문구로 되돌리기</button></div></form></div>
    <form id="labForm" class="stack" hidden><p class="muted small">비워 두면 기본 이름을 씁니다.</p>
      <div id="tx-ag" role="tabpanel" aria-labelledby="xtab-ag" hidden><div class="fsgrid">${AG_ST.map(o => labInput('ag', o)).join('')}</div></div>
      <div id="tx-ls" role="tabpanel" aria-labelledby="xtab-ls" hidden><div class="fsgrid">${LS_ST.map(o => labInput('ls', o)).join('')}</div></div>
      <p id="labNotice" class="notice" role="status" hidden></p>
      <div class="row"><button class="btn primary" type="submit">상태 이름 저장</button></div></form>`)}
  ${panel('data', `<div id="dxTabs" class="subtabs" role="tablist" aria-label="자료 나누기">${DX_TABS.map(t => `<button type="button" id="ytab-${t.k}" class="stab" role="tab" aria-selected="false" aria-controls="dx-${t.k}" tabindex="-1" data-ytab="${t.k}">${t.n}</button>`).join('')}</div>
    <div id="dx-file" role="tabpanel" aria-labelledby="ytab-file" hidden><div class="setgrid">
    <fieldset class="fs"><legend>내보내기 (엑셀에서 열림)</legend><div class="btngrid"><button type="button" class="btn" data-act="exportAg">부동산 CSV</button><button type="button" class="btn" data-act="exportLs">매물 CSV</button></div></fieldset>
    <fieldset class="fs"><legend>불러오기</legend><div class="btngrid"><button type="button" class="btn" data-act="importAg">부동산 CSV·JSON 불러오기</button>${isMaster() ? '<button type="button" class="btn" data-act="seedLoad">동작구 기본 목록 불러오기</button>' : ''}</div><input id="impFile" type="file" accept=".csv,.json,text/csv,application/json" hidden>
    <p class="muted small">파일 첫 줄은 <b>상호, 주소, 동, 전화</b> 같은 제목이어야 합니다. 이미 있는 곳은 건너뜁니다.</p></fieldset></div>
    <p class="muted small">이 앱에 대해: 사무실 찾기 ${APP_VER}판 · ${esc(APP_ADDR)}</p></div>
    <div id="dx-sms" role="tabpanel" aria-labelledby="ytab-sms" hidden>${ppHtml()}</div>
    <div id="dx-hlp" role="tabpanel" aria-labelledby="ytab-hlp" hidden>${hlpHtml()}</div>`)}
  ${isMaster() ? panel('master', '<div id="masterBox"></div>') : ''}`;
  $$('input[name=fsize]', box).forEach(r => { r.checked = r.value === fsz; r.addEventListener('change', () => { if(r.checked){ ls.set('fsize', r.value); applyFontSize(); } }); });
  $$('input[name=theme]', box).forEach(r => { r.checked = r.value === themeSaved(); r.addEventListener('change', () => { if(r.checked){ setTheme(r.value); announce('밝기를 ' + THEME_INFO[r.value] + '(으)로 바꿨습니다'); } }); });
  pwaSettingsBind(box); setBuilt = true;
  paintViewSettings(); $$('input[name=viewmode]', box).forEach(r => r.addEventListener('change', () => { if(r.checked){ setView(r.value); announce('보는 방식을 ' + VIEW_INFO[r.value].n + '(으)로 바꿨습니다'); } }));
  paintStaff(); paintSettingsMaster(); paintCondMeta();
  selectSetTab(ls.get('settab', 'view'), false);
  const tx = ls.get('txtab', 'cond'); selectTx(TX_TABS.some(t => t.k === tx) ? tx : 'cond', false);
  selectDataTab(ls.get('dxtab', 'file'), false); ppSync(); paintHelper();
}
function applyFontSize(){ document.documentElement.dataset.fs = ls.get('fsize', 'm'); }
function paintCondMeta(){
  const c = S.cfg.conditions, m = $('#condMeta'); if(!m) return;
  m.textContent = c ? '마지막으로 고친 사람: ' + c.n + ' · ' + fullTime(c.at) : '아직 고친 적이 없는 기본 문구입니다.';
}
function goConditionsEdit(){
  selectTab('settings', false);
  selectSetTab('text', false); selectTx('cond', false);
  const ta = $('#condTa'); if(ta){ ta.scrollIntoView({ block:'center' }); ta.focus(); }
}
/* 다른 직원이 설정(조건 문구·상태 이름)을 바꿨을 때 */
function cfgChanged(){
  if(!setBuilt) return;
  const c = S.cfg.conditions, ta = $('#condTa');
  const remote = c ? c.t : DEFAULT_COND;
  if(remote !== condBase){
    const foreign = c && c.by !== S.uid;
    if(ta.value === condBase){ ta.value = remote; condBase = remote; if(foreign){ const n = $('#condNotice'); n.hidden = false; n.textContent = c.n + '님이 방금 조건 문구를 고쳤습니다. 새 문구로 바꿨습니다.'; } }
    else { condBase = remote; const n = $('#condNotice'); n.hidden = false; n.textContent = (c ? c.n : '다른 직원') + '님이 방금 조건 문구를 고쳤습니다. 입력 중인 글은 그대로 두었습니다. 저장하면 내 글이 남습니다.'; }
  }
  paintCondMeta();
  const labs = cfgLabels(); let kept = false;
  $$$('#labForm [data-grp]').forEach(inp => {
    const key = inp.dataset.grp + '_' + inp.dataset.k, remote = (labs[inp.dataset.grp] && labs[inp.dataset.grp][inp.dataset.k]) || '';
    if(remote === labBase[key]) return;
    if(inp.value === labBase[key]) inp.value = remote; else kept = true;
    labBase[key] = remote;
  });
  if(kept){ const n = $('#labNotice'); n.hidden = false; n.textContent = '다른 직원이 상태 이름을 고쳤습니다. 입력 중인 칸은 그대로 두었습니다.'; }
  // 목록의 상태 이름도 바뀜
  ['agency', 'listing'].forEach(k => {
    const L = LISTS[k]; L.dirty = true;
    if(listShown(k)){ if(labs.by && labs.by !== S.uid){ L.pend.add('_cfg'); showPending(k); } else L.render(); }
  });
}
document.addEventListener('change', e => {
  const t = e.target;
  if(t.dataset && t.dataset.pp){ ppSet(t); }
  else if(t.id === 'hlpScope'){ HLP.scope = t.value; ls.set('hlpScope', t.value); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if(t.dataset && t.dataset.pp === 'addr') ppSet(t);
  else if(t.id === 'ppFail'){ PP.fail = t.value; ppFailSync(); }
  else if(t.id === 'hlpAddr'){ HLP.addr = t.value; ls.set('hlpAddr', t.value); paintHelper(); }
});
document.addEventListener('submit', async e => {
  const f = e.target;
  if(f.id === 'nameChg'){
    e.preventDefault(); const v = $('#meName').value.trim().slice(0, 20); if(!v) return;
    try{ await DB.update('roster/' + S.uid, { n:v }); S.name = v; ls.set('name_' + (DEMO ? S.uid : 'x'), v); toast('이름을 바꿨습니다'); }catch(err){ toast('이름을 바꾸지 못했습니다'); }
  } else if(f.id === 'condForm'){
    e.preventDefault(); const t = $('#condTa').value.replace(/\r\n/g, '\n').trim();
    if(!t){ toast('조건 문구가 비어 있습니다'); return; }
    const up = { 'config/conditions':{ t, by:S.uid, n:S.name, at:DB.ts() } }; logEntry(up, '고침', 'c:', '조건 문구');
    if(await write(up, '조건 문구를 저장했습니다')){ condBase = t; $('#condNotice').hidden = true; }
  } else if(f.id === 'labForm'){
    e.preventDefault(); const lab = { ag:{}, ls:{} };
    $$$('#labForm [data-grp]').forEach(i => { const v = i.value.trim(); if(v) lab[i.dataset.grp][i.dataset.k] = v; });
    const up = { 'config/labels':{ ag:Object.keys(lab.ag).length ? lab.ag : null, ls:Object.keys(lab.ls).length ? lab.ls : null, by:S.uid, n:S.name, at:DB.ts() } }; logEntry(up, '고침', 'c:', '상태 이름');
    if(await write(up, '상태 이름을 저장했습니다')){ $$$('#labForm [data-grp]').forEach(i => { labBase[i.dataset.grp + '_' + i.dataset.k] = i.value.trim(); }); $('#labNotice').hidden = true; }
  }
});

/* ----- 마스터 기능 ----- */
async function shareInvite(){
  const url = inviteLink(); if(!url) return;
  if(navigator.share){ try{ await navigator.share({ title:'사무실 찾기 초대', text:'사무실 찾기 초대 링크입니다. 누르면 바로 들어와집니다. 다른 사람에게 전달하지 마세요.', url }); return; }catch(e){ if(e && e.name === 'AbortError') return; } }
  copyInvite();
}
function copyInvite(){ copyText(inviteLink()).then(() => toast('초대 링크를 복사했습니다'), () => { const i = $('#invLink'); if(i){ i.focus(); i.select(); } toast('복사하지 못했습니다. 칸의 링크를 길게 눌러 복사해 주세요'); }); }
function showRecovery(first){
  const rc = fmtRecovery((S.secret && S.secret.recovery) || S.newRecovery || '');
  openModal(`<h2>${first ? '마스터 복구 코드를 적어 두세요' : '마스터 복구 코드'}</h2><div class="mbody"><p>마스터 기기를 잃어버렸거나 브라우저 정보가 지워졌을 때, 이 코드를 처음 화면의 <b>마스터 기기를 잃어버렸어요</b>에 넣으면 다른 기기가 마스터가 됩니다. <b>종이에 적어 안전한 곳에 두세요.</b> 다른 사람에게 알려 주지 마세요.</p>
    <p class="code" id="rcCode" tabindex="0" aria-label="복구 코드 ${esc(rc.replace(/-/g, ' '))}">${esc(rc)}</p></div>
    <div class="row wrap"><button type="button" class="btn" data-copy>코드 복사</button><button type="button" class="btn primary" data-close>${first ? '적어 두었습니다' : '닫기'}</button></div>`,
    { focus:'h2', onClick(e){ if(e.target.closest('[data-copy]')) copyText(rc).then(() => toast('복구 코드를 복사했습니다'), () => toast('복사하지 못했습니다')); } });
}
function kickStaff(uid){
  const r = S.roster[uid]; if(!r) return;
  confirmModal(r.n + '님을 내보낼까요?', '<p>내보내면 이 기기는 더 이상 자료를 보거나 고칠 수 없고, 같은 초대 링크로도 다시 들어오지 못합니다. 이미 남긴 기록과 메모는 그대로 남습니다.</p>', '내보내기', async () => {
    const up = { ['members/' + uid]:null, ['roster/' + uid]:null, ['banned/' + uid]:true }; logEntry(up, '직원을 내보냄: ' + r.n, 's:', '직원');
    await write(up, r.n + '님을 내보냈습니다');
  }, { danger:true });
}
function rekey(){
  confirmModal('초대 키를 새로 만들까요?', '<p>새로 만들면 <b>예전에 보낸 초대 링크로는 더 이상 들어올 수 없습니다</b>. 이미 들어온 직원은 그대로 쓸 수 있습니다. 링크가 새어 나갔을 때 쓰세요.</p>', '새로 만들기', async () => {
    try{ await DB.set('secret/key', randKey(32)); toast('초대 키를 새로 만들었습니다. 새 링크를 보내 주세요'); }catch(e){ toast('만들지 못했습니다'); }
  });
}

/* ----- CSV 내보내기 ----- */
const lastNote = (kind, id) => notesOf(kind, id).map(n => n.n + ' ' + fullTime(n.at) + ': ' + n.t.replace(/\s+/g, ' ')).join(' / ');
function exportAgencies(){
  const cfg = cfgLabels();
  const rows = [['상호', '대표자', '주소', '동', '전화', '등록번호', '실재확인', '상태', '다시연락일', '담당자', '문자보낼번호', '추가연락처', '추가연락처상태', '단체문자보낸날', '최근입력자', '최근입력시각', '메모']];
  Object.entries(S.agencies).sort((a, b) => String(a[1].dong || '').localeCompare(String(b[1].dong || ''), 'ko') || String(a[1].name).localeCompare(String(b[1].name), 'ko')).forEach(([id, a]) => {
    rows.push([a.name, a.rep, a.addr, a.dong, (a.phones || []).join(' / '), a.regno, a.ver === 'ok' ? '확인됨' : a.ver === 'gone' ? '폐업·없음' : '미확인', agStatusText(a, cfg), a.re, a.asgN, smsNums(a).join(' / '), extraNums(a).join(' / '), (MOB_ST.find(o => o.k === mobStat(a)) || {}).n, a.smsAt || '', hasAct(a) ? a.act.n : '', hasAct(a) ? fullTime(a.act.at) : '', lastNote('a', id)]);
  });
  download('부동산_' + ymd() + '.csv', toCSV(rows)); toast('부동산 ' + (rows.length - 1) + '곳을 CSV로 내보냈습니다');
}
function exportListings(){
  const cfg = cfgLabels();
  const yn = v => v === 'y' ? '예' : v === 'n' ? '아니오' : v === 'u' ? '모름' : '';
  const head = ['주소', '호실', '층', '면적(평)', '면적(㎡)', '보증금(만원)', '월세(만원)', '관리비(만원)', '소개한 부동산', '링크', '방문날짜', '상태', '노유자시설 여부', '이전 시설', '1층 또는 엘리베이터', '위반건축물 아님'];
  ACC_ITEMS.forEach(i => { head.push(i.n, i.n + ' 메모'); });
  head.push('최근입력자', '최근입력시각', '메모');
  const rows = [head];
  Object.entries(S.listings).forEach(([id, l]) => {
    const ag = l.agency && S.agencies[l.agency];
    const r = [l.addr, l.unit, l.floor, l.area, l.area != null ? toM2(l.area) : '', l.deposit, l.rent, l.mgmt, ag ? agTitle(ag) : '', l.link, l.visit, lsStatusText(l, cfg), l.use === 'y' ? '예' : l.use === 'n' ? '아니오' : '확인 필요', l.prev === 'other' ? (l.prevx || '기타') : (PREV.find(o => o.k === l.prev) || {}).n || '', yn(l.g1f), yn(l.gok)];
    ACC_ITEMS.forEach(i => { r.push(yn(l['c_' + i.k]), l['m_' + i.k]); });
    r.push(hasAct(l) ? l.act.n : '', hasAct(l) ? fullTime(l.act.at) : '', lastNote('l', id)); rows.push(r);
  });
  download('매물_' + ymd() + '.csv', toCSV(rows)); toast('매물 ' + (rows.length - 1) + '건을 CSV로 내보냈습니다');
}

/* ----- 불러오기 (CSV·JSON·기본 목록) ----- */
function normalizeAgency(r){
  const a = { name:String(r.name || '').trim(), rep:String(r.rep || '').trim(), addr:String(r.addr || '').trim(), dong:String(r.dong || '').trim(), regno:String(r.regno || '').trim() };
  a.phones = (Array.isArray(r.phones) ? r.phones : phonesFromText(r.phones)).map(s => String(s).trim()).filter(Boolean).slice(0, 8);
  if(!a.dong) a.dong = dongFromAddr(a.addr);
  if(r.ver === 'ok' || r.ver === 'gone') { a.ver = r.ver; a.verAt = r.verAt || null; a.verNote = r.verNote || null; }
  if(r.re && /^\d{4}-\d\d-\d\d$/.test(r.re)) a.re = r.re;
  if(r.st && AG_ST.some(o => o.k === r.st)) a.st = r.st;
  return a;
}
async function importAgencies(list, src){
  const have = new Set(Object.values(S.agencies).map(agKey));
  const add = []; let skip = 0, bad = 0;
  list.forEach(raw => {
    const a = normalizeAgency(raw);
    if(!a.name){ bad++; return; }
    const k = agKey(a); if(have.has(k)){ skip++; return; }
    have.add(k); add.push(a);
  });
  let okN = 0;
  for(let i = 0; i < add.length; i += 60){
    const up = {}, chunk = add.slice(i, i + 60);
    chunk.forEach(a => { const id = seedId(a); const f = clean({ ...a, src, by:S.uid, n:S.name, at:DB.ts() }); for(const k in f) up['agencies/' + id + '/' + k] = f[k]; });
    if(i + 60 >= add.length) logEntry(up, add.length + '곳을 ' + (src === 'seed' ? '기본 목록에서' : '파일에서') + ' 불러옴', 'i:', '부동산 목록');
    if(await write(up, false)) okN += chunk.length; else break;
  }
  openModal(`<h2>불러오기 결과</h2><div class="mbody"><p><b>${okN}곳</b>을 새로 넣었습니다.</p>${skip ? `<p>이미 있는 ${skip}곳은 건너뛰었습니다.</p>` : ''}${bad ? `<p>상호가 없는 ${bad}줄은 넣지 못했습니다.</p>` : ''}${add.length > okN ? `<p class="msg">${add.length - okN}곳은 저장하지 못했습니다. 연결을 확인하고 다시 해 보세요.</p>` : ''}</div><div class="row end"><button class="btn primary" data-close>확인</button></div>`);
}
const HEADMAP = { '상호':'name', '상호명':'name', '이름':'name', '사업장명':'name', '중개업소명':'name', '대표자':'rep', '대표':'rep', '주소':'addr', '소재지':'addr', '도로명주소':'addr', '동':'dong', '전화':'phones', '전화번호':'phones', '연락처':'phones', '등록번호':'regno', '다시연락일':'re' };
function csvToAgencies(text){
  const rows = parseCSV(text); if(rows.length < 2) return [];
  const head = rows[0].map(h => HEADMAP[h.trim()] || (h.trim() === '상태' ? 'stLabel' : ''));
  if(!head.includes('name')) return null;
  const cfg = cfgLabels();
  return rows.slice(1).map(r => {
    const o = {}; head.forEach((k, i) => { if(k && r[i] != null && String(r[i]).trim() !== '') o[k] = String(r[i]).trim(); });
    if(o.stLabel){ const hit = AG_ST.find(x => x.n === o.stLabel || agLabel(x.k, cfg) === o.stLabel); if(hit) o.st = hit.k; delete o.stLabel; }
    if(o.phones) o.phones = o.phones.split(/[\/;,\n]+/).map(s => s.trim()).filter(Boolean);
    return o;
  });
}
async function readFileText(file){
  const buf = await file.arrayBuffer();
  try{ return new TextDecoder('utf-8', { fatal:true }).decode(buf); }
  catch(e){ try{ return new TextDecoder('euc-kr').decode(buf); }catch(e2){ return new TextDecoder('utf-8').decode(buf); } }
}
async function onImportFile(file){
  try{
    const text = await readFileText(file); let list;
    if(/\.json$/i.test(file.name) || /^\s*[\[{]/.test(text)){ const j = JSON.parse(text); list = Array.isArray(j) ? j : j.items; }
    else list = csvToAgencies(text);
    if(!list){ openModal('<h2>불러오지 못했습니다</h2><div class="mbody"><p>첫 줄에 <b>상호</b>라는 제목이 있어야 합니다.</p></div><div class="row end"><button class="btn primary" data-close>확인</button></div>'); return; }
    if(!list.length){ toast('파일에 부동산이 없습니다'); return; }
    confirmModal('부동산 ' + list.length + '곳을 불러올까요?', '<p>이미 있는 곳은 건너뛰고 새로운 곳만 넣습니다.</p>', '불러오기', () => importAgencies(list, 'csv'));
  }catch(e){ toast('파일을 읽지 못했습니다'); }
}
async function loadSeed(){
  let j;
  try{ const r = await fetch('data/dongjak-seed.json', { cache:'no-cache' }); if(!r.ok) throw 0; j = await r.json(); }catch(e){ toast('기본 목록 파일을 불러오지 못했습니다'); return; }
  const items = (j && j.items) || [];
  if(!items.length){
    openModal(`<h2>기본 목록이 비어 있습니다</h2><div class="mbody"><p>아직 공공데이터로 만든 동작구 부동산 목록이 들어 있지 않습니다. ${esc(j.note || '')}</p><p>대신 <b>부동산 CSV·JSON 불러오기</b>로 목록 파일을 넣거나, 부동산 화면에서 하나씩 추가할 수 있습니다.</p></div><div class="row end"><button class="btn primary" data-close>확인</button></div>`);
    return;
  }
  confirmModal('동작구 부동산 ' + items.length + '곳을 불러올까요?', `<p>${esc(j.source || '공공데이터')}${j.fetchedAt ? ' (' + esc(j.fetchedAt) + ' 기준)' : ''}에서 가져온 목록입니다. 이미 있는 곳은 건너뜁니다.</p>`, '불러오기', () => importAgencies(items, 'seed'));
}

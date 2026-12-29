'use strict';
/* ===================== 앱 본체: 탭 · 단추 · 시작 ===================== */
let curTab = 'agency';
const TAB_KEYS = ['agency', 'listing', 'log', 'settings'];

function selectTab(k, focusHead = true){
  if(detailOpen()){ forceCloseDetail(); }
  curTab = k;
  TAB_KEYS.forEach(t => {
    const on = t === k, tab = $('#tab-' + t);
    tab.setAttribute('aria-selected', String(on)); tab.tabIndex = on ? 0 : -1;
    $('#tp-' + t).hidden = !on;
  });
  if(LISTS[k]) showList(k);
  if(k === 'settings'){ paintStaff(); paintSettingsMaster(); }
  if(focusHead){ const h = $('#h-' + k); if(h) h.focus(); }
  const sc = $('#main'); if(sc) window.scrollTo(0, 0);
}
function onTabKey(e){
  const tab = e.target.closest('[role=tab]'); if(!tab) return;
  let i = TAB_KEYS.indexOf(tab.dataset.tab), n = -1;
  if(e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % TAB_KEYS.length;
  else if(e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i + TAB_KEYS.length - 1) % TAB_KEYS.length;
  else if(e.key === 'Home') n = 0; else if(e.key === 'End') n = TAB_KEYS.length - 1;
  if(n < 0) return;
  e.preventDefault(); const t = $('#tab-' + TAB_KEYS[n]); t.tabIndex = 0; $$$('#tabbar [role=tab]').forEach(x => { if(x !== t) x.tabIndex = x.getAttribute('aria-selected') === 'true' ? 0 : -1; }); t.focus();
}
function netChanged(c){
  if(!appShown) return;
  if(netChanged.prev !== undefined && netChanged.prev !== c && DB.mode !== 'demo') toast(c ? '다시 연결되었습니다' : '연결이 끊겼습니다. 연결되면 자동으로 저장됩니다');
  netChanged.prev = c;
}

const ACT = {
  fs(){ FS.toggle(); },
  todayToggle(){ AG.due = !AG.due; AG.limit = AG_PAGE; renderAgency(); const b = $('#agToday button'); if(b) b.focus(); announce(AG.due ? '오늘 할 곳만 보여 줍니다' : '전체 목록으로 돌아갑니다'); },
  install(){ installSheet(); },
  installLater(){ UIP.installDismissed = true; saveUIP(); paintInstall(); },
  back(){ backFromDetail(); },
  cond(){ openConditions(); },
  addAgency(){ addAgencyModal(); },
  addListing(){ openListing(null, null, document.activeElement); },
  addListingFrom(){ if(D && D.kind === 'a') openListing(null, { agency:D.id }, document.activeElement); },
  editAgency(){ editAgencyModal(); },
  saveStx(){ agencySaveStx(); },
  asgMe(){ if(D) saveAgency(D.id, { asg:S.uid, asgN:S.name, asgB:null, asgRe:null }, '담당: ' + S.name, undefined, '담당을 맡음'); },
  asgOff(){ if(D) saveAgency(D.id, { asg:null, asgN:null, asgB:null, asgRe:null }, '담당 해제', undefined, '담당 해제'); },
  assign(){ openAssign(); },
  mobManual(){ mobManualModal(); }, mobPaste(){ mobPasteModal(); }, mobNone(){ mobNone(); }, mobNoneUndo(){ mobNoneUndo(); },
  mobDel(el){ mobDelete(el.dataset.num); }, nvWrong(){ naverWrong(); },
  ppCopy(){ ppCopy(); }, ppDownload(){ ppDownload(); }, ppMark(){ ppMark(); }, ppRevert(){ ppRevert(); },
  bulkStatus(){ openBulkStatus(); },
  hlpSend5(){ helperSend(5); }, hlpSend50(){ helperSend(50); },
  agMore(){ agMore(); },
  reClear(){ if(D && S.agencies[D.id] && S.agencies[D.id].re){ $('#dRe').value = ''; saveAgency(D.id, { re:null }, '다시 연락 날짜 지움', undefined, '다시 연락 날짜 지움'); } },
  editNote(el){ noteAction('editNote', el.dataset.nid); },
  delNote(el){ noteAction('delNote', el.dataset.nid); },
  delRecord(){ deleteRecord(); },
  applyPending(el){ applyPending(el.dataset.kind); },
  logMore(){ LG.limit += 120; renderLog(); },
  kick(el){ kickStaff(el.dataset.uid); },
  inviteShare(){ shareInvite(); },
  inviteCopy(){ copyInvite(); },
  rekey(){ rekey(); },
  showRecovery(){ showRecovery(false); },
  seedLoad(){ loadSeed(); },
  condReset(){ confirmModal('기본 문구로 되돌릴까요?', '<p>지금 저장된 조건 문구를 지우고 처음 기본 문구를 씁니다.</p>', '되돌리기', async () => {
    const up = { 'config/conditions':null }; logEntry(up, '기본 문구로 되돌림', 'c:', '조건 문구'); await write(up, '기본 문구로 되돌렸습니다'); $('#condTa').value = DEFAULT_COND; condBase = DEFAULT_COND; }); },
  exportAg(){ exportAgencies(); },
  exportLs(){ exportListings(); },
  importAg(){ $('#impFile').click(); },
};
document.addEventListener('click', e => {
  const open = e.target.closest('[data-open]');
  if(open && !e.target.closest('a[data-app]')){ e.preventDefault(); openRecord(open.dataset.open, open); return; }
  const mapA = e.target.closest('a[data-app]');
  if(mapA && isMobileUA() && !e.ctrlKey && !e.metaKey){ e.preventDefault(); openMapApp(mapA); return; }
  const ul = e.target.closest('[data-asg-undo-log]');
  if(ul){ asgUndoAsk(ul.dataset.asgUndoLog); return; }
  const bu = e.target.closest('[data-bulk-undo]');
  if(bu){ bulkUndoAsk(bu.dataset.bulkUndo); return; }
  const ptab = e.target.closest('[data-ptab]');
  if(ptab){ selectPpTab(ptab.dataset.ptab, true); return; }
  const dtab = e.target.closest('[data-dtab]');
  if(dtab){ selectDTab(dtab.dataset.dtab, true); return; }
  const stab = e.target.closest('[data-stab]');
  if(stab){ selectSetTab(stab.dataset.stab, true); return; }
  const xtab = e.target.closest('[data-xtab]');
  if(xtab){ selectTx(xtab.dataset.xtab, true); return; }
  const ytab = e.target.closest('[data-ytab]');
  if(ytab){ selectDataTab(ytab.dataset.ytab, true); return; }
  const tab = e.target.closest('[data-tab]');
  if(tab){ selectTab(tab.dataset.tab); return; }
  const st = e.target.closest('[data-st]');
  if(st && D && D.kind === 'a'){ agencyStatus(st.dataset.st); return; }
  const vr = e.target.closest('[data-ver]');
  if(vr && D && D.kind === 'a'){ agencyVerify(vr.dataset.ver); return; }
  const a = e.target.closest('[data-act]');
  if(a && ACT[a.dataset.act]){ e.preventDefault(); ACT[a.dataset.act](a, e); }
});
document.addEventListener('keydown', e => {
  if(e.target.closest && e.target.closest('#tabbar')) onTabKey(e);
  if(e.target.closest && e.target.closest('#dTabs')) dTabKey(e);
  if(e.target.closest && e.target.closest('.subtabs')) subTabKey(e);
  if(e.key === 'Enter' && e.target.id === 'dStx'){ e.preventDefault(); agencySaveStx(); }
});
document.addEventListener('change', e => {
  if(e.target.id === 'dRe' && D && D.kind === 'a'){
    const v = e.target.value, a = S.agencies[D.id]; if(!a || (a.re || '') === v) return;
    saveAgency(D.id, { re:v || null }, v ? '다시 연락할 날짜 ' + dateKo(v) : '다시 연락 날짜 지움', undefined, v ? '다시 연락 날짜를 ' + dateKo(v) + '로 정함' : '다시 연락 날짜 지움');
  } else if(e.target.id === 'impFile'){ const f = e.target.files[0]; e.target.value = ''; if(f) onImportFile(f); }
});

function showApp(){
  appShown = true; nameWait = false;
  $('#gate').hidden = true; $('#app').hidden = false;
  applyFontSize();
  if(!showApp.once){ showApp.once = true; bindLists(); setupHeader(); }
  buildSettings();
  const finish = () => {
    S.loaded.firstDone = true;
    renderAgency(); renderListing(); renderLog(); paintLogWho(); paintLastEdit(); paintInstall(); helperReady();
    selectTab(curTab, true);
    if(S.newRecovery){ const c = S.newRecovery; S.newRecovery = null; S.secret = S.secret || { recovery:c }; setTimeout(() => showRecovery(true), 200); }
  };
  let tries = 0;
  const iv = setInterval(() => { if(allLoaded() || ++tries > 50){ clearInterval(iv); Promise.race([GEO.p, new Promise(r => setTimeout(r, 2000))]).then(finish); } }, 100);
  setInterval(() => { paintLastEdit(); }, 60000);
}
function setupHeader(){
  const h = $('#hdr');
  const set = () => document.documentElement.style.setProperty('--hh', h.offsetHeight + 'px');
  set(); addEventListener('resize', set); if(window.ResizeObserver) new ResizeObserver(set).observe(h);
}
applyFontSize();
boot();

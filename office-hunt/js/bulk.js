'use strict';
/* ===================== 설정 → 자료: 뿌리오 · 네이버 번호 찾기 도우미 연결 =====================
   [뿌리오] 하위 탭 셋.
     받기: 조건(상태·담당·동·주소에 들어간 글)에 맞는 곳의 번호를 "번호만 복사"(뿌리오 '직접입력' 칸에 붙여 넣기) 또는 CSV(UTF-8 BOM)로.
           번호는 휴대폰 → 070 → 02·지역번호(선택).
     보냄 표시: 보낸 뒤 "단체문자 보냄"으로 한꺼번에 표시.
     실패 되돌리기: 뿌리오 실패 목록을 붙여 넣으면 그 번호의 곳을 "안 가 봄"으로 되돌리고 메모를 남김. 실패 번호는 smsBad 에 기억해 다음 번호 목록에서 뺌.
   [도우미] 템퍼몽키 사용자 스크립트(naver-phone.user.js)와 이 앱이 주고받는 부분.
     앱 → 스크립트: 문서(document)에 CustomEvent  oh-app:ready · oh-app:queue(찾을 곳 목록) · oh-app:applied(반영 결과)
     스크립트 → 앱: oh-helper:hello(연결됨) · oh-helper:state(대기·반영 대기 수) · oh-helper:result(찾은 번호)
     (detail 은 모두 JSON 글자. window.OH_HELPER.queue()/apply() 는 같은 일을 직접 부를 때용)
   앱 탭이 열려 있어야 찾은 번호가 서버에 저장됨(없으면 스크립트가 보관했다가 다음에 열 때 반영). */

/* ---------- 뿌리오 ---------- */
const PP = { st:'unsent', asg:'all', dong:'all', addr:ls.get('ppAddr', ''), local:ls.get('ppLocal', true), all:false, fail:'', done:'', busy:false };
const PP_TABS = [{ k:'get', n:'받기' }, { k:'mark', n:'보냄 표시' }, { k:'fail', n:'실패 되돌리기' }];
const ppLast = () => ls.get('ppLast', []);
const byNear = (x, y) => (distOf(x) == null ? 1e12 : distOf(x)) - (distOf(y) == null ? 1e12 : distOf(y)) || String(x.name).localeCompare(String(y.name), 'ko');
/* 조건에 맞는 곳(번호가 없는 곳도 포함) */
function ppMatched(){
  const o = PP;
  return Object.entries(S.agencies).map(([id, a]) => ({ id, ...a })).filter(a => {
    if(a.ver === 'gone' || a.st === 'excl') return false;
    if(o.st === 'unsent'){ if(a.smsAt || a.st === 'sms') return false; } else if(o.st !== 'all' && (a.st || 'none') !== o.st) return false;
    if(o.asg === 'me' && a.asg !== S.uid) return false;
    if(o.asg === 'none' && a.asg) return false;
    if(o.asg.startsWith('u:') && a.asg !== o.asg.slice(2)) return false;
    if(o.dong !== 'all' && dongOf(a) !== o.dong) return false;
    return addrHas(a, o.addr);
  }).sort(byNear);
}
/* 이 곳에 보낼 번호: 앞서 실패한 번호는 뺌 */
function ppNums(a){ const bad = new Set((a.smsBad || []).map(digitsOf)); return smsNums(a, { local:PP.local }).filter(n => !bad.has(digitsOf(n))); }
const ppTargets = () => ppMatched().filter(a => ppNums(a).length);
const ppPick = a => PP.all ? ppNums(a) : ppNums(a).slice(0, 1);
/* CSV 한 줄 = 번호 하나 (이름, 휴대폰번호, 동, 등록번호). 여러 개면 첫 번째만(옵션: 모두) */
function ppRows(list){
  const rows = [['이름', '휴대폰번호', '동', '등록번호']];
  list.forEach(a => ppPick(a).forEach(n => rows.push([a.name, n, a.dong || '', a.regno || ''])));
  return rows;
}
/* 뿌리오 '직접입력' 칸용: 하이픈 모양 번호를 한 줄에 하나씩, 같은 번호는 한 번만 */
function ppNumberList(list){
  const seen = new Set(), out = [];
  list.forEach(a => ppPick(a).forEach(n => { const d = digitsOf(n); if(!seen.has(d)){ seen.add(d); out.push(n); } }));
  return out;
}
const ppFileName = () => { const t = String(PP.addr).replace(/[\\\/:*?"<>|.\s\u0000-\u001f]/g, '').slice(0, 30); return '뿌리오_' + (t ? t + '_' : '') + ymd() + '.csv'; };
function ppSelectOpts(){
  const ppl = asgPeople();
  const asgOpts = [['all', '담당 전체'], ['me', '내 담당'], ['none', '담당 없음'], ...ppl.filter(p => p.uid !== S.uid).map(p => ['u:' + p.uid, p.n + ' 담당'])];
  const dongOpts = [['all', '동 전체'], ...asgDongList().map(d => [d.k, d.k])];
  const stOpts = [['unsent', '아직 안 보낸 곳'], ['all', '상태 전체'], ...AG_ST.map(o => [o.k, agLabel(o.k, cfgLabels()) + '만'])];
  return { asgOpts, dongOpts, stOpts };
}
function ppHtml(){
  const { asgOpts, dongOpts, stOpts } = ppSelectOpts();
  const panel = (k, inner) => `<div id="pp-${k}" role="tabpanel" aria-labelledby="ptab-${k}" hidden>${inner}</div>`;
  return `<div id="ppTabs" class="subtabs" role="tablist" aria-label="뿌리오 나누기">${PP_TABS.map(t => `<button type="button" id="ptab-${t.k}" class="stab" role="tab" aria-selected="false" aria-controls="pp-${t.k}" tabindex="-1" data-ptab="${t.k}">${t.n}</button>`).join('')}</div>`
  + panel('get', `<div class="fgrid g2">
      <div class="field"><label for="ppSt">보낼 곳</label><select id="ppSt" data-pp="st">${optHtml(stOpts, PP.st)}</select></div>
      <div class="field"><label for="ppAddr">주소에 들어간 글</label><input id="ppAddr" type="text" data-pp="addr" maxlength="30" autocomplete="off" placeholder="예: 상도로" value="${esc(PP.addr)}"></div>
      <div class="field"><label for="ppAsg">담당</label><select id="ppAsg" data-pp="asg">${optHtml(asgOpts, PP.asg)}</select></div>
      <div class="field"><label for="ppDong">동</label><select id="ppDong" data-pp="dong">${optHtml(dongOpts, PP.dong)}</select></div>
    </div>
    <label class="chk"><input type="checkbox" data-pp="local"${PP.local ? ' checked' : ''}><span>02 일반전화도 넣기 <small class="muted">(인터넷전화면 받음)</small></span></label>
    <label class="chk"><input type="checkbox" data-pp="all"${PP.all ? ' checked' : ''}><span>번호가 여러 개면 모두 <small class="muted">(끄면 첫 번호만)</small></span></label>
    <p id="ppCount" class="asgcount" role="status"></p>
    <div class="btngrid"><button type="button" class="btn primary" data-act="ppCopy" id="ppCp">번호만 복사</button><button type="button" class="btn" data-act="ppDownload" id="ppDl">CSV 받기</button></div>
    <div id="ppDone" class="ppdone" hidden><p id="ppDoneText"></p><button type="button" class="btn full" data-act="ppMark">단체문자 보냄으로 표시</button></div>
    <p id="ppHow" class="muted small">뿌리오 문자 보내기 → <b>수신번호 입력 → 직접입력</b> 칸에 붙여 넣으세요. 0507·15xx는 뺍니다.</p>`)
  + panel('mark', `<p id="ppLastNote"></p>
    <button type="button" class="btn primary full" data-act="ppMark" id="ppMk">단체문자 보냄으로 표시</button>
    <p class="muted small">상태가 안 가 봄인 곳은 단체문자 보냄으로 바뀌고, 모두 보낸 날짜가 남습니다. 뿌리오로 보낸 뒤에 눌러 주세요.</p>`)
  + panel('fail', `<div class="field"><label for="ppFail">뿌리오 실패 목록 붙여 넣기</label><textarea id="ppFail" rows="3" placeholder="실패한 번호가 있는 글만 붙여 넣으세요">${esc(PP.fail)}</textarea></div>
    <div id="ppHit" class="pphit" aria-live="polite"></div>
    <button type="button" class="btn primary full" data-act="ppRevert" id="ppRv" disabled>안 가 봄으로 되돌리기</button>`);
}
function selectPpTab(k, focus){
  if(!PP_TABS.some(t => t.k === k)) k = 'get';
  PP_TABS.forEach(t => { const on = t.k === k, b = $('#ptab-' + t.k); if(!b) return; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $('#pp-' + t.k).hidden = !on; });
  ls.set('pptab', k); ppSync();
  if(focus){ const b = $('#ptab-' + k); if(b) b.focus(); }
}
function ppSet(t){
  const k = t.dataset.pp; PP[k] = t.type === 'checkbox' ? t.checked : t.value; PP.done = '';
  if(k === 'addr') ls.set('ppAddr', PP.addr); else if(k === 'local') ls.set('ppLocal', PP.local);
  ppSync();
}
/* "보냄 표시" 대상: 마지막으로 복사하거나 받은 곳. 없으면 지금 조건에 맞고 번호가 있는 곳 */
function ppMarkIds(){
  const last = ppLast().filter(id => S.agencies[id]);
  return last.length ? { ids:last, what:'마지막으로 복사하거나 받은' } : { ids:ppTargets().map(a => a.id), what:'지금 조건에 맞고 번호 있는' };
}
function ppSync(){
  const c = $('#ppCount'); if(!c) return;
  const all = ppMatched(), l = all.filter(a => ppNums(a).length), rows = ppRows(l).length - 1;
  const text = '조건에 맞는 곳 ' + all.length + '곳 · 번호 있는 곳 ' + l.length + '곳 · 번호 없음 ' + (all.length - l.length) + '곳' + (rows !== l.length ? ' (번호 ' + rows + '개)' : '');
  if(c.textContent !== text) c.textContent = text;
  $('#ppDl').disabled = !l.length; $('#ppCp').disabled = !l.length;
  const m = ppMarkIds();
  $('#ppMk').disabled = !m.ids.length;
  $('#ppLastNote').textContent = m.what + ' 곳: ' + m.ids.length + '곳';
  $('#ppDone').hidden = !PP.done; $('#ppHow').hidden = !!PP.done; $('#ppDoneText').textContent = PP.done;
  ppFailSync();
}
/* 복사: 클립보드 → (copyText 안에서) 글상자 선택 복사 → 그것도 안 되면 창에 보여 주고 직접 복사 */
function ppCopy(){
  const l = ppTargets(); if(!l.length){ toast('조건에 맞는 곳이 없습니다'); return; }
  const nums = ppNumberList(l), text = nums.join('\n');
  const after = () => {
    ls.set('ppLast', l.map(a => a.id));
    PP.done = nums.length + '개 번호를 복사했습니다. 뿌리오 \'직접입력\' 칸에 붙여 넣으세요. 보낸 뒤 \'단체문자 보냄으로 표시\'를 눌러 주세요.';
    ppSync(); toast(nums.length + '개 번호를 복사했습니다'); announce(PP.done);
    const d = $('#ppDone'); if(d) d.scrollIntoView({ block:'nearest' });   // 낮은 화면에서도 안내와 표시 단추가 보이게
  };
  copyText(text).then(after, () => {
    openModal(`<h2>번호 ${nums.length}개 복사하기</h2><p>자동으로 복사하지 못했습니다. <b>전체 선택</b>을 누른 뒤 복사(길게 눌러 복사 또는 Ctrl+C)해서 뿌리오 '직접입력' 칸에 붙여 넣으세요.</p>
      <textarea id="ppCopyTa" class="copyta" readonly aria-label="보낼 번호 목록">${esc(text)}</textarea>
      <div class="row end"><button type="button" class="btn" data-close>닫기</button><button type="button" class="btn primary" data-all>전체 선택</button></div>`,
      { focus:'h2', fallback:'#ppCp', onClick(e, box){ if(e.target.closest('[data-all]')){ const t = box.querySelector('#ppCopyTa'); t.focus(); t.select(); t.setSelectionRange(0, t.value.length); } } });
    ls.set('ppLast', l.map(a => a.id));
    PP.done = '보낸 뒤 \'단체문자 보냄으로 표시\'를 눌러 주세요.'; ppSync();
  });
}
function ppDownload(){
  const l = ppTargets(); if(!l.length){ toast('조건에 맞는 곳이 없습니다'); return; }
  const rows = ppRows(l);
  download(ppFileName(), toCSV(rows));
  ls.set('ppLast', l.map(a => a.id)); ppSync();
  toast(l.length + '곳(번호 ' + (rows.length - 1) + '개)을 CSV로 받았습니다');
}
function ppMark(){
  const { ids, what } = ppMarkIds(); if(!ids.length) return;
  confirmModal('단체문자를 보냈다고 표시할까요?', `<p>${what} <b>${ids.length}곳</b>의 상태를 <b>${esc(agLabel('sms', cfgLabels()))}</b>(안 가 봄이던 곳만)으로 바꾸고 보낸 날짜(${esc(dateKo(ymd()))})를 남깁니다.</p>`, '표시하기', async () => {
    const done = await bulkAgencies(ids, (id, a) => { const f = { smsAt:ymd() }; if((a.st || 'none') === 'none') f.st = 'sms'; return f; });
    if(done > 0) await write({ ['log/' + DB.key('log')]:{ by:S.uid, n:S.name, at:DB.ts(), t:done + '곳을 단체문자 보냄으로 표시', ref:'p:', rn:'' } }, false);
    ls.del('ppLast'); PP.done = ''; ppSync(); toast(done + '곳을 단체문자 보냄으로 표시했습니다');
    if(listShown('agency')) renderAgency(); else LISTS.agency.dirty = true;
  });
}
/* ----- 실패 번호 되돌리기: 붙여 넣은 글의 번호(숫자만 비교)를 가진 '단체문자 보냄' 곳 찾기 ----- */
function ppFailFind(){
  const r = findPhones(PP.fail), nums = [...r.mobiles, ...r.others], want = new Map(nums.map(n => [digitsOf(n), n]));
  const hits = [], found = new Set(), other = new Set();
  if(want.size) Object.entries(S.agencies).forEach(([id, a]) => {
    const mine = allNums(a).map(digitsOf).filter(d => want.has(d)); if(!mine.length) return;
    mine.forEach(d => found.add(d));
    if(a.st === 'sms') hits.push({ id, ...a, failed:mine }); else mine.forEach(d => other.add(d));
  });
  hits.sort(byNear);
  hits.forEach(h => h.failed.forEach(d => other.delete(d)));
  return { nums, hits, missing:nums.filter(n => !found.has(digitsOf(n))), notSms:[...other].map(d => want.get(d)) };
}
function ppFailSync(){
  const box = $('#ppHit'), b = $('#ppRv'); if(!box) return;
  const r = ppFailFind();
  let html = '';
  if(PP.fail.trim()){
    if(!r.nums.length) html = '<p class="msg">전화번호를 찾지 못했습니다.</p>';
    else html = `<p>번호 ${r.nums.length}개 → 되돌릴 곳 <b>${r.hits.length}곳</b></p>`
      + (r.hits.length ? `<p class="ppnames" tabindex="0">${esc(r.hits.map(a => a.name).join(', '))}</p>` : '')
      + (r.notSms.length ? `<p class="small muted">상태가 ${esc(agLabel('sms', cfgLabels()))}이 아니라 그대로 두는 번호 ${r.notSms.length}개: ${esc(r.notSms.join(', '))}</p>` : '')
      + (r.missing.length ? `<p class="small muted">일치하는 곳이 없는 번호 ${r.missing.length}개: ${esc(r.missing.join(', '))}</p>` : '');
  }
  setHtmlSafe(box, html);
  b.disabled = PP.busy || !r.hits.length;
}
function ppRevert(){
  const r = ppFailFind(); if(PP.busy || !r.hits.length) return;
  const n = r.hits.length;
  confirmModal(n + '곳을 되돌릴까요?', `<p>문자가 실패한 <b>${n}곳</b>의 상태를 <b>${esc(agLabel('none', cfgLabels()))}</b>(으)로 바꾸고 메모를 남깁니다. 실패한 번호는 다음 번호 목록에서 뺍니다.</p>`, '되돌리기', async () => {
    PP.busy = true; ppSync();
    const info = {}; r.hits.forEach(h => { info[h.id] = h.failed; });
    const ids = r.hits.map(h => h.id).filter(id => S.agencies[id] && S.agencies[id].st === 'sms');
    const done = await bulkAgencies(ids, (id, a) => ({ st:'none', smsAt:null, smsBad:[...new Set([...(a.smsBad || []), ...info[id]])].slice(-8) }), null, id => {
      const t = '문자 실패(' + info[id].map(fmtPhone).join(', ') + ', ' + ymd() + ')';
      return { ['agencyNotes/' + id + '/' + DB.key('agencyNotes/' + id)]:{ t, by:S.uid, n:S.name, at:DB.ts() } };
    });
    const none = agLabel('none', cfgLabels());
    if(done > 0) await write({ ['log/' + DB.key('log')]:{ by:S.uid, n:S.name, at:DB.ts(), t:'문자 실패 ' + done + '곳을 \'' + none + '\'' + ro(none) + ' 되돌림', ref:'p:', rn:'' } }, false);
    PP.busy = false;
    if(done === ids.length){ PP.fail = ''; const ta = $('#ppFail'); if(ta) ta.value = ''; }
    ppSync(); toast(done + '곳을 되돌렸습니다');
    if(listShown('agency')) renderAgency(); else LISTS.agency.dirty = true;
  });
}

/* ---------- 네이버 번호 찾기 도우미 (앱 쪽) ---------- */
const HLP = { ok:false, ver:'', queued:0, results:0, running:false, scope:ls.get('hlpScope', 'me'), addr:ls.get('hlpAddr', ''), applied:0 };
const HLP_URL = () => new URL('naver-phone.user.js', document.baseURI).href;
/* 찾을 곳 목록: 추가 연락처 '안 찾아봄'이고 주소 글 조건에 맞는 곳, 가까운 순. { id, name, addr(괄호·층·호 뗀 도로명주소), dong } */
function helperQueue(scope, limit){
  let l = Object.entries(S.agencies).map(([id, a]) => ({ id, ...a })).filter(a => a.ver !== 'gone' && a.st !== 'excl' && mobStat(a) === 'new' && addrHas(a, HLP.addr));
  if((scope || HLP.scope) === 'me') l = l.filter(a => a.asg === S.uid);
  l.sort(byNear);
  return (limit ? l.slice(0, limit) : l).map(a => ({ id:a.id, name:a.name || '', addr:roadAddr(a.addr), dong:a.dong || '' }));
}
let hlpChain = Promise.resolve(), hlpToast = 0, hlpTimer = null;
function helperApply(id, r){
  const run = async () => {
    const a = S.agencies[id]; if(!a || !S.loaded.firstDone || !isStaff()) return { ok:false, why:'앱에 아직 이 곳이 없음' };
    const url = safeUrl(r && r.placeUrl), chk = r && r.chk, str = (v, n) => String(v || '').slice(0, n);
    const place = r && (r.placeName || r.placeAddr) ? { name:str(r.placeName, 80), addr:str(r.placeAddr, 120), note:str(r.note, 80) } : null;
    const where = place ? ' · 네이버: ' + [place.name, place.addr].filter(Boolean).join(' · ') : '';
    if(chk === 'found'){
      const nums = ((r.nums || []).map(String)).filter(n => !['none', 'other'].includes(phoneKind(n).k));
      if(!nums.length) return { ok:false, why:'전화번호 아님' };
      const m = mergeContacts(a, nums, 'naver'), mob = mobObj(a, m.list, 'naver', { url, place });
      if(m.added.length) return { ok:await saveAgency(id, { mob, mobChk:'found', mobAt:null, mobN:null, mobNote:null }, '네이버에서 연락처 찾음(도우미)', null, '네이버에서 연락처 찾음(도우미)') };
      if(mobStat(a) === 'found' || a.mobChk === 'none') return { ok:true, skip:true };
      /* 찾은 번호가 모두 전화번호 칸에 있는 것 → 새 번호 없음 */
      return { ok:await saveAgency(id, { mob, mobChk:'none', mobAt:ymd(), mobN:S.name, mobNote:str('새 번호 없음(도우미)' + where, 200) }, null, false) };
    }
    if(chk === 'none'){
      if(mobStat(a) === 'found' || a.mobChk === 'none') return { ok:true, skip:true };
      const mob = place || url ? mobObj(a, mobEntries(a), 'naver', { url, place }) : null;
      const ok = await saveAgency(id, { ...(mob ? { mob } : {}), mobChk:'none', mobAt:ymd(), mobN:S.name, mobNote:str('네이버 홈·정보 확인(도우미)' + where, 200) }, null, false); return { ok };
    }
    if(chk === 'check'){
      if(mobStat(a) !== 'new') return { ok:true, skip:true };
      const ok = await saveAgency(id, { mobChk:'check', mobAt:ymd(), mobN:S.name, mobNote:str('도우미: ' + (r.note || '확인 필요') + (url ? ' ' + url : ''), 300) }, null, false); return { ok };
    }
    return { ok:false, why:'알 수 없는 결과' };
  };
  const p = hlpChain.then(run, run); hlpChain = p.catch(() => {});
  return p.then(res => { if(res.ok && !res.skip){ HLP.applied++; clearTimeout(hlpTimer); hlpTimer = setTimeout(() => { toast('도우미가 찾은 결과 ' + HLP.applied + '곳을 반영했습니다'); HLP.applied = 0; }, 2500); } return res; });
}
window.OH_HELPER = { version:1, queue:helperQueue, apply:helperApply };
const hlpEmit = (name, obj) => document.dispatchEvent(new CustomEvent(name, { detail:JSON.stringify(obj || {}) }));
const hlpParse = e => { try{ return JSON.parse(e.detail) || {}; }catch(x){ return {}; } };
document.addEventListener('oh-helper:hello', e => { const d = hlpParse(e); HLP.ok = true; HLP.ver = d.ver || ''; if(d.queued != null) HLP.queued = d.queued; if(d.results != null) HLP.results = d.results; paintHelper(); });
document.addEventListener('oh-helper:state', e => { const d = hlpParse(e); HLP.ok = true; HLP.queued = d.queued || 0; HLP.results = d.results || 0; HLP.running = !!d.running; paintHelper(); });
document.addEventListener('oh-helper:result', async e => {
  const r = hlpParse(e); if(!r.id) return;
  const res = await helperApply(r.id, r);
  hlpEmit('oh-app:applied', { key:r.key, id:r.id, ok:!!res.ok, why:res.why || '' });
});
function helperReady(){ hlpEmit('oh-app:ready', { app:'office-hunt', ver:1 }); }
function helperSend(limit){
  if(!HLP.ok){ toast('도우미가 연결되어 있지 않습니다. 설치 안내를 먼저 따라 주세요'); return; }
  const items = helperQueue(HLP.scope, limit);
  if(!items.length){ toast((HLP.addr.trim() ? '주소에 "' + HLP.addr.trim() + '"가 든 곳 중 ' : '') + (HLP.scope === 'me' ? '내 담당 중 추가 연락처를 안 찾아본 곳이 없습니다' : '추가 연락처를 안 찾아본 곳이 없습니다')); return; }
  hlpEmit('oh-app:queue', { items, by:S.name, at:Date.now() });
  toast(items.length + '곳을 도우미에 보냈습니다. 네이버 지도 창에서 시작해 주세요');
}
function hlpHtml(){
  return `<p id="hlpStat" class="hstat"></p>
    <ol class="hsteps small"><li>PC의 <b>크롬·엣지</b>에 확장 프로그램 <b>템퍼몽키</b>를 설치합니다.</li>
      <li><a class="lnk" href="${esc(HLP_URL())}">도우미 설치하기</a>를 눌러 템퍼몽키의 "설치"를 누릅니다.</li>
      <li>이 앱을 <b>같은 PC 브라우저</b>에서 열어 둔 채, 아래에서 곳을 보내고 <a class="lnk" href="https://map.naver.com/" target="_blank" rel="noopener">네이버 지도<span class="sr"> (새 창)</span></a> 창의 도우미 패널에서 시작합니다.</li></ol>
    <div class="fgrid g2"><div class="field"><label for="hlpScope">찾을 곳</label><select id="hlpScope">${optHtml([['me', '내 담당만'], ['all', '전체']], HLP.scope)}</select></div>
      <div class="field"><label for="hlpAddr">주소에 들어간 글</label><input id="hlpAddr" type="text" maxlength="30" autocomplete="off" placeholder="예: 상도로" value="${esc(HLP.addr)}"></div></div>
    <p id="hlpCount" class="asgcount" role="status"></p>
    <div class="btngrid"><button type="button" class="btn" data-act="hlpSend5">5곳 보내기 (시험)</button><button type="button" class="btn primary" data-act="hlpSend50">50곳 보내기</button></div>
    <p class="muted small">상호·동·주소가 맞는 가게만 고르고, 홈·정보 화면의 전화번호를 모두 가져옵니다. 곳마다 30~60초 쉬며 천천히 찾습니다(네이버에 부담을 주지 않으려고). 오전·오후로 나눠 돌리세요. 찾은 번호는 이 앱 탭이 열려 있을 때 저장됩니다. 문제가 생기면 패널의 "로그 복사"와 화면 캡처를 보내 주세요.</p>`;
}
function paintHelper(){
  const s = $('#hlpStat'); if(!s) return;
  s.innerHTML = HLP.ok ? `<span class="pill ok">도우미 연결됨</span> <span class="muted small">대기 ${HLP.queued}곳 · 반영 대기 ${HLP.results}곳${HLP.running ? ' · 실행 중' : ''}</span>` : '<span class="pill warn">도우미 연결 안 됨</span> <span class="muted small">설치하면 연결됩니다</span>';
  const c = $('#hlpCount'), t = '대기 곳 ' + helperQueue(HLP.scope).length + '곳 (추가 연락처를 안 찾아본 곳)'; if(c && c.textContent !== t) c.textContent = t;
  $$('[data-act^=hlpSend]').forEach(b => { b.disabled = !HLP.ok; });
}

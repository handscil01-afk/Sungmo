'use strict';
/* ===================== 전화번호 · 휴대폰 번호 (부동산 상세의 "번호" 탭) =====================
   번호 종류 구분은 data.js(phoneKind). 휴대폰 번호는 mob/mobChk 칸에 저장(구조는 data.js 머리 주석).
   문자 보내기는 휴대폰 번호가 있을 때만. 일반전화(02)로는 문자가 가지지 않음. */
const MOB_SRC = { naver:'네이버 도우미', paste:'붙여 넣기', manual:'직접 입력' };
const NO_SMS_MSG = '휴대폰 번호가 없어 문자를 보낼 수 없습니다. 일반전화(02)로는 문자가 가지 않습니다.';

/* 조건 문자 보내기 단추 (휴대폰 번호가 있을 때만 켜짐) */
function smsAct(a, cls, label, icoName){
  const m = mobNums(a);
  if(m.length) return `<a class="${cls}" href="${esc(smsHref(m[0], condText()))}" aria-label="조건 문자 보내기 (${esc(m[0])})">${icoName ? ico(icoName, 26) : ''}<span>${label}</span></a>`;
  return `<button type="button" class="${cls}" disabled>${icoName ? ico(icoName, 26) : ''}<span>${isSR() ? '문자 보낼 수 없음 (휴대폰 번호 없음)' : '문자 없음'}</span></button>`;
}

function mobStatusLine(a){
  const st = mobStat(a);
  if(st === 'found'){
    const m = a.mob || {};
    const who = m.src ? [MOB_SRC[m.src] || '', m.n || '', m.at ? fullTime(m.at) : ''].filter(Boolean).join(' · ') : '전화번호 칸에 적힌 번호';
    const url = safeUrl(m.url);
    return `휴대폰 번호: <b>있음</b> <span class="muted small">(${esc(who)})</span>${url ? ` <a class="lnk" href="${esc(url)}" target="_blank" rel="noopener">근거 보기<span class="sr"> (새 창)</span></a>` : ''}`;
  }
  if(st === 'none') return `휴대폰 번호: <b>없음(확인함)</b> <span class="muted small">(${esc([a.mobN, a.mobAt ? dateKo(a.mobAt) : '', a.mobNote || ''].filter(Boolean).join(' · '))})</span>`;
  if(st === 'check') return `휴대폰 번호: <b>확인 필요</b> <span class="muted small">(${esc(a.mobNote || '도우미가 확인하지 못함')})</span>`;
  return '휴대폰 번호: <b>아직 안 찾아봄</b>';
}
function agPhoneHtml(a){
  const nums = allNums(a), own = new Set(((a.mob && a.mob.nums) || []).map(digitsOf)), mobs = mobNums(a);
  const rows = nums.map(p => {
    const k = phoneKind(p), mob = k.k === 'mobile', d = digitsOf(p);
    const tel = `<a class="btn sm" href="${esc(telHref(p))}" aria-label="${esc(p)}로 전화">${ico('call', 20)}<span>전화</span></a>`;
    const sms = mob ? `<a class="btn sm" href="${esc(smsHref(p, condText()))}" aria-label="${esc(p)}로 조건 문자 보내기">${ico('sms', 20)}<span>문자</span></a>` : '';
    const del = own.has(d) ? `<button type="button" class="btn sm ghost" data-act="mobDel" data-num="${esc(p)}" aria-label="${esc(p)} 번호 지우기">지우기</button>` : '';
    return `<li class="item phrow"><div class="item-main plain"><span class="t1">${esc(p)}</span>${srComma}<span class="t3 pk${mob ? ' mob' : ''}">${esc(k.n)}${mob ? '' : ' · 문자 안 감'}</span></div><span class="side row">${tel}${sms}${del}</span></li>`;
  }).join('');
  const st = mobStat(a);
  const none = st === 'none' ? `<button type="button" class="btn" data-act="mobNoneUndo">없음 표시 풀기</button>` : mobs.length ? '' : `<button type="button" class="btn" data-act="mobNone">휴대폰 번호 없음(확인함)</button>`;
  return `<p class="mobst">${mobStatusLine(a)}</p>
    ${rows ? `<ul class="items phones">${rows}</ul>` : '<p class="muted">등록된 전화번호가 없습니다.</p>'}
    ${mobs.length ? '' : `<p class="notice nosms" role="note">${NO_SMS_MSG}</p>`}
    <div class="mapbtns phbtns"><button type="button" class="btn" data-act="mobManual">${ico('memo', 20)}직접 입력</button><button type="button" class="btn" data-act="mobPaste">${ico('search', 20)}붙여넣어 번호 찾기</button>${none}${mapAnchor({ web:naverMap(a), app:null }, ico('map', 20) + '네이버 지도에서 보기', 'btn')}</div>`;
}

/* ---------- 저장 ---------- */
function saveMobiles(id, nums, src, url, okMsg){
  const a = S.agencies[id] || {}, merged = [...((a.mob && a.mob.nums) || [])];
  nums.forEach(n => { if(isMobile(n) && !merged.some(x => digitsOf(x) === digitsOf(n))) merged.push(fmtPhone(n)); });
  if(!merged.length) return Promise.resolve(false);
  const mob = { nums:merged.slice(0, 6), src, at:DB.ts(), n:S.name }; if(url) mob.url = String(url).slice(0, 300);
  const what = src === 'naver' ? '네이버에서 휴대폰 번호 찾음(도우미)' : '휴대폰 번호 찾음';
  return saveAgency(id, { mob, mobChk:'found', mobAt:null, mobN:null, mobNote:null }, what, okMsg, what);
}
function mobDelete(num){
  if(!D || D.kind !== 'a') return; const id = D.id, a = S.agencies[id]; if(!a) return;
  confirmModal('이 번호를 지울까요?', `<p>${esc(num)}</p>`, '지우기', () => {
    const left = ((a.mob && a.mob.nums) || []).filter(x => digitsOf(x) !== digitsOf(num));
    saveAgency(id, left.length ? { mob:{ ...a.mob, nums:left, at:DB.ts(), n:S.name } } : { mob:null, mobChk:null }, '휴대폰 번호 지움', undefined, '휴대폰 번호 지움');
  }, { danger:true, fallback:'#dph-phone' });
}
function mobManualModal(){
  if(!D || D.kind !== 'a') return; const id = D.id;
  openModal(`<h2>휴대폰 번호 직접 입력</h2><form class="stack"><div class="field"><label for="mmTa">휴대폰 번호 (여러 개면 한 줄에 하나씩)</label><textarea id="mmTa" rows="3" placeholder="010-1234-5678"></textarea></div><p id="mmMsg" class="msg" role="alert" hidden></p>
    <div class="row end"><button type="button" class="btn" data-close>취소</button><button class="btn primary" type="submit">저장</button></div></form>`,
    { focus:'#mmTa', fallback:'#dph-phone', onSubmit(e, box){
      const raw = box.querySelector('#mmTa').value, found = findPhones(raw).mobiles, msg = box.querySelector('#mmMsg');
      if(!found.length){ msg.hidden = false; msg.textContent = '휴대폰 번호(010·011 등)를 찾지 못했습니다. 02 같은 일반전화는 정보 고치기에서 넣어 주세요.'; box.querySelector('#mmTa').focus(); return; }
      closeModal(); saveMobiles(id, found, 'manual', '', found.length + '개 번호를 저장했습니다');
    } });
}
function mobPasteModal(){
  if(!D || D.kind !== 'a') return; const id = D.id;
  openModal(`<h2>붙여넣어 번호 찾기</h2><form class="stack"><p class="muted small">네이버 지도 가게 '정보' 탭의 소개 글이나 명함 글을 복사해 붙여 넣으면 휴대폰 번호(010 등)를 찾아 드립니다.</p>
    <div class="field"><label for="ppTa">붙여 넣을 글</label><textarea id="ppTa" rows="4"></textarea></div>
    <div id="ppRes" aria-live="polite"></div>
    <div class="row end"><button type="button" class="btn" data-close>취소</button><button class="btn primary" id="ppSave" type="submit" disabled>선택한 번호 저장</button></div></form>`,
    { focus:'#ppTa', fallback:'#dph-phone', onSubmit(e, box){
      const picked = $$('#ppRes input:checked', box).map(i => i.value); if(!picked.length) return;
      closeModal(); saveMobiles(id, picked, 'paste', '', picked.length + '개 번호를 저장했습니다');
    } });
  const ta = $('#ppTa'), res = $('#ppRes'), sv = $('#ppSave');
  const upd = () => {
    const r = findPhones(ta.value);
    if(!ta.value.trim()){ res.innerHTML = ''; sv.disabled = true; return; }
    res.innerHTML = (r.mobiles.length ? `<fieldset class="fs tight"><legend>찾은 휴대폰 번호 (저장할 것을 고르세요)</legend>${r.mobiles.map(n => `<label class="chk"><input type="checkbox" value="${esc(n)}" checked><span>${esc(n)}</span></label>`).join('')}</fieldset>`
      : '<p class="msg">휴대폰 번호를 찾지 못했습니다.</p>')
      + (r.others.length ? `<p class="muted small">참고로 찾은 번호(문자는 가지 않음): ${r.others.map(n => esc(n) + ' (' + esc(phoneKind(n).n) + ')').join(', ')}</p>` : '');
    sv.disabled = !r.mobiles.length;
  };
  ta.addEventListener('input', upd);
  res.addEventListener('change', () => { sv.disabled = !$$('#ppRes input:checked').length; });
}
function mobNone(){
  if(!D || D.kind !== 'a') return; const id = D.id;
  confirmModal('휴대폰 번호가 없다고 표시할까요?', '<p>네이버 지도 등을 확인했는데 휴대폰 번호가 없을 때 누릅니다. 확인한 사람과 날짜가 남습니다.</p>', '없음으로 표시', () => {
    saveAgency(id, { mobChk:'none', mobAt:ymd(), mobN:S.name, mobNote:null }, '휴대폰 번호 없음(확인함)', undefined, '휴대폰 번호 없음 확인');
  }, { fallback:'#dph-phone' });
}
function mobNoneUndo(){
  if(!D || D.kind !== 'a') return;
  saveAgency(D.id, { mobChk:null, mobAt:null, mobN:null, mobNote:null }, '휴대폰 번호 찾기 다시 하기', undefined, '휴대폰 번호 찾기 다시 함');
}

'use strict';
/* ===================== 전화번호 · 추가 연락처 (부동산 상세의 "번호" 탭) =====================
   번호 종류·문자 가능 여부는 data.js(phoneKind·smsable). 추가 연락처는 mob/mobChk 칸에 저장(구조는 data.js 머리 주석).
   문자 보내기는 휴대폰·070·02(지역번호) 번호가 있을 때. 02 는 인터넷전화일 때만 받는다고 알림. */
const MOB_SRC = { naver:'네이버 도우미', paste:'붙여 넣기', manual:'직접 입력' };
const NO_SMS_MSG = '문자를 보낼 수 있는 번호가 없습니다. 안심번호(0507)와 대표번호(15xx)는 전화만 됩니다.';
const localNote = p => areaOf(p) + ' 번호, 인터넷전화일 때만 받음';
const smsKindText = p => isLocal(p) ? '인터넷전화면 문자 받음' : smsable(p) ? '문자 가능' : '전화만';

/* 조건 문자 보내기 단추 (문자 가능 번호가 있을 때만 켜짐) */
function smsAct(a, cls, label, icoName){
  const m = smsNums(a);
  if(m.length){
    const loc = isLocal(m[0]), say = '조건 문자 보내기' + (loc ? ', ' + localNote(m[0]) : '');
    const text = !loc ? label : isSR() ? say : label + ' <small class="smsnote">(인터넷전화면 받음)</small>';
    return `<a class="${cls}" href="${esc(smsHref(m[0], condText()))}" aria-label="${esc(say)} (${esc(m[0])})">${icoName ? ico(icoName, 26) : ''}<span>${text}</span></a>`;
  }
  return `<button type="button" class="${cls}" disabled>${icoName ? ico(icoName, 26) : ''}<span>${isSR() ? '문자 보낼 수 없음 (' + (allNums(a).length ? '안심·대표번호는 전화만' : '번호 없음') + ')' : '문자 없음'}</span></button>`;
}
/* 추가 연락처 번호별 출처 (예전 자료는 srcs 가 없어 mob.src) */
function mobEntries(a){
  const m = (a && a.mob) || {};
  return (m.nums || []).map((num, i) => ({ num, src:(m.srcs && m.srcs[i]) || m.src || 'paste' }));
}
/* 번호 탭 목록: 연락처 1, 2 … (전화번호 칸 먼저, 중복 제거) */
function contactList(a){
  const own = new Set(((a && a.phones) || []).map(digitsOf)), extra = mobEntries(a);
  return allNums(a).map(num => {
    const d = digitsOf(num), e = extra.find(x => digitsOf(x.num) === d);
    return { num, kind:phoneKind(num), src:own.has(d) ? (a.src === 'seed' ? '공공데이터' : '등록 정보') : MOB_SRC[e && e.src] || '', extra:!!e && !own.has(d) };
  });
}
const fromNaver = a => !!(a && a.mob && (a.mob.place || mobEntries(a).some(e => e.src === 'naver')));
/* 네이버에서 찾은 곳: 직원이 맞는 곳인지 눈으로 확인 */
function naverBoxHtml(a){
  if(!fromNaver(a)) return '';
  const p = a.mob.place || {}, url = safeUrl(a.mob.url);
  const where = [p.name || '상호 정보 없음', p.addr || '주소 정보 없음'].join(' · ');
  return `<div class="nvbox"><p>네이버에서 찾은 곳: <b>${esc(where)}</b>${p.note ? ` <span class="muted small">(${esc(p.note)})</span>` : ''}</p>
    <div class="row wrap">${url ? `<a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">네이버에서 보기<span class="sr"> (새 창)</span></a>` : ''}<button type="button" class="btn sm ghost" data-act="nvWrong">네이버 결과가 틀림(지우기)</button></div></div>`;
}

function mobStatusLine(a){
  const st = mobStat(a), m = a.mob || {};
  if(st === 'found'){
    const who = extraNums(a).length ? [MOB_SRC[m.src] || '', m.n || '', m.at ? fullTime(m.at) : ''].filter(Boolean).join(' · ') : '전화번호 칸에 적힌 번호';
    return `추가 연락처: <b>있음</b> <span class="muted small">(${esc(who)})</span>`;
  }
  if(st === 'none') return `추가 연락처: <b>없음(확인함)</b> <span class="muted small">(${esc([a.mobN, a.mobAt ? dateKo(a.mobAt) : '', a.mobNote || ''].filter(Boolean).join(' · '))})</span>`;
  if(st === 'check') return `추가 연락처: <b>확인 필요</b> <span class="muted small">(${esc(a.mobNote || '도우미가 확인하지 못함')})</span>`;
  return '추가 연락처: <b>아직 안 찾아봄</b>';
}
function agPhoneHtml(a){
  const list = contactList(a), sms = smsNums(a), st = mobStat(a);
  const rows = list.map((c, i) => {
    const p = c.num, ok = smsable(p), label = `연락처 ${i + 1}`;
    const tel = `<a class="btn sm" href="${esc(telHref(p))}" aria-label="${label} ${esc(p)}로 전화">${ico('call', 20)}<span>전화</span></a>`;
    const smsBtn = ok ? `<a class="btn sm" href="${esc(smsHref(p, condText()))}" aria-label="${label} ${esc(p)}로 조건 문자 보내기${isLocal(p) ? ' (인터넷전화면 받음)' : ''}">${ico('sms', 20)}<span>문자</span></a>` : '';
    const del = c.extra ? `<button type="button" class="btn sm ghost" data-act="mobDel" data-num="${esc(p)}" aria-label="${label} ${esc(p)} 번호 지우기">지우기</button>` : '';
    return `<li class="item phrow"><div class="item-main plain"><span class="t1"><span class="phn">${label}</span> ${esc(p)}</span>${srComma}<span class="t3 pk${ok ? ' ok' : ''}">${esc(c.kind.n)} · ${smsKindText(p)}${c.src ? ' · ' + esc(c.src) : ''}</span></div><span class="side row">${tel}${smsBtn}${del}</span></li>`;
  }).join('');
  const none = st === 'none' ? `<button type="button" class="btn" data-act="mobNoneUndo">없음 표시 풀기</button>` : st === 'found' ? '' : `<button type="button" class="btn" data-act="mobNone">추가 연락처 없음(확인함)</button>`;
  return `<p class="mobst">${mobStatusLine(a)}</p>
    ${naverBoxHtml(a)}
    ${rows ? `<ul class="items phones">${rows}</ul>` : '<p class="muted">등록된 전화번호가 없습니다.</p>'}
    ${sms.length ? '' : `<p class="notice nosms" role="note">${NO_SMS_MSG}</p>`}
    <div class="mapbtns phbtns"><button type="button" class="btn" data-act="mobManual">${ico('memo', 20)}직접 입력</button><button type="button" class="btn" data-act="mobPaste">${ico('search', 20)}붙여넣어 번호 찾기</button>${none}${mapAnchor({ web:naverMap(a), app:null }, ico('map', 20) + '네이버 지도에서 보기', 'btn')}</div>`;
}

/* ---------- 저장 ---------- */
const hasNum = (list, n) => list.some(x => digitsOf(x) === digitsOf(n));
/* 기존 추가 연락처에 새 번호를 합친 mob. 전화번호 칸에 이미 있는 번호는 넣지 않음 */
function mergeContacts(a, nums, src){
  const cur = mobEntries(a), own = (a && a.phones) || [], added = [];
  (nums || []).forEach(n => {
    if(['none', 'other'].includes(phoneKind(n).k) || hasNum(own, n) || hasNum(cur.map(e => e.num), n) || cur.length + added.length >= MAX_EXTRA) return;
    added.push({ num:fmtPhone(n), src });
  });
  return { list:[...cur, ...added], added };
}
/* 번호 목록·새 정보 → 저장할 mob 객체 */
function mobObj(a, list, src, extra){
  const old = (a && a.mob) || {}, e = extra || {};
  const mob = { src, at:DB.ts(), n:S.name };
  if(list.length){ mob.nums = list.map(x => x.num); mob.srcs = list.map(x => x.src); }
  const url = e.url || old.url, place = e.place || old.place;
  if(url) mob.url = String(url).slice(0, 300);
  if(place) mob.place = place;
  return mob;
}
function saveContacts(id, nums, src, okMsg){
  const a = S.agencies[id] || {}, m = mergeContacts(a, nums, src);
  if(!m.added.length){ if(okMsg !== false) toast('이미 있는 번호라 새로 넣은 번호가 없습니다'); return Promise.resolve(false); }
  return saveAgency(id, { mob:mobObj(a, m.list, src), mobChk:'found', mobAt:null, mobN:null, mobNote:null }, '추가 연락처 넣음', okMsg, '추가 연락처 넣음');
}
function mobDelete(num){
  if(!D || D.kind !== 'a') return; const id = D.id; if(!S.agencies[id]) return;
  confirmModal('이 번호를 지울까요?', `<p>${esc(num)}</p>`, '지우기', () => {
    const a = S.agencies[id]; if(!a) return;
    const left = mobEntries(a).filter(e => digitsOf(e.num) !== digitsOf(num));
    const keep = left.length || (a.mob && a.mob.place);
    const f = { mob:keep ? mobObj(a, left, left.length ? left[left.length - 1].src : a.mob.src) : null };
    if(!left.length) f.mobChk = null;
    saveAgency(id, f, '연락처 지움', undefined, '연락처 지움');
  }, { danger:true, fallback:'#dph-phone' });
}
function naverWrong(){
  if(!D || D.kind !== 'a') return; const id = D.id; if(!S.agencies[id]) return;
  confirmModal('네이버 결과가 틀렸나요?', '<p>네이버 도우미가 넣은 번호와 찾은 곳 정보를 지우고, 이 곳을 <b>확인 필요</b>로 표시합니다.</p>', '지우기', () => {
    const a = S.agencies[id]; if(!a) return;
    const left = mobEntries(a).filter(e => e.src !== 'naver'), name = a.mob && a.mob.place && a.mob.place.name;
    const mob = left.length ? { nums:left.map(e => e.num), srcs:left.map(e => e.src), src:left[left.length - 1].src, at:DB.ts(), n:S.name } : null;
    saveAgency(id, { mob, mobChk:'check', mobAt:ymd(), mobN:S.name, mobNote:('네이버 결과가 틀림(직원 확인)' + (name ? ': ' + name : '')).slice(0, 200) }, '네이버 결과가 틀려 지움', '네이버에서 온 정보를 지웠습니다', '네이버 결과가 틀려 지움');
  }, { danger:true, fallback:'#dph-phone' });
}
function mobManualModal(){
  if(!D || D.kind !== 'a') return; const id = D.id;
  openModal(`<h2>연락처 직접 입력</h2><form class="stack"><div class="field"><label for="mmTa">전화번호 (여러 개면 한 줄에 하나씩, 지역번호까지)</label><textarea id="mmTa" rows="3" placeholder="010-1234-5678"></textarea></div><p class="muted small">02 같은 일반전화는 인터넷전화일 때만 문자를 받습니다. 0507·15xx는 전화만 됩니다.</p><p id="mmMsg" class="msg" role="alert" hidden></p>
    <div class="row end"><button type="button" class="btn" data-close>취소</button><button class="btn primary" type="submit">저장</button></div></form>`,
    { focus:'#mmTa', fallback:'#dph-phone', onSubmit(e, box){
      const r = findPhones(box.querySelector('#mmTa').value), found = [...r.mobiles, ...r.others], msg = box.querySelector('#mmMsg');
      if(!found.length){ msg.hidden = false; msg.textContent = '전화번호를 찾지 못했습니다. 지역번호까지 넣어 주세요.'; box.querySelector('#mmTa').focus(); return; }
      closeModal(); saveContacts(id, found, 'manual', '연락처를 저장했습니다');
    } });
}
function mobPasteModal(){
  if(!D || D.kind !== 'a') return; const id = D.id;
  openModal(`<h2>붙여넣어 번호 찾기</h2><form class="stack"><p class="muted small">네이버 지도 가게 '홈'·'정보' 탭의 글이나 명함 글을 복사해 붙여 넣으면 전화번호를 찾아 드립니다.</p>
    <div class="field"><label for="ppTa">붙여 넣을 글</label><textarea id="ppTa" rows="4"></textarea></div>
    <div id="ppRes" aria-live="polite"></div>
    <div class="row end"><button type="button" class="btn" data-close>취소</button><button class="btn primary" id="ppSave" type="submit" disabled>선택한 번호 저장</button></div></form>`,
    { focus:'#ppTa', fallback:'#dph-phone', onSubmit(e, box){
      const picked = $$('#ppRes input:checked:not(:disabled)', box).map(i => i.value); if(!picked.length) return;
      closeModal(); saveContacts(id, picked, 'paste', '연락처를 저장했습니다');
    } });
  const ta = $('#ppTa'), res = $('#ppRes'), sv = $('#ppSave');
  const sync = () => { sv.disabled = !$$('#ppRes input:checked:not(:disabled)').length; };
  const upd = () => {
    const r = findPhones(ta.value), all = [...r.mobiles, ...r.others], have = allNums(S.agencies[id] || {});
    if(!ta.value.trim()){ res.innerHTML = ''; sv.disabled = true; return; }
    res.innerHTML = all.length ? `<fieldset class="fs tight"><legend>찾은 번호 (저장할 것을 고르세요)</legend>${all.map(n => { const dup = hasNum(have, n); return `<label class="chk"><input type="checkbox" value="${esc(n)}"${dup ? ' disabled' : ' checked'}><span>${esc(n)} <small class="muted">${esc(phoneKind(n).n)} · ${smsKindText(n)}${dup ? ' · 이미 있음' : ''}</small></span></label>`; }).join('')}</fieldset>`
      : '<p class="msg">전화번호를 찾지 못했습니다.</p>';
    sync();
  };
  ta.addEventListener('input', upd);
  res.addEventListener('change', sync);
}
function mobNone(){
  if(!D || D.kind !== 'a') return; const id = D.id;
  confirmModal('추가 연락처가 없다고 표시할까요?', '<p>네이버 지도 등을 확인했는데 더 넣을 번호가 없을 때 누릅니다. 확인한 사람과 날짜가 남습니다.</p>', '없음으로 표시', () => {
    saveAgency(id, { mobChk:'none', mobAt:ymd(), mobN:S.name, mobNote:null }, '추가 연락처 없음(확인함)', undefined, '추가 연락처 없음 확인');
  }, { fallback:'#dph-phone' });
}
function mobNoneUndo(){
  if(!D || D.kind !== 'a') return; const a = S.agencies[D.id] || {}, f = { mobChk:null, mobAt:null, mobN:null, mobNote:null };
  if(a.mob && !(a.mob.nums || []).length) f.mob = null;
  saveAgency(D.id, f, '연락처 찾기 다시 하기', undefined, '연락처 찾기 다시 함');
}

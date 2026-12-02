'use strict';
/* ===================== 상세 화면: 부동산 · 매물 (탭 위에 겹치는 화면) ===================== */
let D = null;                    // 열려 있는 상세 { kind:'a'|'l', id, ret, base, ... }
let noticeTimer = null;

const $$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
function setHtmlSafe(el, html){
  // 지금 이 칸 안에 초점이 있으면 다시 그리지 않음 (초점이 튀는 것을 막기 위해)
  if(!el || el.dataset.sig === html) return;
  if(el.contains(document.activeElement)){ el.dataset.deferred = '1'; return; }
  el.innerHTML = html; el.dataset.sig = html; delete el.dataset.deferred;
}
function dNotice(msg){
  const n = $('#dNotice'); if(!n) return;
  n.hidden = false; n.textContent = msg;
  clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { n.hidden = true; }, 12000);
}
function openDetail(kind, id, ret){
  if(D) forceCloseDetail();
  D = { kind, id, ret: ret || document.activeElement, base:{} };
  const d = $('#detail'); d.hidden = false; d.scrollTop = 0;
  $('#main').inert = true; $('#tabbar').inert = true;
  $('#main').setAttribute('aria-hidden', 'true'); $('#tabbar').setAttribute('aria-hidden', 'true');
  try{ history.pushState({ detail:1 }, '', location.href); D.pushed = true; }catch(e){}
  return d;
}
function focusDetailTitle(){ const h = $('#dTitle'); if(h) h.focus(); }
function forceCloseDetail(){
  const d = $('#detail'); d.hidden = true; d.innerHTML = ''; delete d.dataset.sig;
  $('#main').inert = false; $('#tabbar').inert = false; $('#main').removeAttribute('aria-hidden'); $('#tabbar').removeAttribute('aria-hidden');
  D = null;
}
function closeDetail(){
  if(!D) return;
  const ret = D.ret, ref = D.kind + ':' + D.id;
  forceCloseDetail();
  showList(curTab);
  setTimeout(() => {
    let t = ret && document.contains(ret) && ret.offsetParent !== null ? ret : $('[data-open="' + ref + '"]');
    if(!t) t = $('#h-' + curTab);
    if(t){ t.focus(); }
  }, 30);
}
/* 뒤로 가기: 브라우저 뒤로가기 버튼도 같게 처리 */
function backFromDetail(){
  if(!D) return;
  if(D.kind === 'l' && listingDirty()){ askLeaveListing(); return; }
  if(D.pushed){ D.pushed = false; try{ history.back(); return; }catch(e){} }
  closeDetail();
}
window.addEventListener('popstate', () => {
  if(!D) return;
  if(D.kind === 'l' && listingDirty()){ try{ history.pushState({ detail:1 }, '', location.href); }catch(e){} askLeaveListing(); return; }
  D.pushed = false; closeDetail();
});
function openRecord(ref, ret){
  const [k, id] = String(ref).split(':');
  if(k === 'a' && S.agencies[id]) openAgency(id, ret);
  else if(k === 'l' && S.listings[id]) openListing(id, null, ret);
}
function backBtn(){ return '<div class="d-head"><button type="button" class="btn back" data-act="back"><span aria-hidden="true">←</span> 뒤로</button></div>'; }

/* ---------- 메모 (쌓아 가는 방식) ---------- */
function notesHtml(kind, id){
  const ns = notesOf(kind, id).reverse();
  if(!ns.length) return '<p class="muted">아직 메모가 없습니다.</p>';
  return '<ul class="notes">' + ns.map(n => {
    const mine = n.by === S.uid, hint = String(n.t).replace(/\s+/g, ' ').slice(0, 12);
    return `<li class="note"><p class="nt">${esc(n.t)}</p><p class="meta">${esc(n.n)} · ${esc(fullTime(n.at))}${n.ed ? ' · 고침' : ''}</p>${mine ? `<div class="row"><button type="button" class="btn sm" data-act="editNote" data-nid="${esc(n.k)}" aria-label="내 메모 고치기: ${esc(hint)}">고치기</button><button type="button" class="btn sm danger" data-act="delNote" data-nid="${esc(n.k)}" aria-label="내 메모 지우기: ${esc(hint)}">지우기</button></div>` : ''}</li>`;
  }).join('') + '</ul>';
}
function notesSection(kind, id){
  return `<section class="sec" aria-labelledby="dNotesH"><h2 id="dNotesH" tabindex="-1">메모</h2>
    <div id="dNotes">${notesHtml(kind, id)}</div>
    <form id="noteForm" class="stack"><div class="field"><label for="noteIn">새 메모 (작성자와 시각이 자동으로 남습니다)</label><textarea id="noteIn" rows="3" maxlength="1500"></textarea></div>
    <div class="row"><button class="btn primary" type="submit">메모 남기기</button></div></form></section>`;
}
function bindNotes(kind, id){
  $('#noteForm').addEventListener('submit', async e => {
    e.preventDefault(); const t = $('#noteIn'); const v = t.value.trim(); if(!v){ toast('메모 내용을 적어 주세요'); t.focus(); return; }
    t.value = ''; await addNote(kind, id, v); t.focus();
  });
}
function noteAction(act, nid){
  if(!D) return; const kind = D.kind, id = D.id;
  const n = (kind === 'a' ? S.aNotes : S.lNotes)[id]?.[nid]; if(!n) return;
  if(act === 'editNote'){
    openModal(`<h2>메모 고치기</h2><form id="neForm" class="stack"><div class="field"><label for="neIn">메모</label><textarea id="neIn" rows="5" maxlength="1500">${esc(n.t)}</textarea></div><div class="row end"><button type="button" class="btn" data-close>취소</button><button class="btn primary" type="submit">저장</button></div></form>`,
      { focus:'#neIn', fallback:'#dNotesH', onSubmit(e, box){ const v = box.querySelector('#neIn').value.trim(); if(!v){ toast('메모 내용을 적어 주세요'); return; } closeModal(); editNote(kind, id, nid, v); } });
  } else {
    confirmModal('메모를 지울까요?', `<p class="quote">${esc(n.t)}</p>`, '지우기', () => { delNote(kind, id, nid); }, { danger:true, fallback:'#dNotesH' });
  }
}

/* ===================== 부동산 상세 ===================== */
function agRegions(a){
  const cfg = cfgLabels(), phones = a.phones || [];
  const row = (k, v) => v ? `<div class="kv"><dt>${k}</dt><dd>${v}</dd></div>` : '';
  const info = `<dl class="kvs">
    ${row('대표자', esc(a.rep))}
    ${row('주소', esc(a.addr))}
    ${row('동', esc(a.dong))}
    ${row('전화', phones.map(p => `<a class="lnk" href="${esc(telHref(p))}" aria-label="${esc(p)}로 전화">${esc(p)}</a>`).join(' ') || '<span class="muted">없음</span>')}
    ${row('등록번호', esc(a.regno))}
    ${a.src === 'seed' ? row('출처', '공공데이터 기본 목록') : ''}
    </dl>
    <div class="row wrap"><a class="btn" href="${esc(naverMap(a))}" target="_blank" rel="noopener">네이버 지도에서 보기<span class="sr"> (새 창)</span></a>
    <a class="btn" href="${esc(kakaoMap(a))}" target="_blank" rel="noopener">카카오맵에서 보기<span class="sr"> (새 창)</span></a></div>`;
  const ver = a.ver === 'ok' ? '확인됨' : a.ver === 'gone' ? '폐업·없음' : '미확인';
  const verNote = [a.verAt ? '확인 ' + a.verAt : '', a.verNote || ''].filter(Boolean).join(' · ');
  const asg = a.asgN ? `<p>담당: <b>${esc(a.asgN)}</b></p>` : '<p class="muted">담당자가 없습니다.</p>';
  const mineAsg = a.asg === S.uid;
  const asgBtn = mineAsg ? '<button type="button" class="btn" data-act="asgOff">담당 해제</button>' : `<button type="button" class="btn" data-act="asgMe">내가 갈게요${a.asg ? ' (담당 바꾸기)' : ''}</button>`;
  const sms = phones.length ? `<a class="btn primary" href="${esc(smsHref(phones[0], condText()))}">조건 문자로 보내기<span class="sr"> (${esc(phones[0])}로 문자 앱이 열립니다)</span></a>` : '<p class="muted">전화번호가 없어서 문자를 보낼 수 없습니다.</p>';
  const lsl = Object.entries(S.listings).filter(([, l]) => l.agency === D.id).map(([id, l]) => `<li class="item"><button type="button" class="item-main" data-open="l:${esc(id)}"><span class="t1">${esc(lsTitle(l))}</span>${srComma}<span class="t3">${esc([l.rent != null ? '월세 ' + won(l.rent) : '', l.deposit != null ? '보증금 ' + won(l.deposit) : ''].filter(Boolean).join(', '))}</span></button></li>`).join('');
  return { title:esc(agTitle(a)) || '부동산', info, verNote:esc(verNote), asg:asg + `<div class="row">${asgBtn}</div>`, sms, listings: lsl ? `<ul class="items">${lsl}</ul>` : '<p class="muted">아직 받은 매물이 없습니다.</p>', ver, cfg };
}
const condText = () => (S.cfg.conditions && S.cfg.conditions.t) || DEFAULT_COND;
function openAgency(id, ret){
  const a = S.agencies[id]; if(!a) return;
  const d = openDetail('a', id, ret), R = agRegions(a), cfg = cfgLabels();
  d.innerHTML = backBtn() + `<div class="d-body">
    <h1 id="dTitle" tabindex="-1">${R.title}</h1>
    <div id="dNotice" class="notice" role="status" hidden></div>
    <p class="muted small" id="dRecent"></p>
    <section class="sec" aria-labelledby="dInfoH"><h2 id="dInfoH">기본 정보</h2><div id="dInfo"></div>
      <div class="row wrap"><button type="button" class="btn" data-act="editAgency">정보 고치기</button><a class="btn" id="dNaver" target="_blank" rel="noopener" href="${esc(naverSearch(a))}">네이버에서 확인<span class="sr"> (새 창)</span></a></div></section>
    <section class="sec" aria-labelledby="dStH"><h2 id="dStH">상태</h2>
      <div id="dSt" class="stbtns" role="group" aria-labelledby="dStH">${AG_ST.map(o => `<button type="button" class="stbtn s-${o.k}" data-st="${o.k}" aria-pressed="false">${esc(agLabel(o.k, cfg))}</button>`).join('')}</div>
      <div id="dStxBox" class="row stx" hidden><div class="field grow"><label for="dStx">기타 상태 (직접 입력, 적으면 그 글이 상태로 보입니다)</label><input id="dStx" type="text" maxlength="30" autocomplete="off"></div><button type="button" class="btn" data-act="saveStx">저장</button></div></section>
    <section class="sec" aria-labelledby="dVerH"><h2 id="dVerH">실재 확인</h2><p class="muted small">네이버·지도에서 이 중개사무소가 실제로 영업 중인지 확인한 결과입니다.</p>
      <div id="dVer" class="stbtns" role="group" aria-labelledby="dVerH">${VERIFY.map(o => `<button type="button" class="stbtn v-${o.k}" data-ver="${o.k}" aria-pressed="false">${o.n}</button>`).join('')}</div><p id="dVerNote" class="muted small"></p></section>
    <section class="sec" aria-labelledby="dReH"><h2 id="dReH">다시 연락 · 담당</h2>
      <div class="row wrap end-l"><div class="field"><label for="dRe">다시 연락할 날짜</label><input id="dRe" type="date"></div><button type="button" class="btn" data-act="reClear">날짜 지우기</button></div>
      <div id="dAsg"></div></section>
    <section class="sec" aria-labelledby="dSmsH"><h2 id="dSmsH">조건 문자</h2><div class="row wrap"><span id="dSms"></span><button type="button" class="btn" data-act="cond">조건 보기</button></div></section>
    <section class="sec" aria-labelledby="dLsH"><h2 id="dLsH">이 부동산에서 받은 매물</h2><div id="dLs"></div><div class="row"><button type="button" class="btn" data-act="addListingFrom">이 부동산에서 받은 매물 추가</button></div></section>
    ${notesSection('a', id)}
    ${isMaster() ? '<section class="sec"><h2>마스터 메뉴</h2><div class="row"><button type="button" class="btn danger" data-act="delRecord">이 부동산 지우기</button></div></section>' : ''}
  </div>`;
  patchAgency(true); bindNotes('a', id); focusDetailTitle();
}
function patchAgency(first){
  if(!D || D.kind !== 'a') return;
  const a = S.agencies[D.id];
  if(!a){ if(!D.gone){ D.gone = true; dNotice('이 부동산이 지워졌습니다. 뒤로 가세요.'); } return; }
  const R = agRegions(a), cfg = cfgLabels();
  const t = $('#dTitle'); if(t && t.textContent !== R.title) t.textContent = R.title;
  setHtmlSafe($('#dInfo'), R.info);
  $('#dNaver').href = naverSearch(a);
  $$$('#dSt [data-st]').forEach(b => { const on = (a.st || 'none') === b.dataset.st; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); b.textContent = agLabel(b.dataset.st, cfg); });
  const stx = $('#dStxBox'); stx.hidden = (a.st || 'none') !== 'other' && !D.stxOpen;
  const inp = $('#dStx'); if(document.activeElement !== inp) inp.value = a.stx || '';
  $$$('#dVer [data-ver]').forEach(b => { const on = (a.ver || 'unk') === b.dataset.ver; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); });
  $('#dVerNote').textContent = [a.verAt ? '확인 ' + a.verAt : '', a.verNote || '', a.ver && a.ver !== 'unk' && a.n ? '(' + a.n + ')' : ''].filter(Boolean).join(' · ');
  const re = $('#dRe'); if(document.activeElement !== re) re.value = a.re || '';
  setHtmlSafe($('#dAsg'), R.asg); setHtmlSafe($('#dSms'), R.sms); setHtmlSafe($('#dLs'), R.listings);
  $('#dRecent').textContent = recentLine(a);
  setHtmlSafe($('#dNotes'), notesHtml('a', D.id));
}
async function agencyStatus(k){
  const id = D.id, a = S.agencies[id]; if(!a) return;
  if(k === 'other'){
    D.stxOpen = true;
    if((a.st || 'none') !== 'other') await saveAgency(id, { st:'other' }, '→ ' + agLabel('other', cfgLabels()));
    patchAgency(); $('#dStx').focus(); return;
  }
  D.stxOpen = false;
  if((a.st || 'none') === k && !a.stx){ toast('이미 이 상태입니다'); return; }
  await saveAgency(id, { st:k, stx:null }, '→ ' + agLabel(k, cfgLabels()));
}
async function agencySaveStx(){
  const v = $('#dStx').value.trim(); const id = D.id;
  await saveAgency(id, { st:'other', stx:v || null }, '→ ' + (v || agLabel('other', cfgLabels())));
}
async function agencyVerify(k){
  const id = D.id, a = S.agencies[id]; if(!a || (a.ver || 'unk') === k) return;
  await saveAgency(id, { ver:k, verAt:k === 'unk' ? null : ymd(), verNote:k === 'unk' ? null : '직원 확인' }, '실재 확인: ' + VERIFY.find(o => o.k === k).n);
}
function phonesFromText(t){ return String(t || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean).slice(0, 8); }
function agencyFormHtml(a, isNew){
  return `<div class="field"><label for="afName">상호 (필수)</label><input id="afName" type="text" maxlength="80" required value="${esc(a.name || '')}" autocomplete="off"></div>
    <div class="field"><label for="afRep">대표자</label><input id="afRep" type="text" maxlength="30" value="${esc(a.rep || '')}" autocomplete="off"></div>
    <div class="field"><label for="afAddr">주소</label><input id="afAddr" type="text" maxlength="150" value="${esc(a.addr || '')}" autocomplete="off"></div>
    <div class="field"><label for="afDong">동</label><input id="afDong" type="text" maxlength="20" list="dongList" value="${esc(a.dong || '')}" autocomplete="off"><datalist id="dongList">${DONGS.map(d => `<option value="${d}">`).join('')}</datalist></div>
    <div class="field"><label for="afTel">전화번호 (여러 개면 한 줄에 하나씩)</label><textarea id="afTel" rows="2">${esc((a.phones || []).join('\n'))}</textarea></div>
    <div class="field"><label for="afReg">등록번호</label><input id="afReg" type="text" maxlength="40" value="${esc(a.regno || '')}" autocomplete="off"></div>`;
}
function readAgencyForm(box){
  const g = s => box.querySelector(s).value.trim();
  const f = { name:g('#afName'), rep:g('#afRep'), addr:g('#afAddr'), dong:g('#afDong'), phones:phonesFromText(box.querySelector('#afTel').value), regno:g('#afReg') };
  if(!f.dong) f.dong = dongFromAddr(f.addr);
  return f;
}
function addAgencyModal(){
  openModal(`<h2>부동산 추가</h2><form id="afForm" class="stack">${agencyFormHtml({}, true)}<div class="row end"><button type="button" class="btn" data-close>취소</button><button class="btn primary" type="submit">추가</button></div></form>`,
    { focus:'#afName', async onSubmit(e, box){
      const f = readAgencyForm(box); if(!f.name){ toast('상호를 입력해 주세요'); box.querySelector('#afName').focus(); return; }
      const dup = Object.entries(S.agencies).find(([, a]) => agKey(a) === agKey(f));
      const go = async () => {
        closeModal(); const id = DB.key('agencies');
        const ok = await saveAgency(id, { ...f, st:'none', ver:'unk', src:'user' }, '새로 등록', '부동산을 추가했습니다');
        if(ok) setTimeout(() => openAgency(id, $('[data-act=addAgency]')), 60);
      };
      if(dup){ closeModal(); confirmModal('이미 있는 곳일 수 있어요', `<p>같은 상호·주소의 <b>${esc(agTitle(dup[1]))}</b>이(가) 이미 있습니다. 그래도 추가할까요?</p>`, '그래도 추가', () => { const id = DB.key('agencies'); saveAgency(id, { ...f, st:'none', ver:'unk', src:'user' }, '새로 등록', '부동산을 추가했습니다').then(ok => ok && setTimeout(() => openAgency(id, $('[data-act=addAgency]')), 60)); }); return; }
      go();
    } });
}
function editAgencyModal(){
  const id = D.id, a = S.agencies[id]; if(!a) return;
  const base = { name:a.name || '', rep:a.rep || '', addr:a.addr || '', dong:a.dong || '', phones:a.phones || [], regno:a.regno || '' };
  openModal(`<h2>부동산 정보 고치기</h2><form id="afForm" class="stack">${agencyFormHtml(a)}<div class="row end"><button type="button" class="btn" data-close>취소</button><button class="btn primary" type="submit">저장</button></div></form>`,
    { focus:'#afName', onSubmit(e, box){
      const f = readAgencyForm(box); if(!f.name){ toast('상호를 입력해 주세요'); return; }
      const ch = {}; Object.keys(f).forEach(k => { if(JSON.stringify(f[k]) !== JSON.stringify(base[k])) ch[k] = f[k]; });
      closeModal();
      if(!Object.keys(ch).length){ toast('바뀐 내용이 없습니다'); return; }
      saveAgency(id, ch, '정보 고침');
    } });
}

/* ===================== 조건 보기 (📋) ===================== */
function conditionHtml(text){
  const lines = String(text).split('\n'); let i = 0;
  while(i < lines.length && !lines[i].trim()) i++;
  const title = (lines[i++] || '조건').trim();
  let html = '', inList = false;
  const close = () => { if(inList){ html += '</ul>'; inList = false; } };
  for(; i < lines.length; i++){
    const t = lines[i].trim();
    if(!t){ close(); continue; }
    const h = /^\[(.+)\]$/.exec(t);
    if(h){ close(); html += `<h3>${esc(h[1])}</h3>`; continue; }
    const li = /^[-•·]\s*(.+)$/.exec(t);
    if(li){ if(!inList){ html += '<ul>'; inList = true; } html += `<li>${esc(li[1])}</li>`; continue; }
    close(); html += `<p>${esc(t)}</p>`;
  }
  close();
  return { title, html };
}
function openConditions(){
  const text = condText(), c = conditionHtml(text);
  const a = D && D.kind === 'a' ? S.agencies[D.id] : null;
  const phones = a ? (a.phones || []) : [];
  const sms = a ? (phones.length ? phones.map((p, i) => `<a class="btn" href="${esc(smsHref(p, text))}">${i ? esc(p) + '로 문자 보내기' : '이 부동산에 문자로 보내기'}</a>`).join('') : '<span class="muted small">이 부동산은 전화번호가 없어 문자를 보낼 수 없습니다.</span>') : '';
  const meta = S.cfg.conditions ? `마지막으로 고친 사람: ${esc(S.cfg.conditions.n)} · ${esc(fullTime(S.cfg.conditions.at))}` : '기본 문구입니다.';
  openModal(`<h2>${esc(c.title)}</h2><div class="mbody cond">${c.html}</div><p class="muted small">${meta}</p>
    <div class="row wrap"><button type="button" class="btn primary" data-copy>문구 복사</button>${sms}<button type="button" class="btn" data-edit>조건 고치기</button><button type="button" class="btn" data-close>닫기</button></div>`,
    { focus:'h2', onClick(e){
      if(e.target.closest('[data-copy]')) copyText(text).then(() => toast('조건 문구를 복사했습니다'), () => toast('복사하지 못했습니다. 길게 눌러 직접 복사해 주세요'));
      else if(e.target.closest('[data-edit]')){ closeModal(); setTimeout(() => goConditionsEdit(), 40); }
    } });
}

/* ===================== 매물 상세 ===================== */
const NUMF = ['area', 'deposit', 'rent', 'mgmt'];
function radioGroup(name, opts, val, legend, extra = ''){
  return `<fieldset class="fs"><legend>${legend}</legend><div class="radios">${opts.map(o => `<label class="rad"><input type="radio" name="${name}" value="${o.k}" ${val === o.k ? 'checked' : ''}> <span>${esc(o.n)}</span></label>`).join('')}</div>${extra}</fieldset>`;
}
function listingFormHtml(l){
  const cfg = cfgLabels();
  const ags = Object.entries(S.agencies).map(([id, a]) => ({ id, t:agTitle(a) })).sort((x, y) => x.t.localeCompare(y.t, 'ko'));
  const num = v => v == null ? '' : v;
  const stOpts = LS_ST.map(o => ({ k:o.k, n:lsLabel(o.k, cfg) }));
  return `
  <fieldset class="fs"><legend>위치와 규모</legend>
    <div class="field"><label for="f_addr">주소 (필수)</label><input id="f_addr" name="addr" type="text" maxlength="150" value="${esc(l.addr || '')}" autocomplete="off"></div>
    <div class="field"><label for="f_unit">호실</label><input id="f_unit" name="unit" type="text" maxlength="30" value="${esc(l.unit || '')}" autocomplete="off"></div>
    <div class="field"><label for="f_floor">층 (예: 1층, 지하 1층)</label><input id="f_floor" name="floor" type="text" maxlength="20" value="${esc(l.floor || '')}" autocomplete="off"></div>
    <div class="field two"><div class="field"><label for="f_area">면적 (평)</label><input id="f_area" name="area" type="number" inputmode="decimal" step="0.1" min="0" value="${num(l.area)}"></div>
    <div class="field"><label for="f_m2">면적 (㎡)</label><input id="f_m2" type="number" inputmode="decimal" step="0.1" min="0" value="${l.area != null ? toM2(l.area) : ''}"></div></div>
    <p class="muted small" id="areaNote">1평은 3.3058㎡입니다. 한쪽을 적으면 다른 쪽이 자동으로 바뀝니다.</p>
  </fieldset>
  <fieldset class="fs"><legend>금액 (만 원 단위)</legend>
    <div class="field two"><div class="field"><label for="f_deposit">보증금 (만 원)</label><input id="f_deposit" name="deposit" type="number" inputmode="numeric" min="0" value="${num(l.deposit)}"></div>
    <div class="field"><label for="f_rent">월세 (만 원)</label><input id="f_rent" name="rent" type="number" inputmode="decimal" step="0.1" min="0" value="${num(l.rent)}"></div></div>
    <div class="field"><label for="f_mgmt">관리비 (만 원)</label><input id="f_mgmt" name="mgmt" type="number" inputmode="decimal" step="0.1" min="0" value="${num(l.mgmt)}"></div>
    <p id="hints" class="hints" aria-live="off"></p>
  </fieldset>
  <fieldset class="fs"><legend>소개한 부동산과 기록</legend>
    <div class="field"><label for="f_agency">소개한 부동산</label><select id="f_agency" name="agency"><option value="">(없음 또는 모름)</option>${ags.map(a => `<option value="${esc(a.id)}" ${l.agency === a.id ? 'selected' : ''}>${esc(a.t)}</option>`).join('')}</select></div>
    <div class="field"><label for="f_link">사진·매물 링크 (사진 대신 주소를 붙여 넣으세요)</label><input id="f_link" name="link" type="url" inputmode="url" maxlength="400" value="${esc(l.link || '')}" autocomplete="off"></div>
    <div class="field"><label for="f_visit">방문 날짜</label><input id="f_visit" name="visit" type="date" value="${esc(l.visit || '')}"></div>
  </fieldset>
  ${radioGroup('st', stOpts, l.st || 'review', '매물 상태', `<div class="field"><label for="f_stx">기타 상태 (직접 입력, 상태를 '${esc(lsLabel('other', cfg))}'로 골랐을 때)</label><input id="f_stx" name="stx" type="text" maxlength="30" value="${esc(l.stx || '')}" autocomplete="off"></div>`)}
  <h2 class="fh">필수 조건</h2>
  ${radioGroup('use', USE3, l.use || 'u', '건축물대장상 용도가 노유자시설인가요? (필수 조건)')}
  ${radioGroup('prev', PREV, l.prev, '이전에 있던 시설', `<div class="field"><label for="f_prevx">이전 시설이 기타라면 직접 입력</label><input id="f_prevx" name="prevx" type="text" maxlength="40" value="${esc(l.prevx || '')}" autocomplete="off"></div>`)}
  <h2 class="fh">있으면 좋은 조건</h2>
  ${radioGroup('g1f', YNU, l.g1f, '1층이거나 엘리베이터가 있나요?')}
  ${radioGroup('gok', YNU, l.gok, '위반건축물이 아닌가요?')}
  <h2 class="fh">접근성·안전 점검</h2>
  ${ACC_ITEMS.map(i => radioGroup('c_' + i.k, YNU, l['c_' + i.k], esc(i.n), `<div class="field"><label for="m_${i.k}">${esc(i.n)} 메모</label><input id="m_${i.k}" name="m_${i.k}" type="text" maxlength="60" value="${esc(l['m_' + i.k] || '')}" autocomplete="off"></div>`)).join('')}`;
}
const LS_TEXT = ['addr', 'unit', 'floor', 'link', 'visit', 'agency', 'stx', 'prevx', ...ACC_ITEMS.map(i => 'm_' + i.k)];
const LS_RADIO = ['st', 'use', 'prev', 'g1f', 'gok', ...ACC_ITEMS.map(i => 'c_' + i.k)];
function formValues(form){
  const v = {};
  LS_TEXT.forEach(n => { const el = form.elements[n]; v[n] = el ? el.value.trim() : ''; });
  NUMF.forEach(n => { const el = form.elements[n]; v[n] = el && el.value !== '' && !isNaN(el.value) ? Number(el.value) : null; });
  LS_RADIO.forEach(n => { const c = form.querySelector(`input[name="${n}"]:checked`); v[n] = c ? c.value : ''; });
  return v;
}
function recordValues(l){
  const v = {};
  LS_TEXT.forEach(n => v[n] = l[n] || ''); NUMF.forEach(n => v[n] = l[n] != null ? Number(l[n]) : null);
  LS_RADIO.forEach(n => v[n] = l[n] || (n === 'st' ? 'review' : n === 'use' ? 'u' : ''));
  return v;
}
function setFormValue(form, n, val){
  if(LS_RADIO.includes(n)){ $$$(`input[name="${n}"]`, form).forEach(r => { r.checked = r.value === val; }); }
  else { const el = form.elements[n]; if(el) el.value = val == null ? '' : val; }
  if(n === 'area'){ const m = $('#f_m2'); if(m) m.value = val != null && val !== '' ? toM2(val) : ''; }
}
const sameV = (a, b) => (a == null || a === '') && (b == null || b === '') || a === b;
function listingDirty(){
  if(!D || D.kind !== 'l') return false;
  const f = $('#lsForm'); if(!f) return false;
  const v = formValues(f); return Object.keys(v).some(k => !sameV(v[k], D.base[k]));
}
function paintHints(){
  const f = $('#lsForm'); if(!f) return; const v = formValues(f);
  const hs = basicHints({ deposit:v.deposit, area:v.area });
  $('#hints').innerHTML = hs.map(h => `<span class="bd ${h.ok ? 'ok' : 'warn'}">${h.ok ? '<span aria-hidden="true">✔</span> ' : '<span aria-hidden="true">!</span> '}${esc(h.t)}</span>`).join(' ');
}
function openListing(id, pre, ret){
  const l = id ? S.listings[id] : { ...(pre || {}) };
  if(id && !l) return;
  openDetail('l', id, ret);
  D.isNew = !id; D.base = recordValues(l);
  renderListingDetail(id, l);
  if(id) focusDetailTitle(); else $('#f_addr').focus();
}
function renderListingDetail(id, l){
  const d = $('#detail'); d.scrollTop = 0;
  d.innerHTML = backBtn() + `<div class="d-body">
    <h1 id="dTitle" tabindex="-1">${id ? esc(lsTitle(l)) : '매물 추가'}</h1>
    <div id="dNotice" class="notice" role="status" hidden></div>
    <p class="muted small" id="dRecent">${id ? esc(recentLine(l)) : ''}</p>
    <div id="dSum" class="badges">${id ? lsBadges(l) : ''}</div>
    <form id="lsForm" class="lsform" novalidate>${listingFormHtml(l)}
      <div class="savebar"><button class="btn primary big" type="submit">${id ? '저장' : '매물 저장'}</button><button type="button" class="btn" data-act="back">${id ? '뒤로' : '취소'}</button></div></form>
    ${id ? notesSection('l', id) : '<p class="muted small">매물을 저장한 뒤에 메모를 남길 수 있습니다.</p>'}
    ${id && isMaster() ? '<section class="sec"><h2>마스터 메뉴</h2><div class="row"><button type="button" class="btn danger" data-act="delRecord">이 매물 지우기</button></div></section>' : ''}
  </div>`;
  const f = $('#lsForm');
  f.addEventListener('input', e => {
    if(e.target.id === 'f_area'){ const v = e.target.value; $('#f_m2').value = v !== '' && !isNaN(v) ? toM2(Number(v)) : ''; }
    else if(e.target.id === 'f_m2'){ const v = e.target.value; f.elements.area.value = v !== '' && !isNaN(v) ? toPy(Number(v)) : ''; }
    paintHints();
  });
  f.addEventListener('submit', e => { e.preventDefault(); saveListingForm(); });
  paintHints(); if(id) bindNotes('l', id);
}
async function saveListingForm(){
  const f = $('#lsForm'), v = formValues(f);
  if(!v.addr){ toast('주소를 입력해 주세요'); f.elements.addr.focus(); return false; }
  if(v.link){ const u = safeUrl(v.link); if(!u){ toast('링크 주소를 확인해 주세요'); f.elements.link.focus(); return false; } v.link = u; }
  const ch = {};
  Object.keys(v).forEach(k => { if(!sameV(v[k], D.base[k])) ch[k] = v[k]; });
  if(!D.isNew && !Object.keys(ch).length){ toast('바뀐 내용이 없습니다'); return true; }
  const id = D.id || DB.key('listings');
  const fields = D.isNew ? { ...Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== '' && x != null)), src:'user' } : ch;
  if(D.isNew){ fields.st = v.st || 'review'; fields.use = v.use || 'u'; }
  const logT = D.isNew ? '새로 등록' : ('고침' + (ch.st ? ' → ' + lsLabel(ch.st, cfgLabels()) : ''));
  const ok = await saveListing(id, fields, logT, D.isNew ? '매물을 저장했습니다' : '저장했습니다');
  if(!ok) return false;
  if(D.isNew){ D.id = id; D.isNew = false; const l = S.listings[id] || {}; D.base = recordValues(l); renderListingDetail(id, l); focusDetailTitle(); return true; }
  Object.keys(ch).forEach(k => D.base[k] = ch[k]);
  const t = $('#dTitle'); if(t && ch.addr) t.textContent = v.addr;
  return true;
}
function askLeaveListing(){
  openModal(`<h2>저장하지 않은 내용이 있습니다</h2><div class="mbody"><p>매물 점검 내용을 저장하지 않고 나가면 지금 고친 내용이 사라집니다.</p></div>
    <div class="row wrap end"><button type="button" class="btn" data-close>계속 고치기</button><button type="button" class="btn danger" data-leave>저장 안 하고 나가기</button><button type="button" class="btn primary" data-saveleave>저장하고 나가기</button></div>`,
    { onClick(e){
      if(e.target.closest('[data-leave]')){ closeModal(); D.base = formValues($('#lsForm')); backFromDetail(); }
      else if(e.target.closest('[data-saveleave]')){ closeModal(); saveListingForm().then(ok => { if(ok && D) backFromDetail(); }); }
    } });
}
/* 다른 직원이 지금 보는 매물을 고쳤을 때: 내가 고치는 중인 칸은 그대로 두고, 고치지 않은 칸만 새 값으로 */
function patchListing(foreign, who){
  if(!D || D.kind !== 'l' || D.isNew) return;
  const l = S.listings[D.id];
  if(!l){ if(!D.gone){ D.gone = true; dNotice('이 매물이 지워졌습니다. 뒤로 가세요.'); } return; }
  const f = $('#lsForm'); if(!f) return;
  const remote = recordValues(l), cur = formValues(f);
  let kept = 0;
  Object.keys(remote).forEach(k => {
    if(sameV(remote[k], D.base[k])) return;                 // 서버 값이 그대로
    if(sameV(cur[k], D.base[k])){ setFormValue(f, k, remote[k]); D.base[k] = remote[k]; }   // 내가 안 건드린 칸: 새 값 반영
    else if(!sameV(cur[k], remote[k])){ kept++; D.base[k] = remote[k]; }                  // 내가 고치는 중인 칸: 그대로 둠
    else D.base[k] = remote[k];
  });
  paintHints();
  const t = $('#dTitle'); if(t && t.textContent !== lsTitle(l)) t.textContent = lsTitle(l);
  $('#dSum').innerHTML = lsBadges(l); $('#dRecent').textContent = recentLine(l);
  if(foreign) dNotice((who || '다른 직원') + '님이 방금 고쳤습니다.' + (kept ? ' 입력 중인 ' + kept + '칸은 그대로 두었습니다. 저장하면 내 내용이 남습니다.' : ''));
}
function patchDetail(key, ids, foreign, who){
  if(!D) return;
  if(D.kind === 'a'){
    if(key === 'agencies' && ids.has(D.id)){ patchAgency(); if(foreign) dNotice((who || '다른 직원') + '님이 방금 고쳤습니다.'); }
    else if(key === 'aNotes' && ids.has(D.id)){ setHtmlSafe($('#dNotes'), notesHtml('a', D.id)); if(foreign) dNotice((who || '다른 직원') + '님이 방금 메모를 남겼습니다.'); }
    else if(key === 'listings') setHtmlSafe($('#dLs'), agRegions(S.agencies[D.id] || {}).listings);
  } else if(D.kind === 'l'){
    if(key === 'listings' && ids.has(D.id)) patchListing(foreign, who);
    else if(key === 'lNotes' && ids.has(D.id)){ setHtmlSafe($('#dNotes'), notesHtml('l', D.id)); if(foreign) dNotice((who || '다른 직원') + '님이 방금 메모를 남겼습니다.'); }
  }
}
function deleteRecord(){
  if(!D || !isMaster()) return;
  const kind = D.kind, id = D.id;
  confirmModal(kind === 'a' ? '이 부동산을 지울까요?' : '이 매물을 지울까요?', '<p>지우면 되돌릴 수 없습니다. 메모도 함께 지워집니다.</p>', '지우기', async () => {
    const up = {}; const title = titleOf(kind, id);
    up[(kind === 'a' ? 'agencies/' : 'listings/') + id] = null; up[noteBucket(kind) + '/' + id] = null;
    logEntry(up, '지움', kind + ':' + id, title);
    if(await write(up, '지웠습니다')){ D.gone = true; D.pushed && (D.pushed = false); try{ history.back(); }catch(e){ closeDetail(); } }
  }, { danger:true });
}

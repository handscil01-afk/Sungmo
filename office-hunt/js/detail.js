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
/* 안쪽 단추를 눌러 저장한 직후에도 바로 다시 그리되, 초점은 같은 단추로 돌려줌 (번호 탭처럼 단추가 안에 있는 칸용) */
function setHtmlKeepFocus(el, html){
  if(!el || el.dataset.sig === html) return;
  const f = document.activeElement, keep = f && el.contains(f) ? { act:f.dataset.act, num:f.dataset.num } : null;
  el.innerHTML = html; el.dataset.sig = html; delete el.dataset.deferred;
  if(keep && keep.act){ const t = $$$('[data-act="' + keep.act + '"]', el).find(x => (x.dataset.num || '') === (keep.num || '')) || el.querySelector('[data-act="' + keep.act + '"]'); if(t) t.focus(); }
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
function backBtn(){ return `<button type="button" class="btn sm back" data-act="back">${ico('back', 18)}<span>뒤로</span></button>`; }

/* ---------- 메모 (쌓아 가는 방식) ---------- */
function notesHtml(kind, id){
  const ns = notesOf(kind, id).reverse();
  if(!ns.length) return '<p class="muted">아직 메모가 없습니다.</p>';
  return '<ul class="notes">' + ns.map(n => {
    const mine = n.by === S.uid, hint = String(n.t).replace(/\s+/g, ' ').slice(0, 12);
    return `<li class="note"><p class="nt">${esc(n.t)}</p><p class="meta">${esc(n.n)} · ${esc(fullTime(n.at))}${n.ed ? ' · 고침' : ''}</p>${mine ? `<div class="row"><button type="button" class="btn sm" data-act="editNote" data-nid="${esc(n.k)}" aria-label="내 메모 고치기: ${esc(hint)}">고치기</button><button type="button" class="btn sm danger" data-act="delNote" data-nid="${esc(n.k)}" aria-label="내 메모 지우기: ${esc(hint)}">지우기</button></div>` : ''}</li>`;
  }).join('') + '</ul>';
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
      { focus:'#neIn', fallback:'#dph-memo', onSubmit(e, box){ const v = box.querySelector('#neIn').value.trim(); if(!v){ toast('메모 내용을 적어 주세요'); return; } closeModal(); editNote(kind, id, nid, v); } });
  } else {
    confirmModal('메모를 지울까요?', `<p class="quote">${esc(n.t)}</p>`, '지우기', () => { delNote(kind, id, nid); }, { danger:true, fallback:'#dph-memo' });
  }
}

/* ===================== 상세 화면 탭 (상태·메모·매물·정보 / 기본·필수·접근성·메모) ===================== */
const DT_A = [{ k:'status', n:'상태', i:'st-visited' }, { k:'memo', n:'메모', cnt:true, i:'memo' }, { k:'ls', n:'매물', cnt:true, i:'listing' }, { k:'info', n:'정보', i:'agency' }, { k:'phone', n:'번호', i:'call' }];
const DT_L = [{ k:'basic', n:'기본', i:'listing' }, { k:'must', n:'필수·조건', i:'cond' }, { k:'acc', n:'접근성·안전', i:'access' }, { k:'memo', n:'메모', i:'memo' }];
const dTabsOf = kind => kind === 'a' ? DT_A : DT_L;
function dTabCur(kind, isNew){
  const def = kind === 'a' ? 'status' : 'basic', v = isNew ? def : ls.get('dTab_' + kind, def);
  return dTabsOf(kind).some(t => t.k === v) ? v : def;
}
function dTabsHtml(kind, cur){
  return `<div id="dTabs" class="dtabs" role="tablist" aria-label="${kind === 'a' ? '부동산 정보 나누기' : '매물 정보 나누기'}">${dTabsOf(kind).map(t => `<button type="button" role="tab" id="dt-${t.k}" class="dtab2" data-dtab="${t.k}" aria-selected="${t.k === cur}" aria-controls="dp-${t.k}" tabindex="${t.k === cur ? 0 : -1}">${ico(t.i, 20)}<span class="cl">${t.n}</span>${t.cnt ? ' <span class="cn" data-cnt="' + t.k + '"></span>' : ''}</button>`).join('')}</div>`;
}
/* 탭 패널 틀. 제목(h2)은 탭을 바꿀 때 초점이 가는 곳 */
function dPanel(k, title, cur, inner, cls = ''){
  return `<div id="dp-${k}" class="dpanel ${cls}" role="tabpanel" aria-labelledby="dt-${k}"${k === cur ? '' : ' hidden'}><h2 id="dph-${k}" class="dph" tabindex="-1">${title}</h2>${inner}</div>`;
}
function selectDTab(k, focus){
  if(!D) return;
  const tabs = dTabsOf(D.kind); if(!tabs.some(t => t.k === k)) return;
  D.tab = k; if(!D.isNew) ls.set('dTab_' + D.kind, k);
  tabs.forEach(t => {
    const on = t.k === k, b = $('#dt-' + t.k), p = $('#dp-' + t.k);
    if(b){ b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
    if(p) p.hidden = !on;
  });
  const sc = $('#dPanels'); if(sc) sc.scrollTop = 0;
  if(focus){ const h = $('#dph-' + k); if(h) h.focus(); }
}
function dTabKey(e){
  const tabs = $$('#dTabs [role=tab]'), i = tabs.indexOf(document.activeElement); if(i < 0) return;
  let n = -1;
  if(e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tabs.length;
  else if(e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i + tabs.length - 1) % tabs.length;
  else if(e.key === 'Home') n = 0; else if(e.key === 'End') n = tabs.length - 1;
  if(n < 0) return;
  e.preventDefault(); tabs.forEach(x => { x.tabIndex = x.getAttribute('aria-selected') === 'true' ? 0 : -1; }); tabs[n].tabIndex = 0; tabs[n].focus();
}
function setDCounts(){
  if(!D) return;
  const set = (k, n) => { const el = $('[data-cnt="' + k + '"]'); if(el) el.textContent = n ? String(n) : ''; };
  if(D.id) set('memo', notesOf(D.kind, D.id).length);
  if(D.kind === 'a') set('ls', Object.values(S.listings).filter(l => l.agency === D.id).length);
}

/* ===================== 부동산 상세 ===================== */
/* 머리 부분 단추. 화면낭독기: 세로 큰 단추(전화 걸기·조건 문자 보내기·지도에서 보기·센터에서 길찾기) / 보기 좋은 화면: 아이콘 큰 단추 한 줄 */
function agActs_sr(a){
  const nums = allNums(a);
  const tel = nums.length ? `<a class="btn act" href="${esc(telHref(nums[0]))}">전화 걸기: ${esc(nums[0])}</a>` : `<button type="button" class="btn act" disabled>전화번호 없음</button>`;
  const sms = smsAct(a, 'btn act', '조건 문자 보내기');
  const ml = mapLinks({ name:a.name, addr:a.addr, geo:geoOf(a) });
  return tel + sms + mapAnchor(ml.naverView, '지도에서 보기', 'btn act') + mapAnchor(ml.naverRoute || ml.kakaoRoute, '센터에서 길찾기', 'btn act');
}
function agActs_visual(a){
  const nums = allNums(a), t = agTitle(a);
  const tel = nums.length ? `<a class="btn act" href="${esc(telHref(nums[0]))}" aria-label="${esc(t)}에 전화">${ico('call', 26)}<span>전화</span></a>` : `<button type="button" class="btn act" disabled>${ico('call', 26)}<span>전화 없음</span></button>`;
  const sms = smsAct(a, 'btn act', '문자', 'sms');
  const ml = mapLinks({ name:a.name, addr:a.addr, geo:geoOf(a) });
  return tel + sms + mapAnchor(ml.naverView, ico('map', 26) + '<span>지도</span>', 'btn act') + mapAnchor(ml.naverRoute || ml.kakaoRoute, ico('route', 26) + '<span>길찾기</span>', 'btn act');
}
const agActs = a => isSR() ? agActs_sr(a) : agActs_visual(a);
function agInfoHtml(a, id){
  const row = (k, v) => v ? `<div class="kv"><dt>${k}</dt><dd>${v}</dd></div>` : '';
  const ml = mapLinks({ name:a.name, addr:a.addr, geo:geoOf(a) });
  const dt = distText(a);
  const maps = [mapAnchor(ml.naverView, ico('map', 20) + '네이버 지도에서 보기', 'btn'), mapAnchor(ml.kakaoView, ico('map', 20) + '카카오맵에서 보기', 'btn'),
    mapAnchor(ml.naverRoute, ico('route', 20) + '센터에서 길찾기(네이버)', 'btn'), mapAnchor(ml.kakaoRoute, ico('route', 20) + '센터에서 길찾기(카카오)', 'btn')].join('');
  return `<dl class="kvs">
    ${row('상호', esc(a.name))}
    ${row('대표자', esc(a.rep))}
    ${row('주소', esc(a.addr))}
    ${row('전화', allNums(a).map(p => `<a class="lnk" href="${esc(telHref(p))}" aria-label="${esc(p)}로 전화">${esc(p)}</a>`).join(' ') || '<span class="muted">없음</span>')}
    ${row('등록번호', esc(a.regno))}
    ${dt ? row('거리', esc(dt + '(직선)')) : ''}
    ${a.src === 'seed' ? row('출처', '공공데이터 기본 목록') : ''}
    </dl>
    <div class="mapbtns">${maps}</div>${ml.naverRoute ? '' : '<p class="muted small">이 곳은 좌표가 없어 주소로 검색합니다.</p>'}`;
}
function agRegions(a){
  const asg = a.asgN ? `<p>담당: <b>${esc(a.asgN)}</b></p>` : '<p class="muted">담당자가 없습니다.</p>';
  const mineAsg = a.asg === S.uid;
  const asgBtn = mineAsg ? '<button type="button" class="btn" data-act="asgOff">담당 해제</button>' : `<button type="button" class="btn" data-act="asgMe">${ico('assignee', 20)}내가 갈게요${a.asg ? ' (담당 바꾸기)' : ''}</button>`;
  const m0 = smsNums(a)[0];
  const sms = m0 ? `<a class="btn" href="${esc(smsHref(m0, condText()))}">${ico('sms', 20)}조건 문자 보내기<span class="sr"> (${esc(m0)}로 문자 앱이 열립니다)</span></a>${isLocal(m0) ? `<span class="muted small">${esc(localNote(m0))}</span>` : ''}` : `<span class="muted small">${NO_SMS_MSG}</span>`;
  const lsl = Object.entries(S.listings).filter(([, l]) => l.agency === D.id).map(([id, l]) => `<li class="item"><button type="button" class="item-main" data-open="l:${esc(id)}"><span class="t1">${esc(lsTitle(l))}</span>${srComma}<span class="t3">${esc([l.rent != null ? '월세 ' + won(l.rent) : '', l.deposit != null ? '보증금 ' + won(l.deposit) : ''].filter(Boolean).join(', ') || '금액 미입력')}</span></button></li>`).join('');
  return { title:esc(a.name || '부동산'), dong:esc(a.dong || '동 미상'), info:agInfoHtml(a, D.id), acts:agActs(a), phone:agPhoneHtml(a), asg:asg + `<div class="row">${asgBtn}</div>`, sms, listings: lsl ? `<ul class="items">${lsl}</ul>` : '<p class="muted">아직 받은 매물이 없습니다.</p>' };
}
const condText = () => (S.cfg.conditions && S.cfg.conditions.t) || DEFAULT_COND;
function notesPanelInner(kind, id){
  return `<form id="noteForm" class="stack"><div class="field"><label for="noteIn">새 메모 <span class="muted small">(쓴 사람과 시각이 자동으로 남아요)</span></label><textarea id="noteIn" rows="3" maxlength="1500"></textarea></div>
    <div class="row"><button class="btn primary" type="submit">메모 남기기</button></div></form>
    <h3 class="sub" id="dNotesH">쌓인 메모</h3><div id="dNotes">${notesHtml(kind, id)}</div>`;
}
function openAgency(id, ret){
  const a = S.agencies[id]; if(!a) return;
  const d = openDetail('a', id, ret), cfg = cfgLabels(), cur = dTabCur('a');
  D.tab = cur;
  d.innerHTML = `<div class="d-left">
      <div class="d-titlerow">${backBtn()}<h1 id="dTitle" tabindex="-1"></h1></div>
      <p class="d-sub"><span id="dBadge" class="stb"></span><span class="sr">, </span><span id="dDong" class="dong"></span><span class="sr">, </span><span id="dDist" class="dist"></span><span class="sr">, </span><span id="dRecent" class="muted small"></span></p>
      <div id="dNotice" class="notice" role="status" hidden></div>
      <div id="dActs" class="acts"></div>
    </div>
    <div class="d-right">
      ${dTabsHtml('a', cur)}
      <div id="dPanels" class="dpanels">
        ${dPanel('status', '상태', cur, `
          <div id="dSt" class="stbtns" role="group" aria-labelledby="dph-status">${AG_ST.map(o => `<button type="button" class="stbtn s-${o.k}" data-st="${o.k}" aria-pressed="false">${ico(AG_ICO[o.k], 22)}<span class="lb">${esc(agLabel(o.k, cfg))}</span></button>`).join('')}</div>
          <div id="dStxBox" class="row stx" hidden><div class="field grow"><label for="dStx">기타 상태 (직접 입력, 적으면 그 글이 상태로 보입니다)</label><input id="dStx" type="text" maxlength="30" autocomplete="off"></div><button type="button" class="btn" data-act="saveStx">저장</button></div>
          <div class="cols2">
            <div class="blk"><div class="row end-l"><div class="field"><label for="dRe">${ico('date', 18)}다시 연락할 날짜</label><input id="dRe" type="date"></div><button type="button" class="btn" data-act="reClear">날짜 지우기</button></div></div>
            <div class="blk"><div id="dAsg"></div></div>
          </div>`)}
        ${dPanel('memo', '메모', cur, notesPanelInner('a', id))}
        ${dPanel('ls', '이 부동산에서 받은 매물', cur, `<div class="row"><button type="button" class="btn" data-act="addListingFrom">${ico('add', 20)}이 부동산에서 받은 매물 추가</button></div><div id="dLs"></div>`)}
        ${dPanel('info', '정보', cur, `
          <div id="dInfo"></div>
          <div class="blk"><h3 id="dVerH" class="sub">실재 확인 <span class="muted small">(실제로 영업 중인지)</span></h3>
            <div id="dVer" class="stbtns ver" role="group" aria-labelledby="dVerH">${VERIFY.map(o => `<button type="button" class="stbtn v-${o.k}" data-ver="${o.k}" aria-pressed="false">${o.n}</button>`).join('')}</div>
            <p id="dVerNote" class="muted small"></p></div>
          <div class="mapbtns"><a class="btn" id="dNaver" target="_blank" rel="noopener" href="${esc(naverSearch(a))}">네이버에서 확인<span class="sr"> (새 창)</span></a><button type="button" class="btn" data-act="editAgency">정보 고치기</button><span id="dSms" class="contents"></span><button type="button" class="btn" data-act="cond">${ico('cond', 20)}조건 보기</button></div>
          ${isMaster() ? '<div class="row"><button type="button" class="btn danger" data-act="delRecord">이 부동산 지우기 (마스터)</button></div>' : ''}`)}
        ${dPanel('phone', '번호', cur, '<div id="dPhone"></div>')}
      </div>
    </div>`;
  patchAgency(true); bindNotes('a', id); focusDetailTitle();
}
function patchAgency(first){
  if(!D || D.kind !== 'a') return;
  const a = S.agencies[D.id];
  if(!a){ if(!D.gone){ D.gone = true; dNotice('이 부동산이 지워졌습니다. 뒤로 가세요.'); } return; }
  const R = agRegions(a), cfg = cfgLabels();
  const t = $('#dTitle'); if(t && t.textContent !== R.title) t.textContent = R.title;
  $('#dDong').textContent = a.dong || '동 미상'; $('#dDist').textContent = distText(a);
  const bd = $('#dBadge'); bd.innerHTML = ico(AG_ICO[a.st || 'none'] || 'memo', 18) + '<span>' + esc(agStatusText(a, cfg)) + '</span>'; bd.className = 'stb s-' + (a.st || 'none');
  setHtmlSafe($('#dActs'), R.acts);
  setHtmlSafe($('#dInfo'), R.info);
  $('#dNaver').href = naverSearch(a);
  $$$('#dSt [data-st]').forEach(b => { const on = (a.st || 'none') === b.dataset.st; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); b.querySelector('.lb').textContent = agLabel(b.dataset.st, cfg); });
  const stx = $('#dStxBox'); stx.hidden = (a.st || 'none') !== 'other' && !D.stxOpen;
  const inp = $('#dStx'); if(document.activeElement !== inp) inp.value = a.stx || '';
  $$$('#dVer [data-ver]').forEach(b => { const on = (a.ver || 'unk') === b.dataset.ver; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); });
  $('#dVerNote').textContent = [a.verAt ? '확인 ' + a.verAt : '', a.verNote || '', a.ver && a.ver !== 'unk' && a.n ? '(' + a.n + ')' : ''].filter(Boolean).join(' · ');
  const re = $('#dRe'); if(document.activeElement !== re) re.value = a.re || '';
  setHtmlKeepFocus($('#dPhone'), R.phone); setHtmlSafe($('#dAsg'), R.asg); setHtmlSafe($('#dSms'), R.sms); setHtmlSafe($('#dLs'), R.listings);
  $('#dRecent').textContent = recentLine(a);
  setHtmlSafe($('#dNotes'), notesHtml('a', D.id));
  setDCounts();
}
async function agencyStatus(k){
  const id = D.id, a = S.agencies[id]; if(!a) return;
  const what = n => n + ro(n) + ' 바꿈';
  if(k === 'other'){
    D.stxOpen = true;
    if((a.st || 'none') !== 'other') await saveAgency(id, { st:'other' }, '→ ' + agLabel('other', cfgLabels()), undefined, what(agLabel('other', cfgLabels())));
    patchAgency(); $('#dStx').focus(); return;
  }
  D.stxOpen = false;
  if((a.st || 'none') === k && !a.stx){ toast('이미 이 상태입니다'); return; }
  const ok = await saveAgency(id, { st:k, stx:null }, '→ ' + agLabel(k, cfgLabels()), undefined, what(agLabel(k, cfgLabels())));
  if(ok && k === 'inbound' && D && D.id === id){   // 센터로 연락 옴: 누가 어떤 번호로 연락했는지 바로 메모로 남기기 쉽게
    selectDTab('memo', false); const n = $('#noteIn'); if(n){ n.placeholder = '누가, 어떤 번호로, 무슨 말을 했는지 적어 두세요'; n.focus(); }
    announce('센터로 연락 옴으로 바꿨습니다. 메모 칸에 연락 내용을 적어 주세요');
  }
}
async function agencySaveStx(){
  const v = $('#dStx').value.trim(); const id = D.id, n = v || agLabel('other', cfgLabels());
  await saveAgency(id, { st:'other', stx:v || null }, '→ ' + n, undefined, n + ro(n) + ' 바꿈');
}
async function agencyVerify(k){
  const id = D.id, a = S.agencies[id]; if(!a || (a.ver || 'unk') === k) return;
  await saveAgency(id, { ver:k, verAt:k === 'unk' ? null : ymd(), verNote:k === 'unk' ? null : '직원 확인' }, '실재 확인: ' + VERIFY.find(o => o.k === k).n, undefined, '실재 확인: ' + VERIFY.find(o => o.k === k).n);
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
        const ok = await saveAgency(id, { ...f, st:'none', ver:'unk', src:'user' }, '새로 등록', '부동산을 추가했습니다', '부동산 추가');
        if(ok) setTimeout(() => openAgency(id, $('[data-act=addAgency]')), 60);
      };
      if(dup){ closeModal(); confirmModal('이미 있는 곳일 수 있어요', `<p>같은 상호·주소의 <b>${esc(agTitle(dup[1]))}</b>이(가) 이미 있습니다. 그래도 추가할까요?</p>`, '그래도 추가', () => { const id = DB.key('agencies'); saveAgency(id, { ...f, st:'none', ver:'unk', src:'user' }, '새로 등록', '부동산을 추가했습니다', '부동산 추가').then(ok => ok && setTimeout(() => openAgency(id, $('[data-act=addAgency]')), 60)); }); return; }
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
      saveAgency(id, ch, '정보 고침', undefined, '정보 고침');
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
  const mobs = a ? smsNums(a) : [];
  const sms = a ? (mobs.length ? mobs.map((p, i) => `<a class="btn" href="${esc(smsHref(p, text))}">${i ? esc(p) + '로 문자 보내기' : '이 부동산에 문자로 보내기'}${isLocal(p) ? ' (인터넷전화면 받음)' : ''}</a>`).join('') : `<span class="muted small">${NO_SMS_MSG}</span>`) : '';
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
function radioGroup(name, opts, val, legend, extra = '', cls = ''){
  return `<fieldset class="fs ${cls}"><legend>${legend}</legend><div class="radios">${opts.map(o => `<label class="rad"><input type="radio" name="${name}" value="${o.k}" ${val === o.k ? 'checked' : ''}> <span>${esc(o.n)}</span></label>`).join('')}</div>${extra}</fieldset>`;
}
/* 매물 입력은 한 form 안에 탭 패널 3개 (탭을 바꿔도 입력한 값이 그대로) */
function listingPanelsHtml(l, cur){
  const cfg = cfgLabels();
  const ags = Object.entries(S.agencies).map(([id, a]) => ({ id, t:agTitle(a) })).sort((x, y) => x.t.localeCompare(y.t, 'ko'));
  const num = v => v == null ? '' : v;
  const stOpts = LS_ST.map(o => ({ k:o.k, n:lsLabel(o.k, cfg) }));
  const basic = `
    <div class="field"><label for="f_addr">주소 (필수)</label><input id="f_addr" name="addr" type="text" maxlength="150" value="${esc(l.addr || '')}" autocomplete="off"></div>
    <div class="fgrid g4"><div class="field"><label for="f_unit">호실</label><input id="f_unit" name="unit" type="text" maxlength="30" value="${esc(l.unit || '')}" autocomplete="off"></div>
    <div class="field"><label for="f_floor">층</label><input id="f_floor" name="floor" type="text" maxlength="20" placeholder="1층" value="${esc(l.floor || '')}" autocomplete="off"></div>
    <div class="field"><label for="f_area">면적(평)</label><input id="f_area" name="area" type="number" inputmode="decimal" step="0.1" min="0" value="${num(l.area)}"></div>
    <div class="field"><label for="f_m2">면적(㎡)</label><input id="f_m2" type="number" inputmode="decimal" step="0.1" min="0" value="${l.area != null ? toM2(l.area) : ''}"></div></div>
    <div class="fgrid g3"><div class="field"><label for="f_deposit">보증금 (만 원)</label><input id="f_deposit" name="deposit" type="number" inputmode="numeric" min="0" value="${num(l.deposit)}"></div>
    <div class="field"><label for="f_rent">월세 (만 원)</label><input id="f_rent" name="rent" type="number" inputmode="decimal" step="0.1" min="0" value="${num(l.rent)}"></div>
    <div class="field"><label for="f_mgmt">관리비 (만 원)</label><input id="f_mgmt" name="mgmt" type="number" inputmode="decimal" step="0.1" min="0" value="${num(l.mgmt)}"></div></div>
    <p id="hints" class="hints" aria-live="off"></p>
    <div class="field"><label for="f_agency">소개한 부동산</label><select id="f_agency" name="agency"><option value="">(없음 또는 모름)</option>${ags.map(a => `<option value="${esc(a.id)}" ${l.agency === a.id ? 'selected' : ''}>${esc(a.t)}</option>`).join('')}</select></div>
    <div class="fgrid g2"><div class="field"><label for="f_visit">방문 날짜</label><input id="f_visit" name="visit" type="date" value="${esc(l.visit || '')}"></div>
    <div class="field"><label for="f_link">사진·매물 링크</label><input id="f_link" name="link" type="url" inputmode="url" maxlength="400" value="${esc(l.link || '')}" autocomplete="off"></div></div>
    ${radioGroup('st', stOpts, l.st || 'review', '매물 상태', `<div class="field"><label for="f_stx">기타 상태 (직접 입력, 상태를 '${esc(lsLabel('other', cfg))}'로 골랐을 때)</label><input id="f_stx" name="stx" type="text" maxlength="30" value="${esc(l.stx || '')}" autocomplete="off"></div>`, 'tight')}`;
  const must = `<div class="cards">
    ${radioGroup('use', USE3, l.use || 'u', '건축물대장상 용도가 노유자시설인가요? (필수 조건)')}
    ${radioGroup('prev', PREV, l.prev, '이전에 있던 시설', `<div class="field"><label for="f_prevx">이전 시설이 기타라면 직접 입력</label><input id="f_prevx" name="prevx" type="text" maxlength="40" value="${esc(l.prevx || '')}" autocomplete="off"></div>`)}
    ${radioGroup('g1f', YNU, l.g1f, '있으면 좋은 조건: 1층이거나 엘리베이터가 있나요?')}
    ${radioGroup('gok', YNU, l.gok, '있으면 좋은 조건: 위반건축물이 아닌가요?')}</div>`;
  const acc = `<div class="cards acc">${ACC_ITEMS.map(i => radioGroup('c_' + i.k, YNU, l['c_' + i.k], ico(ACC_ICO[i.k], 20) + esc(i.n), `<div class="field"><label for="m_${i.k}" class="sr">${esc(i.n)} 메모</label><input id="m_${i.k}" name="m_${i.k}" type="text" maxlength="60" placeholder="메모" value="${esc(l['m_' + i.k] || '')}" autocomplete="off"></div>`, 'tight accitem')).join('')}</div>`;
  return dPanel('basic', '기본', cur, basic) + dPanel('must', '필수·조건', cur, must) + dPanel('acc', ico('access', 20) + ico('fire', 20) + '접근성·안전 점검', cur, acc);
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
  $('#hints').innerHTML = hs.map(h => `<span class="bd${h.ok == null ? '' : h.ok ? ' ok' : ' warn'}">${h.ok == null ? '' : `<span class="gl" aria-hidden="true">${h.ok ? '✔' : '!'}</span> `}${esc(h.t)}</span>`).join(' ');
}
/* 매물 머리 부분 단추: 주소로 지도 찾기·센터에서 길찾기 (매물은 좌표가 없어 주소로 검색) */
function lsActs_sr(l){
  const ml = mapLinks({ name:l.addr, addr:l.addr, geo:null });
  return mapAnchor(ml.naverView, '지도에서 보기(네이버)', 'btn act') + mapAnchor(ml.kakaoView, '지도에서 보기(카카오맵)', 'btn act') + mapAnchor(ml.kakaoRoute, '센터에서 길찾기(카카오)', 'btn act');
}
function lsActs_visual(l){
  const ml = mapLinks({ name:l.addr, addr:l.addr, geo:null });
  return mapAnchor(ml.naverView, ico('map', 26) + '<span>네이버 지도</span>', 'btn act') + mapAnchor(ml.kakaoView, ico('map', 26) + '<span>카카오맵</span>', 'btn act') + mapAnchor(ml.kakaoRoute, ico('route', 26) + '<span>길찾기</span>', 'btn act');
}
const lsActs = l => !l || !l.addr ? '' : isSR() ? lsActs_sr(l) : lsActs_visual(l);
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
  const cur = D.tab && dTabsOf('l').some(t => t.k === D.tab) ? D.tab : dTabCur('l', D.isNew);
  D.tab = cur;
  d.innerHTML = `<div class="d-left">
      <div class="d-titlerow">${backBtn()}<h1 id="dTitle" tabindex="-1">${id ? esc(lsTitle(l)) : '매물 추가'}</h1></div>
      ${id ? `<div class="d-sub"><p class="muted small" id="dRecent">${esc(recentLine(l))}</p><div id="dSum" class="badges">${lsBadges(l)}</div></div>` : ''}
      <div id="dNotice" class="notice" role="status" hidden></div>
      <div id="dActs" class="acts ls">${id ? lsActs(l) : ''}</div>
    </div>
    <div class="d-right">
      ${dTabsHtml('l', cur)}
      <div id="dPanels" class="dpanels">
        <form id="lsForm" class="lsform" novalidate>${listingPanelsHtml(l, cur)}</form>
        ${dPanel('memo', '메모', cur, id ? notesPanelInner('l', id) + (isMaster() ? '<div class="row"><button type="button" class="btn danger" data-act="delRecord">이 매물 지우기 (마스터)</button></div>' : '') : '<p class="muted">매물을 저장한 뒤에 메모를 남길 수 있습니다.</p>')}
      </div>
    </div>
    <div class="savebar"><button class="btn primary big" type="submit" form="lsForm">${id ? '저장' : '매물 저장'}</button><button type="button" class="btn big" data-act="back">${id ? '뒤로' : '취소'}</button></div>`;
  const f = $('#lsForm');
  f.addEventListener('input', e => {
    if(e.target.id === 'f_area'){ const v = e.target.value; $('#f_m2').value = v !== '' && !isNaN(v) ? toM2(Number(v)) : ''; }
    else if(e.target.id === 'f_m2'){ const v = e.target.value; f.elements.area.value = v !== '' && !isNaN(v) ? toPy(Number(v)) : ''; }
    paintHints();
  });
  f.addEventListener('submit', e => { e.preventDefault(); saveListingForm(); });
  paintHints(); if(id){ bindNotes('l', id); setDCounts(); }
}
async function saveListingForm(){
  const f = $('#lsForm'), v = formValues(f);
  if(!v.addr){ selectDTab('basic', false); toast('주소를 입력해 주세요'); f.elements.addr.focus(); return false; }
  if(v.link){ const u = safeUrl(v.link); if(!u){ selectDTab('basic', false); toast('링크 주소를 확인해 주세요'); f.elements.link.focus(); return false; } v.link = u; }
  const ch = {};
  Object.keys(v).forEach(k => { if(!sameV(v[k], D.base[k])) ch[k] = v[k]; });
  if(!D.isNew && !Object.keys(ch).length){ toast('바뀐 내용이 없습니다'); return true; }
  const id = D.id || DB.key('listings');
  const fields = D.isNew ? { ...Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== '' && x != null)), src:'user' } : ch;
  if(D.isNew){ fields.st = v.st || 'review'; fields.use = v.use || 'u'; }
  const logT = D.isNew ? '새로 등록' : ('고침' + (ch.st ? ' → ' + lsLabel(ch.st, cfgLabels()) : ''));
  const checkKeys = ['use', 'prev', 'prevx', 'g1f', 'gok', ...ACC_ITEMS.map(i => 'c_' + i.k), ...ACC_ITEMS.map(i => 'm_' + i.k)];
  const what = D.isNew ? '매물 추가' : (ch.st ? '상태를 ' + lsLabel(ch.st, cfgLabels()) + ro(lsLabel(ch.st, cfgLabels())) + ' 바꿈' : Object.keys(ch).some(k => checkKeys.includes(k)) ? '매물 점검 내용 고침' : '매물 정보 고침');
  const ok = await saveListing(id, fields, logT, D.isNew ? '매물을 저장했습니다' : '저장했습니다', what);
  if(!ok) return false;
  if(D.isNew){ D.id = id; D.isNew = false; ls.set('dTab_l', D.tab); const l = S.listings[id] || {}; D.base = recordValues(l); renderListingDetail(id, l); focusDetailTitle(); return true; }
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
  setHtmlSafe($('#dActs'), lsActs(l));
  if(foreign) dNotice((who || '다른 직원') + '님이 방금 고쳤습니다.' + (kept ? ' 입력 중인 ' + kept + '칸은 그대로 두었습니다. 저장하면 내 내용이 남습니다.' : ''));
}
function patchDetail(key, ids, foreign, who){
  if(!D) return;
  if(D.kind === 'a'){
    if(key === 'agencies' && ids.has(D.id)){ patchAgency(); if(foreign) dNotice((who || '다른 직원') + '님이 방금 고쳤습니다.'); }
    else if(key === 'aNotes' && ids.has(D.id)){ setHtmlSafe($('#dNotes'), notesHtml('a', D.id)); setDCounts(); if(foreign) dNotice((who || '다른 직원') + '님이 방금 메모를 남겼습니다.'); }
    else if(key === 'listings'){ setHtmlSafe($('#dLs'), agRegions(S.agencies[D.id] || {}).listings); setDCounts(); }
  } else if(D.kind === 'l'){
    if(key === 'listings' && ids.has(D.id)) patchListing(foreign, who);
    else if(key === 'lNotes' && ids.has(D.id)){ setHtmlSafe($('#dNotes'), notesHtml('l', D.id)); setDCounts(); if(foreign) dNotice((who || '다른 직원') + '님이 방금 메모를 남겼습니다.'); }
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

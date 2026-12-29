'use strict';
/* ===================== 목록 화면: 부동산 · 매물 · 기록 =====================
   다른 직원의 변경이 들어와도 지금 보는 목록은 바꾸지 않고 "새 변경 n건 – 반영하기" 버튼만 띄움
   (목록 순서가 갑자기 바뀌어서 초점·읽던 자리가 튀는 것을 막기 위해) */
const AG_PAGE = 50;
const AG = { q:'', st:'all', due:false, asg:ls.get('agAsg', null), mob:'all', sort:ls.get('agSort2', 'near'), dong:ls.get('agDong', 'all'), limit:AG_PAGE, arr:[] };
const LSF = { st:'all', sort:ls.get('lsSort', 'rent') };
const LG = { day:'all', who:'', limit:120 };
const LISTS = {
  agency:{ pend:new Set(), dirty:true, box:'#agPending', render:() => renderAgency() },
  listing:{ pend:new Set(), dirty:true, box:'#lsPending', render:() => renderListing() },
  log:{ pend:new Set(), dirty:true, box:'#logPending', render:() => renderLog() },
};
const detailOpen = () => !$('#detail').hidden;
const listShown = k => appShown && curTab === k && !detailOpen();
const recentLine = r => hasAct(r) ? '최근: ' + r.act.n + ' · ' + relTime(r.act.at, DB.now()) + ' · ' + r.act.what : '아직 기록 없음';
const actAt = r => (r && r.act && r.act.at) || 0;
const srComma = '<span class="sr">, </span>';

/* ----- 알림 줄 (새 변경 n건) ----- */
function showPending(kind){
  const L = LISTS[kind], box = $(L.box), n = L.pend.size;
  if(!n){ hidePending(kind); return; }
  let b = box.querySelector('button');
  if(!b){
    box.setAttribute('aria-live', 'polite');
    b = document.createElement('button'); b.className = 'btn pendbtn'; b.dataset.act = 'applyPending'; b.dataset.kind = kind; box.appendChild(b);
    setTimeout(() => box.setAttribute('aria-live', 'off'), 900);     // 처음 한 번만 읽히게
  }
  b.textContent = '새 변경 ' + n + '건 – 반영하기';
}
function hidePending(kind){ const box = $(LISTS[kind].box); box.innerHTML = ''; box.setAttribute('aria-live', 'polite'); }
function applyPending(kind){
  LISTS[kind].render(); announce('목록을 새로 반영했습니다');
  const h = $('#h-' + kind); if(h) h.focus();
}
/* 자료가 바뀌었을 때 (core.js 의 onData 에서 부름) */
function dataChanged(key, ids, foreign, who){
  const kind = key === 'agencies' ? 'agency' : key === 'listings' ? 'listing' : key === 'log' ? 'log' : null;
  if(kind){
    const L = LISTS[kind];
    if(!listShown(kind)) L.dirty = true;
    else if(foreign){ ids.forEach(i => L.pend.add(i)); showPending(kind); }
    else { L.render(); }
  }
  if(key === 'aNotes' || key === 'lNotes' || key === 'agencies' || key === 'listings') patchDetail(key, ids, foreign, who);
  if(key === 'log') paintLastEdit();
}
function dataApplied(key){
  if(key === 'roster' || key === 'live'){ if(S.loaded.firstDone){ paintStaff(); paintLogWho(); } }
  if(key === 'cfg' && S.loaded.firstDone) cfgChanged();
  if(key === 'log' || key === 'agencies' || key === 'listings') paintLastEdit();
  if(key === 'agencies' && S.loaded.firstDone){ const b = $('#dx-sms'); if(b && !b.hidden) ppSync(); }
}
function paintLastEdit(){
  let best = null;
  Object.values(S.log).forEach(e => { if(String(e.ref || '').startsWith('i:')) return; if(!best || (e.at || 0) > (best.at || 0)) best = e; });   // 불러오기는 최근 입력이 아님
  const el = $('#lastEdit'); if(!el) return;
  el.textContent = best ? '최근 입력 ' + best.n + ' · ' + relTime(best.at, DB.now()) : '';
}

/* ----- 거르기 단추(칩) ----- */
function buildChips(box, items, cur, prefix, icons){
  box.innerHTML = [{ k:'all', n:'전체' }, ...items].map(o => `<button type="button" class="chip" data-chip="${o.k}" aria-pressed="${o.k === cur}">${ico(icons[o.k], 18)}<span class="cl">${esc(o.n)}</span> <span class="cn"></span></button>`).join('');
  box.onclick = e => { const b = e.target.closest('[data-chip]'); if(!b) return; prefix.st = b.dataset.chip; prefix.limit = AG_PAGE; paintChips(box, prefix); prefix.onChange(); };
}
function paintChips(box, st, counts, labels){
  $$('[data-chip]', box).forEach(b => {
    const k = b.dataset.chip;
    b.setAttribute('aria-pressed', String(k === st.st));
    if(counts) b.querySelector('.cn').textContent = (counts[k] || 0);
    if(labels && labels[k]) b.querySelector('.cl').textContent = labels[k];
  });
}

/* ================= 부동산 ================= */
/* 화면낭독기 목록 항목: 단추 하나. "상호, 센터에서 650m, 상태[, 최근 …]" (전화·지도는 목록에 두지 않음) */
const recentShort = r => hasAct(r) ? '최근 ' + r.act.n + ', ' + relTime(r.act.at, DB.now()) + ', ' + r.act.what : '';
/* 오늘 할 곳: 예정일(다시 연락할 날짜)이 오늘이거나 지났고 아직 안 끝난 곳.
   배분이 정한 예정일(asgRe == re)이면 '안 가 봄·단체문자 보냄'일 때만(전화함 이상이면 그날 일은 끝난 것), 사람이 직접 정한 날짜면 제외·해당 매물 없음만 빼고 모두 */
function agDue(a, today){
  if(!a.re || a.re > (today || ymd()) || a.ver === 'gone') return false;
  const st = a.st || 'none';
  if(st === 'excl' || st === 'nolist') return false;
  if(a.asgRe && a.asgRe === a.re) return st === 'none' || st === 'sms';
  return true;
}
function agDueLabel(a, today){
  if(!a.re) return ''; today = today || ymd();
  const sched = a.asgRe && a.asgRe === a.re;
  if(agDue(a, today)) return a.re === today ? '오늘 할 곳' : (sched ? '예정일 지남 ' : '다시 연락할 날 지남 ') + dateKo(a.re);
  if(a.re > today) return (sched ? '예정 ' : '다시 연락 ') + dateKo(a.re);
  return '';
}
function agItem_sr(id, a){
  const st = agStatusText(a, cfgLabels()), dt = distText(a), rs = recentShort(a);
  const parts = [`<span class="t1">${esc(a.name || '(이름 없음)')}</span>`];
  if(dt) parts.push(`<span class="dist">${esc(dt)}</span>`);
  parts.push(`<span class="stx">${esc(st)}${a.ver === 'gone' ? ', 폐업·없음 표시됨' : ''}</span>`);
  const who = [a.asgN ? '담당 ' + a.asgN : '', agDueLabel(a)].filter(Boolean).join(', ');
  if(who) parts.push(`<span class="t3">${esc(who)}</span>`);
  if(rs) parts.push(`<span class="t3">${esc(rs)}</span>`);
  return `<li class="item${a.ver === 'gone' ? ' gone' : ''}"><button type="button" class="item-main" data-open="a:${esc(id)}">${parts.join(srComma)}</button></li>`;
}
/* 보기 좋은 화면 목록 항목: 카드 + 오른쪽 전화·지도 아이콘 단추 */
function agItem_visual(id, a){
  const cfg = cfgLabels(), k = a.st || 'none';
  const st = agStatusText(a, cfg), phones = allNums(a);
  const title = agTitle(a);
  const tel = phones.length ? `<a class="ibtn" href="${esc(telHref(phones[0]))}" aria-label="${esc(title)}에 전화">${ico('call', 24)}</a>` : '';
  const ml = mapLinks({ name:a.name, addr:a.addr, geo:geoOf(a) }).naverView;
  const map = ml ? mapAnchor(ml, ico('map', 24), 'ibtn', title + ' 지도에서 보기') : '';
  const extra = [];
  if(a.ver === 'gone') extra.push('폐업·없음 표시됨'); else if(a.ver === 'ok') extra.push('실재 확인됨');
  const due = agDueLabel(a), isDueNow = agDue(a);
  const d = distOf(a);
  const t4 = `${a.asgN ? `<span class="asgn">${ico('assignee', 16)}<span class="sr">담당 </span><span>${esc(a.asgN)}</span></span>` : ''}${due ? (a.asgN ? srComma : '') + `<span class="duetag${isDueNow ? ' now' : ''}">${ico('date', 16)}<span>${esc(due)}</span></span>` : ''}${smsNums(a, { local:false }).length ? ((a.asgN || due) ? srComma : '') + `<span class="mobtag">${ico('sms', 16)}<span>문자 가능</span></span>` : ''}`;
  return `<li class="item card${a.ver === 'gone' ? ' gone' : ''}"><button type="button" class="item-main" data-open="a:${esc(id)}"><span class="t1">${esc(a.name || '(이름 없음)')}</span>${srComma}<span class="t2"><span class="stb s-${esc(k)}">${ico(AG_ICO[k] || 'memo', 16)}<span>${esc(st)}</span></span>${srComma}<span class="where">${ico('center', 16)}<span class="dong">${esc(a.dong || '동 미상')}</span>${d != null ? srComma + `<span class="dist"><span class="sr">센터에서 </span>${esc(fmtDist(d))}</span>` : ''}</span></span>${srComma}<span class="t3">${esc(recentLine(a))}</span>${extra.length || t4 ? srComma + `<span class="t4">${esc(extra.join(' · '))}${extra.length && t4 ? srComma : ''}${t4}</span>` : ''}</button>${tel || map ? `<span class="side">${tel}${map}</span>` : ''}</li>`;
}
const agItem = (id, a) => isSR() ? agItem_sr(id, a) : agItem_visual(id, a);
function agMatch(a, toks){
  const hay = [a.name, a.rep, a.addr, a.dong, a.regno, a.stx, a.asgN, allNums(a).join(' '), allNums(a).join(' ').replace(/\D/g, '')].join(' ').toLowerCase();
  return toks.every(t => hay.includes(t));
}
const dongOf = a => a.dong || '동 미상';
const dongTabId = k => k === 'all' ? 'dongtab-all' : 'dongtab-' + hash36(k);
/* 동 탭 줄: 곳 수 많은 순(전체 자료 기준), 숫자는 지금 상태 필터·검색 결과 기준.
   탭 단추는 그대로 두고 글·선택만 바꿔서 초점이 튀지 않게 함 */
function paintDongTabs(order, counts, total){
  const box = $('#agDongs'), keys = ['all', ...order];
  const sig = keys.join('|');
  if(box.dataset.sig !== sig){
    box.innerHTML = keys.map(k => `<button type="button" role="tab" id="${dongTabId(k)}" class="dtab" data-dong="${esc(k)}" aria-controls="agList" aria-selected="false" tabindex="-1"><span class="cl">${k === 'all' ? '전체' : esc(k)}</span> <span class="cn"></span></button>`).join('');
    box.dataset.sig = sig;
  }
  const cur = keys.includes(AG.dong) ? AG.dong : 'all';
  $$('.dtab', box).forEach(b => {
    const k = b.dataset.dong, on = k === cur;
    b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; b.classList.toggle('on', on);
    b.querySelector('.cn').textContent = k === 'all' ? total : (counts[k] || 0);
  });
  $('#agList').setAttribute('aria-labelledby', dongTabId(cur));
  return cur;
}
function selectDong(k, focus){
  AG.dong = k; AG.limit = AG_PAGE; ls.set('agDong', k);
  renderAgency();
  const b = $('#' + dongTabId(k)); if(b){ if(focus) b.focus(); try{ b.scrollIntoView({ inline:'nearest', block:'nearest' }); }catch(e){} }
}
/* 담당 거르기 값: all 전체 / me 내 담당 / none 담당 없음 / u:<기기번호> 그 직원 */
function asgOk(a){ const v = AG.asg; return v === 'all' || (v === 'me' ? a.asg === S.uid : v === 'none' ? !a.asg : v.startsWith('u:') ? a.asg === v.slice(2) : true); }
function renderAgency(){
  const L = LISTS.agency; L.pend.clear(); L.dirty = false; hidePending('agency');
  const cfg = cfgLabels(), today = ymd();
  const all = Object.entries(S.agencies).map(([id, a]) => ({ id, ...a }));
  // 담당 거르기 처음 값: 담당이 있는 직원이면 내 담당, 없으면 전체 (직접 고르면 기기마다 기억)
  if(AG.asg == null || (AG.asg.startsWith('u:') && !S.roster[AG.asg.slice(2)])) AG.asg = AG.asg == null && all.some(a => a.asg === S.uid) ? 'me' : 'all';
  const byAsg = all.filter(asgOk);                                   // 담당 거르기 적용
  const scope = AG.mob === 'all' ? byAsg : byAsg.filter(a => mobStat(a) === AG.mob);
  const counts = { all:scope.length };
  AG_ST.forEach(o => counts[o.k] = 0);
  scope.forEach(a => { counts[a.st || 'none'] = (counts[a.st || 'none'] || 0) + 1; });
  const labels = {}; AG_ST.forEach(o => labels[o.k] = agLabel(o.k, cfg));
  paintChips($('#agChips'), AG, counts, labels);
  // 오늘 할 곳 (두 방식 모두 단추 하나: 누르면 그 곳만 거르기)
  const due = scope.filter(a => agDue(a, today));
  if(!due.length) AG.due = false;
  $('#agToday').innerHTML = !due.length ? '' : `<button type="button" class="btn todaybtn" data-act="todayToggle" aria-pressed="${AG.due}">${ico('date', 18)}<span>${isSR() ? '오늘 할 곳 ' : '오늘 '}${due.length}곳</span>${isSR() ? '' : '<span class="sr"> (오늘 할 곳)</span>'}</button>`;
  paintAsgSelects(all, byAsg);
  const ab = $('#asgBtn'); if(ab) ab.hidden = !isMaster();
  $('#phBtns').classList.toggle('mst', isMaster());
  // 동 탭 순서: 전체 자료의 곳 수 많은 순 (동 미상은 맨 뒤)
  const dc = {}; all.forEach(a => { const k = dongOf(a); dc[k] = (dc[k] || 0) + 1; });
  const order = Object.keys(dc).sort((x, y) => (x === '동 미상') - (y === '동 미상') || dc[y] - dc[x] || x.localeCompare(y, 'ko'));
  // 상태 필터·검색을 적용한 뒤의 동별 곳 수
  let base = AG.due ? due : scope;
  if(AG.st !== 'all') base = base.filter(a => (a.st || 'none') === AG.st);
  const toks = AG.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(toks.length) base = base.filter(a => agMatch(a, toks));
  const fc = {}; base.forEach(a => { const k = dongOf(a); fc[k] = (fc[k] || 0) + 1; });
  const cur = paintDongTabs(order, fc, base.length);
  AG.dong = cur;
  const arr = cur === 'all' ? base.slice() : base.filter(a => dongOf(a) === cur);
  const byName = (x, y) => String(x.name || '').localeCompare(String(y.name || ''), 'ko');
  if(AG.sort === 'near'){ arr.forEach(a => { a._d = distOf(a); }); arr.sort((x, y) => (x._d == null ? 1e12 : x._d) - (y._d == null ? 1e12 : y._d) || byName(x, y)); }
  else if(AG.sort === 'recent') arr.sort((x, y) => actAt(y) - actAt(x) || byName(x, y));
  else if(AG.sort === 're') arr.sort((x, y) => (x.re ? 0 : 1) - (y.re ? 0 : 1) || String(x.re || '').localeCompare(String(y.re || '')) || byName(x, y));
  else arr.sort(byName);
  AG.arr = arr; AG.allN = all.length;
  $('#h-agency').textContent = isSR() ? '부동산 ' + arr.length + '곳' : '부동산';
  paintStatusSelect($('#agStSel'), [{ k:'all', n:'전체' }, ...AG_ST.map(o => ({ k:o.k, n:labels[o.k] }))], counts, AG.st);
  paintBulkBtn();
  paintAgList();
}
/* 담당·추가 연락처 거르기 select (보기 좋은 화면은 글자 앞에 "담당:" 같은 이름을 붙이고, 화면낭독기는 라벨이 따로 읽힘) */
function paintAsgSelects(all, byAsg){
  const sr = isSR(), mine = all.filter(a => a.asg === S.uid).length, cn = n => sr ? ' ' + n + '곳' : '';
  const cnt = {}; all.forEach(a => { if(a.asg) cnt[a.asg] = (cnt[a.asg] || 0) + 1; });
  const items = [['all', '전체' + cn(all.length)], ['me', '내 담당' + cn(mine)], ['none', '담당 없음' + cn(all.length - all.filter(a => a.asg).length)],
    ...Object.entries(S.roster).filter(([u, r]) => r && r.n && u !== S.uid).map(([u, r]) => ['u:' + u, r.n + cn(cnt[u] || 0)])];
  const a = $('#agAsg'), html = optHtml(items, AG.asg);
  if(a.dataset.sig !== html){ a.innerHTML = html; a.dataset.sig = html; } a.value = AG.asg;
  const mc = { all:byAsg.length }; MOB_ST.forEach(o => mc[o.k] = 0); byAsg.forEach(x => { mc[mobStat(x)]++; });
  const mhtml = optHtml([['all', '전체' + cn(mc.all)], ...MOB_ST.map(o => [o.k, o.n + cn(mc[o.k])])], AG.mob), m = $('#agMob');
  if(m.dataset.sig !== mhtml){ m.innerHTML = mhtml; m.dataset.sig = mhtml; } m.value = AG.mob;
}
/* 화면낭독기 방식의 상태 거르기: 칩 대신 select 하나 ("상태: 전체") */
function paintStatusSelect(sel, items, counts, cur){
  if(!sel) return;
  const sig = items.map(o => o.k + o.n).join('|');
  if(sel.dataset.sig !== sig){ sel.innerHTML = items.map(o => `<option value="${esc(o.k)}"></option>`).join(''); sel.dataset.sig = sig; }
  $$('option', sel).forEach((op, i) => { op.textContent = items[i].n + ' ' + (counts[items[i].k] || 0) + (items[i].k === 'all' ? '곳' : ''); });
  sel.value = cur;
}
/* 방식에 따라 부동산·매물 위쪽 조작 칸 배치: 화면낭독기는 읽는 순서(검색 → 동 탭 → 상태·정렬 → 오늘 연락할 곳 → 목록)대로 */
function layoutLists(){
  const sort = $('#agSortF'); if(!sort) return;
  const sr = isSR();
  const lsF = $('#lsSort').closest('.field'), row = $('#agAsgRow');
  if(sr){ $('#agFilters').append(sort, $('#agAsgF'), $('#agMobF')); $('#agFilters').after(row); $('#lsFilters').appendChild(lsF); }
  else { $('#agControls').appendChild(sort); $('#agAsgRow').append($('#agAsgF'), $('#agMobF'), $('#agToday')); $('#agChips').after(row); $('#tp-listing .controls').appendChild(lsF); }
  if(sr) row.append($('#agToday'));
  const bulk = $('#bulkBtn');
  if(sr) row.after(bulk); else $('#phBtns').prepend(bulk);
  $('#agSortF label').classList.toggle('sr', !sr); $('#agAsgF label').classList.toggle('sr', !sr); $('#agMobF label').classList.toggle('sr', !sr);
  $('#agFilters').hidden = !sr; $('#agChips').hidden = sr;
  $('#lsFilters').hidden = !sr; $('#lsChips').hidden = sr;
}
function paintAgList(focusIdx){
  const arr = AG.arr, n = Math.min(arr.length, AG.limit), rem = arr.length - n;
  let html;
  if(!AG.allN) html = '<p class="empty">아직 등록된 부동산이 없습니다. 위의 <b>부동산 추가</b>를 누르거나, 설정에서 CSV 파일이나 기본 목록을 불러오세요.</p>';
  else if(!arr.length) html = '<p class="empty">조건에 맞는 부동산이 없습니다.</p>';
  else html = `<ul class="items">${arr.slice(0, n).map(a => agItem(a.id, a)).join('')}</ul>` + (rem > 0 ? `<div class="row"><button type="button" class="btn more" data-act="agMore">${Math.min(AG_PAGE, rem)}곳 더 보기 (남은 ${rem}곳)</button></div>` : '');
  $('#agList').innerHTML = html;
  if(focusIdx != null){ const b = $$('#agList .item-main')[focusIdx]; if(b) b.focus(); }
}
function agMore(){ const old = Math.min(AG.arr.length, AG.limit); AG.limit += AG_PAGE; paintAgList(old); }

/* ----- 보이는 곳 모두 상태 바꾸기 (마스터만) -----
   대상 = 지금 검색·동 탭·상태·담당·추가 연락처 거르기에 걸린 곳 전부(아직 "더 보기"로 안 펼친 곳 포함).
   기록 한 줄(ref b:<번호>)의 prev 에 곳별 이전 상태(s)·보낸 날짜(m)를 담아 한 번에 되돌림. 곳에는 묶음 번호 stB */
function paintBulkBtn(){
  const b = $('#bulkBtn'); if(!b) return;
  b.hidden = !isMaster(); b.disabled = !AG.arr.length;
  const say = '보이는 곳 ' + AG.arr.length + '곳 상태 바꾸기';
  const html = isSR() ? say : ico('memo', 20) + '<span>상태 바꾸기</span>';
  if(b.dataset.sig !== html){ b.innerHTML = html; b.dataset.sig = html; }
  b.setAttribute('aria-label', isSR() ? say : '상태 바꾸기: 보이는 곳 ' + AG.arr.length + '곳');
}
function filterSummary(){
  const out = [], cfg = cfgLabels(), sel = id => { const o = $(id).selectedOptions[0]; return o ? o.textContent.replace(/ \d+곳$/, '') : ''; };
  if(AG.q.trim()) out.push('검색 "' + AG.q.trim() + '"');
  if(AG.dong !== 'all') out.push('동 ' + AG.dong);
  if(AG.st !== 'all') out.push('상태 ' + agLabel(AG.st, cfg));
  if(AG.asg !== 'all') out.push('담당 ' + sel('#agAsg'));
  if(AG.mob !== 'all') out.push('추가 연락처 ' + sel('#agMob'));
  if(AG.due) out.push('오늘 할 곳');
  return out.join(' · ') || '거르기 없음(전체)';
}
let bulkBusy = false;
function openBulkStatus(){
  if(!isMaster() || bulkBusy) return;
  // 검색 칸에 방금 친 글이 아직 목록에 안 들어갔으면 먼저 반영
  if($('#agQ').value !== AG.q){ AG.q = $('#agQ').value; renderAgency(); }
  const ids = AG.arr.map(a => a.id); if(!ids.length) return;
  const cfg = cfgLabels();
  openModal(`<h2>보이는 곳 ${ids.length}곳 상태 바꾸기</h2><form class="stack"><p class="bulksum">${esc(filterSummary())}</p>
    <div class="field"><label for="bkSt">바꿀 상태</label><select id="bkSt" required><option value="">고르세요</option>${optHtml(AG_ST.map(o => [o.k, agLabel(o.k, cfg)]), null)}</select></div>
    <div class="field"><label for="bkMemo">메모 (선택, 각 곳에 남김)</label><input id="bkMemo" type="text" maxlength="300" autocomplete="off"></div>
    <p id="bkMsg" class="asgsum" role="status"></p>
    <div class="row end"><button type="button" class="btn" data-close>취소</button><button class="btn primary" type="submit">${ids.length}곳 바꾸기</button></div></form>`,
    { focus:'h2', fallback:'#bulkBtn', onSubmit(e, box){
      const st = box.querySelector('#bkSt').value; if(!st){ box.querySelector('#bkSt').focus(); return; }
      bulkStatusSave(ids, st, box.querySelector('#bkMemo').value.trim(), box);
    } });
}
async function bulkStatusSave(ids, st, memo, box){
  if(bulkBusy || !isMaster()) return;
  const key = DB.key('log'), prev = {}, fm = {}, today = ymd();
  const list = ids.filter(id => S.agencies[id]);
  list.forEach(id => {
    const a = S.agencies[id], old = a.st || 'none', f = {};
    if(old !== st){ f.st = st; f.stB = key; if(st === 'sms') f.smsAt = today; else if(st === 'none') f.smsAt = null; prev[id] = { s:old, m:a.smsAt || '' }; }
    fm[id] = f;
  });
  const todo = memo ? list : list.filter(id => prev[id]);
  const msg = box.querySelector('#bkMsg');
  if(!todo.length){ msg.textContent = '이미 모두 그 상태라 바꿀 곳이 없습니다.'; return; }
  bulkBusy = true;
  box.querySelector('[type=submit]').disabled = true;
  const done = await bulkAgencies(todo, id => fm[id], (d, n) => { msg.textContent = '저장하는 중입니다 ' + d + '/' + n + '곳'; },
    memo ? id => ({ ['agencyNotes/' + id + '/' + DB.key('agencyNotes/' + id)]:{ t:memo, by:S.uid, n:S.name, at:DB.ts() } }) : null);
  bulkBusy = false;
  const label = agLabel(st, cfgLabels()), saved = {};
  todo.slice(0, done).forEach(id => { if(prev[id]) saved[id] = prev[id]; });
  const changed = Object.keys(saved).length;
  const part = changed < list.length ? '보이는 ' + list.length + '곳 중 ' : '';     // 이미 그 상태였던 곳은 세지 않음
  const what = changed ? part + changed + '곳을 \'' + label + '\'' + ro(label) + ' 바꿈' : done + '곳에 메모 남김';
  if(done > 0){
    const e = { by:S.uid, n:S.name, at:DB.ts(), t:what, ref:changed ? 'b:' + key : 'p:', rn:'' };
    if(changed){ e.prev = saved; e.st = st; }
    await write({ ['log/' + key]:e }, false);
  }
  renderAgency();
  if(done === todo.length){
    if(box.isConnected) closeModal();
    toast(what.replace(/바꿈$/, '바꿨습니다').replace(/남김$/, '남겼습니다'));
  } else msg.textContent = done + '곳까지만 저장했습니다. 연결을 확인해 주세요. 저장된 곳은 기록에서 되돌릴 수 있습니다.';
}
/* 기록 한 줄로 아직 되돌릴 수 있는 곳: 그 묶음으로 바꾼 뒤 상태가 그대로인 곳 */
function bulkRemainIds(key){
  const e = S.log[key]; if(!e || !e.prev) return [];
  return Object.keys(e.prev).filter(id => { const a = S.agencies[id]; return a && a.stB === key && (a.st || 'none') === e.st; });
}
function bulkRemain(){
  const c = {}; Object.entries(S.log).forEach(([k, e]) => { if(String(e.ref || '') === 'b:' + k) c[k] = bulkRemainIds(k).length; });
  return c;
}
function bulkUndoAsk(key){
  const n = bulkRemainIds(key).length; if(!n || !isMaster()) return;
  confirmModal('바꾼 상태를 되돌릴까요?', `<p><b>${n}곳</b>을 바꾸기 전 상태로 되돌립니다. 그 뒤에 상태를 다시 바꾼 곳과 남긴 메모는 그대로 둡니다.</p>`, '되돌리기', () => bulkUndo(key), { danger:true });
}
async function bulkUndo(key){
  if(!isMaster() || bulkBusy) return;
  const prev = (S.log[key] || {}).prev || {}, ids = bulkRemainIds(key);
  if(!ids.length){ toast('되돌릴 곳이 없습니다'); return; }
  bulkBusy = true;
  const done = await bulkAgencies(ids, id => ({ st:prev[id].s, smsAt:prev[id].m || null, stB:null }));
  bulkBusy = false;
  if(done > 0) await write({ ['log/' + DB.key('log')]:{ by:S.uid, n:S.name, at:DB.ts(), t:'상태 바꾸기 되돌림: ' + done + '곳', ref:'b:' + key, rn:'' } }, false);
  toast(done + '곳의 상태를 되돌렸습니다');
  renderLog(); if(!listShown('agency')) LISTS.agency.dirty = true;
}

/* ================= 매물 ================= */
function lsBadges(l){
  const sm = listingSummary(l);
  const must = sm.must === 'y' ? '<span class="bd ok">필수 <span class="gl" aria-hidden="true">✔</span>' + sr('충족') + '</span>' : sm.must === 'n' ? '<span class="bd no">필수 <span class="gl" aria-hidden="true">✘</span>' + sr('아님') + '</span>' : '<span class="bd warn">용도 확인 필요</span>';
  return must + `<span class="bd">좋은 조건 ${sm.good}/${sm.goodMax}</span><span class="bd">접근성 ${sm.acc}/${sm.accMax}</span>`;
}
/* 화면낭독기: "주소, 월세 70만 원, 필수 조건 확인, 검토 중" 단추 하나 */
function lsItem_sr(id, l){
  const sm = listingSummary(l), cfg = cfgLabels();
  const parts = [`<span class="t1">${esc(lsTitle(l))}${l.unit ? ' ' + esc(l.unit) : ''}</span>`];
  if(l.rent != null) parts.push(`<span>월세 ${esc(won(l.rent))}</span>`);
  parts.push(`<span>필수 조건 ${sm.must === 'y' ? '확인' : sm.must === 'n' ? '아님' : '미확인'}</span>`);
  parts.push(`<span>${esc(lsStatusText(l, cfg))}</span>`);
  const rs = recentShort(l); if(rs) parts.push(`<span class="t3">${esc(rs)}</span>`);
  return `<li class="item"><button type="button" class="item-main" data-open="l:${esc(id)}">${parts.join(srComma)}</button></li>`;
}
/* 보기 좋은 화면: 월세·보증금·면적을 크게, 조건 충족은 배지 색으로 */
function lsItem_visual(id, l){
  const cfg = cfgLabels(), ag = l.agency && S.agencies[l.agency], k = l.st || 'review';
  const big = [];
  if(l.rent != null) big.push(`<span class="mn rent"><small>월세</small><b>${esc(won(l.rent))}</b></span>`);
  if(l.deposit != null) big.push(`<span class="mn"><small>보증금</small><b>${esc(won(l.deposit))}</b></span>`);
  if(l.area != null) big.push(`<span class="mn"><small>면적</small><b>${esc(l.area)}평</b></span>`);
  const rl = recentLine(l);
  return `<li class="item card"><button type="button" class="item-main" data-open="l:${esc(id)}"><span class="t1">${esc(lsTitle(l))}${l.unit ? ' ' + esc(l.unit) : ''}${l.floor ? ' <span class="muted">' + esc(l.floor) + '</span>' : ''}</span>${big.length ? srComma + `<span class="money">${big.join(srComma)}</span>` : ''}${srComma}<span class="t2"><span class="stb ls-${esc(k)}">${ico(LS_ICO[k] || 'memo', 16)}<span>${esc(lsStatusText(l, cfg))}</span></span></span>${ag ? srComma + `<span class="t3">소개: ${esc(agTitle(ag))}</span>` : ''}${srComma}<span class="badges">${lsBadges(l)}</span>${rl ? srComma + `<span class="t3">${esc(rl)}</span>` : ''}</button></li>`;
}
const lsItem = (id, l) => isSR() ? lsItem_sr(id, l) : lsItem_visual(id, l);
function renderListing(){
  const L = LISTS.listing; L.pend.clear(); L.dirty = false; hidePending('listing');
  const cfg = cfgLabels();
  const all = Object.entries(S.listings).map(([id, l]) => ({ id, ...l }));
  const counts = { all:all.length }; LS_ST.forEach(o => counts[o.k] = 0);
  all.forEach(l => { counts[l.st || 'review'] = (counts[l.st || 'review'] || 0) + 1; });
  const labels = {}; LS_ST.forEach(o => labels[o.k] = lsLabel(o.k, cfg));
  paintChips($('#lsChips'), LSF, counts, labels);
  paintStatusSelect($('#lsStSel'), [{ k:'all', n:'전체' }, ...LS_ST.map(o => ({ k:o.k, n:labels[o.k] }))], counts, LSF.st);
  let arr = LSF.st === 'all' ? all : all.filter(l => (l.st || 'review') === LSF.st);
  const num = v => v == null || v === '' ? Infinity : Number(v);
  const s = LSF.sort;
  if(s === 'rent') arr.sort((x, y) => num(x.rent) - num(y.rent) || num(x.deposit) - num(y.deposit));
  else if(s === 'deposit') arr.sort((x, y) => num(x.deposit) - num(y.deposit) || num(x.rent) - num(y.rent));
  else if(s === 'recent') arr.sort((x, y) => actAt(y) - actAt(x));
  else arr.sort((x, y) => (x.visit ? 0 : 1) - (y.visit ? 0 : 1) || String(x.visit || '').localeCompare(String(y.visit || '')));
  $('#lsList').innerHTML = !all.length ? '<p class="empty">아직 등록된 매물이 없습니다. 부동산에서 사무실을 소개받으면 위의 <b>매물 추가</b>로 적어 두세요.</p>'
    : !arr.length ? '<p class="empty">조건에 맞는 매물이 없습니다.</p>'
    : `<p class="count">${arr.length}건</p><ul class="items">${arr.map(l => lsItem(l.id, l)).join('')}</ul>`;
}

/* ================= 기록 ================= */
function paintLogWho(){
  const sel = $('#logWho'); if(!sel) return;
  const cur = sel.value;
  const ppl = Object.entries(S.roster).filter(([u, r]) => r && r.n);
  const html = '<option value="">모두</option>' + ppl.map(([u, r]) => `<option value="${esc(u)}">${esc(r.n)}</option>`).join('');
  if(sel.dataset.sig !== html){ sel.innerHTML = html; sel.dataset.sig = html; sel.value = ppl.some(([u]) => u === cur) ? cur : ''; LG.who = sel.value; }
}
function logItem(e){
  const [kind, id] = String(e.ref || '').split(':');
  const exists = id && (kind === 'a' ? S.agencies[id] : kind === 'l' ? S.listings[id] : null);
  const attr = kind === 'g' ? 'data-asg-undo-log' : kind === 'b' ? 'data-bulk-undo' : '';
  const left = kind === 'g' ? LOGREM[id] : kind === 'b' ? BULKREM[id] : 0;
  const undo = attr && isMaster() && !/되돌림/.test(e.t) && left > 0 ? `<button type="button" class="btn sm danger" ${attr}="${esc(id)}" aria-label="${esc(e.t)} 되돌리기 (아직 ${left}곳에 남아 있음)">되돌리기</button>` : '';
  // 화면낭독기: 한 줄에 한 항목 "박직원, 상호, 매물, 고침, 3분 전"
  const body = isSR()
    ? esc([e.n, e.rn || '', kind === 'l' ? '매물' : '', e.t, relTime(e.at, DB.now())].filter(Boolean).join(', '))
    : `${ico(kind === 'l' ? 'listing' : kind === 'a' ? 'agency' : kind === 'g' ? 'assignee' : kind === 'b' ? 'memo' : kind === 'p' ? 'sms' : 'settings', 18)}<span><b>${esc(e.n)}</b> · ${esc(e.rn || '')} ${kind === 'l' ? '<span class="tag">매물</span> ' : ''}${esc(e.t)}${srComma}<span class="t3 blk2">${esc(relTime(e.at, DB.now()))}, ${esc(fullTime(e.at))}</span></span>`;
  return `<li class="item${isSR() ? '' : ' card'}">${undo ? `<div class="item-main plain"><span class="t1 logt">${body}</span></div>${undo}` : exists ? `<button type="button" class="item-main" data-open="${esc(e.ref)}"><span class="t1 logt">${body}</span></button>` : `<div class="item-main plain"><span class="t1 logt">${body}</span></div>`}</li>`;
}
let LOGREM = {}, BULKREM = {};
function renderLog(){
  LOGREM = asgRemain(); BULKREM = bulkRemain();
  const L = LISTS.log; L.pend.clear(); L.dirty = false; hidePending('log');
  let arr = Object.entries(S.log).map(([id, e]) => ({ id, ...e })).sort((a, b) => (b.at || 0) - (a.at || 0));
  if(LG.day === 'today'){ const t0 = new Date(); t0.setHours(0, 0, 0, 0); arr = arr.filter(e => (e.at || 0) >= t0.getTime()); }
  if(LG.who) arr = arr.filter(e => e.by === LG.who);
  const total = arr.length; arr = arr.slice(0, LG.limit);
  if(!arr.length){ $('#logList').innerHTML = '<p class="empty">기록이 없습니다.</p>'; return; }
  const days = {}; const order = [];
  arr.forEach(e => { const k = e.at ? ymd(new Date(e.at)) : '?'; if(!days[k]){ days[k] = []; order.push(k); } days[k].push(e); });
  const today = ymd(), yest = ymd(new Date(Date.now() - 86400000));
  $('#logList').innerHTML = order.map(k => `<section class="grp" aria-labelledby="ld-${k}"><h3 id="ld-${k}">${k === today ? '오늘' : k === yest ? '어제' : esc(dateKo(k) || '날짜 없음')} <span class="cn">${days[k].length}건</span></h3><ul class="items">${days[k].map(logItem).join('')}</ul></section>`).join('')
    + (total > arr.length ? `<div class="row"><button class="btn" data-act="logMore">더 보기 (${total - arr.length}건 남음)</button></div>` : '');
}

/* 목록 화면이 다시 보일 때: 밀린 변경이 있으면 새로 그림 */
function showList(kind){
  const L = LISTS[kind];
  if(L.dirty || L.pend.size) L.render();
}

function bindLists(){
  buildChips($('#agChips'), AG_ST.map(o => ({ k:o.k, n:o.n })), AG.st, Object.assign(AG, { onChange:() => renderAgency() }), AG_ICO);
  buildChips($('#lsChips'), LS_ST.map(o => ({ k:o.k, n:o.n })), LSF.st, Object.assign(LSF, { onChange:() => renderListing() }), LS_ICO);
  $('#agStSel').addEventListener('change', e => { AG.st = e.target.value; AG.limit = AG_PAGE; renderAgency(); });
  $('#agAsg').addEventListener('change', e => { AG.asg = e.target.value; ls.set('agAsg', AG.asg); AG.limit = AG_PAGE; renderAgency(); });
  $('#agMob').addEventListener('change', e => { AG.mob = e.target.value; AG.limit = AG_PAGE; renderAgency(); });
  $('#lsStSel').addEventListener('change', e => { LSF.st = e.target.value; renderListing(); });
  layoutLists();
  const q = $('#agQ'); let t = null;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { AG.q = q.value; AG.limit = AG_PAGE; renderAgency(); }, 150); });
  const s1 = $('#agSort'); s1.value = AG.sort; if(s1.value !== AG.sort){ AG.sort = 'near'; s1.value = 'near'; }
  s1.addEventListener('change', () => { AG.sort = s1.value; AG.limit = AG_PAGE; ls.set('agSort2', AG.sort); renderAgency(); });
  const dg = $('#agDongs');
  dg.addEventListener('click', e => { const b = e.target.closest('[data-dong]'); if(b) selectDong(b.dataset.dong, true); });
  dg.addEventListener('keydown', e => {
    const tabs = $$('.dtab', dg), i = tabs.indexOf(document.activeElement); if(i < 0) return;
    let n = -1;
    if(e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tabs.length;
    else if(e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i + tabs.length - 1) % tabs.length;
    else if(e.key === 'Home') n = 0; else if(e.key === 'End') n = tabs.length - 1;
    if(n < 0) return;
    e.preventDefault(); tabs.forEach(x => { x.tabIndex = x.getAttribute('aria-selected') === 'true' ? 0 : -1; }); tabs[n].tabIndex = 0; tabs[n].focus();
    try{ tabs[n].scrollIntoView({ inline:'nearest', block:'nearest' }); }catch(e2){}
  });

  const s2 = $('#lsSort'); s2.value = LSF.sort; s2.addEventListener('change', () => { LSF.sort = s2.value; ls.set('lsSort', LSF.sort); renderListing(); });
  $('#logDay').addEventListener('change', e => { LG.day = e.target.value; LG.limit = 120; renderLog(); });
  $('#logWho').addEventListener('change', e => { LG.who = e.target.value; LG.limit = 120; renderLog(); });
}

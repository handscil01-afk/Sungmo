'use strict';
/* ===================== 목록 화면: 부동산 · 매물 · 기록 =====================
   다른 직원의 변경이 들어와도 지금 보는 목록은 바꾸지 않고 "새 변경 n건 – 반영하기" 버튼만 띄움
   (목록 순서가 갑자기 바뀌어서 초점·읽던 자리가 튀는 것을 막기 위해) */
const AG = { q:'', st:'all', sort:ls.get('agSort', 'dong') };
const LSF = { st:'all', sort:ls.get('lsSort', 'rent') };
const LG = { day:'all', who:'', limit:120 };
const LISTS = {
  agency:{ pend:new Set(), dirty:true, box:'#agPending', render:() => renderAgency() },
  listing:{ pend:new Set(), dirty:true, box:'#lsPending', render:() => renderListing() },
  log:{ pend:new Set(), dirty:true, box:'#logPending', render:() => renderLog() },
};
const detailOpen = () => !$('#detail').hidden;
const listShown = k => appShown && curTab === k && !detailOpen();
const recentLine = r => r && r.n ? '최근: ' + r.n + ' · ' + relTime(r.at, DB.now()) : '';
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
}
function paintLastEdit(){
  let best = null;
  Object.values(S.log).forEach(e => { if(!best || (e.at || 0) > (best.at || 0)) best = e; });
  const el = $('#lastEdit'); if(!el) return;
  el.textContent = best ? '최근 입력 ' + best.n + ' · ' + relTime(best.at, DB.now()) : '';
}

/* ----- 거르기 단추(칩) ----- */
function buildChips(box, items, cur, prefix){
  box.innerHTML = [{ k:'all', n:'전체' }, ...items].map(o => `<button type="button" class="chip" data-chip="${o.k}" aria-pressed="${o.k === cur}"><span class="cl">${esc(o.n)}</span> <span class="cn"></span></button>`).join('');
  box.onclick = e => { const b = e.target.closest('[data-chip]'); if(!b) return; prefix.st = b.dataset.chip; paintChips(box, prefix); prefix.onChange(); };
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
function agItem(id, a){
  const cfg = cfgLabels();
  const st = agStatusText(a, cfg), phones = a.phones || [];
  const tel = phones.length ? `<a class="tel" href="${esc(telHref(phones[0]))}" aria-label="${esc(agTitle(a))}에 전화"><span aria-hidden="true">📞</span><span>전화</span></a>` : '';
  const extra = [];
  if(a.ver === 'gone') extra.push('폐업·없음 표시됨'); else if(a.ver === 'ok') extra.push('실재 확인됨');
  if(a.re) extra.push('다시 연락 ' + dateKo(a.re));
  if(a.asgN) extra.push('담당 ' + a.asgN);
  const rl = recentLine(a);
  return `<li class="item${a.ver === 'gone' ? ' gone' : ''}"><button type="button" class="item-main" data-open="a:${esc(id)}"><span class="t1">${esc(a.name || '(이름 없음)')}</span>${srComma}<span class="t2"><span class="stb s-${esc(a.st || 'none')}">${esc(st)}</span>${srComma}<span class="dong">${esc(a.dong || '동 미상')}</span></span>${rl ? srComma + `<span class="t3">${esc(rl)}</span>` : ''}${extra.length ? srComma + `<span class="t4">${esc(extra.join(' · '))}</span>` : ''}</button>${tel}</li>`;
}
function agMatch(a, toks){
  const hay = [a.name, a.rep, a.addr, a.dong, a.regno, a.stx, (a.phones || []).join(' '), (a.phones || []).join(' ').replace(/\D/g, '')].join(' ').toLowerCase();
  return toks.every(t => hay.includes(t));
}
function renderAgency(){
  const L = LISTS.agency; L.pend.clear(); L.dirty = false; hidePending('agency');
  const cfg = cfgLabels(), today = ymd();
  const all = Object.entries(S.agencies).map(([id, a]) => ({ id, ...a }));
  const counts = { all:all.length };
  AG_ST.forEach(o => counts[o.k] = 0);
  all.forEach(a => { counts[a.st || 'none'] = (counts[a.st || 'none'] || 0) + 1; });
  const labels = {}; AG_ST.forEach(o => labels[o.k] = agLabel(o.k, cfg));
  paintChips($('#agChips'), AG, counts, labels);
  // 오늘 연락할 곳
  const due = all.filter(a => a.re && a.re <= today && a.st !== 'excl' && a.ver !== 'gone').sort((x, y) => x.re < y.re ? -1 : x.re > y.re ? 1 : 0);
  $('#agToday').innerHTML = due.length ? `<section class="todaybox" aria-labelledby="agTodayH"><h2 id="agTodayH">오늘 연락할 곳 <span class="cn">${due.length}곳</span></h2><ul class="items">${due.map(a => agItem(a.id, a)).join('')}</ul></section>` : '';
  let arr = all;
  if(AG.st !== 'all') arr = arr.filter(a => (a.st || 'none') === AG.st);
  const toks = AG.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(toks.length) arr = arr.filter(a => agMatch(a, toks));
  const byName = (x, y) => String(x.name || '').localeCompare(String(y.name || ''), 'ko');
  let html;
  if(!all.length){
    html = '<p class="empty">아직 등록된 부동산이 없습니다. 위의 <b>부동산 추가</b>를 누르거나, 설정에서 CSV 파일이나 기본 목록을 불러오세요.</p>';
  } else if(!arr.length){
    html = '<p class="empty">조건에 맞는 부동산이 없습니다.</p>';
  } else if(AG.sort === 'dong'){
    const g = {}; arr.forEach(a => { (g[a.dong || '동 미상'] = g[a.dong || '동 미상'] || []).push(a); });
    const order = k => { const i = DONGS.indexOf(k); return i < 0 ? (k === '동 미상' ? 999 : 100) : i; };
    html = `<p class="count">${arr.length}곳</p>` + Object.keys(g).sort((x, y) => order(x) - order(y) || x.localeCompare(y, 'ko')).map(k =>
      `<section class="grp" aria-labelledby="g-${hash36(k)}"><h3 id="g-${hash36(k)}">${esc(k)} <span class="cn">${g[k].length}곳</span></h3><ul class="items">${g[k].sort(byName).map(a => agItem(a.id, a)).join('')}</ul></section>`).join('');
  } else {
    if(AG.sort === 'name') arr.sort(byName);
    else if(AG.sort === 'recent') arr.sort((x, y) => (y.at || 0) - (x.at || 0));
    else arr.sort((x, y) => (x.re ? 0 : 1) - (y.re ? 0 : 1) || String(x.re || '').localeCompare(String(y.re || '')) || byName(x, y));
    html = `<p class="count">${arr.length}곳</p><ul class="items">${arr.map(a => agItem(a.id, a)).join('')}</ul>`;
  }
  $('#agList').innerHTML = html;
}

/* ================= 매물 ================= */
function lsBadges(l){
  const sm = listingSummary(l);
  const must = sm.must === 'y' ? '<span class="bd ok">필수 <span aria-hidden="true">✔</span>' + sr('충족') + '</span>' : sm.must === 'n' ? '<span class="bd no">필수 <span aria-hidden="true">✘</span>' + sr('아님') + '</span>' : '<span class="bd warn">용도 확인 필요</span>';
  return must + `<span class="bd">좋은 조건 ${sm.good}/${sm.goodMax}</span><span class="bd">접근성 ${sm.acc}/${sm.accMax}</span>`;
}
function lsItem(id, l){
  const cfg = cfgLabels(), ag = l.agency && S.agencies[l.agency];
  const money = [];
  if(l.rent != null) money.push('월세 ' + won(l.rent));
  if(l.deposit != null) money.push('보증금 ' + won(l.deposit));
  if(l.area != null) money.push(l.area + '평(' + toM2(l.area) + '㎡)');
  if(l.floor) money.push(l.floor);
  const rl = recentLine(l);
  return `<li class="item"><button type="button" class="item-main" data-open="l:${esc(id)}"><span class="t1">${esc(lsTitle(l))}${l.unit ? ' ' + esc(l.unit) : ''}</span>${srComma}<span class="t2"><span class="stb ls-${esc(l.st || 'review')}">${esc(lsStatusText(l, cfg))}</span></span>${money.length ? srComma + `<span class="t3">${esc(money.join(', '))}</span>` : ''}${ag ? srComma + `<span class="t3">소개: ${esc(agTitle(ag))}</span>` : ''}${srComma}<span class="badges">${lsBadges(l)}</span>${rl ? srComma + `<span class="t3">${esc(rl)}</span>` : ''}</button></li>`;
}
function renderListing(){
  const L = LISTS.listing; L.pend.clear(); L.dirty = false; hidePending('listing');
  const cfg = cfgLabels();
  const all = Object.entries(S.listings).map(([id, l]) => ({ id, ...l }));
  const counts = { all:all.length }; LS_ST.forEach(o => counts[o.k] = 0);
  all.forEach(l => { counts[l.st || 'review'] = (counts[l.st || 'review'] || 0) + 1; });
  const labels = {}; LS_ST.forEach(o => labels[o.k] = lsLabel(o.k, cfg));
  paintChips($('#lsChips'), LSF, counts, labels);
  let arr = LSF.st === 'all' ? all : all.filter(l => (l.st || 'review') === LSF.st);
  const num = v => v == null || v === '' ? Infinity : Number(v);
  const s = LSF.sort;
  if(s === 'rent') arr.sort((x, y) => num(x.rent) - num(y.rent) || num(x.deposit) - num(y.deposit));
  else if(s === 'deposit') arr.sort((x, y) => num(x.deposit) - num(y.deposit) || num(x.rent) - num(y.rent));
  else if(s === 'recent') arr.sort((x, y) => (y.at || 0) - (x.at || 0));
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
  const exists = id && (kind === 'a' ? S.agencies[id] : S.listings[id]);
  const body = `<b>${esc(e.n)}</b> · ${esc(e.rn || '')} ${kind === 'l' ? '<span class="tag">매물</span> ' : ''}${esc(e.t)}${srComma}<span class="t3">${esc(relTime(e.at, DB.now()))}, ${esc(fullTime(e.at))}</span>`;
  return `<li class="item">${exists ? `<button type="button" class="item-main" data-open="${esc(e.ref)}"><span class="t1 logt">${body}</span></button>` : `<div class="item-main plain"><span class="t1 logt">${body}</span></div>`}</li>`;
}
function renderLog(){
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
  buildChips($('#agChips'), AG_ST.map(o => ({ k:o.k, n:o.n })), AG.st, Object.assign(AG, { onChange:() => renderAgency() }));
  buildChips($('#lsChips'), LS_ST.map(o => ({ k:o.k, n:o.n })), LSF.st, Object.assign(LSF, { onChange:() => renderListing() }));
  const q = $('#agQ'); let t = null;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { AG.q = q.value; renderAgency(); }, 150); });
  const s1 = $('#agSort'); s1.value = AG.sort; s1.addEventListener('change', () => { AG.sort = s1.value; ls.set('agSort', AG.sort); renderAgency(); });
  const s2 = $('#lsSort'); s2.value = LSF.sort; s2.addEventListener('change', () => { LSF.sort = s2.value; ls.set('lsSort', LSF.sort); renderListing(); });
  $('#logDay').addEventListener('change', e => { LG.day = e.target.value; LG.limit = 120; renderLog(); });
  $('#logWho').addEventListener('change', e => { LG.who = e.target.value; LG.limit = 120; renderLog(); });
}

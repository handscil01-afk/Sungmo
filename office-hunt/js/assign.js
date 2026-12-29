'use strict';
/* ===================== 담당 배분 (마스터 기기에서만 보임) =====================
   부동산 화면의 "배분하기" → 창(탭 5개: 대상 / 사람 / 방식 / 미리 보기 / 기록).
   저장: 곳마다 담당(asg·asgN, 기존 칸 그대로) + 연락 예정일(re, 기존 "다시 연락할 날짜" 칸)을 채움.
         배분 묶음 번호(asgB = 기록 한 줄의 번호)와 배분이 채운 날짜(asgRe)를 함께 남겨 두어 묶음째 되돌릴 수 있음.
   "최근(act)"은 만들지 않음(실제 행동이 아니므로). 기록 탭에는 한 줄만("○○이 312곳을 4명에게 배분"). */
const ASG = { tab:'target', dongs:new Set(), st:'none', who:'free', phone:'all', mob:'all', sort:'near', people:new Set(),
  mode:'even', perDay:10, start:'', skipWE:true, max:'', over:false, busy:false };
const ASG_TABS = [{ k:'target', n:'대상' }, { k:'people', n:'사람' }, { k:'mode', n:'방식' }, { k:'prev', n:'미리 보기' }, { k:'hist', n:'기록' }];
const ASG_NEXT = { target:'people', people:'mode', mode:'prev' };
const ASG_MODES = [
  { k:'even', n:'골고루 나누기', d:'가까운 순으로 돌아가며 나눔 (사람마다 거리 분포가 비슷)' },
  { k:'dong', n:'동별로 묶어서 나누기', d:'같은 동은 한 사람이 맡도록 이어서 나눔' },
  { k:'one', n:'한 사람에게 모두', d:'사람 탭에서 고른 첫 번째 사람에게 모두' },
];

const asgDongList = () => {
  const c = {}; Object.values(S.agencies).forEach(a => { const k = dongOf(a); c[k] = (c[k] || 0) + 1; });
  return Object.keys(c).sort((x, y) => (x === '동 미상') - (y === '동 미상') || c[y] - c[x] || x.localeCompare(y, 'ko')).map(k => ({ k, n:c[k] }));
};
const asgPeople = () => Object.entries(S.roster).filter(([, r]) => r && r.n).map(([uid, r]) => ({ uid, n:r.n })).sort((x, y) => x.n.localeCompare(y.n, 'ko'));

/* 연락 예정일: 시작 날짜부터 하루 perDay 곳씩, 주말 건너뛰기 */
function workdayAdd(startStr, k, skip){
  let d = new Date((startStr || ymd()) + 'T00:00:00'); if(isNaN(d.getTime())) d = new Date();
  const wk = x => x.getDay() === 0 || x.getDay() === 6;
  if(skip) while(wk(d)) d.setDate(d.getDate() + 1);
  while(k > 0){ d.setDate(d.getDate() + 1); if(!skip || !wk(d)) k--; }
  return ymd(d);
}
/* 대상 곳 목록 (조건에 맞는 것, 정렬됨) */
function asgTargets(){
  const o = ASG, byName = (x, y) => String(x.name || '').localeCompare(String(y.name || ''), 'ko');
  let arr = Object.entries(S.agencies).map(([id, a]) => ({ id, ...a })).filter(a => {
    if(a.ver === 'gone') return false;
    if(!o.dongs.has(dongOf(a))) return false;
    if(o.st !== 'all' && (a.st || 'none') !== o.st) return false;
    if(o.who === 'free' && a.asg) return false;
    if(o.phone !== 'all' && phoneCls(a) !== o.phone) return false;
    if(o.mob !== 'all' && mobStat(a) !== o.mob) return false;
    return true;
  });
  arr.forEach(a => { a._d = distOf(a); });
  const dd = a => a._d == null ? 1e12 : a._d;
  if(o.sort === 'name') arr.sort(byName);
  else if(o.sort === 'dong'){
    const mn = {}; arr.forEach(a => { const k = dongOf(a); mn[k] = Math.min(mn[k] == null ? 1e13 : mn[k], dd(a)); });
    arr.sort((x, y) => mn[dongOf(x)] - mn[dongOf(y)] || dongOf(x).localeCompare(dongOf(y), 'ko') || dd(x) - dd(y) || byName(x, y));
  } else arr.sort((x, y) => dd(x) - dd(y) || byName(x, y));
  return arr;
}
/* 배분 계획: [{ uid, n, items:[id…], dates:[…] }] */
function asgPlan(){
  const o = ASG, ppl = asgPeople().filter(p => o.people.has(p.uid));
  let arr = asgTargets(); const total0 = arr.length;
  const mx = parseInt(o.max, 10); if(mx > 0) arr = arr.slice(0, mx);
  const per = Math.max(1, parseInt(o.perDay, 10) || 10);
  const out = (o.mode === 'one' ? ppl.slice(0, 1) : ppl).map(p => ({ uid:p.uid, n:p.n, items:[], dates:[] }));
  if(out.length){
    if(o.mode === 'one') out[0].items = arr.map(a => a.id);
    else if(o.mode === 'dong'){
      // 동 묶음이 이어지도록: 동 순서(가까운 동 먼저) → 같은 동 안은 가까운 순. 그 줄을 사람 수만큼 이어서 자름
      const mn = {}; arr.forEach(a => { const k = dongOf(a); mn[k] = Math.min(mn[k] == null ? 1e13 : mn[k], a._d == null ? 1e12 : a._d); });
      const s = arr.slice().sort((x, y) => mn[dongOf(x)] - mn[dongOf(y)] || dongOf(x).localeCompare(dongOf(y), 'ko') || (x._d == null ? 1e12 : x._d) - (y._d == null ? 1e12 : y._d));
      const P = out.length, base = Math.floor(s.length / P), extra = s.length % P; let pos = 0;
      out.forEach((p, i) => { const n = base + (i < extra ? 1 : 0); p.items = s.slice(pos, pos + n).map(a => a.id); pos += n; });
    } else arr.forEach((a, i) => out[i % out.length].items.push(a.id));
    out.forEach(p => { p.dates = p.items.map((id, j) => workdayAdd(o.start, Math.floor(j / per), o.skipWE)); });
  }
  return { people:out, total:out.reduce((s, p) => s + p.items.length, 0), matched:total0 };
}
const asgRange = p => !p.items.length ? '' : (p.dates[0] === p.dates[p.dates.length - 1] ? dateKo(p.dates[0]) : dateKo(p.dates[0]) + '~' + dateKo(p.dates[p.dates.length - 1]));

/* ---------- 창 ---------- */
const optHtml = (items, cur) => items.map(([k, n]) => `<option value="${esc(k)}"${k === cur ? ' selected' : ''}>${esc(n)}</option>`).join('');
function asgTargetHtml(){
  const dl = asgDongList();
  return `<fieldset class="fs tight"><legend>동 <span class="muted small">(여러 개 고르기)</span></legend>
      <div class="dongchk">${dl.map(d => `<label class="chk"><input type="checkbox" data-asg-dong="${esc(d.k)}"${ASG.dongs.has(d.k) ? ' checked' : ''}><span>${esc(d.k)} <small class="muted">${d.n}</small></span></label>`).join('')}</div>
      <div class="row"><button type="button" class="btn sm" data-asg-dongs="all">전체 고르기</button><button type="button" class="btn sm" data-asg-dongs="none">모두 빼기</button></div></fieldset>
    <div class="fgrid g2">
      <div class="field"><label for="asgSt">상태</label><select id="asgSt" data-asg="st">${optHtml([['all', '모두'], ...AG_ST.map(o => [o.k, agLabel(o.k, cfgLabels())])], ASG.st)}</select></div>
      <div class="field"><label for="asgWho">담당</label><select id="asgWho" data-asg="who">${optHtml([['free', '담당 없는 곳만'], ['all', '모두']], ASG.who)}</select></div>
      <div class="field"><label for="asgPh">전화 종류</label><select id="asgPh" data-asg="phone">${optHtml([['all', '모두'], ...PHONE_CLS.map(o => [o.k, o.n])], ASG.phone)}</select></div>
      <div class="field"><label for="asgMob">휴대폰 번호 찾기</label><select id="asgMob" data-asg="mob">${optHtml([['all', '모두'], ...MOB_ST.map(o => [o.k, o.n])], ASG.mob)}</select></div>
      <div class="field"><label for="asgSort">정렬</label><select id="asgSort" data-asg="sort">${optHtml([['near', '센터에서 가까운 순'], ['dong', '동별로'], ['name', '상호 가나다순']], ASG.sort)}</select></div>
    </div>`;
}
function asgPeopleHtml(){
  const ppl = asgPeople(), mine = {}; Object.values(S.agencies).forEach(a => { if(a.asg) mine[a.asg] = (mine[a.asg] || 0) + 1; });
  if(!ppl.length) return '<p class="muted">아직 직원이 없습니다.</p>';
  return `<fieldset class="fs tight"><legend>배분받을 사람 <span class="muted small">(직원 목록)</span></legend>
    <div class="peoplechk">${ppl.map(p => `<label class="chk"><input type="checkbox" data-asg-person="${esc(p.uid)}"${ASG.people.has(p.uid) ? ' checked' : ''}><span>${esc(p.n)}${p.uid === S.uid ? ' (나)' : ''} <small class="muted">지금 ${mine[p.uid] || 0}곳</small></span></label>`).join('')}</div>
    <div class="row"><button type="button" class="btn sm" data-asg-pp="all">모두 고르기</button><button type="button" class="btn sm" data-asg-pp="none">모두 빼기</button></div></fieldset>`;
}
function asgModeHtml(){
  return `<div class="radios col">${ASG_MODES.map(m => `<label class="rad blockrad"><input type="radio" name="asgMode" value="${m.k}"${ASG.mode === m.k ? ' checked' : ''}><span><b>${m.n}</b><small class="muted">${m.d}</small></span></label>`).join('')}</div>
    <div class="fgrid g3 asg3">
      <div class="field"><label for="asgPer">하루 몇 곳</label><input id="asgPer" data-asg="perDay" type="number" min="1" max="100" inputmode="numeric" value="${esc(ASG.perDay)}"></div>
      <div class="field"><label for="asgStart">시작 날짜</label><input id="asgStart" data-asg="start" type="date" value="${esc(ASG.start)}"></div>
      <div class="field"><label for="asgMax">최대 몇 곳</label><input id="asgMax" data-asg="max" type="number" min="1" inputmode="numeric" placeholder="전체" value="${esc(ASG.max)}"></div>
    </div>
    <label class="chk"><input type="checkbox" data-asg="skipWE"${ASG.skipWE ? ' checked' : ''}><span>주말(토·일) 건너뛰기</span></label>
    <label class="chk"><input type="checkbox" data-asg="over"${ASG.over ? ' checked' : ''}><span>이미 연락 예정일이 있는 곳도 새 날짜로 바꾸기 <small class="muted">(끄면 날짜는 그대로 두고 담당만)</small></span></label>`;
}
/* 되돌릴 수 있는 배분 묶음: 기록 중 ref 가 g: 인 것 가운데 아직 그 묶음 번호가 남은 곳이 있는 것 */
function asgRemain(){ const c = {}; Object.values(S.agencies).forEach(a => { if(a.asgB) c[a.asgB] = (c[a.asgB] || 0) + 1; }); return c; }
function asgHistHtml(){
  const rem = asgRemain();
  const rows = Object.entries(S.log).filter(([k, e]) => String(e.ref || '').startsWith('g:') && !/되돌림/.test(e.t)).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 12);
  if(!rows.length) return '<p class="muted">아직 배분한 기록이 없습니다.</p>';
  return `<ul class="items asghist">${rows.map(([k, e]) => `<li class="item row-item"><div class="item-main plain"><span class="t1">${esc(e.n)}: ${esc(e.t)}</span>${srComma}<span class="t3">${esc(fullTime(e.at))}${srComma}${rem[k] ? '아직 ' + rem[k] + '곳에 남아 있음' : '되돌렸거나 남은 곳 없음'}</span></div>${rem[k] ? `<button type="button" class="btn sm danger" data-asg-undo="${esc(k)}" aria-label="${esc(e.t)} 되돌리기">되돌리기</button>` : ''}</li>`).join('')}</ul>`;
}
function asgPreviewHtml(){
  const pl = asgPlan();
  if(!pl.matched) return '<p class="msg">조건에 맞는 곳이 없습니다. 대상 탭에서 조건을 바꿔 보세요.</p>';
  if(!pl.people.length) return '<p class="msg">배분받을 사람을 고르지 않았습니다. 사람 탭에서 골라 주세요.</p>';
  const per = Math.max(1, parseInt(ASG.perDay, 10) || 10);
  return `<p class="asgsum"><b>${pl.total}곳</b>을 <b>${pl.people.length}명</b>에게 배분합니다. 하루 ${per}곳씩${ASG.skipWE ? ', 주말 건너뜀' : ''}.</p>
    <ul class="items asgprev">${pl.people.map(p => `<li class="item"><div class="item-main plain"><span class="t1">${esc(p.n)} ${p.items.length}곳</span>${srComma}<span class="t3">${esc(asgRange(p))}</span></div></li>`).join('')}</ul>
    ${pl.total < pl.matched ? `<p class="muted small">조건에 맞는 ${pl.matched}곳 중 앞의 ${pl.total}곳만 배분합니다.</p>` : ''}
    <p class="muted small">이미 담당이 있던 곳은 새 담당으로 바뀝니다. 저장한 뒤에도 기록 탭에서 묶음째 되돌릴 수 있습니다.</p>`;
}
function asgTabsHtml(){
  return `<div id="asgTabs" class="subtabs" role="tablist" aria-label="배분 단계">${ASG_TABS.map(t => `<button type="button" id="atab-${t.k}" class="stab" role="tab" aria-selected="false" aria-controls="ap-${t.k}" tabindex="-1" data-atab="${t.k}">${t.n}</button>`).join('')}</div>`;
}
function openAssign(){
  if(!isMaster()) return;
  if(!S.loaded.firstDone){ toast('자료를 불러오는 중입니다'); return; }
  ASG.dongs = new Set(asgDongList().map(d => d.k));
  ASG.people = new Set(asgPeople().map(p => p.uid));
  ASG.start = ymd(); ASG.tab = 'target'; ASG.busy = false;
  const box = openModal(`<h2>담당 배분하기</h2>
    <p id="asgCount" class="asgcount" role="status"></p>
    ${asgTabsHtml()}
    <div id="ap-target" class="apanel" role="tabpanel" aria-labelledby="atab-target">${asgTargetHtml()}</div>
    <div id="ap-people" class="apanel" role="tabpanel" aria-labelledby="atab-people" hidden>${asgPeopleHtml()}</div>
    <div id="ap-mode" class="apanel" role="tabpanel" aria-labelledby="atab-mode" hidden>${asgModeHtml()}</div>
    <div id="ap-prev" class="apanel" role="tabpanel" aria-labelledby="atab-prev" hidden></div>
    <div id="ap-hist" class="apanel" role="tabpanel" aria-labelledby="atab-hist" hidden></div>
    <div class="row end asgfoot"><button type="button" class="btn" data-close>닫기</button><button type="button" class="btn primary" id="asgNext" data-asg-next>다음</button></div>`,
    { focus:'#atab-target', fallback:'#asgBtn',
      onClick(e, b){
        const t = e.target.closest('[data-atab]'); if(t){ asgSelectTab(t.dataset.atab, true); return; }
        const dg = e.target.closest('[data-asg-dongs]'); if(dg){ ASG.dongs = dg.dataset.asgDongs === 'all' ? new Set(asgDongList().map(d => d.k)) : new Set(); $$('[data-asg-dong]', b).forEach(i => { i.checked = ASG.dongs.has(i.dataset.asgDong); }); asgSync(); return; }
        const pp = e.target.closest('[data-asg-pp]'); if(pp){ ASG.people = pp.dataset.asgPp === 'all' ? new Set(asgPeople().map(p => p.uid)) : new Set(); $$('[data-asg-person]', b).forEach(i => { i.checked = ASG.people.has(i.dataset.asgPerson); }); asgSync(); return; }
        const un = e.target.closest('[data-asg-undo]'); if(un){ asgUndoAsk(un.dataset.asgUndo); return; }
        if(e.target.closest('[data-asg-next]')){ const nx = ASG_NEXT[ASG.tab]; if(nx) asgSelectTab(nx, true); else if(ASG.tab === 'prev') asgSave(); else closeModal(); }
      } });
  box.classList.add('asgmodal');
  box.addEventListener('input', asgOnInput); box.addEventListener('change', asgOnInput);
  asgSelectTab('target', false); asgSync();
}
function asgOnInput(e){
  const t = e.target;
  if(t.dataset.asgDong != null){ t.checked ? ASG.dongs.add(t.dataset.asgDong) : ASG.dongs.delete(t.dataset.asgDong); }
  else if(t.dataset.asgPerson != null){ t.checked ? ASG.people.add(t.dataset.asgPerson) : ASG.people.delete(t.dataset.asgPerson); }
  else if(t.name === 'asgMode'){ ASG.mode = t.value; }
  else if(t.dataset.asg){ const k = t.dataset.asg; ASG[k] = t.type === 'checkbox' ? t.checked : t.value; }
  else return;
  asgSync();
}
function asgSync(){
  const c = $('#asgCount'); if(!c) return;
  const n = asgTargets().length; c.textContent = '조건에 맞는 곳 ' + n + '곳';
  if(ASG.tab === 'prev') $('#ap-prev').innerHTML = asgPreviewHtml();
  const pl = ASG.tab === 'prev' ? asgPlan() : null, nx = $('#asgNext');
  if(nx){ nx.textContent = ASG.tab === 'prev' ? '배분하기' : ASG.tab === 'hist' ? '닫기' : (ASG_NEXT[ASG.tab] === 'prev' ? '미리 보기' : '다음'); nx.hidden = ASG.tab === 'hist'; nx.disabled = ASG.busy || (ASG.tab === 'prev' && !(pl.total > 0)); }
}
function asgSelectTab(k, focus){
  ASG.tab = k;
  ASG_TABS.forEach(t => { const on = t.k === k, b = $('#atab-' + t.k), p = $('#ap-' + t.k); if(!b) return; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; p.hidden = !on; });
  if(k === 'prev') $('#ap-prev').innerHTML = asgPreviewHtml();
  if(k === 'hist') $('#ap-hist').innerHTML = asgHistHtml();
  if(k === 'people') $('#ap-people').innerHTML = asgPeopleHtml();
  asgSync();
  if(focus){ const b = $('#atab-' + k); if(b) b.focus(); }
}

/* ---------- 저장 · 되돌리기 ---------- */
async function asgSave(){
  if(ASG.busy || !isMaster()) return;
  const pl = asgPlan(); if(!(pl.total > 0)) return;
  ASG.busy = true; asgSync();
  const key = DB.key('log'), fm = {}, prev = {};
  pl.people.forEach(p => p.items.forEach((id, j) => {
    const a = S.agencies[id] || {}, date = p.dates[j], f = { asg:p.uid, asgN:p.n, asgB:key };
    const setRe = date && (!a.re || ASG.over);
    if(setRe){ f.re = date; f.asgRe = date; } else f.asgRe = null;
    fm[id] = f;
    const pv = {}; if(a.asg){ pv.a = a.asg; pv.n = a.asgN || ''; } if(setRe && a.re) pv.r = a.re;
    if(Object.keys(pv).length) prev[id] = pv;
  }));
  const ids = Object.keys(fm), box = $('#ap-prev');
  const done = await bulkAgencies(ids, id => fm[id], (d, n) => { box.innerHTML = `<p class="asgsum" role="status">저장하는 중입니다 ${d}/${n}곳</p>`; });
  ASG.busy = false;
  if(done > 0){
    const e = { by:S.uid, n:S.name, at:DB.ts(), t:done + '곳을 ' + pl.people.length + '명에게 배분', ref:'g:' + key, rn:'' };
    if(Object.keys(prev).length) e.prev = prev;
    await write({ ['log/' + key]:e }, false);
  }
  if(done === ids.length){ closeModal(); toast(done + '곳을 ' + pl.people.length + '명에게 배분했습니다'); announce(done + '곳을 배분했습니다'); }
  else { box.innerHTML = `<p class="msg">${done}곳까지만 저장했습니다. 연결을 확인하고 다시 해 주세요. (이미 저장된 곳은 기록 탭에서 되돌릴 수 있습니다)</p>`; asgSync(); }
  if(listShown('agency')) renderAgency(); else LISTS.agency.dirty = true;
}
function asgUndoAsk(key){
  const n = asgRemain()[key] || 0; if(!n) return;
  confirmModal('이 배분을 되돌릴까요?', `<p>이 묶음으로 담당을 정한 <b>${n}곳</b>의 담당과, 그때 채운 연락 예정일을 지웁니다. 그 뒤에 직접 바꾼 곳은 그대로 둡니다.</p>`, '되돌리기', () => asgUndo(key), { danger:true });
}
async function asgUndo(key){
  if(!isMaster()) return;
  const entry = S.log[key] || {}, prev = entry.prev || {};
  const ids = Object.keys(S.agencies).filter(id => S.agencies[id].asgB === key);
  if(!ids.length){ toast('되돌릴 곳이 없습니다'); return; }
  const done = await bulkAgencies(ids, (id, a) => {
    const pv = prev[id] || {}, f = { asg:pv.a || null, asgN:pv.n || null, asgB:null, asgRe:null };
    if(a.asgRe && a.re === a.asgRe) f.re = pv.r || null;
    return f;
  });
  if(done > 0) await write({ ['log/' + DB.key('log')]:{ by:S.uid, n:S.name, at:DB.ts(), t:'배분 되돌림: ' + done + '곳', ref:'g:' + key, rn:'' } }, false);
  toast(done + '곳의 배분을 되돌렸습니다'); announce(done + '곳의 배분을 되돌렸습니다');
  if(listShown('agency')) renderAgency(); else LISTS.agency.dirty = true;
  if(!$('#modalRoot').hidden && $('#ap-hist')) { $('#ap-hist').innerHTML = asgHistHtml(); }
}

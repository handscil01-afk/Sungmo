'use strict';
/* ===================== 설정 → 자료: 뿌리오용 받기 · 네이버 번호 찾기 도우미 연결 =====================
   [뿌리오] 문자 가능 번호(010·070)가 있는 곳만 CSV(UTF-8 BOM, 엑셀에서 열림)로 내려받고, 보낸 뒤 "단체문자 보냄"으로 한꺼번에 표시.
   [도우미] 템퍼몽키 사용자 스크립트(naver-phone.user.js)와 이 앱이 주고받는 부분.
     앱 → 스크립트: 문서(document)에 CustomEvent  oh-app:ready · oh-app:queue(찾을 곳 목록) · oh-app:applied(반영 결과)
     스크립트 → 앱: oh-helper:hello(연결됨) · oh-helper:state(대기·반영 대기 수) · oh-helper:result(찾은 번호)
     (detail 은 모두 JSON 글자. window.OH_HELPER.queue()/apply() 는 같은 일을 직접 부를 때용)
   앱 탭이 열려 있어야 찾은 번호가 서버에 저장됨(없으면 스크립트가 보관했다가 다음에 열 때 반영). */

/* ---------- 뿌리오 ---------- */
const PP = { st:'unsent', asg:'all', dong:'all', all:false };
const ppLast = () => ls.get('ppLast', []);
function ppTargets(){
  const o = PP;
  return Object.entries(S.agencies).map(([id, a]) => ({ id, ...a })).filter(a => {
    if(a.ver === 'gone' || a.st === 'excl') return false;
    if(!smsNums(a).length) return false;
    if(o.st === 'unsent'){ if(a.smsAt || a.st === 'sms') return false; } else if(o.st !== 'all' && (a.st || 'none') !== o.st) return false;
    if(o.asg === 'me' && a.asg !== S.uid) return false;
    if(o.asg === 'none' && a.asg) return false;
    if(o.asg.startsWith('u:') && a.asg !== o.asg.slice(2)) return false;
    if(o.dong !== 'all' && dongOf(a) !== o.dong) return false;
    return true;
  }).sort((x, y) => (distOf(x) == null ? 1e12 : distOf(x)) - (distOf(y) == null ? 1e12 : distOf(y)) || String(x.name).localeCompare(String(y.name), 'ko'));
}
/* CSV 한 줄 = 번호 하나 (이름, 휴대폰번호, 동, 등록번호). 문자 가능 번호(010·070, 010 먼저)가 여러 개면 첫 번째만(옵션: 모두) */
function ppRows(list){
  const rows = [['이름', '휴대폰번호', '동', '등록번호']];
  list.forEach(a => { const m = smsNums(a); (PP.all ? m : m.slice(0, 1)).forEach(n => rows.push([a.name, n, a.dong || '', a.regno || ''])); });
  return rows;
}
function ppSelectOpts(){
  const ppl = asgPeople();
  const asgOpts = [['all', '담당 전체'], ['me', '내 담당'], ['none', '담당 없음'], ...ppl.filter(p => p.uid !== S.uid).map(p => ['u:' + p.uid, p.n + ' 담당'])];
  const dongOpts = [['all', '동 전체'], ...asgDongList().map(d => [d.k, d.k])];
  const stOpts = [['unsent', '단체문자 아직 안 보낸 곳'], ['all', '상태 전체'], ...AG_ST.map(o => [o.k, agLabel(o.k, cfgLabels()) + '만'])];
  return { asgOpts, dongOpts, stOpts };
}
function ppHtml(){
  const { asgOpts, dongOpts, stOpts } = ppSelectOpts();
  return `<p class="small muted">문자를 보낼 수 있는 번호(010·070)가 있는 곳만 담습니다. 받은 파일은 뿌리오의 <b>주소록 업로드</b> 화면에서 열(이름·휴대폰번호)을 맞춰 올려 주세요.</p>
    <div class="fgrid g2">
      <div class="field wide2"><label for="ppSt">보낼 곳</label><select id="ppSt" data-pp="st">${optHtml(stOpts, PP.st)}</select></div>
      <div class="field"><label for="ppAsg">담당</label><select id="ppAsg" data-pp="asg">${optHtml(asgOpts, PP.asg)}</select></div>
      <div class="field"><label for="ppDong">동</label><select id="ppDong" data-pp="dong">${optHtml(dongOpts, PP.dong)}</select></div>
      <label class="chk ppall"><input type="checkbox" data-pp="all"${PP.all ? ' checked' : ''}><span>번호가 여러 개면 모두 <small class="muted">(끄면 첫 번호만)</small></span></label>
    </div>
    <p id="ppCount" class="asgcount" role="status"></p>
    <div class="btngrid"><button type="button" class="btn primary" data-act="ppDownload" id="ppDl">뿌리오용 CSV 받기</button><button type="button" class="btn" data-act="ppMark" id="ppMk">단체문자 보냄으로 표시</button></div>
    <p id="ppLastNote" class="muted small"></p>`;
}
function ppSync(){
  const c = $('#ppCount'); if(!c) return;
  const l = ppTargets(), rows = ppRows(l).length - 1;
  c.textContent = '조건에 맞는 곳 ' + l.length + '곳 (번호 ' + rows + '개)';
  const dl = $('#ppDl'); if(dl) dl.disabled = !l.length;
  const last = ppLast().filter(id => S.agencies[id]), mk = $('#ppMk'); if(mk) mk.disabled = !last.length;
  const n = $('#ppLastNote'); if(n) n.textContent = last.length ? '마지막으로 받은 ' + last.length + '곳 — 뿌리오로 보낸 뒤 위의 "단체문자 보냄으로 표시"를 눌러 주세요.' : '받은 뒤 뿌리오로 보내고 나면 "단체문자 보냄으로 표시"로 한꺼번에 표시할 수 있어요.';
}
function ppDownload(){
  const l = ppTargets(); if(!l.length){ toast('조건에 맞는 곳이 없습니다'); return; }
  const rows = ppRows(l);
  download('뿌리오_' + ymd() + '.csv', toCSV(rows));
  ls.set('ppLast', l.map(a => a.id)); ppSync();
  toast(l.length + '곳(번호 ' + (rows.length - 1) + '개)을 CSV로 받았습니다');
}
function ppMark(){
  const ids = ppLast().filter(id => S.agencies[id]); if(!ids.length) return;
  confirmModal('단체문자를 보냈다고 표시할까요?', `<p>마지막으로 받은 <b>${ids.length}곳</b>의 상태를 <b>${esc(agLabel('sms', cfgLabels()))}</b>(안 가 봄이던 곳만)으로 바꾸고 보낸 날짜(${esc(dateKo(ymd()))})를 남깁니다.</p>`, '표시하기', async () => {
    const done = await bulkAgencies(ids, (id, a) => { const f = { smsAt:ymd() }; if((a.st || 'none') === 'none') f.st = 'sms'; return f; });
    if(done > 0) await write({ ['log/' + DB.key('log')]:{ by:S.uid, n:S.name, at:DB.ts(), t:done + '곳을 단체문자 보냄으로 표시', ref:'p:', rn:'' } }, false);
    ls.del('ppLast'); ppSync(); toast(done + '곳을 단체문자 보냄으로 표시했습니다');
    if(listShown('agency')) renderAgency(); else LISTS.agency.dirty = true;
  });
}

/* ---------- 네이버 번호 찾기 도우미 (앱 쪽) ---------- */
const HLP = { ok:false, ver:'', queued:0, results:0, running:false, scope:ls.get('hlpScope', 'me'), applied:0 };
const HLP_URL = () => new URL('naver-phone.user.js', document.baseURI).href;
/* 찾을 곳 목록: 추가 연락처 '안 찾아봄'인 곳, 가까운 순. { id, name, addr(괄호·층·호 뗀 도로명주소), dong } */
function helperQueue(scope, limit){
  let l = Object.entries(S.agencies).map(([id, a]) => ({ id, ...a })).filter(a => a.ver !== 'gone' && a.st !== 'excl' && mobStat(a) === 'new');
  if((scope || HLP.scope) === 'me') l = l.filter(a => a.asg === S.uid);
  l.sort((x, y) => (distOf(x) == null ? 1e12 : distOf(x)) - (distOf(y) == null ? 1e12 : distOf(y)) || String(x.name).localeCompare(String(y.name), 'ko'));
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
  if(!items.length){ toast(HLP.scope === 'me' ? '내 담당 중 추가 연락처를 안 찾아본 곳이 없습니다' : '추가 연락처를 안 찾아본 곳이 없습니다'); return; }
  hlpEmit('oh-app:queue', { items, by:S.name, at:Date.now() });
  toast(items.length + '곳을 도우미에 보냈습니다. 네이버 지도 창에서 시작해 주세요');
}
function hlpHtml(){
  return `<p id="hlpStat" class="hstat"></p>
    <ol class="hsteps small"><li>PC의 <b>크롬·엣지</b>에 확장 프로그램 <b>템퍼몽키</b>를 설치합니다.</li>
      <li><a class="lnk" href="${esc(HLP_URL())}">도우미 설치하기</a>를 눌러 템퍼몽키의 "설치"를 누릅니다.</li>
      <li>이 앱을 <b>같은 PC 브라우저</b>에서 열어 둔 채, 아래에서 곳을 보내고 <a class="lnk" href="https://map.naver.com/" target="_blank" rel="noopener">네이버 지도<span class="sr"> (새 창)</span></a> 창의 도우미 패널에서 시작합니다.</li></ol>
    <div class="fgrid g2"><div class="field"><label for="hlpScope">찾을 곳 (추가 연락처를 안 찾아본 곳 중)</label><select id="hlpScope">${optHtml([['me', '내 담당만'], ['all', '전체']], HLP.scope)}</select></div></div>
    <div class="btngrid"><button type="button" class="btn" data-act="hlpSend5">5곳 보내기 (시험)</button><button type="button" class="btn primary" data-act="hlpSend50">50곳 보내기</button></div>
    <p class="muted small">상호·동·주소가 맞는 가게만 고르고, 홈·정보 화면의 전화번호를 모두 가져옵니다. 곳마다 30~60초 쉬며 천천히 찾습니다(네이버에 부담을 주지 않으려고). 오전·오후로 나눠 돌리세요. 찾은 번호는 이 앱 탭이 열려 있을 때 저장됩니다. 문제가 생기면 패널의 "로그 복사"와 화면 캡처를 보내 주세요.</p>`;
}
function paintHelper(){
  const s = $('#hlpStat'); if(!s) return;
  s.innerHTML = HLP.ok ? `<span class="pill ok">도우미 연결됨</span> <span class="muted small">대기 ${HLP.queued}곳 · 반영 대기 ${HLP.results}곳${HLP.running ? ' · 실행 중' : ''}</span>` : '<span class="pill warn">도우미 연결 안 됨</span> <span class="muted small">설치하면 연결됩니다</span>';
  $$('[data-act^=hlpSend]').forEach(b => { b.disabled = !HLP.ok; });
}

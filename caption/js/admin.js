'use strict';
/* ===================== 읽는 분 관리 (입력 화면) =====================
   읽는 분이 직접 설정하기 어려우므로, 입력하는 쪽(방장·교대 입력자)이 들어온 기기마다
   이름을 붙이고 글자 크기·색·글꼴·읽는 모양을 바꿔 줌. 저장 위치: rooms/<방>/rset/<기기>
   rset/_default 는 새로 들어오는 기기의 기본값. 읽는 화면은 이 값을 받아 바로 반영함 (reader.js applyAdmin)
   '찾기'는 그 기기 화면 테두리를 깜빡이고 진동을 울림 */
const AD = { open:false, box:null };
const AD_DEFAULT = { size:3, theme:'dark', font:'gothic', bold:false, lh:'normal', view:'list', gran:'word', move:false, ann:false };

function adminReadersPaint(){
  const online = Object.keys(TP.readers || {}).length;
  const b = $('#tReaders'); if(b) b.textContent = '읽는 분 ' + online + '명';
  if(AD.open) adminRefresh();
}
const adVal = (uid, k) => {
  const mine = (TP.rset || {})[uid] || {}, def = (TP.rset || {})._default || {};
  return mine[k] !== undefined ? mine[k] : def[k] !== undefined ? def[k] : AD_DEFAULT[k];
};
function adWrite(uid, o){ if(TP.code) DB.update(tbase() + 'rset/' + uid, o).catch(writeErr); }

function adminRow(uid){
  const isDef = uid === '_default';
  const opt = (map, cur) => Object.entries(map).map(([k, v]) => `<option value="${k}" ${String(cur) === k ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const size = Number(adVal(uid, 'size')) || 0;
  return `<div class="card rdr" data-u="${esc(uid)}">
    <div class="row">
      ${isDef ? '<b>새로 들어오는 분 기본값</b><span class="dev">이름을 따로 정하지 않은 기기에 적용</span>'
        : `<span class="dot"></span><input type="text" data-name maxlength="20" placeholder="이름 (예: 김OO)" aria-label="이름" value="${esc(((TP.rset || {})[uid] || {}).name || '')}"><span class="dev"></span><button class="btn sm" data-find>찾기</button>`}
      <div class="sp"></div><span class="sample" aria-hidden="true">가나다</span>
    </div>
    <div class="row">
      <span class="lb">글자</span><button class="btn sm" data-sz="-1" aria-label="글자 작게">작게</button><b class="szn">${SIZE_NAMES[size] || ''}</b><button class="btn sm" data-sz="1" aria-label="글자 크게">크게</button>
      <label class="lb">색 <select data-k="theme">${opt(THEMES, adVal(uid, 'theme'))}</select></label>
      <label class="lb">글꼴 <select data-k="font">${opt(FONTS, adVal(uid, 'font'))}</select></label>
      <label class="lb"><input type="checkbox" data-k="bold" ${adVal(uid, 'bold') ? 'checked' : ''}> 굵게</label>
      <label class="lb">줄 간격 <select data-k="lh">${opt(LHS, adVal(uid, 'lh'))}</select></label>
    </div>
    <div class="row">
      <label class="lb">읽는 모양 <select data-k="view">${opt({ list:'줄마다 따로 (한소네·센스리더)', box:'한 칸에 모두' }, adVal(uid, 'view'))}</select></label>
      <label class="lb">치는 중인 글 <select data-k="gran">${opt({ word:'낱말마다', sent:'문장이 끝나면', char:'글자마다' }, adVal(uid, 'gran'))}</select></label>
      <label class="lb"><input type="checkbox" data-k="move" ${adVal(uid, 'move') ? 'checked' : ''}> 새 줄 따라가기</label>
      <label class="lb"><input type="checkbox" data-k="ann" ${adVal(uid, 'ann') ? 'checked' : ''}> 새 줄 알림</label>
      ${isDef ? '' : '<div class="sp"></div><button class="btn sm ghost" data-forget>목록에서 지우기</button>'}
    </div>
  </div>`;
}
// 열려 있는 창의 접속 표시·기기 이름·미리보기만 고침 (입력 중인 이름 칸은 건드리지 않음). 새 기기는 아래에 붙임
function adminRefresh(){
  const box = AD.box, list = box && $('#adList', box);
  if(!list || $('#sheet').hidden){ AD.open = false; return; }
  const uids = adminUids();
  uids.forEach(uid => { if(!list.querySelector(`[data-u="${CSS.escape(uid)}"]`)) list.insertAdjacentHTML('beforeend', adminRow(uid)); });
  $$('.rdr', list).forEach(row => {
    const uid = row.dataset.u;
    const r = (TP.readers || {})[uid];
    const dot = $('.dot', row); if(dot) dot.classList.toggle('on', !!r);
    const dev = $('.dev', row);
    if(dev && uid !== '_default') dev.textContent = r ? (r.d || '기기') + (typeof r.at === 'number' ? ' · ' + hm(r.at) + ' 들어옴' : '') : '나가 있음';
    const smp = $('.sample', row);
    smp.style.cssText = adSampleCss(uid);
    $('.szn', row).textContent = SIZE_NAMES[Number(adVal(uid, 'size')) || 0] || '';
  });
  $('#adCount', box).textContent = '지금 들어와 있는 기기 ' + Object.keys(TP.readers || {}).length + '대';
}
function adSampleCss(uid){
  const th = { dark:['#fff', '#000'], yellow:['#ffe600', '#000'], light:['#000', '#fff'], onyellow:['#000', '#ffe600'], blue:['#fff', '#002b7f'], green:['#5cff7a', '#000'] }[adVal(uid, 'theme')] || ['#fff', '#000'];
  return `color:${th[0]};background:${th[1]};font-family:${adVal(uid, 'font') === 'myeongjo' ? 'Batang,serif' : 'inherit'};font-weight:${adVal(uid, 'bold') ? 700 : 400}`;
}
function adminUids(){
  const set = new Set(Object.keys(TP.readers || {}));
  Object.keys(TP.rset || {}).forEach(k => { if(k !== '_default') set.add(k); });
  // 들어와 있는 기기 먼저, 들어온 순서대로
  return Array.from(set).sort((a, b) => {
    const ra = (TP.readers || {})[a], rb = (TP.readers || {})[b];
    if(!!ra !== !!rb) return ra ? -1 : 1;
    return ((ra && ra.at) || 0) - ((rb && rb.at) || 0);
  });
}
function adminSheet(){
  AD.box = openSheet(`<h2 tabindex="-1">읽는 분</h2>
    <p class="muted small">들어온 기기마다 이름을 붙이고, 그분께 잘 보이도록 글자 크기·색·글꼴을 바꿔 주세요. 바꾸면 그 기기에 바로 반영되고, 읽는 화면에는 통역 내용만 보입니다. 어느 기기인지 모르겠으면 '찾기'를 누르면 그 기기 화면 테두리가 깜빡이고 진동이 울립니다.</p>
    <p class="small" id="adCount"></p>
    <div id="adList">${adminRow('_default')}</div>
    <div class="row"><div class="sp"></div><button class="btn primary" data-close>닫기</button></div>`, e => {
      const row = e.target.closest('.rdr'); if(!row) return;
      const uid = row.dataset.u;
      const sz = e.target.closest('[data-sz]');
      if(sz){ const n = Math.max(0, Math.min(SIZES.length - 1, (Number(adVal(uid, 'size')) || 0) + Number(sz.dataset.sz))); TP.rset = TP.rset || {}; TP.rset[uid] = { ...(TP.rset[uid] || {}), size:n }; adWrite(uid, { size:n }); adminRefresh(); }
      if(e.target.closest('[data-find]')){ adWrite(uid, { ping:DB.ts() }); toast('그 기기 화면이 3초 동안 깜빡이고 진동이 울려요'); }
      const fg = e.target.closest('[data-forget]');
      if(fg && arm(fg, 'forget' + uid, '한 번 더 누르면 지웁니다')){ DB.remove(tbase() + 'rset/' + uid).catch(writeErr); row.remove(); }
    });
  AD.box.classList.add('wide');
  AD.open = true;
  adminRefresh();
}
// 바꾼 값 보내기 (창 안의 select·체크·이름 칸). typistInit 에서 한 번만 붙임
function adminBind(){
  $('#sheetBox').addEventListener('change', e => {
    if(!AD.open) return;
    const row = e.target.closest('.rdr'); if(!row) return;
    const uid = row.dataset.u, k = e.target.dataset.k;
    if(e.target.hasAttribute('data-name')){ adWrite(uid, { name:e.target.value.replace(/[\r\n]/g, ' ').trim().slice(0, 20) }); return; }
    if(!k) return;
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    TP.rset = TP.rset || {}; TP.rset[uid] = { ...(TP.rset[uid] || {}), [k]:v };
    adWrite(uid, { [k]:v }); adminRefresh();
  });
}

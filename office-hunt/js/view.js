'use strict';
/* ===================== 보는 방식(화면 보며 쓰기 / 화면낭독기로 쓰기) · 아이콘 =====================
   <html data-view="visual|sr"> 한 곳에서 정하고, CSS 와 목록·상세 그리는 함수가 이 값을 봄.
   - visual(기본): 색·아이콘이 있는 보기 좋은 화면
   - sr: 꾸밈 없는 글 위주 간단 화면. 목록 한 항목 = 단추 하나, 아이콘 없음(.ico 는 CSS 로 숨김)
   방식은 기기마다 localStorage 에 저장(연습 모드는 탭마다 다른 기기처럼 uid 별로). */
const VIEW_INFO = {
  visual:{ n:'화면 보며 쓰기', s:'색과 아이콘이 있는 화면', d:'색과 아이콘이 있는 보기 좋은 화면입니다. 전화·지도 단추가 목록에 바로 보입니다.' },
  sr:{ n:'화면낭독기로 쓰기', s:'글 위주 간단한 화면', d:'글 위주의 간단한 화면입니다. 목록은 상호와 거리만 나오고, 고르면 전화·지도가 나옵니다. 화면낭독기·점자단말기(한소네)를 쓰는 분께 맞습니다.' },
};
const viewKey = () => 'view_' + (DEMO && S.uid ? S.uid : 'x');
const viewSaved = () => { const v = ls.get(viewKey(), ''); return v === 'sr' || v === 'visual' ? v : ''; };
const isSR = () => document.documentElement.dataset.view === 'sr';
let viewWait = false;

/* ---------- 아이콘 ----------
   ICONS: 이름 → 그림 파일(img/icons/<이름>.png, 128×128 투명 배경). 처음 한 번 agency.png 가 있는지 보고 있으면 그림을 씀.
   파일이 없거나 그 이름만 없으면 아래 ICON_SVG 의 선 아이콘으로 대신함. 그림만 바꿔 넣으면 코드는 그대로.
   아이콘은 모두 장식: aria-hidden, alt="" . 버튼 이름은 글이나 aria-label 로 따로 둠. */
const ICON_DIR = 'img/icons/';
const ICON_NAMES = ['agency', 'listing', 'log', 'settings', 'cond', 'call', 'sms', 'map', 'route', 'search', 'add', 'back', 'memo', 'date', 'assignee',
  'st-none', 'st-called', 'st-waiting', 'st-visited', 'st-got', 'st-nolisting', 'st-excluded', 'center', 'access', 'fire'];
const ICONS = Object.fromEntries(ICON_NAMES.map(n => [n, ICON_DIR + n + '.png']));
const ICON_SVG = {
  agency:'<path d="M4 21V7l8-4 8 4v14"/><path d="M9 21v-5h6v5M8 10h2M14 10h2M8 13h2M14 13h2"/>',
  listing:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  log:'<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h3"/>',
  settings:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  cond:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM8.5 13l2 2 4-4.5"/>',
  call:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  sms:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12.5h5"/>',
  map:'<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  route:'<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>',
  search:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  add:'<path d="M12 5v14M5 12h14"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  memo:'<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
  date:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  assignee:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  'st-none':'<circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/>',
  'st-called':'<path d="M4 7a2 2 0 0 1 2-2h2.5l1.5 4-2 1.2a9 9 0 0 0 4.3 4.3L14 12.5l4 1.5V16.5a2 2 0 0 1-2 2A12 12 0 0 1 4 7z"/><path d="M15 3h6v6M21 3l-6 6"/>',
  'st-waiting':'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  'st-visited':'<circle cx="12" cy="12" r="8"/><path d="M8 12.5l3 3 5-6"/>',
  'st-got':'<path d="M4 13l3-8h10l3 8v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>',
  'st-nolisting':'<circle cx="12" cy="12" r="8"/><path d="M8 12h8"/>',
  'st-excluded':'<circle cx="12" cy="12" r="8"/><path d="M9 9l6 6M15 9l-6 6"/>',
  center:'<path d="M6 21V4M6 5h11l-2 4 2 4H6"/>',
  access:'<circle cx="11" cy="4.5" r="1.8"/><path d="M11 8v6h5l2 5M11 11h5"/><path d="M8 11a5 5 0 1 0 7 7"/>',
  fire:'<path d="M12 3s5 4 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3 1-5 1-8z"/>',
  view:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',   // 5×5 그림에 없는 이름이라 항상 선 아이콘
};
const ICON_PNG = { on:false };
const svgIcon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON_SVG[n] || ''}</svg>`;
const iconInner = n => (ICON_PNG.on && ICONS[n]) ? `<img src="${ICONS[n]}" alt="" aria-hidden="true" draggable="false">` : svgIcon(n);
/* 아이콘 한 개 (장식). 화면낭독기 방식에서는 CSS 가 .ico 를 통째로 숨김 */
function ico(name, size){ return `<span class="ico" data-ico="${name}" style="--s:${size || 22}px" aria-hidden="true">${iconInner(name)}</span>`; }
const fillSlots = () => $$('[data-ico-slot]').forEach(el => { el.innerHTML = ico(el.dataset.icoSlot, +el.dataset.size || 22); });
const repaintIcons = () => $$('.ico[data-ico]').forEach(el => { el.innerHTML = iconInner(el.dataset.ico); });
(function(){ const im = new Image(); im.onload = () => { ICON_PNG.on = true; repaintIcons(); }; im.src = ICONS.agency; })();
document.addEventListener('error', e => { const t = e.target; if(t && t.tagName === 'IMG'){ const s = t.closest && t.closest('.ico[data-ico]'); if(s) s.innerHTML = svgIcon(s.dataset.ico); } }, true);

/* 상태 → 아이콘 */
const AG_ICO = { all:'agency', none:'st-none', sms:'sms', inbound:'center', called:'st-called', waiting:'st-waiting', visited:'st-visited', got:'st-got', nolist:'st-nolisting', excl:'st-excluded', other:'memo' };
const LS_ICO = { all:'listing', review:'cond', seen:'st-visited', cand:'st-got', drop:'st-excluded', other:'memo' };
const ACC_ICO = { ramp:'access', toilet:'access', door:'access', ext:'fire', spr:'fire', alarm:'fire', exit:'fire', bus:'route' };

/* ---------- 밝기: 자동(기기 설정 따름, 기본) / 밝게 / 어둡게 ----------
   저장값 'light'|'dark' 는 <html data-theme> 로, 자동이면 속성 없음(CSS 가 기기 설정을 따름). 처음 그릴 때 깜빡이지 않게 index.html 머리의 작은 스크립트도 같은 일을 함. */
const THEME_INFO = { auto:'자동(기기 설정)', light:'밝게', dark:'어둡게' };
const themeSaved = () => { const t = ls.get('theme', ''); return t === 'light' || t === 'dark' ? t : 'auto'; };
const themeIsDark = () => { const t = themeSaved(); return t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); };
function paintThemeColor(){
  const dark = themeIsDark(), tc = document.querySelector('meta[name=theme-color]');
  if(tc) tc.setAttribute('content', isSR() ? (dark ? '#000000' : '#ffffff') : (dark ? '#0c3a46' : '#0a6578'));
  const cs = document.querySelector('meta[name=color-scheme]');
  if(cs) cs.setAttribute('content', themeSaved() === 'auto' ? 'light dark' : themeSaved());
}
function applyTheme(){
  const t = themeSaved(), h = document.documentElement;
  if(t === 'auto') h.removeAttribute('data-theme'); else h.dataset.theme = t;
  paintThemeColor();
}
function setTheme(t){ ls.set('theme', t === 'light' || t === 'dark' ? t : 'auto'); applyTheme(); }
try{ matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintThemeColor); }catch(e){}

/* ---------- 방식 적용 · 바꾸기 ---------- */
function applyView(){
  const v = viewSaved() || 'visual';
  document.documentElement.dataset.view = v;
  paintThemeColor();
  fillSlots();
  if(typeof layoutLists === 'function') layoutLists();
}
function setView(v){
  v = v === 'sr' ? 'sr' : 'visual';
  ls.set(viewKey(), v); applyTheme(); applyView();
  if(appShown){
    renderAgency(); renderListing(); renderLog(); paintViewSettings();
    if(D){ if(D.kind === 'a') patchAgency(); else if(!D.isNew && S.listings[D.id]) $('#dActs').innerHTML = lsActs(S.listings[D.id]); }
  }
}
function paintViewSettings(){
  $$('input[name=viewmode]').forEach(r => { r.checked = r.value === (viewSaved() || 'visual'); });
}
function viewChoiceHtml(cur){
  return `<div class="choices">${['visual', 'sr'].map(k => `<button type="button" class="choice" data-view-pick="${k}"${cur ? ` aria-pressed="${cur === k}"` : ''}><b>${VIEW_INFO[k].n}</b><span>${VIEW_INFO[k].d}</span></button>`).join('')}</div>`;
}
/* 처음 들어올 때(이름 입력 바로 다음) · 방식 저장이 없는 예전 기기에 한 번 */
function gateView(){
  viewWait = true;
  showGate(`<h1 id="viewH">어떻게 쓰시겠어요?</h1>
    <p>쓰는 방식에 맞게 화면을 다르게 보여 드립니다. 나중에 설정에서 언제든 바꿀 수 있어요.</p>
    <div id="viewChoose">${viewChoiceHtml('')}</div>`, '#viewH');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-view-pick]'); if(!b) return;
  setView(b.dataset.viewPick);
  viewWait = false; route();
});
applyTheme(); applyView();

'use strict';
/* ===================== 화면 보며 하기(비장애인 모드) 화면 =====================
   경기 계산과 화면 정의(UI.S = 질문 + 번호 선택지)는 소리와 글로 하기와 똑같이 쓰고, 그리는 방법만 다름.
   - 선택지를 누르면 choose(번호)를 불러서 두 방식이 같은 길로 진행함 (숫자 키도 그대로 됨)
   - 정밀 모드 수비는 구종·코스·붙이는 정도·세기를 한 화면에서 고르고 '던지기'로 같은 선택(GS.sel → fillPitch → submit)을 만듦
   - 정밀 모드 공격은 큰 단추로 치는 방법을 고름. 설정의 '타이밍 맞춰 치기'를 켜면 공이 들어오는 순간에 한 번 더 누름(혼자·둘이 하기만)
   - 모든 화면은 스크롤 없이 한 화면에 들어감(skFit): 넘치면 설명을 줄이고, 칸을 좁히고, 열을 늘림. 긴 표·글 목록은 쪽 넘기기(◀ ▶)
   - 경기 화면: 도트 그림판 위에 점수판·투수·타자 상자(게임 중계처럼), 아래 결과 한 줄과 조작판. 가로 화면은 그림 왼쪽, 조작판 오른쪽 */
const SK = { el:null, pc:null, tm:null, sheet:null, sheetMake:null, pgKey:'', pgi:0 };

const SK_ICON = {
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  next1:'<path d="M9 5l7 7-7 7"/>',
  fs:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  fsx:'<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
  swing:'<path d="M4 20 15.5 8.5a2.4 2.4 0 0 1 3.4 3.4L7.5 23"/><circle cx="18" cy="5" r="2"/>',
  power:'<path d="M13 2 5 13h6l-1 9 8-11h-6z"/>',
  contact:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
  take:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  bunt:'<path d="M3 15h18M8 15v4M16 15v4"/><circle cx="12" cy="9" r="3"/>',
  run:'<circle cx="14" cy="4.5" r="2"/><path d="M9 21l3-6 3 2v5M6 12l3-4 4 1 3 4 3 1M12 15l-1-6"/>',
  target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  ball:'<circle cx="12" cy="12" r="8.5"/><path d="M7 5.5c2 2 2.8 4 2.8 6.5S9 16.5 7 18.5M17 5.5c-2 2-2.8 4-2.8 6.5s.8 4.5 2.8 6.5"/>',
  sign:'<path d="M7 11V6a1.5 1.5 0 0 1 3 0v4M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V15c0 4-2.5 6-6 6s-5-1.5-6.5-4L4 13a1.5 1.5 0 0 1 2.5-1.5L7 12"/>',
  field:'<path d="M12 21 3 12l9-9 9 9z"/><circle cx="12" cy="12" r="1.5"/>',
  flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  more:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v6M12 7.5v.01"/>',
  repeat:'<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/>',
  play:'<path d="M7 4.5v15l12-7.5z"/>',
  pause:'<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>',
  next:'<path d="M5 5v14l9-7zM16 5h3v14h-3z"/>',
  check:'<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>',
  swap:'<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  home:'<path d="M4 11 12 4l8 7M6 9.5V20h12V9.5"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  inDn:'<path d="M12 20 4 12l8-8 8 8z"/><path d="M12 8v7M9.5 12.5 12 15l2.5-2.5"/>',
  inUp:'<path d="M12 20 4 12l8-8 8 8z"/><path d="M12 15V8M9.5 10.5 12 8l2.5 2.5"/>',
  inMid:'<path d="M12 20 4 12l8-8 8 8z"/><circle cx="12" cy="12" r="2"/>',
  ofDn:'<path d="M2.5 11a13 13 0 0 1 19 0"/><path d="M12 9v10M8.5 15.5 12 19l3.5-3.5"/>',
  ofUp:'<path d="M2.5 11a13 13 0 0 1 19 0"/><path d="M12 19V9M8.5 12.5 12 9l3.5 3.5"/>',
  ofMid:'<path d="M2.5 11a13 13 0 0 1 19 0"/><circle cx="12" cy="15" r="2"/>',
  fast:'<circle cx="15" cy="12" r="6"/><path d="M2 9h5M3 12h4M2 15h5"/>',
  curve:'<path d="M4 18C6 8 14 5 20 7"/><circle cx="19" cy="7" r="2.2"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  sub:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M18 8v6M15 11h6"/>',
  star:'<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  dice:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  rest:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  team:'<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2.5 19c0-3 2.5-5.5 5.5-5.5S13.5 16 13.5 19M10.5 19c0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5"/>',
  hear:'<path d="M5 9v6h4l5 4V5L9 9z"/><path d="M17 9a4 4 0 0 1 0 6"/>',
};
// GPT 도트 아이콘 4×4: img/icons-op.png(경기 작전), img/icons-life.png(생활)
const opIco = i => `<span class="pico opi" style="background-position:${(i % 4) * 100 / 3}% ${Math.floor(i / 4) * 100 / 3}%" aria-hidden="true"></span>`;
const lifeIco = (i, cls = '') => `<span class="lico ${cls}" style="background-position:${(i % 4) * 100 / 3}% ${Math.floor(i / 4) * 100 / 3}%" aria-hidden="true"></span>`;
const OP_I = { inDn:0, inMid:1, inUp:2, ofDn:3, ofMid:4, ofUp:5, fast:6, curve:7, nope:8, auto:9, check:10, star:11, swap:12, sub:13, pswap:14, look:15 };
const LIFE_I = { money:0, fame:1, good:2, bad:3, tired:4, hurt:5, sp:6, love:7, gear:8, rest:9, practice:10, skip:11, msg:12, gift:13, date:14, dice:15 };
// 뜻이 있는 아이콘은 그림(시트)으로. 뒤로·닫기·화살표 같은 화면 이동 표시만 선 아이콘
const SK_PIC = { ball:['icons-ui', 15], swing:['icons-play', 0], bunt:['icons-play', 4], run:['icons-play', 5], take:['icons-play', 3], target:['icons-play', 6], check:['icons-op', 10], chat:['icons-life', 12], list:['icons-op', 11], repeat:['icons-play', 10], info:['icons-op', 15], next:['icons-op', 9], plus:['icons-op', 13], play:['icons-play', 11], star:['icons-life', 6] };
const skIco = (k, cls = '') => SK_PIC[k] && typeof sheetPic === 'function' ? sheetPic(SK_PIC[k][0], SK_PIC[k][1], `ico skp ${cls}`) : `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SK_ICON[k] || ''}</svg>`;
const grade = v => v >= 80 ? 'A' : v >= 65 ? 'B' : v >= 45 ? 'C' : v >= 32 ? 'D' : 'E';
// 팀 엠블럼: img/emblems.png(5칸 × 2줄, TEAMS 순서). 없는 팀이면 팀 색 동그라미에 첫 글자
function emb(T, cls = ''){
  const ctr = T.key === 'center' || (typeof CENTER !== 'undefined' && CENTER && T.short === CENTER.short);
  if(ctr && CENTER && CENTER.embImg) return `<span class="emb pic ${cls}" style="--tc:${T.color};background-image:url(${CENTER.embImg})" aria-hidden="true"></span>`;   // 사용자가 넣은 엠블럼 사진
  const i = ctr ? (CENTER && CENTER.emblem != null ? CENTER.emblem : -1) : typeof TEAMS !== 'undefined' ? TEAMS.findIndex(x => x.key === T.key || x.short === T.short) : -1;
  const twf = T.twf || (/^tw(\d+)$/.exec(T.key || '') || [])[1];   // 도전의 탑 30개 팀: img/tower-emb.webp (6칸 × 5줄, 층 순서)
  if(twf >= 1 && twf <= 30) return `<span class="emb tw ${cls}" style="--tc:${T.color};background-position:${((twf - 1) % 6) * 20}% ${Math.floor((twf - 1) / 6) * 25}%" aria-hidden="true"></span>`;
  if(i >= 0 && i < 10) return `<span class="emb img ${cls}" style="--tc:${T.color};background-position:${(i % 5) * 25}% ${Math.floor(i / 5) * 100}%" aria-hidden="true"></span>`;
  return `<span class="emb ${cls}" style="--tc:${T.color}" aria-hidden="true">${esc(T.short[0])}</span>`;
}
// 화면 보며 하기에서는 키보드·명령 칸 안내 문장을 빼고 보여 줌 (소리와 글로 하기 화면 정의는 그대로)
const KEY_HINT = /점\(\.\)|\d번은 다음|번 키|숫자 키|\d+번째 탭|탭 \d+개 중|위 글을 한 줄씩|\d번을 누르세요/;
const skClean = q => String(q || '').replace(/명령 칸에 적고 입력을/g, '아래 칸에 적고 확인을').split(/(?<=[.?!])\s+/).filter(x => x && !KEY_HINT.test(x)).join(' ');
// 질문을 '공격·수비 띠 + 가장 중요한 질문 + 나머지 설명'으로 나눔
function skQ(q){
  const qs = skClean(q).split(/(?<=[.?!])\s+/).filter(Boolean);
  if(qs.length < 2) return { chip:'', main: qs[0] || '', sub:'' };
  const f = qs[0].replace(/\.$/, ''), side = /수비/.test(f) ? 'def' : /공격/.test(f) ? 'off' : '';
  if(side || f.length <= 14) return { chip: f, side, main: qs[qs.length - 1], sub: qs.slice(1, -1).join(' ') };
  return { chip:'', main: qs[qs.length - 1], sub: qs.slice(0, -1).join(' ') };
}
const isGame = S => !!(S && S.board && typeof G !== 'undefined' && G);

/* ---------- 틀 ---------- */
function skinInit(){
  if(SK.el) return;
  const el = document.createElement('div'); el.id = 'sk';
  el.innerHTML = '<div class="sk-top" id="skTop"></div><div class="sk-stage" id="skStage" hidden></div><div class="sk-tick" id="skTick" hidden></div><main class="sk-body" id="skBody"></main>';
  document.body.insertBefore(el, $('#dlg'));
  const sh = document.createElement('div'); sh.id = 'skSheet'; sh.hidden = true; document.body.insertBefore(sh, $('#dlg'));
  SK.el = el;
  document.addEventListener('click', skinClick);
  document.addEventListener('input', e => { if(e.target && e.target.id === 'skPow' && SK.pc){ SK.pc.w = Number(e.target.value); skinBody(); } });
  document.addEventListener('submit', e => {
    if(!e.target || e.target.id !== 'skForm') return;
    e.preventDefault(); const inp = $('#skIn'), v = inp ? inp.value : ''; if(inp) inp.value = ''; textCmd(v);
  });
  document.addEventListener('keydown', e => {
    // 창(메모·점수표)이 열려 있으면 Esc·점·백스페이스는 창만 닫음
    if(SK.sheet && !SK.tm && ['Escape', '.', 'Backspace', 'Decimal'].includes(e.key) && !(e.target && e.target.closest && e.target.closest('input, textarea'))){ e.preventDefault(); e.stopPropagation(); skinSheetClose(); return; }
    if(!SK.tm) return;
    if(e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); e.stopPropagation(); timingTap(); }
    else if(/^[0-9.]$/.test(e.key) || e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); }   // 타이밍을 재는 동안 다른 키는 받지 않음
  }, true);
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if(VIEW.gfx) skFit(); });
  // 화면 크기가 바뀌면 다시 맞춤
  let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if(VIEW.gfx) skFit(); }, 80); });
}
function skinRender(S){
  skinInit();
  const root = document.documentElement, game = isGame(S);
  root.classList.toggle('sk-game', game);
  root.classList.toggle('sk-menu', !game);
  root.dataset.skind = S.kind || '';   // 화면마다 배경 그림을 고르는 데 씀 (skin-club.css 등)
  const scene = S.kind === 'cr-talk' ? null : S.scene;   // 대화 장면은 그림판 대신 배경 그림 위에 사람을 세움(skin-career.js crTalk)
  root.classList.toggle('sk-scene', !game && !!scene);
  root.classList.toggle('sk-hero', !game && !!S.hero);
  const st = $('#skStage');
  if(typeof GX !== 'undefined'){
    GX.hud = true;
    if(game){ SK.pre = GX.lastSnap; st.hidden = false; GX.host = st; gfxRender(G, UI.lastFx || [], UI.lastLines || [], UI.lastEv || []); UI.lastFx = []; UI.lastLines = []; UI.lastEv = []; }
    else if(scene){ st.hidden = false; GX.host = st; gfxScene(st, scene); }
    else { st.hidden = true; GX.scene = null; }
  }
  let ov = $('#skOv'); if(!ov){ ov = document.createElement('div'); ov.id = 'skOv'; ov.className = 'sk-ov'; } if(ov.parentNode !== st) st.appendChild(ov);
  // 결과를 보여 주기 전(뜸 들이는 동안)에는 점수판을 공을 던지기 전 상태로 (아웃·점수가 미리 바뀌지 않게)
  const hold = game && root.classList.contains('hold') && SK.pre && SK.pre.at === G.at;
  ov.innerHTML = game ? skOvHTML(S, hold) : '';
  if(game) playBallFlash();
  $('#skTop').innerHTML = game ? '' : topHTML(S);
  $('#skTop').hidden = game;
  const tk = $('#skTick'); tk.hidden = !game; tk.innerHTML = game ? tickHTML(S) : '';
  skinBody();
  // 다른 화면으로 가면 열어 둔 창(메모·점수표)은 닫음
  if(SK.sheet && (SK.sheetMake !== UI.make || (SK.sheet === 'note' && !UI.note))) skinSheetClose(true);
  if(typeof skSlide === 'function') skSlide(String(UI.make && UI.make.name) + '|' + (S.kind || '') + '|' + (S.title || ''));
  if(typeof skFxWatch === 'function') skFxWatch();
}
function skinBody(){
  const S = UI.S; if(!S || !SK.el) return;
  const game = isGame(S);
  const key = String(UI.make && UI.make.name) + '|' + skClean(S.q) + '|' + (S.ti ?? '');
  if(key !== SK.pgKey){ SK.pgKey = key; SK.pgi = S.kind === 'log' ? 1e9 : 0; }
  const body = $('#skBody');
  body.className = 'sk-body ' + (game ? 'deck' + (S.kind ? ' k-' + S.kind : '') + (S.sub ? ' sub' : '') : 'menu' + (S.kind ? ' k-' + S.kind : ''));
  body.innerHTML = game ? deckHTML(S) : menuHTML(S);
  if(game) duoBarRefresh();   // 한 팀으로 둘이: 받은 귀띔을 질문 자리에 (duo.js)
  if(SK.tm && SK.tm.pad && !SK.tm.done) body.appendChild(SK.tm.pad);   // 타이밍을 재는 중에 다시 그려도 스윙 단추는 그대로
  skFit(); requestAnimationFrame(() => skFit());   // 그림판·글꼴 크기가 자리 잡은 뒤 한 번 더 맞춤
  if(!game && (S.focusCmd || (S.onText && !S.input)) && !('ontouchstart' in window)) setTimeout(() => { const i = $('#skIn'); if(i) i.focus(); }, 30);
}

/* ---------- 한 화면에 맞추기 ----------
   조작판·메뉴가 넘치면 단계(f1 설명 줄이기 → f2 칸 좁히기 → f3 열 늘리기·더 작게)를 차례로 붙이고,
   쪽 넘기기 상자(.pg)는 남은 높이에 들어가는 줄만 보여 줌 */
function skFit(){
  const body = $('#skBody'); if(!body || !VIEW.gfx) return;
  // 넘침: 본문이 넘치거나, 칸 안의 글이 잘림
  const over = () => body.scrollHeight > body.clientHeight + 1 || [...body.querySelectorAll('.tile, .bt, .card, .gc, .vn')].some(e => e.scrollHeight > e.clientHeight + 8)   // 안쪽 여백만큼 겹치는 것은 괜찮음
    || [...body.querySelectorAll('.tiles.split .tile')].some(e => e.scrollHeight > e.clientHeight + 1);   // 가운데 정렬 칸은 위아래로 반씩 넘쳐 잘리므로 조금만 넘쳐도 줄임 (12-23: 확률 숫자가 잘림)
  ['f1', 'f2', 'f3'].forEach(c => body.classList.remove(c));
  body.classList.add('fitting');   // 쪽 넘기기 상자는 잠깐 가장 작게 (다른 것들이 들어가는지 먼저 봄)
  for(const c of ['f1', 'f2', 'f3']){ if(!over()) break; body.classList.add(c); }
  // 경기 화면이 그래도 넘치면(좁은 폰 + 큰 글꼴): 그림판과 알림 글 칸을 줄여 단추 자리를 냄 (12-23 사용자: 큰 글씨에서 타격 화면이 스크롤됨)
  const H = document.documentElement; H.classList.remove('sq');
  if(H.classList.contains('sk-game') && over()) H.classList.add('sq');
  body.classList.remove('fitting');
  // 칸이 좁아 단추 이름이 잘리면: 1단계 세기 막대를 빼고 그림 칸과 글씨를 줄임, 2단계 그림 칸도 뺌 (이름이 먼저)
  const sp = body.querySelector('.tiles.split');
  if(sp){ sp.classList.remove('t1', 't2'); const cut = () => [...sp.querySelectorAll('.th b, .mn > span')].some(e => e.scrollWidth > e.clientWidth + 1);
    for(const c of ['t1', 't2']){ if(!cut()) break; sp.classList.add(c); } }
  // 단추 설명이 한 줄에 다 들어가지 않으면 잘린 글 대신 설명을 뺌 (이름은 그대로, 전체 설명은 aria-label로 읽음)
  body.querySelectorAll('.tiles.split small').forEach(e => { e.hidden = false; if(e.scrollWidth > e.clientWidth + 1) e.hidden = true; });
  const legs = [...body.querySelectorAll('.tiles.split .cleg')]; legs.forEach(e => e.classList.remove('num'));
  if(legs.some(e => e.scrollWidth > e.clientWidth + 1)) legs.forEach(e => e.classList.add('num'));   // 하나라도 이름까지 안 들어가면 모두 숫자만 (카드끼리 모양을 맞춤)
  // 숫자만 남으면 질문 옆에 색 점 설명을 한 번만 (모든 카드의 이름이 같을 때만, 머리줄이 넘치면 뺌)
  const head = body.querySelector('.dk-head'), nums = [...body.querySelectorAll('.tiles.split .cleg.num')];
  head?.querySelector('.ckey')?.remove();
  const names = l => [...l.children].map(e => e.dataset.n).join('|');
  if(head && nums.length && nums.every(l => names(l) === names(nums[0]))){
    const q = head.querySelector('.dk-q'), h0 = q ? q.offsetHeight : 0;
    head.insertAdjacentHTML('beforeend', `<span class="ckey" aria-hidden="true">${[...nums[0].children].map(e => `<span style="--dc:${e.style.getPropertyValue('--dc')}">${esc(e.dataset.n)}</span>`).join('')}</span>`);
    if(head.scrollWidth > head.clientWidth + 1 || (q && q.offsetHeight > h0 + 1)) head.querySelector('.ckey').remove();   // 질문이 두 줄로 밀리면 뺌
  }
  body.querySelectorAll('.pg').forEach(paginate);
  body.classList.toggle('scroll', over());   // 그래도 넘치면(아주 작은 화면) 마지막 수단으로 스크롤
  if(/[?&]dbgfit=1/.test(location.search)){ let d = document.getElementById('dbgfit'); if(!d){ d = document.createElement('pre'); d.id = 'dbgfit'; d.style.cssText = 'position:fixed;left:0;bottom:0;z-index:99999;background:#000;color:#0f0;font:10px monospace;margin:0;padding:2px;max-width:100%;white-space:pre-wrap;pointer-events:none'; document.body.appendChild(d); }
    d.textContent = `body ${body.className} | html.sq ${document.documentElement.classList.contains('sq')} | b ${body.scrollHeight}/${body.clientHeight} | ` + [...body.querySelectorAll('.tiles.split .tile')].map(e => e.scrollHeight + '/' + e.clientHeight).join(' '); }
}
function paginate(pg){
  const rows = [...pg.querySelectorAll('.pg-r')], nav = pg.querySelector('.pg-nav');
  rows.forEach(r => { r.hidden = false; }); if(nav) nav.hidden = true;
  if(!rows.length) return;
  const top = pg.getBoundingClientRect().top, H = pg.clientHeight;
  const last = rows[rows.length - 1].getBoundingClientRect();
  if(last.bottom - top <= H + 1){ SK.pgn = 1; return; }
  if(nav) nav.hidden = false;
  const avail = H - (nav ? nav.offsetHeight + 6 : 0), head = rows[0].getBoundingClientRect().top - top;
  const pages = []; let start = 0, base = rows[0].getBoundingClientRect().top;
  rows.forEach((r, i) => { const b = r.getBoundingClientRect(); if(i > start && b.bottom - base + head > avail){ pages.push([start, i]); start = i; base = b.top; } });
  pages.push([start, rows.length]);
  const p = clamp(SK.pgi, 0, pages.length - 1); SK.pgi = p; SK.pgn = pages.length;
  rows.forEach((r, i) => { r.hidden = i < pages[p][0] || i >= pages[p][1]; });
  if(nav) nav.querySelector('.pg-no').textContent = `${p + 1} / ${pages.length}`;
  if(nav){ nav.querySelector('[data-d="-1"]').disabled = p === 0; nav.querySelector('[data-d="1"]').disabled = p === pages.length - 1; }
}
const pgNav = () => `<div class="pg-nav" hidden><button type="button" class="pg-b" data-sk="pg" data-d="-1" aria-label="앞 쪽">${skIco('back')}</button><span class="pg-no"></span><button type="button" class="pg-b" data-sk="pg" data-d="1" aria-label="다음 쪽">${skIco('next1')}</button></div>`;
// 표: [{ title, cols, rows:[{ cells, team }], hiTeam, foot }]
function tableHTML(tabs){
  const out = [];
  tabs.forEach(t => {
    if(t.title && tabs.length > 1) out.push(`<tr class="pg-r sec"><th colspan="${t.cols.length}">${esc(t.title)}</th></tr>`);
    out.push(`<tr class="pg-r hd">${t.cols.map((c, i) => `<th class="c${i}">${esc(c)}</th>`).join('')}</tr>`);
    t.rows.forEach(r => {
      const T = r.team && typeof teamInfo === 'function' ? teamInfo(r.team) : null;
      out.push(`<tr class="pg-r${r.me || (T && r.team === t.hiTeam) ? ' mine' : ''}">${r.cells.map((c, i) => `<td class="c${i}">${i === 1 && T ? emb(T, 'sm') : ''}${esc(c)}</td>`).join('')}</tr>`);
    });
    if(t.foot) out.push(`<tr class="pg-r ft"><td colspan="${t.cols.length}">${esc(t.foot)}</td></tr>`);
  });
  return `<div class="pg panel tbl"><table class="st">${out.join('')}</table>${pgNav()}</div>`;
}
// 글 목록(쪽 넘기기)
function listHTML(lines, cls = ''){
  return `<div class="pg panel lst ${cls}"><div class="lst-in">${lines.map(l => { const s = l.s || l; return `<p class="pg-r${l.k ? ' k-' + l.k : ''}${/^\S+\.$/.test(s) && s.length < 10 ? ' sec' : ''}">${esc(s)}</p>`; }).join('')}</div>${pgNav()}</div>`;
}

/* ---------- 경기 화면: 그림 위 점수판·선수 상자 ---------- */
// 결과가 나오면(뜸 들이기 끝) 점수판만 지금 상태로 다시 그림
function skinHudRefresh(){
  const ov = $('#skOv'); if(!ov || !VIEW.gfx || !G || !isGame(UI.S)) return;
  ov.innerHTML = skOvHTML(UI.S, false);
  if(G.over) skinBody();   // 경기 끝: 뜸 들이기가 끝난 뒤에 경기 끝 단추를 그림
}
// 그림 위 점수판·선수 상자·경기 끝 카드·날씨 아이콘. 명장면 다시 보기(highlights.js)는 그 장면의 점수판만
function skOvHTML(S, hold){
  const hl = typeof hlView === 'function' ? hlView(S) : null, X = hl || (hold ? SK.pre : G);
  return hudHTML(X) + (hl ? '' : plateHTML() + (G.over && !hold ? finalCardHTML() : '')) + (typeof wxHudHTML === 'function' ? wxHudHTML(X) : '');
}
// 아래 조작판에 '더 보기' 단추가 있으면 점수판의 메뉴(≡) 단추는 두지 않음 (같은 메뉴를 여는 단추가 두 개가 되지 않게)
const hasMore = () => !!(UI.S && (UI.S.opts || []).some(o => !o.hide && /^더 보기/.test(o.t)));
function hudHTML(X = G){
  const [A, H] = X.teams, b = X.bases;
  const lamp = (n, max, c) => Array.from({ length:max }, (_, i) => `<i class="${i < n ? 'on ' + c : ''}"></i>`).join('');
  const tm = (T, i) => `<span class="sb-t${!X.over && (i === 0) === X.top ? ' bat' : ''}">${emb(T)}<b>${runsOf(T)}</b></span>`;
  const base = (x, y, on) => `<rect x="${x - 5.5}" y="${y - 5.5}" width="11" height="11" transform="rotate(45 ${x} ${y})" class="${on ? 'on' : ''}"/>`;
  return `<div class="sb"><button type="button" class="sb-main" data-sk="box" aria-label="점수표 보기">
      ${tm(A, 0)}<span class="sb-inn">${X.over ? '끝' : `${X.inning}<small>${X.top ? '▲' : '▼'}</small>`}</span>${tm(H, 1)}
      <svg class="sb-dia" viewBox="0 0 44 34" aria-hidden="true">${base(32, 18, b[0] != null)}${base(22, 8, b[1] != null)}${base(12, 18, b[2] != null)}</svg>
      <span class="sb-cnt"><span><em>B</em>${lamp(X.balls, 3, 'g')}</span><span><em>S</em>${lamp(X.strikes, 2, 'y')}</span><span><em>O</em>${lamp(X.outs, 2, 'r')}</span></span>
    </button>${typeof NET !== 'undefined' && NET.on ? `<button type="button" class="sb-btn" data-sk="talk" aria-label="채팅과 음성 대화">${skIco('chat')}</button>` : ''}${hasMore() ? '' : `<button type="button" class="sb-btn" data-sk="menu" aria-label="메뉴">${skIco('menu')}</button>`}</div>`;
}
// 투수 상자(왼쪽 위)·타자 상자(오른쪽 아래). 누르면 능력치와 공 자취
function plateHTML(){
  if(!G || G.over || G.pre) return '';
  const B = curBatter(G), P = curPitcher(G), bi = batIdx(G), fi = 1 - bi, s = B.st;
  const left = Math.round(clamp(1 - P.load / P.sta, 0, 1) * 100), col = left > 60 ? 'g' : left > 30 ? 'y' : 'r';
  const ownB = ownTeam(bi);
  const face = (X, ti) => typeof playerFace === 'function' ? playerFace(X, G.teams[ti].key, 'np-f') : emb(G.teams[ti], 'sm');   // 선수마다 정해진 얼굴(팀 모자)
  return `<button type="button" class="np np-p" data-sk="stats" aria-label="투수 ${esc(P.name)} 능력치 보기">${face(P, fi)}<span class="np-tx"><small>투수 · ${P.hand === 'L' ? '좌' : '우'} · ${P.n}구</small><b>${esc(P.name)}${P.nick ? ` <i class="nick">${esc(P.nick)}</i>` : ''}</b><span class="sta ${col}"><i style="width:${Math.max(4, left)}%"></i></span></span></button>
    <button type="button" class="np np-b" data-sk="stats" aria-label="타자 ${esc(B.name)} 능력치 보기">${face(B, bi)}<span class="np-tx"><small>${batTeam(G).bi + 1}번 · ${B.hand === 'L' ? '좌타' : '우타'}${B.cond && (ownB || B.seen) ? ` <em class="${B.cond > 0 ? 'up' : 'dn'}">${B.cond > 0 ? '▲' : '▼'}</em>` : ''}</small><b>${esc(B.name)}${B.nick ? ` <i class="nick">${esc(B.nick)}</i>` : ''}</b><span class="np-st">${s.ab}타수 ${s.h}안타${s.hr ? ` · ${s.hr}홈런` : ''}</span></span></button>`;
}
// 결과 한 줄: 뜸 들이는 동안은 앞부분(투구 설명)만
// 판정 과정 보기를 끈 화면에서는 문장 끝의 '(공 위치 주사위 6)' 같은 주사위 숫자를 빼고 보여 줌 (화면 보며 하기 결과 줄만. 읽는 글은 그대로)
const noDice = s => SET.dice ? s : String(s).replace(/\s*\([^()]*주사위[^()]*\)/g, '');
function tickHTML(S){
  const L = (S.kind === 'roster' || S.kind === 'log' ? [] : (S.say || [])).filter(l => l.k !== 'd' || SET.dice).slice(-2);
  if(!L.length) return `<p class="dim">${esc(G.over ? situation(G) : `${halfName(G)} · ${batTeam(G).short} 공격`)}</p>`;
  return L.map(l => `<p class="${l.k ? 'k-' + l.k : ''}${l.after ? ' after' : ''}${l.tail ? ' cur' : ''}">${esc(noDice(l.s || l))}${l.tail ? `<span class="tail"> ${esc(noDice(l.tail))}</span>` : ''}</p>`).join('');
}
// 점수표 (이닝별 점수 · 안타 · 실책)
function lineScoreHTML(){
  const n = Math.max(G.innings, G.inning, ...G.teams.map(T => T.R.length));
  const cols = Array.from({ length:n }, (_, i) => i);
  const played = ti => ti === 0 ? G.inning : (G.top && !G.over ? G.inning - 1 : G.inning);
  const row = (T, ti) => `<tr><th>${emb(T, 'sm')}${esc(T.short)}</th>${cols.map(i => `<td>${i < played(ti) ? (T.R[i] || 0) : ''}</td>`).join('')}<td class="r">${runsOf(T)}</td><td>${T.H}</td><td>${T.E}</td></tr>`;
  return `<div class="ls-wrap"><table class="ls"><thead><tr><th></th>${cols.map(i => `<th>${i + 1}</th>`).join('')}<th class="r">R</th><th>H</th><th>E</th></tr></thead><tbody>${G.teams.map(row).join('')}</tbody></table></div>`;
}
// 지금 상황: 다이아몬드 위 주자 이름, 볼카운트, 아웃, 타자·투수
function situationHTML(){
  const T = batTeam(G), b = G.bases, B = curBatter(G), P = curPitcher(G);
  const rn = k => b[k] != null ? `<span class="rn on">${esc(T.bat[b[k]].name)}</span>` : '<span class="rn">비어 있음</span>';
  const lamp = (n, max, c) => Array.from({ length:max }, (_, i) => `<i class="${i < n ? 'on ' + c : ''}"></i>`).join('');
  return `<div class="situ"><div class="situ-dia"><div class="b2">2루 ${rn(1)}</div><div class="b3">3루 ${rn(2)}</div><div class="b1">1루 ${rn(0)}</div>
      <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 88 88 50 50 12 12 50Z" fill="#2e9b3e" stroke="#fff" stroke-width="2"/>${[[88, 50, 0], [50, 12, 1], [12, 50, 2]].map(([x, y, k]) => `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" transform="rotate(45 ${x} ${y})" fill="${b[k] != null ? '#ffcf33' : '#fff'}" stroke="#0d3f8f" stroke-width="2"/>`).join('')}<path d="M44 84h12v6l-6 6-6-6z" fill="#fff"/></svg></div>
    <div class="situ-cnt"><span><em>B</em>${lamp(G.balls, 3, 'g')}</span><span><em>S</em>${lamp(G.strikes, 2, 'y')}</span><span><em>O</em>${lamp(G.outs, 2, 'r')}</span></div>
    <div class="situ-vs"><span>${emb(T, 'sm')}<small>타자</small><b>${esc(B.name)}</b><em>${esc(batterLine(B))}</em></span><span>${emb(fieldTeam(G), 'sm')}<small>투수</small><b>${esc(P.name)}</b><em>${P.n}구</em></span></div></div>`;
}

/* ---------- 조작판 (경기 화면 아래) ---------- */
const MINOR = /더 보기|지금 상황|맡기기|노림수|사인대로|수비 위치|투수 상태|작전:|지난 공 그대로|돌아가기/;
function deckHead(S, noSub = false){
  const q = skQ(S.q); if(noSub) q.sub = '';
  return `<div class="dk-head">${S.back ? `<button type="button" class="rb" data-sk="back" aria-label="뒤로">${skIco('back')}</button>` : ''}
    ${q.chip ? `<span class="chip ${q.side || ''}">${esc(q.chip)}</span>` : ''}<div class="dk-q"><b>${esc(q.main)}</b>${q.sub ? `<small>${esc(q.sub)}</small>` : ''}</div></div>`;
}
// 경기 기록 (조작판 가운데 남는 자리): 지난 결과를 최근 것부터 아래로. 지금 결과(위 한 줄·뜸 들이는 중)는 빼서 미리 보이지 않게
function playLogHTML(S){
  if(!G || G.pre) return '';
  const now = (S.say || []).map(l => String(l.s || l).slice(0, 18));
  const lines = G.log.filter(l => 'ric'.includes(l.k) && !now.some(h => h && l.s.startsWith(h))).slice(-14);
  if(!lines.length) return '<div class="dk-log"></div>';
  return `<div class="dk-log" aria-hidden="true">${lines.map(l => `<p class="k-${l.k}">${esc(l.s)}</p>`).join('')}</div>`;
}
function deckHTML(S){ return duoBarHTML() + deckHTML0(S); }   // 한 팀으로 둘이면 맨 위에 두 사람과 차례 띠 (duo.js)
function deckHTML0(S){
  const notes = S.note ? `<div class="dk-note">${S.note.map(l => `<p>${esc(l)}</p>`).join('')}</div>` : '';
  if(S.kind === 'pitch' && !G.over) return deckHead(S, true) + pitchDeck(S);
  if((S.kind === 'bat' || S.kind === 'bat-sub') && !G.over) return deckHead(S, true) + batDeck(S);   // 화면 보며 하기는 글 중계 기록을 따로 두지 않음 (결과는 위 한 줄과 그림으로)
  if(S.kind === 'du-wait') return duoWaitDeck(S);
  if(S.kind === 'du-pass') return duoPassDeck(S);
  if(S.kind === 'roster') return deckHead(S) + rosterHTML(S.ti) + optsHTML(S, true);
  if(S.kind === 'log') return deckHead(S) + listHTML(S.say || [], 'log') + optsHTML(S, true);
  // 그 밖의 경기 화면: 위에 질문, 가운데 지난 기록(남는 자리), 아래쪽 엄지 닿는 곳에 단추
  // 마지막 타구의 결과를 보여 주기 전(뜸 들이는 동안)에는 경기 끝 화면을 미리 보이지 않음 (끝나면 skinHudRefresh가 다시 그림)
  if(G.over && document.documentElement.classList.contains('hold')) return '';
  if(G.over && typeof endDeckHTML === 'function') return endDeckHTML(S) + notes;   // 경기 끝: 점수 카드는 그림 위, 아래는 줄 점수표와 같은 크기 단추
  const mid = G.over ? resultBanner() + lineScoreHTML() : '';
  return deckHead(S, !G.over && !G.pre && !S.sub) + mid + notes + (S.grid ? gridHTML(S) : optsHTML(S, true));
}
// 명단: 타자(오늘 기록)와 투수
function rosterHTML(ti){
  const T = G.teams[ti], own = ownTeam(ti), d = detailed(G);
  const g = v => own ? v : grade(v);
  const rows = T.bat.map((b, i) => ({ cells: d ? [i + 1, b.name, POS[b.pos], `${b.st.ab}-${b.st.h}`, g(b.con), g(b.pow), g(b.spd)] : [i + 1, b.name, POS[b.pos], `${b.st.ab}-${b.st.h}`, b.st.hr || 0, b.st.rbi || 0, b.st.bb || 0] }));
  const prow = T.pit.map((p, i) => ({ cells:[i === T.pi ? '지금' : p.used ? '던짐' : '', p.name, p.hand === 'L' ? '좌' : '우', `${p.n || 0}구`, g(p.ctl), g(p.stf), g(p.sta)] }));
  const tabs = [{ title:'타자', cols: d ? ['', '타자', '자리', '타수-안타', '컨택', '파워', '주력'] : ['', '타자', '자리', '타수-안타', '홈런', '타점', '볼넷'], rows }];
  if(d) tabs.push({ title:'투수', cols:['', '투수', '손', '투구', '제구', '구위', '체력'], rows: prow });
  return tableHTML(tabs);
}
// 선택지 아이콘
function optIcon(o){
  const t = o.t;
  // 수비 위치·작전처럼 뜻이 분명한 선택지는 전용 선 아이콘
  const k0 = /^내야 전진/.test(t) ? 'inDn' : /^내야 후진/.test(t) ? 'inUp' : /^내야 보통/.test(t) ? 'inMid' : /^외야 전진/.test(t) ? 'ofDn' : /^외야 후진/.test(t) ? 'ofUp' : /^외야 보통/.test(t) ? 'ofMid'
    : /^직구 계열/.test(t) ? 'fast' : /^변화구 노리/.test(t) ? 'curve' : /노리지 않/.test(t) ? 'take' : /^설정/.test(t) ? 'gear' : /맡기기$/.test(t) ? 'next'
    : /^준비|^다 됐어요/.test(t) ? 'check' : /^추천 타순/.test(t) ? 'star' : /순서 바꾸기|투수 바꾸기/.test(t) ? 'swap' : /벤치 선수/.test(t) ? 'sub' : /상대 팀 보기|신중하게/.test(t) ? 'take'
    : /상태 듣기/.test(t) ? 'hear' : /^아무 팀/.test(t) ? 'dice' : /만들기$/.test(t) ? 'plus' : /^(돌아가기|뒤로$)/.test(t) ? 'back' : /^연습 경기/.test(t) ? 'ball' : /^쉬기/.test(t) ? 'rest' : /건너뛰기/.test(t) ? 'next' : '';
  const OPK = { inDn:'inDn', inUp:'inUp', inMid:'inMid', ofDn:'ofDn', ofUp:'ofUp', ofMid:'ofMid', fast:'fast', curve:'curve', take: /노리지 않/.test(t) ? 'nope' : 'look', next: /맡기기$/.test(t) ? 'auto' : '', check:'check', star:'star', swap: /투수 바꾸기/.test(t) ? 'pswap' : 'swap', sub:'sub' };
  const LFK = { gear:'gear', rest:'rest', dice:'dice', ball: /^연습 경기/.test(t) ? 'practice' : '', next: /건너뛰기/.test(t) ? 'skip' : '' };
  if(OPK[k0]) return opIco(OP_I[OPK[k0]]);
  if(LFK[k0]) return lifeIco(LIFE_I[LFK[k0]], 'pico');
  if(k0) return skIco(k0);
  const k = /^강하게|풀스윙/.test(t) ? 'power' : /^맞히기/.test(t) ? 'contact' : /^지켜보기|^지켜/.test(t) ? 'take' : /번트/.test(t) ? 'bunt' : /도루|대주자|히트 앤드 런/.test(t) ? 'run'
    : /^치기|보통 치기|스윙|타자에게|적극|대타/.test(t) ? 'swing' : /노림수|노려/.test(t) ? 'target' : /사인대로|포수/.test(t) ? 'sign' : /수비 위치/.test(t) ? 'field' : /작전|고의|견제|교체/.test(t) ? 'flag'
    : /지난 공/.test(t) ? 'repeat' : /더 보기/.test(t) ? 'more' : /상황/.test(t) ? 'info' : /승부|유인구|던지|공을/.test(t) ? 'ball' : /자동 재생 멈/.test(t) ? 'pause' : /자동 재생/.test(t) ? 'play' : /^다음|끝까지/.test(t) ? 'next'
    : /채팅|음성/.test(t) ? 'chat' : /점수판|기록/.test(t) ? 'list' : /처음 화면|그만하기|나가기/.test(t) ? 'home' : /명단|타자와 투수/.test(t) ? 'list' : '';
  // 조작 아이콘(img/icons-play.png 4칸 × 3줄): 치기·강하게·맞히기·지켜보기 / 번트·도루·노림수·사인(작전) / 수비 위치·고의 볼넷(깃발)·교체·판독(재생)
  // (2026-12 사용자가 그린 그림으로 바꿈: 작전 = 손 신호, 교체 = 둥근 화살표, 판독 = 재생 단추)
  const pi = /투수 교체|불펜/.test(t) ? 10 : /판독/.test(t) ? 11 : k === 'flag' && /교체/.test(t) ? 10 : k === 'flag' && /작전/.test(t) ? 7 : ({ swing:0, power:1, contact:2, take:3, bunt:4, run:5, target:6, sign:7, field:8, flag:9 })[k];
  if(pi != null) return `<span class="pico" style="background-position:${(pi % 4) * 100 / 3}% ${Math.floor(pi / 4) * 50}%" aria-hidden="true"></span>`;
  return k ? skIco(k) : '';
}
// 확률(헛스윙 20% 파울 37% …)을 막대로
// 설명 글에서 "이름 숫자%"를 뽑음 (두 개 이상이거나, 존 확률 하나일 때만)
function pctList(s){
  const out = []; const re = /([가-힣A-Za-z ]{1,10}?)\s?(\d{1,3})%/g; let m;
  while((m = re.exec(s || '')) && out.length < 4){
    const w = m[1].replace(/^(의|은|는|이|가)\s/, '').trim().split(/\s+/);
    const name = /^(이상|이하)$/.test(w[w.length - 1]) && w.length > 1 ? w.slice(-2).join(' ') : w[w.length - 1] === '확률' && /존/.test(m[1]) ? '스트라이크' : w[w.length - 1];
    out.push([name, Number(m[2])]);
  }
  return out.length < 2 && !(out.length === 1 && /존/.test(s)) ? [] : out;
}
// 카드 단추용: 한 줄 막대(나눠 칠함) + 아래 이름과 숫자
function pctBar(s){
  const out = pctList(s); if(!out.length) return '';
  const COL = out.length === 1 ? ['#4f8ff0'] : ['#b8c0cf', '#4f8ff0', '#1fa85a', '#f0a020'];
  return `<span class="cbar">${out.map(([n, v], i) => `<i style="width:${Math.min(100, v)}%;background:${COL[i]}"></i>`).join('')}</span><span class="cleg">${out.map(([n, v], i) => `<span style="--dc:${COL[i]}" data-n="${esc(n)}">${esc(n)} <b>${v}${out.length === 1 ? '%' : ''}</b></span>`).join('')}</span>`;
}
function pctChips(s){
  const out = pctList(s);
  if(!out.length) return '';
  const COL = ['#ff5d6c', '#ffb800', '#22b35a', '#2f8cf0'];
  return `<span class="pct">${out.map(([n, v], i) => `<span class="pr"><span class="pn">${esc(n)}</span><span class="pb"><i style="width:${Math.min(100, v)}%;background:${COL[i]}"></i></span><b>${v}%</b></span>`).join('')}</span>`;
}
const TONE = t => /^강하게|풀스윙|정면 승부|스트라이크로/.test(t) ? 'r' : /^맞히기|유인구/.test(t) ? 'b' : /^지켜|고의|신청하지|받아들이/.test(t) ? 's' : /번트|도루|히트/.test(t) ? 'g' : 'o';
// 간단 모드 수비: 구종(과 익힌 폼)을 단추 줄로 바로 고름 (한 번 누르면 바뀌고, 바꾸기 전까지 그대로 던짐)
function optsHTML(S, game){
  const spt = game && (S.opts || []).find(o => o.key === 'spt' && !o.hide);
  if(!spt || typeof spPick !== 'function') return optsHTML0(S, game);
  const c = spPick(), P = c.P, many = P.forms && P.forms.length > 1;
  const pts = `<div class="pt-row" role="group" aria-label="구종">${P.pitches.map(x => `<button type="button" class="pt${c.t === x.t ? ' on' : ''}" data-sk="spt" data-t="${x.t}" aria-pressed="${c.t === x.t}"><b>${esc(PITCH[x.t].name)}</b><small><i class="g g-${grade(x.g)}">${grade(x.g)}</i>${expVel(P, x.t, 5, c.f)}km</small></button>`).join('')}</div>`;
  const fms = many ? `<div class="seg sp-fm" role="group" aria-label="투구폼">${P.forms.map(x => `<button type="button" class="${c.f === x.f ? 'on' : ''}" data-sk="spf" data-f="${x.f}" aria-pressed="${c.f === x.f}" title="${esc(FORM[x.f].name)}, 익숙함 ${x.g}">${esc(FORM[x.f].short)}</button>`).join('')}</div>` : '';
  const note = spt.note ? `<p class="sp-note">${esc(spt.note)}</p>` : '';
  return `<div class="sp-strip">${pts}${fms}${note}</div>` + optsHTML0({ ...S, opts: S.opts.filter(o => o.key !== 'spt' && o.key !== 'spf') }, game);
}
function optsHTML0(S, game){
  const want = (S.opts || []).filter(o => !o.hide);
  const minor = game ? want.filter(o => o.key === 'status' || MINOR.test(o.t)) : [];
  const major = want.filter(o => !minor.includes(o));
  const n = major.length, cols = n <= 1 ? 1 : n <= 8 ? 2 : 3;
  // 경기 중 고르기: 세기가 있는 단추(강하게·보통·맞히기 / 정면 승부·유인구)는 왼쪽에 센 것부터, 나머지는 오른쪽에 모음
  const lvMain = game ? major.filter(o => LEVEL(o.t)) : [];
  if(lvMain.length >= 2 && lvMain.length < n) return splitHTML(lvMain, major.filter(o => !LEVEL(o.t)), minor);
  const tile = o => {
    const pc = game ? pctChips(o.s) : '';
    return `<button type="button" class="tile t-${TONE(o.t)}" data-sk="opt" data-n="${o.n}">${optIcon(o)}<span class="tx"><b>${esc(o.t)}</b>${pc || (o.s ? `<small>${esc(o.s)}</small>` : '')}</span></button>`;
  };
  return (n ? `<div class="tiles c${cols}" style="--rows:${Math.ceil(n / cols)}">${major.map(tile).join('')}</div>` : '') + minorHTML(minor);
}
const minorHTML = minor => minor.length ? `<div class="minors${minor.length >= 4 ? ' stk' : ''}">${minor.map(o => `<button type="button" class="mn" data-sk="opt" data-n="${o.n}">${optIcon(o)}<span>${esc(o.t.replace(/^작전: /, '작전 · '))}</span></button>`).join('')}</div>` : '';
// 세기: 3 가장 셈(빨강) · 2 보통(주황) · 1 약함(노랑). 세기가 없는 단추는 0
const LEVEL = t => /^강하게|^풀스윙|^정면 승부|^스트라이크로/.test(t) ? 3 : /^보통 치기|^치기$/.test(t) ? 2 : /^맞히기|^유인구/.test(t) ? 1 : 0;
// 설명의 첫 문장만 한 줄로 (단추 안에서 두 줄로 넘어가지 않게). 전체 설명은 단추 이름(aria-label)으로 읽음
const firstSentence = s => String(s || '').split(/(?<=[.!?])\s/)[0];
function splitHTML(main, side, minor){
  const lab = o => esc(o.s ? `${o.t}. ${o.s}` : o.t);
  const big = o => {
    const pc = pctBar(o.s), lv = LEVEL(o.t);
    // 확률이 하나뿐이면(수비) 확률이 없는 첫 문장을 한 줄 더 보여 줌 (빈 칸만 커지지 않게)
    const more = pc && pctList(o.s).length < 2 ? (o.s || '').split(/(?<=[.!?])\s+/).find(x => x && !/%/.test(x)) : '';
    const meter = `<span class="lvl" aria-hidden="true">${[1, 2, 3].map(k => `<i${k <= lv ? ' class="on"' : ''}></i>`).join('')}</span>`;
    return `<button type="button" class="tile lv${lv}" data-sk="opt" data-n="${o.n}" aria-label="${lab(o)}"><span class="th"><span class="icw">${optIcon(o)}</span><b>${esc(o.t)}</b>${meter}</span>${pc || (o.s ? `<small>${esc(firstSentence(o.s))}</small>` : '')}${more ? `<small>${esc(more)}</small>` : ''}</button>`;
  };
  const sm = o => `<button type="button" class="tile sd" data-sk="opt" data-n="${o.n}" aria-label="${lab(o)}"><span class="th"><span class="icw">${optIcon(o)}</span><b>${esc(o.t)}</b></span>${o.s ? `<small>${esc(firstSentence(o.s))}</small>` : ''}</button>`;
  return `<div class="tiles split${main.length < 3 ? ' few' : ''}" style="--rows:${Math.max(main.length, side.length)}"><div class="tcol">${main.map(big).join('')}</div><div class="tcol">${side.map(sm).join('')}${minor.map(o => `<button type="button" class="mn" data-sk="opt" data-n="${o.n}" aria-label="${esc(o.t)}">${optIcon(o)}<span>${esc(o.t.replace(/^작전: /, '작전 · ').replace(/^지금 상황 확인$/, '지금 상황'))}</span></button>`).join('')}</div></div>`;   // 맡기기·더 보기·지금 상황 확인도 오른쪽 아래에 (아래 줄을 따로 두지 않아 자리를 아낌)
}
// 정해진 자리에 놓는 선택지(코스·높이·붙이기)
function gridHTML(S){
  const want = (S.opts || []).filter(o => !o.hide), placed = want.filter(o => o.pos), rest = want.filter(o => !o.pos);
  const rows = placed.length ? Math.max(...placed.map(o => o.pos[0])) + 1 : 0;
  const cells = placed.map(o => `<button type="button" class="gc" style="grid-row:${o.pos[0] + 1};grid-column:${o.pos[1] + 1}" data-sk="opt" data-n="${o.n}"><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</button>`).join('');
  return `<div class="gridz" style="${rows ? `grid-template-rows:repeat(${rows}, minmax(0, 1fr))` : ''}">${cells}</div>${rest.length ? optsHTML({ opts: rest }, true) : ''}`;
}

/* ---------- 정밀 모드 수비: 한 화면에서 고르고 던지기 ---------- */
function pitchDeck(S){
  const P = curPitcher(G), B = curBatter(G), p = picks(), F = fieldTeam(G);
  const key = `${G.at}:${G.seq}:${G.pa}:${G.pitchNo}`;
  if(!SK.pc || SK.pc.key !== key){
    const last = F.lastSel && F.lastSel.k === 'pitch' && P.pitches.some(x => x.t === F.lastSel.t) ? F.lastSel.t : null;
    const keepF = SK.pc && SK.pc.keepF && (P.forms || []).some(x => x.f === SK.pc.keepF) ? SK.pc.keepF : null;
    SK.pc = { key, t: p.pt ? (SK.pc && SK.pc.keepT && P.pitches.some(x => x.t === SK.pc.keepT) ? SK.pc.keepT : last || P.pitches[0].t) : null, r:null, c:null, e:'edge', w:5, f: manyForms(P) ? keepF || mainForm(P) : null };
  }
  const s = SK.pc;
  // 구종 카드
  const pts = p.pt ? `<div class="pt-row">${P.pitches.map(x => `<button type="button" class="pt${s.t === x.t ? ' on' : ''}" data-sk="pt" data-t="${x.t}"><b>${esc(PITCH[x.t].name)}</b><small><i class="g g-${grade(x.g)}">${grade(x.g)}</i>${expVel(P, x.t, s.w, s.f)}km</small></button>`).join('')}</div>` : '';
  // 투구폼 (익힌 폼이 둘 이상일 때만)
  const formSeg = manyForms(P) ? `<span class="seg-l">투구폼</span><div class="seg fm" role="group" aria-label="투구폼">${P.forms.map(x => `<button type="button" class="${s.f === x.f ? 'on' : ''}" data-sk="fm" data-f="${x.f}" title="${esc(FORM[x.f].name)}, 익숙함 ${x.g}">${esc(FORM[x.f].short)}</button>`).join('')}</div>` : '';
  // 스트라이크 존 (가운데 3×3 칸 = 존, 바깥 한 줄 = 빼는 공)
  let zone = '';
  if(p.loc !== 'none'){
    const U = 40, flip = B.hand === 'L' ? -1 : 1;
    let cells = '';
    if(p.loc === 'full'){
      for(let R = 0; R < 5; R++) for(let C = 0; C < 5; C++){
        const inner = R >= 1 && R <= 3 && C >= 1 && C <= 3;
        if(!inner && !p.edge) continue;
        const r = clamp(R - 1, 0, 2), dc = clamp(C - 1, 0, 2), c = dispCol(dc);
        const e = inner ? (r === 1 && c === 1 ? 'in' : 'edgeK') : 'out';
        const sel = s.r === r && s.c === c && (inner ? s.e !== 'out' : s.e === 'out');
        cells += `<rect x="${C * U}" y="${R * U}" width="${U}" height="${U}" class="zc${inner ? ' in' : ' out'}${sel ? ' on' : ''}" data-sk="z" data-r="${r}" data-c="${c}" data-e="${e}"/>`;
      }
    } else {
      for(let r = 0; r < 3; r++) cells += `<rect x="${U}" y="${(r + 1) * U}" width="${3 * U}" height="${U}" class="zc in${s.r === r ? ' on' : ''}" data-sk="z" data-r="${r}" data-e="h"/>`;
    }
    // 이번 타석에 던진 공 자취 (번호)
    const col = l => /스트라이크|헛스윙|삼진/.test(l) ? '#ffcf33' : /볼/.test(l) ? '#3ddc84' : l === '파울' ? '#fff' : /아웃/.test(l) ? '#3fa9ff' : '#ff7a3d';
    const dots = (G.hist || []).map((h, i) => `<g class="zd"><circle cx="${100 + h.x * flip * 60}" cy="${100 - h.y * 60}" r="8" fill="${col(h.l)}"/><text x="${100 + h.x * flip * 60}" y="${104 - h.y * 60}">${i + 1}</text></g>`).join('');
    const selBall = s.r != null ? (() => {
      const cx = p.loc === 'full' ? (dispCol(s.c) + 1.5) * U + (s.e === 'out' ? (dispCol(s.c) - 1) * 0.6 * U : 0) : 100;
      const cy = (s.r + 1.5) * U + (s.e === 'out' && p.loc === 'full' ? (s.r - 1) * 0.6 * U : 0);
      return `<g class="zb"><circle cx="${cx}" cy="${cy}" r="11"/><path d="M${cx - 5} ${cy - 8}q4 8 0 16M${cx + 5} ${cy - 8}q-4 8 0 16"/></g>`;
    })() : '';
    const inside = B.hand === 'L' ? 'right' : 'left';
    zone = `<div class="zone-box"><span class="zl ${inside}">몸쪽</span><span class="zl ${inside === 'left' ? 'right' : 'left'}">바깥쪽</span>
      <svg class="zone" viewBox="0 0 200 200" role="group" aria-label="코스 고르기">${p.edge && p.loc === 'full' ? '<rect x="1" y="1" width="198" height="198" rx="10" class="zring"/>' : ''}
      ${cells}<rect x="40" y="40" width="120" height="120" class="zframe"/><path d="M80 40v120M120 40v120M40 80h120M40 120h120" class="zgrid"/>${dots}${selBall}</svg>
      <span class="zbat ${inside}" aria-hidden="true">${B.hand === 'L' ? '좌' : '우'}타</span></div>`;
  }
  // 붙이는 정도 · 세기
  const center = s.r === 1 && s.c === 1;
  const edgeSeg = p.edge && p.loc === 'full' && s.r != null && !center
    ? `<span class="seg-l">붙이기</span><div class="seg" role="group" aria-label="붙이는 정도">${[['in', '안쪽'], ['edge', '구석'], ['out', '빼기']].map(([e, nm]) => `<button type="button" class="${s.e === e ? 'on' : ''}" data-sk="edge" data-e="${e}" title="${esc(EDGE[e].name)}">${nm}</button>`).join('')}</div>` : '';
  const ws = [3, 5, 8];
  const powUI = !p.pow ? '' : p.pow9
    ? `<label class="pow9"><span>세기 <b>${s.w}</b> · ${esc(POWER[s.w].name)}${s.t ? ` · 약 ${expVel(P, s.t, s.w, s.f)}km` : ''}</span><input id="skPow" type="range" min="1" max="9" step="1" value="${s.w}"></label>`
    : `<span class="seg-l">세기</span><div class="seg pw" role="group" aria-label="세기">${ws.map(w => `<button type="button" class="${s.w === w ? 'on' : ''}" data-sk="pw" data-w="${w}" title="${esc(POWER[w].name)}"><b>${({ 3:'살살', 5:'보통', 8:'전력' })[w]}</b>${s.t ? `<small>${expVel(P, s.t, w, s.f)}</small>` : ''}</button>`).join('')}</div>`;
  const ready = (!p.pt || s.t) && (p.loc === 'none' || s.r != null);
  const sum = [s.f ? FORM[s.f].name : '', s.t ? PITCH[s.t].name : '', s.r != null ? (p.loc === 'full' ? ZONE_NAME[s.r][s.c] + (center ? '' : ' · ' + EDGE[s.e].name) : ['높게', '가운데 높이', '낮게'][s.r]) : (p.loc === 'none' ? '' : '코스를 고르세요'), p.pow ? POWER[s.w].name : ''].filter(Boolean).join(' · ');
  const opt = n => (S.opts || []).find(o => !o.hide && String(o.n) === String(n));
  const util = [5, 6, 7, 8, 9, 0].map(opt).filter(Boolean);
  return `<div class="pc">${pts}${zone}<div class="pc-side">${formSeg}${edgeSeg}${powUI}</div></div>
    <button type="button" class="sk-go" data-sk="throw"${ready ? '' : ' disabled'}>${skIco('ball')}<span><b>던지기</b><small>${esc(sum)}</small></span></button>
    <div class="minors${util.length >= 4 ? ' stk' : ''}">${util.map(o => `<button type="button" class="mn" data-sk="opt" data-n="${o.n}">${optIcon(o)}<span>${esc(o.t.replace(/^작전: .*/, '작전').replace('포수 사인대로 던지기', '포수 사인').replace('수비 위치 바꾸기', '수비 위치').replace('지금 상황 확인', '상황').replace('지난 공 그대로', '지난 공'))}</span></button>`).join('')}</div>`;
}
function pitchThrow(){
  const s = SK.pc, p = picks(); if(!s) return;
  const sel = { k:'pitch' };
  if(p.pt && s.t) sel.t = s.t;
  if(p.loc === 'full' && s.r != null){ sel.r = s.r; sel.c = s.c; if(p.edge) sel.e = s.r === 1 && s.c === 1 ? 'in' : s.e; else if(s.r === 1 && s.c === 1) sel.e = 'in'; }
  if(p.loc === 'height' && s.r != null) sel.r = s.r;
  if(p.pow) sel.w = s.w;
  if(s.f) sel.f = s.f;
  SK.pc.keepT = s.t; SK.pc.keepF = s.f;
  GS.sel = sel; stopAutoPlay(); submit('def', fillPitch(sel), 'click');
}

/* ---------- 정밀 모드 공격 ---------- */
const timingOn = () => !!SET.timing && !(typeof NET !== 'undefined' && NET.on) && G && G.mode === 'detail';
// 당겨치기·밀어치기는 부채꼴 경기장에 타구가 갈 쪽을(왼손 타자면 반대로), 높이는 스트라이크 존의 줄을 칠해 보여 줌
function batIcon(o){
  const svg = s => `<svg class="ico bico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">${s}</svg>`;
  if(o.cls === 'ln'){ const r = Number(o.n) - 1; return svg([0, 1, 2].map(i => `<rect x="5" y="${3.5 + i * 5.8}" width="14" height="5.2" rx="1"${i === r ? ' fill="currentColor"' : ' opacity=".55"'}/>`).join('')); }
  if(o.cls === 'pull' || o.cls === 'oppo'){
    const left = (o.cls === 'pull') === (curBatter(G).hand !== 'L');
    return svg(`<path d="M12 21 3 9.5C5.5 6 8.5 4.5 12 4.5s6.5 1.5 9 5z" opacity=".55"/><path d="${left ? 'M12 21 3 9.5C4.5 7.4 6.300 6 8.300 5.200z' : 'M12 21 21 9.500C19.500 7.400 17.700 6 15.700 5.200z'}" fill="currentColor"/>`);
  }
  return optIcon(o.cls === 'free' ? { t:'치기' } : o);
}
function batDeck(S){
  const want = (S.opts || []).filter(o => !o.hide);
  const top = S.lines ? 3 : 4;   // 높이 세 줄 화면은 1~3이 큰 단추, 4(스윙 세기)는 작은 단추
  const main = want.filter(o => Number(o.n) >= 1 && Number(o.n) <= top);
  const mid = want.filter(o => Number(o.n) > top && Number(o.n) <= 8);
  const util = want.filter(o => [9, 0].includes(Number(o.n)));
  const tmg = timingOn();
  const big = o => {
    const swing = !!o.sw;
    const cls = o.t === '치기' || /^(당겨치기|밀어치기)$/.test(o.t) || o.cls === 'ln' ? 'swing' : /^그냥 치기/.test(o.t) ? 'contact' : /강하게|스윙 세기/.test(o.t) ? 'power' : /맞히기/.test(o.t) ? 'contact' : /지켜/.test(o.t) ? 'take' : 'swing';
    return `<button type="button" class="bt bt-${cls}" data-sk="${tmg && swing ? 'bat' : 'opt'}" data-n="${o.n}">${batIcon(o)}<b>${esc(o.t)}</b>${tmg && swing ? '<em class="tmb">타이밍</em>' : ''}<small>${esc(o.s || '')}</small></button>`;
  };
  return `<div class="bt-grid n${main.length}${S.lines ? ' lines' : ''}">${main.map(big).join('')}</div>
    ${mid.length ? `<div class="bt-mid">${mid.map(o => `<button type="button" class="mid${/걸었음/.test(o.t) ? ' on' : ''}" data-sk="opt" data-n="${o.n}">${optIcon(o)}<span>${esc(o.t.replace('노림수: 없음', '노림수').replace('노림수: ', '노림수 · ').replace('히트 앤드 런: 걸었음', '히트 앤드 런 ✓'))}</span></button>`).join('')}</div>` : ''}
    ${util.length ? `<div class="minors">${util.map(o => `<button type="button" class="mn" data-sk="opt" data-n="${o.n}">${optIcon(o)}<span>${esc(o.t)}</span></button>`).join('')}</div>` : ''}`;
}
/* 타이밍 맞춰 치기: 수비 쪽 공(컴퓨터가 고르거나 둘이 하기에서 먼저 고른 공)의 구속으로 공이 날아오는 시간을 정함.
   공이 홈플레이트에 닿는 순간과 누른 순간의 차이를 -1(빠름)~1(늦음)로 재서 선택에 붙임(tm). 끝까지 누르지 않으면 지켜보기 */
function timingStart(n){
  const o = (UI.S.opts || []).find(x => !x.hide && String(x.n) === String(n)); if(!o) return;
  const def = 1 - batIdx(G);
  if(!GS.pend.def && !needs(def) && !remote(def)) GS.pend.def = aiDefChoice(G);
  const D = GS.pend.def;
  if(!D || D.k !== 'pitch'){ GS.tm = null; choose(n, 'click'); return; }
  const vel = expVel(curPitcher(G), D.t, D.w || 5, D.f), fast = PITCH[D.t].fast;
  const T = clamp(0.5 + (158 - vel) * 0.022, 0.45, 1.25) * (fast ? 1 : 1.08), wind = 0.95;
  const st = $('#skStage');
  const ov = document.createElement('div'); ov.className = 'tmg'; ov.id = 'skTmg';
  ov.innerHTML = `<div class="tmg-lane"><span class="tmg-ring"></span><span class="tmg-ball"></span></div><div class="tmg-msg">투수 와인드업…</div>`;
  st.appendChild(ov);
  const btn = document.createElement('div'); btn.className = 'tmg-pad'; btn.innerHTML = `<button type="button" class="tmg-btn" data-sk="tswing">${skIco('swing')}<b>스윙!</b><small>공이 동그라미에 들어올 때 누르세요 · 누르지 않으면 지켜봅니다</small></button>`;
  $('#skBody').appendChild(btn);
  document.documentElement.classList.add('sk-timing');
  SK.tm = { n, o, mk: UI.make, pad: btn, t0: performance.now(), T, wind, brk: !fast ? (D.t === 'curve' ? 1 : D.t === 'fork' || D.t === 'change' ? 0.6 : 0.8) : 0, side: (D.c ?? 1) - 1, done:false, raf:0 };
  const ball = ov.querySelector('.tmg-ball'), ring = ov.querySelector('.tmg-ring'), msg = ov.querySelector('.tmg-msg');
  const tick = () => {
    const S2 = SK.tm; if(!S2 || S2.done) return;
    const t = (performance.now() - S2.t0) / 1000;
    if(t < S2.wind){ ball.style.opacity = '0'; msg.textContent = t < S2.wind * 0.55 ? '투수 와인드업…' : '던집니다!'; }
    else {
      const k = (t - S2.wind) / S2.T;   // 0: 손을 떠남 · 1: 홈플레이트
      msg.textContent = '';
      const kk = Math.min(k, 1.4), drop = S2.brk ? S2.brk * Math.pow(Math.max(0, kk - 0.55), 2) * 40 : 0;
      ball.style.opacity = '1';
      ball.style.top = `${36 + kk * 46 + drop}%`;
      ball.style.left = `${50 + S2.side * kk * 6 + (S2.brk ? S2.side * drop * 0.2 : 0)}%`;
      ball.style.transform = `translate(-50%, -50%) scale(${0.35 + kk * 1.1})`;
      ring.classList.toggle('hot', Math.abs(k - 1) < 0.12);
      if(k > 1.45){ timingEnd(null); return; }
    }
    S2.raf = requestAnimationFrame(tick);
  };
  SK.tm.raf = requestAnimationFrame(tick);
}
function timingTap(){
  const S2 = SK.tm; if(!S2 || S2.done) return;
  const t = (performance.now() - S2.t0) / 1000;
  const e = t < S2.wind ? -1 : ((t - S2.wind) / S2.T - 1);   // 손을 떠나기 전에 누르면 아주 빠름
  timingEnd(clamp(e * 2.2, -1, 1));
}
function timingEnd(tm){
  const S2 = SK.tm; if(!S2 || S2.done) return;
  S2.done = true; cancelAnimationFrame(S2.raf);
  const ov = $('#skTmg'), msg = ov && ov.querySelector('.tmg-msg');
  const word = tm == null ? '지켜봅니다' : Math.abs(tm) < 0.15 ? '딱 맞았다!' : tm < -0.6 ? '너무 빨랐다' : tm < 0 ? '조금 빨랐다' : tm > 0.6 ? '너무 늦었다' : '조금 늦었다';
  if(msg){ msg.textContent = word; msg.className = 'tmg-msg big ' + (tm == null ? '' : Math.abs(tm) < 0.15 ? 'good' : Math.abs(tm) < 0.4 ? 'ok' : 'bad'); }
  setTimeout(() => {
    SK.tm = null; document.documentElement.classList.remove('sk-timing');
    if(ov) ov.remove(); const pad = $('.tmg-pad'); if(pad) pad.remove();
    if(!G || UI.make !== S2.mk) return;
    if(tm == null){ GS.tm = null; if(GS.batFn) GS.batFn('take')('click'); return; }
    GS.tm = tm; choose(S2.n, 'click');
  }, 520);
}

/* ---------- 메뉴 화면 ---------- */
function topHTML(S){
  const fsOn = typeof FS !== 'undefined' && FS.on(), canFs = typeof isStandalone === 'function' && !isStandalone();
  const CRT = { 'post-br':'포스트시즌', 'setup':'경기 설정', 'lg-home':'리그', 'ar-home':'기록실', 'ar-show': S.title || '기록실', 'cr-shop2':'스포츠 용품점', 'cr-coach':'특별 코치 레슨', 'sc-show':'일정과 결과', 'cr-bag2':'내 가방', 'lg-setup':'새 리그', 'wz-1':'선수 만들기', 'wz-2':'선수 만들기', 'wz-3':'선수 만들기', 'team-pick':'팀 고르기', 'cr-look':'얼굴 꾸미기', 'pl-look':'선수 얼굴 꾸미기', 'as-home':'올스타 휴식기', 'as-derby':'홈런 더비', 'fo-home':'구단 사무실', 'fo-list':'구단 사무실', 'cr-camp':'스프링캠프', 'ct-home':'우리 센터 팀', 'ct-list':'선수 고르기', 'ct-player':'선수 고치기', 'ct-num':'능력치', 'cr-home':'라커룸', 'cr-rival':'라이벌', 'cr-visit':'마을', 'cr-people':'사람 만나기', 'cr-train':'훈련', 'cr-bag':'내 가방', 'cr-info':'내 선수', 'cr-face':'얼굴 고르기', 'cr-log':'업적과 경력', 'cr-game':'오늘 경기' };
  if(/^sg-/.test(S.kind || '') && S.title) CRT[S.kind] = S.title;   // 이야기 화면(career-saga.js)은 화면 정의의 title을 제목으로
  if(S.kind === 'cr-talk') CRT['cr-talk'] = S.saga ? (S.title || '이야기') : S.who === 'gm' ? '연봉 계약' : S.who === 'agent' ? 'FA 시장' : '이벤트!';
  const title = S.hero ? '' : S.onTab ? '설정' : CRT[S.kind] || S.skTitle || menuTitle(S).title;   // 새 화면은 S.skTitle로 제목을 정할 수 있음
  return `<div class="bar">${S.back ? `<button type="button" class="rb" data-sk="back" aria-label="뒤로">${skIco('back')}</button>` : ''}
    <b class="ttl${document.documentElement.dataset.fs === '3' ? (title.length > 13 ? ' long vlong xlong' : title.length > 10 ? ' long vlong' : title.length > 8 ? ' long' : '') : document.documentElement.dataset.fs === '2' ? (title.length > 14 ? ' long vlong' : title.length > 10 ? ' long' : '') : title.length > 17 ? ' long vlong' : title.length > 14 ? ' long' : ''}">${esc(title)}</b>
    ${canFs ? `<button type="button" class="rb b" data-sk="fs" aria-label="${fsOn ? '전체화면 끄기' : '전체화면 켜기'}">${skIco(fsOn ? 'fsx' : 'fs')}</button>` : ''}
    ${S.hero ? `<button type="button" class="rb b" data-sk="menu" aria-label="설정">${uiGlyph('설정')[1]}</button>` : ''}</div>`;
}
// 메뉴 화면 제목: '…입니다.'로 끝나는 첫 문장이 있으면 그것(예: 순위표, 홈런 순위), 없으면 마지막 질문. 나머지 문장은 제목 아래 작은 글
// 제목 고르는 순서: ① '…입니다.'(예: 순위표) ② 맨 앞의 짧은 이름표(예: '세밀하게 고르기.') ③ 묻거나 고르라는 문장 ④ 마지막 문장.
//   안내 문장('나중에 설정에서 바꿀 수 있습니다.')이 제목이 되지 않게 함. 나머지 문장은 제목 아래 질문 줄(msub)
function menuTitle(S){
  const qs = skClean(S.q).replace(/\s*\([^)]*\)/g, '').split(/(?<=[.?!])\s+/).filter(x => x && !/^[(.]/.test(x));   // 괄호 설명은 제목으로 쓰지 않음
  const i = qs.findIndex(x => /입니다\.$/.test(x) && x.length <= 24);
  if(i >= 0) return { title: qs[i].replace(/(이)?입니다\.$/, ''), sub: qs.filter((_, j) => j !== i && !/고르세요|읽어 보세요/.test(qs[j])).join(' ') };
  const rest = j => qs.filter((_, k) => k !== j).join(' ');
  if(qs.length > 1 && qs[0].length <= 12 && !/[다요?]\.?$/.test(qs[0])) return { title: qs[0].replace(/\.$/, ''), sub: rest(0) };
  let q = -1; qs.forEach((x, j) => { if(/\?$|(세요|주세요|할까요|볼까요)\.?$/.test(x)) q = j; });
  if(q >= 0) return { title: qs[q].replace(/\.$/, ''), sub: rest(q) };
  return { title: qs[qs.length - 1] || '손잡다 야구', sub: qs.slice(0, -1).join(' ') };
}
function menuHTML(S){
  const cs = typeof careerSkin === 'function' ? careerSkin(S) : null;   // 선수 육성 화면(skin-career.js)
  if(cs != null) return cs;
  const out = [], q = { sub: menuTitle(S).sub };
  if(S.hero) out.push(`<div class="hero"><div class="hero-art" aria-hidden="true"></div><div class="hero-tx"><div class="logo" aria-hidden="true"><span>손잡다 야구</span></div><h1 class="sr-only">손잡다 야구</h1><span class="kick">듣고 보고 고르는 확률 야구</span></div></div>`);
  if(S.top) out.push(`<div class="mtop">${S.top}</div>`);
  // 질문의 설명 부분(제목 아래 작은 글)
  if(!S.hero && !S.onTab && q.sub) out.push(`<p class="msub">${esc(q.sub)}</p>`);
  if(S.tabs){   // 기록 고르기 탭 + 순위표 (탭을 누르면 바로 그 기록)
    // 타자 기록 한 줄, 투수 기록 한 줄로 나눔 (글씨가 겹치지 않게)
    const ldB = o => `<button type="button" class="${o.key === S.tabs ? 'on' : ''}" data-sk="opt" data-n="${o.n}" aria-pressed="${o.key === S.tabs}">${esc(o.t.replace('세이브와 홀드', '세이브·홀드').replace('평균자책점', '평균자책'))}</button>`;
    const ldO = (S.opts || []).filter(o => !o.hide && o.key), LD_PIT = ['era', 'w', 'svhd', 'k', 'sv', 'hd', 'ip'];
    const ldP = ldO.filter(o => LD_PIT.includes(o.key)), ldH = ldO.filter(o => !LD_PIT.includes(o.key));
    out.push(ldP.length && ldH.length ? `<div class="ld-tabs ld2"><div class="ld-row" style="--n:${ldH.length}"><small>타자</small>${ldH.map(ldB).join('')}</div><div class="ld-row" style="--n:${ldP.length}"><small>투수</small>${ldP.map(ldB).join('')}</div></div>`
      : `<div class="ld-tabs">${ldO.map(ldB).join('')}</div>`);
    out.push(S.table && S.table.length && S.table.some(t => t.rows.length) ? tableHTML(S.table) : `<div class="ar-empty panel">${typeof awardIco === 'function' ? awardIco(1) : ''}<p>${esc((S.say || [])[0] || '아직 기록이 없습니다.')}</p></div>`);
    return out.join('');
  }
  if(/^sg-(found|kid)$/.test(S.kind || '') && typeof fxBanner === 'function') out.push(fxBanner(S));
  if(S.table && S.table.length) out.push(tableHTML(S.table));
  else if(S.say && S.say.length) out.push(S.say.length > 3 || S.say.join('').length > 160 ? listHTML(S.say) : `<div class="say panel">${S.say.map(l => `<p class="${l.k ? 'k-' + l.k : ''}">${esc(l.s || l)}</p>`).join('')}</div>`);
  if(S.note && !S.hero) out.push(`<div class="mnote">${S.note.map(l => `<p>${esc(l)}</p>`).join('')}</div>`);
  if(S.input){
    const buf = UI.codeBuf || '';
    out.push(`<div class="code">${[0, 1, 2, 3].map(i => `<span class="${buf[i] ? 'on' : ''}">${esc(buf[i] || '')}</span>`).join('')}</div>`);
    const keys = (S.opts || []).filter(o => !o.hide);
    out.push(`<div class="keypad">${keys.map(o => `<button type="button" class="key" data-sk="opt" data-n="${o.n}">${esc(o.t)}</button>`).join('')}<button type="button" class="key del" data-sk="back">지우기</button></div>`);
    return out.join('');
  }
  if(S.focusCmd || S.onText) out.push(`<form id="skForm" class="sk-form" autocomplete="off"><input id="skIn" type="${S.secret ? 'password' : 'text'}" maxlength="40" placeholder="${S.secret ? '비밀번호를 적으세요' : '여기에 적으세요'}" enterkeyhint="done" autocapitalize="off" spellcheck="false"><button type="submit" class="gb y">확인</button></form>`);
  if(S.grid) out.push(gridHTML(S));
  else out.push(menuOpts(S));
  return out.join('');
}
function menuOpts(S){
  const want = (S.opts || []).filter(o => !o.hide && !(S.onTab && /^다음 탭:/.test(o.t)));   // 설정 탭은 위 탭 줄로 옮김
  if(!want.length) return '';
  const sets = want.filter(o => /^([^:]{2,24}):\s*(.+)$/.test(o.t)).length;
  const setList = (sets * 2 >= want.length && sets > 0) || !!S.onTab || !!S.list;
  const team = o => typeof TEAMS !== 'undefined' && [...(CENTER ? [centerInfo()] : []), ...TEAMS].find(T => o.t === T.name || o.t.startsWith(T.name + ' ') || o.t.startsWith(T.name + ',') || o.t === T.short);
  const teams = want.filter(team).length >= 4;
  // 돌아가기만 있는 화면(기록 보기 등)은 작은 단추로
  if(want.length === 1 && /돌아가기/.test(want[0].t)) return `<div class="mback"><button type="button" class="gb b" data-sk="opt" data-n="${want[0].n}">${skIco('back')}${esc(want[0].t)}</button></div>`;
  if(typeof pickOpts === 'function'){ const pk = pickOpts(S, want); if(pk) return pk; }   // 고르기 화면은 그림 타일·숫자·야구장 배치 (skin-pick.js)
  let cards = want.map(o => {
    const T = team(o);
    if(teams && T) return `<button type="button" class="card team" style="--tc:${T.color}" data-sk="opt" data-n="${o.n}">${emb(T, 'big')}<span class="tx"><b>${esc(T.name)}</b><small>${esc(o.s || '')}</small></span></button>`;
    const m = /^([^:]{2,24}):\s*(.+)$/.exec(o.t);
    // 설정 목록: 값이 있는 줄은 오른쪽에 값(켬·끔은 스위치), 값이 없는 줄(소리 시험 등)은 오른쪽에 화살표. 모두 같은 줄 모양
    if(setList){
      if(!m) return `<button type="button" class="card row act" data-sk="opt" data-n="${o.n}"><span class="tx"><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span><span class="chev">${skIco('next1')}</span></button>`;
      const v = m[2], on = /^(켬|켜짐)$/.test(v), off = /^(끔|꺼짐|읽지 않음)$/.test(v);
      return `<button type="button" class="card row" data-sk="opt" data-n="${o.n}"><span class="tx"><b>${esc(m[1])}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span><span class="val${on ? ' on' : off ? ' off' : ''}">${on || off ? `<i class="sw${on ? ' on' : ''}"></i>` : esc(v)}</span></button>`;
    }
    const g = uiGlyph(o.t), mi = menuIcon(o.t), it = itemIcon(o.t);
    const ico = mi >= 0 ? `<span class="mico" style="background-position:${(mi % 3) * 50}% ${Math.floor(mi / 3) * 50}%" aria-hidden="true"></span>`
      : it >= 0 ? `<span class="iico" style="background-position:${(it % 5) * 25}% ${Math.floor(it / 5) * 100 / 3}%" aria-hidden="true"></span>`
      : (typeof txtPic === 'function' && txtPic(o.t, S.hero ? 'mico' : 'gico')) || (typeof HUB_PIC !== 'undefined' && menuKey(o.t) !== 'go' && HUB_PIC[menuKey(o.t)] ? hubIco(menuKey(o.t)) : '')
      || (g ? `<span class="gico g-${g[0]}" aria-hidden="true">${g[1]}</span>` : typeof hubIco === 'function' ? hubIco(menuKey(o.t)) : '');   // 맞는 그림이 없어도 모든 단추에 아이콘
    const hs = S.hero && { '컴퓨터끼리 관전':'관전', '설정과 게임 방법':'설정', '홈 화면에 설치하기':'설치하기' }[o.t];   // 큰 글씨에서 잘리지 않게 짧은 이름
    return `<button type="button" class="card${S.hero ? ' hero-c m' + o.n : ''}${S.hero && /이어하기/.test(o.t) ? ' wide pri cont' : ''}" data-sk="opt" data-n="${o.n}"${hs ? ` aria-label="${esc(o.t)}"` : ''}>${ico}<span class="tx"><b>${hs ? `<span class="lf">${esc(o.t)}</span><span class="sh" aria-hidden="true">${esc(hs)}</span>` : esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span></button>`;
  });
  if(S.hero){ const i = want.findIndex(o => /이어하기/.test(o.t)); if(i > 0) cards.unshift(cards.splice(i, 1)[0]); }   // 이어 하기는 맨 앞 큰 단추
  if(S.hero){ const tl = cards.map((c, k) => / cont"/.test(c) ? -1 : k).filter(k => k >= 0), r = tl.length % 3;   // 세로 3칸에서 마지막 줄이 한두 칸만 남으면 그 줄을 꽉 채움
    if(r) tl.slice(-r).forEach(k => { cards[k] = cards[k].replace('class="card hero-c', `class="card ${r === 1 ? 'solo' : 'duo'} hero-c`); }); }
  cards = cards.join('');
  const many = want.length > 6 ? ' many' : '';
  const c1 = !S.hero && !teams && !setList && want.length <= 4 && want.some(o => (o.s || '').length > 14) ? ' c1' : '';   // 설명이 있는 짧은 메뉴는 한 줄에 하나씩 넓게
  return `<div class="cards${S.hero ? ' home' : ''}${teams ? ' teams' : ''}${setList ? ' sets' : ''}${many}${c1}">${cards}</div>`;
}

/* ---------- 창 (메모·점수표·능력치·지금 상황) ---------- */
function skinNote(lines, html, title, kind){
  skinInit();
  if(!html && kind && typeof G !== 'undefined' && G){
    if(kind === 'score'){ html = lineScoreHTML() + `<p class="sh-sit">${esc(situation(G))}</p>`; title = '점수표'; }
    else if(kind === 'who'){ const h = document.createElement('div'); gstatRender(G, h); html = h.innerHTML; title = '타자와 투수'; }
    else if(kind === 'status'){ html = situationHTML(); title = `${halfName(G)} · ${scoreText(G)}`; }
    else if(kind === 'recent'){ html = `<div class="rec">${(lines || []).map(l => `<p>${esc(l)}</p>`).join('')}</div>`; title = '최근 기록'; }
    else if(kind === 'scout' && typeof scoutBatter === 'function'){   // 상대 분석 (감독 모드): 타자 쪽에서 본 존에 약점 칸(빨강)·잘 치는 높이(초록)
      const sc = scoutBatter(G), U = 30, cells = [];
      for(let r = 0; r < 3; r++) for(let c = 0; c < 3; c++){ const weak = r === sc.weak.r && c === sc.weak.c, good = r === sc.strongR; cells.push(`<rect x="${20 + c * U}" y="${10 + r * U}" width="${U}" height="${U}" fill="${weak ? '#ff4d5e' : good ? '#7be39a' : '#1d3f7a'}" stroke="#fff" stroke-width="2"/>`); }
      html = `<div class="scout"><svg viewBox="0 0 130 110" class="sc-z" aria-hidden="true">${cells.join('')}<text x="35" y="108" font-size="9" fill="#47608f" text-anchor="middle">몸쪽</text><text x="95" y="108" font-size="9" fill="#47608f" text-anchor="middle">바깥쪽</text></svg>`
        + `<div class="rec">${(lines || []).map(l => `<p>${esc(l)}</p>`).join('')}</div></div>`;
      title = `상대 분석 · ${sc.name}`;
    }
  }
  const sh = $('#skSheet');
  SK.sheet = html ? 'custom' : 'note'; SK.sheetMake = UI.make;
  if(kind) SK.sheet = 'note';
  sh.innerHTML = `<div class="sh-back" data-sk="shx"></div><div class="sh-box" role="dialog" aria-modal="true" aria-label="${esc(title || '알림')}">
    <div class="sh-h"><h3>${esc(title || '알림')}</h3><button type="button" class="rb" data-sk="shx" aria-label="닫기">${skIco('x')}</button></div><div class="sh-body">${html || (lines || []).map(l => `<p>${esc(l)}</p>`).join('')}</div>
    <button type="button" class="gb y" data-sk="shx">닫기</button></div>`;
  sh.hidden = false;
  setTimeout(() => { const b = sh.querySelector('.gb'); if(b) b.focus({ preventScroll:true }); }, 30);
}
function skinSheetClose(silent){
  const sh = $('#skSheet'); if(!sh) return;
  sh.hidden = true; sh.innerHTML = ''; SK.sheet = null;
  if(!silent) UI.note = null;
}

/* ---------- 누르기 ---------- */
function skinClick(e){
  const b = e.target.closest && e.target.closest('[data-sk]');
  if(!b || !(b.closest('#sk') || b.closest('#skSheet'))) return;
  if(document.documentElement.classList.contains('hold') && b.closest('#skBody')) return;   // 결과를 기다리는 동안은 고르지 않음
  const a = b.dataset.sk;
  if(a === 'tswing'){ timingTap(); return; }
  if(SK.tm) return;
  if(a === 'opt'){ GS.tm = null; if(b.closest('#skSheet')) skinSheetClose(true); choose(b.dataset.n, 'click'); }
  else if(a === 'spot' && typeof crSpot === 'function') crSpot(b.dataset.spot);
  else if(a === 'set' && UI.S && UI.S.set){ UI.S.set(b.dataset.k, b.dataset.v); rerender(); }   // 고르기만 하고, "다음"·"시작"을 눌러야 정해지는 화면
  else if(a === 'set' && typeof setupSet === 'function') setupSet(b.dataset.k, b.dataset.v);
  else if(a === 'back') back('click');
  else if(a === 'menu'){ stopAutoPlay(); openMenu('click'); }
  else if(a === 'talk' && typeof talkScreen === 'function') go(talkScreen, 'click');
  else if(a === 'fs') FS.toggle();
  else if(a === 'box' && G) skinNote(null, null, null, 'score');
  else if(a === 'stats' && G) skinNote(null, null, null, 'who');
  else if(a === 'shx') skinSheetClose();
  else if((a === 'vn' || a === 'vnall') && UI.S){ UI.S._vi = a === 'vnall' ? 1e9 : (UI.S._vi || 0) + 1; skinBody(); const o = $('#skBody .vn-opts:not(.wait) .vn-o'); const n = $('#skBody .vn-o.nx'); (n || o) && (n || o).focus({ preventScroll:true }); }
  else if(a === 'pg'){ SK.pgi = clamp(SK.pgi + Number(b.dataset.d), 0, (SK.pgn || 1) - 1); $('#skBody').querySelectorAll('.pg').forEach(paginate); }
  else if(a === 'pt' && SK.pc){ SK.pc.t = b.dataset.t; skinBody(); }
  else if((a === 'spt' || a === 'spf') && typeof spSetPick === 'function'){ spSetPick(a === 'spt' ? { t:b.dataset.t } : { f:b.dataset.f }); rerender(); }
  else if(a === 'fm' && SK.pc){ SK.pc.f = b.dataset.f; skinBody(); }
  else if(a === 'z' && SK.pc){
    const r = Number(b.dataset.r), c = b.dataset.c != null ? Number(b.dataset.c) : null, e2 = b.dataset.e;
    SK.pc.r = r; SK.pc.c = c;
    if(e2 === 'out') SK.pc.e = 'out'; else if(e2 === 'in') SK.pc.e = 'in'; else if(e2 === 'edgeK' && (SK.pc.e === 'out' || SK.pc.e === 'in')) SK.pc.e = 'edge';
    skinBody();
  }
  else if(a === 'edge' && SK.pc){ SK.pc.e = b.dataset.e; skinBody(); }
  else if(a === 'pw' && SK.pc){ SK.pc.w = Number(b.dataset.w); skinBody(); }
  else if(a === 'throw') pitchThrow();
  else if(a === 'bat') timingStart(b.dataset.n);
}
// 타이밍을 재는 동안에는 그림판을 눌러도 스윙
document.addEventListener('pointerdown', e => { if(SK.tm && e.target.closest && e.target.closest('#skStage')){ e.preventDefault(); timingTap(); } });

/* ---------- 도트 그림 아이콘 ---------- */
// 처음 화면 메뉴 아이콘(img/icons-menu.png 3칸 × 3줄): 혼자·둘이·온라인 / 리그·육성·관전 / 이어하기·설정·설치
// 일반 메뉴 단추의 선 아이콘(skin-hub.js HUB_ICO) 고르기
function menuKey(t){
  const L = [[/순위표|팀 순위/, 'stand'], [/기록 순위|통산/, 'lead'], [/일정|지난 결과|포스트시즌/, 'sched'], [/사무실|트레이드|드래프트|FA/, 'office'], [/명예|기록실|우승|시상/, 'arch'],
    [/돌아가기|그만두기|취소|^뒤로$/, 'back'], [/처음 화면/, 'home'], [/넘기기|건너뛰/, 'sim'], [/채팅|음성/, 'chat'], [/나가기|지우기|은퇴/, 'exit'], [/경기 하기|시작|이어/, 'play'],
    [/기록|목록|명단|선수/, 'list'], [/만들기|새 /, 'rec'], [/백업|불러오기|저장/, 'bag'], [/다시/, 'again']];
  const m = L.find(([re]) => re.test(t)); return m ? m[1] : 'go';
}
function menuIcon(t){
  const L = [/^혼자 하기/, /^둘이 하기/, /^온라인/, /^리그$|^리그 /, /^선수 육성/, /관전/, /^이어하기|^이어 하기|^지금 경기 이어/, /^설정/, /설치/];
  return L.findIndex(re => re.test(t));
}
// 용품점·가방 아이콘(img/items.png 5칸 × 4줄, 마지막은 돈 주머니)
const ITEM_NAMES = ['연습용 나무 배트', '단풍나무 배트', '프로 모델 배트', '황금 배트', '가죽 글러브', '명품 수제 글러브', '투수용 글러브', '명품 투수 글러브', '가벼운 스파이크', '탄소 스파이크', '투수용 스파이크', '손목 아대', '손목 보호대', '타격 장갑', '어깨 보호 슬리브', '행운의 목걸이', '에너지 음료', '테이핑과 찜질 세트', '보약'];
function itemIcon(t){
  // 긴 이름부터 맞춰 봄('명품 투수 글러브'가 '투수용 글러브'로 잡히지 않게)
  let best = -1, len = 0;
  ITEM_NAMES.forEach((n, i) => { if(t.includes(n) && n.length > len){ best = i; len = n.length; } });
  return best;
}
// 큰 글씨 배너(img/banners3.png 한 줄에 하나): 경기 시작!·승리!·패배·무승부·MVP·신기록!·우승!·플레이 볼!
const BAN3 = { start:0, win:1, lose:2, draw:3, mvp:4, record:5, champ:6, playball:7 };
const ban3 = (k, cls = '') => `<span class="ban3 ${cls}" style="background-position:0 ${BAN3[k] * 100 / 7}%" role="img" aria-label="${esc(['경기 시작', '승리', '패배', '무승부', 'MVP', '신기록', '우승', '플레이 볼'][BAN3[k]])}"></span>`;
// 경기 끝: 내 팀(혼자 하기·온라인·리그·육성)이 이겼으면 승리!, 졌으면 패배. 내 팀이 없으면(둘이·관전) 이긴 팀 엠블럼과 승리!
function resultBanner(){
  const r = G.teams.map(runsOf), mine = typeof NET !== 'undefined' && NET.on ? NET.side : G.focusTeam != null ? G.focusTeam : myTeam();
  if(r[0] === r[1]) return `<div class="res">${ban3('draw')}</div>`;
  const win = r[0] > r[1] ? 0 : 1;
  if(mine >= 0) return `<div class="res">${emb(G.teams[mine], 'big')}${ban3(mine === win ? 'win' : 'lose')}</div>`;
  return `<div class="res">${emb(G.teams[win], 'big')}${ban3('win')}<b>${esc(G.teams[win].short)}</b></div>`;
}
// 경기 시작: 그림 위에 '플레이 볼!'을 잠깐 띄움 (경기마다 한 번)
function playBallFlash(){
  if(!G || G.over || G.pa > 0 || G.pitchNo > 0 || SK.pbAt === G.at) return;
  SK.pbAt = G.at;
  const st = $('#skStage'); if(!st) return;
  const el = document.createElement('div'); el.className = 'pb-flash'; el.innerHTML = ban3('playball');
  st.appendChild(el); setTimeout(() => el.remove(), 1700);
}

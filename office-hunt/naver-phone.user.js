// ==UserScript==
// @name         사무실 찾기 – 네이버 번호 찾기 도우미
// @namespace    https://handscil01-afk.github.io/Sungmo/
// @version      1.1.0
// @description  사무실 찾기 앱의 "휴대폰 번호 안 찾아본 곳"을 네이버 지도에서 한 곳씩 천천히 찾아 소개 글의 휴대폰 번호를 앱에 넣어 줍니다
// @match        https://handscil01-afk.github.io/Sungmo/office-hunt/*
// @match        http://localhost:8080/office-hunt/*
// @match        https://map.naver.com/*
// @match        https://pcmap.place.naver.com/*
// @match        https://m.place.naver.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @grant        GM_openInTab
// @grant        GM_notification
// @grant        GM_setClipboard
// @run-at       document-idle
// @updateURL    https://handscil01-afk.github.io/Sungmo/office-hunt/naver-phone.user.js
// @downloadURL  https://handscil01-afk.github.io/Sungmo/office-hunt/naver-phone.user.js
// ==/UserScript==

/*
 * ===================== 동작 원리 =====================
 * 세 군데에서 같은 스크립트가 다른 일을 합니다. (일부러 @noframes 를 쓰지 않음: 네이버 지도의 장소 정보는 iframe 안에 있음)
 *
 *  1) 사무실 찾기 앱 탭 (handscil01-afk.github.io/Sungmo/office-hunt/ …)  → "다리" 역할
 *     - 앱이 보내는 CustomEvent(oh-app:queue)로 "번호 찾을 곳 목록"을 받아 GM 저장소(oh_queue)에 쌓음.
 *     - 네이버 쪽에서 찾은 결과(oh_results)를 앱에 CustomEvent(oh-helper:result)로 넘기고, 앱이 서버에 저장하면 지움.
 *       앱 탭이 닫혀 있으면 결과는 저장소에 남아 있다가 앱을 다시 열 때 반영됨.
 *
 *  2) 네이버 지도 맨 위 창 (map.naver.com, window === top)  → "조종" 역할 + 작은 패널
 *     한 곳마다: ① https://map.naver.com/p/search/<검색어> 로 이동. 검색어는 짧은 것부터 차례로 시도:
 *        '상호 동이름' → '짧은 상호(공인중개사사무소 등 꼬리 뗌) 동이름' → '동작구 상호' (주소 전체를 넣으면 네이버가 못 찾음)
 *               ② 검색 결과(iframe)에서 상호가 맞는 첫 결과의 장소 번호(place id)를 고름
 *               ③ https://map.naver.com/p/entry/place/<id>?placePath=/information 으로 이동
 *               ④ 정보 iframe 의 글을 읽어 휴대폰 번호(010 등)를 정규식으로 찾음
 *               ⑤ 결과를 저장소에 넣고, 30~60초(무작위) 쉰 뒤 다음 곳
 *     페이지를 옮길 때마다 새로 불러오므로 모든 진행 상태는 GM 저장소(oh_run)에 있고, 새 페이지가 이어서 함.
 *     보안문자·"비정상적인 접근"·로그인 요구·빈 화면 3번 연속이면 즉시 멈추고 알림.
 *
 *  3) 네이버 장소 iframe (pcmap.place.naver.com 등, window !== top)  → "눈" 역할
 *     화면 글이 안정되면 {주소, 제목, 본문 글(innerText), 장소 링크들}을 맨 위 창에 postMessage 로 보냄.
 *     (맨 위 창은 다른 출처라 iframe 안을 직접 못 읽음)
 *
 * ===================== 고칠 곳 =====================
 *  네이버 화면 구조는 직접 확인하지 못한 추측입니다. 아래 CFG 한 곳에 모아 두었습니다.
 *   - CFG.urls            검색·장소 주소 모양 (네이버가 주소를 바꾸면 여기)
 *   - CFG.placeIdRe       주소에서 장소 번호를 뽑는 규칙
 *   - CFG.list.*          검색 결과 목록에서 장소 링크·항목을 찾는 셀렉터 (기본은 a[href*="/place/<숫자>"] 와 글(innerText) 기반)
 *   - CFG.info.cutMarkers 본문에서 "다른 장소 추천" 같은 영역이 시작되는 글자(그 뒤는 안 읽음 → 다른 가게 번호가 섞이지 않게)
 *   - CFG.blockRe         보안문자·접속 제한 화면의 글
 *   - CFG.timing          기다리는 시간
 *  가능한 한 셀렉터 대신 글(innerText) 로 판단하므로, 화면이 조금 바뀌어도 동작하는 것이 목표입니다.
 *  문제가 생기면 패널의 "로그 복사"와 화면 캡처를 보내 주세요.
 */
(function(){
  'use strict';
  const TEST = (typeof OH_TEST_CFG !== 'undefined' && OH_TEST_CFG) || null;     // 시험용 덮어쓰기(실제 사용에는 없음)

  /* ===================== 설정 (고칠 곳은 여기) ===================== */
  const CFG = {
    version:'1.1.0',
    hosts:{
      app:/^(handscil01-afk\.github\.io|localhost:8080)$/,
      top:/^map\.naver\.com$/,
      place:/^(pcmap|m)\.place\.naver\.com$/,
    },
    topOrigin:'https://map.naver.com',
    urls:{
      mapHome:'https://map.naver.com/',
      search:q => 'https://map.naver.com/p/search/' + encodeURIComponent(q),
      entry:id => 'https://map.naver.com/p/entry/place/' + id + '?placePath=/information',
    },
    placeIdRe:/\/place\/(\d{5,})/,                        // 장소 번호가 들어 있는 주소 모양
    list:{
      linkSel:'a[href*="/place/"]',                        // 검색 결과 목록의 장소 링크
      itemSel:'li, [role=listitem], [class*=item]',        // 링크를 감싸는 한 항목(가장 가까운 것) — 글(상호·주소)을 읽는 범위
      emptyRe:/검색\s*결과가\s*없|결과가\s*없습니다|일치하는\s*(장소|결과)가\s*없|조건에\s*맞는\s*(업체|장소)가\s*없/,
    },
    info:{
      cutMarkers:['이 장소와 비슷한', '비슷한 장소', '주변 추천', '추천 장소', '관련 장소', '함께 많이 찾는', '이런 곳은 어때요'],
      minText:60,                                          // 이보다 짧으면 정보를 못 읽은 것으로 봄
      expandRe:/^(더보기|펼쳐보기|펼치기)$/,
      expand:true,                                         // 접힌 소개 글 펼치기(단추·링크 없는 요소만, 최대 3번)
    },
    blockRe:/자동\s*입력\s*방지|보안\s*문자|비정상적인\s*접근|비정상\s*접근|captcha|로봇이\s*아님|일시적으로\s*(이용|접근)|접속이\s*제한/i,   // 보안문자·접속 제한 화면의 글
    loginRe:/로그인이?\s*필요|로그인\s*후\s*(이용|확인)/,                   // 로그인 요구 (지도 화면 안의 평소 문구와 섞이지 않게 iframe 글·거의 빈 화면에서만 봄)
    timing:{ pollMs:700, stableN:2, workerMaxMs:25000, searchWaitMs:22000, infoWaitMs:28000, tickMs:1000, lockStaleMs:8000, resumeMaxIdleMs:10 * 60 * 1000 },
    limits:{ minWaitSec:20, waitMin:30, waitMax:60, runMax:50, runMaxCap:100, dayMax:150, hourFrom:9, hourTo:18, blankStop:3 },
    tails:/공인중개사사무소|공인중개사무소|공인중개사|중개사무소|중개법인|부동산중개|사무소|중개/g,
  };
  if(TEST) (function merge(a, b){ for(const k in b){ if(b[k] && typeof b[k] === 'object' && !(b[k] instanceof RegExp) && !Array.isArray(b[k]) && a[k]) merge(a[k], b[k]); else a[k] = b[k]; } })(CFG, TEST.cfg || TEST);

  /* ===================== 글에서 번호 찾기 · 상호 비교 (앱 js/data.js 와 같은 규칙) ===================== */
  const toAscii = s => String(s == null ? '' : s).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[‐‑‒–—―−－]/g, '-');
  const digitsOf = s => toAscii(s).replace(/\D/g, '');
  const isMobileNum = p => /^01[016789]\d{7,8}$/.test(digitsOf(p));
  function fmtMobile(d){ return d.length === 11 ? d.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3') : d.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3'); }
  /* 휴대폰(010·011·016·017·018·019) 번호만 돌려줌. 02·070·050x·대표번호는 제외(others 로 따로) */
  function findPhones(text){
    let t = toAscii(text).replace(/[ㆍ·•]/g, '.');
    const mobiles = [], others = [];
    const add = (arr, d, f) => { if(d && !arr.some(x => digitsOf(x) === d)) arr.push(f); };
    t = t.replace(/(^|[^\d])\+?82[ \-.]?\(?0?\)?[ \-.]?(1[016789])[ \-.]{0,2}(\d{3,4})[ \-.]{0,2}(\d{4})(?!\d)/g, (m, pre, a, b, c) => { const d = '0' + a + b + c; add(mobiles, d, fmtMobile(d)); return pre + ' '.repeat(m.length - pre.length); });
    t = t.replace(/(^|[^\d])(01[016789])[ \t\-.)]{0,2}(\d{3,4})[ \t\-.]{0,2}(\d{4})(?!\d)/g, (m, pre, a, b, c) => { const d = a + b + c; add(mobiles, d, fmtMobile(d)); return pre + ' '.repeat(m.length - pre.length); });
    t.replace(/(^|[^\d])(0\d{1,3}|1[5-8]\d{2})[ \t\-.)]{0,2}(\d{3,4})(?:[ \t\-.]{0,2}(\d{4}))?(?!\d)/g, (m, pre, a, b, c) => {
      const raw = a + b + (c || ''), d = digitsOf(raw);
      if(/^0(2|[3-6]\d)\d{7,8}$/.test(d) || /^070\d{7,8}$/.test(d) || /^050\d{8,9}$/.test(d) || /^1[5-8]\d{6}$/.test(d)) add(others, d, a + '-' + b + (c ? '-' + c : ''));
      return m;
    });
    return { mobiles, others };
  }
  /* 상호 비교용: 괄호·공백·"공인중개사사무소/부동산중개" 같은 꼬리를 떼고 소문자로 */
  function normShop(s){
    return String(s || '').toLowerCase().replace(/\([^)]*\)|（[^）]*）|\[[^\]]*\]/g, '').replace(/㈜|주식회사|\(주\)|\(유\)|\(합\)/g, '')
      .replace(/[\s\-_·.,'"’`!&]/g, '').replace(CFG.tails, '');
  }
  const coreShop = s => normShop(s).replace(/부동산/g, '');
  /* 같은 가게인지: 정리한 이름이 같거나, 한쪽이 다른 쪽을 포함(짧은 쪽이 3글자 이상일 때) */
  function nameMatch(a, b){
    const x = normShop(a), y = normShop(b); if(!x || !y) return false;
    if(x === y) return true;
    const cx = coreShop(a), cy = coreShop(b);
    if(cx && cy && cx === cy) return true;
    const [s, l] = x.length <= y.length ? [x, y] : [y, x];
    if(s.length >= 3 && l.includes(s)) return true;
    const [cs, cl] = cx.length <= cy.length ? [cx, cy] : [cy, cx];
    return cs.length >= 3 && cl.includes(cs);
  }
  /* 도로명 주소 점수: 길 이름·번지가 글에 들어 있으면 가까운 곳으로 봄 */
  function addrScore(addr, text){
    const m = /([가-힣0-9]+(?:로|길)\d*번?길?)\s*(\d+(?:-\d+)?)/.exec(String(addr || '').replace(/\([^)]*\)/g, ' ')); if(!m) return 0;
    const t = String(text || '').replace(/\s+/g, ' ');
    return (t.includes(m[1] + ' ' + m[2]) || t.includes(m[1] + m[2]) ? 2 : 0) + (t.includes(m[1]) ? 1 : 0);
  }
  const lines = t => String(t || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
  function cutInfo(text){
    let end = text.length;
    CFG.info.cutMarkers.forEach(m => { const i = text.indexOf(m); if(i > 40 && i < end) end = i; });
    return text.slice(0, end);
  }
  

  /* ===================== 도구 · GM 저장소 ===================== */
  const NOW = () => Date.now();
  const hasGM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
  const gv = (k, d) => { try{ const v = hasGM ? GM_getValue(k) : localStorage.getItem('oh_' + k); return v == null || v === '' ? d : JSON.parse(v); }catch(e){ return d; } };
  const sv = (k, v) => { try{ const s = JSON.stringify(v); if(hasGM) GM_setValue(k, s); else localStorage.setItem('oh_' + k, s); }catch(e){} };
  const onChange = (k, fn) => { try{ if(typeof GM_addValueChangeListener === 'function') GM_addValueChangeListener(k, (n, o, nv, ov, remote) => fn(remote)); }catch(e){} };
  if(TEST && TEST.exportTo) TEST.exportTo({ findPhones, normShop, nameMatch, addrScore, cutInfo, CFG, settings });
  if(TEST && TEST.noBoot) return;
  const host = location.host, isApp = CFG.hosts.app.test(host) && /\/office-hunt\//.test(location.pathname);
  const isTopHost = CFG.hosts.top.test(host), isPlaceHost = CFG.hosts.place.test(host), inFrame = window !== window.top;
  const pad = n => String(n).padStart(2, '0');
  const hhmmss = (d = new Date()) => pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const onReady = fn => { if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once:true }); else fn(); };
  /* 로그: 맨 위 창과 앱 탭에서만 저장소에 씀(경쟁 방지). 최근 400줄 */
  function log(msg){
    const line = '[' + hhmmss() + '] ' + (isApp ? '앱' : isTopHost && !inFrame ? '조종' : '눈') + ' ' + msg;
    try{ console.log('[번호도우미]', msg); }catch(e){}
    if(inFrame) return;
    const a = gv('log', []); a.push(line); while(a.length > 400) a.shift(); sv('log', a);
  }
  const emit = (name, obj) => { try{ document.dispatchEvent(new CustomEvent(name, { detail:JSON.stringify(obj || {}) })); }catch(e){} };
  const parseDetail = e => { try{ return JSON.parse(e.detail) || {}; }catch(x){ return {}; } };

  /* 사용자 설정 (패널에서 바꿈). 최소 대기 시간 아래로는 못 내림 */
  function settings(){
    const L = CFG.limits, s = gv('settings', {});
    const waitMin = Math.max(L.minWaitSec, Math.round(Number(s.waitMin) || L.waitMin));
    const waitMax = Math.max(waitMin, Math.round(Number(s.waitMax) || L.waitMax));
    const runMax = Math.min(L.runMaxCap, Math.max(1, Math.round(Number(s.runMax) || L.runMax)));
    const hourFrom = Math.min(23, Math.max(0, Math.round(s.hourFrom != null ? Number(s.hourFrom) : L.hourFrom)));
    const hourTo = Math.min(24, Math.max(hourFrom + 1, Math.round(s.hourTo != null ? Number(s.hourTo) : L.hourTo)));
    return { waitMin, waitMax, runMax, hourFrom, hourTo };
  }
  const inHours = (st = settings()) => { const h = new Date().getHours(); return h >= st.hourFrom && h < st.hourTo; };
  const daily = () => { const d = gv('daily', {}); return d.date === todayStr() ? d : { date:todayStr(), n:0 }; };

  /* ===================== 1) 앱 탭: 다리 ===================== */
  function bootApp(){
    const queued = () => gv('queue', []).length, pending = () => gv('results', []).length;
    const run = () => gv('run', {});
    const state = () => ({ ver:CFG.version, queued:queued(), results:pending(), running:!!(run().on && !run().paused) });
    const inflight = new Map();                                   // 방금 앱에 보낸 결과(중복 방지)
    function flush(){
      const rs = gv('results', []);
      rs.forEach(r => { const t = inflight.get(r.key); if(t && NOW() - t < 12000) return; inflight.set(r.key, NOW()); emit('oh-helper:result', r); });
    }
    const hello = () => { emit('oh-helper:hello', state()); flush(); };
    document.addEventListener('oh-app:ready', hello);
    document.addEventListener('oh-app:queue', e => {
      const d = parseDetail(e), items = Array.isArray(d.items) ? d.items : [];
      const q = gv('queue', []), have = new Set(q.map(x => x.id)), done = new Set(gv('results', []).map(x => x.id));
      let add = 0;
      items.forEach(it => { if(it && it.id && it.name && !have.has(it.id) && !done.has(it.id)){ q.push({ id:String(it.id), name:String(it.name), addr:String(it.addr || ''), dong:String(it.dong || '') }); have.add(it.id); add++; } });
      sv('queue', q); sv('by', d.by || '');
      log('앱에서 ' + items.length + '곳을 받음 (새로 ' + add + '곳, 대기 ' + q.length + '곳)');
      emit('oh-helper:state', state());
      if(NOW() - (gv('hb', 0) || 0) > 90000 && !(TEST && TEST.noOpen)){ try{ GM_openInTab(CFG.urls.mapHome, { active:true, insert:true }); log('네이버 지도 창을 열었습니다'); }catch(err){} }
    });
    document.addEventListener('oh-app:applied', e => {
      const d = parseDetail(e); if(!d.key) return; inflight.delete(d.key);
      if(d.ok){ sv('results', gv('results', []).filter(r => r.key !== d.key)); log('앱에 반영됨: ' + d.id); }
      else log('앱이 받지 못함(' + (d.why || '') + '): ' + d.id);
      emit('oh-helper:state', state());
    });
    ['results', 'queue', 'run'].forEach(k => onChange(k, () => { emit('oh-helper:state', state()); if(k === 'results') flush(); }));
    setInterval(() => { emit('oh-helper:state', state()); if(pending()) flush(); }, 15000);
    hello(); log('앱 탭에 연결됨 (대기 ' + queued() + ' · 반영 대기 ' + pending() + ')');
  }

  /* ===================== 3) 장소 iframe: 눈 ===================== */
  function snapshot(){
    const body = document.body; const text = body ? (body.innerText || '') : '';
    const links = [];
    try{
      document.querySelectorAll(CFG.list.linkSel).forEach(a => {
        const m = CFG.placeIdRe.exec(a.getAttribute('href') || a.href || ''); if(!m) return;
        const it = a.closest(CFG.list.itemSel) || a.parentElement || a;
        links.push({ id:m[1], text:String(it.innerText || a.innerText || '').trim().slice(0, 600) });
      });
    }catch(e){}
    const uniq = []; const seen = new Set(); links.forEach(l => { if(!seen.has(l.id)){ seen.add(l.id); uniq.push(l); } });
    const pm = CFG.placeIdRe.exec(location.pathname);
    return { href:location.href, title:document.title || '', text:text.slice(0, 30000), links:uniq.slice(0, 30), kind:pm ? 'info' : 'list', id:pm ? pm[1] : '' };
  }
  let expandedN = 0;
  function tryExpand(){
    if(!CFG.info.expand || expandedN >= 3) return;
    try{
      const els = Array.from(document.querySelectorAll('button, [role=button], a:not([href]), a[href="#"], span[role=button]'));
      for(const el of els){ if(expandedN >= 3) break; if(CFG.info.expandRe.test((el.textContent || '').trim()) && !el.dataset.ohx){ el.dataset.ohx = '1'; el.click(); expandedN++; } }
    }catch(e){}
  }
  function postToTop(snap, final){
    if(!inFrame) return;
    try{ window.top.postMessage({ __oh:1, final, ...snap }, '*'); }catch(e){}
  }
  function bootWorker(){
    let last = '', stable = 0, t0 = NOW(), done = false;
    window.addEventListener('message', e => { if(e.data && e.data.oh === 'scan'){ postToTop(snapshot(), true); } });
    const iv = setInterval(() => {
      if(done) return;
      tryExpand();
      const s = snapshot(), sig = s.text.length + '|' + s.links.length;
      if(sig === last) stable++; else { stable = 0; last = sig; }
      const timeout = NOW() - t0 > CFG.timing.workerMaxMs;
      if((stable >= CFG.timing.stableN && s.text.length > 30) || (stable >= CFG.timing.stableN + 2 && s.text.length > 0) || timeout){ postToTop(s, true); done = true; clearInterval(iv); }
      else if(stable === 0) postToTop(s, false);            // 아직 안정 전: 중간 보고(맨 위 창이 차단 화면을 빨리 알아채게)
    }, CFG.timing.pollMs);
  }

  /* ===================== 2) 네이버 맨 위 창: 조종 + 패널 ===================== */
  const tabId = Math.random().toString(36).slice(2, 8);
  let reports = [], loadedAt = NOW(), P = null;               // reports: 이 페이지에서 iframe 이 보낸 것
  const getRun = () => gv('run', { on:false });
  function setRun(fn){ const r = fn(getRun()) || getRun(); sv('run', r); return r; }
  const amOwner = () => { const l = gv('lock', null); if(!l || l.id === tabId || NOW() - l.at > CFG.timing.lockStaleMs){ sv('lock', { id:tabId, at:NOW() }); return true; } return false; };
  const queue = () => gv('queue', []);
  const nameLines = t => lines(t).filter(l => !/^\d{1,3}$/.test(l) && l.length > 1).slice(0, 8);   // 목록의 순번(1, 2…)은 상호가 아님

  function isBlocked(){
    const texts = [];
    try{ texts.push((document.body && document.body.innerText || '').slice(0, 4000)); }catch(e){}
    reports.forEach(r => texts.push(String(r.text || '').slice(0, 4000)));
    for(const t of texts){ const m = CFG.blockRe.exec(t); if(m) return m[0]; }
    const top = texts[0] || '', frameTexts = texts.slice(1).concat(top.length < 600 ? [top] : []);
    for(const t of frameTexts){ const m = CFG.loginRe.exec(t); if(m) return m[0]; }
    return '';
  }
  function notify(title, text){
    try{ document.title = '⚠ ' + title; }catch(e){}
    try{ if(typeof GM_notification === 'function') GM_notification({ title:'번호 찾기 도우미: ' + title, text, timeout:0 }); }catch(e){}
  }
  function stopRun(reason, alarm){
    setRun(r => ({ ...r, on:false, paused:false, cur:null, stop:reason, stopAt:NOW() }));
    log('멈춤: ' + reason); if(alarm) notify('멈췄습니다', reason); render();
  }
  function pushResult(cur, res){
    const rs = gv('results', []); const key = cur.id + '_' + NOW();
    rs.push({ key, id:cur.id, name:cur.name, chk:res.chk, nums:res.nums || [], note:res.note || '', placeUrl:res.placeUrl || '', at:NOW() });
    sv('results', rs);
    sv('queue', queue().filter(q => q.id !== cur.id));
    const d = daily(); d.n++; sv('daily', d);
    const line = cur.name + ' → ' + (res.chk === 'found' ? '번호 ' + (res.nums || []).join(', ') : res.chk === 'none' ? '번호 없음' : '확인 필요(' + (res.note || '') + ')');
    const rc = gv('recent', []); rc.unshift(hhmmss() + ' ' + line); sv('recent', rc.slice(0, 5));
    log('결과: ' + line);
  }
  function finishItem(res, blank){
    const st = settings(), run = getRun(), cur = run.cur; if(!cur) return;
    pushResult(cur, res);
    const wait = (st.waitMin + Math.random() * (st.waitMax - st.waitMin)) * 1000;
    setRun(r => ({ ...r, cur:null, done:(r.done || 0) + 1, blank:blank ? (r.blank || 0) + 1 : 0, nextAt:NOW() + wait }));
    log('다음 곳까지 ' + Math.round(wait / 1000) + '초 쉼');
    const r2 = getRun(); if(blank && r2.blank >= CFG.limits.blankStop) stopRun('빈 화면이 ' + CFG.limits.blankStop + '번 연속이라 멈춤 (네이버 화면이 안 열리거나 구조가 바뀐 것 같아요)', true);
    reports = [];
  }
  /* 검색어 후보: 주소 전체를 붙이면 네이버 지도가 결과를 못 찾으므로 상호 + 동이름처럼 짧게. 못 찾으면 다음 후보로 */
  function queriesFor(it){
    const name = String(it.name || '').replace(/\s+/g, ' ').trim();
    const short = name.replace(/\([^)]*\)|（[^）]*）|\[[^\]]*\]/g, ' ').replace(/㈜|주식회사/g, ' ').replace(CFG.tails, ' ').replace(/\s+/g, ' ').trim();
    const dong = String(it.dong || '').trim();
    const out = [];
    const add = q => { q = q.replace(/\s+/g, ' ').trim(); if(q && !out.includes(q)) out.push(q); };
    add(name + ' ' + dong);
    if(short.length >= 2) add(short + ' ' + dong);
    add('동작구 ' + name);
    return out;
  }
  /* 지금 검색어로 못 찾았을 때: 남은 검색어가 있으면 몇 초 쉬고 다음 검색어로, 없으면 '확인 필요'로 끝냄 */
  function retryOrFinish(cur, res){
    const qs = queriesFor(cur), qi = (cur.qi || 0) + 1;
    if(qi < qs.length){
      log('못 찾음(' + res.note + ') → 다른 검색어: ' + qs[qi]);
      setRun(r => ({ ...r, cur:{ ...r.cur, qi, step:'wait', t0:NOW() } }));
      setTimeout(() => { const r = getRun(); if(!r.cur || r.cur.id !== cur.id || !r.on || r.paused) return; setRun(x => ({ ...x, cur:{ ...x.cur, step:'search', t0:NOW(), nav:true } })); reports = []; location.href = CFG.urls.search(qs[qi]); }, 3000 + Math.random() * 3000);
      return;
    }
    finishItem({ ...res, note:res.note + ' · 검색어 ' + qs.length + '개 모두 시도' });
  }
  function startNext(run){
    const st = settings();
    if((run.done || 0) >= run.maxRun){ stopRun('이번 실행 최대 ' + run.maxRun + '곳을 마쳤습니다'); return; }
    if(daily().n >= CFG.limits.dayMax){ stopRun('오늘 최대 ' + CFG.limits.dayMax + '곳에 도달했습니다. 내일 이어서 하세요'); return; }
    const q = queue(); if(!q.length){ stopRun('대기열을 모두 마쳤습니다'); return; }
    const it = q[0], query = queriesFor(it)[0];
    setRun(r => ({ ...r, cur:{ id:it.id, name:it.name, addr:it.addr, dong:it.dong, qi:0, step:'search', t0:NOW(), nav:true } }));
    log('시작: ' + it.name + ' / ' + it.addr + ' → 검색: ' + query);
    reports = []; location.href = CFG.urls.search(query);
  }
  const isBlank = () => !reports.some(r => String(r.text || '').trim().length > 0);        // 글이 하나도 안 읽힌 화면
  function candidates(){
    const out = [];
    reports.forEach(r => {
      if(r.kind === 'list') (r.links || []).forEach(l => out.push({ id:l.id, text:l.text, from:'list' }));
      else if(r.kind === 'info' && r.id) out.push({ id:r.id, text:(r.title || '') + '\n' + String(r.text || '').slice(0, 400), from:'info' });
    });
    const um = CFG.placeIdRe.exec(location.pathname); if(um && !out.some(c => c.id === um[1])) out.push({ id:um[1], text:'', from:'url' });
    return out;
  }
  function stepSearch(run, cur){
    const b = isBlocked(); if(b){ stopRun('네이버가 확인 화면을 보여 줍니다(' + b + '). 직접 통과한 뒤 다시 시작하세요', true); return; }
    const elapsed = NOW() - cur.t0, listRep = reports.find(r => r.kind === 'list' && r.final);
    const cands = candidates().filter(c => c.text);
    const hit = cands.filter(c => nameLines(c.text).some(l => nameMatch(cur.name, l)))
      .map(c => ({ ...c, s:addrScore(cur.addr, c.text) + (c.from === 'info' ? 1 : 0) })).sort((a, b2) => b2.s - a.s)[0];
    if(hit){
      log('상호 일치: ' + hit.id + ' (' + nameLines(hit.text)[0] + ')');
      setRun(r => ({ ...r, cur:{ ...r.cur, step:'info', placeId:hit.id, t0:NOW(), nav:true } }));
      reports = []; location.href = CFG.urls.entry(hit.id); return;
    }
    if(!cands.length && reports.some(r => CFG.list.emptyRe.test(r.text || ''))){ retryOrFinish(cur, { chk:'check', note:'검색 결과 없음' }); return; }
    const anyFinal = reports.some(r => r.final);
    if(anyFinal && elapsed > 4000 && (listRep || reports.some(r => r.kind === 'info'))){
      const first = cands[0] ? nameLines(cands[0].text)[0] : '';
      retryOrFinish(cur, { chk:'check', note:cands.length ? '상호가 맞는 결과 없음(첫 결과: ' + first + ')' : '검색 결과를 읽지 못함' }); return;
    }
    if(elapsed > CFG.timing.searchWaitMs){
      const blank = isBlank();
      if(blank) finishItem({ chk:'check', note:'빈 화면(검색 결과가 안 열림)' }, true);
      else retryOrFinish(cur, { chk:'check', note:'검색 결과를 읽지 못함(시간 초과)' });
    }
  }
  function stepInfo(run, cur){
    const b = isBlocked(); if(b){ stopRun('네이버가 확인 화면을 보여 줍니다(' + b + '). 직접 통과한 뒤 다시 시작하세요', true); return; }
    const elapsed = NOW() - cur.t0, placeUrl = CFG.urls.entry(cur.placeId);
    const rep = reports.filter(r => r.kind === 'info' && String(r.href || '').includes('/place/' + cur.placeId)).sort((a, b2) => (b2.final ? 1 : 0) - (a.final ? 1 : 0) || String(b2.text || '').length - String(a.text || '').length)[0];
    if(rep && rep.final){
      const full = String(rep.text || '');
      if(full.length < CFG.info.minText){ finishItem({ chk:'check', note:'정보 화면의 글이 너무 짧음', placeUrl }, false); return; }
      const head = nameLines(rep.title + '\n' + full);
      if(!head.some(l => nameMatch(cur.name, l))){ finishItem({ chk:'check', note:'상호 불일치(페이지: ' + (head[0] || '') + ')', placeUrl }); return; }
      const body = cutInfo(full), f = findPhones(body);
      if(f.mobiles.length) finishItem({ chk:'found', nums:f.mobiles, note:'네이버 장소 정보', placeUrl });
      else finishItem({ chk:'none', note:'소개 글에 휴대폰 번호 없음' + (f.others.length ? ' (' + f.others.join(', ') + ')' : ''), placeUrl });
      return;
    }
    if(elapsed > CFG.timing.infoWaitMs){ const blank = isBlank(); finishItem({ chk:'check', note:blank ? '빈 화면(정보가 안 열림)' : '정보 화면을 읽지 못함(시간 초과)', placeUrl }, blank); }
  }
  function tick(){
    if(!amOwner()) { render(); return; }
    sv('hb', NOW());
    const run = getRun();
    if(!run.on || run.paused){ render(); return; }
    if(!inHours()){ stopRun('허용 시간대(' + settings().hourFrom + ':00~' + settings().hourTo + ':00)를 벗어나 멈춤'); return; }
    if(!run.cur){ if(NOW() >= (run.nextAt || 0)) startNext(run); render(); return; }
    if(run.cur.step === 'wait' && NOW() - run.cur.t0 > 8000){ const qs = queriesFor(run.cur), q2 = qs[Math.min(run.cur.qi || 0, qs.length - 1)]; setRun(x => ({ ...x, cur:{ ...x.cur, step:'search', t0:NOW(), nav:true } })); reports = []; location.href = CFG.urls.search(q2); return; }
    if(run.cur.step === 'search') stepSearch(run, run.cur); else if(run.cur.step === 'info') stepInfo(run, run.cur);
    render();
  }
  window.addEventListener('message', e => {
    const d = e.data; if(!d || d.__oh !== 1) return;
    try{ if(!CFG.hosts.place.test(new URL(e.origin).host)) return; }catch(err){ return; }
    const i = reports.findIndex(r => r.href === d.href); if(i >= 0) reports[i] = d; else reports.push(d);
    if(d.final) log('화면 읽음: ' + d.kind + (d.id ? ' ' + d.id : '') + ' 글 ' + String(d.text || '').length + '자, 링크 ' + (d.links || []).length + '개');
    if(isTopCtl()) tick();
  });
  const isTopCtl = () => isTopHost && !inFrame;

  /* ---------- 시작 · 멈춤 ---------- */
  function startRun(){
    const st = settings();
    if(!inHours(st)){ flash('허용 시간대(' + st.hourFrom + ':00~' + st.hourTo + ':00) 밖이라 시작하지 않아요'); return; }
    if(!queue().length){ flash('대기열이 비어 있어요. 앱의 설정 → 자료 → 번호 찾기 도우미에서 곳을 보내 주세요'); return; }
    if(daily().n >= CFG.limits.dayMax){ flash('오늘 최대 ' + CFG.limits.dayMax + '곳에 도달했어요'); return; }
    sv('run', { on:true, paused:false, done:0, maxRun:st.runMax, blank:0, nextAt:0, cur:null, stop:'', startedAt:NOW(), beat:NOW() });
    log('실행 시작 (이번 최대 ' + st.runMax + '곳, 쉬는 시간 ' + st.waitMin + '~' + st.waitMax + '초)'); tick();
  }
  const pauseRun = () => { setRun(r => ({ ...r, paused:true })); log('일시정지'); render(); };
  const resumeRun = () => { if(!inHours()){ flash('허용 시간대 밖이라 다시 시작하지 않아요'); return; } setRun(r => ({ ...r, on:true, paused:false, stop:'', cur:r.cur, nextAt:Math.min(r.nextAt || 0, NOW()) })); log('다시 시작'); tick(); };
  const abortRun = () => { setRun(r => ({ ...r, on:false, paused:false, cur:null, stop:'직접 중단했습니다' })); log('중단'); render(); };

  /* ---------- 수동 보조: 지금 보고 있는 가게의 번호 찾기 ---------- */
  function currentInfo(){
    return new Promise(res => {
      if(isPlaceHost && !inFrame){ res(snapshot()); return; }
      reports = reports.filter(r => !(r.kind === 'info'));
      try{ document.querySelectorAll('iframe').forEach(f => { try{ f.contentWindow.postMessage({ oh:'scan' }, '*'); }catch(e){} }); }catch(e){}
      let n = 0; const iv = setInterval(() => { n++; const r = reports.find(x => x.kind === 'info' && x.final); if(r || n > 12){ clearInterval(iv); res(r || null); } }, 300);
    });
  }
  async function manualFind(){
    const out = P.q('#manual'); out.textContent = '읽는 중…';
    const snap = await currentInfo();
    if(!snap){ out.textContent = '가게 정보 화면을 읽지 못했어요. 가게 "정보" 탭이 열려 있는지 확인해 주세요.'; return; }
    const b = CFG.blockRe.exec(String(snap.text || '').slice(0, 4000)); if(b){ out.textContent = '확인 화면이 보입니다(' + b[0] + '). 먼저 통과해 주세요.'; return; }
    const full = String(snap.text || ''), heads = nameLines(full), title = heads[0] || lines(snap.title)[0] || '', f = findPhones(cutInfo(full));
    const q = queue().map(it => ({ it, s:(heads.some(l => nameMatch(it.name, l)) ? 10 : 0) + addrScore(it.addr, full) })).sort((a, b2) => b2.s - a.s).slice(0, 8);
    out.innerHTML = '';
    const t = document.createElement('div'); t.textContent = '가게: ' + title; out.appendChild(t);
    const n = document.createElement('div'); n.textContent = f.mobiles.length ? '찾은 휴대폰 번호: ' + f.mobiles.join(', ') : '휴대폰 번호를 못 찾았어요' + (f.others.length ? ' (참고: ' + f.others.join(', ') + ')' : ''); n.style.fontWeight = '700'; out.appendChild(n);
    if(!q.length){ const m = document.createElement('div'); m.textContent = '대기열이 비어 있어요. 앱에서 곳을 먼저 보내 주세요.'; out.appendChild(m); return; }
    const sel = document.createElement('select');
    q.forEach(x => { const o = document.createElement('option'); o.value = x.it.id; o.textContent = (x.s >= 10 ? '★ ' : '') + x.it.name + ' (' + x.it.dong + ')'; sel.appendChild(o); }); out.appendChild(sel);
    const btn = document.createElement('button'); btn.textContent = '이 곳에 넣기'; out.appendChild(btn);
    btn.onclick = () => {
      const it = queue().find(x => x.id === sel.value); if(!it) return;
      const pm = CFG.placeIdRe.exec(snap.href || location.href), placeUrl = pm ? CFG.urls.entry(pm[1]) : '';
      pushResult({ id:it.id, name:it.name }, f.mobiles.length ? { chk:'found', nums:f.mobiles, note:'네이버 장소 정보(직접 열어 본 화면)', placeUrl } : { chk:'none', note:'소개 글에 휴대폰 번호 없음(직접 확인)', placeUrl });
      out.textContent = '넣었습니다: ' + it.name; render();
    };
  }

  /* ---------- 패널 ---------- */
  const CSS = `:host{all:initial}
  .box{position:fixed;right:10px;bottom:10px;z-index:2147483647;width:300px;max-height:92vh;overflow:auto;font:13px/1.4 "Malgun Gothic",sans-serif;color:#12202e;background:#fff;border:2px solid #0a6a7d;border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.3)}
  .hd{display:flex;align-items:center;gap:6px;padding:5px 8px;background:#0a6a7d;color:#fff;border-radius:7px 7px 0 0;cursor:pointer;font-weight:700}
  .hd span{flex:1}.bd{padding:7px 8px}.bd[hidden]{display:none}
  .st{font-weight:700;margin-bottom:4px}.warn{color:#9b1c1c;font-weight:700;margin:3px 0}.muted{color:#4a5b6b;font-size:12px}
  button{font:inherit;margin:2px 3px 2px 0;padding:4px 8px;border:1px solid #0a6a7d;border-radius:6px;background:#fff;color:#0a6a7d;cursor:pointer;font-weight:700}
  button.pri{background:#0a6a7d;color:#fff} button.bad{border-color:#9b1c1c;color:#9b1c1c}
  ul{margin:3px 0;padding-left:16px;font-size:12px} select,input{font:inherit;max-width:100%} input{width:50px}
  details{margin-top:4px} #manual{margin-top:4px;padding-top:4px;border-top:1px solid #c9d8e3} #manual select{display:block;margin:3px 0;width:100%}`;
  function buildPanel(){
    const hostEl = document.createElement('div'); hostEl.id = 'oh-helper-panel';
    const root = hostEl.attachShadow({ mode:'open' });
    root.innerHTML = `<style>${CSS}</style><div class="box"><div class="hd" id="hd"><span>번호 찾기 도우미</span><b id="tg">▾</b></div><div class="bd" id="bd">
      <div class="st" id="st"></div><div class="warn" id="warn" hidden></div><div id="ctl"></div><div class="muted" id="sub"></div>
      <ul id="rc"></ul>
      <div><button id="copy">로그 복사</button><button id="clr">로그 지우기</button></div>
      <details id="set"><summary>설정</summary><div class="muted">쉬는 시간(초) <input id="wmin" type="number"> ~ <input id="wmax" type="number"> (최소 ${CFG.limits.minWaitSec})<br>한 번에 최대 <input id="rmax" type="number"> 곳 (최대 ${CFG.limits.runMaxCap})<br>허용 시간 <input id="hf" type="number">시 ~ <input id="ht" type="number">시<br>하루 최대 ${CFG.limits.dayMax}곳 (고정)</div></details>
      <div id="manual-wrap"><button id="man">이 가게 번호 찾기</button><div id="manual" class="muted"></div></div></div></div>`;
    document.documentElement.appendChild(hostEl);
    const q = s => root.querySelector(s);
    P = { root, q, flashT:0 };
    q('#hd').onclick = () => { const b = q('#bd'); b.hidden = !b.hidden; q('#tg').textContent = b.hidden ? '▸' : '▾'; sv('panelHidden', b.hidden); };
    if(gv('panelHidden', false)){ q('#bd').hidden = true; q('#tg').textContent = '▸'; }
    q('#copy').onclick = () => { const t = gv('log', []).join('\n'); try{ if(typeof GM_setClipboard === 'function') GM_setClipboard(t, 'text'); else navigator.clipboard.writeText(t); flash('로그를 복사했어요'); }catch(e){ flash('복사하지 못했어요'); } };
    q('#clr').onclick = () => { sv('log', []); flash('로그를 지웠어요'); };
    q('#man').onclick = manualFind;
    const st = settings();
    [['#wmin', 'waitMin', st.waitMin], ['#wmax', 'waitMax', st.waitMax], ['#rmax', 'runMax', st.runMax], ['#hf', 'hourFrom', st.hourFrom], ['#ht', 'hourTo', st.hourTo]].forEach(([sel, key, val]) => {
      const el = q(sel); el.value = val;
      el.onchange = () => { const s = gv('settings', {}); s[key] = Number(el.value); sv('settings', s); const n = settings(); q('#wmin').value = n.waitMin; q('#wmax').value = n.waitMax; q('#rmax').value = n.runMax; q('#hf').value = n.hourFrom; q('#ht').value = n.hourTo; };
    });
    q('#ctl').addEventListener('click', e => { const a = e.target.closest('[data-do]'); if(!a) return; ({ start:startRun, pause:pauseRun, resume:resumeRun, abort:abortRun })[a.dataset.do](); });
  }
  function flash(msg){ if(!P) return; const w = P.q('#warn'); w.hidden = false; w.textContent = msg; clearTimeout(P.flashT); P.flashT = setTimeout(() => { w.hidden = true; }, 7000); log('안내: ' + msg); }
  function render(){
    if(!P) return;
    const run = getRun(), q = queue(), st = settings(), cur = run.cur;
    const running = run.on && !run.paused, d = daily();
    P.q('#st').textContent = running ? (cur ? '확인 중: ' + cur.name : '쉬는 중') : run.on && run.paused ? '일시정지' : '멈춰 있음';
    const sec = Math.max(0, Math.ceil(((run.nextAt || 0) - NOW()) / 1000));
    P.q('#sub').textContent = ((run.done || 0) + '/' + (run.maxRun || st.runMax)) + ' · 남은 대기열 ' + q.length + (running && !cur && sec ? ' · 다음까지 ' + sec + '초' : '') + ' · 오늘 ' + d.n + '/' + CFG.limits.dayMax;
    if(run.stop && !running){ const w = P.q('#warn'); w.hidden = false; w.textContent = run.stop; }
    const ctl = P.q('#ctl'), html = running ? '<button data-do="pause">일시정지</button><button class="bad" data-do="abort">중단</button>' : run.on && run.paused ? '<button class="pri" data-do="resume">다시 시작</button><button class="bad" data-do="abort">중단</button>' : '<button class="pri" data-do="start">시작</button>';
    if(ctl.dataset.h !== html){ ctl.innerHTML = html; ctl.dataset.h = html; }
    const rc = gv('recent', []), rcHtml = rc.map(x => '<li></li>').join('');
    const ul = P.q('#rc'); if(ul.children.length !== rc.length || ul.dataset.s !== rc.join('|')){ ul.innerHTML = rcHtml; rc.forEach((x, i) => { ul.children[i].textContent = x; }); ul.dataset.s = rc.join('|'); }
    const manual = !!(CFG.placeIdRe.test(location.pathname) || CFG.placeIdRe.test(location.href) || (isPlaceHost && !inFrame));
    P.q('#manual-wrap').hidden = !manual;
  }
  function bootTop(){
    // 오래 멈춰 있던 실행(브라우저를 닫았다 연 경우)은 일시정지로 두고 사용자가 다시 시작하게 함
    const run = getRun();
    if(run.on && !run.paused && NOW() - (gv('hb', 0) || 0) > CFG.timing.resumeMaxIdleMs){ setRun(r => ({ ...r, paused:true, cur:null })); log('오래 멈춰 있어서 일시정지로 두었습니다. 다시 시작을 눌러 주세요'); }
    buildPanel(); render(); log('조종 시작: ' + location.pathname.slice(0, 60));
    setInterval(tick, CFG.timing.tickMs); tick();
    ['queue', 'run', 'results', 'recent'].forEach(k => onChange(k, () => render()));
    if(run.on && !run.paused && !inHours()) tick();
  }
  function bootPlaceTop(){ buildPanel(); render(); log('장소 페이지에서 수동 보조 시작'); setInterval(render, 2000); }

  /* ===================== 시작 ===================== */
  onReady(() => {
    try{
      if(isApp && !inFrame) bootApp();
      else if(isTopHost && !inFrame) { bootTop(); }
      else if(isPlaceHost && inFrame) bootWorker();
      else if(isPlaceHost && !inFrame) bootPlaceTop();
      else if(isTopHost && inFrame) bootWorker();         // 지도 안의 다른 iframe(혹시 장소 글이 여기 있을 때)
    }catch(e){ try{ console.error('[번호도우미]', e); }catch(x){} }
  });
})();

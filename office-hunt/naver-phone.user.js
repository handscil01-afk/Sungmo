// ==UserScript==
// @name         사무실 찾기 – 네이버 번호 찾기 도우미
// @namespace    https://handscil01-afk.github.io/Sungmo/
// @version      1.2.2
// @description  사무실 찾기 앱의 "추가 연락처 안 찾아본 곳"을 네이버 지도에서 한 곳씩 천천히 찾아, 맞는 가게인지 확인하고 홈·정보 화면의 전화번호를 모두 앱에 넣어 줍니다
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
// @grant        unsafeWindow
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
 *               ② 검색 결과(iframe)에서 '상호'와 '동'이 모두 맞는 곳의 장소 번호(place id)를 고름 (하나도 없으면 확인 필요)
 *               ③ 홈 탭(…/entry/place/<id>?placePath=/home)에서 상호와 도로명 주소(길 이름·번지)가 맞는지 다시 확인
 *               ④ 2~4초 뒤 정보 탭(…?placePath=/information)을 열고, 두 화면의 글에서 전화번호를 모두 모음
 *                  (휴대폰·070·050x·02 등 지역번호·15xx. 추천·비슷한 장소 영역은 읽지 않음)
 *               ⑤ 결과를 저장소에 넣고, 30~60초(무작위) 쉰 뒤 다음 곳
 *     페이지를 옮길 때마다 새로 불러오므로 모든 진행 상태는 GM 저장소(oh_run)에 있고, 새 페이지가 이어서 함.
 *     보안문자·"비정상적인 접근"·로그인 요구·빈 화면 3번 연속이면 즉시 멈추고 알림.
 *
 *  3) 네이버 장소 iframe (pcmap.place.naver.com 등, window !== top)  → "눈" 역할
 *     화면 글이 안정되면 {주소, 제목, 본문 글(innerText), 장소 링크들}을 맨 위 창에 postMessage 로 보냄.
 *     (맨 위 창은 다른 출처라 iframe 안을 직접 못 읽음)
 *
 * ===================== 고칠 곳 =====================
 *  검색 목록의 모양은 저장한 실제 화면으로 확인했고, 홈·정보 화면은 직접 확인하지 못한 추측입니다. 아래 CFG 한 곳에 모아 두었습니다.
 *   - CFG.urls            검색·홈·정보 주소 모양 (네이버가 주소를 바꾸면 여기)
 *   - CFG.placeIdRe       주소에서 장소 번호를 뽑는 규칙 (CFG.framePathRe 는 장소 iframe 주소용)
 *   - CFG.list.*          검색 결과 목록: 장소 번호(data-nlog-params 의 place_id 또는 링크)·상호·업종·동 주소를 읽는 셀렉터
 *                         (상호·업종 셀렉터는 네이버가 바꾸기 쉬움. 안 맞으면 항목의 첫 글자 조각을 상호로 봄)
 *   - CFG.info.*          홈·정보 화면: 상호 셀렉터, "다른 장소 추천" 영역이 시작되는 글자(그 뒤는 안 읽음), 빼는 번호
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
    version:'1.2.2',
    hosts:{
      app:/^(handscil01-afk\.github\.io|localhost:8080)$/,
      top:/^map\.naver\.com$/,
      place:/^(pcmap|m)\.place\.naver\.com$/,
    },
    topOrigin:'https://map.naver.com',
    urls:{
      mapHome:'https://map.naver.com/',
      search:q => 'https://map.naver.com/p/search/' + encodeURIComponent(q),
      home:id => 'https://map.naver.com/p/entry/place/' + id + '?placePath=/home',
      info:id => 'https://map.naver.com/p/entry/place/' + id + '?placePath=/information',
    },
    placeIdRe:/\/place\/(\d{5,})/,                        // 장소 번호가 들어 있는 주소 모양
    framePathRe:/\/[a-z]+\/(\d{5,})(?:\/|$)/,             // 장소 iframe 주소(/place/<번호>/home 처럼 업종 이름이 달라질 수 있음)
    list:{
      nlogSel:'[data-nlog-params*="place_id"]',            // 실제 목록: 링크 주소에 번호가 없고 이 속성(JSON)에 있음
      linkSel:'a[href*="/place/"]',                        // 예전 방식(링크 주소에 번호)도 함께 봄
      itemSel:'li, [role=listitem], [class*=item]',        // 링크를 감싸는 한 항목(가장 가까운 것)
      nameSel:'.YwYLL',                                    // 상호 (난독화된 이름이라 바뀔 수 있음)
      catSel:'.YzBgS',                                     // 업종
      areaSel:'[data-nlog-area$="vsl.address"]',           // '서울 동작구 ○○동' 글
      skipRe:/^(\d{1,3}|광고|AD|플러스|톡톡|예약|쿠폰|N|Npay|새로오픈)$/i,   // 상호·업종이 아닌 표시 글
      realtorRe:/중개|부동산/,                             // 이 업종을 먼저 고름
      emptyRe:/검색\s*결과가\s*없|결과가\s*없습니다|일치하는\s*(장소|결과)가\s*없|조건에\s*맞는\s*(업체|장소)가\s*없/,
    },
    info:{
      nameSel:'#_title span:first-child, .GHAhO',          // 홈·정보 화면의 상호 (추측)
      cutMarkers:['이 장소와 비슷한', '비슷한 장소', '주변 추천', '추천 장소', '관련 장소', '함께 많이 찾는', '이런 곳은 어때요'],
      skipNums:['15883820'],                               // 네이버 고객센터처럼 가게 번호가 아닌 것
      maxNums:8,
      minText:60,                                          // 이보다 짧으면 정보를 못 읽은 것으로 봄
      expandRe:/^(펼쳐보기|펼치기|내용\s*더보기|더보기)$/,
      expand:true,                                         // 정보 탭에서만 접힌 소개 글 펼치기(최대 5번). 홈 탭의 '더보기'는 사진·리뷰 탭으로 넘어가므로 누르지 않음
      expandAvoidRe:/사진|리뷰|블로그|소식|메뉴|쿠폰|방문자|이미지|동영상|지도/,   // 이런 글이 단추나 그 영역에 있으면 다른 탭으로 가는 단추로 보고 안 누름
    },
    blockRe:/자동\s*입력\s*방지|보안\s*문자|비정상적인\s*접근|비정상\s*접근|captcha|로봇이\s*아님|일시적으로\s*(이용|접근)|접속이\s*제한/i,   // 보안문자·접속 제한 화면의 글
    loginRe:/로그인이?\s*필요|로그인\s*후\s*(이용|확인)/,                   // 로그인 요구 (지도 화면 안의 평소 문구와 섞이지 않게 iframe 글·거의 빈 화면에서만 봄)
    timing:{ pollMs:700, stableN:2, workerMaxMs:25000, searchWaitMs:22000, infoWaitMs:28000, gapMinMs:2000, gapMaxMs:4000, tabWaitMs:8000, tickMs:1000, lockStaleMs:8000, resumeMaxIdleMs:10 * 60 * 1000 },
    limits:{ minWaitSec:20, waitMin:30, waitMax:60, runMax:50, runMaxCap:100, dayMax:150, hourFrom:9, hourTo:18, blankStop:3 },
    tails:/공인중개사사무소|공인중개사무소|공인중개사|중개사무소|중개법인|부동산중개|사무소|중개/g,
  };
  if(TEST) (function merge(a, b){ for(const k in b){ if(b[k] && typeof b[k] === 'object' && !(b[k] instanceof RegExp) && !Array.isArray(b[k]) && a[k]) merge(a[k], b[k]); else a[k] = b[k]; } })(CFG, TEST.cfg || TEST);

  /* ===================== 글에서 번호 찾기 · 상호·동·주소 비교 (번호 규칙은 앱 js/data.js 와 같음) ===================== */
  const toAscii = s => String(s == null ? '' : s).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[‐‑‒–—―−－]/g, '-');
  const digitsOf = s => toAscii(s).replace(/\D/g, '');
  function fmtMobile(d){ return d.length === 11 ? d.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3') : d.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3'); }
  /* mobiles: 휴대폰(010·011·016·017·018·019), others: 02·지역번호·070·050x·15xx 대표번호 */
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
  /* 글의 모든 전화번호: 휴대폰 → 인터넷전화 → 나머지 순 */
  function allPhones(text){
    const f = findPhones(text), net = f.others.filter(n => /^070/.test(digitsOf(n)));
    return mergeNums([...f.mobiles, ...net, ...f.others.filter(n => !net.includes(n))]);
  }
  function mergeNums(list){
    const out = [];
    list.forEach(n => { const d = digitsOf(n); if(d && !CFG.info.skipNums.includes(d) && !out.some(x => digitsOf(x) === d)) out.push(n); });
    return out.slice(0, CFG.info.maxNums);
  }
  /* 상호 비교용: 괄호·공백·"공인중개사사무소/부동산중개" 같은 꼬리를 떼고 소문자로 */
  function normShop(s){
    return String(s || '').toLowerCase().replace(/\([^)]*\)|（[^）]*）|\[[^\]]*\]/g, '').replace(/㈜|주식회사|\(주\)|\(유\)|\(합\)/g, '')
      .replace(/[\s\-_·.,'"’`!&]/g, '').replace(CFG.tails, '');
  }
  const coreShop = s => normShop(s).replace(/부동산/g, '');
  /* 같은 가게인지: 정리한 이름이 같거나, 한쪽이 다른 쪽을 포함(짧은 쪽이 4글자 이상일 때만. '동양' 같은 짧은 말만 겹치면 다른 곳) */
  function nameMatch(a, b){
    const x = normShop(a), y = normShop(b); if(!x || !y) return false;
    if(x === y) return true;
    const cx = coreShop(a), cy = coreShop(b);
    if(cx && cy && cx === cy) return true;
    const inside = (p, q) => { const [s, l] = p.length <= q.length ? [p, q] : [q, p]; return s.length >= 4 && l.includes(s); };
    return inside(x, y) || inside(cx, cy);
  }
  /* 동 비교: '상도1동' = '상도동'. area('서울 동작구 흑석동')에 동이 없으면 통과, 다른 구면 탈락 */
  const plainDong = d => String(d || '').replace(/\s/g, '').replace(/제?\d+(?=동$)/, '');
  function dongMatch(dong, area){
    const a = String(area || ''), gu = /([가-힣]+구)(?![가-힣])/.exec(a);
    if(gu && gu[1] !== '동작구') return false;
    const m = /(?:^|\s)([가-힣]+\d*동)(?![가-힣0-9])/.exec(a.replace(/동작구/g, ' '));
    return !m || !dong || plainDong(m[1]) === plainDong(dong);
  }
  /* 도로명 주소: 글에서 '…구 ○○로 12' 줄 찾기 · 길 이름과 번지 뽑기 */
  const joinRoad = s => String(s || '').replace(/\([^)]*\)/g, ' ').replace(/([로길])\s+(\d+[가-힣]?길)/g, '$1$2');
  function parseRoad(s){ const m = /([가-힣0-9·.]+(?:로|길))\s*(\d+(?:-\d+)?)(?![\d가-힣]*길)/.exec(joinRoad(s)); return m ? { road:m[1], num:m[2] } : null; }
  function roadLine(text){
    for(const l of lines(text)){
      const m = /(?:서울(?:특별시|시)?\s*)?[가-힣]{1,4}구\s+[가-힣0-9·.]+(?:로|길)(?:\s?\d+[가-힣]?길)?\s*\d+/.exec(l);
      if(m) return l.slice(m.index, m.index + 80).replace(/(\s+(지도|내비게이션|거리뷰|복사|주소\s*복사|길찾기))+\s*$/, '').trim();
    }
    return '';
  }
  /* 우리 주소와 네이버 주소 줄 비교: same 같음 / numdiff 번지만 다름 / diff 다름 / unknown 확인 못 함 */
  function addrCheck(addr, line){
    if(!line) return 'unknown';
    const gu = /([가-힣]{1,4}구)\s/.exec(line);
    if(gu && !gu[1].endsWith('동작구')) return 'diff';
    const a = parseRoad(addr), b = parseRoad(line);
    if(!a || !b) return 'unknown';
    return a.road !== b.road ? 'diff' : a.num === b.num ? 'same' : 'numdiff';
  }
  const addrScore = (addr, text) => ({ same:2, numdiff:1 })[addrCheck(addr, roadLine(text))] || 0;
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
  if(TEST && TEST.exportTo) TEST.exportTo({ findPhones, allPhones, normShop, nameMatch, dongMatch, parseRoad, roadLine, addrCheck, addrScore, cutInfo, snapshot, CFG, settings });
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
  /* 화면에 보이는 글 조각(요소 하나의 글)을 차례로. 화면낭독기용 숨김 글(place_blind)은 뺌 */
  function leafTexts(root, max){
    const out = [];
    if(!root) return out;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while(out.length < max && (n = w.nextNode())){
      const t = String(n.nodeValue || '').replace(/\s+/g, ' ').trim(), p = n.parentElement;
      if(!t || !p || p.closest('.place_blind, script, style, noscript')) continue;
      out.push(t);
    }
    return out;
  }
  function oneLine(el){ return el ? (lines(el.innerText || el.textContent)[0] || '') : ''; }
  /* 검색 결과 한 항목 → { id, name, cat, area, text } */
  function readItem(id, it){
    const L = CFG.list, leaf = leafTexts(it, 20).filter(t => !L.skipRe.test(t));
    const name = oneLine(it.querySelector(L.nameSel)) || leaf[0] || '';
    const cat = oneLine(it.querySelector(L.catSel)) || leaf[leaf.indexOf(name) + 1] || '';
    const area = oneLine(it.querySelector(L.areaSel)) || lines(it.innerText).find(l => /[가-힣]+(구|군)\s+[가-힣0-9]+(동|가)(?![가-힣])/.test(l)) || '';
    return { id, name, cat, area, text:String(it.innerText || '').trim().slice(0, 600) };
  }
  function snapshot(){
    const body = document.body; const text = body ? (body.innerText || '') : '';
    const pm = CFG.framePathRe.exec(location.pathname);
    const links = [], seen = new Set(), heads = [];
    const push = (id, el) => {
      if(!id || seen.has(id)) return;
      seen.add(id); links.push(readItem(id, el.closest('li') || el.closest(CFG.list.itemSel) || el.parentElement || el));
    };
    try{
      if(!pm){
        document.querySelectorAll(CFG.list.nlogSel).forEach(el => {
          const m = /"place_id"\s*:\s*"?(\d{5,})/.exec(el.getAttribute('data-nlog-params') || ''); if(m) push(m[1], el);
        });
        document.querySelectorAll(CFG.list.linkSel).forEach(a => { const m = CFG.placeIdRe.exec(a.getAttribute('href') || a.href || ''); if(m) push(m[1], a); });
      }else{
        document.querySelectorAll(CFG.info.nameSel).forEach(el => { const t = oneLine(el); if(t) heads.push(t); });
        heads.push(...leafTexts(body, 8));
      }
    }catch(e){}
    const ap = pm ? apolloText(pm[1]) : '';
    return { href:location.href, path:location.pathname, title:document.title || '', text:text.slice(0, 30000), apollo:ap, links:links.slice(0, 30), heads:heads.slice(0, 12), kind:pm ? 'info' : 'list', id:pm ? pm[1] : '' };
  }
  let expandedN = 0;
  function tryExpand(){
    if(!CFG.info.expand || expandedN >= 5) return;
    if(!/\/information(\/|$)/.test(location.pathname)) return;      // 정보 탭에서만
    try{
      const els = Array.from(document.querySelectorAll('[aria-expanded="false"], button, [role=button], a:not([href]), a[href="#"], a[href$="#"], span[role=button]'));
      for(const el of els){
        if(expandedN >= 5) break;
        if(el.dataset.ohx) continue;
        const t = String(el.textContent || '').replace(/\s+/g, ' ').trim(), aria = el.getAttribute('aria-label') || '';
        const href = el.getAttribute('href') || '';
        if(href && href !== '#' && !/#$/.test(href)) continue;                       // 다른 화면으로 가는 링크
        const area = String(el.getAttribute('data-nlog-area') || '') + ' ' + aria;
        if(CFG.info.expandAvoidRe.test(t + ' ' + area)) continue;
        const isExp = el.getAttribute('aria-expanded') === 'false' && t.length <= 20 && !/주소|영업|시간|길찾기|공유|저장/.test(t);
        if(!(CFG.info.expandRe.test(t) || /펼쳐보기|펼치기/.test(aria) || isExp)) continue;
        el.dataset.ohx = '1'; el.click(); expandedN++;
      }
    }catch(e){}
  }
  /* 페이지 안 자료(__APOLLO_STATE__)에서 이 장소의 전화·소개 글: 접힌 글을 못 펼쳐도 번호를 읽게 */
  function apolloText(id){
    if(!id) return '';
    try{
      let st = null;
      try{ st = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window).__APOLLO_STATE__; }catch(e){}
      if(!st){
        for(const sc of document.querySelectorAll('script:not([src])')){
          const t = sc.textContent || ''; const i = t.indexOf('__APOLLO_STATE__'); if(i < 0) continue;
          const j = t.indexOf('{', i); if(j < 0) continue;
          let depth = 0, k = j, inStr = false, esc = false;
          for(; k < t.length; k++){ const c = t[k]; if(inStr){ if(esc) esc = false; else if(c === '\\') esc = true; else if(c === '"') inStr = false; continue; } if(c === '"') inStr = true; else if(c === '{') depth++; else if(c === '}'){ depth--; if(!depth) break; } }
          try{ st = JSON.parse(t.slice(j, k + 1)); }catch(e){} if(st) break;
        }
      }
      if(!st || typeof st !== 'object') return '';
      const out = [];
      Object.keys(st).forEach(key => {
        if(!key.includes(String(id))) return;                         // 이 장소 것만 (추천 장소 제외)
        const o = st[key]; if(!o || typeof o !== 'object') return;
        ['phone', 'virtualPhone', 'tel', 'description', 'desc', 'introduction'].forEach(f => { if(typeof o[f] === 'string' && o[f]) out.push(o[f]); });
      });
      return out.join('\n').slice(0, 5000);
    }catch(e){ return ''; }
  }
  function postToTop(snap, final){
    if(!inFrame) return;
    try{ window.top.postMessage({ __oh:1, final, ...snap }, '*'); }catch(e){}
  }
  /* 네이버가 placePath 를 무시하고 사진 탭 등으로 열 때: 장소 iframe 안에서 원하는 탭(홈/정보) 주소로 바로 옮김 (한 장소·탭마다 2번까지) */
  function fixTab(){
    try{
      const run = gv('run', {}), cur = run && run.cur; if(!run.on || !cur || !cur.placeId) return false;
      const want = cur.step === 'home' ? 'home' : cur.step === 'info' ? 'information' : ''; if(!want) return false;
      const m = /^(\/[a-z]+\/(\d{5,}))(\/[a-z]+)?/.exec(location.pathname); if(!m || m[2] !== String(cur.placeId)) return false;
      if((m[3] || '') === '/' + want) return false;
      const key = 'ohTab:' + cur.placeId + ':' + want, n = Number(sessionStorage.getItem(key) || 0); if(n >= 2) return false;
      sessionStorage.setItem(key, String(n + 1));
      location.replace(location.origin + m[1] + '/' + want + location.search);
      return true;
    }catch(e){ return false; }
  }
  function bootWorker(){
    if(fixTab()) return;
    let last = '', stable = 0, t0 = NOW(), done = false;
    window.addEventListener('message', e => { if(e.data && e.data.oh === 'scan'){ postToTop(snapshot(), true); } });
    const iv = setInterval(() => {
      if(done) return;
      if(fixTab()){ done = true; clearInterval(iv); return; }   // 네이버가 뒤늦게 사진 탭으로 바꿨을 때도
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
    rs.push({ key, id:cur.id, name:cur.name, chk:res.chk, nums:res.nums || [], note:res.note || '', placeName:res.placeName || '', placeAddr:res.placeAddr || '', placeUrl:res.placeUrl || '', at:NOW() });
    sv('results', rs);
    sv('queue', queue().filter(q => q.id !== cur.id));
    const d = daily(); d.n++; sv('daily', d);
    const line = cur.name + ' → ' + (res.chk === 'found' ? '번호 ' + (res.nums || []).join(', ') + (res.note ? ' (' + res.note + ')' : '') : res.chk === 'none' ? '번호 없음' : '확인 필요(' + (res.note || '') + ')') + (res.placeName ? ' [네이버: ' + res.placeName + ']' : '');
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
      if(r.kind === 'list') (r.links || []).forEach(l => out.push({ id:l.id, names:[l.name], cat:l.cat, area:l.area, from:'list' }));
      else if(r.kind === 'info' && r.id) out.push({ id:r.id, names:pageNames(r), cat:'', area:'', from:'info' });
    });
    return out;
  }
  const pageNames = r => [...(r.heads || []), ...nameLines(r.title), ...nameLines(r.text)].filter(Boolean);
  function stepSearch(run, cur){
    const b = isBlocked(); if(b){ stopRun('네이버가 확인 화면을 보여 줍니다(' + b + '). 직접 통과한 뒤 다시 시작하세요', true); return; }
    const elapsed = NOW() - cur.t0, listRep = reports.find(r => r.kind === 'list' && r.final), anyFinal = reports.some(r => r.final);
    const cands = candidates();
    const named = cands.filter(c => c.names.some(n => nameMatch(cur.name, n)));
    const rank = c => CFG.list.realtorRe.test(c.cat || '') ? 2 : c.cat ? 0 : 1;          // 중개업 먼저, 임대업·아파트관리 등은 뒤로
    const hit = named.filter(c => dongMatch(cur.dong, c.area)).sort((a, b2) => rank(b2) - rank(a))[0];
    if(hit && anyFinal){
      const nm = hit.names.find(n => nameMatch(cur.name, n));
      log('상호·동 일치: ' + hit.id + ' (' + nm + (hit.area ? ', ' + hit.area : '') + ')');
      setRun(r => ({ ...r, cur:{ ...r.cur, step:'home', placeId:hit.id, t0:NOW(), nav:true } }));
      reports = []; location.href = CFG.urls.home(hit.id); return;
    }
    if(!cands.length && reports.some(r => CFG.list.emptyRe.test(r.text || ''))){ retryOrFinish(cur, { chk:'check', note:'검색 결과 없음' }); return; }
    if(!hit && anyFinal && elapsed > 4000 && (listRep || reports.some(r => r.kind === 'info'))){
      const first = cands[0] ? cands[0].names[0] : '';
      const note = !cands.length ? '검색 결과를 읽지 못함' : named.length ? '동이 다른 결과만 있음(' + named[0].names[0] + ', ' + named[0].area + ')' : '상호가 맞는 결과 없음(첫 결과: ' + first + ')';
      retryOrFinish(cur, { chk:'check', note }); return;
    }
    if(elapsed > CFG.timing.searchWaitMs){
      const blank = isBlank();
      if(blank) finishItem({ chk:'check', note:'빈 화면(검색 결과가 안 열림)' }, true);
      else retryOrFinish(cur, { chk:'check', note:'검색 결과를 읽지 못함(시간 초과)' });
    }
  }
  /* 지금 장소의 iframe 보고 가운데 원하는 탭(home/information) 것. 끝난(final) 것, 글이 긴 것 먼저 */
  function placeReport(id, tab){
    const onTab = r => String(r.path || r.href || '').includes('/' + tab) ? 1 : 0;
    return reports.filter(r => r.kind === 'info' && r.id === id)
      .sort((a, b2) => onTab(b2) - onTab(a) || (b2.final ? 1 : 0) - (a.final ? 1 : 0) || String(b2.text || '').length - String(a.text || '').length)
      .map(r => ({ ...r, onTab:!!onTab(r) }))[0];
  }
  /* 홈 탭: 상호·주소를 확인하고 번호를 모은 뒤 정보 탭으로 */
  function stepHome(run, cur){
    const b = isBlocked(); if(b){ stopRun('네이버가 확인 화면을 보여 줍니다(' + b + '). 직접 통과한 뒤 다시 시작하세요', true); return; }
    const elapsed = NOW() - cur.t0, placeUrl = CFG.urls.home(cur.placeId), rep = placeReport(cur.placeId, 'home');
    if(rep && rep.final && (rep.onTab || elapsed > CFG.timing.tabWaitMs)){
      const full = String(rep.text || '');
      if(full.length < CFG.info.minText){ finishItem({ chk:'check', note:'홈 화면의 글이 너무 짧음', placeUrl }, false); return; }
      const names = pageNames(rep), placeName = (names.find(n => nameMatch(cur.name, n)) || '').slice(0, 80);
      if(!placeName){ finishItem({ chk:'check', note:'상호 불일치(페이지: ' + (names[0] || '') + ')', placeName:(names[0] || '').slice(0, 80), placeUrl }); return; }
      const body = cutInfo(full), placeAddr = roadLine(body), chk = addrCheck(cur.addr, placeAddr);
      if(chk === 'diff'){ finishItem({ chk:'check', note:'주소 다름(네이버: ' + placeAddr + ')', placeName, placeAddr, placeUrl }); return; }
      const note = chk === 'numdiff' ? '번지 다름' : chk === 'unknown' ? '주소 확인 못 함' : '';
      const nums = mergeNums([...allPhones(body), ...allPhones(String(rep.apollo || ''))]), gap = CFG.timing.gapMinMs + Math.random() * (CFG.timing.gapMaxMs - CFG.timing.gapMinMs);
      log('홈 확인: ' + placeName + ' / ' + (placeAddr || '주소 못 찾음') + (note ? ' (' + note + ')' : '') + ', 번호 ' + nums.length + '개');
      setRun(r => ({ ...r, cur:{ ...r.cur, step:'gap', go:NOW() + gap, t0:NOW(), home:{ nums, placeName, placeAddr, note } } }));
      reports = []; return;
    }
    if(elapsed > CFG.timing.infoWaitMs){ const blank = isBlank(); finishItem({ chk:'check', note:blank ? '빈 화면(가게 화면이 안 열림)' : '홈 화면을 읽지 못함(시간 초과)', placeUrl }, blank); }
  }
  /* 정보 탭: 번호를 더 모으고 결과를 냄 */
  function stepInfo(run, cur){
    const b = isBlocked(); if(b){ stopRun('네이버가 확인 화면을 보여 줍니다(' + b + '). 직접 통과한 뒤 다시 시작하세요', true); return; }
    const elapsed = NOW() - cur.t0, placeUrl = CFG.urls.home(cur.placeId), h = cur.home, rep = placeReport(cur.placeId, 'information');
    const ready = rep && rep.final && (rep.onTab || elapsed > CFG.timing.tabWaitMs) && String(rep.text || '').length >= CFG.info.minText;
    if(!ready && elapsed <= CFG.timing.infoWaitMs) return;
    const nums = mergeNums([...h.nums, ...(ready ? allPhones(cutInfo(String(rep.text || ''))) : []), ...(rep ? allPhones(String(rep.apollo || '')) : [])]);
    const note = [h.note, ready ? '' : '정보 탭을 못 읽음'].filter(Boolean).join(' · ');
    const res = { placeName:h.placeName, placeAddr:h.placeAddr, placeUrl };
    if(nums.length) finishItem({ ...res, chk:'found', nums, note });
    else if(ready) finishItem({ ...res, chk:'none', note:['홈·정보 화면에 전화번호 없음', note].filter(Boolean).join(' · ') });
    else finishItem({ ...res, chk:'check', note:'정보 화면을 읽지 못함(시간 초과)' });
  }
  function tick(){
    if(!amOwner()) { render(); return; }
    sv('hb', NOW());
    const run = getRun();
    if(!run.on || run.paused){ render(); return; }
    if(!inHours()){ stopRun('허용 시간대(' + settings().hourFrom + ':00~' + settings().hourTo + ':00)를 벗어나 멈춤'); return; }
    if(!run.cur){ if(NOW() >= (run.nextAt || 0)) startNext(run); render(); return; }
    if(run.cur.step === 'wait' && NOW() - run.cur.t0 > 8000){ const qs = queriesFor(run.cur), q2 = qs[Math.min(run.cur.qi || 0, qs.length - 1)]; setRun(x => ({ ...x, cur:{ ...x.cur, step:'search', t0:NOW(), nav:true } })); reports = []; location.href = CFG.urls.search(q2); return; }
    const c = run.cur;
    if(c.step === 'gap'){
      if(NOW() >= (c.go || 0)){ setRun(x => ({ ...x, cur:{ ...x.cur, step:'info', t0:NOW(), nav:true } })); reports = []; location.href = CFG.urls.info(c.placeId); }
    }
    else if(c.step === 'search') stepSearch(run, c);
    else if(c.step === 'home' || (c.step === 'info' && !c.home)){ if(c.step === 'info'){ setRun(x => ({ ...x, cur:{ ...x.cur, step:'home', t0:NOW() } })); reports = []; location.href = CFG.urls.home(c.placeId); } else stepHome(run, c); }
    else if(c.step === 'info') stepInfo(run, c);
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
    if(!snap){ out.textContent = '가게 화면을 읽지 못했어요. 가게의 "홈"이나 "정보" 탭이 열려 있는지 확인해 주세요.'; return; }
    const b = CFG.blockRe.exec(String(snap.text || '').slice(0, 4000)); if(b){ out.textContent = '확인 화면이 보입니다(' + b[0] + '). 먼저 통과해 주세요.'; return; }
    const full = String(snap.text || ''), body = cutInfo(full), names = pageNames(snap), pm = CFG.placeIdRe.exec(location.href) || CFG.framePathRe.exec(snap.path || '');
    const pid = snap.id || (pm ? pm[1] : ''), old = gv('manualAcc', {});
    // 같은 가게에서 홈·정보 탭을 차례로 누르면 번호를 모아 둠
    const acc = old.id === pid && pid && NOW() - old.at < 10 * 60 * 1000 ? old : { id:pid, nums:[], name:'', addr:'' };
    acc.nums = mergeNums([...acc.nums, ...allPhones(body), ...allPhones(String(snap.apollo || ''))]); acc.name = acc.name || (snap.heads || [])[0] || names[0] || ''; acc.addr = acc.addr || roadLine(body); acc.at = NOW();
    sv('manualAcc', acc);
    const q = queue().map(it => ({ it, s:(names.some(l => nameMatch(it.name, l)) ? 10 : 0) + addrScore(it.addr, full) })).sort((a, b2) => b2.s - a.s).slice(0, 8);
    out.innerHTML = '';
    const line = (text, bold) => { const d = document.createElement('div'); d.textContent = text; if(bold) d.style.fontWeight = '700'; out.appendChild(d); };
    line('가게: ' + acc.name + (acc.addr ? ' · ' + acc.addr : ''));
    line(acc.nums.length ? '모은 번호: ' + acc.nums.join(', ') : '전화번호를 못 찾았어요', true);
    line('"홈"과 "정보" 탭에서 각각 이 단추를 누르면 번호를 모아 둡니다.');
    if(!q.length){ line('대기열이 비어 있어요. 앱에서 곳을 먼저 보내 주세요.'); return; }
    const sel = document.createElement('select');
    q.forEach(x => { const o = document.createElement('option'); o.value = x.it.id; o.textContent = (x.s >= 10 ? '★ ' : '') + x.it.name + ' (' + x.it.dong + ')'; sel.appendChild(o); }); out.appendChild(sel);
    const btn = document.createElement('button'); btn.textContent = '이 곳에 넣기'; out.appendChild(btn);
    btn.onclick = () => {
      const it = queue().find(x => x.id === sel.value); if(!it) return;
      const res = { placeName:acc.name.slice(0, 80), placeAddr:acc.addr, placeUrl:pid ? CFG.urls.home(pid) : '' };
      pushResult({ id:it.id, name:it.name }, acc.nums.length ? { ...res, chk:'found', nums:acc.nums, note:'직접 확인' } : { ...res, chk:'none', note:'전화번호 없음(직접 확인)' });
      sv('manualAcc', {});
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

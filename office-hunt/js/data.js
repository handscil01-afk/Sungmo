'use strict';
/* ===================== 고정 값 · 계산 · CSV ===================== */
const DEFAULT_COND = `사무실 임차 매물 문의

[조건]
- 지역: 동작구 내
- 보증금: 5,000만 원
- 월세: 최대한 낮은 곳
- 면적: 상관없음
- 건축물대장상 용도: 노유자시설 (필수 조건입니다.)

[매물 범위]
건축물대장상 이미 노유자시설로 되어 있는 곳
 (어린이집, 노인복지시설, 주간보호센터 등이 있었던 자리나, 그런 시설이 있는 건물의 작은 호실도 괜찮습니다.)

[있으면 좋은 조건]
- 1층이거나 엘리베이터가 있는 곳
- 위반건축물이 아닌 곳

매물을 보내주실 때 건축물대장상 용도를 함께 알려주시면 감사하겠습니다.`;

const AG_ST = [
  { k:'none', n:'안 가 봄' }, { k:'sms', n:'단체문자 보냄' }, { k:'called', n:'전화함' }, { k:'waiting', n:'연락 기다림' }, { k:'inbound', n:'센터로 연락 옴' },
  { k:'visited', n:'다녀옴' }, { k:'got', n:'매물 받음' }, { k:'nolist', n:'해당 매물 없음' }, { k:'excl', n:'제외' }, { k:'other', n:'기타' },
];
const LS_ST = [
  { k:'review', n:'검토 중' }, { k:'seen', n:'보러 감' }, { k:'cand', n:'후보' }, { k:'drop', n:'탈락' }, { k:'other', n:'기타' },
];
const VERIFY = [{ k:'unk', n:'미확인' }, { k:'ok', n:'확인됨' }, { k:'gone', n:'폐업·없음' }];
const PREV = [{ k:'child', n:'어린이집' }, { k:'elder', n:'노인복지시설' }, { k:'day', n:'주간보호센터' }, { k:'other', n:'기타' }];
const YNU = [{ k:'y', n:'예' }, { k:'n', n:'아니오' }, { k:'u', n:'모름' }];
const USE3 = [{ k:'y', n:'예, 노유자시설입니다' }, { k:'n', n:'아니오' }, { k:'u', n:'확인 필요' }];
// 접근성·안전 점검 항목 (각각 예/아니오/모름 + 짧은 메모)
const ACC_ITEMS = [
  { k:'ramp', n:'경사로 있음, 출입구 턱 없음' },
  { k:'toilet', n:'장애인 화장실' },
  { k:'door', n:'출입문 폭이 휠체어가 지나갈 만큼 넓음' },
  { k:'ext', n:'소화기' },
  { k:'spr', n:'스프링클러' },
  { k:'alarm', n:'자동화재탐지설비' },
  { k:'exit', n:'비상구·피난 통로' },
  { k:'bus', n:'주변 대중교통' },
];
const DONGS = ['노량진동', '상도동', '상도1동', '본동', '흑석동', '동작동', '사당동', '대방동', '신대방동'];
const LS_FIELDS = ['addr', 'floor', 'area', 'deposit', 'rent', 'mgmt', 'agency', 'link', 'visit', 'use', 'prev', 'prevx', 'g1f', 'gok', 'st', 'stx'];

/* 상태 이름 (설정에서 고친 이름이 있으면 그것을 씀) */
function agLabel(k, cfg){ const o = AG_ST.find(x => x.k === k) || AG_ST[0]; return (cfg && cfg.ag && cfg.ag[o.k]) || o.n; }
function lsLabel(k, cfg){ const o = LS_ST.find(x => x.k === k) || LS_ST[0]; return (cfg && cfg.ls && cfg.ls[o.k]) || o.n; }
function agStatusText(a, cfg){ return a.st === 'other' && a.stx ? a.stx : agLabel(a.st || 'none', cfg); }
function lsStatusText(a, cfg){ return a.st === 'other' && a.stx ? a.stx : lsLabel(a.st || 'review', cfg); }

/* 매물 점검 요약 */
function listingSummary(l){
  const must = l.use === 'y' ? 'y' : l.use === 'n' ? 'n' : 'u';
  const good = (l.g1f === 'y' ? 1 : 0) + (l.gok === 'y' ? 1 : 0);
  const acc = ACC_ITEMS.filter(i => l['c_' + i.k] === 'y').length;
  return { must, good, goodMax:2, acc, accMax:ACC_ITEMS.length };
}
function basicHints(l){
  const out = [];
  if(l.deposit !== undefined && l.deposit !== null && l.deposit !== '') out.push({ ok:Number(l.deposit) <= 5000, t:Number(l.deposit) <= 5000 ? '보증금 5,000만 원 이내' : '보증금 5,000만 원 넘음' });
  if(l.area !== undefined && l.area !== null && l.area !== '') out.push({ ok:null, t:'면적 ' + Number(l.area) + '평' });   // 면적 조건은 상관없음: 판정 없이 참고만
  return out;
}
const dongFromAddr = a => { const m = /([가-힣]+[0-9]?동)(?![가-힣])/.exec(a || ''); return m && m[1] !== '동작구' ? m[1] : ''; };
const normName = s => String(s || '').replace(/\s+/g, '').replace(/[()（）\-·]/g, '').toLowerCase();
const agKey = a => a.regno ? 'r:' + String(a.regno).replace(/\s/g, '') : 'n:' + normName(a.name) + '|' + normName(a.addr);
const seedId = a => 's' + hash36(agKey(a));
/* ===================== 전화번호 종류 · 추가 연락처 =====================
   번호 종류: 휴대폰(010·011·016·017·018·019) / 일반(02·지역번호) / 인터넷(070) / 안심(050x) / 대표(15xx·16xx·18xx) / 없음.
   문자 단추·뿌리오 대상(smsable): 휴대폰(010…) → 인터넷전화(070) → 02·지역번호 일반전화 순.
   일반전화는 실제로 인터넷전화인 곳만 문자를 받으므로 일단 보내 보고 실패한 번호를 되돌립니다. 안심번호(050x)·대표번호(15xx)는 전화만.
   부동산 자료의 "추가 연락처" 필드(이름은 예전 그대로 mob — 서버 규칙을 바꾸지 않으려고):
     mob = { nums:[모든 종류, 최대 8개], srcs:[번호별 출처], src:마지막 출처('naver'|'paste'|'manual'), at, n, url, place:{ name, addr, note } }
     mobChk = 'found'|'none'|'check' (+ mobAt·mobN·mobNote). 전화번호 칸(phones)에 있는 번호는 nums 에 다시 넣지 않음 */
const toAscii = s => String(s == null ? '' : s).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[‐‑‒–—―−－]/g, '-');
const digitsOf = s => toAscii(s).replace(/\D/g, '');
function phoneKind(p){
  const d = digitsOf(p);
  if(!d) return { k:'none', n:'없음' };
  if(/^01[016789]\d{7,8}$/.test(d)) return { k:'mobile', n:'휴대폰' };
  if(/^070\d{7,8}$/.test(d)) return { k:'internet', n:'인터넷전화' };
  if(/^050\d{8,9}$/.test(d)) return { k:'safe', n:'안심번호' };
  if(/^1[5-8]\d{6}$/.test(d)) return { k:'rep', n:'대표번호' };
  if(/^0(2|[3-6]\d)\d{7,8}$/.test(d)) return { k:'local', n:'일반전화' };
  return { k:'other', n:'기타 번호' };
}
const isMobile = p => phoneKind(p).k === 'mobile';
const SMS_RANK = { mobile:0, internet:1, local:2 };
const smsable = p => phoneKind(p).k in SMS_RANK;
const isLocal = p => phoneKind(p).k === 'local';
const areaOf = p => { const d = digitsOf(p); return d.startsWith('02') ? '02' : d.slice(0, 3); };
/* 주소에 들어간 글로 거르기: 공백 무시·부분 일치, 비우면 전체 */
const squash = s => String(s || '').replace(/\s+/g, '').toLowerCase();
const addrHas = (a, q) => { const k = squash(q); return !k || squash(a && a.addr).includes(k); };
const MAX_EXTRA = 8;
/* 숫자만 → 하이픈 모양 (010-1234-5678 · 02-815-6154 · 1588-1234) */
function fmtPhone(p){
  const d = digitsOf(p), k = phoneKind(p).k;
  if(k === 'mobile') return d.length === 11 ? d.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3') : d.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3');
  if(k === 'rep') return d.replace(/^(\d{4})(\d{4})$/, '$1-$2');
  if(k === 'local'){ const m = d.startsWith('02') ? 2 : 3; return d.slice(0, m) + '-' + d.slice(m, d.length - 4) + '-' + d.slice(-4); }
  if(k === 'internet') return d.replace(/^(070)(\d{3,4})(\d{4})$/, '$1-$2-$3');
  if(k === 'safe') return d.replace(/^(050\d?)(\d{4})(\d{4})$/, '$1-$2-$3');
  return String(p).trim();
}
/* 글 속에서 번호 찾기. 전각 숫자·점·공백·하이픈·+82 모양도 인식. mobiles=휴대폰, others=일반·070·050x·대표 */
function findPhones(text){
  let t = toAscii(text).replace(/[ㆍ·•]/g, '.');
  const mobiles = [], others = [];
  const add = (arr, raw) => { const d = digitsOf(raw); if(d && !arr.some(x => digitsOf(x) === d)) arr.push(fmtPhone(raw)); };
  // +82 10-1234-5678 → 010-1234-5678
  t = t.replace(/(^|[^\d])\+?82[ \-.]?\(?0?\)?[ \-.]?(1[016789])[ \-.]{0,2}(\d{3,4})[ \-.]{0,2}(\d{4})(?!\d)/g, (m, pre, a, b, c) => { add(mobiles, '0' + a + b + c); return pre + ' '.repeat(m.length - pre.length); });
  t = t.replace(/(^|[^\d])(01[016789])[ \t\-.)]{0,2}(\d{3,4})[ \t\-.]{0,2}(\d{4})(?!\d)/g, (m, pre, a, b, c) => { add(mobiles, a + b + c); return pre + ' '.repeat(m.length - pre.length); });
  t.replace(/(^|[^\d])(0\d{1,3}|1[5-8]\d{2})[ \t\-.)]{0,2}(\d{3,4})(?:[ \t\-.]{0,2}(\d{4}))?(?!\d)/g, (m, pre, a, b, c) => {
    const raw = a + b + (c || ''), k = phoneKind(raw).k;
    if(k === 'local' || k === 'internet' || k === 'safe' || k === 'rep') add(others, raw);
    return m;
  });
  return { mobiles, others };
}
/* 한 곳의 전체 번호(전화번호 칸 먼저, 그 다음 추가 연락처. 숫자만 비교해 중복 제거) */
function allNums(a){
  const out = [], add = (p, v) => { if(digitsOf(p) && !out.some(x => digitsOf(x) === digitsOf(p))) out.push(v); };
  ((a && a.phones) || []).forEach(p => add(p, isMobile(p) ? fmtPhone(p) : String(p).trim()));
  ((a && a.mob && a.mob.nums) || []).forEach(p => add(p, fmtPhone(p)));
  return out;
}
/* 문자를 보내 볼 번호: 휴대폰 → 070 → 일반전화(opt.local === false 면 일반전화 빼기) */
function smsNums(a, opt){
  const local = !opt || opt.local !== false;
  return allNums(a).filter(p => smsable(p) && (local || !isLocal(p))).sort((x, y) => SMS_RANK[phoneKind(x).k] - SMS_RANK[phoneKind(y).k]).map(fmtPhone);
}
/* 전화번호 칸에 없는 추가 연락처 */
function extraNums(a){
  const have = new Set(((a && a.phones) || []).map(digitsOf));
  return ((a && a.mob && a.mob.nums) || []).filter(p => !have.has(digitsOf(p)));
}
/* 추가 연락처 상태: found 있음 / none 없음(확인함) / check 확인 필요 / new 안 찾아봄 */
function mobStat(a){
  if(a && a.mobChk === 'check') return 'check';
  if(extraNums(a).length || ((a && a.phones) || []).some(isMobile)) return 'found';
  return a && a.mobChk === 'none' ? 'none' : 'new';
}
const MOB_ST = [{ k:'new', n:'안 찾아봄' }, { k:'found', n:'있음' }, { k:'none', n:'없음(확인함)' }, { k:'check', n:'확인 필요' }];
const PHONE_CLS = [{ k:'mobile', n:'휴대폰·070 있음' }, { k:'local', n:'02 등 다른 번호만 있음' }, { k:'none', n:'번호 없음' }];
function phoneCls(a){ if(smsNums(a, { local:false }).length) return 'mobile'; return allNums(a).length ? 'local' : 'none'; }
const telHref = p => 'tel:' + String(p || '').replace(/[^0-9+*#]/g, '');
function smsHref(p, body){
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return 'sms:' + String(p || '').replace(/[^0-9+]/g, '') + (ios ? '&' : '?') + 'body=' + encodeURIComponent(body);
}
const naverSearch = (a) => 'https://search.naver.com/search.naver?query=' + encodeURIComponent((a.dong || '') + ' ' + (a.name || '') + ' 부동산');
const naverMap = (a) => 'https://map.naver.com/p/search/' + encodeURIComponent((a.addr || (a.dong ? '동작구 ' + a.dong : '')) + ' ' + (a.name || ''));
const kakaoMap = (a) => 'https://map.kakao.com/?q=' + encodeURIComponent((a.addr || (a.dong ? '동작구 ' + a.dong : '')) + ' ' + (a.name || ''));
const naverMapAddr = s => 'https://map.naver.com/p/search/' + encodeURIComponent(s || '');
const kakaoMapAddr = s => 'https://map.kakao.com/?q=' + encodeURIComponent(s || '');
// http(s) 주소만 링크로 허용
const safeUrl = u => { u = String(u || '').trim(); if(!u) return ''; if(!/^https?:\/\//i.test(u)) u = 'https://' + u; try{ const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; }catch(e){ return ''; } };

/* ===================== CSV (엑셀에서 열리게 UTF-8 BOM) ===================== */
const csvCell = v => { v = String(v ?? ''); if(/^[=@]/.test(v)) v = "'" + v; return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const toCSV = rows => rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
function parseCSV(text){
  text = String(text).replace(/^﻿/, '');
  const rows = []; let row = [], cell = '', q = false;
  for(let i = 0; i < text.length; i++){
    const c = text[i];
    if(q){ if(c === '"'){ if(text[i + 1] === '"'){ cell += '"'; i++; } else q = false; } else cell += c; }
    else if(c === '"') q = true;
    else if(c === ','){ row.push(cell); cell = ''; }
    else if(c === '\n' || c === '\r'){ if(c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if(row.some(x => x !== '')) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if(row.some(x => x !== '')) rows.push(row);
  return rows;
}

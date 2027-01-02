/* ===== 고르기 화면 배치 (12-23 사용자 요청: "목록식으로 두지 말고 이쁘게 배치") =====
   화면 보며 하기에서 짧은 고르기 화면(경기 수·이닝·수비 위치·스윙 세기·난이도 같은 것)을 한 줄씩 늘어놓지 않고
   그림 타일·숫자 타일·야구장 그림·세기 막대로 배치함. menuOpts(skin.js)가 먼저 이것을 불러 보고, 맞는 배치가 없으면 원래대로 그림.
   단추는 모두 그대로 data-sk="opt" 라서 소리와 글로 하기·키보드 조작과는 관계없음 */

// 단추 글 → 그림 [시트, 칸] 또는 'img:경로' 또는 선 그림 이름(PICK_ICO). 위에서부터 먼저 맞는 것
const PICK_PIC = [
  [/^공 하나씩/, 'icons-play', 2], [/^타석 한 번에/, 'icons-op', 9],
  [/^먼저 공격/, 'icons-play', 0], [/^나중에 공격/, 'icons-ui', 15], [/^무작위/, 'icons-life', 15],
  [/^쉬움/, 'icons-life', 2], [/^보통$/, 'icons-life', 6], [/^어려움/, 'icons-op', 6],
  [/^화면 보며/, 'icons-play', 3], [/^소리와 글로|화면 낭독기|다시 듣기/, 'icons-ext', 0],
  [/^게임 방법/, 'icons-saga', 5], [/^키 안내/, 'icons-ext', 1], [/^투수가 되었을|^투수$/, 'icons-ui', 15], [/^타자가 되었을|^타자$/, 'icons-menu', 0],
  [/^한 팀으로/, 'icons-op', 12], [/^결과를 바꾸는/, 'icons-life', 15], [/팀 고르기와 순위표|^순위표/, 'icons-ui', 2], [/^온라인 대전/, 'icons-menu', 2],
  [/^내 구단과 선수 뽑기/, 'img:img/pack-one.webp'], [/^감독 모드/, 'icons-play', 7], [/^리그$/, 'icons-menu', 3], [/^선수 육성/, 'icons-saga', 1],
  [/^화면 방식/, 'icons-play', 3], [/^앞으로 만들/, 'icons-ui', 9],
  [/^선발 투수/, 'icons-life', 11], [/^불펜 투수/, 'icons-op', 6],
  [/^교타자/, 'icons-play', 2], [/^거포/, 'icons-play', 1], [/^호타준족/, 'icons-play', 5], [/^수비형/, 'items', 4],
  [/^정밀 모드/, 'icons-play', 6], [/^간단 모드/, 'icons-play', 0],
  [/^구단 만들기/, 'icons-play', 8], [/^코인 얻는|^시험 코인/, 'img:img/coin.webp'],
  [/^백업 파일 내려받기/, 'icons-menu', 8], [/^백업 파일 불러오기/, 'icons-ext', 3], [/^구단 지우기/, 'icons-op', 8],
  [/^직구 계열/, 'icons-op', 6], [/^변화구/, 'icons-op', 7], [/^구종 노리지/, 'icons-play', 3],
  [/^새로 고침/, 'icons-play', 10], [/^내 팀 고르기/, 'icons-menu', 4], [/^채팅과 음성/, 'icons-saga', 4],
  [/^직접 쓰기/, 'icons-saga', 5], [/^음성 대화/, 'icons-ext', 2], [/^방식 바꾸기/, 'icons-play', 10],
  [/그대로 (두기|쓰기)/, 'icons-op', 10],
];
// 그림이 아직 없는 것: 선 그림으로 대신 (사용자에게 그림을 부탁해 둠)
const PICK_ICO = {
  ear:['b', '<path d="M8 9a4 4 0 1 1 8 0c0 2.5-2.5 3.5-2.5 6a2.5 2.5 0 0 1-5 0"/><path d="M10.5 9a1.5 1.5 0 1 1 3 0"/><path d="M18.5 6.5a7 7 0 0 1 0 6"/>'],
  key:['s', '<rect x="2.5" y="6.5" width="19" height="11" rx="2"/><path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M7.5 14h9"/>'],
  mic:['g', '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'],
  dot:['b', '<circle cx="12" cy="12" r="7.5"/><path d="M9 12h6M12 9v6"/>'],
  upload:['b', '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4.5 14v5h15v-5"/>'],
};
function pickIco(t){
  const m = PICK_PIC.find(([re]) => re.test(t || ''));
  if(!m) return '';
  if(typeof m[1] === 'string' && m[1].startsWith('img:')) return `<span class="pic pk-img" style="background-image:url(${m[1].slice(4)})" aria-hidden="true"></span>`;
  if(PICK_ICO[m[1]]){ const g = PICK_ICO[m[1]]; return `<span class="gico g-${g[0]}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${g[1]}</svg></span>`; }
  return sheetPic(m[1], m[2], 'gico');
}
// 정해진 그림이 없으면: 글자 그림 → 단추 이름표 그림(파란 재생 단추 말고) → 둥근 선 그림
function pkIcoAny(t){ const k = typeof menuKey === 'function' ? menuKey(t) : 'go';
  return pickIco(t) || (typeof txtPic === 'function' && txtPic(t)) || (k !== 'go' && typeof hubIco === 'function' ? hubIco(k) : '') || `<span class="gico g-b" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${PICK_ICO.dot[1]}</svg></span>`; }
const PICK_BACK = /^(돌아가기|처음 화면으로|방에서 나가기|뒤로|나가기)$/;
const pkBtn = (o, cls, inner, st = '') => `<button type="button" class="card ${cls}"${st ? ` style="${st}"` : ''} data-sk="opt" data-n="${o.n}">${inner}</button>`;
const pkBack = list => list.length ? `<div class="pk-back">${list.map(o => `<button type="button" class="gb b" data-sk="opt" data-n="${o.n}">${skIco(/나가기|지우기/.test(o.t) ? 'x' : 'back')}${esc(o.t)}</button>`).join('')}</div>` : '';

// 야구장 그림 위 자리 [가로 %, 세로 %]
const PK_POS = { '포수':[50, 95], '1루수':[82, 61], '2루수':[65, 39], '유격수':[35, 39], '3루수':[18, 61], '좌익수':[17, 21], '중견수':[50, 9], '우익수':[83, 21],
  '외야수':[50, 17], '지명타자':[14, 95], '선발 투수':[31, 76], '불펜 투수':[69, 76] };
function pkField(want){
  const field = want.filter(o => PK_POS[o.t]), rest = want.filter(o => !PK_POS[o.t]);
  const svg = `<svg class="pk-fsvg" viewBox="0 0 100 120" aria-hidden="true">
    <path d="M50 118 L-1 67 Q50 -42 101 67 Z" class="pk-grass"/><path d="M50 114 L83 81 L50 48 L17 81 Z" class="pk-dirt"/>
    <path d="M50 114 L83 81 L50 48 L17 81 Z" class="pk-line"/><circle cx="50" cy="83" r="5" class="pk-mound"/>
    <rect x="48" y="46" width="4" height="4" transform="rotate(45 50 48)" class="pk-base"/><rect x="81" y="79" width="4" height="4" transform="rotate(45 83 81)" class="pk-base"/><rect x="15" y="79" width="4" height="4" transform="rotate(45 17 81)" class="pk-base"/><path d="M48 112h4v2l-2 2-2-2z" class="pk-base"/></svg>`;
  return `<div class="pk-field">${svg}${field.map(o => { const [x, y] = PK_POS[o.t];
    return `<button type="button" class="pk-pos${/투수/.test(o.t) ? ' p' : ''}" style="left:${x}%;top:${y}%" data-sk="opt" data-n="${o.n}"><b>${esc(o.t)}</b></button>`; }).join('')}</div>${pkBack(rest)}`;
}
// 스윙 세기 1~9: 왼쪽은 정확하게(파랑) → 오른쪽은 세게(빨강)
function pkLevels(want){
  const lv = want.filter(o => /^\d단계,/.test(o.t)), rest = want.filter(o => !/^\d단계,/.test(o.t));
  return `<div class="pk-lvh" aria-hidden="true"><span>정확하게</span><i></i><span>세게</span></div>
    <div class="pk-lv">${lv.map(o => { const n = +o.t[0], nm = o.t.replace(/^\d단계,\s*/, '');
      return pkBtn(o, 'pk-lvb', `<em>${n}</em><b>${esc(nm)}</b><span class="pk-bar"><i style="width:${n * 11}%"></i></span>`, `--h:${220 - (n - 1) * 27}`); }).join('')}</div>${pkBack(rest)}`;
}
// 경기 수·이닝: 큰 숫자 타일 (작은 수부터)
function pkNums(want){
  const re = /^(\d+)(이닝|경기)$/, nums = want.filter(o => re.test(o.t)).sort((a, b) => +re.exec(a.t)[1] - +re.exec(b.t)[1]), rest = want.filter(o => !re.test(o.t));
  const n = nums.length, cols = n === 5 ? 'n5' : n === 4 ? 'n4' : 'n' + n;
  return `<div class="pk-nums ${cols}">${nums.map(o => { const m = re.exec(o.t);
    return pkBtn(o, 'pk-num', `<span class="pk-big"><em>${m[1]}</em><i>${m[2]}</i></span>${o.s ? `<small>${esc(o.s)}</small>` : ''}`); }).join('')}</div>${pkBack(rest)}`;
}
// 채팅: 말풍선 칩 + 아래 큰 단추
function pkTalk(want){
  const ph = want.filter(o => !o.s && /[!.?]$/.test(o.t)), rest = want.filter(o => !ph.includes(o));
  return `<div class="pk-bub">${ph.map(o => `<button type="button" class="pk-b" data-sk="opt" data-n="${o.n}">${esc(o.t)}</button>`).join('')}</div>${pkTiles(rest, true)}`;
}
// 타일에 보일 짧은 이름 (단추 읽는 이름은 aria-label로 원래 글 그대로)
const PICK_SHORT = { '화면 낭독기, 점자, 키보드':'낭독기·점자', '온라인 대전, 채팅, 음성':'온라인 대전', '온라인 대전 팀 고르기와 순위표':'팀·순위표', '내 구단과 선수 뽑기':'선수 뽑기',
  '결과를 바꾸는 것들':'결과 요인', '투수가 되었을 때':'투수일 때', '타자가 되었을 때':'타자일 때', '지난번 설정으로 바로 시작':'지난번 설정으로 시작',
  '백업 파일 내려받기':'백업 저장', '백업 파일 불러오기':'백업 불러오기', '직구 계열 노리기':'직구 노리기', '구종 노리지 않기':'노리지 않기', '방 코드 다시 듣기':'방 코드 듣기', '채팅과 음성 대화':'채팅·음성', '앞으로 만들 것':'만들 계획',
  '음성 대화 켜기':'음성 켜기', '음성 대화 끄기':'음성 끄기', '방식 바꾸기':'통화 방식' };
function pkName(t){ const m = /^(.+?)\s*\((.+)\)$/.exec(t) || /^([^:]{2,12}):\s*(.+)$/.exec(t); return m ? [PICK_SHORT[m[1]] || m[1], m[2]] : [PICK_SHORT[t] || t, '']; }
const pkDesc = s => { const t = (s || '').replace(/\s*\([^)]*\)/g, ''); return t.length <= 30 ? t : t.split(/(?<=다\.)\s/)[0]; };   // 길면 첫 문장만, 괄호 풀이는 뺌
// 그림 타일: 2개는 나란히 큰 타일, 3개는 설명이 길면 큰 것 하나 + 둘, 4개는 2×2, 그 이상은 3열 작은 타일
function pkTiles(want, sub){
  const main = want.filter(o => !PICK_BACK.test(o.t)), back = want.filter(o => PICK_BACK.test(o.t));
  const qi = main.findIndex(o => /^지난번 설정/.test(o.t)); if(qi > 0) main.unshift(main.splice(qi, 1)[0]);
  const n = main.length - (qi >= 0 ? 1 : 0), long = main.some(o => (o.s || '').length > 40);
  const lay = n === 1 ? 'pk1' : n === 2 ? 'pk2' : n === 3 ? 'pk3' : n === 4 ? 'pk4' : 'pkm';
  const tile = (o, i) => { const ic = pkIcoAny(o.t), [nm, tag] = pkName(o.t);
    const wide = (lay === 'pk3w' && i === 0) || lay === 'pk1' || (/^지난번 설정/.test(o.t));
    return pkBtn(o, `pk-t${wide ? ' w' : ''}${/^지난번 설정/.test(o.t) ? ' pri' : ''}`, `${ic}<span class="tx"><b>${esc(nm)}</b>${tag ? `<em class="pk-tag">${esc(tag)}</em>` : ''}${o.s && lay !== 'pkm' ? `<small>${esc(wide ? o.s : pkDesc(o.s))}</small>` : ''}</span>`, '').replace('<button ', `<button aria-label="${esc(o.t + (o.s ? ', ' + o.s : ''))}" `); };
  return `<div class="pk-tiles ${lay}${sub ? ' sub' : ''}">${main.map((o, i) => tile(o, i - (qi >= 0 ? 1 : 0))).join('')}</div>${pkBack(back)}`;
}
function pickOpts(S, want){
  if(S.hero || S.list || S.onTab) return null;
  const T = want.map(o => o.t);
  if(want.filter(o => /^([^:]{2,24}):\s*(.+)$/.test(o.t)).length * 2 >= want.length) return null;   // 설정 목록은 그대로
  if(typeof TEAMS !== 'undefined' && want.filter(o => TEAMS.some(X => o.t === X.name || o.t.startsWith(X.name + ' '))).length >= 4) return null;   // 팀 고르기는 팀 카드 그대로
  if(['포수', '1루수', '2루수', '3루수', '유격수'].every(p => T.includes(p))) return pkField(want);
  if(T.filter(t => /^\d단계,/.test(t)).length >= 5) return pkLevels(want);
  const nums = T.filter(t => /^\d+(이닝|경기)$/.test(t)).length;
  if(nums >= 2 && nums === T.filter(t => !PICK_BACK.test(t)).length) return pkNums(want);
  if(want.filter(o => !o.s && /[!.?]$/.test(o.t)).length >= 3) return pkTalk(want);
  const main = want.filter(o => !PICK_BACK.test(o.t));
  // 그림이 대부분 정해진 짧은 고르기 화면만 (그 밖의 메뉴는 원래 모양)
  if(main.length && main.length <= 15 && main.filter(o => pickIco(o.t) || (typeof txtPic === 'function' && txtPic(o.t))).length >= main.length * .6) return pkTiles(want);
  return null;
}

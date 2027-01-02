'use strict';
/* ===================== 내 구단 화면 (club.js 계산을 씀) =====================
   모든 화면은 "질문 + 번호 선택지"라 두 화면 방식에서 같은 정의를 씀. 화면 보며 하기 그림은 skin-club.js (kind 'cl-…')
   뽑기 결과는 등급별 효과음·진동 뒤에 카드 내용을 글로 보여 주고 읽어 줌 */
const CU = { res:null, pack:null, pos:null, page:0, filter:'all', pick:null, sw:null };
const PER_PAGE = 8;

/* ---------- 소리·진동 ---------- */
const GR_VIB = { N:[40], R:[50, 60, 50], E:[60, 60, 60, 60, 200], L:[300, 100, 300, 100, 500] };
function clubFx(gr){
  if(SET.vib && navigator.vibrate) try{ navigator.vibrate(GR_VIB[gr] || GR_VIB.N); }catch(e){}
  if(!SET.snd || typeof audio !== 'function') return;
  const c = audio(); if(!c) return;
  if(c.state === 'suspended') c.resume().catch(() => {});
  const t = c.currentTime + 0.05;
  try{
    if(gr === 'L'){ SOUNDS.hr(c, t); SOUNDS.end(c, t + 1.2); }
    else if(gr === 'E'){ SOUNDS.xbh(c, t); SOUNDS.score(c, t + 0.5); }
    else if(gr === 'R') SOUNDS.xbh(c, t);
    else SOUNDS.safe(c, t);
  }catch(e){}
}
const topGrade = list => list.reduce((g, x) => GR_ORDER.indexOf(x.gr) > GR_ORDER.indexOf(g) ? x.gr : g, 'N');
const statusText = id => { const s = stOf(id); return [(s.inj > 0 ? `부상 ${s.inj}경기` : ''), (s.sus > 0 ? `출장 정지 ${s.sus}경기` : ''), (s.form && s.form.n > 0 ? (s.form.d > 0 ? `깜짝 활약 ${s.form.n}경기` : `슬럼프 ${s.form.n}경기`) : '')].filter(Boolean).join(', '); };

/* ---------- 구단 첫 화면 ---------- */
function clubOpen(via){ go(CLUB ? clubHomeScreen : clubIntroScreen, via); }
function clubIntroScreen(){
  return { kind:'cl-intro', q:'내 구단을 만들까요?', back: v => go(homeScreen, v),
    note:['2026 KBO 선수 카드를 코인으로 뽑아 내 구단을 꾸립니다. 선수 사진은 넣지 않습니다.', `구단 이름을 정하면 선물 카드팩 ${FREE_PACKS}개(카드 30장)를 직접 열어 첫 명단을 꾸립니다.`,
      '코인은 경기를 해서만 얻습니다. 진짜 돈으로 사거나 팔 수 없습니다.'],
    opts:[{ n:1, t:'구단 만들기', s:'먼저 구단 이름을 정합니다.', act: v => { CU.nw = { name:'', short:'', color: CLUB_COLORS[0][1] }; go(clubMakeScreen, v); } },
      { n:2, t:'코인 얻는 방법', act: v => note(coinHowLines(), v) },
      { n:9, t:'처음 화면으로', act: v => go(homeScreen, v) }] };
}
const coinHowLines = () => [`선수 육성은 1군 경기마다 ${COIN_PLAY.cr.g}코인에 안타 ${COIN_PLAY.cr.h}, 홈런 ${COIN_PLAY.cr.hr}, 도루 ${COIN_PLAY.cr.sb}, 승리 ${COIN_PLAY.cr.w}, 세이브 ${COIN_PLAY.cr.sv}, 홀드 ${COIN_PLAY.cr.hd}코인을 더 줍니다. 퓨처스리그는 경기마다 ${COIN_PLAY.mi.g}코인부터.`, `수상: MVP ${awardCoin('MVP')}, 신인왕 ${awardCoin('신인왕')}, 골든글러브 ${awardCoin('골든글러브')}, 타이틀 ${awardCoin('홈런왕')}, 우승 ${COIN_PLAY.champ}코인.`, `리그는 우리 팀이 이길 때마다 ${COIN_PLAY.lgWin}코인, 정규 시즌 1위 ${COIN_PLAY.lgFirst}, 우승 ${COIN_PLAY.lgChamp}코인.`, `업적 배지는 하나에 ${COIN_PLAY.badge}코인, 우승·MVP·명예의 전당·노히트 노런·퍼펙트게임·사이클링 히트는 ${COIN_PLAY.badgeBig}코인.`, `온라인 대전에서 이기면 ${COIN_RULE.onlineWin}코인, 지거나 비기면 ${COIN_RULE.onlineOther}코인.`, `혼자 하기에서 이기면 ${COIN_RULE.soloWin}코인 (하루 ${COIN_RULE.soloMax}번까지).`,
  `내 구단 경기는 이기면 ${COIN_RULE.clubWin}, 지거나 비기면 ${COIN_RULE.clubOther}코인. 혼자 하기는 이기면 ${COIN_RULE.soloWin}, 지거나 비기면 ${COIN_RULE.soloOther}코인 (둘을 합쳐 하루 ${COIN_RULE.soloMax}번까지).`, `온라인 대전은 이기면 ${COIN_RULE.onlineWin}, 지거나 비기면 ${COIN_RULE.onlineOther}코인.`, `미니게임을 끝까지 하면 ${COIN_RULE.mini}코인 (하루 ${COIN_RULE.miniMax}번까지).`, `하루 처음 들어오면 ${COIN_RULE.daily}코인.`];
// 구단 만들기: 이름(꼭) · 줄인 이름 · 색을 정한 뒤 만들기
function clubMakeScreen(){
  const o = CU.nw || (CU.nw = { name:'', short:'', color: CLUB_COLORS[0][1] });
  return { kind:'cl-make', q: o.name ? `구단 이름은 ${o.name}입니다. 줄인 이름과 색을 정하고 만들기를 누르세요.` : '구단 이름부터 정하세요. 1번을 누르고 이름을 적습니다.', back: v => go(clubIntroScreen, v), opts:[
    { n:1, t:`구단 이름: ${o.name || '아직 없음'}`, s:'명령 칸에 이름을 적습니다. 14자까지. 예: 손잡다 드림즈', act: v => go(() => textScreen('구단 이름', o.name, 14, t => { o.name = t; if(!o.short) o.short = t.replace(/\s/g, '').slice(0, 3); }, clubMakeScreen), v) },
    { n:2, t:`줄인 이름: ${o.short || '아직 없음'}`, hide: !o.name, s:'점수판과 중계에서 부르는 짧은 이름입니다. 6자까지.', act: v => go(() => textScreen('줄인 이름', o.short, 6, t => { if(t) o.short = t; }, clubMakeScreen), v) },
    { n:3, t:`구단 색: ${clubColorName(o.color)}`, hide: !o.name, s:'고를 때마다 바뀝니다.', act: () => { const i = CLUB_COLORS.findIndex(x => x[1] === o.color); o.color = CLUB_COLORS[(i + 1) % CLUB_COLORS.length][1]; stay(`구단 색 ${clubColorName(o.color)}`); } },
    { n:4, key:'make', t:'이 이름으로 만들기', hide: !o.name, s:`${o.name}, ${o.short}, ${clubColorName(o.color)}. 만들면 선물 카드팩 ${FREE_PACKS}개를 엽니다.`, act: v => { coinState(); clubNew(o); CU.nw = null; go(firstPackScreen, v, [`${josa(CLUB.name, "을", "를")} 만들었습니다.`]); } },
    { n:9, t:'그만두기', act: v => go(clubIntroScreen, v) },
  ] };
}
// 선물 카드팩: 남은 팩을 하나씩 열고, 다 열면 명단 만들기
function firstPackScreen(){
  const C = CLUB, left = C.free || 0, pd = (C.pendDup || []).length;
  if(!left && clubReady()) return clubHomeScreen();
  return { kind:'cl-first', q: left ? `선물 카드팩 ${FREE_PACKS}개 가운데 ${FREE_PACKS - left + 1}번째를 열어 주세요. 한 팩에 카드 10장이고, A등급 이상 1장이 꼭 나옵니다.` : pd ? '같은 카드를 먼저 정해 주세요.' : '선물 카드팩을 모두 열었습니다. 뽑은 카드로 명단을 만듭니다.',
    back: v => go(homeScreen, v), note:[oddsText()], opts:[
    { n:1, key:'open', t:`선물 카드팩 열기 (${left}개 남음)`, hide: !left || !!pd, act: v => doPack('ten', null, v, true) },
    { n:2, key:'dup', t:`같은 카드 정하기 (${pd}장)`, hide: !pd, act: v => go(dupScreen, v) },
    { n:3, key:'make', t:'명단 만들기', hide: !!left || !!pd, s:'자리마다 가진 카드 가운데 가장 좋은 선수를 넣습니다. 나중에 편성에서 바꿉니다.', act: v => go(lineupScreen, v, [clubFinishSetup()]) },
    { n:9, key:'back', t:'처음 화면으로', s:'나중에 이어서 열 수 있습니다.', act: v => go(homeScreen, v) },
  ] };
}
// 구단 첫 화면에 더하는 메뉴 (파일이 없으면 저절로 빠짐). s: 지금 상태 한 줄, dot: 받을 것·할 것이 있으면 참
const CLUB_ADD = [
  { n:21, key:'tower', t:'도전의 탑', scr:() => typeof towerScreen === 'function' && towerScreen, s:() => typeof towerSub === 'function' ? towerSub() : '', dot:() => typeof towerDot === 'function' && towerDot() },
  { n:22, key:'quest', t:'임무', scr:() => typeof questScreen === 'function' && questScreen, s:() => typeof questSub === 'function' ? questSub() : '', dot:() => typeof questDot === 'function' && questDot() },
  { n:23, key:'dex', t:'카드 도감', scr:() => typeof dexScreen === 'function' && dexScreen, s:() => typeof dexSub === 'function' ? dexSub() : '', dot:() => typeof dexDot === 'function' && dexDot() },
  { n:25, key:'tmk', t:'트레이드 시장', scr:() => typeof tmkHome === 'function' && tmkHome, s:() => typeof tmkSub === 'function' ? tmkSub() : '', dot:() => typeof tmkDot === 'function' && tmkDot() },
  { n:24, key:'town', t:'구단 키우기', scr:() => typeof townScreen === 'function' && townScreen, s:() => typeof townSub === 'function' ? townSub() : '', dot:() => typeof townDot === 'function' && townDot() },
];
function clubHomeScreen(){
  if(typeof cloudGate === 'function'){ const g = cloudGate(); if(g) return g; }   // 계정 구단 불러오기·고르기 (cloud.js)
  if(!CLUB) return clubIntroScreen();
  if(!clubReady()) return firstPackScreen();
  if(typeof tmkHomeTick === 'function') tmkHomeTick();   // 트레이드 시장 결과를 뒤에서 받아 옴
  const daily = coinDaily(), sync = coinSync().lines.join(' '), C = CLUB, mk = C.market && C.market.list.length, nn = C.news.length, pd = (C.pendDup || []).length;
  const note = [typeof tmkNews === 'function' ? tmkNews() : '', daily, sync, typeof CLOUD === 'object' && CLOUD.err && cloudOn() ? `계정에 구단을 저장하지 못했습니다. ${CLOUD.err}` : '', pd ? `같은 카드 ${pd}장을 어떻게 할지 아직 정하지 않았습니다.` : '', nn ? `구단 소식 ${nn}건이 답을 기다립니다.` : '', mk ? '이적시장이 열려 있습니다. 다음 경기 전까지 열려 있습니다.' : `이적시장은 ${Math.max(0, (C.nextMarket || MARKET_EVERY) - C.games)}경기 뒤에 열립니다.`].filter(Boolean);
  return { kind:'cl-home', q:`${C.name}. 가진 코인 ${coins()}개. 무엇을 할까요?`, note, back: v => go(homeScreen, v), opts:[
    { n:1, key:'draw', t:'선수 뽑기', s:`기본 팩 ${PACKS.one.price}코인, 묶음 팩 ${PACKS.ten.price}코인, 포지션 팩 ${PACKS.pos.price}코인. 확률을 보고 뽑습니다.`, act: v => go(drawScreen, v) },
    { n:10, key:'dup', t:`같은 카드 정하기 (${pd}장)`, hide: !pd, s:'강화 재료로 둘지 코인으로 바꿀지 고릅니다.', act: v => go(dupScreen, v) },
    { n:2, key:'line', t:'편성', s:`타순 9명, 후보 4명, 투수 5명을 정합니다.`, act: v => go(lineupScreen, v) },
    { n:3, key:'cards', t:`내 카드 (${Object.keys(C.cards).length}장)`, s:'카드를 보고 강화하거나 팝니다.', act: v => { CU.page = 0; CU.fromHome = false; go(cardsScreen, v); } },
    { n:4, key:'play', t:'경기 하기', s:`컴퓨터 팀과 겨룹니다. 지금까지 ${C.w}승 ${C.l}패${C.d ? ` ${C.d}무` : ''}.`, act: v => go(clubPlayScreen, v) },
    ...CLUB_ADD.filter(x => typeof x.scr() === 'function').map(x => ({ n:x.n, key:x.key, t:x.t, s: x.s(), act: v => go(x.scr(), v) })),
    { n:5, key:'market', t:'이적시장', hide: !mk, s:`선수 ${mk}명이 나와 있습니다.`, act: v => go(marketScreen, v) },
    { n:6, key:'news', t: nn ? `구단 소식 (답할 것 ${nn}건)` : '구단 소식', s: nn ? '고를 일이 있는 소식부터 봅니다.' : '최근 일어난 일을 봅니다.', act: v => go(newsScreen, v) },
    { n:7, key:'name', t:'구단 이름과 색', s:`${C.name}, ${clubColorName(C.color)}`, act: v => go(clubNameScreen, v) },
    { n:8, key:'more', t:'코인 기록과 백업', s:'코인 얻는 방법, 최근 코인 기록, 백업 파일', act: v => go(clubMoreScreen, v) },
    ...clubStars().map((id, i) => ({ n: 31 + i, key:'star' + i, t:`대표선수 ${i + 1}: ${CARD[id].name}, ${cardGrade(CARD[id])}, 종합 ${cardOvr(CARD[id], C.cards[id].lv)}`, s:'카드를 크게 봅니다.', act: v => { CU.card = id; CU.dt = false; CU.fromHome = true; go(cardScreen, v); } })),
    { n:9, key:'back', t:'처음 화면으로', act: v => go(homeScreen, v) },
  ] };
}
// 대표선수: 가진 카드 가운데 종합 능력치가 가장 높은 세 장
function clubStars(){ const C = CLUB; return Object.keys(C.cards).filter(id => CARD[id]).sort((a, b) => cardOvr(CARD[b], C.cards[b].lv) - cardOvr(CARD[a], C.cards[a].lv)).slice(0, 3); }

/* ---------- 뽑기 ---------- */
function drawScreen(){
  return { kind:'cl-draw', q:`선수 뽑기입니다. ${oddsText()} SS등급은 ${pityLeft()}장 안에 꼭 나옵니다. 가진 코인 ${coins()}개.`, back: v => go(clubHomeScreen, v),
    xodds: ['season', 'legend'].filter(packOn).map(extraOddsShort),
    note:['같은 카드가 나오면 강화 재료로 두거나 코인으로 바꿉니다.', `${CARD_LEG.length ? LEG_RULE + ' ' : ''}SS등급 보장은 기본·묶음·포지션 팩이 함께 셉니다.${packOn('season') || packOn('legend') ? ' 시즌 팩과 레전드 팩은 셈에 넣지 않습니다.' : ''}`, ...['season', 'legend'].filter(packOn).map(extraOddsText)],
    opts:[
      { n:1, key:'one', t:`${PACKS.one.name}: ${PACKS.one.price}코인`, s: PACKS.one.desc, act: v => doPack('one', null, v) },
      { n:2, key:'ten', t:`${PACKS.ten.name}: ${PACKS.ten.price}코인`, s: PACKS.ten.desc, act: v => doPack('ten', null, v) },
      { n:3, key:'pos', t:`${PACKS.pos.name}: ${PACKS.pos.price}코인`, s:'포지션을 고른 뒤 그 포지션 카드 1장을 받습니다. 확률은 같습니다.', act: v => go(posPackScreen, v) },
      { n:4, key:'season', t:`${PACKS.season.name}: ${PACKS.season.price}코인`, hide: !packOn('season'), s:`${PACKS.season.desc}. ${extraOddsText('season')}`, act: v => doPack('season', null, v) },
      { n:5, key:'seasonyr', t:`${PACKS.seasonyr.name}: ${PACKS.seasonyr.price}코인`, hide: !packOn('seasonyr'), s:'연도를 고른 뒤 그 연도 카드 1장을 받습니다. 확률은 시즌 팩과 같습니다.', act: v => { CU.ypage = 0; go(yearPackScreen, v); } },
      { n:6, key:'legend', t:`${PACKS.legend.name}: ${PACKS.legend.price}코인, 레전드 확정까지 ${legLeft()}팩`, hide: !packOn('legend'), s:`${PACKS.legend.desc}. ${extraOddsText('legend')}`, act: v => doPack('legend', null, v) },
      { n:7, key:'want', t:`갖고 싶은 레전드 선수: ${legWant().length ? legWant().map(legPname).join(', ') : '아직 없음'} (${legWant().length}/${LEGP.want}명)`, hide: !packOn('legend'), s:'고른 선수의 카드는 레전드 팩에서 나올 확률이 두 배입니다. 눌러서 고르거나 뺍니다.', act: v => { CU.wq = ''; CU.wteam = 'all'; CU.wpage = 0; go(legWantScreen, v); } },
      { n:9, key:'back', t:'돌아가기', act: v => go(clubHomeScreen, v) },
    ] };
}
// 시즌 팩 연도 고르기 (쪽마다 7개)
function yearPackScreen(){
  const per = 7, pages = Math.max(1, Math.ceil(SEASON_YEARS.length / per)), pg = Math.min(CU.ypage || 0, pages - 1), show = SEASON_YEARS.slice(pg * per, pg * per + per);
  return { kind:'cl-pos', skTitle:'시즌 팩: 연도 고르기', q:`어느 연도 카드를 뽑을까요? ${PACKS.seasonyr.price}코인입니다.${pages > 1 ? ` ${pages}쪽 가운데 ${pg + 1}쪽.` : ''}`, back: v => go(drawScreen, v),
    opts:[...show.map((y, i) => ({ n: i + 1, t:`${y}년`, s:`카드 ${CARD_SEASON.filter(id => CARD[id].year === y).length}장`, act: v => doPack('seasonyr', y, v) })),
      { n:8, t:'다음 쪽', hide: pg >= pages - 1, act: v => { CU.ypage = pg + 1; go(yearPackScreen, v); } }, { n:10, t:'앞 쪽', hide: pg <= 0, act: v => { CU.ypage = pg - 1; go(yearPackScreen, v); } },
      { n:9, t:'돌아가기', act: v => go(drawScreen, v) }] };
}
function posPackScreen(){
  return { kind:'cl-pos', q:`어느 포지션 카드를 뽑을까요? ${PACKS.pos.price}코인입니다.`, back: v => go(drawScreen, v),
    opts:[...PACK_POS.map(([k, t], i) => ({ n: i + 1, t, act: v => doPack('pos', k, v) })), { n:9, t:'돌아가기', act: v => go(drawScreen, v) }] };
}
// 갖고 싶은 레전드 선수 고르기 (선수 단위, 3명까지): 구단별로 나누고 이름으로 찾음. 고른 선수가 앞에 옴
const legPname = pid => { const id = CARD_LEG.find(x => CARD[x].pid === pid); return id ? CARD[id].pname : ''; };
const legPlayers = () => { const m = new Map(); CARD_LEG.forEach(id => { const c = CARD[id], p = m.get(c.pid); if(!p || c.lgr > CARD[p].lgr || (c.lgr === CARD[p].lgr && cardOvr(c) > cardOvr(CARD[p]))) m.set(c.pid, id); }); return [...m.values()]; };   // 선수마다 대표 카드(가장 높은 등급) 하나
const legTeams = () => [...new Set(legPlayers().map(id => CARD[id].team || '기타'))];
const WANT_PER = 9;
// 12-24: 휴대폰처럼 화면이 낮으면 한 쪽에 6명(3×2), 아주 낮으면 3명(한 줄)으로 카드를 크게 (누가 누군지 보이게)
const wantPer = () => { const d = typeof document !== 'undefined' && document.documentElement; return d && d.classList && d.classList.contains('skin') && typeof matchMedia === 'function' && matchMedia('(max-height:900px)').matches ? (matchMedia('(max-height:700px)').matches ? 3 : 6) : WANT_PER; };
function legWantScreen(){
  const want = legWant(), q = String(CU.wq || '').trim(), tm = CU.wteam || 'all';
  const all = legPlayers().filter(id => (tm === 'all' || (CARD[id].team || '기타') === tm) && (!q || CARD[id].pname.includes(q)))
    .sort((a, b) => (want.includes(CARD[b].pid) - want.includes(CARD[a].pid)) || CARD[b].lgr - CARD[a].lgr || CARD[a].pname.localeCompare(CARD[b].pname, 'ko'));
  const per = wantPer(), pages = Math.max(1, Math.ceil(all.length / per)), pg = Math.min(CU.wpage || 0, pages - 1), show = all.slice(pg * per, pg * per + per);
  const nCard = pid => CARD_LEG.filter(id => CARD[id].pid === pid).length, redo = (msg, v) => go(legWantScreen, v, msg ? [msg] : undefined);
  return { kind:'cl-want', skTitle:'갖고 싶은 레전드 선수', per, want: want.map(pid => legPlayers().find(id => CARD[id].pid === pid)).filter(Boolean), cards: show.map(id => ({ id, on: want.includes(CARD[id].pid), n: nCard(CARD[id].pid) })), q, tm, teams: ['all', ...legTeams()], pg, pages, max: LEGP.want,
    set: (k, v) => { if(k === 'tm'){ CU.wteam = v; CU.wpage = 0; } if(k === 'q'){ CU.wq = String(v || '').slice(0, 12); CU.wpage = 0; } },
    find: q, q:`갖고 싶은 레전드 선수를 ${LEGP.want}명까지 고릅니다. 고른 선수의 카드는 레전드 팩에서 레전드가 나올 때 다른 카드보다 나올 확률이 두 배입니다. 지금 ${want.length}명: ${want.length ? want.map(legPname).join(', ') : '없음'}.${q ? ` 찾는 이름: ${q}.` : ''} ${tm === 'all' ? '모든 구단' : tm} 선수 ${all.length}명.${pages > 1 ? ` ${pages}쪽 가운데 ${pg + 1}쪽.` : ''}`,
    back: v => go(drawScreen, v),
    opts:[
      ...show.map((id, i) => { const c = CARD[id], on = want.includes(c.pid);
        return { n: 11 + i, key:'w' + i, t:`${c.pname} (${c.team}, ${LEG_TIER[c.lgr].name} 등 레전드 카드 ${nCard(c.pid)}장): ${on ? '고름, 누르면 뺌' : '안 고름'}`, act: v => redo(legWantToggle(c.pid), v) }; }),
      { n:1, key:'find', t:`이름으로 찾기${q ? `: ${q}` : ''}`, s:'선수 이름의 한 부분을 적습니다. 비우면 모두 봅니다.', act: v => { const t = typeof prompt === 'function' ? prompt('찾을 선수 이름', CU.wq || '') : null; if(t !== null){ CU.wq = String(t).trim().slice(0, 12); CU.wpage = 0; } redo(CU.wq ? `${CU.wq}(으)로 찾았습니다.` : '모든 선수를 봅니다.', v); } },
      { n:2, key:'team', t:`구단: ${tm === 'all' ? '모두' : tm}`, s:'모두와 구단 이름 차례로 바뀝니다.', act: v => { const l = ['all', ...legTeams()]; CU.wteam = l[(l.indexOf(tm) + 1) % l.length]; CU.wpage = 0; redo(`${CU.wteam === 'all' ? '모든 구단' : CU.wteam} 선수를 봅니다.`, v); } },
      { n:3, key:'clear', t:'고른 선수 모두 빼기', hide: !want.length, act: v => { CLUB.legWant = []; clubSave(); redo('갖고 싶은 선수를 모두 뺐습니다.', v); } },
      { n:7, key:'prev', t:'앞 쪽', hide: pg <= 0, act: v => { CU.wpage = pg - 1; go(legWantScreen, v); } },
      { n:8, key:'next', t:'다음 쪽', hide: pg >= pages - 1, act: v => { CU.wpage = pg + 1; go(legWantScreen, v); } },
      { n:9, key:'back', t:'뽑기로 돌아가기', act: v => go(drawScreen, v) }] };
}
function doPack(kind, pos, via, free){
  const r = openPack(kind, pos, free);
  if(r.err){ stay(r.err); return; }
  CU.res = r; CU.pack = kind; CU.pos = pos; CU.free = !!free;
  const d = r.cards.filter(x => x.dup).map(x => x.id);
  if(d.length){ CLUB.pendDup = [...(CLUB.pendDup || []), ...d]; clubSave(); }
  clubFx(topGrade(r.cards));
  go(revealScreen, via, revealLines(r.cards));
}
function revealLines(list){
  if(list.length === 1){
    const x = list[0], c = CARD[x.id];
    return [`${cardGrade(c)}${c.gr === 'L' ? '!' : ''} ${cardLabel(c, false)}.${x.pity ? (x.lp ? ' 레전드 확정으로 나왔습니다.' : ' SS등급 보장으로 나왔습니다.') : ''}`, `${cardStatText(c, (CLUB.cards[x.id] || {}).lv || 0)}.`, cardRecord(c), x.dup ? '이미 가진 카드입니다. 강화 재료로 둘지 코인으로 바꿀지 정해 주세요.' : '새 카드입니다.'].filter(Boolean);
  }
  const s = list.slice().sort((a, b) => GR_ORDER.indexOf(b.gr) - GR_ORDER.indexOf(a.gr));
  const cnt = GR_ORDER.slice().reverse().map(g => [g, list.filter(x => x.gr === g).length]).filter(x => x[1]).map(([g, n]) => `${GRADE[g].name}등급 ${n}장`).join(', ');
  return [`카드 ${list.length}장: ${cnt}.`, ...s.map(x => `${cardGrade(CARD[x.id])}: ${cardLabel(CARD[x.id], false)}${x.dup ? ', 이미 가진 카드' : ''}${x.pity ? (x.lp ? ', 레전드 확정' : ', SS등급 보장') : ''}.`)];
}
function revealScreen(){
  const r = CU.res || { cards:[] }, pd = (CLUB.pendDup || []).length, P = PACKS[CU.pack] || PACKS.one;
  if(CU.free || !clubReady()){
    const left = CLUB.free || 0;
    return { kind:'cl-reveal', set: () => { r.fxAt = 1; }, cards: r.cards, q: pd ? '선물 카드팩 결과입니다. 같은 카드를 먼저 정해 주세요.' : left ? `선물 카드팩 결과입니다. ${left}개 남았습니다.` : '선물 카드팩을 모두 열었습니다. 명단을 만들까요?', back: null, opts:[
      { n:1, key:'dup', t:`같은 카드 정하기 (${pd}장)`, hide: !pd, act: v => go(dupScreen, v) },
      { n:2, key:'again', t:`다음 선물 카드팩 열기 (${left}개 남음)`, hide: !!pd || !left, act: v => doPack('ten', null, v, true) },
      { n:3, key:'line', t:'명단 만들기', hide: !!pd || !!left, act: v => { CU.free = false; go(lineupScreen, v, [clubFinishSetup()]); } },
      { n:4, key:'back', t:'나중에 열기', hide: !!pd || !left, act: v => go(homeScreen, v) },
    ] };
  }
  if(CU.pack === 'syn') return { kind:'cl-reveal', skTitle: pd ? '합성 결과' : r.ok ? '합성 성공!' : '합성 실패', set: () => { r.fxAt = 1; }, cards: r.cards, q: pd ? '합성 결과입니다. 같은 카드를 먼저 정해 주세요.' : r.ok ? '합성 성공! 무엇을 할까요?' : `합성 실패. 다음 확률은 ${r.next}%입니다. 무엇을 할까요?`, back: pd ? null : v => go(cardsScreen, v), opts:[
    { n:1, key:'dup', t:`같은 카드 정하기 (${pd}장)`, hide: !pd, act: v => go(dupScreen, v) },
    { n:2, key:'again', t:`또 합성하기: ${SYN_NAME[r.g] || ''}등급, 성공 ${synRate(r.g || 'N')}%`, hide: !!pd, act: v => goMat('syn', null, v) },
    { n:3, key:'line', t:'편성하러 가기', hide: !!pd, act: v => go(lineupScreen, v) },
    { n:4, key:'back', t:'카드 모음으로', hide: !!pd, act: v => go(cardsScreen, v) },
  ] };
  return { kind:'cl-reveal', set: () => { r.fxAt = 1; }, cards: r.cards, q: pd ? '뽑기 결과입니다. 같은 카드를 먼저 정해 주세요.' : '뽑기 결과입니다. 무엇을 할까요?', back: pd ? null : v => go(drawScreen, v), opts:[
    { n:1, key:'dup', t:`같은 카드 정하기 (${pd}장)`, hide: !pd, act: v => go(dupScreen, v) },
    { n:2, key:'again', t:`한 번 더: ${P.name} ${P.price}코인`, hide: !!pd, s:`가진 코인 ${coins()}개`, act: v => doPack(CU.pack, CU.pos, v) },
    { n:3, key:'line', t:'편성하러 가기', hide: !!pd, act: v => go(lineupScreen, v) },
    { n:4, key:'back', t:'뽑기 화면으로', hide: !!pd, act: v => go(drawScreen, v) },
  ] };
}
// 같은 카드: 한 장씩 묻기 (돌아가기 없이 꼭 고름)
function dupScreen(){
  const list = CLUB.pendDup || [];
  if(!list.length) return clubHomeScreen();
  const id = list[0], c = CARD[id], o = CLUB.cards[id] || {}, done = (t, v) => { CLUB.pendDup = (CLUB.pendDup || []).slice(1); clubSave(); go(CLUB.pendDup.length ? dupScreen : CU.res ? revealScreen : clubHomeScreen, v, [t]); };
  const all = (keep, v) => { const n = list.length; list.forEach(x => { if(!CARD[x]) return; if(keep && CLUB.cards[x]) dupKeep(x); else dupCoin(x); }); CLUB.pendDup = []; clubSave(); go(CU.res ? revealScreen : clubHomeScreen, v, [keep ? `같은 카드 ${n}장을 강화 재료로 두었습니다.` : `같은 카드 ${n}장을 코인으로 바꿨습니다. 가진 코인 ${coins()}개.`]); };
  if(!c) return (CLUB.pendDup = list.slice(1), clubSave(), dupScreen());
  return { kind:'cl-dup', card: id, q:`같은 카드가 나왔습니다: ${cardLabel(c)}. 어떻게 할까요?${list.length > 1 ? ` 남은 같은 카드 ${list.length}장.` : ''}`, opts:[
    { n:1, t:'강화 재료로 두기', hide: !CLUB.cards[id], s:`이 카드를 강화할 때 씁니다. 지금 재료 ${o.mat || 0}개, 강화 ${o.lv || 0}단계.`, act: v => { dupKeep(id); done(`${c.name} 카드를 강화 재료로 두었습니다.`, v); } },
    { n:2, t:`코인으로 바꾸기: ${GRADE[c.gr].dupe}코인`, act: v => { dupCoin(id); done(`${GRADE[c.gr].dupe}코인을 받았습니다. 가진 코인 ${coins()}개.`, v); } },
    { n:3, t:'남은 같은 카드 모두 강화 재료로', hide: list.length < 2, act: v => all(true, v) },
    { n:4, t:'남은 같은 카드 모두 코인으로', hide: list.length < 2, s:`모두 ${list.reduce((s, x) => s + (CARD[x] ? GRADE[CARD[x].gr].dupe : 0), 0)}코인`, act: v => all(false, v) },
  ] };
}

/* ---------- 편성 ---------- */
const slotLine = (id, pos) => { const c = CARD[id]; if(!c) return '비어 있음'; const st = statusText(id), off = pos && pos !== 'DH' && !canPlay(c, pos); return `${cardName(c)} (${cardGrade(c)}, 종합 ${cardOvr(c, (CLUB.cards[id] || {}).lv)})${off ? ', 낯선 자리' : ''}${st ? `, ${st}` : ''}`; };
const PIT_SLOT = ['선발', '마무리', '불펜 1', '불펜 2', '불펜 3'];
function lineupScreen(){
  const C = CLUB;
  // 화면 보며 하기(skin-club.js clLineSkin): 경기장 자리에 카드를 끌어다 놓거나, 카드를 누른 뒤 자리를 누름. 소리와 글로 하기는 아래 목록 그대로
  const set = (k, v) => {
    if(k !== 'put') CU.lmsg = '';
    if(k === 'f'){ CU.lf = v; return; }
    if(k === 'put'){ const [slot, id] = String(v).split('|'); CU.lmsg = lineDrop(slot, id); CU.lsel = CU.lslot = null; return; }
    if(k === 'sel'){ if(CU.lslot){ CU.lmsg = lineDrop(CU.lslot, v); CU.lsel = CU.lslot = null; } else CU.lsel = CU.lsel === v ? null : v; return; }
    if(k === 'slot'){ if(CU.lsel){ CU.lmsg = lineDrop(v, CU.lsel); CU.lsel = CU.lslot = null; } else CU.lslot = CU.lslot === v ? null : v; }
  };
  return { kind:'cl-line', list:true, set, q:'편성입니다. 바꿀 자리를 고르세요.', back: v => { CU.lsel = CU.lslot = null; CU.lmsg = ''; go(clubHomeScreen, v); },
    note:[...(CARD_LEG.length ? [LEG_RULE] : []), '낯선 자리에 세우면 수비가 떨어집니다. 다치거나 출장 정지인 선수는 경기 때 후보가 대신 나갑니다.', ...(typeof dxLineNote === 'function' ? [dxLineNote()] : [])],
    opts:[
      ...C.bat.map((b, i) => ({ n: i + 1, key:'b' + i, t:`${i + 1}번 ${POS_KO(b.pos)}: ${CARD[b.id] ? CARD[b.id].name : '비어 있음'}`, s: slotLine(b.id, b.pos), act: v => { CU.pick = { k:'b', i }; CU.page = 0; go(clubPickScreen, v); } })),
      ...C.bench.map((id, i) => ({ n: 11 + i, key:'k' + i, t:`후보 ${i + 1}: ${CARD[id] ? CARD[id].name : '비어 있음'}`, s: CARD[id] ? `${POS_KO(CARD[id].pos)}, ${slotLine(id)}` : '', act: v => { CU.pick = { k:'k', i }; CU.page = 0; go(clubPickScreen, v); } })),
      ...C.pit.map((id, i) => ({ n: 21 + i, key:'p' + i, t:`${PIT_SLOT[i]}: ${CARD[id] ? CARD[id].name : '비어 있음'}`, s: CARD[id] ? `${CARD[id].starter ? '선발형' : '불펜형'}, ${slotLine(id)}` : '', act: v => { CU.pick = { k:'p', i }; CU.page = 0; go(clubPickScreen, v); } })),
      { n:31, key:'order', t:'타순 바꾸기', s:'두 타순을 차례로 골라 자리를 맞바꿉니다. 수비 자리도 함께 옮겨 갑니다.', act: v => { CU.sw = null; go(orderScreen, v); } },
      { n:32, key:'auto', t:'자동으로 채우기', s:'가진 카드 가운데 자리마다 종합 점수가 높은 선수로 채웁니다.', act: v => { clubAutoFill(); CU.lsel = CU.lslot = null; CU.lmsg = '자리마다 가장 좋은 선수로 채웠습니다.'; go(lineupScreen, v, [CU.lmsg]); } },
      { n:0, key:'back', t:'돌아가기', act: v => go(clubHomeScreen, v) },
    ] };
}
// 자리에 넣을 카드 고르기 (쪽마다 8장)
function pickCands(){
  const P = CU.pick, C = CLUB, own = Object.keys(C.cards).filter(id => CARD[id]);
  if(P.k === 'p'){ const cur = C.pit[P.i]; return own.filter(id => CARD[id].kind === 'p' && id !== cur).sort((a, b) => (P.i === 0 ? (CARD[b].starter - CARD[a].starter) : (CARD[a].starter - CARD[b].starter)) || cardOvr(CARD[b], C.cards[b].lv) - cardOvr(CARD[a], C.cards[a].lv)); }
  const pos = P.k === 'b' ? C.bat[P.i].pos : null, cur = P.k === 'b' ? C.bat[P.i].id : C.bench[P.i];
  return own.filter(id => CARD[id].kind === 'b' && id !== cur).sort((a, b) => (pos ? canPlay(CARD[b], pos) - canPlay(CARD[a], pos) : 0) || cardOvr(CARD[b], C.cards[b].lv) - cardOvr(CARD[a], C.cards[a].lv));
}
// 같은 선수 확인: 넣으려는 카드와 같은 선수가 명단 다른 자리에 있으면 이유를 말하고 "바꿀까요?"를 물음. 돌려주는 값: 물었으면 true
const legFull = (id, P) => !!legBlock(id, P.k === 'b' ? CLUB.bat[P.i].id : P.k === 'k' ? CLUB.bench[P.i] : CLUB.pit[P.i]);
const sameP = (id, P) => { const cur = P.k === 'b' ? CLUB.bat[P.i].id : P.k === 'k' ? CLUB.bench[P.i] : CLUB.pit[P.i], k = pidClash(id, cur); return k ? cardName(CARD[k], 1) : ''; };
function askSwap(P, id, done){
  const cur = P.k === 'b' ? CLUB.bat[P.i].id : P.k === 'k' ? CLUB.bench[P.i] : CLUB.pit[P.i], k = pidClash(id, cur);
  if(!k) return false;
  const a = CARD[id], b = CARD[k];
  openDlg('같은 선수', [`${cardName(a, 1)} 카드는 같은 선수인 ${cardName(b, 1)}이(가) 이미 명단에 있어 넣을 수 없습니다. 같은 선수는 명단에 한 명만 넣을 수 있습니다.`, `${cardName(b, 1)}과 바꿀까요?`],
    [{ label:`${cardName(b, 1)}과 바꾸기`, act: () => done(clubPut(P, id, true)) }, { label:'그만두기' }]);
  return true;
}
const whereIs = id => { const C = CLUB, bi = C.bat.findIndex(b => b.id === id); if(bi >= 0) return `지금 ${bi + 1}번 타자`; const k = C.bench.indexOf(id); if(k >= 0) return `지금 후보 ${k + 1}`; const p = C.pit.indexOf(id); if(p >= 0) return `지금 ${PIT_SLOT[p]}`; return ''; };
function clubPickScreen(){
  const P = CU.pick, C = CLUB, list = pickCands(), pages = Math.max(1, Math.ceil(list.length / PER_PAGE)), pg = Math.min(CU.page, pages - 1), show = list.slice(pg * PER_PAGE, pg * PER_PAGE + PER_PAGE);
  const pos = P.k === 'b' ? C.bat[P.i].pos : null, what = P.k === 'b' ? `${P.i + 1}번 ${POS_KO(pos)}` : P.k === 'k' ? `후보 ${P.i + 1}` : PIT_SLOT[P.i];
  return { kind:'cl-pick', list:true, q:`${what} 자리에 넣을 선수를 고르세요.${pages > 1 ? ` ${pages}쪽 가운데 ${pg + 1}쪽.` : ''}`, back: v => go(lineupScreen, v),
    say: list.length ? [] : ['넣을 수 있는 다른 카드가 없습니다. 선수 뽑기나 이적시장에서 선수를 데려오세요.'],
    opts:[
      ...show.map((id, i) => { const c = CARD[id], w = whereIs(id), off = pos && pos !== 'DH' && !canPlay(c, pos);
        return { n: i + 1, t:`${cardName(c)}: ${cardGrade(c)}, 종합 ${cardOvr(c, C.cards[id].lv)}`, s:`${c.fic ? '가상 유망주' : c.team} ${POS_KO(c.pos)}${(c.alt || []).length ? `(${c.alt.map(POS_KO).join('·')}도 봄)` : ''}${off ? ', 낯선 자리라 수비가 떨어짐' : ''}${w ? `, ${w}` : ''}${sameP(id, P) ? `, 같은 선수 ${sameP(id, P)}이(가) 명단에 있음` : ''}${legFull(id, P) ? ', 레전드 제한으로 지금은 넣을 수 없음' : ''}${statusText(id) ? `, ${statusText(id)}` : ''}`,
          act: v => { if(askSwap(P, id, t => go(lineupScreen, 'click', [t]))) return; const t = clubPut(P, id); go(lineupScreen, v, [t]); } }; }),
      { n:9, t:'다음 쪽', hide: pg >= pages - 1, act: v => { CU.page = pg + 1; go(clubPickScreen, v); } },
      { n:10, t:'앞 쪽', hide: pg <= 0, act: v => { CU.page = pg - 1; go(clubPickScreen, v); } },
      { n:0, t:'돌아가기', act: v => go(lineupScreen, v) },
    ] };
}
// 끌어 놓기·눌러 놓기: slot은 'b3'(3번째 타순 자리)·'k1'(후보)·'p0'(투수). 투수 카드는 투수 자리에만, 타자 카드는 타자·후보 자리에만
function lineDrop(slot, id){
  const C = CLUB, c = CARD[id], k = String(slot)[0], i = +String(slot).slice(1);
  if(!c || !C.cards[id] || !['b', 'k', 'p'].includes(k) || !(i >= 0)) return '';
  if((k === 'p') !== (c.kind === 'p')) return k === 'p' ? `${c.name} 선수는 타자라서 투수 자리에 넣을 수 없습니다.` : `${c.name} 선수는 투수라서 타자 자리에 넣을 수 없습니다.`;
  const cur = k === 'b' ? (C.bat[i] || {}).id : k === 'k' ? C.bench[i] : C.pit[i];
  if(cur === id) return '';
  if(askSwap({ k, i }, id, t => { CU.lmsg = t; go(lineupScreen, 'click', [t]); })) return '같은 선수는 명단에 한 명만 넣을 수 있습니다.';
  const t = clubPut({ k, i }, id), off = k === 'b' && C.bat[i].pos !== 'DH' && !canPlay(c, C.bat[i].pos);
  return t + (off ? ' 낯선 자리라 수비가 떨어집니다.' : '');
}
// 자리에 카드 넣기: 이미 명단에 있던 카드면 서로 자리를 바꿈
//   같은 선수(pid)가 명단 다른 자리에 있으면 넣지 않고 이유를 돌려줌. swap이 참이면 그 카드를 뺀 자리에 id를 넣음
function clubPut(P, id, swap){
  const C = CLUB, c = CARD[id];
  const loc = (() => { const bi = C.bat.findIndex(b => b.id === id); if(bi >= 0) return ['b', bi]; const k = C.bench.indexOf(id); if(k >= 0) return ['k', k]; const p = C.pit.indexOf(id); if(p >= 0) return ['p', p]; return null; })();
  const get = (k, i) => k === 'b' ? C.bat[i].id : k === 'k' ? C.bench[i] : C.pit[i];
  const set = (k, i, x) => { if(k === 'b') C.bat[i].id = x; else if(k === 'k') C.bench[i] = x; else C.pit[i] = x; };
  const old = get(P.k, P.i), cl = loc ? null : pidClash(id, old);
  if(cl){
    if(!swap) return `${cardName(c, 1)} 카드는 같은 선수인 ${cardName(CARD[cl], 1)}이(가) 이미 명단에 있어 넣을 수 없습니다. 같은 선수는 명단에 한 명만 넣을 수 있습니다.`;
    const at = (() => { const bi = C.bat.findIndex(b => b.id === cl); if(bi >= 0) return ['b', bi]; const k = C.bench.indexOf(cl); if(k >= 0) return ['k', k]; return ['p', C.pit.indexOf(cl)]; })();
    if((at[0] === 'p') !== (c.kind === 'p')) return '타자와 투수는 서로 바꿀 수 없습니다.';
    const lb0 = legBlock(id, cl); if(lb0) return lb0;
    set(at[0], at[1], id); clubSave();
    return `${cardName(CARD[cl], 1)} 대신 ${cardName(c, 1)}을(를) 넣었습니다.`;
  }
  if(!loc){ const lb = legBlock(id, old); if(lb) return lb; }   // 레전드는 명단에 3명까지(불멸 1명)
  set(P.k, P.i, id);
  if(loc) set(loc[0], loc[1], old);
  clubSave();
  const what = P.k === 'b' ? `${P.i + 1}번 ${POS_KO(C.bat[P.i].pos)}` : P.k === 'k' ? `후보 ${P.i + 1}` : PIT_SLOT[P.i];
  return `${what}: ${cardName(c)}.${loc && CARD[old] ? ` ${CARD[old].name} 선수와 자리를 바꿨습니다.` : CARD[old] ? ` ${CARD[old].name} 선수는 명단에서 빠졌습니다.` : ''}`;
}
function orderScreen(){
  const C = CLUB, a = CU.sw;
  return { kind:'cl-order', list:true, q: a == null ? '타순 바꾸기. 먼저 옮길 타순을 고르세요.' : `${a + 1}번 ${CARD[C.bat[a].id].name} 선수와 바꿀 타순을 고르세요.`, back: v => go(lineupScreen, v),
    opts:[...C.bat.map((b, i) => ({ n: i + 1, t:`${i + 1}번 ${POS_KO(b.pos)}: ${CARD[b.id] ? CARD[b.id].name : ''}`, hide: i === a,
      act: v => { if(a == null){ CU.sw = i; go(orderScreen, v); return; } const t = C.bat[a]; C.bat[a] = C.bat[i]; C.bat[i] = t; CU.sw = null; clubSave(); go(lineupScreen, v, [`${a + 1}번과 ${i + 1}번 타순을 바꿨습니다.`]); } })),
      { n:0, t: a == null ? '돌아가기' : '다시 고르기', act: v => { if(a == null) go(lineupScreen, v); else { CU.sw = null; go(orderScreen, v); } } }] };
}
// 자동으로 채우기: 수비 자리마다 그 자리를 볼 수 있는 가장 좋은 카드, 다음 후보, 투수는 선발형 1명 + 나머지
function clubAutoFill(){
  const C = CLUB, own = Object.keys(C.cards).filter(id => CARD[id]), ov = id => cardOvr(CARD[id], C.cards[id].lv) - (outNow(id) ? 30 : 0), used = new Set(), usedP = new Set(), lg = legCounter();   // usedP: 이미 쓴 선수(pid). 같은 선수는 한 명만
  if(C.bat.length !== 9) C.bat = ['CF', '2B', 'RF', '1B', 'DH', '3B', 'LF', 'C', 'SS'].map(pos => ({ id:null, pos }));
  const bats = own.filter(id => CARD[id].kind === 'b').sort((a, b) => ov(b) - ov(a));
  ['C', 'SS', '2B', 'CF', '3B', 'RF', 'LF', '1B', 'DH'].forEach(pos => {
    const i = C.bat.findIndex(b => b.pos === pos); if(i < 0) return;
    const fresh = x => !used.has(x) && !usedP.has(CARD[x].pid) && lg.ok(x), id = bats.find(x => fresh(x) && canPlay(CARD[x], pos)) || bats.find(fresh);
    if(id){ C.bat[i].id = id; used.add(id); usedP.add(CARD[id].pid); lg.add(id); }
  });
  C.bench = bats.filter(x => !used.has(x) && !usedP.has(CARD[x].pid) && lg.ok(x) && (usedP.add(CARD[x].pid), lg.add(x), true)).slice(0, 4);
  const pits = own.filter(id => CARD[id].kind === 'p').sort((a, b) => ov(b) - ov(a));
  const sp = pits.find(x => CARD[x].starter && lg.ok(x)) || pits.find(x => lg.ok(x)) || pits[0], pp = new Set(sp ? [CARD[sp].pid] : []); if(sp) lg.add(sp);
  const rest = pits.filter(x => x !== sp && !pp.has(CARD[x].pid) && lg.ok(x) && (pp.add(CARD[x].pid), lg.add(x), true));
  C.pit = [sp, ...[...rest.filter(x => !CARD[x].starter), ...rest.filter(x => CARD[x].starter)].slice(0, 4)].filter(Boolean);
  clubSave();
}

/* ---------- 내 카드 ---------- */
// 내 카드: 화면 보며 하기는 카드가 쭉 깔리는 모음(skin-club.js), 소리와 글로 하기는 목록. 한 쪽에 12장
// 한 쪽 3×3, 꾸민 화면의 가장 큰 글씨는 3×2 (12-23: 스크롤 없이, 이름이 잘리지 않게)
const cardsPer = () => { const d = typeof document !== 'undefined' && document.documentElement; return d && d.dataset && d.dataset.fs === '3' && d.classList && d.classList.contains('skin') ? 6 : 9; };
const CARD_SORT = [['grade', '등급 순'], ['ovr', '종합 순'], ['pos', '포지션 순'], ['new', '새로 받은 순']];
function cardsList(){
  const C = CLUB, f = CU.filter, srt = CU.sort || 'grade', POS_I = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH', 'SP', 'RP'];
  const ov = id => cardOvr(CARD[id], C.cards[id].lv);
  return Object.keys(C.cards).filter(id => CARD[id] && (f === 'all' || CARD[id].kind === f)).sort((a, b) =>
    srt === 'ovr' ? ov(b) - ov(a) : srt === 'pos' ? POS_I.indexOf(CARD[a].pos) - POS_I.indexOf(CARD[b].pos) || ov(b) - ov(a)
      : srt === 'new' ? (C.cards[b].got || 0) - (C.cards[a].got || 0) : GR_ORDER.indexOf(CARD[b].gr) - GR_ORDER.indexOf(CARD[a].gr) || ov(b) - ov(a));
}
function cardsScreen(){
  const C = CLUB, f = CU.filter, own = cardsList(), srt = CU.sort || 'grade';
  const per = cardsPer(), pages = Math.max(1, Math.ceil(own.length / per)), pg = Math.min(CU.page, pages - 1), show = own.slice(pg * per, pg * per + per);
  const FN = { all:'전체', b:'타자', p:'투수' };
  return { kind:'cl-cards', set: (k, v) => { if(k === 'f' && FN[v]){ CU.filter = v; CU.page = 0; } }, cards: show, filter: f, pg, pages, q:`내 카드 ${own.length}장 (${FN[f]}, ${CARD_SORT.find(x => x[0] === srt)[1]}).${pages > 1 ? ` ${pages}쪽 가운데 ${pg + 1}쪽.` : ''} 카드를 고르면 크게 보고 자세히 봅니다.`, back: v => go(clubHomeScreen, v),
    opts:[
      ...show.map((id, i) => { const c = CARD[id], o = C.cards[id];
        return { n: i + 1, key:'c' + i, t:`${c.name}: ${cardGrade(c)}, 종합 ${cardOvr(c, o.lv)}`, s:`${c.fic ? '가상 유망주' : c.team} ${POS_KO(c.pos)}, 강화 ${o.lv}단계${o.mat ? `, 재료 ${o.mat}개` : ''}${inRoster(id) ? ', 명단' : ''}${o.loan ? ', 빌린 카드' : ''}${statusText(id) ? `, ${statusText(id)}` : ''}`, act: v => { CU.card = id; go(cardScreen, v); } }; }),
      { n:21, key:'next', t:'다음 쪽', hide: pg >= pages - 1, act: v => { CU.page = pg + 1; go(cardsScreen, v); } },
      { n:22, key:'prev', t:'앞 쪽', hide: pg <= 0, act: v => { CU.page = pg - 1; go(cardsScreen, v); } },
      { n:23, key:'filter', t:`보기: ${FN[f]}`, s:'전체, 타자, 투수 차례로 바뀝니다.', act: v => { CU.filter = f === 'all' ? 'b' : f === 'b' ? 'p' : 'all'; CU.page = 0; go(cardsScreen, v, [`${FN[CU.filter]} 카드를 봅니다.`]); } },
      { n:25, key:'syn', t:'카드 합성', s:`같은 등급 ${MATX.synN}장을 모아 확률로 한 등급 위 카드를 받습니다.`, act: v => goMat('syn', null, v) },
      { n:24, key:'sort', t:`차례: ${CARD_SORT.find(x => x[0] === srt)[1]}`, s:'등급 순, 종합 순, 포지션 순, 새로 받은 순 차례로 바뀝니다.', act: v => { const k = CARD_SORT.map(x => x[0]); CU.sort = k[(k.indexOf(srt) + 1) % k.length]; CU.page = 0; go(cardsScreen, v, [`${CARD_SORT.find(x => x[0] === CU.sort)[1]}으로 봅니다.`]); } },
      { n:0, key:'back', t:'돌아가기', act: v => go(clubHomeScreen, v) },
    ] };
}
// 카드 한 장 크게: 능력치, 2026 기록, 계약·상태, 강화·팔기
function cardDetail(id){
  const c = CARD[id], o = CLUB.cards[id] || { lv:0 }, s = cardStats(c, o.lv), st = statusText(id), r = c.st, f3 = f3v;
  const info = [['구단', c.fic ? '가상 유망주' : c.team], ...(c.fic ? [] : [['연도', `${c.year}${c.leg ? ' ' + c.grade : ''}`]]), ['포지션', POS_KO(c.pos) + ((c.alt || []).length ? ` (${c.alt.map(POS_KO).join('·')}도 봄)` : '')],
    [c.kind === 'p' ? '던지는 손' : '치는 손', c.hand === 'L' ? '왼손' : '오른손'], ['등급', `${cardGrade(c)} (능력 최고값 ${cardCap(c)})`], ['강화', `${o.lv}단계${o.mat ? `, 재료 ${o.mat}개` : ''}`],
    o.loan ? ['빌린 카드', `${typeof tmkLeft === 'function' ? tmkLeft(o.loan.due) : ''} 뒤 ${o.loan.n || '주인'} 님에게 돌아감`] : ['계약', o.ct != null ? `${o.ct}경기 남음` : '-'], ['지금', inRoster(id) ? whereIs(id).replace(/^지금 /, '') : '명단에 없음'], ...(st ? [['상태', st]] : [])];
  const rec = c.fic ? [] : !r ? [['기록', '확인 안 됨']] : c.kind === 'b' ? [['경기', nv(r.G)], ['타율', f3(r.AVG)], ['홈런', nv(r.HR)], ['타점', nv(r.RBI)], ['도루', nv(r.SB)], ['출루율', f3(r.OBP)], ['장타율', f3(r.SLG)], ['OPS', f3(r.OPS)]]
    : [['경기', nv(r.G)], ['이닝', nv(r.IP)], ['승', nv(r.W)], ['패', nv(r.L)], ['세이브', nv(r.SV)], ['홀드', nv(r.HLD)], ['삼진', nv(r.SO)], ['평균자책점', f2v(r.ERA)], ['WHIP', f2v(r.WHIP)]];
  return { info, rec, yr: c.year || KBO_YEAR, leg: !!c.leg, intro: c.leg ? c.intro || '' : '', pitches: c.kind === 'p' ? c.pitches.map(t => PITCH[t] ? PITCH[t].name : t) : null, s };
}
function cardScreen(){
  const id = CU.card, c = CARD[id], o = CLUB.cards[id];
  if(!c || !o) return cardsScreen();
  const D = cardDetail(id), step = d => { const l = cardsList(), i = l.indexOf(id); CU.card = l[(i + d + l.length) % l.length] || id; CU.dt = false; };
  return { kind:'cl-card', card:id, detail: D, dt: !!CU.dt, set: (k) => { if(k === 'dt') CU.dt = !CU.dt; }, q:`${cardLabel(c, true, true)}. 종합 ${cardOvr(c, o.lv)}.`, back: v => { CU.dt = false; go(CU.fromHome ? clubHomeScreen : cardsScreen, v); },
    say:[...(c.leg && c.intro ? [c.intro] : []), `${cardStatText(c, o.lv)}.`, cardRecord(c), D.info.slice(c.fic ? 4 : 5).map(([k, v]) => `${k}: ${v}`).join('. ') + '.', c.fic ? '실제 선수가 아닌 가상 유망주 카드입니다.' : ''].filter(Boolean),
    opts:[
      { n:1, key:'up', t:'강화하기', hide: o.lv >= UP_MAX || !!o.loan, s:`지금 ${o.lv}단계.${o.mat ? ` 재료 ${o.mat}개가 있습니다.` : ''} 코인으로는 ${upCost(id)}코인.`, act: v => { CU.dt = false; CU.upFx = null; go(upScreen, v); } },
      { n:2, key:'years', t:'연도별 기록', hide: !(typeof yearsScreen === 'function' && yearsRows(c.pid).length > 0), s:'이 선수의 해마다 성적을 표로 봅니다.', act: v => { CU.dt = false; YR.pid = c.pid; YR.page = 0; YR.back = 'card'; go(yearsScreen, v); } },
      { n:3, key:'sell', t:`팔기: ${sellPrice(id)}코인`, hide: inRoster(id) || !!o.loan, s:'카드를 내보내고 코인을 받습니다. 되돌릴 수 없습니다.', act: () => openDlg('카드 팔기', [`${cardLabel(c)} 카드를 ${sellPrice(id)}코인에 팔까요? 되돌릴 수 없습니다.`], [{ label:'팔기', act: () => { CU.dt = false; go(cardsScreen, 'click', [sellCard(id)]); } }, { label:'그만두기' }]) },
      { n:4, key:'nextc', t:'다음 카드', act: v => { step(1); go(cardScreen, v); } },
      { n:5, key:'prevc', t:'앞 카드', act: v => { step(-1); go(cardScreen, v); } },
      { n:0, key:'back', t: CU.fromHome ? '구단 첫 화면으로' : '카드 모음으로', act: v => { CU.dt = false; go(CU.fromHome ? clubHomeScreen : cardsScreen, v); } },
    ] };
}
// 강화 화면: 지금 단계와 다음 단계 능력치를 나란히, 하면 빛과 함께 단계가 오름
function upScreen(){
  const id = CU.card, c = CARD[id], o = CLUB.cards[id];
  if(!c || !o) return cardsScreen();
  const max = o.lv >= UP_MAX, a = cardStats(c, o.lv), b = cardStats(c, Math.min(UP_MAX, o.lv + 1));
  const NM = c.kind === 'b' ? [['con', '컨택'], ['pow', '파워'], ['eye', '선구안'], ['spd', '스피드'], ['def', '수비']] : [['vel', '구속'], ['ctl', '제구'], ['stf', '구위'], ['sta', '체력']];
  const diff = NM.filter(([k]) => b[k] > a[k]).map(([k, n]) => `${n} ${a[k]}에서 ${b[k]}`);
  const done = (how, v) => { const lv0 = o.lv, msg = upgrade(id, how); if(o.lv > lv0) CU.upFx = { id, lv:o.lv, played:false }; go(upScreen, v, [msg]); };
  return { kind:'cl-up', skTitle:'카드 강화', card:id, lv:o.lv, max, cmp: NM.map(([k, n]) => [n, a[k], b[k]]), ovr:[cardOvr(c, o.lv), cardOvr(c, Math.min(UP_MAX, o.lv + 1))],
    q: max ? `${c.name} 카드는 가장 높은 ${UP_MAX}단계입니다.` : `${c.name} 카드 강화. 지금 ${o.lv}단계, 다음 ${o.lv + 1}단계. 오르는 능력: ${diff.join(', ') || '없음(등급 최고값)'}.`,
    back: v => go(cardScreen, v), opts:[
      { n:1, key:'upm', t:'재료로 강화: 같은 카드 1장', hide: max || !o.mat, s:`가진 재료 ${o.mat || 0}개`, act: v => done('mat', v) },
      { n:2, key:'upc', t:`코인으로 강화: ${upCost(id)}코인`, hide: max, s:`가진 코인 ${coins()}개`, act: v => done('coin', v) },
      { n:3, key:'upx', t:'안 쓰는 카드로 강화', hide: max, s:'다른 카드를 재료로 넣어 코인을 덜 씁니다.', act: v => goMat('up', id, v) },
      { n:0, key:'back', t:'카드로 돌아가기', act: v => go(cardScreen, v) },
    ] };
}

/* ---------- 안 쓰는 카드로 강화 · 카드 합성 (12-23 사용자 요청) ----------
   CU.mx = { mode:'up'(이 카드 강화) | 'syn'(합성), target(강화할 카드), g(합성 등급 N·R·E·L), sel:{카드: 장수}, page }
   카드를 누르면 한 장 넣고(같은 카드 재료가 있으면 더 넣음), 다 넣은 카드를 다시 누르면 뺌. 쓰기 전에 사라질 카드를 다시 보여 주고 물음 */
const matPer = () => { const d = typeof document !== 'undefined' && document.documentElement; return d && d.classList && d.classList.contains('skin') && typeof matchMedia === 'function' && matchMedia('(max-width:520px)').matches ? 6 : 8; }, MX_G = ['N', 'R', 'E', 'L'];
const mxS = () => CU.mx || (CU.mx = { mode:'syn', g:'N', sel:{}, page:0 });
const mxTarget = M => M.mode === 'up' ? M.target : null;
function mxCands(M){
  const t = mxTarget(M), C = CLUB, risky = id => !inRoster(id) && !(C.cards[id].mat > 0) && C.cards[id].lv > 0;
  return Object.keys(C.cards).filter(id => matAvail(id, t) > 0 && (M.mode !== 'syn' || synGrOf(id) === M.g))
    .sort((a, b) => risky(a) - risky(b) || GR_ORDER.indexOf(CARD[a].gr) - GR_ORDER.indexOf(CARD[b].gr) || cardOvr(CARD[a], C.cards[a].lv) - cardOvr(CARD[b], C.cards[b].lv));
}
const mxFull = M => M.mode === 'syn' ? matCount(M.sel) >= MATX.synN : matVal(M.sel, M.target) >= upCost(M.target);
// 알아서 고르기: 모아 둔 재료와 강화 안 한 낮은 카드부터, 필요한 만큼만 (강화한 카드는 넣지 않음)
function mxAuto(M){
  M.sel = {}; const units = [];
  mxCands(M).forEach(id => { const o = CLUB.cards[id], t = mxTarget(M); for(let i = 0; i < matAvail(id, t); i++){ const whole = i >= (o.mat || 0); if(whole && o.lv > 0) break; units.push({ id, v: matUnit(id) }); } });
  units.sort((a, b) => a.v - b.v);
  for(const u of units){ if(mxFull(M)) break; M.sel[u.id] = (M.sel[u.id] || 0) + 1; }
  return matCount(M.sel);
}
function mxTap(M, id){
  const cur = M.sel[id] || 0, av = matAvail(id, mxTarget(M)), c = CARD[id];
  if(cur < av && !mxFull(M)){ M.sel[id] = cur + 1; return `${c.name}${cur ? ` ${cur + 1}장째` : ''}을 넣었습니다.`; }
  if(cur){ delete M.sel[id]; return `${c.name}을 뺐습니다.`; }
  return M.mode === 'syn' ? `${MATX.synN}장을 다 골랐습니다. 먼저 한 장을 빼 주세요.` : '이미 강화에 충분한 재료를 골랐습니다.';
}
function mxConfirm(M, v){
  const up = M.mode === 'up', items = matItems(M.sel, mxTarget(M)), used = matText(items, 8), hi = matUpgraded(items).map(id => `${CARD[id].name}(${CLUB.cards[id].lv}단계)`);
  const top = up ? [...new Set(items.map(x => x.id))].filter(id => ['E', 'L'].includes(CARD[id].gr)).map(id => `${CARD[id].name}(${cardGrade(CARD[id])})`) : [];
  const lines = [...(top.length ? [`높은 등급 카드가 들어 있습니다: ${top.join(', ')}.`] : []), ...(hi.length ? [`강화한 카드가 들어 있습니다: ${hi.join(', ')}. 강화한 단계도 함께 사라집니다.`] : []), `사라지는 카드: ${used}.`];
  if(up){ const P = matPlan(M.target, M.sel), c = CARD[M.target];
    lines.unshift(`${c.name} 카드를 ${CLUB.cards[M.target].lv + 1}단계로 강화합니다.`);
    lines.push(P.coin ? `재료 값 ${P.v}에 코인 ${P.coin}개를 더 씁니다.` : `재료 값 ${P.v}로 강화합니다. 코인은 들지 않습니다.`);
    if(P.over) lines.push(`재료 값이 ${P.over}만큼 남지만 돌려받지 못합니다.`);
    lines.push('되돌릴 수 없습니다.');
    return openDlg('재료 카드로 강화', lines, [{ label:'강화하기', act: () => { const r = upgradeWith(M.target, M.sel); if(r.err){ go(matScreen, 'click', [r.err]); return; } M.sel = {}; CU.card = M.target; CU.upFx = { id:M.target, lv:r.lv, played:false }; go(upScreen, 'click', [r.msg]); } }, { label:'그만두기' }]);
  }
  lines.unshift(`${SYN_NAME[M.g]}등급 카드 ${MATX.synN}장을 합성합니다. 성공 확률 ${synRate(M.g)}%.`);
  lines.push(`성공하면 ${M.g === 'L' ? '레전드' : SYN_NAME[SYN_TO[M.g]] + '등급'} 카드 1장, 실패하면 ${SYN_NAME[M.g]}등급 카드 1장이 나오고 다음 합성 확률이 ${MATX.synUp}% 오릅니다. 되돌릴 수 없습니다.`);
  openDlg('카드 합성', lines, [{ label:'합성하기', act: () => mxRunSyn(M) }, { label:'그만두기' }]);
}
function mxRunSyn(M){
  const r = synthesize(M.g, M.sel);
  if(r.err){ go(matScreen, 'click', [r.err]); return; }
  M.sel = {}; CU.res = r; CU.pack = 'syn'; CU.free = false;
  const d = r.cards.filter(x => x.dup).map(x => x.id);
  if(d.length){ CLUB.pendDup = [...(CLUB.pendDup || []), ...d]; clubSave(); }
  if(r.ok) clubFx(topGrade(r.cards));
  go(revealScreen, 'click', [r.ok ? '합성 성공!' : `합성 실패. 다음 ${SYN_NAME[r.g]}등급 합성 확률은 ${r.next}%입니다.`, ...revealLines(r.cards)]);
}
function matScreen(){
  const M = mxS(), up = M.mode === 'up';
  if(up && (!CARD[M.target] || !CLUB.cards[M.target])) return cardsScreen();
  if(!up && !SYN_TO[M.g]) M.g = 'N';
  Object.keys(M.sel).forEach(id => { const av = matAvail(id, mxTarget(M)); if(!av || (!up && synGrOf(id) !== M.g)) delete M.sel[id]; else if(M.sel[id] > av) M.sel[id] = av; });
  const all = mxCands(M), per = matPer(), pages = Math.max(1, Math.ceil(all.length / per)), pg = Math.min(M.page || 0, pages - 1), show = all.slice(pg * per, pg * per + per);
  const n = matCount(M.sel), items = matItems(M.sel, mxTarget(M)), picked = Object.keys(M.sel);
  const P = up ? matPlan(M.target, M.sel) : null, rate = up ? 0 : synRate(M.g), ready = up ? n > 0 && coins() >= P.coin : n === MATX.synN;
  const tc = up ? CARD[M.target] : null;
  const head = up ? `${tc.name} 카드를 다른 카드로 강화합니다. 강화 한 번에 ${P.need}코인 값이 들고, 고른 카드 값 ${P.v}${P.coin ? `, 모자란 ${P.coin}코인은 코인으로 냅니다` : '로 충분합니다'}.`
    : `카드 합성: ${SYN_NAME[M.g]}등급 ${MATX.synN}장을 넣으면 ${rate}% 확률로 ${M.g === 'L' ? '레전드' : SYN_NAME[SYN_TO[M.g]] + '등급'} 카드가 나옵니다. ${n}장 골랐습니다.`;
  const set = (k, v) => { if(k === 'g' && SYN_TO[v] && v !== M.g){ M.g = v; M.sel = {}; M.page = 0; } };
  return { kind:'cl-mat', skTitle: up ? '다른 카드로 강화' : '카드 합성', set, mode:M.mode, target:M.target, g:M.g, rate, plan:P, ready, n, items, picked,
    cards: show.map(id => ({ id, k: M.sel[id] || 0, av: matAvail(id, mxTarget(M)) })), pg, pages, empty: !all.length,
    q: `${head}${all.length ? '' : up ? ' 재료로 쓸 수 있는 카드가 없습니다.' : ` 넣을 수 있는 ${SYN_NAME[M.g]}등급 카드가 없습니다.`}`,
    back: v => go(up ? upScreen : cardsScreen, v),
    opts:[
      ...show.map((id, i) => { const c = CARD[id], o = CLUB.cards[id], k = M.sel[id] || 0, av = matAvail(id, mxTarget(M));
        return { n: 11 + i, key:'m' + i, t:`${c.name}: ${cardGrade(c)}, 종합 ${cardOvr(c, o.lv)}${k ? `, ${k}장 넣음` : ''}`, s:`${av > 1 ? `${av}장까지 넣을 수 있음` : '1장'}${o.mat ? `, 모아 둔 재료 ${o.mat}장 먼저` : ''}${o.lv ? `, 강화 ${o.lv}단계` : ''}${inRoster(id) ? ', 명단 선수라 재료만' : ''}. 값 ${matUnit(id)}`, act: v => stay(mxTap(M, id)) }; }),
      ...picked.slice(0, 6).map((id, j) => ({ n: 31 + j, key:'x' + j, t:`빼기: ${CARD[id].name}${M.sel[id] > 1 ? ` ${M.sel[id]}장` : ''}`, act: () => { delete M.sel[id]; stay(`${CARD[id].name}을 뺐습니다.`); } })),
      { n:1, key:'auto', t:'알아서 고르기', hide: !all.length, s:'모아 둔 재료와 강화하지 않은 낮은 카드부터 필요한 만큼 고릅니다.', act: () => { const k = mxAuto(M); stay(k ? `${k}장을 골랐습니다.${!up && k < MATX.synN ? ` ${MATX.synN}장이 안 됩니다.` : ''}` : '고를 카드가 없습니다.'); } },
      { n:2, key:'clr', t:'모두 빼기', hide: !n, act: () => { M.sel = {}; stay('고른 카드를 모두 뺐습니다.'); } },
      { n:3, key:'run', t: up ? `강화하기${P.coin ? `: 재료와 ${P.coin}코인` : ': 재료만'}` : `합성하기: 성공 ${rate}%`, hide: !ready, act: v => mxConfirm(M, v) },
      { n:4, key:'g', t:`합성 등급: ${SYN_NAME[M.g]}`, hide: up, s:'B·C·D, A, S, SS 차례로 바뀝니다. 바꾸면 고른 카드는 빠집니다.', act: v => { M.g = MX_G[(MX_G.indexOf(M.g) + 1) % MX_G.length]; M.sel = {}; M.page = 0; go(matScreen, v, [`${SYN_NAME[M.g]}등급 카드를 합성합니다.`]); } },
      { n:7, key:'prev', t:'앞 쪽', hide: pg <= 0, act: v => { M.page = pg - 1; go(matScreen, v); } },
      { n:8, key:'next', t:'다음 쪽', hide: pg >= pages - 1, act: v => { M.page = pg + 1; go(matScreen, v); } },
      { n:9, key:'back', t: up ? '강화 화면으로' : '카드 모음으로', act: v => go(up ? upScreen : cardsScreen, v) },
    ] };
}
const goMat = (mode, target, v) => { CU.mx = { mode, target, g: (CU.mx && CU.mx.g) || 'N', sel:{}, page:0 }; go(matScreen, v); };

/* ---------- 경기 하기 ---------- */
// 내 구단 경기 설정 (12-23): 누가 경기를 하나(감독으로 작전만 / 직접) → 감독이면 작전을 묻는 때, 직접이면 언제 직접 할지와 방식
const CL_WHO = [['mgr', '감독으로'], ['me', '직접 하기']];
const CL_ASK = [['key', '중요한 순간만'], ['every', '매 타석']];
const CL_PART = [['key', '중요할 때만'], ['all', '모든 순간']];
const CL_STYLE = [['pitch', '공 하나씩'], ['pa', '타석 한 번에'], ['detail', '정밀']];
const clPick = (L, v) => (L.find(x => x[0] === v) || L[0]);
const clNext = (L, v) => L[(L.findIndex(x => x[0] === v) + 1) % L.length][0];
function clubPlayCfg(){
  const C = CLUB, p = C.play || (C.play = { inn:3, diff:1, first:1 });
  if(!p.who){ p.who = p.mode === 'manager' ? 'mgr' : 'me'; p.style = p.mode === 'detail' ? 'detail' : p.unit === 'pa' ? 'pa' : 'pitch'; p.ask = SET.mgrAsk === 'every' ? 'every' : 'key'; p.part = 'all'; }   // 예전 설정(경기 방식 한 줄)에서 옮김
  return p;
}
const clubPlayText = p => p.who === 'mgr' ? `감독으로, 작전은 ${clPick(CL_ASK, p.ask)[1]}` : `직접 하기, ${clPick(CL_PART, p.part)[1]}, ${clPick(CL_STYLE, p.style)[1]}`;
function clubPlayScreen(){
  const C = CLUB, p = clubPlayCfg(), opp = p.opp ? teamInfo(p.opp).name : '아무 팀이나';
  const r = clubRoster(), save = () => clubSave(), mgr = p.who === 'mgr';
  const set = (k, v) => {
    if(k === 'who' && CL_WHO.some(x => x[0] === v)) p.who = v;
    else if(k === 'ask' && CL_ASK.some(x => x[0] === v)) p.ask = v;
    else if(k === 'part' && CL_PART.some(x => x[0] === v)) p.part = v;
    else if(k === 'style' && CL_STYLE.some(x => x[0] === v)) p.style = v;
    else if(k === 'inn' && [1, 3, 5, 7, 9].includes(+v)) p.inn = +v;
    else if(k === 'first') p.first = +v === 2 ? 2 : 1;
    else if(k === 'diff' && [0, 1, 2].includes(+v)) p.diff = +v;
    save();
  };
  return { kind:'cl-play', set, cfg:p, q:`내 구단으로 컴퓨터 팀과 경기합니다. 지금: ${clubPlayText(p)}, ${p.inn}이닝. 설정을 고른 뒤 경기 시작을 누르세요.`, back: v => go(clubHomeScreen, v),
    note: r && r.notes.length ? r.notes : undefined, opts:[
      { n:1, key:'go', t:'경기 시작', s:`${clubPlayText(p)}, ${p.inn}이닝, 상대 ${opp}`, act: v => clubStartGame(v) },
      { n:2, key:'opp', t:`상대 팀: ${opp}`, s:'고를 때마다 바뀝니다.', act: () => { const k = [null, ...TEAMS.map(t => t.key)], i = k.indexOf(p.opp || null); p.opp = k[(i + 1) % k.length]; save(); stay(`상대 팀: ${p.opp ? teamInfo(p.opp).name : '아무 팀이나'}`); } },
      { n:3, key:'who', t:`누가 경기를 하나: ${clPick(CL_WHO, p.who)[1]}`, s: mgr ? '선수들은 알아서 하고, 나는 작전과 교체만 정합니다.' : '공을 던지고 치는 것을 내가 직접 고릅니다.', act: () => { p.who = clNext(CL_WHO, p.who); save(); stay(`누가 경기를 하나: ${clPick(CL_WHO, p.who)[1]}`); } },
      { n:4, key:'ask', hide: !mgr, t:`작전을 묻는 때: ${clPick(CL_ASK, p.ask)[1]}`, s:'중요한 순간은 득점권, 경기 후반 접전, 투수가 지쳤을 때입니다.', act: () => { p.ask = clNext(CL_ASK, p.ask); save(); stay(`작전을 묻는 때: ${clPick(CL_ASK, p.ask)[1]}`); } },
      { n:4, key:'part', hide: mgr, t:`직접 하는 때: ${clPick(CL_PART, p.part)[1]}`, s:'중요할 때만 고르면, 득점권이나 경기 후반 접전 같은 타석만 직접 하고 나머지는 선수들이 알아서 합니다.', act: () => { p.part = clNext(CL_PART, p.part); save(); stay(`직접 하는 때: ${clPick(CL_PART, p.part)[1]}`); } },
      { n:5, key:'style', hide: mgr, t:`직접 하는 방식: ${clPick(CL_STYLE, p.style)[1]}`, s:'공 하나씩, 타석 한 번에, 정밀(구종·코스까지 고름) 차례로 바뀝니다.', act: () => { p.style = clNext(CL_STYLE, p.style); save(); stay(`직접 하는 방식: ${clPick(CL_STYLE, p.style)[1]}`); } },
      { n:6, key:'inn', t:`이닝: ${p.inn}회`, act: () => { const k = [1, 3, 5, 7, 9]; p.inn = k[(k.indexOf(p.inn) + 1) % k.length]; save(); stay(`이닝: ${p.inn}회`); } },
      { n:7, key:'first', t:`공격 순서: ${p.first === 1 ? '먼저 (원정)' : '나중 (홈)'}`, act: () => { p.first = p.first === 1 ? 2 : 1; save(); stay(`공격 순서: ${p.first === 1 ? '먼저' : '나중'}`); } },
      { n:8, key:'diff', t:`컴퓨터 수준: ${['쉬움', '보통', '어려움'][p.diff]}`, act: () => { p.diff = (p.diff + 1) % 3; save(); stay(`컴퓨터 수준: ${['쉬움', '보통', '어려움'][p.diff]}`); } },
      { n:9, key:'back', t:'돌아가기', act: v => go(clubHomeScreen, v) },
    ] };
}
function clubStartGame(via){
  const C = CLUB, p = clubPlayCfg(), r = clubRoster('club', true); if(!r) return;
  const opp = p.opp || TEAMS[Math.floor(Math.random() * TEAMS.length)].key, me = p.first === 1 ? 0 : 1;
  const teams = me === 0 ? ['club', opp] : [opp, 'club'], ctrl = me === 0 ? ['human', 'cpu'] : ['cpu', 'human'], rosters = me === 0 ? [r.R, null] : [null, r.R];
  const mgr = p.who === 'mgr', mode = mgr ? 'manager' : p.style === 'detail' ? 'detail' : 'simple', unit = p.style === 'pa' ? 'pa' : 'pitch';
  if(mgr && SET.mgrAsk !== p.ask){ SET.mgrAsk = p.ask; saveSet(); }   // 감독 모드의 '작전을 묻는 때'는 경기 중 설정과 같은 값
  startGame({ mode, unit, innings: p.inn, teams, ctrl, who:['', ''], diff: p.diff, easy: SET.easy ?? 1, rev: SET.rev ?? 2, rosters, club:{ side: me }, keyOnly: !mgr && p.part === 'key', seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 }, via);
}
// 경기가 끝나면 (game.js·online.js가 부름): 코인과 내 구단 기록. 돌려주는 값: 안내 줄 [{ s, k }]
function clubOnGameEnd(G){
  const out = [], line = s => s && out.push({ s, k:'i' });
  try{
    if(G.duo){ line(duoOver()); return out; }   // 한 팀으로 둘이 (duo.js)
    if(NET.on){
      const my = NET.side; if(my !== 0 && my !== 1) return out;
      const a = runsOf(G.teams[my]), b = runsOf(G.teams[1 - my]), res = a > b ? 'W' : a < b ? 'L' : 'D';
      const id = `${NET.code}/${G.at}`, first = !(coinState().seen || []).includes(id);   // 같은 경기는 한 번만
      line(coinOnline(id, res));
      if(first && G.teams[my].grown === 'club' && CLUB) clubAfterGame(res, { G, side: my, online:true }).forEach(line);
      return out;
    }
    if(G.league || G.career || G.allstar){ coinDaily(); coinSync().lines.forEach(line); return out; }   // 육성·리그: 늘어난 기록만큼 코인
    const hi = G.ctrl.indexOf('human');
    if(hi < 0 || G.ctrl.filter(x => x === 'human').length !== 1) return out;
    const a = runsOf(G.teams[hi]), b = runsOf(G.teams[1 - hi]), res = a > b ? 'W' : a < b ? 'L' : 'D';
    line(coinSolo(res, !!(G.club && CLUB)));
    if(G.club && CLUB) clubAfterGame(res, { G, side: hi, online:false }).forEach(line);
  }catch(e){ console.warn('코인·구단 기록 실패', e); }
  return out;
}

/* ---------- 이적시장 · 소식 ---------- */
function marketScreen(){
  const M = CLUB.market;
  if(!M || !M.list.length) return { kind:'cl-market', q:'지금은 이적시장이 닫혀 있습니다.', back: v => go(clubHomeScreen, v), opts:[{ n:1, t:'돌아가기', act: v => go(clubHomeScreen, v) }] };
  return { kind:'cl-market', list:true, q:`이적시장입니다. 데려올 선수를 고르세요. 가진 코인 ${coins()}개. 다음 경기를 하면 닫힙니다.`, back: v => go(clubHomeScreen, v),
    opts:[...M.list.map((id, i) => { const c = CARD[id];
      return { n: i + 1, t:`${c.name}: ${cardGrade(c)}, ${GRADE[c.gr].buy}코인`, s:`${cardLabel(c, false)}. ${cardStatText(c)}. ${cardRecord(c)}`,
        act: () => openDlg('선수 데려오기', [`${cardLabel(c)} 선수를 ${GRADE[c.gr].buy}코인에 데려올까요? 가진 코인 ${coins()}개.`], [{ label:'데려오기', act: () => go(marketScreen, 'click', [marketBuy(id)]) }, { label:'그만두기' }]) }; }),
      { n:9, t:'돌아가기', act: v => go(clubHomeScreen, v) }] };
}
function newsScreen(){
  const C = CLUB;
  if(C.news.length){
    const n = C.news[0], c = CARD[n.id], H = CLUB_HOOK.news[n.k];
    const yes = H ? H.yes(n) : n.k === 'contract' ? `재계약하기: ${n.cost}코인` : n.k === 'leave' ? `붙잡기: ${n.keep}코인` : '트레이드 받아들이기';
    const no = H ? H.no(n) : n.k === 'contract' ? '내보내기' : n.k === 'leave' ? `보내기: 이적료 ${n.gain}코인 받음` : '거절하기';
    return { kind:'cl-news', skTitle:'구단 소식', q:`${newsText(n)} 어떻게 할까요?${C.news.length > 1 ? ` 답할 소식 ${C.news.length}건 가운데 첫째입니다.` : ''}`, back: v => go(clubHomeScreen, v),
      say: c ? [`${cardLabel(c)}: ${cardStatText(c, (C.cards[n.id] || {}).lv || 0)}.`, ...(n.k === 'trade' && CARD[n.inId] ? [`${cardLabel(CARD[n.inId])}: ${cardStatText(CARD[n.inId])}. ${cardRecord(CARD[n.inId])}`] : [])] : [],
      opts:[{ n:1, t: yes, act: v => go(newsScreen, v, [newsAnswer(0, true)]) }, { n:2, t: no, act: v => go(newsScreen, v, [newsAnswer(0, false)]) }, { n:9, t:'나중에 정하기', act: v => go(clubHomeScreen, v) }] };
  }
  return { kind:'cl-log', q:'구단 소식입니다. 최근 일부터 보여 줍니다.', say: C.log.length ? C.log.slice(0, 20) : ['아직 소식이 없습니다.'], back: v => go(clubHomeScreen, v), opts:[{ n:1, t:'돌아가기', act: v => go(clubHomeScreen, v) }] };
}

/* ---------- 이름과 색 · 코인 기록 · 백업 ---------- */
function clubNameScreen(){
  const C = CLUB;
  return { kind:'cl-name', q:'구단 이름과 색을 정합니다. 고르면 바로 바뀝니다.', back: v => go(clubHomeScreen, v), opts:[
    { n:1, t:`구단 이름: ${C.name}`, s:'명령 칸에 새 이름을 적습니다.', act: v => go(() => textScreen('구단 이름', C.name, 14, t => { if(t){ C.name = t; clubSave(); } }, clubNameScreen), v) },
    { n:2, t:`줄인 이름: ${C.short}`, s:'점수판과 중계에서 부르는 짧은 이름입니다.', act: v => go(() => textScreen('줄인 이름', C.short, 6, t => { if(t){ C.short = t; clubSave(); } }, clubNameScreen), v) },
    { n:3, t:`구단 색: ${clubColorName(C.color)}`, s:'유니폼과 점수판 색입니다. 고를 때마다 바뀝니다.', act: () => { const i = CLUB_COLORS.findIndex(x => x[1] === C.color); C.color = CLUB_COLORS[(i + 1) % CLUB_COLORS.length][1]; clubSave(); stay(`구단 색 ${clubColorName(C.color)}`); } },
    { n:9, t:'돌아가기', act: v => go(clubHomeScreen, v) },
  ] };
}
function clubMoreScreen(){
  const log = coinState().log || [];
  return { kind:'cl-more', q:`코인 기록과 백업입니다. 가진 코인 ${coins()}개.`, back: v => go(clubHomeScreen, v),
    say:[...coinHowLines(), ...log.slice(0, 10).map(x => `${new Date(x.at).toLocaleDateString('ko-KR')} ${x.t}: ${x.d > 0 ? '+' : ''}${x.d}코인`)], opts:[
    { n:1, t:'백업 파일 내려받기', s:'구단과 코인을 파일로 저장합니다. 기기를 바꿀 때 씁니다.', act: v => clubExport(v) },
    { n:2, t:'백업 파일 불러오기', s:'지금 구단과 코인 대신 파일의 것을 씁니다.', act: () => clubImport() },
    { n:4, t:'시험 코인 채우기', hide: !TEST, s:`시험 모드에서만 보입니다. 코인을 ${TEST_COIN.toLocaleString('ko-KR')}개로 채웁니다.`, act: v => { coinAdd(TEST_COIN - coins(), '시험 코인 채우기'); go(clubMoreScreen, v, [`코인을 ${TEST_COIN.toLocaleString('ko-KR')}개로 채웠습니다.`]); } },
    { n:3, t:'구단 지우기', act: () => openDlg('구단 지우기', ['내 구단과 카드를 모두 지울까요? 코인은 남습니다. 되돌릴 수 없으니 먼저 백업해 두세요.'], [{ label:'지우기', act: () => { ls.del(CLUB_KEY); CLUB = null; if(typeof TEAM_EXTRA !== 'undefined') delete TEAM_EXTRA.club; go(clubIntroScreen, 'click', ['구단을 지웠습니다.']); } }, { label:'그만두기' }]) },
    { n:9, t:'돌아가기', act: v => go(clubHomeScreen, v) },
  ] };
}
function clubExport(via){
  try{
    const blob = new Blob([JSON.stringify(clubExportData())], { type:'application/json' }), a = document.createElement('a'), d = new Date();
    a.href = URL.createObjectURL(blob); a.download = `손잡다야구-내구단-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    note(['백업 파일을 내려받았습니다.'], via);
  }catch(e){ note(['백업 파일을 만들지 못했습니다.'], via); }
}
function clubImport(){
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if(!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      let d = null; try{ d = JSON.parse(rd.result); }catch(e){}
      if(!d || d.kind !== 'bb-club'){ openDlg('불러오기', ['손잡다 야구 내 구단 백업 파일이 아닙니다.']); return; }
      openDlg('백업 불러오기', [`${(d.club || {}).name || '내 구단'} 백업을 불러올까요? 지금 구단과 코인은 바뀝니다.`], [
        { label:'불러오기', act: () => { if(clubImportData(d)) go(clubHomeScreen, 'click', ['백업을 불러왔습니다.']); else openDlg('불러오기', ['백업 파일을 읽지 못했습니다.']); } }, { label:'그만두기' }]);
    };
    rd.readAsText(f);
  };
  inp.click();
}

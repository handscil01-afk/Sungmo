'use strict';
/* ===================== 화면 보며 하기: 내 구단 (화면 정의는 js/club-ui.js) =====================
   카드 그림은 사진 없이 등급 색 · 종합 점수 · 포지션 · 이름 · 주요 능력치. 뽑기 결과는 카드가 차례로 뒤집힘 */
const clOpt = (S, k) => hubOpt(S, k);
const POS_SHORT = { C:'포수', '1B':'1루', '2B':'2루', '3B':'3루', SS:'유격', LF:'좌익', CF:'중견', RF:'우익', DH:'지명', SP:'선발', RP:'불펜' };
// 투수·타자 대표 그림: img/card-pitcher.webp · img/card-batter.webp (선수만 오려 낸 투명 그림, 높이 760). 등급 색은 그림이 아니라 뒤 등급 판·테두리·빛에 입힘
// 구단 표시: 로고 그림은 쓰지 않고 구단 대표 색 바탕에 줄인 이름 (가상 유망주는 회색)
const CL_TEAM = { LG:'#c30452', '한화':'#fc4e00', SSG:'#ce0e2d', '삼성':'#074ca1', NC:'#315288', KT:'#1a1a1a', KIA:'#ea0029', '롯데':'#041e42', '두산':'#131230', '키움':'#820024' };
// 옛 구단 이름(해태·현대 등 지금 10구단에 없는 이름)은 기본 색(CL_TEAM에 없을 때), 글자는 4글자까지
const clTeamCol = c => c.fic ? '#6b7280' : CL_TEAM[c.team] || CL_TEAM[c.cur] || '#475569';   // cur: 레전드 카드의 지금 구단 (해태 → KIA 색)
const clTeam = c => `<span class="clc-team" style="--tm:${clTeamCol(c)}">${esc(c.fic ? '유망주' : String(c.team || '').slice(0, 4))}</span>`;
const clFig = kind => `<img class="clc-fig ${kind === 'p' ? 'p' : 'b'}" src="img/card-${kind === 'p' ? 'pitcher' : 'batter'}.webp" alt="" decoding="async">`;
// 등급 글자 그림: img/grade-letters.webp 한 장(4칸 × 2줄: SS S A B / C D + -), 오바로크 자수 느낌. 그림이 있으면 글자 대신 씀(html.gl-img)
const GL_CELL = { SS:[0, 0], S:[1, 0], A:[2, 0], B:[3, 0], C:[0, 1], D:[1, 1], '+':[2, 1], '-':[3, 1] };
// 레전드 등급 와펜: 사용자가 만든 그림 img/leg-wappen.webp 한 장(2칸 × 2줄: 불멸 전설 / 명예 영웅). 글자로 그린 와펜은 쓰지 않음 (12-24)
(function glLoad(){ if(typeof Image === 'undefined' || typeof document === 'undefined') return; const im = new Image(); im.onload = () => document.documentElement.classList.add('gl-img'); im.src = 'img/grade-letters.webp'; })();
function clCardHTML(id, o = {}){
  const c = CARD[id]; if(!c) return '';
  const lv = o.lv != null ? o.lv : CLUB && CLUB.cards[id] ? CLUB.cards[id].lv : 0, s = cardStats(c, lv), L = LETTER[c.letter] || LETTER.C;
  const bar = (k, v, max = 99, min = 0) => `<span class="clb"><i>${esc(k)}</i><em><u style="width:${Math.max(4, Math.min(100, Math.round((v - min) / (max - min) * 100)))}%"></u></em><b>${v}</b></span>`;
  const bars = c.kind === 'b' ? [bar('컨택', s.con), bar('파워', s.pow), bar('선구안', s.eye), bar('스피드', s.spd), bar('수비', s.def)]
    : [bar('구속', s.vel, 160, 130), bar('제구', s.ctl), bar('구위', s.stf), bar('체력', s.sta, c.starter ? 115 : 45, 0)];
  return `<div class="clc l-${c.letter} k-${c.kind}${c.leg ? ' leg lt' + c.lgr : ''}${c.year && c.year !== KBO_YEAR ? ' yr' : ''}${o.flip ? ' flip' : ''}${o.hold ? ' hold' : ''}${o.big ? ' big' : ''}${o.mini ? ' mini' : ''}"${o.di != null ? ` data-i="${o.di}"` : ''} style="--gc:${L.color};--fd:${(o.d0 || 0) + (o.i || 0) * 0.12}s" aria-hidden="true">${o.flip ? '<span class="clc-bk"></span>' : ''}
    <div class="clc-in">${c.leg ? '<span class="clc-shine"></span>' : ''}
      <div class="clc-stage"><span class="clc-plate"><b class="clc-ltr${c.leg ? ' lg' : ''}">${esc(c.leg ? c.grade : c.letter)}${c.sign ? `<i class="clc-sg">${c.sign === '-' ? '−' : '+'}</i>` : ''}</b>${GL_CELL[c.letter] ? `<span class="clc-gi" style="--gx:${GL_CELL[c.letter][0]};--gy:${GL_CELL[c.letter][1]}"></span>` : ''}${c.sign ? `<span class="clc-gs" style="--gx:${GL_CELL[c.sign][0]};--gy:${GL_CELL[c.sign][1]}"></span>` : ''}<small>${c.kind === 'p' ? '투수' : '타자'}</small></span>${clFig(c.kind)}
        <span class="clc-ovr"><b>${cardOvr(c, lv)}</b><i>종합</i></span><span class="clc-tr">${clTeam(c)}${lv ? `<span class="clc-lv">+${lv}</span>` : ''}</span>${!o.raw && CLUB && CLUB.cards[id] && CLUB.cards[id].loan ? '<em class="clc-loan">빌림</em>' : ''}${c.leg ? `<em class="clc-legm">${esc(c.grade)}</em>` : ''}${c.year && c.year !== KBO_YEAR ? `<em class="clc-yrm">${c.leg ? `${String(c.year).slice(-2)}’` : c.year}</em><em class="clc-rib"><b>${String(c.year).slice(-2)}’</b><span>${esc(c.leg ? c.grade : '시즌')}</span>${c.leg ? `<i class="clc-rr">${c.kind === 'p' ? '투수' : '타자'}</i>` : ''}</em>` : ''}</div>
      <div class="clc-id"><b class="clc-nm">${c.year && c.pname && cardName(c, o.big).endsWith(c.pname) ? `<i class="clc-ny">${esc(cardName(c, o.big).slice(0, -c.pname.length))}</i>${esc(c.pname)}` : esc(cardName(c, o.big))}</b><small class="clc-tm">${esc(c.fic ? '가상 유망주' : c.team)} · ${esc(POS_SHORT[c.pos] || c.pos)}</small></div>
      ${o.mini ? '' : `<div class="clc-bars">${bars.join('')}</div>`}
      ${o.dup ? '<em class="clc-dup">같은 카드</em>' : ''}${o.pity ? `<em class="clc-dup pity">${o.lp ? '확정' : '보장'}</em>` : ''}</div></div>`;
}
const clBtns = list => { const l = list.filter(x => x[0]); return l.length ? `<div class="cl-act">${hubBtns(l, Math.min(3, l.length))}</div>` : ''; };
const clCoin = () => `<span class="cl-coin"><img src="img/coin.webp" alt="" aria-hidden="true"><b>${coins()}</b><small>코인</small></span>`;
const PACK_IMG = { one:'img/pack-one.webp', ten:'img/pack-ten.webp', pos:'img/pack-pos.webp', gift:'img/pack-gift.webp', season:'img/pack-season.webp', seasonyr:'img/pack-seasonyr.webp', legend:'img/pack-legend.webp' };   // 카드팩 그림 (사용자가 나노바나나로 만든 그림, 바탕을 지움)

/* ---------- 구단 첫 화면 ---------- */
// 도전의 탑·임무·카드 도감·구단 키우기 (CLUB_ADD)
const CL_ADD_PIC = { tmk:['icons-op', 12], tower:['icons-op', 6], quest:['icons-saga', 3], dex:['icons-ui', 5], town:['icons-play', 8] };
function clAddTiles(S){
  const l = CLUB_ADD.map(x => [x, clOpt(S, x.key)]).filter(x => x[1]);
  return l.length ? `<div class="cl-add">${l.map(([x, o]) => `<button type="button" class="cl-tile t-${x.key}" data-sk="opt" data-n="${o.n}" aria-label="${esc(`${o.t}. ${o.s || ''}`)}">${sheetPic(CL_ADD_PIC[x.key][0], CL_ADD_PIC[x.key][1], 'gico')}<span><b>${esc(o.t)}</b><small>${esc(o.s || '')}</small></span>${x.dot() ? '<i class="cl-dot" aria-hidden="true"></i>' : ''}</button>`).join('')}</div>` : '';
}
function clHomeSkin(S){
  const C = CLUB; if(!C) return null;
  const T = clubInfo(), mk = C.market && C.market.list.length;
  const best = clubStars().map((id, i) => [id, clOpt(S, 'star' + i)]);
  const notes = (S.note || []).map(l => `<p>${esc(l)}</p>`).join('');
  return `<div class="cl-head panel" style="--tc:${C.color}">${emb(T, 'big')}<span class="cl-hd"><b>${esc(C.name)}</b><small>${C.w}승 ${C.l}패${C.d ? ` ${C.d}무` : ''} · 카드 ${Object.keys(C.cards).length}장${mk ? ' · 이적시장 열림' : ''}</small></span>${clCoin()}</div>
    <div class="cl-hw"><div>${best.length ? `<div class="cl-stars"><h3 class="cl-sth">대표선수</h3><div class="cl-row">${best.map(([id, o], i) => o ? `<button type="button" class="cl-star" data-sk="opt" data-n="${o.n}" aria-label="${esc(o.t)}">${clCardHTML(id, { mini:true, i })}</button>` : clCardHTML(id, { mini:true, i })).join('')}</div></div>` : ''}
    ${notes ? `<div class="cl-note">${notes}</div>` : ''}
    </div><div class="cl-hr">${clAddTiles(S)}
    ${clBtns([[clOpt(S, 'draw'), 'shop', '선수 뽑기'], [clOpt(S, 'dup'), 'enh', '같은 카드'], [clOpt(S, 'line'), 'list', '편성'], [clOpt(S, 'cards'), 'bag', '내 카드'], [clOpt(S, 'play'), 'play', '경기 하기'],
      [clOpt(S, 'market'), 'office', '이적시장'], [clOpt(S, 'news'), 'paper', S.opts.find(o => o.key === 'news').t.replace('구단 소식 ', '소식 ')], [clOpt(S, 'name'), 'set', '이름과 색'], [clOpt(S, 'more'), 'cab', '코인·백업'], [clOpt(S, 'back'), 'home', '처음 화면']])}</div></div>`;
}
/* ---------- 내 구단 경기 설정: 한 화면 (혼자 하기 설정과 같은 모양) ---------- */
function clPlaySkin(S){
  const C = CLUB, p = S.cfg; if(!C || !p) return null;
  const o = key => (S.opts || []).find(x => x.key === key && !x.hide), mgr = p.who === 'mgr';
  const seg = (label, key, list, cur) => `<div class="su-row"><span>${esc(label)}</span><div class="seg">${list.map(([v, t]) => `<button type="button" class="${String(v) === String(cur) ? 'on' : ''}" data-sk="set" data-k="${key}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${esc(t)}</button>`).join('')}</div></div>`;
  const T = clubInfo(), O = p.opp ? teamInfo(p.opp) : { short:'?', name:'아무 팀', color:'#64748b' }, opp = o('opp'), start = o('go');
  return `<div class="su-l"><div class="su-vs"><span class="su-t" style="--tc:${C.color}">${emb(T, 'big')}<b>${esc(T.short)}</b><small>내 구단</small></span><span class="vs-x">VS</span>
      <button type="button" class="su-t" data-sk="opt" data-n="${opp.n}" style="--tc:${O.color}">${emb(O, 'big')}<b>${esc(p.opp ? O.short : '아무 팀')}</b><small>상대 · 바꾸기</small></button></div>
    ${S.note && S.note.length ? `<p class="su-park">${esc(S.note.join(' '))}</p>` : ''}
    <button type="button" class="crplay su-go" data-sk="opt" data-n="${start.n}"><span class="pp">▶</span><span><b>경기 시작</b><small>${esc(clubPlayText(p))} · ${p.inn}이닝</small></span></button></div>
    <div class="su-r"><div class="su panel">
      ${seg('누가 경기를 하나요', 'who', CL_WHO, p.who)}
      ${mgr ? seg('작전을 묻는 때', 'ask', CL_ASK, p.ask) : seg('직접 하는 때', 'part', CL_PART, p.part) + seg('직접 하는 방식', 'style', CL_STYLE, p.style)}
      ${seg('이닝', 'inn', [1, 3, 5, 7, 9].map(n => [n, n + '회']), p.inn)}
      ${seg('공격 순서', 'first', [[1, '먼저 (원정)'], [2, '나중 (홈)']], p.first === 2 ? 2 : 1)}
      ${seg('컴퓨터 수준', 'diff', [[0, '쉬움'], [1, '보통'], [2, '어려움']], p.diff)}
    </div></div>`;
}
/* ---------- 뽑기 ---------- */
function clDrawSkin(S){
  const LT = { L:'SS', E:'S', R:'A', N:'B·C·D' }, LC = { L:LETTER.SS.color, E:LETTER.S.color, R:LETTER.A.color, N:LETTER.B.color };   // 확률 막대: 글자 등급만
  const odds = `<div class="cl-odds">${GR_ORDER.slice().reverse().map(g => `<span class="g-${g}" style="--gc:${LC[g]};flex:${Math.max(GRADE[g].p, 5)}"><b>${LT[g]}</b><i>${GRADE[g].p}%</i></span>`).join('')}</div>`;
  return `<div class="cl-head panel">${clCoin()}<span class="cl-hd"><b>SS등급 보장</b><small>${pityLeft()}장 안에 꼭 나옵니다</small></span></div>${odds}
    <div class="cl-xp cl-xpm">${[['one', '카드 1장'], ['ten', '10장 · A 보장'], ['pos', '골라서 1장']].map(([k, sub]) => { const o = clOpt(S, k); return o ? `<button type="button" class="cl-xpk p-${k}" data-sk="opt" data-n="${o.n}" aria-label="${esc(`${PACKS[k].name}: ${PACKS[k].desc}, ${PACKS[k].price}코인`)}"><img src="${PACK_IMG[k]}" alt="" aria-hidden="true"><b>${esc(PACKS[k].name)}</b><small>${sub}</small><strong>${PACKS[k].price}<i>코인</i></strong></button>` : ''; }).join('')}</div>
    ${['season', 'seasonyr', 'legend'].some(k => clOpt(S, k)) ? `<div class="cl-xp">${['season', 'seasonyr', 'legend'].map(k => { const o = clOpt(S, k); return o ? `<button type="button" class="cl-xpk p-${k}" data-sk="opt" data-n="${o.n}" aria-label="${esc(`${o.t}. ${o.s || ''}`)}"><img src="${PACK_IMG[k]}" alt="" aria-hidden="true"><b>${esc(PACKS[k].name.replace(' (연도 고르기)', ''))}</b><small>${k === 'seasonyr' ? '연도 고르기' : k === 'season' ? '연도 무작위' : `확정까지 ${legLeft()}팩`}</small><strong>${PACKS[k].price}<i>코인</i></strong></button>` : ''; }).join('')}</div>
    ${clWantRow(S)}<p class="cl-xodds">${S.xodds ? esc(S.xodds.filter(x => /^레전드/.test(x)).join(' ') || S.xodds.join(' ')) : ''}</p>` : ''}
    ${clBtns([[clOpt(S, 'back'), 'back', '돌아가기']])}`;
}
// 갖고 싶은 레전드 선수 3칸 (뽑기 화면): 누르면 고르는 화면
function clWantRow(S){
  const o = clOpt(S, 'want'); if(!o) return '';
  const w = legWant(), slots = Array.from({ length: LEGP.want }, (_, i) => { const id = w[i] && legPlayers().find(x => CARD[x].pid === w[i]); return id ? `<span class="cl-wslot on">${clCardHTML(id, { mini:true })}</span>` : '<span class="cl-wslot"><i>+<small>선수 고르기</small></i></span>'; }).join('');
  return `<button type="button" class="cl-want" data-sk="opt" data-n="${o.n}" aria-label="${esc(`${o.t}. ${o.s || ''}`)}"><span class="cl-wtx"><b>갖고 싶은 선수</b><small>레전드가 나오면 두 배</small><em>${w.length}/${LEGP.want}</em></span><span class="cl-wslots">${slots}</span></button>`;
}
// 갖고 싶은 레전드 선수 고르기: 위에 고른 3칸, 이름 찾기, 구단 칩, 카드 3칸 × 3줄
function clWantSkin(S){
  const top = Array.from({ length: S.max }, (_, i) => S.want[i] ? `<span class="cl-wslot on">${clCardHTML(S.want[i], { mini:true })}</span>` : '<span class="cl-wslot"><i>+</i></span>').join('');
  const chips = `<div class="cl-chips dx-chips wt-chips">${S.teams.map(t => `<button type="button" class="cl-chip${t === S.tm ? ' on' : ''}" data-sk="set" data-k="tm" data-v="${esc(t)}" aria-pressed="${t === S.tm}">${esc(t === 'all' ? '모두' : t)}</button>`).join('')}</div>`;
  const cards = S.cards.map((x, i) => { const o = clOpt(S, 'w' + i); return o ? `<button type="button" class="cl-gcell dx-card wt-card${x.on ? ' on' : ''}" data-sk="opt" data-n="${o.n}" aria-pressed="${x.on}" aria-label="${esc(o.t)}">${clCardHTML(x.id, { mini:true, i })}${x.on ? '<em class="wt-tag" aria-hidden="true">고름</em>' : ''}${x.n > 1 ? `<em class="wt-n" aria-hidden="true">${x.n}장</em>` : ''}</button>` : ''; }).join('');
  const nav = S.pages > 1 ? `<div class="cl-pg dx-pg"><button type="button" class="pg-b" ${clOpt(S, 'prev') ? `data-sk="opt" data-n="${clOpt(S, 'prev').n}"` : 'disabled'} aria-label="앞 쪽">${skIco('back')}</button><span>${S.pg + 1} / ${S.pages}</span><button type="button" class="pg-b" ${clOpt(S, 'next') ? `data-sk="opt" data-n="${clOpt(S, 'next').n}"` : 'disabled'} aria-label="다음 쪽">${skIco('next1')}</button></div>` : '';
  return `<div class="cl-wtop panel"><span class="cl-wtx"><b>고른 선수 ${S.want.length}/${S.max}</b><small>고른 선수 카드는 확률 두 배</small></span><span class="cl-wslots">${top}</span></div>
    <form class="wt-find" id="wtFind" autocomplete="off" role="search"><input id="wtIn" type="search" maxlength="12" value="${esc(S.find || '')}" placeholder="선수 이름 찾기" aria-label="선수 이름 찾기" enterkeyhint="search"><button type="submit">찾기</button></form>
    ${chips}${cards ? `<div class="dx-gal${S.per === 6 ? ' g6' : S.per === 3 ? ' g3' : ''}">${cards}</div>` : '<p class="dx-empty panel">찾는 선수가 없습니다.</p>'}${nav}${clBtns([[clOpt(S, 'back'), 'back', '뽑기로']])}`;
}
// 안 쓰는 카드로 강화 · 카드 합성 (12-23): 위는 강화할 카드와 값 막대(또는 합성 등급과 확률), 가운데 고른 카드 칸, 아래 넣을 카드 4×2
// 그림 자리: 단추 아이콘은 HUB_PIC의 syn·auto·clr (사용자가 새 아이콘을 주면 그 자리만 바꿈)
function clMatSkin(S){
  const up = S.mode === 'up', op = k => clOpt(S, k), lv = up ? (CLUB.cards[S.target] || {}).lv || 0 : 0;
  let top;
  if(up){ const P = S.plan, pct = Math.min(100, Math.round(P.v / P.need * 100));
    top = `<div class="mx-top up panel"><span class="mx-tc">${clCardHTML(S.target, { mini:true })}</span><div class="mx-sum"><b>${esc(CARD[S.target].name)} <span>${lv} › ${lv + 1}단계</span></b>
      <div class="mx-bar${P.over ? ' over' : ''}" aria-hidden="true"><i style="width:${pct}%"></i></div><p>재료 값 <em>${P.v}</em> / ${P.need}</p><p class="mx-coin">${P.coin ? `${hubIco('buy')}코인 ${P.coin}개 더` : '코인 없이 강화'}${P.over ? ` · 남는 값 ${P.over}` : ''}</p></div></div>`;
  } else {
    const chips = MX_G.map(g => g === S.g ? `<button type="button" class="cl-chip on" aria-pressed="true" tabindex="-1">${esc(SYN_NAME[g])}</button>` : `<button type="button" class="cl-chip" data-sk="set" data-k="g" data-v="${g}" aria-pressed="false">${esc(SYN_NAME[g])}</button>`).join('');
    const to = S.g === 'L' ? '레전드' : SYN_NAME[SYN_TO[S.g]];
    top = `<div class="mx-top syn panel"><div class="cl-chips mx-chips">${chips}</div><div class="mx-rate"><span class="mx-from">${esc(SYN_NAME[S.g])} ×${MATX.synN}</span><i aria-hidden="true">›</i><b class="mx-to${S.g === 'L' ? ' leg' : ''}">${esc(to)}</b><em>성공 ${S.rate}%</em></div></div>`;
  }
  const rm = id => { const j = S.picked.indexOf(id); return op('x' + j); };
  const slotCard = (id, k) => { const o = rm(id); return `<button type="button" class="mx-slot on" ${o ? `data-sk="opt" data-n="${o.n}" aria-label="${esc(o.t)}"` : 'tabindex="-1"'}>${clCardHTML(id, { mini:true })}${k > 1 ? `<em class="mx-k">×${k}</em>` : ''}</button>`; };
  const slots = up ? (S.picked.length ? S.picked.slice(0, 5).map(id => slotCard(id, CU.mx.sel[id])).join('') + (S.picked.length > 5 ? `<span class="mx-more">+${S.picked.length - 5}</span>` : '') : '<span class="mx-hint">아래 카드를 누르면 재료로 들어갑니다</span>')
    : Array.from({ length: MATX.synN }, (_, i) => S.items[i] ? slotCard(S.items[i].id, 1) : '<span class="mx-slot"><i>+</i></span>').join('');
  const cards = S.cards.map((x, i) => { const o = op('m' + i); return o ? `<button type="button" class="cl-gcell dx-card mx-card${x.k ? ' on' : ''}" data-sk="opt" data-n="${o.n}" aria-pressed="${!!x.k}" aria-label="${esc(o.t)}">${clCardHTML(x.id, { mini:true, i })}${x.k ? `<em class="wt-tag">${x.av > 1 ? `${x.k}/${x.av}` : '넣음'}</em>` : x.av > 1 ? `<em class="wt-n">${x.av}장</em>` : ''}</button>` : ''; }).join('');
  const nav = S.pages > 1 ? `<div class="cl-pg dx-pg"><button type="button" class="pg-b" ${op('prev') ? `data-sk="opt" data-n="${op('prev').n}"` : 'disabled'} aria-label="앞 쪽">${skIco('back')}</button><span>${S.pg + 1} / ${S.pages}</span><button type="button" class="pg-b" ${op('next') ? `data-sk="opt" data-n="${op('next').n}"` : 'disabled'} aria-label="다음 쪽">${skIco('next1')}</button></div>` : '';
  const run = op('run');
  const clr = op('clr');
  return `${top}<div class="mx-slots${up ? ' up' : ''}">${slots}${clr ? `<button type="button" class="mx-clr" data-sk="opt" data-n="${clr.n}" aria-label="${esc(clr.t)}">${hubIco('clr')}<small>모두 빼기</small></button>` : ''}</div>
    ${cards ? `<div class="dx-gal mx-gal">${cards}</div>` : `<p class="dx-empty panel">${up ? '재료로 쓸 수 있는 카드가 없습니다. 명단에 든 카드와 레전드 카드는 재료로 못 씁니다.' : `넣을 수 있는 ${esc(SYN_NAME[S.g])}등급 카드가 없습니다.`}</p>`}${nav}
    <div class="cl-tools mx-tools">${clTool(op('auto'), 'auto', '알아서', '고르기')}${run ? `<button type="button" class="cl-tb mx-run" data-sk="opt" data-n="${run.n}">${hubIco(up ? 'enh' : 'syn')}<b>${up ? '강화하기' : '합성하기'}</b><small>${up ? (S.plan.coin ? `${S.plan.coin}코인 더` : '재료만') : `성공 ${S.rate}%`}</small></button>` : `<span class="cl-tb mx-run off" aria-hidden="true">${hubIco(up ? 'enh' : 'syn')}<b>${up ? '강화하기' : '합성하기'}</b><small>${up ? '재료를 고르세요' : `${S.n}/${MATX.synN}장`}</small></span>`}${clTool(op('back'), 'back', up ? '강화로' : '카드 모음', '')}</div>`;
}
if(typeof document !== 'undefined') document.addEventListener('submit', e => {
  if(!e.target || e.target.id !== 'wtFind') return; e.preventDefault();
  const v = (document.getElementById('wtIn') || {}).value || '';
  if(UI.S && UI.S.set){ UI.S.set('q', v.trim()); rerender(); }
});
// 뽑기 등장 장면: 나온 카드 가운데 가장 높은 등급이 A 이상이면 짧게(A) 또는 길게(S·SS). 투수는 마운드에서 던지고, 타자는 쳐서 공이 날아감
const FX_T = { R:'a', E:'s', L:'ss' };
// 투수 장면 영상(vid/pitch-v-a|s|ss.mp4, 12-24부터 소리 있음): [길이, 불붙은 공이 터지는 때] 초. 설정 > 큰 장면 영상을 끄면 그림 장면
const FX_VID = { pitch:{ a:[4.0, 2.9], s:[7.0, 5.5], ss:[9.5, 8.0] },   // 투수(12-23 새 세로 영상): 던진 불공이 화면을 하얗게 덮는 때
  bat:{ a:[4.83, 3.83], s:[7.79, 6.79], ss:[9.83, 8.83] },   // 타자(12-23): 세로 영상, 쳐서 날아간 불공이 화면을 하얗게 덮는 때
  card:{ n:[2.0, 1.85] }, pack:{ o:[2.0, 1.85] } };   // B·C·D 카드(카드 뒷면이 빛나다 번쩍), 카드팩 여는 장면
const FX_SRC = { pitch:t => `pitch-v-${t}`, bat:t => `bat-${t}`, card:() => 'card-n', pack:() => 'pack-open' };   // vid/ 파일 이름
const FX_TALL = { bat:true, pitch:true, card:true, pack:true };   // 세로로 찍은 영상: 화면을 가득 채움
function clFxVid(k){ return !!FX_VID[k] && typeof SET !== 'undefined' && SET.cine !== false && !(navigator.webdriver && !window.__cine) && !clStill(); }
function clStill(){ try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e){ return false; } }
/* ---------- 뽑기 결과: 깐 순서대로 한 장씩 (12-23 사용자 요청) ----------
   한 장마다: (A 이상은 투수·타자 영상, 그 밖은 카드 뒷면이 흔들림) → 화면이 하얗게 번쩍 → 등급 글자 → 조금 뒤 이름 → 둘이 작아지며 그 카드 자리로 들어가고 카드가 뒤집힘.
   화면을 누르면 지금 카드만 넘김. 오른쪽 위 '건너뛰기'는 남은 카드를 모두 넘기되 S·SS는 번쩍 장면부터 보여 줌 */
const RV = { res:null, i:0, timers:[], root:null, skip:false, busy:false };
const RV_BIG = gr => gr === 'E' || gr === 'L';   // S·SS
function rvClear(){ RV.timers.forEach(clearTimeout); RV.timers = []; }
function rvAt(sec, fn){ RV.timers.push(setTimeout(fn, sec * 1000)); }
function rvAlive(){ return RV.res && CU.res === RV.res && UI.S && UI.S.kind === 'cl-reveal' && RV.root && RV.root.isConnected; }
function rvSlot(i){ return document.querySelector(`#skBody .cl-rev .clc[data-i="${i}"]`); }
function rvShow(i, now){   // 그 자리 카드를 뒤집음 (now: 애니메이션 없이 바로)
  const c = rvSlot(i), st = RV.res && RV.res.rv; if(st && !st.done.includes(i)) st.done.push(i);
  if(!c) return; c.style.setProperty('--fd', '0s');
  if(now){ c.classList.remove('hold', 'flip'); const b = c.querySelector('.clc-bk'); if(b) b.remove(); } else c.classList.remove('hold');
}
function rvStart(res){
  if(RV.res === res && RV.root && RV.root.isConnected) return;
  rvClear(); if(RV.root) RV.root.remove();
  RV.res = res; RV.i = res.rv.i || 0; RV.skip = false;
  const root = document.createElement('div'); root.className = 'rv-root'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '카드 공개');
  root.innerHTML = `<div class="rv-bar"><span class="rv-cnt"></span><button type="button" class="rv-skip">건너뛰기<span aria-hidden="true"> ›</span></button></div><div class="rv-stage"></div><small class="rv-tap">화면을 누르면 다음 카드</small>`;
  root.addEventListener('click', e => { if(e.target.closest('.rv-skip')) rvSkipAll(); else rvTap(); });
  document.body.appendChild(root); RV.root = root;
  // 처음: 카드팩이 흔들리다 터짐 (1.5초)
  const pk = CU.free ? 'gift' : CU.pack || 'one';
  if(!res.rv.opened){
    res.rv.opened = true;
    const pv = clFxVid('pack');   // 카드팩 여는 영상(2초, 1.85초에 번쩍). 못 틀면 움직이는 그림
    root.querySelector('.rv-stage').innerHTML = pv ? `<div class="rv-open vid"><video class="rv-vid tall" src="vid/pack-open.mp4" poster="vid/pack-open.jpg" muted playsinline autoplay preload="auto" disablepictureinpicture aria-hidden="true"></video><span class="rv-flash"></span></div>`
      : `<div class="rv-open p-${pk}"><img src="img/fx/pack-open.webp?${Date.now()}" alt="" onerror="this.remove()"></div>`;
    RV.busy = 'open';
    if(pv){ const v = root.querySelector('.rv-open video'), p = v.play && v.play(); if(p && p.catch) p.catch(() => {});
      rvAt(1.8, () => root.querySelector('.rv-open').classList.add('p-flash')); rvAt(2.0, () => { RV.fromWhite = true; rvCard(); }); }
    else rvAt(1.5, () => rvCard());
  } else rvCard();
}
function rvEnd(){
  rvClear(); const st = RV.res && RV.res.rv; if(st) st.end = true;
  (RV.res ? RV.res.cards : []).forEach((x, i) => rvShow(i, true));
  if(RV.root){ const r = RV.root; r.classList.add('out'); setTimeout(() => r.remove(), 300); }
  RV.root = null; RV.busy = false;
}
function rvCnt(){ const n = RV.res.cards.length, el = RV.root && RV.root.querySelector('.rv-cnt'); if(el) el.textContent = n > 1 ? `${Math.min(RV.i + 1, n)} / ${n}` : ''; }
// 다음 카드로 (건너뛰는 중이면 S·SS만 보여 주고 나머지는 바로 뒤집음)
function rvCard(){
  if(!RV.res) return; rvClear();
  const L = RV.res.cards;
  if(RV.skip) while(RV.i < L.length && !RV_BIG(L[RV.i].gr)){ rvShow(RV.i, true); RV.i++; }
  RV.res.rv.i = RV.i;
  if(RV.i >= L.length || !rvAlive()){ rvEnd(); return; }
  rvCnt();
  const x = L[RV.i], c = CARD[x.id], i = RV.i, Lt = LETTER[c.letter] || LETTER.C, t = FX_T[x.gr];
  let k = c.kind === 'p' ? 'pitch' : 'bat';
  if(!t && clFxVid('card')){ k = 'card'; }   // B·C·D: 카드 뒷면 영상
  const vt = t || 'n', vid = !RV.hold && (t || k === 'card') && clFxVid(k) ? FX_VID[k][vt] : null;
  const sg = c.sign ? `<span class="rv-gs" style="--gx:${GL_CELL[c.sign][0]};--gy:${GL_CELL[c.sign][1]}"></span><i class="rv-sg">${c.sign === '-' ? '−' : '+'}</i>` : '';
  const stage = RV.root.querySelector('.rv-stage');
  stage.innerHTML = `<div class="rv-card g-${c.letter} ${t ? 'rv-' + t : 'rv-n'}${c.leg ? ' leg lt' + c.lgr : c.year && c.year !== KBO_YEAR ? ' yr' : ''}" style="--gc:${Lt.color}">
    <span class="rv-bg"></span><span class="rv-rays"></span>
    ${vid ? `<video class="rv-vid${FX_TALL[k] ? ' tall' : ''}" src="vid/${FX_SRC[k](vt)}.mp4" poster="vid/${FX_SRC[k](vt)}.jpg" muted playsinline preload="auto" disablepictureinpicture aria-hidden="true"></video>` : `<span class="rv-back"></span>`}
    <span class="rv-flash"></span>
    <div class="rv-cen"><span class="rv-g"><b class="rv-ltr">${esc(c.leg ? c.grade : c.letter)}</b>${GL_CELL[c.letter] ? `<span class="rv-gi" style="--gx:${GL_CELL[c.letter][0]};--gy:${GL_CELL[c.letter][1]}"></span>` : ''}${sg}</span>
      ${c.year && c.year !== KBO_YEAR ? `<em class="rv-rib"><b>${c.year}</b><span>${esc(c.leg ? c.grade : '시즌 카드')}</span></em>` : ''}<span class="rv-nm"><b>${esc(c.name)}</b><small>${esc(c.fic ? '가상 유망주' : c.team)} · ${esc(POS_SHORT[c.pos] || c.pos)}${x.dup ? ' · 같은 카드' : ''}</small></span></div></div>`;
  const el = stage.firstElementChild; if(RV.fromWhite){ el.classList.add('fw'); RV.fromWhite = false; }   // 카드팩 영상의 흰 화면에서 이어짐
  const big = RV_BIG(x.gr), hold = big ? 1.0 : t ? .75 : .55;
  RV.busy = 'lead';
  const flash = () => {
    if(RV.i !== i || el.dataset.f) return; el.dataset.f = 1; RV.busy = 'show';
    el.classList.add('p-flash');
    rvAt(.3, () => el.classList.add('p-grade'));
    rvAt(.3 + hold, () => el.classList.add('p-name'));
    if(!RV.hold) rvAt(.3 + hold + (big ? 1.3 : .9), () => rvFly(el, i));   // RV.hold: 시험용(rvhold=1), 카드 얼굴에서 멈춤
  };
  if(vid){
    const v = el.querySelector('video'), hit = vid[1];
    if(RV.skip) v.currentTime = Math.max(0, hit - 1.2);   // 건너뛸 때 S·SS: 번쩍 조금 전부터
    let ok = false;
    const tick = () => { if(RV.i !== i || !el.isConnected) return; if(v.currentTime > 0.05) ok = true; if(v.ended || v.currentTime >= hit - .08) flash(); else requestAnimationFrame(tick); };
    // 12-24: 타자 영상(타격음·환호)과 투수 영상(바람 소리·폭발·환호)에 소리를 넣음. 효과음을 켰을 때만 소리 나게, 못 틀면 소리 없이 다시
    const snd = typeof SET !== 'undefined' && SET.snd !== false && !!k && k !== 'card' && k !== 'pack';
    v.muted = !snd; v.volume = .9;
    const p = v.play && v.play(); if(p && p.catch) p.catch(() => { if(!v.muted){ v.muted = true; const q = v.play(); if(q && q.catch) q.catch(() => {}); } });
    requestAnimationFrame(tick);
    rvAt(2.5, () => { if(!ok && !el.dataset.f){ v.remove(); el.classList.add('novid'); flash(); } });   // 영상을 못 틀면 바로 번쩍
  } else rvAt(big ? .9 : .5, flash);
}
// 등급·이름이 작아지며 그 카드 자리로 들어감 → 카드가 뒤집힘 → 다음 카드
function rvFly(el, i){
  if(RV.i !== i) return; RV.busy = 'fly'; RV.flyI = i;
  const cen = el.querySelector('.rv-cen'), slot = rvSlot(i), r0 = cen.getBoundingClientRect();
  el.classList.add('p-fly');
  if(slot){ const r = slot.getBoundingClientRect(), sc = Math.max(.08, Math.min(r.width / r0.width, r.height / r0.height));
    cen.style.transform = `translate(${(r.left + r.width / 2) - (r0.left + r0.width / 2)}px, ${(r.top + r.height / 2) - (r0.top + r0.height / 2)}px) scale(${sc})`; }
  rvAt(.42, () => { rvShow(i); RV.i = i + 1; RV.res.rv.i = RV.i; });
  rvAt(.7, rvCard);
}
// 화면을 누름: 여는 장면이면 첫 카드로, 카드 장면이면 그 카드만 바로 뒤집고 다음 카드로
function rvTap(){
  if(!RV.res) return;
  if(RV.busy === 'open'){ rvCard(); return; }
  if(RV.busy === 'fly'){ rvClear(); rvShow(RV.flyI, true); RV.i = RV.flyI + 1; RV.res.rv.i = RV.i; rvCard(); return; }   // 들어가는 중이면 바로 다음 카드
  rvClear(); rvShow(RV.i, true); RV.i++; RV.res.rv.i = RV.i; rvCard();
}
function rvSkipAll(){
  if(!RV.res) return; RV.skip = true;
  const L = RV.res.cards, cur = L[RV.i];
  if(RV.busy === 'open' || !cur){ rvCard(); return; }
  if(RV_BIG(cur.gr)) return;   // 지금 S·SS를 보는 중이면 끝까지 보여 줌 (그다음부터 건너뜀)
  rvClear(); rvShow(RV.i, true); RV.i++; rvCard();
}
function clRevealSkin(S){
  const L = S.cards || [], one = L.length === 1, res = CU.res || {};
  const syn = CU.pack === 'syn' && !clOpt(S, 'dup'), lines = (S.say || []).slice(one && !syn ? 1 : 0, one ? (syn ? 2 : 3) : 1).map(l => `<p>${esc(l.s || l)}</p>`).join('');
  // 처음 그릴 때만 한 장씩 공개 (같은 결과를 나중에 다시 열면 모두 보인 채로)
  if(!res.rv) res.rv = { i:0, done:[], end: clStill() || !L.length || !!(res.fxAt && Date.now() - res.fxAt > 400) };
  res.fxAt ||= Date.now();
  const st = res.rv, run = !st.end;
  if(run) setTimeout(() => { if(CU.res === res && !res.rv.end) rvStart(res); }, 0);
  const few = !one && L.length <= 6;   // 12-24: 2~6장이면 남는 자리만큼 크게 (2열·3열), 10장은 작은 카드
  return `<div class="cl-rev${one ? ' one' : few ? ' few n' + L.length : ''}">${L.map((x, i) => clCardHTML(x.id, { flip: run && !st.done.includes(i), hold: run && !st.done.includes(i), di:i, big: one, mini: !one && !few, dup: x.dup, pity: x.pity, lp: x.lp })).join('')}</div>
    <div class="cl-note">${lines}</div>
    ${clBtns([[clOpt(S, 'dup'), 'enh', '같은 카드 정하기'], [clOpt(S, 'again'), CU.pack === 'syn' ? 'syn' : 'again', CU.free ? '다음 카드팩' : CU.pack === 'syn' ? '또 합성' : '한 번 더'], [clOpt(S, 'line'), 'list', CU.free ? '명단 만들기' : '편성'], [clOpt(S, 'back'), 'back', CU.free ? '나중에 열기' : CU.pack === 'syn' ? '카드 모음' : '뽑기 화면']])}`;
}
// 카드 모음: 카드가 쭉 깔리고, 누르면 크게 (cl-card)
function clCardsSkin(S){
  const FN = { all:'전체', b:'타자', p:'투수' }, so = clOpt(S, 'sort');
  const tabs = `<div class="ld-tabs cl-tabs">${['all', 'b', 'p'].map(k => k === S.filter ? `<button type="button" class="on" aria-pressed="true" tabindex="-1">${FN[k]}</button>` : `<button type="button" data-sk="set" data-k="f" data-v="${k}" aria-pressed="false">${FN[k]}</button>`).join('')}${so ? `<button type="button" class="cl-sort" data-sk="opt" data-n="${so.n}">${esc(so.t.replace('차례: ', ''))}</button>` : ''}</div>`;
  const cards = (S.cards || []).map((id, i) => { const o = (S.opts || []).find(x => x.key === 'c' + i); return o ? `<button type="button" class="cl-gcell" data-sk="opt" data-n="${o.n}" aria-label="${esc(o.t)}">${clCardHTML(id, { mini:true, i })}</button>` : ''; }).join('');
  const nav = S.pages > 1 ? `<div class="cl-pg"><button type="button" class="pg-b" ${clOpt(S, 'prev') ? `data-sk="opt" data-n="${clOpt(S, 'prev').n}"` : 'disabled'} aria-label="앞 쪽">${skIco('back')}</button><span>${S.pg + 1} / ${S.pages}</span><button type="button" class="pg-b" ${clOpt(S, 'next') ? `data-sk="opt" data-n="${clOpt(S, 'next').n}"` : 'disabled'} aria-label="다음 쪽">${skIco('next1')}</button></div>` : '';
  return `${tabs}${cards ? `<div class="cl-gal">${cards}</div>` : `<div class="ar-empty panel rk-empty"><p>카드가 없습니다.</p></div>`}${nav}${clBtns([[clOpt(S, 'syn'), 'syn', '카드 합성'], [clOpt(S, 'back'), 'back', '구단으로']])}`;
}
// 카드 크게: 스크롤 없이 한 화면. 카드를 누르면 카드가 흐려지며 그 위에 자세한 내용 (다시 누르면 카드)
const clTool = (o, ico, label, sub) => o ? `<button type="button" class="cl-tb" data-sk="opt" data-n="${o.n}">${hubIco(ico)}<b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>` : '';
function clDetailHTML(D){
  return `<div class="cl-ov" aria-hidden="true"><dl class="cl-info">${D.info.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${D.pitches ? `<div class="cl-pt">${D.pitches.map(p => `<span>${esc(p)}</span>`).join('')}</div>` : ''}
    ${D.intro ? `<p class="cl-intro">${esc(D.intro)}</p>` : ''}${D.rec.length ? `<h4>${esc(D.yr)} 정규 시즌</h4><div class="cl-rec">${D.rec.map(([k, v]) => `<span><b>${esc(v)}</b><i>${esc(k)}</i></span>`).join('')}</div>` : `<p class="cl-fic">가상 유망주라 실제 기록이 없습니다.</p>`}</div>`;
}
function clCardSkin(S){
  const id = S.card, c = CARD[id], D = S.detail; if(!c || !D) return null;
  const o = CLUB.cards[id] || { lv:0 }, nx = clOpt(S, 'nextc'), pv = clOpt(S, 'prevc'), up = clOpt(S, 'up'), sell = clOpt(S, 'sell');
  return `<div class="cl-view">
      <button type="button" class="cl-nav" ${pv ? `data-sk="opt" data-n="${pv.n}"` : 'disabled'} aria-label="앞 카드">${skIco('back')}</button>
      <button type="button" class="cl-flipbox${S.dt ? ' on' : ''}" data-sk="set" data-k="dt" data-v="1" aria-pressed="${S.dt}" aria-label="${S.dt ? '카드 그림 보기' : '자세히 보기'}" style="--gc:${(LETTER[c.letter] || LETTER.C).color}">
        ${clCardHTML(id, { big:true })}${clDetailHTML(D)}</button>
      <button type="button" class="cl-nav" ${nx ? `data-sk="opt" data-n="${nx.n}"` : 'disabled'} aria-label="다음 카드">${skIco('next1')}</button>
    </div>
    <p class="cl-hint">${S.dt ? '카드를 다시 누르면 그림으로 돌아갑니다' : '카드를 누르면 자세한 내용이 나옵니다'}</p>
    <div class="cl-tools">${clTool(up, 'enh', '강화', `${o.lv}단계${o.mat ? ` · 재료 ${o.mat}` : ''}`)}${clTool(sell, 'buy', '팔기', `${sellPrice(id)}코인`)}${clTool(clOpt(S, 'years'), 'paper', '연도별 기록', '')}${clTool(clOpt(S, 'back'), CU.fromHome ? 'home' : 'list', CU.fromHome ? '구단으로' : '카드 모음', '')}</div>`;
}
// 강화: 카드와 능력치 전후. 방금 강화했으면 빛이 모이고 단계 숫자가 튀어 오름 (한 번만)
function clUpSkin(S){
  const id = S.card, c = CARD[id]; if(!c) return null;
  const fx = CU.upFx && CU.upFx.id === id && !CU.upFx.played ? CU.upFx : null; if(fx) fx.played = true;
  const rows = S.cmp.map(([n, a, b]) => `<div class="cl-cmp-r${!S.max && b > a ? ' up' : ''}"><i>${esc(n)}</i><b>${a}</b>${S.max ? '' : `<span aria-hidden="true">›</span><em>${b}</em>`}</div>`).join('');
  const lv = Array.from({ length: UP_MAX }, (_, i) => `<i class="${i < S.lv ? 'on' : ''}${fx && i === S.lv - 1 ? ' new' : ''}"></i>`).join('');
  const msg = (S.say || []).slice(0, 1).map(l => `<p>${esc(l.s || l)}</p>`).join('');
  return `<div class="cl-upw${fx ? ' fx' : ''}" style="--gc:${(LETTER[c.letter] || LETTER.C).color}">
      <div class="cl-upc">${clCardHTML(id, { big:true })}${fx ? `<span class="cl-burst" aria-hidden="true"></span><b class="cl-uplv" aria-hidden="true">+${fx.lv}</b><img class="cl-gif" src="img/fx/upgrade.gif" alt="" onerror="this.remove()">` : ''}</div>
      <div class="cl-upd"><div class="cl-lv" aria-label="강화 ${S.lv}단계">${lv}</div>
        <div class="cl-cmp"><div class="cl-cmp-r hd"><i>종합</i><b>${S.ovr[0]}</b>${S.max ? '' : `<span aria-hidden="true">›</span><em>${S.ovr[1]}</em>`}</div>${rows}</div>
        ${msg ? `<div class="cl-upmsg">${msg}</div>` : ''}</div></div>
    <div class="cl-tools">${clTool(clOpt(S, 'upm'), 'enh', '재료로', `같은 카드 1장`)}${clTool(clOpt(S, 'upc'), 'enh', '코인으로', `${upCost(id)}코인`)}${clTool(clOpt(S, 'upx'), 'syn', '다른 카드로', '재료 넣기')}${clTool(clOpt(S, 'back'), 'back', '카드로', '')}</div>`;
}
// 같은 카드: 카드 크게 + 큰 그림 단추 두 개(강화 재료 · 코인) + 남은 카드 한꺼번에 (12-23 사용자: 목록식 말고 예쁘게)
function clDupSkin(S){
  const id = S.card, c = CARD[id]; if(!c) return null;
  const o = CLUB.cards[id] || {}, n = (CLUB.pendDup || []).length, op = k => (S.opts || []).find(x => x.n === k && !x.hide);
  const coinI = '<img class="cl-dci" src="img/coin.webp" alt="" aria-hidden="true">';
  const big = (x, ico, t, sub, cls) => x ? `<button type="button" class="cl-db ${cls}" data-sk="opt" data-n="${x.n}" aria-label="${esc(x.t + (x.s ? '. ' + x.s : ''))}">${ico}<b>${esc(t)}</b><small>${esc(sub)}</small></button>` : '';
  const sm = (x, ico, t) => x ? `<button type="button" class="cl-ds" data-sk="opt" data-n="${x.n}" aria-label="${esc(x.t + (x.s ? '. ' + x.s : ''))}">${ico}<b>${esc(t)}</b></button>` : '';
  const allCoin = (CLUB.pendDup || []).reduce((t, x) => t + (CARD[x] ? GRADE[CARD[x].gr].dupe : 0), 0);
  return `<div class="cl-dupw" style="--gc:${(LETTER[c.letter] || LETTER.C).color}">
    <div class="cl-dcard">${clCardHTML(id, { big:true })}</div>
    <div class="cl-dside"><p class="cl-dq"><b>같은 카드가 나왔습니다</b>${n > 1 ? `<small>남은 같은 카드 ${n}장</small>` : ''}</p>
      <div class="cl-dact">${big(op(1), hubIco('enh'), '강화 재료로', `재료 ${o.mat || 0}개 · 강화 ${o.lv || 0}단계`, 'k')}${big(op(2), coinI, '코인으로', `${GRADE[c.gr].dupe}코인 받기`, 'c')}</div>
      ${op(3) || op(4) ? `<div class="cl-dall">${sm(op(3), hubIco('enh'), `모두 재료로`)}${sm(op(4), coinI, `모두 ${allCoin}코인`)}</div>` : ''}</div></div>`;
}
function clFirstSkin(S){
  const left = CLUB ? CLUB.free || 0 : 0, used = FREE_PACKS - left, op = clOpt(S, 'open');
  // 선물 카드팩을 크게: 다음에 열 팩만 살아 움직이고, 누르면 바로 열림. 연 팩은 흐리게
  const packs = Array.from({ length: FREE_PACKS }, (_, i) => { const done = i < used, next = i === used && op;
    const img = `<img src="${PACK_IMG.gift}" alt="" aria-hidden="true">`;
    return next ? `<button type="button" class="cl-gp next" data-sk="opt" data-n="${op.n}" aria-label="${esc(op.t)}" style="--i:${i}">${img}<b>열기</b></button>`
      : `<span class="cl-gp${done ? ' done' : ''}" style="--i:${i}" aria-hidden="true">${img}${done ? '<b>✓</b>' : ''}</span>`; }).join('');
  return `<div class="cl-head panel" style="--tc:${CLUB.color}"><span class="cl-hd"><b>${esc(CLUB.name)}</b><small>${left ? `선물 카드팩 ${left}개 남음 · 한 팩에 10장, A등급 이상 1장 보장` : '선물 카드팩을 모두 열었습니다'}</small></span>${clCoin()}</div>
    <div class="cl-gstage"><div class="cl-gpacks">${packs}</div>
      ${(S.say || []).length ? `<div class="cl-note">${S.say.map(l => `<p>${esc(l.s || l)}</p>`).join('')}</div>` : `<p class="cl-ghint">${left ? '반짝이는 카드팩을 눌러 열어 보세요' : '이제 명단을 만들 차례입니다'}</p>`}</div>
    ${clBtns([[op, 'shop', '카드팩 열기'], [clOpt(S, 'dup'), 'enh', '같은 카드'], [clOpt(S, 'make'), 'list', '명단 만들기'], [clOpt(S, 'back'), 'home', '처음 화면']])}`;
}
/* ---------- 편성: 위는 경기장(빈 카드 자리), 아래는 카드 목록. 카드를 위로 끌어 자리에 놓거나, 카드를 누르고 자리를 누름 ---------- */
const FIELD_XY = { C:[50, 88], '1B':[78, 61], '2B':[64, 37.5], SS:[36, 37.5], '3B':[22, 61], LF:[15, 16], CF:[50, 13], RF:[85, 16], DH:[85, 88] };   // 네 줄(외야·키스톤·코너와 선발·포수)로 나눠 큰 글씨에서도 겹치지 않게
function clTok(slot, id, label, o = {}){
  const c = CARD[id], sel = CU.lslot === slot, lv = c && CLUB.cards[id] ? CLUB.cards[id].lv : 0;
  const L = c ? LETTER[c.letter] || LETTER.C : null;
  const ov = c ? cardOvr(c, lv) : 0;
  const top = `<span class="lt-top">${o.no ? `<i class="lt-no">${o.no}</i>` : ''}<em class="lt-pos">${esc(o.pos || label)}</em>${c ? c.leg ? `<span class="lt-g lg lt${c.lgr}"><b class="lt-l">${esc(c.grade)}</b></span>` : `<span class="lt-g"><span class="clc-gi" style="--gx:${GL_CELL[c.letter][0]};--gy:${GL_CELL[c.letter][1]}"></span><b class="lt-l">${esc(c.letter)}</b></span>` : ''}</span>`;
  const inner = c ? `<span class="lt-n">${esc(c.name)}</span><span class="lt-o">종합 <b>${ov}</b></span>` : '<span class="lt-plus" aria-hidden="true">+</span>';
  return `<button type="button" class="cl-tok${c ? ' has' : ' empty'}${sel ? ' sel' : ''}${o.off ? ' off' : ''}${o.small ? ' sm' : ''}${c && c.kind === 'p' ? ' kp' : ''}${c && c.leg ? ' lgt' : ''}${c && c.name.length >= 5 ? ' nl' : ''}" data-slot="${slot}" ${c ? `data-card="${id}"` : ''} data-sk="set" data-k="slot" data-v="${slot}"
    style="${o.xy ? `left:${o.xy[0]}%;top:${o.xy[1]}%;` : ''}${L ? `--gc:${L.color}` : ''}" aria-label="${esc(label)}: ${c ? esc(`${cardName(c)}, ${cardGrade(c)}, 종합 능력치 ${ov}`) : '비어 있음'}${o.off ? ', 낯선 자리' : ''}">
    ${top}${inner}</button>`;
}
function clLineSkin(S){
  const C = CLUB; if(!C) return null;
  const f = CU.lf || 'b', sel = CU.lsel;
  const field = C.bat.map((b, i) => FIELD_XY[b.pos] ? clTok('b' + i, b.id, `${i + 1}번 ${POS_KO(b.pos)}`, { xy: FIELD_XY[b.pos], no: i + 1, pos: POS_SHORT[b.pos] || b.pos, off: b.id && CARD[b.id] && b.pos !== 'DH' && !canPlay(CARD[b.id], b.pos) }) : '').join('')
    + clTok('p0', C.pit[0], PIT_SLOT[0], { xy:[50, 61], pos:'선발' });
  const row = [...C.bench.map((id, i) => clTok('k' + i, id, `후보 ${i + 1}`, { small:true, pos:`후보${i + 1}` })), ...C.pit.slice(1).map((id, i) => clTok('p' + (i + 1), id, PIT_SLOT[i + 1], { small:true, pos: PIT_SLOT[i + 1].replace('불펜 ', '불펜') }))].join('');
  const inR = id => C.bat.some(b => b.id === id) || C.bench.includes(id) || C.pit.includes(id);
  const ov = id => cardOvr(CARD[id], C.cards[id].lv);
  const own = Object.keys(C.cards).filter(id => CARD[id] && (f === 'all' || CARD[id].kind === f)).sort((a, b) => inR(a) - inR(b) || ov(b) - ov(a));
  const tray = own.map(id => `<button type="button" class="cl-tcard${sel === id ? ' sel' : ''}${inR(id) ? ' used' : ''}" data-card="${id}" data-sk="set" data-k="sel" data-v="${id}" aria-label="${esc(`${cardName(CARD[id])}, ${cardGrade(CARD[id])}, ${POS_KO(CARD[id].pos)}, 종합 ${ov(id)}${inR(id) ? ', 명단에 있음' : ''}`)}">${clCardHTML(id, { mini:true })}${inR(id) ? '<em class="tc-in">명단</em>' : ''}</button>`).join('');
  const FN = { b:'타자', p:'투수', all:'전체' };
  const tabs = ['b', 'p', 'all'].map(k => `<button type="button" class="cl-chip${k === f ? ' on' : ''}" data-sk="set" data-k="f" data-v="${k}" aria-pressed="${k === f}">${FN[k]}</button>`).join('');
  const auto = clOpt(S, 'auto'), ord = clOpt(S, 'order');
  const hint = CU.lmsg || (sel ? `${CARD[sel] ? CARD[sel].name : ''} 선수를 넣을 자리를 누르세요` : CU.lslot ? '이 자리에 넣을 카드를 아래에서 누르세요' : '카드를 끌어 놓거나, 카드를 누른 뒤 자리를 누르세요');
  return `<div class="cl-lw">
    <div class="cl-field" aria-label="수비 자리">${field}</div>
    <div class="cl-srow" aria-label="후보와 불펜">${row}</div>
    <p class="cl-lhint${CU.lmsg ? ' msg' : ''}" role="status">${esc(hint)}</p>
    <div class="cl-tbar"><div class="cl-chips">${tabs}</div>
      <div class="cl-tbtns">${auto ? `<button type="button" class="cl-tbtn pri" data-sk="opt" data-n="${auto.n}">${hubIco('enh')}<b>자동 배치</b></button>` : ''}${ord ? `<button type="button" class="cl-tbtn" data-sk="opt" data-n="${ord.n}">${hubIco('list')}<b>타순 바꾸기</b></button>` : ''}</div></div>
    <div class="cl-tray">${tray || '<p class="cl-lhint">카드가 없습니다.</p>'}</div></div>`;
}
// 끌어다 놓기: 목록 카드는 위로(가로로는 목록이 넘어감), 경기장 카드는 어느 쪽으로든 끌면 따라오는 그림이 생기고, 놓은 곳의 자리에 들어감
(function clDrag(){
  if(typeof document === 'undefined') return;
  let st = null, ghost = null, block = false;
  const end = () => { if(ghost) ghost.remove(); ghost = null; document.querySelectorAll('.cl-tok.drop').forEach(x => x.classList.remove('drop')); st = null; };
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest && e.target.closest('#skBody .cl-lw [data-card]'); if(!el || e.button > 0) return;
    st = { el, id: el.dataset.card, from: el.dataset.slot || '', x: e.clientX, y: e.clientY, tray: !!el.closest('.cl-tray'), on:false };
  });
  document.addEventListener('pointermove', e => {
    if(!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if(!st.on){
      if(Math.hypot(dx, dy) < 10) return;
      if(st.tray && Math.abs(dx) > Math.abs(dy)){ st = null; return; }   // 옆으로 밀면 목록 넘기기
      st.on = true; ghost = st.el.cloneNode(true); ghost.className += ' cl-ghost'; ghost.removeAttribute('data-sk');
      const r = st.el.getBoundingClientRect(); ghost.style.width = r.width + 'px'; ghost.style.left = '0'; ghost.style.top = '0'; document.body.appendChild(ghost);
    }
    e.preventDefault();
    ghost.style.transform = `translate(${e.clientX - ghost.offsetWidth / 2}px, ${e.clientY - ghost.offsetHeight * 0.6}px)`;
    const t = document.elementFromPoint(e.clientX, e.clientY), slot = t && t.closest && t.closest('#skBody .cl-tok');
    document.querySelectorAll('.cl-tok.drop').forEach(x => x !== slot && x.classList.remove('drop')); if(slot) slot.classList.add('drop');
  }, { passive:false });
  document.addEventListener('pointerup', e => {
    if(!st) return; const was = st.on, id = st.id, from = st.from;
    const t = was ? document.elementFromPoint(e.clientX, e.clientY) : null, slot = t && t.closest && t.closest('#skBody .cl-tok');
    end(); if(!was) return;
    block = true; setTimeout(() => { block = false; }, 0);
    if(slot && slot.dataset.slot !== from && UI.S && UI.S.set){ UI.S.set('put', `${slot.dataset.slot}|${id}`); rerender(); }
  });
  document.addEventListener('pointercancel', end);
  document.addEventListener('dragstart', e => { if(e.target.closest && e.target.closest('#skBody .cl-lw')) e.preventDefault(); });   // 카드 그림이 브라우저 기본 끌기로 빠지지 않게
  document.addEventListener('click', e => { if(block){ e.stopPropagation(); e.preventDefault(); block = false; } }, true);   // 끌기가 끝난 뒤 따라오는 누르기는 무시
})();
Object.assign(CAREER_SK, { 'cl-line':clLineSkin, 'cl-cards':clCardsSkin, 'cl-up':clUpSkin, 'cl-first':clFirstSkin, 'cl-home':clHomeSkin, 'cl-draw':clDrawSkin, 'cl-reveal':clRevealSkin, 'cl-card':clCardSkin, 'cl-dup':clDupSkin, 'cl-play':clPlaySkin, 'cl-want':clWantSkin, 'cl-mat':clMatSkin });

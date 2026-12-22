'use strict';
/* ===================== 화면 보며 하기: 내 구단 (화면 정의는 js/club-ui.js) =====================
   카드 그림은 사진 없이 등급 색 · 종합 점수 · 포지션 · 이름 · 주요 능력치. 뽑기 결과는 카드가 차례로 뒤집힘 */
const clOpt = (S, k) => hubOpt(S, k);
const POS_SHORT = { C:'포수', '1B':'1루', '2B':'2루', '3B':'3루', SS:'유격', LF:'좌익', CF:'중견', RF:'우익', DH:'지명', SP:'선발', RP:'불펜' };
// 투수·타자 대표 그림: img/card-pitcher.webp · img/card-batter.webp (선수만 오려 낸 투명 그림, 높이 760). 등급 색은 그림이 아니라 뒤 등급 판·테두리·빛에 입힘
// 구단 표시: 로고 그림은 쓰지 않고 구단 대표 색 바탕에 줄인 이름 (가상 유망주는 회색)
const CL_TEAM = { LG:'#c30452', '한화':'#fc4e00', SSG:'#ce0e2d', '삼성':'#074ca1', NC:'#315288', KT:'#1a1a1a', KIA:'#ea0029', '롯데':'#041e42', '두산':'#131230', '키움':'#820024' };
const clTeam = c => `<span class="clc-team" style="--tm:${c.fic ? '#6b7280' : CL_TEAM[c.team] || '#475569'}">${esc(c.fic ? '유망주' : c.team)}</span>`;
const clFig = kind => `<img class="clc-fig ${kind === 'p' ? 'p' : 'b'}" src="img/card-${kind === 'p' ? 'pitcher' : 'batter'}.webp" alt="" decoding="async">`;
function clCardHTML(id, o = {}){
  const c = CARD[id]; if(!c) return '';
  const lv = CLUB && CLUB.cards[id] ? CLUB.cards[id].lv : 0, s = cardStats(c, lv), L = LETTER[c.letter] || LETTER.C;
  const bar = (k, v, max = 99, min = 0) => `<span class="clb"><i>${esc(k)}</i><em><u style="width:${Math.max(4, Math.min(100, Math.round((v - min) / (max - min) * 100)))}%"></u></em><b>${v}</b></span>`;
  const bars = c.kind === 'b' ? [bar('컨택', s.con), bar('파워', s.pow), bar('선구안', s.eye), bar('스피드', s.spd), bar('수비', s.def)]
    : [bar('구속', s.vel, 160, 130), bar('제구', s.ctl), bar('구위', s.stf), bar('체력', s.sta, c.starter ? 115 : 45, 0)];
  return `<div class="clc l-${c.letter} k-${c.kind}${o.flip ? ' flip' : ''}${o.big ? ' big' : ''}${o.mini ? ' mini' : ''}" style="--gc:${L.color};--fd:${(o.i || 0) * 0.12}s" aria-hidden="true">
    <div class="clc-in">
      <div class="clc-stage"><span class="clc-plate"><b class="clc-ltr">${esc(c.letter)}</b><small>${c.kind === 'p' ? '투수' : '타자'}</small></span>${clFig(c.kind)}
        <span class="clc-ovr"><b>${cardOvr(c, lv)}</b><i>종합</i></span><span class="clc-tr">${clTeam(c)}${lv ? `<span class="clc-lv">+${lv}</span>` : ''}</span></div>
      <div class="clc-id"><b class="clc-nm">${esc(c.name)}</b><small class="clc-tm">${esc(c.fic ? '가상 유망주' : c.team)} · ${esc(POS_SHORT[c.pos] || c.pos)} · ${esc(grName(c.gr))}</small></div>
      ${o.mini ? '' : `<div class="clc-bars">${bars.join('')}</div>`}
      ${o.dup ? '<em class="clc-dup">같은 카드</em>' : ''}${o.pity ? '<em class="clc-dup pity">보장</em>' : ''}</div></div>`;
}
const clBtns = list => { const l = list.filter(x => x[0]); return l.length ? `<div class="cl-act">${hubBtns(l, Math.min(3, l.length))}</div>` : ''; };
const clCoin = () => `<span class="cl-coin"><i aria-hidden="true">C</i><b>${coins()}</b><small>코인</small></span>`;

/* ---------- 구단 첫 화면 ---------- */
function clHomeSkin(S){
  const C = CLUB; if(!C) return null;
  const T = clubInfo(), mk = C.market && C.market.list.length;
  const best = Object.keys(C.cards).filter(id => CARD[id]).sort((a, b) => cardOvr(CARD[b], C.cards[b].lv) - cardOvr(CARD[a], C.cards[a].lv)).slice(0, 3);
  const notes = (S.note || []).map(l => `<p>${esc(l)}</p>`).join('');
  return `<div class="cl-head panel" style="--tc:${C.color}">${emb(T, 'big')}<span class="cl-hd"><b>${esc(C.name)}</b><small>${C.w}승 ${C.l}패${C.d ? ` ${C.d}무` : ''} · 카드 ${Object.keys(C.cards).length}장${mk ? ' · 이적시장 열림' : ''}</small></span>${clCoin()}</div>
    ${best.length ? `<div class="cl-row">${best.map((id, i) => clCardHTML(id, { mini:true, i })).join('')}</div>` : ''}
    ${notes ? `<div class="cl-note">${notes}</div>` : ''}
    ${clBtns([[clOpt(S, 'draw'), 'shop', '선수 뽑기'], [clOpt(S, 'dup'), 'enh', '같은 카드'], [clOpt(S, 'line'), 'list', '편성'], [clOpt(S, 'cards'), 'bag', '내 카드'], [clOpt(S, 'play'), 'play', '경기 하기'],
      [clOpt(S, 'market'), 'office', '이적시장'], [clOpt(S, 'news'), 'paper', S.opts.find(o => o.key === 'news').t.replace('구단 소식 ', '소식 ')], [clOpt(S, 'name'), 'set', '이름과 색'], [clOpt(S, 'more'), 'cab', '코인·백업'], [clOpt(S, 'back'), 'home', '처음 화면']])}`;
}
/* ---------- 뽑기 ---------- */
function clDrawSkin(S){
  const LT = { L:'SS', E:'S', R:'A', N:'B·C' }, LC = { L:LETTER.SS.color, E:LETTER.S.color, R:LETTER.A.color, N:LETTER.B.color };
  const odds = `<div class="cl-odds">${GR_ORDER.slice().reverse().map(g => `<span class="g-${g}" style="--gc:${LC[g]};flex:${Math.max(GRADE[g].p, 5)}"><b>${LT[g]} ${esc(GRADE[g].name)}</b><i>${GRADE[g].p}%</i></span>`).join('')}</div>`;
  const pk = (k, name, price, desc) => { const o = clOpt(S, k); return o ? `<button type="button" class="cl-pack p-${k}" data-sk="opt" data-n="${o.n}"><span class="cl-pk-art" aria-hidden="true">${k === 'ten' ? '10' : k === 'pos' ? '★' : '1'}</span><span class="tx"><b>${esc(name)}</b><small>${esc(desc)}</small></span><strong>${price}<i>코인</i></strong></button>` : ''; };
  return `<div class="cl-head panel">${clCoin()}<span class="cl-hd"><b>선수 뽑기</b><small>레전드까지 ${pityLeft()}장 안에 보장</small></span></div>${odds}
    <div class="cl-packs">${pk('one', PACKS.one.name, PACKS.one.price, PACKS.one.desc)}${pk('ten', PACKS.ten.name, PACKS.ten.price, PACKS.ten.desc)}${pk('pos', PACKS.pos.name, PACKS.pos.price, PACKS.pos.desc)}</div>
    ${clBtns([[clOpt(S, 'back'), 'back', '돌아가기']])}`;
}
function clRevealSkin(S){
  const L = S.cards || [], one = L.length === 1;
  const sorted = one ? L : L.slice().sort((a, b) => GR_ORDER.indexOf(b.gr) - GR_ORDER.indexOf(a.gr));
  const lines = (S.say || []).slice(one ? 1 : 0, one ? 3 : 1).map(l => `<p>${esc(l.s || l)}</p>`).join('');
  return `<div class="cl-rev${one ? ' one' : ''}">${sorted.map((x, i) => clCardHTML(x.id, { flip:true, i, big: one, mini: !one, dup: x.dup, pity: x.pity })).join('')}</div>
    <div class="cl-note">${lines}</div>
    ${clBtns([[clOpt(S, 'dup'), 'enh', '같은 카드 정하기'], [clOpt(S, 'again'), 'again', CU.free ? '다음 카드팩' : '한 번 더'], [clOpt(S, 'line'), 'list', CU.free ? '명단 만들기' : '편성'], [clOpt(S, 'back'), 'back', CU.free ? '나중에 열기' : '뽑기 화면']])}`;
}
// 카드 모음: 카드가 쭉 깔리고, 누르면 크게 (cl-card)
function clCardsSkin(S){
  const FN = { all:'전체', b:'타자', p:'투수' }, so = clOpt(S, 'sort');
  const tabs = `<div class="ld-tabs cl-tabs">${['all', 'b', 'p'].map(k => k === S.filter ? `<button type="button" class="on" aria-pressed="true" tabindex="-1">${FN[k]}</button>` : `<button type="button" data-sk="set" data-k="f" data-v="${k}" aria-pressed="false">${FN[k]}</button>`).join('')}${so ? `<button type="button" class="cl-sort" data-sk="opt" data-n="${so.n}">${esc(so.t.replace('차례: ', ''))}</button>` : ''}</div>`;
  const cards = (S.cards || []).map((id, i) => { const o = (S.opts || []).find(x => x.key === 'c' + i); return o ? `<button type="button" class="cl-gcell" data-sk="opt" data-n="${o.n}" aria-label="${esc(o.t)}">${clCardHTML(id, { mini:true, i })}</button>` : ''; }).join('');
  const nav = S.pages > 1 ? `<div class="cl-pg"><button type="button" class="pg-b" ${clOpt(S, 'prev') ? `data-sk="opt" data-n="${clOpt(S, 'prev').n}"` : 'disabled'} aria-label="앞 쪽">${skIco('back')}</button><span>${S.pg + 1} / ${S.pages}</span><button type="button" class="pg-b" ${clOpt(S, 'next') ? `data-sk="opt" data-n="${clOpt(S, 'next').n}"` : 'disabled'} aria-label="다음 쪽">${skIco('next1')}</button></div>` : '';
  return `${tabs}${cards ? `<div class="cl-gal">${cards}</div>` : `<div class="ar-empty panel rk-empty"><p>카드가 없습니다.</p></div>`}${nav}${clBtns([[clOpt(S, 'back'), 'back', '구단으로']])}`;
}
function clCardSkin(S){
  const id = S.card, c = CARD[id], D = S.detail; if(!c || !D) return null;
  return `<div class="cl-zoom" style="--gc:${(LETTER[c.letter] || LETTER.C).color}">${clCardHTML(id, { big:true })}
    <div class="cl-det">
      <dl class="cl-info">${D.info.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${D.pitches ? `<div class="cl-pt">${D.pitches.map(p => `<span>${esc(p)}</span>`).join('')}</div>` : ''}
      ${D.rec.length ? `<h4>2026 정규 시즌 기록</h4><div class="cl-rec">${D.rec.map(([k, v]) => `<span><b>${esc(v)}</b><i>${esc(k)}</i></span>`).join('')}</div>` : `<p class="cl-fic">가상 유망주라 실제 기록이 없습니다.</p>`}
    </div></div>
    ${clBtns([[clOpt(S, 'prevc'), 'back', '앞 카드'], [clOpt(S, 'nextc'), 'next', '다음 카드'], [clOpt(S, 'upm'), 'enh', '재료로 강화'], [clOpt(S, 'upc'), 'enh', `강화 ${upCost(id)}`], [clOpt(S, 'sell'), 'buy', '팔기'], [clOpt(S, 'back'), 'list', '카드 모음']])}`;
}
function clDupSkin(S){
  const id = S.card; if(!CARD[id]) return null;
  return `<div class="cl-one">${clCardHTML(id, { big:true, dup:true })}</div>${menuOpts({ ...S, card:undefined })}`;
}
function clFirstSkin(S){
  const left = CLUB ? CLUB.free || 0 : 0;
  const packs = Array.from({ length: FREE_PACKS }, (_, i) => `<span class="cl-gift${i < FREE_PACKS - left ? ' done' : ''}" aria-hidden="true">${i < FREE_PACKS - left ? '✓' : '10'}</span>`).join('');
  return `<div class="cl-head panel" style="--tc:${CLUB.color}"><span class="cl-hd"><b>${esc(CLUB.name)}</b><small>선물 카드팩 ${left}개 남음</small></span>${clCoin()}</div>
    <div class="cl-gifts">${packs}</div>${(S.say || []).length ? `<div class="cl-note">${S.say.map(l => `<p>${esc(l.s || l)}</p>`).join('')}</div>` : ''}
    ${clBtns([[clOpt(S, 'open'), 'shop', '카드팩 열기'], [clOpt(S, 'dup'), 'enh', '같은 카드'], [clOpt(S, 'make'), 'list', '명단 만들기'], [clOpt(S, 'back'), 'home', '처음 화면']])}`;
}
Object.assign(CAREER_SK, { 'cl-cards':clCardsSkin, 'cl-first':clFirstSkin, 'cl-home':clHomeSkin, 'cl-draw':clDrawSkin, 'cl-reveal':clRevealSkin, 'cl-card':clCardSkin, 'cl-dup':clDupSkin });

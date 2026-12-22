'use strict';
/* ===================== 화면 보며 하기: 내 구단 (화면 정의는 js/club-ui.js) =====================
   카드 그림은 사진 없이 등급 색 · 종합 점수 · 포지션 · 이름 · 주요 능력치. 뽑기 결과는 카드가 차례로 뒤집힘 */
const clOpt = (S, k) => hubOpt(S, k);
const POS_SHORT = { C:'포수', '1B':'1루', '2B':'2루', '3B':'3루', SS:'유격', LF:'좌익', CF:'중견', RF:'우익', DH:'지명', SP:'선발', RP:'불펜' };
function clCardHTML(id, o = {}){
  const c = CARD[id]; if(!c) return '';
  const lv = CLUB && CLUB.cards[id] ? CLUB.cards[id].lv : 0, s = cardStats(c, lv);
  const st = c.kind === 'b' ? [['컨택', s.con], ['파워', s.pow], ['선구', s.eye], ['스피드', s.spd]] : [['구속', s.vel], ['제구', s.ctl], ['구위', s.stf], ['체력', s.sta]];
  return `<div class="clc g-${c.gr}${o.flip ? ' flip' : ''}${o.big ? ' big' : ''}" style="--gc:${GRADE[c.gr].color};--fd:${(o.i || 0) * 0.12}s" aria-hidden="true">
    <div class="clc-in"><span class="clc-gr">${esc(grName(c.gr))}${lv ? ` +${lv}` : ''}</span><span class="clc-top"><b class="clc-ovr">${cardOvr(c, lv)}</b><span class="clc-pos">${esc(POS_SHORT[c.pos] || c.pos)}</span></span>
    <b class="clc-nm">${esc(c.name)}</b><small class="clc-tm">${esc(c.fic ? '가상 유망주' : c.team)}</small>
    ${o.mini ? '' : `<div class="clc-st">${st.map(([k, v]) => `<span><i>${esc(k)}</i><b>${v}</b></span>`).join('')}</div>`}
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
  const odds = `<div class="cl-odds">${GR_ORDER.map(g => `<span class="g-${g}" style="--gc:${GRADE[g].color};flex:${Math.max(GRADE[g].p, 4)}"><b>${esc(GRADE[g].name)}</b><i>${GRADE[g].p}%</i></span>`).join('')}</div>`;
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
    ${clBtns([[clOpt(S, 'dup'), 'enh', '같은 카드 정하기'], [clOpt(S, 'again'), 'again', '한 번 더'], [clOpt(S, 'line'), 'list', '편성'], [clOpt(S, 'back'), 'back', '뽑기 화면']])}`;
}
function clCardSkin(S){
  const id = S.card, c = CARD[id]; if(!c) return null;
  const say = (S.say || []).slice(1).map(l => `<p>${esc(l.s || l)}</p>`).join('');
  return `<div class="cl-one">${clCardHTML(id, { big:true })}</div><div class="cl-note">${say}</div>
    ${clBtns([[clOpt(S, 'upm'), 'enh', '재료로 강화'], [clOpt(S, 'upc'), 'enh', `강화 ${upCost(id)}`], [clOpt(S, 'sell'), 'buy', '팔기'], [clOpt(S, 'back'), 'back', '돌아가기']])}`;
}
function clDupSkin(S){
  const id = S.card; if(!CARD[id]) return null;
  return `<div class="cl-one">${clCardHTML(id, { big:true, dup:true })}</div>${menuOpts({ ...S, card:undefined })}`;
}
Object.assign(CAREER_SK, { 'cl-home':clHomeSkin, 'cl-draw':clDrawSkin, 'cl-reveal':clRevealSkin, 'cl-card':clCardSkin, 'cl-dup':clDupSkin });

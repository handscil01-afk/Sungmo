'use strict';
/* ===================== 내 구단: 선수 연도별 기록 보기 =====================
   카드 자세히(cardScreen)의 "연도별 기록" 단추 → 같은 선수(pid)의 해마다 성적 표.
   표 한 줄 = 그 선수의 카드 하나 (2026 카드·시즌 카드·레전드 카드). 가진 카드는 표시. 쪽마다 8줄
   소리와 글로 하기는 한 줄에 한 시즌 (고르면 가진 카드는 카드 화면으로, 아니면 그 시즌 기록을 읽어 줌)
   기록 칸이 비어 있으면 표에는 "-", 읽을 때는 "확인 안 됨" */
const YR = { pid:null, page:0, back:'card' };
const YR_PER = 8;
// 그 선수의 카드들을 연도순(같은 해는 시즌 카드 먼저)으로. 가상 유망주는 기록이 없어 빈 목록
function yearsRows(pid){
  return (CARD_BY_PID[pid] || []).map(id => CARD[id]).filter(c => c && !c.fic)
    .sort((a, b) => a.year - b.year || (a.leg ? 1 : 0) - (b.leg ? 1 : 0))
    .map(c => ({ id:c.id, c, year:c.year, team:c.team, leg:!!c.leg, own:!!(CLUB && CLUB.cards[c.id]), st:c.st }));
}
const yrCols = kind => kind === 'p' ? ['연도', '구단', '경기', '평균자책점', '승', '세이브', 'WHIP'] : ['연도', '구단', '경기', '타율', '홈런', '타점', 'OPS'];
// 표 칸 (null이면 '-')
const yrCells = r => { const s = r.st || {}, d = (v, f) => v == null ? '-' : f ? f(v) : String(v);
  return r.c.kind === 'p' ? [r.year + (r.leg ? ' ' + r.c.grade : ''), r.team, d(s.G), d(s.ERA, f2v), d(s.W), d(s.SV), d(s.WHIP, f2v)] : [r.year + (r.leg ? ' ' + r.c.grade : ''), r.team, d(s.G), d(s.AVG, f3v), d(s.HR), d(s.RBI), d(s.OPS, v => f3v(v, (r.c.estK || []).includes('OPS')))]; };
// 한 줄 읽는 글
const yrText = r => { const c = r.c, s = r.st, own = r.own ? ', 가진 카드' : '';
  if(!s) return `${r.year}년 ${r.team}${r.leg ? ' ' + c.grade : ''}: 기록 확인 안 됨${own}`;
  return c.kind === 'p' ? `${r.year}년 ${r.team}${r.leg ? ' ' + c.grade : ''}: ${nv(s.G)}경기, 평균자책점 ${f2v(s.ERA)}, ${nv(s.W)}승, ${nv(s.SV)}세이브, WHIP ${f2v(s.WHIP)}${own}`
    : `${r.year}년 ${r.team}${r.leg ? ' ' + c.grade : ''}: ${nv(s.G)}경기, 타율 ${f3v(s.AVG)}, 홈런 ${nv(s.HR)}, 타점 ${nv(s.RBI)}, OPS ${f3v(s.OPS, (c.estK || []).includes('OPS'))}${own}`; };
function yearsScreen(){
  const rows = yearsRows(YR.pid), pages = Math.max(1, Math.ceil(rows.length / YR_PER)), pg = Math.min(YR.page, pages - 1), show = rows.slice(pg * YR_PER, pg * YR_PER + YR_PER);
  const first = rows[0], name = first ? first.c.pname || first.c.name : '', back = v => { if(YR.back === 'card' && CU.card && CLUB.cards[CU.card]) go(cardScreen, v); else go(cardsScreen, v); };
  if(!rows.length) return { kind:'cl-years', skTitle:'연도별 기록', q:'이 선수의 연도별 기록이 없습니다.', back, rowsView:[], cols:[], pg:0, pages:1, opts:[{ n:0, key:'back', t:'돌아가기', act: back }] };
  return { kind:'cl-years', list:true, skTitle:`${name} 연도별 기록`, pname:name, cols:yrCols(first.c.kind), pg, pages,
    rowsView: show.map(r => ({ id:r.id, cells:yrCells(r), own:r.own, leg:r.leg })),
    q:`${name} 선수의 연도별 기록입니다. 모두 ${rows.length}시즌, 가진 카드 ${rows.filter(r => r.own).length}장.${pages > 1 ? ` ${pages}쪽 가운데 ${pg + 1}쪽.` : ''}`, back,
    opts:[
      ...show.map((r, i) => ({ n: i + 1, key:'r' + i, t:yrText(r), s: r.own ? '고르면 그 카드를 봅니다.' : '', act: v => { if(r.own){ CU.card = r.id; CU.dt = false; go(cardScreen, v); } else note([yrText(r)], v); } })),
      { n:21, key:'next', t:'다음 쪽', hide: pg >= pages - 1, act: v => { YR.page = pg + 1; go(yearsScreen, v); } },
      { n:22, key:'prev', t:'앞 쪽', hide: pg <= 0, act: v => { YR.page = pg - 1; go(yearsScreen, v); } },
      { n:0, key:'back', t:'돌아가기', act: back },
    ] };
}

/* ---------- 화면 보며 하기 ---------- */
function yearsSkin(S){
  const E = typeof esc === 'function' ? esc : String, opt = k => (S.opts || []).find(o => o.key === k && !o.hide);
  const W = [14, 18, 11, 14, 11, 11, 21], cg = `<colgroup>${S.cols.map((_, i) => `<col style="width:${W[i]}%">`).join('')}</colgroup>`;
  const head = `<tr>${S.cols.map((c, i) => `<th scope="col"${i > 1 ? ' class="nm"' : ''}>${E(c)}</th>`).join('')}</tr>`;
  const body = S.rowsView.map((r, i) => { const o = opt('r' + i);
    return `<tr class="${r.own ? 'own' : ''}${r.leg ? ' leg' : ''}"><td colspan="1">${o ? `<button type="button" class="yr-b" data-sk="opt" data-n="${o.n}" aria-label="${E(o.t)}">${E(r.cells[0])}</button>` : E(r.cells[0])}</td>${r.cells.slice(1).map((v, j) => `<td${j > 0 ? ' class="nm"' : ''}>${E(v)}</td>`).join('')}</tr>`; }).join('');
  const nav = S.pages > 1 ? `<div class="cl-pg dx-pg"><button type="button" class="pg-b" ${opt('prev') ? `data-sk="opt" data-n="${opt('prev').n}"` : 'disabled'} aria-label="앞 쪽">‹</button><span>${S.pg + 1} / ${S.pages}</span><button type="button" class="pg-b" ${opt('next') ? `data-sk="opt" data-n="${opt('next').n}"` : 'disabled'} aria-label="다음 쪽">›</button></div>` : '';
  const bk = opt('back');
  if(!S.rowsView.length) return `<div class="yr-none panel"><b>이 선수의 연도별 기록이 없습니다</b><small>가상 유망주처럼 실제 기록이 없는 선수는 표가 비어 있습니다.</small></div>${bk ? `<div class="cl-act">${hubBtns([[bk, 'back', '돌아가기']], 1)}</div>` : ''}`;
  return `<div class="yr-wrap panel"><h3 class="yr-t">${E(S.pname || '')}</h3><table class="yr-tb">${cg}<thead>${head}</thead><tbody>${body}</tbody></table>
    <p class="yr-lg"><i class="yr-own" aria-hidden="true"></i>밝은 줄은 내가 가진 카드</p></div>${nav}${bk ? `<div class="cl-act">${hubBtns([[bk, 'back', '돌아가기']], 1)}</div>` : ''}`;
}
function yearsRegister(){ if(typeof CAREER_SK === 'undefined' || CAREER_SK['cl-years']) return; CAREER_SK['cl-years'] = yearsSkin; }
if(typeof window !== 'undefined') window.addEventListener('load', yearsRegister);

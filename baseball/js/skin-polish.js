'use strict';
/* ===================== 화면 보며 하기: 글만 있던 감독 화면 다듬기 (12-23) =====================
   라이벌(lg-rival) · 감독 기록과 칭호(lg-car) · 구단주 목표 보기(lg-goal)
   화면 정의(글·번호·동작)는 league-story.js 그대로. 여기서는 그림 모드에서 보이는 모양만 만든다.
   소리와 글로 하기는 이 파일을 쓰지 않음 */
const plE = s => (typeof esc === 'function' ? esc : String)(s);
const plBack = S => { const o = (S.opts || []).find(x => !x.hide && x.n === 9) || (S.opts || []).find(x => !x.hide);
  return o ? `<div class="pk-back">${`<button type="button" class="gb b" data-sk="opt" data-n="${o.n}">${typeof skIco === 'function' ? skIco('back') : ''}${plE(o.t)}</button>`}</div>` : ''; };
const plTeam = key => { const T = teamInfo(key); return `<span class="pl-tm">${typeof emb === 'function' ? emb(T, 'pl-emb') : ''}<b>${plE(T.short)}</b></span>`; };
const plBar = (v, max) => `<i class="pl-bar" aria-hidden="true"><i style="width:${max > 0 ? Math.max(0, Math.min(100, Math.round(v / max * 100))) : 0}%"></i></i>`;

// 라이벌: 우리 팀 VS 라이벌, 가운데 맞대결 전적, 아래 시즌 끝 보상
function plRivalSkin(S0){
  const L = LG(), S = lgS(L), rv = S && S.rival; if(!rv) return null;
  const x = standings(L).find(y => y.T.key === rv.key), me = myRank(L), g = rv.w + rv.l + (rv.d || 0);
  return `<div class="pl-wrap"><div class="pl-vs panel" role="img" aria-label="${plE(`${teamName(L.my)} 대 ${teamName(rv.key)}, 맞대결 ${rv.w}승 ${rv.l}패${rv.d ? ` ${rv.d}무` : ''}`)}">
      <div class="pl-side">${plTeam(L.my)}<small>지금 ${me ? me.rank : '-'}위</small></div>
      <div class="pl-mid"><em>VS</em><b><span class="w">${rv.w}</span><i>:</i><span class="l">${rv.l}</span></b><small>${rv.d ? `${rv.d}무 · ` : ''}맞대결 ${g}경기</small></div>
      <div class="pl-side">${plTeam(rv.key)}<small>지금 ${x ? x.rank : '-'}위</small></div></div>
    <p class="pl-cap">전력이 비슷한 이번 시즌 라이벌입니다</p>
    <div class="pl-rew panel"><small>시즌이 끝날 때 맞대결 승이 더 많으면</small><div class="pl-chips"><span><img class="pl-ci" src="img/coin.webp" alt="" aria-hidden="true">코인 100개</span><span>신임 +1</span><span>팬 인기 보너스</span></div></div>
    ${S.best && S.best.rival ? `<p class="pl-best panel"><small>가장 좋았던 라이벌전</small>${plE(`${S.best.day}일째 ${S.best.my} 대 ${S.best.ot} 승리`)}</p>` : ''}</div>${plBack(S0)}`;
}

// 감독 기록과 칭호: 칭호 판 + 다음 칭호까지 막대, 통산 기록 6칸, 칭호 8단계 사다리, 지난 시즌 몇 줄
function plCareerSkin(S0){
  const L = LG(), S = lgS(L); if(!S) return null;
  const t = S.tot, tt = lgTitleOf(S), lo = LG_TITLE_AT[tt.i];
  const stat = (k, v) => `<span><small>${plE(k)}</small><b>${plE(v)}</b></span>`;
  const hist = S.hist.slice(-4).reverse();
  return `<div class="pl-wrap"><div class="pl-title panel"><span class="pl-lv">${tt.i + 1}<small>단계</small></span><span class="pl-tt"><small>감독 칭호</small><b>${plE(tt.name)}</b>
      ${plBar(tt.next ? tt.score - lo : 1, tt.next ? tt.next - lo : 1)}<small>${tt.next ? `감독 점수 ${tt.score} · 다음 ${plE(tt.nextName)}까지 ${tt.next - tt.score}점` : `감독 점수 ${tt.score} · 가장 높은 칭호`}</small></span></div>
    <div class="pl-stats">${stat('시즌', `${t.seasons}`)}${stat('승패', `${t.w}승 ${t.l}패${t.d ? ` ${t.d}무` : ''}`)}${stat('우승', `${t.champ}번`)}${stat('포스트시즌', `${t.post}번`)}${stat('목표 달성', `${t.goals}번`)}${stat('신임 최고', `${Math.round(t.trustMax)}`)}</div>
    <ol class="pl-lad" aria-label="칭호 여덟 단계">${LG_TITLES.map((n, i) => `<li class="${i < tt.i ? 'past' : i === tt.i ? 'now' : ''}"><b>${plE(n)}</b><small>${LG_TITLE_AT[i]}점</small></li>`).join('')}</ol>
    <p class="pl-rule">시즌 3점 · 우승 12점 · 포스트시즌 4점 · 목표 달성 3점 · 승이 패보다 많은 수 8당 1점</p>
    ${hist.length ? `<ul class="pl-hist">${hist.map(h => `<li><b>${h.season}</b><span>${h.rank}위</span><span class="${h.ok ? 'ok' : 'no'}">${plE(h.goal)} ${h.ok ? '달성' : '실패'}</span><span>신임 ${Math.round(h.trust)}</span></li>`).join('')}</ul>` : ''}</div>${plBack(S0)}`;
}

// 구단주 목표 보기: 큰 목표 판, 지금 순위, 작은 목표, 보상 칩
function plGoalSkin(S0){
  const L = LG(), S = lgS(L); if(!S) return null;
  const g = lgGoalOf(S), r = myRank(L), T = L.teams[L.my], st = S.st;
  if(!g) return `<div class="pl-wrap"><div class="pl-empty panel"><b>이번 시즌은 구단주 목표를 고르지 않았습니다</b></div></div>${plBack(S0)}`;
  const now = { ls:`지금까지 최장 ${st.ls}연패`, ws:`지금까지 최장 ${st.ws}연승`, rival:`라이벌 전적 ${S.rival.w}승 ${S.rival.l}패`, ans:`답한 일 ${st.ans}번`, fans:`지금 팬 인기 ${Math.round(S.fans)}`, home:`홈 ${st.hw}승 ${st.hl}패` };
  return `<div class="pl-wrap"><div class="pl-goal panel"><em>${plE(g.name)} 목표</em><b>${plE(g.big.text)}</b><small>${L.season}시즌 · 지금 ${r.rank}위, ${T.w}승 ${T.l}패</small></div>
    <ul class="pl-small">${g.small.map(k => `<li><b>${plE(lgSmallText(S, k))}</b><small>${plE(now[k] || '')}</small></li>`).join('')}</ul>
    <div class="pl-rew panel"><small>시즌 끝에 평가해서 이루면</small><div class="pl-chips"><span>신임 +${g.trust}</span><span>연봉 총액 상한 +${g.cap}억 원</span><span><img class="pl-ci" src="img/coin.webp" alt="" aria-hidden="true">코인 ${g.coin}개</span></div></div></div>${plBack(S0)}`;
}
function plRegister(){ if(typeof CAREER_SK === 'undefined' || CAREER_SK['lg-rival']) return; Object.assign(CAREER_SK, { 'lg-rival':plRivalSkin, 'lg-car':plCareerSkin, 'lg-goal':plGoalSkin }); }
plRegister(); if(typeof window !== 'undefined') window.addEventListener('load', plRegister);

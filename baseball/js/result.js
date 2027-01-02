'use strict';
/* ===================== 경기 결과를 글로 보내기 =====================
   경기 끝 화면의 '결과를 글로 보내기'. 휴대폰의 공유 창을 열거나(카카오톡·문자) 글을 복사함. 게임이 스스로 어디로 보내지는 않음.
   글에는 팀 이름·점수·이닝별 점수·주요 장면·오늘의 선수·게임 주소만 넣음. 계정·이메일·온라인 이름은 넣지 않음 */
function resultText(X, now = new Date()){
  const T = X.teams, r = T.map(runsOf), w = r[0] === r[1] ? '무승부' : `${T[r[0] > r[1] ? 0 : 1].short} 승리`, n = Math.max(X.inning || 0, ...T.map(t => t.R.length));
  const row = (t, k) => `${t.short} ${Array.from({ length: k === 1 && T[1].R.length < n ? T[1].R.length : n }, (_, i) => t.R[i] || 0).join(' ')}`;
  const caps = (X.caps || (typeof HL !== 'undefined' && HL.at === X.at ? HL.list : [])).map(h => h.cap).filter(Boolean);
  const rank = c => /끝내기/.test(c) ? 4 : /홈런/.test(c) ? 3 : /타점|득점/.test(c) ? 2 : 1, best = caps.map((c, i) => [c, i]).sort((a, b) => rank(b[0]) - rank(a[0]) || b[1] - a[1]).slice(0, 4).sort((a, b) => a[1] - b[1]).map(x => x[0].replace(' · ', ' '));
  const mvp = (X.log || []).map(l => l.s).filter(s => /^오늘의 선수:/.test(s)).pop();
  return ['손잡다 야구 경기 결과', `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일`, '', `${T[0].short} ${r[0]} 대 ${r[1]} ${T[1].short}`, w, '', '이닝별 점수', row(T[0], 0), row(T[1], 1), `안타 ${T[0].H} 대 ${T[1].H}`, ...(best.length ? ['', '주요 장면', ...best] : []), ...(mvp ? ['', mvp] : [])].join('\n');
}
const resultUrl = () => `${location.origin}${location.pathname}`;
function resultShare(X, via){ return tdShareOut(resultText(X), resultUrl(), via, '손잡다 야구 경기 결과'); }
// 경기 끝 화면마다 하나씩 더함 (game.js endScreen). 상황 도전과 오늘의 승부는 저마다의 결과 보내기가 있어 빼고, 이미 있으면 그대로
function resultOpt(S){
  if(!S || !S.opts || !G || G.scene || S.opts.some(o => o.key === 'send')) return S;
  const used = new Set(S.opts.map(o => o.n)); let n = 8; while(used.has(n)) n++;
  const o = { n, key:'send', t:'결과를 글로 보내기', s:'점수와 주요 장면을 카카오톡이나 문자로 보냅니다.', act: v => resultShare(G, v) }, i = S.opts.findIndex(x => x.n > n);
  S.opts.splice(i < 0 ? S.opts.length : i, 0, o); return S;
}

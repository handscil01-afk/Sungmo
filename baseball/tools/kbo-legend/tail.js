
// 레전드 등급: 이름, 카드에 쓸 표시, 능력치 최고값, 바탕색
const LEGEND_GR = {
  3: { name:'불멸', tag:'불멸', cap:99, color:'#c9a227' },
  2: { name:'전설', tag:'전설', cap:95, color:'#8b5cf6' },
  1: { name:'명예', tag:'명예', cap:90, color:'#2f7d6b' },
};
const legendCards = (() => {
  let made = null;
  const BST = ['G','PA','AB','R','H','D2','D3','HR','RBI','SB','BB','SO','AVG','OBP','SLG','OPS'];
  const PST = ['G','GS','IP','W','L','SV','HLD','H','HR','BB','SO','ER','ERA','WHIP'];
  const st = (keys, r, from) => Object.fromEntries(keys.map((k, i) => [k, r[from + i]]));
  return () => {
    if(made) return made;
    const base = r => ({ id:r[0], pid:r[1], leg:true, name:r[2], year:r[3], teamKo:r[4], team:r[5] < 0 ? r[4] : KBO_LEGEND.teams[r[5]], lgr:r[8], gr:'L' });
    const bat = KBO_LEGEND.bat.map(r => ({ ...base(r), kind:'b', pos:r[6], alt:r[7] ? r[7].split('/') : [], hand:r[9],
      con:r[10], pow:r[11], eye:r[12], spd:r[13], def:r[14], aggr:r[15], st:st(BST, r, 16) }));
    const pit = KBO_LEGEND.pit.map(r => ({ ...base(r), kind:'p', pos:r[6] ? 'SP' : 'RP', starter:!!r[6], role:r[7], hand:r[9],
      vel:r[10], ctl:r[11], stf:r[12], sta:r[13], pitches:['FB', ...(r[14].match(/../g) || [])], st:st(PST, r, 15) }));
    return made = [...bat, ...pit];
  };
})();
// 선수 한 명의 통산 기록과 소개
const legendPlayer = pid => {
  const r = KBO_LEGEND.players.find(p => p[0] === pid); if(!r) return null;
  const keys = r[2] === 'b' ? ['G','PA','AB','R','H','D2','D3','HR','RBI','SB','BB','SO','AVG','OBP','SLG','OPS'] : ['G','GS','IP','W','L','SV','HLD','H','HR','BB','SO','ER','ERA','WHIP'];
  return { pid:r[0], name:r[1], kind:r[2], wiki:r[3], span:r[4], club:r[5], throws:r[6], bats:r[7], form:r[8], career:Object.fromEntries(keys.map((k, i) => [k, r[9][i]])), intro:r[10] };
};
// 카드에 적을 시즌 한 줄. 비어 있는 칸은 적지 않음
const legendRecord = c => {
  const s = c.st, f = (v, d) => v.toFixed(d).replace(/^0/, ''), p = [];
  if(c.kind === 'b'){ p.push('타율 ' + f(s.AVG, 3), s.HR + '홈런', s.RBI + '타점'); if(s.SB) p.push(s.SB + '도루'); if(s.OPS != null) p.push('OPS ' + (s.OPS < 1 ? f(s.OPS, 3) : s.OPS.toFixed(3))); }
  else { p.push(s.W + '승 ' + s.L + '패'); if(s.SV) p.push(s.SV + '세이브'); if(s.HLD) p.push(s.HLD + '홀드'); p.push('평균자책 ' + s.ERA.toFixed(2), s.SO + '탈삼진'); }
  return c.year + '년 ' + c.teamKo + ' · ' + p.join(' ');
};
if(typeof module !== 'undefined') module.exports = { KBO_LEGEND, LEGEND_GR, legendCards, legendPlayer, legendRecord };

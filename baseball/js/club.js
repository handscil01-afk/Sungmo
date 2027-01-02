'use strict';
/* ===================== 내 구단: 코인 · 선수 카드 뽑기 · 편성 · 강화 · 이적시장과 이벤트 (계산과 저장) =====================
   화면은 club-ui.js, 화면 보며 하기 그림은 skin-club.js. 선수 카드 자료는 kbo-data.js(2026 KBO 기록) + 아래 가상 유망주.
   - 코인은 게임 안에서만 씀. 진짜 돈으로 사거나 팔 수 없음. 다른 사람과는 트레이드 시장(club-trade.js)에서만 주고받음 (이 기기 'bb_coin')
   - 내 구단은 이 기기에만 저장 ('bb_club'). 백업 파일로 옮김
   - 실존 선수에게는 부상·슬럼프·깜짝 활약·이적 요청·계약 만료·트레이드만 생김. 사건·징계 이벤트는 가상 유망주에게만 생김
   - 경기에 나갈 때는 경기용 명단 R = { key:'club', grown:'club', info:{ name, short, color, style }, bat:[9], bench:[], pit:[] } (engine.js rosterTeam) */

/* ---------- 덧붙이는 곳 (club-tower·club-quest·club-dex·club-town.js가 씀) ----------
   boost: [(선수, 카드, 자리) => 선수를 고침] 혼자 하는 내 구단 경기에서만 (온라인·리그 명단에는 넣지 않음)
   after: [(결과 'W·L·D', { G, side, online }) => 안내 문장들]  경기 한 번 뒤
   event: [{ k, w:확률 무게, ok:() => 참이면 나올 수 있음, run:() => 안내 문장 }]  경기 뒤 소식
   news:  { k: { text:n => 글, yes:n => 단추 글, no:n => 단추 글, answer:(n, yes) => 안내 문장 (null이면 소식을 그대로 둠) } }  답이 필요한 소식 (addNews({ k, … }))
   end:   [G => 끝 화면 정의 또는 null]  내 구단 경기 끝 화면 바꾸기
   act:   [(이름, 값) => …]  pack(카드 수) · upgrade(카드 번호) · sell · market · mini · game({ res, G, side, online }) */
const CLUB_HOOK = { boost:[], after:[], event:[], news:{}, end:[], act:[] };
const clubFire = (ev, d) => CLUB_HOOK.act.forEach(f => { try{ f(ev, d); }catch(e){ console.warn('구단 기록 실패', ev, e); } });

/* ---------- 등급 ---------- */
// 2027-01-02 사용자: "확률 더 낮춰도 될듯. 보통 게임보다는 조금 더 잘나오는 수준으로" → 70·22·7·1에서 75·19·5.3·0.7로, 보장은 50장에서 70장으로 (보장까지 더한 SS 비율 2.5% → 1.8%).
//   견준 값: 원신 5성 0.6%(보장 포함 1.6%)·4성 5.1%, MLB 더 쇼 25 기본 팩 다이아몬드 약 2%(팩 하나). 이미 가진 카드는 그대로
// p: 뽑기 확률(%) · dupe: 같은 카드를 코인으로 바꿀 때 · buy: 이적시장 값 · up: 코인 강화 한 번 값(단계마다 곱함)
const GRADE = {
  N:{ name:'B·C·D',  p:75, dupe:30,   buy:400,  up:150,  color:'#94a3b8' },
  R:{ name:'A',      p:19, dupe:100,  buy:1200, up:300,  color:'#38bdf8' },
  E:{ name:'S',      p:5.3,  dupe:300,  buy:3500, up:600,  color:'#c084fc' },
  L:{ name:'SS',     p:0.7,  dupe:1000, buy:9000, up:1000, color:'#fbbf24' },
};
const GR_ORDER = ['N', 'R', 'E', 'L'];
// 화면에는 글자 등급만 씀(사용자 요청 12-22: 일반·레어 같은 이름 없이). GRADE의 N·R·E·L은 뽑기 확률과 값을 나누는 속 구분: L은 SS, E는 S, R은 A, N은 능력에 따라 B·C·D, 글자마다 +와 -
// 색: SS 번쩍이는 금색 · S 금색 · A 짙은 빨강 · B 청록 · C 주황 · D 회색
const LETTER = { SS:{ color:'#f5c542', name:'SS' }, S:{ color:'#d9a21b', name:'S' }, A:{ color:'#b3122e', name:'A' }, B:{ color:'#0f9fa8', name:'B' }, C:{ color:'#ea7a1a', name:'C' }, D:{ color:'#7c8796', name:'D' } };
const GR_CAP = { N:75, R:82, E:90, L:99 };
const cardCap = c => c.leg && typeof LEG_TIER !== 'undefined' && LEG_TIER[c.lgr] ? LEG_TIER[c.lgr].cap : GR_CAP[c.gr];   // 레전드 카드는 불멸 99 · 전설 95 · 명예 90 · 영웅 85   // 등급별 능력치 최고값 (강화 한도, 온라인에서 방장 기기가 확인)
const PITY_N = 70;                            // 70장 동안 SS가 없으면 70번째는 SS
const UP_MAX = 5;                             // 강화 단계 0~5
const MARKET_EVERY = 10;                      // 이적시장은 경기 10번마다
const PACKS = {
  one:   { name:'기본 팩', price:200,  n:1,  desc:'카드 1장' },
  ten:   { name:'묶음 팩', price:1800, n:10, desc:'카드 10장, 그 가운데 A등급 이상 1장은 꼭 나옵니다' },
  pos:   { name:'포지션 팩', price:400, n:1, desc:'고른 포지션의 카드 1장' },
  // 새 팩: 시즌별·레전드 카드 자료가 비어 있으면 안 보임. 보장(pity) 셈에는 넣지 않음
  season:   { name:'시즌 팩', price:300, n:1, desc:'연도가 무작위인 옛 시즌 카드 1장', extra:true },
  seasonyr: { name:'시즌 팩 (연도 고르기)', price:500, n:1, desc:'고른 연도의 시즌 카드 1장', extra:true },
  legend:   { name:'레전드 팩', price:1200, n:1, desc:'레전드 5%, 10팩째에는 레전드 확정', extra:true },
};
const packOn = k => k === 'legend' ? CARD_LEG.length > 0 : (k === 'season' || k === 'seasonyr') ? CARD_SEASON.length > 0 : true;
const PACK_POS = [['C', '포수'], ['1B', '1루수'], ['2B', '2루수'], ['3B', '3루수'], ['SS', '유격수'], ['OF', '외야수'], ['SP', '선발 투수'], ['RP', '불펜 투수']];

/* ---------- 카드 모으기 ---------- */
// 가상 유망주 (실제 선수와 관계없음). 사건·징계 이벤트는 이 선수들에게만 생김
const FICT = [
  ['f01', '한빛솔', 'b', 'SS', 'R', 'R', [58, 40, 52, 74, 66]], ['f02', '도하람', 'b', 'CF', 'N', 'L', [55, 38, 50, 74, 62]],
  ['f03', '윤온결', 'b', '1B', 'R', 'R', [52, 70, 48, 38, 44]], ['f04', '서별찬', 'b', 'C', 'N', 'R', [48, 52, 45, 35, 60]],
  ['f05', '류다온', 'b', '3B', 'E', 'R', [64, 74, 58, 50, 58]], ['f06', '배늘찬', 'b', 'RF', 'N', 'L', [53, 55, 47, 56, 52]],
  ['f07', '노하결', 'b', '2B', 'N', 'R', [57, 36, 55, 62, 60]], ['f08', '임솔빈', 'b', 'LF', 'R', 'L', [60, 58, 54, 50, 50]],
  ['f09', '문겸호', 'p', 'SP', 'R', 'R', [149, 60, 62, 88]], ['f10', '남들결', 'p', 'RP', 'N', 'L', [146, 52, 55, 30]],
  ['f11', '고온유', 'p', 'RP', 'E', 'R', [154, 55, 74, 32]], ['f12', '예다빈', 'p', 'SP', 'N', 'R', [143, 56, 50, 80]],
  ['f13', '주한결', 'p', 'RP', 'R', 'R', [150, 50, 64, 30]], ['f14', '권솔휘', 'b', 'DH', 'N', 'L', [50, 62, 48, 40, 40]],
];
const CARD = {};
const CARD_BY_PID = {};   // 같은 선수의 카드 번호들 (2026 카드·시즌 카드·레전드 카드)
const KBO_YEAR = typeof KBO !== 'undefined' ? KBO.season : 2026;
const numOr = (v, d) => typeof v === 'number' && isFinite(v) ? v : d;
// 기록 칸은 null일 수 있음 (그러면 "기록 확인 안 됨")
const stClean = o => { const r = {}; let any = false; Object.keys(o).forEach(k => { const v = typeof o[k] === 'number' && isFinite(o[k]) || typeof o[k] === 'string' && /^[\d.]+$/.test(o[k]) ? o[k] : null; r[k] = v; if(v != null) any = true; }); return any ? r : null; };
// 한 줄(r)을 카드로. r은 kbo-data.js 줄 모양(id, 이름, 구단, 주 포지션부터)이고, x는 덧붙일 칸 (pid·year·leg·intro)
function mkBatCard(r, team, x){
  return { id:r[0], pid:x.pid, year:x.year, kind:'b', name:x.name, pname:r[1], team, pos:r[3], alt: r[4] ? String(r[4]).split('/') : [], gr:r[5], hand:r[6],
    con:numOr(r[7], 40), pow:numOr(r[8], 40), eye:numOr(r[9], 40), spd:numOr(r[10], 40), def:numOr(r[11], 40), aggr:numOr(r[12], 50), ...x.more,
    st: stClean({ G:r[13], PA:r[14], AVG:r[15], HR:r[16], RBI:r[17], SB:r[18], OBP:r[19], SLG:r[20], OPS:r[21] }) };
}
function mkPitCard(r, team, x){
  return { id:r[0], pid:x.pid, year:x.year, kind:'p', name:x.name, pname:r[1], team, pos: r[3] ? 'SP' : 'RP', starter: !!r[3], role:r[4] || '', gr:r[5], hand:r[6],
    vel:numOr(r[7], 140), ctl:numOr(r[8], 40), stf:numOr(r[9], 40), sta:numOr(r[10], 40), pitches:['FB', ...(String(r[11] || '').match(/../g) || [])], ...x.more,
    st: stClean({ G:r[12], IP:r[13], W:r[14], L:r[15], SV:r[16], HLD:r[17], SO:r[18], ERA:r[19], WHIP:r[20] }) };
}
// 시즌별·레전드 자료 줄: [id, pid, 연도, 이름, 구단 이름, …] → kbo-data.js 줄 모양으로 바꿔 카드를 만듦. 모양이 틀린 줄은 건너뜀
function addExtraCards(D, kind){
  const out = [];
  ((D && D[kind]) || []).forEach(r => {
    try{
      if(!Array.isArray(r) || typeof r[0] !== 'string' || !r[1] || !(r[2] > 1900) || !r[3] || CARD[r[0]]) return;
      const row = [r[0], r[3], 0, ...r.slice(5)], team = String(r[4] || ''), gr = row[5];
      if(!GRADE[gr]) return;
      // 위키 표에 없는 타석·출루율·OPS는 자료의 est(희생타를 뺀 계산값)로 채우고, 카드 글에는 "약"을 붙임
      const est = kind === 'bat' && D.est && D.est[r[0]], estK = [];
      if(Array.isArray(est)) [[14, 0, 'PA'], [19, 1, 'OBP'], [21, 2, 'OPS']].forEach(([i, j, k]) => { if(row[i] == null && typeof est[j] === 'number'){ row[i] = est[j]; estK.push(k); } });
      const x = { pid:String(r[1]), year:r[2], name:`${r[2]} ${r[3]}`, more:{ leg:false, estK } };
      CARD[r[0]] = kind === 'bat' ? mkBatCard(row, team, x) : mkPitCard(row, team, x);
      out.push(r[0]);
    }catch(e){}
  });
  return out;
}
(function buildCards(){
  if(typeof KBO === 'undefined') return;
  KBO.bat.forEach(r => { CARD[r[0]] = mkBatCard(r, KBO.teams[r[2]], { pid:r[0], year:KBO_YEAR, name:r[1], more:{} }); });
  KBO.pit.forEach(r => { CARD[r[0]] = mkPitCard(r, KBO.teams[r[2]], { pid:r[0], year:KBO_YEAR, name:r[1], more:{} }); });
  FICT.forEach(([id, name, kind, pos, gr, hand, v]) => {
    const pool = ['SL', 'CH', 'CU', 'FK', 'CT', 'SI'], h = [...name].reduce((s, c) => s + c.charCodeAt(0), 0);
    CARD[id] = kind === 'b' ? { id, pid:id, year:0, kind, name, pname:name, team:'가상 유망주', fic:true, pos, alt:[], gr, hand, con:v[0], pow:v[1], eye:v[2], spd:v[3], def:v[4], aggr:50, st:null }
      : { id, pid:id, year:0, kind, name, pname:name, team:'가상 유망주', fic:true, pos, starter: pos === 'SP', role:'', gr, hand, vel:v[0], ctl:v[1], stf:v[2], sta:v[3], pitches:['FB', pool[h % 6], pool[(h + 2) % 6], ...(pos === 'SP' ? [pool[(h + 4) % 6]] : [])], st:null };
  });
})();
// 기본 카드 (2026 + 가상 유망주): 도감 288장·이적시장·트레이드·임무·탑 등 기존 뽑기는 이 목록만 씀
const CARD_IDS = Object.keys(CARD);
// 시즌별 카드와 레전드 카드: 자료 파일(kbo-history.js·kbo-legend.js)이 비어 있으면 없음
const CARD_SEASON = [...addExtraCards(typeof KBO_HIST !== 'undefined' ? KBO_HIST : null, 'bat'), ...addExtraCards(typeof KBO_HIST !== 'undefined' ? KBO_HIST : null, 'pit')];
// 레전드 카드: kbo-legend.js의 legendCards()가 만든 카드(leg, lgr 1~3 = 명예·전설·불멸, 영웅 lgr 0은 아래 buildHero). 일반 등급(SS·S·A·B·C·D)과 별개라 글자 등급은 'LG3'·'LG2'·'LG1'로 따로 두고 화면에는 불멸·전설·명예로 보임
const LEG_TIER = typeof LEGEND_GR !== 'undefined' ? LEGEND_GR : { 3:{ name:'불멸', tag:'불멸', cap:99, color:'#c9a227' }, 2:{ name:'전설', tag:'전설', cap:95, color:'#8b5cf6' }, 1:{ name:'명예', tag:'명예', cap:90, color:'#2f7d6b' }, 0:{ name:'영웅', tag:'영웅', cap:85, color:'#1f4fa8' } };
[3, 2, 1, 0].filter(n => LEG_TIER[n]).forEach(n => { LETTER['LG' + n] = { color: LEG_TIER[n].color, name: LEG_TIER[n].tag }; });
const CARD_LEG = [];
(function buildLegend(){
  let raw = []; try{ raw = typeof legendCards === 'function' ? legendCards() : []; }catch(e){}
  raw.forEach(c => {
    try{
      if(!c || !c.id || !c.pid || !(c.year > 1900) || !c.name || CARD[c.id] || !LEG_TIER[c.lgr]) return;
      const intro = (typeof legendPlayer === 'function' && (legendPlayer(c.pid) || {}).intro) || '';
      const row = c.kind === 'b' ? [c.id, c.name, 0, c.pos, (c.alt || []).join('/'), 'L', c.hand, c.con, c.pow, c.eye, c.spd, c.def, c.aggr, c.st.G, c.st.PA, c.st.AVG, c.st.HR, c.st.RBI, c.st.SB, c.st.OBP, c.st.SLG, c.st.OPS]
        : [c.id, c.name, 0, c.starter ? 1 : 0, c.role, 'L', c.hand, c.vel, c.ctl, c.stf, c.sta, (c.pitches || []).slice(1).join(''), c.st.G, c.st.IP, c.st.W, c.st.L, c.st.SV, c.st.HLD, c.st.SO, c.st.ERA, c.st.WHIP];
      const x = { pid:String(c.pid), year:c.year, name:`${c.year} ${c.name}`, more:{ leg:true, lgr:c.lgr, intro, cur:c.team, teamKo:c.teamKo } };
      const k = c.kind === 'b' ? mkBatCard(row, c.teamKo || c.team, x) : mkPitCard(row, c.teamKo || c.team, x);
      k.letter = 'LG' + c.lgr; k.sign = ''; k.grade = LEG_TIER[c.lgr].tag;
      CARD[c.id] = k; CARD_LEG.push(c.id);
    }catch(e){}
  });
})();
Object.keys(CARD).forEach(id => { (CARD_BY_PID[CARD[id].pid] || (CARD_BY_PID[CARD[id].pid] = [])).push(id); });
const SEASON_YEARS = [...new Set(CARD_SEASON.map(id => CARD[id].year))].sort((a, b) => b - a);
const cardOf = id => CARD[id] || null;
const grName = g => GRADE[g] ? GRADE[g].name : '';
const POS_KO = p => ({ SP:'선발 투수', RP:'불펜 투수', OF:'외야수' })[p] || POS[p] || p;
// 카드 한 줄 이름: "KIA 김도영 (3루수, 레전드)"
//   연도 카드는 "2023 오스틴"처럼 연도가 이름 앞에 붙음. 2026 카드는 그대로 두되, 같은 선수의 다른 연도 카드를 가졌거나 force(자세히 볼 때)면 "2026 오스틴"
const cardName = (c, force) => !c ? '' : c.year === KBO_YEAR && !c.fic && (force || ownsOtherYear(c)) ? `${c.year} ${c.pname || c.name}` : c.name;
const ownsOtherYear = c => !!CLUB && !!c.pid && (CARD_BY_PID[c.pid] || []).some(x => x !== c.id && CLUB.cards[x]);
const cardLabel = (c, withGr = true, force) => c ? `${c.fic ? '가상 유망주' : c.team} ${cardName(c, force)} (${POS_KO(c.pos)}${withGr ? `, ${cardGrade(c)}` : ''})` : '';
// "SS등급"처럼 글자 등급. 레전드 카드는 "전설 등급"처럼 (12-24: 전설 옆에 레전드를 또 쓰지 않음)
const cardGrade = c => c ? c.leg ? `${c.grade} 등급` : `${c.grade || c.letter || ''}등급` : '';
// 강화를 더한 능력치. 등급 최고값을 넘지 않음
const UP_STATS = { b:['con', 'pow', 'eye'], p:['ctl', 'stf'] };
function cardStats(c, lv = 0){
  const cap = cardCap(c), o = {};
  if(c.kind === 'b') ['con', 'pow', 'eye', 'spd', 'def'].forEach(k => { o[k] = Math.min(cap, c[k] + (UP_STATS.b.includes(k) ? lv * 2 : lv >= 3 ? 1 : 0)); });
  else { o.ctl = Math.min(cap, c.ctl + lv * 2); o.stf = Math.min(cap, c.stf + lv * 2); o.vel = c.vel + Math.floor(lv / 2); o.sta = c.sta; }
  return o;
}
// 종합 점수 (카드 정렬과 그림의 큰 숫자)
function cardOvr(c, lv = 0){
  const s = cardStats(c, lv);
  return c.kind === 'b' ? Math.round(s.con * 0.28 + s.pow * 0.28 + s.eye * 0.18 + s.spd * 0.12 + s.def * 0.14)
    : Math.round(s.ctl * 0.38 + s.stf * 0.42 + (s.vel - 120) * 0.6);
}
// 글자 등급 D~SS에 +와 -까지 (사용자 요청 12-22). 뽑기 확률·값은 GRADE(레전드·에픽·레어·일반)를 그대로 씀
//   레전드 SS, 에픽 S, 레어 A, 일반은 능력 순으로 B·C·D. 같은 글자 안에서 능력이 위쪽 1/3이면 +, 아래쪽 1/3이면 -
(function letters(){
  const band = (ids, letters) => {
    const v = ids.slice().sort((a, b) => cardOvr(CARD[b]) - cardOvr(CARD[a])), n = v.length, k = letters.length * 3;
    v.forEach((id, i) => { const step = Math.min(k - 1, Math.floor(i * k / n)), c = CARD[id];
      c.letter = letters[Math.floor(step / 3)]; c.sign = ['+', '', '-'][step % 3]; c.grade = c.letter + c.sign; });
  };
  // 기본 카드(2026·가상 유망주) 288장은 따로 계산 (시즌별·레전드 카드가 있어도 글자 등급이 바뀌지 않음). 시즌별 카드와 레전드 카드도 각각 따로
  [CARD_IDS, CARD_SEASON].forEach(pool => ['b', 'p'].forEach(kind => [['L', ['SS']], ['E', ['S']], ['R', ['A']], ['N', ['B', 'C', 'D']]].forEach(([g, ls]) => band(pool.filter(id => CARD[id].gr === g && CARD[id].kind === kind), ls))));
})();
// 영웅 카드 (12-24 사용자: "불멸, 전설, 명예, 영웅 이렇게 하자"): 레전드의 가장 낮은 등급(lgr 0, 'LG0').
//   은퇴 레전드가 아닌 지금 선수의 지난 시즌 카드(kbo-history.js) 가운데 SS·S 등급(gr L·E) 시즌에서 선수마다 종합 능력이 가장 높은 시즌 하나.
//   기록은 그 시즌 카드 그대로. 능력치는 영웅 최고값(85)까지로 맞춘 뒤 HERO_DROP만큼 낮춤(아래). id는 'H-' + 시즌 카드 id
//   능력 계산(cardOvr)이 쓰는 값이 정해진 뒤라 글자 등급 매김(letters) 다음에 둠
const HERO_DROP = 6;
(function buildHero(){
  const T = LEG_TIER[0]; if(!T) return;
  const best = new Map();
  CARD_SEASON.forEach(id => { const c = CARD[id]; if(!c || c.leg || (c.gr !== 'L' && c.gr !== 'E')) return; const p = best.get(c.pid); if(!p || cardOvr(c) > cardOvr(p)) best.set(c.pid, c); });
  best.forEach(s => {
    const id = 'H-' + s.id; if(CARD[id]) return;
    const now = CARD[s.pid], k = { ...s, id, leg:true, lgr:0, gr:'L', letter:'LG0', sign:'', grade:T.tag, teamKo:s.team, cur: now && now.team || s.team,
      intro:`${s.year}년 ${s.team}에서 뛴 시즌입니다. 이 게임에 실린 ${s.pname} 선수의 지난 시즌 가운데 종합 능력이 가장 높은 해입니다.` };
    (s.kind === 'b' ? ['con', 'pow', 'eye', 'spd', 'def'] : ['ctl', 'stf']).forEach(f => { if(k[f] > T.cap) k[f] = T.cap; });
    // 12-24 사용자: 영웅은 '명예보다 낮게' → 타격(컨택·파워·선구안)·투구(제구·구위)를 HERO_DROP만큼 낮춤 (평균 종합 67 → 62쯤, 명예 평균 64보다 아래)
    (s.kind === 'b' ? ['con', 'pow', 'eye'] : ['ctl', 'stf']).forEach(f => { k[f] = Math.max(20, k[f] - HERO_DROP); });
    CARD[id] = k; CARD_LEG.push(id); (CARD_BY_PID[k.pid] || (CARD_BY_PID[k.pid] = [])).push(id);
  });
})();
// 카드가 그 자리를 볼 수 있는지 (지명타자는 누구나)
const canPlay = (c, pos) => !!c && c.kind === 'b' && (pos === 'DH' || c.pos === pos || (c.alt || []).includes(pos) || (pos === 'OF' && ['LF', 'CF', 'RF'].includes(c.pos)));
// 기록 한 줄 (연도 카드는 그 연도 기록). 비어 있는 칸은 "확인 안 됨"
const f3v = (x, est) => x == null ? '확인 안 됨' : (est ? '약 ' : '') + Number(x).toFixed(3).replace(/^0/, '');
const f2v = x => x == null ? '확인 안 됨' : Number(x).toFixed(2);
const nv = x => x == null ? '확인 안 됨' : String(x);
function cardRecord(c){
  if(!c) return '';
  if(!c.st) return c.fic ? '가상 유망주라 실제 기록이 없습니다.' : c.year ? `${c.year} 기록 확인 안 됨.` : '';
  const s = c.st, y = c.year || KBO_YEAR;
  return c.kind === 'b' ? `${y} 기록: ${nv(s.G)}경기, 타율 ${f3v(s.AVG)}, 홈런 ${nv(s.HR)}, 타점 ${nv(s.RBI)}, 도루 ${nv(s.SB)}, OPS ${f3v(s.OPS, (c.estK || []).includes('OPS'))}.`
    : `${y} 기록: ${nv(s.G)}경기 ${nv(s.IP)}이닝, ${nv(s.W)}승 ${nv(s.L)}패${s.SV ? ` ${s.SV}세이브` : ''}${s.HLD ? ` ${s.HLD}홀드` : ''}, 삼진 ${nv(s.SO)}, 평균자책점 ${f2v(s.ERA)}, WHIP ${f2v(s.WHIP)}.`;
}
function cardStatText(c, lv = 0){
  const s = cardStats(c, lv);
  return c.kind === 'b' ? `컨택 ${s.con}, 파워 ${s.pow}, 선구안 ${s.eye}, 스피드 ${s.spd}, 수비 ${s.def}`
    : `구속 ${s.vel}킬로미터, 제구 ${s.ctl}, 구위 ${s.stf}, ${c.starter ? '선발' : '불펜'} 체력 ${s.sta}, 구종 ${c.pitches.map(t => PITCH[t] ? PITCH[t].name : t).join('·')}`;
}

/* ---------- 코인 ---------- */
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
// 코인 버는 양 (12-22 사용자: 너무 짜다 → 묶음 팩을 내 구단 경기 대여섯 번이면 살 수 있게 올림)
const COIN_RULE = { onlineWin:500, onlineOther:200, clubWin:400, clubOther:150, soloWin:150, soloOther:50, soloMax:10, mini:40, miniMax:10, daily:300, start:1000 };
function coinState(){
  let c = ls.get('bb_coin', null);
  if(!c || typeof c.n !== 'number'){ const tm = typeof TEST !== 'undefined' && TEST, n0 = tm ? TEST_COIN : COIN_RULE.start; c = { n: n0, day:'', solo:0, mini:0, seen:[], log:[{ at:Date.now(), d:n0, t: tm ? '시험 모드 코인' : '처음 시작 선물' }] }; ls.set('bb_coin', c); }
  return c;
}
const coins = () => coinState().n;
function coinAdd(d, why){
  const c = coinState(); c.n = Math.max(Math.min(0, c.n), Math.round(c.n + d));   // 트레이드 시장 값을 못 낸 몫(0보다 작음)은 번 코인으로 먼저 갚음
  c.log = [{ at:Date.now(), d:Math.round(d), t:why }, ...(c.log || [])].slice(0, 40);
  ls.set('bb_coin', c); return c.n;
}
// 하루 첫 접속 선물: 그날 처음이면 50코인. 돌려주는 값: 받았으면 안내 문장
function coinDaily(){
  const c = coinState(), t = todayKey();
  if(c.day === t) return '';
  c.day = t; c.solo = 0; c.mini = 0; ls.set('bb_coin', c);
  coinAdd(COIN_RULE.daily, '오늘 첫 접속');
  return `오늘 첫 접속 선물로 ${COIN_RULE.daily}코인을 받았습니다.`;
}
// 혼자 하기에서 이김 (하루 5번까지). 돌려주는 값: 안내 문장
// 혼자 하기·내 구단 경기가 끝남: 이기면 더, 지거나 비겨도 조금 (둘을 합쳐 하루 soloMax번까지)
function coinSolo(res = 'W', club = false, name = ''){
  coinDaily();
  const c = coinState();
  if(c.solo >= COIN_RULE.soloMax) return `오늘 경기 코인은 ${COIN_RULE.soloMax}번 모두 받았습니다. 내일 다시 받습니다.`;
  c.solo++; ls.set('bb_coin', c);
  const win = res === 'W', d = club ? (win ? COIN_RULE.clubWin : COIN_RULE.clubOther) : (win ? COIN_RULE.soloWin : COIN_RULE.soloOther);
  const n = coinAdd(d, `${name || (club ? '내 구단 경기' : '혼자 하기')} ${win ? '승리' : res === 'L' ? '패배' : '무승부'}`);
  return `${win ? '승리' : '경기'} 코인 ${d}개를 받았습니다 (오늘 ${c.solo}/${COIN_RULE.soloMax}번째). 가진 코인 ${n}.`;
}
function coinMini(){
  coinDaily(); clubFire('mini');
  const c = coinState();
  if(c.mini >= COIN_RULE.miniMax) return '';
  c.mini++; ls.set('bb_coin', c);
  const n = coinAdd(COIN_RULE.mini, '미니게임');
  return `미니게임 코인 ${COIN_RULE.mini}개를 받았습니다 (오늘 ${c.mini}/${COIN_RULE.miniMax}번째). 가진 코인 ${n}.`;
}
// 온라인 대전이 끝남: 이기면 onlineWin, 지거나 비기면 onlineOther (같은 경기는 한 번만)
function coinOnline(id, res){
  coinDaily();
  const c = coinState();
  if((c.seen || []).includes(id)) return '';
  c.seen = [id, ...(c.seen || [])].slice(0, 30); ls.set('bb_coin', c);
  const d = res === 'W' ? COIN_RULE.onlineWin : COIN_RULE.onlineOther, n = coinAdd(d, res === 'W' ? '온라인 대전 승리' : res === 'L' ? '온라인 대전 패배' : '온라인 대전 무승부');
  return `온라인 대전 코인 ${d}개를 받았습니다. 가진 코인 ${n}.`;
}

/* ---------- 육성 · 리그 · 업적으로 받는 코인 (장부 방식) ----------
   저장에 남은 기록으로 "지금까지 받을 코인 합계"를 자리(키)마다 셈하고, 이미 준 만큼(coin.paid[키])을 빼고 줌.
   그래서 예전에 한 것도 처음 한 번 계산해 주고(소급), 그 뒤로는 늘어난 만큼만 줌. 같은 기록으로 두 번 받지 않음 */
const COIN_PLAY = {
  cr:{ g:30, h:8, hr:30, sb:8, w:60, sv:40, hd:25 },        // 육성 1군 (경기·안타·홈런·도루·승·세이브·홀드)
  mi:{ g:15, h:3, hr:12, w:25, sv:15 },                         // 육성 퓨처스리그
  aw:[[/한국시리즈 MVP$/, 300], [/MVP$/, 500], [/신인왕$/, 300], [/골든글러브$/, 200], [/올스타전 MVP$/, 100], [/홈런 더비 우승$/, 100], [/왕$|1위$|최다 안타$/, 150]],
  champ:500, lgWin:40, lgFirst:500, lgChamp:1000, badge:100, badgeBig:300,
};
const BADGE_BIG = ['champ', 'mvp', 'hof', 'perfect', 'nohit', 'cycle'];
const awardCoin = a => { const m = COIN_PLAY.aw.find(([re]) => re.test(a)); return m ? m[1] : 0; };
const badgeCoin = B => Object.keys(B || {}).reduce((t, id) => { const b = typeof badgeOf === 'function' ? badgeOf(id) : null; return t + (BADGE_BIG.includes(id) ? COIN_PLAY.badgeBig : b && b.coin != null ? b.coin : COIN_PLAY.badge); }, 0);   // 새 배지는 BADGES_MORE의 coin(50)
// 저장마다 바뀌지 않는 번호 (처음 볼 때 붙여 저장)
function saveCid(L, src){
  if(!L.cid){ L.cid = Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); try{ ls.set(src === 'career' ? 'bb_career' : 'bb_league', L); }catch(e){} }
  return L.cid;
}
// 지금 기록에서 받을 코인: [{ k:키, v:합계, t:이름 }]
function coinLedger(){
  const out = [], add = (k, v, t) => { if(v > 0) out.push({ k, v: Math.round(v), t }); };
  const peek = src => { try{ return typeof peekL === 'function' ? peekL(src) : null; }catch(e){ return null; } };
  const C = peek('career');
  if(C && C.career){
    const c = C.career, id = saveCid(C, 'career') + ':' + c.id, p = (typeof badgeMe === 'function' ? badgeMe(C) : null) || c.p || {};
    const pit = p.pos === 'P', cs = p.cs || {}, ss = c.where === 'minor' ? {} : p.ss || {}, tot = k => (cs[k] || 0) + (ss[k] || 0), R = COIN_PLAY.cr;
    add(`cr:${id}:1`, tot('g') * R.g + (pit ? tot('w') * R.w + tot('sv') * R.sv + tot('hd') * R.hd : tot('h') * R.h + tot('hr') * R.hr + tot('sb') * R.sb), '선수 육성 1군 경기와 성적');
    const m = c.minor || {}, M = COIN_PLAY.mi;
    add(`cr:${id}:mi${C.season}`, (m.g || 0) * M.g + (pit ? (m.w || 0) * M.w + (m.sv || 0) * M.sv : (m.h || 0) * M.h + (m.hr || 0) * M.hr), '선수 육성 퓨처스리그');
    add(`cr:${id}:aw`, (p.awards || []).reduce((t, a) => t + awardCoin(a), 0) + (c.ksWins || []).length * COIN_PLAY.champ, '선수 육성 수상과 우승');
    add(`cr:${id}:bd`, badgeCoin(c.badges), '선수 육성 업적 배지');
  }
  const L = peek('league');
  if(L && L.teams && L.my){
    const id = saveCid(L, 'league');
    (L.history || []).forEach(h => { const y = h.my || {}; add(`lg:${id}:s${h.season}`, (y.w || 0) * COIN_PLAY.lgWin + (y.rank === 1 ? COIN_PLAY.lgFirst : 0) + (h.champ === L.my ? COIN_PLAY.lgChamp : 0), '리그 우리 팀 성적'); });
    const T = L.teams[L.my] || {};
    add(`lg:${id}:s${L.season}`, (T.w || 0) * COIN_PLAY.lgWin + (L.phase === 'done' && L.champ === L.my ? COIN_PLAY.lgChamp : 0), '리그 우리 팀 성적');
    add(`lg:${id}:bd`, badgeCoin(L.badges), '리그 업적 배지');
  }
  return out;
}
// 장부를 맞춤: 늘어난 만큼 코인을 줌. 돌려주는 값: { n:받은 코인, lines:[안내] }
function coinSync(){
  const c = coinState(), paid = c.paid || (c.paid = {}), got = {};
  let n = 0;
  coinLedger().forEach(x => { const d = x.v - (paid[x.k] || 0); if(d > 0){ paid[x.k] = x.v; n += d; got[x.t] = (got[x.t] || 0) + d; } });
  const lines = [];
  // 처음 한 번: 이 기기에 남은 온라인 대전·미니게임 기록도 계산해 줌 (오늘 이미 받은 몫은 뺌)
  if(!c.retro){
    c.retro = Date.now();
    let on = 0; try{ const vs = ls.get('bb_rkvs', {}) || {}; Object.values(vs).forEach(o => { on += (o.w || 0) * COIN_RULE.onlineWin + ((o.l || 0) + (o.d || 0)) * COIN_RULE.onlineOther; }); }catch(e){}
    const paidOn = (c.log || []).filter(x => /^온라인 대전/.test(x.t)).reduce((t, x) => t + x.d, 0);
    on = Math.max(0, on - paidOn);
    let mi = 0; try{ Object.values(ls.get('bb_mini', {}) || {}).forEach(r => { mi += (r && r.plays || 0) * COIN_RULE.mini; }); }catch(e){}
    mi = Math.max(0, mi - (c.log || []).filter(x => x.t === '미니게임').reduce((t, x) => t + x.d, 0));
    if(on){ got['예전 온라인 대전'] = on; n += on; }
    if(mi){ got['예전 미니게임'] = mi; n += mi; }
    ls.set('bb_coin', c);
    if(n){ coinAdd(n, '이때까지 한 기록'); lines.push(`이때까지 한 기록으로 ${n}코인을 받았습니다. ${Object.entries(got).map(([t, v]) => `${t} ${v}`).join(', ')}. 가진 코인 ${coins()}개.`); }
    return { n, lines };
  }
  ls.set('bb_coin', c);
  if(n){ coinAdd(n, Object.keys(got).join(', ')); lines.push(`${Object.entries(got).map(([t, v]) => `${t} ${v}코인`).join(', ')}을 받았습니다. 가진 코인 ${coins()}개.`); }
  return { n, lines };
}

/* ---------- 내 구단 저장 ---------- */
const CLUB_KEY = 'bb_club';
const CLUB_COLORS = [['파랑', '#3b82f6'], ['빨강', '#ef4444'], ['주황', '#f97316'], ['노랑', '#facc15'], ['초록', '#22c55e'], ['청록', '#14b8a6'], ['하늘', '#38bdf8'], ['보라', '#8b5cf6'], ['분홍', '#ec4899'], ['회색', '#94a3b8']];
const clubColorName = hex => (CLUB_COLORS.find(c => c[1] === hex) || ['색'])[0];
const CLUB_POS = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
let CLUB = null;
/* ---------- 같은 선수는 명단에 한 명만 (pid로 판단: 2026 카드와 2023 카드는 같은 선수) ---------- */
const rosterIds = () => CLUB ? [...CLUB.bat.map(b => b.id), ...CLUB.bench, ...CLUB.pit].filter(Boolean) : [];
// id 카드와 같은 선수인 명단 카드 (id 자신과 except로 준 카드는 뺌). 없으면 null
function pidClash(id, except){
  const c = CARD[id], sib = c && CARD_BY_PID[c.pid];
  if(!sib || sib.length < 2) return null;
  return rosterIds().find(x => x !== id && x !== except && CARD[x] && CARD[x].pid === c.pid) || null;
}
/* 레전드 카드 편성 제한 (사용자 확인 전 임시 값): 레전드 카드는 능력이 일반 카드보다 훨씬 세서(컴퓨터끼리 200경기: 레전드로만 짠 팀이 SS·S 팀에 200승 0패)
   명단(타순 9 + 후보 + 투수) 전체에서 3명까지, 그 가운데 불멸은 1명까지. 이 줄을 바꾸면 화면 글과 확인이 함께 바뀜 */
const LEG_MAX = 3, LEG_MAX_TOP = 1;
const LEG_RULE = `레전드 카드는 명단에 ${LEG_MAX}명까지, 그 가운데 불멸은 ${LEG_MAX_TOP}명까지 넣을 수 있습니다.`;
// id 카드를 명단에 넣을 때 레전드 제한에 걸리면 이유 글. except: 그 자리에서 빠지는 카드. 괜찮으면 ''
function legBlock(id, except){
  const c = CARD[id]; if(!c || !c.leg) return '';
  const cur = rosterIds().filter(x => x !== id && x !== except && CARD[x] && CARD[x].leg);
  if(cur.length >= LEG_MAX) return `${cardName(c, 1)} 카드를 넣을 수 없습니다. ${LEG_RULE} 이미 ${cur.map(x => cardName(CARD[x], 1)).join(', ')}이(가) 있습니다.`;
  { const t = cur.filter(x => CARD[x].lgr === 3); if(c.lgr === 3 && t.length >= LEG_MAX_TOP) return `${cardName(c, 1)} 카드를 넣을 수 없습니다. 불멸 카드는 명단에 ${LEG_MAX_TOP}명까지입니다. 이미 ${t.map(x => cardName(CARD[x], 1)).join(', ')}이(가) 있습니다.`; }
  return '';
}
// 레전드를 세며 고르는 도우미 (자동 배치·고치기용): ok(id)가 참이면 add(id)로 셈에 넣음
function legCounter(){ let n = 0, top = 0; return { ok: id => { const c = CARD[id]; return !c || !c.leg || (n < LEG_MAX && (c.lgr !== 3 || top < LEG_MAX_TOP)); }, add: id => { const c = CARD[id]; if(c && c.leg){ n++; if(c.lgr === 3) top++; } } }; }
// 옛 저장에 같은 선수가 두 번 들어 있으면 고침: 앞 자리를 남기고, 뒤 자리는 가진 카드 가운데 같은 선수가 아닌 가장 좋은 카드로 (없으면 후보·투수는 비움). 고쳤으면 true
function clubFixRoster(){
  if(!CLUB || !Array.isArray(CLUB.bat) || !Array.isArray(CLUB.bench) || !Array.isArray(CLUB.pit)) return false;
  const seen = new Set(), lg = legCounter(), dupe = id => { const c = CARD[id]; if(!c) return false; if(seen.has(c.pid)) return true; if(!lg.ok(id)) return true; seen.add(c.pid); lg.add(id); return false; };
  let ch = false, own = null;
  const best = (kind, f) => { if(!own) own = Object.keys(CLUB.cards).filter(x => CARD[x]);
    return own.filter(x => CARD[x].kind === kind && !seen.has(CARD[x].pid) && lg.ok(x) && f(CARD[x])).sort((a, b) => cardOvr(CARD[b], CLUB.cards[b].lv) - cardOvr(CARD[a], CLUB.cards[a].lv))[0] || null; };
  CLUB.bat.forEach(b => { if(b.id && dupe(b.id)){ const pos = b.pos, n = best('b', c => canPlay(c, pos)) || best('b', () => true); b.id = n; if(n){ seen.add(CARD[n].pid); lg.add(n); } ch = true; } });
  const pit = []; CLUB.pit.forEach((id, i) => { if(id && dupe(id)){ const n = best('p', c => i === 0 ? c.starter : true) || best('p', () => true); ch = true; if(n){ seen.add(CARD[n].pid); lg.add(n); pit.push(n); } } else pit.push(id); });
  if(ch) CLUB.pit = pit;
  const bench = []; CLUB.bench.forEach(id => { if(id && dupe(id)){ ch = true; const n = best('b', () => true); if(n){ seen.add(CARD[n].pid); lg.add(n); bench.push(n); } } else bench.push(id); });
  if(ch) CLUB.bench = bench;
  return ch;
}
// 보장까지 남은 수가 늘어나지 않게: 보장이 50장·5팩이던 때의 셈에 늘어난 만큼(20장·5팩)을 한 번 더해 줌. 저장은 다음에 구단이 바뀔 때 (불러오기만 해서는 계정 저장과 달라지지 않게)
const clubRates2 = () => { if(CLUB && CLUB.rv !== 2){ CLUB.rv = 2; CLUB.pity = (CLUB.pity || 0) + 20; CLUB.legp = (CLUB.legp || 0) + 5; } };
function clubLoad(){ const c = ls.get(CLUB_KEY, null); CLUB = c && c.v === 1 && c.cards && Array.isArray(c.bat) ? c : null; clubRates2(); if(CLUB && Array.isArray(CLUB.bench) && Array.isArray(CLUB.pit) && clubFixRoster()) ls.set(CLUB_KEY, CLUB); clubRegister(); }
function clubSave(){ if(CLUB){ ls.set(CLUB_KEY, CLUB); clubRegister(); } }
// 팀 정보(teamInfo('club'))를 다른 화면에서도 쓰게 등록 (data.js TEAM_EXTRA)
function clubRegister(){ if(typeof TEAM_EXTRA !== 'undefined' && CLUB) TEAM_EXTRA.club = clubInfo(); }
const clubInfo = () => ({ key:'club', name: CLUB.name, short: CLUB.short, style:'balance', color: CLUB.color });
const rnd01 = () => Math.random();
const pickR = a => a[Math.floor(rnd01() * a.length)];
const rint01 = (a, b) => a + Math.floor(rnd01() * (b - a + 1));
// 카드 하나를 내 것으로 (계약은 20~40경기)
function clubGive(id){ if(!CLUB.cards[id]) CLUB.cards[id] = { lv:0, mat:0, got:Date.now(), ct: rint01(20, 40) }; }
// 처음 시작: 일반 카드로 기본 명단을 채워 줌 (자리마다 한 명, 후보 4명, 투수 5명)
// 처음 시작: 이름·줄인 이름·색을 정해 만들고, 선물 묶음 팩 3개(카드 30장)를 직접 열어 명단을 꾸림
const FREE_PACKS = 3;
function clubNew(o = {}){
  CLUB = { v:1, name: o.name || '내 구단', short: o.short || (o.name || '구단').slice(0, 3), color: o.color || CLUB_COLORS[0][1], made:Date.now(), rv:2, cards:{}, bat:[], bench:[], pit:[], free: FREE_PACKS,
    games:0, w:0, l:0, d:0, pity:0, nextMarket: MARKET_EVERY, st:{}, news:[], log:[], market:null, play:{ mode:'simple', unit:'pitch', inn:3, diff:1, first:1 } };
  CLUB.log.unshift(`${new Date().toLocaleDateString('ko-KR')} ${josa(CLUB.name, "을", "를")} 만들었습니다. 선물 카드팩 ${FREE_PACKS}개를 받았습니다.`);
  clubSave();
  return CLUB;
}
// 경기에 나갈 명단이 다 찼는지
const clubReady = () => !!CLUB && CLUB.bat.length === 9 && CLUB.bat.every(b => CARD[b.id]) && CLUB.pit.filter(id => CARD[id]).length >= 1;
// 선물 팩을 다 연 뒤 명단 만들기: 타자 13명·투수 5명이 모자라면 일반 카드를 더 주고, 자리마다 좋은 선수로 채움. 돌려주는 값: 안내 문장
function clubFinishSetup(){
  const own = Object.keys(CLUB.cards).filter(id => CARD[id]), nb = new Set(own.filter(id => CARD[id].kind === 'b').map(id => CARD[id].pid)).size, np = new Set(own.filter(id => CARD[id].kind === 'p').map(id => CARD[id].pid)).size, extra = [];
  const give = f => { const have = new Set(Object.keys(CLUB.cards).filter(x => CARD[x]).map(x => CARD[x].pid)), id = pickCard('N', c => !CLUB.cards[c.id] && !have.has(c.pid) && f(c)); if(id){ clubGive(id); extra.push(CARD[id].name); } };
  for(let i = nb; i < 13; i++) give(c => c.kind === 'b');
  for(let i = np; i < 5; i++) give(c => c.kind === 'p');
  if(!own.concat(Object.keys(CLUB.cards)).some(id => CARD[id] && CARD[id].kind === 'p' && CARD[id].starter)) give(c => c.kind === 'p' && c.starter);
  clubAutoFill();
  return `명단을 만들었습니다. 자리마다 가진 카드 가운데 가장 좋은 선수를 넣었습니다.${extra.length ? ` 자리가 모자라 낮은 등급 카드 ${extra.length}장(${extra.join(', ')})을 더 드렸습니다.` : ''} 편성에서 바꿀 수 있습니다.`;
}
clubLoad();

/* ---------- 뽑기 ---------- */
// 등급 하나 고르기. force: 'pity'(레전드) · 'rare'(레어 이상)
function rollGrade(force){
  if(force === 'pity') return 'L';
  const w = force === 'rare' ? GR_ORDER.slice(1) : GR_ORDER, tot = w.reduce((s, g) => s + GRADE[g].p, 0);
  let x = rnd01() * tot;
  for(const g of w){ x -= GRADE[g].p; if(x < 0) return g; }
  return w[w.length - 1];
}
const packFilter = pos => !pos ? () => true : pos === 'SP' ? c => c.kind === 'p' && c.starter : pos === 'RP' ? c => c.kind === 'p' && !c.starter
  : pos === 'OF' ? c => c.kind === 'b' && ['LF', 'CF', 'RF'].includes(c.pos) : c => c.kind === 'b' && c.pos === pos;
// 그 등급 카드 가운데 하나 (없으면 한 단계씩 낮춤)
function pickCard(gr, f){
  for(let i = GR_ORDER.indexOf(gr); i >= 0; i--){ const l = CARD_IDS.filter(id => CARD[id].gr === GR_ORDER[i] && f(CARD[id])); if(l.length) return pickR(l); }
  return pickR(CARD_IDS.filter(id => f(CARD[id])));
}
// 팩 열기: 코인을 내고 카드를 받음. 돌려주는 값: { cards:[{ id, dup, pity }], err }
function openPack(kind, pos, free){
  const P = PACKS[kind]; if(!P || !CLUB) return { err:'팩을 열 수 없습니다.' };
  if(!packOn(kind)) return { err:`${P.name}은 아직 카드가 없어 열 수 없습니다.` };
  if(free && P.extra) return { err:'선물 카드팩이 남아 있지 않습니다.' };
  if(free){ if(!(CLUB.free > 0) || kind !== 'ten') return { err:'선물 카드팩이 남아 있지 않습니다.' }; CLUB.free--; }
  else if(coins() < P.price) return { err:`코인이 모자랍니다. ${P.name}은 ${P.price}코인이고, 가진 코인은 ${coins()}입니다.` };
  if(kind === 'pos' && !PACK_POS.some(x => x[0] === pos)) return { err:'포지션을 먼저 고르세요.' };
  if(P.extra) return openExtraPack(kind, pos);
  if(!free) coinAdd(-P.price, `${P.name}${kind === 'pos' ? ` (${POS_KO(pos)})` : ''}`);
  const f = packFilter(kind === 'pos' ? pos : null), out = [];
  for(let i = 0; i < P.n; i++){
    CLUB.pity = (CLUB.pity || 0) + 1;
    let force = CLUB.pity >= PITY_N ? 'pity' : null;
    if(!force && kind === 'ten' && i === P.n - 1 && !out.some(x => x.gr !== 'N')) force = 'rare';
    const gr = rollGrade(force), id = pickCard(gr, f), c = CARD[id];
    if(c.gr === 'L') CLUB.pity = 0;
    const dup = !!CLUB.cards[id] || out.some(x => x.id === id);
    if(!dup) clubGive(id);
    out.push({ id, gr:c.gr, dup, pity: force === 'pity' });
  }
  CLUB.log.unshift(`${free ? '선물 ' : ''}${P.name}을 열어 ${out.map(x => `${CARD[x.id].name}(${CARD[x.id].grade})`).join(', ')}을 받았습니다.`);
  CLUB.log = CLUB.log.slice(0, 60);
  clubSave(); clubFire('pack', out.length);
  return { cards: out };
}
/* ---------- 레전드 팩 (12-23 사용자 요청: 확률로, 몇 번 열면 확정, 갖고 싶은 선수 3명은 두 배) ----------
   한 팩에 1장. 레전드 5%, 아니면 SS 2% · S 13% · A 80% (2026 카드와 시즌 카드에서 그 글자 등급 하나).
   9팩 연속 레전드가 없으면 10번째는 레전드 확정(CLUB.legp: 레전드 없이 연 팩 수). 기본 팩 SS 보장(CLUB.pity)과 따로 셈.
   레전드가 나오면 등급은 영웅 50% · 명예 30% · 전설 16% · 불멸 4% (2027-01-02에 낮춤. 그 전: 레전드 10%, 5팩째 확정, 45·30·19·6), 그 등급 안에서 같은 무게, 갖고 싶은 선수(CLUB.legWant, pid 3명까지)의 카드는 무게 2 */
const LEGP = { leg:5, let:[['SS', 2], ['S', 13], ['A', 80]], N:10, tier:[[0, 50], [1, 30], [2, 16], [3, 4]], want:3, wantW:2 };
const legWant = () => (CLUB && Array.isArray(CLUB.legWant) ? CLUB.legWant : []).filter(pid => CARD_LEG.some(id => CARD[id].pid === pid)).slice(0, LEGP.want);
const legLeft = () => Math.max(1, LEGP.N - (CLUB ? CLUB.legp || 0 : 0));   // 레전드 확정까지 남은 팩 (이번 팩 포함)
const wPick = list => { const tot = list.reduce((s, x) => s + x[1], 0); let r = rnd01() * tot; for(const x of list){ r -= x[1]; if(r < 0) return x[0]; } return list[list.length - 1][0]; };
// 레전드 카드 한 장: 등급(카드가 있는 등급만) → 그 안에서 갖고 싶은 선수는 두 배
function pickLegendCard(){
  const tiers = LEGP.tier.filter(([n]) => CARD_LEG.some(id => CARD[id].lgr === n)); if(!tiers.length) return null;
  const n = wPick(tiers), want = legWant();
  return wPick(CARD_LEG.filter(id => CARD[id].lgr === n).map(id => [id, want.includes(CARD[id].pid) ? LEGP.wantW : 1]));
}
// 레전드가 아닐 때: 2026 카드(가상 유망주 빼고)와 시즌 카드 가운데 그 글자 등급, 없으면 한 단계씩 낮춤
const LEGP_POOL = () => CARD_IDS.filter(id => !CARD[id].fic).concat(CARD_SEASON);
function pickLetterCard(L){
  const order = ['SS', 'S', 'A', 'B', 'C', 'D'], pool = LEGP_POOL();
  for(let i = order.indexOf(L); i < order.length; i++){ const l = pool.filter(id => CARD[id].letter === order[i]); if(l.length) return pickR(l); }
  return pickR(pool);
}
function rollLegendPack(){
  CLUB.legp = (CLUB.legp || 0) + 1;
  const forced = CLUB.legp >= LEGP.N, leg = forced || rnd01() * 100 < LEGP.leg, id = leg ? pickLegendCard() : null;
  if(id){ CLUB.legp = 0; return { id, forced }; }
  return { id: pickLetterCard(wPick(LEGP.let)), forced:false };
}
// 갖고 싶은 선수 고르기·빼기 (선수 단위, 3명까지). 돌려주는 값: 안내 문장
function legWantToggle(pid){
  if(!CLUB) return '';
  const nm = (CARD[CARD_LEG.find(id => CARD[id].pid === pid)] || {}).pname || '';
  if(!nm) return '그 선수는 레전드 카드가 없습니다.';
  const w = legWant();
  if(w.includes(pid)){ CLUB.legWant = w.filter(x => x !== pid); clubSave(); return `${nm} 선수를 갖고 싶은 선수에서 뺐습니다. ${CLUB.legWant.length}명 골랐습니다.`; }
  if(w.length >= LEGP.want) return `갖고 싶은 선수는 ${LEGP.want}명까지입니다. 먼저 한 명을 빼 주세요.`;
  CLUB.legWant = [...w, pid]; clubSave();
  return `${nm} 선수를 갖고 싶은 선수로 골랐습니다. 레전드가 나올 때 이 선수 카드가 나올 확률이 두 배입니다. ${CLUB.legWant.length}명 골랐습니다.`;
}
// 시즌 팩·레전드 팩. pos 자리에 연도(시즌 팩 연도 고르기). 돌려주는 값은 openPack과 같음
//   시즌 팩: 등급은 기본 팩과 같은 확률(GRADE.p)로 정하고, 그 등급의 시즌 카드(연도 무작위 또는 고른 연도) 가운데 하나. 그 등급이 없으면 한 단계씩 낮춤
//   레전드 팩: 위 rollLegendPack
function openExtraPack(kind, yr){
  const P = PACKS[kind];
  if(kind === 'seasonyr' && !SEASON_YEARS.includes(+yr)) return { err:'연도를 먼저 고르세요.' };
  if(coins() < P.price) return { err:`코인이 모자랍니다. ${P.name}은 ${P.price}코인이고, 가진 코인은 ${coins()}입니다.` };
  coinAdd(-P.price, kind === 'seasonyr' ? `${P.name} ${yr}` : P.name);
  let id, lp = false;
  if(kind === 'legend'){ const r = rollLegendPack(); id = r.id; lp = r.forced; }
  else {
    const pool = CARD_SEASON.filter(x => kind !== 'seasonyr' || CARD[x].year === +yr), gr = rollGrade();
    id = null;
    for(let i = GR_ORDER.indexOf(gr); i >= 0 && !id; i--){ const l = pool.filter(x => CARD[x].gr === GR_ORDER[i]); if(l.length) id = pickR(l); }
    if(!id) id = pickR(pool);
  }
  const c = CARD[id], dup = !!CLUB.cards[id];
  if(!dup) clubGive(id);
  CLUB.log.unshift(`${P.name}을 열어 ${c.name}(${c.grade})을 받았습니다.`); CLUB.log = CLUB.log.slice(0, 60);
  clubSave(); clubFire('pack', 1);
  return { cards:[{ id, gr:c.gr, dup, pity:lp, lp }] };
}
// 새 팩의 확률 안내 글 (화면에 밝힘)
const legTierText = () => [3, 2, 1, 0].map(n => { const k = CARD_LEG.filter(id => CARD[id].lgr === n).length; return k ? `${LEG_TIER[n].name} ${k}장` : ''; }).filter(Boolean).join(', ');
const extraOddsText = kind => kind === 'legend' ? `레전드 팩 확률: 레전드 ${LEGP.leg}%, SS등급 ${LEGP.let[0][1]}%, S등급 ${LEGP.let[1][1]}%, A등급 ${LEGP.let[2][1]}%. ${LEGP.N - 1}팩을 연달아 열어도 레전드가 없으면 ${LEGP.N}번째 팩은 레전드가 확정입니다. 레전드가 나오면 ${LEGP.tier.filter(([n]) => LEG_TIER[n]).map(([n, p]) => `${LEG_TIER[n].name} ${p}%`).join(', ')}이고, 그 등급 카드 가운데 하나를 받습니다. 갖고 싶은 선수로 고른 선수(${LEGP.want}명까지)의 카드는 다른 카드보다 나올 확률이 두 배입니다. 레전드 카드는 ${CARD_LEG.length}장(${legTierText()})입니다. SS·S·A 카드는 2026 카드와 시즌 카드에서 나옵니다.`
  : `${PACKS[kind].name} 확률: 등급은 기본 팩과 같습니다 (${GR_ORDER.slice().reverse().map(g => `${GRADE[g].name}등급 ${GRADE[g].p}%`).join(', ')}). 시즌 카드 ${CARD_SEASON.length}장 가운데 그 등급 카드 하나를 같은 확률로 받고, 그 등급이 없으면 한 단계 낮춥니다. SS등급 보장 셈에는 넣지 않습니다.`;
// 화면 한 줄용 (자세한 글은 extraOddsText)
const extraOddsShort = kind => kind === 'legend' ? `레전드 팩: 레전드 ${LEGP.leg}%, SS ${LEGP.let[0][1]}%, S ${LEGP.let[1][1]}%, A ${LEGP.let[2][1]}%, ${LEGP.N}팩째 확정.`: `시즌 팩: 기본 팩과 같음.`;
// 같은 카드: 강화 재료로 두거나 코인으로 바꿈
function dupKeep(id){ const o = CLUB.cards[id]; if(!o) return; o.mat = (o.mat || 0) + 1; clubSave(); }
function dupCoin(id){ const c = CARD[id]; coinAdd(GRADE[c.gr].dupe, `같은 카드 ${c.name}`); }
const pityLeft = () => Math.max(1, PITY_N - (CLUB ? CLUB.pity || 0 : 0));
const oddsText = () => `확률: ${GR_ORDER.slice().reverse().map(g => `${GRADE[g].name}등급 ${GRADE[g].p}%`).join(', ')}.`;

/* ---------- 강화 · 팔기 ---------- */
const upCost = id => { const c = CARD[id], o = CLUB.cards[id]; return GRADE[c.gr].up * ((o ? o.lv : 0) + 1); };
function upgrade(id, how){
  const c = CARD[id], o = CLUB.cards[id]; if(!c || !o) return '이 카드가 없습니다.';
  if(o.loan) return '빌린 카드는 강화할 수 없습니다.';
  if(o.lv >= UP_MAX) return `${c.name} 카드는 이미 가장 높은 ${UP_MAX}단계입니다.`;
  if(how === 'mat'){ if(!o.mat) return '강화 재료(같은 카드)가 없습니다.'; o.mat--; }
  else { const k = upCost(id); if(coins() < k) return `코인이 모자랍니다. ${k}코인이 듭니다.`; coinAdd(-k, `${c.name} 강화`); }
  o.lv++; clubSave(); clubFire('upgrade', id);
  return `${c.name} 카드를 ${o.lv}단계로 강화했습니다. ${cardStatText(c, o.lv)}.`;
}
const inRoster = id => !!CLUB && (CLUB.bat.some(b => b.id === id) || CLUB.bench.includes(id) || CLUB.pit.includes(id));
const sellPrice = id => GRADE[CARD[id].gr].dupe * (1 + (CLUB.cards[id] ? CLUB.cards[id].lv : 0));
function sellCard(id){
  if((CLUB.cards[id] || {}).loan) return '빌린 카드는 팔 수 없습니다.';
  if(inRoster(id)) return '명단에 든 선수는 팔 수 없습니다. 먼저 편성에서 빼 주세요.';
  const c = CARD[id], k = sellPrice(id);
  delete CLUB.cards[id]; delete CLUB.st[id]; clubSave(); coinAdd(k, `${c.name} 카드 팔기`); clubFire('sell', id);
  return `${c.name} 카드를 ${k}코인에 팔았습니다.`;
}
/* ---------- 안 쓰는 카드 쓰기 (12-23 사용자 요청: 다른 카드 강화 재료로, 같은 등급 여러 장을 모아 확률로 다음 등급) ----------
   고르는 단위는 '한 장'. 카드마다 쓸 수 있는 장수 = 모아 둔 같은 카드 재료(o.mat) + 카드 자신(명단 밖일 때). 재료를 먼저 쓰고, 다 쓰면 카드 자신이 사라짐.
   명단에 든 카드와 레전드 카드는 재료로 못 씀(명단 카드에 모아 둔 같은 카드 재료는 씀).
   강화 재료 값: 한 장에 그 등급 '같은 카드 코인'의 1.5배. 카드 자신을 쓸 때는 강화 단계만큼 '같은 카드 코인'을 더함(팔 때와 같은 셈이라 강화→재료로 코인이 불어나지 않음).
     강화 한 번에 드는 코인(upCost)에서 재료 값을 빼고 모자란 만큼만 코인. 한 번에 한 단계, 넘친 값은 돌려주지 않음(미리 알림).
   합성: 같은 등급 5장 → 확률로 한 등급 위 카드 1장. B·C·D→A 60%, A→S 40%, S→SS 25%, SS→레전드 20%.
     실패하면 넣은 등급 카드 1장이 나오고, 그 합성의 다음 확률이 10%p 오름(성공하면 처음으로). CLUB.synF에 셈(옛 저장은 0).
     레전드가 나오면 레전드 팩과 같은 등급 확률·갖고 싶은 선수 두 배(레전드 팩 확정 셈 CLUB.legp에는 넣지 않음). */
const MATX = { mul:1.5, syn:{ N:60, R:40, E:25, L:20 }, synUp:10, synN:5 };
const SYN_TO = { N:'R', R:'E', E:'L', L:'LEG' };
const SYN_NAME = { N:'B·C·D', R:'A', E:'S', L:'SS' };
const matAvail = (id, target) => { const c = CARD[id], o = CLUB && CLUB.cards[id]; if(!c || !o || c.leg || id === target) return 0; return (o.mat || 0) + (inRoster(id) || o.loan ? 0 : 1); };
const matUnit = id => Math.round(GRADE[CARD[id].gr].dupe * MATX.mul);
// 고른 것(sel: {카드: 장수}) → 한 장씩 [{id, whole(카드 자신), v(값)}]
function matItems(sel, target){
  const out = [];
  Object.entries(sel || {}).forEach(([id, k]) => { const av = matAvail(id, target); k = Math.min(+k || 0, av); if(!k) return; const o = CLUB.cards[id], mats = o.mat || 0;
    for(let i = 0; i < k; i++){ const whole = i >= mats; out.push({ id, whole, v: matUnit(id) + (whole ? GRADE[CARD[id].gr].dupe * (o.lv || 0) : 0) }); } });
  return out;
}
const matVal = (sel, target) => matItems(sel, target).reduce((s, x) => s + x.v, 0);
const matCount = sel => Object.values(sel || {}).reduce((s, k) => s + (+k || 0), 0);
// 쓸 카드를 실제로 없앰 (부른 쪽에서 clubSave)
function matUse(items){
  items.forEach(x => { const o = CLUB.cards[x.id]; if(!o) return; if(!x.whole) o.mat = Math.max(0, (o.mat || 0) - 1); else { delete CLUB.cards[x.id]; delete CLUB.st[x.id]; } });
}
// 사라지는 카드를 사람이 읽을 글로 ("오스틴, 김도영 재료 1장, 문보경(2단계)")
function matText(items, cap){
  const by = {}; items.forEach(x => { const b = by[x.id] || (by[x.id] = { m:0, w:false }); if(x.whole) b.w = true; else b.m++; });
  const l = Object.entries(by).map(([id, b]) => { const c = CARD[id], lv = (CLUB.cards[id] || {}).lv || 0; return { n: b.m + (b.w ? 1 : 0), t: [b.w ? `${c.name}${lv ? `(${lv}단계)` : ''}` : '', b.m ? `${c.name} 재료 ${b.m}장` : ''].filter(Boolean).join(', ') }; });
  if(!cap || l.length <= cap) return l.map(x => x.t).join(', ');
  const shown = l.slice(0, cap), rest = items.length - shown.reduce((s, x) => s + x.n, 0);
  return `${shown.map(x => x.t).join(', ')} 외 ${rest}장 (모두 ${items.length}장)`;
}
const matUpgraded = items => [...new Set(items.filter(x => x.whole && (CLUB.cards[x.id] || {}).lv > 0).map(x => x.id))];
function matPlan(target, sel){
  const need = upCost(target), items = matItems(sel, target), v = items.reduce((s, x) => s + x.v, 0);
  return { need, v, items, coin: Math.max(0, need - v), over: Math.max(0, v - need) };
}
function upgradeWith(target, sel){
  const c = CARD[target], o = CLUB && CLUB.cards[target]; if(!c || !o) return { err:'이 카드가 없습니다.' };
  if(o.loan) return { err:'빌린 카드는 강화할 수 없습니다.' };
  if(o.lv >= UP_MAX) return { err:`${c.name} 카드는 이미 가장 높은 ${UP_MAX}단계입니다.` };
  const P = matPlan(target, sel); if(!P.items.length) return { err:'재료로 쓸 카드를 먼저 골라 주세요.' };
  if(P.items.length !== matCount(sel)) return { err:'고른 카드 가운데 지금 쓸 수 없는 카드가 있습니다. 다시 골라 주세요.' };
  if(coins() < P.coin) return { err:`코인이 모자랍니다. 재료 말고 ${P.coin}코인이 더 듭니다. 가진 코인은 ${coins()}입니다.` };
  const used = matText(P.items, 6);
  matUse(P.items); o.lv++;
  CLUB.log.unshift(`${used}을(를) 재료로 써서 ${c.name} 카드를 ${o.lv}단계로 강화했습니다.`); CLUB.log = CLUB.log.slice(0, 60);
  clubSave();
  if(P.coin) coinAdd(-P.coin, `${c.name} 강화 (재료 카드 함께)`);
  clubFire('upgrade', target);
  return { msg:`${c.name} 카드를 ${o.lv}단계로 강화했습니다. 쓴 카드: ${used}.${P.coin ? ` 코인 ${P.coin}개를 더 썼습니다.` : ''} ${cardStatText(c, o.lv)}.`, lv:o.lv };
}
// 합성
const synRate = g => Math.min(100, MATX.syn[g] + MATX.synUp * ((CLUB && CLUB.synF || {})[g] || 0));
const synGrOf = id => CARD[id] && !CARD[id].leg ? CARD[id].gr : null;
function pickGrCard(gr){ const l = LEGP_POOL().filter(id => CARD[id].gr === gr); return l.length ? pickR(l) : null; }
function synthesize(g, sel){
  if(!SYN_TO[g] || !CLUB) return { err:'합성할 등급을 먼저 골라 주세요.' };
  const items = matItems(sel, null);
  if(items.length !== matCount(sel) || items.length !== MATX.synN) return { err:`같은 등급 카드 ${MATX.synN}장을 골라 주세요. 지금 ${items.length}장입니다.` };
  if(items.some(x => synGrOf(x.id) !== g)) return { err:`${SYN_NAME[g]}등급 카드만 넣을 수 있습니다.` };
  const rate = synRate(g), ok = rnd01() * 100 < rate, used = matText(items, 6);
  let id = ok ? (g === 'L' ? pickLegendCard() : pickGrCard(SYN_TO[g])) : pickGrCard(g);
  if(!id) return { err:'나올 카드가 없어 합성할 수 없습니다.' };
  matUse(items);
  CLUB.synF = CLUB.synF || {}; CLUB.synF[g] = ok ? 0 : (CLUB.synF[g] || 0) + 1;
  const c = CARD[id], dup = !!CLUB.cards[id];
  if(!dup) clubGive(id);
  CLUB.log.unshift(`${used}을(를) 합성해 ${ok ? '성공! ' : ''}${c.name}(${c.grade}) 카드가 나왔습니다.`); CLUB.log = CLUB.log.slice(0, 60);
  clubSave(); clubFire('syn', id);
  return { ok, rate, g, next: synRate(g), used, cards:[{ id, gr:c.gr, dup, syn: ok ? 'ok' : 'fail' }] };
}
// 카드가 명단에서 빠질 때 (이적·트레이드·계약 끝): 빈자리는 가진 카드로, 없으면 일반 카드를 새로 데려와 채움
function clubDrop(id, inId){
  const c = CARD[id]; delete CLUB.cards[id]; delete CLUB.st[id];
  const fill = (kind, f) => {
    if(inId && CARD[inId] && CARD[inId].kind === kind && !inRoster(inId) && !pidClash(inId, id) && !legBlock(inId, id) && CLUB.cards[inId] && f(CARD[inId])) return inId;
    const own = Object.keys(CLUB.cards).filter(x => CARD[x] && CARD[x].kind === kind && !inRoster(x) && !pidClash(x, id) && !legBlock(x, id) && f(CARD[x])).sort((a, b) => cardOvr(CARD[b], CLUB.cards[b].lv) - cardOvr(CARD[a], CLUB.cards[a].lv));
    if(own.length) return own[0];
    const nw = pickCard('N', x => x.kind === kind && !CLUB.cards[x.id] && !pidClash(x.id, id) && f(x)); clubGive(nw);
    CLUB.log.unshift(`빈자리를 채우려고 ${CARD[nw].name} 선수(${CARD[nw].grade}등급)를 데려왔습니다.`);
    return nw;
  };
  const bi = CLUB.bat.findIndex(b => b.id === id);
  if(bi >= 0){ const pos = CLUB.bat[bi].pos; CLUB.bat[bi].id = fill('b', x => canPlay(x, pos)) || fill('b', () => true); }
  const ki = CLUB.bench.indexOf(id); if(ki >= 0) CLUB.bench[ki] = fill('b', () => true);
  const pi = CLUB.pit.indexOf(id); if(pi >= 0) CLUB.pit[pi] = fill('p', x => pi === 0 ? x.starter : true) || fill('p', () => true);
  return c;
}

/* ---------- 경기용 명단 ---------- */
const stOf = id => (CLUB && CLUB.st[id]) || {};
const outNow = id => { const s = stOf(id); return (s.inj || 0) > 0 || (s.sus || 0) > 0; };
const cardFormOf = id => { const s = stOf(id); return s.form && s.form.n > 0 ? s.form.d : 0; };
function playerFromCard(id, pos){
  const c = CARD[id], lv = (CLUB.cards[id] || {}).lv || 0, s = cardStats(c, lv), f = cardFormOf(id), adj = (v, k) => Math.max(15, Math.min(99, v + (UP_STATS[c.kind].includes(k) ? f : 0)));
  if(c.kind === 'b'){
    const off = pos !== 'DH' && !canPlay(c, pos);   // 낯선 자리면 수비가 떨어짐
    return { id, name: c.pname || c.name, pos, hand: c.hand === 'L' ? 'L' : 'R', con: adj(s.con, 'con'), pow: adj(s.pow, 'pow'), eye: adj(s.eye, 'eye'), spd: s.spd, def: off ? Math.max(15, s.def - 15) : s.def, aggr: c.aggr || 50, cond:0 };
  }
  const g = Math.round((s.stf + s.ctl) / 2);
  return { id, name: c.pname || c.name, pos:'P', hand: c.hand === 'L' ? 'L' : 'R', starter: c.starter, vel: s.vel, ctl: adj(s.ctl, 'ctl'), stf: adj(s.stf, 'stf'),
    sta: c.starter ? s.sta : Math.min(45, s.sta), pitches: c.pitches.map((t, i) => ({ t, g: Math.max(20, Math.min(99, i ? g - 3 + (i % 3) * 3 : s.stf)) })), cond:0, ...(c.role ? { role:c.role } : {}) };
}
// 다친 선수·출장 정지 선수는 빼고, 그 자리는 후보에서 채움. 돌려주는 값: { R, notes }
function clubRoster(key = 'club', boost = false){
  if(!CLUB) return null;
  if(typeof tmkDue === 'function') tmkDue();   // 기한이 지난 빌린 카드는 명단에서 빼고 돌려줌
  if(clubFixRoster()) clubSave();   // 같은 선수가 두 번 들어 있으면 고침
  const notes = [], benchFree = CLUB.bench.filter(id => id && !outNow(id));
  const bat = CLUB.bat.map(b => {
    if(!outNow(b.id)) return playerFromCard(b.id, b.pos);
    const k = benchFree.findIndex(id => canPlay(CARD[id], b.pos)), j = k >= 0 ? k : benchFree.length ? 0 : -1;
    if(j < 0){ notes.push(`${CARD[b.id].name} 선수가 못 나오지만 대신할 후보가 없어 그대로 나갑니다.`); return playerFromCard(b.id, b.pos); }
    const sub = benchFree.splice(j, 1)[0]; notes.push(`${CARD[b.id].name} 선수가 못 나와 ${CARD[sub].name} 선수가 ${POS_KO(b.pos)}로 나갑니다.`);
    return playerFromCard(sub, b.pos);
  });
  const bench = benchFree.map((id, i) => ({ ...playerFromCard(id, CARD[id].pos), role: ['장타 대타', '교타 대타', '대주자', '수비 요원'][i % 4] }));
  let pit = CLUB.pit.filter(id => id && !outNow(id));
  if(!pit.length){ pit = CLUB.pit.slice(); notes.push('나올 수 있는 투수가 없어 쉬어야 할 투수도 나갑니다.'); }
  if(CLUB.pit[0] && outNow(CLUB.pit[0])) notes.push(`선발 ${CARD[CLUB.pit[0]].name} 선수가 못 나와 ${CARD[pit[0]].name} 선수가 먼저 던집니다.`);
  const P = pit.map(id => playerFromCard(id));
  P[0] = { ...P[0], starter:true, sta: Math.max(P[0].sta, CARD[pit[0]].starter ? P[0].sta : 55) };
  if(P[1]) P[1].role = '마무리';
  if(boost) CLUB_HOOK.boost.forEach(f => { [...bat, ...bench, ...P].forEach(p => { try{ f(p, CARD[p.id], p.pos); }catch(e){ console.warn('구단 효과 실패', e); } }); });
  return { R:{ key, grown:'club', info: clubInfo(), bat, bench, pit:P }, notes };
}

/* ---------- 이벤트 ---------- */
// 명단에 든 카드 (지금 뛰는 선수)
const activeIds = () => [...CLUB.bat.map(b => b.id), ...CLUB.bench, ...CLUB.pit].filter(Boolean);
const COMP_TEAMS = () => TEAMS.map(t => t.name);
// 사건·징계: 가상 유망주에게만 (실제 선수에게는 절대 붙이지 않음)
const FIC_CASE = [
  ['음주운전으로 적발되어', '음주운전'], ['훈련에 말없이 빠져', '무단 이탈'], ['사회관계망에 거친 말을 올려', '막말'],
];
function addNews(n){ CLUB.news.push({ at:Date.now(), ...n }); }
// 경기 한 번 뒤: 상태 줄이기 · 계약 줄이기 · 이벤트 · 이적시장. 돌려주는 값: 안내 문장들
function clubAfterGame(res, ctx = {}){
  if(!CLUB) return [];
  const out = [];
  CLUB.games++; CLUB[res === 'W' ? 'w' : res === 'L' ? 'l' : 'd']++;
  CLUB.market = null;   // 열린 이적시장은 경기를 하면 닫힘
  // 부상·출장 정지·슬럼프 줄이기
  Object.entries(CLUB.st).forEach(([id, s]) => {
    if(!CARD[id]){ delete CLUB.st[id]; return; }
    if(s.inj > 0 && --s.inj === 0) out.push(`${CARD[id].name} 선수가 부상에서 돌아왔습니다.`);
    if(s.sus > 0 && --s.sus === 0) out.push(`${CARD[id].name} 선수의 출장 정지가 끝났습니다.`);
    if(s.form && s.form.n > 0 && --s.form.n === 0){ out.push(`${CARD[id].name} 선수의 ${s.form.d > 0 ? '깜짝 활약이' : '슬럼프가'} 끝났습니다.`); delete s.form; }
    if(!s.inj && !s.sus && !s.form) delete CLUB.st[id];
  });
  // 계약: 명단 선수만 줄고, 끝나면 재계약 여부를 물음
  activeIds().forEach(id => { const o = CLUB.cards[id]; if(!o || o.loan) return; o.ct = (o.ct == null ? 30 : o.ct) - 1;
    if(o.ct <= 0 && !CLUB.news.some(n => n.k === 'contract' && n.id === id)){ o.ct = 0; addNews({ k:'contract', id, cost: Math.round(GRADE[CARD[id].gr].buy * 0.3) }); out.push(`${CARD[id].name} 선수의 계약이 끝났습니다. 재계약할지 정해 주세요.`); } });
  // 이벤트 (경기마다 35%)
  if(rnd01() < 0.35){ const t = clubEvent(); if(t) out.push(t); }
  CLUB_HOOK.after.forEach(f => { try{ out.push(...(f(res, ctx) || [])); }catch(e){ console.warn('경기 뒤 기록 실패', e); } });
  clubFire('game', { res, ...ctx });
  // 이적시장
  if(CLUB.games >= (CLUB.nextMarket || MARKET_EVERY)){ CLUB.nextMarket = CLUB.games + MARKET_EVERY; CLUB.market = marketMake(); out.push(`경기 ${CLUB.games}번째를 마쳐 이적시장이 열렸습니다. 다음 경기 전까지 열려 있습니다.`); }
  CLUB.log = [...out.map(t => `${CLUB.games}경기 뒤: ${t}`), ...CLUB.log].slice(0, 60);
  clubSave();
  return out;
}
function clubEvent(){
  const act = activeIds().filter(id => CARD[id] && !outNow(id));
  if(!act.length) return '';
  const fic = act.filter(id => CARD[id].fic);
  const kinds = [['inj', 20], ['slump', 15], ['hot', 15], ['leave', 8], ['trade', 10], ...(fic.length ? [['case', 6]] : []), ...CLUB_HOOK.event.filter(e => !e.ok || e.ok()).map(e => ['+' + e.k, e.w])];
  let x = rnd01() * kinds.reduce((s, k) => s + k[1], 0), k = kinds[0][0];
  for(const [kk, w] of kinds){ x -= w; if(x < 0){ k = kk; break; } }
  if(k[0] === '+') return CLUB_HOOK.event.find(e => '+' + e.k === k).run() || '';
  const id = k === 'case' ? pickR(fic) : pickR(act); if((k === 'leave' || k === 'trade') && (CLUB.cards[id] || {}).loan) return '';   // 빌린 선수는 떠나거나 맞바꾸지 않음
  const c = CARD[id], st = CLUB.st[id] || (CLUB.st[id] = {});
  if(k === 'inj'){ st.inj = rint01(2, 5); return `${c.name} 선수가 훈련 중 다쳐 ${st.inj}경기 동안 쉽니다.`; }
  if(k === 'slump' || k === 'hot'){ const n = rint01(3, 5), d = k === 'hot' ? 6 : -6; st.form = { d, n }; return k === 'hot' ? `${c.name} 선수가 컨디션이 아주 좋습니다. ${n}경기 동안 능력치가 조금 오릅니다.` : `${c.name} 선수가 슬럼프에 빠졌습니다. ${n}경기 동안 능력치가 조금 내려갑니다.`; }
  if(k === 'case'){ const [how, what] = pickR(FIC_CASE); st.sus = rint01(8, 12); return `가상 유망주 ${c.name} 선수가 ${how} 구단 징계로 ${st.sus}경기 출장 정지를 받았습니다. 팬들이 크게 실망했습니다. (${what}, 가상 선수 이야기)`; }
  if(k === 'leave'){
    if(CLUB.news.some(n => n.id === id)) return '';
    const from = pickR(COMP_TEAMS()), loyal = (CLUB.cards[id] || {}).loyal;
    addNews({ k:'leave', id, from, keep: Math.round(GRADE[c.gr].buy * 0.25), gain: GRADE[c.gr].dupe * 2, loyal: !!loyal });
    return loyal ? `재계약하며 "이 팀에 뼈를 묻겠다"던 ${c.name} 선수가 ${from}의 제안을 받고 떠나겠다고 합니다. 붙잡을지 정해 주세요.` : `${c.name} 선수가 ${from}의 제안을 받고 이적을 요청했습니다. 붙잡을지 정해 주세요.`;
  }
  if(k === 'trade'){
    if(CLUB.news.some(n => n.id === id)) return '';
    const gi = GR_ORDER.indexOf(c.gr), want = rnd01() < 0.15 && gi < 3 ? GR_ORDER[gi + 1] : c.gr;
    const inId = pickCard(want, x => x.kind === c.kind && !CLUB.cards[x.id] && (c.kind === 'p' ? x.starter === c.starter : true));
    if(!inId) return '';
    const from = pickR(COMP_TEAMS());
    addNews({ k:'trade', id, inId, from });
    return `${from}에서 ${c.name} 선수와 ${CARD[inId].name} 선수(${cardGrade(CARD[inId])})를 맞바꾸자고 합니다. 받아들일지 정해 주세요.`;
  }
  return '';
}
// 고를 일이 있는 소식에 답하기. 돌려주는 값: 안내 문장
function newsAnswer(i, yes){
  const n = CLUB.news[i]; if(!n) return '';
  const H = CLUB_HOOK.news[n.k];
  if(H){ const r = H.answer(n, yes); if(r == null) return H.short ? H.short(n) : '지금은 고를 수 없습니다.'; const j = CLUB.news.indexOf(n); if(j >= 0) CLUB.news.splice(j, 1); CLUB.log = [r, ...CLUB.log].slice(0, 60); clubSave(); return r; }
  const c = CARD[n.id];
  CLUB.news.splice(i, 1);
  let t = '';
  if(!c || !CLUB.cards[n.id]) t = '이미 구단에 없는 선수라 지난 소식을 지웠습니다.';
  else if(n.k === 'contract'){
    if(yes){ if(coins() < n.cost){ CLUB.news.splice(i, 0, n); return `코인이 모자랍니다. 재계약에는 ${n.cost}코인이 듭니다.`; } coinAdd(-n.cost, `${c.name} 재계약`); const o = CLUB.cards[n.id]; o.ct = rint01(30, 50); o.loyal = rnd01() < 0.5; t = `${c.name} 선수와 ${o.ct}경기 재계약했습니다.${o.loyal ? ` ${c.name} 선수가 "이 팀에 뼈를 묻겠다"고 말했습니다.` : ''}`; }
    else { clubDrop(n.id); t = `${c.name} 선수를 내보냈습니다.`; }
  } else if(n.k === 'leave'){
    if(yes){ if(coins() < n.keep){ CLUB.news.splice(i, 0, n); return `코인이 모자랍니다. 붙잡으려면 ${n.keep}코인이 듭니다.`; } coinAdd(-n.keep, `${c.name} 붙잡기`); t = `${n.keep}코인을 더 주고 ${c.name} 선수를 붙잡았습니다.`; }
    else { clubDrop(n.id); coinAdd(n.gain, `${c.name} 이적료`); t = `${c.name} 선수가 ${n.from}로 떠났습니다. 이적료 ${n.gain}코인을 받았습니다.`; }
  } else if(n.k === 'trade'){
    if(yes && CARD[n.inId] && !CLUB.cards[n.inId]){ clubGive(n.inId); clubDrop(n.id, n.inId); t = `${c.name} 선수를 보내고 ${CARD[n.inId].name} 선수를 받았습니다.`; }
    else t = yes ? '이미 가진 선수라 트레이드가 없던 일이 됐습니다.' : `${n.from}의 트레이드 제안을 거절했습니다.`;
  }
  CLUB.log.unshift(t); CLUB.log = CLUB.log.slice(0, 60);
  clubSave();
  return t;
}
const newsText = n => {
  if(CLUB_HOOK.news[n.k]) return CLUB_HOOK.news[n.k].text(n);
  const c = CARD[n.id]; if(!c) return '지난 소식';
  if(n.k === 'contract') return `${c.name} 선수 계약이 끝났습니다. 재계약은 ${n.cost}코인입니다.`;
  if(n.k === 'leave') return `${n.loyal ? '"뼈를 묻겠다"던 ' : ''}${c.name} 선수가 ${n.from}로 가겠다고 합니다. 붙잡기 ${n.keep}코인, 보내면 이적료 ${n.gain}코인.`;
  if(n.k === 'trade') return `${n.from}에서 ${c.name} 선수와 ${CARD[n.inId].name} 선수를 맞바꾸자고 합니다. 받을 선수: ${cardLabel(CARD[n.inId])}.`;
  return '';
};

/* ---------- 이적시장 ---------- */
function marketMake(){
  const list = [], pool = CARD_IDS.filter(id => !CLUB.cards[id]);
  const want = ['N', 'N', 'R', 'R', 'E', rnd01() < 0.2 ? 'L' : 'R'];
  want.forEach(g => { const l = pool.filter(id => CARD[id].gr === g && !list.includes(id)); if(l.length) list.push(pickR(l)); });
  return { list, at: CLUB.games };
}
function marketBuy(id){
  const c = CARD[id]; if(!c || !CLUB.market || !CLUB.market.list.includes(id)) return '지금 이적시장에 없는 선수입니다.';
  if(CLUB.cards[id]) return '이미 가진 선수입니다.';
  const k = GRADE[c.gr].buy; if(coins() < k) return `코인이 모자랍니다. ${c.name} 선수는 ${k}코인입니다.`;
  coinAdd(-k, `이적시장 ${c.name}`); clubGive(id); CLUB.market.list = CLUB.market.list.filter(x => x !== id);
  CLUB.log.unshift(`이적시장에서 ${c.name} 선수를 ${k}코인에 데려왔습니다.`); clubSave(); clubFire('market', id);
  return `${c.name} 선수를 ${k}코인에 데려왔습니다. 편성에서 명단에 넣을 수 있습니다.`;
}

/* ---------- 백업 ---------- */
function clubExportData(){ return { kind:'bb-club', v:1, at:Date.now(), club: CLUB, coin: coinState() }; }
function clubImportData(d){
  if(!d || d.kind !== 'bb-club' || !d.club || d.club.v !== 1 || !d.club.cards || !d.coin || typeof d.coin.n !== 'number') return false;
  Object.keys(d.club.cards).forEach(id => { if(!CARD[id]) delete d.club.cards[id]; });
  CLUB = d.club; clubRates2(); clubFixRoster(); clubSave(); ls.set('bb_coin', d.coin);
  return true;
}

if(typeof module !== 'undefined') module.exports = { GRADE, GR_ORDER, PACKS, CARD, rollGrade, openPack, clubNew, clubRoster, clubAfterGame, cardStats };

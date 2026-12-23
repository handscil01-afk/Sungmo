'use strict';
/* ===================== 내 구단: 도전의 탑 =====================
   30층. 층마다 가상의 상대 팀(이름·성격·규칙 하나)이 있고, 다음 층만 도전할 수 있음. 이긴 층은 다시 해서 별을 더 얻음.
   저장: CLUB.tower = { best:가장 높이 이긴 층, star:{ 층:별 수 }, pk:{ ten:받을 묶음 팩 }, ms:{ 별 보상 받은 칸 }, tries, wins }
   별 3개: ① 이기기 ② 층 조건(그 층의 목표) ③ 추가 목표
   규칙(경기 모양): 우리 후공·선공, 1점·2점 지고 시작, 상대 전원 거포, 발 빠른 팀, 강속구 투수, 변화구 투수, 1이닝·5이닝 승부
   목표(별 조건): N점 이상 차이로 이기기, N점 이하만 내주고 이기기, 홈런 N개 이상 치고 이기기, 삼진 N개 이상 잡고 이기기, 안타 N개 이상 치고 이기기
   상대 명단은 층마다 정해진 씨앗으로 만들어서 늘 같은 선수들 (engine.js rosterTeam 형식). 지고 시작은 engine.js newGame의 o.head로 1회 점수를 미리 넣음 */
const TOWER_N = 30;
const TW_BOSS = f => f % 5 === 0;
// 상대 능력 (시험에서 층별 이길 확률을 재서 맞춘 값). 타자 평균 = bat0 + batK × (층 − 1), 투수 제구·구위, 최고 구속
const TWP = { bat0:34, batK:0.75, pit0:34, pitK:0.75, vel0:139, velK:0.4, boss:3 };
// 층마다 더하는 맞춤값 (규칙이 까다로운 층은 낮춰서 층별 이길 확률을 곧게 내림. tests/club-tower.js fit 으로 구함)
const TW_ADJ = [0, -1.1, 4.4, -0.1, -3.9, 0.9, 1.9, -0.4, 2.5, -4.4, 4.2, 3.3, 4.6, 2.2, -2.3, -1.5, -1.7, -1.7, -3.1, -3.2, -0.4, 4.9, -5.9, -0.3, -6.8, -0.4, 1.8, -2.3, -4.5, 0.3, 0.8];

/* ---------- 층 자료 ---------- */
// [이름, 줄인 이름, 색, 팀 성격(STYLES 키), 소개]
const TW_TEAMS = [
  ['동네 새싹', '새싹', '#65a30d', 'balance', '동네 공터에서 막 모인 팀입니다. 공을 맞히는 것부터 배우는 중입니다.'],
  ['골목 참새', '참새', '#a16207', 'contact', '짧게 짧게 맞히는 작은 타자들이 모인 팀입니다.'],
  ['시냇가 개구리', '개구리', '#16a34a', 'defense', '수비가 안정적이고 실책이 적은 팀입니다.'],
  ['언덕 다람쥐', '다람쥐', '#b45309', 'speed', '다람쥐처럼 재빠르게 베이스를 도는 팀입니다.'],
  ['푸른 문지기', '문지기', '#2563eb', 'pitching', '탑 첫 번째 문을 지키는 우두머리 팀입니다.', ['푸른 문지기 팀의 단장이 말합니다. "여기부터는 장난이 아니야."', '투수진이 단단해서 점수를 내기 쉽지 않습니다. 침착하게 기회를 기다리세요.']],
  ['장터 호랑이', '장터', '#d97706', 'power', '시장 한복판에서 큰 소리로 응원받는 장타 팀입니다.'],
  ['갯벌 게잡이', '갯벌', '#0d9488', 'defense', '갯벌에서 단련한 끈질긴 수비 팀입니다.'],
  ['바람재 독수리', '바람재', '#0369a1', 'contact', '높은 바람재에서 날아온 날카로운 타선입니다.'],
  ['등대 파수꾼', '등대', '#ca8a04', 'pitching', '먼 곳까지 내다보는 침착한 투수진을 가진 팀입니다.'],
  ['은빛 파도', '파도', '#0891b2', 'balance', '탑 두 번째 문을 지키는 우두머리 팀입니다.', ['은빛 파도 팀의 주장이 웃습니다. "파도는 한 번 밀려오면 멈추지 않지."', '공격과 수비가 고르게 강합니다. 실수를 하면 바로 점수로 이어집니다.']],
  ['소나무 사냥꾼', '소나무', '#15803d', 'power', '숲속에서 거친 스윙을 단련한 팀입니다.'],
  ['용마루 기와', '기와', '#92400e', 'defense', '촘촘한 기와처럼 빈틈이 없는 수비 팀입니다.'],
  ['새벽 안개', '안개', '#64748b', 'pitching', '공이 어디서 오는지 보이지 않는다는 투수진입니다.'],
  ['철길 기관차', '기관차', '#475569', 'speed', '한번 달리면 멈추지 않는 발 빠른 팀입니다.'],
  ['불꽃 대장간', '대장간', '#dc2626', 'power', '탑 세 번째 문을 지키는 우두머리 팀입니다.', ['불꽃 대장간 팀의 감독이 방망이를 어깨에 걸칩니다. "내 타자들은 쇠를 두드리듯 칩니다."', '장타가 무서운 팀입니다. 홈런을 맞지 않게 조심하세요.']],
  ['협곡 늑대', '협곡', '#4b5563', 'balance', '무리를 지어 몰아붙이는 팀입니다.'],
  ['달빛 도깨비', '도깨비', '#7c3aed', 'contact', '이상하게 안타가 계속 이어지는 팀입니다.'],
  ['번개 날쌘돌이', '번개', '#eab308', 'speed', '출루하면 곧바로 도루를 노리는 팀입니다.'],
  ['고래 잠수함', '잠수함', '#1d4ed8', 'pitching', '깊은 곳에서 올라오는 묵직한 공을 던지는 팀입니다.'],
  ['검은 폭풍', '폭풍', '#1f2937', 'power', '탑 네 번째 문을 지키는 우두머리 팀입니다.', ['검은 폭풍 팀의 4번 타자가 천천히 타석에 섭니다. "한 방이면 끝나."', '타선 전체가 장타를 노립니다. 투수 교체를 빨리 결정하세요.']],
  ['설산 곰', '설산', '#0e7490', 'defense', '눈 덮인 산에서 겨울잠을 자듯 수비로 버티는 팀입니다.'],
  ['사막 여우', '여우', '#c2410c', 'speed', '허를 찌르는 주루가 특기인 팀입니다.'],
  ['화산 용암', '용암', '#b91c1c', 'power', '한번 터지면 걷잡을 수 없는 화력 팀입니다.'],
  ['구름 위 매', '구름', '#0284c7', 'contact', '높은 곳에서 정확히 꽂는 타격을 하는 팀입니다.'],
  ['황금 투구', '투구', '#ca8a04', 'balance', '탑 다섯 번째 문을 지키는 우두머리 팀입니다.', ['황금 투구 팀의 에이스가 마운드에서 모자를 고쳐 씁니다. "여기까지 온 것만으로도 대단하군."', '투타 모두 빈틈이 거의 없습니다. 한 점이 아주 소중합니다.']],
  ['천둥 해적', '해적', '#111827', 'power', '거친 파도를 넘어온 장타 해적단입니다.'],
  ['별빛 수호자', '수호자', '#6d28d9', 'defense', '밤하늘처럼 넓은 수비 범위를 가진 팀입니다.'],
  ['심해 거인', '거인', '#0f766e', 'pitching', '깊은 바다에서 올라온 거인 투수들의 팀입니다.'],
  ['새벽 여명', '여명', '#be185d', 'balance', '탑의 맨 위를 눈앞에 둔 마지막 문턱의 팀입니다.'],
  ['탑의 주인', '주인', '#facc15', 'balance', '탑의 맨 꼭대기를 지키는 마지막 팀입니다.', ['탑의 주인이 마지막 층의 문을 엽니다. "여기까지 올라온 사람은 오랜만이군."', '모든 면에서 가장 강한 팀입니다. 지금까지 쌓은 구단의 힘을 모두 보여 주세요.']],
];
// 규칙: head 지고 시작하는 점수 · inn 이닝 · side 우리 순서(0 선공, 1 후공)
const TW_RULE = {
  home:     { n:'우리 후공', d:'우리 팀이 나중에 공격합니다.', side:1 },
  away:     { n:'우리 선공', d:'우리 팀이 먼저 공격합니다.', side:0 },
  behind1:  { n:'1점 지고 시작', d:'상대가 1회에 1점을 미리 얻고 시작합니다.', head:1, inn:5 },
  behind2:  { n:'2점 지고 시작', d:'상대가 1회에 2점을 미리 얻고 시작합니다.', head:2, inn:5 },
  sluggers: { n:'상대 전원 거포', d:'상대 타자 아홉 명이 모두 힘 있는 타자입니다.' },
  speedy:   { n:'발 빠른 팀', d:'상대 타자가 모두 빨라서 도루와 내야 안타가 많습니다.' },
  fastball: { n:'강속구 투수', d:'상대 선발이 아주 빠른 공을 던집니다. 제구는 조금 불안합니다.' },
  breaking: { n:'변화구 투수', d:'상대 선발이 변화구가 좋습니다. 공이 느린 대신 제구가 좋습니다.' },
  inn1:     { n:'1이닝 승부', d:'1이닝만 합니다. 비기면 연장으로 이어집니다.', inn:1 },
  inn5:     { n:'5이닝 승부', d:'5이닝을 합니다.', inn:5 },
};
// 층별 규칙
const TW_SET = ['home', 'away', 'behind1', 'speedy', 'fastball', 'sluggers', 'inn1', 'breaking', 'behind1', 'breaking',
  'away', 'inn5', 'breaking', 'speedy', 'sluggers', 'behind2', 'inn1', 'speedy', 'fastball', 'sluggers',
  'inn5', 'speedy', 'sluggers', 'behind2', 'fastball', 'sluggers', 'speedy', 'fastball', 'breaking', 'inn5'];
// 별 조건: 종류마다 [층 조건 수, 추가 목표 수]를 이닝별로
const TW_GOAL = {
  margin:{ 1:[2, 3], 3:[3, 5], 5:[3, 5], t:n => `${n}점 이상 차이로 이기기` },
  limit: { 1:[1, 0], 3:[2, 0], 5:[3, 1], t:n => n === 0 ? '점수를 하나도 내주지 않고 이기기' : `${n}점 이하만 내주고 이기기` },
  hr:    { 3:[1, 2], 5:[2, 3], t:n => `홈런 ${n}개 이상 치고 이기기` },
  k:     { 1:[2, 3], 3:[4, 6], 5:[6, 9], t:n => `삼진 ${n}개 이상 잡고 이기기` },
  hits:  { 1:[2, 4], 3:[4, 6], 5:[7, 10], t:n => `안타 ${n}개 이상 치고 이기기` },
};
function twGoalOf(kind, inn, tier){ const G = TW_GOAL[kind], v = G[inn] ? G[inn][tier] : G[3][tier]; return { k:kind, n:v, t:G.t(v) }; }
const TW_FLOORS = TW_TEAMS.map((x, i) => {
  const f = i + 1, rule = TW_SET[i], R = TW_RULE[rule], inn = R.inn || (TW_BOSS(f) ? 5 : 3);
  const kinds = inn === 1 ? ['margin', 'limit', 'k', 'hits'] : ['margin', 'limit', 'hr', 'k', 'hits'];
  const a = kinds[(f - 1) % kinds.length], b = kinds[(f + 1) % kinds.length];
  return { f, name:x[0], short:x[1], color:x[2], style:x[3], intro:x[4], boss:TW_BOSS(f), bossText:x[5] || null, rule, inn,
    side: R.side != null ? R.side : null, head: R.head || 0, goal:[twGoalOf(a, inn, 0), twGoalOf(b, inn, 1)],
    coin: (150 + 40 * f) * (TW_BOSS(f) ? 2 : 1), pack: TW_BOSS(f) ? (f === 30 ? 2 : 1) : 0 };
});
const twFloor = f => TW_FLOORS[f - 1];
const TW_STAR_COIN = f => 60 + 4 * f;   // 처음 얻는 별(둘째·셋째) 하나마다
// 별 모으기 보상 (별 10개마다)
const TW_MS = [[10, 400, 0], [20, 600, 1], [30, 800, 0], [40, 1000, 0], [50, 1200, 1], [60, 1500, 0], [70, 2000, 0], [80, 2500, 1], [90, 4000, 2]];

/* ---------- 상대 명단 (층마다 늘 같은 선수) ---------- */
function twRng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const twClamp = (v, a, b) => Math.max(a, Math.min(b, v));
function twRoster(f){
  const F = twFloor(f), r = twRng(f * 7919 + 101), S = STYLES[F.style], used = new Set(Object.values(CARD).map(c => c.name));
  const g = () => { let u = 0; for(let i = 0; i < 6; i++) u += r(); return (u - 3) * 1.41; };   // 평균 0, 퍼짐 약 1
  const pick = a => a[Math.floor(r() * a.length)];
  const name = () => { for(let i = 0; i < 300; i++){ const n = pick(SURNAMES) + pick(GIVEN1) + pick(GIVEN2); if(!used.has(n)){ used.add(n); return n; } } return '선수' + used.size; };
  const lv = f - 1, boss = F.boss ? TWP.boss : 0;
  const bm = TWP.bat0 + TWP.batK * lv + boss + TW_ADJ[f], pm = TWP.pit0 + TWP.pitK * lv + boss + TW_ADJ[f];
  const slug = F.rule === 'sluggers', fast = F.rule === 'speedy', pwr = F.rule === 'fastball', brk = F.rule === 'breaking';
  const st = m => twClamp(Math.round(m + g() * 7), 20, 99);
  const pos = typeof LINEUP_POS !== 'undefined' ? LINEUP_POS : ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
  const batter = (slot, ps, role, tilt) => {
    const t = tilt || (typeof SLOT_TILT !== 'undefined' ? SLOT_TILT[slot] : {}), m = S.bat, v = k => st(bm + (t[k] || 0) + (m[k] || 0) + (slug && k === 'pow' ? 22 : 0) + (slug && k === 'con' ? -4 : 0) + (fast && k === 'spd' ? 26 : 0) + (fast && k === 'con' ? 3 : 0));
    const defBonus = ['C', 'SS', '2B', 'CF'].includes(ps) ? 8 : ['1B', 'DH'].includes(ps) ? -6 : 0;
    return { id:`tw${f}b${slot}`, name:name(), pos:ps, ...(role ? { role } : {}), hand: r() < 0.36 ? 'L' : 'R', con:v('con'), pow:v('pow'), eye:v('eye'), spd:v('spd'), def:st(bm + defBonus + (m.def || 0) * 0 + S.def * 0.6),
      aggr: twClamp(Math.round(50 + g() * 12 + S.aggr), 5, 95), cond:0 };
  };
  const bat = pos.map((ps, i) => batter(i, ps));
  const benchR = [['1B', '장타 대타', { pow:14, con:-2, spd:-8 }], ['LF', '교타 대타', { con:10, eye:6, pow:-6 }], ['CF', '대주자', { spd:22, pow:-10 }], ['SS', '수비 요원', { def:12, con:-6, pow:-8 }]];
  const bench = benchR.map(([ps, role, t], i) => batter(20 + i, ps, role, t));
  const pit = (starter, k) => {
    const m = S.pit, tv = starter ? 0 : 1;
    const vel = twClamp(Math.round(TWP.vel0 + TWP.velK * lv + g() * 2.2 + (m.vel || 0) + tv + boss * 0.5 + (starter ? (pwr ? 8 : brk ? -5 : 0) : (pwr ? 4 : 0))), 128, 163);
    const ctl = st(pm + (m.ctl || 0) + (pwr ? -6 : brk ? 7 : 0)), stf = st(pm + (m.stf || 0) + (pwr ? 8 : brk ? 3 : 0));
    const pool = ['SL', 'CU', 'CH', 'FK', 'SI', 'CT'], ex = [];
    while(ex.length < (starter ? 3 : 2)){ const t = pick(pool); if(!ex.includes(t)) ex.push(t); }
    const pitches = [{ t:'FB', g: twClamp(Math.round(pm + 4 + g() * 6 + (brk ? -8 : pwr ? 6 : 0)), 20, 99) }, ...ex.map(t => ({ t, g: twClamp(Math.round(pm + g() * 6 + (brk ? 14 : 0)), 20, 99) }))];
    return { id:`tw${f}p${k}`, name:name(), pos:'P', hand: r() < 0.3 ? 'L' : 'R', starter, vel, ctl, stf,
      sta: starter ? Math.round(twClamp(88 + g() * 7 + (m.sta || 0), 65, 115)) : Math.round(twClamp(34 + g() * 4, 20, 45)), pitches, cond:0 };
  };
  const P = [pit(true, 0), pit(false, 1), pit(false, 2), pit(false, 3), pit(false, 4)];
  P[1].role = '마무리';
  return { key:'tower', grown:'club', info:{ key:'tower', twf:F.f, name:F.name, short:F.short, style:F.style, color:F.color }, bat, bench, pit:P };
}
// 상대 팀을 글로: 타선 평균과 선발 투수
function twScoutLines(f){
  const R = twRoster(f), avg = k => Math.round(R.bat.reduce((s, b) => s + b[k], 0) / R.bat.length), P = R.pit[0], w = typeof gradeWord === 'function' ? gradeWord : (v => v);
  return [`타선: 컨택 ${w(avg('con'))}, 파워 ${w(avg('pow'))}, 선구안 ${w(avg('eye'))}, 스피드 ${w(avg('spd'))}, 수비 ${w(avg('def'))}.`,
    `선발 ${P.name}: 구속 ${P.vel}킬로미터, 제구 ${w(P.ctl)}, 구위 ${w(P.stf)}, 구종 ${P.pitches.map(x => PITCH[x.t].name).join('·')}.`,
    `4번 타자 ${R.bat[3].name}, 마무리 ${R.pit[1].name}.`];
}

/* ---------- 저장 ---------- */
function towerState(){
  const C = CLUB; if(!C) return null;
  const t = C.tower || (C.tower = {});
  if(typeof t.best !== 'number') t.best = 0;
  if(!t.star) t.star = {}; if(!t.pk) t.pk = { ten:0 }; if(!t.ms) t.ms = {};
  if(typeof t.tries !== 'number') t.tries = 0; if(typeof t.wins !== 'number') t.wins = 0;
  return t;
}
const towerStars = () => { const t = towerState(); return t ? Object.values(t.star).reduce((s, n) => s + (n || 0), 0) : 0; };
const towerCur = () => Math.min(TOWER_N, towerState().best + 1);
const twMsReady = () => { const t = towerState(), s = towerStars(); return TW_MS.filter(([n]) => s >= n && !t.ms[n]); };
const twRewardText = (c, pk) => [c ? `${c}코인` : '', pk ? `묶음 팩 ${pk}개` : ''].filter(Boolean).join('과 ');
function towerSub(){
  if(!CLUB) return '';
  const t = towerState(), n = twMsReady().length + (t.pk.ten > 0 ? 1 : 0);
  return `${t.best >= TOWER_N ? '30층 모두 이김' : `${towerCur()}층 도전`}, 별 ${towerStars()}/${TOWER_N * 3}${n ? `, 보상 ${n}개` : ''}`;
}
const towerDot = () => { if(!CLUB) return false; const t = towerState(); return t.pk.ten > 0 || twMsReady().length > 0; };

/* ---------- 경기 시작 · 끝 ---------- */
function towerStart(f, via){
  const C = CLUB, F = twFloor(f), t = towerState();
  if(!clubReady()){ stay('경기에 나갈 명단이 아직 다 차지 않았습니다. 편성을 먼저 마무리하세요.'); return; }
  if(f > t.best + 1){ stay(`아직 도전할 수 없습니다. ${t.best + 1}층을 먼저 이기세요.`); return; }
  const p = clubPlayCfg(), r = clubRoster('club', true); if(!r) return;
  const me = F.side != null ? F.side : p.first === 1 ? 0 : 1, opp = 1 - me, oppR = twRoster(f);
  const park = TEAMS[(f * 3) % TEAMS.length].key;
  const teams = me === 0 ? ['club', park] : [park, 'club'], ctrl = me === 0 ? ['human', 'cpu'] : ['cpu', 'human'], rosters = me === 0 ? [r.R, oppR] : [oppR, r.R];
  const mgr = p.who === 'mgr', mode = mgr ? 'manager' : p.style === 'detail' ? 'detail' : 'simple', unit = p.style === 'pa' ? 'pa' : 'pitch';
  if(mgr && SET.mgrAsk !== p.ask){ SET.mgrAsk = p.ask; saveSet(); }
  const head = [0, 0]; head[opp] = F.head;
  t.tries++; clubSave();
  startGame({ mode, unit, innings:F.inn, teams, ctrl, who:['', ''], diff:1, easy: SET.easy ?? 1, rev: SET.rev ?? 2, rosters, head: F.head ? head : undefined,
    club:{ side:me, tower:f, head:F.head }, keyOnly: !mgr && p.part === 'key', seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 }, via);
}
// 경기 결과로 별 셈: { win, stars:[참, 참, 참], facts }
function twJudge(G, me, f){
  const F = twFloor(f), U = G.teams[me], O = G.teams[1 - me], head = (G.club && G.club.head) || 0;
  const us = runsOf(U), them = runsOf(O), allowed = them - head, win = us > them;
  const all = [...U.bat, ...(U.gone || [])], hr = all.reduce((s, b) => s + (b.st.hr || 0), 0), k = U.pit.reduce((s, p) => s + (p.st.k || 0), 0), hits = U.H;
  const met = g => win && (g.k === 'margin' ? us - them >= g.n : g.k === 'limit' ? allowed <= g.n : g.k === 'hr' ? hr >= g.n : g.k === 'k' ? k >= g.n : g.k === 'hits' ? hits >= g.n : false);
  return { win, us, them, allowed, hr, k, hits, stars:[win, met(F.goal[0]), met(F.goal[1])] };
}
function towerResult(res, G, me){
  const f = G.club.tower, F = twFloor(f), t = towerState(), j = twJudge(G, me, f), out = [];
  const old = t.star[f] || 0, firstWin = j.win && t.best < f && f === t.best + 1;
  const stars = j.win ? j.stars.filter(Boolean).length : 0;
  G.club.tr = { f, win:j.win, stars:j.stars, firstWin, j };
  if(!j.win){ out.push(`도전의 탑 ${f}층, ${F.name}에게 ${res === 'D' ? '비겼습니다' : '졌습니다'}. 다시 도전할 수 있습니다.`); return out; }
  t.wins++;
  let coin = 0, pk = 0;
  if(firstWin){ t.best = f; coin += F.coin; pk += F.pack; }
  // 별: 처음 얻는 별마다 (이긴 별은 첫 승리 보상에 들어 있음). 별은 자리마다 기억해서 이미 얻은 별로는 다시 받지 않음
  const got = t.starBits || (t.starBits = {}), bits = got[f] || 0;
  let nb = bits, add = 0;
  j.stars.forEach((ok, i) => { if(ok && !(bits & (1 << i))){ nb |= 1 << i; if(i > 0) add++; } });
  got[f] = nb; t.star[f] = [0, 1, 2].filter(i => nb & (1 << i)).length;
  coin += add * TW_STAR_COIN(f);
  if(coin) coinAdd(coin, `도전의 탑 ${f}층`);
  if(pk) t.pk.ten += pk;
  out.push(`도전의 탑 ${f}층 승리! ${josa(F.name, '을', '를')} 이겼습니다. 이번 별 ${stars}개, 이 층 별 ${t.star[f]}개.`);
  const gt = [`${F.goal[0].t}: ${j.stars[1] ? '성공' : '아쉽게 실패'}`, `${F.goal[1].t}: ${j.stars[2] ? '성공' : '실패'}`];
  out.push(`${gt.join(', ')}.`);
  if(coin || pk) out.push(`${firstWin ? '처음 이겨서 ' : '새 별로 '}${twRewardText(coin, pk)}을 받았습니다.${pk ? ' 받을 팩은 도전의 탑 화면에서 엽니다.' : ''}`);
  else if(old >= 3 || !add) out.push('이 층에서 더 얻을 별이 있으면 다시 도전하세요.');
  if(firstWin && f < TOWER_N) out.push(`${f + 1}층에 도전할 수 있습니다.`);
  if(firstWin && f === TOWER_N) out.push('30층을 모두 이겼습니다. 탑의 주인이 모자를 벗고 인사합니다.');
  const ms = twMsReady().length; if(ms) out.push('별 모으기 보상을 받을 수 있습니다.');
  G.club.tr.coin = coin; G.club.tr.pk = pk;
  G.club.tr.note = [`별 ${t.star[f]}개: 이기기 성공, ${F.goal[0].t} ${j.stars[1] ? '성공' : '실패'}, ${F.goal[1].t} ${j.stars[2] ? '성공' : '실패'}.`, coin || pk ? `받은 보상: ${twRewardText(coin, pk)}.` : '이번에는 새로 받은 보상이 없습니다.'];
  return out;
}
CLUB_HOOK.after.push((res, ctx) => { const G = ctx && ctx.G; if(!G || !G.club || !G.club.tower || !CLUB) return []; try{ return towerResult(res, G, ctx.side); }catch(e){ console.warn('도전의 탑 결과 실패', e); return []; } });
// 끝 화면: 다음 층 · 다시 도전 · 탑으로 · 내 구단으로
CLUB_HOOK.end.push(G => {
  if(!G.club || !G.club.tower || !G.club.tr) return null;
  const tr = G.club.tr, f = tr.f, F = twFloor(f), t = towerState(), next = tr.win && f < TOWER_N;
  return { board:true, note: tr.note, q: tr.win ? `${f}층을 이겼습니다. 별 ${t.star[f]}개. 무엇을 할까요?` : `${f}층 도전이 끝났습니다. 무엇을 할까요?`, opts:[
    { n:1, t:`다음 층 도전: ${f + 1}층`, hide: !next, s:`${twFloor(Math.min(TOWER_N, f + 1)).name}. 규칙: ${TW_RULE[twFloor(Math.min(TOWER_N, f + 1)).rule].n}`, act: v => { G = null; towerStart(f + 1, v); } },
    { n:2, t:`${f}층 다시 도전`, s: tr.win ? '더 얻을 별을 노립니다.' : '명단은 지금 편성대로 다시 짭니다.', act: v => { G = null; towerStart(f, v); } },
    { n:3, t:'탑으로', act: v => { G = null; TW.page = -1; TW.sel = Math.min(TOWER_N, towerCur()); go(towerScreen, v); } },
    { n:4, t:'내 구단으로', act: v => { G = null; go(clubHomeScreen, v); } },
    { n:5, t:'점수판', act: v => note(scoreboard(G), v, 'score') },
    { n:6, t:'경기 기록 전체', act: v => go(() => logScreen(), v) },
    { n:7, t:'명장면 다시 보기', hide: typeof hlHas !== 'function' || !hlHas(), s:'홈런·끝내기 같은 큰 장면을 다시 봅니다.', act: v => hlStart(v) },
  ] };
});

/* ---------- 받을 팩 열기 (공짜 묶음 팩: CLUB.free는 처음 시작 화면과 얽혀 있어 따로 셈) ---------- */
// holder[key]: 받을 팩 개수 (key는 'ten' 묶음 · 'one' 기본). 열면 개수를 줄이고 일반 뽑기 결과 화면을 보여 줌. 돌려주는 값: 연 결과(없으면 null)
function rewardPackOpen(holder, key, via, backFn, backText){
  if(!holder || !(holder[key] > 0)) return null;
  const keep = CLUB.free || 0;
  let r;
  if(key === 'ten'){ CLUB.free = 1; r = openPack('ten', null, true); CLUB.free = keep; }   // 묶음 팩 1개를 코인 없이 엶 (확률·보장은 같은 규칙)
  else { coinAdd(PACKS.one.price, '받을 팩 (값을 돌려받고 바로 씀)'); r = openPack('one'); }
  if(r.err){ clubSave(); stay(r.err); return null; }
  holder[key]--; clubSave();
  CU.res = r; CU.pack = key; CU.pos = null; CU.free = false;
  const d = r.cards.filter(x => x.dup).map(x => x.id);
  if(d.length){ CLUB.pendDup = [...(CLUB.pendDup || []), ...d]; clubSave(); }
  clubFx(topGrade(r.cards));
  CU.rwBack = { fn:backFn, text:backText || '돌아가기', holder, key };
  go(rewardRevealScreen, via, revealLines(r.cards));
  return r;
}
function rewardRevealScreen(){
  const S = revealScreen(), B = CU.rwBack || { fn: clubHomeScreen, text:'내 구단으로', holder:null, key:'ten' }, left = B.holder ? B.holder[B.key] : 0, pd = (CLUB.pendDup || []).length;
  S.q = pd ? '카드팩 결과입니다. 같은 카드를 먼저 정해 주세요.' : `카드팩 결과입니다.${left ? ` 받을 팩이 ${left}개 더 있습니다.` : ''} 무엇을 할까요?`;
  S.opts = S.opts.filter(o => o.key !== 'again' && o.key !== 'back');
  S.opts.push({ n:2, key:'again', t:`받을 팩 열기 (${left}개 남음)`, hide: !!pd || !left, act: v => rewardPackOpen(B.holder, B.key, v, B.fn, B.text) });
  S.opts.push({ n:4, key:'back', t:B.text, hide: !!pd, act: v => go(B.fn, v) });
  S.back = pd ? null : v => go(B.fn, v);
  return S;
}

/* ---------- 화면 ---------- */
const TW = { page:-1, sel:1 };
const twStarText = n => `별 ${n}개`;
const twState = f => { const t = towerState(); return f <= t.best ? 'done' : f === t.best + 1 ? 'now' : 'lock'; };
function towerScreen(){
  const t = towerState(), cur = towerCur(), pages = TOWER_N / 5;
  if(TW.page < 0 || TW.page >= pages) TW.page = Math.floor((cur - 1) / 5);
  const pg = TW.page, fl = [1, 2, 3, 4, 5].map(i => pg * 5 + i), ready = twMsReady().length, pk = t.pk.ten;
  const go1 = v => { TW.page = pg; go(towerScreen, v); };
  return { kind:'cl-tower', skTitle:'도전의 탑', pg, cur, set:(k, v) => { if(k === 'pg') TW.page = twClamp(+v, 0, pages - 1); },
    q:`도전의 탑입니다. ${t.best >= TOWER_N ? '30층을 모두 이겼습니다.' : `지금 ${cur}층에 도전할 수 있습니다.`} 별 ${towerStars()}개, 최고 ${t.best}층. 지금 ${pg * 5 + 1}층부터 ${pg * 5 + 5}층을 보고 있습니다. 층을 고르세요.`,
    back: v => go(clubHomeScreen, v), opts:[
      ...fl.map((f, i) => { const F = twFloor(f), s = twState(f), n = t.star[f] || 0;
        return { n:i + 1, key:'f' + f, t:`${f}층 ${F.name}${F.boss ? ' (우두머리)' : ''}`, s:`${s === 'done' ? `이김, ${twStarText(n)}` : s === 'now' ? '지금 도전할 층' : '아직 잠겨 있음'}. 규칙: ${TW_RULE[F.rule].n}.`, act: v => { TW.sel = f; go(towerFloorScreen, v); } }; }),
      { n:6, key:'next', t:`다음 쪽 (${pg * 5 + 6}층부터)`, hide: pg >= pages - 1, act: () => { TW.page = pg + 1; stay(`${TW.page * 5 + 1}층부터 ${TW.page * 5 + 5}층`); } },
      { n:7, key:'prev', t:`이전 쪽 (${pg * 5 - 4}층부터)`, hide: pg <= 0, act: () => { TW.page = pg - 1; stay(`${TW.page * 5 + 1}층부터 ${TW.page * 5 + 5}층`); } },
      { n:8, key:'star', t:`별 보상과 받을 팩${ready || pk ? ` (받을 것 ${ready + (pk ? 1 : 0)}개)` : ''}`, s:`별 ${towerStars()}개. 별 10개마다 보상이 있습니다.`, act: v => go(towerStarScreen, v) },
      { n:9, key:'back', t:'내 구단으로', act: v => go(clubHomeScreen, v) },
    ] };
}
function towerFloorScreen(){
  const f = TW.sel, F = twFloor(f), t = towerState(), s = twState(f), open = s !== 'lock', n = t.star[f] || 0, bits = (t.starBits || {})[f] || 0;
  const mark = i => (bits & (1 << i)) ? '얻음' : '아직';
  const rule = TW_RULE[F.rule], rw = twRewardText(F.coin, F.pack);
  const lines = [...(F.bossText || [F.intro]), `규칙: ${rule.n}. ${rule.d} ${F.inn}이닝 경기입니다.`,
    `별 1개, 이기기 (${mark(0)}). 별 2개째, 층 조건: ${F.goal[0].t} (${mark(1)}). 별 3개째, 추가 목표: ${F.goal[1].t} (${mark(2)}).`,
    `처음 이기면 ${rw}을 받습니다. 별 2개째·3개째를 처음 얻으면 코인 ${TW_STAR_COIN(f)}개씩 더 받습니다.`, ...twScoutLines(f)];
  const prev = f > 1, next = f < TOWER_N;
  return { kind:'cl-tfloor', skTitle:`${f}층`, f, F, st:{ s, n, bits, open }, lines, pickUp:() => TW.sel,
    q:`${f}층, ${F.name}${F.boss ? ' (우두머리 팀)' : ''}. ${s === 'done' ? `이겼습니다, 별 ${n}개.` : s === 'now' ? '지금 도전할 수 있습니다.' : `아직 잠겨 있습니다. ${t.best + 1}층을 먼저 이기세요.`}`,
    note: lines, back: v => { TW.page = Math.floor((f - 1) / 5); go(towerScreen, v); }, opts:[
      { n:1, key:'go', t: s === 'done' ? `다시 도전: ${f}층` : `도전하기: ${f}층`, hide: !open, s:`${rule.n}. ${F.inn}이닝.`, act: v => towerStart(f, v) },
      { n:2, key:'prev', t:`이전 층 보기 (${f - 1}층)`, hide: !prev, act: v => { TW.sel = f - 1; go(towerFloorScreen, v); } },
      { n:3, key:'next', t:`다음 층 보기 (${f + 1}층)`, hide: !next, act: v => { TW.sel = f + 1; go(towerFloorScreen, v); } },
      { n:9, key:'back', t:'탑으로 돌아가기', act: v => { TW.page = Math.floor((f - 1) / 5); go(towerScreen, v); } },
    ] };
}
function towerStarScreen(){
  const t = towerState(), s = towerStars(), ready = twMsReady(), pk = t.pk.ten;
  const rows = TW_MS.map(([n, c, p]) => ({ n, c, p, st: t.ms[n] ? 'got' : s >= n ? 'ready' : 'wait' }));
  const claim = v => { const l = twMsReady(); if(!l.length){ stay('받을 별 보상이 없습니다.'); return; } let c = 0, p = 0; l.forEach(([n, cc, pp]) => { t.ms[n] = 1; c += cc; p += pp; });
    if(c) coinAdd(c, '도전의 탑 별 보상'); t.pk.ten += p; clubSave(); go(towerStarScreen, v, [`별 모으기 보상으로 ${twRewardText(c, p)}을 받았습니다.`]); };
  return { kind:'cl-tstar', skTitle:'별 보상', rows, stars:s, pk, q:`별 ${s}개입니다. 별 10개마다 보상이 있습니다. 받을 보상 ${ready.length}개, 받을 묶음 팩 ${pk}개.`,
    note: rows.map(r => `별 ${r.n}개: ${twRewardText(r.c, r.p)}, ${r.st === 'got' ? '받음' : r.st === 'ready' ? '받을 수 있음' : `별 ${r.n - s}개 모자람`}.`),
    back: v => go(towerScreen, v), opts:[
      { n:1, key:'claim', t:`별 보상 받기 (${ready.length}개)`, hide: !ready.length, act: claim },
      { n:2, key:'open', t:`받을 묶음 팩 열기 (${pk}개)`, hide: !(pk > 0), s:'코인 없이 묶음 팩 한 개를 엽니다. 확률과 보장은 같습니다.', act: v => rewardPackOpen(t.pk, 'ten', v, towerStarScreen, '별 보상으로 돌아가기') },
      { n:9, key:'back', t:'탑으로 돌아가기', act: v => go(towerScreen, v) },
    ] };
}

/* ---------- 화면 보며 하기 그림 (skin-club.js에 없이 이 파일에서 등록) ---------- */
const twStars = (n, cls = '') => `<span class="tw-st ${cls}" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
function twSayHTML(S){ const l = (S.say || []).map(x => x.s || x).filter(Boolean); return l.length ? `<div class="tw-say" role="status">${l.map(x => `<p>${esc(x)}</p>`).join('')}</div>` : ''; }
function towerSkin(S){
  const t = towerState(), pg = S.pg, cur = S.cur, pages = TOWER_N / 5, o = k => hubOpt(S, k);
  const flo = [5, 4, 3, 2, 1].map(i => { const f = pg * 5 + i, F = twFloor(f), s = twState(f), op = o('f' + f), n = t.star[f] || 0;
    return `<button type="button" class="tw-fl ${s}${F.boss ? ' boss' : ''}${f % 2 ? ' odd' : ''}" style="--tc:${F.color}" data-sk="opt" data-n="${op.n}" aria-label="${esc(`${op.t}. ${op.s}`)}">
      <b class="tw-no">${f}</b><span class="tw-tm">${emb({ short:F.short, color:F.color, key:'tw' + f }, 'sm')}<span><strong>${esc(F.name)}</strong><small>${esc(TW_RULE[F.rule].n)}</small></span></span>
      ${s === 'lock' ? '<i class="tw-lock" aria-hidden="true"></i>' : twStars(n)}${s === 'now' ? '<em class="tw-now">도전</em>' : ''}${F.boss ? '<em class="tw-bs">우두머리</em>' : ''}</button>`; }).join('');
  const chips = Array.from({ length:pages }, (_, i) => `<button type="button" class="tw-pc${i === pg ? ' on' : ''}${Math.floor((cur - 1) / 5) === i ? ' cur' : ''}" data-sk="set" data-k="pg" data-v="${i}" aria-pressed="${i === pg}" aria-label="${i * 5 + 1}층부터 ${i * 5 + 5}층">${i * 5 + 1}~${i * 5 + 5}</button>`).join('');
  const sv = o('star'), ready = twMsReady().length + (t.pk.ten ? 1 : 0);
  return `<div class="tw-w"><div class="tw-top">${emb(clubInfo(), 'sm')}<span class="tw-sum"><b>최고 ${t.best}층</b><small>별 ${towerStars()}/${TOWER_N * 3}</small></span><span class="tw-st big" aria-hidden="true"><i class="on"></i></span><span class="tw-sub">${towerStars()}</span></div>
    <div class="tw-chips" role="group" aria-label="쪽 고르기">${chips}</div>
    <div class="tw-tower" aria-label="${pg * 5 + 1}층부터 ${pg * 5 + 5}층"><div class="tw-roof" aria-hidden="true"><i></i></div>${flo}<div class="tw-base" aria-hidden="true"></div></div>
    ${twSayHTML(S)}
    <div class="tw-foot"><button type="button" class="tw-b" data-sk="opt" data-n="${sv.n}">별 보상${ready ? ` <i class="tw-dot">${ready}</i>` : ''}</button><button type="button" class="tw-b q" data-sk="opt" data-n="${o('back').n}">내 구단으로</button></div></div>`;
}
function towerFloorSkin(S){
  const { f, F, st } = S, o = k => hubOpt(S, k), rule = TW_RULE[F.rule], go = o('go'), t = towerState();
  const sc = twScoutLines(f);
  const row = (i, label, txt) => `<li class="${st.bits & (1 << i) ? 'on' : ''}"><i aria-hidden="true"></i><span><small>${label}</small>${esc(txt)}</span></li>`;
  return `<div class="tw-w tw-det"><div class="tw-card" style="--tc:${F.color}"><div class="tw-ch">${emb({ short:F.short, color:F.color, key:'tw' + f }, 'big')}<span class="tw-ct"><small>${f}층${F.boss ? ' 우두머리' : ''} · ${esc(({ balance:'균형형', power:'장타형', contact:'교타형', speed:'기동력형', pitching:'투수력형', defense:'수비형' })[F.style])}</small><b>${esc(F.name)}</b></span>${twStars(st.n, 'big')}</div>
    <p class="tw-intro">${esc((F.bossText || [F.intro]).join(' '))}</p>
    <div class="tw-rule"><b>규칙: ${esc(rule.n)}</b><span>${esc(rule.d)} ${F.inn}이닝</span></div>
    <ul class="tw-goals">${row(0, '별 1 · 이기기', '이 층의 팀을 이깁니다')}${row(1, '별 2 · 층 조건', F.goal[0].t)}${row(2, '별 3 · 추가 목표', F.goal[1].t)}</ul>
    <p class="tw-rw"><b>처음 이기면</b> ${esc(twRewardText(F.coin, F.pack))}${F.pack ? ' (받을 팩)' : ''} · 새 별마다 ${TW_STAR_COIN(f)}코인</p>
    <p class="tw-sc">${sc.slice(0, 2).map(esc).join('<br>')}</p></div>
    ${twSayHTML(S)}
    <div class="tw-foot">${go ? `<button type="button" class="tw-b big" data-sk="opt" data-n="${go.n}">${st.s === 'done' ? '다시 도전' : '도전하기'}</button>` : `<span class="tw-lk">${t.best + 1}층을 먼저 이기세요</span>`}
      ${o('prev') ? `<button type="button" class="tw-b q sm" data-sk="opt" data-n="${o('prev').n}" aria-label="이전 층">이전 층</button>` : ''}${o('next') ? `<button type="button" class="tw-b q sm" data-sk="opt" data-n="${o('next').n}" aria-label="다음 층">다음 층</button>` : ''}</div></div>`;
}
function towerStarSkin(S){
  const o = k => hubOpt(S, k), cl = o('claim'), op = o('open');
  return `<div class="tw-w"><div class="tw-top"><span class="tw-sum"><b>별 ${S.stars}개</b><small>10개마다 보상</small></span><span class="tw-st big" aria-hidden="true"><i class="on"></i></span></div>
    <div class="tw-ms">${S.rows.map(r => `<div class="tw-m ${r.st}"><b>별 ${r.n}</b><span>${r.c}코인</span>${r.p ? `<em>묶음 팩 ${r.p}</em>` : ''}<small>${r.st === 'got' ? '받음' : r.st === 'ready' ? '받을 수 있음' : `${r.n - S.stars}개 모자람`}</small></div>`).join('')}</div>
    ${twSayHTML(S)}
    <div class="tw-foot">${cl ? `<button type="button" class="tw-b" data-sk="opt" data-n="${cl.n}">${esc(cl.t)}</button>` : ''}${op ? `<button type="button" class="tw-b" data-sk="opt" data-n="${op.n}">받을 팩 열기 ${S.pk}개</button>` : ''}<button type="button" class="tw-b q" data-sk="opt" data-n="${o('back').n}">탑으로</button></div></div>`;
}
(function reg(){
  const f = () => { if(typeof CAREER_SK !== 'undefined') Object.assign(CAREER_SK, { 'cl-tower':towerSkin, 'cl-tfloor':towerFloorSkin, 'cl-tstar':towerStarSkin }); };
  if(typeof window === 'undefined') return;
  if(document.readyState === 'complete') f(); else window.addEventListener('load', f);
})();
if(typeof module !== 'undefined') module.exports = { TW_FLOORS, TWP };

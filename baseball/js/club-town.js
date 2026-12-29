'use strict';
/* ===================== 내 구단: 구단 키우기 · 팬 · 소식 =====================
   저장: CLUB.town = { fans, lv:{ ground, train, clinic, scout, shop, lab }, stg:받은 팬 단계, shopDay, streak, injSeen, inc:{ day, n, sum } }
   - 시설 6가지, 5단계씩, 코인으로 올림. 단계마다 값과 효과 숫자를 화면에 그대로 밝힘
   - 팬: 이기면 늘고 지면 조금 줄고, 8단계 별명. 단계가 오르면 보상(한 번만)
   - 소식: CLUB_HOOK.event / news로 24종류를 더함 (고를 거리가 있는 13종류 + 바로 일어나는 11종류). 이름은 'tw_'로 시작
   - 화면: townScreen(시설 6칸 + 팬), townFacScreen(시설 하나), townFansScreen(팬 단계). 화면 보며 하기는 맨 아래에서 CAREER_SK에 등록(kind 'tw-…') */

/* ---------- 시설 ---------- */
const TW_MAX = 5;
const TW_FAC = [
  { k:'ground', name:'구장',     ico:'home',   cost:[1500, 3500, 7000, 12000, 20000],  short:'홈 경기 수입' },
  { k:'train',  name:'훈련장',   ico:'enh',    cost:[1200, 2500, 4500, 8000, 14000],   short:'능력치 조금' },
  { k:'clinic', name:'의무실',   ico:'repair', cost:[1000, 2200, 4000, 7000, 12000],   short:'부상 기간 줄임' },
  { k:'scout',  name:'스카우트실', ico:'office', cost:[1500, 3000, 5500, 9000, 15000],  short:'이적시장' },
  { k:'shop',   name:'팬 상점',  ico:'shop',   cost:[800, 1800, 3500, 6000, 10000],    short:'하루 한 번 수입' },
  { k:'lab',    name:'분석실',   ico:'paper',  cost:[1500, 3000, 5500, 9000, 15000],   short:'상대에 맞춘 효과' },
];
// 단계(0~5)마다 효과 숫자
const TW_GROUND = { base:[0, 30, 55, 90, 130, 180], mult:[0, 0.2, 0.4, 0.6, 0.7, 0.8], fanMax:10000 };   // 홈 경기 수입 = 기본 + 팬 100명당 mult (팬 1만 명까지), 이기면 그대로·지거나 비기면 절반
const TW_TRAIN = [null, { b:{ con:1 }, p:{} }, { b:{ con:1 }, p:{ ctl:1 } }, { b:{ con:1, pow:1 }, p:{ ctl:1 } }, { b:{ con:1, pow:1 }, p:{ ctl:1, stf:1 } }, { b:{ con:2, pow:1, eye:1 }, p:{ ctl:2, stf:1 } }];
const TW_CLINIC = [0, 1, 1, 2, 2, 3];                       // 새로 다친 선수가 쉬는 경기 수를 이만큼 줄임 (최소 1경기는 쉼)
const TW_SCOUT = { refund:[0, 5, 5, 10, 10, 15], extra:[0, 0, 1, 1, 2, 2] };   // 이적시장 값에서 돌려받는 %, 후보가 늘어나는 수
const TW_SHOP = [0, 80, 140, 220, 320, 450];                 // 하루 한 번 받는 코인
const TW_LAB = [0, 1, 1, 2, 2, 3];                           // 상대 성향에 맞춘 능력치 오름
const TW_STYLE = {   // 상대 팀 성향 → [이름, 우리 쪽에 오르는 것: 타자(b)·투수(p)]
  power:['장타 팀', 'p', 'ctl', '투수 제구'], contact:['교타 팀', 'p', 'stf', '투수 구위'], pitching:['투수력 팀', 'b', 'con', '타자 컨택'],
  speed:['기동력 팀', 'b', 'def', '타자 수비'], defense:['수비 팀', 'b', 'pow', '타자 파워'], balance:['균형 팀', 'b', 'eye', '타자 선구안'],
};
const TW_STYLE_LIST = ['power', 'contact', 'pitching', 'speed', 'defense', 'balance'];
function twEff(k, lv){
  const L = Math.max(0, Math.min(TW_MAX, lv)), pl = (o, nm) => Object.keys(o).map(s => `${nm[s]} +${o[s]}`).join(', ');
  const NB = { con:'컨택', pow:'파워', eye:'선구안' }, NP = { ctl:'제구', stf:'구위' };
  if(k === 'ground') return L ? `홈 경기마다 기본 ${TW_GROUND.base[L]}코인에 팬 1000명당 ${Math.round(TW_GROUND.mult[L] * 10)}코인 (팬 1만 명까지). 이기면 그대로, 지거나 비기면 절반.` : '홈 경기 수입이 없습니다.';
  if(k === 'train') return L ? `혼자 하는 내 구단 경기에서 타자 ${pl(TW_TRAIN[L].b, NB)}${Object.keys(TW_TRAIN[L].p).length ? `, 투수 ${pl(TW_TRAIN[L].p, NP)}` : ''}.` : '능력치가 오르지 않습니다.';
  if(k === 'clinic') return L ? `새로 다친 선수가 쉬는 기간이 ${TW_CLINIC[L]}경기 줄어듭니다 (최소 1경기는 쉽니다).` : '부상 기간이 그대로입니다.';
  if(k === 'scout') return L ? `이적시장 값의 ${TW_SCOUT.refund[L]}%를 돌려받고, 이적시장 후보가 ${TW_SCOUT.extra[L]}명 늘어납니다.` : '이적시장은 그대로입니다.';
  if(k === 'shop') return L ? `하루에 한 번 ${TW_SHOP[L]}코인을 받습니다.` : '받는 수입이 없습니다.';
  if(k === 'lab') return L ? `혼자 하는 내 구단 경기에서 상대 성향에 맞춰 능력치 +${TW_LAB[L]}: 장타 팀 상대는 투수 제구, 교타 팀은 투수 구위, 투수력 팀은 타자 컨택, 기동력 팀은 타자 수비, 수비 팀은 타자 파워, 균형 팀은 타자 선구안.` : '상대에 맞춘 효과가 없습니다.';
  return '';
}
// 한 줄로 줄인 효과 (단계 표용)
function twShort(k, lv){
  const L = Math.max(1, Math.min(TW_MAX, lv)), pl = (o, nm) => Object.keys(o).map(s => `${nm[s]} +${o[s]}`).join(' ');
  const NB = { con:'컨택', pow:'파워', eye:'선구안' }, NP = { ctl:'제구', stf:'구위' };
  if(k === 'ground') return `홈 경기 기본 ${TW_GROUND.base[L]}코인 + 팬 1000명당 ${Math.round(TW_GROUND.mult[L] * 10)}코인`;
  if(k === 'train') return `타자 ${pl(TW_TRAIN[L].b, NB)}${Object.keys(TW_TRAIN[L].p).length ? ` / 투수 ${pl(TW_TRAIN[L].p, NP)}` : ''}`;
  if(k === 'clinic') return `부상 기간 ${TW_CLINIC[L]}경기 줄임`;
  if(k === 'scout') return `이적시장 값 ${TW_SCOUT.refund[L]}% 돌려받음, 후보 +${TW_SCOUT.extra[L]}명`;
  if(k === 'shop') return `하루 한 번 ${TW_SHOP[L]}코인`;
  if(k === 'lab') return `상대 성향에 맞춰 능력치 +${TW_LAB[L]}`;
  return '';
}
const twFac = k => TW_FAC.find(f => f.k === k);

/* ---------- 팬 ---------- */
// [팬 수, 별명, 단계에 오를 때 코인, 카드팩]
const TW_STAGE = [[0, '동네 구단', 0, 0], [200, '골목 응원단', 200, 0], [600, '시민 구단', 400, 0], [1400, '지역 명문', 700, 0], [2800, '도시의 자랑', 1000, 'one'],
  [5000, '지방 최강', 1500, 0], [8500, '인기 구단', 2200, 'ten'], [14000, '전국구 구단', 3500, 'ten']];
const TW_FAN = { win:50, streak:5, streakMax:5, lose:-15, draw:5 };
const twStageOf = fans => { let s = 0; TW_STAGE.forEach((x, i) => { if(fans >= x[0]) s = i; }); return s; };

/* ---------- 저장 ---------- */
function twEnsure(){
  if(typeof twRegister === 'function') twRegister();
  if(!CLUB) return null;
  let T = CLUB.town;
  if(!T || typeof T !== 'object') T = CLUB.town = {};
  if(typeof T.fans !== 'number' || !(T.fans >= 0)) T.fans = 0;
  if(!T.lv || typeof T.lv !== 'object') T.lv = {};
  TW_FAC.forEach(f => { const v = T.lv[f.k]; T.lv[f.k] = typeof v === 'number' && v >= 0 ? Math.min(TW_MAX, Math.floor(v)) : 0; });
  if(typeof T.stg !== 'number') T.stg = 0;
  if(!T.injSeen || typeof T.injSeen !== 'object') T.injSeen = {};
  if(typeof T.streak !== 'number') T.streak = 0;
  if(!T.inc || typeof T.inc !== 'object') T.inc = { day:'', n:0, sum:0 };
  return T;
}
const twLv = k => { const T = twEnsure(); return T ? T.lv[k] : 0; };
const twStage = () => { const T = twEnsure(); return twStageOf(T ? T.fans : 0); };
const twCoinInfo = () => typeof coins === 'function' ? coins() : 0;
function twFans(d){ const T = twEnsure(); if(!T) return 0; T.fans = Math.max(0, Math.round(T.fans + d)); return T.fans; }
// 코인 늘고 줄기: 줄 때는 가진 만큼만
function twCoin(d, why){ if(!d) return 0; const n = d < 0 ? -Math.min(coins(), -d) : d; if(n) coinAdd(n, why); return n; }

/* ---------- 올리기 · 받기 ---------- */
function twUpCost(k){ const f = twFac(k), lv = twLv(k); return lv >= TW_MAX ? 0 : f.cost[lv]; }
function townUp(k){
  const T = twEnsure(), f = twFac(k); if(!T || !f) return { ok:false, text:'그런 시설이 없습니다.' };
  const lv = T.lv[k]; if(lv >= TW_MAX) return { ok:false, text:`${f.name}은 이미 가장 높은 ${TW_MAX}단계입니다.` };
  const cost = f.cost[lv]; if(coins() < cost) return { ok:false, text:`코인이 모자랍니다. ${f.name} ${lv + 1}단계는 ${cost}코인이고, 가진 코인은 ${coins()}개입니다.` };
  coinAdd(-cost, `${f.name} ${lv + 1}단계`); T.lv[k] = lv + 1;
  CLUB.log.unshift(`${f.name}을 ${lv + 1}단계로 올렸습니다 (${cost}코인).`); CLUB.log = CLUB.log.slice(0, 60); clubSave();
  return { ok:true, text:`${f.name}을 ${lv + 1}단계로 올렸습니다. ${twEff(k, lv + 1)}` };
}
const twShopReady = () => { const T = twEnsure(); return !!T && T.lv.shop > 0 && T.shopDay !== todayKey(); };
function twShopTake(){
  const T = twEnsure(); if(!T || T.lv.shop <= 0) return { ok:false, text:'팬 상점이 아직 없습니다. 먼저 1단계로 올리세요.' };
  if(T.shopDay === todayKey()) return { ok:false, text:'오늘 수입은 이미 받았습니다. 내일 다시 받습니다.' };
  T.shopDay = todayKey(); const n = TW_SHOP[T.lv.shop]; coinAdd(n, '팬 상점 하루 수입'); clubSave();
  return { ok:true, text:`팬 상점에서 오늘 수입 ${n}코인을 받았습니다. 가진 코인 ${coins()}개.` };
}
const twGroundIncome = (fans, lv, res) => { const full = TW_GROUND.base[lv] + Math.floor(Math.min(fans, TW_GROUND.fanMax) / 100 * TW_GROUND.mult[lv]); return res === 'W' ? full : Math.floor(full / 2); };

/* ---------- 경기와 이어지는 효과 ---------- */
const TWN = { paid:false };
// 경기 코인을 받았는지 알아내려고 coinSolo를 감쌈 (하루 횟수는 기존 경기 코인과 같이 걸림)
(function(){
  if(typeof coinSolo !== 'function' || coinSolo.tw) return;
  const cs0 = coinSolo;
  coinSolo = function(res, club){ TWN.paid = false; const r = cs0(res, club); TWN.paid = !!club && !/모두 받았습니다/.test(String(r)); return r; };
  coinSolo.tw = 1;
})();
// 이적시장: 후보를 늘리고, 산 뒤에 값의 일부를 돌려줌
(function(){
  if(typeof marketMake === 'function' && !marketMake.tw){
    const mm0 = marketMake;
    marketMake = function(){ const M = mm0(); try{ const e = TW_SCOUT.extra[twLv('scout')];
      for(let i = 0; i < e; i++){ const pool = CARD_IDS.filter(id => !CLUB.cards[id] && !M.list.includes(id) && ['N', 'R'].includes(CARD[id].gr)); if(pool.length) M.list.push(pickR(pool)); } }catch(err){} return M; };
    marketMake.tw = 1;
  }
  if(typeof marketBuy === 'function' && !marketBuy.tw){
    const mb0 = marketBuy;
    marketBuy = function(id){ const had = !!(CLUB && CLUB.cards[id]), c = CARD[id], r = mb0(id);
      try{ if(!had && CLUB.cards[id] && c){ const pct = TW_SCOUT.refund[twLv('scout')], back = Math.floor(GRADE[c.gr].buy * pct / 100);
        if(back > 0){ coinAdd(back, '스카우트실 돌려받음'); clubSave(); return `${r} 스카우트실 덕분에 ${back}코인을 돌려받았습니다.`; } } }catch(err){}
      return r; };
    marketBuy.tw = 1;
  }
})();
// 훈련장: 혼자 하는 내 구단 경기
CLUB_HOOK.boost.push((p, c) => {
  if(!CLUB || !c || !p) return;
  const t = TW_TRAIN[twLv('train')]; if(!t) return;
  const d = c.kind === 'b' ? t.b : t.p;
  Object.keys(d).forEach(k => { if(typeof p[k] === 'number') p[k] = Math.min(99, p[k] + d[k]); });
});
// 분석실: 경기 시작 때 상대 성향을 알게 되므로 명단이 정해진 뒤 한 번 더 고침
function twLabApply(opts){
  try{
    if(!opts || !opts.club || !opts.rosters || !CLUB) return '';
    const lv = twLv('lab'); if(!lv) return '';
    const opp = (opts.teams || []).find(t => t !== 'club'), st = (typeof teamInfo === 'function' && opp ? teamInfo(opp) : {}).style, sp = TW_STYLE[st]; if(!sp) return '';
    const R = opts.rosters.find(r => r && r.key === 'club'); if(!R) return '';
    const list = sp[1] === 'b' ? [...R.bat, ...(R.bench || [])] : R.pit;
    list.forEach(p => { if(typeof p[sp[2]] === 'number') p[sp[2]] = Math.min(99, p[sp[2]] + TW_LAB[lv]); });
    return `분석실: 상대는 ${sp[0]}라서 우리 ${sp[3]} +${TW_LAB[lv]}.`;
  }catch(e){ return ''; }
}
(function(){
  if(typeof startGame !== 'function' || startGame.tw) return;
  const sg0 = startGame;
  startGame = function(opts, via){ twLabApply(opts); return sg0.apply(this, arguments); };
  startGame.tw = 1;
})();
// 경기 한 번 뒤: 팬 · 단계 보상 · 홈 경기 수입 · 의무실 · 지난 소식 정리
CLUB_HOOK.after.push((res, ctx = {}) => {
  const T = twEnsure(), out = []; if(!T) return out;
  // 팬
  const before = T.fans;
  if(res === 'W'){ T.streak = (T.streak || 0) + 1; twFans(TW_FAN.win + Math.min(T.streak - 1, TW_FAN.streakMax) * TW_FAN.streak); }
  else { T.streak = 0; twFans(res === 'L' ? TW_FAN.lose : TW_FAN.draw); }
  const df = T.fans - before;
  out.push(`팬이 ${df >= 0 ? `${df}명 늘어` : `${-df}명 줄어`} ${T.fans}명이 되었습니다 (${TW_STAGE[twStageOf(T.fans)][1]}).`);
  const now = twStageOf(T.fans);
  while(T.stg < now){ T.stg++; const [, nm, coin, pack] = TW_STAGE[T.stg]; coinAdd(coin, `팬 단계 ${nm}`);
    if(pack){ if(typeof packQAdd === 'function') packQAdd(pack, 1); else coinAdd(PACKS[pack].price, '팬 단계 카드팩 대신'); }
    out.push(`팬 단계가 '${nm}'이 되었습니다! 보상 ${coin}코인${pack ? `과 ${PACK_KO ? PACK_KO[pack] : '카드팩'} 1개` : ''}을 받았습니다.`); }
  // 구장: 홈 경기 수입 (경기 코인을 받은 경기만, 온라인 제외)
  const home = ctx.side === 1 && !ctx.online;
  if(home && TWN.paid && T.lv.ground > 0){
    const n = twGroundIncome(T.fans, T.lv.ground, res); coinAdd(n, '구장 홈 경기 수입');
    const d = todayKey(); if(T.inc.day !== d) T.inc = { day:d, n:0, sum:0 }; T.inc.n++; T.inc.sum += n;
    out.push(`구장 홈 경기 수입 ${n}코인을 받았습니다 (${res === 'W' ? '승리' : '지거나 비겨서 절반'}).`);
  }
  TWN.paid = false;
  // 의무실: 새로 다친 선수 (이전에 못 본 부상)
  const cut = TW_CLINIC[T.lv.clinic], seen = {};
  Object.entries(CLUB.st || {}).forEach(([id, s]) => {
    if(!(s.inj > 0)) return;
    if(!(id in T.injSeen) && cut > 0 && CARD[id] && s.inj > 1){ const was = s.inj; s.inj = Math.max(1, s.inj - cut); if(s.inj < was) out.push(`의무실 덕분에 ${CARD[id].name} 선수의 회복이 ${was - s.inj}경기 빨라집니다 (${s.inj}경기 쉼).`); }
    seen[id] = s.inj;
  });
  T.injSeen = seen;
  // 지난 소식: 답하지 않고 두면 사라짐 (손해 없음)
  CLUB.news = CLUB.news.filter(n => { if(typeof n.k === 'string' && n.k.startsWith('tw_') && n.until != null && CLUB.games >= n.until){ out.push(`지난 소식: ${newsText(n).split('.')[0]}. 답하지 않아 지나갔습니다.`); return false; } return true; });
  return out;
});

/* ---------- 소식 ---------- */
const TW_FIRMS = ['푸른솔 식품', '다온 건설', '한울 전자', '새벽 은행', '하늘길 여행사', '바른 약국 연합', '해든 문구', '온새미 우유'];
const TW_MASCOT = ['달곰이', '두루미', '방울이', '솔이', '타요', '구름이', '단비', '하랑이'];
const TW_NEWBIE = ['마루한', '채이솔', '진가온', '소하람', '유단아', '차도결', '피예찬', '연서호'];
const twPick2 = a => { const i = Math.floor(rnd01() * a.length); let j = Math.floor(rnd01() * (a.length - 1)); if(j >= i) j++; return [a[i], a[j]]; };
const twAct = () => activeIds().filter(id => CARD[id] && !outNow(id));
const twO = (p, coin, fans, msg, extra) => ({ p, coin, fans, msg, ...(extra || {}) });
// 선택지: label, pay(먼저 내는 코인), outs(결과 목록: p는 %, coin·fans는 변화, msg는 안내)
const TW_CHOICE = {
  sponsor:  { w:4, exp:10, init: () => ({ a:twPick2(TW_FIRMS) }),
    text: n => `후원 계약 제안이 두 곳에서 왔습니다. ${n.a[0]}은 조건이 정해진 안정 계약, ${n.a[1]}은 큰 금액을 걸지만 협상에 달린 계약입니다.`,
    yes: n => ({ label:`${n.a[0]}과 안정 계약`, outs:[twO(100, 200, 0, `${n.a[0]}과 계약했습니다.`)] }),
    no:  n => ({ label:`${n.a[1]}과 큰 계약 도전`, outs:[twO(40, 500, 30, `${n.a[1]}과 큰 계약이 성사됐습니다.`), twO(60, 50, 0, `${n.a[1]}이 조건을 줄여 작은 계약이 되었습니다.`)] }) },
  signing:  { w:4, exp:8,
    text: () => '팬 사인회를 열자는 의견이 나왔습니다. 크게 열면 팬이 많이 오지만 준비비가 들고, 날씨와 일정에 따라 사람 수가 달라집니다.',
    yes: () => ({ label:'크게 열기', pay:200, outs:[twO(65, 500, 150, '사인회에 팬이 몰렸습니다.'), twO(35, 100, 30, '사람이 적어 아쉬운 사인회였습니다.')] }),
    no:  () => ({ label:'작게 열기', outs:[twO(100, 100, 40, '작은 사인회를 열었습니다.')] }) },
  blackout: { w:3, exp:6,
    text: () => '홈 구장 조명이 나갔습니다. 업체를 불러 바로 고치거나, 동네 기사님들의 도움을 기다릴 수 있습니다.',
    yes: () => ({ label:'업체를 불러 바로 고치기', pay:250, outs:[twO(100, 0, 20, '조명을 바로 고쳐 팬들이 안심했습니다.')] }),
    no:  () => ({ label:'동네 기사님들 도움 기다리기', outs:[twO(60, 0, 60, '동네 기사님들이 무료로 고쳐 주어 팬들이 기뻐했습니다.'), twO(40, -250, -20, '복구가 늦어져 비용 250코인이 들었습니다.')] }) },
  mascot:   { w:3, exp:10, init: () => ({ a:twPick2(TW_MASCOT) }),
    text: n => `마스코트 이름 공모가 끝났습니다. 1위 후보는 '${n.a[0]}', 2위 후보는 '${n.a[1]}'입니다. 하나를 고르세요.`,
    yes: n => ({ label:`'${n.a[0]}'로 정하기`, outs:[twO(80, 150, 80, `'${n.a[0]}'가 귀엽다고 인기를 끌었습니다.`), twO(20, 0, 20, `'${n.a[0]}'는 조용히 자리 잡았습니다.`)] }),
    no:  n => ({ label:`'${n.a[1]}'로 정하기`, outs:[twO(50, 400, 150, `'${n.a[1]}' 인형이 불티나게 팔렸습니다.`), twO(50, 0, 0, `'${n.a[1]}'는 반응이 시큰둥했습니다.`)] }) },
  kids:     { w:3, exp:8,
    text: () => '지역 어린이 야구 교실을 열어 달라는 부탁이 왔습니다. 열면 준비비가 들지만 아이들과 가족이 구장을 찾습니다.',
    yes: () => ({ label:'교실 열기', pay:100, outs:[twO(60, 250, 80, '아이들이 가득 모여 교실이 성황이었습니다.'), twO(40, 100, 40, '작은 규모로 교실을 마쳤습니다.')] }),
    no:  () => ({ label:'이번에는 사양하기', outs:[twO(100, 0, 0, '이번에는 교실을 열지 않았습니다.')] }) },
  uniform:  { w:3, exp:10,
    text: () => '새 시즌 유니폼을 새로 만들자는 의견이 있습니다. 화려한 디자인은 비용이 들고 호불호가 갈립니다.',
    yes: () => ({ label:'화려한 새 디자인', pay:200, outs:[twO(55, 450, 100, '새 유니폼이 잘 팔렸습니다.'), twO(45, 100, -20, '새 유니폼은 호불호가 갈렸습니다.')] }),
    no:  () => ({ label:'지금 유니폼 그대로', outs:[twO(100, 0, 10, '익숙한 유니폼을 그대로 입기로 했습니다.')] }) },
  tv:       { w:3, exp:8,
    text: () => '방송사에서 구단 소개 프로그램 출연을 제안했습니다. 촬영에 응하면 큰 보수를 기대할 수 있지만 방송이 어떻게 나올지는 모릅니다.',
    yes: () => ({ label:'출연하기', outs:[twO(60, 450, 100, '방송이 화제가 되어 출연료와 후원이 이어졌습니다.'), twO(40, 100, 0, '방송은 조용히 지나갔습니다.')] }),
    no:  () => ({ label:'촬영은 거절하고 인터뷰만 하기', outs:[twO(100, 80, 30, '짧은 인터뷰만 하고 사례를 받았습니다.')] }) },
  bus:      { w:3, exp:5,
    text: () => '원정 버스가 고속도로에서 고장 났습니다. 수리를 맡기거나, 대체 버스를 빌릴 수 있습니다.',
    yes: () => ({ label:'수리 맡기기', outs:[twO(100, -150, 0, '수리비 150코인이 들었습니다.')] }),
    no:  () => ({ label:'대체 버스 빌리기', outs:[twO(60, -50, 0, '싸게 대체 버스를 빌렸습니다.'), twO(40, -300, 0, '급해서 비싸게 빌렸습니다.')] }) },
  anthem:   { w:3, exp:10,
    text: () => '팬들이 보낸 응원가 가운데 두 곡이 최종 후보입니다. 신나는 곡과 따라 부르기 쉬운 곡 가운데 고르세요.',
    yes: () => ({ label:'신나는 곡', outs:[twO(60, 150, 90, '신나는 응원가가 구장을 들썩이게 했습니다.'), twO(40, 0, 30, '곡이 어려워 따라 부르는 팬이 적었습니다.')] }),
    no:  () => ({ label:'따라 부르기 쉬운 곡', outs:[twO(80, 100, 60, '모두가 따라 부르는 응원가가 되었습니다.'), twO(20, 0, 20, '무난하게 자리 잡았습니다.')] }) },
  friendly: { w:3, exp:8,
    text: () => '이웃 지역 팀이 연습 경기를 제안했습니다. 이기면 사례금이 크지만 결과는 해 봐야 압니다.',
    yes: () => ({ label:'연습 경기 하기', outs:[twO(55, 350, 60, '연습 경기에서 이겨 사례금을 받았습니다.'), twO(45, 100, -20, '연습 경기에서 졌지만 사례금 일부를 받았습니다.')] }),
    no:  () => ({ label:'정중히 사양하기', outs:[twO(100, 0, 0, '연습 경기 제안을 사양했습니다.')] }) },
  tryout:   { w:3, exp:12, init: () => ({ who: pickR(TW_NEWBIE) }),
    text: n => `가상 인물 ${n.who}가 입단 시험을 보고 싶다고 찾아왔습니다. 합격시키면 시험 비용이 들고, 가상 유망주 카드 한 장이 구단에 들어옵니다.`,
    yes: n => ({ label:`${n.who} 합격시키기`, pay:200, outs:[twO(100, 0, 30, `${n.who}가 합격했습니다.`, { give:'fic' })] }),
    no:  n => ({ label:'돌려보내기', outs:[twO(100, 0, 0, `${n.who}를 돌려보냈습니다.`)] }) },
  snack:    { w:3, exp:6,
    text: () => '긴 연전으로 선수단이 지쳐 보입니다. 간식 차를 크게 부르면 기운을 낼 수 있습니다.',
    yes: () => ({ label:'간식 차 부르기', pay:150, outs:[twO(100, 0, 0, '간식 차 덕분에 선수 세 명의 컨디션이 좋아졌습니다.', { form:3 })] }),
    no:  () => ({ label:'그냥 넘어가기', outs:[twO(100, 0, 0, '간식 차는 부르지 않았습니다.')] }) },
  donate:   { w:3, exp:10,
    text: () => '지역 보육원에서 야구 용품을 나누어 달라는 부탁이 왔습니다.',
    yes: () => ({ label:'용품 기부하기', pay:200, outs:[twO(70, 0, 120, '기부 소식이 퍼져 팬이 늘었습니다.'), twO(30, 150, 80, '기부에 감동한 후원사가 150코인을 보탰습니다.')] }),
    no:  () => ({ label:'이번에는 어렵다고 답하기', outs:[twO(100, 0, -10, '아쉬워하는 목소리가 조금 있었습니다.')] }) },
};
const twMoney = d => d > 0 ? `코인 +${d}` : d < 0 ? `코인 ${d}` : '';
function twOptText(o){
  const one = o.outs.length === 1, part = x => [twMoney(x.coin), x.fans ? `팬 ${x.fans > 0 ? '+' : ''}${x.fans}` : '', x.give ? '가상 유망주 카드 1장' : '', x.form ? `선수 ${x.form}명 컨디션 상승` : ''].filter(Boolean).join(', ') || '변화 없음';
  return `${o.label}${o.pay ? ` (먼저 ${o.pay}코인)` : ''}: ${one ? '확실히 ' + part(o.outs[0]) : o.outs.map(x => `${x.p}% ${part(x)}`).join(' / ')}`;
}
function twAnswer(kind, n, yes){
  const o = TW_CHOICE[kind][yes ? 'yes' : 'no'](n);
  if(o.pay && coins() < o.pay) return null;
  let r = rnd01() * 100, out = o.outs[o.outs.length - 1];
  for(const x of o.outs){ r -= x.p; if(r < 0){ out = x; break; } }
  if(o.pay) coinAdd(-o.pay, `${TW_CHOICE[kind].t || '구단 소식'}: ${o.label}`);
  const got = twCoin(out.coin, `구단 소식: ${o.label}`); if(out.fans) twFans(out.fans);
  let more = '';
  if(out.give){ const pool = CARD_IDS.filter(id => CARD[id].fic && !CLUB.cards[id]); if(pool.length){ const id = pickR(pool); clubGive(id); more = ` 가상 유망주 ${CARD[id].name} 카드가 구단에 들어왔습니다.`; } else { twCoin(300, '입단 시험 보상'); more = ' 가상 유망주 카드를 모두 가지고 있어 300코인으로 대신했습니다.'; } }
  if(out.form){ twAct().sort(() => rnd01() - 0.5).slice(0, 3).forEach(id => { const st = CLUB.st[id] || (CLUB.st[id] = {}); if(!st.form) st.form = { d:4, n:out.form }; }); }
  const sum = [o.pay ? `${o.pay}코인을 먼저 썼고` : '', got ? `코인 ${got > 0 ? '+' : ''}${got}` : '', out.fans ? `팬 ${out.fans > 0 ? '+' : ''}${out.fans}` : ''].filter(Boolean).join(', ');
  return `${out.msg}${more}${sum ? ` (${sum})` : ''}`;
}
Object.keys(TW_CHOICE).forEach(k => {
  const D = TW_CHOICE[k], key = 'tw_' + k;
  CLUB_HOOK.news[key] = { text: n => D.text(n), yes: n => twOptText(D.yes(n)), no: n => twOptText(D.no(n)), answer: (n, yes) => twAnswer(k, n, yes),
    short: n => `코인이 모자라 지금은 고를 수 없습니다. 나중에 다시 정하거나 그대로 두세요. 답하지 않으면 ${Math.max(0, (n.until || 0) - CLUB.games)}경기 뒤에 저절로 지나갑니다.` };
  CLUB_HOOK.event.push({ k:key, w:D.w, ok: () => !!CLUB && !CLUB.news.some(n => n.k === key) && CLUB.news.filter(n => String(n.k).startsWith('tw_')).length < 3,
    run: () => { addNews({ k:key, until: CLUB.games + D.exp, ...(D.init ? D.init() : {}) }); return `구단에 소식이 왔습니다: ${D.text(CLUB.news[CLUB.news.length - 1]).split('.')[0]}. 구단 소식에서 골라 주세요 (답하지 않으면 ${D.exp}경기 뒤에 지나갑니다).`; } });
});
// 바로 일어나는 소식 (좋은 일 위주, 이름은 좋은 일에만)
const twName = () => { const l = twAct(); return l.length ? CARD[pickR(l)].name : ''; };
const TW_PLAIN = [
  { k:'fanvote', w:1.5, run: () => { const nm = twName(); if(!nm) return ''; twFans(60); twCoin(150, '팬 투표 1위'); return `팬 투표에서 ${nm} 선수가 1위를 했습니다. 팬 +60, 코인 +150.`; } },
  { k:'trainfx', w:1.5, run: () => { const l = twAct(); if(!l.length) return ''; const id = pickR(l), st = CLUB.st[id] || (CLUB.st[id] = {}); if(st.form) return ''; st.form = { d:4, n:3 }; return `${CARD[id].name} 선수가 훈련 성과를 보였습니다. 3경기 동안 능력치가 조금 오릅니다.`; } },
  { k:'fanletter', w:1.5, run: () => { twFans(30); return '팬들이 정성껏 쓴 편지가 한 상자 도착했습니다. 팬 +30.'; } },
  { k:'interview', w:1.2, run: () => { twFans(50); return '지역 신문이 구단 이야기를 크게 실었습니다. 팬 +50.'; } },
  { k:'fullhouse', w:1.2, run: () => { twFans(40); twCoin(250, '만원 관중'); return '날씨가 좋아 구장이 가득 찼습니다. 팬 +40, 코인 +250.'; } },
  { k:'souvenir', w:1.2, run: () => { const big = rnd01() < 0.6, n = big ? 300 : 100; twCoin(n, '기념품 판매'); return `구단 기념품 판매 ${big ? '가 잘 되어' : '는 평범해'} 코인 +${n}.`; } },
  { k:'rain', w:1, run: () => { twCoin(-100, '우천 회식'); twFans(20); return '비 때문에 연습이 취소되어 다 같이 회식을 했습니다. 코인 -100, 팬 +20.'; } },
  { k:'cat', w:1, run: () => { twFans(30); return '길고양이가 구장에 자리를 잡고 경기를 구경합니다. 사진이 퍼져 팬 +30.'; } },
  { k:'pitch', w:1, run: () => { twFans(40); twCoin(50, '시구 행사'); return '동네 어르신이 시구를 하고 구단에 간식을 보냈습니다. 팬 +40, 코인 +50.'; } },
  { k:'radio', w:1, run: () => { twFans(40); return '라디오에서 우리 구단 팬의 사연이 소개되었습니다. 팬 +40.'; } },
  { k:'neighbor', w:1, run: () => { twCoin(120, '이웃 가게 후원'); return '구장 앞 이웃 가게들이 후원금을 모아 전해 주었습니다. 코인 +120.'; } },
];
TW_PLAIN.forEach(e => CLUB_HOOK.event.push({ k:'tw_' + e.k, w:e.w, ok: () => !!CLUB, run: () => { twEnsure(); return e.run(); } }));
const TW_EVENTS = Object.keys(TW_CHOICE).length + TW_PLAIN.length;

/* ---------- 화면 ---------- */
const TW_UI = { fac:'ground' };
function townSub(){
  if(!CLUB) return '';
  const T = twEnsure(), tot = Object.values(T.lv).reduce((s, x) => s + x, 0);
  return `팬 ${T.fans}명 · ${twShopReady() ? '수입 받기' : TW_STAGE[twStageOf(T.fans)][1]}`;
}
const townDot = () => !!CLUB && twShopReady();
const twnStars = lv => '★'.repeat(lv) + '☆'.repeat(TW_MAX - lv);
function twNextTxt(f){ const lv = twLv(f.k); return lv >= TW_MAX ? '가장 높은 단계' : `올리기 ${f.cost[lv]}코인`; }
function townScreen(){
  const T = twEnsure(), st = twStageOf(T.fans), nx = TW_STAGE[st + 1], me = TW_STAGE[st];
  const ready = twShopReady();
  return { kind:'tw-home', skTitle:'구단 키우기', fans:T.fans, stage:st, stageName:me[1], nextAt: nx ? nx[0] : 0, nextName: nx ? nx[1] : '', prevAt: me[0], coin:coins(), shopReady:ready,
    fac: TW_FAC.map(f => ({ k:f.k, name:f.name, ico:f.ico, lv:twLv(f.k), short:f.short, next:twNextTxt(f) })),
    q:`구단 키우기입니다. 팬 ${T.fans}명, 별명은 '${me[1]}'입니다. 가진 코인 ${coins()}개. 시설을 고르면 자세히 보고 올릴 수 있습니다.`, back: v => go(clubHomeScreen, v),
    note:[nx ? `다음 별명 '${nx[1]}'까지 팬 ${nx[0] - T.fans}명 남았습니다.` : '가장 높은 별명 \'전국구 구단\'입니다.', '이기면 팬이 늘고 지면 조금 줄어듭니다.'],
    opts:[
      ...TW_FAC.map((f, i) => ({ n: i + 1, key:'f-' + f.k, t:`${f.name}: ${twLv(f.k)}단계`, s:`${twEff(f.k, twLv(f.k))} ${twNextTxt(f)}.`, act: v => { TW_UI.fac = f.k; go(townFacScreen, v); } })),
      { n:7, key:'shop', t: ready ? `팬 상점 오늘 수입 받기: ${TW_SHOP[T.lv.shop]}코인` : T.lv.shop > 0 ? '팬 상점 오늘 수입: 받았음' : '팬 상점 오늘 수입: 상점이 아직 없음', hide: !T.lv.shop, act: v => { const r = twShopTake(); go(townScreen, v, [r.text]); } },
      { n:8, key:'fans', t:'팬 단계 보기', s:'별명 8단계와 단계마다 받는 보상', act: v => go(townFansScreen, v) },
      { n:9, key:'back', t:'구단 첫 화면으로', act: v => go(clubHomeScreen, v) },
    ] };
}
function townFacScreen(){
  const k = TW_UI.fac, f = twFac(k) || TW_FAC[0], lv = twLv(f.k), max = lv >= TW_MAX, cost = max ? 0 : f.cost[lv];
  const levels = Array.from({ length:TW_MAX }, (_, i) => ({ lv:i + 1, cost:f.cost[i], eff:twShort(f.k, i + 1), done: lv >= i + 1 }));
  return { kind:'tw-fac', skTitle:f.name, fk:f.k, name:f.name, ico:f.ico, lv, max, cost, cur:twEff(f.k, lv), nextEff: max ? '' : twEff(f.k, lv + 1), levels, coin:coins(),
    q:`${f.name} ${lv}단계입니다. ${twEff(f.k, lv)} ${max ? '가장 높은 단계입니다.' : `다음 ${lv + 1}단계는 ${cost}코인입니다. 가진 코인 ${coins()}개.`}`, back: v => go(townScreen, v),
    note: levels.map(x => `${x.lv}단계 (${x.cost}코인): ${x.eff}${x.done ? ' [올림]' : ''}`),
    opts:[
      { n:1, key:'up', t:`${lv + 1}단계로 올리기: ${cost}코인`, hide: max, s: twEff(f.k, lv + 1), act: v => { const r = townUp(f.k); if(!r.ok){ stay(r.text); return; } go(townFacScreen, v, [r.text]); } },
      { n:9, key:'back', t:'구단 키우기로', act: v => go(townScreen, v) },
    ] };
}
function townFansScreen(){
  const T = twEnsure(), st = twStageOf(T.fans);
  return { kind:'tw-fans', skTitle:'팬 단계', fans:T.fans, stage:st, rows: TW_STAGE.map(([at, nm, coin, pack], i) => ({ i, at, nm, coin, pack, on: i <= st, now: i === st })),
    q:`팬 단계입니다. 지금 팬 ${T.fans}명, 별명은 '${TW_STAGE[st][1]}'입니다. 단계가 오르면 보상을 한 번 받습니다.`, back: v => go(townScreen, v),
    note: TW_STAGE.map(([at, nm, coin, pack], i) => `${i + 1}단계 ${nm}: 팬 ${at}명 이상${i ? `, 보상 ${coin}코인${pack ? `과 ${PACK_KO[pack]} 1개` : ''}` : ''}${i === st ? ' [지금]' : ''}`),
    opts:[{ n:9, key:'back', t:'구단 키우기로', act: v => go(townScreen, v) }] };
}

/* ---------- 화면 보며 하기 ---------- */
const twE = s => typeof esc === 'function' ? esc(s) : String(s);
const twOpt = (S, key) => (S.opts || []).find(o => o.key === key && !o.hide);
const twBar = (a, b) => `<span class="tw-bar" aria-hidden="true"><i style="width:${b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 100}%"></i></span>`;
const twBack = (S, label) => { const o = twOpt(S, 'back'); return o ? `<div class="cl-act">${hubBtns([[o, 'back', label || '구단으로']], 1)}</div>` : ''; };
function twHomeSkin(S){
  const tiles = S.fac.map(f => { const o = twOpt(S, 'f-' + f.k);
    return `<button type="button" class="tw-tile" data-sk="opt" data-n="${o.n}" aria-label="${twE(`${o.t}. ${o.s}`)}">${hubIco(f.ico)}<b>${twE(f.name)}</b><span class="tw-st" aria-hidden="true">${twnStars(f.lv)}</span><small>${twE(f.next)}</small></button>`; }).join('');
  const shop = twOpt(S, 'shop'), fans = twOpt(S, 'fans');
  return `<div class="tw-fan panel"><div class="tw-ft"><span class="tw-fn"><b>${S.fans.toLocaleString('ko-KR')}</b><small>명</small></span><span class="tw-nm"><small>별명 ${S.stage + 1}/${TW_STAGE.length}단계</small><b>${twE(S.stageName)}</b></span></div>
    ${twBar(S.fans - S.prevAt, S.nextAt ? S.nextAt - S.prevAt : 0)}<div class="tw-fb"><small class="tw-nx">${S.nextAt ? `다음 '${twE(S.nextName)}'까지 ${S.nextAt - S.fans}명` : '가장 높은 별명입니다'}</small>${clCoin()}</div></div>
    <div class="tw-grid">${tiles}</div>
    <div class="tw-acts">${shop ? `<button type="button" class="tw-btn${S.shopReady ? ' pri' : ''}" data-sk="opt" data-n="${shop.n}">${hubIco('shop')}<b>${twE(S.shopReady ? '오늘 수입 받기' : '오늘 수입 받음')}</b></button>` : ''}<button type="button" class="tw-btn" data-sk="opt" data-n="${fans.n}">${hubIco('stand')}<b>팬 단계</b></button></div>${twBack(S)}`;
}
function twFacSkin(S){
  const up = twOpt(S, 'up');
  const rows = S.levels.map(x => `<li class="${x.done ? 'on' : ''}${x.lv === S.lv + 1 ? ' nx' : ''}"><b>${x.lv}단계</b><span>${twE(x.eff)}</span><em>${x.cost}코인</em></li>`).join('');
  return `<div class="tw-fh panel">${hubIco(S.ico)}<span><b>${twE(S.name)}</b><span class="tw-st" aria-hidden="true">${twnStars(S.lv)}</span></span>${clCoin()}</div>
    <p class="tw-cur"><small>지금</small>${twE(S.cur)}</p>
    <ol class="tw-lvs">${rows}</ol>
    ${up ? `<button type="button" class="crplay tw-up" data-sk="opt" data-n="${up.n}"><span class="pp">▲</span><span><b>${twE(`${S.lv + 1}단계로 올리기`)}</b><small>${S.cost}코인${S.cost > S.coin ? ' · 코인이 모자랍니다' : ''}</small></span></button>` : '<p class="tw-max">가장 높은 단계입니다</p>'}${twBack(S, '구단 키우기로')}`;
}
function twFansSkin(S){
  return `<div class="tw-fh panel"><span><b>팬 ${S.fans.toLocaleString('ko-KR')}명</b><small>단계가 오르면 보상을 한 번 받습니다</small></span></div>
    <ol class="tw-lvs tw-stg">${S.rows.map(r => `<li class="${r.on ? 'on' : ''}${r.now ? ' nx' : ''}"><b>${twE(r.nm)}</b><span>팬 ${r.at.toLocaleString('ko-KR')}명 이상</span><em>${r.i ? `${r.coin}코인${r.pack ? ' + 팩' : ''}` : '시작'}</em></li>`).join('')}</ol>${twBack(S, '구단 키우기로')}`;
}
// 구단 소식(고를 일이 있는 소식): 이야기 글 아래에 선택지를 큰 단추로 (긴 확률 글도 잘리지 않게)
function twNewsSkin(S){
  const opts = (S.opts || []).filter(o => !o.hide && o.n !== 9), later = (S.opts || []).find(o => o.n === 9);
  const card = o => { const i = o.t.indexOf(': '), a = i > 0 ? o.t.slice(0, i) : o.t, b = i > 0 ? o.t.slice(i + 2) : o.s || '';
    return `<button type="button" class="tw-nopt" data-sk="opt" data-n="${o.n}" aria-label="${twE(o.t)}"><b>${twE(a)}</b>${b ? `<small>${twE(b)}</small>` : ''}</button>`; };
  const say = (S.say || []).filter(l => typeof l === 'string' || (l && l.s)).map(l => `<p class="tw-nsay">${twE(l.s || l)}</p>`).join('');
  return `<div class="tw-news panel"><p class="tw-nq">${twE(S.q)}</p>${say}</div><div class="tw-nopts">${opts.map(card).join('')}</div>
    ${later ? `<button type="button" class="tw-btn tw-later" data-sk="opt" data-n="${later.n}"><b>${twE(later.t)}</b></button>` : ''}`;
}
function twRegister(){
  if(typeof CAREER_SK === 'undefined' || CAREER_SK['tw-home']) return;
  Object.assign(CAREER_SK, { 'tw-home':twHomeSkin, 'tw-fac':twFacSkin, 'tw-fans':twFansSkin, 'cl-news':twNewsSkin });
}
if(typeof window !== 'undefined') window.addEventListener('load', twRegister);

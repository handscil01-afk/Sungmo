'use strict';
/* ===================== 내 구단: 트레이드 시장 (2027-01-02 사용자 요청) =====================
   "트레이드 하는거 시장을 만들어서 올려두고 … 내가 팔고싶은거 원하는 금액에 올려두고 확인해서 다른사람이 살 수 있게하고. 조건걸어서 어느 카드랑 교환을 한다던가
    카드랑 다른재화랑 같이해서 교환한다던가. 빌려주는것도 … 내꺼지만 쓰진못하고 일정 기간동안 대여"
   - 종류(k): sell 팔기(코인) · swap 바꾸기(정한 카드 wc 또는 등급 wg, 코인 더 받기 p나 더 주기 g) · loan 빌려주기(d일, 값 p)
   - 서버 baseball/market/items/{번호}: 한 물건이 한 줄. st: open(올라와 있음) → sold(팔림·바꿈) · lent(빌려줌) → back(먼저 돌려줌) · off(내림).
     사는 것은 open일 때 단 한 번만 됨(서버 규칙이 차례로 확인하므로 두 사람이 함께 눌러도 먼저 닿은 한 사람만). 줄은 지우지 않음
   - 카드와 코인은 서버 줄을 보고 이 기기 구단에 적용함(tmkApply). 줄마다 단계(s)를 나눠, 적용한 단계를 구단(CLUB.tmk)과 코인(bb_coin.tmk)에 적어 두므로
     같은 단계를 두 번 하지 않음. 거래 도중 앱이 꺼지거나, 다른 기기로 열거나, 백업으로 되돌려도 서버 줄을 다시 보고 빠진 단계만 함
   - 내놓은 카드는 그 자리에서 구단을 떠나 시장에 맡겨짐(쓰거나 재료로 넣거나 또 내놓을 수 없음). 내리거나 기한(7일)이 지나거나 빌려준 기간이 끝나면 돌아옴
   - 빌린 카드는 CLUB.cards[id].loan = { id, due, n }: 명단에 넣어 쓸 수 있고 강화·팔기·재료·시장은 안 됨. 기한이 되면 저절로 빠짐(인터넷이 없어도 기기 시계로)
   - 계정이 있어야 함(계정 없는 기기는 번호가 바뀌면 맡긴 카드를 찾을 수 없음). 구단이 처음 거래한 계정(CLUB.tmkOwn)에서만 거래함
   - 시험 모드(?test=1)에서는 서버 대신 이 기기 안의 가짜 시장(TMK_FAKE)을 씀 */
const TMK = { items:null, mine:[], at:0, st:'', err:'', busy:null, load:null, f:'all', pg:0, mpg:0, cur:null, put:null, news:[], srv:0, tick:0 };
const TMK_MAX = 10, TMK_DAY = 864e5, TMK_DUR = 7, TMK_PMAX = 1000000;
const TMK_KIND = { sell:{ n:'팔기', ico:['icons-life', 0] }, swap:{ n:'바꾸기', ico:['icons-op', 12] }, loan:{ n:'빌려주기', ico:['icons-life', 11] } };
const TMK_WG = [['LG3', '불멸'], ['LG2', '전설'], ['LG1', '명예'], ['LG0', '영웅'], ['SS', 'SS'], ['S', 'S'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D']];
const TMK_DAYS = [1, 3, 7, 14];
const tmkTest = () => typeof TEST !== 'undefined' && !!TEST;
const tmkOn = () => tmkTest() || (typeof accCur === 'function' && !!accCur());
const tmkN = n => Number(n || 0).toLocaleString('ko-KR');
const tmkWgName = g => (TMK_WG.find(x => x[0] === g) || [0, g])[1];
const tmkNow = () => Date.now() + TMK.srv;

/* ---------- 서버 읽고 쓰기 ---------- */
const TMK_REAL = {
  async q(k, v, n){ const F = await fbInit(), { R } = F, out = []; const s = await R.get(R.query(R.ref(F.db, 'baseball/market/items'), R.orderByChild(k), R.equalTo(v), R.limitToLast(n))); s.forEach(c => { out.push({ id:c.key, ...c.val() }); }); return out; },
  async get(id){ const F = await fbInit(); const v = (await F.R.get(F.R.ref(F.db, 'baseball/market/items/' + id))).val(); return v ? { id, ...v } : null; },
  async add(o){ const F = await fbInit(), ref = F.R.push(F.R.ref(F.db, 'baseball/market/items')); await F.R.set(ref, { ...o, at: F.R.serverTimestamp() }); return ref.key; },
  async patch(id, o){ const F = await fbInit(); await F.R.update(F.R.ref(F.db, 'baseball/market/items/' + id), o.ta ? { ...o, ta: F.R.serverTimestamp() } : o); },
  async uid(){ return RKDB.uid(); },
  async off(){ const F = await fbInit(); return F.now() - Date.now(); },
};
// 시험 모드의 가짜 시장: 다른 사람 물건 몇 개가 올라와 있음
const TMK_FAKE = {
  db(){ let d = ls.get('bb_tmkfake', null); if(!d || !d.items){ d = { n:0, items:{} }; const pk = (gr, i) => CARD_IDS.filter(x => CARD[x].gr === gr && !CARD[x].fic && !(CLUB && CLUB.cards[x]))[i], T = Date.now(), add = o => { d.items['f' + (++d.n)] = { by:'other' + d.n, v:0, p:0, g:0, at:T - d.n * 36e5, dur:7, st:'open', ...o }; };
      add({ n:'조원석 센터장', k:'sell', c:pk('L', 1), p:12000, v:1 }); add({ n:'함수민', k:'swap', c:pk('E', 3), wg:'S', p:500 }); add({ n:'민수', k:'loan', c:CARD_LEG.find(x => CARD[x].lgr === 2), d:3, p:800 });
      add({ n:'이소흔', k:'sell', c:pk('R', 9), p:900 }); add({ n:'영희', k:'swap', c:CARD_LEG.find(x => CARD[x].lgr === 0), wc:CARD_IDS.find(x => CARD[x].gr === 'L'), g:3000 }); add({ n:'박진해', k:'loan', c:pk('E', 8), d:7, p:0 }); add({ n:'가나다라마바사아자차', k:'sell', c:pk('N', 20), p:150, v:3 }); add({ n:'민수', k:'sell', c:pk('R', 20), p:1300 }); ls.set('bb_tmkfake', d); } return d; },
  async q(k, v){ return Object.entries(this.db().items).filter(([, x]) => x[k] === v).map(([id, x]) => ({ id, ...x })); },
  async get(id){ const x = this.db().items[id]; return x ? { id, ...x } : null; },
  async add(o){ const d = this.db(), id = 'f' + (++d.n); d.items[id] = { ...o, at:Date.now() }; ls.set('bb_tmkfake', d); return id; },
  async patch(id, o){ const d = this.db(); d.items[id] = { ...d.items[id], ...o, ...(o.ta ? { ta:Date.now() } : {}) }; ls.set('bb_tmkfake', d); },
  async uid(){ return 'me'; }, async off(){ return 0; },
};
const tmkDB = () => TMK.db || (tmkTest() ? TMK_FAKE : TMK_REAL);
// 인터넷이 끊기면 Firebase는 끝없이 기다리므로 시간을 정해 둠 (보낸 것은 다시 이어지면 닿을 수 있어, 그때 tmkApply가 맞춤)
const tmkTime = (p, ms = 15000) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error('늦음'), { code:'tmk/slow' })), ms); })]).finally(() => clearTimeout(t)); };
const tmkDenied = e => /PERMISSION/i.test(String(e && (e.code || e.message)));
function tmkErr(e){
  const m = String(e && (e.code || e.message) || e || '');
  if(/tmk\/slow/.test(m)) return '인터넷이 느려 결과를 확인하지 못했습니다. 잠시 뒤 시장에 다시 들어오면 카드와 코인이 맞춰집니다.';
  if(e && !e.code && /[가-힣]/.test(e.message || '')) return e.message;
  return typeof netErr === 'function' ? netErr(e) : m;
}

/* ---------- 카드를 내주고 받기 ---------- */
// 한 장 내주기. sp: 강화 재료로 모아 둔 같은 카드에서. 돌려주는 값: 내줬으면 true, 이미 없으면 false
function tmkTake(id, sp){
  const o = CLUB.cards[id]; if(!o || !CARD[id]) return false;
  if(sp){ if(!(o.mat > 0)) return false; o.mat--; return true; }
  if(o.loan) return false;
  if(o.mat > 0){ CLUB.cards[id] = { lv:0, mat:o.mat - 1, got:Date.now(), ct:rint01(20, 40) }; return true; }   // 같은 카드 재료가 있으면 그것이 새 카드가 됨
  if(inRoster(id)) clubDrop(id); else { delete CLUB.cards[id]; delete CLUB.st[id]; }
  return true;
}
// 한 장 받기: 이미 있으면 높은 강화 단계를 남기고 강화 재료 1장을 더함
function tmkGive(id, v){
  const o = CLUB.cards[id];
  if(!o){ clubGive(id); CLUB.cards[id].lv = v || 0; return; }
  if(o.loan) o.lv0 = Math.max(o.lv0 || 0, v || 0); else o.lv = Math.max(o.lv || 0, v || 0);
  o.mat = (o.mat || 0) + 1;
}
// 빌린 카드 돌려주기 (그사이 같은 카드를 얻었으면 그것이 내 카드로 남음)
function tmkUnloan(lid){
  const id = Object.keys(CLUB.cards).find(x => CLUB.cards[x].loan && CLUB.cards[x].loan.id === lid); if(!id) return false;
  const o = CLUB.cards[id];
  if(o.mat > 0) CLUB.cards[id] = { lv:o.lv0 || 0, mat:o.mat - 1, got:Date.now(), ct:rint01(20, 40) };
  else if(inRoster(id)) clubDrop(id); else { delete CLUB.cards[id]; delete CLUB.st[id]; }
  return true;
}
// 기한이 지난 빌린 카드 (경기 명단을 만들 때와 구단 화면에서)
function tmkDue(){
  if(!CLUB || !CLUB.cards) return [];
  const out = []; Object.keys(CLUB.cards).forEach(id => { const L = CLUB.cards[id].loan; if(L && L.due <= tmkNow()){ tmkUnloan(L.id); (CLUB.tmk || (CLUB.tmk = {}))[L.id + 'e'] = 1; out.push(`빌린 ${CARD[id] ? CARD[id].name : ''} 카드가 기한이 되어 돌아갔습니다.`); } });
  if(out.length){ clubSave(); TMK.news.push(...out); }
  return out;
}

/* ---------- 서버 줄 → 이 기기 구단에 적용 ----------
   단계: 올린 사람 g(카드와 얹은 코인을 맡김) → p(팔림: 값과 카드를 받음) · r(돌아옴) · f(빌린 값을 받음)
         산 사람 b(값과 카드를 냄) → c(카드와 얹은 코인을 받음) · l(빌린 카드를 받음) → e(빌린 카드를 돌려줌)
   앞 단계(need)에서 내줄 카드가 이미 없었으면(다른 기기에서 먼저 써 버린 때) 뒤 단계는 하지 않음 */
function tmkSteps(r, uid, now){
  const nm = id => CARD[id] ? CARD[id].name : '카드', due = r.k === 'loan' && r.ta ? r.ta + r.d * TMK_DAY : 0, over = r.st === 'back' || (due && now >= due), out = [];
  if(r.by === uid){
    out.push({ s:'g', take:[r.c, r.sp], coin:-(r.g || 0), why:`트레이드 시장에 ${nm(r.c)}와 함께 맡김` });
    if(r.st === 'sold') out.push({ s:'p', need:'g', give:r.pc ? [r.pc, r.pv] : null, coin:r.p, why:`트레이드 시장 ${nm(r.c)}`, say: r.k === 'swap' ? `${r.tn} 님과 ${nm(r.c)} 카드를 바꿔 ${nm(r.pc)} 카드${r.p ? `와 ${tmkN(r.p)}코인` : ''}를 받았습니다.` : `${nm(r.c)} 카드가 ${r.tn} 님에게 팔려 ${tmkN(r.p)}코인을 받았습니다.` });
    if(r.st === 'off') out.push({ s:'r', need:'g', give:[r.c, r.v], coin:r.g || 0, why:`트레이드 시장에서 ${nm(r.c)}를 내림`, say:`시장에서 내린 ${nm(r.c)} 카드가 돌아왔습니다.` });
    if(r.st === 'lent' || r.st === 'back') out.push({ s:'f', need:'g', coin:r.p, why:`${nm(r.c)} 빌려준 값`, say:`${r.tn} 님이 ${nm(r.c)} 카드를 ${r.d}일 동안 빌렸습니다.${r.p ? ` ${tmkN(r.p)}코인을 받았습니다.` : ''}` });
    if((r.st === 'lent' || r.st === 'back') && over) out.push({ s:'r', need:'g', give:[r.c, r.v], coin:0, say:`빌려준 ${nm(r.c)} 카드가 돌아왔습니다.` });
  } else if(r.to === uid){
    out.push({ s:'b', take:r.pc ? [r.pc, r.ps] : null, coin:-r.p, why: r.k === 'loan' ? `${nm(r.c)} 빌린 값` : `트레이드 시장 ${nm(r.c)}` });
    if(r.st === 'sold') out.push({ s:'c', need:'b', give:[r.c, r.v], coin:r.g || 0, why:`트레이드 시장 ${nm(r.c)}`, say:`${nm(r.c)} 카드${r.g ? `와 ${tmkN(r.g)}코인` : ''}를 받았습니다.` });
    if(r.k === 'loan' && r.st !== 'sold'){ out.push({ s:'l', need:'b', loan:{ id:r.id, due, n:r.n }, say:`${nm(r.c)} 카드를 ${r.d}일 동안 빌렸습니다. 편성에서 명단에 넣을 수 있습니다.` }); if(over) out.push({ s:'e', need:'b', un:true, say:`빌린 ${nm(r.c)} 카드를 돌려주었습니다.` }); }
  }
  return out;
}
// 거래 시각이 구단을 만든 때보다 앞선 줄은 다른(옛) 구단의 것이라 넘어감 (기기 시계가 틀릴 수 있어 하루 여유)
const tmkOld = (r, uid) => (r.by === uid ? r.at : r.ta || r.at) < (CLUB.made || 0) - TMK_DAY;
function tmkApply(list, uid, now){
  const C = CLUB, M = C.tmk || (C.tmk = {}), coin = coinState(), K = coin.tmk || (coin.tmk = {}), lines = [], pay = []; let ch = false;
  // 일어난 차례대로: 맡긴 때(at) → 거래한 때(ta) → 돌아온 때
  const ev = []; list.forEach(r => { if(!CARD[r.c] || tmkOld(r, uid)) return; tmkSteps(r, uid, now).forEach((x, i) => ev.push({ r, x, i, t: x.s === 'g' ? r.at : r.st === 'off' ? r.at + 1 : x.s === 'r' || x.s === 'e' ? (r.st === 'back' ? r.ta + 1 : r.ta + r.d * TMK_DAY) : r.ta })); });
  ev.sort((a, b) => a.t - b.t || a.i - b.i).forEach(({ r, x }) => {
    const k = r.id + x.s;
    if(!(k in M)){
      let ok = !x.need || M[r.id + x.need] !== 0;
      if(ok && x.take) ok = tmkTake(x.take[0], x.take[1]);
      if(ok && x.give && CARD[x.give[0]]) tmkGive(x.give[0], x.give[1]);
      if(ok && x.loan){ if(C.cards[r.c]) ok = false; else C.cards[r.c] = { lv:r.v || 0, mat:0, got:Date.now(), loan:x.loan }; }   // 빌린 카드는 도감에 적지 않음
      if(ok && x.un) tmkUnloan(r.id);
      M[k] = ok ? 1 : 0; ch = true;
      if(ok && x.say) lines.push(x.say);
    }
    if(x.coin && M[k] === 1 && !K[k]){ K[k] = 1; pay.push([x.coin, x.why]); }
  });
  if(ch){ C.tmkOwn = C.tmkOwn || uid; lines.slice().reverse().forEach(t => C.log.unshift(`트레이드 시장: ${t}`)); C.log = C.log.slice(0, 60); clubSave(); }
  // 코인: 못 내는 몫은 0 아래로 남겨 두고 다음에 번 코인으로 갚음 (다른 기기에서 먼저 써 버린 때)
  if(pay.length){ const c = coinState(); c.tmk = K; pay.forEach(([d, t]) => { c.n = Math.round(c.n + d); c.log = [{ at:Date.now(), d:Math.round(d), t }, ...(c.log || [])].slice(0, 40); }); ls.set('bb_coin', c); }
  return lines;
}
// 내 거래를 서버에서 읽어 맞춤 (여러 번 불러도 한 번에 하나). 돌려주는 값: 새로 일어난 일 글
const tmkReset = () => Object.assign(TMK, { items:null, mine:[], at:0, st:'', cur:null, put:null, tick:0, uid:null });
function tmkSync(same){
  if(TMK.busy) return TMK.busy;
  TMK.busy = (async () => {
    if(!CLUB || !tmkOn()) return [];
    // 다른 기기에서 바뀐 구단을 먼저 받음 (옛 구단에 적용하면 계정 저장과 어긋남)
    if(!same && !tmkTest() && typeof cloudSync === 'function'){ const s = await tmkTime(cloudSync(), 20000); if(s === 'conflict') return []; if(s === 'err') throw new Error(CLOUD.err); }
    const D = tmkDB(), uid = await tmkTime(D.uid());
    if(CLUB.tmkOwn && CLUB.tmkOwn !== uid){ TMK.st = 'other'; return []; }
    const read = async () => { const [a, b] = await tmkTime(Promise.all([D.q('by', uid, 500), D.q('to', uid, 500)])); return [...a, ...b]; };
    TMK.mine = await read(); TMK.srv = await D.off(); TMK.uid = uid; TMK.st = ''; TMK.err = ''; TMK.tick = Date.now();
    let lines = tmkApply(TMK.mine, uid, tmkNow());
    // 기한이 지난 내 물건과, 맡길 카드가 이미 없는 물건은 내림
    const dead = TMK.mine.filter(r => r.by === uid && r.st === 'open' && !tmkOld(r, uid) && (tmkNow() >= r.at + r.dur * TMK_DAY || CLUB.tmk[r.id + 'g'] === 0));
    if(dead.length){ for(const r of dead) await tmkTime(D.patch(r.id, { st:'off' })).catch(() => {}); TMK.mine = await read(); lines = [...lines, ...tmkApply(TMK.mine, uid, tmkNow())]; }
    return lines;
  })().catch(e => { TMK.err = tmkErr(e); if(tmkDenied(e)) TMK.st = 'wait'; throw e; }).finally(() => { TMK.busy = null; });
  return TMK.busy;
}
// 시장에 올라온 물건 읽기
async function tmkLoad(same){
  const lines = same ? [] : await tmkSync();
  if(TMK.st) return lines;
  const l = await tmkTime(tmkDB().q('st', 'open', 300));
  TMK.items = l.filter(r => CARD[r.c] && TMK_KIND[r.k] && r.by !== TMK.uid && tmkNow() < r.at + r.dur * TMK_DAY && (!r.wc || CARD[r.wc])).sort((a, b) => b.at - a.at);
  TMK.at = Date.now();
  return lines;
}
// 구단 첫 화면: 1분에 한 번 뒤에서 맞추고, 새로 일어난 일을 알림
function tmkHomeTick(){
  tmkDue();
  if(!tmkOn() || tmkTest() || TMK.busy || TMK.st === 'wait' || Date.now() - TMK.tick < 60000) return;
  TMK.tick = Date.now();
  tmkSync().then(l => { if(!l.length) return; TMK.news.push(...l); if(UI.make === clubHomeScreen) go(clubHomeScreen, 'click'); }).catch(() => {});
}
const tmkNews = () => { const t = TMK.news.join(' '); TMK.news = []; return t; };
const tmkOpenMine = () => TMK.mine.filter(r => r.by === TMK.uid && r.st === 'open' && CLUB.tmk && CLUB.tmk[r.id + 'g'] === 1);
const tmkLentOut = () => TMK.mine.filter(r => r.by === TMK.uid && r.st === 'lent' && tmkNow() < r.ta + r.d * TMK_DAY);
const tmkLoans = () => CLUB ? Object.keys(CLUB.cards).filter(id => CLUB.cards[id].loan && CARD[id]) : [];
const tmkSub = () => { if(!tmkOn()) return '계정으로 다른 사람과 사고 바꾸고 빌림'; const a = tmkOpenMine().length, b = tmkLoans().length, c = tmkLentOut().length; return [a ? `내놓음 ${a}` : '', c ? `빌려줌 ${c}` : '', b ? `빌림 ${b}` : ''].filter(Boolean).join(' · ') || '사고, 바꾸고, 빌리기'; };
const tmkDot = () => false;
const tmkLeft = t => { const h = Math.ceil((t - tmkNow()) / 36e5); if(h <= 0) return '0시간'; return h >= 24 ? `${Math.floor(h / 24)}일${h % 24 && h < 72 ? ` ${h % 24}시간` : ''}` : `${h}시간`; };

/* ---------- 물건 글 ---------- */
const tmkWant = r => r.wc ? `${cardName(CARD[r.wc], 1)}` : `${tmkWgName(r.wg)}등급 1장`;
const tmkAsk = r => r.k === 'sell' ? `${tmkN(r.p)}코인에 팝니다` : r.k === 'loan' ? `${r.d}일 동안 ${r.p ? `${tmkN(r.p)}코인에` : '코인 없이'} 빌려줍니다` : `${r.wc ? `${cardLabel(CARD[r.wc], true, true)} 카드와` : `${tmkWgName(r.wg)}등급 카드 1장과`} 바꿉니다.${r.p ? ` 코인 ${tmkN(r.p)}개를 더 받습니다` : r.g ? ` 코인 ${tmkN(r.g)}개를 얹어 드립니다` : ''}`;
// 그림 화면의 짧은 표: [종류, 큰 글, 작은 글]
const tmkSh = n => n >= 1e5 && n % 1000 === 0 ? `${n / 1e4}만` : tmkN(n);   // 좁은 값표: 십만부터는 만 단위로 (정확한 값은 물건 화면에)
const tmkTag = r => r.k === 'sell' ? [tmkSh(r.p), '코인'] : r.k === 'loan' ? [`${r.d}일`, r.p ? `${tmkSh(r.p)}코인` : '무료'] : [r.wc ? CARD[r.wc].pname || CARD[r.wc].name : `${tmkWgName(r.wg)}등급`, r.p ? `+${tmkSh(r.p)}코인` : r.g ? `${tmkSh(r.g)} 얹음` : '카드와 교환'];
const tmkBase = (id, v) => { const c = CARD[id]; return Math.round(GRADE[c.gr].buy * (c.leg ? 1 + c.lgr : 1) * (1 + (v || 0) * .2) / 50) * 50; };
// 이 카드를 내줄 수 있는지: 안 되면 이유, 되면 ''. 재료로 모아 둔 같은 카드가 있으면 그것을 먼저 씀
const tmkSpare = id => !!CLUB.cards[id] && CLUB.cards[id].mat > 0 && !CLUB.cards[id].loan;
function tmkNoGo(id){
  const o = CLUB.cards[id], c = CARD[id]; if(!o || !c) return '가지고 있지 않은 카드입니다.';
  if(o.loan) return '빌린 카드는 내놓을 수 없습니다.';
  if((CLUB.pendDup || []).includes(id)) return '같은 카드를 어떻게 할지 먼저 정해 주세요.';
  if(o.mat > 0) return '';
  if(inRoster(id)) return '명단에 든 선수입니다. 편성에서 먼저 빼 주세요.';
  if(outNow(id)) return '다치거나 출장 정지인 선수는 내놓을 수 없습니다.';
  if(CLUB.news.some(n => n.id === id)) return '구단 소식에서 이 선수의 일을 먼저 정해 주세요.';
  return '';
}
const tmkPayFit = (r, id) => r.wc ? id === r.wc : CARD[id].letter === r.wg;

/* ---------- 거래하기 ---------- */
function tmkWaitScreen(){ return { kind:'tmk-wait', skTitle:'트레이드 시장', q: TMK.label || '시장에 다녀오는 중입니다…', opts:[] }; }
// 서버에 쓰는 일: 구단을 계정과 맞춤 → 내 거래를 맞춤 → 일을 함 → 다시 맞추고 계정에 저장
async function tmkDo(label, fn, next){
  TMK.label = label; go(tmkWaitScreen, 'click');
  const end = (f, l) => { if(UI.make === tmkWaitScreen) go(f, 'click', l.filter(Boolean)); else TMK.news.push(...l.filter(Boolean)); };
  try{
    if(TMK.busy) await TMK.busy.catch(() => {});
    const pre = await tmkSync(); if(!tmkTest() && typeof CLOUD === 'object' && CLOUD.conflict){ end(cloudPickScreen, ['먼저 어느 구단을 쓸지 골라 주세요.']); return; }
    if(TMK.st === 'other') throw new Error('이 구단은 다른 계정에서 거래하던 구단입니다.');
    const msg = await fn();
    const post = await tmkSync(true); await tmkLoad(true).catch(() => {});
    if(!tmkTest() && typeof cloudSync === 'function') tmkTime(cloudSync(), 20000).catch(() => {});
    end(next, [msg, ...pre, ...post]);
  }catch(e){ await tmkLoad(true).catch(() => {}); end(TMK.st ? tmkHome : next, [tmkErr(e)]); }
}
const tmkName = () => (typeof rkName === 'function' ? rkName(SET.name) : SET.name) || '이름 없음';
function tmkPut(T, via){
  const why = tmkNoGo(T.c); if(why){ stay(why); return; }
  tmkDo('시장에 내놓는 중입니다…', async () => {
    const w = tmkNoGo(T.c); if(w) throw new Error(w);
    if(tmkOpenMine().length >= TMK_MAX) throw new Error(`한 번에 ${TMK_MAX}장까지 내놓을 수 있습니다. 먼저 내놓은 물건을 내려 주세요.`);
    if(T.g > 0 && coins() < T.g) throw new Error('얹어 줄 코인이 모자랍니다.');
    const sp = tmkSpare(T.c), o = { by:TMK.uid, n:tmkName().slice(0, 20), k:T.k, c:T.c, v: sp ? 0 : CLUB.cards[T.c].lv || 0, p: T.k === 'swap' && T.dir !== 'more' ? 0 : T.p, g: T.k === 'swap' && T.dir === 'give' ? T.p : 0, dur:TMK_DUR, st:'open' };
    if(sp) o.sp = true; if(T.k === 'loan') o.d = T.d; if(T.k === 'swap'){ if(T.wc) o.wc = T.wc; else o.wg = T.wg; }
    await tmkTime(tmkDB().add(o));
    TMK.put = null;
    return `${CARD[T.c].name} 카드를 시장에 내놓았습니다. ${TMK_DUR}일 동안 올라와 있습니다.`;
  }, tmkMine);
}
// 이 물건을 받을 수 없는 이유 (받을 수 있으면 '')
function tmkBuyBlock(r){
  const o = CLUB.cards[r.c], c = CARD[r.c];
  if(r.k === 'loan' && o) return '이미 가진 카드라 빌릴 필요가 없습니다.';
  if(o && o.loan) return '지금 빌려 쓰는 카드입니다.';
  if(coins() < r.p) return `코인이 모자랍니다. ${tmkN(r.p)}코인이 드는데 가진 코인은 ${tmkN(coins())}개입니다.`;
  if(r.k === 'swap' && !tmkPays(r).length) return r.wc ? `${cardName(CARD[r.wc], 1)} 카드를 가지고 있지 않거나, 명단에 들어 있어 내줄 수 없습니다.` : `내줄 수 있는 ${tmkWgName(r.wg)}등급 카드가 없습니다. 명단에 든 카드는 먼저 빼야 합니다.`;
  return '';
}
const tmkPays = r => Object.keys(CLUB.cards).filter(id => CARD[id] && id !== r.c && tmkPayFit(r, id) && !tmkNoGo(id)).sort((a, b) => cardOvr(CARD[a], CLUB.cards[a].lv) - cardOvr(CARD[b], CLUB.cards[b].lv));
function tmkBuy(r, pay){
  const c = CARD[r.c], ow = CLUB.cards[r.c], give = [pay ? `${cardName(CARD[pay], 1)} 카드${tmkSpare(pay) ? '(강화 재료로 모아 둔 한 장)' : CLUB.cards[pay].lv ? `(${CLUB.cards[pay].lv}단계)` : ''}` : '', r.p ? `${tmkN(r.p)}코인` : ''].filter(Boolean).join('과 ');
  const what = { sell:'사기', swap:'바꾸기', loan:'빌리기' }[r.k];
  openDlg(what, [`${cardLabel(c, true, true)}${r.v ? ` ${r.v}단계` : ''} 카드${r.g ? `와 ${tmkN(r.g)}코인` : ''}를 ${r.k === 'loan' ? `${r.d}일 동안 빌립니다` : '받습니다'}.`, give ? `내가 낼 것: ${give}.` : '코인은 들지 않습니다.', r.k === 'loan' ? '빌린 카드는 명단에 넣어 쓸 수 있고, 강화하거나 팔 수는 없습니다. 기한이 되면 저절로 돌아갑니다.' : ow ? '이미 가진 카드라 강화 단계가 높은 쪽을 남기고 강화 재료 1장이 됩니다.' : '', r.k === 'loan' ? '' : '한 번 하면 되돌릴 수 없습니다.'].filter(Boolean),
    [{ label:what, act: () => tmkDo(`${what}를 확인하는 중입니다…`, async () => {
      const b = tmkBuyBlock(r); if(b) throw new Error(b);
      if(pay){ const w = tmkNoGo(pay); if(w || !tmkPayFit(r, pay)) throw new Error(w || '조건에 맞는 카드가 아닙니다.'); }
      const sp = pay && tmkSpare(pay), o = { st: r.k === 'loan' ? 'lent' : 'sold', to:TMK.uid, tn:tmkName().slice(0, 20), ta:1 };
      if(pay){ o.pc = pay; o.pv = sp ? 0 : CLUB.cards[pay].lv || 0; if(sp) o.ps = true; }
      try{ const n0 = await tmkTime(tmkDB().get(r.id)); if(!n0 || n0.st !== 'open') throw new Error('다른 분이 먼저 거래했거나 내린 물건입니다.'); await tmkTime(tmkDB().patch(r.id, o)); }
      catch(e){ if(tmkDenied(e)) throw new Error('다른 분이 먼저 거래했거나 기한이 지난 물건입니다.'); throw e; }
      return '';
    }, tmkHome) }, { label:'그만두기' }]);
}
const tmkOff = (r, v) => tmkDo('시장에서 내리는 중입니다…', async () => { try{ await tmkTime(tmkDB().patch(r.id, { st:'off' })); }catch(e){ if(tmkDenied(e)) throw new Error('그사이 거래가 이루어졌습니다.'); throw e; } return ''; }, tmkMine);
const tmkBack = lid => tmkDo('카드를 돌려주는 중입니다…', async () => { await tmkTime(tmkDB().patch(lid, { st:'back' })); return ''; }, tmkMine);

/* ---------- 화면 ---------- */
function tmkGate(q, note, opts){ return { kind:'tmk-gate', skTitle:'트레이드 시장', q, note, back: v => go(clubHomeScreen, v), opts:[...opts, { n:9, key:'back', t:'구단으로 돌아가기', act: v => go(clubHomeScreen, v) }] }; }
const TMK_HOW = ['가진 카드를 원하는 값에 팔거나, 조건을 걸어 다른 카드와 바꾸거나, 며칠 동안 빌려줄 수 있습니다.', '내놓은 카드는 시장이 맡아 두고, 내리거나 기한이 지나면 돌아옵니다.'];
function tmkHome(){
  if(!CLUB || !clubReady()) return clubHomeScreen();
  if(!tmkOn()) return tmkGate('트레이드 시장은 계정이 있어야 합니다.', [...TMK_HOW, '계정이 없으면 기기가 바뀔 때 맡긴 카드를 찾을 수 없어서, 아이디로 들어온 사람만 거래합니다.'], [{ n:1, key:'acc', t:'계정 만들기와 들어가기', act: v => go(accHome, v) }]);
  if(typeof CLOUD === 'object' && CLOUD.conflict && !tmkTest()) return cloudPickScreen();
  if(TMK.st === 'other') return tmkGate('이 구단은 다른 계정에서 거래하던 구단입니다.', ['같은 카드가 두 계정에서 팔리지 않도록, 처음 거래한 계정에서만 시장을 쓸 수 있습니다.'], []);
  if(TMK.st === 'wait') return tmkGate('트레이드 시장은 아직 문을 열기 전입니다.', [...TMK_HOW, '서버 준비가 끝나면 이 화면에서 바로 열립니다. 지금은 카드와 코인이 그대로입니다.'], [{ n:1, key:'again', t:'다시 확인하기', act: v => { TMK.st = ''; TMK.at = 0; go(tmkHome, v); } }]);
  if(!TMK.load && Date.now() - TMK.at > 30000){
    TMK.load = tmkLoad().catch(e => { TMK.at = Date.now(); if(TMK.st !== 'wait') TMK.news.push(tmkErr(e)); return []; }).then(l => { TMK.load = null; if(l && l.length) TMK.news.push(...l); if(UI.make === tmkHome) go(tmkHome, 'click'); });
    if(!TMK.items) return { kind:'tmk-wait', skTitle:'트레이드 시장', q:'시장을 둘러보는 중입니다…', back: v => go(clubHomeScreen, v), opts:[] };
  }
  const all = TMK.items || [], list = all.filter(r => TMK.f === 'all' || r.k === TMK.f), per = 6, pages = Math.max(1, Math.ceil(list.length / per)), pg = Math.min(TMK.pg, pages - 1), show = list.slice(pg * per, pg * per + per);
  const FN = { all:'모두', sell:'팔기', swap:'바꾸기', loan:'빌려주기' }, news = tmkNews(), mine = tmkOpenMine().length + tmkLentOut().length + tmkLoans().length;
  return { kind:'tmk-home', skTitle:'트레이드 시장', items:show, f:TMK.f, fn:FN, pg, pages, mine, news, set:(k, v) => { if(k === 'f' && FN[v]){ TMK.f = v; TMK.pg = 0; } },
    q:`트레이드 시장입니다. 가진 코인 ${tmkN(coins())}개. ${TMK.f === 'all' ? '' : `${FN[TMK.f]}만 봅니다. `}${list.length ? `물건 ${list.length}개${pages > 1 ? `, ${pages}쪽 가운데 ${pg + 1}쪽` : ''}.` : '올라온 물건이 없습니다.'}`, note: news ? [news] : [], back: v => go(clubHomeScreen, v),
    opts:[...show.map((r, i) => { const c = CARD[r.c]; return { n:i + 1, key:'i' + i, t:`${cardLabel(c, true, true)}${r.v ? `, ${r.v}단계` : ''}: ${tmkAsk(r)}`, s:`종합 ${cardOvr(c, r.v)}. ${r.n} 님, ${tmkLeft(r.at + r.dur * TMK_DAY)} 남음.`, act: v => { TMK.cur = r; go(tmkItem, v); } }; }),
      { n:7, key:'next', t:'다음 쪽', hide: pg >= pages - 1, act: v => { TMK.pg = pg + 1; go(tmkHome, v); } },
      { n:8, key:'prev', t:'앞 쪽', hide: pg <= 0, act: v => { TMK.pg = pg - 1; go(tmkHome, v); } },
      { n:10, key:'put', t:'내 카드 내놓기', s:'팔기, 바꾸기, 빌려주기 가운데 고릅니다.', act: v => { TMK.pg2 = 0; TMK.pf = 'all'; go(tmkPick, v); } },
      { n:11, key:'mine', t:`내 거래${mine ? ` (${mine}건)` : ''}`, s:'내놓은 카드, 빌려준 카드, 빌린 카드와 지난 거래를 봅니다.', act: v => { TMK.mpg = 0; go(tmkMine, v); } },
      { n:12, key:'filter', t:`보기: ${FN[TMK.f]}`, s:'모두, 팔기, 바꾸기, 빌려주기 차례로 바뀝니다.', act: v => { const k = Object.keys(FN); TMK.f = k[(k.indexOf(TMK.f) + 1) % k.length]; TMK.pg = 0; go(tmkHome, v); } },
      { n:13, key:'again', t:'새로 고치기', act: v => { TMK.at = 0; go(tmkHome, v); } },
      { n:9, key:'back', t:'구단으로 돌아가기', act: v => go(clubHomeScreen, v) }] };
}
// 물건 하나 크게
function tmkItem(){
  const r = TMK.cur; if(!r || !CARD[r.c]) return tmkHome();
  const c = CARD[r.c], why = tmkBuyBlock(r), nm = { sell:`${tmkN(r.p)}코인에 사기`, swap: r.wc ? '바꾸기' : '바꿀 카드 고르기', loan:`${r.d}일 빌리기` }[r.k];
  return { kind:'tmk-item', skTitle:{ sell:'파는 카드', swap:'바꾸는 카드', loan:'빌려주는 카드' }[r.k], r, why, q:`${cardLabel(c, true, true)}${r.v ? ` ${r.v}단계` : ''} 카드를 ${tmkAsk(r)}. 무엇을 할까요?`, back: v => go(tmkHome, v),
    say:[`종합 ${cardOvr(c, r.v)}. ${cardStatText(c, r.v)}.`, cardRecord(c), `${r.n} 님이 올렸고 ${tmkLeft(r.at + r.dur * TMK_DAY)} 남았습니다. 가진 코인 ${tmkN(coins())}개.`, CLUB.cards[r.c] ? '이미 가진 카드입니다.' : '', why].filter(Boolean),
    opts:[{ n:1, key:'do', t:nm, s: why || '', act: v => { if(why){ stay(why); return; } if(r.k === 'swap' && r.wg){ TMK.pg3 = 0; go(tmkPay, v); } else tmkBuy(r, r.k === 'swap' ? r.wc : null); } },
      { n:9, key:'back', t:'시장으로', act: v => go(tmkHome, v) }] };
}
const tmkPage = (list, pg, per) => { const pages = Math.max(1, Math.ceil(list.length / per)), p = Math.min(pg || 0, pages - 1); return { pages, pg:p, show:list.slice(p * per, p * per + per) }; };
const tmkCardOpt = (id, i, act) => { const c = CARD[id], o = CLUB.cards[id], sp = tmkSpare(id); return { n:i + 1, key:'c' + i, t:`${cardLabel(c, true, true)}, 종합 ${cardOvr(c, sp ? 0 : o.lv)}`, s: sp ? `강화 재료로 모아 둔 ${o.mat}장 가운데 한 장입니다.` : o.lv ? `강화 ${o.lv}단계` : '', act }; };
// 바꿀 내 카드 고르기 (등급 조건)
function tmkPay(){
  const r = TMK.cur; if(!r) return tmkHome();
  const P = tmkPage(tmkPays(r), TMK.pg3, 6);
  return { kind:'tmk-pick', skTitle:`내줄 ${tmkWgName(r.wg)}등급 카드`, cards:P.show, pg:P.pg, pages:P.pages, hint:`${cardName(CARD[r.c], 1)} 카드와 바꿀 내 카드`, q:`${cardName(CARD[r.c], 1)} 카드와 바꿀 내 ${tmkWgName(r.wg)}등급 카드를 고르세요.${P.pages > 1 ? ` ${P.pages}쪽 가운데 ${P.pg + 1}쪽.` : ''}`, back: v => go(tmkItem, v),
    opts:[...P.show.map((id, i) => tmkCardOpt(id, i, () => tmkBuy(r, id))), { n:7, key:'next', t:'다음 쪽', hide:P.pg >= P.pages - 1, act: v => { TMK.pg3 = P.pg + 1; go(tmkPay, v); } }, { n:8, key:'prev', t:'앞 쪽', hide:P.pg <= 0, act: v => { TMK.pg3 = P.pg - 1; go(tmkPay, v); } }, { n:9, key:'back', t:'돌아가기', act: v => go(tmkItem, v) }] };
}
// 내놓을 카드 고르기
function tmkPick(){
  const f = TMK.pf || 'all', FN = { all:'전체', b:'타자', p:'투수' }, own = Object.keys(CLUB.cards).filter(id => CARD[id] && (f === 'all' || CARD[id].kind === f) && !tmkNoGo(id)).sort((a, b) => GR_ORDER.indexOf(CARD[b].gr) - GR_ORDER.indexOf(CARD[a].gr) || cardOvr(CARD[b], CLUB.cards[b].lv) - cardOvr(CARD[a], CLUB.cards[a].lv)), P = tmkPage(own, TMK.pg2, 6);
  return { kind:'tmk-pick', skTitle:'내놓을 카드', cards:P.show, pg:P.pg, pages:P.pages, f, fn:FN, hint:'명단에 든 카드와 빌린 카드는 나오지 않습니다', set:(k, v) => { if(k === 'f' && FN[v]){ TMK.pf = v; TMK.pg2 = 0; } },
    q: own.length ? `내놓을 카드를 고르세요. 내놓을 수 있는 ${f === 'all' ? '' : FN[f] + ' '}카드 ${own.length}장.${P.pages > 1 ? ` ${P.pages}쪽 가운데 ${P.pg + 1}쪽.` : ''}` : '내놓을 수 있는 카드가 없습니다. 명단에 든 카드는 편성에서 먼저 빼야 합니다.', back: v => go(tmkHome, v),
    opts:[...P.show.map((id, i) => tmkCardOpt(id, i, v => tmkPutStart(id, v))), { n:7, key:'next', t:'다음 쪽', hide:P.pg >= P.pages - 1, act: v => { TMK.pg2 = P.pg + 1; go(tmkPick, v); } }, { n:8, key:'prev', t:'앞 쪽', hide:P.pg <= 0, act: v => { TMK.pg2 = P.pg - 1; go(tmkPick, v); } },
      { n:10, key:'filter', t:`보기: ${FN[f]}`, s:'전체, 타자, 투수 차례로 바뀝니다.', act: v => { TMK.pf = f === 'all' ? 'b' : f === 'b' ? 'p' : 'all'; TMK.pg2 = 0; go(tmkPick, v); } }, { n:9, key:'back', t:'시장으로', act: v => go(tmkHome, v) }] };
}
function tmkPutStart(id, v){ const o = CLUB.cards[id], base = tmkBase(id, tmkSpare(id) ? 0 : o.lv); TMK.put = { c:id, k:'sell', p:base, dir:'none', wg: CARD[id].letter, wc:null, d:3 }; go(tmkTerm, v); }
// 조건 정하기
const TMK_DIR = { none:'카드끼리만', more:'코인 더 받기', give:'코인 얹어 주기' };
const tmkClampP = (T, p) => Math.max(T.k === 'loan' ? 0 : T.k === 'sell' ? 10 : 10, Math.min(TMK_PMAX, Math.round(p || 0)));
function tmkTermText(T){ return T.k === 'sell' ? `${tmkN(T.p)}코인에 팝니다` : T.k === 'loan' ? `${T.d}일 동안 ${T.p ? `${tmkN(T.p)}코인에` : '코인 없이'} 빌려줍니다` : `${T.wc ? cardLabel(CARD[T.wc], true, true) + ' 카드' : tmkWgName(T.wg) + '등급 카드 1장'}와 바꿉니다.${T.dir === 'more' ? ` 코인 ${tmkN(T.p)}개를 더 받습니다` : T.dir === 'give' ? ` 코인 ${tmkN(T.p)}개를 얹어 줍니다` : ''}`; }
function tmkTerm(){
  const T = TMK.put; if(!T || !CLUB.cards[T.c]) return tmkPick();
  const c = CARD[T.c], sp = tmkSpare(T.c), lv = sp ? 0 : CLUB.cards[T.c].lv || 0, hasP = T.k !== 'swap' || T.dir !== 'none', coinName = T.k === 'loan' ? '빌리는 값' : T.k === 'sell' ? '파는 값' : T.dir === 'give' ? '얹어 줄 코인' : '더 받을 코인';
  const kind = k => { T.k = k; if(k === 'loan') T.p = Math.round(tmkBase(T.c, lv) / 10 / 10) * 10; else if(k === 'sell') T.p = tmkBase(T.c, lv); else T.p = 500; T.p = tmkClampP(T, T.p); };
  const set = (k, v) => { if(k === 'k' && TMK_KIND[v]) kind(v); if(k === 'p') T.p = tmkClampP(T, T.p + +v); if(k === 'd') T.d = +v; if(k === 'dir' && TMK_DIR[v]) T.dir = v; if(k === 'wg'){ T.wg = v; T.wc = null; } };
  const cyc = (l, x) => l[(l.indexOf(x) + 1) % l.length], re = (v, m) => go(tmkTerm, v, m ? [m] : undefined);
  return { kind:'tmk-term', skTitle:'조건 정하기', T, lv, sp, hasP, coinName, set, q:`${cardLabel(c, true, true)}${lv ? ` ${lv}단계` : ''} 카드를 ${tmkTermText(T)}. 이대로 내놓을까요?`, back: v => go(tmkPick, v), note: sp ? ['강화 재료로 모아 둔 같은 카드 한 장을 내놓습니다. 내 카드는 그대로 남습니다.'] : [],
    opts:[{ n:1, key:'go', t:'이대로 내놓기', s:`${TMK_DUR}일 동안 올라와 있습니다. 그동안 이 카드는 쓸 수 없고, 거래되기 전에는 언제든 내릴 수 있습니다.`, act: v => tmkPut(T, v) },
      { n:2, key:'k', t:`종류: ${TMK_KIND[T.k].n}`, s:'팔기, 바꾸기, 빌려주기 차례로 바뀝니다.', act: v => { kind(cyc(Object.keys(TMK_KIND), T.k)); re(v, TMK_KIND[T.k].n); } },
      { n:3, key:'wg', t:`받을 등급: ${T.wc ? '정한 카드를 씀' : tmkWgName(T.wg) + '등급'}`, hide:T.k !== 'swap', s:'누를 때마다 다음 등급으로 바뀝니다.', act: v => { const l = TMK_WG.map(x => x[0]); T.wg = T.wc ? T.wg : cyc(l, T.wg); T.wc = null; re(v, `받을 카드 ${tmkWgName(T.wg)}등급`); } },
      { n:4, key:'wc', t:`받을 선수 정하기: ${T.wc ? cardLabel(CARD[T.wc], true, true) : '안 정함'}`, hide:T.k !== 'swap', s:'선수 이름으로 카드를 찾아 그 카드만 받습니다.', act: v => go(tmkFindAsk, v) },
      { n:5, key:'dir', t:`코인: ${TMK_DIR[T.dir]}`, hide:T.k !== 'swap', s:'카드끼리만, 코인 더 받기, 코인 얹어 주기 차례로 바뀝니다.', act: v => { T.dir = cyc(Object.keys(TMK_DIR), T.dir); re(v, TMK_DIR[T.dir]); } },
      { n:6, key:'d', t:`빌려주는 기간: ${T.d}일`, hide:T.k !== 'loan', s:`${TMK_DAYS.join('일, ')}일 차례로 바뀝니다.`, act: v => { T.d = cyc(TMK_DAYS, T.d); re(v, `${T.d}일`); } },
      { n:7, key:'p', t:`${coinName}: ${tmkN(T.p)}코인`, hide:!hasP, s:`숫자를 적어 정합니다. 이적시장에서는 이 등급을 ${tmkN(GRADE[c.gr].buy)}코인에 팝니다.`, act: v => go(tmkPriceAsk, v) },
      { n:9, key:'back', t:'다른 카드 고르기', act: v => go(tmkPick, v) }] };
}
function tmkPriceAsk(){ const T = TMK.put; if(!T) return tmkHome(); return { kind:'ct-text', skTitle:'코인 적기', q:`코인을 숫자로 적고 입력을 누르세요. 지금 ${tmkN(T.p)}코인입니다.`, focusCmd:true, back: v => go(tmkTerm, v), onText: t => { const n = parseInt(String(t).replace(/\D/g, ''), 10); if(!Number.isFinite(n)){ speak('숫자를 적어 주세요.'); return; } T.p = tmkClampP(T, n); go(tmkTerm, 'click', [`${tmkN(T.p)}코인으로 정했습니다.`]); }, opts:[{ n:0, t:'그대로 두기', act: v => go(tmkTerm, v) }] }; }
function tmkFindAsk(){ return { kind:'ct-text', skTitle:'받을 선수 찾기', q:'받고 싶은 선수 이름을 적고 입력을 누르세요. 이름의 한 부분만 적어도 됩니다.', focusCmd:true, back: v => go(tmkTerm, v), onText: t => { TMK.fq = String(t).trim().slice(0, 12); TMK.fpg = 0; if(!TMK.fq) return; go(tmkFound, 'click'); }, opts:[{ n:0, t:'돌아가기', act: v => go(tmkTerm, v) }] }; }
function tmkFound(){
  const T = TMK.put, q = TMK.fq || ''; if(!T) return tmkHome();
  const l = Object.keys(CARD).filter(id => id !== T.c && (CARD[id].pname || CARD[id].name).includes(q)).sort((a, b) => (CARD[a].pname || '').localeCompare(CARD[b].pname || '', 'ko') || CARD[b].year - CARD[a].year || (b.leg ? 1 : 0)), P = tmkPage(l, TMK.fpg, 6);
  return { kind:'tmk-pick', skTitle:`${q} 찾기`, cards:P.show, raw:true, pg:P.pg, pages:P.pages, hint:'받고 싶은 카드를 누르세요', q: l.length ? `${q} 카드 ${l.length}장을 찾았습니다. 받을 카드를 고르세요.${P.pages > 1 ? ` ${P.pages}쪽 가운데 ${P.pg + 1}쪽.` : ''}` : `${q} 선수를 찾지 못했습니다.`, back: v => go(tmkFindAsk, v),
    opts:[...P.show.map((id, i) => ({ n:i + 1, key:'c' + i, t:`${cardLabel(CARD[id], true, true)}, 종합 ${cardOvr(CARD[id], 0)}`, act: v => { T.wc = id; go(tmkTerm, v, [`${cardName(CARD[id], 1)} 카드를 받기로 했습니다.`]); } })), { n:7, key:'next', t:'다음 쪽', hide:P.pg >= P.pages - 1, act: v => { TMK.fpg = P.pg + 1; go(tmkFound, v); } }, { n:8, key:'prev', t:'앞 쪽', hide:P.pg <= 0, act: v => { TMK.fpg = P.pg - 1; go(tmkFound, v); } }, { n:9, key:'back', t:'다시 찾기', act: v => go(tmkFindAsk, v) }] };
}
// 내 거래: 내놓은 것 · 빌려준 것 · 빌린 것이 먼저, 그다음 지난 거래
function tmkRows(){
  const nm = id => cardName(CARD[id], 1), live = [], past = [];
  tmkLoans().forEach(id => { const L = CLUB.cards[id].loan; live.push({ c:id, v:CLUB.cards[id].lv, tag:'빌림', t:`${L.n} 님에게 빌린 ${nm(id)}`, s:`${tmkLeft(L.due)} 뒤 돌아감`, b:'먼저 돌려주기', act: () => openDlg('먼저 돌려주기', [`${nm(id)} 카드를 지금 돌려줄까요? 낸 코인은 돌려받지 않습니다.`], [{ label:'돌려주기', act: () => tmkBack(L.id) }, { label:'그만두기' }]) }); });
  tmkOpenMine().sort((a, b) => b.at - a.at).forEach(r => live.push({ c:r.c, v:r.v, tag:TMK_KIND[r.k].n, t:nm(r.c), s:`${r.k === 'swap' ? tmkTag(r).join(' ') : r.k === 'loan' ? tmkTag(r).join(' · ') : tmkN(r.p) + '코인'} · ${tmkLeft(r.at + r.dur * TMK_DAY)} 남음`, b:'내리기', act: () => openDlg('시장에서 내리기', [`${nm(r.c)} 카드를 시장에서 내릴까요? 카드는 바로 돌아옵니다.`], [{ label:'내리기', act: () => tmkOff(r) }, { label:'그만두기' }]) }));
  tmkLentOut().forEach(r => live.push({ c:r.c, v:r.v, tag:'빌려줌', t:`${r.tn} 님에게 빌려준 ${nm(r.c)}`, s:`${tmkLeft(r.ta + r.d * TMK_DAY)} 뒤 돌아옴` }));
  TMK.mine.filter(r => CARD[r.c] && !tmkOld(r, TMK.uid) && ((r.st === 'sold') || (r.st === 'back') || (r.st === 'lent' && tmkNow() >= r.ta + r.d * TMK_DAY))).sort((a, b) => b.ta - a.ta).slice(0, 20).forEach(r => { const me = r.by === TMK.uid;
    past.push({ c: r.c, v:r.v, old:true, tag: r.k === 'loan' ? (me ? '빌려줌' : '빌림') : r.k === 'swap' ? '바꿈' : me ? '팔림' : '삼', t: r.k === 'swap' ? `${nm(me ? r.c : r.pc)} ↔ ${nm(me ? r.pc : r.c)}` : nm(r.c), s:`${me ? r.tn : r.n} 님 · ${r.p ? tmkN(r.p) + '코인 · ' : ''}${new Date(r.ta).getMonth() + 1}월 ${new Date(r.ta).getDate()}일` }); });
  return [...live, ...past];
}
function tmkMine(){
  if(!CLUB || !tmkOn() || TMK.st) return tmkHome();
  const l = tmkRows(), P = tmkPage(l, TMK.mpg, 5), live = l.filter(x => !x.old).length, news = tmkNews();
  return { kind:'tmk-mine', skTitle:'내 거래', rows:P.show, pg:P.pg, pages:P.pages, news, q: l.length ? `내 거래입니다. 지금 이어지는 거래 ${live}건, 지난 거래 ${l.length - live}건.${P.pages > 1 ? ` ${P.pages}쪽 가운데 ${P.pg + 1}쪽.` : ''}` : '아직 거래가 없습니다.', note: news ? [news] : [], back: v => go(tmkHome, v),
    opts:[...P.show.map((x, i) => ({ n:i + 1, key:'r' + i, t:`${x.tag}: ${x.t}${x.b ? `. ${x.b}` : ''}`, s:x.s.replace(/ · /g, ', '), act: () => x.act ? x.act() : stay(`${x.tag}: ${x.t}. ${x.s}.`) })), { n:7, key:'next', t:'다음 쪽', hide:P.pg >= P.pages - 1, act: v => { TMK.mpg = P.pg + 1; go(tmkMine, v); } }, { n:8, key:'prev', t:'앞 쪽', hide:P.pg <= 0, act: v => { TMK.mpg = P.pg - 1; go(tmkMine, v); } },
      { n:10, key:'put', t:'내 카드 내놓기', act: v => { TMK.pg2 = 0; go(tmkPick, v); } }, { n:9, key:'back', t:'시장으로', act: v => go(tmkHome, v) }] };
}

/* ---------- 화면 보며 하기 ---------- */
const tmkNav = S => S.pages > 1 ? `<div class="cl-pg dx-pg"><button type="button" class="pg-b" ${hubOpt(S, 'prev') ? `data-sk="opt" data-n="${hubOpt(S, 'prev').n}"` : 'disabled'} aria-label="앞 쪽">${skIco('back')}</button><span>${S.pg + 1} / ${S.pages}</span><button type="button" class="pg-b" ${hubOpt(S, 'next') ? `data-sk="opt" data-n="${hubOpt(S, 'next').n}"` : 'disabled'} aria-label="다음 쪽">${skIco('next1')}</button></div>` : '';
const tmkChips = (S, k, l, cur, cls = '') => `<div class="tmk-seg ${cls}">${l.map(([v, t]) => `<button type="button" class="${String(v) === String(cur) ? 'on' : ''}" data-sk="set" data-k="${k}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${esc(t)}</button>`).join('')}</div>`;
const tmkPic = (p, cls) => sheetPic(p[0], p[1], cls);
const tmkLine = (S, extra) => { const m = [S.news, ...(S.say || []).map(l => l.s || l)].filter(Boolean).join(' '); return `<div class="tmk-hd panel">${clCoin()}<span class="tmk-msg${m ? ' new' : ''}">${esc(m || extra || '')}</span></div>`; };   // 방금 일어난 일
function tmkHomeSkin(S){
  const cells = S.items.map((r, i) => { const o = hubOpt(S, 'i' + i), t = tmkTag(r); return `<button type="button" class="tmk-it k-${r.k}" data-sk="opt" data-n="${o.n}" aria-label="${esc(`${o.t}. ${o.s}`)}">${clCardHTML(r.c, { mini:true, i, lv:r.v, raw:true })}<span class="tmk-tag">${tmkPic(TMK_KIND[r.k].ico, 'tmk-ti')}<b>${esc(t[0])}</b><small>${esc(t[1])}</small></span></button>`; }).join('');
  return `${tmkLine(S, TMK.items && TMK.items.length ? `물건 ${TMK.items.length}개` : '')}${tmkChips(S, 'f', Object.entries(S.fn), S.f)}${cells ? `<div class="tmk-gal">${cells}</div>` : `<p class="dx-empty panel">올라온 물건이 없습니다.<br>내 카드를 먼저 내놓아 보세요.</p>`}${tmkNav(S)}
    ${hubBtns([[hubOpt(S, 'put'), 'shop', '내놓기'], [hubOpt(S, 'mine'), 'list', `내 거래${S.mine ? ` ${S.mine}` : ''}`], [hubOpt(S, 'again'), 'syn', '새로 고침'], [hubOpt(S, 'back'), 'home', '구단으로']], 4)}`;
}
// 카드 한 장과 능력치를 나란히 (큰 카드 그림은 조건까지 함께 놓기에 너무 길어서)
function tmkInfo(id, lv){
  const c = CARD[id], s = cardStats(c, lv), b = (k, v, max = 99, min = 0) => `<span class="tmk-b"><i>${k}</i><em><u style="width:${Math.max(4, Math.min(100, Math.round((v - min) / (max - min) * 100)))}%"></u></em><b>${v}</b></span>`;
  const l = c.kind === 'b' ? [b('컨택', s.con), b('파워', s.pow), b('선구안', s.eye), b('스피드', s.spd), b('수비', s.def)] : [b('구속', s.vel, 160, 130), b('제구', s.ctl), b('구위', s.stf), b('체력', s.sta, c.starter ? 115 : 45)];
  return `<div class="tmk-inf">${clCardHTML(id, { mini:true, lv, raw:true })}<div class="tmk-st"><b class="nm">${esc(cardName(c, 1))}</b><small>${esc(c.fic ? '가상 유망주' : c.team)} · ${esc(POS_SHORT[c.pos] || c.pos)} · ${esc(cardGrade(c))}</small>${l.join('')}</div></div>`;
}
const tmkFoot = (S, t, go, off) => `<div class="tmk-foot">${hubBtns([[hubOpt(S, 'back'), 'back', t]], 1)}<button type="button" class="crplay tmk-go${off ? ' off' : ''}" data-sk="opt" data-n="${go.n}"><span class="pp">${off ? '·' : '▶'}</span><span><b>${esc(go.t.replace(/^이대로 /, '시장에 '))}</b></span></button></div>`;
function tmkItemSkin(S){
  const r = S.r, c = CARD[r.c], t = tmkTag(r), o = hubOpt(S, 'do'), own = CLUB.cards[r.c];
  const ask = r.k === 'swap' ? `<div class="tmk-want">${r.wc ? clCardHTML(r.wc, { mini:true, lv:0, raw:true }) : `<span class="tmk-wg" style="--gc:${(LETTER[r.wg] || LETTER.C).color}"><b>${esc(tmkWgName(r.wg))}</b><small>등급 1장</small></span>`}<span class="tmk-wl"><small>받고 싶은 것</small><b>${esc(tmkWant(r))}</b>${r.p ? `<em>+ ${tmkN(r.p)}코인</em>` : r.g ? `<em class="g">${tmkN(r.g)}코인을 얹어 줌</em>` : ''}</span></div>`
    : `<div class="tmk-want big">${tmkPic(TMK_KIND[r.k].ico, 'tmk-bi')}<span class="tmk-wl"><small>${r.k === 'loan' ? '빌려주는 기간과 값' : '파는 값'}</small><b>${r.k === 'sell' ? `${tmkN(r.p)}코인` : esc(t[0])}</b>${r.k === 'loan' ? `<em>${r.p ? `${tmkN(r.p)}코인` : '무료'}</em>` : ''}</span></div>`;
  return `<div class="tmk-view">${tmkInfo(r.c, r.v)}<div class="tmk-r">${ask}<p class="tmk-by"><b>${esc(r.n)}</b> 님 · ${esc(tmkLeft(r.at + r.dur * TMK_DAY))} 남음</p>${S.why ? `<p class="tmk-why">${esc(S.why)}</p>` : own ? '<p class="tmk-by">이미 가진 카드라 강화 재료가 됩니다</p>' : `<p class="tmk-by">가진 코인 ${tmkN(coins())}개</p>`}</div></div>
    ${tmkFoot(S, '시장으로', o, S.why)}`;
}
function tmkPickSkin(S){
  const cells = S.cards.map((id, i) => { const o = hubOpt(S, 'c' + i), sp = !S.raw && tmkSpare(id); return `<button type="button" class="tmk-it pk" data-sk="opt" data-n="${o.n}" aria-label="${esc(`${o.t}. ${o.s || ''}`)}">${clCardHTML(id, { mini:true, i, raw:!!S.raw, ...(S.raw || sp ? { lv:0 } : {}) })}${sp ? '<span class="tmk-sp">모아 둔 1장</span>' : ''}</button>`; }).join('');
  return `${S.fn ? tmkChips(S, 'f', Object.entries(S.fn), S.f) : ''}<p class="tmk-hint">${esc(S.hint || '')}</p>${cells ? `<div class="tmk-gal">${cells}</div>` : `<p class="dx-empty panel">${esc(S.q)}</p>`}${tmkNav(S)}${hubBtns([[hubOpt(S, 'back'), 'back', '돌아가기']], 1)}`;
}
function tmkTermSkin(S){
  const T = S.T, step = S.hasP ? `<div class="tmk-box"><h3>${esc(S.coinName)}</h3><div class="tmk-step">${[-1000, -100].map(d => `<button type="button" data-sk="set" data-k="p" data-v="${d}" aria-label="${-d} 내리기">${d === -1000 ? '−1천' : '−100'}</button>`).join('')}<button type="button" class="tmk-p" data-sk="opt" data-n="${hubOpt(S, 'p').n}" aria-label="${esc(hubOpt(S, 'p').t)}. 눌러서 숫자 적기"><b>${tmkN(T.p)}</b><small>눌러서 적기</small></button>${[100, 1000].map(d => `<button type="button" data-sk="set" data-k="p" data-v="${d}" aria-label="${d} 올리기">${d === 1000 ? '+1천' : '+100'}</button>`).join('')}</div></div>` : '';
  const swap = T.k === 'swap' ? `<div class="tmk-box"><h3>받고 싶은 카드</h3>${tmkChips(S, 'wg', TMK_WG, T.wc ? '' : T.wg, 'g5')}<button type="button" class="tmk-wc${T.wc ? ' on' : ''}" data-sk="opt" data-n="${hubOpt(S, 'wc').n}">${tmkPic(['icons-op', 15], 'tmk-ti')}<span>${T.wc ? esc(cardName(CARD[T.wc], 1)) + ` <small>${esc(cardGrade(CARD[T.wc]))}</small>` : '선수를 정해서 받기'}</span></button></div><div class="tmk-box">${tmkChips(S, 'dir', Object.entries(TMK_DIR), T.dir)}</div>` : '';
  const loan = T.k === 'loan' ? `<div class="tmk-box"><h3>빌려주는 기간</h3>${tmkChips(S, 'd', TMK_DAYS.map(d => [d, d + '일']), T.d)}</div>` : '', go = hubOpt(S, 'go');
  return `<div class="tmk-term"><div class="tmk-tc">${clCardHTML(T.c, { mini:true, lv:S.lv, raw:true })}<p class="panel">${S.sp ? '모아 둔 같은 카드 한 장을 내놓습니다. 내 카드는 그대로입니다.' : `${TMK_DUR}일 동안 시장이 맡아 둡니다. 거래되기 전에는 언제든 내릴 수 있습니다.`}</p></div><div class="tmk-tr">${tmkChips(S, 'k', Object.entries(TMK_KIND).map(([k, x]) => [k, x.n]), T.k, 'big')}${swap}${loan}${step}</div></div>
    ${tmkFoot(S, '다른 카드', go)}`;
}
function tmkMineSkin(S){
  const rows = S.rows.map((x, i) => { const o = hubOpt(S, 'r' + i); return `<li class="${x.old ? 'old' : ''}"><span class="tmk-k">${esc(x.tag)}</span><span class="tmk-rt"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>${x.b ? `<button type="button" data-sk="opt" data-n="${o.n}" aria-label="${esc(o.t)}">${esc(x.b.replace('먼저 돌려주기', '돌려주기'))}</button>` : ''}</li>`; }).join('');
  return `${tmkLine(S, '')}${rows ? `<ul class="tmk-rows">${rows}</ul>` : '<p class="dx-empty panel">아직 거래가 없습니다.</p>'}${tmkNav(S)}${hubBtns([[hubOpt(S, 'put'), 'shop', '내놓기'], [hubOpt(S, 'back'), 'back', '시장으로']], 2)}`;
}
function tmkGateSkin(S){
  const a = S.opts.find(o => (o.key === 'acc' || o.key === 'again') && !o.hide);
  return `<div class="tmk-gate panel">${tmkPic(['icons-op', 12], 'tmk-gi')}<h2>${esc(S.q)}</h2>${(S.note || []).map(t => `<p>${esc(t)}</p>`).join('')}</div>${hubBtns([a ? [a, a.key === 'acc' ? 'me' : 'syn', a.key === 'acc' ? '계정으로 들어가기' : '다시 확인'] : null, [hubOpt(S, 'back'), 'home', '구단으로']], a ? 2 : 1)}`;
}
const tmkWaitSkin = S => `<div class="tmk-gate panel">${tmkPic(['icons-op', 12], 'tmk-gi spin')}<h2>${esc(S.q)}</h2></div>`;
if(typeof window !== 'undefined' && window.addEventListener) window.addEventListener('DOMContentLoaded', () => { if(typeof CAREER_SK !== 'undefined') Object.assign(CAREER_SK, { 'tmk-home':tmkHomeSkin, 'tmk-item':tmkItemSkin, 'tmk-pick':tmkPickSkin, 'tmk-term':tmkTermSkin, 'tmk-mine':tmkMineSkin, 'tmk-gate':tmkGateSkin, 'tmk-wait':tmkWaitSkin }); });

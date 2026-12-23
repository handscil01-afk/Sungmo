'use strict';
/* ===================== 선수 육성: 돈·장비·가게·방문·이벤트·경기 방식 =====================
   - 돈(만 원 단위): 연봉은 경기가 있는 날마다 나눠 받고, 잘한 경기에는 보너스. 시즌이 바뀌면 연봉 협상
   - 장비(배트·글러브·신발·손목·액세서리): 끼면 능력치가 바로 오르고, 빼면 내려감 (능력치에 직접 더해 둠)
   - 소모품(에너지 음료·테이핑·보약), 방문(용품점·가방·팬 사인회·특별 코치·재활 센터)
   - 이벤트: 날이 지나면 가끔 생기고, 고른 답에 따라 결과가 달라짐
   - 경기 방식: 내 차례만 직접 / 맡기고 내 결과 듣기 / 건너뛰기 (2군 경기도 직접 할 수 있음) */

const SLOT_NAME = { bat:'배트', glove:'글러브', shoes:'신발', wrist:'손목', acc:'액세서리' };
const ABIL_NAME = { con:'컨택', pow:'파워', eye:'선구안', spd:'스피드', def:'수비', vel:'구속', ctl:'제구', stf:'구위', sta:'체력' };
// for: bat 타자만 · pit 투수만 · all 모두 (fx.all은 그 선수의 모든 능력치)
const ITEMS = [
  { id:'bat1', slot:'bat', for:'bat', name:'연습용 나무 배트', price:60, fx:{ con:1 } },
  { id:'bat2', slot:'bat', for:'bat', name:'단풍나무 배트', price:250, fx:{ pow:2 } },
  { id:'bat3', slot:'bat', for:'bat', name:'프로 모델 배트', price:700, fx:{ con:2, pow:2 } },
  { id:'bat4', slot:'bat', for:'bat', name:'황금 배트', price:1800, fx:{ con:3, pow:4 } },
  { id:'glv1', slot:'glove', for:'bat', name:'가죽 글러브', price:150, fx:{ def:2 } },
  { id:'glv2', slot:'glove', for:'bat', name:'명품 수제 글러브', price:600, fx:{ def:4 } },
  { id:'pglv1', slot:'glove', for:'pit', name:'투수용 글러브', price:150, fx:{ ctl:1 } },
  { id:'pglv2', slot:'glove', for:'pit', name:'명품 투수 글러브', price:700, fx:{ ctl:3 } },
  { id:'shoe1', slot:'shoes', for:'bat', name:'가벼운 스파이크', price:200, fx:{ spd:2 } },
  { id:'shoe2', slot:'shoes', for:'bat', name:'탄소 스파이크', price:650, fx:{ spd:4 } },
  { id:'pshoe1', slot:'shoes', for:'pit', name:'투수용 스파이크', price:200, fx:{ sta:3 } },
  { id:'wr1', slot:'wrist', for:'bat', name:'손목 아대', price:250, fx:{ eye:2 } },
  { id:'pwr1', slot:'wrist', for:'pit', name:'손목 보호대', price:250, fx:{ stf:2 } },
  { id:'acc1', slot:'acc', for:'bat', name:'타격 장갑', price:400, fx:{ con:1, eye:1 } },
  { id:'acc2', slot:'acc', for:'pit', name:'어깨 보호 슬리브', price:500, fx:{ vel:1, sta:3 } },
  { id:'acc3', slot:'acc', for:'all', name:'행운의 목걸이', price:1200, fx:{ all:1 } },
  // 새 장비 17가지 (사용자 요청 12-11). 그림은 img/items2.png(5×4)의 ico2번 칸. 그림이 아직 없으면 fb(비슷한 옛 장비) 그림을 씀
  { id:'bat5', slot:'bat', for:'bat', name:'가벼운 대나무 배트', price:120, fx:{ con:2 }, ico2:0, fb:'bat1' },
  { id:'bat6', slot:'bat', for:'bat', name:'장타용 무거운 배트', price:450, fx:{ pow:3 }, ico2:1, fb:'bat2' },
  { id:'bat7', slot:'bat', for:'bat', name:'컨택형 프로 배트', price:1000, fx:{ con:4, eye:1 }, ico2:2, fb:'bat3' },
  { id:'glv3', slot:'glove', for:'bat', name:'내야수 전용 글러브', price:300, fx:{ def:3 }, ico2:3, fb:'glv1' },
  { id:'glv4', slot:'glove', for:'bat', name:'황금 장갑 글러브', price:1500, fx:{ def:5, spd:1 }, ico2:4, fb:'glv2' },
  { id:'shoe3', slot:'shoes', for:'bat', name:'도루왕 스파이크', price:1300, fx:{ spd:5 }, ico2:5, fb:'shoe2' },
  { id:'wr2', slot:'wrist', for:'bat', name:'압박 손목 밴드', price:500, fx:{ pow:2, con:1 }, ico2:6, fb:'wr1' },
  { id:'wr3', slot:'wrist', for:'bat', name:'집중 손목 보호대', price:1000, fx:{ eye:3, con:1 }, ico2:7, fb:'wr1' },
  { id:'acc4', slot:'acc', for:'bat', name:'고글형 선글라스', price:600, fx:{ eye:2 }, ico2:8, fb:'acc1' },
  { id:'acc5', slot:'acc', for:'bat', name:'무릎 보호대', price:350, fx:{ spd:1, def:1 }, ico2:9, fb:'acc1' },
  { id:'pglv3', slot:'glove', for:'pit', name:'황금 투수 글러브', price:1600, fx:{ ctl:4, stf:1 }, ico2:10, fb:'pglv2' },
  { id:'pshoe2', slot:'shoes', for:'pit', name:'탄소 투수 스파이크', price:650, fx:{ sta:3, vel:1 }, ico2:11, fb:'pshoe1' },
  { id:'pshoe3', slot:'shoes', for:'pit', name:'챔피언 투수 스파이크', price:1400, fx:{ sta:4, vel:2 }, ico2:12, fb:'pshoe1' },
  { id:'pwr2', slot:'wrist', for:'pit', name:'실리콘 손목 밴드', price:700, fx:{ stf:3, ctl:1 }, ico2:13, fb:'pwr1' },
  { id:'acc6', slot:'acc', for:'pit', name:'로진 주머니', price:300, fx:{ ctl:2 }, ico2:14, fb:'acc2' },
  { id:'acc7', slot:'acc', for:'pit', name:'냉찜질 어깨 패드', price:900, fx:{ sta:2, stf:2 }, ico2:15, fb:'acc2' },
  { id:'acc8', slot:'acc', for:'all', name:'우승 기념 반지', price:3000, fx:{ all:2 }, ico2:16, fb:'acc3' },
];
Object.assign(GEAR_COST, { bat6:{ con:-1 }, shoe3:{ def:-1 }, pshoe3:{ ctl:-1 } });   // 교환 관계
const GOODS_ICO = 16;   // items.png에서 소모품 그림이 시작하는 칸 (16칸 = 옛 장비)
// items.png 안의 칸 번호: 새 장비는 비슷한 옛 장비 칸
const gearIdx = it => !it ? 0 : it.fb ? ITEMS.findIndex(x => x.id === it.fb) : ITEMS.indexOf(it);
// 용품점에 보이는 차례: 부위(배트·글러브·신발·손목·액세서리) → 값
const SLOT_ORD = { bat:0, glove:1, shoes:2, wrist:3, acc:4 };
const gearList = p => ITEMS.filter(it => fits(it, p)).sort((a, b) => SLOT_ORD[a.slot] - SLOT_ORD[b.slot] || a.price - b.price);
const GOODS = [
  { id:'drink', name:'에너지 음료', price:30, desc:'컨디션이 한 단계 좋아집니다.' },
  { id:'tape', name:'테이핑과 찜질 세트', price:80, desc:'부상이 2일 빨리 낫습니다.' },
  { id:'tonic', name:'보약', price:150, desc:'다음 훈련의 성장 효과가 두 배가 됩니다.' },
];
const itemOf = id => ITEMS.find(x => x.id === id);
const fits = (it, p) => it.for === 'all' || (it.for === 'pit') === isPit(p);
const statKeys = p => isPit(p) ? ['vel', 'ctl', 'stf', 'sta'] : ['con', 'pow', 'eye', 'spd', 'def'];
const fxText = (it, p) => Object.entries(it.fx).map(([k, v]) => k === 'all' ? `모든 능력 +${v}` : `${ABIL_NAME[k]} +${v}`).join(', ');
const won = n => n >= 10000 ? `${Math.floor(n / 10000)}억${n % 10000 ? ` ${n % 10000}만` : ''} 원` : `${n}만 원`;

// 예전 저장에도 돈·장비 자리를 만들어 둠
function life(L){
  const c = C(L);
  if(c.money == null){ c.money = 200; c.equip = {}; c.goods = {}; c.salary = c.where === 'minor' ? 3000 : salaryOf(L); }
  c.equip ||= {}; c.goods ||= {}; c.owned ||= []; c.gs ||= {}; c.applied ||= {};
  if(typeof trustInit === 'function') trustInit(c);   // 옛 저장: 감독 신뢰도·동료 관계 50
  return c;
}
function salaryOf(L, raw){
  const c = C(L), p = myP(L), r = isPit(p) ? ratingPit(p) : ratingBat(p);
  if(c.where === 'minor' && !raw) return 3000;
  return Math.round((4000 + Math.max(0, r - 45) * 400 + (c.fame || 0) * 30) / 100) * 100;
}
// 장비 효과는 career-grow.js의 refreshGear가 계산해 능력치에 반영함 (등급·성격·내구도·강화)
function equipText(L){
  const c = life(L), list = Object.entries(c.equip).map(([s, id]) => itemOf(id)).filter(Boolean);
  return list.length ? list.map(x => `${x.name}(${gearTag(c, x)})`).join(', ') : '없음';
}
// 등급·내구도·강화를 한 줄로
const gearTag = (c, it) => { const st = gearState(c, it.id); return `${GRADE_NAME[gearGrade(it)]}, 내구 ${st.dur}%${st.lv ? `, +${st.lv}` : ''}`; };

/* ---------- 돈 ---------- */
// 하루가 지날 때: 연봉을 경기 수만큼 나눠 받음
function payDay(L){
  const c = life(L);
  if(L.phase !== 'season') return [];
  const per = Math.max(18, L.len), pay = Math.max(1, Math.round(c.salary / per));
  c.money += pay;
  // 개인 코치: 시즌 동안 연봉의 25%를 날마다 나눠 냄. 돈이 모자라면 계약이 끝남
  if(c.coach === L.season){ const fee = Math.max(1, Math.round(c.salary * 0.25 / per)); if(c.money >= fee) c.money -= fee; else { delete c.coach; return ['돈이 모자라 개인 코치와 계약이 끝났습니다.']; } }
  return [];
}
// 경기 보너스 (2군은 절반)
function gameBonus(L, ln, G, minor){
  const c = life(L), s = ln.st || {}, dec = G.decision || {};
  let b = 0;
  if(ln.bat) b = (s.h || 0) * 10 + (s.hr || 0) * 50 + (s.rbi || 0) * 10 + (s.sb || 0) * 10 + (s.bb || 0) * 3;
  else if(ln.used) b = (dec.w === c.id ? 100 : 0) + (dec.s === c.id ? 60 : 0) + (dec.h === c.id ? 30 : 0) + (s.k || 0) * 5 + (s.out >= 18 ? 50 : 0);
  if(minor) b = Math.round(b / 2);
  if(b <= 0) return [];
  c.money += b;
  return [`활약 보너스 ${won(b)}을 받았습니다. 가진 돈 ${won(c.money)}.`];
}
// 새 시즌: 계약이 남았으면 그대로, 끝났으면 구단이 새 계약을 제시함(첫 화면에서 받기·올려 부르기·FA 선언을 고름). 2군은 늘 같은 조건으로 자동 계약
function negotiate(L){
  const c = life(L), old = c.salary;
  if(c.where === 'abroad') return [];   // 해외 구단 연봉은 career-saga.js에서 정함
  if(c.where === 'minor'){ c.salary = 3000; c.contract = { years:1, salary:3000, bonus:0, until:L.season, team:L.my }; return []; }
  if(c.contract && c.contract.until >= L.season){ c.salary = c.contract.salary; return [`계약이 ${c.contract.until - L.season + 1}시즌 남았습니다. 연봉 ${won(c.salary)}.`]; }
  c.offer = contractOffer(L, L.my);
  return [`계약이 끝났습니다. 구단이 새 계약을 제시했습니다. (지금 연봉 ${won(old)})`];
}
function offerText(o, L){ return `${teamInfo(o.team).name}: 연봉 ${won(o.salary)}, ${o.years}년${o.bonus ? `, 계약금 ${won(o.bonus)}` : ''}. 구단 예산 ${o.budget}${o.starter != null ? `, 주전 가능성 ${o.starter >= 3 ? '높음' : o.starter >= -3 ? '보통' : '낮음'}` : ''}.`; }
function contractScreen(){
  const L = CR(), c = life(L), p = myP(L), o = c.offer, can = faEligible(L, p);
  const take = v => { signContract(L, o); saveLeague(); go(careerHome, v, [`계약했습니다. 연봉 ${won(c.salary)}, ${c.contract.years}년.${o.bonus ? ` 계약금 ${won(o.bonus)}을 받았습니다.` : ''}`]); };
  return { kind:'cr-talk', who:'gm', text:`${p.name} 선수, 다음 계약 이야기를 해 봅시다. 구단 제시는 이렇습니다.`, q:'계약을 정할 시간입니다. 어떻게 할까요?', note:[offerText(o, L), can ? 'FA 자격이 있습니다.' : 'FA 자격은 1군에서 3시즌을 뛴 뒤 생깁니다.'], opts:[
    { n:1, t:'제시를 받아들이기', act: take },
    { n:2, t:'올려 불러 보기', hide: !!o.pushed, s:'성공하면 연봉이 오르지만, 실패하면 제시가 낮아지고 다시 올려 부를 수 없습니다.', act: v => {
        const pr = clamp(0.35 + (c.fame || 0) / 200 + ((isPit(p) ? ratingPit(p) : ratingBat(p)) - 55) / 200, 0.15, 0.75), ok = rnd(L) < pr;
        o.pushed = true; o.salary = clamp(Math.round(o.salary * (ok ? 1.12 : 0.93) / 100) * 100, 3500, salaryCap(o.budget) * (ok ? 1.05 : 1));
        saveLeague(); go(contractScreen, v, [ok ? `구단이 한발 물러났습니다! 연봉 ${won(o.salary)}으로 올랐습니다.` : `구단이 기분이 상했습니다. 제시가 ${won(o.salary)}으로 낮아졌습니다.`]); } },
    { n:3, t:'FA를 선언하기', hide: !can, s:'다른 구단들의 제시를 들어 보고 고릅니다. 원래 팀에 남을 수도 있습니다.', act: v => { c.fa = faOffers(L); saveLeague(); go(faScreen, v); } },
  ] };
}
function faScreen(){
  const L = CR(), c = life(L), list = c.fa || [];
  const sign = (o, v) => { delete c.fa; signContract(L, o); saveLeague(); go(careerHome, v, [`${teamInfo(o.team).name}${o.team === L.my ? '에 남기로' : '로 이적하기로'} 했습니다. 연봉 ${won(c.salary)}, ${c.contract.years}년.`]); };
  return { kind:'cr-talk', who:'agent', text:'FA 시장에 나왔습니다. 여러 구단에서 제시가 왔어요. 어디로 갈까요?', q:'FA 시장입니다. 어느 구단과 계약할까요?', back: v => go(contractScreen, v), opts:[
    ...list.map((o, i) => ({ n: i + 1, team: o.team, t: teamInfo(o.team).name, s: offerText(o, L).replace(/^[^:]+: /, '') + ` 순위 ${o.rank}위.`, act: v => sign(o, v) })),
    { n:9, team: L.my, t:`원래 팀(${teamInfo(L.my).name}) 제시 받기`, s: offerText(c.offer, L), act: v => { delete c.fa; signContract(L, c.offer); saveLeague(); go(careerHome, v, [`원래 팀과 계약했습니다. 연봉 ${won(c.salary)}.`]); } },
  ] };
}

/* ---------- 용품점 ---------- */
function shopScreen(msg){
  if(typeof VIEW !== 'undefined' && VIEW.gfx) return shopAll(msg);   // 화면 보며 하기: 한 화면 용품점
  const L = CR(), c = life(L), p = myP(L);
  const list = gearList(p);
  const pageItems = list.slice(0, 6);
  return { kind:'cr-shop', q:`스포츠 용품점입니다. 가진 돈 ${won(c.money)}. 무엇을 살까요?`, say: msg, scene:{ kind:'shop', title:'스포츠 용품점', color: teamInfo(L.my).color }, back: v => go(visitScreen, v), opts:[
    ...pageItems.map((it, i) => ({ n: i + 1, item: it.id, price: it.price, owned: c.owned.includes(it.id), icon:['icons', gearIdx(it)], t:`${it.name} ${won(it.price)}${c.owned.includes(it.id) ? ' (가지고 있음)' : ''}`, s:`${GRADE_NAME[gearGrade(it)]} ${SLOT_NAME[it.slot]} · ${fxText(it, p)}${(GEAR_COST[it.id] ? ', ' + Object.entries(GEAR_COST[it.id]).map(([k, v]) => `${ABIL_NAME[k]} ${v}`).join(', ') : '')}`, act: v => buyItem(it, v) })),
    { n:7, key:'more', t:'장비 더 보기', hide: list.length <= 6, s:`${list.slice(6).map(x => x.name).join(', ')}`, act: v => go(() => shopMore(6), v) },
    { n:8, key:'goods', t:'소모품 (음료·테이핑·보약)', act: v => go(goodsShop, v) },
    { n:9, key:'bag', t:'내 가방 (장착·사용)', act: v => go(bagScreen, v) },
  ] };
}
function shopMore(start = 6){
  const L = CR(), c = life(L), p = myP(L), all = gearList(p), list = all.slice(start);
  return { kind:'cr-shop', q:`장비 더 보기 (${start + 1}~${Math.min(all.length, start + 7)}번째, 모두 ${all.length}가지). 가진 돈 ${won(c.money)}.`, back: v => go(shopScreen, v), opts: list.slice(0, 7).map((it, i) => ({ n: i + 1, item: it.id, price: it.price, owned: c.owned.includes(it.id), icon:['icons', gearIdx(it)], t:`${it.name} ${won(it.price)}${c.owned.includes(it.id) ? ' (가지고 있음)' : ''}`, s:`${GRADE_NAME[gearGrade(it)]} ${SLOT_NAME[it.slot]} · ${fxText(it, p)}${(GEAR_COST[it.id] ? ', ' + Object.entries(GEAR_COST[it.id]).map(([k, v]) => `${ABIL_NAME[k]} ${v}`).join(', ') : '')}`, act: v => buyItem(it, v) })).concat(list.length > 7 ? [{ n:8, key:'more', t:'장비 더 보기', s: list.slice(7, 14).map(x => x.name).join(', '), act: v => go(() => shopMore(start + 7), v) }] : []) };
}
function buyItem(it, via){
  const L = CR(), c = life(L), p = myP(L);
  if(c.owned.includes(it.id)){ stay('이미 가지고 있습니다. 가방에서 장착하세요.'); return; }
  if(c.money < it.price){ stay(`돈이 모자랍니다. ${won(it.price - c.money)}이 더 있어야 합니다.`); return; }
  openDlg('사기', [`${josa(it.name, '을', '를')} ${won(it.price)}에 살까요? (${fxText(it, p)})`], [
    { label:'사고 바로 장착', act: () => { c.money -= it.price; c.owned.push(it.id); const say = equip(L, it); saveLeague(); go(shopScreen, 'click', [`${josa(it.name, '을', '를')} 샀습니다.`, ...say]); } },
    { label:'사기만', act: () => { c.money -= it.price; c.owned.push(it.id); saveLeague(); go(shopScreen, 'click', [`${josa(it.name, '을', '를')} 샀습니다. 가방에 넣었습니다.`]); } },
    { label:'그만두기' },
  ]);
}
function equip(L, it){
  const c = life(L), p = myP(L), old = itemOf(c.equip[it.slot]);
  c.equip[it.slot] = it.id; refreshGear(L);
  return [`${SLOT_NAME[it.slot]}: ${it.name} 장착. ${fxText(it, p)}. (${gearTag(c, it)})${old ? ` ${josa(old.name, '은', '는')} 가방으로.` : ''}`];
}
function unequip(L, slot){
  const c = life(L), it = itemOf(c.equip[slot]);
  if(!it) return [];
  delete c.equip[slot]; refreshGear(L);
  return [`${josa(it.name, '을', '를')} 벗었습니다.`];
}
function goodsShop(){
  const L = CR(), c = life(L);
  return { kind:'cr-shop', q:`소모품입니다. 가진 돈 ${won(c.money)}.`, back: v => go(shopScreen, v), opts: GOODS.map((g, i) => ({ n: i + 1, goods: g.id, price: g.price, have: c.goods[g.id] || 0, icon:['icons2', i], t:`${g.name} ${won(g.price)} (가진 것 ${c.goods[g.id] || 0}개)`, s: g.desc, act: () => {
    if(c.money < g.price){ stay('돈이 모자랍니다.'); return; }
    c.money -= g.price; c.goods[g.id] = (c.goods[g.id] || 0) + 1; saveLeague(); stay(`${josa(g.name, '을', '를')} 샀습니다. 가진 돈 ${won(c.money)}.`);
  } })) };
}
function bagScreen(msg){
  if(typeof VIEW !== 'undefined' && VIEW.gfx) return bagAll(msg);   // 화면 보며 하기: 인벤토리 가방
  const L = CR(), c = life(L), p = myP(L), opts = [];
  const owned = c.owned.map(itemOf).filter(Boolean);
  owned.slice(0, 7).forEach((it, i) => {
    const on = c.equip[it.slot] === it.id;
    opts.push({ n: i + 1, item: it.id, on, icon:['icons', gearIdx(it)], t:`${on ? '장착 중: ' : ''}${it.name}`, s:`${SLOT_NAME[it.slot]} · ${fxText(it, p)}. 고르면 ${on ? '벗습니다' : '장착합니다'}.`,
      act: v => { const say = on ? unequip(L, it.slot) : equip(L, it); saveLeague(); go(bagScreen, v, say); } });
  });
  opts.push({ n:8, key:'use', t:'소모품 쓰기', s: GOODS.map(g => `${g.name} ${c.goods[g.id] || 0}개`).join(', '), act: v => go(useGoods, v) });
  opts.push({ n:9, key:'gear', t:'장비 수리·강화', s:'닳은 장비를 고치고 +1~+3까지 강화합니다.', act: v => go(gearScreen, v) });
  return { kind:'cr-bag', q:`내 가방입니다. 장비: ${equipText(L)}.`, say: msg || (owned.length ? null : ['아직 산 장비가 없습니다. 용품점에서 사세요.']), back: v => go(careerHome, v), opts };
}
// 장비 수리·강화: 끼고 있거나 가진 장비 하나를 골라 고치거나 강화함
function gearScreen(msg){
  const L = CR(), c = life(L), owned = c.owned.map(itemOf).filter(Boolean).slice(0, 4);
  const opts = [];
  owned.forEach((it, i) => {
    const st = gearState(c, it.id), rc = repairCost(it), ec = enhanceCost(it, st);
    opts.push({ n: i * 2 + 1, t:`${it.name} 수리 (${won(rc)})`, s:`${gearTag(c, it)}`, act: () => { if(st.dur >= 100){ stay('이미 새것 같습니다.'); return; } if(c.money < rc){ stay('돈이 모자랍니다.'); return; } c.money -= rc; st.dur = 100; refreshGear(L); saveLeague(); stay(`${josa(it.name, '을', '를')} 수리했습니다. 가진 돈 ${won(c.money)}.`); } });
    opts.push({ n: i * 2 + 2, t:`${it.name} 강화 +${(st.lv || 0) + 1} (${won(ec)})`, hide: (st.lv || 0) >= 3, s:'실패 없이 주된 능력이 1 더 오릅니다. 장비로 오르는 능력의 합에는 상한이 있습니다.', act: () => { if(c.money < ec){ stay('돈이 모자랍니다.'); return; } c.money -= ec; st.lv = (st.lv || 0) + 1; refreshGear(L); saveLeague(); stay(`${josa(it.name, '을', '를')} +${st.lv}로 강화했습니다. 가진 돈 ${won(c.money)}.`); } });
  });
  return { q:`장비 수리·강화. 가진 돈 ${won(c.money)}. 장비로 오르는 능력은 모두 합쳐 ${GEAR_CAP}까지입니다.`, say: msg || (owned.length ? null : ['아직 산 장비가 없습니다.']), back: v => go(bagScreen, v), opts };
}
function useGoods(){
  const L = CR(), c = life(L), p = myP(L);
  const use = (id, fn) => () => { if(!(c.goods[id] > 0)){ stay('가진 것이 없습니다.'); return; } const msg = fn(); if(!msg) return; c.goods[id]--; const dg = typeof dailyHook === 'function' ? dailyHook(L, 'goods', id) : []; saveLeague(); stay([msg, ...dg].join(' ')); };
  return { q:'무엇을 쓸까요?', back: v => go(bagScreen, v), opts:[
    { n:1, t:`에너지 음료 (${c.goods.drink || 0}개)`, s: GOODS[0].desc, act: use('drink', () => { if(p.cond >= 2){ stay('이미 컨디션이 아주 좋습니다.'); return null; } p.cond++; return `에너지 음료를 마셨습니다. 컨디션 ${COND[p.cond]}.`; }) },
    { n:2, t:`테이핑과 찜질 세트 (${c.goods.tape || 0}개)`, s: GOODS[1].desc, act: use('tape', () => { if(!(c.hurt > 0)){ stay('지금은 다친 곳이 없습니다.'); return null; } c.hurt = Math.max(0, c.hurt - 2); if(!c.hurt) heal(p, c); return c.hurt ? `치료했습니다. ${c.hurt}일 뒤 돌아옵니다.` : '치료했습니다. 다 나았습니다!'; }) },
    { n:3, t:`보약 (${c.goods.tonic || 0}개)`, s: GOODS[2].desc, act: use('tonic', () => { if(c.tonic){ stay('이미 보약을 먹었습니다. 다음 훈련에 효과가 납니다.'); return null; } c.tonic = true; return '보약을 먹었습니다. 다음 훈련의 성장 효과가 두 배가 됩니다.'; }) },
  ] };
}

/* ---------- 어디 가기 (하루에 한 곳: 사인회·특별 코치·재활 센터. 용품점과 가방은 언제나) ---------- */
const dayKey = L => `${L.season}-${L.phase}-${L.day}`;
function visitScreen(msg){
  const L = CR(), c = life(L), p = myP(L), done = c.visited === dayKey(L), list = statKeys(p);
  const lock = done ? '오늘은 이미 다녀왔습니다.' : '';
  return { kind:'cr-visit', done, q:`어디에 갈까요? 가진 돈 ${won(c.money)}.`, say: msg, back: v => go(careerHome, v), opts:[
    { n:1, key:'shop', t:'스포츠 용품점', s:'배트·글러브·신발 같은 장비와 소모품을 삽니다.', act: v => go(shopScreen, v) },
    { n:2, key:'bag', t:'내 가방', s:`장비: ${equipText(L)}`, act: v => go(bagScreen, v) },
    { n:3, key:'fans', day:true, t:'팬 사인회', s: lock || '인기와 용돈이 오릅니다. 가끔 피곤해집니다.', act: v => done ? stay(lock) : fanMeet(v) },
    { n:4, key:'coach', day:true, t:'특별 코치 레슨 (300만 원)', s: lock || '유명 코치에게 하루 집중 지도를 받아 성장 점수가 크게 오릅니다.', act: v => done ? stay(lock) : go(coachScreen, v) },
    { n:9, key:'house', t:`집 구하기 (지금 ${HOMES[c.home || 0][0]})`, s:'큰돈을 들여 더 좋은 집으로 옮기면 날마다 피로가 더 풀립니다.', act: v => go(homeScreen2, v) },
    { n:7, key:'pcoach', t: c.coach === L.season ? '개인 코치 계약 끝내기' : `개인 코치 고용 (시즌 동안 연봉의 25%, 약 ${won(Math.round(c.salary * 0.25))})`, s: c.coach === L.season ? '더 이상 비용을 내지 않습니다.' : '이번 시즌 동안 훈련 성장 효과가 1.25배가 됩니다. 비용은 날마다 나눠 나갑니다.', act: () => { if(c.coach === L.season){ delete c.coach; saveLeague(); stay('개인 코치 계약을 끝냈습니다.'); } else { c.coach = L.season; saveLeague(); stay('개인 코치를 고용했습니다. 이번 시즌 훈련 효과가 1.25배가 됩니다.'); } } },
    { n:8, key:'donate', t:`기부하기 (연봉의 10%, ${won(Math.round(c.salary * 0.1))})`, s: c.donated === L.season ? '이번 시즌에는 이미 했습니다.' : '인기가 4 오릅니다. 시즌에 한 번.', act: () => { const cost = Math.round(c.salary * 0.1); if(c.donated === L.season){ stay('이번 시즌에는 이미 기부했습니다.'); return; } if(c.money < cost){ stay('돈이 모자랍니다.'); return; } c.money -= cost; c.donated = L.season; c.fame += 4; saveLeague(); stay(`기부했습니다. 인기 4 올라 ${c.fame}.`); } },
    { n:6, key:'vac', day:true, t:'휴가 (150만 원)', s: lock || '하루를 통째로 쉽니다. 피로가 크게 풀리고 컨디션이 좋아집니다.', act: v => done ? stay(lock) : vacation(v) },
    { n:5, key:'clinic', day:true, t: c.hurt > 0 ? '재활 센터 (100만 원)' : '마사지 숍 (50만 원)', s: lock || (c.hurt > 0 ? '부상이 2일 빨리 낫습니다.' : '컨디션이 한 단계 좋아집니다.'), act: v => done ? stay(lock) : clinic(v) },
    { n:12, key:'found', t:'야구 재단과 큰 선물', s:'장학금·리틀야구장·재단 설립, 아버지 가게 새 단장. 큰돈을 쓰면 인기와 감독 신뢰도가 오릅니다.', act: v => typeof foundScreen === 'function' ? go(foundScreen, v) : stay('') },
    { n:11, key:'people', t:'사람 만나기', s:'아는 사람을 만나 이야기 나누고 선물하고 데이트합니다. 하루 한 번.', act: v => typeof peopleScreen === 'function' ? go(peopleScreen, v) : stay('') },
    { n:10, key:'mini', t:'미니게임 연습장', s:'타격 연습장, 번트 챌린지, 도루 챌린지. 재미로 하는 연습이라 하루 일정과 상관없습니다.', act: v => mgOpen('career', v) },
  ] };
}
// 마을 지도(화면 보며 하기)의 장소 → 할 수 있는 일. 야구장·훈련장은 첫 화면의 경기·훈련으로 감
const TOWN = [
  { id:'office', name:'구단 사무실', desc:'기부 · 야구 재단 · 개인 코치', keys:['donate', 'pcoach', 'found'], at:[6, 16, 22, 16] },
  { id:'stadium', name:'야구장', desc:'오늘 경기', home:'play', at:[34, 9, 33, 23] },
  { id:'field', name:'훈련장', desc:'하루 한 번 훈련', home:'train', at:[71, 16, 27, 17] },
  { id:'shop', name:'스포츠 용품점', desc:'장비 · 소모품', keys:['shop'], at:[3, 38, 27, 17] },
  { id:'plaza', name:'광장', desc:'팬 사인회 · 사람 만나기', keys:['fans', 'people'], at:[34, 36, 32, 20] },
  { id:'academy', name:'코치 아카데미', desc:'특별 코치 레슨', keys:['coach'], at:[70, 38, 27, 17] },
  { id:'hospital', name:'병원', desc:'마사지 · 재활', keys:['clinic'], at:[2, 61, 28, 20] },
  { id:'house', name:'내 집', desc:'가방 · 집 구하기', keys:['bag', 'house'], at:[35, 62, 30, 20] },
  { id:'airport', name:'공항', desc:'휴가', keys:['vac'], at:[70, 59, 29, 23] },
  { id:'mini', name:'미니게임 연습장', desc:'타격 · 번트 · 도루', keys:['mini'], at:[30, 86, 40, 11] },
];
function vacation(via){
  const L = CR(), c = life(L), p = myP(L);
  if(c.money < 150){ stay('돈이 모자랍니다.'); return; }
  c.money -= 150; c.visited = dayKey(L); addFatigue(c, -50); p.cond = Math.min(2, p.cond + 1);
  saveLeague(); go(() => sceneScreen('rest', '휴가'), via, [`하루 푹 쉬고 왔습니다. 피로 ${fatigueWord(c)}, 컨디션 ${COND[p.cond]}.`, ...(typeof dailyHook === 'function' ? dailyHook(L, 'visit') : [])]);
}
// 집: 좋은 집에서 살수록 날마다 피로가 더 풀림. 큰돈이 드는 지출처
const HOMES = [['숙소', 0], ['작은 아파트', 2000], ['넓은 아파트', 6000], ['단독 주택', 15000]];
function homeScreen2(){
  const L = CR(), c = life(L), cur = c.home || 0;
  return { skTitle:'집 구하기', q:`집을 정합니다. 지금 ${HOMES[cur][0]}. 가진 돈 ${won(c.money)}. 좋은 집일수록 날마다 피로가 더 풀립니다.`, back: v => go(visitScreen, v), opts: HOMES.map(([name, cost], i) => ({ n: i + 1, t: `${name}${i === cur ? ' (지금)' : ''}${cost ? ` ${won(cost)}` : ''}`, s: `날마다 피로 ${4 + i * 2} 회복.${i < cur ? ' 지금보다 낮은 집으로 옮기면 돈은 돌려받지 못합니다.' : ''}`, act: () => {
    if(i === cur){ stay('이미 살고 있는 집입니다.'); return; }
    if(i > cur && c.money < cost){ stay('돈이 모자랍니다.'); return; }
    if(i > cur) c.money -= cost; c.home = i; saveLeague(); stay(`${name}(으)로 옮겼습니다. 가진 돈 ${won(c.money)}.`); } })) };
}
function fanMeet(via){
  const L = CR(), c = life(L), p = myP(L);
  c.visited = dayKey(L);
  const up = 1 + Math.floor(rnd(L) * 3), cash = Math.min(150, 20 + Math.round(8 * Math.sqrt(c.fame || 0)));   // 사인회 용돈: 인기가 오를수록 조금씩 늘다가 150만 원에서 멈춤 (12-23: 예전엔 인기×2라 몇 년 뒤 한 번에 수백만 원)
  c.fame += up; c.money += cash;
  const say = [`팬 사인회에 다녀왔습니다. 팬들이 줄을 섰습니다! 인기 ${up} 올라 ${c.fame}, 용돈 ${won(cash)}.`];
  if(rnd(L) < 0.25){ p.cond = Math.max(-2, p.cond - 1); say.push('사인을 너무 많이 해서 조금 피곤합니다.'); }
  say.push(...(typeof dailyHook === 'function' ? dailyHook(L, 'visit') : []));
  saveLeague(); go(() => sceneScreen('fans', '팬 사인회'), via, say);
}
function coachScreen(){
  const L = CR(), c = life(L), p = myP(L);
  return { kind:'cr-coach', q:'특별 코치에게 무엇을 배울까요? 레슨비는 300만 원입니다.', back: v => go(visitScreen, v), opts: statKeys(p).map((k, i) => ({ n: i + 1, stat:k, t: ABIL_NAME[k], s:`지금 ${p[k]}, 성장 점수 ${Math.round(c.pts[k] || 0)}/10`, act: v => {
    if(c.money < 300){ stay('돈이 모자랍니다.'); return; }
    c.money -= 300; c.visited = dayKey(L);
    const up = grow(L, k, 12 + rnd(L) * 4);
    saveLeague(); go(() => sceneScreen(k, `특별 코치 레슨: ${ABIL_NAME[k]}`), v, [`특별 코치에게 ${ABIL_NAME[k]}을 배웠습니다. 성장 점수 ${Math.round(c.pts[k])}/10.`, ...up, ...(typeof dailyHook === 'function' ? dailyHook(L, 'visit') : [])]);
  } })) };
}
function clinic(via){
  const L = CR(), c = life(L), p = myP(L), cost = c.hurt > 0 ? 100 : 50;
  if(c.money < cost){ stay('돈이 모자랍니다.'); return; }
  c.money -= cost; c.visited = dayKey(L);
  let say;
  if(c.hurt > 0){ c.hurt = Math.max(0, c.hurt - 2); if(!c.hurt) heal(p, c); say = [c.hurt ? `재활 치료를 받았습니다. ${c.hurt}일 뒤 돌아옵니다.` : '재활 치료로 다 나았습니다!']; }
  else { p.cond = Math.min(2, p.cond + 1); say = [`마사지를 받았습니다. 컨디션 ${COND[p.cond]}.`]; }
  say.push(...(typeof dailyHook === 'function' ? dailyHook(L, 'visit') : []));
  saveLeague(); go(() => sceneScreen(cost === 100 ? 'clinic' : 'massage', cost === 100 ? '재활 센터' : '마사지 숍'), via, say);
}

/* ---------- 훈련·방문 장면 (화면 보며 하기에서는 그림, 소리와 글 방식에서는 글과 효과음) ---------- */
function sceneScreen(kind, title){
  const L = CR();
  playFx(kind === 'fans' ? ['hit'] : kind === 'rest' ? ['change'] : ['bat']);
  return { q:`${title}. 확인을 누르면 돌아갑니다.`, scene:{ kind, title, color: teamInfo(L.my).color }, back: v => go(careerHome, v), opts:[{ n:1, t:'확인', act: v => go(careerHome, v) }] };
}

/* ---------- 이벤트 ---------- */
// 날이 지날 때 가끔 생김 (c.event에 두었다가 첫 화면에서 물음)
const EVENTS = [
  { id:'senior', ok: () => true, q: (L, p) => `선배가 다가와 "${isPit(p) ? '공 던지는 모습' : '타격 자세'}를 봐 줄까?" 하고 묻습니다.`, opts:[
    ['귀담아듣기', (L, c, p) => { const k = pickOne(L, statKeys(p)); return [`선배의 조언으로 ${ABIL_NAME[k]}에 눈을 떴습니다.`, ...grow(L, k, 6)]; }],
    ['정중히 사양하고 쉬기', (L, c, p) => { p.cond = Math.min(2, p.cond + 1); return [`푹 쉬었습니다. 컨디션 ${COND[p.cond]}.`]; }]] },
  { id:'fan', ok: () => true, q: () => '경기장 앞에서 어린이 팬이 사인을 해 달라고 합니다.', opts:[
    ['사인해 주고 사진도 찍기', (L, c) => { c.fame += 2; return [`어린이 팬이 무척 좋아합니다. 인기 2 올라 ${c.fame}.`]; }],
    ['바빠서 손만 흔들기', (L, c) => { c.fame = Math.max(0, c.fame - 1); return ['아쉬워하는 표정입니다. 인기가 1 내렸습니다.']; }]] },
  { id:'sponsor', ok: (L, c) => (c.fame || 0) >= 8, q: () => '스포츠 용품 회사에서 광고 모델 제안이 왔습니다.', opts:[
    ['광고 찍기', (L, c, p) => { c.money += 400; const it = ITEMS.filter(x => fits(x, p) && !c.owned.includes(x.id) && x.price <= 700)[0]; if(it) c.owned.push(it.id); c.fame += 2; return [`광고료 ${won(400)}을 받았습니다.${it ? ` 선물로 ${it.name}도 받았습니다. 가방에서 장착하세요.` : ''} 인기도 2 올랐습니다.`]; }],
    ['야구에만 집중하겠다며 거절', (L, c, p) => { p.cond = Math.min(2, p.cond + 1); return [`마음이 편합니다. 컨디션 ${COND[p.cond]}.`]; }]] },
  { id:'press', ok: () => true, q: () => '기자가 "이번 시즌 목표는 무엇인가요?" 하고 묻습니다.', opts:[
    ['자신 있게 "타이틀을 따겠습니다!"', (L, c, p) => { c.fame += 3; if(rnd(L) < 0.4){ p.cond = Math.max(-2, p.cond - 1); return ['기사가 크게 났습니다. 인기 3 올랐지만 부담이 되어 몸이 조금 무겁습니다.']; } return ['기사가 크게 났습니다. 인기가 3 올랐습니다!']; }],
    ['겸손하게 "팀에 보탬이 되겠습니다"', (L, c, p) => { c.fame += 1; p.cond = Math.min(2, p.cond + 1); return [`호감 가는 인터뷰였습니다. 인기 1, 컨디션 ${COND[p.cond]}.`]; }]] },
  { id:'cold', ok: () => true, q: () => '아침부터 감기 기운이 있습니다.', opts:[
    ['약을 사 먹고 쉬기 (20만 원)', (L, c, p) => { c.money = Math.max(0, c.money - 20); return ['약을 먹고 푹 잤습니다. 몸이 괜찮아졌습니다.']; }],
    ['참고 훈련하기', (L, c, p) => { const k = pickOne(L, statKeys(p)); p.cond = Math.max(-2, p.cond - 2); return [`이를 악물고 훈련했습니다. 컨디션이 ${COND[p.cond]}로 떨어졌습니다.`, ...grow(L, k, 5)]; }]] },
  { id:'rival', ok: () => true, q: (L, p) => `같은 ${isPit(p) ? '투수진' : '포지션'}의 신인이 "곧 제가 자리를 차지할 거예요" 하고 도발합니다.`, opts:[
    ['"한번 해 보자!" 맞받아치기', (L, c, p) => { p.cond = 2; return ['투지가 불타오릅니다! 컨디션 아주 좋음.']; }],
    ['웃어넘기기', (L, c) => { c.fame += 1; return ['여유 있는 모습에 팀 분위기가 좋아졌습니다. 인기 1.']; }]] },
  { id:'coach', ok: (L, c) => (c.money || 0) >= 150, q: () => '은퇴한 레전드 선수가 훈련장에 들렀습니다. 150만 원에 하루 지도해 주겠다고 합니다.', opts:[
    ['지도받기 (150만 원)', (L, c, p) => { c.money -= 150; const k = pickOne(L, statKeys(p)); return [`레전드에게 ${ABIL_NAME[k]} 비법을 배웠습니다!`, ...grow(L, k, 10)]; }],
    ['다음에 하기', () => ['다음 기회를 노려 봅니다.']]] },
  { id:'birthday', ok: () => true, q: (L, p) => `오늘은 ${p.name}의 생일입니다! 동료들이 깜짝 파티를 준비했습니다.`, opts:[
    ['신나게 즐기기', (L, c, p) => { p.cond = Math.min(2, p.cond + 2); c.money += 50; return [`최고의 생일입니다. 컨디션 ${COND[p.cond]}, 선물로 용돈 ${won(50)}.`]; }],
    ['일찍 들어가 쉬기', (L, c, p) => { p.cond = Math.min(2, p.cond + 1); return [`고마운 마음만 받고 쉬었습니다. 컨디션 ${COND[p.cond]}.`]; }]] },
  { id:'family', ok: () => true, q: () => '고향의 부모님께서 전화를 하셨습니다. "밥은 잘 먹고 다니니?"', opts:[
    ['"걱정 마세요, 잘 지내요!"', (L, c, p) => { p.cond = Math.min(2, p.cond + 1); return [`목소리를 들으니 힘이 납니다. 컨디션 ${COND[p.cond]}.`]; }],
    ['용돈을 보내 드리기 (100만 원)', (L, c, p) => { c.money = Math.max(0, c.money - 100); c.fame += 2; p.cond = Math.min(2, p.cond + 1); return ['효자라는 소문이 났습니다. 인기 2 오르고 마음도 뿌듯합니다.']; }]] },
];
// 이벤트마다 말을 거는 사람 (화면 보며 하기의 대화 창 그림: cr-people5)
const EV_WHO = { dinner:'mate', secret:'mate', senior:'mate', fan:'fan', sponsor:'agent', press:'press', cold:'me', rival:'rival', coach:'legend', birthday:'mate', family:'mom' };
/* ---------- 그날의 일 (새로 추가) ----------
   조건(ok)으로 시기와 상황에 맞게: 시즌 중 · 인기 · 돈 · 컨디션 · 2군 여부. 결과 글은 "인기 N." "컨디션 …" 형식을 지킴(대화 창 배지로 보임) */
const evC = (p, n) => { p.cond = clamp((p.cond || 0) + n, -2, 2); return `컨디션 ${COND[p.cond]}.`; };
const evMt = (L, n) => { if(typeof matesAdd !== 'function') return ''; matesAdd(L, n); return `(동료 관계 ${n > 0 ? '+' : ''}${n})`; };
const evTr = (L, n) => { if(typeof trustAdd !== 'function') return ''; trustAdd(L, n); return `(감독 신뢰도 ${n > 0 ? '+' : ''}${n})`; };
const evSeason = L => L.phase === 'season';
const evTeam = (L, c) => c.where === 'team';
EVENTS.push(
  { id:'fanmeet', ok: (L, c) => (c.fame || 0) >= 15 && evSeason(L), q: () => '구단이 팬 미팅을 열자고 합니다. 경기장 앞 광장에 팬들이 줄을 서 있습니다.', opts:[
    ['끝까지 한 명씩 사인과 악수 해 주기', (L, c, p) => { c.fame += 3; addFatigue(c, 12); return ['손이 얼얼하지만 팬들의 얼굴이 환합니다. 인기 3.', evMt(L, 1)]; }],
    ['모두 함께 단체 사진을 찍고 마치기', (L, c, p) => { c.fame += 1; return ['깔끔하게 끝냈습니다. 인기 1.', evC(p, 1)]; }],
    ['팬 한 명과 짧은 캐치볼 이벤트 하기', (L, c, p) => { c.fame += 2; return rnd(L) < 0.6 ? ['팬의 공을 멋지게 받아 환호성이 터졌습니다. 인기 2.', evC(p, 1)] : ['공을 놓쳐 웃음바다가 되었습니다. 인기 2.']; }]] },
  { id:'charity', ok: (L, c) => (c.fame || 0) >= 10 && evSeason(L) && evTeam(L, c), q: () => '시즌 중 자선 야구 경기에 초청받았습니다. 수익금은 어린이 병원에 전달됩니다.', opts:[
    ['경기에 직접 참가하기', (L, c, p) => { c.fame += 2; addFatigue(c, 8); return ['동료들과 웃으며 뛰었습니다. 인기 2.', evMt(L, 2)]; }],
    ['기부금만 보내기 (100만 원)', (L, c) => { if((c.money || 0) < 100) return ['돈이 모자라 마음만 전했습니다.']; c.money -= 100; c.fame += 3; return ['"따뜻한 선수"라는 기사가 났습니다. 인기 3.']; }],
    ['정중히 사양하기', (L, c, p) => [evC(p, 1), '몸을 아끼며 쉬었습니다.']]] },
  { id:'tvnews', ok: (L, c) => (c.fame || 0) >= 20 && evTeam(L, c), q: () => '스포츠 뉴스에서 인터뷰를 요청했습니다. 스튜디오에서 아나운서가 기다립니다.', opts:[
    ['경기 이야기를 진지하게 하기', (L, c, p) => { c.fame += 3; return ['차분한 답변이 호평을 받았습니다. 인기 3.', evTr(L, 1)]; }],
    ['팀 동료들을 칭찬하는 데 시간을 쓰기', (L, c) => { c.fame += 1; return ['"동료 사랑이 넘치는 선수"라고 소개되었습니다. 인기 1.', evMt(L, 3)]; }],
    ['긴장해서 짧게 대답하고 끝내기', (L, c, p) => rnd(L) < 0.5 ? (c.fame += 2, ['"쑥스러워하는 모습이 매력"이라며 화제가 되었습니다. 인기 2.']) : ['말이 꼬여서 조금 아쉬운 방송이었습니다.', evC(p, -1)]]] },
  { id:'variety', ok: (L, c) => (c.fame || 0) >= 25 && evTeam(L, c), q: () => '예능 PD가 출연을 제안했습니다. "야구 선수 특집 코너에 한 번만 나와 주세요!"', opts:[
    ['게임 코너에 도전하기', (L, c, p) => { addFatigue(c, 10); if(rnd(L) < 0.55){ c.fame += 4; return ['큰 웃음을 터뜨려 화제가 되었습니다. 인기 4.']; } c.fame += 1; return ['큰 활약은 없었지만 즐거웠습니다. 인기 1.', evC(p, 1)]; }],
    ['토크 코너에서 야구 이야기만 하기', (L, c) => { c.fame += 2; return ['야구 팬들의 호응이 좋았습니다. 인기 2.']; }],
    ['컨디션 관리를 이유로 정중히 거절하기', (L, c, p) => [evC(p, 1)]]] },
  { id:'mentor', ok: (L, c) => evTeam(L, c) && (myP(L).seasons || 0) >= 2, q: (L, p) => `후배가 "선배님, ${isPit(p) ? '투구 폼' : '타격 자세'}을 좀 봐 주세요" 하고 찾아왔습니다.`, opts:[
    ['자세히 하나하나 가르쳐 주기', (L, c, p) => { addFatigue(c, 8); const k = pickOne(L, statKeys(p)); return ['후배가 눈을 반짝이며 메모합니다. 가르치다 보니 나도 배웁니다.', evMt(L, 3), ...grow(L, k, 4)]; }],
    ['경기 영상을 같이 보며 이야기하기', (L, c, p) => [evMt(L, 2), ...grow(L, isPit(p) ? 'ctl' : 'eye', 4)]],
    ['"스스로 부딪혀 봐야 알아." 조언만 하기', (L, c) => [evMt(L, -1), '후배가 시무룩하게 돌아갔습니다.']]] },
  { id:'slumptalk', ok: (L, c) => evTeam(L, c) && ((myP(L).cond || 0) <= 0 || (typeof slumping === 'function' && slumping(L))), q: () => '요즘 마음이 무겁습니다. 구단 심리 상담 코치가 "커피 한잔 할까요?" 하고 말을 걸어 옵니다.', opts:[
    ['속마음을 털어놓고 상담받기', (L, c, p) => [evC(p, 2), '"생각을 말로 꺼내는 것만으로도 가벼워져요." 코치의 말이 위로가 됩니다.']],
    ['"괜찮아요." 하고 훈련하러 가기', (L, c, p) => { const k = pickOne(L, statKeys(p)); addFatigue(c, 8); return ['마음은 그대로지만 몸은 움직였습니다.', ...grow(L, k, 4)]; }],
    ['호흡법과 이미지 훈련을 배우기 (30만 원)', (L, c, p) => { if((c.money || 0) < 30) return ['돈이 모자라 호흡법만 배웠습니다.', evC(p, 1)]; c.money -= 30; return ['시합 전에 쓸 수 있는 호흡법을 익혔습니다.', evC(p, 2)]; }]] },
  { id:'jinx', ok: (L, c) => evSeason(L), q: () => '오늘 아침 양말 한 짝이 구멍 났습니다. "이 양말로 안타를 쳤는데… 징크스 아닐까?" 하고 마음이 쓰입니다.', opts:[
    ['같은 양말을 꿰매 신기', (L, c, p) => rnd(L) < 0.6 ? ['마음이 편해졌습니다.', evC(p, 1)] : ['신경 쓰다 보니 오히려 집중이 흐트러졌습니다.', evC(p, -1)]],
    ['새 양말로 갈아 신고 징크스를 깨기', (L, c, p) => rnd(L) < 0.6 ? ['"그깟 징크스!" 기분이 후련합니다.', evC(p, 2)] : ['새 양말이 어색해 발이 불편합니다.', evC(p, -1)]],
    ['신경 끄고 평소처럼 지내기', (L, c, p) => [evC(p, 1)]]] },
  { id:'auction', ok: (L, c) => (c.fame || 0) >= 12, q: () => '구단이 선수 사인볼 경매를 엽니다. 내 사인볼도 내놓겠냐고 묻습니다.', opts:[
    ['사인볼을 내놓고 수익금 받기', (L, c) => { const m = 150 + Math.floor(rnd(L) * 250); c.money += m; return [`사인볼이 예상보다 높게 낙찰되었습니다. 수익금 ${won(m)}을 받았습니다.`]; }],
    ['수익금 전액을 기부하기', (L, c) => { c.fame += 3; return ['팬들이 박수를 보냅니다. 인기 3.', evTr(L, 1)]; }],
    ['아직은 아껴 두기', (L, c, p) => [evC(p, 1)]]] },
  { id:'hometown', ok: (L, c) => !evSeason(L) && evTeam(L, c), q: () => '시즌이 끝나고 오랜만에 고향 마을에 내려왔습니다. 아버지가 마당에서 손을 흔듭니다.', opts:[
    ['아버지와 마당에서 캐치볼 하기', (L, c, p) => { const k = pickOne(L, statKeys(p)); return ['아버지의 미트에 공이 박히는 소리가 정겹습니다.', evC(p, 1), ...grow(L, k, 4)]; }],
    ['온 가족이 둘러앉아 밥 먹기', (L, c, p) => { addFatigue(c, -25); return ['어머니의 집밥을 먹고 푹 잤습니다. 피로가 많이 풀렸습니다.', evC(p, 2)]; }],
    ['동네 어르신들께 인사하고 돌아오기', (L, c) => { c.fame += 2; return ['"우리 동네 자랑"이라며 모두 반겨 주었습니다. 인기 2.']; }]] },
  { id:'rainday', ok: (L, c) => evSeason(L), q: () => '아침부터 비가 쏟아집니다. 오늘은 야외 훈련이 어렵습니다. 실내 훈련장에서 무엇을 할까요?', opts:[
    ['웨이트 트레이닝 집중하기', (L, c, p) => { addFatigue(c, 10); const k = pickOne(L, isPit(p) ? ['vel', 'sta'] : ['pow', 'spd']); return [`묵직한 쇠 소리가 훈련장에 울립니다.`, ...grow(L, k, 6)]; }],
    ['영상 분석과 이미지 트레이닝 하기', (L, c, p) => [`상대 투수·타자의 영상을 반복해서 봤습니다.`, ...grow(L, isPit(p) ? 'stf' : 'eye', 5)]],
    ['따뜻하게 쉬면서 몸 회복하기', (L, c, p) => { addFatigue(c, -20); return ['빗소리를 들으며 낮잠을 잤습니다.', evC(p, 1)]; }]] },
  { id:'mateb', ok: (L, c) => evTeam(L, c), q: () => '오늘은 동료의 생일입니다. 라커룸에서 모두 몰래 케이크를 숨기고 있습니다.', opts:[
    ['선물을 사서 건네기 (30만 원)', (L, c) => { if((c.money || 0) < 30) return ['돈이 모자라 축하 카드만 썼습니다.', evMt(L, 1)]; c.money -= 30; return ['동료가 선물을 열어 보고 크게 웃습니다.', evMt(L, 4)]; }],
    ['함께 케이크 촛불을 불며 노래하기', (L, c, p) => [evMt(L, 3), evC(p, 1)]],
    ['"생일 축하해!" 한마디만 하고 훈련하기', L => [evMt(L, 1)]]] },
  { id:'clubday', ok: (L, c) => evTeam(L, c) && evSeason(L) && L.day < 30, q: () => '구단 창단 기념 행사가 열렸습니다. 단장이 선수 대표로 인사말을 부탁합니다.', opts:[
    ['앞에 나서서 인사말을 하기', (L, c) => { c.fame += 2; return ['떨렸지만 차분히 해냈습니다. 인기 2.', evTr(L, 2)]; }],
    ['선배에게 양보하기', L => [evMt(L, 2), '선배가 고마워하며 어깨를 두드립니다.']],
    ['행사장 뒤쪽에서 팬들과 사진만 찍기', (L, c, p) => { c.fame += 1; return ['팬들이 환하게 웃습니다. 인기 1.', evC(p, 1)]; }]] },
  { id:'uniform', ok: (L, c) => (c.fame || 0) >= 8 && !evSeason(L) || (c.fame || 0) >= 18, q: () => '지난 시즌 입던 유니폼이 사물함에 남아 있습니다. 유소년 야구단에서 유니폼 기부를 받는다고 합니다.', opts:[
    ['유니폼에 사인해서 기부하기', (L, c, p) => { c.fame += 2; return ['아이들이 유니폼을 안고 환호합니다. 인기 2.', evC(p, 1)]; }],
    ['경매에 내놓고 수익금 기부하기', (L, c) => { const m = 100 + Math.floor(rnd(L) * 150); c.fame += 1; return [`유니폼이 ${won(m)}에 낙찰되어 전액 기부했습니다. 인기 1.`]; }],
    ['소중한 기념으로 간직하기', (L, c, p) => [evC(p, 1)]]] },
  { id:'vol', ok: (L, c) => (c.fame || 0) >= 6 && evTeam(L, c), q: () => '지역 어린이 야구 교실에서 하루 봉사 지도를 부탁합니다. 아이들이 글러브를 들고 모여 있습니다.', opts:[
    ['직접 시범을 보이며 가르치기', (L, c, p) => { addFatigue(c, 10); c.fame += 2; return ['아이들이 손뼉을 치며 따라 합니다. 인기 2.', ...grow(L, pickOne(L, statKeys(p)), 3)]; }],
    ['간식을 사 주며 같이 놀기 (30만 원)', (L, c, p) => { if((c.money || 0) < 30) return ['간식이 모자라 사인만 해 주었습니다.']; c.money -= 30; c.fame += 1; return ['아이들의 웃음소리가 가득합니다. 인기 1.', evC(p, 1)]; }],
    ['인사만 하고 사인을 해 주기', (L, c) => { c.fame += 1; return ['아이들이 사인을 받고 좋아합니다. 인기 1.']; }]] },
  { id:'photo', ok: (L, c) => (c.fame || 0) >= 15, q: () => '잡지사에서 사진 촬영을 요청했습니다. 포스터와 달력에 실린다고 합니다.', opts:[
    ['촬영에 응하기', (L, c) => { c.fame += 2; c.money += 150; addFatigue(c, 8); return [`촬영료 ${won(150)}을 받았습니다. 인기 2.`]; }],
    ['팀 단체 촬영으로 바꾸자고 제안하기', (L, c) => { c.fame += 1; return ['동료들과 함께 찍은 사진이 인기를 얻었습니다. 인기 1.', evMt(L, 3)]; }],
    ['쑥스럽다며 사양하기', (L, c, p) => [evC(p, 1)]]] },
  { id:'letter', ok: () => true, q: () => '구단 사무실에 팬레터가 한 상자 가득 도착했습니다. 삐뚤빼뚤 쓴 어린이의 편지도 보입니다.', opts:[
    ['한 통씩 읽고 답장 쓰기', (L, c, p) => { addFatigue(c, 8); c.fame += 2; return ['밤늦게까지 답장을 썼습니다. 인기 2.', evC(p, 1)]; }],
    ['마음에 드는 편지 한 통을 낭독하며 읽기', (L, c, p) => [evC(p, 2), '편지 속 한마디가 마음에 오래 남습니다.']],
    ['사물함 안쪽에 편지를 붙여 두기', (L, c, p) => [evC(p, 1), '지칠 때마다 쳐다볼 힘이 생겼습니다.']]] },
  { id:'visit', ok: (L, c) => evTeam(L, c) && L.day >= 8, q: () => '함께 뛰던 동료가 부상으로 입원했습니다. 병실에 한번 들러 볼까요?', opts:[
    ['쉬는 시간에 병문안 가기', (L, c, p) => { addFatigue(c, 6); return ['동료가 반가워하며 농담을 건넵니다.', evMt(L, 3)]; }],
    ['팀 이름으로 꽃과 간식 보내기 (20만 원)', (L, c) => { c.money = Math.max(0, (c.money || 0) - 20); return ['동료가 고맙다는 문자를 보내왔습니다.', evMt(L, 1)]; }],
    ['경기에 집중하며 마음속으로 응원하기', (L, c, p) => [evMt(L, -1), '마음속으로만 응원했습니다.']]] },
  { id:'sunrise', ok: (L, c) => evSeason(L), q: () => '새벽에 눈이 일찍 떠졌습니다. 선선한 아침 공기가 창문 틈으로 들어옵니다.', opts:[
    ['운동장에서 가볍게 달리기', (L, c, p) => { addFatigue(c, 5); return ['아무도 없는 운동장을 달리니 마음이 맑아집니다.', evC(p, 1), ...grow(L, isPit(p) ? 'sta' : 'spd', 3)]; }],
    ['따뜻한 차를 마시며 일기 쓰기', (L, c, p) => ['오늘의 목표를 한 줄로 적었습니다.', evC(p, 1)]],
    ['더 자고 푹 쉬기', (L, c, p) => { addFatigue(c, -15); return ['낮은 알람 소리 없이 푹 잤습니다.', evC(p, 1)]; }]] },
);
Object.assign(EV_WHO, { fanmeet:'fan', charity:'fan', tvnews:'anchor', variety:'pd', mentor:'rookie', slumptalk:'mental', jinx:'me', auction:'agent', hometown:'dad', rainday:'coach', mateb:'mate', clubday:'gm', uniform:'fan', vol:'fan', photo:'press', letter:'fan', visit:'hurtmate', sunrise:'me' });
function rollEvent(L){
  const c = life(L);
  if(c.event || c.retired || rnd(L) > 0.22) return;
  let list = EVENTS.filter(e => e.ok(L, c));
  // 시즌에 한 번 원칙: 이 시즌에 이미 나온 일은 빼고, 후보가 모두 소진되면 그때만 다시 씀. 바로 전에 나온 일은 연달아 나오지 않게 뺌 (옛 저장에는 evSeen이 없으면 새로 만듦)
  const seen = c.evSeen && c.evSeen.s === L.season ? c.evSeen : (c.evSeen = { s: L.season, ids: [] });
  const fresh = list.filter(e => !seen.ids.includes(e.id));
  if(fresh.length) list = fresh;
  const nolast = list.filter(e => e.id !== c.evLast);
  if(nolast.length) list = nolast;
  const e = pickOne(L, list);
  c.event = e.id; c.evLast = e.id;
  if(!seen.ids.includes(e.id)) seen.ids.push(e.id);
}
// 화면 보며 하기: 고른 뒤의 결과를 같은 대화 창에서 주고받는 말로 보여 주고 "계속"으로 넘어감 (화면 낭독기 방식은 결과를 바로 읽고 다음 화면)
const vnMode = () => typeof document !== 'undefined' && document.documentElement.classList.contains('skin') && !(typeof SET === 'object' && SET.view === 'sr');
function talkAfter(base, pick, say, next){
  const lines = (say || []).filter(Boolean);
  return { kind:'cr-talk', saga: base.saga, after:true, title: base.title, who: base.who, whoName: base.whoName, ini: base.ini, iniCol: base.iniCol, heroine: base.heroine, full: base.full, cg: base.cg, cgSoft: base.cgSoft, scene: base.scene, bg: base.bg,
    pick, text:'', q:`${pick}. ${lines.join(' ')}`.trim(), opts:[{ n:1, t:'계속', act: next }] };
}
function afterGo(base, pick, say, v, next){
  if(vnMode() && (say || []).some(Boolean)) go(() => talkAfter(base, pick, say, next), v, (say || []).filter(Boolean));
  else next(v, say);
}
function eventScreen(){
  if(typeof castStop === 'function') castStop();   // 경기 화면을 떠나면 남은 중계·해설을 끊음
  const L = CR(), c = life(L), p = myP(L), e = EVENTS.find(x => x.id === c.event);
  if(!e){ delete c.event; return careerHome(); }
  const S0 = { kind:'cr-talk', who: EV_WHO[e.id] || 'me', text: e.q(L, p), q:`이벤트! ${e.q(L, p)} 어떻게 할까요?`, scene:{ kind:'ev-' + e.id, title:'이벤트!', color: teamInfo(L.my).color }, opts: e.opts.map(([t, fn], i) => ({ n: i + 1, t, act: v => { delete c.event; c.evN = (c.evN || 0) + 1; const say = (fn(L, c, p) || []).filter(Boolean); saveLeague(); afterGo(S0, t, say, v, (v2, l) => go(careerHome, v2, l)); } })) };
  return S0;
}

/* ---------- 경기 방식 고르기 ---------- */
function careerGameChoice(minor){
  const where = minor ? '퓨처스리그(2군)' : '1군';
  const rv = typeof rivalToday === 'function' ? rivalToday(CR()) : null;
  const hh = !minor && typeof h2hToday === 'function' && h2hToday(CR()) ? h2hToday(CR()).text : null;   // 상대 전적 (h2h.js)
  return { kind:'cr-game', minor, rv, hh, note: rv || hh ? [rv, hh].filter(Boolean) : null, q:`오늘 ${where} 경기를 어떻게 할까요?`, back: v => go(careerHome, v), opts:[
    { n:1, t:'내 차례만 직접 하기', s:'내 타석(투수라면 내가 던질 때)만 직접 고르고, 나머지는 빠르게 진행합니다.', act: v => minor ? careerMinorPlay(v) : careerPlay(v) },
    { n:2, t:'내 차례도 맡기고 내 결과 듣기', s:'컴퓨터가 내 선수도 대신 하고, 내 타석(투구) 결과를 하나씩 알려 줍니다.', act: v => minor ? careerMinorDay(v, true) : careerSimDay(v, true) },
    { n:3, t:'경기 건너뛰기', s:'최종 점수와 오늘 내 기록만 봅니다.', act: v => minor ? careerMinorDay(v) : careerSimDay(v) },
  ] };
}
// 컴퓨터끼리 끝낸 경기에서 내 선수가 나온 장면만 골라냄
function myPlays(G2, name){
  return (G2.log || []).filter(l => l.k === 'r' && l.s.includes(name)).map(l => l.s).slice(0, 8);
}

// 첫 화면 위쪽 상태 칸: 돈·인기·컨디션 (아이콘)
function careerTop(L){
  const c = life(L), p = myP(L), face = [15, 14, 14, 13, 12][(p.cond ?? 0) + 2];
  const ic = (sheet, i) => `<span class="oicon" aria-hidden="true" style="--ix:${i % 4};--iy:${Math.floor(i / 4)};background-image:url(img/${sheet}.png)"></span>`;
  return `<div class="crtop">${ic('icons2', 3)}<b>${won(c.money)}</b>${ic('icons2', 9)}<b>인기 ${c.fame || 0}</b>${ic('icons2', face)}<b>${COND[p.cond ?? 0]}</b></div>`;
}

/* ---------- 화면 보며 하기: 한 화면 용품점 · 인벤토리 가방 ----------
   소리와 글로 하기는 위의 쪽 나눈 화면을 그대로 쓰고, 화면 보며 하기는 물건을 모두 한 화면에 놓음.
   물건을 누르면 고르기만 하고(아래 설명 칸), 사기·장착·쓰기·수리·강화 단추를 눌러야 정해짐 */
let SHOP_SEL = null, BAG_SEL = null;
const goodsOf = id => GOODS.find(g => g.id === id);
// 소모품 쓰기: [성공했나, 글]
function useGood(L, id){
  const c = life(L), p = myP(L);
  if(!(c.goods[id] > 0)) return [false, '가진 것이 없습니다.'];
  let msg = null;
  if(id === 'drink'){ if(p.cond >= 2) return [false, '이미 컨디션이 아주 좋습니다.']; p.cond++; msg = `에너지 음료를 마셨습니다. 컨디션 ${COND[p.cond]}.`; }
  else if(id === 'tape'){ if(!(c.hurt > 0)) return [false, '지금은 다친 곳이 없습니다.']; c.hurt = Math.max(0, c.hurt - 2); if(!c.hurt) heal(p, c); msg = c.hurt ? `치료했습니다. ${c.hurt}일 뒤 돌아옵니다.` : '치료했습니다. 다 나았습니다!'; }
  else if(id === 'tonic'){ if(c.tonic) return [false, '이미 보약을 먹었습니다. 다음 훈련에 효과가 납니다.']; c.tonic = true; msg = '보약을 먹었습니다. 다음 훈련의 성장 효과가 두 배가 됩니다.'; }
  c.goods[id]--; const dg = typeof dailyHook === 'function' ? dailyHook(L, 'goods', id) : []; saveLeague(); return [true, [msg, ...dg].join(' ')];
}
function shopAll(msg){
  const L = CR(), c = life(L), p = myP(L);
  const ids = [...gearList(p).map(it => it.id), ...GOODS.map(g => g.id)];
  if(!ids.includes(SHOP_SEL)) SHOP_SEL = ids[0];
  const it = itemOf(SHOP_SEL), g = goodsOf(SHOP_SEL), price = (it || g).price, owned = !!it && c.owned.includes(it.id);
  const again = (v, lines) => go(() => shopAll(lines), v);
  const buy = eq => v => {
    if(owned){ again(v, ['이미 가지고 있습니다. 가방에서 장착하세요.']); return; }
    if(c.money < price){ again(v, [`돈이 모자랍니다. ${won(price - c.money)}이 더 있어야 합니다.`]); return; }
    c.money -= price;
    if(g){ c.goods[g.id] = (c.goods[g.id] || 0) + 1; saveLeague(); again(v, [`${josa(g.name, '을', '를')} 샀습니다. 가방에 ${c.goods[g.id]}개.`]); return; }
    c.owned.push(it.id); const say = eq ? equip(L, it) : []; saveLeague();
    again(v, [`${josa(it.name, '을', '를')} 샀습니다.${eq ? '' : ' 가방에 넣었습니다.'}`, ...say]);
  };
  return { kind:'cr-shop2', ids, q:`스포츠 용품점입니다. 가진 돈 ${won(c.money)}. 물건을 고르고 사기를 누르세요.`, say: msg, set: (k, v) => { if(k === 'it') SHOP_SEL = v; }, back: v => go(visitScreen, v), opts:[
    { n:1, key:'buy', t: owned ? '가지고 있음' : g ? '1개 사기' : '사기만', act: buy(false) },
    { n:2, key:'buyeq', hide: !it || owned, t:'사고 바로 장착', act: buy(true) },
    { n:9, key:'bag', t:'내 가방', act: v => go(bagAll, v) },
  ] };
}
function bagAll(msg){
  const L = CR(), c = life(L), p = myP(L);
  const ids = [...c.owned.filter(itemOf), ...GOODS.filter(g => c.goods[g.id] > 0).map(g => g.id)];
  if(!ids.includes(BAG_SEL)) BAG_SEL = ids[0] || null;
  const it = BAG_SEL && itemOf(BAG_SEL), g = BAG_SEL && goodsOf(BAG_SEL), on = !!it && c.equip[it.slot] === it.id;
  const st = it ? gearState(c, it.id) : null, rc = it ? repairCost(it) : 0, ec = it ? enhanceCost(it, st) : 0;
  const again = (v, lines) => go(() => bagAll(lines), v);
  return { kind:'cr-bag2', ids, q:`내 가방입니다. 장비: ${equipText(L)}. 물건을 고르고 아래 단추를 누르세요.`, say: msg, set: (k, v) => { if(k === 'it') BAG_SEL = v; }, back: v => go(careerHome, v), opts:[
    { n:1, key:'equip', hide: !it, t: on ? '벗기' : '장착하기', act: v => { const say = on ? unequip(L, it.slot) : equip(L, it); saveLeague(); again(v, say); } },
    { n:2, key:'repair', hide: !it, t:'수리', s: won(rc), act: v => { if(st.dur >= 100){ again(v, ['이미 새것 같습니다.']); return; } if(c.money < rc){ again(v, ['돈이 모자랍니다.']); return; } c.money -= rc; st.dur = 100; refreshGear(L); saveLeague(); again(v, [`${josa(it.name, '을', '를')} 수리했습니다.`]); } },
    { n:3, key:'enh', hide: !it || (st && st.lv >= 3), t:`강화 +${st ? (st.lv || 0) + 1 : 1}`, s: won(ec), act: v => { if(c.money < ec){ again(v, ['돈이 모자랍니다.']); return; } c.money -= ec; st.lv = (st.lv || 0) + 1; refreshGear(L); saveLeague(); again(v, [`${josa(it.name, '을', '를')} +${st.lv}로 강화했습니다.`]); } },
    { n:4, key:'use', hide: !g, t:'쓰기', act: v => { const [, m] = useGood(L, g.id); again(v, [m]); } },
    { n:9, key:'shop', t:'용품점', act: v => go(shopAll, v) },
  ] };
}

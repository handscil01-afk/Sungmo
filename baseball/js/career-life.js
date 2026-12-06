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
];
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
  const list = ITEMS.filter(it => fits(it, p));
  const pageItems = list.slice(0, 6);
  return { kind:'cr-shop', q:`스포츠 용품점입니다. 가진 돈 ${won(c.money)}. 무엇을 살까요?`, say: msg, scene:{ kind:'shop', title:'스포츠 용품점', color: teamInfo(L.my).color }, back: v => go(visitScreen, v), opts:[
    ...pageItems.map((it, i) => ({ n: i + 1, item: it.id, price: it.price, owned: c.owned.includes(it.id), icon:['icons', ITEMS.indexOf(it)], t:`${it.name} ${won(it.price)}${c.owned.includes(it.id) ? ' (가지고 있음)' : ''}`, s:`${GRADE_NAME[gearGrade(it)]} ${SLOT_NAME[it.slot]} · ${fxText(it, p)}${(GEAR_COST[it.id] ? ', ' + Object.entries(GEAR_COST[it.id]).map(([k, v]) => `${ABIL_NAME[k]} ${v}`).join(', ') : '')}`, act: v => buyItem(it, v) })),
    { n:7, key:'more', t:'장비 더 보기', hide: list.length <= 6, s:`${list.slice(6).map(x => x.name).join(', ')}`, act: v => go(() => shopMore(), v) },
    { n:8, key:'goods', t:'소모품 (음료·테이핑·보약)', act: v => go(goodsShop, v) },
    { n:9, key:'bag', t:'내 가방 (장착·사용)', act: v => go(bagScreen, v) },
  ] };
}
function shopMore(){
  const L = CR(), c = life(L), p = myP(L), list = ITEMS.filter(it => fits(it, p)).slice(6);
  return { kind:'cr-shop', q:`장비 더 보기. 가진 돈 ${won(c.money)}.`, back: v => go(shopScreen, v), opts: list.slice(0, 8).map((it, i) => ({ n: i + 1, item: it.id, price: it.price, owned: c.owned.includes(it.id), icon:['icons', ITEMS.indexOf(it)], t:`${it.name} ${won(it.price)}${c.owned.includes(it.id) ? ' (가지고 있음)' : ''}`, s:`${GRADE_NAME[gearGrade(it)]} ${SLOT_NAME[it.slot]} · ${fxText(it, p)}${(GEAR_COST[it.id] ? ', ' + Object.entries(GEAR_COST[it.id]).map(([k, v]) => `${ABIL_NAME[k]} ${v}`).join(', ') : '')}`, act: v => buyItem(it, v) })) };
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
    opts.push({ n: i + 1, item: it.id, on, icon:['icons', ITEMS.indexOf(it)], t:`${on ? '장착 중: ' : ''}${it.name}`, s:`${SLOT_NAME[it.slot]} · ${fxText(it, p)}. 고르면 ${on ? '벗습니다' : '장착합니다'}.`,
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
    { n:11, key:'people', t:'사람 만나기', s:'아는 사람을 만나 이야기 나누고 선물하고 데이트합니다. 하루 한 번.', act: v => typeof peopleScreen === 'function' ? go(peopleScreen, v) : stay('') },
    { n:10, key:'mini', t:'미니게임 연습장', s:'타격 연습장, 번트 챌린지, 도루 챌린지. 재미로 하는 연습이라 하루 일정과 상관없습니다.', act: v => mgOpen('career', v) },
  ] };
}
// 마을 지도(화면 보며 하기)의 장소 → 할 수 있는 일. 야구장·훈련장은 첫 화면의 경기·훈련으로 감
const TOWN = [
  { id:'office', name:'구단 사무실', desc:'기부 · 개인 코치', keys:['donate', 'pcoach'], at:[6, 16, 22, 16] },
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
  return { q:`집을 정합니다. 지금 ${HOMES[cur][0]}. 가진 돈 ${won(c.money)}. 좋은 집일수록 날마다 피로가 더 풀립니다.`, back: v => go(visitScreen, v), opts: HOMES.map(([name, cost], i) => ({ n: i + 1, t: `${name}${i === cur ? ' (지금)' : ''}${cost ? ` ${won(cost)}` : ''}`, s: `날마다 피로 ${4 + i * 2} 회복.${i < cur ? ' 지금보다 낮은 집으로 옮기면 돈은 돌려받지 못합니다.' : ''}`, act: () => {
    if(i === cur){ stay('이미 살고 있는 집입니다.'); return; }
    if(i > cur && c.money < cost){ stay('돈이 모자랍니다.'); return; }
    if(i > cur) c.money -= cost; c.home = i; saveLeague(); stay(`${name}(으)로 옮겼습니다. 가진 돈 ${won(c.money)}.`); } })) };
}
function fanMeet(via){
  const L = CR(), c = life(L), p = myP(L);
  c.visited = dayKey(L);
  const up = 1 + Math.floor(rnd(L) * 3), cash = 20 + (c.fame || 0) * 2;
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
// 이벤트마다 말을 거는 사람 (화면 보며 하기의 대화 창 그림: cr-people2)
const EV_WHO = { dinner:'mate', secret:'mate', senior:'mate', fan:'fan', sponsor:'agent', press:'press', cold:'me', rival:'rival', coach:'legend', birthday:'mate', family:'mom' };
function rollEvent(L){
  const c = life(L);
  if(c.event || c.retired || rnd(L) > 0.22) return;
  const list = EVENTS.filter(e => e.ok(L, c));
  c.event = pickOne(L, list).id;
}
// 화면 보며 하기: 고른 뒤의 결과를 같은 대화 창에서 주고받는 말로 보여 주고 "계속"으로 넘어감 (화면 낭독기 방식은 결과를 바로 읽고 다음 화면)
const vnMode = () => typeof document !== 'undefined' && document.documentElement.classList.contains('skin') && !(typeof SET === 'object' && SET.view === 'sr');
function talkAfter(base, pick, say, next){
  const lines = (say || []).filter(Boolean);
  return { kind:'cr-talk', saga: base.saga, after:true, title: base.title, who: base.who, whoName: base.whoName, ini: base.ini, iniCol: base.iniCol, heroine: base.heroine, full: base.full, cg: base.cg, scene: base.scene, bg: base.bg,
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
  const S0 = { kind:'cr-talk', who: EV_WHO[e.id] || 'me', text: e.q(L, p), q:`이벤트! ${e.q(L, p)} 어떻게 할까요?`, scene:{ kind:'ev-' + e.id, title:'이벤트!', color: teamInfo(L.my).color }, opts: e.opts.map(([t, fn], i) => ({ n: i + 1, t, act: v => { delete c.event; const say = fn(L, c, p); saveLeague(); afterGo(S0, t, say, v, (v2, l) => go(careerHome, v2, l)); } })) };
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
  const ids = [...ITEMS.filter(it => fits(it, p)).map(it => it.id), ...GOODS.map(g => g.id)];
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

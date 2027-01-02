'use strict';
/* ===================== 모임 대회 =====================
   한 기기로 2~8명이 같은 승부를 돌아가며 해서 점수를 겨룸(개인전 · 청백전). 오늘의 승부(today.js) 화면 3번.
   - 사람마다 화면 방식(화면 보며 · 화면 낭독기 · 목소리 안내)과 상대 수준을 따로 정함: 차례가 바뀌면 기기의 화면 방식이 저절로 그 사람 것으로 바뀜.
   - 승부마다 상황은 모두 같고 주사위는 사람마다 다름(앞사람을 그대로 따라 해도 결과가 달라지게). 오늘의 승부에 나온 상황은 쓰지 않음.
   - 대회가 끝나거나 처음 화면으로 나가면 기기의 원래 화면 방식으로 돌아감(ptRestore). 앱이 꺼졌다 켜져도 이 파일을 읽을 때 되돌림.
   - 저장: bb_party(하는 중인 대회) { v, seed, ps:[{ n 이름, m 방식, d 수준, s:[점수] }], kind, team, defs:[[요일, 종류, 상황]], i 지금까지 끝난 차례 수 } · bb_party_set(마지막 명단) · bb_party_v0(기기의 원래 화면 방식) */
const PT_MAX = 8, PT_MIN = 2;
const PT_KIND = [
  { k:'pa', t:'한 타석 세 번', s:'한 사람이 한 타석씩 세 번 돕니다. 여럿이 빨리 하기 좋습니다.', r:[1, 1, 1] },
  { k:'two', t:'공격과 수비', s:'공격 한 이닝과 수비 한 이닝을 합니다.', r:[0, 2] },
  { k:'all', t:'셋 모두', s:'공격, 한 타석, 수비를 차례로 합니다. 두세 명이 하기 좋습니다.', r:[0, 1, 2] },
];
const PT_MODE = { gfx:{ t:'화면 보며 하기', sh:'화면', ico:['icons-play', 3], s:'그림과 단추로 합니다.' }, sr:{ t:'화면 낭독기로 하기', sh:'낭독기', ico:['icons-ext', 1], s:'보이스오버, 톡백, 점자 단말기로 합니다.' }, rec:{ t:'목소리 안내로 하기', sh:'목소리', ico:['icons-ext', 0], s:'화면 낭독기를 켜지 않아도 질문과 선택지를 목소리로 읽어 줍니다.' } };
const PT_LV = ['쉬움', '보통', '어려움'];
const PT_TEAM = ['청팀', '백팀'];

/* ---------- 명단 ---------- */
const ptName = n => tdCleanName(n).slice(0, 7);
function ptSet(){
  const v = ls.get('bb_party_set', null);
  if(v && Array.isArray(v.ps) && v.ps.length >= PT_MIN) return { kind: clamp(v.kind || 0, 0, 2), team: !!v.team, ps: v.ps.slice(0, PT_MAX).map(p => ({ n: ptName(p.n) || '선수', m: PT_MODE[p.m] ? p.m : 'gfx', d: clamp(p.d == null ? 1 : p.d, 0, 2) })) };
  const m = VIEW.gfx ? 'gfx' : SET.voice === 'rec' ? 'rec' : 'sr';
  return { kind:0, team:false, ps:[{ n: ptName(SET.name) || '1번 선수', m, d:1 }, { n:'2번 선수', m, d:1 }] };
}
const ptSetSave = S => ls.set('bb_party_set', S);
function ptLoad(){ const P = ls.get('bb_party', null); return P && Array.isArray(P.ps) && Array.isArray(P.defs) && P.i < P.ps.length * P.defs.length ? P : null; }
function ptFreeName(S){ for(let i = S.ps.length + 1; i < 30; i++){ const n = `${i}번 선수`; if(!S.ps.some(p => p.n === n)) return n; } return '새 선수'; }

/* ---------- 대회 계산 ---------- */
// 상황 고르기: 종류마다 겹치지 않게, 오늘의 승부 상황은 빼고
function ptDefs(kind, seed, today){
  const used = new Set([0, 1, 2].map(k => tdDayDef(today, k).id)), out = [];
  PT_KIND[kind].r.forEach((ty, r) => { for(let j = 0; ; j++){ const h = tdHash(`${seed}/${r}/${j}`), dow = h % 7, v = (h >>> 6) % 3, id = `td-${dow}-${ty}-${v}`; if(used.has(id)) continue; used.add(id); out.push([dow, ty, v]); return; } });
  return out;
}
function ptNew(S){ const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0; return { v:1, seed, kind:S.kind, team:S.team, ps:S.ps.map(p => ({ ...p, s:[] })), defs: ptDefs(S.kind, seed, tdToday()), i:0 }; }
// 차례: 승부마다 첫 사람이 한 칸씩 밀림 (늘 같은 사람이 먼저 하지 않게)
const ptTurn = (P, i = P.i) => { const n = P.ps.length, r = Math.floor(i / n); return { r, p: (i % n + r) % n, last: i % n === n - 1, end: i >= n * P.defs.length }; };
const ptDef = (P, r) => tdDef(P.defs[r][0], P.defs[r][1], P.defs[r][2], P.seed);
const ptTot = p => p.s.reduce((a, x) => a + (x || 0), 0);
function ptRank(P){
  const L = P.ps.map((p, i) => ({ i, n:p.n, v:ptTot(p), s:p.s, t:i % 2 })).sort((a, b) => b.v - a.v || a.i - b.i);
  L.forEach((x, i) => { x.r = i && L[i - 1].v === x.v ? L[i - 1].r : i + 1; }); return L;
}
// 청백전: 사람 수가 달라도 견줄 수 있게 한 사람 평균 (소수 첫째 자리)
const ptTeams = P => [0, 1].map(t => { const L = P.ps.filter((_, i) => i % 2 === t); return { t, n: PT_TEAM[t], v: Math.round(L.reduce((a, p) => a + ptTot(p), 0) / L.length * 10) / 10, c: L.length }; });
const ptTeamText = P => { const [a, b] = ptTeams(P); return `한 사람 평균 ${a.n} ${a.v}점, ${b.n} ${b.v}점. ${a.v === b.v ? '두 팀이 같습니다.' : `${(a.v > b.v ? a : b).n}이 앞섭니다.`}`; };
const ptRankText = L => L.map(x => `${x.r}위 ${x.n} ${x.v}점`).join(', ');
// 한 차례가 끝남 (today.js tdJudge가 부름). 돌려주는 값: 알릴 글
function ptRecord(g, v){
  const P = ptLoad(), D = g.scene.td; if(!P || P.seed !== D.pid || P.i !== D.i) return [];
  const t = ptTurn(P), q = P.ps[t.p]; q.s[t.r] = v; P.i++;
  ls.set('bb_party', P); ls.set('bb_party_last', P);
  return [`${q.n} 님, 지금까지 ${ptTot(q)}점입니다.`];
}

/* ---------- 화면 방식 바꾸기 ---------- */
function ptApply(m){
  let b = ls.get('bb_party_v0', null);
  if(!b){ b = { view:SET.view, voice:SET.voice, crowd:SET.crowd, cast:SET.cast }; ls.set('bb_party_v0', b); }
  const want = m === 'gfx' ? 'gfx' : 'a11y', same = (b.view === 'gfx') === (m === 'gfx');
  if(same) Object.assign(SET, b); else setView(want);   // 기기 주인의 방식과 같으면 주인이 정해 둔 읽어 주기·관중 소리까지 그대로
  if(m !== 'gfx' && !(same && m === 'sr' && b.voice !== 'rec')) SET.voice = m;
  saveSet(); applySet(); if(typeof crowdSync === 'function') crowdSync();
  if(m === 'gfx' && typeof gfxLoad === 'function') gfxLoad();
}
function ptRestore(){
  const b = ls.get('bb_party_v0', null); if(!b) return false;
  Object.assign(SET, { view:b.view, voice:b.voice, crowd:b.crowd, cast:b.cast }); ls.del('bb_party_v0'); saveSet(); applySet();
  if(typeof crowdSync === 'function') crowdSync(); return true;
}
if(typeof document !== 'undefined') ptRestore();   // 대회 도중에 앱이 꺼졌으면 원래 화면 방식으로 시작

/* ---------- 화면 ---------- */
function ptEntry(){ return ptLoad() ? ptTurnScreen() : ptSetupScreen(); }
function ptSub(P){ const t = ptTurn(P); return `${P.ps.length}명, ${TD_ORD[t.r]} 승부, ${P.ps[t.p].n} 차례`; }
const ptPlText = p => `${PT_MODE[p.m].t}, 상대 ${PT_LV[p.d]}`;
function ptSetupScreen(){
  const S = ptSet(), K = PT_KIND[S.kind], back = v => go(tdHomeScreen, v);
  return { kind:'pt-setup', skTitle:'모임 대회', q:`모임 대회입니다. ${S.ps.length}명, ${K.t}, ${S.team ? '청백전' : '개인전'}. 사람을 고르면 이름과 화면 방식을 바꿉니다.`, back, set:S, opts:[
    { n:1, key:'go', t:'대회 시작', s:'한 기기를 돌려 가며 합니다. 차례가 되면 그 사람의 화면 방식으로 저절로 바뀝니다.', act: v => { ptSetSave(S); ls.set('bb_party', ptNew(S)); ptPass(v); } },
    { n:2, key:'add', t:'사람 더하기', hide: S.ps.length >= PT_MAX, s:`지금 ${S.ps.length}명, ${PT_MAX}명까지`, act: v => { S.ps.push({ n: ptFreeName(S), m: S.ps[S.ps.length - 1].m, d:1 }); ptSetSave(S); go(() => ptPlayerScreen(S.ps.length - 1), v); } },
    { n:3, key:'kind', t:`승부: ${K.t}`, s:K.s, act: () => { S.kind = (S.kind + 1) % PT_KIND.length; ptSetSave(S); stay(`승부 ${PT_KIND[S.kind].t}. ${PT_KIND[S.kind].s}`); } },
    { n:4, key:'team', t:`방식: ${S.team ? '청백전' : '개인전'}`, s: S.team ? '명단의 홀수 번째가 청팀, 짝수 번째가 백팀입니다. 한 사람 평균으로 겨룹니다.' : '한 사람씩 점수로 순위를 정합니다.', act: () => { S.team = !S.team; ptSetSave(S); stay(S.team ? '청백전. 홀수 번째가 청팀, 짝수 번째가 백팀입니다.' : '개인전'); } },
    ...S.ps.map((p, i) => ({ n: 11 + i, key:'p' + i, t:`${i + 1}. ${p.n}`, s:`${S.team ? PT_TEAM[i % 2] + ', ' : ''}${ptPlText(p)}`, act: v => go(() => ptPlayerScreen(i), v) })),
    { n:9, key:'back', t:'돌아가기', act: back },
  ] };
}
function ptPlayerScreen(i){
  const S = ptSet(), p = S.ps[i]; if(!p) return ptSetupScreen();
  const back = v => go(ptSetupScreen, v), ms = Object.keys(PT_MODE);
  return { skTitle:`${i + 1}번째 사람`, q:`${p.n} 님의 설정입니다.`, back, opts:[
    { n:1, t:`이름: ${p.n}`, act: v => go(() => ptNameScreen(i), v) },
    { n:2, t:`화면 방식: ${PT_MODE[p.m].t}`, s:PT_MODE[p.m].s, act: () => { p.m = ms[(ms.indexOf(p.m) + 1) % ms.length]; ptSetSave(S); stay(`${PT_MODE[p.m].t}. ${PT_MODE[p.m].s}`); } },
    { n:3, t:`상대 수준: ${PT_LV[p.d]}`, s:'쉬움은 상대가 약해지고 더 잘 맞습니다.', act: () => { p.d = (p.d + 1) % 3; ptSetSave(S); stay(`상대 수준 ${PT_LV[p.d]}`); } },
    { n:4, t:'명단에서 빼기', hide: S.ps.length <= PT_MIN, act: v => { S.ps.splice(i, 1); ptSetSave(S); go(ptSetupScreen, v, [`${p.n} 님을 뺐습니다.`]); } },
    { n:9, t:'다 됐어요', act: back },
  ] };
}
function ptNameScreen(i){
  const S = ptSet(), p = S.ps[i], back = v => go(() => ptPlayerScreen(i), v);
  return { q:`이름을 적어 주세요. 일곱 글자까지입니다. 지금은 ${p.n}입니다.`, skTitle:'이름', focusCmd:true, back,
    onText: (t, v) => { t = ptName(t); if(!t) return; if(S.ps.some((x, j) => j !== i && x.n === t)) return stay('같은 이름이 있습니다. 다른 이름을 적어 주세요.'); p.n = t; ptSetSave(S); back(v || 'key'); },
    opts:[{ n:1, t:'지금 이름 그대로 쓰기', act: back }] };
}
// 다음 사람에게: 그 사람의 화면 방식으로 바꾸고 차례 화면을 엶
function ptPass(via){ const P = ptLoad(); if(!P) return go(ptFinalScreen, via); ptApply(P.ps[ptTurn(P).p].m); go(ptTurnScreen, via); }
// 하다가 나간 경기: 저장된 경기가 이 대회의 지금 차례이면 이어 함
function ptSaved(P){ const s = loadSaved(), D = s && s.G.scene && s.G.scene.td; return D && D.m === 'party' && D.pid === P.seed && D.i === P.i; }
function ptTurnScreen(){
  const P = ptLoad(); if(!P) return ptFinalScreen();
  const t = ptTurn(P), p = P.ps[t.p], def = ptDef(P, t.r), T = TD_TYPES[def.ty], sit = scSit(def), cont = ptSaved(P), L = ptRank(P), some = P.ps.some(x => x.s.length);
  return { kind:'pt-turn', skTitle:'모임 대회', q:`${p.n} 님 차례입니다. 기기를 받았으면 시작하세요.`, P, t, p, def, sit, rank: some ? L : null,
    note:[`${TD_ORD[t.r]} 승부, ${T.full}, ${def.n}. ${def.st}`, `시작 상황: ${sit.txt}`, `${T.rule}`, ...(some ? [`지금 순위: ${ptRankText(L)}.`] : [])],
    back: v => go(homeScreen, v), opts:[
      { n:1, key:'go', t: cont ? '이어서 하기' : '시작하기', s: ptPlText(p), act: v => { ptApply(p.m); if(cont) return resumeGame(v);
        const td = { m:'party', d:tdToday(), k:t.r, pid:P.seed, i:P.i, name:p.n, title:`모임 대회, ${p.n} 님, ${T.full}`, short:`${p.n} 님의 ${TD_ORD[t.r]} 승부` };
        tdBegin(tdBuild(def, p.d, tdHash(`${P.seed}/${t.r}/${t.p}`) || 1, td), p.d, v); } },
      { n:2, key:'skip', t:'이 차례 건너뛰기', s:'이번 승부는 0점이 됩니다.', act: () => openDlg('차례 건너뛰기', [`${p.n} 님의 이번 승부를 0점으로 하고 다음 사람으로 넘어갈까요?`], [{ label:'건너뛰기', act: () => { const Q = ptLoad(); if(!Q || Q.i !== P.i) return; Q.ps[t.p].s[t.r] = 0; Q.i++; ls.set('bb_party', Q); ls.set('bb_party_last', Q); if(cont) ls.del('bb_game'); t.last ? go(ptFinalScreen, 'click') : ptPass('click'); } }, { label:'그만두기' }]) },
      { n:3, key:'quit', t:'대회 끝내기', s:'지금까지의 점수로 끝냅니다.', act: () => openDlg('대회 끝내기', ['대회를 여기서 끝낼까요? 남은 승부는 하지 않습니다.'], [{ label:'끝내기', act: () => { if(cont) ls.del('bb_game'); ls.del('bb_party'); go(some ? ptFinalScreen : tdHomeScreen, 'click'); } }, { label:'계속하기' }]) },
      { n:9, key:'home', t:'처음 화면으로', s:'대회는 저장되어 이어 할 수 있습니다.', act: v => go(homeScreen, v) },
    ] };
}
// 한 차례 끝 (today.js tdEnd가 부름)
function ptEnd(){
  const D = G.scene.td, r = D.res || { v:0, parts:[] }, P = ls.get('bb_party_last', null), live = ptLoad(), ok = P && P.seed === D.pid, n = ok ? P.ps.length : 0, roundEnd = ok && P.i % n === 0, fin = !live;
  const nx = live && !roundEnd ? live.ps[ptTurn(live).p] : null, L = ok ? ptRank(P) : [], me = L.find(x => x.n === D.name);
  return { kind:'td-end', board:true, q:`${D.name} 님, ${r.v}점. ${tdPartsText(r.parts)}. ${nx ? `다음은 ${nx.n} 님입니다.` : fin ? '모두 마쳤습니다.' : '한 바퀴를 돌았습니다.'}`, td:D, res:r, head:`${D.name} 님, ${TD_ORD[D.k]} 승부`, line: me ? `지금 <b>${me.v}점</b>, ${me.r}위` : '', opts:[
    { n:1, key: nx ? 'pass' : 'board', t: nx ? `${nx.n} 님에게` : fin ? '최종 순위 보기' : '순위 보기', act: v => { G = null; nx ? ptPass(v) : go(ptFinalScreen, v); } },
    { n:3, t:'명장면 다시 보기', hide: typeof hlHas !== 'function' || !hlHas(), s:'홈런 같은 큰 장면을 다시 봅니다.', act: v => hlStart(v) },
    { n:4, t:'경기 기록 전체', act: v => go(() => logScreen(), v) },
  ] };
}
// 순위: 한 바퀴를 돌 때마다, 그리고 마지막에
function ptFinalScreen(){
  const live = ptLoad(), P = live || ls.get('bb_party_last', null), back = v => go(tdHomeScreen, v);
  if(!P) return ptSetupScreen();
  if(!live) ptRestore();   // 마지막 순위는 기기 주인의 화면 방식으로
  const L = ptRank(P), T = P.team ? ptTeams(P) : null, top = L.filter(x => x.r === 1), t = live ? ptTurn(live) : null;
  const q = live ? `${TD_ORD[t.r - 1] || ''} 승부까지의 순위입니다.` : P.team && T[0].v !== T[1].v ? `${(T[0].v > T[1].v ? T[0] : T[1]).n}의 승리입니다!` : `${top.map(x => x.n).join(', ')} 님의 우승입니다!`;
  return { kind:'pt-board', skTitle: live ? '지금 순위' : '최종 순위', q, say:[...(P.team ? [ptTeamText(P)] : []), ...L.map(x => `${x.r}위 ${x.n}${P.team ? `(${PT_TEAM[x.t]})` : ''}, ${x.v}점. 승부마다 ${x.s.map(y => y == null ? '안 함' : y).join(', ')}.`)], back: live ? v => go(homeScreen, v) : back, P, L, T, live:!!live, opts: live ? [
    { n:1, key:'go', t:`${TD_ORD[t.r]} 승부 시작`, s:`첫 차례는 ${live.ps[t.p].n} 님입니다.`, act: v => ptPass(v) },
    { n:9, key:'home', t:'처음 화면으로', s:'대회는 저장되어 이어 할 수 있습니다.', act: v => go(homeScreen, v) },
  ] : [
    { n:1, key:'again', t:'같은 사람들로 한 번 더', act: v => { ls.set('bb_party', ptNew(ptSet())); ptPass(v); } },
    { n:2, key:'share', t:'결과 보내기', s:'카카오톡이나 문자로 순위를 보냅니다.', act: v => tdShareOut(ptShareText(P), '', v, '손잡다 야구 모임 대회') },
    { n:3, key:'edit', t:'명단 고치기', act: v => go(ptSetupScreen, v) },
    { n:9, key:'back', t:'돌아가기', act: back },
  ] };
}
const ptShareText = P => `손잡다 야구, 모임 대회 결과\n${PT_KIND[P.kind].t}, ${P.ps.length}명\n${P.team ? `${ptTeamText(P)}\n` : ''}${ptRank(P).map(x => `${x.r}위 ${x.n} ${x.v}점`).join('\n')}`;

/* ---------- 화면 보며 하기 ---------- */
function ptSetupSkin(S){
  const o = k => (S.opts || []).find(x => x.key === k && !x.hide), s = S.set;
  const pl = s.ps.map((p, i) => `<button type="button" class="pty-p${s.team ? ' t' + i % 2 : ''}${p.n.length > 5 ? ' lg' : p.n.length > 4 ? ' md' : ''}" data-sk="opt" data-n="${o('p' + i).n}" aria-label="${esc(`${o('p' + i).t}, ${o('p' + i).s}`)}">${tdPic(PT_MODE[p.m].ico, 'pty-i')}<span><b>${esc(p.n)}</b><small><span class="pty-m">${esc(PT_MODE[p.m].sh)} · </span>${esc(PT_LV[p.d])}</small></span></button>`).join('');
  const add = o('add') ? `<button type="button" class="pty-p add" data-sk="opt" data-n="${o('add').n}">${tdPic(['icons-op', 13], 'pty-i')}<span><b>사람 더하기</b></span></button>` : '';
  const pick = (k, ico, lab, val) => `<button type="button" class="pty-o" data-sk="opt" data-n="${o(k).n}">${tdPic(ico, 'pty-i')}<span><small>${esc(lab)}</small><b>${esc(val)}</b></span></button>`;
  return `<div class="tdy pty"><p class="pty-in">사람을 누르면 이름과 화면 방식을 바꿉니다</p><div class="pty-ps">${pl}${add}</div>
    <div class="pty-os">${pick('kind', ['icons-play', 6], '승부', PT_KIND[s.kind].t)}${pick('team', s.team ? ['icons-op', 12] : ['icons-op', 13], '방식', s.team ? '청백전' : '개인전')}</div>
    <button type="button" class="crplay tdy-go" data-sk="opt" data-n="1"><span class="pp">▶</span><span><b>대회 시작</b></span></button></div>`;
}
function ptTurnSkin(S){
  const o = k => (S.opts || []).find(x => x.key === k && !x.hide), T = TD_TYPES[S.def.ty], m = PT_MODE[S.p.m];
  const mini = S.rank ? `<ol class="tdy-rk">${S.rank.slice(0, 3).map(x => `<li class="${x.n === S.p.n ? 'me' : ''}"><i>${x.r}</i><b>${esc(x.n)}</b><em>${x.v}점</em></li>`).join('')}</ol>` : '';
  return `<div class="tdy tdy-in"><div class="pty-who${S.P.team ? ' t' + S.t.p % 2 : ''}">${tdPic(m.ico, 'tdy-hp')}<span><small>${esc(`${TD_ORD[S.t.r]} 승부 · ${S.P.i % S.P.ps.length + 1}/${S.P.ps.length}${S.P.team ? ' · ' + PT_TEAM[S.t.p % 2] : ''}`)}</small><b>${esc(S.p.n)} 님 차례</b></span></div>
    <p class="tdy-sy"><b>${esc(T.full)}, ${esc(S.def.n)}</b> ${esc(S.def.st)}</p>${tdSitHTML(S.sit)}${tdRuleHTML(S.def.ty)}
    <button type="button" class="crplay tdy-go" data-sk="opt" data-n="1"><span class="pp">▶</span><span><b>${esc(o('go').t)}</b></span></button>${mini}
    <div class="hb c3 act">${tdBtn(o('skip'), ['icons-op', 9], '건너뛰기')}${tdBtn(o('quit'), ['icons-op', 8], '끝내기')}${tdBtn(o('home'), ['icons-ui', 0], '처음 화면')}</div></div>`;
}
function ptBoardSkin(S){
  const o = k => (S.opts || []).find(x => x.key === k && !x.hide), P = S.P, T = S.T, top = T && T[0].v !== T[1].v ? (T[0].v > T[1].v ? 0 : 1) : -1, wn = S.L.filter(x => x.r === 1);
  const tm = T ? `<div class="pty-tm">${T.map(x => `<span class="t${x.t}${x.t === top ? ' w' : ''}"><small>${x.n} ${x.c}명</small><b>${x.v}</b><small>한 사람 평균</small></span>`).join('')}</div>` : '';
  const rows = S.L.map(x => `<li class="${x.r === 1 ? 'top' : ''}${P.team ? ' t' + x.t : ''}"><i>${x.r}</i><b>${esc(x.n)}</b><span>${P.defs.map((_, j) => `<small>${x.s[j] == null ? '·' : x.s[j]}</small>`).join('')}</span><em>${x.v}</em></li>`).join('');
  const act = S.live ? `<button type="button" class="crplay tdy-go" data-sk="opt" data-n="1"><span class="pp">▶</span><span><b>${esc(o('go').t)}</b><small>${esc(o('go').s)}</small></span></button>`
    : `<div class="hb c3 act">${tdBtn(o('again'), ['icons-op', 14], '한 번 더', 'pri')}${tdBtn(o('share'), ['icons-life', 12], '결과 보내기')}${tdBtn(o('edit'), ['icons-op', 11], '명단 고치기')}</div>`;
  return `<div class="tdy pty"><div class="pty-hd">${tdPic(S.live ? ['icons-ui', 2] : ['awards', 0], 'tdy-hp')}<b>${esc(S.live ? '지금 순위' : top >= 0 ? `${T[top].n} 승리!` : wn.length > 1 ? `공동 우승 ${wn.length}명!` : `${wn[0].n} 우승!`)}</b></div>${tm}<ol class="pty-rk n${S.L.length}">${rows}</ol>${act}</div>`;
}
if(typeof CAREER_SK !== 'undefined') Object.assign(CAREER_SK, { 'pt-setup':ptSetupSkin, 'pt-turn':ptTurnSkin, 'pt-board':ptBoardSkin });

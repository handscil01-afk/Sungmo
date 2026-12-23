'use strict';
/* ===================== 선수 육성 모드 =====================
   내 선수 한 명을 만들어 리그의 한 팀에 신인으로 들어감. 리그(league.js)를 그대로 쓰고, 저장은 'bb_career'.
   - 2군: 날마다 훈련하고 퓨처스리그(2군) 경기를 함. 실력이 1군 주전보다 좋아지면 1군으로 올라감
   - 1군: 경기에서 내 선수의 타석(또는 내 선수가 던지는 동안)만 직접 하고, 나머지는 빠르게 진행 (G.focus)
   - 훈련·경기 결과로 성장 점수가 쌓이고 10점마다 능력치가 1씩 오름. 나이가 많을수록 천천히 오름
   - 슬럼프·부상·인터뷰 같은 일이 가끔 생기고, 첫 안타·첫 승 같은 업적을 남김. 은퇴하면 명예의 전당 심사 */
const BAT_TYPES = [
  { key:'contact', name:'교타자', s:'정확하게 맞히고 공을 잘 봅니다.', mod:{ con:8, eye:6, pow:-6 } },
  { key:'power',   name:'거포', s:'멀리 칩니다. 삼진도 많습니다.', mod:{ pow:10, con:-4, spd:-4 } },
  { key:'speed',   name:'호타준족', s:'발이 빠르고 잘 맞힙니다.', mod:{ spd:12, con:4, pow:-6 } },
  { key:'glove',   name:'수비형', s:'수비가 뛰어납니다.', mod:{ def:12, con:-2 } },
];
const PIT_TYPES = [
  { key:'heat',  name:'강속구', s:'빠른 공으로 윽박지릅니다.', mod:{ vel:6, ctl:-6, stf:4 } },
  { key:'ctl',   name:'제구형', s:'원하는 곳에 정확하게 던집니다.', mod:{ ctl:10, vel:-2 } },
  { key:'break', name:'변화구형', s:'날카로운 변화구가 무기입니다.', mod:{ stf:8, ctl:2, vel:-3 } },
];
const BAT_TRAIN = [['con', '타격 훈련', '컨택'], ['pow', '힘 훈련', '파워'], ['eye', '선구안 훈련', '선구안'], ['spd', '주루 훈련', '스피드'], ['def', '수비 훈련', '수비']];
const PIT_TRAIN = [['vel', '구속 훈련', '구속'], ['ctl', '제구 훈련', '제구'], ['stf', '변화구 훈련', '구위'], ['sta', '체력 훈련', '체력']];
const CR = () => { LSRC = 'career'; return LG(); };
const C = L => L.career;
// 내 선수: 2군이면 career.p, 1군이면 팀 명단 안에 있음
const myP = L => C(L).where === 'minor' || C(L).where === 'abroad' ? C(L).p : (findPlayer(L, C(L).id) || {}).p;
const isPit = p => !!p.vel;
const ratingBat = p => (p.con * 1.2 + p.pow + p.eye * 0.8 + p.spd * 0.4 + p.def * 0.6) / 4;
const ratingPit = p => (p.ctl + p.stf + (p.vel - 120) * 1.5) / 3;
const growMul = age => age <= 23 ? 1.3 : age <= 27 ? 1 : age <= 31 ? 0.7 : 0.4;
function crLog(L, text){ (C(L).ach ||= []).push({ season:L.season, day:L.day + 1, text }); }

/* ---------- 새 선수 ---------- */
const NEWC = { name:'', pit:false, pos:'SS', type:null, role:'sp', team:null };
function careerNew(){
  const L = leagueNew({ my: NEWC.team, len: NEW.len || 36, mode: NEW.mode === 'simple' ? 'simple' : 'detail', unit:'pitch', inn: 9, seed:(Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 });
  const S = STYLES[teamInfo(NEWC.team).style];
  let p;
  if(NEWC.pit){
    p = leaguePlayer(makePitcher(L, S, NEWC.role === 'sp', -8), NEWC.role === 'sp' ? '선발' : '불펜');
    const m = PIT_TYPES.find(t => t.key === NEWC.type).mod;
    for(const k in m) p[k] = clamp(p[k] + m[k], k === 'vel' ? 130 : 25, k === 'vel' ? 162 : 90);
  } else {
    const slot = LINEUP_POS.indexOf(NEWC.pos);
    p = leaguePlayer(makeBatter(L, S, slot < 0 ? 4 : slot, -8)); p.pos = NEWC.pos;
    const m = BAT_TYPES.find(t => t.key === NEWC.type).mod;
    for(const k in m) p[k] = clamp(p[k] + m[k], 25, 90);
  }
  p.name = NEWC.name; p.age = 20; p.rookie = true; p.cond = 0;
  if(NEWC.hand) p.hand = NEWC.hand;            // 화면 보며 하기의 선수 꾸미기에서 고른 손·투구 폼
  if(NEWC.pit && NEWC.form != null) p.form = NEWC.form;
  if(!NEWC.pit) p.trait = { glove:['range'], speed:['quick'], power:['arm'], contact:[] }[NEWC.type] || [];   // 유형에 맞는 포지션 특기
  ensureGrowth(L, p);
  L.mv = 2;   // 새 저장 형식 (성장 유형·피로·계약·장비 상태가 처음부터 있음)
  L.career = { v:CAREER_V, face: NEWC.face ?? faceOf(p.name), ...(NEWC.look ? { look: { ...NEWC.look } } : {}), num: NEWC.num ?? numOf(p.name), id:p.id, p, where:'minor', pit:NEWC.pit, type:NEWC.type, pts:{}, fame:0, trained:-1, minor:{}, ach:[], hurt:0, slump:0, money:300, salary:3000, equip:{}, goods:{ drink:1 }, owned:[], fatigue:0, gs:{}, applied:{}, contract:{ years:1, salary:3000, bonus:0, until:L.season, team:L.my } };
  crLog(L, `${p.name}, ${teamInfo(NEWC.team).name}에 입단했습니다! 퓨처스리그(2군)에서 시작합니다.`);
  return L;
}
function careerNameScreen(){
  if(VIEW.gfx) return careerWizard(1);   // 화면 보며 하기: 한 화면씩 고르고 "다음"으로 정하는 선수 만들기 (setup.js)
  NEWC.num = NEWC.hand = NEWC.form = null;
  return { q:'선수 이름을 명령 칸에 적고 입력을 누르세요.', focusCmd:true, back: v => go(careerHome, v),
    onText: t => { t = t.trim().slice(0, 10); if(!t) return; NEWC.name = t; NEWC.face = null; go(VIEW.gfx ? () => careerFaceScreen(null) : careerKindScreen, 'click'); }, opts:[] };
}
// 얼굴(img/faces.png 12가지)과 등번호: 화면 보며 하기의 선수 카드에 씀. 옛 저장은 이름으로 정함
const hashName = n => { let h = 7; for(const ch of String(n)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
const faceOf = n => hashName(n) % 12;
const numOf = n => 1 + hashName(n + '#') % 99;
// 얼굴 고르기 (화면 보며 하기만): back이 있으면 정보 화면에서 바꾸는 것
function careerFaceScreen(back){
  const pick = (i, v) => { if(back){ const L = CR(); C(L).face = i; delete C(L).look; saveLeague(); go(back, v, ['얼굴을 바꿨습니다.']); } else { NEWC.face = i; go(careerKindScreen, v); } };
  return { kind:'cr-face', q:'얼굴을 고르세요.', back: v => go(back || careerNameScreen, v),
    opts: Array.from({ length:12 }, (_, i) => ({ n: i + 1, face: i, t:`얼굴 ${i + 1}`, act: v => pick(i, v) })) };
}
function careerKindScreen(){
  return { q:`${NEWC.name} 선수는 타자인가요, 투수인가요?`, back: v => go(careerNameScreen, v), opts:[
    { n:1, t:'타자', act: v => { NEWC.pit = false; go(careerPosScreen, v); } },
    { n:2, t:'투수', act: v => { NEWC.pit = true; go(careerRoleScreen, v); } },
  ] };
}
function careerPosScreen(){
  return { q:'수비 위치를 고르세요.', back: v => go(careerKindScreen, v),
    opts: ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'].map((k, i) => ({ n: i + 1, t: POS[k], act: v => { NEWC.pos = k; go(careerTypeScreen, v); } })) };
}
function careerRoleScreen(){
  return { q:'선발 투수가 될까요, 불펜 투수가 될까요?', back: v => go(careerKindScreen, v), opts:[
    { n:1, t:'선발 투수', s:'로테이션에 들어가 닷새마다 길게 던집니다. 승리를 쌓습니다.', act: v => { NEWC.role = 'sp'; go(careerTypeScreen, v); } },
    { n:2, t:'불펜 투수', s:'경기 후반에 짧게 던집니다. 마무리가 되면 세이브를 쌓습니다.', act: v => { NEWC.role = 'rp'; go(careerTypeScreen, v); } },
  ] };
}
function careerTypeScreen(){
  const list = NEWC.pit ? PIT_TYPES : BAT_TYPES;
  return { q:'어떤 선수가 될까요?', back: v => go(NEWC.pit ? careerRoleScreen : careerPosScreen, v),
    opts: list.map((t, i) => ({ n: i + 1, t: t.name, s: t.s, act: v => { NEWC.type = t.key; NEW.kind = 'career'; go(() => teamScreen(0), v); } })) };
}
function careerLenScreen(){
  const set = (n, v) => { NEW.len = n; go(careerModeScreen, v); };
  return { q:'한 시즌에 팀마다 몇 경기를 할까요?', back: v => go(() => teamScreen(0), v), opts:[
    { n:1, t:'36경기', s:'시즌이 빨리 지나 여러 해의 경력을 쌓기 좋습니다.', act: v => set(36, v) },
    { n:2, t:'72경기', act: v => set(72, v) },
    { n:3, t:'144경기', s:'KBO와 같은 길이입니다.', act: v => set(144, v) },
    { n:4, t:'18경기', s:'아주 짧은 시즌.', act: v => set(18, v) },
  ] };
}
function careerModeScreen(){
  const set = (m, v) => { NEW.mode = m; NEWC.team = NEW.a; setLG(careerNew()); leagueNews(LG()); go(careerHome, v, C(LG()).ach.map(x => x.text)); };
  return { q:'내 선수 차례는 어떻게 할까요?', back: v => go(careerLenScreen, v), opts:[
    { n:1, t:'정밀 모드', s: NEWC.pit ? '공마다 구종, 코스, 세기를 고릅니다.' : '공마다 치기, 강하게, 맞히기, 지켜보기를 고릅니다.', act: v => set('detail', v) },
    { n:2, t:'간단 모드 (공 하나씩)', s:'주사위로 공 하나씩 진행합니다.', act: v => set('simple', v) },
  ] };
}

/* ---------- 육성 첫 화면 ---------- */
function careerStatus(L){
  const c = C(L), p = myP(L), T = L.teams[L.my], out = [];
  const where = c.hurt > 0 ? `부상 중, ${c.hurt}일 뒤 돌아옴` : c.where === 'minor' ? '퓨처스리그(2군)' : isPit(p) ? `1군 ${p.role}` : `1군 주전 ${T.bat.indexOf(p) + 1}번 타자`;
  out.push(`${p.name}, ${p.age}세, ${teamInfo(L.my).name} ${isPit(p) ? '투수' : POS[p.pos]}. ${where}. 인기 ${c.fame}.`);
  if(!isPit(p)) out.push(`특기: ${traitText(p)}.`);
  if(typeof promoteGap === 'function'){ const g = promoteGap(L); if(g) out.push(g.text); const r = rivalLine(L); if(r) out.push(r.text); }
  if(typeof trustLine === 'function') out.push(trustLine(L));
  out.push(isPit(p) ? `능력치: 구속 ${p.vel}, 제구 ${p.ctl}, 구위 ${p.stf}, 체력 ${p.sta}. 컨디션 ${COND[p.cond]}.` : `능력치: 컨택 ${p.con}, 파워 ${p.pow}, 선구안 ${p.eye}, 스피드 ${p.spd}, 수비 ${p.def}. 컨디션 ${COND[p.cond]}.`);
  const s = p.ss || {}, m = c.minor || {};
  if(c.where !== 'minor') out.push(isPit(p) ? `이번 시즌 1군: ${pitLine(p).replace(/^[^:]+: /, '')}` : `이번 시즌 1군: ${batLine(p).replace(/^[^:]+: /, '')}`);
  if(m.g) out.push(isPit(p) ? `퓨처스리그: ${m.g}경기 ${m.w || 0}승, ${ipText(m.out || 0)}, 평균자책점 ${m.out ? (Math.max(0, m.r - (m.ur || 0)) * 27 / m.out).toFixed(2) : '-'}.` : `퓨처스리그: ${m.g}경기 타율 ${avgText(m.ab ? m.h / m.ab : 0)}, 홈런 ${m.hr || 0}.`);
  life(L); out.push(`연봉 ${won(c.salary)}${c.contract ? ` (계약 ${Math.max(0, c.contract.until - L.season + 1)}시즌 남음)` : ''}, 가진 돈 ${won(c.money)}. 피로 ${fatigueWord(c)}. 장비: ${equipText(L)}.`);
  if(L.phase === 'season') out.push(`${L.season}시즌 ${L.day + 1}일째. 팀은 ${myRank(L).rank}위, ${T.w}승 ${T.l}패, 남은 경기 ${myLeft(L)}경기.`);
  else if(L.phase === 'post') out.push(`정규 시즌 최종 ${finalRank(L)}위. ${seriesText(L)}`);
  else { if(L.final) out.push(`정규 시즌 최종 ${finalRank(L)}위.`); out.push(...awardLines(L)); }
  if(typeof dailyLines === 'function') out.push(...dailyLines(L));   // 오늘의 목표·출석·신문 (daily.js)
  return out;
}
function careerHome(){
  if(typeof castStop === 'function') castStop();   // 경기 화면을 떠나면 남은 중계·해설을 끊음
  LSRC = 'career';
  const L = LG();
  if(!L || !L.career) return { q:'선수 육성 모드입니다. 새 선수를 만들까요?', back: v => go(homeScreen, v),
    note:['내 선수 한 명을 만들어 신인으로 입단합니다. 2군에서 훈련하며 실력을 키워 1군 주전이 되고, 타이틀과 우승, 명예의 전당을 노립니다.', '1군 경기에서는 내 선수의 타석(투수라면 내 선수가 던지는 동안)만 직접 하고, 나머지는 빠르게 진행합니다.'],
    opts:[{ n:1, t:'새 선수 만들기', act: v => go(careerNameScreen, v) }] };
  const c = C(L), p = myP(L), done = L.phase === 'done', g = myGameToday(L);
  if(c.cineUp){ delete c.cineUp; saveLeague(); if(!c.retired && typeof cineSoon === 'function') cineSoon('up', `${p.name}, 처음으로 1군 무대에 섭니다`); }
  if(typeof awardShowDue === 'function' && awardShowDue(L)){   // 시즌 끝: 시상식 (awards-show.js)
    if(UI.say && UI.say.length && !L.awHold){ L.awHold = UI.say.slice(); saveLeague(); }   // 넘기기 결과는 시상식이 끝난 뒤 라커룸에서 보여 줌
    return awardShowScreen(0);
  }
  if(!c.retired){ life(L); if(c.offer) return contractScreen(); if(c.event) return eventScreen(); if(c.camp > 0) return campScreen(); if(typeof allstarDue === 'function' && allstarDue(L) && !loadSaved()) return allstarScreen(); }
  if(!c.retired && typeof bracketScreen === 'function' && L.phase === 'post' && L.post && c.postSeen !== L.season && !loadSaved()){ c.postSeen = L.season; saveLeague(); return bracketScreen(careerHome, true); }   // 포스트시즌 시작: 대진표
  if(c.retired) return { q:'은퇴한 선수입니다. 새 선수를 만들까요?', back: v => go(homeScreen, v), note: c.final || [], opts:[
    { n:1, t:'새 선수 만들기', act: v => go(careerNameScreen, v) }, { n:2, t:'감독으로 새 출발', s:'이 리그를 리그 모드로 옮겨, 선수 시절 팀의 감독이 되어 이어 갑니다.', act: v => becomeManager(v) }, { n:7, t:'업적과 경력', act: v => go(careerLogScreen, v) }, { n:8, t:'기록실과 명예의 전당', act: v => go(archiveScreen, v) }, { n:9, key:'cab', t:'트로피 진열장', hide: typeof cabinetOpen !== 'function', act: v => cabinetOpen(careerHome, v) }] };
  const saved = (() => { const s = loadSaved(); return s && s.G.career && s.G.career.day === L.day && s.G.career.phase === L.phase && s.G.career.season === L.season ? s : null; })();
  const first = c.where !== 'minor' && c.hurt <= 0;
  const trained = c.trained === `${L.season}-${L.phase}-${L.day}`;
  // 선발 투수는 로테이션 차례가 아닌 날엔 경기를 지켜봄
  const offDay = first && g && isPit(p) && p.role === '선발' && T0().sp[T0().rot % T0().sp.length].id !== c.id;
  function T0(){ return L.teams[L.my]; }
  // 내 경기가 없는 날(1군인데 우리 팀 경기가 없음, 포스트시즌의 2군): 2군 경기 대신 한 번에 넘기기
  const postOut = L.phase === 'post' && (c.where !== 'team' || !(L.post && L.post.seeds.includes(L.my)));
  const skip = done || saved ? null
    : postOut ? (c.where !== 'team' ? { t:'포스트시즌 넘기기', s:'2군은 포스트시즌에 경기가 없습니다. 끝까지 한 번에 넘기고 결과만 봅니다.' } : { t:'포스트시즌 넘기기', s:'우리 팀은 포스트시즌에 나가지 못했습니다. 끝까지 한 번에 넘기고 결과만 봅니다.' })
    : c.hurt > 0 ? null
    : first && !g ? (L.phase === 'season' ? { t:'경기 없는 날 넘기기', s:'우리 팀은 오늘 경기가 없습니다. 다른 팀의 미뤄진 경기만 열립니다.' }
      : { t:'우리 팀 경기까지 넘기기', s:'다른 팀 시리즈가 끝나 우리 팀 차례가 올 때까지 한 번에 넘깁니다.' })
    : null;
  return { kind:'cr-home', top: careerTop(L), q: done ? '시즌이 끝났습니다. 다음 시즌을 시작할까요?' : '오늘은 무엇을 할까요?', back: v => go(homeScreen, v), note: careerStatus(L), trained, offDay, opts:[
    done ? { n:1, key:'play', t:'다음 시즌 시작', s:'한 살 더 먹고, 나이에 따라 능력치가 바뀝니다.', act: v => careerNextSeason(v) }
      : skip ? { n:1, key:'play', t: skip.t, s: skip.s, act: v => careerSkipDays(v) }
      : { n:1, key:'play', t: saved ? '진행 중인 경기 이어하기' : c.hurt > 0 ? '쉬면서 회복하기' : offDay ? '오늘 경기 보기 (등판 차례 아님)' : first ? '오늘 1군 경기 하기' : '퓨처스리그(2군) 경기 하기',
          s: saved ? situation(saved.G) : offDay ? '선발 로테이션 차례가 아니라 결과만 봅니다.' : c.hurt > 0 ? '' : '직접 하기 · 맡기고 결과 듣기 · 건너뛰기 가운데 고릅니다.',
          act: v => saved ? resumeGame(v) : c.hurt > 0 ? careerRest(v) : offDay ? careerSimDay(v) : first ? go(() => careerGameChoice(false), v) : go(() => careerGameChoice(true), v) },
    { n:2, key:'train', t: trained ? '오늘 훈련은 마쳤습니다' : '훈련하기', hide: done || c.hurt > 0, s:'경기 전에 하루 한 번 훈련합니다.', act: v => trained ? speak('오늘 훈련은 이미 했습니다.') : go(trainScreen, v) },
    { n:3, key:'visit', t:'어디 가기', s:`용품점, 내 가방, 팬 사인회, 특별 코치, ${c.hurt > 0 ? '재활 센터' : '마사지 숍'}. 가진 돈 ${won(c.money || 0)}`, act: v => go(visitScreen, v) },
    { n:4, key:'bag', t:'내 가방', s:`장비: ${equipText(L)}`, act: v => go(bagScreen, v) },
    { n:5, key:'stand', t:'팀 순위', act: v => go(standScreen, v) },
    { n:6, key:'lead', t:'기록 순위', act: v => go(() => leadersScreen(null), v) },
    { n:7, key:'info', t:'내 선수 정보와 업적', act: v => go(careerInfoScreen, v) },
    { n:8, key:'arch', t:'기록실과 명예의 전당', act: v => go(archiveScreen, v) },
    { n:9, key:'set', t:'은퇴하기와 설정', act: v => go(careerSet, v) },
    ...(typeof dailyOpts === 'function' ? dailyOpts(L) : []),   // 10 오늘의 목표와 출석 · 11 주간 리그 신문 (daily.js)
    { n:12, key:'cab', t:'트로피 진열장', hide: typeof cabinetOpen !== 'function', s:'모은 트로피와 업적 배지', act: v => cabinetOpen(careerHome, v) },
    { n:15, key:'rival', t:'라이벌과 견주기', hide: !(typeof rival === 'function' && rival(L)), s:'라이벌의 이번 시즌 기록과 내 기록을 나란히 봅니다.', act: v => go(rivalScreen, v) },
  ] };
}

/* ---------- 훈련 ---------- */
function trainScreen(){
  const L = CR(), p = myP(L), list = isPit(p) ? PIT_TRAIN : BAT_TRAIN, c = C(L);
  ensureGrowth(L, p);
  const opts = list.map(([k, t, nm], i) => ({ n: i + 1, key: k, stat: k, t, s:`${nm} ${p[k]}, 성장 점수 ${Math.round(c.pts[k] || 0)}/10${(p.pot[k] ?? 99) - p[k] <= 0 ? ', 한계에 닿음' : (p.pot[k] ?? 99) - p[k] < 5 ? ', 한계에 가까워 느림' : ''}`, act: v => doTrain(k, nm, v) }));
  if(isPit(p)){   // 구종·투구폼 연습 (사용자 요청 12-11: 투수가 할 수 있는 게 더 있었으면)
    ensureForms(p);
    opts.push({ n:5, key:'ptc', t:'구종 연습', s:`가진 구종을 다듬거나 새 구종을 배웁니다. 지금 ${p.pitches.map(x => PITCH[x.t].name).join(', ')}.`, act: v => go(pitchTrainScreen, v) });
    opts.push({ n:6, key:'frm', t:'투구폼 연습', s:`다른 팔 각도를 익혀 공마다 바꿔 던집니다. 지금 ${p.forms.map(x => FORM[x.f].name).join(', ')}.`, act: v => go(formTrainScreen, v) });
  }
  opts.push({ n:9, key:'rest', t:'푹 쉬기', s:'컨디션이 좋아지고 피로가 풀립니다.', act: v => doTrain(null, null, v) });
  // 가방까지 가지 않고 훈련 칸에서 바로 먹기 (사용자 요청 12-11). 보약은 다음 훈련까지 한 번만
  if(typeof useGood === 'function'){
    const gd = (typeof life === 'function' ? life(L) : c).goods || {}, eat = id => v => { const r = useGood(L, id); go(trainScreen, v, [r[1]]); };
    if(c.tonic || gd.tonic > 0) opts.push({ n:11, key:'good', good:'tonic', on: !!c.tonic, have: gd.tonic || 0, t: c.tonic ? '보약 먹음' : `보약 먹기 (${gd.tonic}개)`,
      s: c.tonic ? '다음 훈련의 성장 효과가 두 배가 됩니다. 더 먹을 수 없습니다.' : '다음 훈련의 성장 효과가 두 배가 됩니다.', act: c.tonic ? v => go(trainScreen, v, ['이미 보약을 먹었습니다. 다음 훈련에 효과가 납니다.']) : eat('tonic') });
    if(gd.drink > 0) opts.push({ n:12, key:'good', good:'drink', on: p.cond >= 2, have: gd.drink, t: p.cond >= 2 ? `컨디션 최고 (음료 ${gd.drink}개)` : `에너지 음료 마시기 (${gd.drink}개)`,
      s: p.cond >= 2 ? '이미 컨디션이 아주 좋아 마실 필요가 없습니다.' : '컨디션이 한 단계 좋아집니다.', act: eat('drink') });
  }
  return { kind:'cr-train', q:`어떤 훈련을 할까요? 피로 ${fatigueWord(c)}${(c.fatigue || 0) > 70 ? '. 쉬지 않으면 효과가 크게 줄고 다치기 쉽습니다' : ''}.`, back: v => go(careerHome, v), opts };
}
function grow(L, k, amt){
  const c = C(L), p = myP(L), out = [];
  ensureGrowth(L, p);
  // 성장 = 기본 × 나이(성장 유형 반영) × 잠재력까지 남은 거리 × 피로. 한계에 가까울수록 느려지고, 한계에 닿으면 더 오르지 않음
  const room = clamp(((p.pot[k] ?? 99) - p[k]) / 12, 0, 1);
  c.pts[k] = (c.pts[k] || 0) + amt * growMul(growAge(p)) * room * fatigueMul(c) * (c.coach === L.season ? 1.25 : 1);
  while(c.pts[k] >= 10){
    c.pts[k] -= 10;
    const max = Math.min(potCap(k), p.pot[k] ?? 99);
    if(p[k] < max){ p[k]++; out.push(`${({ con:'컨택', pow:'파워', eye:'선구안', spd:'스피드', def:'수비', vel:'구속', ctl:'제구', stf:'구위', sta:'체력' })[k]}이 ${p[k]}로 올랐습니다!`); if(k === 'stf') (p.pitches || []).forEach(x => { x.g = Math.min(99, x.g + 1); }); }
    else { c.pts[k] = 0; out.push(`${ABIL_NAME[k]}은 이 선수의 한계(${max})에 닿았습니다.`); break; }
  }
  return out;
}
// 능력 포인트로 올리기 (12-23 사용자: 한계에 가까우면 1/10만 올라 가치가 없음): 나이·한계 거리·피로와 상관없이 포인트 1에 능력치 1. 한계를 넘지는 않음
function spRaise(L, k){
  const c = C(L), p = myP(L); ensureGrowth(L, p);
  const max = Math.min(potCap(k), p.pot[k] ?? 99);
  if(p[k] >= max) return { ok:false, max };
  p[k]++; if(k === 'stf') (p.pitches || []).forEach(x => { x.g = Math.min(99, x.g + 1); });
  return { ok:true, max, v:p[k] };
}
// 훈련 하루 (화면 없이 계산만: 자동 시험도 이것을 씀). 돌려주는 값: 말할 글
function trainDay(L, k, nm){
  const c = C(L), p = myP(L);
  c.trained = `${L.season}-${L.phase}-${L.day}`;
  const tt = typeof trustTrain === 'function' ? trustTrain(L, k) : [];   // 성실 훈련·휴식 남용
  if(typeof dailyHook === 'function') tt.push(...dailyHook(L, 'train', k));   // 오늘의 목표 (daily.js)
  if(!k){ p.cond = Math.min(2, p.cond + 1); addFatigue(c, -30); return [`푹 쉬었습니다. 컨디션 ${COND[p.cond]}, 피로 ${fatigueWord(c)}.`, ...tt]; }
  if(typeof badgeTrain === 'function') badgeTrain(L);   // 훈련왕 배지 (badges.js)
  // 대성공(15%): 두 배, 보약을 먹었으면 또 두 배. 컨디션이 좋으면 조금 더
  const great = rnd(L) < 0.15, tonic = !!c.tonic; c.tonic = false;
  const cheer = (typeof heroTrainMul === 'function' ? heroTrainMul(L) : 1) * (typeof homeTrainMul === 'function' ? homeTrainMul(L) : 1);   // 민서연 응원 · 집 안 운동 기구 (career-saga.js)
  const amt = (4 + rnd(L) * 3) * (great ? 2 : 1) * (tonic ? 2 : 1) * (1 + (p.cond || 0) * 0.08) * cheer;
  const tired = (c.fatigue || 0) > 70;
  const up = grow(L, k, amt);
  addFatigue(c, 14);
  if(rnd(L) < 0.2){ p.cond = Math.max(-2, p.cond - 1); up.push('훈련이 힘들어 몸이 조금 무겁습니다.'); }
  if(cheer > 1) up.push(`${HEROES.seo.n}의 응원 덕분에 훈련 효과가 ${Math.round((cheer - 1) * 100)}% 커졌습니다.`);
  if(tired) up.push('너무 피곤해서 훈련 효과가 크게 줄었습니다. 푹 쉬세요.');
  else if((c.fatigue || 0) > 70) up.push('피로가 많이 쌓였습니다. 더 하면 부상 위험이 커집니다.');
  return [`${great ? '대성공! ' : ''}${nm} 훈련을 했습니다.${tonic ? ' 보약 덕분에 효과가 두 배!' : ''} 성장 점수 ${Math.round(c.pts[k] || 0)}/10, 피로 ${fatigueWord(c)}.`, ...up, ...tt];
}
/* ---------- 구종 · 투구폼 연습 (투수) ----------
   훈련 이름은 'pt:SL'(구종) · 'fm:side'(투구폼). 점수는 c.pts에 같은 이름으로 쌓임.
   구종: 가진 공은 점수 10마다 2 오름(85까지), 새 구종은 점수 15를 모으면 35로 익힘. 한 번에 PITCH_MAX개까지라 더 배우려면 하나를 버림(직구는 버릴 수 없음)
   투구폼: 익힌 폼은 점수 10마다 익숙함 3 오름(90까지), 새 폼은 점수 15를 모으면 30으로 익힘. 목록 첫째가 주 투구폼(경기에서 기본으로 던지는 폼) */
const SKILL_NEW = 15, PT_TOP = 85, FM_TOP = 90;
const FORM_BY_SLOT = ['over', 'side', 'under'];   // 선수 꾸미기의 투구 폼(p.form 0·1·2)
// 익힌 폼 목록이 없으면 선수 꾸미기로 정한 폼 하나를 익숙함 FORM_BASE로 (옛 저장도 같음)
function ensureForms(p){ if(isPit(p) && !(p.forms && p.forms.length)) p.forms = [{ f: FORM_BY_SLOT[p.form] || 'over', g: FORM_BASE }]; return p.forms || []; }
const skillName = k => k.startsWith('pt:') ? PITCH[k.slice(3)].name : FORM[k.slice(3)].name;
// 연습 점수 더하기 (grow와 같은 나이·피로 배율). 돌려주는 값: 말할 글
function growSkill(L, k, amt, quiet){
  const c = C(L), p = myP(L), out = [], isPt = k.startsWith('pt:'), key = k.slice(3);
  ensureForms(p);
  const list = isPt ? p.pitches : p.forms, have = list.find(x => (isPt ? x.t : x.f) === key), top = isPt ? PT_TOP : FM_TOP;
  if(have && have.g >= top){ c.pts[k] = 0; return quiet ? [] : [`${skillName(k)}${isPt ? '' : ' 폼'}은 더 다듬기 어려울 만큼 익혔습니다.`]; }
  c.pts[k] = (c.pts[k] || 0) + amt * growMul(growAge(p)) * fatigueMul(c) * (c.coach === L.season ? 1.25 : 1);
  if(!have){
    if(c.pts[k] >= SKILL_NEW){
      if(isPt && p.pitches.length >= PITCH_MAX){ c.pts[k] = SKILL_NEW; return [`${josa(skillName(k), '을', '를')} 던질 준비가 됐습니다. 구종은 ${PITCH_MAX}개까지라 하나를 버려야 익힐 수 있습니다.`]; }
      c.pts[k] = 0;
      if(isPt) p.pitches.push({ t:key, g:35 }); else p.forms.push({ f:key, g:30 });
      crLog(L, `${p.name}, 새 ${isPt ? '구종' : '투구폼'} ${skillName(k)} 익힘.`);
      out.push(isPt ? `새 구종 ${josa(skillName(k), '을', '를')} 익혔습니다! 아직 서툴러서 경기에서 자주 던지며 다듬어야 합니다.` : `새 투구폼 ${josa(skillName(k), '을', '를')} 익혔습니다! 경기에서 공마다 골라 던질 수 있습니다. 아직 익숙함이 낮아 제구가 흔들립니다.`);
    }
    return out;
  }
  while(c.pts[k] >= 10 && have.g < top){
    c.pts[k] -= 10; have.g = Math.min(top, have.g + (isPt ? 2 : 3));
    out.push(isPt ? `${PITCH[key].name}이 ${have.g}로 좋아졌습니다!` : `${FORM[key].name} 익숙함이 ${have.g}로 올랐습니다!`);
  }
  return out;
}
// 연습 하루 (trainDay와 같은 흐름: 신뢰·목표·대성공·보약·피로)
function trainSkillDay(L, k){
  const c = C(L), p = myP(L);
  c.trained = `${L.season}-${L.phase}-${L.day}`;
  const tt = typeof trustTrain === 'function' ? trustTrain(L, k) : [];
  if(typeof dailyHook === 'function') tt.push(...dailyHook(L, 'train', k));
  if(typeof badgeTrain === 'function') badgeTrain(L);
  const great = rnd(L) < 0.15, tonic = !!c.tonic; c.tonic = false;
  const tired = (c.fatigue || 0) > 70;
  const amt = (4 + rnd(L) * 3) * (great ? 2 : 1) * (tonic ? 2 : 1) * (1 + (p.cond || 0) * 0.08);
  const up = growSkill(L, k, amt);
  addFatigue(c, 14);
  if(rnd(L) < 0.2){ p.cond = Math.max(-2, p.cond - 1); up.push('연습이 힘들어 몸이 조금 무겁습니다.'); }
  if(tired) up.push('너무 피곤해서 연습 효과가 크게 줄었습니다. 푹 쉬세요.');
  const isPt = k.startsWith('pt:'), have = (isPt ? p.pitches : p.forms).some(x => (isPt ? x.t : x.f) === k.slice(3));
  const goal = have ? 10 : SKILL_NEW;
  return [`${great ? '대성공! ' : ''}${skillName(k)}${isPt ? '' : ' 폼'} 연습을 했습니다.${tonic ? ' 보약 덕분에 효과가 두 배!' : ''} ${have ? '연습' : '배우기'} 점수 ${Math.round(Math.min(goal, c.pts[k] || 0))}/${goal}, 피로 ${fatigueWord(c)}.`, ...up, ...tt];
}
function doSkillTrain(k, via){
  const L = CR(), say = trainSkillDay(L, k);
  saveLeague(); go(() => sceneScreen(k.startsWith('pt:') ? 'stf' : 'ctl', `${skillName(k)}${k.startsWith('pt:') ? '' : ' 폼'} 연습`), via, say);
}
function pitchTrainScreen(){
  const L = CR(), p = myP(L), c = C(L);
  const pts = k => Math.round(c.pts[k] || 0);
  const opts = p.pitches.map((x, i) => ({ n: i + 1, t:`${PITCH[x.t].name} 다듬기`, s:`지금 ${x.g}(${gradeWord(x.g)}), 연습 점수 ${pts('pt:' + x.t)}/10${x.g >= PT_TOP ? ', 더 다듬기 어려움' : ''}.`, act: v => doSkillTrain('pt:' + x.t, v) }));
  const left = Object.keys(PITCH).filter(t => !p.pitches.some(x => x.t === t));
  left.forEach((t, i) => {
    const ready = pts('pt:' + t) >= SKILL_NEW && p.pitches.length >= PITCH_MAX;
    opts.push({ n: 11 + i, t:`새 구종: ${PITCH[t].name}`, s: ready ? `배울 준비가 됐습니다. 고르면 버릴 구종을 고릅니다.` : `배우기 점수 ${pts('pt:' + t)}/${SKILL_NEW}. ${PITCH_SAY(t)}`, act: v => ready ? go(() => dropPitchScreen(t), v) : doSkillTrain('pt:' + t, v) });
  });
  return { q:`어떤 구종을 연습할까요? 구종은 ${PITCH_MAX}개까지 가질 수 있습니다. 경기에서 많이 던진 구종도 조금씩 좋아집니다.`, back: v => go(trainScreen, v), opts };
}
function dropPitchScreen(t){
  const L = CR(), p = myP(L), c = C(L);
  return { q:`${josa(PITCH[t].name, '을', '를')} 익히려면 구종 하나를 버려야 합니다. 어떤 구종을 버릴까요? 버린 구종은 다시 배워야 합니다.`, back: v => go(pitchTrainScreen, v),
    opts: p.pitches.filter(x => x.t !== 'FB').map((x, i) => ({ n: i + 1, t:`${PITCH[x.t].name} 버리기`, s:`지금 ${x.g}(${gradeWord(x.g)}).`, act: v => {
      p.pitches = p.pitches.filter(y => y.t !== x.t); p.pitches.push({ t, g:35 }); c.pts['pt:' + t] = 0;
      crLog(L, `${p.name}, ${PITCH[x.t].name} 대신 새 구종 ${PITCH[t].name} 익힘.`); saveLeague();
      go(pitchTrainScreen, v, [`${josa(PITCH[x.t].name, '을', '를')} 버리고 새 구종 ${josa(PITCH[t].name, '을', '를')} 익혔습니다. 아직 서툴러서 다듬어야 합니다.`]);
    } })) };
}
function formTrainScreen(){
  const L = CR(), p = myP(L), c = C(L);
  ensureForms(p);
  const pts = k => Math.round(c.pts[k] || 0);
  const opts = p.forms.map((x, i) => ({ n: i + 1, t:`${FORM[x.f].name} 다듬기${i === 0 ? ' (주 투구폼)' : ''}`, s:`익숙함 ${x.g}, 연습 점수 ${pts('fm:' + x.f)}/10. ${x.g < FORM_BASE ? `${FORM_BASE}이 될 때까지는 제구가 흔들립니다.` : '편하게 던질 수 있습니다.'}`, act: v => doSkillTrain('fm:' + x.f, v) }));
  FORM_KEYS.filter(f => !p.forms.some(x => x.f === f)).forEach((f, i) => opts.push({ n: 5 + i, t:`새 투구폼: ${FORM[f].name}`, s:`배우기 점수 ${pts('fm:' + f)}/${SKILL_NEW}. ${FORM[f].desc}`, act: v => doSkillTrain('fm:' + f, v) }));
  opts.push({ n:9, t:'주 투구폼 바꾸기', hide: p.forms.length < 2, s:'경기에서 기본으로 던지는 폼을 바꿉니다. 폼에 따라 구속이 달라집니다.', act: v => go(mainFormScreen, v) });
  return { q:'어떤 투구폼을 연습할까요? 익힌 폼은 경기에서 공마다 골라 던질 수 있고, 경기에서 자주 던질수록 익숙해집니다.', back: v => go(trainScreen, v), opts };
}
function mainFormScreen(){
  const L = CR(), p = myP(L), M = FORM[p.forms[0].f];
  return { q:`주 투구폼을 어떤 폼으로 바꿀까요? 지금은 ${M.name}입니다.`, back: v => go(formTrainScreen, v),
    opts: p.forms.slice(1).map((x, i) => { const d = FORM[x.f].dv - M.dv; return { n: i + 1, t: FORM[x.f].name, s:`익숙함 ${x.g}. 구속이 ${Math.abs(d)}킬로 ${d < 0 ? '떨어집니다' : '오릅니다'}.${x.g < FORM_BASE ? ' 아직 덜 익어서 제구가 흔들립니다.' : ''}`, act: v => {
      p.forms = [x, ...p.forms.filter(y => y !== x)]; p.vel = clamp(p.vel + d, 120, 165); p.form = Math.max(0, FORM_BY_SLOT.indexOf(x.f === 'tq' ? 'over' : x.f));
      crLog(L, `${p.name}, 주 투구폼을 ${FORM[x.f].name}으로 바꿈.`); saveLeague();
      go(formTrainScreen, v, [`주 투구폼을 ${josa(FORM[x.f].name, '으로', '로')} 바꿨습니다. 구속 ${p.vel}킬로.`]);
    } }; }) };
}
function doTrain(k, nm, via){
  const L = CR(), say = trainDay(L, k, nm);
  saveLeague(); go(() => sceneScreen(k || 'rest', k ? `${nm} 훈련` : '푹 쉬기'), via, say);
}

/* ---------- 경기 ---------- */
// 1군 경기: 내 선수 차례만 직접 함
function careerPlay(via){
  const L = CR(), g = myGameToday(L), c = C(L), p = myP(L); if(!g) return;
  ensureForms(p);
  if(typeof wxRainDay === 'function' && wxRainDay(L, g, via)) return;   // 우천 취소 (weather.js)
  const opts = leagueGameOpts(L, g.a, g.h, ['cpu', 'cpu'], L.mode === 'simple' ? 'simple' : 'detail', 'pitch');
  // 선발 투수인데 오늘이 내 차례가 아니면 불펜에 대기 / 불펜 투수는 늘 대기
  G = newGame({ ...opts, easy: SET.easy ?? 1 }); G.night = nightPick();
  G.focus = c.id; G.focusTeam = g.a === L.my ? 0 : 1;
  G.career = { season:L.season, day:L.day, phase:L.phase, label: g.label || `${L.season}시즌 ${L.day + 1}일째` };
  saveLeague();
  GS.opts = null; GS.pend = { def:null, off:null }; GS.auto = null; GS.holder = -1; GS.sel = null; UI.logG = null;
  const r = flush(G);
  if(bullpenWait(via, p, c, `${G.career.label} 1군 경기.`)) return;
  const pre = isPit(p) ? '오늘은 내가 선발 투수입니다.' : `${G.teams[G.focusTeam].bat.findIndex(b => b.id === c.id) + 1}번 타자로 나갑니다.`;
  gameNext(via, { lines:[{ s:`${G.career.label} 1군 경기.${L.phase === 'post' ? ' ' + seriesText(L) : ''} ${pre}`, k:'i' }, ...r.lines], fx: r.fx, events: r.events });
}
// 경기 뒤: 내 기록으로 성장 점수, 업적, 인터뷰, 리그 하루 진행
function careerAfterGame(G){
  const L = CR(), m = G.career;
  if(!L || L.season !== m.season || L.day !== m.day || L.phase !== m.phase) return [{ s:'이미 지난 경기라 기록에 넣지 않았습니다.', k:'c' }];
  if(m.minor){
    const lines = [`퓨처스리그 경기: ${teamName(L.my)} ${runsOf(G.teams[0])} 대 ${runsOf(G.teams[1])} ${teamName(m.opp)}.`, ...careerGrowFromGame(L, G, true)];
    const all = leagueAdvance(L, null), mine = all.find(x => x.includes(teamName(L.my)));
    if(mine) lines.push(`오늘 1군 경기: ${mine}.`);
    lines.push(...careerAfterDay(L));
    saveLeague();
    return lines.map(s => ({ s, k:'i' }));
  }
  const lines = careerGrowFromGame(L, G, false);
  leagueAdvance(L, G);
  lines.push(...careerAfterDay(L));
  saveLeague();
  return lines.map(s => ({ s, k:'i' }));
}
function myLine(G, id){
  for(const T of G.teams){
    const b = [...T.bat, ...T.gone].find(x => x.id === id); if(b) return { bat:b, st:b.st };
    const p = T.pit.find(x => x.id === id); if(p) return { pit:p, st:p.st, used:p.used };
  }
  return null;
}
function careerGrowFromGame(L, G, minor){
  const c = C(L), p = myP(L), ln = myLine(G, c.id), out = [];
  if(!ln) return out;
  const s = ln.st;
  if(ln.bat){
    if(!s.pa) return out;
    out.push(`${minor ? '퓨처스리그 ' : ''}내 기록: ${s.ab}타수 ${s.h}안타${s.hr ? ` ${s.hr}홈런` : ''}${s.rbi ? ` ${s.rbi}타점` : ''}${s.bb ? ` 볼넷 ${s.bb}` : ''}${s.sb ? ` 도루 ${s.sb}` : ''}.`);
    out.push(...grow(L, 'con', s.h * 2 + s.pa * 0.5), ...grow(L, 'pow', s.hr * 4 + (s.h - s.hr) * 0.5), ...grow(L, 'eye', s.bb * 2), ...grow(L, 'spd', s.sb * 3));
    if(!minor){
      const first = (k, txt) => { if(s[k] && !((p.cs || {})[k] || (p.ss || {})[k] || c['first_' + k])){ c['first_' + k] = 1; crLog(L, `${p.name}, 1군 첫 ${txt}!`); out.push(`1군 첫 ${txt}을 기록했습니다!`); } };
      first('h', '안타'); first('hr', '홈런'); first('rbi', '타점'); first('sb', '도루');
    }
    if(!minor && (s.hr || s.h >= 3)) out.push(...interview(L, p, s.hr ? `${s.hr}홈런` : `${s.h}안타`));
  } else {
    if(!ln.used) {
      // 마무리는 왜 안 나왔는지 한 줄로 (경기가 끝난 점수로)
      let why = '';
      if(p.role === '마무리' && G.focusTeam != null && typeof runsOf === 'function'){
        const d = runsOf(G.teams[G.focusTeam]) - runsOf(G.teams[1 - G.focusTeam]);
        why = d > 3 ? ` ${d}점 차로 크게 앞서 세이브 상황이 아니었습니다.` : d < 0 ? ' 팀이 뒤지고 있어 마무리가 나설 상황이 아니었습니다.' : d === 0 ? ' 무승부로 끝났습니다.' : ' 다른 투수가 경기를 끝까지 막았습니다.';
      }
      out.push(minor ? '퓨처스리그 경기에 나가지 않았습니다.' : '오늘은 등판하지 않았습니다.' + why); return out; }
    const dec = G.decision || {};
    out.push(`${minor ? '퓨처스리그 ' : ''}내 기록: ${ipText(s.out)}, ${s.h}피안타, ${s.r}실점, 볼넷 ${s.bb}, 탈삼진 ${s.k}${dec.w === c.id ? ', 승리' : dec.l === c.id ? ', 패전' : dec.s === c.id ? ', 세이브' : ''}.`);
    out.push(...grow(L, 'stf', s.k * 1.5 + s.out * 0.3), ...grow(L, 'ctl', Math.max(0, s.out * 0.5 - s.bb * 1.5)), ...grow(L, 'sta', s.out * 0.3));
    // 경기에서 던진 구종·폼도 조금씩 익숙해짐 (공 20개에 연습 한 번의 1/5쯤)
    const P2 = ln.pit;
    Object.entries(P2.ptc || {}).forEach(([t, n]) => { if(PITCH[t] && p.pitches.some(x => x.t === t)) out.push(...growSkill(L, 'pt:' + t, n * 0.06, true)); });
    Object.entries(P2.ftc || {}).forEach(([f, n]) => { if(FORM[f] && (p.forms || []).some(x => x.f === f)) out.push(...growSkill(L, 'fm:' + f, n * 0.08, true)); });
    if(!minor){
      const first = (cond, key, txt) => { if(cond && !c['first_' + key]){ c['first_' + key] = 1; crLog(L, `${p.name}, 1군 첫 ${txt}!`); out.push(`1군 첫 ${txt}을 기록했습니다!`); } };
      first(true, 'app', '등판'); first(dec.w === c.id, 'w', '승리'); first(dec.s === c.id, 'sv', '세이브'); first(s.k > 0, 'k', '탈삼진');
    }
    if(!minor && (dec.w === c.id || dec.s === c.id) && s.r === 0) out.push(...interview(L, p, dec.w === c.id ? '무실점 승리' : '세이브'));
  }
  if(typeof badgeGame === 'function') badgeGame(L, ln, G, minor);   // 첫 안타·첫 승·삼진 10개 배지 (badges.js)
  if(!minor && typeof trustGame === 'function') out.push(...trustGame(L, ln, G));   // 감독 신뢰도·최근 10경기 (career-trust.js)
  out.push(...gameBonus(L, ln, G, minor));
  if(typeof dailyHook === 'function') out.push(...dailyHook(L, 'game', { ln, G, minor }));   // 오늘의 목표·팀별 기록 (daily.js)
  addFatigue(c, minor ? 3 : 5); out.push(...wearGear(L, minor ? 1 : 2));
  if(minor){ const mm = c.minor; mm.g = (mm.g || 0) + 1; ['ab', 'h', 'hr', 'rbi', 'bb', 'sb', 'k', 'out', 'r', 'ur'].forEach(k => { mm[k] = (mm[k] || 0) + (s[k] || 0); }); const dz = G.decision || {}; if(dz.w === c.id) mm.w = (mm.w || 0) + 1; if(dz.l === c.id) mm.l = (mm.l || 0) + 1; if(dz.s === c.id) mm.sv = (mm.sv || 0) + 1; }
  return out;
}
// 인터뷰: 잘한 날 가끔 (인기가 오름)
function interview(L, p, what){
  if(rnd(L) > 0.4) return [];
  const c = C(L), up = 1 + Math.floor(rnd(L) * 3);
  c.fame += up;
  const q = pickOne(L, ['오늘 활약의 비결이 무엇인가요?', '팬들에게 한마디 해 주세요.', '다음 목표는 무엇인가요?']);
  return [`수훈 선수 인터뷰! 기자: "${what}, 축하합니다. ${q}" ${p.name}: "${pickOne(L, ['동료들 덕분입니다. 내일도 열심히 하겠습니다.', '응원해 주신 팬들께 감사드립니다!', '더 좋은 모습 보여 드리겠습니다.', '오늘은 공이 잘 보였습니다.'])}" 인기가 ${up} 올랐습니다.`];
}
// 날이 지날 때: 슬럼프·부상, 1군 승격
function careerAfterDay(L){
  const c = C(L), p = myP(L), out = [];
  addFatigue(c, -4 - 2 * (c.home || 0));   // 하루 쉬면 조금 풀림 (좋은 집일수록 더)
  if(c.hurt > 0){ c.hurt--; if(!c.hurt){ heal(p, c); out.push('부상에서 돌아왔습니다!'); } }
  else if(rnd(L) < injuryChance(c)){ const m = injure(L, p, c); out.push(`아, 경기 중에 몸을 다쳤습니다. ${m}`); crLog(L, `${p.name}, 부상으로 ${c.hurt}일 쉼.`); }
  else if(rnd(L) < 0.02){ p.cond = -2; out.push('요즘 슬럼프입니다. 몸이 무겁습니다. 훈련하거나 푹 쉬어 보세요.'); }
  if(c.where === 'minor' && L.phase === 'season') out.push(...promote(L));
  out.push(...payDay(L));
  if(typeof trustDay === 'function') out.push(...trustDay(L));   // 동료 효과·타순과 보직·경고와 2군 강등
  rollEvent(L);
  if(typeof badgeCheck === 'function') badgeCheck(L);   // 승격·돈·인기 배지 (badges.js)
  out.push(...leagueNews(L));
  return out;
}
// 승격: 같은 자리 1군 주전(투수는 가장 약한 선발·불펜)보다 비슷하거나 좋으면 1군으로
function promote(L){
  if(typeof promoteBlocked === 'function' && promoteBlocked(L)) return [];   // 강등된 뒤 7일은 그대로 2군
  const c = C(L), p = c.p, T = L.teams[L.my];
  if(isPit(p)){
    const list = p.role === '선발' ? T.sp : T.rp, worst = list.slice().sort((a, b) => ratingPit(a) - ratingPit(b))[0];
    if(ratingPit(p) < ratingPit(worst) - 3) return [];
    list[list.indexOf(worst)] = p;
    if(p.role === '선발'){ const rw = T.rp.slice().sort((a, b) => ratingPit(a) - ratingPit(b))[0]; worst.role = '불펜'; T.rp[T.rp.indexOf(rw)] = worst; }
    if(worst.role === '마무리') p.role = '마무리';
  } else {
    const i = T.bat.findIndex(b => b.pos === p.pos), old = i >= 0 ? T.bat[i] : T.bat[4];
    if(ratingBat(p) < ratingBat(old) - 3) return [];
    const at = T.bat.indexOf(old);
    T.bat[at] = p;
    const bw = T.bench.slice().sort((a, b) => ratingBat(a) - ratingBat(b))[0];
    T.bench[T.bench.indexOf(bw)] = old;
  }
  c.where = 'team'; delete c.p;
  if(!c.upEver && !(c.ach || []).some(a => /1군에 올라왔습니다/.test(a.text))) c.cineUp = 1;   // 처음 1군 승격: 라커룸에 돌아오면 영상(cine.js)
  c.upEver = 1;
  crLog(L, `${p.name}, 1군에 올라왔습니다!`);
  return ['축하합니다! 실력을 인정받아 1군에 올라갑니다. 이제 1군 경기에 나갑니다.'];
}
// 2군 날: 퓨처스리그 경기(컴퓨터가 진행, 리그 기록에는 넣지 않음) 뒤 1군 리그 하루 진행
// 퓨처스리그 경기 설정: 내 선수를 넣은 2군 명단 (투수는 선발 차례·불펜 대기)
function minorGameOpts(L, mode){
  const p = myP(L), opp = Object.keys(L.teams).filter(k => k !== L.my)[Math.floor(rnd(L) * 9)];
  const R = gameRoster(L, L.my), O = gameRoster(L, opp);
  if(isPit(p)){ if(p.role === '선발' && rnd(L) < 0.25) R.pit = [p, ...R.pit.slice(1)]; else if(p.role !== '선발') R.pit = [R.pit[0], p, ...R.pit.slice(1)]; else R.pit = [R.pit[0], ...R.pit.slice(1), p]; }
  else { const bat = R.bat.slice(), i = bat.findIndex(b => b.pos === p.pos); bat[i >= 0 ? i : 4] = p; R.bat = bat; }
  return { opp, o:{ mode, unit:'pitch', innings:9, teams:[L.my, opp], ctrl:['cpu', 'cpu'], rosters:[R, O], seed:(rnd(L) * 4294967296) >>> 0 } };
}
// 컴퓨터끼리 끝까지 (내 선수가 나온 타석·투구 결과를 모아 둠)
function simMine(G2, id){
  const mine = []; let guard = 0;
  while(!G2.over && guard++ < 3000){
    const me = curBatter(G2).id === id || curPitcher(G2).id === id, pa = G2.pa, inn = G2.inning;
    const r = G2.review ? resolveReview(G2, aiChallenge(G2)) : playStep(G2, aiDefChoice(G2), aiOffChoice(G2));
    if(me && G2.pa !== pa){ const last = (r.lines || []).filter(l => l.k === 'r').pop(); if(last) mine.push(`${inn}회: ${last.s.split('… ').pop()}`); }
  }
  flush(G2);
  return mine.length > 10 ? [...mine.slice(0, 10), `그 밖에 ${mine.length - 10}타석.`] : mine;
}
// 불펜·마무리 투수: 감독이 부를 때까지 경기를 조용히 진행함(처음부터 해설하지 않음).
// 등판하지 못하고 경기가 끝나면 끝난 결과만, 등판하면 지금 상황부터 알려 줌. 선발이거나 타자면 false
function bullpenWait(via, p, c, label){
  if(!isPit(p) || G.teams[G.focusTeam].pit[0].id === c.id) return false;
  runSteps(() => needs(batIdx(G)) || needs(1 - batIdx(G)) || G.over);
  if(G.over){ gameNext(via, { lines:[{ s:`${label} 불펜에서 대기하는 동안 경기가 끝났습니다.`, k:'i' }], fx:[], events:[] }); return true; }
  gameNext(via, { lines:[{ s:`${label} 지금 ${situation(G)}`, k:'c' }, { s:`${G.inning}회${G.top ? '초' : '말'}, 감독이 불펜에서 기다리던 나를 불렀습니다. 마운드에 오릅니다.`, k:'i' }], fx:[], events:[] });
  return true;
}
// 2군 경기를 직접: 내 차례만 직접 하고 나머지는 빠르게 (리그 기록에는 넣지 않음)
function careerMinorPlay(via){
  const L = CR(), c = C(L), p = myP(L);
  ensureForms(p);
  const { opp, o } = minorGameOpts(L, L.mode === 'simple' ? 'simple' : 'detail');
  G = newGame({ ...o, easy: SET.easy ?? 1 }); G.night = nightPick();
  G.focus = c.id; G.focusTeam = 0;
  G.career = { season:L.season, day:L.day, phase:L.phase, minor:true, opp, label:`${L.season}시즌 ${L.day + 1}일째 퓨처스리그` };
  saveLeague();
  GS.opts = null; GS.pend = { def:null, off:null }; GS.auto = null; GS.holder = -1; GS.sel = null; UI.logG = null;
  const r = flush(G);
  if(bullpenWait(via, p, c, `${G.career.label}.`)) return;
  const pre = isPit(p) ? '오늘은 내가 선발 투수입니다.' : `${G.teams[0].bat.findIndex(b => b.id === c.id) + 1}번 타자로 나갑니다.`;
  gameNext(via, { lines:[{ s:`${G.career.label}. ${pre}`, k:'i' }, ...r.lines], fx: r.fx, events: r.events });
}
function careerMinorDay(via, listen){
  const L = CR(), c = C(L), p = myP(L), out = [];
  ensureForms(p);
  if(L.phase === 'season'){
    const { opp, o } = minorGameOpts(L, 'detail');
    const G2 = newGame(o); G2.focus = c.id; G2.focusTeam = 0; G2.career = { minor:true };   // 불펜 투수면 감독이 등판시킴 (ai.js focusRelief)
    const mine = simMine(G2, c.id);
    out.push(`퓨처스리그 경기: ${teamName(L.my)} ${runsOf(G2.teams[0])} 대 ${runsOf(G2.teams[1])} ${teamName(opp)}.`);
    if(listen) out.push(...(mine.length ? mine : ['오늘은 내 차례가 없었습니다.']));
    out.push(...careerGrowFromGame(L, G2, true));
    const all = leagueAdvance(L, null);
    const today = all.find(x => x.includes(teamName(L.my)));
    if(today) out.push(`오늘 1군 경기: ${today}.`);
  } else { careerSkipDays(via); return; }
  out.push(...careerAfterDay(L));
  saveLeague(); go(careerHome, via, out);
}
// 내 경기가 없는 날을 한 번에 넘김: 정규 시즌 끝의 연기 경기 날(우리 팀 경기 없음), 우리 팀이 없는 포스트시즌.
// 우리 팀이 포스트시즌에 나가면 우리 팀 경기 날에서 멈춤. 날마다 나오던 소식은 모아서 정리한 몇 줄로만 알려 줌
const skipWhy = L => L.phase === 'season' ? 'season' : L.post && !L.post.seeds.includes(L.my) ? 'out' : C(L).where !== 'team' ? 'minor' : 'wait';
function careerSkipDays(via){
  const L = CR(), c = C(L), p = myP(L), why = skipWhy(L), mine = [];
  const myRes = [];
  let days = 0, sDays = 0;
  leagueNews(L);   // 넘기기 전까지 쌓인 소식은 이미 들은 것으로
  while(L.phase !== 'done' && days < 120){
    const g = myGameToday(L);
    if(g && c.where === 'team') break;   // 우리 팀 1군 경기 날: 여기서 멈추고 직접 함
    if(L.phase === 'season' && c.where === 'minor' && days) break;   // 2군 선수는 정규 시즌이면 하루만
    const inSeason = L.phase === 'season', res = leagueAdvance(L, null); if(!res.length) break;
    days++; if(inSeason) sDays++;
    const t = res.find(x => x.includes(teamName(L.my))); if(t) myRes.push(t);
    addFatigue(c, -4 - 2 * (c.home || 0));
    if(c.hurt > 0){ c.hurt--; if(!c.hurt){ heal(p, c); mine.push('부상에서 돌아왔습니다!'); } }
    mine.push(...payDay(L));
  }
  if(typeof badgeCheck === 'function') badgeCheck(L);
  // 소식 정리: 시리즈 결과·우승·시즌 끝 소식만, 그 밖의 경기 하나하나는 세지 않음
  const news = leagueNews(L), keep = news.filter(x => /끝!|우승|정규 시즌 끝|신기록|대기록/.test(x));
  const out = [];
  if(why === 'season'){
    out.push(`우리 팀 경기가 없는 날 ${sDays}일을 넘겼습니다. 다른 팀들이 비로 미뤄진 경기를 치렀습니다.`);
    if(days > sDays) out.push(L.phase === 'done' ? (L.post.seeds.includes(L.my) ? '포스트시즌도 끝까지 넘겼습니다.' : '우리 팀은 포스트시즌에 나가지 못해 포스트시즌도 한 번에 넘겼습니다.') : `포스트시즌에서 우리 팀 차례를 기다리며 ${days - sDays}일을 더 넘겼습니다.`);
  }
  else if(why === 'out') out.push(L.phase === 'done' ? `우리 팀은 포스트시즌에 나가지 못해 ${L.season}시즌 포스트시즌을 한 번에 넘겼습니다.` : `포스트시즌 ${days}일을 넘겼습니다.`);
  else if(why === 'minor') out.push(L.phase === 'done' ? `2군은 포스트시즌에 경기가 없어 ${L.season}시즌 포스트시즌을 한 번에 넘겼습니다.` : `포스트시즌 ${days}일을 넘겼습니다.`);
  else out.push(L.phase === 'done' ? '포스트시즌이 끝났습니다.' : `우리 팀 다음 경기 전까지 ${days}일을 넘겼습니다.`);
  out.push(...keep.slice(-6));
  if(myRes.length && why !== 'season') out.push(`우리 팀 경기: ${myRes.join(', ')}.`);
  const left = myGameToday(L);
  if(L.phase !== 'done' && left && c.where === 'team') out.push(`이제 ${left.label || '오늘 경기'}입니다. 우리 팀 경기를 직접 할 수 있습니다.`);
  out.push(...mine.filter(Boolean));
  saveLeague(); go(careerHome, via, out);
}
function careerRest(via){
  const L = CR(), out = ['몸을 추스르며 쉬었습니다.'];
  const all = leagueAdvance(L, null), mine = all.find(x => x.includes(teamName(L.my)));
  if(mine) out.push(`오늘 팀 경기: ${mine}.`);
  out.push(...careerAfterDay(L));
  saveLeague(); go(careerHome, via, out);
}
// 1군 경기를 컴퓨터가 진행하고 내 기록만 알려 줌
function careerSimDay(via, listen){
  const L = CR(), g = myGameToday(L), c = C(L); if(!g) return;
  ensureForms(myP(L));
  if(typeof wxRainDay === 'function' && wxRainDay(L, g, via)) return;   // 우천 취소 (weather.js)
  const G2 = newGame(leagueGameOpts(L, g.a, g.h, ['cpu', 'cpu'], listen ? 'detail' : 'manager', 'pitch'));
  G2.focus = c.id; G2.focusTeam = g.a === L.my ? 0 : 1;
  const mine = simMine(G2, c.id);
  const out = [`${g.label || `${L.day + 1}일째`}: ${teamName(g.a)} ${runsOf(G2.teams[0])} 대 ${runsOf(G2.teams[1])} ${teamName(g.h)}.`];
  if(listen) out.push(...(mine.length ? mine : ['오늘은 내 차례가 없었습니다.']));
  out.push(...careerGrowFromGame(L, G2, false));
  leagueAdvance(L, G2);
  out.push(...careerAfterDay(L));
  saveLeague(); go(careerHome, via, out);
}
// 새 시즌 준비 (화면 없이 계산만). 돌려주는 값: { out 말할 글, retire 은퇴 사유 또는 null }
function nextSeasonCore(L){
  const c = C(L);
  if(c.where === 'minor' || c.where === 'abroad'){ const p = c.p; p.cs = sumStats(p.cs, p.ss); p.ss = {}; p.seasons = (p.seasons || 0) + 1; p.age++; p.rookie = false; develop(L, p); }
  const rv = typeof rivalSeasonEnd === 'function' ? rivalSeasonEnd(L) : [];
  leagueNextSeason(L);
  c.minor = {}; c.fatigue = 0; c.camp = typeof CAMP_DAYS !== 'undefined' ? CAMP_DAYS : 0;   // 새 시즌 개막 전 스프링캠프
  const p = myP(L), out = [...rv, ...leagueNews(L)];
  out.unshift(`${L.season}시즌이 시작됩니다. ${p.name}, ${p.age}세가 되었습니다. 잠재력: ${CURVES[p.curve || 'normal'].name}.`, ...negotiate(L));
  if(c.gs) refreshGear(L);   // 나이에 따라 능력치가 바뀐 뒤 장비 효과를 다시 계산
  return { out, retire: p.age >= 40 ? '마흔 살이 되어 은퇴합니다.' : null };
}
function careerNextSeason(via){
  const L = CR(), r = nextSeasonCore(L);
  if(r.retire){ saveLeague(); careerRetire(via, r.retire); return; }
  saveLeague(); go(careerHome, via, r.out);
}
function careerRetire(via, why){
  const L = CR(), c = C(L), p = myP(L);
  p.cs = sumStats(p.cs, p.ss); p.ss = {}; p.seasons = (p.seasons || 0) + (L.phase === 'season' && L.day === 0 ? 0 : 1);
  const hof = hofCheck(L, p);
  const r = { name:p.name, pit:isPit(p), cs:p.cs, awards:p.awards || [] };
  c.retired = true;
  c.final = [why || `${p.name}, 은퇴를 발표했습니다.`, `${p.seasons}시즌, ${careerText(r)}.`, (p.awards || []).length ? `수상: ${p.awards.join(', ')}.` : '수상 기록은 없습니다.', hof ? '명예의 전당에 헌액되었습니다! 축하합니다!' : '명예의 전당 기준에는 조금 모자랐습니다.'];
  (L.retired ||= []).push({ id:p.id, name:p.name, team:L.my, pit:isPit(p), pos: isPit(p) ? p.role : POS[p.pos], age:p.age, seasons:p.seasons, cs:p.cs, awards:p.awards || [], hof, season:L.season });
  if(hof) (L.hof ||= []).push({ id:p.id, name:p.name, team:L.my, pit:isPit(p), cs:p.cs, awards:p.awards || [], season:L.season });
  crLog(L, `${p.name} 은퇴.${hof ? ' 명예의 전당 헌액!' : ''}`);
  if(typeof sagaEpilogue === 'function') c.final.push(...sagaEpilogue(L));   // 국가대표·해외·연인 이야기 (career-saga.js)
  if(typeof badgeCheck === 'function') badgeCheck(L);
  // 은퇴 엔딩 장면: 기자회견 → 라커룸 → 이야기 결과 → 가족 → 팬들의 함성 → 선수 생활 카드 (career-end.js). 실패하면 예전처럼 글만
  c.endSc = null;
  if(typeof retireScenes === 'function'){ try { c.endSc = retireScenes(L); retireAlbum(L); } catch(e){ console.error(e); c.endSc = null; } }
  saveLeague();
  if(c.endSc && c.endSc.length) go(() => retireScene(0), via);
  else go(careerHome, via, c.final);
}

/* ---------- 정보 · 설정 ---------- */
function careerInfoScreen(){
  const L = CR(), p = myP(L), c = C(L);
  const say = careerStatus(L).slice(0, 2);
  const list = isPit(p) ? PIT_TRAIN : BAT_TRAIN;
  say.push('성장 점수: ' + list.map(([k, , nm]) => `${nm} ${Math.round(c.pts[k] || 0)}/10`).join(', ') + '.');
  if(isPit(p)) say.push('구종: ' + (p.pitches || []).map(x => `${PITCH[x.t].name} ${x.g}`).join(', ') + '.');
  if(isPit(p)) say.push('투구폼: ' + ensureForms(p).map((x, i) => `${FORM[x.f].name}${i === 0 ? '(주 폼)' : ''} 익숙함 ${x.g}`).join(', ') + '.');
  say.push(`통산(지난 시즌까지): ${careerText({ pit:isPit(p), cs:p.cs || {} })}.`);
  if((p.awards || []).length) say.push(`수상: ${p.awards.join(', ')}.`);
  return { kind:'cr-info', q:'내 선수 정보입니다.', say, back: v => go(careerHome, v), opts:[{ n:1, t:'돌아가기', act: v => go(careerHome, v) }, { n:2, key:'log', t:'업적과 경력', act: v => go(careerLogScreen, v) }, { n:3, key:'face', t:'얼굴 꾸미기', hide: !VIEW.gfx, act: v => go(() => careerLookScreen(careerInfoScreen), v) }] };
}
function careerLogScreen(){
  const L = CR(), c = C(L);
  const say = (c.ach || []).slice(-40).map(a => `${a.season}시즌 ${a.day}일째: ${a.text}`);
  return { kind:'cr-log', q:'업적과 경력입니다.', say: say.length ? say : ['아직 기록이 없습니다.'], back: v => go(careerInfoScreen, v), opts:[{ n:1, t:'돌아가기', act: v => go(careerInfoScreen, v) }] };
}
function careerSet(){
  const L = CR();
  return { list:true, q:'은퇴와 설정입니다.', back: v => go(careerHome, v), opts:[
    { n:1, t:'은퇴하기', act: () => openDlg('은퇴하기', ['정말 은퇴할까요? 되돌릴 수 없습니다.'], [{ label:'은퇴하기', act: () => careerRetire('click') }, { label:'그만두기' }]) },
    { n:2, t:`내 차례 방식: ${L.mode === 'simple' ? '간단 모드 (공 하나씩)' : '정밀 모드'}`, act: () => { L.mode = L.mode === 'simple' ? 'detail' : 'simple'; L.unit = 'pitch'; saveLeague(); stay(`내 차례 방식: ${L.mode === 'simple' ? '간단 모드' : '정밀 모드'}`); } },
    { n:3, t:'백업 파일 내려받기', act: v => leagueExport(v) },
    { n:4, t:'백업 파일 불러오기', act: () => leagueImport() },
    { n:5, t:'새 선수 만들기', act: () => openDlg('새 선수 만들기', ['지금 선수 기록을 지우고 새 선수를 만들까요?'], [{ label:'새로 만들기', act: () => go(careerNameScreen, 'click') }, { label:'그만두기' }]) },
  ] };
}

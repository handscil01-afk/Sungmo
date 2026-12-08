'use strict';
/* ===================== 육성 이야기 모드: 메인 이야기 · 히로인과 호감도 · 특수 능력 · 시즌 목표와 도전 과제 · 국가대표 · 해외 진출 · 사람 이야기 =====================
   저장: L.career.sg = { sp 능력 포인트, aff{히로인: 호감도}, met{히로인: 만난 날}, lover, married, q[보여 줄 장면], st{메인 이야기 본 것}, ch{사람 이야기 진행},
                         goal{시즌 목표}, done[도전 과제], log[지난 이야기], nat{국가대표 대회}, medals[], date(오늘 만난 날) }
   특수 능력은 경기 계산이 바로 읽도록 선수 객체의 p.sk(이름표 배열)에 둠 (계산은 engine.js의 SKILL_FX)
   장면은 첫 화면(careerHome)에 들어올 때 큐(sg.q)에서 하나씩 꺼내 대화 창(cr-talk)으로 보여 줌 */

const SG = L => { const c = C(L); const s = c.sg ||= {}; s.sp ??= 1; s.aff ||= {}; s.met ||= {}; s.q ||= []; s.st ||= {}; s.ch ||= {}; s.done ||= []; s.log ||= []; s.medals ||= []; return s; };
const sgPick = (L, a) => a[Math.floor(rnd(L) * a.length)];
const sgDay = L => dayNo(L);
function sgLog(L, t){ const s = SG(L); s.log.push({ season:L.season, day:L.day + 1, t }); if(s.log.length > 120) s.log.shift(); }
function sgQ(L, item){ const s = SG(L); if(!s.q.some(x => x.t === item.t && x.id === item.id && x.lv === item.lv)) s.q.push(item); }

/* ---------- 등장인물 ---------- */
// who: 서 있는 사람 그림(skin-career.js의 WHO: cr-people2·cr-people3). 그림이 없는 사람은 이름 첫 글자 동그라미(ini)
const PEOPLE = {
  gm:{ n:'최정훈 단장', who:'gm' }, coach:{ n:'박태수 코치', who:'coach' }, doyun:{ n:'입단 동기 한도윤', who:'doyun' },
  senior:{ n:'강철민 선배', who:'senior' }, junho:{ n:'어린이 팬 준호', who:'junho' }, mom:{ n:'어머니', who:'mom', ini:'엄', col:'#c98a2b' },
  teacher:{ n:'고교 은사 오창석 감독님', who:'teacher', ini:'오', col:'#6b7f99' }, rookie:{ n:'신인 후배 이강', who:'rookie' }, agent:{ n:'에이전트 제임스 조', who:'agent' },
  press:{ n:'기자', who:'press' }, interp:{ n:'통역 마이크 김', who:'interp', ini:'M', col:'#3fa9ff' }, natc:{ n:'국가대표 감독', who:'natc' }, fan:{ n:'팬', who:'fan' }, mate:{ n:'동료 선수', who:'mate' },
};
const HEROES = {
  sky:  { n:'서하늘', ini:'하', col:'#ff5fa2', job:'스포츠 신문 야구 담당 기자', like:'만년필', likeCost:120, about:'밝고 당찬 성격. 특종보다 사람 이야기를 쓰고 싶어 합니다.' },
  chae: { n:'윤채원', ini:'채', col:'#17a398', job:'구단 트레이너', like:'허브차 세트', likeCost:60, about:'차분하고 꼼꼼합니다. 선수의 몸을 누구보다 먼저 알아챕니다.' },
  jiyu: { n:'한지유', ini:'지', col:'#e0a000', job:'야구장 앞 카페 「9회말」 사장', like:'귀한 원두 한 봉지', likeCost:80, about:'다정하고 손님 이름을 다 기억합니다. 야구는 잘 모르지만 늘 중계를 틀어 둡니다.' },
  seo:  { n:'민서연', ini:'서', col:'#8b5cf6', job:'응원단장', like:'새 운동화', likeCost:150, about:'목소리가 크고 웃음이 많습니다. 선수 응원가를 직접 만듭니다.' },
};
const HLV = [[0, '처음 본 사이'], [15, '아는 사이'], [35, '친구'], [55, '설레는 사이'], [75, '연인'], [100, '평생의 짝']];
const hLevel = v => { let i = 0; HLV.forEach(([t], k) => { if(v >= t) i = k; }); return i; };
const hWord = (s, id) => s.married === id ? '평생의 짝' : s.lover === id ? '연인' : HLV[Math.min(3, hLevel(s.aff[id] || 0))][1];
// 호감도 더하기: 연인이 아니면 74, 결혼 전이면 99까지. 단계가 오르면 그 단계 이야기를 큐에 넣음
function aff(L, id, n){
  const s = SG(L), h = HEROES[id]; if(!h || !s.met[id]) return '';
  const cap = s.married === id ? 100 : s.lover === id ? 99 : 74, old = s.aff[id] || 0;
  s.aff[id] = clamp(old + n, 0, Math.max(cap, old));
  const a = hLevel(old), b = hLevel(s.aff[id]);
  for(let k = a + 1; k <= Math.min(b, 3); k++) sgQ(L, { t:'hero', id, lv:k });
  return `(${h.n} 호감도 ${n >= 0 ? '+' : ''}${n}, ${s.aff[id]})`;
}
function meet(L, id){ const s = SG(L); if(s.met[id]) return; s.met[id] = sgDay(L); s.aff[id] = 5; sgQ(L, { t:'hero', id, lv:0 }); }

/* ---------- 특수 능력 ---------- */
// for: bat 타자 · pit 투수 · all 모두. trait: 포지션 특기(data.js의 TRAIT_NAME)를 더해 주는 능력. special: 이야기로만 얻음
const SKILLS = [
  { id:'clutch', n:'찬스에 강함', for:'bat', cost:2, d:'주자가 2루나 3루에 있으면 더 잘 맞힙니다.' },
  { id:'late', n:'승부사', for:'bat', cost:3, d:'7회 이후 2점 차 이내 접전에서 더 잘 맞히고 멀리 칩니다.' },
  { id:'first', n:'초구 공략', for:'bat', cost:2, d:'초구를 칠 때 잘 맞힙니다.' },
  { id:'cut', n:'끈질긴 커트', for:'bat', cost:2, d:'2스트라이크에서도 쉽게 물러나지 않습니다.' },
  { id:'power', n:'파워 히터', for:'bat', cost:3, d:'타구가 늘 조금 더 빠르고 멀리 갑니다.' },
  { id:'eagle', n:'매의 눈', for:'bat', cost:2, d:'볼에 방망이가 덜 나갑니다.' },
  { id:'lead', n:'공격 첨병', for:'bat', cost:2, d:'이닝 첫 타자로 나오면 더 잘 맞히고 볼을 잘 고릅니다.' },
  { id:'fastk', n:'빠른 공 킬러', for:'bat', cost:2, d:'직구 계열 공을 칠 때 더 잘 맞힙니다.' },
  { id:'breakk', n:'변화구 공략', for:'bat', cost:2, d:'변화구를 칠 때 더 잘 맞힙니다.' },
  { id:'t_quick', n:'번개 발', for:'bat', cost:2, trait:'quick', d:'포지션 특기 빠른 발: 베이스를 더 빨리 돕니다.' },
  { id:'t_arm', n:'레이저 송구', for:'bat', cost:2, trait:'arm', d:'포지션 특기 강한 어깨: 송구가 빨라집니다.' },
  { id:'t_range', n:'철벽 수비', for:'bat', cost:2, trait:'range', d:'포지션 특기 넓은 수비 범위: 수비할 때 더 빨리 달려갑니다.' },
  { id:'ace', n:'위기 관리', for:'pit', cost:3, d:'득점권에 주자가 있으면 공이 더 묵직해집니다.' },
  { id:'doctork', n:'닥터 K', for:'pit', cost:2, d:'2스트라이크에서 결정구가 더 날카롭습니다.' },
  { id:'iron', n:'강철 어깨', for:'pit', cost:2, d:'투구 수가 70개를 넘어도 공의 힘이 덜 떨어집니다.' },
  { id:'pinpoint', n:'정밀 제구', for:'pit', cost:3, d:'공이 겨냥한 곳에서 덜 벗어납니다.' },
  { id:'strike1', n:'초구 스트라이크', for:'pit', cost:2, d:'초구 제구가 아주 좋아집니다.' },
  { id:'closer', n:'마무리 본능', for:'pit', cost:2, d:'마지막 이닝에 공이 더 좋아집니다.' },
  { id:'heavy', n:'묵직한 공', for:'pit', cost:3, d:'맞아도 타구가 덜 뻗습니다.' },
  { id:'heart', n:'강심장', for:'all', cost:3, d:'만루에서 더 강해집니다.' },
  { id:'cheer', n:'응원의 힘', for:'all', special:true, d:'접전 막판에 응원이 들립니다. 타격과 투구가 조금 좋아집니다.' },
  { id:'nation', n:'큰 경기 체질', for:'all', special:true, d:'경기 막판에 집중력이 올라갑니다.' },
  { id:'abroad', n:'넓은 세계', for:'all', special:true, d:'해외에서 빠른 공과 큰 무대를 겪어 조금씩 다 좋아졌습니다.' },
];
const SKILL_MAX = 6;
const skillOf = id => SKILLS.find(x => x.id === id);
const skFits = (k, p) => k.for === 'all' || (k.for === 'pit') === isPit(p);
const hasSk = (p, id) => (p.sk || []).includes(id);
function giveSkill(L, id){
  const p = myP(L), k = skillOf(id); if(!p || !k || hasSk(p, id)) return '';
  if(k.trait){ p.trait = [...new Set([...(traitsOf(p) || []), k.trait])]; }
  p.sk = [...(p.sk || []), id];
  crLog(L, `특수 능력 「${k.n}」을 얻었습니다.`);
  return `특수 능력 「${k.n}」을 얻었습니다! ${k.d}`;
}
const skillText = p => (p.sk || []).map(id => (skillOf(id) || {}).n).filter(Boolean).join(', ') || '없음';
const spGive = (L, n) => { SG(L).sp += n; return `능력 포인트 ${n} 얻음 (지금 ${SG(L).sp}).`; };

/* ---------- 시즌 목표 ---------- */
const GOAL_STAT = {
  bat:[{ k:'h', n:'안타', per:1.0 }, { k:'hr', n:'홈런', per:0.14 }, { k:'rbi', n:'타점', per:0.55 }, { k:'sb', n:'도루', per:0.14 }, { k:'bb', n:'볼넷', per:0.4 }],
  sp: [{ k:'w', n:'승', per:1 / 12 }, { k:'k', n:'탈삼진', per:0.85 }, { k:'ip', n:'이닝', per:1.05 }],
  rp: [{ k:'hd', n:'홀드', per:0.12 }, { k:'k', n:'탈삼진', per:0.45 }, { k:'ip', n:'이닝', per:0.42 }],
  cl: [{ k:'sv', n:'세이브', per:0.2 }, { k:'k', n:'탈삼진', per:0.45 }, { k:'ip', n:'이닝', per:0.42 }],
};
const GOAL_TIER = [{ n:'쉬움', m:0.6, sp:1, money:200, fame:1 }, { n:'보통', m:1.0, sp:2, money:500, fame:3 }, { n:'어려움', m:1.4, sp:3, money:1000, fame:6 }];
function goalKind(p){ return !isPit(p) ? 'bat' : p.role === '선발' ? 'sp' : p.role === '마무리' ? 'cl' : 'rp'; }
const goalVal = (s, k) => k === 'ip' ? Math.floor((s.out || 0) / 3) : (s[k] || 0);
const goalText = (k, n, t) => k === 'ip' ? `${t}이닝 이상` : k === 'w' ? `${t}승 이상` : k === 'up' ? '이번 시즌 안에 1군 올라가기' : k === 'mg' ? `퓨처스리그 ${t}경기 이상 뛰기` : `${n} ${t}개 이상`;
function goalChoices(L){
  const c = C(L), p = myP(L), list = GOAL_STAT[goalKind(p)], len = L.len || 144;
  if(c.where === 'minor') return [{ k:'mg', n:'퓨처스리그 경기', tier:0, target: Math.max(3, Math.round(len * 0.12)) }, { k:'up', n:'1군 승격', tier:1, target:1 }].map(g => ({ ...g, text: goalText(g.k, g.n, g.target) }));
  const off = Math.floor(rnd(L) * list.length);
  return GOAL_TIER.map((T, i) => { const st = list[(i + off) % list.length], target = Math.max(1, Math.round(st.per * len * T.m));
    return { k:st.k, n:st.n, tier:i, target, text: goalText(st.k, st.n, target) }; });
}
function goalProgress(L){
  const s = SG(L), g = s.goal, c = C(L), p = myP(L); if(!g || g.season !== L.season) return null;
  if(g.k === 'up') return { now: c.where === 'team' ? 1 : 0, ok: c.where === 'team' };
  if(g.k === 'mg'){ const v = (c.minor || {}).g || 0; return { now:v, ok: v >= g.target || c.where === 'team' }; }
  const v = goalVal(c.where === 'minor' ? {} : p.ss || {}, g.k); return { now:v, ok: v >= g.target };
}
const goalLine = L => { const g = SG(L).goal, r = goalProgress(L); return g && r ? `시즌 목표(${GOAL_TIER[g.tier].n}): ${g.text}. 지금 ${g.k === 'up' ? (r.ok ? '달성' : '아직 2군') : `${r.now}/${g.target}`}${r.ok && !g.paid ? ', 달성!' : ''}.` : ''; };

/* ---------- 도전 과제 ---------- */
const TOT = p => sumStats(p.cs, p.ss);
const CHAL = [
  { id:'h100', n:'통산 100안타', bat:true, chk:(L, c, p) => TOT(p).h >= 100 },
  { id:'h500', n:'통산 500안타', bat:true, sp:2, chk:(L, c, p) => TOT(p).h >= 500 },
  { id:'hr30', n:'통산 30홈런', bat:true, chk:(L, c, p) => TOT(p).hr >= 30 },
  { id:'hr100', n:'통산 100홈런', bat:true, sp:2, chk:(L, c, p) => TOT(p).hr >= 100 },
  { id:'sb50', n:'통산 50도루', bat:true, chk:(L, c, p) => TOT(p).sb >= 50 },
  { id:'g4h', n:'한 경기 4안타', bat:true, chk:(L, c, p, x) => x.ln && x.ln.bat && !x.minor && x.ln.st.h >= 4 },
  { id:'g2hr', n:'한 경기 2홈런', bat:true, chk:(L, c, p, x) => x.ln && x.ln.bat && !x.minor && x.ln.st.hr >= 2 },
  { id:'g5rbi', n:'한 경기 5타점', bat:true, chk:(L, c, p, x) => x.ln && x.ln.bat && !x.minor && x.ln.st.rbi >= 5 },
  { id:'w1', n:'1군 첫 승리', pit:true, chk:(L, c, p) => TOT(p).w >= 1 },
  { id:'w50', n:'통산 50승', pit:true, sp:2, chk:(L, c, p) => TOT(p).w >= 50 },
  { id:'sv50', n:'통산 50세이브', pit:true, chk:(L, c, p) => TOT(p).sv >= 50 },
  { id:'k10', n:'한 경기 탈삼진 10개', pit:true, chk:(L, c, p, x) => x.ln && x.ln.pit && !x.minor && x.ln.st.k >= 10 },
  { id:'shut', n:'완봉승', pit:true, sp:2, chk:(L, c, p, x) => x.ln && x.ln.pit && !x.minor && x.ln.st.r === 0 && x.ln.st.out >= (L.inn || 9) * 3 },
  { id:'k500', n:'통산 탈삼진 500개', pit:true, sp:2, chk:(L, c, p) => TOT(p).k >= 500 },
  { id:'fame50', n:'인기 50', chk:(L, c) => (c.fame || 0) >= 50 },
  { id:'fame150', n:'인기 150', sp:2, chk:(L, c) => (c.fame || 0) >= 150 },
  { id:'rich', n:'가진 돈 10억 원', chk:(L, c) => (c.money || 0) >= 100000 },
  { id:'lover', n:'연인이 생김', chk:(L, c, p, x, s) => !!s.lover },
  { id:'wed', n:'결혼', sp:2, chk:(L, c, p, x, s) => !!s.married },
  { id:'allf', n:'네 사람 모두와 친구', chk:(L, c, p, x, s) => Object.keys(HEROES).every(id => (s.aff[id] || 0) >= 35) },
  { id:'natc', n:'국가대표 발탁', chk:(L, c, p, x, s) => s.medals.length > 0 },
  { id:'gold', n:'국제 대회 금메달', sp:2, chk:(L, c, p, x, s) => s.medals.some(m => m.m === 'gold') },
  { id:'abr', n:'해외 진출', chk:(L, c) => !!c.abT },
  { id:'abok', n:'해외에서 성공한 시즌', sp:2, chk:(L, c) => !!c.abWin },
  { id:'rv3', n:'라이벌에게 세 번 이김', chk:(L, c) => (c.rivalWins || 0) >= 3 },
  { id:'champ', n:'한국시리즈 우승', sp:2, chk:L => L.phase === 'done' && L.champ === L.my && C(L).where === 'team' },
  { id:'mvp', n:'시즌 MVP', sp:2, chk:(L, c, p) => (p.awards || []).some(a => /MVP/.test(a)) },
  { id:'goal3', n:'시즌 목표 세 번 달성', chk:(L, c, p, x, s) => (s.goalWins || 0) >= 3 },
  { id:'story', n:'사람 이야기 다섯 개 끝까지', chk:(L, c, p, x, s) => Object.values(s.ch).filter(v => v.done).length >= 5 },
];
function chalCheck(L, x){
  const c = C(L), p = myP(L), s = SG(L), out = []; if(!p) return out;
  CHAL.forEach(ch => {
    if(s.done.includes(ch.id) || (ch.bat && isPit(p)) || (ch.pit && !isPit(p))) return;
    let ok = false; try { ok = !!ch.chk(L, c, p, x || {}, s); } catch(e){ ok = false; }
    if(!ok) return;
    s.done.push(ch.id); c.money = (c.money || 0) + 100;
    out.push(`도전 과제 달성: ${ch.n}! ${spGive(L, ch.sp || 1)} 상금 ${won(100)}.`);
    crLog(L, `도전 과제 달성: ${ch.n}.`);
  });
  return out;
}

/* ---------- 히로인 장면 ----------
   lv 0 처음 만남 · 1 아는 사이 · 2 친구 · 3 설레는 사이. 선택지: [글, (L, c, p) => 말할 줄들] */
const up1 = (p, n = 1) => { p.cond = clamp((p.cond || 0) + n, -2, 2); return `컨디션 ${COND[p.cond]}.`; };
const HSC = {
  sky:[
    { text:'안녕하세요! 스포츠 신문 야구 담당 서하늘 기자예요. 이번에 신인 선수 특집을 쓰는데, 짧게 인터뷰해도 될까요?', more:['수첩을 든 기자가 환하게 웃으며 녹음기를 내밉니다.'], opts:[
      ['성실하게 하나하나 답하기', L => [aff(L, 'sky', 5), '기사가 제법 크게 났습니다. 인기 1.', (C(L).fame++, '')]],
      ['농담으로 분위기 풀기', L => rnd(L) < 0.6 ? ['서하늘이 소리 내어 웃습니다. "기사에 그대로 써도 돼요?"', aff(L, 'sky', 8)] : ['농담이 조금 썰렁했습니다. 서하늘이 어색하게 웃습니다.', aff(L, 'sky', 2)]],
      ['바쁘다며 짧게 끝내기', L => ['짧은 인터뷰가 끝났습니다.', aff(L, 'sky', 1)]]] },
    { text:'저기… 지난 기사에 선수님 기록을 잘못 썼어요. 정정 기사는 냈는데, 정말 미안해요.', more:['서하늘이 고개를 푹 숙입니다.'], opts:[
      ['괜찮다고 웃어 주기', L => ['"다음엔 제가 더 잘 쳐서 고칠 일 없게 할게요." 서하늘이 마음을 놓습니다.', aff(L, 'sky', 6)]],
      ['커피 한 잔 사라고 하기', L => ['"그럼 사과의 뜻으로 커피 살게요. 진짜로요!" 다음에 커피를 마시기로 했습니다.', aff(L, 'sky', 8)]],
      ['다음엔 제대로 써 달라고 장난스럽게 말하기', L => ['"네, 선수님 기록은 세 번씩 확인할게요!"', aff(L, 'sky', 4)]]] },
    { text:'이번 달에 특종을 못 하면 다른 부서로 옮겨야 한대요. 야구 기사가 제일 좋은데…', more:['늦은 밤 기자실 앞, 서하늘이 식은 커피를 들고 있습니다.'], opts:[
      ['단독 인터뷰를 주기', (L, c) => { c.fame += 2; trustAdd(L, -1); return ['"정말요? 고마워요!" 단독 기사가 1면에 실렸습니다. 인기 2. 감독은 조금 못마땅해합니다.', aff(L, 'sky', 10)]; }],
      ['힘내라고 응원하기', L => ['"서하늘 기자 기사는 제가 제일 먼저 읽어요." 서하늘이 웃습니다.', aff(L, 'sky', 5)]],
      ['야구 말고 다른 이야기로 기분 풀어 주기', L => ['좋아하는 영화 이야기로 한참 웃었습니다.', aff(L, 'sky', 7)]]] },
    { text:'기자 말고, 그냥 서하늘로 물어봐도 돼요? 야구 말고 좋아하는 게 뭐예요?', more:['경기가 끝난 야구장 위로 별이 떴습니다.'], opts:[
      ['"요즘은 하늘 씨랑 이야기하는 거요."', L => ['서하늘의 얼굴이 빨개집니다. "그거… 기사에는 안 쓸게요."', aff(L, 'sky', 12)]],
      ['"밤하늘 보는 거요."', L => ['"제 이름이 하늘인 건 알죠?" 서하늘이 장난스럽게 웃습니다.', aff(L, 'sky', 8)]],
      ['얼버무리기', L => ['어색한 침묵이 흘렀습니다.', aff(L, 'sky', 3)]]] },
  ],
  chae:[
    { text:'몸 상태 확인하러 왔어요. 구단 트레이너 윤채원입니다. 어깨가 조금 뭉쳤네요. 무리하지 마세요.', more:['트레이너가 손으로 어깨를 꾹 눌러 봅니다.'], opts:[
      ['고맙다고 인사하기', L => ['"아프면 참지 말고 바로 와요." 윤채원이 고개를 끄덕입니다.', aff(L, 'chae', 5)]],
      ['어디가 안 좋은지 꼼꼼히 묻기', (L, c) => { addFatigue(c, -10); return ['윤채원이 스트레칭 방법을 자세히 알려 줍니다. 피로가 조금 풀렸습니다.', aff(L, 'chae', 7)]; }],
      ['괜찮다고 버티기', L => ['윤채원이 고개를 젓습니다. "그런 선수가 제일 먼저 다쳐요."', aff(L, 'chae', 1)]]] },
    { text:'아직 안 들어갔어요? 이 시간까지 혼자 스윙하는 선수는 처음 봐요.', more:['불 꺼진 훈련장에 윤채원이 구급 가방을 들고 들어옵니다.'], opts:[
      ['같이 스트레칭을 부탁하기', (L, c) => { addFatigue(c, -12); return ['"하나, 둘…" 윤채원이 숫자를 세어 줍니다. 피로가 풀렸습니다.', aff(L, 'chae', 7)]; }],
      ['조금만 더 하겠다고 하기', (L, c, p) => { const k = sgPick(L, statKeys(p)); return ['"딱 열 번만이에요." 윤채원이 옆에서 지켜봅니다.', ...grow(L, k, 4), aff(L, 'chae', 3)]; }],
      ['같이 야식 먹자고 하기', L => ['편의점 라면을 나눠 먹었습니다. "선수가 이런 거 먹으면 안 되는데…" 하면서도 웃습니다.', aff(L, 'chae', 6)]]] },
    { text:'다음 주에 스포츠 재활 전문 자격 시험이 있어요. 떨려서 잠이 안 와요.', more:['윤채원이 두꺼운 책을 끌어안고 있습니다.'], opts:[
      ['시험 문제를 같이 외워 주기', (L, c) => { addFatigue(c, 10); return ['밤늦게까지 문제를 읽어 주었습니다. 조금 피곤하지만 뿌듯합니다.', aff(L, 'chae', 9)]; }],
      ['합격 기원 선물 주기 (50만 원)', (L, c) => { if((c.money || 0) < 50) return ['돈이 모자라 마음만 전했습니다.', aff(L, 'chae', 4)]; c.money -= 50; return ['합격 엿과 볼펜을 건넸습니다. "이거 쓰면 붙을 것 같아요."', aff(L, 'chae', 8)]; }],
      ['"채원 씨는 이미 최고 트레이너예요."', L => ['윤채원이 작게 웃습니다. "그 말, 시험장까지 들고 갈게요."', aff(L, 'chae', 6)]]] },
    { text:'다른 구단에서 수석 트레이너로 오라는 제의를 받았어요. 어떻게 생각해요?', more:['윤채원이 대답을 기다리며 바닥만 봅니다.'], opts:[
      ['"가지 마요."', L => ['윤채원이 고개를 듭니다. "…그 말 기다렸어요." 제의를 거절하기로 했답니다.', aff(L, 'chae', 12)]],
      ['"채원 씨 꿈이라면 응원할게요."', L => ['"그렇게 말해 주니까 오히려 여기 있고 싶어지네요." 윤채원은 팀에 남기로 했습니다.', aff(L, 'chae', 9)]],
      ['"제가 정할 일은 아니죠."', L => ['"…그렇죠." 윤채원이 조금 서운해 보입니다.', aff(L, 'chae', 2)]]] },
  ],
  jiyu:[
    { text:'어서 오세요, 「9회말」입니다! 어? 혹시 우리 팀 선수 맞죠? 첫 잔은 서비스예요.', more:['야구장 앞 작은 카페. 벽에 팀 깃발과 오래된 사인볼이 걸려 있습니다.'], opts:[
      ['고맙게 받기', L => ['따뜻한 라테에 하트가 그려져 있습니다.', aff(L, 'jiyu', 5)]],
      ['단골이 되겠다고 약속하기', L => ['"그럼 선수님 자리 하나 비워 둘게요. 창가 자리!"', aff(L, 'jiyu', 7)]],
      ['그래도 돈은 꼭 내고 가기', L => ['"정직한 선수네요." 한지유가 영수증 뒤에 웃는 얼굴을 그려 줍니다.', aff(L, 'jiyu', 4)]]] },
    { text:'우산 없죠? 이거 써요. 저는 가게에 하나 더 있어요.', more:['갑자기 비가 쏟아지는 저녁, 한지유가 가게 문을 닫다가 우산을 내밉니다.'], opts:[
      ['같이 쓰고 집까지 데려다주기', L => ['작은 우산 아래로 어깨가 젖었지만 기분은 좋습니다.', aff(L, 'jiyu', 8)]],
      ['고맙게 빌리고 다음 날 돌려주기', L => ['다음 날 우산과 함께 과자 한 상자를 건넸습니다.', aff(L, 'jiyu', 5)]],
      ['괜찮다며 뛰어가기', (L, c, p) => { if(rnd(L) < 0.4){ p.cond = Math.max(-2, p.cond - 1); return ['비를 맞아 감기 기운이 있습니다.', aff(L, 'jiyu', 2)]; } return ['한지유가 뒤에서 "조심해요!" 하고 외칩니다.', aff(L, 'jiyu', 2)]; }]] },
    { text:'근처에 큰 프랜차이즈 카페가 생겨서 손님이 많이 줄었어요. 이러다 문 닫을까 봐 걱정이에요.', more:['텅 빈 카페에 커피 머신 소리만 들립니다.'], opts:[
      ['동료들을 데리고 와서 단골로 만들기', L => { matesAdd(L, 2); return ['선수들이 몰려와 가게가 북적입니다. "오늘 매출 신기록이에요!" (동료 관계 +2)', aff(L, 'jiyu', 9)]; }],
      ['SNS에 가게 사진 올리기', (L, c) => { c.fame += 1; return ['팬들이 "그 선수 단골 카페"를 찾아오기 시작했습니다. 인기 1.', aff(L, 'jiyu', 7)]; }],
      ['가게 새 단장 비용 보태기 (300만 원)', (L, c) => { if((c.money || 0) < 300) return ['돈이 모자라 마음만 전했습니다. 그래도 한지유는 고마워합니다.', aff(L, 'jiyu', 4)]; c.money -= 300; return ['"이 돈은 꼭 갚을게요. 커피로라도!" 한지유의 눈가가 촉촉합니다.', aff(L, 'jiyu', 10)]; }]] },
    { text:'오늘 가게 2주년이에요. 첫 손님이 누군지 알아요? 바로 당신이에요.', more:['한지유가 조그만 케이크에 초를 꽂습니다.'], opts:[
      ['꽃다발 건네기 (30만 원)', (L, c) => { c.money = Math.max(0, (c.money || 0) - 30); return ['"꽃 받은 거 정말 오랜만이에요." 한지유가 꽃에 얼굴을 묻습니다.', aff(L, 'jiyu', 12)]; }],
      ['기념 사인 액자를 만들어 주기', L => ['"이건 가게 제일 좋은 자리에 걸 거예요."', aff(L, 'jiyu', 10)]],
      ['"벌써 2년이에요?" 하고 웃기', L => ['함께 초를 불었습니다.', aff(L, 'jiyu', 5)]]] },
  ],
  seo:[
    { text:'오늘 1군 첫 경기죠? 응원단장 민서연이에요! 선수님 응원가가 아직 없던데, 제가 하나 만들어 드릴게요!', more:['단상에서 내려온 응원단장이 손을 흔듭니다.'], opts:[
      ['신나게 부탁하기', L => ['"좋아요, 관중석이 들썩이게 만들 거예요!"', aff(L, 'seo', 7)]],
      ['쑥스러워하기', L => ['"부끄러워하는 거 귀엽네요. 그래도 만들 거예요!"', aff(L, 'seo', 4)]],
      ['응원가보다 실력으로 보여 주겠다고 하기', (L, c, p) => ['"멋있다! 그 말 그대로 가사에 넣을게요."', up1(p), aff(L, 'seo', 3)]]] },
    { text:'응원가 완성! 한번 들어 볼래요? 짝짝짝 짝짝, 날려라 날려라!', more:['민서연이 율동까지 하며 노래를 부릅니다.'], opts:[
      ['따라 부르기', L => ['둘이 함께 부르자 지나가던 팬들이 박수를 칩니다.', aff(L, 'seo', 8)]],
      ['크게 박수 치기', L => ['"반응 좋다! 이번 주 홈경기부터 바로 써요."', aff(L, 'seo', 5)]],
      ['가사 한 줄 고치자고 하기', L => ['민서연이 웃으며 받아 적습니다. "작사가 데뷔 축하해요."', aff(L, 'seo', 4)]]] },
    { text:'오늘 응원하다가 단상에서 넘어졌어요… 관중들 다 봤겠죠?', more:['민서연이 무릎에 밴드를 붙이고 시무룩하게 앉아 있습니다.'], opts:[
      ['"저도 오늘 삼진 세 개 먹었어요."', L => ['민서연이 피식 웃습니다. "우리 오늘 같이 망했네요."', aff(L, 'seo', 9)]],
      ['"넘어진 것도 응원이었어요. 다들 웃었잖아요."', L => ['"그건 위로 맞죠?"', aff(L, 'seo', 6)]],
      ['"다음 경기 안타로 갚을게요."', (L, c, p) => ['"약속했어요!" 민서연이 새끼손가락을 내밉니다.', up1(p), aff(L, 'seo', 7)]]] },
    { text:'부모님이 이제 제대로 된 직장 구하래요. 응원 그만둘까 봐요.', more:['텅 빈 관중석에서 민서연이 응원 수건을 접고 있습니다.'], opts:[
      ['"서연 씨 응원이 없으면 못 쳐요."', L => ['"…진짜요?" 민서연이 응원 수건을 다시 폅니다. "그럼 조금만 더 해 볼게요."', aff(L, 'seo', 12)]],
      ['"하고 싶은 걸 해요. 그게 제일 멋있어요."', L => ['민서연이 오래 생각하더니 고개를 끄덕입니다.', aff(L, 'seo', 8)]],
      ['조용히 들어 주기', L => ['한참 이야기를 들어 주었습니다. "들어 줘서 고마워요."', aff(L, 'seo', 7)]]] },
  ],
};
// 고백·청혼 대사
const HLOVE = {
  sky:['"제가 먼저 하려고 했는데… 좋아요. 이건 제 인생 최고의 특종이에요."', '"평생 당신 이야기만 쓸게요. 네, 결혼해요."'],
  chae:['"선수 몸 상태는 제가 제일 잘 안다고 했죠. 마음도요. …좋아요."', '"앞으로 다치면 남편이라고 더 혼낼 거예요. 네, 좋아요."'],
  jiyu:['"창가 자리, 이제 진짜 당신 자리예요."', '"가게 이름을 바꿀까 봐요. 「연장전」으로. 평생 같이 가자는 뜻이에요."'],
  seo:['"관중 앞에서 고백하는 건 반칙이에요… 그래도 좋아요!"', '"응원가 마지막 줄을 바꿔야겠네요. 내 사람, 영원히!"'],
};
// 연인이 되면 생기는 효과
// 호감도 단계별 도움: [없음, 친구(35), 설레는 사이(55), 연인·짝]. 히로인마다 돕는 쪽이 다름
const HBUFF = {
  sky:['', '활약한 날, 서하늘의 기사로 인기가 오를 때가 있습니다.', '활약한 날 인기가 자주 오르고, 가끔 인터뷰 사례금을 받습니다.', '활약할 때마다 기사가 실려 인기가 오르고, 가끔 사례금을 받습니다.'],
  chae:['', '윤채원이 몸을 챙겨 줘서 날마다 피로가 조금 더 풀립니다.', '날마다 피로가 더 풀리고, 부상이 가끔 하루 빨리 낫습니다.', '피로가 많이 덜 쌓이고, 부상이 날마다 더 빨리 낫습니다.'],
  jiyu:['', '한지유의 커피 덕분에 가끔 컨디션이 좋아집니다.', '컨디션이 자주 좋아집니다.', '컨디션이 자주 좋아지고, 날마다 피로도 더 풀립니다.'],
  seo:['', '민서연의 응원 덕분에 훈련 성장 효과가 10% 커집니다.', '훈련 성장 효과가 20% 커집니다.', '훈련 성장 효과가 30% 커지고, 특수 능력 「응원의 힘」을 얻습니다.'],
};
const HPERK = Object.fromEntries(Object.entries(HBUFF).map(([k, v]) => [k, v[3]]));
function heroTier(L, id){
  const s = SG(L); if(!s.met[id]) return 0;
  if(s.lover === id || s.married === id) return 3;
  const lv = hLevel(s.aff[id] || 0); return lv >= 3 ? 2 : lv >= 2 ? 1 : 0;
}
// 훈련 성장 배수 (career.js trainDay)
const heroTrainMul = L => 1 + 0.1 * heroTier(L, 'seo');
const HTALK = {
  sky:['요즘 기사 쓰느라 밤을 새운대요. 응원한다고 했더니 힘이 난다고 합니다.', '다음 시즌 예상 기사에 내 이름을 제일 먼저 썼다고 몰래 알려 줍니다.', '취재 수첩 맨 뒤에 내 기록을 따로 적어 두고 있었습니다.'],
  chae:['스트레칭 순서를 새로 짜 왔다며 종이를 건넵니다.', '쉬는 날에는 꽃시장에 간다고 합니다. 다음에 같이 가자고 했습니다.', '"오늘은 표정이 밝네요. 몸도 가벼워 보여요."'],
  jiyu:['새로 만든 메뉴 이름을 내 등번호로 지었답니다.', '야구 규칙을 공부 중이라며 "인필드 플라이"가 뭐냐고 묻습니다.', '가게 단골 할머니가 내 팬이라고 합니다.'],
  seo:['응원단 연습 영상을 보여 주며 어떤 동작이 제일 멋지냐고 묻습니다.', '목이 쉬었는데도 웃음소리는 여전히 큽니다.', '"오늘 몇 번째 타석에서 칠 거예요? 미리 알려 주면 그때 제일 크게 할게요!"'],
};
const HDATE = {
  sky:['한강 공원에서 자전거를 탔습니다.', '작은 영화관에서 오래된 야구 영화를 봤습니다.', '서점에서 서로에게 책을 한 권씩 골라 주었습니다.'],
  chae:['꽃시장을 걷다가 작은 화분을 샀습니다.', '산책로를 천천히 걸으며 이야기를 나눴습니다.', '조용한 찻집에서 허브차를 마셨습니다.'],
  jiyu:['문 닫은 카페에서 둘만의 커피 수업을 했습니다.', '바닷가 마을로 원두 가게를 구경하러 갔습니다.', '야시장에서 떡볶이를 나눠 먹었습니다.'],
  seo:['노래방에서 응원가 메들리를 불렀습니다.', '놀이공원에서 롤러코스터를 세 번 탔습니다.', '야구 배팅 센터에서 내기를 했다가 졌습니다.'],
};
// 히로인 장면을 대화 창으로
// 장면 일러스트(img/cg-*.jpg): 첫 만남 · 고백 · 결혼(추억 모음). 본 것은 s.cg에 기록해 추억 앨범에서 다시 봄
const CG = { meet:['첫 만남', 'meet'], love:['고백', 'love'], wed:['추억 모음', 'all'] };
const cgUrl = (id, k) => `img/cg-${id}-${CG[k][1]}.jpg`;
function cgSeen(L, id, k){ const s = SG(L); s.cg ||= {}; (s.cg[id] ||= []).includes(k) || s.cg[id].push(k); return cgUrl(id, k); }
function heroScene(L, id, lv){
  const h = HEROES[id], d = HSC[id][lv], s = SG(L);
  if(!d) return null;
  if(lv > 0 && hLevel(s.aff[id] || 0) < lv) return null;
  return { who:'h', name:h.n, ini:h.ini, col:h.col, heroine:id, full: lv === 3, cg: lv === 0 ? cgSeen(L, id, 'meet') : null, title: lv ? `${h.n}: ${HLV[lv][1]}` : `${josa(h.n, '과', '와')}의 첫 만남`,
    text:d.text, more:[...(lv ? [`(${HLV[lv][1]})`] : [`${h.job}. ${h.about}`]), ...d.more], opts:d.opts };
}

/* ---------- 메인 이야기 ----------
   when이 참이 되면 한 번 큐에 들어감. 장면: { who/name(PEOPLE), text, more, opts } */
const P_ = (k, o) => ({ who: PEOPLE[k].who, name: PEOPLE[k].n, ini: PEOPLE[k].ini, col: PEOPLE[k].col, ...o });
const STORY = [
  { id:'intro', n:'입단식', when: () => true, scene:(L, c, p) => P_('gm', {
    text:`${teamInfo(L.my).name}에 온 걸 환영하네, ${p.name}. 자네를 뽑자고 끝까지 우긴 사람이 나일세. 실망시키지 말게.`,
    more:['입단식 무대 아래 기자들의 카메라가 번쩍입니다. 옆자리의 입단 동기 한도윤이 긴장한 얼굴로 손을 내밉니다.', '단장이 마지막으로 묻습니다. "자네 각오를 한마디로 말해 보게."'], opts:[
      ['"리그 최고의 선수가 되겠습니다."', (L, c) => { c.fame += 2; return ['당찬 각오가 기사 제목이 되었습니다. 인기 2.', spGive(L, 1)]; }],
      ['"팀이 이기는 데 무엇이든 하겠습니다."', L => { trustAdd(L, 4); return ['감독이 흐뭇하게 고개를 끄덕입니다. (감독 신뢰도 +4)', spGive(L, 1)]; }],
      ['"야구를 즐기겠습니다. 팬들도 즐겁게요."', (L, c, p) => [`도윤이 피식 웃습니다. 긴장이 풀렸습니다. ${up1(p)}`, spGive(L, 1)]]] }) },
  { id:'call', n:'첫 1군', when:(L, c) => c.where === 'team', scene:(L, c, p) => P_('coach', {
    text:`올라왔으면 버텨라, ${p.name}. 1군은 올라오는 것보다 남는 게 훨씬 어렵다.`,
    more:['처음 들어선 1군 라커룸. 내 이름이 적힌 사물함과 새 유니폼이 걸려 있습니다.'], opts:[
      ['"끝까지 남겠습니다."', L => { trustAdd(L, 3); return ['코치가 어깨를 툭 칩니다. (감독 신뢰도 +3)', spGive(L, 1)]; }],
      ['유니폼을 한참 바라보기', (L, c, p) => [`부모님 얼굴이 떠오릅니다. ${up1(p, 2)}`, spGive(L, 1)]]] }) },
  { id:'down', n:'시련', when:(L, c) => !!c.downUntil || !!c.warned, scene:(L, c, p) => P_('coach', {
    text:'야구는 실패의 운동이다. 열 번 중에 일곱 번 실패해도 최고 소리를 듣지. 문제는 그다음이야.',
    more:['감독의 경고를 받은 날 밤, 박태수 코치가 빈 더그아웃으로 불렀습니다.'], opts:[
      ['"다시 기본부터 하겠습니다."', (L, c, p) => ['코치와 함께 밤늦게까지 기본기를 다졌습니다.', ...grow(L, sgPick(L, statKeys(p)), 8)]],
      ['"제가 뭘 잘못하고 있나요?"', L => { trustAdd(L, 3); return ['코치가 영상을 보여 주며 버릇 하나를 짚어 줍니다. (감독 신뢰도 +3)', spGive(L, 1)]; }],
      ['말없이 고개 숙이기', (L, c, p) => [`"고개 들어. 내일 또 경기 있다." ${up1(p)}`]]] }) },
  { id:'hurt', n:'부상', when:(L, c) => (c.hurt || 0) >= 4, scene:(L, c, p) => {
    meet(L, 'chae'); return { who:'h', name:HEROES.chae.n, ini:HEROES.chae.ini, col:HEROES.chae.col,
    text:'조급해하면 더 오래 걸려요. 지금은 몸이 하는 말을 들어야 할 때예요.', more:[`부상으로 ${c.hurt}일을 쉬어야 합니다. 재활실에서 트레이너 윤채원이 계획표를 내밉니다.`], opts:[
      ['계획표대로 차근차근 재활하기', (L, c) => { c.hurt = Math.max(1, c.hurt - 2); return ['꼼꼼한 재활 덕분에 회복이 이틀 빨라졌습니다.', aff(L, 'chae', 4)]; }],
      ['몰래 훈련하다 들키기', (L, c, p) => rnd(L) < 0.5 ? ['"진짜 말 안 듣네요!" 그래도 상체 훈련은 했습니다.', ...grow(L, sgPick(L, statKeys(p)), 4), aff(L, 'chae', -2)] : [`무리하다 회복이 하루 늦어졌습니다.`, (c.hurt++, aff(L, 'chae', -3))]],
      ['마음 편히 쉬기', (L, c, p) => [`오랜만에 푹 잤습니다. ${up1(p)}`, aff(L, 'chae', 2)]]] }; } },
  { id:'star', n:'주전 확정', when:(L, c) => c.where === 'team' && trustInit(c).trust >= 75, scene:(L, c, p) => P_('gm', {
    text:`감독이 자네를 이번 시즌 붙박이 ${isPit(p) ? '투수' : '주전'}로 쓰겠다더군. 이제 자네는 이 팀의 얼굴이야.`,
    more:['구단 사무실 벽에 새 포스터가 붙었습니다. 한가운데 내 얼굴이 있습니다.'], opts:[
      ['"책임감을 갖고 뛰겠습니다."', L => { trustAdd(L, 2); return ['(감독 신뢰도 +2)', spGive(L, 2)]; }],
      ['"포스터 사진, 다시 찍으면 안 돼요?"', (L, c) => { c.fame += 3; return ['단장이 크게 웃습니다. 포스터는 그대로 붙었고 팬들 사이에서 화제가 되었습니다. 인기 3.', spGive(L, 2)]; }]] }) },
  { id:'champ', n:'우승', when:(L, c) => L.phase === 'done' && L.champ === L.my && c.where === 'team', scene:(L, c, p) => P_('mate', {
    text:'우리가… 우리가 우승이야!', more:['마지막 아웃 카운트가 올라가자 모두 마운드로 달려 나갑니다. 하늘에서 꽃가루가 쏟아집니다.'], opts:[
      ['동료들과 뒤엉켜 소리 지르기', L => { matesAdd(L, 5); return ['(동료 관계 +5)', spGive(L, 2)]; }],
      ['관중석의 가족을 찾아 손 흔들기', (L, c) => { c.fame += 4; return ['중계 카메라가 그 장면을 잡았습니다. 인기 4.', spGive(L, 2)]; }]] }) },
  { id:'age30', n:'서른', when:(L, c, p) => p.age >= 30, scene:(L, c, p) => P_('senior', {
    text:'서른이다. 이제 몸이 예전 같지 않을 거다. 대신 머리로 하는 야구가 시작되지.',
    more:['은퇴한 강철민 선배가 오랜만에 야구장에 찾아왔습니다.'], opts:[
      ['"머리로 하는 야구, 가르쳐 주세요."', L => ['선배와 경기 영상을 밤새 돌려 봤습니다.', spGive(L, 2)]],
      ['"아직 몸으로도 할 수 있어요."', (L, c, p) => ['"그 고집이 너답다." 선배가 웃습니다.', up1(p, 2), spGive(L, 1)]]] }) },
  { id:'age35', n:'마지막 불꽃', when:(L, c, p) => p.age >= 35, scene:(L, c, p) => P_('gm', {
    text:'구단은 자네가 원할 때까지 뛰게 해 줄 걸세. 다만 언젠가는 내려놓을 때를 정해야 하네.',
    more:['훈련장 계단을 오르는데 무릎이 먼저 대답합니다. 그래도 공 소리는 여전히 좋습니다.'], opts:[
      ['"아직 보여 드릴 게 남았습니다."', (L, c, p) => [`마음을 다잡았습니다. ${up1(p, 2)}`, spGive(L, 1)]],
      ['"후배들에게 남길 걸 생각하겠습니다."', L => { matesAdd(L, 6); return ['라커룸 분위기가 따뜻해졌습니다. (동료 관계 +6)', spGive(L, 1)]; }]] }) },
];

/* ---------- 사람 이야기 (여러 날에 걸쳐 이어짐) ----------
   steps[k]: { wait 앞 단계 뒤 기다리는 날, when 조건, timeout 조건 없이 넘어가는 날, scene(L, c, p, st) } · scene이 null이면 이야기가 끝남 */
const fl = (st, k, v) => { (st.f ||= {})[k] = v; };
const CHAINS = [
  { id:'junho', n:'병원의 소년', ok:(L, c) => c.where === 'team', steps:[
    { wait:0, scene:(L, c, p, st) => P_('junho', { text:`형, 저 준호예요. 수술 받기 전에 형이 ${isPit(p) ? '이기는 경기' : '홈런 치는 거'} 꼭 보고 싶어요.`,
      more:['어린이 병동 위문 행사. 링거를 꽂은 아이가 모자를 꼭 쥐고 수줍게 다가옵니다.'], opts:[
        ['"다음 경기에서 꼭 보여 줄게."', () => { fl(st, 'promise', 1); return ['준호의 눈이 반짝입니다. 약속을 지켜야 합니다.']; }],
        ['사인볼과 모자를 선물하기', (L, c) => { c.fame += 1; return ['준호가 모자를 바로 써 봅니다. 인기 1.']; }],
        ['"수술 잘 받으면 야구장에 초대할게."', () => { fl(st, 'invite', 1); return ['준호가 새끼손가락을 내밉니다.']; }]] }) },
    { wait:1, when:(L, c, p, st) => !(st.f || {}).promise || (st.f || {}).hit, timeout:12, scene:(L, c, p, st) => (st.f || {}).hit
      ? P_('junho', { text:'형! 진짜 했어요! 병실에서 다 같이 소리 질렀어요. 저 수술 잘 받을게요!', more:['병원에서 영상 편지가 왔습니다.'], opts:[
          ['영상 답장 보내기', (L, c) => { c.fame += 3; return ['영상이 알려져 많은 사람이 준호를 응원합니다. 인기 3.']; }],
          ['쉬는 날 병원에 찾아가기', (L, c, p) => [`준호와 병실에서 캐치볼 흉내를 냈습니다. ${up1(p, 2)}`]]] })
      : P_('mom', { name:'준호 어머니', text:'준호가 선수님 경기를 보면서 힘을 냈어요. 수술은 잘 끝났습니다. 고맙습니다.', more:['병원에서 편지 한 통이 왔습니다.'], opts:[['다행이라고 답장하기', () => ['마음이 놓입니다.']]] }) },
    { wait:25, scene:(L, c, p) => P_('junho', { text:'형! 저 다 나았어요! 오늘은 관중석에서 응원할게요!', more:['관중석에 낯익은 모자를 쓴 소년이 보입니다. 준호가 건강해져서 야구장에 왔습니다.'], opts:[
      ['구단에 시구를 부탁하기', (L, c) => { c.fame += 4; return ['준호의 시구가 오늘 경기 최고의 장면이 되었습니다. 인기 4.', spGive(L, 1)]; }],
      ['오늘 쓴 배트에 사인해 선물하기', (L, c, p) => ['준호가 배트를 안고 놓지 않습니다.', up1(p, 2), spGive(L, 1)]]] }) }] },
  { id:'doyun', n:'입단 동기', ok:(L, c, p, s) => !!s.st.intro && L.day >= 12, steps:[
    { wait:0, scene:(L, c, p, st) => P_('doyun', { text:'2군에서만 벌써 몇 년째야. 이제 그만둘까 봐.', more:['동기 한도윤이 숙소에서 짐을 싸고 있습니다.'], opts:[
      ['"같이 야간 특훈 하자. 딱 한 달만."', (L, c) => { fl(st, 'h', 2); addFatigue(c, 15); matesAdd(L, 3); return ['둘이서 밤마다 배팅 케이지에 불을 켰습니다. 조금 피곤합니다. (동료 관계 +3)']; }],
      ['"다른 길도 괜찮아." 현실적으로 조언하기', () => { fl(st, 'h', 1); return ['도윤이 오래 생각에 잠깁니다.']; }],
      ['"네가 정할 일이야."', () => { fl(st, 'h', 0); return ['도윤이 쓸쓸하게 웃습니다.']; }]] }) },
    { wait:20, scene:(L, c, p, st) => { const h = (st.f || {}).h || 0;
      if(h === 2) return P_('doyun', { text:'봤냐? 나 1군 첫 안타다!', more:['도윤이 드디어 1군에 올라와 첫 타석에서 안타를 쳤습니다. 1루에서 더그아웃을 보며 주먹을 쥡니다.'], opts:[['가장 먼저 달려가 안아 주기', L => { matesAdd(L, 4); return ['(동료 관계 +4)']; }]] });
      if(h === 1) return P_('doyun', { text:'나 2군 타격 코치 연수 시작했어. 네 덕분에 새 꿈이 생겼다.', more:['도윤에게서 전화가 왔습니다. 목소리가 밝습니다.'], opts:[['"최고의 코치가 될 거야."', () => ['도윤이 웃습니다.']]] });
      return P_('doyun', { text:'잘해라. 멀리서 응원할게.', more:['도윤이 조용히 팀을 떠났습니다. 짧은 문자 한 통이 남았습니다.'], last:true, opts:[['답장하기', () => ['"너도 잘 지내." 한참 화면을 바라봤습니다.']]] }); } },
    { wait:40, scene:(L, c, p) => P_('doyun', { text:'나 결혼한다! 축사는 너밖에 없다.', more:['도윤이 청첩장을 내밉니다.'], opts:[
      ['진심을 담아 축사하기', (L, c) => { matesAdd(L, 3); c.fame += 1; return ['식장이 눈물바다가 되었습니다. (동료 관계 +3) 인기 1.', spGive(L, 1)]; }],
      ['축가까지 부르기', L => { matesAdd(L, 5); return ['음이 좀 나갔지만 다들 즐거워했습니다. (동료 관계 +5)', spGive(L, 1)]; }]] }) }] },
  { id:'mom', n:'아버지의 가게', ok:() => true, steps:[
    { wait:0, scene:(L, c, p, st) => P_('mom', { text:'아버지 치킨집이 요즘 많이 어려워. 너한테는 말하지 말라고 하셨는데…', more:['경기 끝나고 어머니에게서 전화가 왔습니다.'], opts:[
      ['1000만 원 보내 드리기', (L, c) => { if((c.money || 0) < 1000){ fl(st, 'm', 0); return ['돈이 모자라 보내 드리지 못했습니다. 마음이 무겁습니다.']; } c.money -= 1000; fl(st, 'm', 1); return ['돈을 보내 드렸습니다. 어머니가 한참 말이 없으십니다.']; }],
      ['쉬는 날 가게에서 사인회 열기', (L, c) => { addFatigue(c, 15); fl(st, 'm', 2); return ['고향에 내려가 하루 종일 사인을 했습니다. 조금 피곤합니다.']; }],
      ['"걱정 마세요, 잘될 거예요."', () => { fl(st, 'm', 0); return ['어머니가 "그래, 너만 잘하면 된다" 하십니다.']; }]] }) },
    { wait:14, scene:(L, c, p, st) => { const m = (st.f || {}).m || 0;
      if(m === 1) return P_('mom', { who:null, name:'아버지', ini:'아', text:`가게가 고비를 넘겼다. 고맙다, ${p.name}.`, more:['처음으로 아버지가 직접 전화를 하셨습니다.'], opts:[['"건강하세요, 아버지."', (L, c, p) => [up1(p, 2), spGive(L, 1)]]] });
      if(m === 2) return P_('mom', { text:'얘, 가게 앞에 줄이 섰어! 네 사인회 소문이 나서 맛집이 됐대!', more:['어머니 목소리가 들떠 있습니다.'], opts:[['"다음엔 동료들도 데려갈게요."', (L, c) => { c.fame += 3; return ['인기 3.', spGive(L, 1)]; }]] });
      return P_('mom', { text:'가게는 정리했다. 아버지는 다른 일 시작하셨어. 네가 잘하는 게 우리 낙이다.', more:['어머니의 목소리는 담담합니다.'], opts:[['"더 잘할게요."', (L, c, p) => [up1(p)]]] }); } }] },
  { id:'senior', n:'선배의 마지막 시즌', ok:(L, c, p) => c.where === 'team' && (L.season > SG(L).s0 || p.seasons >= 1), steps:[
    { wait:0, scene:(L, c, p, st) => P_('senior', { text:'이번이 내 마지막 시즌이다. 남은 거 다 알려 줄 테니 따라와라.', more:['베테랑 강철민 선배가 사물함을 정리하며 말합니다.'], opts:[
      ['선배 훈련을 끝까지 따라가기', (L, c, p) => { addFatigue(c, 20); return ['온몸이 쑤시지만 하나라도 더 배웠습니다.', ...grow(L, sgPick(L, statKeys(p)), 9)]; }],
      ['선배의 경기 노트를 받아 공부하기', (L, c, p) => ['손때 묻은 노트에 상대 투수와 타자 버릇이 빼곡합니다.', ...grow(L, isPit(p) ? 'ctl' : 'eye', 7)]],
      ['"은퇴하지 마세요." 붙잡기', L => { matesAdd(L, 2); return ['"인마, 박수 칠 때 떠나는 거다." 선배가 머리를 헝클어뜨립니다. (동료 관계 +2)']; }]] }) },
    { wait:30, scene:(L, c, p) => P_('senior', { text:'이 팀의 다음 십 년은 저 녀석이 책임질 겁니다.', more:['강철민 선배의 은퇴식. 선배가 마이크를 잡고 내 이름을 부릅니다. 관중석에서 박수가 쏟아집니다.'], opts:[
      ['고개 숙여 인사하기', L => { trustAdd(L, 3); return ['(감독 신뢰도 +3)', spGive(L, 2)]; }],
      ['눈물을 참지 않기', (L, c) => { matesAdd(L, 4); c.fame += 2; return ['(동료 관계 +4) 인기 2.', spGive(L, 2)]; }]] }) }] },
  { id:'rookie', n:'신인 후배', ok:(L, c, p) => c.where === 'team' && p.seasons >= 3, steps:[
    { wait:0, scene:(L, c, p, st) => P_('rookie', { text:'선배님, 저… 타석에 서면 다리가 떨려요. 어떻게 하면 돼요?', more:['신인 이강이 쭈뼛쭈뼛 다가옵니다.'], opts:[
      ['내 신인 시절 이야기를 해 주기', L => { fl(st, 'm', 1); matesAdd(L, 2); return ['"선배님도 그랬어요?" 이강의 얼굴이 조금 풀립니다. (동료 관계 +2)']; }],
      ['같이 특훈하기', (L, c) => { fl(st, 'm', 2); addFatigue(c, 12); return ['둘이서 해가 질 때까지 공을 던지고 쳤습니다.']; }],
      ['"그건 스스로 이겨 내야 해."', () => { fl(st, 'm', 0); return ['이강이 고개를 숙입니다.']; }]] }) },
    { wait:25, scene:(L, c, p, st) => ((st.f || {}).m || 0)
      ? P_('rookie', { text:'선배님 덕분입니다!', more:['이강이 첫 홈런을 치고 더그아웃에서 나를 가리킵니다.'], opts:[['헬멧을 두드려 주기', L => { trustAdd(L, 2); matesAdd(L, 3); return ['(감독 신뢰도 +2, 동료 관계 +3)', spGive(L, 1)]; }]] })
      : P_('rookie', { text:'다시 올라오겠습니다.', more:['이강이 2군으로 내려갑니다. 버스에 오르며 꾸벅 인사합니다.'], opts:[['손 흔들어 주기', () => ['언젠가 다시 만나겠지요.']]] }) }] },
  { id:'teacher', n:'고교 은사', ok:L => L.day >= 25, steps:[
    { wait:0, scene:(L, c, p, st) => P_('teacher', { text:'(고교 시절 은사 오창석 감독님이 편찮으시다는 소식을 들었습니다.)', more:['"공을 끝까지 봐라." 귀에 박히도록 듣던 목소리가 떠오릅니다.'], opts:[
      ['쉬는 날 병문안 가기', (L, c, p) => { fl(st, 'v', 1); return ['감독님이 병상에서 웃으십니다. "많이 컸구나."', up1(p)]; }],
      ['꽃과 편지 보내기 (50만 원)', (L, c) => { fl(st, 'v', 1); c.money = Math.max(0, (c.money || 0) - 50); return ['정성껏 편지를 썼습니다.']; }],
      ['경기에서 잘하는 모습으로 보답하기', () => { fl(st, 'v', 0); return ['더 집중해서 뛰기로 했습니다.']; }]] }) },
    { wait:20, scene:(L, c, p, st) => P_('teacher', { text:`기본을 잊지 마라. 너는 ${isPit(p) ? '포수 미트만 보고 던지던' : '공을 끝까지 보던'} 아이였다.`, more:['감독님에게서 손편지가 왔습니다. 다행히 많이 나으셨답니다.'], opts:[
      ['편지를 사물함 안쪽에 붙이기', (L, c, p, st2) => ((st.f || {}).v ? [spGive(L, 1)] : ['마음을 다잡았습니다.'])]] }) }] },
  { id:'rumor', n:'거짓 기사', ok:(L, c) => (c.fame || 0) >= 20 && c.where === 'team', steps:[
    { wait:0, scene:(L, c, p, st) => P_('press', { text:`한 인터넷 매체에 "${p.name}, 훈련 태도 불량"이라는 거짓 기사가 났습니다.`, more:['휴대 전화에 알림이 쉬지 않고 울립니다.'], opts:[
      ['기자 회견으로 정면 반박하기', () => { fl(st, 'm', 1); return ['회견장에 카메라가 가득합니다.']; }],
      [SG(L).met.sky ? '서하늘 기자에게 사실을 말하기' : '믿을 만한 기자에게 사실을 말하기', () => { fl(st, 'm', 2); return ['기자가 사실을 하나하나 확인하겠다고 합니다.']; }],
      ['묵묵히 경기로 보여 주기', () => { fl(st, 'm', 3); return ['아무 말 없이 훈련장으로 향했습니다.']; }]] }) },
    { wait:6, scene:(L, c, p, st) => { const m = (st.f || {}).m;
      if(m === 2) return { who: SG(L).met.sky ? 'h' : 'press', name: SG(L).met.sky ? HEROES.sky.n : '기자', ini:HEROES.sky.ini, col:HEROES.sky.col, text:'사실 확인 기사 나갔어요. 거짓 기사는 내려갔고요. 이제 괜찮아요.', more:['오해가 풀리고 오히려 응원이 늘었습니다.'], opts:[['"정말 고마워요."', (L, c) => { c.fame += 4; return ['인기 4.', aff(L, 'sky', 6)].filter(Boolean); }]] };
      if(m === 1) return P_('press', { text:'회견 뒤 오해가 풀렸다는 기사가 이어졌습니다.', more:['조금 시끄러웠지만 지나갔습니다.'], opts:[['다시 야구에 집중하기', (L, c) => { c.fame += 1; return ['인기 1.']; }]] });
      return P_('fan', { name:'팬들', text:'우리 선수 그런 사람 아닙니다!', more:['묵묵히 뛰는 모습에 팬들이 먼저 나서서 기사를 반박했습니다.'], opts:[['팬들에게 고맙다고 인사하기', (L, c) => { c.fame += 3; trustAdd(L, 2); return ['인기 3. (감독 신뢰도 +2)']; }]] }); } }] },
  { id:'kids', n:'유소년 야구단', ok:(L, c) => (c.fame || 0) >= 12, steps:[
    { wait:0, scene:(L, c, p, st) => P_('coach', { name:'유소년 야구단 감독', text:'동네 아이들 야구단인데요, 하루만 일일 코치를 해 주실 수 있을까요?', more:['구단 사무실로 손편지 묶음이 왔습니다. 삐뚤빼뚤한 글씨가 가득합니다.'], opts:[
      ['흔쾌히 가기', (L, c) => { fl(st, 'ok', 1); addFatigue(c, 10); c.fame += 2; return ['아이들과 하루 종일 뛰었습니다. 인기 2.']; }],
      ['장비를 기부하기 (200만 원)', (L, c) => { if((c.money || 0) < 200) return ['돈이 모자라 사인볼만 보냈습니다.']; c.money -= 200; fl(st, 'ok', 1); c.fame += 3; return ['새 글러브와 배트를 보냈습니다. 인기 3.']; }],
      ['시즌 중이라 거절하기', () => ['정중히 거절했습니다.']]] }) },
    { wait:30, when:(L, c, p, st) => !!(st.f || {}).ok, timeout:1, scene:(L, c, p, st) => (st.f || {}).ok
      ? P_('fan', { name:'유소년 야구단 아이들', text:'코치님! 저희 우승했어요!', more:['아이들이 작은 트로피를 들고 훈련장에 찾아왔습니다.'], opts:[['아이들과 사진 찍기', (L, c, p) => { c.fame += 3; return ['인기 3.', up1(p), spGive(L, 1)]; }]] }) : null }] },
];

/* ---------- 국가대표 ----------
   시즌이 끝나면 리그에서 손꼽히는 선수(또는 인기 40 이상)를 부름. 조별 리그 3경기(2승이면 통과) → 준결승 → 결승
   경기마다 내 선수의 승부처 한 장면: 상대 분석(힌트)을 듣고 세 가지 가운데 고름. 성공하면 이길 확률이 크게 오름 */
const NAT_TOURS = ['아시아 야구 선수권 대회', '세계 야구 클래식', '아시안게임', '프리미어 국제 대회'];
const NAT_OPP = [['대만', 0.02], ['일본', -0.06], ['미국', -0.07], ['쿠바', -0.03], ['도미니카 공화국', -0.06], ['멕시코', -0.02], ['네덜란드', 0], ['호주', 0.04], ['베네수엘라', -0.03], ['이탈리아', 0.04]];
const NAT_BAT = { opts:[['직구를 노려 크게 치기', 'a'], ['변화구를 기다렸다 받아치기', 'b'], ['짧게 끊어 밀어치기', 'c']],
  hint:{ a:'상대 투수는 시속 150킬로가 넘는 직구로 정면 승부를 즐깁니다.', b:'상대 투수는 결정구로 뚝 떨어지는 포크볼을 던집니다.', c:'상대 수비가 당겨 치는 쪽으로 크게 몰려 있습니다.' },
  sit:['7회 1사 2·3루, 한 점 뒤진 상황입니다.', '9회 2사 1·2루, 동점 기회입니다.', '5회 무사 만루, 경기 흐름이 걸린 순간입니다.', '8회 2사 3루, 한 점이면 앞서 나갑니다.'],
  ok:['방망이가 정확히 공을 잡아냈습니다! 주자들이 홈으로 들어옵니다!', '쭉 뻗은 타구가 외야를 가릅니다! 결정적인 한 방!'], no:['타구가 내야수 글러브에 빨려 들어갑니다.', '헛스윙 삼진. 더그아웃이 조용해집니다.'] };
const NAT_PIT = { opts:[['몸쪽 직구로 정면 승부', 'a'], ['바깥쪽 변화구로 유인하기', 'b'], ['높은 공으로 헛스윙 유도하기', 'c']],
  hint:{ a:'상대 타자는 바깥쪽 공은 잘 밀어 치지만 몸쪽 빠른 공에 약합니다.', b:'상대 타자는 몸쪽 공을 잘 잡아당기지만 바깥쪽 변화구에 방망이가 쉽게 나옵니다.', c:'상대 타자는 낮은 공을 퍼 올리는 데 능하지만 높은 공에 헛스윙이 많습니다.' },
  sit:['9회 2사 만루, 한 점 앞선 상황입니다. 상대 4번 타자가 들어섭니다.', '7회 1사 2·3루 위기에서 마운드에 올랐습니다.', '6회 무사 1·2루, 동점 위기입니다.', '8회 2사 2루, 상대 최고 타자와의 승부입니다.'],
  ok:['헛스윙 삼진! 위기를 막아 냈습니다!', '힘없는 땅볼, 더블 플레이! 마운드에서 주먹을 불끈 쥡니다!'], no:['통타당했습니다. 점수를 내줍니다.', '볼넷을 내주고 말았습니다. 밀어내기 실점입니다.'] };
const NAT_ROUND = ['조별 리그 1차전', '조별 리그 2차전', '조별 리그 3차전', '준결승', '결승'];
function natRank(L){
  const me = myP(L), pit = isPit(me), rate = pit ? ratingPit : ratingBat, mine = rate(me);
  let n = 1; Object.values(L.teams).forEach(T => allPlayers(T).forEach(q => { if(q.id !== me.id && !!q.vel === pit && rate(q) > mine) n++; }));
  return n;
}
function natEligible(L){
  const c = C(L), p = myP(L); if(c.retired || c.where === 'minor') return false;
  if(c.where === 'abroad') return (c.ab.adapt || 0) >= 40;
  return natRank(L) <= (isPit(p) ? 10 : 12) || (c.fame || 0) >= 40;
}
function natNew(L){
  const opp = NAT_OPP.slice().sort(() => rnd(L) - 0.5).slice(0, 5);
  return { season:L.season, name: NAT_TOURS[L.season % NAT_TOURS.length], opp, g:0, w:0, res:[], m:null };
}
function natMoment(L, n){
  const p = myP(L), D = isPit(p) ? NAT_PIT : NAT_BAT, key = sgPick(L, ['a', 'b', 'c']);
  n.m = { sit: sgPick(L, D.sit), key, hint: D.hint[key] };
}
function natChance(L, right){
  const p = myP(L), r = isPit(p) ? ratingPit(p) + 8 : ratingBat(p);
  const sk = ['clutch', 'heart', 'nation', 'ace', 'late', 'closer'].filter(id => hasSk(p, id)).length;
  return clamp(0.3 + (r - 60) * 0.012 + Math.min(0.1, sk * 0.04) + (right ? 0.22 : -0.05) + (p.cond || 0) * 0.02, 0.12, 0.85);
}
function natScene(L){
  const s = SG(L), n = s.nat, p = myP(L), D = isPit(p) ? NAT_PIT : NAT_BAT; if(!n) return null;
  if(!n.m) natMoment(L, n);
  const [opp] = n.opp[n.g];
  return { keep:true, who:'coach', name:'국가대표 감독', title:`${n.name} ${NAT_ROUND[n.g]}`,
    text:`${NAT_ROUND[n.g]}, 대한민국 대 ${opp}. ${n.m.sit}`, more:[`전력 분석: ${n.m.hint}`, `지금까지 ${n.w}승 ${n.g - n.w}패.`],
    opts: D.opts.map(([t, k]) => [t, L => natPlay(L, k)]) };
}
function natPlay(L, k){
  const s = SG(L), n = s.nat, p = myP(L), c = C(L), D = isPit(p) ? NAT_PIT : NAT_BAT, [opp, adj] = n.opp[n.g];
  const ok = rnd(L) < natChance(L, k === n.m.key), win = rnd(L) < clamp(0.48 + adj + (ok ? 0.28 : -0.18), 0.08, 0.92);
  const out = [sgPick(L, ok ? D.ok : D.no), `경기 결과: 대한민국 ${win ? '승리' : '패배'}! (${opp}전)`];
  if(k !== n.m.key && ok) out.push('분석과 다른 선택이었지만 실력으로 이겨 냈습니다.');
  n.res.push({ opp, win, ok }); if(win) n.w++; n.m = null;
  const g = n.g; n.g++;
  let end = null;
  if(g === 2 && n.w < 2) end = 'group';
  else if(g === 3 && !win) end = 'semi';
  else if(g === 4) end = win ? 'gold' : 'silver';
  if(!end) return out;
  // 대회 끝
  s.q = s.q.filter(x => x.t !== 'nat');
  const medal = { gold:'금메달', silver:'은메달', semi:'4강', group:'조별 리그 탈락' }[end];
  s.medals.push({ season:n.season, name:n.name, m:end });
  out.push(`${n.name}, 대한민국 ${end === 'gold' ? '우승! 금메달입니다!' : end === 'silver' ? '준우승, 은메달입니다.' : end === 'semi' ? '4강에서 멈췄습니다.' : '조별 리그에서 탈락했습니다.'}`);
  const fame = { gold:10, silver:6, semi:4, group:2 }[end], sp = { gold:2, silver:1, semi:1, group:1 }[end];
  c.fame += fame; out.push(`인기 ${fame} 올랐습니다.`, spGive(L, sp));
  if(end === 'gold'){ c.money += 500; out.push(`포상금 ${won(500)}.`, giveSkill(L, 'nation')); if(/아시안게임/.test(n.name) && !s.mil){ s.mil = true; out.push('병역 특례 혜택을 받았습니다! 군 복무 걱정 없이 야구에 전념할 수 있습니다.'); } }
  crLog(L, `${n.name} 국가대표: ${medal}.`); sgLog(L, `국가대표 ${n.name}: ${medal}`);
  s.nat = null;
  out.push(...chalCheck(L, {}));
  return out.filter(Boolean);
}

/* ---------- 해외 진출 ----------
   1군에서 세 시즌 넘게 뛰고 리그 손꼽히는 선수가 되면 시즌 끝에 에이전트가 제안함. 해외에 있는 동안 국내 리그는 그대로 흘러가고(내 자리는 다른 선수가 맡음),
   내 시즌은 한 달(4~9월)씩 진행: 이번 달 중점(실전 · 적응 · 몸 관리)을 고르면 적응도와 실력에 따라 기록이 정해짐. 시즌이 끝나면 남기 · 돌아오기 · 은퇴 */
const AB_LG = {
  us:{ n:'미국 메이저리그', lv:9, sal:2.2, min:30000, ad:22, teams:['포틀랜드 파이오니어스', '내슈빌 사운드', '오스틴 스타즈', '새크라멘토 골드러시', '샬럿 나이츠'] },
  jp:{ n:'일본 프로야구', lv:4, sal:1.6, min:20000, ad:35, teams:['나고야 썬더스', '삿포로 스노우베어스', '고베 오션즈', '센다이 이글윙스'] },
};
const AB_MON = ['4월', '5월', '6월', '7월', '8월', '9월'];
const AB_FOCUS = [{ n:'실전 집중', s:'경기력이 오르고 적응도는 조금 오릅니다.', perf:4, ad:4 }, { n:'언어·문화 적응', s:'적응도가 크게 오르지만 이번 달 경기력은 조금 떨어집니다.', perf:-2, ad:14 }, { n:'몸 관리', s:'컨디션이 좋아지고 적응도가 조금 오릅니다.', perf:0, ad:6, cond:1 }];
function abroadEligible(L){
  const c = C(L), p = myP(L), s = SG(L);
  if(c.where !== 'team' || c.retired || s.abNo === L.season || (p.seasons || 0) < 3 || p.age > 33) return false;
  if(c.ab && c.ab.back && L.season - c.ab.back < 3) return false;   // 돌아온 뒤 두 시즌은 제안이 없음
  return natRank(L) <= (isPit(p) ? 4 : 5) || (c.fame || 0) >= 45 || s.medals.some(m => m.m === 'gold' && m.season === L.season);
}
const abOffer = (L, lg) => Math.max(AB_LG[lg].min, Math.round(C(L).salary * AB_LG[lg].sal / 100) * 100);
function abroadLeave(L, lg){
  const c = C(L), p = myP(L), T = L.teams[L.my], S = STYLES[teamInfo(L.my).style], A = AB_LG[lg];
  let up;
  if(isPit(p)){
    const list = p.role === '선발' ? T.sp : T.rp, i = list.indexOf(p);
    up = leaguePlayer(makePitcher(L, S, p.role === '선발', 0), p.role === '마무리' ? '불펜' : p.role);
    if(p.role === '마무리'){ const best = T.rp.filter(x => x !== p).sort((a, b) => ratingPit(b) - ratingPit(a))[0]; if(best) best.role = '마무리'; p.role = '불펜'; }
    if(i >= 0) list[i] = up;
  } else {
    const i = T.bat.indexOf(p); up = leaguePlayer(makeBatter(L, S, Math.max(0, i), 0)); up.pos = p.pos; if(i >= 0) T.bat[i] = up;
  }
  up.age = 22 + Math.floor(rnd(L) * 5); up.rookie = true;
  c.salary = abOffer(L, lg); c.contract = null; delete c.offer; delete c.warned; delete c.downUntil;
  c.p = p; c.where = 'abroad'; c.abT = (c.abT || 0) + 1;
  c.ab = { lg, team: sgPick(L, A.teams), season:0, month:6, adapt:A.ad, st:{}, tot: c.ab && c.ab.tot || {}, hist: c.ab && c.ab.hist || [], role: isPit(p) ? p.role : null };
  crLog(L, `${p.name}, ${A.n} ${c.ab.team}에 입단했습니다!`); sgLog(L, `해외 진출: ${A.n} ${c.ab.team}`);
  return [`${A.n} ${josa(c.ab.team, '과', '와')} 계약했습니다! 연봉 ${won(c.salary)}.`, '다음 시즌 시작을 누르면 출국합니다.', ...chalCheck(L, {})];
}
// 한 달 기록 (경기 수, 실력 r)
function abSim(L, p, g, r, role){
  const G = L, N = (x, sd) => x + gauss(G) * sd;
  if(!isPit(p)){
    const pa = Math.round(g * (r < 45 ? 2.6 : 4.1)), ab = Math.round(pa * 0.89), avg = clamp(N(0.24 + (r - 58) * 0.0045, 0.02), 0.13, 0.39);
    const h = Math.round(ab * avg), hr = Math.max(0, Math.round(N(h * clamp(0.06 + (p.pow - 55) * 0.004, 0.02, 0.25), 0.8)));
    return { g, pa, ab, h, hr, rbi: Math.round(h * 0.42 + hr * 0.7), sb: Math.max(0, Math.round(g * clamp((p.spd - 55) * 0.004, 0, 0.25))), bb: Math.round(pa * clamp(0.06 + (p.eye - 55) * 0.002, 0.03, 0.15)) };
  }
  if(role === '선발'){
    const gs = Math.max(1, Math.round(g / 5)), out = Math.round(gs * clamp(N(15 + (r - 55) * 0.6, 1.5), 9, 24)), era = clamp(N(4.6 - (r - 55) * 0.07, 0.45), 1.2, 8);
    return { g:gs, out, r: Math.round(era * out / 27), k: Math.round(out / 3 * clamp(0.8 + (p.stf - 55) * 0.012, 0.4, 1.6)), w: Math.round(gs * clamp(0.38 + (r - 55) * 0.01, 0.1, 0.7)), l: Math.round(gs * clamp(0.38 - (r - 55) * 0.008, 0.08, 0.6)) };
  }
  const app = Math.max(1, Math.round(g * 0.42)), out = app * 3, era = clamp(N(4.2 - (r - 55) * 0.07, 0.5), 0.8, 8);
  return { g:app, out, r: Math.round(era * out / 27), k: Math.round(app * clamp(1 + (p.stf - 55) * 0.015, 0.5, 1.8)), sv: role === '마무리' ? Math.round(app * clamp(0.5 + (r - 55) * 0.01, 0.2, 0.75)) : 0, hd: role === '마무리' ? 0 : Math.round(app * 0.3), w: Math.round(app * 0.08), l: Math.round(app * 0.06) };
}
const abLine = (p, s) => !isPit(p) ? `${s.g || 0}경기 타율 ${avgText(avgOf(s))}, ${s.hr || 0}홈런 ${s.rbi || 0}타점${s.sb ? ` ${s.sb}도루` : ''}` : `${s.g || 0}경기 ${s.w || 0}승 ${s.l || 0}패${s.sv ? ` ${s.sv}세이브` : ''}${s.hd ? ` ${s.hd}홀드` : ''}, ${ipText(s.out || 0)}, 평균자책점 ${s.out ? (s.r * 27 / s.out).toFixed(2) : '-'}, 탈삼진 ${s.k || 0}`;
function abroadMonth(L, f){
  const c = C(L), p = myP(L), ab = c.ab, A = AB_LG[ab.lg], F = AB_FOCUS[f], left = 6 - ab.month;
  const days = Math.max(1, Math.ceil((L.sched.length - L.day) / left));
  let n = 0;
  for(let i = 0; i < days && L.phase === 'season'; i++){ leagueAdvance(L, null); n++; }
  if(ab.month >= 5){ let g = 0; while(L.phase !== 'done' && g++ < 400) leagueAdvance(L, null); }
  ab.adapt = clamp(ab.adapt + F.ad + Math.floor(rnd(L) * 4), 0, 100);
  if(F.cond) p.cond = Math.min(2, (p.cond || 0) + F.cond);
  const r = (isPit(p) ? ratingPit(p) + 8 : ratingBat(p)) - A.lv + (ab.adapt - 50) / 8 + F.perf + (p.cond || 0) * 2 + (p.sk || []).length * 0.6 + (ab.boost || 0);
  ab.boost = 0;
  if(isPit(p) && p.role !== '선발') ab.role = r >= 64 ? '마무리' : '불펜'; else if(isPit(p)) ab.role = '선발';
  const st = abSim(L, p, Math.max(1, n), r, ab.role);
  ab.st = sumStats(ab.st, st);
  c.money += Math.round(c.salary / 6);
  const k = sgPick(L, statKeys(p)), gr = grow(L, k, Math.max(2, n * 0.35));
  const out = [`${AB_MON[ab.month]} (${F.n}): ${abLine(p, st)}. 적응도 ${ab.adapt}.`, `월급 ${won(Math.round(c.salary / 6))}을 받았습니다.`, ...gr];
  ab.month++;
  if(rnd(L) < 0.55) sgQ(L, { t:'abev', id: sgPick(L, AB_EV.filter(e => !e.ok || e.ok(L, c, p, r)).map(e => e.id)), lv: ab.season * 10 + ab.month });
  if(ab.month >= 6) out.push(...abroadSeasonEnd(L));
  return out;
}
function abroadSeasonEnd(L){
  const c = C(L), p = myP(L), ab = c.ab, len = L.len || 144, s = ab.st, A = AB_LG[ab.lg];
  ab.tot = sumStats(ab.tot, s); (ab.hist ||= []).push({ n:ab.season, lg:A.n, team:ab.team, line:abLine(p, s) });
  const good = !isPit(p) ? (avgOf(s) >= 0.28 || (s.hr || 0) >= len * 0.15) : (s.out && s.r * 27 / s.out <= 3.6) || (s.sv || 0) >= len * 0.15 || (s.w || 0) >= len / 12;
  const out = [`${A.n} ${ab.season}번째 시즌이 끝났습니다. ${ab.team}: ${abLine(p, s)}.`];
  if(good){ c.abWin = (c.abWin || 0) + 1; c.fame += 6; out.push(`현지 언론이 "${A.n} 성공 시대"라고 부릅니다! 인기 6.`); if(!hasSk(p, 'abroad')) out.push(giveSkill(L, 'abroad')); }
  else out.push('쉽지 않은 시즌이었습니다. 그래도 넓은 세계에서 많이 배웠습니다.');
  crLog(L, `${A.n} ${ab.season}번째 시즌: ${abLine(p, s)}.`);
  return [...out, ...chalCheck(L, {})].filter(Boolean);
}
// 해외에서 돌아와 1군 명단에 들어감 (nextSeasonCore 뒤에 부름. 그때는 2군 선수처럼 c.p에 있음)
function abroadRejoin(L){
  const c = C(L), p = c.p, T = L.teams[L.my]; if(!p) return [];
  if(isPit(p)){ const list = p.role === '선발' ? T.sp : T.rp, worst = list.slice().sort((a, b) => ratingPit(a) - ratingPit(b))[0]; list[list.indexOf(worst)] = p; }
  else { const i = T.bat.findIndex(b => b.pos === p.pos), at = i >= 0 ? i : 4, old = T.bat[at]; T.bat[at] = p; const bw = T.bench.slice().sort((a, b) => ratingBat(a) - ratingBat(b))[0]; T.bench[T.bench.indexOf(bw)] = old; }
  const A = AB_LG[c.ab.lg]; c.where = 'team'; delete c.p; delete c.offer; c.abBack = (c.abBack || 0) + 1;
  c.salary = Math.max(salaryOf(L), Math.round(c.salary * 0.8 / 100) * 100); c.contract = { years:2, salary:c.salary, bonus:0, until:L.season + 1, team:L.my };
  c.ab = { ...c.ab, back:L.season }; c.fame += 5;
  crLog(L, `${p.name}, ${A.n} 생활을 마치고 ${teamInfo(L.my).name}에 돌아왔습니다.`); sgLog(L, '귀국: 다시 우리 팀으로');
  sgQ(L, { t:'story', id:'back' });
  return [`${teamInfo(L.my).name}에 돌아왔습니다! 연봉 ${won(c.salary)}, 2년 계약. 인기 5.`];
}
STORY.push({ id:'back', n:'귀국', when: () => false, scene:(L, c, p) => P_('gm', { text:`돌아왔군, ${p.name}. 자네 자리는 늘 비워 두고 있었네.`,
  more:['공항에 팬들이 몰려 나왔습니다. 플래카드에 "어서 와, 우리 선수"라고 적혀 있습니다.'], opts:[
    ['"이제 여기서 우승하겠습니다."', L => { trustAdd(L, 5); return ['(감독 신뢰도 +5)', spGive(L, 1)]; }],
    ['팬들에게 큰절하기', (L, c) => { c.fame += 4; return ['인기 4.', spGive(L, 1)]; }]] }) });
// 해외 생활 이벤트
const AB_EV = [
  { id:'interp', scene:(L, c) => P_('interp', { text:'오늘 감독이 한 말, 화난 거 아니고 사실 칭찬이었어요!', more:['통역 마이크 김이 웃으며 다가옵니다.'], opts:[
    ['영어 공부를 같이 하자고 하기', L => { C(L).ab.adapt += 8; return ['매일 밤 단어장을 폈습니다. 적응도 +8.']; }],
    ['한식당에 데려가 고마움 전하기 (100만 원)', (L, c, p) => { c.money = Math.max(0, c.money - 100); c.ab.adapt += 4; return ['오랜만에 김치찌개를 먹었습니다. 적응도 +4.', up1(p)]; }]] }) },
  { id:'home', scene:(L, c, p) => ({ name: p.name, who:'me', text:'새벽에 잠이 깼습니다. 집밥이 너무 먹고 싶습니다.', more:['낯선 도시의 불빛이 창밖으로 보입니다.'], opts:[
    ['한인 마트에서 장 봐서 직접 요리하기', (L, c, p) => ['어설프지만 맛있는 된장찌개를 만들었습니다.', up1(p)]],
    [SG(L).lover ? `${HEROES[SG(L).lover].n}에게 영상 통화하기` : '고향에 영상 통화하기', (L, c, p) => [up1(p), SG(L).lover ? aff(L, SG(L).lover, 4) : '어머니 목소리에 힘이 납니다.']],
    ['꾹 참고 훈련장으로 가기', (L, c, p) => ['외로움을 땀으로 날렸습니다.', ...grow(L, sgPick(L, statKeys(p)), 4)]]] }) },
  { id:'fan', scene:(L, c, p) => P_('fan', { name:'현지 팬', text:`사랑해요, ${p.name}!`, more:['현지 팬이 서툰 한국어로 쓴 팻말을 들고 왔습니다.'], opts:[
    ['팻말에 사인해 주기', (L, c) => { c.fame += 2; c.ab.adapt += 3; return ['인기 2, 적응도 +3.']; }],
    ['같이 사진 찍기', (L, c) => { c.fame += 1; c.ab.adapt += 5; return ['사진이 현지 신문에 실렸습니다. 인기 1, 적응도 +5.']; }]] }) },
  { id:'bbq', scene:(L, c, p) => P_('mate', { name:'팀 동료', text:'이번 주말에 우리 집 바비큐 파티야. 꼭 와!', more:['팀 동료가 어깨동무를 하며 초대합니다.'], opts:[
    ['가서 어울리기', (L, c, p) => { c.ab.adapt += 8; return ['어설픈 영어로도 충분히 즐거웠습니다. 적응도 +8.', up1(p)]; }],
    ['쉬고 싶어 정중히 거절하기', (L, c) => { addFatigue(c, -15); return ['푹 쉬었습니다.']; }]] }) },
  { id:'bench', ok:(L, c, p, r) => r < 58, scene:(L, c, p) => P_('coach', { name:'현지 감독', text:'요즘 기회를 줄일 수밖에 없겠어. 이해해 주게.', more:['감독실에 불려 갔습니다. 분위기가 무겁습니다.'], opts:[
    ['"기회만 주시면 증명하겠습니다."', (L, c) => { c.ab.boost = 4; return ['다음 달에는 죽기 살기로 뛰기로 했습니다.']; }],
    ['코치에게 따로 도움 청하기', (L, c, p) => ['코치가 영상을 보며 고칠 점을 짚어 줍니다.', ...grow(L, sgPick(L, statKeys(p)), 6)]]] }) },
  { id:'media', scene:(L, c, p) => P_('press', { name:'현지 방송', text:'경기 뒤 인터뷰, 영어로 부탁해도 될까요?', more:['카메라가 켜졌습니다.'], opts:[
    ['서툴러도 영어로 하기', (L, c) => { c.ab.adapt += 6; c.fame += 2; return [c.ab.adapt < 40 ? '문법은 엉망이었지만 귀엽다며 화제가 되었습니다.' : '제법 유창한 인터뷰였습니다.', '인기 2, 적응도 +6.']; }],
    ['통역과 함께하기', (L, c) => { c.fame += 1; c.ab.adapt += 2; return ['무난한 인터뷰였습니다. 인기 1.']; }]] }) },
];

/* ---------- 문자 ---------- */
// 호감도 단계(0 처음 본 사이 · 1 아는 사이 · 2 친구 · 3 설레는 사이 · 4 연인 · 5 평생의 짝)마다 다른 말투. 비어 있는 단계는 바로 아래 단계 글을 씀
const HMSG = {
  sky:[['안녕하세요, 야구 담당 서하늘 기자예요. 잘 부탁드려요.'], ['오늘 경기 잘 봤어요. 기사에 이름 써도 되죠?'], ['요즘 자주 보네요. 인터뷰 말고 그냥 이야기도 해요.'],
    ['오늘 경기 기사 마감했어요. 제목은 비밀!', '내일 경기 전에 잠깐 인터뷰… 아니, 그냥 얼굴 보러 갈게요.', '편집장님이 요즘 기사가 밝아졌대요. 누구 덕분일까요?'], [], []],
  chae:[['구단 트레이너 윤채원입니다. 몸에 이상이 있으면 바로 말해 주세요.'], ['어깨 상태는 어때요? 스트레칭은 꼭 하세요.'], ['물은 잘 마시고 있어요? 몸은 정직해요.', '오늘은 컨디션이 좋아 보여요.'],
    ['오늘 스트레칭 빼먹지 마세요. 확인할 거예요.', '물 많이 마셔요. 어제 땀 많이 흘렸잖아요.', '내일 아침 일찍 와요. 어깨 한번 봐 줄게요.'], [], []],
  jiyu:[['어서 오세요, 카페 「9회말」이에요. 뭐 드릴까요?'], ['또 오셨네요. 지난번 그 커피로 드릴까요?'], ['오늘은 따뜻한 걸로 드릴게요. 날이 쌀쌀해요.', '쉬는 날에도 가게에 들러 줘서 고마워요.'],
    ['오늘 새 원두 들어왔어요. 맛보러 와요!', '가게에서 중계 보는데 손님들이 다 응원했어요.', '내일 비 온대요. 우산 챙겨요!'], [], []],
  seo:[['응원단장 민서연이에요! 우리 팀 선수 맞죠?'], ['파이팅! 오늘도 목청껏 응원할게요!'], ['응원가를 새로 만들었어요. 들어 볼래요?', '오늘 응원 동작 어땠어요? 솔직하게 말해 줘요!'],
    ['오늘 응원 동작 새로 짰어요! 내일 봐요!', '목이 쉬었어요. 그래도 내일 더 크게 할 거예요!', '오늘 타석 때 제 목소리 들렸어요?'], [], []],
};
const hTier = (s, id) => s.married === id ? 5 : s.lover === id ? 4 : Math.min(3, hLevel(s.aff[id] || 0));
const hMsgs = (s, id) => { for(let k = hTier(s, id); k >= 0; k--) if(HMSG[id][k] && HMSG[id][k].length) return HMSG[id][k]; return HMSG[id][3]; };
const HGOOD = ['오늘 최고였어요!', '중계 보다가 소리 질렀어요!', '오늘 저녁은 내가 살게요.', '역시 내가 사람 보는 눈이 있다니까요.'];

/* ---------- 장면 큐 ----------
   큐 항목 { t:'story'|'hero'|'chain'|'goal'|'recap'|'natcall'|'nat'|'aboffer'|'abev', id, lv } */
function sgBuild(L, it){
  const c = C(L), p = myP(L), s = SG(L);
  if(it.t === 'story'){ const st = STORY.find(x => x.id === it.id); return st ? { title: st.n, ...st.scene(L, c, p) } : null; }
  if(it.t === 'hero') return heroScene(L, it.id, it.lv);
  if(it.t === 'chain'){
    const ch = CHAINS.find(x => x.id === it.id), st = s.ch[it.id]; if(!ch || !st || st.done) return null;
    const step = ch.steps[st.step]; if(!step){ st.done = true; return null; }
    const sc = step.scene(L, c, p, st); if(!sc){ st.done = true; sgLog(L, `사람 이야기: ${ch.n}`); return null; }
    return { title:`사람 이야기: ${ch.n}`, chain:it.id, ...sc };
  }
  if(it.t === 'goal'){
    if(s.goal && s.goal.season === L.season) return null;
    const list = goalChoices(L);
    return { who:'coach', name:PEOPLE.coach.n, title:`${L.season}시즌 목표`, text:'이번 시즌 목표를 하나 정하자. 높게 잡을수록 이뤘을 때 얻는 게 크다.', more:['시즌이 끝날 때 목표를 이뤘으면 능력 포인트와 상금을 받습니다.'],
      opts: list.map(g => [`${GOAL_TIER[g.tier].n}: ${g.text}`, L => { SG(L).goal = { ...g, season:L.season }; return [`시즌 목표를 정했습니다: ${g.text}.`]; }, `성공하면 능력 포인트 ${GOAL_TIER[g.tier].sp}, 상금 ${won(GOAL_TIER[g.tier].money)}`]) };
  }
  if(it.t === 'recap') return { who:'gm', name:PEOPLE.gm.n, title:`${it.lv}시즌 결산`, text:`${it.lv}시즌을 돌아보세.`, more: it.lines || [], opts:[['확인', () => []]] };
  if(it.t === 'natcall'){
    const n = natNew(L);
    return { who:'natc', name:'국가대표 감독', title:'국가대표 발탁', text:`대한민국 국가대표로 자네를 뽑았네. ${n.name}에 함께 가세.`, more:['태극 마크가 달린 유니폼이 도착했습니다.'], opts:[
      ['"영광입니다. 가겠습니다."', L => { SG(L).nat = n; sgQ(L, { t:'nat' }); return [`${n.name} 대표팀에 합류합니다. 경기마다 승부처 한 장면을 직접 고릅니다.`]; }],
      ['몸 상태를 이유로 사양하기', (L, c) => { c.fame = Math.max(0, c.fame - 2); return ['아쉬워하는 팬들이 많습니다. 인기 2 내렸습니다.']; }]] };
  }
  if(it.t === 'nat') return natScene(L);
  if(it.t === 'aboffer'){
    const us = AB_LG.us, jp = AB_LG.jp;
    return { who:'agent', name:PEOPLE.agent.n, title:'해외 진출 제안', text:`해외 구단에서 연락이 왔어. ${us.n}는 연봉 ${won(abOffer(L, 'us'))}, ${jp.n}는 ${won(abOffer(L, 'jp'))}. 어떻게 할래?`,
      more:['미국은 수준이 높아 적응이 어렵고, 일본은 비교적 빨리 적응할 수 있습니다. 해외에 있는 동안 우리 리그 자리는 다른 선수가 맡습니다.'], opts:[
        ['미국 메이저리그에 도전하기', L => abroadLeave(L, 'us')], ['일본 프로야구로 가기', L => abroadLeave(L, 'jp')],
        ['우리 팀에 남기', (L, c) => { SG(L).abNo = L.season; c.fame += 2; trustAdd(L, 3); return ['"이 팀에서 끝까지 하겠습니다." 팬들이 환호합니다. 인기 2. (감독 신뢰도 +3)']; }]] };
  }
  if(it.t === 'abev'){ const e = AB_EV.find(x => x.id === it.id); return e && c.where === 'abroad' ? { title:'해외 생활', ...e.scene(L, c, p) } : null; }
  return null;
}
// 큐 맨 앞 장면을 화면으로 (없으면 null)
function sgNext(L){
  const s = SG(L);
  for(let guard = 0; s.q.length && guard < 30; guard++){
    const it = s.q[0], sc = sgBuild(L, it);
    if(!sc){ s.q.shift(); continue; }
    if(it.t === 'story') sgLog(L, sc.title);
    return sgScreen(L, it, sc);
  }
  return null;
}
function sgScreen(L, it, sc){
  if(typeof castStop === 'function') castStop();   // 경기 화면을 떠나면 남은 중계·해설을 끊음
  const c = C(L), p = myP(L), s = SG(L);
  const who = sc.name ? `${sc.name}: ` : '';
  const S0 = { kind:'cr-talk', saga:true, title: sc.title, who: sc.who, whoName: sc.name, ini: sc.ini, iniCol: sc.col, heroine: it.t === 'hero' ? it.id : sc.heroine, full: sc.full, cg: sc.cg, text: sc.text, more: sc.more,
    q: `${sc.title ? `${sc.title}. ` : ''}${who}${sc.text} ${(sc.more || []).join(' ')}`.trim(),
    opts: sc.opts.map(([t, fn, sub], i) => ({ n: i + 1, t, s: sub, act: v => {
      if(!sc.keep) s.q.shift();
      let say = [];
      try { say = fn(L, c, p) || []; } catch(e){ console.error(e); }
      if(it.t === 'chain'){ const st = s.ch[it.id], ch = CHAINS.find(x => x.id === it.id); if(st){ st.wait = 0;
        if(sc.last || st.step + 1 >= ch.steps.length){ st.done = true; sgLog(L, `사람 이야기: ${ch.n}`); say.push(...chalCheck(L, {})); }
        else { st.step++; st.at = sgDay(L) + (ch.steps[st.step].wait || 0); } } }
      if(it.t === 'hero' && it.lv === 0) sgLog(L, `${josa(HEROES[it.id].n, '을', '를')} 만났습니다`);
      saveLeague(); afterGo(S0, t, say, v, (v2, l) => go(careerHome, v2, (l || []).filter(Boolean)));
    } })) };
  return S0;
}

/* ---------- 시즌 끝 (첫 화면에 들어올 때 한 번) ---------- */
function sgSeasonEnd(L){
  const c = C(L), p = myP(L), s = SG(L), out = [];
  const g = s.goal;
  if(g && g.season === L.season && !g.paid && c.where !== 'abroad'){
    const r = goalProgress(L), T = GOAL_TIER[g.tier]; g.paid = true;
    if(r && r.ok){ s.goalWins = (s.goalWins || 0) + 1; c.money += T.money; c.fame += T.fame; out.push(`시즌 목표 달성: ${g.text}! 상금 ${won(T.money)}, 인기 ${T.fame}.`, spGive(L, T.sp)); crLog(L, `${L.season}시즌 목표 달성: ${g.text}.`); }
    else out.push(`시즌 목표(${g.text})는 이루지 못했습니다. ${r && g.k !== 'up' && g.k !== 'mg' ? `${r.now}/${g.target}.` : ''} 다음 시즌에 다시 도전합시다.`);
  }
  out.push(...chalCheck(L, {}));
  if(out.length) sgQ(L, { t:'recap', id:'s' + L.season, lv:L.season, lines:out });
  if(natEligible(L)) sgQ(L, { t:'natcall', id:'n' + L.season });
  if(abroadEligible(L)) sgQ(L, { t:'aboffer', id:'a' + L.season });
}
function sgCheck(L){
  const c = C(L), p = myP(L), s = SG(L); if(!p || c.retired) return;
  if(s.s0 == null) s.s0 = L.season;
  STORY.forEach(st => { if(!s.st[st.id] && st.when(L, c, p, s)){ s.st[st.id] = L.season; sgQ(L, { t:'story', id:st.id }); } });
  if(c.where !== 'abroad'){
    const later = L.season > s.s0;
    if(!s.met.sky && ((c.fame || 0) >= 4 || L.day >= 4 || later)) meet(L, 'sky');
    if(!s.met.jiyu && (L.day >= 8 || later)) meet(L, 'jiyu');
    if(!s.met.chae && (c.hurt > 0 || L.day >= 16 || later)) meet(L, 'chae');
    if(!s.met.seo && c.where === 'team') meet(L, 'seo');
    if(L.phase === 'season' && (!s.goal || s.goal.season !== L.season)) sgQ(L, { t:'goal', id:'g' + L.season });
  }
  if(L.phase === 'done' && s.endS !== L.season && !(typeof awardShowDue === 'function' && awardShowDue(L) && c.where !== 'abroad')){ s.endS = L.season; sgSeasonEnd(L); }
}

/* ---------- 하루 · 경기 ---------- */
function sagaDay(L){
  const c = C(L), p = myP(L), s = SG(L), out = []; if(!p || c.retired) return out;
  // 히로인마다 다른 도움 (호감도 단계가 오를수록 커짐: heroTier)
  const tc = heroTier(L, 'chae'), tj = heroTier(L, 'jiyu');
  if(tc){ addFatigue(c, -[0, 2, 3, 4][tc]); if(c.hurt > 1 && (tc >= 3 || (tc >= 2 && rnd(L) < 0.5))) c.hurt--; }
  if(tj >= 3) addFatigue(c, -3);
  if(tj && (p.cond || 0) < 2 && rnd(L) < [0, 0.08, 0.15, 0.22][tj]){ p.cond = (p.cond || 0) + 1; out.push(`${HEROES.jiyu.n}의 커피 한 잔에 기운이 납니다. 컨디션 ${COND[p.cond]}.`); }
  if(s.married && (p.cond || 0) < -1) p.cond = -1;
  const known = Object.keys(s.met).filter(id => (s.aff[id] || 0) >= 15);
  if(known.length && rnd(L) < 0.07){ const id = s.lover && rnd(L) < 0.6 ? s.lover : sgPick(L, known); out.push(`${HEROES[id].n}에게서 문자: "${sgPick(L, hMsgs(s, id))}"`); aff(L, id, 1); }
  chainDay(L);
  out.push(...chalCheck(L, {}));
  return out;
}
function chainDay(L){
  const c = C(L), p = myP(L), s = SG(L), now = sgDay(L);
  const active = Object.entries(s.ch).filter(([, st]) => !st.done);
  active.forEach(([id, st]) => {
    if(st.wait) return;
    const ch = CHAINS.find(x => x.id === id), step = ch && ch.steps[st.step]; if(!step){ st.done = true; return; }
    if(now < st.at) return;
    const ok = !step.when || step.when(L, c, p, st);
    if(ok || (step.timeout != null && now >= st.at + step.timeout)){ st.wait = 1; sgQ(L, { t:'chain', id }); }
  });
  if(!active.length && rnd(L) < 0.06){
    const list = CHAINS.filter(ch => !s.ch[ch.id] && ch.ok(L, c, p, s));
    if(list.length){ const ch = sgPick(L, list); s.ch[ch.id] = { step:0, at:now, f:{}, wait:1 }; sgQ(L, { t:'chain', id:ch.id }); }
  }
}
function sagaGame(L, G, minor){
  const c = C(L), s = SG(L), out = [], ln = myLine(G, c.id); if(!ln) return out;
  const st = ln.st || {}, dec = G.decision || {};
  const win = dec.w === c.id || dec.s === c.id, good = ln.bat ? (st.h >= 2 || st.hr >= 1) : win;
  const jh = s.ch.junho;
  if(jh && !jh.done && jh.f && jh.f.promise && !jh.f.hit && !minor && (ln.bat ? st.hr >= 1 : win)){ jh.f.hit = 1; out.push('준호와의 약속을 지켰습니다!'); }
  const ts = heroTier(L, 'sky');
  if(!minor && good && ts && rnd(L) < [0, 0.25, 0.5, 1][ts]){ c.fame += 1; out.push(`${HEROES.sky.n}의 기사가 크게 실렸습니다. 인기 1.`); if(ts >= 2 && rnd(L) < 0.2){ c.money += 30; out.push(`인터뷰 사례금 ${won(30)}을 받았습니다.`); } }
  if(!minor && good && s.lover && rnd(L) < 0.3) out.push(`${HEROES[s.lover].n}: "${sgPick(L, HGOOD)}"`);
  out.push(...chalCheck(L, { ln, G, minor }));
  return out;
}
function sgStatus(L){
  const c = C(L), p = myP(L), s = SG(L), out = [`특수 능력: ${skillText(p)}. 능력 포인트 ${s.sp}.`];
  const gl = c.where === 'abroad' ? '' : goalLine(L); if(gl) out.push(gl);
  if(s.married) out.push(`${josa(HEROES[s.married].n, '과', '와')} 함께 살고 있습니다.`);
  else if(s.lover) out.push(`연인: ${HEROES[s.lover].n}, 호감도 ${s.aff[s.lover]}.`);
  return out;
}
// 은퇴 때 덧붙이는 말 (career.js의 careerRetire에서 부름)
function sagaEpilogue(L){
  const s = SG(L), c = C(L), out = [];
  const gold = s.medals.filter(m => m.m === 'gold').length;
  if(s.medals.length) out.push(`국가대표로 국제 대회 ${s.medals.length}번${gold ? `, 금메달 ${gold}개` : ''}.`);
  if(c.abT) out.push(`해외에서 ${c.ab && c.ab.tot && c.ab.tot.g ? '뛰며' : '도전하며'} 넓은 세계를 경험했습니다.`);
  if(s.married) out.push(`은퇴식 맨 앞줄에서 ${josa(HEROES[s.married].n, '이', '가')} 가장 크게 박수를 칩니다.`);
  else if(s.lover) out.push(`관중석의 ${josa(HEROES[s.lover].n, '이', '가')} 눈물을 닦습니다.`);
  const done = Object.values(s.ch).filter(v => v.done).length;
  if(done) out.push(`함께한 사람 이야기 ${done}개, 도전 과제 ${s.done.length}개를 남겼습니다.`);
  return out;
}

/* ---------- 사람 만나기 ---------- */
function peopleScreen(msg){
  const L = CR(), s = SG(L), ids = Object.keys(HEROES).filter(id => s.met[id]);
  const note = ids.length ? [] : ['아직 만난 사람이 없습니다. 시즌을 보내다 보면 여러 사람을 만나게 됩니다.'];
  return { kind:'cr-people', q:'누구를 만날까요?', say: msg, note, back: v => go(careerHome, v), opts:[
    ...ids.map((id, i) => ({ n: i + 1, hid: id, t:`${HEROES[id].n} (${HEROES[id].job})`, s:`${hWord(s, id)}, 호감도 ${s.aff[id] || 0}${heroTier(L, id) ? ` · ${HBUFF[id][heroTier(L, id)].split(/[,.]/)[0]}` : ''}`, act: v => go(() => heroMeet(id), v) })),
    { n:9, t:'돌아가기', act: v => go(careerHome, v) }] };
}
// face: 방금 한 일에 맞춘 표정(0 기본 · 1 웃음 · 2 부끄러움 · 3 걱정), date: 데이트 배경
function heroMeet(id, face, date){
  const L = CR(), c = life(L), s = SG(L), h = HEROES[id], a = s.aff[id] || 0, lv = hLevel(a), done = s.date === dayKey(L), far = c.where === 'abroad';
  const lock = done ? '오늘은 이미 사람을 만났습니다.' : '';
  const mine = s.lover === id || s.married === id;
  const note = [`${h.n}, ${h.job}. ${hWord(s, id)}, 호감도 ${a}.`, h.about, `도움: ${HBUFF[id][heroTier(L, id)] || '친구(호감도 35)가 되면 도움을 받을 수 있습니다.'}`, heroTier(L, id) < 3 && heroTier(L, id) ? `다음 단계: ${HBUFF[id][heroTier(L, id) + 1]}` : '', a >= 55 && !s.lover && !mine ? '호감도가 70이 넘으면 마음을 고백할 수 있습니다.' : ''].filter(Boolean);
  return { kind:'cr-talk', saga:true, title: h.n, who:'h', whoName: h.n, heroine: id, face: face ?? (mine ? 1 : 0), date, bg: far ? 'abroad' : null,
    text: (far ? '(영상 통화) ' : '') + hMsgs(s, id)[(sgDay(L) + id.length) % hMsgs(s, id).length],   // 그날의 한마디 (다시 그려도 바뀌지 않게 날짜로 고름)
    q:`${josa(h.n, '과', '와')} 무엇을 할까요?`, note, back: v => go(peopleScreen, v), opts:[
    { n:1, t: far ? '영상 통화하기' : '이야기 나누기', s: lock || '호감도가 조금 오릅니다.', act: v => done ? stay(lock) : heroAct(id, 'talk', v) },
    { n:2, t:'선물하기', hide: far, s: lock || `${josa(h.n, '은', '는')} ${josa(h.like, '을', '를')} 좋아한다는 소문이 있습니다.`, act: v => done ? stay(lock) : go(() => giftScreen(id), v) },
    { n:3, t:'데이트하기 (100만 원)', hide: far || lv < 2, s: lock || '친구 이상일 때. 호감도가 크게 오르고 피로가 풀립니다.', act: v => done ? stay(lock) : heroAct(id, 'date', v) },
    { n:4, t:'마음을 고백하기', hide: !(a >= 70 && !s.lover && !s.married), s:'연인이 되면 특별한 효과가 생깁니다.', act: v => heroAct(id, 'love', v) },
    { n:5, t:`청혼하기 (반지 ${won(1500)})`, hide: !(s.lover === id && !s.married && a >= 95), s:'평생을 함께할 사람에게.', act: v => heroAct(id, 'wed', v) },
    { n:6, t:'추억 앨범', hide: !((s.cg || {})[id] || []).length, s:`함께한 장면 ${((s.cg || {})[id] || []).length}장`, act: v => go(() => heroAlbum(id, 0), v) },
    { n:9, t:'돌아가기', act: v => go(peopleScreen, v) }] };
}
// 추억 앨범: 본 장면 일러스트를 하나씩
function heroAlbum(id, i){
  const L = CR(), s = SG(L), h = HEROES[id], list = ((s.cg || {})[id] || []).filter(k => CG[k]), k = list[i % list.length];
  const cap = { meet:`${josa(h.n, '과', '와')} 처음 만난 날.`, love:`${josa(h.n, '과', '와')} 연인이 된 날.`, wed:`${josa(h.n, '과', '와')} 함께한 날들.` }[k];
  return { kind:'cr-talk', saga:true, title:`추억 앨범 ${i % list.length + 1}/${list.length}`, who:'h', whoName:h.n, heroine:id, cg: cgUrl(id, k), album:true,
    text:`${CG[k][0]}: ${cap}`, q:`${h.n} 추억 앨범, ${i % list.length + 1}번째 장면. ${CG[k][0]}. ${cap}`, back: v => go(() => heroMeet(id), v), opts:[
    { n:1, t:'다음 장면', hide: list.length < 2, act: v => go(() => heroAlbum(id, i + 1), v) },
    { n:9, t:'돌아가기', act: v => go(() => heroMeet(id), v) }] };
}
function giftScreen(id){
  const L = CR(), c = life(L), h = HEROES[id];
  const list = [['꽃다발', 30, 5], [h.like, h.likeCost, 12], ['비싼 손목시계', 300, id === 'chae' || id === 'jiyu' ? 3 : 9]];
  return { q:`${h.n}에게 무엇을 선물할까요? 가진 돈 ${won(c.money)}.`, back: v => go(() => heroMeet(id), v), opts:[
    ...list.map(([nm, cost, n], i) => ({ n: i + 1, t:`${nm} (${won(cost)})`, act: v => {
      if(c.money < cost){ stay('돈이 모자랍니다.'); return; }
      c.money -= cost; SG(L).date = dayKey(L);
      const say = [n >= 12 ? `${h.n}의 눈이 동그래집니다. "이거 어떻게 알았어요?"` : n <= 3 ? `${josa(h.n, '이', '가')} 조금 부담스러워합니다. "이렇게 비싼 건 안 받아도 돼요…"` : `${josa(h.n, '이', '가')} 환하게 웃습니다.`, aff(L, id, n)];
      saveLeague(); go(() => ({ ...heroMeet(id, n >= 12 ? 1 : n <= 3 ? 3 : 1), pick:`${nm} 선물하기` }), v, say); } })),
    { n:9, t:'돌아가기', act: v => go(() => heroMeet(id), v) }] };
}
function heroAct(id, kind, via){
  const L = CR(), c = life(L), p = myP(L), s = SG(L), h = HEROES[id], say = [];
  if(kind === 'talk'){ s.date = dayKey(L); say.push(sgPick(L, HTALK[id]), aff(L, id, 3 + Math.floor(rnd(L) * 3))); }
  if(kind === 'date'){
    if(c.money < 100){ stay('돈이 모자랍니다.'); return; }
    c.money -= 100; s.date = dayKey(L); addFatigue(c, -10);
    say.push(`${josa(h.n, '과', '와')} 데이트: ${sgPick(L, HDATE[id])}`, up1(p), aff(L, id, 8 + Math.floor(rnd(L) * 5)));
  }
  if(kind === 'love'){
    if((s.aff[id] || 0) < 70 || s.lover){ stay('아직은 때가 아닌 것 같습니다.'); return; }
    s.lover = id; s.aff[id] = 75;
    Object.keys(s.met).forEach(o => { if(o !== id && (s.aff[o] || 0) > 40) s.aff[o] -= 5; });
    say.push(`${h.n}: ${HLOVE[id][0]}`, `${josa(h.n, '과', '와')} 연인이 되었습니다! ${HPERK[id]}`, spGive(L, 1));
    if(id === 'seo') say.push(giveSkill(L, 'cheer'));
    crLog(L, `${josa(h.n, '과', '와')} 연인이 되었습니다.`); sgLog(L, `${josa(h.n, '과', '와')} 연인이 됨`);
    say.push(...chalCheck(L, {}));
  }
  if(kind === 'wed'){
    if(c.money < 1500){ stay('반지를 살 돈이 모자랍니다.'); return; }
    c.money -= 1500; s.married = id; s.aff[id] = 100; c.fame += 5;
    say.push(`${h.n}: ${HLOVE[id][1]}`, `${josa(h.n, '과', '와')} 결혼했습니다! 팬들이 축하를 보냅니다. 인기 5.`, spGive(L, 2));
    crLog(L, `${josa(h.n, '과', '와')} 결혼했습니다.`); sgLog(L, `${josa(h.n, '과', '와')} 결혼`);
    say.push(...chalCheck(L, {}));
  }
  const pick = { talk: c.where === 'abroad' ? '영상 통화하기' : '이야기 나누기', date:'데이트하기', love:'마음을 고백하기', wed:'청혼하기' }[kind];
  const cg = kind === 'love' ? cgSeen(L, id, 'love') : kind === 'wed' ? cgSeen(L, id, 'wed') : null;
  saveLeague(); go(() => ({ ...heroMeet(id, kind === 'love' ? 2 : 1, kind === 'date'), pick, full: kind !== 'talk', cg }), via, say.filter(Boolean));
}

/* ---------- 이야기 메뉴 ---------- */
const sagaSub = L => { const s = SG(L); return `능력 포인트 ${s.sp}${s.lover ? `, 연인 ${HEROES[s.lover].n}` : ''}${s.goal && s.goal.season === L.season ? `, 시즌 목표 ${s.goal.text}` : ''}`; };
function sagaMenu(){
  const L = CR(), c = C(L), p = myP(L), s = SG(L), learned = (p.sk || []).filter(id => !(skillOf(id) || {}).special).length;
  const fit = CHAL.filter(x => !(x.bat && isPit(p)) && !(x.pit && !isPit(p)));
  return { kind:'sg-menu', title:'이야기와 사람들', q:'이야기와 사람들입니다.', note: sgStatus(L), back: v => go(careerHome, v), opts:[
    { n:1, sgi:'skill', t:'특수 능력 배우기', s:`능력 포인트 ${s.sp}, 배운 능력 ${learned}/${SKILL_MAX}`, act: v => go(() => skillScreen(0), v) },
    { n:7, sgi:'up', t:'능력치 올리기', s:'능력 포인트 1로 고른 능력치의 성장 점수 10을 얻습니다.', act: v => go(spTrainScreen, v) },
    { n:2, sgi:'goal', t:'시즌 목표', s: goalLine(L) || '아직 정하지 않았습니다.', act: v => go(goalScreen, v) },
    { n:3, sgi:'chal', t:'도전 과제', s:`${s.done.length}/${fit.length} 달성`, act: v => go(() => chalScreen(0), v) },
    { n:4, sgi:'people', t:'사람 만나기', s:`만난 사람 ${Object.keys(s.met).length}명${s.lover ? `, 연인 ${HEROES[s.lover].n}` : ''}`, act: v => go(peopleScreen, v) },
    { n:5, sgi:'log', t:'지난 이야기', s:`${s.log.length}개`, act: v => go(() => sgLogScreen(0), v) },
    { n:6, sgi:'world', t:'국가대표와 해외', s:`국제 대회 ${s.medals.length}번${c.abT ? ', 해외 진출' : ''}`, act: v => go(worldScreen, v) },
    { n:9, t:'돌아가기', act: v => go(careerHome, v) }] };
}
function skillScreen(page, msg){
  const L = CR(), p = myP(L), s = SG(L), learned = (p.sk || []).filter(id => !(skillOf(id) || {}).special).length;
  const list = SKILLS.filter(k => !k.special && skFits(k, p) && !hasSk(p, k.id)), per = 7, pages = Math.max(1, Math.ceil(list.length / per)), pg = Math.min(page, pages - 1);
  const show = list.slice(pg * per, pg * per + per);
  return { kind:'sg-skill', title:`특수 능력 배우기${pages > 1 ? ` ${pg + 1}/${pages}쪽` : ''}`, sg:{ sp:s.sp, learned, max:SKILL_MAX, have:(p.sk || []).filter(id => !(skillOf(id) || {}).special), page:pg + 1, pages }, q:`어떤 특수 능력을 배울까요? 능력 포인트 ${s.sp}.${pages > 1 ? ` ${pg + 1}/${pages}쪽.` : ''}`, say: msg, note:[`배운 능력: ${skillText(p)}. (${learned}/${SKILL_MAX})`, '능력 포인트는 이야기, 시즌 목표, 도전 과제, 국가대표에서 얻습니다.'], back: v => go(sagaMenu, v), opts:[
    ...show.map((k, i) => ({ n: i + 1, sk:k.id, cost:k.cost, t:`${k.n} (포인트 ${k.cost})`, s:k.d, act: () => {
      if(learned >= SKILL_MAX){ stay(`특수 능력은 ${SKILL_MAX}개까지 배울 수 있습니다.`); return; }
      if(s.sp < k.cost){ stay(`능력 포인트가 모자랍니다. ${k.cost} 필요, 지금 ${s.sp}.`); return; }
      s.sp -= k.cost; const t = giveSkill(L, k.id); saveLeague(); go(() => skillScreen(pg), 'auto', [t]); } })),
    { n:8, t:'다음 쪽', hide: pages <= 1, act: v => go(() => skillScreen((pg + 1) % pages), v) },
    { n:9, t:'돌아가기', act: v => go(sagaMenu, v) }] };
}
function spTrainScreen(msg){
  const L = CR(), c = C(L), p = myP(L), s = SG(L);
  return { kind:'sg-up', title:'능력치 올리기', q:`어떤 능력을 올릴까요? 능력 포인트 ${s.sp}.`, say: msg, back: v => go(sagaMenu, v), opts:[
    ...statKeys(p).map((k, i) => ({ n: i + 1, stat:k, t: ABIL_NAME[k], s:`지금 ${p[k]}, 성장 점수 ${Math.round((c.pts || {})[k] || 0)}/10`, act: () => {
      if(s.sp < 1){ stay('능력 포인트가 모자랍니다.'); return; }
      s.sp--; const up = grow(L, k, 10 / (growMul(growAge(p)) || 1)); saveLeague(); go(spTrainScreen, 'auto', [`${ABIL_NAME[k]}에 능력 포인트를 썼습니다.`, ...up]); } })),
    { n:9, t:'돌아가기', act: v => go(sagaMenu, v) }] };
}
function goalScreen(){
  const L = CR(), s = SG(L), g = s.goal && s.goal.season === L.season ? s.goal : null;
  const note = g ? [goalLine(L), `달성하면 능력 포인트 ${GOAL_TIER[g.tier].sp}, 상금 ${won(GOAL_TIER[g.tier].money)}, 인기 ${GOAL_TIER[g.tier].fame}.`, `지금까지 시즌 목표 달성 ${s.goalWins || 0}번.`] : ['이번 시즌 목표를 아직 정하지 않았습니다.'];
  return { kind:'sg-goal', title:'시즌 목표', q:'시즌 목표입니다.', note, back: v => go(sagaMenu, v), opts:[
    { n:1, t:'목표 정하기', hide: !!g || L.phase !== 'season' || C(L).where === 'abroad', act: v => { sgQ(L, { t:'goal', id:'g' + L.season }); go(careerHome, v); } },
    { n:9, t:'돌아가기', act: v => go(sagaMenu, v) }] };
}
function chalScreen(page){
  const L = CR(), p = myP(L), s = SG(L), list = CHAL.filter(x => !(x.bat && isPit(p)) && !(x.pit && !isPit(p))), per = 10, pages = Math.ceil(list.length / per), pg = page % pages;
  const show = list.slice(pg * per, pg * per + per);
  const note = show.map(x => `${s.done.includes(x.id) ? '달성' : '아직'}: ${x.n} (능력 포인트 ${x.sp || 1})`);
  return { kind:'sg-chal', title:`도전 과제 ${pg + 1}/${pages}쪽`, sg:{ done:s.done.length, total:list.length, page:pg + 1, pages, items: show.map(x => ({ n:x.n, ok:s.done.includes(x.id), sp:x.sp || 1 })) },
    q:`도전 과제 ${s.done.length}/${list.length}. ${pg + 1}/${pages}쪽.`, note, back: v => go(sagaMenu, v), opts:[
    { n:1, t:'다음 쪽', hide: pages <= 1, act: v => go(() => chalScreen(pg + 1), v) }, { n:9, t:'돌아가기', act: v => go(sagaMenu, v) }] };
}
function sgLogScreen(page){
  const L = CR(), s = SG(L), list = s.log.slice().reverse(), per = 10, pages = Math.max(1, Math.ceil(list.length / per)), pg = page % pages;
  const note = list.length ? list.slice(pg * per, pg * per + per).map(x => `${x.season}시즌 ${x.day}일째: ${x.t}`) : ['아직 지난 이야기가 없습니다.'];
  return { kind:'sg-log', title:`지난 이야기 ${pg + 1}/${pages}쪽`, sg:{ page:pg + 1, pages, total:list.length, items: list.slice(pg * per, pg * per + per) }, q:`지난 이야기입니다. ${pg + 1}/${pages}쪽.`, note, back: v => go(sagaMenu, v), opts:[
    { n:1, t:'다음 쪽', hide: pages <= 1, act: v => go(() => sgLogScreen(pg + 1), v) }, { n:9, t:'돌아가기', act: v => go(sagaMenu, v) }] };
}
function worldScreen(){
  const L = CR(), c = C(L), p = myP(L), s = SG(L), note = [];
  note.push(s.medals.length ? `국가대표: ${s.medals.map(m => `${m.season}시즌 ${m.name} ${({ gold:'금메달', silver:'은메달', semi:'4강', group:'조별 리그' })[m.m]}`).join(', ')}.` : '아직 국가대표에 뽑힌 적이 없습니다. 리그에서 손꼽히는 선수가 되거나 인기 40을 넘으면 뽑힙니다.');
  if(s.mil) note.push('아시안게임 금메달로 병역 특례 혜택을 받았습니다.');
  if(c.ab && c.ab.tot && (c.ab.tot.g || 0)) note.push(`해외 통산(${AB_LG[c.ab.lg].n}): ${abLine(p, c.ab.tot)}.`);
  else note.push('해외 진출: 1군에서 세 시즌을 넘게 뛰고 리그 손꼽히는 선수가 되면 시즌 끝에 제안이 옵니다.');
  const A = c.ab && AB_LG[c.ab.lg];
  const sg = { medals: s.medals.map(m => ({ season:m.season, name:m.name, m:m.m })), mil: !!s.mil, ab: c.abT ? { lg: A ? A.n : '', team: c.ab ? c.ab.team : '', seasons: c.ab && c.ab.hist ? c.ab.hist.slice() : [], tot: c.ab && c.ab.tot && (c.ab.tot.g || 0) ? abLine(p, c.ab.tot) : '' } : null };
  return { kind:'sg-world', title:'국가대표·해외 기록', sg, q:'국가대표와 해외 기록입니다.', note, back: v => go(sagaMenu, v), opts:[{ n:9, t:'돌아가기', act: v => go(sagaMenu, v) }] };
}
// 해외에 있을 때의 첫 화면
function abroadHome(L){
  const c = C(L), p = myP(L), ab = c.ab, A = AB_LG[ab.lg];
  if(L.phase !== 'done' && ab.month >= 6){ let g = 0; while(L.phase !== 'done' && g++ < 400) leagueAdvance(L, null); saveLeague(); }
  const note = [`${p.name}, ${p.age}세. ${A.n} ${ab.team}${isPit(p) ? ` ${ab.role || p.role}` : ''}. 적응도 ${ab.adapt}. 가진 돈 ${won(c.money)}. 컨디션 ${COND[p.cond || 0]}.`,
    ab.season && ab.st.g ? `이번 시즌: ${abLine(p, ab.st)}.` : '', `우리 리그: ${L.season}시즌 ${L.phase === 'season' ? `${L.day + 1}일째, ${teamInfo(L.my).short} ${myRank(L).rank}위` : '끝'}.`, ...sgStatus(L)].filter(Boolean);
  const common = [
    { n:5, t:'사람들에게 연락하기', act: v => go(peopleScreen, v) }, { n:6, t:'이야기와 사람들', act: v => go(sagaMenu, v) },
    { n:7, t:'내 가방', act: v => go(bagScreen, v) }, { n:8, t:'우리 리그 순위', act: v => go(standScreen, v) }, { n:9, t:'은퇴하기와 설정', act: v => go(careerSet, v) }];
  if(L.phase !== 'done') return { q:`${ab.season}번째 시즌 ${AB_MON[ab.month]}입니다. 이번 달은 무엇에 집중할까요?`, note, back: v => go(homeScreen, v), opts:[
    ...AB_FOCUS.map((F, i) => ({ n: i + 1, t:`${AB_MON[ab.month]}: ${F.n}`, s:F.s, act: v => { const out = abroadMonth(L, i); saveLeague(); go(careerHome, v, out); } })), ...common] };
  if(!ab.season) return { q:'출국을 앞두고 있습니다.', note, back: v => go(homeScreen, v), opts:[{ n:1, t:'출국하기 (새 시즌 시작)', act: v => careerNextSeason(v) }, ...common] };
  return { q:`${A.n} ${ab.season}번째 시즌이 끝났습니다. 다음 시즌은 어떻게 할까요?`, note, back: v => go(homeScreen, v), opts:[
    { n:1, t:'여기서 한 시즌 더 뛰기', s:'한 살 더 먹고 새 시즌을 시작합니다.', act: v => careerNextSeason(v) },
    { n:2, t:`${josa(teamInfo(L.my).name, '으로', '로')} 돌아가기`, s:'다음 시즌에 우리 팀 1군으로 돌아갑니다.', act: v => { SG(L).returning = true; careerNextSeason(v); } },
    { n:3, t:'은퇴하기', act: () => openDlg('은퇴하기', ['정말 은퇴할까요? 되돌릴 수 없습니다.'], [{ label:'은퇴하기', act: () => careerRetire('click') }, { label:'그만두기' }]) },
    ...common] };
}

/* ---------- 원래 육성 흐름에 끼우기 ---------- */
(() => {
  const home0 = careerHome;
  careerHome = function(){
    LSRC = 'career'; const L = LG();
    if(!L || !L.career || L.career.retired || (typeof SAGA_OFF !== 'undefined' && SAGA_OFF)) return home0();   // SAGA_OFF: 옛 화면 시험용
    const c = C(L); life(L);
    if(c.offer || (c.where !== 'abroad' && typeof awardShowDue === 'function' && awardShowDue(L))) return home0();
    const before = JSON.stringify(SG(L).q);
    sgCheck(L); if(JSON.stringify(SG(L).q) !== before) saveLeague();
    const sc = sgNext(L); if(sc) return sc;
    if(c.where === 'abroad') return abroadHome(L);
    const r = home0();
    if(r && r.kind === 'cr-home' && r.opts) r.opts.push({ n:13, key:'saga', t:'이야기와 사람들', s: sagaSub(L), act: v => go(sagaMenu, v) });
    return r;
  };
  const day0 = careerAfterDay;
  careerAfterDay = function(L){ const out = day0(L); try { out.push(...sagaDay(L)); } catch(e){ console.error(e); } return out; };
  const game0 = careerGrowFromGame;
  careerGrowFromGame = function(L, G, minor){ const out = game0(L, G, minor); try { out.push(...sagaGame(L, G, minor)); } catch(e){ console.error(e); } return out; };
  const stat0 = careerStatus;
  careerStatus = function(L){ const out = stat0(L); try { out.push(...sgStatus(L)); } catch(e){ console.error(e); } return out; };
  const next0 = nextSeasonCore;
  nextSeasonCore = function(L){
    const c = C(L), s = SG(L), back = c.where === 'abroad' && s.returning;
    if(back) c.where = 'minor';
    const r = next0(L);
    if(c.where === 'abroad'){ c.camp = 0; c.ab.season++; c.ab.month = 0; c.ab.st = {}; r.out.push(`${AB_LG[c.ab.lg].n} ${c.ab.team}에서 ${c.ab.season}번째 시즌을 시작합니다. 적응도 ${c.ab.adapt}.`); }
    if(back){ delete s.returning; r.out.push(...abroadRejoin(L)); }
    return r;
  };
})();

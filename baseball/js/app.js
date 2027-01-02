'use strict';
/* ===================== 처음 화면 · 경기 준비 · 설정 · 도움말 ===================== */

/* ---------- 처음 화면 ---------- */
function homeScreen(){
  NEW.quick = false;
  if(typeof ptRestore === 'function') ptRestore();   // 모임 대회에서 나오면 기기의 원래 화면 방식으로 (party.js)
  const sv = loadSaved();
  // 화면 보며 하기: 저장된 경기가 없어도 하던 육성·리그가 있으면 바로 이어 하기 (화면낭독기 방식은 그대로)
  const cont = (() => { if(sv || !VIEW.gfx) return null; const c = peekL('career'), l = peekL('league');
    if(c && c.career && !c.career.retired) return { fn:() => { LSRC = 'career'; return careerHome(); }, s:`선수 육성, ${(c.career.p || findPlayer(c, c.career.id)?.p || {}).name || ''} ${c.season}시즌` };
    if(l) return { fn:() => { LSRC = 'league'; return leagueHome(); }, s:`리그, ${teamInfo(l.my).name} ${l.season}시즌` }; return null; })();
  return { top: installBanner(), hero:true, q:'무엇을 할까요?',
    note:['공 하나하나를 고르며 진행하는 확률 야구입니다.', '번호 키, 화면 단추, 명령 칸 가운데 편한 방법으로 고릅니다.', '0은 지금 상황, 점(.)은 뒤로, 곱하기(*)는 키 안내입니다. 게임 방법은 8번 설정에 있습니다.'],
    opts:[
      { n:1, t:'혼자 하기', s:'컴퓨터 팀과 대결합니다.', act: v => { NEW.kind = '1p'; go(VIEW.gfx ? matchSetupScreen : modeScreen, v); } },
      { n:2, t:'둘이 하기', s:'한 팀이 되어 컴퓨터와 겨루거나, 둘이 대결합니다. 한 기기로도, 각자 휴대폰으로도 됩니다.', act: v => go(duoHomeScreen, v) },
      { n:3, t:'온라인 대전', s:'각자 휴대폰으로 만나 대결합니다. 채팅, 음성 대화, 순위표가 있습니다.', act: v => go(onlineHome, v) },
      { n:4, t:'리그', s: peekL('league') ? `${teamInfo(peekL('league').my).name}, ${peekL('league').season}시즌` : '10개 팀 정규 시즌과 포스트시즌, 기록과 시상식', act: v => go(leagueHome, v) },
      { n:5, t:'선수 육성', s: (() => { const L = peekL('career'); return L && L.career && !L.career.retired ? `${(L.career.p || findPlayer(L, L.career.id)?.p || {}).name}, ${L.season}시즌` : '내 선수 한 명을 키워 명예의 전당까지'; })(), act: v => go(careerHome, v) },
      { n:6, t:'컴퓨터끼리 관전', s:'컴퓨터 두 팀의 경기를 듣습니다.', act: v => { NEW.kind = 'watch'; go(VIEW.gfx ? matchSetupScreen : modeScreen, v); } },
      { n:7, t:'이어하기', hide: !sv && !cont, s: sv && sv.G.duo ? `한 팀으로 둘이, ${sv.G.pre ? '경기 전 준비 중' : situation(sv.G)}` : sv && sv.G.scene && sv.G.scene.td ? `${sv.G.scene.td.m === 'party' ? '모임 대회' : '오늘의 승부'}, ${situation(sv.G)}` : sv ? `${MODE_NAME[sv.G.mode]}, ${sv.G.pre ? '경기 전 준비 중' : situation(sv.G)}` : cont ? cont.s : '', act: v => sv ? resumeGame(v) : go(cont.fn, v) },
      { n:8, t:'설정과 게임 방법', s:'화면 방식, 글자 크기, 화면 색, 읽어 주기, 배경음악, 효과음, 게임 방법과 키 안내', act: v => go(() => settingsScreen(() => go(homeScreen, 'click')), v) },
      { n:9, t:'홈 화면에 설치하기', hide: !canInstall(), s:'아이콘으로 바로 열고 화면을 넓게 씁니다.', act: () => doInstall() },
      { n:10, t:'미니게임', s:'타격 연습장, 번트 챌린지, 도루 챌린지', act: v => mgOpen('home', v) },
      { n:11, t:'내 구단', s: typeof CLUB !== 'undefined' && CLUB ? `${CLUB.name}, 코인 ${coins()}개. 선수 뽑기와 이적시장` : '2026 KBO 선수 카드를 뽑아 내 구단을 꾸립니다.', act: v => clubOpen(v) },
      { n:12, t:'상황 도전', hide: typeof scnHomeScreen !== 'function', s: typeof sceneSub === 'function' ? sceneSub() : '', act: v => go(scnHomeScreen, v) },
      { n:13, t:'오늘의 승부', hide: typeof tdHomeScreen !== 'function', s: typeof tdSub === 'function' ? tdSub() : '', act: v => go(tdHomeScreen, v) },
      { n:14, t:'모임 대회', hide: typeof ptEntry !== 'function', s: (() => { const P = typeof ptLoad === 'function' ? ptLoad() : null; return P ? ptSub(P) : '한 기기로 2명에서 8명까지, 저마다 편한 화면 방식으로 돌아가며 겨룹니다.'; })(), act: v => go(ptEntry, v) },
      { n:15, t:'라디오 중계', hide: typeof radioScreen !== 'function', s:'컴퓨터 두 팀의 경기를 라디오처럼 이어 듣습니다. 화면을 꺼도 들립니다.', act: v => go(radioScreen, v) },
    ] };
}

/* ---------- 경기 준비 ---------- */
const MODE_NAME = { simple:'간단 모드', detail:'정밀 모드', manager:'감독 모드' };
const NEW = { kind:'1p', mode:'simple', unit:'pitch', a:null, b:null, first:1, innings:3, diff:1 };
const teamLabel = k => { const t = teamInfo(k); return `${t.name} (${STYLES[t.style].name})`; };
// 지난번 설정으로 바로 시작: 혼자·둘이 하기·관전마다 마지막으로 시작한 경기 설정을 기기에 저장 (차례로 묻는 화면을 건너뜀)
const LAST_KEYS = ['mode', 'unit', 'a', 'b', 'first', 'innings', 'diff'];
function saveLastNew(){ if(!['1p', '2p', 'watch'].includes(NEW.kind)) return; const all = ls.get('bb_lastnew', {}); all[NEW.kind] = Object.fromEntries(LAST_KEYS.map(k => [k, NEW[k]])); ls.set('bb_lastnew', all); }
function lastNew(){ const x = (ls.get('bb_lastnew', {}) || {})[NEW.kind]; if(!x || !MODE_NAME[x.mode]) return null; if([x.a, x.b].some(k => !k || (k === 'center' && typeof CENTER !== 'undefined' && !CENTER) || (k === 'club' && (typeof CLUB === 'undefined' || !CLUB)))) return null; return x; }   // 지운 우리 센터 팀이면 쓰지 않음
function lastNewText(x){ return `${MODE_NAME[x.mode]}${x.mode === 'simple' ? (x.unit === 'pa' ? ' 타석 한 번에' : ' 공 하나씩') : ''}, ${x.innings}이닝, ${teamInfo(x.a).name} 대 ${teamInfo(x.b).name}`; }
function modeScreen(){
  const last = NEW.kind === 'league' || NEW.kind === 'online' ? null : lastNew();
  return { q: NEW.kind === 'league' ? '내 팀 경기를 어떤 방식으로 할까요? 나중에 리그 설정에서 바꿀 수 있습니다.' : '어떤 방식으로 할까요?', back: v => go(NEW.kind === 'online' ? onlineHome : NEW.kind === 'league' ? leagueHome : NEW.kind === '2p' ? duoHomeScreen : homeScreen, v), opts:[
    { n:1, t:'간단 모드', s:'주사위로 결과를 정하는 쉬운 야구입니다. 처음 해 보는 분께 알맞습니다.', act: v => { NEW.mode = 'simple'; go(unitScreen, v); } },
    { n:2, t:'정밀 모드 (직접 고르기)', s:`공 하나마다 무엇을 직접 고를지 정합니다 (지금: ${pickName()}). 선수 능력치, 컨디션, 바람, 수비 위치가 결과를 바꿉니다.`,
      act: v => { NEW.mode = 'detail'; if(NEW.kind === 'watch') go(() => teamScreen(0), v); else go(() => picksScreen(w => go(() => teamScreen(0), w), v2 => go(modeScreen, v2)), v); } },
    { n:3, t:'감독 모드', s:'선수들이 알아서 던지고 치고, 감독은 타순, 선발 투수, 작전, 대타, 투수 교체만 지시합니다. 중요한 순간에만 묻습니다.', act: v => { NEW.mode = 'manager'; go(() => teamScreen(0), v); } },
    { n:4, t:'지난번 설정으로 바로 시작', hide: !last, s: last ? lastNewText(last) : '', act: v => { Object.assign(NEW, last); startGame(newOpts(), v); } },
  ] };
}
function unitScreen(){
  const set = (u, v) => { NEW.unit = u; go(() => teamScreen(0), v); };
  return { q:'간단 모드를 어떻게 진행할까요?', back: v => go(modeScreen, v), opts:[
    { n:1, t:'공 하나씩', s:'한 번 고를 때마다 공 하나를 던지고 칩니다. 볼카운트가 쌓이고, 볼넷과 삼진도 공 하나하나로 정해집니다.', act: v => set('pitch', v) },
    { n:2, t:'타석 한 번에', s:'타석마다 한 번만 고르면 결과가 바로 나옵니다. 빠르게 진행됩니다.', act: v => set('pa', v) },
  ] };
}
function teamScreen(which, page = 0){
  const q = NEW.kind === '1p' || NEW.kind === 'online' || NEW.kind === 'league' || NEW.kind === 'career' ? (which ? '상대 팀을 고르세요.' : '내 팀을 고르세요.')
          : NEW.kind === '2p' ? (which ? '둘째 사람의 팀을 고르세요.' : '첫째 사람의 팀을 고르세요.')
          : (which ? '홈 팀을 고르세요.' : '원정 팀을 고르세요.');
  const taken = which ? NEW.a : null;
  // 우리 센터 팀(만들었으면)은 맨 앞에. 온라인 대전은 상대 기기에 팀 자료가 없어서 빼고, 리그·육성에서는 손잡다 핸즈 자리에 들어감
  const clubOk = NEW.kind === 'league' && !which && typeof CLUB !== 'undefined' && CLUB && typeof clubReady === 'function' && clubReady();   // 리그: 내 구단(KBO 선수 카드)으로도 뜀
  const list = [...(clubOk ? [clubInfo()] : []), ...(CENTER && NEW.kind !== 'online' ? [centerInfo()] : []), ...TEAMS].filter(t => t.key !== taken);
  let set = (k, v) => {
    if(NEW.quick){ if(which) NEW.b = k; else { NEW.a = k; if(NEW.b === k) NEW.b = null; } go(matchSetupScreen, v); return; }   // 한 화면 경기 설정에서 팀만 바꿈
    if(which){ NEW.b = k; go(NEW.kind === 'watch' ? inningsScreen : sideScreen, v); }
    else { NEW.a = k; go(NEW.kind === 'league' ? leagueLenScreen : NEW.kind === 'career' ? careerLenScreen : () => teamScreen(1), v); }
  };
  // 10팀이라 한 쪽에 8팀씩: 9번은 다음 쪽 / 앞 쪽
  const desc = t => t.key === 'club' ? '내 구단 (KBO 선수 카드). 리그를 만들 때의 편성으로 시즌을 치릅니다.' : `${STYLES[t.style].name}. 홈구장 ${parkInfo(t.key).name}: ${parkInfo(t.key).desc}`;
  // 화면 보며 하기: 한 화면에 모든 팀 (번호 키는 1~9, 그 뒤는 눌러서)
  if(VIEW.gfx){
    // 화면 보며 하기: 팀을 눌러 고른 뒤(TSEL) 아래의 "이 팀으로"를 눌러야 정해짐. 번호 키는 바로 정함
    if(!TSEL || !list.some(t => t.key === TSEL)) TSEL = list.some(t => t.key === (which ? NEW.b : NEW.a)) ? (which ? NEW.b : NEW.a) : list[0].key;
    const set0 = set; set = (k, v) => { TSEL = null; set0(k, v); };
    const opts = list.map((t, i) => ({ n: i + 1, key: t.key, t: t.name, s: desc(t), act: v => set(t.key, v) }));
    opts.push({ n: list.length + 1, t:'아무 팀이나', s:'무작위로 고릅니다.', act: v => set(list[Math.floor(Math.random() * list.length)].key, v) });
    if(NEW.kind !== 'online' && !which) opts.push({ n: list.length + 2, t: CENTER ? '우리 팀 고치기' : '우리 센터 팀 만들기', s:'이용자 이름과 별명으로 팀과 선수를 만들고 능력치를 정합니다.', act: v => go(() => centerEdit(w => go(() => teamScreen(which), w)), v) });
    return { kind:'team-pick', q, opts, which, set: (k, v) => { TSEL = v; }, back: v => { TSEL = null; go(NEW.quick ? matchSetupScreen : which ? () => teamScreen(0) : NEW.kind === 'career' ? careerTypeScreen : NEW.mode === 'simple' ? unitScreen : modeScreen, v); } };
  }
  const shown = page ? list.slice(8) : list.slice(0, 8);
  const opts = shown.map((t, i) => ({ n: i + 1, t: t.name, s: desc(t), act: v => set(t.key, v) }));
  if(page) opts.push({ n: shown.length + 1, t:'아무 팀이나', s:'무작위로 고릅니다.', act: v => set(list[Math.floor(Math.random() * list.length)].key, v) });
  opts.push(page ? { n:9, t:'앞 쪽 팀 보기', act: v => go(() => teamScreen(which, 0), v) }
                 : { n:9, t:'다른 팀 더 보기', s: list.slice(8).map(t => t.name).join(', ') + ', 아무 팀이나', act: v => go(() => teamScreen(which, 1), v) });
  return { q: q + (page ? ' (두 번째 쪽)' : ''), opts, back: v => go(page ? () => teamScreen(which, 0) : which ? () => teamScreen(0) : NEW.kind === 'career' ? careerTypeScreen : NEW.mode === 'simple' ? unitScreen : modeScreen, v) };
}
function sideScreen(){
  const me = NEW.kind === '2p' ? '첫째 사람 팀' : '내 팀';
  const set = (f, v) => { NEW.first = f; go(inningsScreen, v); };
  return { q:`${me}(${teamInfo(NEW.a).short})이 먼저 공격할까요?`, back: v => go(() => teamScreen(1), v), opts:[
    { n:1, t:'먼저 공격', s:'원정 팀이 되어 매회 초에 공격합니다.', act: v => set(1, v) },
    { n:2, t:'나중에 공격', s:'홈 팀이 되어 매회 말에 공격합니다. 끝내기 승리를 노릴 수 있습니다.', act: v => set(2, v) },
    { n:3, t:'무작위', act: v => set(Math.random() < 0.5 ? 1 : 2, v) },
  ] };
}
function inningsScreen(){
  const set = (n, v) => { NEW.innings = n; if(NEW.kind === 'online') createRoomFlow(v); else go(NEW.kind === '1p' ? diffScreen : readyScreen, v); };
  return { q:'몇 이닝 경기를 할까요?', back: v => go(NEW.kind === 'watch' ? () => teamScreen(1) : sideScreen, v), opts:[
    { n:1, t:'1이닝', s:'맛보기. 몇 분이면 끝납니다.', act: v => set(1, v) },
    { n:2, t:'3이닝', s:'짧은 경기.', act: v => set(3, v) },
    { n:3, t:'5이닝', act: v => set(5, v) },
    { n:4, t:'7이닝', act: v => set(7, v) },
    { n:5, t:'9이닝', s:'정식 경기. 정밀 모드는 꽤 오래 걸립니다.', act: v => set(9, v) },
  ] };
}
function diffScreen(){
  const set = (d, v) => { NEW.diff = d; go(readyScreen, v); };
  return { q:'컴퓨터 팀의 수준을 고르세요.', back: v => go(inningsScreen, v), opts:[
    { n:1, t:'쉬움', s:'컴퓨터 팀 능력치가 조금 낮고, 치기 좋은 공을 자주 던집니다.', act: v => set(0, v) },
    { n:2, t:'보통', act: v => set(1, v) },
    { n:3, t:'어려움', s:'컴퓨터 팀 능력치가 조금 높습니다.', act: v => set(2, v) },
  ] };
}
function newOpts(){
  const meFirst = NEW.first === 1;
  const teams = NEW.kind === 'watch' ? [NEW.a, NEW.b] : meFirst ? [NEW.a, NEW.b] : [NEW.b, NEW.a];
  let ctrl = ['cpu', 'cpu'], who = ['', ''];
  if(NEW.kind === '1p') ctrl = meFirst ? ['human', 'cpu'] : ['cpu', 'human'];
  if(NEW.kind === '2p'){ ctrl = ['human', 'human']; who = meFirst ? ['첫째 사람', '둘째 사람'] : ['둘째 사람', '첫째 사람']; }
  return { mode: NEW.mode, unit: NEW.unit, innings: NEW.innings, teams, ctrl, who, diff: NEW.diff, easy: SET.easy ?? 1, rev: SET.rev ?? 2, seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 };
}
function readyScreen(){
  const o = newOpts();
  const role = ti => NEW.kind === '1p' ? (o.ctrl[ti] === 'human' ? '내 팀' : '컴퓨터') : NEW.kind === '2p' ? o.who[ti] : '컴퓨터';
  const say = [
    `${MODE_NAME[NEW.mode]}${NEW.mode === 'simple' ? (NEW.unit === 'pitch' ? '(공 하나씩)' : '(타석 한 번에)') : ''}, ${NEW.innings}이닝 경기입니다.`,
    `원정(먼저 공격): ${teamLabel(o.teams[0])}, ${role(0)}.`,
    `홈(나중에 공격): ${teamLabel(o.teams[1])}, ${role(1)}.`,
    `경기장: ${parkInfo(o.teams[1]).name}. ${parkInfo(o.teams[1]).desc}`,
  ];
  if(NEW.kind === '1p') say.push(`컴퓨터 수준: ${['쉬움', '보통', '어려움'][NEW.diff]}.`);
  if(NEW.kind === '2p') say.push('수비하는 사람이 먼저 공을 고르고, 기기를 넘겨 공격하는 사람이 고릅니다.');
  return { q:'이대로 시작할까요?', say, back: v => go(NEW.kind === '1p' ? diffScreen : inningsScreen, v), opts:[
    { n:1, t:'경기 시작', act: v => { saveLastNew(); startGame(newOpts(), v); } },
    { n:2, t:'처음부터 다시 고르기', act: v => go(modeScreen, v) },
  ] };
}

/* ---------- 한 화면 경기 설정 (화면 보며 하기: 혼자·둘이 하기·관전) ----------
   소리와 글로 하기는 차례로 묻는 화면(modeScreen → … → readyScreen)을 그대로 쓰고, 화면 보며 하기는 이 한 화면에서 모두 정함.
   선택지를 고를 때마다 값이 다음 것으로 바뀜(숫자 키도 됨). 화면 보며 하기 그림은 skin-setup(skin.js)이 바로 고르는 단추로 그림 */
const SETUP_MODES = [['simple', 'pitch', '간단 · 공 하나씩'], ['simple', 'pa', '간단 · 타석 한 번에'], ['detail', null, '정밀'], ['manager', null, '감독']];
const setupModeIdx = () => Math.max(0, SETUP_MODES.findIndex(m => m[0] === NEW.mode && (m[0] !== 'simple' || m[1] === NEW.unit)));
function setupFill(){
  const keys = [...(CENTER && NEW.kind !== 'online' ? ['center'] : []), ...TEAMS.map(t => t.key)];   // 온라인 대전은 상대 기기에 우리 센터 팀 자료가 없어서 뺌
  if(!keys.includes(NEW.a)) NEW.a = keys[0];
  if(!NEW.b || NEW.b === NEW.a || !keys.includes(NEW.b)) NEW.b = keys.filter(k => k !== NEW.a)[Math.floor(Math.random() * (keys.length - 1))];
  if(![1, 3, 5, 7, 9].includes(NEW.innings)) NEW.innings = 3;
}
function matchSetupScreen(){
  NEW.quick = true; setupFill();
  const k = NEW.kind, A = teamInfo(NEW.a), B = teamInfo(NEW.b), m = SETUP_MODES[setupModeIdx()];
  const who = k === '2p' ? ['첫째 사람 팀', '둘째 사람 팀'] : k === 'watch' ? ['원정 팀', '홈 팀'] : ['내 팀', '상대 팀'];
  const pickTeam = which => v => go(() => teamScreen(which), v);
  return { kind:'setup', q: k === '2p' ? '둘이 하기 경기를 정하세요.' : k === 'watch' ? '관전할 경기를 정하세요.' : k === 'online' ? '온라인 대전 방을 정하세요.' : '혼자 하기 경기를 정하세요.',
    back: v => { NEW.quick = false; go(k === 'online' ? onlineHome : k === '2p' ? duoHomeScreen : homeScreen, v); }, opts:[
    { n:1, key:'a', t:`${who[0]}: ${A.name}`, act: pickTeam(0) },
    { n:2, key:'b', t:`${who[1]}: ${B.name}`, act: pickTeam(1) },
    { n:3, key:'mode', t:`경기 방식: ${m[2]}`, act: () => { const x = SETUP_MODES[(setupModeIdx() + 1) % SETUP_MODES.length]; NEW.mode = x[0]; if(x[1]) NEW.unit = x[1]; stay(`경기 방식 ${x[2]}`); } },
    { n:4, key:'first', hide: k === 'watch', t:`공격 순서: ${NEW.first === 2 ? '나중에 공격 (홈)' : '먼저 공격 (원정)'}`, act: () => { NEW.first = NEW.first === 2 ? 1 : 2; stay(NEW.first === 2 ? '나중에 공격' : '먼저 공격'); } },
    { n:5, key:'inn', t:`이닝: ${NEW.innings}이닝`, act: () => { const L = [1, 3, 5, 7, 9]; NEW.innings = L[(L.indexOf(NEW.innings) + 1) % L.length]; stay(`${NEW.innings}이닝`); } },
    { n:6, key:'diff', hide: k !== '1p', t:`컴퓨터 수준: ${['쉬움', '보통', '어려움'][NEW.diff]}`, act: () => { NEW.diff = (NEW.diff + 1) % 3; stay(`컴퓨터 수준 ${['쉬움', '보통', '어려움'][NEW.diff]}`); } },
    { n:7, key:'picks', hide: NEW.mode !== 'detail' || k === 'watch', t:`직접 고를 것: ${pickName()}`, act: v => go(() => picksScreen(w => go(matchSetupScreen, w), w => go(matchSetupScreen, w)), v) },
    { n:9, key:'start', t: k === 'online' ? '방 만들기' : '경기 시작', act: v => { NEW.quick = false; if(k === 'watch') NEW.first = 1; if(k === 'online') createRoomFlow(v); else { saveLastNew(); startGame(newOpts(), v); } } },
  ] };
}

/* ---------- 설정 ---------- */
const FS_NAMES = ['보통', '크게', '아주 크게', '가장 크게'];
const THEMES = { dark:'어두운 화면 (고대비)', light:'밝은 화면', yellow:'노랑 바탕에 검정 글씨' };
const VOICES = { sr:'화면 낭독기 (보이스오버·톡백·점자)', tts:'기기 음성으로 읽기', rec:'녹음한 안내 목소리로 읽기', off:'읽지 않기' };
const onOff = b => b ? '켬' : '끔';
const sndName = () => !SET.snd ? '끔' : SET.sndKind === 'synth' ? '간단한 소리' : '야구장 소리';
function cycle(list, cur){ const i = list.indexOf(cur); return list[(i + 1) % list.length]; }
const VIEWS = { gfx:'화면 보며 하기 (비장애인 모드)', a11y:'소리와 글로 하기 (시각장애인 모드)' };
// 화면 방식을 정하면 그에 맞는 기본값도 함께 바꿈 (나중에 설정에서 하나씩 다시 바꿀 수 있음)
function setView(v){
  SET.view = v;
  if(v === 'gfx'){ SET.voice = 'off'; SET.crowd = true; }
  else { SET.voice = 'sr'; SET.crowd = false; }
  SET.cast = true;
  saveSet(); if(typeof crowdSync === 'function') crowdSync();
  if(v === 'gfx' && typeof gfxLoad === 'function') gfxLoad();
}
function viewScreen(after){
  return { top: SET.view ? '' : installBanner(), q:'어떤 방식으로 하실지 골라 주세요. 나중에 설정에서 바꿀 수 있습니다.', back: SET.view ? v => after(v) : null, opts:[
    { n:1, t: VIEWS.gfx, s:'귀여운 도트 그림으로 투구와 타구를 보여 주고, 효과음과 관중 소리를 냅니다. 글을 읽어 주지는 않습니다.', act: v => { setView('gfx'); after(v); } },
    { n:2, t: VIEWS.a11y, s:'보이스오버·톡백, 점자 단말기, 숫자판 키보드로 합니다. 모든 상황을 말과 글로 알려 줍니다.', act: v => { setView('a11y'); after(v); } },
  ] };
}
/* 설정: 탭마다 번호 1~8은 그 탭의 항목, 9번은 다음 탭. 좌우 화살표·탭 단추로도 탭을 옮김.
   탭: 경기(내가 고르는 방법) · 규칙(경기 규칙) · 소리 · 화면 · 접근성(소리와 글로 하기만) · 기타(팀·온라인·저장·도움말)
   화면 보며 하기에서는 낭독기·키보드용 항목(접근성 탭)을 보이지 않음. 한 탭에 보이는 항목은 8개까지(진동은 화면 보며 하기면 기타 탭, 소리와 글로 하기면 접근성 탭). 설정 값 이름(SET.*)은 그대로 */
const setTabs = () => VIEW.gfx ? ['경기', '규칙', '소리', '화면', '기타'] : ['경기', '규칙', '소리', '화면', '접근성', '기타'];
const DELIVER = { both:'소리와 글', sound:'소리만', text:'글만' };
let SET_TAB = 0;
function settingsScreen(backTo, tab){
  const TABS = setTabs(), n = TABS.length;
  if(tab != null) SET_TAB = tab;
  if(SET_TAB >= n) SET_TAB = 0;
  const T = SET_TAB;
  const ch = (fn, label) => () => { fn(); saveSet(); stay(label()); };
  const here = () => go(() => settingsScreen(backTo), 'click');
  const goTab = (idx, v) => go(() => settingsScreen(backTo, idx), v);
  const I = {
    view: { t:`화면 방식: ${VIEWS[SET.view] || VIEWS.a11y}`, s:'고르면 화면 방식 고르기로 갑니다. 읽어 주기와 관중 소리도 그 방식에 맞게 바뀝니다.', act: v => go(() => viewScreen(w => go(() => settingsScreen(backTo), w)), v) },
    easy: { t:`타격 난이도: ${EASY_NAME[SET.easy ?? 1]}`, s:'쉬움일수록 잘 맞히고 안타·볼넷·진루가 많아집니다. 다음 경기부터 적용합니다. (리그의 다른 팀 경기는 늘 현실)', act: ch(() => { SET.easy = cycle([1, 2, 0], SET.easy ?? 1); }, () => `타격 난이도 ${EASY_NAME[SET.easy]}`) },
    picks: { t:`정밀 모드에서 직접 고를 것: ${pickName()}`, s:'구종만 · 구종과 코스 · 전부 · 내 맘대로', act: v => go(() => picksScreen(w => go(() => settingsScreen(backTo), w)), v) },
    fine: { t:`세밀하게 고르기: 구속 ${onOff(picks().pow9)} · 스윙 ${onOff(picks().swing9)} · 노려 치기 ${onOff(picks().aim)}`, s:'구속 9단계, 스윙 세기 9단계, 노려 치기를 켜고 끕니다.', act: v => go(() => picksFine(w => go(() => settingsScreen(backTo), w), null, true), v) },
    timing: { t:`타이밍 맞춰 치기: ${onOff(!!SET.timing)}`, hide: !VIEW.gfx, s:'정밀 모드에서 치기를 고르면 공이 들어오는 순간에 맞춰 한 번 더 누릅니다. 타이밍이 좋으면 잘 맞고, 빠르거나 늦으면 빗맞습니다. 끝까지 누르지 않으면 지켜봅니다. 온라인 대전에서는 쓰지 않습니다.', act: ch(() => { SET.timing = !SET.timing; }, () => `타이밍 맞춰 치기 ${onOff(!!SET.timing)}`) },
    pickThrow: { t:`송구 고르기: ${SET.pickThrow === false ? '끔' : '켬'}`, s:'정밀 모드에서 내가 수비할 때, 땅볼을 잡은 뒤 던질 베이스를 직접 고릅니다. 끄면 컴퓨터가 정합니다.', act: ch(() => { SET.pickThrow = SET.pickThrow === false; }, () => `송구 고르기 ${SET.pickThrow === false ? '끔' : '켬'}`) },
    center: { t: CENTER ? `우리 센터 팀 고치기 (${CENTER.name})` : '우리 센터 팀 만들기', s:'이용자 이름과 별명으로 팀과 선수를 만들고 능력치를 정합니다. 혼자·둘이 하기, 관전, 리그, 선수 육성에서 고를 수 있습니다.', act: v => go(() => centerEdit(w => go(() => settingsScreen(backTo), w)), v) },
    watch: { t:`관전 자동 재생 간격: ${SET.watch}초`, act: ch(() => { SET.watch = cycle([2, 4, 6, 8, 12], SET.watch); }, () => `자동 재생 ${SET.watch}초`) },
    dice: { t:`판정 과정 보기: ${onOff(SET.dice)}`, s:'주사위와 확률을 기록에 함께 보여 줍니다. 테이블 게임처럼 판정을 확인할 수 있습니다.', act: ch(() => { SET.dice = !SET.dice; }, () => `판정 과정 보기 ${onOff(SET.dice)}`) },
    throwSec: { t:`송구 선택 시간: ${SET.throwSec ? SET.throwSec + '초' : '제한 없음'}`, hide: SET.pickThrow === false, s:'시간을 정하면 그 안에 고르지 않을 때 컴퓨터가 정합니다. 제한 없음(기본), 6초, 10초 순서로 바뀝니다.', act: ch(() => { SET.throwSec = SET.throwSec === 0 ? 6 : SET.throwSec === 6 ? 10 : 0; }, () => `송구 선택 시간 ${SET.throwSec ? SET.throwSec + '초' : '제한 없음'}`) },
    rev: { t:`비디오 판독 기회: 팀마다 ${SET.rev ?? 2}번`, s:'새로 시작하는 경기부터 적용합니다. 0번이면 판독이 없습니다. (리그와 육성은 늘 2번)', act: ch(() => { SET.rev = ((SET.rev ?? 2) + 1) % 4; }, () => `비디오 판독 기회 ${SET.rev}번`) },
    mercy: { t:`콜드게임: ${onOff(!!SET.mercy)}`, s:'켜면 9이닝 경기에서 7회가 끝난 뒤 10점 이상 차이가 나면 그대로 경기를 끝냅니다. 내가 하는 경기에만 적용하고, 리그의 다른 팀 경기는 끝까지 합니다. 새로 시작하는 경기부터 적용합니다.', act: ch(() => { SET.mercy = !SET.mercy; }, () => `콜드게임 ${onOff(!!SET.mercy)}`) },
    weather: { t:`날씨와 비: ${onOff(SET.weather !== false)}`, s:'켜면 리그와 선수 육성에서 가끔 비 때문에 경기가 취소(시즌 끝에 다시 함)되거나, 경기 중에 잠시 멈춥니다. 5회를 마친 뒤에 비가 그치지 않으면 강우 콜드게임으로 끝납니다. 돔구장은 비가 오지 않습니다.', act: ch(() => { SET.weather = SET.weather === false; }, () => `날씨와 비 ${onOff(SET.weather !== false)}`) },
    away: { t:`온라인에서 상대가 없을 때: ${SET.awaySec === 0 ? '기다리기만' : (SET.awaySec ?? 60) + '초 뒤 컴퓨터가 대신 고르기'}`, s:'방장일 때, 상대 기기의 연결이 끊긴 채 이 시간이 지나면 컴퓨터가 상대 차례를 대신 고릅니다. 상대가 돌아오면 바로 다시 상대가 고릅니다.', act: ch(() => { SET.awaySec = cycle([60, 120, 30, 0], SET.awaySec ?? 60); }, () => `상대가 없을 때 ${SET.awaySec === 0 ? '기다리기만' : SET.awaySec + '초 뒤 대신 고르기'}`) },
    voice: { t:`읽어 주기: ${VOICES[SET.voice]}`, s:'화면 낭독기를 쓰지 않는다면 기기 음성으로 바꾸세요. 화면 낭독기와 기기 음성을 함께 켜면 두 번 읽습니다.', act: ch(() => { SET.voice = cycle(Object.keys(VOICES), SET.voice); }, () => `읽어 주기 ${VOICES[SET.voice]}`) },
    optRead: { t:`선택지 읽기: ${SET.optRead === 'always' ? '매번' : '바뀔 때만'}`, hide: SET.voice !== 'rec', s:'녹음한 안내 목소리로 읽을 때, 공마다 같은 선택지를 다시 읽을지 정합니다. 바뀔 때만(기본)이면 질문만 읽고, 우물 정(#) 키로 선택지를 다시 듣습니다.', act: ch(() => { SET.optRead = SET.optRead === 'always' ? 'change' : 'always'; }, () => `선택지 읽기 ${SET.optRead === 'always' ? '매번' : '바뀔 때만'}`) },
    deliver: { t:`경기 결과 전달: ${DELIVER[SET.deliver || 'both']}`, s:'소리와 글: 중계 음성으로 듣고, 결과 글도 화면과 점자 단말기에 남깁니다(낭독기는 중계와 겹치지 않게 질문부터 읽습니다). 소리만: 결과 글을 숨깁니다. 글만: 중계 음성으로 결과를 말하지 않고 낭독기가 글을 읽습니다.',
        act: ch(() => { SET.deliver = cycle(['both', 'sound', 'text'], SET.deliver || 'both'); }, () => `경기 결과 전달 ${DELIVER[SET.deliver]}`) },
    pad: { t:`코스 번호 배열: ${SET.pad === 'pc' ? '컴퓨터 숫자판식 (7 8 9가 위)' : '전화기식 (1 2 3이 위)'}`, s:'코스를 고를 때 숫자와 스트라이크 존 칸을 맞추는 방법입니다. 쓰는 키보드의 숫자 배열에 맞추세요.', act: ch(() => { SET.pad = SET.pad === 'pc' ? 'phone' : 'pc'; }, () => `코스 번호 ${SET.pad === 'pc' ? '7 8 9가 높은 공' : '1 2 3이 높은 공'}`) },
    padDir: { t:`숫자판 방향 배치: ${onOff(!!SET.padDir)}`, hide: VIEW.gfx, s:'켜면 코스·높이·붙이기를 숫자판 방향대로 놓습니다. 왼손 타자는 좌우가 뒤집힙니다.', act: ch(() => { SET.padDir = !SET.padDir; }, () => `숫자판 방향 배치 ${onOff(!!SET.padDir)}`) },
    quick: { t:`명령 칸 숫자 바로 고르기: ${onOff(SET.quick)}`, s:'켜면 명령 칸에 숫자 하나만 적어도 바로 고릅니다. 끄면 입력 키를 눌러야 고릅니다. 선택지가 열 개를 넘는 화면에서는 두 자리를 연달아 누르세요.', act: ch(() => { SET.quick = !SET.quick; }, () => `숫자 바로 고르기 ${onOff(SET.quick)}`) },
    vib: { t:`진동: ${onOff(SET.vib)}`, s:'안드로이드 휴대폰에서 스트라이크, 볼, 안타, 홈런, 아웃, 득점 등을 진동 모양으로 알립니다.', act: ch(() => { SET.vib = !SET.vib; }, () => `진동 ${onOff(SET.vib)}`) },
    vibInfo: { t:'진동 뜻 익히기', s:'진동 모양을 하나씩 느껴 보고 뜻을 듣습니다.', act: v => go(() => vibScreen(w => go(() => settingsScreen(backTo), w)), v) },
    lowvis: { t:`저시력 크게 보기: ${onOff(!!SET.lowvis)}`, hide: VIEW.gfx, s:'켜면 단추와 글자를 크게 보여 줍니다. 끄면 한 화면에 더 많이 보이게 작게 보여 줍니다.', act: ch(() => { SET.lowvis = !SET.lowvis; applySet(); }, () => `저시력 크게 보기 ${onOff(!!SET.lowvis)}`) },
    fs: { t:`글자 크기: ${FS_NAMES[SET.fs]}`, act: ch(() => { SET.fs = (SET.fs + 1) % FS_NAMES.length; }, () => `글자 크기 ${FS_NAMES[SET.fs]}`) },
    night: { t:`야구장 시간: ${({ auto:'자동 (저녁 6시부터 밤)', day:'낮', night:'밤' })[SET.night || 'auto']}`, hide: !VIEW.gfx, s:'밤에는 조명탑이 켜진 밤 야구장 그림으로 경기합니다. 다음 경기부터 바뀝니다.', act: ch(() => { SET.night = cycle(['auto', 'day', 'night'], SET.night || 'auto'); }, () => `야구장 시간 ${({ auto:'자동', day:'낮', night:'밤' })[SET.night]}`) },
    theme: { t:`화면 색: ${THEMES[SET.theme]}`, hide: VIEW.gfx, act: ch(() => { SET.theme = cycle(Object.keys(THEMES), SET.theme); }, () => `화면 색 ${THEMES[SET.theme]}`) },
    fsBtn: { t: FS.on() ? '전체화면 끄기' : '전체화면 켜기', hide: isStandalone(), s: FS.supported() ? '' : '이 기기에서는 홈 화면에 설치하면 넓게 쓸 수 있습니다.', act: () => FS.toggle() },
    autoFS: { t:`자동 전체화면: ${onOff(SET.autoFS)}`, hide: isStandalone(), s:'켜면 화면을 처음 누를 때 전체화면으로 바뀝니다.', act: ch(() => { SET.autoFS = !SET.autoFS; FS.userExit = false; }, () => `자동 전체화면 ${onOff(SET.autoFS)}`) },
    cine: { t:`큰 장면 영상: ${onOff(SET.cine !== false)}`, hide: !VIEW.gfx, s:'우승, 처음 1군 승격, 끝내기, 은퇴식 때 3초 영상을 보여 줍니다. 기기의 동작 줄이기가 켜져 있으면 멈춘 그림만 보여 줍니다.', act: ch(() => { SET.cine = SET.cine === false; }, () => `큰 장면 영상 ${onOff(SET.cine !== false)}`) },
    install: { t:'홈 화면에 설치하기', hide: !canInstall(), act: () => doInstall() },
    snd: { t:`효과음: ${sndName()}`, s:'야구장 소리(피칭, 타격, 스트라이크, 안타, 홈런, 공수교대 등) · 간단한 소리 · 끄기 순서로 바뀝니다.', act: ch(() => { if(!SET.snd){ SET.snd = true; SET.sndKind = 'rec'; } else if(SET.sndKind !== 'synth') SET.sndKind = 'synth'; else SET.snd = false; crowdSync(); }, () => `효과음 ${sndName()}`) },
    bgm: { t:`배경음악: ${BGM_NAME[bgmSet()]}`, s:`처음 화면과 리그, 선수 육성 같은 경기 밖 화면에서 음악을 틉니다. 경기가 시작되면 서서히 사라지고, 읽어 주는 동안에는 작아집니다.${VIEW.a11y ? ' 이 방식에서는 가사 없는 연주곡이 작게 나옵니다.' : ''} 크게, 보통, 작게, 끔 순서로 바뀝니다.`, act: ch(() => { SET.bgm = cycle(['big', 'mid', 'low', 'off'], bgmSet()); }, () => `배경음악 ${BGM_NAME[bgmSet()]}`) },
    cast: { t:`중계 음성: ${castName()}${SET.deliver === 'text' ? ' (결과 전달이 글만이라 쉬는 중)' : ''}`, s:'캐스터 목소리로 경기를 중계하고, 해설위원이 맞장구와 한마디를 합니다. 끔 → 캐스터만 → 해설 가끔 → 해설 자주 순서로 바뀝니다.',
        act: ch(() => { const k = ['off', 'c', 'some', 'often'], i = (k.indexOf(castKey()) + 1) % k.length; SET.cast = k[i] !== 'off'; SET.analyst = k[i] === 'c' ? 'off' : k[i] === 'off' ? (SET.analyst || 'some') : k[i]; if(SET.cast){ SET.snd = true; castSample(); } }, () => `중계 음성 ${castName()}`) },
    castStyle: { t:`해설 스타일: ${SET.castStyle === 'hype' ? '신나게' : '차분하게'}`, hide: !Object.keys((typeof CAST !== 'undefined' && CAST.styles) || {}).length, s:'녹음이 준비된 해설 스타일을 고릅니다. 스타일에 없는 말은 차분한 녹음으로 나옵니다.', act: ch(() => { SET.castStyle = SET.castStyle === 'hype' ? 'calm' : 'hype'; if(typeof castPreload === 'function') castPreload(); }, () => `해설 스타일 ${SET.castStyle === 'hype' ? '신나게' : '차분하게'}`) },
    duck: { t:`안내 때 중계 줄이기: ${onOff(SET.duck !== false)}`, hide: VIEW.gfx || SET.voice === 'off' || SET.voice === 'rec', s:'질문과 선택지를 읽어 주는 동안 중계 음성을 작게 줄였다가, 읽기가 끝나면 부드럽게 되돌립니다.', act: ch(() => { SET.duck = SET.duck === false; }, () => `안내 때 중계 줄이기 ${onOff(SET.duck !== false)}`) },
    castCount: { t:`중계 볼카운트: ${({ always:'매번', idle:'오래 고를 때만', off:'읽지 않음' })[SET.castCount || 'idle']}`, s:'중계 음성이 공마다 볼카운트를 말할지 정합니다. "오래 고를 때만"이면 고르는 데 6초 넘게 걸릴 때 한 번 말합니다.',
        act: ch(() => { SET.castCount = cycle(['idle', 'always', 'off'], SET.castCount || 'idle'); }, () => `중계 볼카운트 ${({ always:'매번', idle:'오래 고를 때만', off:'읽지 않음' })[SET.castCount]}`) },
    crowd: { t:`관중 소리: ${onOff(SET.crowd)}`, hide: !VIEW.gfx, s:'화면 보며 하기에서 경기 내내 야구장 관중 소리를 작게 깔아 줍니다. 효과음이 꺼져 있으면 나지 않습니다.', act: ch(() => { SET.crowd = !SET.crowd; crowdSync(); }, () => `관중 소리 ${onOff(SET.crowd)}`) },
    cheer: { t:`응원 소리: ${CHEER_NAME[cheerSet()]}`, s:'경기 내내 응원가와 북소리를 깔아 줍니다. 내 팀이 공격하면 가까이에서, 상대가 공격하면 멀리서 들립니다. 홈 팀 응원은 크게, 원정 팀 응원은 작게 들립니다. 중계나 안내가 나오는 동안에는 저절로 작아집니다. 크게, 보통, 작게, 끔 순서로 바뀝니다.', act: ch(() => { SET.cheer = cycle(['big', 'mid', 'low', 'off'], cheerSet()); }, () => `응원 소리 ${CHEER_NAME[cheerSet()]}`) },
    rate: { t:`기기 음성 빠르기: ${SET.rate}배`, hide: VIEW.gfx || (SET.voice !== 'tts' && SET.voice !== 'rec'), s:'읽어 주기가 기기 음성일 때만 씁니다.', act: ch(() => { SET.rate = cycle([0.8, 1, 1.2, 1.5, 2], SET.rate); }, () => `음성 빠르기 ${SET.rate}배`) },
    brief: { t:`짧은 문장: ${onOff(SET.brief)}`, hide: VIEW.gfx, s: SET.voice === 'rec' ? '녹음한 안내 목소리로 읽을 때는 쓰지 않습니다.' : '점자 단말기용입니다. 경기 결과, 질문, 상황을 짧게 줄이고 선택지 설명을 뺍니다. 볼카운트는 2-1처럼 볼, 스트라이크 차례입니다.', act: ch(() => { SET.brief = !SET.brief; }, () => `짧은 문장 ${onOff(SET.brief)}`) },
    test: { t:'소리 시험', s:'읽어 주기, 효과음, 중계 음성, 진동을 시험합니다.', act: v => { SFX.ev = [{ k:'pa', r:'b1' }]; playFx(['pitch', 'bat', 'hit']); if(castOn()) castSample(); speak('소리 시험입니다. 딱! 잘 맞은 타구, 안타!'); if(v === 'click' && SET.voice === 'sr') note(['소리 시험입니다. 딱! 잘 맞은 타구, 안타!'], v); } },
    del: { t:'저장된 경기 지우기', hide: !loadSaved(), act: () => openDlg('저장된 경기 지우기', ['이어 하던 경기를 지울까요? 되돌릴 수 없습니다.'], [
        { label:'지우기', act: () => { ls.del('bb_game'); stay('저장된 경기를 지웠습니다.'); } }, { label:'그만두기' }]) },
    chat: { t:`받은 채팅 읽어 주기: ${onOff(SET.chatRead)}`, s:'온라인 대전에서 상대가 보낸 채팅을 바로 읽어 줍니다. 채팅 목록은 늘 화면에 남습니다.', act: ch(() => { SET.chatRead = !SET.chatRead; }, () => `채팅 읽어 주기 ${onOff(SET.chatRead)}`) },
    help: { t: VIEW.gfx ? '게임 방법' : '게임 방법과 키 안내', act: v => go(() => helpScreen(() => go(() => settingsScreen(backTo), 'click')), v) },
  };
  const ORDER = {
    '경기':[I.easy, I.picks, I.fine, I.timing, I.pickThrow, I.throwSec, I.watch],
    '규칙':[I.rev, I.mercy, I.weather, I.dice],
    '소리':[I.bgm, I.snd, I.crowd, I.cheer, I.cast, I.castStyle, I.castCount, I.rate, I.test],
    '화면':[I.view, I.fs, I.lowvis, I.night, I.cine, I.theme, I.fsBtn, I.autoFS, I.install],
    '접근성':[I.voice, I.brief, I.optRead, I.deliver, I.pad, I.padDir, I.quick, I.duck, I.vib, I.vibInfo],
    '기타':[I.center, ...(VIEW.gfx ? [I.vib] : []), I.chat, I.away, I.del, I.help],
  };
  const tabs = TABS.map(t => ORDER[t]);
  const opts = tabs[T].filter(o => !o.hide).map((o, i) => ({ ...o, n: i + 1 }));
  opts.push({ n:9, t:`다음 탭: ${TABS[(T + 1) % n]}`, s:'왼쪽·오른쪽 화살표로도 탭을 옮깁니다.', act: v => goTab((T + 1) % n, v) });
  const strip = `<div class="tabs" role="tablist" aria-label="설정 탭">${TABS.map((t, i) => `<button type="button" role="tab" class="tab${i === T ? ' on' : ''}" data-tab="${i}" aria-selected="${i === T}" tabindex="${i === T ? 0 : -1}">${esc(t)}</button>`).join('')}</div>`;
  return { top: strip, q:`설정, ${TABS[T]} 탭, ${T + 1}번째 탭 ${n}개 중. 고를 때마다 값이 바뀝니다. 9번은 다음 탭입니다.`, back: v => backTo(v), opts,
    onTab: (x, via, rel) => goTab(rel ? (T + x + n) % n : x, via) };
}
// 진동 뜻 익히기: 번호를 누르면 그 진동을 울리고 뜻을 말해 줌
function vibScreen(after){
  const opts = VIB_INFO.map(([k, name, how, pat], i) => ({ n: i + 1, t:`${name}: ${how}`, s:'누르면 진동이 울립니다.',
    act: () => { if(navigator.vibrate){ try{ navigator.vibrate(pat); }catch(e){} } speak(`${name}. ${how}.`); } }));
  return { q:`진동 뜻 익히기. 번호를 누르면 진동이 울리고 뜻을 말해 줍니다.${navigator.vibrate ? '' : ' 이 기기는 진동을 지원하지 않아 설명만 합니다.'}`, opts, back: v => after(v) };
}
const castKey = () => SET.cast === false ? 'off' : (SET.analyst || 'some') === 'off' ? 'c' : SET.analyst || 'some';
const castName = () => ({ off:'끔', c:'캐스터만', some:'캐스터 + 해설 가끔', often:'캐스터 + 해설 자주' })[castKey()];
/* ---------- 직접 고를 항목 ---------- */
// 정밀 모드 단계: 1단계는 간단 모드. 2단계는 구종·코스·세기 가운데 하나, 3단계는 둘, 4단계는 전부를 고름
const PICK_ONE = { pt:'구종', loc:'코스(9칸)', pow:'세기' };
const pickOf = keys => ({ pt: keys.includes('pt'), loc: keys.includes('loc') ? 'full' : 'none', edge: keys.length === 3, pow: keys.includes('pow'), bat:'full', guess: keys.length >= 2 });
const PICK_SETS = {
  s2pt:  { name:'2단계: 구종만', p: pickOf(['pt']) },
  s2loc: { name:'2단계: 코스만', p: pickOf(['loc']) },
  s2pow: { name:'2단계: 세기만', p: pickOf(['pow']) },
  s3a:   { name:'3단계: 구종과 코스', p: pickOf(['pt', 'loc']) },
  s3b:   { name:'3단계: 구종과 세기', p: pickOf(['pt', 'pow']) },
  s3c:   { name:'3단계: 코스와 세기', p: pickOf(['loc', 'pow']) },
  full:  { name:'4단계: 전부', p: pickOf(['pt', 'loc', 'pow']) },
};
const EASY_NAME = { 0:'현실 (안타가 적음)', 1:'보통 (재미)', 2:'쉬움 (안타가 많음)' };
const LOC_NAME = { full:'9칸', height:'높낮이만', none:'고르지 않음' };
function pickName(){
  const p = picks(), k = Object.keys(PICK_SETS).find(k => Object.entries(PICK_SETS[k].p).every(([a, b]) => p[a] === b));
  return (k ? PICK_SETS[k].name : '내 맘대로') + (p.line ? '' : ' (타격 방향 없음)');
}
// after: 고른 뒤 갈 곳 · back: 뒤로
function picksScreen(after, back){
  const use = (k, v) => { SET.picks = { ...PICK_SETS[k].p, line: picks().line, pow9: picks().pow9, swing9: picks().swing9, aim: picks().aim }; saveSet(); after(v); };
  const sub = (title, keys) => v => go(() => ({ q:`${title}: 무엇을 직접 고를까요? 나머지는 컴퓨터가 정합니다.`, back: w => go(() => picksScreen(after, back), w),
    opts: keys.map((k, i) => ({ n: i + 1, t: PICK_SETS[k].name.replace(/^\d단계: /, ''), act: w => use(k, w) })) }), v);
  return { q:`정밀 모드 단계를 고르세요. 지금: ${pickName()}. 고르지 않는 것은 컴퓨터가 정합니다. (1단계는 간단 모드입니다)`, back: back || (v => after(v)), opts:[
    { n:2, t:'2단계: 하나만 고르기', s:'구종·코스·세기 가운데 하나만 직접 고릅니다.', act: sub('2단계', ['s2pt', 's2loc', 's2pow']) },
    { n:3, t:'3단계: 둘 고르기', s:'구종·코스·세기 가운데 둘을 직접 고릅니다. 노림수도 씁니다.', act: sub('3단계', ['s3a', 's3b', 's3c']) },
    { n:4, t:'4단계: 전부 고르기', s:'구종, 코스, 붙이는 정도, 세기를 모두 고릅니다.', act: v => use('full', v) },
    { n:5, t:`타격 방향과 높이 고르기: ${picks().line ? '켬' : '끔'}`, s:'켜면 공격할 때 1번 당겨치기, 2번 밀어치기를 고른 뒤 1 윗줄, 2 가운데 줄, 3 아랫줄로 높이를 고릅니다. 끄면 치기, 강하게 치기, 맞히기만 고릅니다.', act: () => { SET.picks = { ...picks(), line: !picks().line }; saveSet(); stay(`타격 방향과 높이 고르기 ${picks().line ? '켬' : '끔'}`); } },
    { n:6, t:'내 맘대로 고르기', s:'구종, 코스, 붙이는 정도, 세기, 치는 방법, 노림수를 하나씩 켜고 끕니다.', act: v => go(() => picksCustom(after, back), v) },
    { n:9, t:'다 됐어요', act: v => after(v) },
  ] };
}
function picksCustom(after, back){
  const p = picks(), ch = (fn, label) => () => { const q = picks(); fn(q); SET.picks = q; saveSet(); stay(label(q)); };
  const yes = b => b ? '직접 고름' : '컴퓨터가 정함';
  return { q:'하나씩 고를 때마다 바뀝니다. 다 됐으면 9번을 누르세요.', back: v => go(() => picksScreen(after, back), v), opts:[
    { n:1, t:`구종: ${yes(p.pt)}`, act: ch(q => { q.pt = !q.pt; }, q => `구종 ${yes(q.pt)}`) },
    { n:2, t:`코스: ${LOC_NAME[p.loc]}`, s:'9칸 · 높낮이만(높게·가운데·낮게) · 고르지 않음 순서로 바뀝니다.', act: ch(q => { q.loc = cycle(['full', 'height', 'none'], q.loc); }, q => `코스 ${LOC_NAME[q.loc]}`) },
    { n:3, t:`붙이는 정도: ${yes(p.edge)}`, s:'존 안쪽·구석·빼기. 코스를 9칸으로 고를 때만 묻습니다.', act: ch(q => { q.edge = !q.edge; }, q => `붙이는 정도 ${yes(q.edge)}`) },
    { n:4, t:`세기: ${p.pow ? '직접 고름' : '늘 보통'}`, s:'전력·보통·힘 빼고', act: ch(q => { q.pow = !q.pow; }, q => `세기 ${q.pow ? '직접 고름' : '늘 보통'}`) },
    { n:5, t:`치는 방법: ${p.bat === 'full' ? '치기·강하게·맞히기·지켜보기' : '치기·지켜보기만'}`, act: ch(q => { q.bat = q.bat === 'full' ? 'simple' : 'full'; }, q => `치는 방법 ${q.bat === 'full' ? '네 가지' : '치기와 지켜보기만'}`) },
    { n:6, t:`노림수: ${p.guess ? '씀' : '쓰지 않음'}`, s:'직구 계열이나 변화구를 노립니다.', act: ch(q => { q.guess = !q.guess; }, q => `노림수 ${q.guess ? '씀' : '쓰지 않음'}`) },
    { n:7, t:`타격 방향과 높이: ${p.line ? '직접 고름' : '쓰지 않음'}`, s:'당겨치기·밀어치기를 고른 뒤 윗줄·가운데 줄·아랫줄을 고릅니다.', act: ch(q => { q.line = !q.line; }, q => `타격 방향과 높이 ${q.line ? '직접 고름' : '쓰지 않음'}`) },
    { n:8, t:'세밀하게 고르기 (구속·스윙 9단계, 노려 치기)', s:'기본은 모두 꺼져 있습니다. 켜면 직접 고르는 항목이 늘고, 고르지 않은 항목은 컴퓨터가 정합니다.', act: v => go(() => picksFine(after, back), v) },
    { n:9, t:'다 됐어요', act: v => after(v) },
  ] };
}
function picksFine(after, back, direct){
  const p = picks(), ch = (fn, label) => () => { const q = picks(); fn(q); SET.picks = q; saveSet(); stay(label(q)); };
  const on = b => b ? '켬' : '끔';
  const done = v => direct ? after(v) : go(() => picksCustom(after, back), v);   // 설정 탭에서 열면 바로 설정으로 돌아감
  return { q:'세밀하게 고르기. 하나씩 켜고 끕니다. 다 됐으면 9번을 누르세요.', back: done, opts:[
    { n:1, t:`구속 9단계: ${on(p.pow9)}`, s:'수비할 때 세기를 3단계 대신 1(가장 느림)~9(최대 전력)로 고릅니다. 세게 던질수록 빠르고 구위가 좋지만 제구가 흔들리고 힘이 듭니다.', act: ch(q => { q.pow9 = !q.pow9; }, q => `구속 9단계 ${on(q.pow9)}`) },
    { n:2, t:`스윙 세기 9단계: ${on(p.swing9)}`, s:'공격할 때 강하게 치기·맞히기 대신 1(맞히기)~9(풀스윙) 가운데 고릅니다.', act: ch(q => { q.swing9 = !q.swing9; }, q => `스윙 세기 9단계 ${on(q.swing9)}`) },
    { n:3, t:`노려 치기: ${on(p.aim)}`, s:'공격할 때 노림수 화면에서 공이 올 칸을 하나 고릅니다.', act: ch(q => { q.aim = !q.aim; }, q => `노려 치기 ${on(q.aim)}`) },
    { n:9, t:'다 됐어요', act: done },
  ] };
}
/* ---------- 도움말 ---------- */
const HELP = {
  '게임 방법': [
    '손잡다 야구는 말과 글로 진행하는 확률 야구입니다. 화면을 보지 않고 듣거나 점자로 읽으며 할 수 있습니다.',
    '혼자 하기는 컴퓨터 팀과 겨룹니다. 둘이 하기는 둘이 한 팀이 되어 컴퓨터와 겨루거나, 한 기기를 번갈아 쓰며 서로 대결합니다. 컴퓨터끼리 관전도 할 수 있습니다.',
    '수비할 때는 투수가 되어 공을 고르고, 공격할 때는 타자가 되어 어떻게 칠지 고릅니다. 상대가 무엇을 골랐는지는 결과가 나와야 압니다.',
    '간단 모드는 1부터 100까지의 주사위로 결과를 정합니다. 공 하나씩 방식은 한 번 고를 때마다 공 하나를 던지고 치며(스트라이크로 승부·유인구 / 강하게·보통·맞히기·지켜보기), 볼카운트가 쌓입니다. 타석 한 번에 방식은 타석마다 한 번만 고르면 결과가 바로 나옵니다. 선택지마다 확률이 함께 나옵니다.',
    '정밀 모드는 공 하나마다 구종, 코스, 붙이는 정도, 세기를 고릅니다. 선수 능력치와 컨디션, 바람, 수비 위치가 결과에 영향을 줍니다.',
    '1, 3, 5, 7, 9이닝 가운데 고르고, 동점이면 연장전을 최대 3이닝 더 합니다.',
    '경기는 공 하나마다 이 기기에 저장됩니다. 그만두었다가 처음 화면의 이어하기로 다시 할 수 있습니다.',
    '고르기 귀찮을 때는 맡기기를 쓰세요. 이번 공, 이번 타석, 이번 이닝을 컴퓨터가 대신 고릅니다.',
  ],
  '선수 자료 출처': [
    '2026 시즌 선수 기록: 스탯티즈 내맘대로 프로야구 기록실(mykbo.statiz.co.kr).',
    '지난 시즌 카드와 레전드 카드의 기록과 소개: 한국어 위키백과(ko.wikipedia.org)의 선수별 문서, 일부 시즌은 일본어 위키백과(ja.wikipedia.org). 저작자 표시-동일조건변경허락 4.0 국제 라이선스(CC BY-SA 4.0)로 쓰였습니다. 게임용으로 계산한 능력치와 등급은 실제와 다릅니다.',
    '레전드 카드는 불멸·전설·명예·영웅으로 나뉘며 일반 카드의 등급(SS~D)과 별개입니다. 능력이 세서 명단에 3명까지, 그 가운데 불멸은 1명까지 넣을 수 있습니다.',
    '출루율·OPS처럼 표에 없는 칸은 희생타를 뺀 계산값이라 "약"을 붙였고, 확인하지 못한 기록은 "기록 확인 안 됨"으로 적었습니다. 선수 사진과 구단 로고는 쓰지 않았습니다.',
  ],
  '키 안내': [
    ...KEY_HELP,
    '코스를 고를 때는 숫자 1부터 9가 스트라이크 존 아홉 칸입니다.',
    '전화기식 배열(처음 설정)에서는 1, 2, 3이 높은 공, 4, 5, 6이 가운데 높이, 7, 8, 9가 낮은 공입니다. 각 줄은 몸쪽, 가운데, 바깥쪽 순서입니다. 5번은 한가운데입니다.',
    '설정에서 컴퓨터 숫자판식(7, 8, 9가 높은 공)으로 바꿀 수 있습니다.',
  ],
  '투수가 되었을 때': [
    '정밀 모드에서는 네 번 고르면 공 하나를 던집니다. 지난 공 그대로(5번)나 포수 사인대로(6번)를 고르면 한 번에 던집니다.',
    '첫째, 구종. 투수마다 던질 수 있는 공이 3가지에서 4가지입니다. 직구는 빠르고, 슬라이더와 포크는 헛스윙을 잘 이끌고, 투심과 포크는 땅볼을 잘 이끌어 냅니다. 커브와 체인지업은 느려서, 빠른 공 다음에 던지면 타이밍을 빼앗습니다.',
    '둘째, 코스. 스트라이크 존 아홉 칸 가운데 고릅니다. 몸쪽은 타자 쪽, 바깥쪽은 타자에게서 먼 쪽입니다.',
    '셋째, 붙이는 정도. 존 안쪽으로 던지면 스트라이크가 되기 쉽지만 맞기도 쉽습니다. 구석에 걸치면 치기 어렵지만 볼이 될 수 있습니다. 존 밖으로 빼면 유인구가 되어, 타자가 속으면 헛스윙이고 참으면 볼입니다.',
    '넷째, 세기. 전력 투구는 구속과 구위가 오르지만 제구가 흔들리고 체력이 빨리 떨어집니다. 힘 빼고 던지면 제구가 좋아지지만 공이 가벼워집니다.',
    '제구 능력이 낮거나 지친 투수는 겨냥한 곳에서 벗어나기 쉽습니다. 가운데로 몰리면 실투가 됩니다.',
    '간단 모드에서도 구종(5번)과 투구폼(6번, 폼을 둘 이상 익힌 투수만)을 고릅니다. 고른 구종은 바꾸기 전까지 그대로 던집니다. 같은 공을 세 번 이어 던지면 타자 눈에 익고, 빠른 공 다음 느린 공이나 바뀐 팔 각도는 타이밍을 빼앗습니다.',
    '투구폼: 오버핸드는 가장 빠르고, 스리쿼터는 제구가 조금 좋으며, 사이드암과 언더핸드는 느리지만 공이 휘고 땅볼과 헛스윙을 잘 끌어냅니다. 육성 모드의 투수는 훈련에서 새 투구폼과 새 구종을 배울 수 있고, 덜 익은 폼은 제구가 흔들립니다.',
    '수비 위치(7번). 내야 전진 수비는 3루 주자의 득점을 막지만 땅볼이 잘 빠져나가고, 후진 수비는 병살에 강합니다. 외야 전진 수비는 짧은 안타를 막지만 큰 타구에 약하고, 후진 수비는 그 반대입니다.',
    '작전(8번). 견제, 고의 볼넷, 투수 교체를 할 수 있습니다. 견제는 공 하나를 쓰지 않고, 주자가 여럿이면 누구를 견제할지 고릅니다. 가끔 주자를 잡거나, 드물게 악송구로 주자가 나아갑니다. 견제를 받은 주자는 도루하기 어려워집니다. 투구 수가 늘면 투수가 지칩니다.',
  ],
  '타자가 되었을 때': [
    '정밀 모드에서는 먼저 1번 당겨치기나 2번 밀어치기를 고르고, 이어서 노릴 높이를 1번 윗줄, 2번 가운데 줄, 3번 아랫줄로 고릅니다. 공이 노린 줄로 오면 잘 맞고, 다른 줄로 오면 헛스윙과 빗맞은 타구가 늘어납니다.',
    '당겨치기는 몸쪽 공에, 밀어치기는 바깥쪽 공에 잘 맞습니다. 반대쪽으로 온 공은 빗맞기 쉽습니다. 컴퓨터 투수는 낮은 공을 많이 던지지만, 같은 줄만 노리면 알아차리고 다른 높이로 던집니다.',
    '높이를 고르는 화면의 4번에서 스윙 세기를 보통, 강하게, 짧게 맞히기로 바꿀 수 있고, 이번 타석 동안 유지됩니다.',
    '그냥 치기(3번): 방향과 높이를 노리지 않고 치기, 강하게 치기, 맞히기 가운데 고릅니다. 어떤 공이 올지 모르겠을 때 무난합니다. 설정의 정밀 모드 단계에서 타격 방향과 높이 고르기를 끄면 이 세 가지가 바로 1, 2, 3번에 나옵니다.',
    '치기: 스트라이크는 치고, 볼은 선구안으로 골라냅니다. 볼에 속아 방망이가 나갈 수도 있습니다.',
    '강하게 치기: 맞으면 멀리 가지만 헛스윙이 늘고 볼에 잘 속습니다.',
    '맞히기: 공을 더 잘 보고 잘 맞히지만 타구 힘은 약합니다. 2스트라이크에서 쓰기 좋습니다.',
    '지켜보기: 치지 않습니다. 한가운데로 와도 그냥 보내면 스트라이크입니다. 투수가 볼을 던질 것 같을 때 씁니다.',
    '번트: 주자가 있으면 희생 번트, 없으면 기습 번트입니다.',
    '도루: 주자가 다음 베이스로 뜁니다. 주자의 스피드와 포수의 어깨에 따라 성공 확률이 달라집니다. 뛸 수 있는 주자가 여럿이면 누구를 뛰게 할지 고릅니다(1루 주자, 2루 주자, 더블 스틸, 3루 주자의 홈스틸). 견제를 받은 주자는 리드가 작아져 도루하기 어려워집니다.',
    '노림수(8번): 직구 계열이나 변화구를 노립니다. 맞으면 더 잘 맞히고, 틀리면 맞히기 어렵습니다.',
    '대타(8번): 정밀 모드에서도 타석의 첫 공을 고르기 전이면 벤치 선수를 대타로 낼 수 있습니다. 빠진 선수는 그 경기에 다시 나오지 못합니다. 감독 모드에서는 7번입니다.',
  ],
  '결과를 바꾸는 것들': [
    '타자 능력치: 컨택(맞히는 힘), 파워(멀리 보내는 힘), 선구안(볼을 골라내는 눈), 스피드(달리기), 수비.',
    '투수 능력치: 최고 구속, 제구, 구위, 체력, 그리고 구종마다의 완성도.',
    '능력치는 경기를 시작할 때마다 새로 정해집니다. 내 팀은 숫자로, 상대 팀은 아주 좋음, 좋음, 보통, 약함 같은 등급으로 보입니다.',
    '컨디션: 경기마다 선수마다 아주 나쁨부터 아주 좋음까지 정해집니다. 상대 선수의 컨디션은 첫 타석의 해설로 짐작할 수 있습니다.',
    '팀 스타일: 장타형, 교타형, 기동력형, 투수력형, 수비형, 균형형. 능력치와 컴퓨터의 작전이 달라집니다.',
    '바람: 외야 쪽으로 부는 바람은 타구를 멀리 보내고, 홈 쪽으로 부는 바람은 막습니다. 바람 덕에 간신히 넘어가는 홈런도, 맞바람에 막혀 담장 앞에서 잡히는 타구도 나옵니다. 담장은 좌우 98미터, 가운데 120미터입니다.',
    '타이밍: 같은 공을 계속 던지면 타자가 익숙해지고, 빠른 공 다음의 느린 공은 타이밍을 빼앗습니다.',
    '판정 과정 보기를 설정에서 켜면 주사위와 확률이 기록에 함께 나옵니다.',
    '구장: 홈 팀 구장마다 담장 거리와 높이, 잔디, 파울 지역, 지붕, 바람이 다릅니다. 썬더볼츠 파크는 홈런이 잘 나오고, 블루웨일즈 스타디움은 넓어서 홈런이 적고 3루타가 많습니다. 메테오스 볼파크는 왼쪽 담장이 높고, 나이츠 돔은 바람이 없고, 윈디스 오름구장은 바람이 세고 자주 바뀝니다.',
    '비디오 판독: 도루, 1루 승부, 담장 끝 타구처럼 아슬아슬한 플레이가 나오면 원심에 손해를 본 팀이 판독을 신청할지 고릅니다. 팀마다 경기당 2번이고, 판정이 뒤집히면 기회가 줄지 않고 원심이 유지되면 1번 줄어듭니다. 코치가 알려 주는 확률로 주사위를 굴려 뒤집힐지 정합니다. 확률은 숫자로 듣거나 말로 들을 수 있습니다.',
  ],
  '화면 낭독기, 점자, 키보드': [
    '보이스오버, 톡백: 선택지를 두 번 탭하면 결과 글로 초점이 옮겨 가서 바로 읽습니다. 오른쪽으로 쓸어 넘기면 질문과 선택지가 이어집니다.',
    '한소네 같은 점자 단말기: 명령 칸에 숫자를 적으면 바로 고릅니다. 결과는 알림으로 잠깐 나오고, 아래 중계 기록에 한 줄씩 남습니다. 설정에서 입력 키를 눌러야 고르게 바꿀 수 있습니다.',
    '리보 키보드 같은 블루투스 키보드: 숫자판으로 바로 고릅니다. 보이스오버를 쓴다면 빠른 탐색을 끄면 숫자 키가 게임으로 바로 갑니다. 켜져 있으면 명령 칸에 적어 주세요.',
    '키: 0 지금 상황, 더하기 점수판, 빼기 타자와 투수 정보, 나누기 최근 기록, 점 뒤로, 곱하기 키 안내.',
    '화면이 보이는 분은 설정에서 글자 크기와 화면 색(어두운 화면, 밝은 화면, 노랑 바탕)을 바꿀 수 있습니다. 화면 낭독기를 쓰지 않는다면 읽어 주기를 기기 음성으로 바꾸세요.',
    '안드로이드 휴대폰은 안타, 홈런, 삼진, 득점 때 진동으로도 알려 줍니다.',
    '효과음은 야구장 소리(피칭, 스트라이크, 볼, 헛스윙, 파울, 안타, 2루타, 3루타, 홈런, 아웃, 삼진, 공수교대, 타석, 투수 교체)가 처음 설정입니다. 설정에서 간단한 소리나 끄기로 바꿀 수 있습니다.',
  ],
  '온라인 대전, 채팅, 음성': [
    '한 사람이 방을 만들고 방 코드 네 자리나 초대 링크를 상대에게 알려 줍니다. 상대는 방 코드로 들어가기에서 숫자 네 자리를 누릅니다. 초대 링크를 받았다면 링크를 열고 이름만 적으면 됩니다.',
    '두 사람이 각자 자기 팀만 고릅니다. 상대가 무엇을 골랐는지는 결과가 나와야 압니다. 내가 먼저 고르면 상대를 기다리는 화면이 나옵니다.',
    '채팅: 명령 칸에 글을 적고 입력하면 상대에게 보냅니다(선택지 이름과 똑같은 글은 그 선택지를 고릅니다). 받은 채팅은 바로 읽어 주고, 화면 아래 채팅 목록에 남습니다. 빠른 문구도 있습니다.',
    '음성 대화: 채팅과 음성 대화 화면에서 켭니다. 두 사람이 모두 켜면 연결됩니다. 목소리는 기기끼리 직접 오가서 서버 한도를 쓰지 않습니다.',
    '통화 방식은 마이크가 계속 켜져 있고, 위쪽의 마이크 끄기 단추로 잠시 끌 수 있습니다. 무전기 방식은 위쪽 말하기 단추를 누르고 있는 동안 말합니다. 화면 낭독기에서는 두 번 탭으로 말하기를 켜고, 다시 두 번 탭해서 끕니다. 말을 시작하면 삑 소리가 납니다.',
    '음성이 연결되지 않으면(일부 휴대폰 데이터망) 와이파이로 바꾸거나 채팅을 써 주세요.',
    '연결이 끊기면 같은 기기에서 다시 열고 온라인 대전의 방 다시 들어가기를 누르면 이어 합니다. 경기는 방장 기기가 계산하므로, 방장이 나가면 경기가 멈춥니다.',
  ],
  '한 팀으로 둘이 하기': [
    '처음 화면의 둘이 하기에서 엽니다. 두 사람이 같은 팀이 되어 컴퓨터와 겨룹니다. 한 기기를 주고받으며 하거나, 각자 휴대폰으로 만나서 합니다.',
    '역할 나누기: 한 사람이 공격을, 한 사람이 수비를 맡습니다. 한 타석씩 번갈아 하기를 고르면 공격도 수비도 둘이 모두 합니다.',
    '한 기기로: 사람마다 이름과 화면 방식을 정합니다. 차례가 바뀌면 기기를 넘겨 달라고 알려 주고, 그 사람의 화면 방식으로 바뀝니다.',
    '각자 휴대폰으로: 방을 만들어 초대 링크나 방 코드 네 자리를 짝에게 보냅니다. 한 사람은 화면을 보고, 한 사람은 소리와 글로 해도 됩니다.',
    '귀띔: 짝의 차례에는 강하게 쳐요, 낮게 던져요 같은 귀띔을 보낼 수 있습니다. 따를지는 짝이 정합니다. 귀띔대로 해서 잘되면 호흡이 한 번 오릅니다. 호흡은 기록일 뿐이고 경기 결과를 바꾸지 않습니다.',
    '짝의 연결이 끊기면 방장은 돌아올 때까지 대신 고를 수 있습니다. 방장의 연결이 끊기면 기다리거나, 지금 점수 그대로 혼자 이어서 할 수 있습니다. 짝이 1분 넘게 고르지 않으면 그 공만 대신 고를 수 있습니다.',
    '이기면 혼자 하기와 같은 코인을 받습니다. 온라인 순위표 점수는 바뀌지 않습니다.',
  ],
  '온라인 대전 팀 고르기와 순위표': [
    '방을 만들면 바로 대기실로 갑니다. 방장과 손님은 대기실에서 각자 내 팀을 고릅니다. 상대가 먼저 고른 팀은 고를 수 없습니다.',
    '방장은 대기실의 경기 설정 바꾸기에서 경기 방식, 이닝, 공격 순서를 경기 시작 전까지 언제든 바꿀 수 있습니다. 바꾼 설정은 상대 기기에도 바로 보입니다. 경기가 끝나면 대기실로를 골라 팀과 설정을 바꾼 뒤 다시 할 수 있습니다.',
    '순위표: 온라인 대전을 끝까지 하면 점수가 오르내립니다. 처음 점수는 1000점이고, 점수가 높은 20명이 순위표에 나옵니다. 순위표는 온라인 대전 화면, 대기실, 경기 끝 화면에서 열 수 있습니다.',
    '순위표는 두 가지입니다. 일반 순위표는 일반 대전(보통 팀끼리), 커스텀 순위표는 커스텀 대전(키운 팀을 쓸 수 있음) 결과로 매깁니다. 순위표 화면의 3번으로 바꿔 봅니다.',
    '내 전적: 통산 성적, 최근 경기, 만난 사람마다 몇 승 몇 패인지를 봅니다. 온라인 대전 화면이나 순위표에서 엽니다.',
    '키운 팀: 방장이 경기 설정에서 대전 종류를 커스텀으로 바꾸면, 팀 고르기 아래에 리그에서 키운 팀과 선수 육성 팀, 내 구단이 나옵니다. 키운 선수 능력치 그대로 나가고, 결과는 커스텀 순위표에 들어갑니다.',
  ],
  '내 구단과 선수 뽑기': [
    '처음 화면의 내 구단에서 2026 KBO 선수 카드를 코인으로 뽑아 구단을 꾸립니다. 선수 사진과 구단 로고는 넣지 않습니다. 처음에는 구단 이름을 정하고, 선물 카드팩 3개(카드 30장)를 직접 열어 첫 명단을 만듭니다.',
    '카드에는 D부터 SS까지 글자 등급이 붙고, 같은 글자 안에서 능력이 높으면 +, 낮으면 -가 붙습니다. 색은 SS 번쩍이는 금색, S 금색, A 짙은 빨강, B 청록, C 주황, D 회색입니다. A 이상이 나오면 짧은 등장 장면이 나오고, S와 SS는 더 길고 화려합니다.',
    '내 카드에서는 카드가 한 쪽에 12장씩 깔립니다. 전체, 타자, 투수로 나눠 보고, 등급 순, 종합 순, 포지션 순, 새로 받은 순으로 바꿀 수 있습니다. 카드를 고르면 크게 보이고, 화면 보며 하기에서는 카드를 한 번 더 누르면 카드가 흐려지며 능력치, 2026 기록, 구종, 계약이 그 위에 나옵니다. 강화는 따로 화면에서 오르는 능력치를 보고 합니다.',
    '코인은 게임을 해서만 얻습니다. 내 구단 경기는 이기면 400, 지거나 비기면 150, 혼자 하기는 이기면 150, 지거나 비기면 50(둘을 합쳐 하루 10번까지), 온라인 대전은 이기면 500, 지거나 비기면 200, 미니게임을 끝까지 하면 40(하루 10번까지), 하루 처음 들어오면 300코인입니다. 진짜 돈으로 사거나 팔 수 없습니다.',
    '선수 육성과 리그에서도 코인을 받습니다. 육성은 1군 경기마다 30코인에 안타, 홈런, 도루, 승리, 세이브, 홀드마다 더 주고, 퓨처스리그 경기도 받습니다. MVP, 신인왕, 골든글러브 같은 수상과 우승, 업적 배지도 코인을 줍니다. 리그는 우리 팀 승리, 정규 시즌 1위, 우승마다 받습니다. 처음 한 번은 이 기기에 남은 지금까지의 기록(육성, 리그, 온라인 대전, 미니게임)으로 한꺼번에 계산해 주고, 그 뒤로는 늘어난 만큼만 줍니다.',
    `팩: 기본 팩 ${PACKS.one.price}코인(1장), 묶음 팩 ${PACKS.ten.price}코인(10장, A등급 이상 1장 보장), 포지션 팩 ${PACKS.pos.price}코인(고른 포지션 1장). ${oddsText()} 카드 ${PITY_N}장 동안 SS등급이 없으면 ${PITY_N}번째는 SS등급입니다.`,
    '등급은 2026 성적으로 정했습니다. 타자는 규정 타석의 절반 이상인 선수의 OPS, 투수는 평균자책점과 WHIP 순위로 상위 3%가 SS, 다음 12%가 S, 다음 35%가 A, 나머지가 B·C·D입니다. 타석 방향(좌우)과 구종은 기록에 없어 게임이 정한 값입니다.',
    '같은 카드가 나오면 강화 재료로 두거나 코인으로 바꿉니다. 강화는 5단계까지이고, 등급 최고값을 넘지 않습니다.',
    '경기를 10번 할 때마다 이적시장이 열립니다. 그사이 부상, 슬럼프, 깜짝 활약, 이적 요청, 계약 만료, 트레이드 제안이 생깁니다. 음주운전 같은 사건과 징계는 실제 선수가 아닌 가상 유망주에게만 생깁니다.',
    '트레이드 시장에서는 다른 사람과 카드를 주고받습니다. 내 카드를 원하는 값에 팔거나, 받고 싶은 등급이나 선수를 정해 바꾸거나(코인을 더 받거나 얹어 줄 수도 있습니다), 1일에서 14일까지 빌려줍니다. 내놓은 카드는 7일 동안 시장이 맡아 두어 쓸 수 없고, 거래되기 전에는 언제든 내릴 수 있습니다. 빌려준 카드는 기한이 되면 저절로 돌아오고, 빌린 사람은 경기에 쓸 수는 있지만 강화하거나 팔 수는 없습니다. 한 번에 10장까지 내놓고, 계정이 있어야 합니다.',
    '내 구단은 이 기기에만 저장됩니다. 기기를 바꿀 때는 코인 기록과 백업에서 백업 파일을 내려받아 새 기기에서 불러옵니다. 온라인 커스텀 대전에서 내 구단으로 나갈 수 있습니다.',
  ],
  '감독 모드': [
    '감독 모드에서는 선수들이 공 하나하나를 알아서 던지고 칩니다. 감독은 경기 전 준비와 작전만 맡습니다.',
    '경기 전: 타순을 바꾸거나 추천 타순을 쓰고, 벤치 선수를 넣고, 선발 투수를 고른 뒤 준비 완료를 누릅니다. 내 팀 선수는 능력치가 숫자로 보입니다.',
    '작전은 중요한 순간에만 묻습니다. 득점권에 주자가 있을 때, 무사 1루일 때, 경기 후반 접전일 때, 우리 투수가 지쳤거나 점수를 많이 줬을 때입니다. 그 사이의 타석은 선수들이 알아서 하고 결과만 모아서 읽어 줍니다. 더 보기에서 매 타석 묻기로 바꿀 수 있습니다.',
    '정밀 모드는 무엇을 직접 고를지 정할 수 있습니다. 구종만(코스와 세기는 컴퓨터가 정함), 구종과 코스, 전부, 내 맘대로(구종·코스·붙이는 정도·세기·치는 방법·노림수를 하나씩) 가운데 고르고, 설정 더 보기에서 바꿉니다.',
    '공격 작전: 타자에게 맡기기, 적극적으로 쳐라, 신중하게 골라라, 번트(희생 번트, 스퀴즈, 기습 번트), 도루, 히트 앤드 런, 대타, 대주자.',
    '히트 앤드 런은 1루 주자가 먼저 뛰고 타자가 꼭 맞히는 작전입니다. 땅볼이어도 병살이 되지 않고, 안타면 1루 주자가 3루까지 가기 쉽습니다. 대신 헛스윙하면 주자가 잡힐 수 있고, 직선타면 주자까지 함께 잡히기 쉽습니다.',
    '수비 작전: 투수에게 맡기기, 정면 승부(볼넷이 줄고 맞기 쉬움), 어렵게 승부(유인구로 장타를 피하고 볼넷이 늘어남), 고의 볼넷, 투수 교체, 수비 위치.',
    '대타와 대주자로 나간 선수 대신 들어간 선수는 그 자리의 수비도 맡습니다. 바뀌어 나간 선수는 이번 경기에 다시 나오지 못합니다.',
    '중계는 처음에 타석 결과만 읽습니다. 더 보기에서 공 하나하나 읽기로 바꿀 수 있습니다.',
    '컴퓨터 감독도 경기 후반 접전에서는 대타, 대주자, 투수 교체를 씁니다. 온라인 대전에서도 감독 모드로 대결할 수 있습니다.',
  ],
  '리그': [
    '처음 화면의 리그에서 새 리그를 만듭니다. 내 팀 경기 방식(감독, 정밀, 간단), 내 팀, 팀당 경기 수(18, 36, 72, 144), 이닝 수를 고릅니다.',
    '10개 팀이 일정대로 경기합니다. 내 팀 경기는 직접 하거나 결과만 보고 넘길 수 있고, 여러 날을 한꺼번에 넘길 수도 있습니다. 다른 팀 경기는 결과만 나옵니다.',
    '선수는 시즌 내내 같은 사람이고, 컨디션은 날마다 바뀝니다. 선발 투수 5명이 돌아가며 던지고, 불펜은 많이 던지거나 이틀 연속 던지면 하루 쉽니다.',
    '순위표에는 승, 패, 무, 승률, 게임 차, 최근 10경기, 연승과 연패가 나옵니다. 기록 순위는 타율, 홈런, 타점, 안타, 도루, 평균자책점, 승리, 세이브, 홀드, 탈삼진입니다. 타율은 3할 1푼 2리처럼 읽어 줍니다.',
    '정규 시즌이 끝나면 KBO처럼 5위까지 포스트시즌을 합니다. 와일드카드 결정전(4위가 1승을 안고 시작), 준플레이오프와 플레이오프(5전 3선승), 한국시리즈(7전 4선승).',
    '한국시리즈가 끝나면 우승 팀, 정규 시즌 MVP, 한국시리즈 MVP, 기록별 1위를 발표합니다.',
    '감독 모드로 경기 전 준비에서 바꾼 타순은 다음 경기에도 이어집니다. 리그는 이 기기에 저장되고, 리그 설정에서 백업 파일로 내려받거나 불러올 수 있습니다.',
    '시즌이 끝나면 다음 시즌을 시작합니다. 선수들은 한 살씩 나이를 먹고, 젊은 선수는 성장하고 서른이 넘으면 조금씩 떨어지며, 나이가 많으면 은퇴하고 신인이 들어옵니다. 신인왕도 뽑습니다.',
    '기록실: 역대 우승 팀, 통산 기록 순위(은퇴 선수 포함), 한 시즌 최고 기록, 명예의 전당, 최근 은퇴 선수, 대기록, 내 감독 기록을 봅니다.',
    '대기록: 사이클링 히트, 노히트 노런, 퍼펙트게임, 통산 100호 홈런이나 1000안타 같은 이정표, 시즌 신기록이 나오면 바로 알려 줍니다.',
    '명예의 전당: 5시즌 이상 뛰고 은퇴한 선수 가운데 통산 기록이 아주 좋거나 MVP를 두 번 이상 받은 선수가 헌액됩니다. 기준은 리그 길이에 맞춰 줄어듭니다.',
  ],
  '선수 육성': [
    '처음 화면의 선수 육성에서 내 선수를 만듭니다. 이름, 타자와 투수, 수비 위치(투수는 선발과 불펜), 선수 유형(교타자, 거포, 호타준족, 수비형 / 강속구, 제구형, 변화구형), 팀, 시즌 길이, 내 차례 방식(정밀, 간단)을 고릅니다.',
    '20살 신인으로 퓨처스리그(2군)에서 시작합니다. 날마다 경기 전에 한 번 훈련하거나 쉬고, 2군 경기를 합니다. 실력이 같은 자리 1군 선수만큼 되면 1군으로 올라갑니다.',
    '1군 경기에서는 내 선수의 타석(투수라면 내 선수가 던지는 동안)만 직접 고르고, 나머지는 빠르게 진행하며 점수가 난 장면과 이닝 소식만 읽어 줍니다. 선발 투수는 로테이션 차례인 날에 던지고, 불펜 투수는 감독이 부를 때 나갑니다.',
    '훈련과 경기 결과로 성장 점수가 쌓이고, 10점이 되면 능력치가 1 오릅니다. 젊을수록 빨리 오르고, 나이가 들면 천천히 오르다가 떨어집니다.',
    '첫 안타, 첫 홈런, 첫 승 같은 업적이 남고, 잘한 날에는 수훈 선수 인터뷰를 해서 인기가 오릅니다. 가끔 슬럼프나 부상도 생깁니다.',
    '시즌이 끝나면 다음 시즌을 이어 가고, 원할 때 은퇴합니다(마흔 살이면 은퇴). 은퇴하면 통산 기록으로 명예의 전당 심사를 합니다.',
    '경기 날에는 내 차례만 직접 하기, 내 차례도 맡기고 내 결과 듣기, 경기 건너뛰기 가운데 고릅니다. 2군 경기도 직접 할 수 있습니다.',
    '연봉은 경기 날마다 나눠 받고, 안타·홈런·승리 같은 활약을 하면 보너스를 받습니다. 새 시즌에는 실력과 인기에 따라 연봉 협상을 합니다.',
    '어디 가기: 스포츠 용품점(배트·글러브·신발·손목·액세서리 장비, 에너지 음료·테이핑·보약), 내 가방(장착·사용), 팬 사인회, 특별 코치 레슨, 재활 센터나 마사지 숍. 사인회·레슨·치료는 하루에 한 곳만 갑니다.',
    '장비를 끼면 능력치가 바로 오릅니다. 훈련은 가끔 대성공(두 배)이 나고, 보약을 먹으면 다음 훈련이 두 배입니다. 화면 보며 하기에서는 훈련과 방문 장면을 그림으로 보여 줍니다.',
    '날이 지나면 가끔 이벤트가 생깁니다. 선배의 조언, 팬의 사인 요청, 광고 제안, 기자 인터뷰, 감기, 라이벌의 도발, 레전드 방문, 생일, 부모님 전화 등이고, 고르는 답에 따라 결과가 달라집니다.',
  ],
  '화면 방식': [
    '처음 실행할 때 화면 방식을 고릅니다. 설정 1번에서 언제든 바꿀 수 있습니다.',
    '화면 보며 하기(비장애인 모드): 옛날 오락기처럼 도트 그림으로 투수가 던지고, 공이 구종에 따라 휘어 들어오고, 타자가 휘두르는 모습을 보여 줍니다. 공을 치면 위에서 본 야구장으로 바뀌어 타구와 야수가 움직입니다. 관중 소리가 깔리고, 글은 읽어 주지 않습니다.',
    '소리와 글로 하기(시각장애인 모드): 보이스오버·톡백, 점자 단말기, 숫자판 키보드로 합니다. 모든 상황을 말과 글로 알려 줍니다.',
    '효과음은 두 방식 모두 같습니다. 타격음과 헛스윙 소리는 세게 쳤는지, 맞히려 했는지, 잘 맞았는지에 따라 달라집니다.',
    '배경음악: 처음 화면과 경기 준비, 리그, 내 구단, 선수 육성 화면에서 나오고, 경기가 시작되면 서서히 사라졌다가 경기가 끝나면 돌아옵니다. 소리와 글로 하기에서는 읽는 말과 겹치지 않게 가사 없는 연주곡이 작게 나옵니다. 설정의 소리 탭 1번에서 크기를 바꾸거나 끕니다.',
  ],
  '오늘의 승부와 모임 대회': [
    '오늘의 승부는 날마다 바뀌는 짧은 승부 셋입니다. 공격 한 이닝, 한 타석, 수비 한 이닝을 하고 승부마다 100점, 모두 300점으로 셉니다. 같은 날에는 누구에게나 같은 상황과 같은 상대가 나옵니다.',
    '공격은 10점에서 시작해 1득점에 20점, 안타와 볼넷에 10점, 홈런은 10점을 더 줍니다. 한 타석은 홈런 100점, 3루타 80점, 2루타 70점, 안타 50점, 볼넷 35점에 들어온 주자마다 15점, 공 하나를 볼 때마다 2점입니다. 수비는 70점에서 시작해 삼진마다 10점을 더하고 안타 10점, 볼넷 5점, 1실점 20점을 뺍니다.',
    '처음 끝낸 점수만 그날의 기록이 되고, 그 뒤에는 연습으로 몇 번이고 다시 할 수 있습니다. 셋을 모두 마치면 코인 100개와 점수의 절반을 받고, 7일을 이어서 할 때마다 500개를 더 받습니다.',
    '결과 보내기를 누르면 점수와 도전 링크를 카카오톡이나 문자로 보냅니다. 받은 사람이 링크를 열면 내 점수가 그 기기의 오늘의 순위에 보입니다. 홈 화면 앱으로 쓰는 분은 받은 결과 넣기에 글을 붙여 넣으면 됩니다.',
    '모임 대회는 한 기기로 2명에서 8명까지 돌아가며 겨룹니다. 사람마다 화면 보며 하기, 화면 낭독기로 하기, 목소리 안내로 하기 가운데 고르고 상대 수준도 따로 정합니다. 차례가 되면 기기가 그 사람의 방식으로 바뀌고, 대회가 끝나면 원래대로 돌아옵니다. 청백전은 한 사람 평균 점수로 겨룹니다.',
  ],
  '앞으로 만들 것': [
    '그다음: 우리 센터 이름으로 팀과 선수 만들기, 장내 아나운서, 올스타전과 홈런 더비.',
  ],
};
function helpScreen(backTo){
  const keys = Object.keys(HELP);
  return { q:'무엇이 궁금하세요? 고르면 위에 설명이 나옵니다.', back: v => backTo(v),
    opts: keys.map((k, i) => ({ n: i + 1, t: k, act: v => go(() => helpScreen(backTo), v, HELP[k]) })) };
}

/* ---------- 시작 ---------- */
applySet();
bindCmd();
voiceUI();
// 초대 링크(?room=1234)로 열면 바로 그 방에 들어감
(function(){
  const room = new URLSearchParams(location.search).get('room');
  // 처음 쓰는 기기는 화면 방식부터 고름 (고르지 않으면 소리와 글로 하기로 시작해 버림)
  const join = via => go(() => nameScreen(() => startJoin(room, 'click')), via, [`방 ${spaced(room)}에 초대받았습니다.`]);
  if(room && /^[0-9]{4}$/.test(room)){ if(SET.view) join('init'); else go(() => viewScreen(v => join(v)), 'init', [`방 ${spaced(room)}에 초대받았습니다. 먼저 화면 방식을 골라 주세요.`]); }
  else if(typeof tdParse === 'function' && tdParse(location.search)){ const x = tdParse(location.search); if(SET.view) tdOpenLink(x, 'init'); else go(() => viewScreen(v => tdOpenLink(x, v)), 'init', [`${x.n} 님이 오늘의 승부에 초대했습니다. 먼저 화면 방식을 골라 주세요.`]); }   // 결과 링크(?td=…)로 열었을 때 (today.js)
  else if(!SET.view) go(() => viewScreen(v => go(homeScreen, v)), 'init');
  else go(homeScreen, 'init');
})();

/* ---------- 시험용 (주소에 dbg=1이 있을 때만): dark=1 어두운 화면 강제, cscan=1 안 보이는 글씨 찾기 ---------- */
(function devCheck(){
  if(typeof location === 'undefined' || !/[?&]dbg=1/.test(location.search)) return;
  const q = location.search;
  if(/[?&]dark=1/.test(q)) window.addEventListener('load', () => {
    let css = '';
    for(const sh of document.styleSheets){ let rs; try { rs = sh.cssRules; } catch(e){ continue; }
      for(const r of rs) if(r.media && /prefers-color-scheme:\s*dark/.test(r.conditionText || r.media.mediaText)) for(const x of r.cssRules) css += x.cssText + '\n'; }
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  });
  // ff=post: 정규 시즌을 끝까지 넘김(우리 팀 경기 없는 연기 경기 날 하나를 붙임), ff=done: 포스트시즌까지 끝냄. 넘긴 뒤 ff를 뺀 주소로 다시 엶
  const ff = (q.match(/[?&]ff=(\w+)/) || [])[1];
  if(ff) window.addEventListener('load', () => setTimeout(() => { try {
    LSRC = 'career'; const L = typeof LG === 'function' && LG(); if(!L) return;
    if(ff === 'post' || ff === 'mk'){ while(L.phase === 'season' && L.sched.length - L.day > 1) leagueAdvance(L, null); if(ff === 'mk'){ const o = Object.keys(L.teams).filter(k => k !== L.my); L.sched.push([{ a:o[0], h:o[1], mk:1 }]); leagueAdvance(L, null); } else while(L.phase === 'season') leagueAdvance(L, null); }
    if(ff === 'done') while(L.phase !== 'done') leagueAdvance(L, null);
    if(ff === 'sp' && typeof spGive === 'function') spGive(L, 1, '시험용으로 받은 포인트');
    try { localStorage.removeItem('bb_game'); } catch(e){}
    saveLeague(); location.replace(location.href.replace(/[?&]ff=\w+/, ''));
  } catch(e){ console.error(e); } }, 300));
  // scr=line: 화면 보며 하기로 바꾸고(fs=0~3 글자 크기), 구단이 없으면 시험 구단을 만들어 편성 화면을 바로 띄움
  if(/[?&]scr=(line|home)/.test(q)) window.addEventListener('load', () => setTimeout(() => { try {
    setView('gfx'); const fs = (q.match(/[?&]fs=(\d)/) || [])[1]; if(fs) SET.fs = +fs; applySet();
    if(!CLUB){ clubNew({ name:'시험 구단' }); coinAdd(90000, '시험'); for(let i = 0; i < 4; i++) openPack('ten'); clubFinishSetup(); }
    if(/[?&]long=1/.test(q)){   // 이름이 긴 선수(4~5글자)를 자리마다 넣어 봄
      const L = Object.values(CARD).filter(c => c.name.length >= 4).sort((a, b) => b.name.length - a.name.length);
      L.forEach(c => clubGive(c.id)); let bi = 0, pi = 0;
      L.forEach(c => { if(c.kind === 'p'){ if(pi < 5) clubPut({ k:'p', i:pi++ }, c.id); } else if(bi < 9) clubPut({ k:'b', i:bi++ }, c.id); else if(bi < 13) clubPut({ k:'k', i:(bi++) - 9 }, c.id); });
      clubSave();
    }
    if(/[?&]empty=1/.test(q)){ CLUB.bat[1].id = null; CLUB.bench[0] = null; CLUB.pit[2] = null; clubSave(); }   // 빈 자리 모양 보기
    go(/[?&]scr=home/.test(q) ? clubHomeScreen : lineupScreen, 'click');
    // ts=1.3: 휴대폰의 글꼴 크기 설정처럼 화면 글자를 모두 그 배율로 키워 봄
    const ts = +((q.match(/[?&]ts=([\d.]+)/) || [])[1] || 0);
    if(ts) setTimeout(() => { const els = [...document.querySelectorAll('body *')], fz = els.map(e => parseFloat(getComputedStyle(e).fontSize)); els.forEach((e, i) => { e.style.fontSize = (fz[i] * ts) + 'px'; }); }, 300);
  } catch(e){ console.error(e); } }, 600));
  // dk=1: 기기의 어두운 화면 설정을 흉내(어두운 화면 규칙을 늘 켜 둠). ck=1: 화면에 보이는 글씨의 명암 대비를 재어 3:1 아래인 것을 왼쪽 위에 적음 (시험)
  if(/[?&]dk=1/.test(q)) window.addEventListener('load', () => { for(const sh of document.styleSheets){ let rs; try { rs = sh.cssRules; } catch(e){ continue; }
    for(let i = rs.length - 1; i >= 0; i--){ const r = rs[i]; if(r.media && /prefers-color-scheme:\s*dark/.test(r.media.mediaText)){ const t = [...r.cssRules].map(x => x.cssText); sh.deleteRule(i); t.reverse().forEach(x => { try { sh.insertRule(x, i); } catch(e){} }); } } } });
  if(/[?&]ck=1/.test(q)) window.addEventListener('load', () => setTimeout(() => { try {
    const lum = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    const rgb = t => (t.match(/rgba?\([^)]+\)/g) || []).map(x => x.replace(/rgba?\(|\)/g, '').split(/[ ,\/]+/).filter(Boolean).map(Number)).map(a => a.length < 4 ? [...a, 1] : a);
    const out = [];
    document.querySelectorAll('body *').forEach(el => {
      if(el.id === 'ckOut' || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el); if(r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || +cs.opacity < .2) return;
      const fg = rgb(cs.color)[0]; if(!fg || fg[3] < .3) return;
      let bg = null, img = false, bgEl = null;
      for(let e = el; e && e !== document.documentElement; e = e.parentElement){ const s = getComputedStyle(e);
        if(/url\(/.test(s.backgroundImage)){ img = true; break; }
        const gr = /gradient/.test(s.backgroundImage) ? rgb(s.backgroundImage).filter(a => a[3] >= .5) : []; if(gr.length){ bg = gr; bgEl = e; break; }
        const bc = rgb(s.backgroundColor)[0]; if(bc && bc[3] >= .5){ bg = [bc]; bgEl = e; break; } }
      if(img || !bg) return;
      const L = lum(fg), cr = Math.min(...bg.map(b => { const l = lum(b); return (Math.max(L, l) + .05) / (Math.min(L, l) + .05); }));
      const nm = e => e ? ((typeof e.className === 'string' && e.className.trim() ? e.className.trim().split(/\s+/)[0] : e.tagName.toLowerCase())) : '';
      if(cr < 3){ const k = nm(el) + '<' + nm(bgEl); const o = out.find(x => x.k === k); if(!o) out.push({ k, cr, t: el.textContent.trim().slice(0, 10) }); else o.cr = Math.min(o.cr, cr); }
    });
    const bad = out.filter(x => x.cr < 2), weak = out.filter(x => x.cr >= 2);
    const d = document.createElement('div'); d.id = 'ckOut'; d.setAttribute('style', 'position:fixed;left:0;top:0;z-index:99999;max-width:100%;background:#000;color:#ff0;font:11px/1.3 sans-serif;padding:2px 4px;white-space:normal');
    d.textContent = `CK 나쁨 ${bad.length}: ` + bad.map(x => `${x.k} ${x.cr.toFixed(1)}「${x.t}」`).join(' | ') + ` / 약함 ${weak.length}: ` + weak.map(x => `${x.k} ${x.cr.toFixed(1)}`).join(' | '); document.body.appendChild(d);
    try { parent.postMessage({ ck: d.textContent, k: (q.match(/[?&]fn=(\w+)/) || [])[1] + ((q.match(/[?&]mg=(\w+)/) || [])[1] || '') + ((q.match(/[?&]mgq=(\w+)/) || [])[1] || '') }, '*'); } catch(e){}
  } catch(e){ console.error(e); } }, 2600));
  // scr=fn&fn=이름: 그 화면 함수를 바로 띄움 (그림 모드, 구단이 없으면 시험 구단). dup=1이면 같은 카드 3장을 기다리게 함
  if(/[?&]scr=fn/.test(q)) window.addEventListener('load', () => setTimeout(() => { try {
    setView(/[?&]v=a11y/.test(q) ? 'a11y' : 'gfx'); const fs = (q.match(/[?&]fs=(\d)/) || [])[1]; if(fs) SET.fs = +fs; applySet();
    if(!CLUB){ clubNew({ name:'시험 구단' }); coinAdd(90000, '시험'); for(let i = 0; i < 3; i++) openPack('ten'); clubFinishSetup(); }
    if(/[?&]leg=1/.test(q) && typeof CARD_LEG !== 'undefined'){   // leg=1: 레전드 카드(불멸·전설·명예·영웅 하나씩)와 시즌 카드 몇 장을 줌 (새 카드 모양 시험)
      [3, 2, 1, 0].forEach(n => { const id = CARD_LEG.find(x => CARD[x].lgr === n && !CLUB.cards[x]); if(id) clubGive(id); });
      ['L', 'E', 'R', 'N'].forEach(g => { const id = CARD_SEASON.find(x => CARD[x].gr === g && !CLUB.cards[x]); if(id) clubGive(id); });
      const lid = CARD_LEG.find(x => CARD[x].lgr === 3 && CLUB.cards[x]); if(lid){ CU.card = lid; CU.dt = false; const b = CLUB.bat.find(b => b.pos === CARD[lid].pos); if(b) b.id = lid; }
      if(/[?&]lu4=1/.test(q)) [3, 2, 1, 0].forEach((n, i) => { const id = CARD_LEG.find(x => CARD[x].lgr === n && CARD[x].kind === 'b'); if(id && CLUB.bat[i]){ if(!CLUB.cards[id]) clubGive(id); CLUB.bat.forEach(b => { if(b.id === id) b.id = null; }); CLUB.bat[i].id = id; } }); if(/[?&]lu4=1/.test(q)){ const used = new Set(CLUB.bat.map(b => b.id && CARD[b.id].pid)); [3, 0].forEach((n, i) => { const id = CARD_LEG.find(x => CARD[x].lgr === n && CARD[x].kind === 'b' && !used.has(CARD[x].pid)); if(id){ used.add(CARD[id].pid); if(!CLUB.cards[id]) clubGive(id); CLUB.bench[i] = id; } }); const pid = CARD_LEG.find(x => CARD[x].lgr === 2 && CARD[x].kind === 'p'); if(pid && CLUB.pit.length > 1){ if(!CLUB.cards[pid]) clubGive(pid); CLUB.pit[1] = pid; } }   // lu4=1: 편성 1~4번에 불멸·전설·명예·영웅 타자 (등급 표시 시험)
      clubSave(); }
    if(/[?&]rvleg=[12]/.test(q) && typeof CARD_LEG !== 'undefined'){   // rvleg=2: 등장 장면을 건너뛴 결과 화면   // rvleg=1: 레전드 1장과 시즌 카드가 나온 뽑기 결과 장면을 바로 띄움 (와펜·타자 글씨 시험)
      const ids = ((/rvleg=\d.*[?&]all4=1/.test(q) ? [3, 2, 1, 0].map(n => CARD_LEG.find(x => CARD[x].lgr === n && CARD[x].kind === 'b')) : null) || [CARD_LEG.find(x => CARD[x].lgr === 1), CARD_LEG.find(x => CARD[x].lgr === 3), CARD_SEASON.find(x => CARD[x].gr === 'R' && CARD[x].kind !== 'p'), CARD_SEASON.find(x => CARD[x].gr === 'N')]).filter(Boolean);   // all4=1: 불멸·전설·명예·영웅 타자 한 장씩
      ids.forEach(id => clubGive(id)); CU.res = { cards: ids.map(id => ({ id, gr: CARD[id].gr })), rv: /rvleg=2/.test(q) ? { i:ids.length, done:ids.map((_, i) => i), end:true } : { i:0, done:[] } }; CU.pack = 'one'; CU.pos = null; CU.free = false; clubSave(); if(typeof RV === 'object' && RV) RV.hold = /[?&]rvhold=1/.test(q); go(revealScreen, 'click'); return; }   // rvhold=1: 영상 없이 카드 얼굴에서 멈춤
    if(/[?&]dup=1/.test(q)){ const ids = Object.keys(CLUB.cards).slice(0, 3); CLUB.pendDup = ids; clubSave(); }
    if(/[?&]yr=1/.test(q) && typeof YR === 'object'){ const c = Object.keys(CLUB.cards).map(id => CARD[id]).find(c => c && !c.fic && (CARD_BY_PID[c.pid] || []).length > 1) || Object.keys(CLUB.cards).map(id => CARD[id]).find(c => c && !c.fic); if(c){ YR.pid = c.pid; YR.page = 0; } }   // yr=1: 연도별 기록 시험
    if(/[?&]cr=1/.test(q)){   // cr=1: 시험 육성 선수를 새로 만들고 그 화면들을 봄 (시험)
      LSRC = 'career'; NEW.mode = 'simple'; NEW.len = 18; NEW.a = TEAMS[0].key;
      Object.assign(NEWC, { name:'시험선수', pit:false, pos:'CF', type:'power', role:'sp', team:TEAMS[0].key }); setLG(careerNew()); leagueNews(LG()); }
    const mg = (q.match(/[?&]mg=(\w+)/) || [])[1], mgp = (q.match(/[?&]mgp=(\w+)/) || [])[1];   // mg=tgt&mgp=tm: 그 미니게임을 바로 시작
    if(mg && typeof MG === 'object'){ MG.g = mg; if(mgp){ mgBegin(mgp, 'click');   // mgq=ok|bad|end: 퀴즈를 맞힌 뒤·틀린 뒤·끝난 화면으로 (시험)
      const mq = (q.match(/[?&]mgq=(\w+)/) || [])[1], st = MG.st;
      const fyh = +((q.match(/[?&]fyh=(\d+)/) || [])[1] || 0); if(fyh && st && st.g === 'fly' && st.fl) st.fl.hang = fyh;   // fyh=20000: 뜬공이 오래 떠 있게 (움직임 시험)
      if(mq && st && st.g === 'quiz'){ if(mq === 'end' || mq === 'res'){ while(st.i < st.n){ st.q = st.qs[st.i]; mg2QuizAnswer(st.i % 3 ? st.q.ans : (st.q.ans + 1) % 4, 'click'); } if(/mgq=res/.test(q)) setTimeout(() => { MG.eat = 0; mgFinish('click'); }, 50); } else mg2QuizAnswer(mq === 'ok' ? st.q.ans : (st.q.ans + 1) % 4, 'click'); }
      return; } }
    const ac = (q.match(/[?&]acc=(\w+)/) || [])[1];   // acc=id|pw|pw2|in|find|mail|on|off|pick(구단 고르기, fn=cloudPickScreen과 함께): 계정 화면 시험 (on은 '조원석'으로 들어와 있는 것처럼, off는 계정 없음)
    if(ac && typeof ACC === 'object'){ if(ac === 'pick' && typeof CLOUD === 'object' && CLUB){ CLOUD.conflict = { uid:'test', sv:{ club: JSON.stringify({ ...CLUB, name:'폰 구단', cards: Object.fromEntries(Object.keys(CLUB.cards).slice(0, 40).map(k => [k, CLUB.cards[k]])) }), coin:'{"n":12500}', at: Date.now() - 864e5 } }; } else if(ac === 'on') ls.set('bb_acc', { id:'조원석' }); else if(ac === 'off') ls.set('bb_acc', null); else Object.assign(ACC, { mode: ac === 'in' ? 'in' : ac === 'find' ? 'find' : ac === 'mail' ? 'mail' : 'new', step: ac === 'in' ? 'pw' : ac === 'find' || ac === 'mail' ? 'mail' : ac, id:'조원석' }); }
    // tds=0~3: 오늘의 승부를 그만큼 마친 것처럼(받은 결과 셋 포함), tde=0~2: 그 승부를 컴퓨터가 끝까지 한 끝 화면, pts=2~8(&ptk=0~2&ptt=1&pti=끝난 차례 수): 모임 대회 (시험)
    const tds = (q.match(/[?&]tds=(\d)/) || [])[1], tde = (q.match(/[?&]tde=(\d)/) || [])[1], pts = +((q.match(/[?&]pts=(\d)/) || [])[1] || 0);
    if(tds != null && typeof tdSave0 === 'function'){ const d = tdToday(), sv = tdSave0(); [1, 2, 3, 5].forEach(i => { sv.days[tdAdd(d, -i)] = [60, 52, 100]; }); sv.days[d] = [100, 64, 80].map((v, i) => i < +tds ? v : null); sv.run = { cur: +tds === 3 ? 4 : 3, best:12, last: +tds === 3 ? d : tdAdd(d, -1), total:31 }; if(+tds) sv.fr[d] = [{ n:'조원석 센터장', s:[100, 82, 90] }, { n:'민수', s:[30, 52, 70] }, { n:'함수민', s:[100, 100, 100] }]; SET.name = '정성모'; ls.set('bb_today', sv); }
    if(pts && typeof ptNew === 'function'){ const nm = ['정성모', '조원석센터장님', '함수민', '이소흔', '박진해', '김지혜팀장', '민수', '가나다라마바사아'], S = { kind: +((q.match(/[?&]ptk=(\d)/) || [])[1] || 0), team: /[?&]ptt=1/.test(q), ps: nm.slice(0, pts).map((n, i) => ({ n, m:['gfx', 'sr', 'rec'][i % 3], d: i % 3 })) }; ptSetSave(S);
      const pti = (q.match(/[?&]pti=(\d+)/) || [])[1]; if(pti != null){ const P = ptNew(S); while(P.i < +pti){ const t = ptTurn(P); P.ps[t.p].s[t.r] = [64, 100, 8, 35, 52, 77, 20, 90][t.p]; P.i++; } ls.set('bb_party', P); ls.set('bb_party_last', P); } }
    if(tde != null){ const k = +tde; G = tdBuild(tdDayDef(tdToday(), k), 1, 7 + k, { m:'day', d:tdToday(), k, title:'시험', short:`${TD_ORD[k]} 승부` }); GS.opts = {}; flush(G); while(!G.over){ const r = G.review ? resolveReview(G, aiChallenge(G)) : G.pendingThrow ? resolveThrow(G, null) : playStep(G, aiDefChoice(G), aiOffChoice(G)); tdJudge(r); } UI.lastFx = []; go(endScreen, 'click'); return; }
    // tmki=번호: 가짜 시장의 그 물건을 봄, tmkp=sell|swap|loan(&tmkw=1): 내놓는 조건 화면, tmkm=1: 내 거래 몇 건 (시험)
    const tmki = (q.match(/[?&]tmki=(\d+)/) || [])[1], tmkp = (q.match(/[?&]tmkp=(\w+)/) || [])[1];
    const tmks = (q.match(/[?&]tmks=(\w+)/) || [])[1]; if(tmks && typeof TMK === 'object') TMK.st = tmks;   // tmks=wait|other: 시장이 닫힌 안내 (시험)
    if(typeof TMK === 'object' && (tmki != null || tmkp || /[?&]tmkm=1/.test(q))){ TMK_FAKE.db(); if(tmki != null) TMK.cur = TMK_FAKE.db().items['f' + tmki] && { id:'f' + tmki, ...TMK_FAKE.db().items['f' + tmki] };
      if(tmkp){ const id = Object.keys(CLUB.cards).find(x => !tmkNoGo(x) && CARD[x].gr !== 'N'); tmkPutStart(id, 'key'); const T = TMK.put; T.k = tmkp; if(tmkp === 'swap'){ T.dir = 'more'; T.p = 500; if(/tmkw=1/.test(q)) T.wc = CARD_LEG[3]; } if(tmkp === 'loan') T.p = 350; }
      if(/[?&]tmkm=1/.test(q)){ const l = Object.keys(CLUB.cards).filter(x => !tmkNoGo(x)).slice(0, 5), T = Date.now(), d = TMK_FAKE.db(), add = (k, o) => { d.items[k] = { by:'me', n:'정성모', v:0, p:0, g:0, at:T - 864e5, dur:7, ...o }; };
        add('m1', { k:'sell', c:l[0], p:1200, st:'open' }); add('m2', { k:'swap', c:l[1], wg:'SS', p:300, st:'open' }); add('m3', { k:'loan', c:l[2], d:7, p:200, st:'lent', to:'x', tn:'함수민', ta:T - 4e7 }); add('m4', { k:'sell', c:l[3], p:900, st:'sold', to:'x', tn:'조원석 센터장', ta:T - 5e7 });
        add('m5', { by:'x', n:'민수', k:'loan', c:CARD_LEG.find(x => CARD[x].lgr === 3 && !CLUB.cards[x]), d:3, p:0, st:'lent', to:'me', tn:'정성모', ta:T - 9e7 }); add('m6', { by:'x', n:'이소흔', k:'swap', c:CARD_IDS.find(x => !CLUB.cards[x]), wg:'S', pc:l[4], pv:0, st:'sold', to:'me', tn:'정성모', ta:T - 6e7 }); ls.set('bb_tmkfake', d); tmkSync().then(() => go(window[(q.match(/[?&]fn=(\w+)/) || [])[1]] || tmkMine, 'click')); return; }
    }
    const fn = window[(q.match(/[?&]fn=(\w+)/) || [])[1]]; if(typeof fn === 'function') go(fn, 'click');
  } catch(e){ console.error(e); } }, 600));
  // scr=thr: 안타 때 송구 선택 화면 (주자가 멈추는 곳이 있는 장면을 찾음, 시험)
  if(/[?&]scr=thr/.test(q)) window.addEventListener('load', () => setTimeout(() => { try {
    const v = (q.match(/[?&]v=(gfx|a11y)/) || [])[1] || 'gfx'; setView(v); const fs = (q.match(/[?&]fs=(\d)/) || [])[1]; if(fs) SET.fs = +fs; applySet(); window.SAGA_OFF = true;
    for(let sd = 31005; sd < 31205; sd++){
      startGame({ mode:'detail', unit:'pa', innings:9, teams:[TEAMS[0].key, TEAMS[1].key], ctrl:['human', 'human'], who:['', ''], diff:1, easy:1, seed: sd }, 'click');
      let g = 0; while(!G.over && g++ < 4000){ if(G.review) resolveReview(G, false); else if(G.pendingThrow){ if(G.pendingThrow.opts.some(o => o.hold)) break; resolveThrow(G, null); } else playStep(G, aiDefChoice(G), aiOffChoice(G)); }
      if(G.pendingThrow){ G.ctrl = G.ctrl.map((c, i) => i === batIdx(G) ? 'cpu' : 'human'); gameNext('click', flush(G)); return; }   // 기기 넘기기 화면 없이
    }
  } catch(e){ console.error(e); } }, 600));
  // scr=run: 육성 선수(타자)가 1루에 나가 있는 2군 경기 화면 / scr=up: 능력치 올리기 화면 (능력 포인트 3). 육성 저장을 덮으므로 test=1과 함께 씀
  if(/[?&]scr=(run|up)/.test(q)) window.addEventListener('load', () => setTimeout(() => { try {
    const v = (q.match(/[?&]v=(gfx|a11y)/) || [])[1] || 'gfx'; setView(v); const fs = (q.match(/[?&]fs=(\d)/) || [])[1]; if(fs) SET.fs = +fs; applySet();
    LSRC = 'career'; NEW.mode = 'simple'; NEW.len = 18; NEW.a = TEAMS[0].key;
    Object.assign(NEWC, { name:'시험선수', pit:false, pos:'CF', type:'power', role:'sp', team:TEAMS[0].key }); setLG(careerNew()); leagueNews(LG());
    const L = LG(), p = myP(L); p.spd = 72; p.con = 95;
    if(/[?&]scr=up/.test(q)){ spGive(L, 3, '시험'); saveLeague(); go(spTrainScreen, 'click'); return; }
    careerMinorPlay('click');
    const T = G.teams[G.focusTeam], i = T.bat.findIndex(b => b.id === G.focus); G.bases = [i, null, null]; G.outs = 1; G.top = G.focusTeam === 0; T.bi = (i + 1) % 9; G.pa++;
    gameNext('click', { lines:[{ s:'시험: 내 선수를 1루에 두었습니다.', k:'i' }], fx:[] });
  } catch(e){ console.error(e); } }, 600));
  // scr=sgx&i=번호(또는 id=sgx_…): 육성 만남 장면 하나를 바로 띄움 (시험 육성 선수를 새로 만듦, test=1과 함께)
  if(/[?&]scr=sgx/.test(q)) window.addEventListener('load', () => setTimeout(() => { try {
    const v = (q.match(/[?&]v=(gfx|a11y)/) || [])[1] || 'gfx'; setView(v); const fs = (q.match(/[?&]fs=(\d)/) || [])[1]; if(fs) SET.fs = +fs; applySet();
    LSRC = 'career'; NEW.mode = 'simple'; NEW.len = 18; NEW.a = TEAMS[0].key;
    Object.assign(NEWC, { name:'시험선수', pit:false, pos:'CF', type:'power', role:'sp', team:TEAMS[0].key }); setLG(careerNew()); leagueNews(LG());
    const L = LG(), id = (q.match(/[?&]id=(\w+)/) || [])[1], i = +((q.match(/[?&]i=(\d+)/) || [])[1] || 0);
    const x = id ? SX_CFG.list.find(y => y.id === id) : SX_CFG.list[i % SX_CFG.list.length]; if(!x) return;
    if(/[?&]home=1/.test(q)){ go(careerHome, 'click'); return; }   // home=1: 같은 시험 선수로 육성 첫 화면
    const sc = SX_scene(L, x); go(() => sgScreen(L, { t:'sgx', id:x.id }, sc), 'click');
  } catch(e){ console.error(e); } }, 600));
  // scr=fx&g=L|E|R(&k=p|b): 그 등급 카드 1장을 뽑은 것처럼 등장 장면을 바로 띄움 (투수는 영상 장면)
  if(/[?&]scr=fx/.test(q)) window.addEventListener('load', () => setTimeout(() => { try {
    window.__cine = true; window.__flyK = +((q.match(/[?&]fly=([\d.]+)/) || [])[1] || 1); setView('gfx');
    if(!CLUB){ clubNew({ name:'시험 구단' }); clubFinishSetup(); }
    const g = (q.match(/[?&]g=([LER])/) || [])[1] || 'L', k = (q.match(/[?&]k=([pb])/) || [])[1] || 'p';
    const lgm = q.match(/[?&]lg=(\d)/), lgq = lgm ? +lgm[1] : -1, yq = /[?&]yr=1/.test(q);   // lg=3|2|1|0: 레전드 카드 (0 영웅), yr=1: 옛 시즌 카드
    const id = lgq >= 0 && typeof CARD_LEG !== 'undefined' ? CARD_LEG.find(i => CARD[i].lgr === lgq && CARD[i].kind === k) || CARD_LEG.find(i => CARD[i].lgr === lgq)
      : yq && typeof CARD_SEASON !== 'undefined' ? CARD_SEASON.find(i => CARD[i].gr === g && CARD[i].kind === k) : CARD_IDS.find(i => CARD[i].gr === g && CARD[i].kind === k);
    const n = +((q.match(/[?&]n=(\d+)/) || [])[1] || 1), rest = CARD_IDS.filter(i => CARD[i].gr === 'N').slice(0, n - 1).map(i => ({ id:i, gr:'N' }));   // n=10: 10장 팩처럼
    CU.res = { cards:[...rest.slice(0, 4), { id, gr:CARD[id].gr }, ...rest.slice(4)] }; CU.pack = n > 1 ? 'ten' : 'one'; CU.pos = null; CU.free = false;
    if(/[?&]mix=1/.test(q)){   // 여러 등급이 섞인 10장 (깐 순서 그대로 보여 주는지 보기): B C A D S C B SS C A
      const pick = (gr, kd, j = 0) => CARD_IDS.filter(i => CARD[i].gr === gr && (!kd || CARD[i].kind === kd))[j];
      const N = CARD_IDS.filter(i => CARD[i].gr === 'N');
      CU.res = { cards:[{ id:N[0], gr:'N' }, { id:N[40], gr:'N' }, { id:pick('R', 'b'), gr:'R' }, { id:N[80], gr:'N' }, { id:pick('E', 'p'), gr:'E' }, { id:N[120], gr:'N' }, { id:N[3], gr:'N' }, { id:pick('L', 'b'), gr:'L' }, { id:N[60], gr:'N' }, { id:pick('R', 'p', 1), gr:'R' }] }; CU.pack = 'ten';
    }
    go(revealScreen, 'click', revealLines(CU.res.cards));
    // vt=8.2: 장면이 시작되면 그 초에서 영상과 움직임을 멈춰 둠(화면 확인용)
    const vt = +((q.match(/[?&]vt=([\d.]+)/) || [])[1] || -1);
    if(vt >= 0){ const iv = setInterval(() => { const fx = document.querySelector('.cl-fx'); if(!fx || (fx.classList.contains('fx-vid') && !fx.classList.contains('go'))) return; clearInterval(iv);
      const v = fx.querySelector('video'); const t0 = performance.now(), stop = () => { fx.getAnimations({ subtree:true }).forEach(a => { a.pause(); a.currentTime = vt * 1000; }); };
      if(v){ v.pause(); v.currentTime = vt; v.addEventListener('seeked', stop, { once:true }); } else stop(); }, 50); }
  } catch(e){ console.error(e); } }, 600));
  // cine=win|up|wo|retire: 큰 장면 영상을 바로 띄워 봄 (자동 시험 브라우저에서도 보이게 __cine를 켬)
  const cn = (q.match(/[?&]cine=(\w+)/) || [])[1];
  if(cn){ window.__cine = true; window.__cineHold = /[?&]hold=1/.test(q); window.addEventListener('load', () => setTimeout(() => { if(typeof cinePlay === 'function') cinePlay(cn, '시험으로 띄운 장면'); }, 600)); }
  if(!/[?&]cscan=1/.test(q)) return;
  const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  function bgOf(el){ for(let e = el; e && e.nodeType === 1; e = e.parentElement){ const cs = getComputedStyle(e); if(cs.backgroundImage !== 'none' && !/gradient/.test(cs.backgroundImage)) return null; const g = cs.backgroundImage.match(/rgba?\([^)]*\)|#[0-9a-f]{3,6}/i); if(g && /gradient/.test(cs.backgroundImage)) return rgb(g[0]); const c = rgb(cs.backgroundColor); if(c.length >= 3 && (c[3] ?? 1) > .5) return c; } return [255, 255, 255]; }
  let box = null, t = 0;
  function scan(){
    const bad = [];
    document.querySelectorAll('#app *, .sk-body *, body > *:not(script) *').forEach(el => {
      if(el === box || (box && box.contains(el))) return;
      const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if(!own) return;
      const r = el.getBoundingClientRect(); if(!r.width || !r.height) return;
      const cs = getComputedStyle(el); if(cs.visibility === 'hidden' || +cs.opacity < .2) return;
      const bg = bgOf(el); if(!bg) return;
      const k = ratio(rgb(cs.color), bg);
      el.style.outline = k < 2.6 ? '2px dashed red' : '';
      if(k < 2.6) bad.push(`${k.toFixed(1)} ${el.textContent.trim().slice(0, 14)}`);
    });
    if(!box){ box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;font:11px/1.3 sans-serif;background:#000;color:#ff0;padding:2px 4px;pointer-events:none;white-space:pre-wrap'; document.body.appendChild(box); }
    box.textContent = `안 보이는 글씨 ${new Set(bad).size}: ${[...new Set(bad)].slice(0, 6).join(' | ')}`;
  }
  new MutationObserver(ms => { if(box && ms.every(m => box.contains(m.target))) return; clearTimeout(t); t = setTimeout(scan, 400); }).observe(document.documentElement, { subtree:true, childList:true });
})();

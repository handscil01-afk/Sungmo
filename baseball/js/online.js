'use strict';
/* ===================== 온라인 대전 화면 =====================
   방장: 방을 만들고 경기를 계산함. 손님이 보낸 선택은 확인한 뒤에만 씀(자기 팀 차례인지, 값이 맞는지).
   손님: 방 코드로 들어와 자기 팀만 고름. 화면은 방장이 보낸 상태로 그림.
   채팅은 명령 칸에 적거나 빠른 문구로 보내고, 음성은 js/voice.js */

/* ---------- 온라인 첫 화면 ---------- */
function onlineHome(){
  const sv = ls.get('bb_net', null);
  RK.ret = null;   // 순위표·내 전적에서 돌아갈 곳: 여기서 들어가면 온라인 대전 화면
  if(typeof accRetryMerge === 'function') accRetryMerge();   // 계정으로 들어왔는데 이 기기 기록을 아직 못 합쳤으면 다시 해 봄
  const acc = typeof accCur === 'function' ? accCur() : '';
  return { q:'온라인 대전입니다. 무엇을 할까요?', back: v => go(homeScreen, v),
    note:[`내 이름: ${SET.name || '아직 없음'}. 계정: ${acc || '없음 (기록이 이 기기에만 묶임)'}. 음성 대화 방식: ${SET.vmode === 'ptt' ? '무전기' : '통화'}.`, ...(typeof rankHomeNote === 'function' ? rankHomeNote() : [])],
    opts:[
      { n:1, t:'방 만들기', s:'방을 만들고 방 코드를 상대에게 알려 줍니다. 팀과 경기 방식은 방 안에서 고릅니다.', act: v => needName(v, () => createRoomFlow('click')) },
      { n:2, t:'방 코드로 들어가기', s:'상대에게 받은 숫자 네 자리를 누릅니다.', act: v => needName(v, () => { UI.codeBuf = ''; go(codeScreen, 'click'); }) },
      { n:3, t:'순위표', hide: typeof rankTopScreen !== 'function', s:'온라인 대전 점수가 높은 20명', act: v => go(rankTopScreen, v) },
      { n:4, t:'내 전적', hide: typeof rankMeScreen !== 'function', s:'통산 성적, 최근 경기, 상대별 전적', act: v => go(rankMeScreen, v) },
      { n:5, t:'방 다시 들어가기', hide: !sv, s: sv ? `방 코드 ${spaced(sv.code)}, ${sv.role === 'host' ? '내가 만든 방' : '손님으로 들어갔던 방'}` : '', act: v => resumeOnline(v) },
      { n:6, t:`내 이름: ${SET.name || '없음'}`, s:'상대에게 보이는 이름입니다.', act: v => go(() => nameScreen(() => go(onlineHome, 'click')), v) },
      { n:7, t:`음성 대화 방식: ${SET.vmode === 'ptt' ? '무전기 (누르는 동안 말하기)' : '통화 (계속 켜 두기)'}`, s:'목소리는 기기끼리 직접 오가서 서버 한도를 쓰지 않습니다.',
        act: () => { SET.vmode = SET.vmode === 'ptt' ? 'call' : 'ptt'; saveSet(); applyMic(); voiceUI(); stay(`음성 대화 방식 ${SET.vmode === 'ptt' ? '무전기' : '통화'}`); } },
      { n:8, t: acc ? `계정: ${acc}` : '계정 만들기·들어가기', hide: typeof accHome !== 'function', s: acc ? '어느 기기에서든 이 아이디로 들어가면 같은 기록이 이어집니다.' : '아이디와 비밀번호를 정하면 다른 기기에서도 같은 기록이 이어집니다.', act: v => go(accHome, v) },
      { n:9, t:'한 팀 방 만들기', s:'둘이 같은 편이 되어 컴퓨터와 겨룹니다.', act: v => needName(v, () => duoRoom('click')) },
    ] };
}
function needName(via, next){ if(SET.name) next(); else go(() => nameScreen(next), via); }
function nameScreen(next){
  return { q:`이름을 명령 칸에 적고 입력을 누르세요.${SET.name ? ` 지금 이름은 ${SET.name}입니다.` : ''}`, focusCmd:true, back: v => go(onlineHome, v),
    onText: t => { t = t.trim().slice(0, 12); if(!t) return; SET.name = t; saveSet(); speak(`이름을 ${josa(t, '으로', '로')} 정했습니다.`); next(); },
    opts:[{ n:1, t:'지금 이름 그대로 쓰기', hide: !SET.name, act: () => next() }] };
}
function codeScreen(){
  const buf = UI.codeBuf || '';
  const add = (d, v) => {
    UI.codeBuf = (UI.codeBuf || '') + d;
    if(UI.codeBuf.length >= 4){ const c = UI.codeBuf.slice(0, 4); UI.codeBuf = ''; startJoin(c, v); return; }
    rerender(); speak(`${d}. 지금까지 ${spaced(UI.codeBuf)}`);
  };
  const opts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d => ({ n:d, key:'d' + d, t:String(d), cls:'z', act: v => add(d, v) }));
  return { grid:true, input:true, q:`방 코드 네 자리를 누르세요. 지금까지 ${buf ? spaced(buf) : '없음'}. 점(.)은 한 자리 지우기입니다.`, opts,
    onDigit: (d, v) => add(d, v),
    onText: (t, v) => { const c = t.replace(/\D/g, ''); if(c.length === 4) startJoin(c, v); else speak('숫자 네 자리를 적어 주세요.'); },
    back: v => { if(UI.codeBuf){ UI.codeBuf = UI.codeBuf.slice(0, -1); rerender(); speak(`지웠습니다. 지금까지 ${UI.codeBuf ? spaced(UI.codeBuf) : '없음'}`); } else go(onlineHome, v); } };
}

/* ---------- 방 만들기 · 들어가기 ----------
   방은 바로 만들고, 팀과 경기 설정은 대기실에서 정함: 방장은 자기 팀과 경기 방식·이닝·공격 순서를, 손님은 자기 팀을 고름.
   상대가 고른 팀은 고를 수 없음. 방장이 마지막으로 정한 설정(팀 빼고 손님 팀은 비움)은 이 기기에 남겨 다음 방에 씀 */
const ROOM_INN = [1, 3, 5, 7, 9];
function roomCfgDefault(){
  const x = ls.get('bb_oncfg', null) || {};
  const mode = MODE_NAME[x.mode] ? x.mode : 'simple', unit = x.unit === 'pa' ? 'pa' : 'pitch';
  const hostTeam = TEAMS.some(t => t.key === x.hostTeam) ? x.hostTeam : TEAMS[Math.floor(Math.random() * TEAMS.length)].key;
  return { mode, unit, innings: ROOM_INN.includes(x.innings) ? x.innings : 3, hostTeam, guestTeam: null, hostSide: x.hostSide === 1 ? 1 : 0 };
}
function roomCfgSave(c){ ls.set('bb_oncfg', { mode:c.mode, unit:c.unit, innings:c.innings, hostTeam:c.hostTeam, hostSide:c.hostSide }); }
// 방장: 대기실에서 경기 설정을 바꿈 (경기 중에는 바꾸지 않음)
function roomCfgSet(patch, msg){
  if(NET.role !== 'host' || !NET.cfg || (G && !G.over)) return;
  const c = { ...NET.cfg, ...patch };
  netSetCfg(c).then(() => { roomCfgSave(c); stay(msg); }).catch(e => stay(netErr(e)));
}
async function createRoomFlow(via){
  go(() => ({ q:'방을 만드는 중입니다…', opts:[] }), via);
  try{
    await netCreate(roomCfgDefault());
    G = null;
    go(lobbyScreen, 'click', [`방을 만들었습니다. 방 코드는 ${spaced(NET.code)}입니다. 내 팀과 경기 방식은 아래에서 바꿀 수 있습니다.`]);
  }catch(e){ go(onlineHome, 'click', [netErr(e)]); }
}
async function startJoin(code, via){
  go(() => ({ q:`방 ${spaced(code)}에 들어가는 중입니다…`, opts:[] }), via);
  try{
    NET.verBad = false;
    const err = await netJoin(code);
    if(err && NET.verBad){ UI.codeBuf = ''; go(() => versionScreen(err), 'click'); return; }
    if(err){ UI.codeBuf = ''; go(codeScreen, 'click', [err]); return; }
    G = null;
    if(!NET.cfg.guestTeam){ go(guestTeamScreen, 'click', [`${NET.peer.name}님의 방에 들어왔습니다. 먼저 내 팀을 고르세요.`]); return; }
    if(duoNet()) duoReset();
    go(lobbyScreen, 'click', [duoNet() ? `${NET.peer.name} 님과 한 팀이 되었습니다.` : `${NET.peer.name}님의 방에 들어왔습니다.`]);
  }catch(e){ UI.codeBuf = ''; go(codeScreen, 'click', [netErr(e)]); }
}
async function resumeOnline(via){
  const sv = ls.get('bb_net', null); if(!sv) return;
  go(() => ({ q:'방에 다시 연결하는 중입니다…', opts:[] }), via);
  try{
    NET.verBad = false;
    const err = sv.role === 'host' ? await netReopen(sv.code) : await netJoin(sv.code);
    if(err && NET.verBad){ go(() => versionScreen(err), 'click'); return; }   // 버전이 달라서 못 들어간 것이므로 방 기록은 지우지 않음
    if(err){ ls.del('bb_net'); go(onlineHome, 'click', [err]); return; }
    const g = ls.get('bb_netg', null);
    if(sv.role === 'host' && g && g.code === sv.code && g.G && !g.G.over){
      G = migrate('game', g.G); G.out = []; G.fx = []; GS.opts = g.opts; GS.pend = { def:null, off:null }; GS.auto = null; if(G.duo) duoReset();
      UI.logG = null;
      gameNext('click', { lines:[{ s:'방을 다시 열고 경기를 이어 합니다. ' + situation(G), k:'i' }], fx:[] });
      return;
    }
    G = null; if(duoNet()) duoReset();
    go(lobbyScreen, 'click', ['방에 다시 들어왔습니다.']);
  }catch(e){ go(onlineHome, 'click', [netErr(e)]); }
}
// 두 기기의 규칙 버전이 다를 때: 새로 고침(서비스 워커가 잡고 있는 옛 파일을 새로 받음)을 안내
function versionScreen(msg){
  return { q: msg, back: v => go(onlineHome, v),
    opts:[{ n:1, t:'새로 고침', s:'앱을 다시 불러와 최신 버전으로 바꿉니다.', act: () => { try{ location.reload(); }catch(e){} } },
      { n:2, t:'온라인 대전 화면으로', act: v => go(onlineHome, v) }] };
}
function cfgSummary(){
  const c = NET.cfg; if(!c) return [];
  const me = SET.name || '나', peer = NET.peer ? NET.peer.name : '상대';
  const hostName = NET.role === 'host' ? me : peer, guestName = NET.role === 'host' ? (NET.peer ? peer : '손님') : me;
  const order = s => s === 0 ? '먼저 공격' : '나중에 공격';
  return [`${MODE_NAME[c.mode] || '정밀 모드'}${c.mode === 'simple' ? (c.unit === 'pitch' ? '(공 하나씩)' : '(타석 한 번에)') : ''}, ${c.innings}이닝 경기입니다.`,
    c.grown ? '커스텀 대전입니다. 팀 고르기에서 리그나 선수 육성에서 키운 팀, 내 구단을 고를 수 있고, 결과는 커스텀 순위표에 들어갑니다.' : '일반 대전입니다. 보통 팀끼리 하고, 결과는 일반 순위표에 들어갑니다.',
    `${hostName}: ${c.grown && c.hr ? cfgTeamName(c, true) : teamLabel(c.hostTeam)}, ${order(c.hostSide)}.`,
    c.guestTeam ? `${guestName}: ${c.grown && c.gr ? cfgTeamName(c, false) : teamLabel(c.guestTeam)}, ${order(1 - c.hostSide)}.` : `${guestName}: 아직 팀을 고르지 않았습니다. ${order(1 - c.hostSide)}.`,
    ...(c.hostSide === 1 || c.guestTeam ? [`경기장: ${parkInfo(c.hostSide === 1 ? c.hostTeam : c.guestTeam).name}.`] : [])];
}
function lobbyScreen(){
  if(duoNet()) return duoLobby();   // 한 팀으로 둘이 방 (duo.js)
  const host = NET.role === 'host', peer = NET.peer, c = NET.cfg || {};
  const myTeam = host ? c.hostTeam : c.guestTeam;
  const q = host ? (peer ? (c.guestTeam ? `${peer.name}님이 들어왔습니다. 경기를 시작할까요?` : `${peer.name}님이 들어왔습니다. ${peer.name}님이 팀을 고르면 시작할 수 있습니다.`) : `방 코드는 ${spaced(NET.code)}입니다. 상대에게 알려 주고, 들어오기를 기다립니다.`)
                 : !c.guestTeam ? '내 팀을 골라 주세요. 방장은 팀을 고른 뒤에 경기를 시작할 수 있습니다.' : `${peer ? peer.name + '님' : '방장'}이 경기를 시작하기를 기다립니다.`;
  RK.ret = { fn: lobbyScreen, t:'대기실로 돌아가기' };
  return { q, note: [...cfgSummary(), ...(typeof rankVsNote === 'function' ? rankVsNote() : [])], opts:[
    { n:1, t:'경기 시작', hide: !host || !peer || !c.guestTeam, act: v => netStartGame(v) },
    { n:6, t: myTeam ? `내 팀: ${c.grown ? cfgTeamName(c, host) : teamInfo(myTeam).name}` : '내 팀 고르기', s: '상대가 고른 팀 말고 하고 싶은 팀을 고릅니다.', act: v => go(host ? hostTeamScreen : guestTeamScreen, v) },
    { n:7, t:'경기 설정 바꾸기', hide: !host, s:`${MODE_NAME[c.mode] || ''}, ${c.innings}이닝, ${c.hostSide === 0 ? '내가 먼저 공격' : '내가 나중에 공격'}, ${c.grown ? '커스텀 대전' : '일반 대전'}`, act: v => go(roomCfgScreen, v) },
    { n:2, t:'방 코드 다시 듣기', act: v => note([`방 코드는 ${spaced(NET.code)}입니다.`], v) },
    { n:3, t:'초대 링크 보내기', hide: !host, s:'카카오톡이나 문자로 링크를 보내면, 받은 사람은 이름만 적고 바로 들어옵니다.', act: v => shareRoom(v) },
    { n:4, t:'채팅과 음성 대화', s: voiceLabel(), act: v => go(talkScreen, v) },
    { n:8, t:'순위표', hide: typeof rankTopScreen !== 'function', s:'온라인 대전 점수가 높은 20명과 내 전적', act: v => go(rankTopScreen, v) },
    { n:5, t:'상대 내보내기', hide: !host || !peer, act: () => openDlg('상대 내보내기', [`${peer.name}님을 방에서 내보낼까요?`], [{ label:'내보내기', act: () => netKick() }, { label:'그만두기' }]) },
    { n:9, t: host ? '방 닫기' : '방에서 나가기', act: () => leaveRoomAsk() },
  ] };
}
// 방장: 경기 방식·이닝·공격 순서 (값을 고를 때마다 다음 값으로, 상대 기기 대기실에도 바로 보임)
function roomCfgScreen(){
  const c = NET.cfg || {}, mi = Math.max(0, SETUP_MODES.findIndex(m => m[0] === c.mode && (m[0] !== 'simple' || m[1] === c.unit)));
  const back = v => go(lobbyScreen, v);
  return { q:'경기 설정입니다. 고를 때마다 다음 값으로 바뀌고, 상대 기기에도 바로 보입니다.', back, opts:[
    { n:1, t:`경기 방식: ${SETUP_MODES[mi][2]}`, act: () => { const x = SETUP_MODES[(mi + 1) % SETUP_MODES.length]; roomCfgSet({ mode:x[0], unit:x[1] || c.unit }, `경기 방식 ${x[2]}`); } },
    { n:2, t:`이닝: ${c.innings}이닝`, act: () => { const n = ROOM_INN[(ROOM_INN.indexOf(c.innings) + 1) % ROOM_INN.length]; roomCfgSet({ innings:n }, `${n}이닝`); } },
    { n:3, t:`공격 순서: ${c.hostSide === 0 ? '내가 먼저 공격 (원정)' : '내가 나중에 공격 (홈)'}`, act: () => roomCfgSet({ hostSide: 1 - c.hostSide }, c.hostSide === 0 ? '내가 나중에 공격' : '내가 먼저 공격') },
    { n:4, t:`대전 종류: ${c.grown ? '커스텀 (키운 팀 가능)' : '일반 (보통 팀끼리)'}`, s:'커스텀으로 하면 두 사람이 리그나 선수 육성에서 키운 팀, 내 구단을 고를 수 있고, 경기 결과는 커스텀 순위표에 들어갑니다. 일반은 일반 순위표에 들어갑니다.',
      act: () => roomCfgSet(c.grown ? { grown:false, hr:null, gr:null } : { grown:true }, c.grown ? '대전 종류 일반. 고른 키운 팀은 보통 팀으로 바뀝니다. 결과는 일반 순위표에 들어갑니다.' : '대전 종류 커스텀. 키운 팀을 고를 수 있고, 결과는 커스텀 순위표에 들어갑니다.') },
    { n:9, t:'대기실로 돌아가기', act: back },
  ] };
}
// 방장: 내 팀 고르기 (손님이 고른 팀은 뺌)
function hostTeamScreen(){
  const c = NET.cfg || {}, list = TEAMS.filter(t => t.key !== c.guestTeam);
  return { q:'내 팀을 고르세요.', note: c.guestTeam ? [`${NET.peer ? NET.peer.name : '손님'}님 팀: ${teamInfo(c.guestTeam).name}. 같은 팀은 고를 수 없습니다.`] : [], back: v => go(lobbyScreen, v),
    opts: [...list.map((t, i) => ({ n: i + 1, t: t.name + (t.key === c.hostTeam && !c.hr ? ' (지금 팀)' : ''), s:`${STYLES[t.style].name}. 홈구장 ${parkInfo(t.key).name}`,
      act: v => {
        if(t.key === c.hostTeam && !c.hr){ go(lobbyScreen, v, ['지금 팀 그대로입니다.']); return; }
        if(t.key === (NET.cfg || {}).guestTeam){ go(hostTeamScreen, v, ['상대가 방금 고른 팀입니다. 다른 팀을 고르세요.']); return; }
        const nc = { ...NET.cfg, hostTeam: t.key, hr: null };
        netSetCfg(nc).then(() => { roomCfgSave(nc); go(lobbyScreen, v, [`고른 팀: ${t.name}.`]); }).catch(e => go(lobbyScreen, v, [netErr(e)]));
      } })), ...(typeof grownOpts === 'function' ? grownOpts(true, c.guestTeam) : [])] };
}
// 손님: 하고 싶은 팀 고르기 → 방장 기기에 보내고, 방장 기기가 확인해 경기 설정(cfg)을 바꾸면 대기실에 바로 보임
function guestTeamScreen(){
  const c = NET.cfg || {}, list = TEAMS.filter(t => t.key !== c.hostTeam);
  return { q:'내 팀을 고르세요.', note:[`방장 팀: ${teamInfo(c.hostTeam).name}. 같은 팀은 고를 수 없습니다.`], back: v => go(lobbyScreen, v),
    opts: [...list.map((t, i) => ({ n: i + 1, t: t.name + (t.key === c.guestTeam && !c.gr ? ' (지금 팀)' : ''), s:`${STYLES[t.style].name}. 홈구장 ${parkInfo(t.key).name}`,
      act: v => { const same = t.key === c.guestTeam && !c.gr; if(!same) netSendAct({ k:'team', key: t.key }); go(lobbyScreen, v, [same ? '지금 팀 그대로입니다.' : `고른 팀: ${t.name}. 방장 기기가 확인하면 바뀝니다.`]); } })),
      ...(typeof grownOpts === 'function' ? grownOpts(false, c.hostTeam) : [])] };
}
async function shareRoom(via){
  const url = `${location.origin}${location.pathname}?room=${NET.code}`;
  const text = duoNet() ? `손잡다 야구, 저와 한 팀으로 해요! 방 코드 ${NET.code}` : `손잡다 야구 같이 해요! 방 코드 ${NET.code}`;
  try{ if(navigator.share){ await navigator.share({ title:'손잡다 야구', text, url }); return; } }catch(e){ if(e && e.name === 'AbortError') return; }
  try{ await navigator.clipboard.writeText(`${text} ${url}`); note(['초대 링크를 복사했습니다. 카카오톡이나 문자에 붙여 넣어 보내세요.'], via); }
  catch(e){ note([`이 주소를 보내 주세요: ${url}`], via); }
}
function leaveRoomAsk(){
  const host = NET.role === 'host';
  const duo = duoNet(), pal = NET.peer ? NET.peer.name + ' 님' : '짝';
  openDlg(host ? '방 닫기' : '방에서 나가기', [duo ? (G && !G.over ? (host ? `방을 닫을까요? 하던 경기는 끝나고, ${pal}은 혼자 이어 할 수 있습니다.` : `방에서 나갈까요? ${pal}이 혼자 이어서 합니다. 같은 방 코드로 다시 들어올 수 있습니다.`) : host ? '방을 닫을까요? 짝도 나가게 됩니다.' : '방에서 나갈까요?') : host ? '방을 닫으면 상대도 나가게 됩니다. 닫을까요?' : '방에서 나갈까요? 경기 중이면 경기가 멈춥니다.'], [
    { label: host ? '닫기' : '나가기', act: async () => { await netLeave(); G = null; go(onlineHome, 'click', [host ? '방을 닫았습니다.' : '방에서 나왔습니다.']); } },
    { label:'그만두기' }]);
}
// 방장: 경기 시작 (한 판 더도 같음)
function netStartGame(via){
  const c = NET.cfg, teams = [], who = [];
  teams[c.hostSide] = c.hostTeam; teams[1 - c.hostSide] = c.guestTeam;
  who[c.hostSide] = SET.name || '방장'; who[1 - c.hostSide] = NET.peer ? NET.peer.name : '손님';
  const opts = { mode:c.mode, unit:c.unit, innings:c.innings, teams, ctrl:['human', 'human'], who, diff:1, easy: SET.easy ?? 1, rev: SET.rev ?? 2, seed:(Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 };
  // 키운 팀: 명단이 있는 쪽만 그 명단으로 (대전 종류가 커스텀일 때만)
  const hr = c.grown && typeof rosterOf === 'function' ? rosterOf(c.hr) : null, gr = c.grown && typeof rosterOf === 'function' ? rosterOf(c.gr) : null;
  if(c.grown) opts.custom = true;   // 커스텀 대전: 결과는 커스텀 순위표로 (net-rank.js)
  if(hr || gr){ opts.rosters = []; opts.rosters[c.hostSide] = hr && hr.key === c.hostTeam ? hr : null; opts.rosters[1 - c.hostSide] = gr && gr.key === c.guestTeam ? gr : null; }
  startGame(opts, via);
}

/* ---------- 경기 중 ---------- */
// gameNext의 온라인 판: 방장은 상태를 보내고, 둘 다 "내 차례면 메뉴, 아니면 기다림"
function netNext(via, res, lines){
  if(NET.role === 'host' && res) netPushState(res);
  const key = G ? `${G.at}|${G.half}|${G.pa}|${G.over}|${G.pre ? G.pre.ready.join() : ''}` : '';
  // 채팅·명단 같은 화면을 보는 중에 결과가 오면, 같은 타석 안에서는 화면을 바꾸지 않고 읽어만 줌
  if(via === 'auto' && UI.S && (UI.S.sub || !UI.S.board) && NET.key === key && UI.make !== lobbyScreen){
    rerender(); if(lines.length) speak(lines.map(l => l.s || l).join(' ')); return;
  }
  NET.key = key;
  if(duoOn()){ duoNext(via, res, lines); return; }   // 한 팀으로 둘이 (아래)
  if(G.over){ GS.auto = null; if(typeof rankOnOver === 'function') rankOnOver(); if(!G.coinDone && typeof clubOnGameEnd === 'function'){ G.coinDone = true; lines.push(...clubOnGameEnd(G)); } go(endScreen, via, lines); return; }
  if(G.pendingThrow){   // 던질 곳은 수비하는 팀의 기기에서 고름
    if(1 - batIdx(G) === NET.side && !NET.sent){ go(throwScreen, via, lines); return; }
    go(waitScreen, via, lines); return;
  }
  if(G.review){
    const sd = G.review.side;
    if(sd === NET.side && reviewLeft(G, sd) > 0 && !NET.sent){ go(reviewScreen, via, lines); return; }
    if(NET.role === 'host' && reviewLeft(G, sd) <= 0){ const r = resolveReview(G, false); gameNext(via, { lines:[...(res ? res.lines : []), ...r.lines], fx: r.fx, events: r.events }); return; }
    go(waitScreen, via, lines); return;
  }
  if(G.pre){
    if(!G.pre.ready[NET.side]){ go(() => pregameScreen(NET.side), via, lines); return; }
    go(() => ({ board:true, q:`준비를 마쳤습니다. ${NET.peer ? NET.peer.name + '님' : '상대'}이 준비하기를 기다립니다.`, opts:[
      { n:1, t:'채팅과 음성 대화', act: v => go(talkScreen, v) }, { n:6, t:'상대 팀 보기', act: v => go(() => rosterScreen(1 - NET.side), v) }] }), via, lines);
    return;
  }
  if(GS.auto && autoDone()) GS.auto = null;
  const my = NET.side, def = 1 - batIdx(G), role = my === def ? 'def' : 'off';
  const chosen = NET.role === 'host' ? !!GS.pend[role] : (NET.sent || !!(NET.pend && NET.pend[my]));
  if(chosen){ go(waitScreen, via, lines); return; }
  if(GS.auto && GS.auto.side === my){
    go(waitScreen, via, lines);
    const c = role === 'def' ? aiDefChoice(G) : aiOffChoice(G);
    setTimeout(() => { if(G && !G.over && NET.on) submit(role, c, 'auto'); }, 300);
    return;
  }
  go(role === 'def' ? defMain : offMain, via, lines);
}
// 한 팀으로 둘이: 두 기기가 같은 팀을 맡고, 지금 차례인 기기만 고름. 상대 팀(컴퓨터)의 판독은 방장이 바로 정함
function duoNext(via, res, lines){
  const ti = NET.side, off = batIdx(G), role = off === ti ? 'off' : 'def', host = NET.role === 'host';
  if(G.over){ GS.auto = null; clearTimeout(DUO.timer); if(!G.coinDone){ G.coinDone = true; const s = duoOver(); if(s) lines.push({ s, k:'i' }); } go(endScreen, via, lines); return; }
  if(G.review && host && (G.review.side !== ti || reviewLeft(G, ti) <= 0)){ const r = resolveReview(G, G.review.side !== ti ? aiChallenge(G) : false); gameNext(via, { lines:[...(res ? res.lines : []), ...r.lines], fx:[...(res ? res.fx : []), ...r.fx], events:[...((res && res.events) || []), ...r.events] }); return; }
  if(GS.auto && autoDone()) GS.auto = null;
  if(NET.sent || !duoMine() || (G.review && G.review.side !== ti)){ go(waitScreen, via, lines); return; }
  if(G.pre){ go(() => pregameScreen(ti), via, lines); return; }
  if(G.pendingThrow){ go(throwScreen, via, lines); return; }
  if(G.review){ go(reviewScreen, via, lines); return; }
  if(GS.auto){   // 맡기기: 내 차례만 컴퓨터가 고름
    const k = duoKey(), c = role === 'def' ? aiDefChoice(G) : aiOffChoice(G);
    go(waitScreen, via, lines);
    setTimeout(() => { if(G && G.duo && !G.over && NET.on && GS.auto && duoKey() === k && !NET.sent) submit(role, c, 'auto'); }, 300);
    return;
  }
  go(role === 'def' ? defMain : offMain, via, lines);
}
function waitScreen(){
  if(duoOn()) return duoWaitScreen();
  const who = NET.peer ? NET.peer.name + '님' : '상대';
  return { board:true, q: G.pendingThrow ? `${who}이 던질 곳을 고르는 중입니다.` : G.review ? `${who}이 비디오 판독 신청 여부를 고르는 중입니다.` : GS.auto ? '맡겨 둔 동안 컴퓨터가 고르고 있습니다.' : `${who}이 고르는 중입니다. 결과가 나오면 읽어 드립니다.`,
    note: NET.peerOn ? [] : NET.role === 'host' ? [`${who}의 연결이 끊겼습니다. 다시 들어오기를 기다립니다.${SET.awaySec ?? 60 ? ` ${SET.awaySec ?? 60}초가 지나면 컴퓨터가 대신 고릅니다.` : ''}`] : [`방장 기기와 연결이 끊겼습니다. 경기 계산은 방장 기기가 하므로 방장이 돌아올 때까지 멈춥니다. 다시 들어오기를 기다립니다.`],
    opts:[
      { n:1, t:'채팅과 음성 대화', s: voiceLabel(), act: v => go(talkScreen, v) },
      { n:2, t:'점수판', act: v => note(scoreboard(G), v, 'score') },
      { n:3, t:'맡기기 그만', hide: !GS.auto, act: v => { GS.auto = null; gameNext(v, null); } },
      { n:9, t:'더 보기', act: v => go(moreScreen, v) },
    ] };
}
const QUICK = ['좋은 공이네요!', '잘 쳤어요!', '잠깐만요.', '천천히 하세요.', '한 판 더 할까요?', '고마워요!'];
function talkScreen(){
  const say = NET.chats.slice(-8).map(c => `${c.mine ? '나' : c.name}: ${c.t}`);
  const backTo = v => G ? gameNext(v, null) : go(lobbyScreen, v);
  return { board: !!G, sub:true, focusCmd:false, q:'채팅과 음성 대화입니다. 명령 칸에 글을 적어 입력하면 채팅을 보냅니다.', say: say.length ? say : ['아직 채팅이 없습니다.'], back: backTo,
    onText: t => { netChat(t); speak('보냈습니다.'); },
    opts:[
      ...QUICK.map((t, i) => ({ n: i + 1, t, act: () => { netChat(t); speak('보냈습니다.'); } })),
      { n:7, t:'직접 쓰기', s:'명령 칸으로 갑니다. 글을 적고 입력을 누르세요.', act: () => { const c = $('#cmd'); c.focus(); speak('명령 칸입니다. 보낼 글을 적고 입력을 누르세요.'); } },
      { n:8, t: VC.on ? '음성 대화 끄기' : '음성 대화 켜기', s: `${voiceLabel()}. ${SET.vmode === 'ptt' ? '무전기 방식' : '통화 방식'}`, act: async () => {
        if(VC.on){ voiceOff(); stay('음성 대화를 껐습니다.'); }
        else { const ok = await voiceOn(); if(ok) stay(VC.peerOn ? '음성 대화를 켰습니다. 연결 중입니다.' : '음성 대화를 켰습니다. 상대가 켜면 연결됩니다.'); }
      } },
      { n:9, t:`방식 바꾸기: 지금 ${SET.vmode === 'ptt' ? '무전기' : '통화'}`, s:'통화는 계속 켜 두고, 무전기는 말하기 단추를 누르는 동안만 보냅니다. 위쪽 단추로 말하거나 마이크를 끕니다.',
        act: () => { SET.vmode = SET.vmode === 'ptt' ? 'call' : 'ptt'; saveSet(); VC.talking = false; applyMic(); voiceUI(); stay(`${SET.vmode === 'ptt' ? '무전기' : '통화'} 방식으로 바꿨습니다.`); } },
    ] };
}

/* ---------- 받기 (net.js가 부름) ---------- */
// 방장: 손님이 들어오거나 나감
function onGuest(v){
  if(v && (!NET.peer || NET.peer.uid !== v.uid)){
    NET.peer = v; NET.peerOn = true;
    netNotice(`${v.name}님이 들어왔습니다.`);
    if(G && G.duo) duoPeerMove(v);
    if(G && !G.over) netPushState(null);
    if(UI.make === lobbyScreen) rerender();
  } else if(!v && NET.peer){
    const n = NET.peer.name; NET.peer = null; NET.peerOn = false;
    if(VC.pc || VC.peerOn){ VC.peerOn = false; closePC(); voiceUI(); }
    netNotice(`${n}님이 방에서 나갔습니다.`);
    // 다음에 들어오는 사람이 자기 팀을 고르게 손님 팀을 비움 (경기 중에는 그대로)
    if(duoNet()) duoPeerMove(null);
    else if(NET.cfg && NET.cfg.guestTeam && (!G || G.over)) netSetCfg({ ...NET.cfg, guestTeam:null, gr:null }).catch(() => {});
    if(UI.make === lobbyScreen) rerender();
  }
}
// 방장: 손님의 선택·작전 확인
// 투구폼: 지금 투수가 익힌 폼만 (폼이 없는 투수는 늘 주 폼으로 던짐)
const validForm = f => !!(f && FORM[f] && (curPitcher(G).forms || []).some(x => x.f === f));
const VALID_PITCH = c => c && (c.k === 'ibb' || (c.k === 'pitch' && PITCH[c.t] && curPitcher(G).pitches.some(x => x.t === c.t)
  && [0, 1, 2].includes(c.r) && [0, 1, 2].includes(c.c) && ['in', 'edge', 'out'].includes(c.e) && Number.isInteger(c.w) && c.w >= 1 && c.w <= 9));
const VALID_BAT = c => c && ['swing', 'power', 'contact', 'take', 'bunt', 'steal'].includes(c.k) && (c.s == null || (Number.isInteger(c.s) && c.s >= 1 && c.s <= 9)) && (c.aim == null || (Number.isInteger(c.aim.r) && Number.isInteger(c.aim.c) && c.aim.r >= 0 && c.aim.r <= 2 && c.aim.c >= 0 && c.aim.c <= 2)) && [null, 'fast', 'break'].includes(c.g ?? null) && (c.k !== 'steal' || stealCands(G).includes(c.from));
function onAct(v){
  if(NET.role !== 'host') return;
  let a; try{ a = JSON.parse(v.c); }catch(e){ return; }
  // 경기 전(대기실): 손님이 자기 팀을 고름. 방장 팀과 같은 팀·없는 팀은 받지 않음 (우리 센터 팀은 상대 기기에 자료가 없어 뺌)
  if(duoNet() && duoAct(a)) return;   // 한 팀으로 둘이: 차례와 순간이 맞는 것만 아래로 (duo.js)
  if(typeof onRosterPart === 'function' && onRosterPart(a)) return;   // 손님의 키운 팀 명단 조각 (net-team.js)
  if(a.k === 'team'){
    if(G && !G.over) return;
    if(!TEAMS.some(t => t.key === a.key) || a.key === NET.cfg.hostTeam || (a.key === NET.cfg.guestTeam && !NET.cfg.gr)) return;
    netSetCfg({ ...NET.cfg, guestTeam: a.key, gr: null }).then(() => { if(UI.make === lobbyScreen) go(lobbyScreen, 'auto', [`${NET.peer ? NET.peer.name : '손님'}님이 팀을 바꿨습니다: ${teamInfo(a.key).name}.`]); }).catch(e => netNotice(netErr(e)));
    return;
  }
  if(!G || G.over) return;
  const side = duoOn() ? NET.side : 1 - NET.side, def = 1 - batIdx(G), role = side === def ? 'def' : 'off';
  if(G.review){   // 판독이 걸려 있으면 그 판독 여부만 받음
    if(a.k === 'review' && G.review.side === side){ const r = resolveReview(G, !!a.yes); gameNext('auto', r); }
    return;
  }
  if(G.pendingThrow){   // 송구 선택: 수비하는 쪽만, 후보에 있는 베이스만 (그 밖의 값은 컴퓨터가 고른 곳으로)
    if(a.k === 'throw' && side === 1 - batIdx(G)){ const r = resolveThrow(G, Number.isInteger(a.base) ? a.base : null); gameNext('auto', r); }
    return;
  }
  if(a.k === 'choice'){
    if(a.role !== role || GS.pend[role]) return;   // 차례가 아니거나 이미 받음
    let c = a.c;
    if(G.mode === 'manager'){
      if(!c || !(role === 'def' ? ORDER_DEF : ORDER_OFF)[c.k]) return;
      if(c.k === 'steal' && !stealCands(G).includes(c.from)) return;
      if(c.k === 'hitrun' && !canSteal(G)) return;
      c = c.k === 'steal' ? { k:'steal', from:c.from } : { k:c.k };
    }
    else if(G.mode === 'detail'){ if(role === 'def' ? !VALID_PITCH(c) : !VALID_BAT(c)) return; c = role === 'def' ? (c.k === 'ibb' ? { k:'ibb' } : { k:'pitch', t:c.t, r:c.r, c:c.c, e:c.e, w:c.w, ...(validForm(c.f) ? { f:c.f } : {}) }) : { k:c.k, g:c.g ?? null, d: ['pull', 'oppo'].includes(c.d) ? c.d : null, ...([0, 1, 2].includes(c.ln) ? { ln:c.ln } : {}), from:c.from, s: c.s ?? null, aim: c.aim ? { r:c.aim.r, c:c.aim.c } : null, hr: !!c.hr && ['swing', 'power', 'contact'].includes(c.k) && G.bases[0] != null && G.bases[1] == null && canSteal(G) }; }
    else if(role === 'def'){   // 간단 모드 수비: 'attack' 꼴이거나 'attack|구종|폼' 꼴. 던질 수 없는 구종·익히지 않은 폼은 받지 않음
      const sd = parseSD(c);
      if(typeof c !== 'string' || !['attack', 'nibble', 'ibb'].includes(sd.k)) return;
      const [, t, f] = c.split('|');
      if(t && (!sd.t || !curPitcher(G).pitches.some(x => x.t === sd.t))) return;
      if(f && !validForm(f)) return;
      c = sdText(sd.k, sd.t, sd.f);
    }
    else if(!['power', 'normal', 'contact', 'bunt', ...(G.unit === 'pitch' ? ['take'] : [])].includes(c)) return;
    GS.pend[role] = c;
    if(!tryResolve('auto')) netPushState(null);
    return;
  }
  // 감독 모드 경기 전 준비: 손님은 자기 팀만
  if(G.pre){
    if(G.pre.ready[side]) return;
    let r = null;
    if(a.k === 'ready'){ G.pre.ready[side] = true; if(G.pre.ready.every(Boolean)) beginGame(G); r = flush(G); }
    else if(a.k === 'lineup'){
      const T = G.teams[side], ok9 = i => Number.isInteger(i) && i >= 0 && i < 9;
      if(a.a === 'rec') r = recommendLineup(G, side);
      else if(a.a === 'swap' && ok9(a.i) && ok9(a.j) && a.i !== a.j) r = swapOrder(G, side, a.i, a.j);
      else if(a.a === 'bench' && ok9(a.slot) && T.bench[a.b]) r = useBench(G, side, a.slot, a.b, 'pre');
      else if(a.a === 'starter' && T.pit[a.idx]) r = setStarter(G, side, a.idx);
    }
    if(r) gameNext('auto', r);
    return;
  }
  if(a.k === 'ph' && role === 'off' && detailed(G) && !GS.pend.off && G.pitchNo === 0 && Number.isInteger(a.b) && G.teams[side].bench[a.b]){
    const r = useBench(G, side, G.teams[side].bi, a.b, 'ph'); gameNext('auto', r); return;
  }
  if(a.k === 'pr' && role === 'off' && G.mode === 'manager' && G.bases.includes(a.slot) && G.teams[side].bench[a.b]){
    const r = useBench(G, side, a.slot, a.b, 'pr'); gameNext('auto', r); return;
  }
  // 대수비: 수비하는 쪽 손님만, 경기 후반·타석 시작 전·횟수·지명타자 아님·벤치에 있는 선수 (defSub이 다시 확인)
  if(a.k === 'dsub' && role === 'def' && G.mode === 'manager' && defSubOK(G, side) && Number.isInteger(a.slot) && a.slot >= 0 && a.slot < 9 && Number.isInteger(a.b) && G.teams[side].bench[a.b] && G.teams[side].bat[a.slot].pos !== 'DH'){
    const r = defSub(G, side, a.slot, a.b); gameNext('auto', r); return;
  }
  if(a.k === 'align' && role === 'def' && detailed(G) && [0, 1, 2].includes(a.inf) && [0, 1, 2].includes(a.of)){
    const r = setAlign(G, side, a.inf, a.of); gameNext('auto', r); return;
  }
  if(a.k === 'pitcher' && role === 'def' && detailed(G) && G.teams[side].pit[a.idx] && !G.teams[side].pit[a.idx].used){
    const r = changePitcher(G, side, a.idx); gameNext('auto', r); return;
  }
  if(a.k === 'steal' && role === 'off' && G.mode === 'simple' && stealCands(G).includes(a.from)){
    const r = playSimple(G, null, 'steal', a.from); gameNext('auto', r);
  }
  // 손님 팀이 수비일 때 견제 (주자가 있는 베이스만)
  if(a.k === 'pick' && role === 'def' && [0, 1, 2].includes(a.base) && G.bases[a.base] != null){
    const r = pickoff(G, a.base); gameNext('auto', r);
  }
}
// 손님: 방장이 보낸 경기 상태
function onState(st){
  if(!NET.on || NET.role !== 'guest' || !st || !st.g) return;
  if(verMismatch(st, NET.cfg)){ const msg = `방장 기기의 버전이 다릅니다 (이 기기 ${RULES_VER}, 방장 ${verOf(st)}). 새로 고침한 뒤 다시 들어와 주세요.`; netLeave(); G = null; go(() => versionScreen(msg), 'auto'); return; }
  if(st.gid !== NET.gid){ NET.gid = st.gid; NET.log = []; NET.stN = 0; UI.logG = null; GS.auto = null; GS.guess = null; NET.key = ''; }
  if(st.n <= NET.stN) return;
  let g, tail = [], fxs = [], evs = [];
  try{ g = JSON.parse(st.g); tail = JSON.parse(st.tail || '[]'); fxs = JSON.parse(st.fx || '[]'); evs = JSON.parse(st.ev || '[]'); }catch(e){ return; }
  NET.stN = st.n; NET.sent = false; NET.pend = st.pend || {};
  const lastN = NET.log.length ? NET.log[NET.log.length - 1].n : 0;
  const fresh = tail.filter(l => l.n > lastN);
  NET.log.push(...fresh); if(NET.log.length > 1500) NET.log.splice(0, NET.log.length - 1500);
  g.log = NET.log; g.out = []; g.fx = []; g.names = [];
  g.rng = (Math.random() * 4294967296) >>> 0;   // 이 기기의 '맡기기'용 (실제 결과는 방장 기기가 계산)
  G = g;
  gameNext('auto', { lines: fresh, fx: fxs, events: evs });
}
function onRoomClosed(){ if(!NET.on) return; if(duoRoomGone('방장이 방을 닫았습니다.')) return; netLeave(); G = null; go(homeScreen, 'auto', ['방장이 방을 닫았습니다.']); }
function onKicked(){ if(!NET.on) return; if(duoRoomGone('방이 닫혔습니다.')) return; netLeave(); G = null; go(homeScreen, 'auto', ['방에서 나오게 되었습니다.']); }
function onCfg(prev){
  const c = NET.cfg;
  if(c && c.duo){ if(prev && prev.duo && prev.duo.sp !== c.duo.sp && (!G || G.over)) netNotice(`역할이 바뀌었습니다. ${duoSpText(c.duo.sp, duoNames())}`); }
  else if(NET.role === 'guest' && prev && c && (!G || G.over)){
    const said = [];
    if(prev.hostTeam !== c.hostTeam) said.push(`방장 팀 ${teamInfo(c.hostTeam).name}`);
    if(prev.mode !== c.mode || prev.unit !== c.unit) said.push(`경기 방식 ${MODE_NAME[c.mode] || ''}`);
    if(prev.innings !== c.innings) said.push(`${c.innings}이닝`);
    if(prev.hostSide !== c.hostSide) said.push(c.hostSide === 0 ? '내가 나중에 공격' : '내가 먼저 공격');
    if(prev.guestTeam !== c.guestTeam && c.guestTeam) said.push(`내 팀 ${teamInfo(c.guestTeam).name}`);
    if(!!prev.grown !== !!c.grown) said.push(`대전 종류 ${c.grown ? '커스텀 (키운 팀 가능)' : '일반'}`);
    if(said.length) netNotice(`방장이 설정을 바꿨습니다: ${said.join(', ')}.`);
  }
  if(UI.make === lobbyScreen || UI.make === guestTeamScreen || UI.make === hostTeamScreen || UI.make === roomCfgScreen) rerender();
}
/* 방장: 손님 기기가 끊긴 채 SET.awaySec초(기본 60, 0이면 끔)가 지나면 그 차례를 컴퓨터가 대신 고름.
   손님이 돌아오면(접속 표시가 on) 바로 멈추고 다시 사람이 고름. 대신 고른 값은 컴퓨터 판단 함수가 만든 것이라 손님 선택과 같은 길(GS.pend → tryResolve)로 처리함.
   손님 기기에서 방장이 사라진 경우는 계산을 방장이 하므로 대신할 수 없음(waitScreen에서 안내만).  돌려주는 값: 대신 골랐으면 true */
function netAwayTick(now = Date.now()){
  if(!NET.on || NET.role !== 'host' || !G || G.over || !NET.peer || NET.peerOn){ NET.offAt = 0; NET.awayAI = false; return false; }
  const lim = (SET.awaySec ?? 60) * 1000; if(!lim) return false;
  if(!NET.offAt){ NET.offAt = now; return false; }
  if(now - NET.offAt < lim) return false;
  const side = duoOn() ? NET.side : 1 - NET.side, def = 1 - batIdx(G), role = side === def ? 'def' : 'off';
  if(duoOn()){ if(duoTurn() !== 1 || DUO.cover) return false; DUO.actor = -1; }   // 한 팀으로 둘이: 짝의 차례만, 내가 대신 고르는 중이면 그대로 둠
  const say = () => { emit(G, NET.awayAI ? '컴퓨터가 대신 골랐습니다.' : '상대 연결이 끊겨 컴퓨터가 대신 골랐습니다.', 'c'); NET.awayAI = true; };
  if(G.review){
    if(G.review.side !== side) return false;
    say(); gameNext('auto', resolveReview(G, false)); return true;
  }
  if(G.pendingThrow){
    if(side !== def) return false;
    say(); gameNext('auto', resolveThrow(G, null)); return true;
  }
  if(G.pre){
    if(G.pre.ready[side]) return false;
    say(); G.pre.ready[side] = true; if(G.pre.ready.every(Boolean)) beginGame(G);
    gameNext('auto', flush(G)); return true;
  }
  if(GS.pend[role]) return false;
  say();
  GS.pend[role] = role === 'def' ? aiDefChoice(G) : aiOffChoice(G);
  if(!tryResolve('auto')) netPushState(null);
  return true;
}
setInterval(() => { try{ netAwayTick(); }catch(e){} }, 3000);
function showNotice(text){ const nt = $('#note'); if(!nt) return; nt.innerHTML = `<p>${esc(text)}</p>`; nt.hidden = false; }
// inRender: 화면을 그리는 중에 부름 (채팅 화면을 다시 그리지 않음)
function renderChat(inRender){
  const sec = $('#chatSec'); if(!sec) return;
  sec.hidden = !NET.on;
  if(!NET.on) return;
  $('#chatList').innerHTML = NET.chats.slice(-8).map(c => `<li class="${c.mine ? 'me' : ''}">${esc(c.mine ? '나' : c.name)}: ${esc(c.t)}</li>`).join('') || '<li>아직 채팅이 없습니다.</li>';
  if(!inRender && UI.make === talkScreen) rerender();
}

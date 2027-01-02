'use strict';
/* ===================== 한 팀으로 둘이 하기 =====================
   두 사람이 같은 팀이 되어 컴퓨터와 겨룸. 한 기기를 번갈아 쓰거나(one), 각자 휴대폰으로 만나서(온라인 방, cfg.duo) 함.
   G.duo = { sp 역할 나누기, ti 우리 팀 번호, n:[이름, 이름], one 한 기기, m:[화면 방식, 화면 방식], st:[기록, 기록], sync 호흡 횟수, last 마지막 호흡 글, sn 기록 셈 사진 }
   사람 번호: 0 첫째 사람(온라인 방장) · 1 둘째 사람(온라인 손님)
   - sp: bat 0번이 공격·1번이 수비 · pit 반대 · pa 한 타석씩 번갈아 (G.pa가 짝수면 0번)
   - 지금 누구 차례인지는 duoTurn() 하나로 정함. 두 기기가 같은 상태(G)를 보므로 늘 같은 답이 나옴
   - 온라인: NET.side는 두 기기가 모두 우리 팀 번호. game.js의 local()·remote()가 duoMine()을 거쳐 "내 기기에서 고를 차례"인지 정함. 계산은 방장이 함
   - 귀띔: 기다리는 사람이 이번에 무엇을 하면 좋을지 한마디 보냄. 채팅 통로에 h(귀띔)·d(순간 열쇠) 칸을 얹어 보내서 서버 규칙은 그대로임.
     고르는 사람이 귀띔대로 해서 잘되면 '호흡' 한 번 (경기 결과에는 영향 없음)
   - 짝이 끊기면: 방장은 돌아올 때까지 대신 고르거나(cover 'all') 설정한 시간이 지나면 컴퓨터가 대신함(online.js netAwayTick). 손님은 방장이 사라지면 받은 상태로 혼자 이어 함(duoAlone)
   - 짝이 연결된 채 1분 넘게 고르지 않으면 어느 쪽이든 이번 한 번을 대신 고를 수 있음 (cover = 순간 열쇠). 짝이 그사이 고르면 먼저 닿은 것을 씀
   저장: bb_duo_set(한 기기·방의 마지막 설정) · bb_duo(함께 한 기록) · 화면 방식은 모임 대회와 같은 ptApply·ptRestore(party.js) */
const DUO_SP = { bat:{ t:'내가 공격', sh:'공격·수비', r:['공격', '수비'] }, pit:{ t:'내가 수비', sh:'공격·수비', r:['수비', '공격'] }, pa:{ t:'한 타석씩 번갈아', sh:'번갈아', r:['번갈아', '번갈아'] } };
const DUO_SPS = ['bat', 'pit', 'pa'], DUO_LV = ['쉬움', '보통', '어려움'];
const DUO_SLOW = 60000;   // 짝이 연결된 채 이만큼 고르지 않으면 이번 한 번을 대신 고를 수 있음
const DUO = { cover:null, actor:null, hint:null, hit:null, key:'', at:0, timer:0, told:'', tellK:'', sentAt:0, wasOn:false };

/* ---------- 누구 차례인지 ---------- */
const duoOn = () => !!(G && G.duo);
const duoOne = () => !!(G && G.duo && G.duo.one);
const duoNet = () => !!(typeof NET !== 'undefined' && NET.on && NET.cfg && NET.cfg.duo);
const duoMe = () => NET.role === 'guest' ? 1 : 0;
function duoTurn(X = G){
  const D = X.duo, a = D.sp === 'pit' ? 1 : 0;
  if(X.pre) return D.sp === 'pa' ? 0 : a;          // 감독 모드 경기 전 준비는 공격을 맡은 사람이
  if(D.sp === 'pa') return X.pa % 2;
  return batIdx(X) === D.ti ? a : 1 - a;
}
// 지금 골라야 하는 순간의 열쇠: 두 기기에서 같음. 늦게 닿은 선택을 가려내는 데 씀
const duoKey = (X = G) => `${X.half}-${X.pa}-${X.pitchNo}-${X.pre ? 'p' : X.review ? 'r' : X.pendingThrow ? 't' : ''}`;
const duoLinked = () => !!(typeof FB !== 'undefined' && FB && FB.st && FB.st.connected);
// 온라인에서 이 기기가 지금 고를 차례인지 (혼자 남았거나 대신 고르기로 했으면 짝의 차례도)
function duoMine(){
  if(!NET.on) return true;
  if(duoTurn() === duoMe()) return true;
  if(NET.role === 'host' && !NET.peer) return true;
  return DUO.cover === 'all' ? NET.role === 'host' && (!NET.peerOn || !duoLinked()) : !!DUO.cover && DUO.cover === duoKey();
}
const duoName = i => (G && G.duo && G.duo.n[i]) || (i ? '둘째 사람' : '첫째 사람');
const duoPal = () => (NET.on ? (NET.peer ? NET.peer.name : '짝') : duoName(1 - duoTurn()));
const duoRole = (i, D = G.duo) => D.sp === 'pa' ? '번갈아' : DUO_SP[D.sp].r[i];
// 질문 앞에 붙는 말: 한 기기면 이름, 온라인이면 내 차례인지 대신 고르는지
function duoLabel(){ if(duoOne()) return duoName(duoTurn()) + ' 님, '; return duoTurn() === duoMe() ? '내 차례, ' : '대신 고르기, '; }
// 한 기기: 다른 사람 차례가 되어 기기를 넘겨야 하는지
const duoPassNeed = () => duoOne() && GS.duoH !== duoTurn();
// 선택이 시작된 시각 (짝이 너무 오래 고르지 않는지 보는 데 씀)
function duoClock(){ const k = G ? G.at + duoKey() : ''; if(k !== DUO.key){ DUO.key = k; DUO.at = Date.now(); if(DUO.cover !== 'all') DUO.cover = null; if(DUO.hint && DUO.hint.d !== duoKey()) DUO.hint = null; } }
const duoSlow = (ms = DUO_SLOW) => Date.now() - DUO.at >= ms;

/* ---------- 경기 시작 ---------- */
// o: { sp, n:[…], one, m:[…] } (startGame이 newGame 뒤에 부름)
function duoAttach(G, o){
  const ti = G.ctrl.indexOf('human'), z = () => ({ h:0, r:0, hr:0, o:0, k:0, ra:0 });
  G.duo = { sp: DUO_SP[o.sp] ? o.sp : 'bat', ti, n:o.n.map(x => String(x || '').slice(0, 20)), st:[z(), z()], sync:0, last:null, ...(o.one ? { one:1, m:o.m } : {}) };
  G.duo.sn = duoSnap(G); duoReset();
}
function duoReset(){ clearTimeout(DUO.timer); Object.assign(DUO, { cover:null, actor:null, hint:null, hit:null, key:'', at:Date.now(), told:'', wasOn:false }); GS.duoH = -1; }

/* ---------- 사람마다 기록 · 호흡 ----------
   방장(또는 한 기기)에서 결과가 나올 때마다 앞 사진(sn)과 견주어, 그 순간 고른 사람의 기록에 더함 */
const duoSumSt = (T, k) => [...T.bat, ...(T.gone || [])].reduce((a, b) => a + ((b.st && b.st[k]) || 0), 0);
function duoSnap(G){
  const U = G.teams[G.duo.ti], O = G.teams[1 - G.duo.ti];
  return { p:duoTurn(G), off: batIdx(G) === G.duo.ti, half:G.half, pa:G.pa, outs:G.outs, b:G.balls, s:G.strikes, on:G.bases.filter(x => x != null).length, r:runsOf(U), ra:runsOf(O), h:U.H, hr:duoSumSt(U, 'hr'), k:U.pit.reduce((a, p) => a + p.st.k, 0) };
}
function duoTally(res){
  const D = G.duo; if(!D || !res || G.pendingThrow || G.review) return res;
  const a = D.sn, b = duoSnap(G), p = DUO.actor != null ? DUO.actor : a.p, S = D.st[p], same = a.half === b.half;
  const d = { h:b.h - a.h, r:b.r - a.r, hr:b.hr - a.hr, k:b.k - a.k, ra:b.ra - a.ra, o: same ? b.outs - a.outs : 3 - a.outs };
  if(S){ if(a.off){ S.h += d.h; S.r += d.r; S.hr += d.hr; } else { S.o += Math.max(0, d.o); S.k += d.k; S.ra += d.ra; } }
  const moved = d.h || d.r || d.k || d.ra || d.o || a.pa !== b.pa || a.b !== b.b || a.s !== b.s || !same;
  if(DUO.hit && moved){
    const good = a.off ? d.h > 0 || d.r > 0 || (same && (a.pa === b.pa ? b.b > a.b : b.on > a.on)) : d.ra <= 0 && (d.o > 0 || (a.pa === b.pa && b.s > a.s));
    if(good){
      D.sync++; const s = `호흡이 맞았습니다! ${DUO.hit.by} 님의 귀띔 "${DUO.hit.t}"대로 해서 잘됐습니다. 호흡 ${D.sync}번.`;
      D.last = { id:`${G.at}-${D.sync}`, s }; emit(G, s, 'i');
      const f = flush(G); res.lines = [...(res.lines || []), ...f.lines]; res.fx = [...(res.fx || []), ...f.fx]; res.events = [...(res.events || []), ...f.events];
    }
    DUO.hit = null;
  }
  if(moved){ DUO.actor = null; D.sn = b; }
  return res;
}

/* ---------- 귀띔 ----------
   [열쇠, 글, 그림, 맞는 선택인지]. 경기 방식마다 지금 고를 수 있는 것만 */
const DUO_HINTS = {
  sOff:[['power', '강하게 쳐요', ['icons-play', 1], c => c === 'power'], ['normal', '보통으로 쳐요', ['icons-play', 0], c => c === 'normal'], ['contact', '맞히기만 해요', ['icons-play', 2], c => c === 'contact'], ['take', '지켜봐요', ['icons-play', 3], c => c === 'take'], ['bunt', '번트 대요', ['icons-play', 4], c => c === 'bunt']],
  sDef:[['attack', '정면 승부해요', ['icons-play', 6], c => parseSD(c).k === 'attack'], ['nibble', '유인구 던져요', ['icons-op', 8], c => parseSD(c).k === 'nibble'], ['fast', '빠른 공으로', ['icons-op', 6], c => { const t = parseSD(c).t; return !!t && PITCH[t].fast; }], ['break', '변화구로', ['icons-op', 7], c => { const t = parseSD(c).t; return !!t && !PITCH[t].fast; }], ['ibb', '걸러 보내요', ['icons-play', 9], c => parseSD(c).k === 'ibb']],
  dOff:[['pull', '당겨 쳐요', ['icons-play', 0], c => c.d === 'pull'], ['oppo', '밀어 쳐요', ['icons-play', 2], c => c.d === 'oppo'], ['power', '강하게 쳐요', ['icons-play', 1], c => c.k === 'power'], ['take', '지켜봐요', ['icons-play', 3], c => c.k === 'take'], ['bunt', '번트 대요', ['icons-play', 4], c => c.k === 'bunt'], ['steal', '도루해요', ['icons-play', 5], c => c.k === 'steal']],
  dDef:[['fast', '빠른 공으로', ['icons-op', 6], c => c.t && PITCH[c.t].fast], ['break', '변화구로', ['icons-op', 7], c => c.t && !PITCH[c.t].fast], ['high', '높게 던져요', ['icons-op', 5], c => c.r === 0], ['low', '낮게 던져요', ['icons-op', 3], c => c.r === 2], ['in', '몸쪽으로', ['icons-play', 6], c => c.c === 0], ['out', '바깥쪽으로', ['icons-op', 15], c => c.c === 2]],
  mOff:[['normal', '타자를 믿어요', ['icons-life', 1], c => c.k === 'normal'], ['aggr', '적극적으로', ['icons-play', 1], c => c.k === 'aggr'], ['patient', '신중하게', ['icons-play', 3], c => c.k === 'patient'], ['bunt', '번트 대요', ['icons-play', 4], c => c.k === 'bunt'], ['steal', '도루해요', ['icons-play', 5], c => c.k === 'steal'], ['hitrun', '치고 달려요', ['icons-play', 7], c => c.k === 'hitrun']],
  mDef:[['normal', '투수를 믿어요', ['icons-life', 1], c => c.k === 'normal'], ['attack', '정면 승부해요', ['icons-play', 6], c => c.k === 'attack'], ['nibble', '어렵게 가요', ['icons-op', 8], c => c.k === 'nibble'], ['ibb', '걸러 보내요', ['icons-play', 9], c => c.k === 'ibb']],
};
function duoHintSet(){ return (G.mode === 'manager' ? 'm' : G.mode === 'detail' ? 'd' : 's') + (batIdx(G) === G.duo.ti ? 'Off' : 'Def'); }
function duoHints(){
  if(!G || !G.duo || G.over || G.pre || G.review || G.pendingThrow) return [];
  return DUO_HINTS[duoHintSet()].filter(([k]) => !(k === 'take' && G.mode === 'simple' && G.unit !== 'pitch') && !(k === 'steal' && !stealCands(G).length) && !(k === 'hitrun' && (G.bases[0] == null || !canSteal(G))));
}
function duoHintSend(h, via){
  if(Date.now() - DUO.sentAt < 700) return;
  DUO.sentAt = Date.now();
  const x = duoHints().find(y => y[0] === h); if(!x) return;
  const F = FB, { R } = F;
  R.push(F.ref(NET.code + '/chat'), { uid:F.uid, name:SET.name || '짝', t:`귀띔: ${x[1]}`, h, d:`${G.at}-${duoKey()}`, at:F.TS }).catch(e => netNotice(netErr(e)));
  DUO.hint = { h, t:x[1], by:SET.name || '짝', d:duoKey(), mine:true };
  stay(`귀띔을 보냈습니다. ${x[1]}`);
}
// 채팅으로 온 귀띔 (net.js onChat이 부름). 지금 순간의 것만 씀. 돌려주는 값: 귀띔이었으면 true
function duoHintGot(m, mine){
  if(!m.h || !duoNet()) return false;
  if(mine || !G || !G.duo || G.over || m.d !== `${G.at}-${duoKey()}`) return true;
  const x = duoHints().find(y => y[0] === m.h); if(!x) return true;
  DUO.hint = { h:m.h, t:x[1], by:String(m.name || '짝').slice(0, 20), d:duoKey() };
  playFx(['chat']);
  if(duoMine() && !NET.sent){
    const s = `${DUO.hint.by} 님의 귀띔. ${x[1]}`;
    speak(s); if(VIEW.gfx) duoBarRefresh(); else showNotice(s);
  }
  return true;
}
const duoHintNow = () => DUO.hint && !DUO.hint.mine && G && G.duo && DUO.hint.d === duoKey() ? DUO.hint : null;
// 우리 팀이 고른 것이 정해짐 (game.js tryResolve): 귀띔대로 했는지 적어 둠
function duoChose(D, O){
  const c = batIdx(G) === G.duo.ti ? O : D, H = DUO.hint; DUO.hit = null;
  if(!H || H.d !== duoKey() || c == null || DUO.actor === -1 || (NET.on && ((H.mine ? 0 : 1) === DUO.actor || (GS.auto && DUO.actor === 0)))) return;   // 귀띔한 사람이 스스로 고른 것, 컴퓨터가 고른 것은 세지 않음
  const x = DUO_HINTS[duoHintSet()].find(y => y[0] === H.h); let ok = false; try{ ok = !!(x && x[3](c)); }catch(e){}
  if(ok) DUO.hit = { by:H.by, t:x[1] };
}
// 소리와 글로 하기: 결과는 중계 음성이 말하고 낭독기는 질문만 읽으므로, 호흡과 귀띔을 질문 앞에 한 번 붙임
function duoTell(S){
  if(!duoOn() || VIEW.gfx || !S || !S.board || S.sub) return S;
  const L = G.duo.last, pre = [];
  if(L && DUO.told !== L.id){ DUO.told = L.id; DUO.tellK = duoKey(); }
  if(L && DUO.tellK === duoKey() && typeof castOn === 'function' && castOn()) pre.push(L.s);   // 중계 음성이 없으면 결과 글에서 이미 읽음
  const H = duoHintNow(); if(H && duoMine() && !NET.sent && S.opts && S.opts.length) pre.push(`${H.by} 님의 귀띔, ${H.t}.`);
  return pre.length ? { ...S, q:`${pre.join(' ')} ${S.q}` } : S;
}

/* ---------- 온라인: 기다리는 화면 ---------- */
const duoCount = () => G.pre ? '' : `타자 ${curBatter(G).name}${G.mode === 'manager' || (G.mode === 'simple' && G.unit !== 'pitch') ? `, ${G.outs}아웃` : `, 제${G.pitchNo + 1}구 ${countText(G)}`}.`;
function duoWaitScreen(){
  const pal = duoPal(), off = batIdx(G) === G.duo.ti, mineTurn = duoTurn() === duoMe(), host = NET.role === 'host';
  const gone = !NET.peerOn, cut = DUO.wasOn && !duoLinked(), slow = !gone && !cut && !mineTurn && !NET.sent && duoSlow();
  const role = G.pre ? '경기 준비' : off ? '공격' : '수비';
  const talk = { n:7, key:'talk', t:'채팅과 음성 대화', s:voiceLabel(), act: v => go(talkScreen, v) }, more = { n:9, key:'more', t:'더 보기', act: v => go(moreScreen, v) };
  const stop = { n:8, key:'stop', t:'맡기기 그만', hide: !GS.auto, act: v => { GS.auto = null; gameNext(v, null); } };
  const alone = { n:1, key:'alone', t:'혼자 이어서 하기', s:'방에서 나와, 지금 점수와 상황 그대로 이 기기에서 혼자 이어 합니다.', act: () => duoAloneAsk() };
  clearTimeout(DUO.timer);
  if(!gone && !cut && !mineTurn && !slow){ const k = duoKey(); DUO.timer = setTimeout(() => { if(G && G.duo && UI.make === waitScreen && duoKey() === k){ rerender(); speak(`1분이 지났습니다. 이번만 대신 고를 수 있습니다. 1번입니다.`); } }, Math.max(500, DUO_SLOW - (Date.now() - DUO.at) + 100)); }
  const base = { kind:'du-wait', board:true, hints:[] };
  if(NET.sent || (GS.auto && mineTurn)) return { ...base, role, gq: GS.auto ? '컴퓨터가 고르고 있습니다' : '보냈습니다. 결과를 기다립니다', q:`${role}. ${GS.auto ? '맡겨 둔 동안 컴퓨터가 고르고 있습니다.' : '보냈습니다. 결과를 기다립니다.'}`,
    note: !host && gone ? [`${pal} 님의 기기와 연결이 끊겼습니다. 계산은 그 기기가 하므로 돌아올 때까지 멈춥니다.`] : cut ? ['내 기기의 인터넷이 끊겼습니다. 다시 연결되면 보낸 것이 전해집니다.'] : [], opts:[{ ...alone, hide: host || (!gone && !cut) }, talk, stop, more] };
  if(gone || cut) return { ...base, role, gq: cut ? '내 인터넷이 끊겼습니다' : '짝의 연결이 끊겼습니다', q:`${pal} 님 차례, ${role}. ${cut ? '내 기기의 인터넷이 끊겼습니다.' : `${pal} 님의 연결이 끊겼습니다.`} 어떻게 할까요?`,
    note: host ? [`기다리면 ${pal} 님이 돌아와 그대로 이어 합니다.${SET.awaySec ?? 60 ? ` ${SET.awaySec ?? 60}초가 지나면 컴퓨터가 대신 고릅니다.` : ''}`] : [`경기 계산은 ${pal} 님의 기기가 합니다. 기다리면 돌아왔을 때 그대로 이어집니다.`],
    opts:[host ? { n:1, key:'all', t:'돌아올 때까지 내가 고르기', s:`${pal} 님이 돌아오면 다시 차례를 나눕니다.`, act: v => { DUO.cover = 'all'; gameNext(v, null); } } : alone, talk, stop, more] };
  const hs = duoHints(), sent = DUO.hint && DUO.hint.mine && DUO.hint.d === duoKey() ? DUO.hint.h : '';
  return { ...base, hints:hs, sent, role, gq: slow ? '짝이 오래 고르지 않습니다' : sent ? '귀띔을 보냈습니다' : hs.length ? '짝에게 귀띔을 보내 보세요' : G.pre ? '짝이 타순과 투수를 정합니다' : G.review ? '짝이 비디오 판독을 고릅니다' : '짝이 던질 곳을 고릅니다', q:`${pal} 님 차례, ${role}. ${duoCount()} ${hs.length ? '귀띔을 보내 보세요.' : G.pre ? '타순과 선발 투수를 정하고 있습니다.' : G.review ? '비디오 판독을 신청할지 고르고 있습니다.' : '던질 곳을 고르고 있습니다.'}`,
    opts:[ ...(slow ? [{ n:1, key:'cover', t:'이번만 내가 고르기', s:`그사이 ${pal} 님이 고르면 먼저 고른 쪽을 씁니다.`, act: v => { DUO.cover = duoKey(); gameNext(v, null); } }] : []),
      ...hs.map((x, i) => ({ n: i + (slow ? 2 : 1), key:'h-' + x[0], t:`귀띔: ${x[1]}${sent === x[0] ? ' (보냄)' : ''}`, act: v => duoHintSend(x[0], v) })), { ...talk, n: slow && hs.length > 5 ? 8 : 7 }, stop.hide ? null : { ...stop, n:10 }, more].filter(Boolean) };
}
// 짝의 연결이 끊기거나 돌아옴, 내 인터넷이 끊기거나 돌아옴 (net.js). 기다리는 화면이면 바로 다시 그림
function duoLink(){
  if(duoLinked()) DUO.wasOn = true;
  if(!duoNet() || !G || !G.duo || G.over) return;
  if(DUO.cover === 'all' && NET.peerOn && duoLinked()){ DUO.cover = duoTurn() === duoMe() ? null : duoKey(); speak(`${duoPal()} 님이 돌아왔습니다. 다음부터 다시 차례를 나눕니다.`); return; }   // 고르던 것은 마저 고르게
  if(UI.make === waitScreen) rerender();
}
// 짝이 방에서 나가거나 새로 들어옴 (방장, online.js onGuest)
function duoPeerMove(v){
  if(!G || !G.duo) return;
  if(v) G.duo.n[1] = String(v.name || '짝').slice(0, 20);
  DUO.cover = null;
  if(!G.over && !(UI.S && (UI.S.sub || !UI.S.board))){ if(v || UI.make === waitScreen) gameNext('auto', null); }
}
/* ---------- 혼자 이어서 하기 (손님: 방장이 사라졌거나 방을 닫았을 때) ---------- */
function duoKeepCopy(){
  if(!G || !G.duo || G.over || G.duo.one) return null;
  const c = NET.cfg || {}, X = JSON.parse(JSON.stringify({ ...G, log: NET.role === 'guest' ? NET.log : G.log })), ti = X.duo.ti;
  X.out = []; X.fx = []; X.evs = []; X.names = X.names || []; X.rng = X.rng || (Math.random() * 4294967296) >>> 0;
  delete X.duo; X.who = ['', '']; X.at = Date.now();
  if(X.pre) X.pre.ready = X.ctrl.map(k => k !== 'human');
  const teams = []; teams[ti] = X.teams[ti].key; teams[1 - ti] = X.teams[1 - ti].key;
  const own = TEAMS.some(t => t.key === teams[ti]);   // 짝의 내 구단으로 하던 경기는 다시 하기 때 보통 팀으로
  return { G:X, opts:{ mode:X.mode, unit:X.unit, innings:X.innings, teams: own ? teams : teams.map((k, i) => i === ti ? TEAMS.find(t => t.key !== teams[1 - ti]).key : k), ctrl:X.ctrl.slice(), who:['', ''], diff:X.diff, easy:X.easy, rev:SET.rev ?? 2 }, pal:c.duo ? duoPal() : '짝' };
}
function duoAloneStart(K, via){
  G = K.G; GS.opts = K.opts; GS.pend = { def:null, off:null }; GS.auto = null; GS.holder = -1; GS.sel = null; GS.duoH = -1; UI.logG = null;
  gameNext(via, { lines:[{ s:'지금부터 혼자 이어서 합니다. ' + (G.pre ? '경기 전 준비부터 합니다.' : situation(G)), k:'i' }], fx:[] });
}
function duoAloneAsk(){
  openDlg('혼자 이어서 하기', ['방에서 나와 이 기기에서 혼자 이어 할까요? 짝과는 이어지지 않습니다.'], [{ label:'혼자 이어서 하기', act: () => { const K = duoKeepCopy(); netLeaveNow(); if(K) duoAloneStart(K, 'click'); else go(homeScreen, 'click'); } }, { label:'더 기다리기' }]);
}
// 방이 닫혔거나 내보내짐: 경기 중이었으면 혼자 이어 할지 물음. 돌려주는 값: 화면을 맡았으면 true
function duoRoomGone(msg){
  if(!duoNet()) return false;
  const K = duoKeepCopy(); if(!K) return false;
  netLeaveNow(); G = null;
  go(() => ({ kind:'du-gone', skTitle:'방이 닫혔습니다', q:`${msg} 하던 경기를 혼자 이어서 할까요?`, back: v => go(homeScreen, v), pal:K.pal, sit: K.G.pre ? '경기 전 준비 중' : situation(K.G), note:[K.G.pre ? '경기 전 준비 중이었습니다.' : situation(K.G)], opts:[
    { n:1, key:'go', t:'혼자 이어서 하기', s:'지금 점수와 상황 그대로 이어 합니다.', act: v => duoAloneStart(K, v) },
    { n:9, key:'home', t:'처음 화면으로', act: v => go(homeScreen, v) } ] }), 'auto');
  return true;
}

/* ---------- 한 기기: 기기 넘기기 ----------
   앞사람이 자기 화면 방식으로 결과를 마저 보게, 방식이 다르면 '넘겼어요'를 누른 뒤에 바꿈 */
function duoPass(via, lines){ if(GS.duoH < 0 && typeof ptApply === 'function') ptApply(G.duo.m[duoTurn()]); go(duoPassScreen, via, lines); }
function duoPassScreen(){
  const t = duoTurn(), D = G.duo, from = GS.duoH, off = batIdx(G) === D.ti, role = G.pre ? '경기 준비' : off ? '공격' : '수비', n = duoName(t);
  const more = { n:9, key:'more', t:'더 보기', act: v => go(moreScreen, v) };
  if(from >= 0 && D.m[from] !== D.m[t]) return { kind:'du-pass', board:true, to:t, role, give:true, q:`이제 ${n} 님 차례입니다. 기기를 ${n} 님에게 넘겨 주세요.`, note:[`누르면 ${n} 님의 방식(${PT_MODE[D.m[t]].t})으로 바뀝니다.`],
    opts:[{ n:1, key:'go', t:'넘겼어요', act: v => { ptApply(D.m[t]); GS.duoH = -1; go(duoPassScreen, v); } }] };
  return { kind:'du-pass', board:true, to:t, role, q:`${n} 님 차례, ${role}. 기기를 받았으면 시작하세요.`, note:[G.pre ? '타순과 선발 투수를 정합니다.' : situation(G)], opts:[{ n:1, key:'go', t:'시작하기', act: v => { GS.duoH = t; gameNext(v, null); } }, more] };
}

/* ---------- 설정 (한 기기와 온라인 방이 같은 화면을 씀) ---------- */
const duoNameFix = n => typeof ptName === 'function' ? ptName(n) : String(n || '').slice(0, 7);
function duoSet(){
  const v = ls.get('bb_duo_set', null) || {}, m0 = VIEW.gfx ? 'gfx' : SET.voice === 'rec' ? 'rec' : 'sr', key = (k, no) => TEAMS.some(t => t.key === k) && k !== no ? k : null;
  const ps = [0, 1].map(i => { const p = (v.ps || [])[i] || {}; return { n: duoNameFix(p.n) || (i ? '둘째 사람' : duoNameFix(SET.name) || '첫째 사람'), m: PT_MODE[p.m] ? p.m : m0 }; });
  const a = v.a === 'club' && duoClubOk() ? 'club' : key(v.a) || TEAMS[0].key, b = key(v.b, a) || TEAMS.find(t => t.key !== a).key, md = MODE_NAME[v.mode] ? v.mode : 'simple';
  return { ps, sp: DUO_SP[v.sp] ? v.sp : 'bat', mode:md, unit: v.unit === 'pa' ? 'pa' : 'pitch', innings: ROOM_INN.includes(v.innings) ? v.innings : 3, diff: [0, 1, 2].includes(v.diff) ? v.diff : 1, side: v.side === 1 ? 1 : 0, a, b };
}
const duoSave = S => ls.set('bb_duo_set', S);
const duoClubOk = () => typeof CLUB !== 'undefined' && !!CLUB && typeof clubReady === 'function' && clubReady();
// 지금 정하는 값: 방 안이면 방 설정, 아니면 이 기기 설정
function duoV(){
  if(!duoNet()) return { ...duoSet(), net:false };
  const c = NET.cfg; if(c.hr && typeof rosterOf === 'function') rosterOf(c.hr);   // 방장의 내 구단 이름과 색을 이 기기에도 등록
  return { net:true, sp:c.duo.sp, diff:c.duo.diff, mode:c.mode, unit:c.unit, innings:c.innings, side:c.hostSide, a:c.hostTeam, b:c.guestTeam };
}
function duoPut(p, msg, next){
  const done = () => next ? next(msg) : stay(msg), S = { ...duoSet(), ...p }; if(!duoNet() || NET.role === 'host') duoSave(S);
  if(!duoNet()) return done();
  if(G && !G.over) return stay('경기 중에는 바꿀 수 없습니다.');
  if(NET.role !== 'host'){ if(p.sp){ netSendAct({ k:'duosp', sp:p.sp }); stay('역할을 바꾸자고 보냈습니다. 바로 바뀝니다.'); } return; }
  const c = { ...NET.cfg, duo:{ ...NET.cfg.duo } };
  if(p.sp) c.duo.sp = p.sp; if(p.diff != null) c.duo.diff = p.diff; if(p.mode) c.mode = p.mode; if(p.unit) c.unit = p.unit; if(p.innings) c.innings = p.innings; if(p.side != null) c.hostSide = p.side; if(p.b) c.guestTeam = p.b;
  if(p.a){ if(p.a === 'club'){ const R = grownRoster('club', true); if(!R) return stay('내 구단을 불러오지 못했습니다.'); c.hostTeam = R.key; c.hr = JSON.stringify(R); } else { c.hostTeam = p.a; c.hr = null; } }
  netSetCfg(c).then(done).catch(e => stay(netErr(e)));
}
const duoModeText = V => (SETUP_MODES.find(m => m[0] === V.mode && (m[0] !== 'simple' || m[1] === V.unit)) || SETUP_MODES[0])[2];
const duoModeIdx = V => Math.max(0, SETUP_MODES.findIndex(m => m[0] === V.mode && (m[0] !== 'simple' || m[1] === V.unit)));
const duoRuleText = V => `${duoModeText(V)}, ${V.innings}이닝, 상대 ${DUO_LV[V.diff]}`;
// 역할을 한 문장으로. n: 두 사람 이름
const duoNim = x => x === '짝' ? '짝이' : x + ' 님이';
const duoSpText = (sp, n) => sp === 'pa' ? '한 타석씩 번갈아 합니다. 공격도 수비도 두 사람이 모두 합니다.' : `${duoNim(n[sp === 'pit' ? 1 : 0])} 공격, ${duoNim(n[sp === 'pit' ? 0 : 1])} 수비입니다.`;
const duoNames = () => duoNet() ? (NET.role === 'host' ? [SET.name || '나', NET.peer ? NET.peer.name : '짝'] : [NET.peer ? NET.peer.name : '방장', SET.name || '나']) : duoSet().ps.map(p => p.n);
const duoSpNext = sp => DUO_SPS[(DUO_SPS.indexOf(sp) + 1) % 3];
function duoSpOpt(n, V){ return { n, key:'sp', t:`역할: ${V.sp === 'pa' ? '한 타석씩 번갈아' : duoSpText(V.sp, duoNames()).replace('입니다.', '')}`, s:'고를 때마다 바뀝니다. 공격과 수비로 나누거나 한 타석씩 번갈아 합니다.', act: () => { const sp = duoSpNext(duoV().sp); duoPut({ sp }, duoSpText(sp, duoNames())); } }; }
const duoSetKV = (k, v) => { if(k === 'sp') duoPut({ sp:v }, duoSpText(v, duoNames())); else if(k === 'mode'){ const m = SETUP_MODES[Number(v)]; duoPut({ mode:m[0], unit:m[1] || 'pitch' }, `경기 방식 ${m[2]}`); } else if(k === 'inn') duoPut({ innings:Number(v) }, `${v}이닝`); else if(k === 'diff') duoPut({ diff:Number(v) }, `상대 수준 ${DUO_LV[v]}`); else if(k === 'side') duoPut({ side:Number(v) }, Number(v) ? '나중에 공격' : '먼저 공격'); };

// 첫 화면: 둘이 하기 (처음 화면 2번)
function duoHomeScreen(){
  const back = v => go(homeScreen, v), R = duoLog(), sv = ls.get('bb_net', null);
  return { kind:'du-home', skTitle:'둘이 하기', q:'둘이 하기입니다. 어떻게 할까요?', back, log:R, note: R.g ? [duoLogText(R)] : [], opts:[
    { n:1, key:'vs', t:'서로 겨루기', s:'한 기기를 번갈아 쓰며 대결합니다.', act: v => { NEW.kind = '2p'; go(VIEW.gfx ? matchSetupScreen : modeScreen, v); } },
    { n:2, key:'one', t:'한 팀으로, 한 기기로', s:'같은 편이 되어 컴퓨터와 겨룹니다. 차례가 되면 그 사람의 화면 방식으로 바뀝니다.', act: v => go(duoSetupScreen, v) },
    { n:3, key:'net', t:'한 팀으로, 각자 휴대폰으로', s:'방을 만들어 짝을 부릅니다. 저마다 편한 화면 방식으로 합니다.', act: v => needName(v, () => duoRoom('click')) },
    { n:4, key:'code', t:'받은 방 코드로 들어가기', s:'짝이 만든 방의 숫자 네 자리를 누릅니다.', act: v => needName(v, () => { UI.codeBuf = ''; go(codeScreen, 'click'); }) },
    { n:5, key:'again', t:'방 다시 들어가기', hide: !sv, s: sv ? `방 코드 ${spaced(sv.code)}` : '', act: v => resumeOnline(v) },
    { n:9, key:'back', t:'돌아가기', act: back } ] };
}
// 한 기기로: 두 사람과 경기 설정
function duoSetupScreen(){
  const S = duoSet(), V = duoV(), back = v => go(duoHomeScreen, v);
  return { kind:'du-setup', skTitle:'한 팀으로 둘이', q:`한 기기로 한 팀이 됩니다. ${duoSpText(S.sp, S.ps.map(p => p.n))} 시작할까요?`, back, V, ps:S.ps, set:duoSetKV, opts:[
    { n:1, key:'go', t:'경기 시작', s:`${teamName2(S.a)} 대 ${teamName2(S.b)}, ${duoRuleText(S)}`, act: v => { duoSave(S); duoStartOne(v); } },
    { n:2, key:'p0', t:`첫째 사람: ${S.ps[0].n}`, s:PT_MODE[S.ps[0].m].t, act: v => go(() => duoPersonScreen(0), v) },
    { n:3, key:'p1', t:`둘째 사람: ${S.ps[1].n}`, s:PT_MODE[S.ps[1].m].t, act: v => go(() => duoPersonScreen(1), v) },
    duoSpOpt(4, V),
    { n:5, key:'rule', t:'팀과 경기 설정', s:duoRuleText(S), act: v => go(duoRuleScreen, v) },
    { n:9, key:'back', t:'돌아가기', act: back } ] };
}
const teamName2 = k => k === 'club' ? (typeof CLUB !== 'undefined' && CLUB ? CLUB.name : '내 구단') : teamInfo(k).name;
function duoPersonScreen(i){
  const S = duoSet(), p = S.ps[i], back = v => go(duoSetupScreen, v), ms = Object.keys(PT_MODE);
  return { kind:'du-person', skTitle: i ? '둘째 사람' : '첫째 사람', q:`${p.n} 님의 이름과 화면 방식을 정하세요.`, back, p, set: (k, v) => { if(k === 'm' && PT_MODE[v]){ S.ps[i].m = v; duoSave(S); } }, opts:[
    { n:1, key:'name', t:`이름: ${p.n}`, act: v => go(() => duoNameScreen(i), v) },
    { n:2, key:'mode', t:`화면 방식: ${PT_MODE[p.m].t}`, s:PT_MODE[p.m].s, act: () => { p.m = ms[(ms.indexOf(p.m) + 1) % ms.length]; duoSave(S); stay(`${PT_MODE[p.m].t}. ${PT_MODE[p.m].s}`); } },
    { n:9, key:'ok', t:'다 됐어요', act: back } ] };
}
function duoNameScreen(i){
  const S = duoSet(), p = S.ps[i], back = v => go(() => duoPersonScreen(i), v);
  return { q:`이름을 적어 주세요. 일곱 글자까지입니다. 지금은 ${p.n}입니다.`, skTitle:'이름', focusCmd:true, back,
    onText: (t, v) => { t = duoNameFix(t); if(!t) return; if(S.ps[1 - i].n === t) return stay('같은 이름입니다. 다른 이름을 적어 주세요.'); p.n = t; duoSave(S); back(v || 'key'); },
    opts:[{ n:1, t:'지금 이름 그대로 쓰기', act: back }] };
}
// 팀과 경기 설정 (방장과 한 기기)
function duoRuleScreen(){
  const V = duoV(), home = V.net ? lobbyScreen : duoSetupScreen, back = v => go(home, v), cy = (L, x) => L[(L.indexOf(x) + 1) % L.length];
  return { kind:'du-rule', skTitle:'팀과 경기 설정', q:'팀과 경기 설정입니다. 고를 때마다 다음 값으로 바뀝니다.', back, V, set:duoSetKV, opts:[
    { n:1, key:'a', t:`우리 팀: ${teamName2(V.a)}`, act: v => { TSEL = null; go(() => duoTeamScreen(0), v); } },
    { n:2, key:'b', t:`상대 팀: ${teamName2(V.b)}`, s:'컴퓨터가 맡습니다.', act: v => { TSEL = null; go(() => duoTeamScreen(1), v); } },
    { n:3, key:'mode', t:`경기 방식: ${duoModeText(V)}`, act: () => duoSetKV('mode', (duoModeIdx(duoV()) + 1) % SETUP_MODES.length) },
    { n:4, key:'inn', t:`이닝: ${V.innings}이닝`, act: () => duoSetKV('inn', cy(ROOM_INN, duoV().innings)) },
    { n:5, key:'side', t:`공격 순서: ${V.side ? '나중에 공격 (홈)' : '먼저 공격 (원정)'}`, act: () => duoSetKV('side', 1 - duoV().side) },
    { n:6, key:'diff', t:`상대 수준: ${DUO_LV[V.diff]}`, act: () => duoSetKV('diff', (duoV().diff + 1) % 3) },
    { n:7, key:'picks', hide: V.mode !== 'detail', t:`직접 고를 것: ${pickName()}`, s: V.net ? '이 기기에서 내가 고를 것만 정합니다.' : '', act: v => go(() => picksScreen(w => go(duoRuleScreen, w), w => go(duoRuleScreen, w)), v) },
    { n:9, key:'ok', t:'다 됐어요', act: back } ] };
}
function duoTeamScreen(which){
  const V = duoV(), other = which ? V.a : V.b, cur = which ? V.b : V.a === 'club1' ? 'club' : V.a, back = v => { TSEL = null; go(duoRuleScreen, v); };
  const list = [...(!which && duoClubOk() ? [{ key:'club', name:CLUB.name, club:true }] : []), ...TEAMS.filter(t => t.key !== other)];
  if(!TSEL || !list.some(t => t.key === TSEL)) TSEL = list.some(t => t.key === cur) ? cur : list[0].key;
  return { kind:'team-pick', skTitle: which ? '상대 팀 고르기' : '우리 팀 고르기', q: which ? '컴퓨터가 맡을 상대 팀을 고르세요.' : '우리 팀을 고르세요.', back, set: (k, v) => { TSEL = v; }, opts: list.map((t, i) => ({ n: i + 1, key:t.key, t: t.name + (t.key === cur ? ' (지금 팀)' : ''), s: t.club ? '내 구단 (KBO 선수 카드)' : `${STYLES[t.style].name}. 홈구장 ${parkInfo(t.key).name}`,
    act: v => { TSEL = null; duoPut(which ? { b:t.key } : { a:t.key }, `고른 팀: ${t.name}.`, m => go(duoRuleScreen, v, [m])); } })) };
}
function duoStartOne(via, flip){
  const S = duoSet(); if(flip){ S.sp = S.sp === 'bat' ? 'pit' : S.sp === 'pit' ? 'bat' : 'pa'; if(S.sp === 'pa') S.ps.reverse(); duoSave(S); }
  const teams = [], ctrl = [], rosters = []; teams[S.side] = S.a; teams[1 - S.side] = S.b; ctrl[S.side] = 'human'; ctrl[1 - S.side] = 'cpu';
  if(S.a === 'club'){ const r = clubRoster('club', true); if(!r) return stay('내 구단을 불러오지 못했습니다.'); rosters[S.side] = r.R; rosters[1 - S.side] = null; }
  startGame({ mode:S.mode, unit:S.unit, innings:S.innings, teams, ctrl, who:['', ''], diff:S.diff, easy:SET.easy ?? 1, rev:SET.rev ?? 2, ...(rosters.length ? { rosters } : {}), duo:{ sp:S.sp, n:S.ps.map(p => p.n), m:S.ps.map(p => p.m), one:1 }, seed:(Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 }, via);
}

/* ---------- 온라인 방 ---------- */
async function duoRoom(via){
  go(() => ({ q:'방을 만드는 중입니다…', opts:[] }), via);
  try{
    const S = duoSet(), b = S.b, a = S.a === 'club' ? grownRoster('club', true) : null;
    await netCreate({ duo:{ sp:S.sp, diff:S.diff }, mode:S.mode, unit:S.unit, innings:S.innings, hostSide:S.side, hostTeam: a ? a.key : S.a === 'club' ? TEAMS.find(t => t.key !== b).key : S.a, guestTeam:b, hr: a ? JSON.stringify(a) : null });
    G = null; duoReset();
    go(lobbyScreen, 'click', [`한 팀 방을 만들었습니다. 방 코드는 ${spaced(NET.code)}입니다.`]);
  }catch(e){ go(duoHomeScreen, 'click', [netErr(e)]); }
}
function duoLobby(){
  const host = NET.role === 'host', peer = NET.peer, V = duoV(), n = duoNames(), pal = peer ? peer.name : '';
  const q = host ? (peer ? `${pal} 님과 한 팀입니다. 경기를 시작할까요?` : `방 코드는 ${spaced(NET.code)}입니다. 짝에게 알려 주고, 들어오기를 기다립니다.`) : `${pal || '방장'} 님과 한 팀입니다. 방장이 시작하기를 기다립니다.`;
  return { kind:'du-lobby', skTitle:'한 팀 방', q, V, n, host, peer, set:duoSetKV, note:[`${duoSpText(V.sp, n)}`, `우리 팀 ${teamName2(V.a)}, 상대 ${teamName2(V.b)}. ${duoRuleText(V)}.`], opts:[
    { n:1, key:'go', t:'경기 시작', hide: !host || !peer, act: v => duoStartNet(v) },
    { n:2, key:'invite', t:'초대 링크 보내기', hide: !host || !!peer, s:'카카오톡이나 문자로 링크를 보내면, 짝은 이름만 적고 바로 들어옵니다.', act: v => shareRoom(v) },
    { n:3, key:'code', t:'방 코드 다시 듣기', act: v => note([`방 코드는 ${spaced(NET.code)}입니다.`], v) },
    duoSpOpt(4, V),
    { n:5, key:'rule', t:'팀과 경기 설정', hide: !host, s:duoRuleText(V), act: v => go(duoRuleScreen, v) },
    { n:6, key:'talk', t:'채팅과 음성 대화', s:voiceLabel(), act: v => go(talkScreen, v) },
    { n:7, key:'kick', t:'짝 내보내기', hide: !host || !peer, act: () => openDlg('짝 내보내기', [`${pal} 님을 방에서 내보낼까요?`], [{ label:'내보내기', act: () => netKick() }, { label:'그만두기' }]) },
    { n:9, key:'out', t: host ? '방 닫기' : '방에서 나가기', act: () => leaveRoomAsk() } ] };
}
function duoStartNet(via, flip){
  if(flip){ const sp = { bat:'pit', pit:'bat', pa:'pa' }[NET.cfg.duo.sp], c = { ...NET.cfg, duo:{ ...NET.cfg.duo, sp } }; if(sp !== NET.cfg.duo.sp) netSetCfg(c).catch(e => netNotice(netErr(e))); }
  const c = NET.cfg, s = c.hostSide, teams = [], ctrl = [], rosters = []; teams[s] = c.hostTeam; teams[1 - s] = c.guestTeam; ctrl[s] = 'human'; ctrl[1 - s] = 'cpu';
  const hr = c.hr && typeof rosterOf === 'function' ? rosterOf(c.hr) : null; if(hr && hr.key === c.hostTeam){ rosters[s] = hr; rosters[1 - s] = null; } else if(!TEAMS.some(t => t.key === c.hostTeam)) teams[s] = TEAMS.find(t => t.key !== c.guestTeam).key;
  startGame({ mode:c.mode, unit:c.unit, innings:c.innings, teams, ctrl, who:['', ''], diff:c.duo.diff ?? 1, easy:SET.easy ?? 1, rev:SET.rev ?? 2, ...(rosters.length ? { rosters } : {}), duo:{ sp:c.duo.sp, n:duoNames() }, seed:(Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 }, via);
}
// 방장: 손님이 보낸 것 가운데 한 팀 방에서만 쓰는 것과, 차례가 맞는지 (online.js onAct). 돌려주는 값: 여기서 끝났으면 true
function duoAct(a){
  if(a.k === 'duosp'){ if((!G || G.over) && DUO_SP[a.sp] && a.sp !== NET.cfg.duo.sp) netSetCfg({ ...NET.cfg, duo:{ ...NET.cfg.duo, sp:a.sp } }).then(() => { duoSave({ ...duoSet(), sp:a.sp }); if(UI.make === lobbyScreen) go(lobbyScreen, 'auto', [`${NET.peer ? NET.peer.name : '짝'} 님이 역할을 바꿨습니다.`]); }).catch(e => netNotice(netErr(e))); return true; }
  if(['team', 'rost'].includes(a.k)) return true;   // 팀은 방장이 정함
  if(!G || G.over || !G.duo) return true;
  const turn = duoTurn() === 1, cv = !!a.cv && !turn && duoSlow(DUO_SLOW * .8);   // 대신 고르기는 방장 기기에서도 오래 지난 것이 맞을 때만
  if(a.d !== duoKey() || !(turn || cv)){ netPushState(null); return true; }   // 늦게 닿았거나 차례가 아님: 지금 상태를 다시 보내 손님 화면을 맞춤
  DUO.actor = 1; if(a.au) DUO.hint = null; return false;
}

/* ---------- 경기 끝 ---------- */
const duoStText = (i, D = G.duo) => { const s = D.st[i], a = []; if(D.sp === 'pa' || DUO_SP[D.sp].r[i] === '공격') a.push(`안타 ${s.h}개${s.hr ? `(홈런 ${s.hr}개)` : ''}, 득점 ${s.r}점`); if(D.sp === 'pa' || DUO_SP[D.sp].r[i] === '수비') a.push(`아웃 ${s.o}개, 삼진 ${s.k}개, 내준 점수 ${s.ra}점`); return a.join(', '); };
function duoEndScreen(){
  const net = NET.on, D = G.duo, a = runsOf(G.teams[D.ti]), b = runsOf(G.teams[1 - D.ti]), host = net && NET.role === 'host', can = !net || host, res = a > b ? '이겼습니다!' : a < b ? '졌습니다.' : '비겼습니다.';
  return { kind:'du-end', board:true, res, q:`${a} 대 ${b}로 ${res} ${can ? '한 판 더 할까요?' : '방장이 한 판 더를 고르면 새 경기가 시작됩니다.'}`, note: VIEW.gfx ? undefined : [...[0, 1].map(i => `${duoName(i)} 님: ${duoStText(i)}.`), ...(net ? [`귀띔이 통한 호흡 ${D.sync}번.`] : []), duoLogText(duoLog())], opts:[
    { n:1, key:'again', t:'한 판 더', hide: !can || (net && !NET.peer), act: v => net ? duoStartNet(v) : duoStartOne(v) },
    { n:2, key:'flip', t:'역할 바꿔서 한 판 더', hide: !can || (net && !NET.peer) || D.sp === 'pa', act: v => net ? duoStartNet(v, true) : duoStartOne(v, true) },
    { n:3, key:'score', t:'점수판', act: v => note(scoreboard(G), v, 'score') },
    { n:4, key:'log', t:'경기 기록 전체', act: v => go(() => logScreen(), v) },
    { n:5, key:'hl', t:'명장면 다시 보기', hide: typeof hlHas !== 'function' || !hlHas(), s:'홈런 같은 큰 장면을 다시 봅니다.', act: v => hlStart(v) },
    { n:6, key:'talk', t:'채팅과 음성 대화', hide: !net, act: v => go(talkScreen, v) },
    { n:7, key:'set', t: net ? '대기실로' : '설정 바꾸기', act: v => { G = null; if(!net && typeof ptRestore === 'function') ptRestore(); go(net ? lobbyScreen : duoSetupScreen, v); } },
    net ? { n:9, key:'out', t:'방에서 나가기', act: () => leaveRoomAsk() } : { n:9, key:'home', t:'처음 화면으로', act: v => { G = null; go(homeScreen, v); } } ] };
}
// 함께 한 기록 (이 기기). 같은 경기는 한 번만
function duoLog(){ const r = ls.get('bb_duo', null); return r && typeof r.g === 'number' ? r : { g:0, w:0, l:0, d:0, sync:0, seen:[] }; }
const duoLogText = r => `함께 한 경기 ${r.g}번, ${r.w}승 ${r.l}패${r.d ? ` ${r.d}무` : ''}${r.sync ? `, 호흡 ${r.sync}번` : ''}.`;
function duoOver(){
  const D = G.duo, r = duoLog(), id = (NET.on ? NET.code + '/' : '') + G.at; if((r.seen || []).includes(id)) return '';
  const a = runsOf(G.teams[D.ti]), b = runsOf(G.teams[1 - D.ti]), res = a > b ? 'W' : a < b ? 'L' : 'D';
  r.g++; r[res.toLowerCase()]++; r.sync += D.sync; r.seen = [id, ...(r.seen || [])].slice(0, 30); ls.set('bb_duo', r);
  return typeof coinSolo === 'function' ? coinSolo(res, false, '한 팀으로 둘이') : '';
}
// 지금 상황(0번)에 붙는 줄
function duoStatus(){
  if(!duoOn() || G.over) return [];
  const H = duoHintNow(), D = G.duo;
  return [`한 팀: ${duoSpText(D.sp, D.n)} 지금은 ${NET.on ? (duoTurn() === duoMe() ? '내' : duoPal() + ' 님') : duoName(duoTurn()) + ' 님'} 차례입니다.`, ...(H ? [`${H.by} 님의 귀띔: ${H.t}.`] : []), ...(D.one ? [] : [`호흡 ${D.sync}번.`])];
}

/* ---------- 화면 보며 하기 ---------- */
const duO = (S, k) => (S.opts || []).find(x => x.key === k && !x.hide);
const duPic = (p, cls) => sheetPic(p[0], p[1], cls);
const DU_PIC = { off:['icons-play', 0], def:['icons-ui', 15], pa:['icons-play', 10], team:['icons-op', 12] };
const duRolePic = (i, sp) => sp === 'pa' ? DU_PIC.pa : DUO_SP[sp].r[i] === '공격' ? DU_PIC.off : DU_PIC.def;
const duBtn = (o, pic, lab, cls = '') => o ? `<button type="button" class="hb-b ${cls}" data-sk="opt" data-n="${o.n}" aria-label="${esc(o.t)}">${duPic(pic, 'gico')}<b>${esc(lab || o.t)}</b></button>` : '';
const duGo = (o, sub, dim) => o ? `<button type="button" class="crplay su-go" data-sk="opt" data-n="${o.n}"><span class="pp">▶</span><span><b>${esc(o.t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>` : dim ? `<div class="du-waitp"><i></i>${esc(dim)}</div>` : '';
// 경기 중 위쪽 띠: 두 사람과 지금 차례, 호흡, 받은 귀띔
function duoBarHTML(){
  if(!duoOn() || G.over || (UI.S && UI.S.kind === 'du-pass')) return '';
  const D = G.duo, t = duoTurn();
  const p = i => `<span class="du-p${i === t ? ' on' : ''}">${duPic(duRolePic(i, D.sp), 'du-i')}<b>${esc(NET.on && i === duoMe() ? '나' : duoName(i))}</b></span>`;
  return `<div class="du-bar" id="duBar">${p(0)}${D.one ? '' : `<span class="du-s">호흡 <b>${D.sync}</b></span>`}${p(1)}</div>`;
}
// 받은 귀띔: 조작판 질문 자리에 넣음 (새 줄을 만들지 않아 단추 자리가 밀리지 않음). skin.js가 조작판을 그린 뒤와 귀띔이 닿았을 때 부름
function duoBarRefresh(){
  const H = duoHintNow(), q = $('#skBody .dk-head .dk-q'); if(!H || !q || !duoMine() || NET.sent) return;
  q.innerHTML = `<span class="du-h">${duPic(DU_PIC.team, 'du-i')}<b>${esc(H.t)}</b></span>`;
}
// 기다리는 동안의 조작판: 귀띔 단추
function duoWaitDeck(S){
  const head = `<div class="dk-head du-wh"><span class="chip ${batIdx(G) === G.duo.ti ? 'off' : 'def'}">${esc(S.role)}</span><div class="dk-q"><b>${esc(S.gq)}</b></div></div>${(S.note || []).map(l => `<p class="du-wn">${esc(l)}</p>`).join('')}`;
  const big = ['alone', 'all', 'cover'].map(k => duO(S, k)).filter(Boolean), hs = (S.hints || []).map(x => [x, duO(S, 'h-' + x[0])]).filter(x => x[1]);
  return `${head}${big.map(o => `<button type="button" class="du-big" data-sk="opt" data-n="${o.n}">${duPic(['icons-play', 7], 'du-bi')}<span><b>${esc(o.t)}</b><small>${esc(o.s)}</small></span></button>`).join('')}
    ${hs.length ? `<div class="du-hs n${hs.length}">${hs.map(([x, o]) => `<button type="button" class="du-hb${S.sent === x[0] ? ' on' : ''}" data-sk="opt" data-n="${o.n}" aria-pressed="${S.sent === x[0]}">${duPic(x[2], 'du-hi')}<b>${esc(x[1])}</b></button>`).join('')}</div>` : `<div class="du-idle">${duPic(DU_PIC.team, 'du-idi')}</div>`}
    <div class="minors">${['talk', 'stop', 'more', 'status'].map(k => duO(S, k)).filter(Boolean).map(o => `<button type="button" class="mn" data-sk="opt" data-n="${o.n}">${optIcon(o)}<span>${esc({ talk:'채팅·음성', status:'지금 상황' }[o.key] || o.t)}</span></button>`).join('')}</div>`;
}
function duoPassDeck(S){
  const t = S.to, D = G.duo, o = duO(S, 'go'), m = PT_MODE[D.m[t]];
  return `<div class="du-pass">${duPic(DU_PIC.team, 'du-pi')}<span><small>${esc(S.give ? '기기를 넘겨 주세요' : S.role)}</small><b>${esc(duoName(t))} 님 차례</b><em>${esc(m.t)}</em></span></div>
    ${duGo(o)}<div class="minors">${['more', 'status'].map(k => duO(S, k)).filter(Boolean).map(x => `<button type="button" class="mn" data-sk="opt" data-n="${x.n}">${optIcon(x)}<span>${esc(x.key === 'status' ? '지금 상황' : x.t)}</span></button>`).join('')}</div>`;
}
function duoEndDeck(S){
  const D = G.duo, cell = (v, l) => `<span><b>${v}</b><small>${l}</small></span>`;
  const card = i => { const s = D.st[i], r = D.sp === 'pa' ? '' : DUO_SP[D.sp].r[i]; return `<div class="du-c">${duPic(duRolePic(i, D.sp), 'du-ci')}<span class="du-cn"><b>${esc(duoName(i))}</b><small>${esc(r || '번갈아')}</small></span><span class="du-cs">${r !== '수비' ? cell(s.h, '안타') + cell(s.r, '득점') : ''}${r !== '공격' ? cell(s.o, '아웃') + cell(s.k, '삼진') : ''}</span></div>`; };
  const b = [['again', ['icons-op', 14], '한 판 더', 'pri'], ['flip', ['icons-op', 12], '역할 바꿔'], ['score', ['icons-op', 11], '점수판'], ['log', ['icons-ui', 3], '경기 기록'], ['hl', ['awards', 7], '명장면'], ['send', ['icons-life', 12], '결과 보내기'], ['talk', ['icons-life', 12], '채팅·음성'], ['set', NET.on ? ['icons-ui', 0] : ['icons-ui', 6], NET.on ? '대기실' : '설정'], ['out', ['icons-op', 8], '나가기'], ['home', ['icons-ui', 0], '처음 화면']].map(([k, p, l, c]) => duBtn(duO(S, k), p, l, c)).filter(Boolean);
  const nc = b.length > 8 || b.length === 5 || b.length === 6 ? 3 : 4;
  return `<div class="du-cards">${card(0)}${card(1)}</div>${D.one ? '' : `<p class="du-sync">${duPic(['icons-life', 1], 'du-si')}귀띔이 통한 호흡 <b>${D.sync}번</b></p>`}<div class="hb c${nc} end du-eb${b.length % nc === nc - 1 ? ' w1' : ''}">${b.join('')}</div>`;
}
// 역할 나누기: 세 칸 가운데 고름. 이름이 들어가서 누가 무엇을 하는지 바로 보임
function duRoles(V, n, me){
  const nm = i => me === i ? '나' : n[i], row = (i, r) => `<i>${duPic(r === '공격' ? DU_PIC.off : DU_PIC.def, 'du-ri')}<span>${esc(nm(i))}</span></i>`;
  const c = (sp, inner, lab) => `<button type="button" class="du-r${V.sp === sp ? ' on' : ''}" data-sk="set" data-k="sp" data-v="${sp}" aria-pressed="${V.sp === sp}" aria-label="${esc(duoSpText(sp, n))}">${inner}<b>${lab}</b></button>`;
  return `<div class="du-rs" role="group" aria-label="역할 나누기">${c('bat', row(0, '공격') + row(1, '수비'), '나눠서')}${c('pit', row(1, '공격') + row(0, '수비'), '반대로')}${c('pa', `<i class="w">${duPic(DU_PIC.pa, 'du-ri')}</i>`, '한 타석씩')}</div>`;
}
function duVs(V, o, go2){
  const t = (k, key, lab) => { const T = k === 'club' ? clubInfo() : teamInfo(k), b = o(key); return `<${go2 && b ? `button type="button" data-sk="opt" data-n="${b.n}"` : 'div'} class="su-t" style="--tc:${T.color}">${emb(T, 'big')}<b>${esc(T.short)}</b><small>${esc(lab)}</small></${go2 && b ? 'button' : 'div'}>`; };
  return `<div class="su-vs">${t(V.a, 'a', go2 ? '우리 팀 · 바꾸기' : '우리 팀')}<span class="vs-x">VS</span>${t(V.b, 'b', go2 ? '상대 · 바꾸기' : '상대 (컴퓨터)')}</div>`;
}
const duRuleBar = (V, o) => `<${o ? `button type="button" data-sk="opt" data-n="${o.n}"` : 'div'} class="du-rule">${emb(V.a === 'club' ? clubInfo() : teamInfo(V.a), 'sm')}<i>대</i>${emb(teamInfo(V.b), 'sm')}<span><b>${esc(duoModeText(V))}</b><small>${V.innings}이닝 · 상대 ${DUO_LV[V.diff]} · ${V.side ? '나중에' : '먼저'} 공격</small></span>${o ? `<em>${skIco('gear')}</em>` : ''}</${o ? 'button' : 'div'}>`;
function duHomeSkin(S){
  const o = k => duO(S, k), big = (k, pic, h, s, cls) => `<button type="button" class="du-hc ${cls}" data-sk="opt" data-n="${o(k).n}" aria-label="${esc(o(k).t)}">${duPic(pic, 'du-hp')}<span><b>${esc(h)}</b><small>${esc(s)}</small></span></button>`;
  return `<div class="du du-home"><section class="du-g"><h2>${duPic(DU_PIC.team, 'du-h2i')}한 팀으로<small>둘이 힘을 모아 컴퓨터와</small></h2><div class="du-g2">${big('one', ['icons-life', 14], '한 기기로', '기기를 주고받으며', 'a')}${big('net', ['icons-life', 12], '각자 휴대폰으로', '방을 만들어 짝 부르기', 'b')}</div>
      <div class="du-g3">${duBtn(o('code'), ['icons-ext', 1], '받은 방 코드')}${duBtn(o('again'), ['icons-play', 10], '방 다시 들어가기')}</div></section>
    <section class="du-g"><h2>${duPic(['icons-menu', 1], 'du-h2i')}서로 겨루기<small>둘이 대결</small></h2>${big('vs', ['icons-play', 8], '한 기기로 대결', '공을 몰래 고르고 기기를 넘겨요', 'c')}</section>
    ${S.log.g ? `<p class="du-log">${duPic(['icons-saga', 3], 'du-si')}${esc(duoLogText(S.log))}</p>` : ''}</div>`;
}
function duSetupSkin(S){
  const o = k => duO(S, k), n = S.ps.map(p => p.n), per = i => { const p = S.ps[i], m = PT_MODE[p.m]; return `<button type="button" class="du-pc${n[i].length > 5 ? ' lg' : ''}" data-sk="opt" data-n="${o('p' + i).n}" aria-label="${esc(`${o('p' + i).t}, ${m.t}, 바꾸기`)}">${duPic(m.ico, 'du-pci')}<b>${esc(p.n)}</b><small>${esc(m.t)}</small></button>`; };
  return `<div class="du du-su"><div class="du-l"><div class="du-ps">${per(0)}${duPic(DU_PIC.team, 'du-mid')}${per(1)}</div><h3 class="du-t">역할 나누기</h3>${duRoles(S.V, n, -1)}</div>
    <div class="du-l"><h3 class="du-t">경기</h3>${duRuleBar(S.V, o('rule'))}${duGo(o('go'), duoSpText(S.V.sp, n))}</div></div>`;
}
function duPersonSkin(S){
  const o = k => duO(S, k), p = S.p;
  return `<div class="du"><button type="button" class="du-nm" data-sk="opt" data-n="${o('name').n}"><small>이름</small><b>${esc(p.n)}</b><em>바꾸기</em></button><h3 class="du-t">화면 방식</h3>
    <div class="du-ms">${Object.entries(PT_MODE).map(([k, m]) => `<button type="button" class="du-m${p.m === k ? ' on' : ''}" data-sk="set" data-k="m" data-v="${k}" aria-pressed="${p.m === k}">${duPic(m.ico, 'du-mi')}<span><b>${esc(m.t)}</b><small>${esc(m.s)}</small></span></button>`).join('')}</div>${duGo(o('ok'))}</div>`;
}
function duRuleSkin(S){
  const V = S.V, o = k => duO(S, k), pk = o('picks');
  return `<div class="su-l">${duVs(V, o, true)}${duGo(o('ok'))}</div><div class="su-r"><div class="su panel">
    ${suSeg('경기 방식', 'mode', SETUP_MODES.map((m, i) => [i, ...m[2].split(' · ')]), duoModeIdx(V))}${suSeg('이닝', 'inn', ROOM_INN.map(x => [x, x + '회']), V.innings)}
    ${suSeg('공격 순서', 'side', [[0, '먼저 (원정)'], [1, '나중 (홈)']], V.side)}${suSeg('상대 수준', 'diff', DUO_LV.map((t, i) => [i, t]), V.diff)}
    ${pk ? `<button type="button" class="su-pk" data-sk="opt" data-n="${pk.n}"><span>직접 고를 것</span><b>${esc(pickName())}</b>${skIco('next1')}</button>` : ''}</div></div>`;
}
function duLobbySkin(S){
  const o = k => duO(S, k), V = S.V, me = S.host ? 0 : 1, msg = (S.say || []).map(l => l.s || l).join(' ');
  const per = i => { const empty = i === 1 && S.host && !S.peer; return `<div class="du-pc st${empty ? ' empty' : ''}${S.n[i].length > 5 ? ' lg' : ''}">${empty ? '<span class="du-q" aria-hidden="true">?</span>' : duPic(duRolePic(i, V.sp), 'du-pci')}<b>${esc(empty ? '짝 기다리는 중' : S.n[i])}</b><small>${empty ? '코드를 알려 주세요' : i === me ? '나' : NET.peerOn ? '연결됨' : '연결 끊김'}</small></div>`; };
  return `<div class="du du-su"><div class="du-l"><div class="du-code"><small>방 코드</small><b>${esc(NET.code)}</b>${o('invite') ? `<button type="button" data-sk="opt" data-n="${o('invite').n}">${duPic(['icons-life', 7], 'du-vi')}초대 보내기</button>` : ''}</div>
      <div class="du-ps">${per(0)}${duPic(DU_PIC.team, 'du-mid')}${per(1)}</div>${msg ? `<p class="du-msg" role="status">${esc(msg)}</p>` : ''}</div>
    <div class="du-l"><h3 class="du-t">역할 나누기</h3>${duRoles(V, S.n, me)}${duRuleBar(V, o('rule'))}${duGo(o('go'), duoSpText(V.sp, S.n), S.host ? '짝이 들어오면 시작할 수 있습니다' : '방장이 시작하기를 기다립니다')}
    <div class="hb c${o('kick') ? 3 : 2} du-fb">${duBtn(o('talk'), ['icons-life', 12], '채팅·음성')}${duBtn(o('kick'), ['icons-op', 8], '내보내기')}${duBtn(o('out'), ['icons-ui', 0], S.host ? '방 닫기' : '나가기')}</div></div></div>`;
}
function duGoneSkin(S){ const o = k => duO(S, k); return `<div class="du"><div class="du-pass">${duPic(DU_PIC.team, 'du-pi')}<span><small>${esc(S.pal)} 님이 방을 나갔습니다</small><b>혼자 이어서 할 수 있어요</b><em>${esc(S.sit)}</em></span></div>${duGo(o('go'), '지금 점수와 상황 그대로')}<div class="du-g3">${duBtn(o('home'), ['icons-ui', 0], '처음 화면')}</div></div>`; }
if(typeof CAREER_SK !== 'undefined') Object.assign(CAREER_SK, { 'du-home':duHomeSkin, 'du-setup':duSetupSkin, 'du-person':duPersonSkin, 'du-rule':duRuleSkin, 'du-lobby':duLobbySkin, 'du-gone':duGoneSkin });

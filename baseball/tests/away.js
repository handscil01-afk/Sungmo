// 시험: (1) 온라인 방장이 끊긴 손님 차례를 컴퓨터가 대신 고르기(netAwayTick), (2) 안내 음성 동안 중계 줄이기(castDuck).
// 사용법: node baseball/tests/away.js  (가짜 서버·가짜 화면으로 방장 쪽 논리만 확인)
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
['data.js', 'engine.js', 'playsim.js', 'ai.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const err = [], ck = (ok, m) => { if(!ok) err.push(m); };
// ---- 1) 대신 고르기 ----
const src = fs.readFileSync(path.join(dir, 'online.js'), 'utf8');
const i0 = src.indexOf('function netAwayTick'), i1 = src.indexOf('setInterval(() => { try{ netAwayTick');
if(i0 < 0 || i1 < 0) throw new Error('netAwayTick을 찾지 못함');
vm.runInThisContext(`var G = null, GS = { pend:{ def:null, off:null } }, SET = { awaySec:60 }, NET = { on:true, role:'host', side:0, peer:{ name:'손님' }, peerOn:false };
var duoOn = () => false, CALLS = [], PUSH = 0; function tryResolve(via){ CALLS.push('resolve'); const off = batIdx(G), def = 1 - off; if(!GS.pend.def || !GS.pend.off) return false; GS.pend = { def:null, off:null }; return true; }
function gameNext(via, res){ CALLS.push('next'); } function netPushState(){ PUSH++; }
${src.slice(i0, i1)}`);
for(const mode of ['simple', 'detail', 'manager']){
  vm.runInThisContext(`G = newGame({ mode:'${mode}', innings:9, teams:['star', 'whale'], ctrl:['human', 'human'], seed:11 }); if(G.pre) beginGame(G); GS.pend = { def:null, off:null }; CALLS.length = 0; PUSH = 0; NET.offAt = 0; NET.awayAI = false; NET.peerOn = false; SET.awaySec = 60;`);
  const t0 = 1e6;
  ck(netAwayTick(t0) === false, mode + ': 처음 호출은 시각만 적어야 함');
  ck(netAwayTick(t0 + 59000) === false, mode + ': 60초 전에 대신 골랐음');
  const guestRole = vm.runInThisContext(`(1 - NET.side) === (1 - batIdx(G)) ? 'def' : 'off'`);
  // 방장이 아직 안 골랐으면 손님 차례만 대신 골라 두고(방장 선택을 기다림) 상태를 보냄
  ck(netAwayTick(t0 + 60000) === true, mode + ': 60초 뒤에 대신 고르지 않음');
  ck(!!vm.runInThisContext(`GS.pend['${guestRole}']`), mode + ': 손님 쪽 선택이 채워지지 않음');
  ck(!vm.runInThisContext(`GS.pend['${guestRole === 'def' ? 'off' : 'def'}']`), mode + ': 방장 쪽 선택까지 채움');
  ck(vm.runInThisContext(`G.log.some(l => l.s.includes('컴퓨터가 대신 골랐습니다'))`), mode + ': 글 기록에 알림이 없음');
  ck(vm.runInThisContext(`PUSH`) === 1, mode + ': 상태를 보내지 않음');
  // 방장도 골랐다면 바로 계산으로 이어짐
  vm.runInThisContext(`GS.pend = { def:null, off:null }; GS.pend['${guestRole === 'def' ? 'off' : 'def'}'] = { k:'x' }; CALLS.length = 0;`);
  netAwayTick(t0 + 70000);
  ck(vm.runInThisContext(`CALLS`).includes('resolve'), mode + ': 방장도 골랐는데 계산으로 이어지지 않음');
  // 이미 손님이 골랐다면 덮어쓰지 않음
  vm.runInThisContext(`GS.pend = { def:null, off:null }; GS.pend['${guestRole}'] = { k:'mine' };`);
  ck(netAwayTick(t0 + 80000) === false && vm.runInThisContext(`GS.pend['${guestRole}'].k`) === 'mine', mode + ': 손님이 고른 것을 덮어씀');
  // 돌아오면 멈추고 시각을 지움
  vm.runInThisContext(`GS.pend = { def:null, off:null }; NET.peerOn = true;`);
  ck(netAwayTick(t0 + 90000) === false && vm.runInThisContext(`NET.offAt`) === 0, mode + ': 돌아왔는데 멈추지 않음');
  vm.runInThisContext(`NET.peerOn = false;`);
  ck(netAwayTick(t0 + 100000) === false, mode + ': 다시 끊긴 직후 바로 대신 고름');
  // 끔(0) 이면 하지 않음
  vm.runInThisContext(`SET.awaySec = 0;`);
  ck(netAwayTick(t0 + 900000) === false, mode + ': 설정을 껐는데 대신 고름');
  // 손님 기기에서는 하지 않음
  vm.runInThisContext(`SET.awaySec = 60; NET.role = 'guest'; NET.offAt = 1;`);
  ck(netAwayTick(t0 + 900000) === false, mode + ': 손님 기기가 대신 고름');
  vm.runInThisContext(`NET.role = 'host';`);
}
// ---- 2) 중계 줄이기 ----
const sets = [];
vm.runInThisContext(`var CAST = { until:100, master:null }, SET = { duck:true }, SFX = {};
var __ctx = { currentTime:10, createGain(){ return { gain:{ value:1, cancelScheduledValues(){}, setTargetAtTime(v, t){ __ev.push([v, t]); } }, connect(){} }; }, destination:{} }; var __ev = [];
function audio(){ return __ctx; } SFX.ctx = __ctx;`);
const cs = fs.readFileSync(path.join(dir, 'caster.js'), 'utf8');
const d0 = cs.indexOf('function castMaster'), d1 = cs.indexOf('// 조각들을 at초 뒤부터');
vm.runInThisContext(cs.slice(d0, d1));
vm.runInThisContext(`castDuck(3);`);
let ev = vm.runInThisContext(`__ev.slice()`);
ck(ev.length === 2 && ev[0][0] === 0.35 && ev[1][0] === 1 && ev[1][1] === 13, '덕킹: 줄였다가 sec초 뒤 되돌리는 예약이 아님 ' + JSON.stringify(ev));
vm.runInThisContext(`__ev.length = 0; SET.duck = false; castDuck(3);`);
ck(vm.runInThisContext(`__ev.length`) === 0, '덕킹: 설정을 껐는데 줄임');
vm.runInThisContext(`__ev.length = 0; SET.duck = true; CAST.until = 5; castDuck(3);`);
ck(vm.runInThisContext(`__ev.length`) === 0, '덕킹: 중계가 없을 때 줄임');
vm.runInThisContext(`__ev.length = 0; castUnduck();`);
ev = vm.runInThisContext(`__ev.slice()`);
ck(ev.length === 1 && ev[0][0] === 1, '덕킹: castUnduck이 되돌리지 않음');
if(err.length){ console.log('실패 ' + err.length + '건\n' + err.join('\n')); process.exit(1); }
console.log('away 시험 통과: 대신 고르기(3개 모드), 중계 줄이기');

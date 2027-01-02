// 한 팀으로 둘이 하기 시험 (진짜 브라우저 두 개 + Firebase 에뮬레이터). 에뮬레이터 켜는 법은 tests/online.js 머리말
// 사용법: node baseball/tests/duo.js net <simple-pitch|simple-pa|detail|manager> <bat|pit|pa> [이닝] [스크린샷 폴더]   온라인 한 경기를 끝까지
//         node baseball/tests/duo.js one <방식> <역할> [이닝] [폴더]                                                 한 기기로 한 경기를 끝까지
//         node baseball/tests/duo.js club                                                                         우리 팀을 내 구단으로 (한 기기와 온라인)
//         node baseball/tests/duo.js auto                                                                         맡기기 (이번 이닝, 끝까지)
//         node baseball/tests/duo.js drop                                                                         끊김·돌아옴·대신 고르기·나가기·방 닫힘·판 번호
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const [what = 'net', md = 'simple-pitch', sp = 'bat', inn = '1', shots = null] = process.argv.slice(2);
const PORT = 8770 + Math.floor(Math.random() * 200), URL0 = `http://localhost:${PORT}/baseball/?emu=1`;
const errors = []; let bad = 0;
const ok = (c, t) => { console.log((c ? '통과 ' : '실패 ') + t); if(!c) bad++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let browser;
async function mk(name, url, mode, size = { width:390, height:844 }){
  const ctx = await browser.newContext({ viewport:size });
  await ctx.addInitScript(() => { window.SAGA_OFF = true; });
  const p = await ctx.newPage(); p.ctx = ctx; p.nm = name; await p.emulateMedia({ reducedMotion:'reduce' });
  p.on('pageerror', e => errors.push(`${name}: ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
  p.on('console', m => { if(m.type() === 'error' && !/favicon|ERR_INTERNET|WebSocket|Failed to load/.test(m.text())) errors.push(`${name} console: ${m.text()}`); });
  await p.goto(url); await p.waitForFunction(() => typeof UI !== 'undefined' && UI.S);
  if((await p.evaluate(() => UI.S.q)).includes('어떤 방식으로')) await p.keyboard.press(mode === 'gfx' ? '1' : '2');
  await p.evaluate(n => { SET.name = n; saveSet(); SET.speed = 'fast'; }, name);
  return p;
}
const q = p => p.evaluate(() => UI.S.q);
const until = async (p, f, arg, ms = 15000, lab = '') => { try{ await p.waitForFunction(f, arg, { timeout:ms }); return true; }catch(e){ console.log('  기다리다 끝남:', lab || String(f).slice(0, 90), '|', p.nm, '|', await q(p)); return false; } };
const shot = async (p, n) => { if(shots) await p.screenshot({ path: path.join(shots, n + '.png') }); };
// 이 기기가 지금 고를 수 있으면 하나를 고름. 실제 누르는 길(숫자 키와 같은 선택지)로 함
const act = p => p.evaluate(() => {
  if(!G || G.over || UI.busy) return '';
  const S = UI.S, mk = UI.make; if(!S || (NET.on && (!duoMine() || NET.sent))) return '';
  const L = (S.opts || []).filter(o => !o.hide && !o.off), by = k => L.find(o => o.key === k);
  if(S.kind === 'du-pass'){ by('go').act('click'); return 'pass'; }
  if(G.pre){ L.find(o => o.n === 1).act('click'); return 'pre'; }
  if(G.pendingThrow || G.review){ L[Math.floor(Math.random() * Math.min(2, L.length))].act('click'); return G.review ? 'review' : 'throw'; }
  const off = batIdx(G) === G.duo.ti, c = off ? aiOffChoice(G) : aiDefChoice(G);
  submit(off ? 'off' : 'def', c, 'click'); return off ? 'off' : 'def';
});
const same = async (a, b) => { const f = () => JSON.stringify([G.half, G.pa, G.outs, G.balls, G.strikes, G.bases.map(x => x == null ? 0 : 1), G.teams.map(t => t.runs ?? runsOf(t)), G.duo.sync, G.over]); return [await a.evaluate(f), await b.evaluate(f)]; };
async function room(hostMode = 'gfx', guestMode = 'sr'){
  const host = await mk('센터장', URL0, hostMode);
  await host.evaluate(() => duoRoom('click')); await until(host, () => NET.on && NET.code && UI.S.kind === 'du-lobby', null, 15000, '대기실');
  const code = await host.evaluate(() => NET.code);
  const [m, u] = md.split('-');
  await host.evaluate(async ([m, u, sp, inn]) => { await netSetCfg({ ...NET.cfg, mode:m, unit:u || 'pitch', innings:+inn, duo:{ ...NET.cfg.duo, sp } }); rerender(); }, [m, u, sp, inn]);
  const guest = await mk('영희', `${URL0}&room=${code}`, guestMode);
  await until(guest, () => NET.on || UI.S.onText, null, 9000, '이름 칸'); await guest.evaluate(() => { if(!NET.on && UI.S.onText) UI.S.onText('영희', 'key'); });
  await until(guest, () => NET.on && UI.S.kind === 'du-lobby', null, 9000, '들어가기');
  await until(host, () => NET.peer, null, 9000, '짝 들어옴');
  return { host, guest, code };
}
async function play(host, guest, { max = 900, stop = null } = {}){
  const cnt = {}; let idle = 0;
  for(let i = 0; i < max; i++){
    if(await host.evaluate(() => !!(G && G.over)) && await guest.evaluate(() => !!(G && G.over))) break;
    if(stop && await stop()) break;
    let did = ''; for(const p of [host, guest]){ const d = await act(p); if(d){ did = d; cnt[p.nm + ':' + d] = (cnt[p.nm + ':' + d] || 0) + 1; } }
    if(!did){ await sleep(40); if(++idle > 250){ console.log('  멈춤', await q(host), '|', await q(guest)); bad++; break; } } else idle = 0;
  }
  return cnt;
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', root], { stdio:'ignore' }); await sleep(700);
  browser = await chromium.launch();
  try{
    if(what === 'net') await net(); else if(what === 'one') await one(); else if(what === 'club') await club(); else if(what === 'auto') await autoT(); else await drop();
  }catch(e){ console.log('오류', e); bad++; }
  ok(!errors.length, `오류 없음 ${errors.slice(0, 6).join(' / ')}`);
  await browser.close(); srv.kill(); console.log(bad ? `문제 ${bad}개` : '모두 통과'); process.exit(bad ? 1 : 0);
})();
async function net(){
  const { host, guest, code } = await room(); await shot(host, 'net-lobby-host'); await shot(guest, 'net-lobby-guest');
  ok(await guest.evaluate(() => NET.side) === await host.evaluate(() => NET.side), '두 사람이 같은 팀');
  const third = await mk('셋째', `${URL0}&room=${code}`, 'sr'); await sleep(1200); await third.evaluate(c => startJoin(c), code).catch(() => {}); await sleep(1500);
  ok(await third.evaluate(() => !NET.on), '세 번째 사람은 못 들어옴: ' + await q(third)); await third.ctx.close();
  await host.evaluate(() => UI.S.opts.find(o => o.key === 'go').act('click')); await until(guest, () => G && G.duo, null, 9000, '시작');
  let hinted = 0, k0 = '', miss = 0;
  const cnt = await play(host, guest, { stop: async () => {
    // 기다리는 쪽이 가끔 귀띔
    for(const p of [host, guest]){ const s = await p.evaluate(() => { if(!G || G.over || UI.S.kind !== 'du-wait' || !(UI.S.hints || []).length || Math.random() > .25 || DUO.hint) return 0; duoHintSend(UI.S.hints[0][0], 'click'); return 1; }); if(s){ hinted++; await sleep(120); } }
    const [a, b] = await same(host, guest); if(a !== b){ await sleep(150); const [c, d] = await same(host, guest); if(c !== d){ await sleep(500); const [e, f] = await same(host, guest); if(e !== f && ++miss < 4) console.log('  다름', e, f); } }
    return false; } });
  console.log('  고른 횟수', JSON.stringify(cnt), '귀띔', hinted);
  ok(await host.evaluate(() => G.over) && await guest.evaluate(() => G.over), '끝까지 마침'); await sleep(500);
  const [a, b] = await same(host, guest); ok(a === b && !miss, `두 기기의 점수와 상황이 같음 ${a}`);
  const has = (n, k) => Object.keys(cnt).some(x => x === `${n}:${k}`);
  if(sp === 'bat') ok(has('센터장', 'off') && !has('센터장', 'def') && has('영희', 'def') && !has('영희', 'off'), '방장은 공격만, 짝은 수비만');
  if(sp === 'pit') ok(has('센터장', 'def') && !has('센터장', 'off') && has('영희', 'off') && !has('영희', 'def'), '방장은 수비만, 짝은 공격만');
  if(sp === 'pa') ok(has('센터장', 'def') && has('센터장', 'off') && has('영희', 'off') && has('영희', 'def'), '둘 다 공격과 수비');
  const t = await host.evaluate(() => { const D = G.duo, U = G.teams[D.ti], O = G.teams[1 - D.ti], s = k => D.st[0][k] + D.st[1][k]; return { h:[s('h'), U.H], r:[s('r'), runsOf(U)], ra:[s('ra'), runsOf(O)], k:[s('k'), U.pit.reduce((a, p) => a + p.st.k, 0)], sync:D.sync, st:D.st }; });
  ok(['h', 'r', 'ra', 'k'].every(k => t[k][0] === t[k][1]), `사람마다 기록을 더하면 팀 기록 ${JSON.stringify(t)}`);
  ok(await host.evaluate(() => duoLog().g) === 1 && await guest.evaluate(() => duoLog().g) === 1, '함께 한 기록 한 번씩');
  console.log('  방장 끝:', await q(host)); console.log('  짝 끝:', await q(guest), await guest.evaluate(() => UI.S.note));
  ok(!(await guest.evaluate(() => UI.S.opts.some(o => o.key === 'again' && !o.hide))), '짝에게는 한 판 더가 없음');
  await shot(host, 'net-end-host'); await shot(guest, 'net-end-guest');
  if(sp !== 'pa'){ await host.evaluate(() => UI.S.opts.find(o => o.key === 'flip').act('click')); await until(guest, x => G && !G.over && G.duo.sp === x, sp === 'bat' ? 'pit' : 'bat', 9000, '역할 바꿔 한 판'); ok(await guest.evaluate(() => G.duo.sp) !== sp, '역할 바꿔 한 판 더'); }
}
async function one(){
  const p = await mk('센터장', URL0, 'gfx'), [m, u] = md.split('-');
  await p.evaluate(([m, u, sp, inn]) => { duoSave({ ...duoSet(), mode:m, unit:u || 'pitch', sp, innings:+inn, ps:[{ n:'센터장', m:'gfx' }, { n:'영희', m:'sr' }] }); go(duoSetupScreen, 'click'); }, [m, u, sp, inn]);
  await shot(p, 'one-setup'); await p.evaluate(() => UI.S.opts.find(o => o.key === 'go').act('click'));
  const cnt = {}; let wrong = 0, idle = 0;
  for(let i = 0; i < 2500 && !(await p.evaluate(() => G && G.over)); i++){
    const w = await p.evaluate(() => UI.S.kind === 'du-pass' ? null : [GS.duoH, duoTurn(), VIEW.gfx, G.duo.m[duoTurn()]]); if(w && !(w[0] === w[1] && w[2] === (w[3] === 'gfx')) && !await p.evaluate(() => UI.busy || G.over)){ wrong++; if(wrong < 4) console.log('  어긋남', w, await q(p)); }
    if(i === 40) await p.evaluate(() => { go(homeScreen, 'click'); });
    if(i === 40){ ok(await p.evaluate(() => VIEW.gfx), '처음 화면으로 나가면 원래 화면 방식'); ok(await p.evaluate(() => { const o = UI.S.opts.find(x => /이어하기/.test(x.t)); if(o) o.act('click'); return !!o && /한 팀/.test(o.s || ''); }), '하던 경기 이어서 하기'); continue; }
    const d = await act(p); if(d){ cnt[d] = (cnt[d] || 0) + 1; idle = 0; } else { await sleep(30); if(++idle > 200){ console.log('  멈춤', await q(p)); bad++; break; } }
  }
  console.log('  ', JSON.stringify(cnt)); ok(await p.evaluate(() => G.over), '끝까지 마침'); ok(!wrong, '차례마다 그 사람의 화면 방식');
  const t = await p.evaluate(() => { const D = G.duo, U = G.teams[D.ti], O = G.teams[1 - D.ti], s = k => D.st[0][k] + D.st[1][k]; return { h:[s('h'), U.H], r:[s('r'), runsOf(U)], ra:[s('ra'), runsOf(O)], k:[s('k'), U.pit.reduce((a, p) => a + p.st.k, 0)], st:D.st }; });
  ok(['h', 'r', 'ra', 'k'].every(k => t[k][0] === t[k][1]), `사람마다 기록을 더하면 팀 기록 ${JSON.stringify(t)}`);
  console.log('  끝:', await q(p)); await sleep(300); await shot(p, 'one-end');
  await p.evaluate(() => UI.S.opts.find(o => o.key === 'home').act('click')); ok(await p.evaluate(() => VIEW.gfx && !G), '끝나고 처음 화면에서 원래 방식');
}
async function drop(){
  const { host, guest, code } = await room(shots ? 'gfx' : 'sr', shots ? 'gfx' : 'sr');
  const opt = (p, k) => p.evaluate(k => { const o = UI.S.opts.find(x => x && x.key === k && !x.hide); if(o) o.act('click'); return !!o; }, k);
  const turn = (p, i) => until(p, i => G && !G.over && !G.review && !G.pendingThrow && duoTurn() === i && !NET.sent, i, 4000, '차례 ' + i);
  // i번 사람 차례가 될 때까지 진행
  const toTurn = async i => { await play(host, guest, { max:400, stop: async () => (await host.evaluate(i => !G.over && !G.review && !G.pendingThrow && !G.pre && duoTurn() === i, i)) && (await same(host, guest)).every((x, n, a) => x === a[0]) }); await turn(host, i); return turn(guest, i); };
  const off = p => p.evaluate(() => { FB.R.goOffline(FB.db); }), on = p => p.evaluate(() => { FB.R.goOnline(FB.db); });
  const late = p => p.evaluate(() => { DUO.at -= 61000; if(UI.make === waitScreen) rerender(); });
  const st = p => p.evaluate(() => `${G.half}-${G.pa}-${G.pitchNo}-${G.outs}`);
  await host.evaluate(async () => { await netSetCfg({ ...NET.cfg, innings:9, unit:'pitch', duo:{ ...NET.cfg.duo, sp:'pa' } }); SET.awaySec = 0; }); await until(guest, () => NET.cfg.innings === 9);
  await guest.evaluate(() => duoSetKV('sp', 'bat')); ok(await until(host, () => NET.cfg.duo.sp === 'bat'), '짝이 대기실에서 역할을 바꿈'); await host.evaluate(() => duoSetKV('sp', 'pa')); await until(guest, () => NET.cfg.duo.sp === 'pa');
  await opt(host, 'go'); await until(guest, () => G && G.duo);
  // 1. 짝이 끊김 → 방장이 대신 → 돌아옴
  await toTurn(1); await off(guest); ok(await until(host, () => UI.S.kind === 'du-wait' && UI.S.opts.some(o => o.key === 'all'), null, 12000), '짝이 끊기면 방장에게 대신 고르기가 나옴: ' + await q(host)); await shot(host, 'drop-host-gone');
  ok(await until(guest, () => !duoMine() || UI.S.opts.length, null, 1000), '끊긴 짝 화면: ' + await q(guest));
  await opt(host, 'all'); let n = 0; for(let i = 0; i < 60 && n < 12; i++){ if(await act(host)) n++; else await sleep(40); } ok(n >= 12, '방장이 혼자 이어 고름 ' + await st(host));
  for(let i = 0; i < 80 && !(await host.evaluate(() => duoTurn() === 1 && !G.review && !G.pendingThrow)); i++) await act(host);
  await on(guest); ok(await until(host, () => NET.peerOn && DUO.cover !== 'all', null, 9000), '짝이 돌아오면 다시 차례를 나눔'); await sleep(300); await act(host); await sleep(400);
  let s2 = await same(host, guest); ok(s2[0] === s2[1], '돌아온 뒤 두 화면이 같음'); await toTurn(1); ok(await guest.evaluate(() => duoMine()) && !(await host.evaluate(() => duoMine())), '짝 차례는 다시 짝에게만');
  // 2. 짝이 새로 고침
  await guest.reload(); await guest.waitForFunction(() => typeof UI !== 'undefined' && UI.S); await sleep(300);
  await guest.evaluate(() => { SET.speed = 'fast'; resumeOnline('click'); }); ok(await until(guest, () => NET.on && G && G.duo && UI.S.board, null, 12000), '새로 고침 뒤 다시 들어와 이어 함: ' + await q(guest)); await toTurn(1); ok(!!await act(guest), '돌아온 짝이 고름'); await sleep(200);
  // 3. 방장이 끊김 → 짝은 기다리거나 혼자. 기다림 → 돌아옴
  await toTurn(0); await off(host); ok(await until(guest, () => UI.S.kind === 'du-wait' && UI.S.opts.some(o => o.key === 'alone' && !o.hide), null, 12000), '방장이 끊기면 짝에게 안내: ' + await q(guest)); await shot(guest, 'drop-guest-alone');
  ok(await host.evaluate(() => duoMine()), '끊긴 방장도 자기 차례는 고를 수 있음'); await act(host); await on(host); ok(await until(guest, () => NET.peerOn, null, 9000), '방장이 돌아옴'); await sleep(600); s2 = await same(host, guest); ok(s2[0] === s2[1], '방장이 끊긴 동안 고른 것도 전해짐');
  // 4. 짝이 1분 넘게 고르지 않음 → 방장이 이번만
  await toTurn(1); await late(host); ok(await host.evaluate(() => UI.S.opts.some(o => o.key === 'cover')), '1분이 지나면 방장에게 이번만 대신 고르기'); await shot(host, 'drop-host-slow'); await opt(host, 'cover'); let a = await st(host); ok(!!await act(host), '대신 고름'); await until(guest, a => `${G.half}-${G.pa}-${G.pitchNo}-${G.outs}` !== a, a, 5000);
  ok(await host.evaluate(() => duoTurn() === 1 ? !duoMine() : duoMine()), '다음 공은 다시 제 차례대로');
  // 5. 방장이 1분 넘게 고르지 않음 → 짝이 이번만. 두 기기에서 다 시간이 지난 것이 맞을 때만
  await toTurn(0); await late(guest); await opt(guest, 'cover'); a = await st(host); await act(guest); await sleep(500); ok(await st(host) === a, '방장 기기에서 아직 1분이 안 됐으면 받지 않음'); ok(await guest.evaluate(() => !NET.sent), '짝 화면은 멈추지 않음: ' + await q(guest));
  await late(host); await late(guest); await opt(guest, 'cover'); a = await st(host); await act(guest); await until(host, a => `${G.half}-${G.pa}-${G.pitchNo}-${G.outs}` !== a || G.review || G.pendingThrow, a, 4000); ok(a !== await st(host) || await host.evaluate(() => !!(G.review || G.pendingThrow)), '짝이 대신 고른 것이 들어감'); await sleep(300);
  // 6. 늦게 닿은 선택은 버림
  await toTurn(0); a = await st(host); await guest.evaluate(() => { const r = duoKey; netSendAct({ k:'choice', role: batIdx(G) === G.duo.ti ? 'off' : 'def', c: batIdx(G) === G.duo.ti ? 'power' : 'attack' }); }); await sleep(500); ok(await st(host) === a, '차례가 아닌 선택은 버림');
  // 7. 컴퓨터가 대신 (기다리는 시간 설정)
  await toTurn(1); await off(guest); await until(host, () => !NET.peerOn, null, 9000); a = await st(host); await host.evaluate(() => { SET.awaySec = 1; }); ok(await until(host, a => `${G.half}-${G.pa}-${G.pitchNo}-${G.outs}` !== a, a, 12000), '정한 시간이 지나면 컴퓨터가 대신 고름'); await host.evaluate(() => { SET.awaySec = 0; }); await on(guest); await until(host, () => NET.peerOn, null, 9000); await sleep(300);
  // 8. 짝이 나감 → 방장 혼자 → 같은 코드로 다시
  await toTurn(1); await guest.evaluate(async () => { await netLeave(); G = null; go(homeScreen, 'click'); }); ok(await until(host, () => !NET.peer && duoMine(), null, 6000), '짝이 나가면 방장이 두 사람 몫을 고름: ' + await q(host)); n = 0; for(let i = 0; i < 20; i++) if(await act(host)) n++; ok(n > 15, '혼자 계속됨'); 
  await guest.evaluate(c => startJoin(c), code); ok(await until(guest, () => NET.on && G && G.duo && UI.S.board, null, 9000), '같은 방 코드로 다시 들어옴'); await toTurn(1); ok(!!await act(guest), '다시 짝이 고름'); await sleep(200);
  // 9. 방장이 방을 닫음 → 짝 혼자 이어 하기
  await toTurn(0); a = await st(guest); const r0 = await guest.evaluate(() => G.teams.map(runsOf).join()); await host.evaluate(async () => { await netLeave(); G = null; go(homeScreen, 'click'); });
  ok(await until(guest, () => UI.S.kind === 'du-gone', null, 9000), '방이 닫히면 혼자 이어 할지 물음: ' + await q(guest)); await shot(guest, 'drop-gone');
  await opt(guest, 'go'); ok(await guest.evaluate(() => !NET.on && G && !G.duo) && await st(guest) === a && await guest.evaluate(() => G.teams.map(runsOf).join()) === r0, '같은 점수와 상황에서 혼자 시작: ' + await q(guest));
  n = 0; for(let i = 0; i < 1500 && !(await guest.evaluate(() => G.over)); i++){ const d = await guest.evaluate(() => { if(G.over) return ''; if(G.pendingThrow || G.review){ UI.S.opts[0].act('click'); return 't'; } const off = needs(batIdx(G)); submit(off ? 'off' : 'def', off ? aiOffChoice(G) : aiDefChoice(G), 'click'); return 'c'; }); if(d) n++; if(i === 30) ok(await guest.evaluate(() => { const s = ls.get('bb_game', null); return !!(s && s.G && !s.G.duo); }), '혼자 이어 한 경기가 저장됨'); }
  ok(await guest.evaluate(() => G.over), `혼자 끝까지 (${n}번): ` + await q(guest));
}
async function club(){
  const make = p => p.evaluate(() => { clubNew({ name:'시험 구단' }); for(let i = 0; i < 3; i++) openPack('ten', null, true); clubFinishSetup(); return clubReady(); });
  const { host, guest } = await room('gfx', 'sr'); ok(await make(host), '방장의 내 구단');
  const c0 = await host.evaluate(() => { const c = JSON.parse(JSON.stringify(CLUB)); return JSON.stringify([c.games, c.w, c.l, c.st]); });
  await host.evaluate(() => { TSEL = null; go(() => duoTeamScreen(0), 'click'); UI.S.opts.find(o => o.key === 'club').act('click'); });
  ok(await until(guest, () => !!NET.cfg.hr && UI.S.note && UI.S.note.join().includes('시험 구단'), null, 9000), '짝 대기실에도 내 구단 이름: ' + await guest.evaluate(() => (UI.S.note || []).join(' ')));
  await host.evaluate(() => { go(lobbyScreen, 'click'); UI.S.opts.find(o => o.key === 'go').act('click'); }); await until(guest, () => G && G.duo);
  ok(await host.evaluate(() => G.teams[G.duo.ti].name) === '시험 구단' && await guest.evaluate(() => G.teams[G.duo.ti].name) === '시험 구단', '두 기기 모두 내 구단으로 경기');
  await play(host, guest); ok(await host.evaluate(() => G.over) && await guest.evaluate(() => G.over), '온라인 끝까지: ' + await q(host)); await sleep(400);
  ok(await host.evaluate(() => JSON.stringify([CLUB.games, CLUB.w, CLUB.l, CLUB.st])) === c0, '내 구단의 성적과 기록은 그대로');
  await host.evaluate(async () => { await netLeave(); G = null; duoSave({ ...duoSet(), a:'club', sp:'bat', innings:1, mode:'simple', unit:'pa', ps:[{ n:'센터장', m:'gfx' }, { n:'영희', m:'rec' }] }); go(duoSetupScreen, 'click'); });
  ok((await host.evaluate(() => UI.S.opts[0].s)).startsWith('시험 구단'), '한 기기 설정에도 내 구단'); await host.evaluate(() => UI.S.opts[0].act('click')); for(let i = 0; i < 400 && !(await host.evaluate(() => G && G.over)); i++) if(!await act(host)) await sleep(30);
  ok(await host.evaluate(() => G && G.over && G.teams[G.duo.ti].name === '시험 구단'), '한 기기 끝까지'); ok(await host.evaluate(() => JSON.stringify([CLUB.games, CLUB.w, CLUB.l, CLUB.st])) === c0, '한 기기에서도 구단 성적 그대로');
}
async function autoT(){
  const { host, guest } = await room('sr', 'sr'); await host.evaluate(() => UI.S.opts.find(o => o.key === 'go').act('click')); await until(guest, () => G && G.duo);
  const give = (p, re) => p.evaluate(re => { go(moreScreen, 'click'); const o = UI.S.opts.find(o => o && !o.hide && new RegExp(re).test(o.t)); if(o) o.act('click'); return o ? o.t : '없음: ' + UI.S.opts.filter(o => o && !o.hide).map(o => o.t).join(', '); }, re);
  await play(host, guest, { stop: () => guest.evaluate(() => duoMine() && !NET.sent && !G.review && !G.pendingThrow) });
  console.log('  짝:', await give(guest, '이번 이닝')); ok(await until(host, () => G.over || duoTurn() === 0, null, 20000), '짝이 이번 이닝을 맡기면 저절로 이어짐'); await sleep(300);
  ok(await guest.evaluate(() => !GS.auto), '이닝이 끝나면 맡기기도 끝');
  if(!(await host.evaluate(() => G.over))){ console.log('  방장:', await give(host, '끝까지|경기 끝')); await until(host, () => G.over || !duoMine(), null, 20000); }
  await play(host, guest); ok(await host.evaluate(() => G.over) && await guest.evaluate(() => G.over), '끝까지 마침'); await host.evaluate(() => netLeave());
  await host.evaluate(() => { G = null; duoSave({ ...duoSet(), sp:'bat', innings:3, mode:'detail', ps:[{ n:'센터장', m:'sr' }, { n:'영희', m:'sr' }] }); duoStartOne('click'); UI.S.opts[0].act('click'); });
  console.log('  한 기기:', await give(host, '이번 이닝')); ok(await until(host, () => UI.S.kind === 'du-pass' && duoTurn() === 1, null, 20000), '한 기기에서 맡긴 이닝이 끝나면 다음 사람에게 넘김: ' + await q(host));
}

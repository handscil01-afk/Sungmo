'use strict';
/* ===================== 미니게임 더하기: 과녁 맞히기 · 뜬공 잡기 · 야구 상식 퀴즈 =====================
   mini.js의 틀(MG: 화면·기록 bb_mini·소리 신호·코인·난이도)을 그대로 이어 씀. 화면은 똑같이 "질문 + 번호 선택지"(go)라서 두 화면 방식이 같은 길로 진행함.
   mini.js의 함수(mgPlay·mgBegin·mgPrep·mgStart·mgHear·mgFinish·mgSummary·mgStop)를 새 게임 차례일 때만 이쪽으로 돌리는 덮개를 씌움(mini.js는 고치지 않음).
   - 과녁 맞히기(tgt): 9칸 과녁에 10번. 소리로 하기는 가로 소리(왼쪽↔오른쪽: 스테레오와 음 높이)와 세로 소리(낮은 음↔높은 음)가 목표 칸에 왔을 때 누름.
     한쪽 귀로도 하도록 가로 소리는 위치가 높낮이로도 들림. 고르기로 하기는 구종과 세기를 골라 확률로 정함(확률을 글로 보여 줌).
   - 뜬공 잡기(fly): 8번. 뜨는 소리의 좌우(스테레오)와 음 높이·길이로 방향(왼쪽·가운데·오른쪽)과 거리(앞·제자리·뒤)를 듣고 4·6·8·2로 달려가 떨어질 때 5. 바람이 불면 공이 밀림.
     고르기로 하기는 타구 글과 바람 글을 읽고 떨어질 곳을 두 번(방향, 거리) 고름.
   - 야구 상식 퀴즈(quiz): 아래 문제 은행(MG2_BANK)에서 10문제(초급 3·중급 4·고급 3). 정답 자리는 매번 섞고, 최근 푼 문제는 덜 나옴(bb_mini._q).
   - 기록은 bb_mini[g]·bb_mini[g-c]에, 평생 기록(과녁 연속·퀴즈 만점 횟수 등)은 bb_mini._t에 남기고 배지(badges.js)가 읽음 */
const MG2 = { run:null };
const MG2_NEW = { tgt:1, fly:1, quiz:1 };
const mg2Is = g => !!MG2_NEW[g];
Object.assign(MG_GAMES, {
  tgt:{ name:'과녁 맞히기', n:10, unit:'구', ico:'target', short:'소리를 듣고 9칸 과녁의 목표 칸에 공을 던져 맞힙니다.',
    rules:['공 10개를 9칸 과녁에 던집니다. 던질 때마다 목표 칸이 정해집니다.',
      '소리로 하기: 가로 소리(왼쪽에서 오른쪽, 낮은 음에서 높은 음)가 목표 칸에 올 때, 이어 세로 소리(아래에서 위, 낮은 음에서 높은 음)가 목표 높이에 올 때 아무 키나 누릅니다.',
      '점수: 정확히 10점, 한 칸 차이 6점, 두 칸 차이 3점. 정확히 맞힌 것이 이어지면 덤이 붙습니다(최고 5점).',
      '한쪽 귀가 안 들려도 음의 높낮이로 위치를 압니다.'],
    more:['목표 칸의 소리를 먼저 두 번 들려줍니다. 가로 소리는 왼쪽 귀에서 오른쪽 귀로 움직이며 음도 낮은 음에서 높은 음으로 올라갑니다. 칸은 가로로 왼쪽·가운데·오른쪽, 세로로 위쪽·가운데·아래쪽입니다. 정확히 맞힌 것이 2연속부터 1점씩 덤입니다. 점(.)을 누르면 멈춥니다. 소리가 어려우면 고르기로 하기를 하세요.'],
    pick:'타이밍 없이 구종(직구·슬라이더·커브·체인지업)과 세기를 고릅니다. 구종마다 잘 맞는 칸이 달라서 맞힐 확률이 다르고, 그 확률을 글로 알려 줍니다.' },
  fly:{ name:'뜬공 잡기', n:8, unit:'번', ico:'glove', short:'공이 뜨는 소리로 방향과 거리를 듣고 달려가 잡습니다.',
    rules:['외야수가 되어 뜬공 8개를 잡습니다. 소리의 좌우로 방향을, 음 높이와 떠 있는 시간으로 거리를 듣습니다.',
      '소리로 하기: 4번 왼쪽, 6번 오른쪽, 8번 앞, 2번 뒤로 달리고, 공이 떨어지는 때(째깍이 빨라지다 높은 삐)에 5번이나 스페이스로 잡습니다.',
      '바람이 불면 공이 밀립니다. 바람은 안내 글에 적히고 소리로도 들립니다.',
      '점수: 제자리에서 제때 잡으면 10점, 한 칸 옆에서 몸을 날려 잡으면 4점.'],
    more:['소리가 왼쪽 귀에서 들리면 왼쪽, 높은 음일수록 뒤쪽, 오래 떠 있을수록 멀리 갑니다. 화살표 키로도 달릴 수 있고, 달릴 때마다 내 자리를 공과 같은 소리로 알려 줍니다. 바람 소리가 나는 쪽으로 공이 밀리고 앞으로 미는 바람은 낮은 소리, 뒤로 미는 바람은 높은 소리입니다. 뒤쪽 공일수록 바람이 자주 불고 셉니다. 아주 정확히 잡으면 12점. 점(.)을 누르면 멈춥니다.'],
    pick:'타이밍 없이 타구 글과 바람 글을 읽고 공이 떨어질 곳을 고릅니다(방향 한 번, 거리 한 번). 정확하면 거의 잡고, 한 칸 벗어나면 몸을 날려 잡을 수도 있습니다.' },
  quiz:{ name:'야구 상식 퀴즈', n:10, unit:'번', ico:'book', short:'야구 규칙·용어·기록 계산을 4지선다로 10문제 풉니다.',
    rules:['야구 규칙과 용어, 기록 계산, 상황 판단을 4지선다로 10문제 풉니다. 초급 3문제, 중급 4문제, 고급 3문제 순서입니다.',
      '보기는 1번부터 4번입니다. 번호 키를 누르면 바로 답이 정해집니다. 맞히면 10점, 틀려도 정답과 풀이를 한 줄로 알려 줍니다. 만점은 100점입니다.',
      '정답 번호는 문제마다 섞여 있고, 최근에 푼 문제는 덜 나옵니다.'],
    pick:'' },
});
const MG2_COL = ['왼쪽', '가운데', '오른쪽'], MG2_ROW = ['위쪽', '가운데', '아래쪽'];
const mg2Cell = (c, r) => c === 1 && r === 1 ? '한가운데' : `${MG2_COL[c]} ${MG2_ROW[r]}`;
const MG2_FR = ['앞', '제자리', '뒤'], MG2_FNAME = (c, r) => `${MG2_COL[c + 1]} ${MG2_FR[r + 1]}`;
const mg2Clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
const mg2Tri = u => { u = ((u % 2) + 2) % 2; return u < 1 ? u : 2 - u; };

/* ---------- 소리 ---------- */
function mg2Pan(c, pan){
  if(c.createStereoPanner){ const p = c.createStereoPanner(); p.pan.value = mg2Clamp(pan); p.connect(c.destination); return p; }
  return c.destination;
}
function mg2Ping(c, t, pan, f, dur, gain, type){
  const o = c.createOscillator(), g = c.createGain();
  o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(mg2Pan(c, pan)); o.start(t); o.stop(t + dur + 0.02);
  return o;
}
function mg2When(c, atPerf){
  const lat = c.outputLatency || c.baseLatency || 0, now = performance.now();
  return Math.max(c.currentTime + 0.003, c.currentTime + ((atPerf ?? now) - now) / 1000 - lat);
}
// 정해진 때(perf 시각)에 fn(c, 오디오 시각)을 부름. fn은 멈출 수 있는 소리 재료 목록을 돌려줌. 효과음을 꺼도 소리와 글로 하기에서는 남음
function mg2Snd(run, atPerf, fn){
  if(!SET.snd && !VIEW.a11y) return;
  const c = audio(); if(!c || !run) return;
  const play = () => { if(c.state === 'suspended') c.resume().catch(() => {}); try{ const ns = fn(c, mg2When(c, atPerf)); (run.nodes ||= []).push(...(ns || [])); }catch(e){} };
  const d = atPerf - performance.now();
  if(d < 250) play(); else (run.timers ||= []).push(setTimeout(() => { if(MG2.run === run || MG.hear === run) play(); }, d - 200));
}
function mg2Kill(){
  [MG2.run, MG.hear].forEach(r => { if(r){ (r.nodes || []).forEach(o => { try{ o.stop(); }catch(e){} }); r.nodes = []; } });
}
const _mgStop2 = mgStop;
mgStop = function(){ const r = MG2.run; mg2Kill(); if(r){ r.done = true; (r.timers || []).forEach(clearTimeout); } MG2.run = null; _mgStop2(); };
// 가로·세로 소리의 위치(0~1) → 소리 모양
const mg2XPan = x => (x - 0.5) * 1.8, mg2XFreq = x => 300 + 500 * x, mg2YFreq = y => 220 * Math.pow(2, 2 * y);
// 높이 소리(뜬공): r -1 앞 · 0 제자리 · 1 뒤
const mg2FFreq = r => 300 * Math.pow(2, 0.5 * (r + 1));
function mg2Wind(c, t, pan, dur, br = 1){
  const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for(let i = 0; i < n; i++){ const k = i / n; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * k) * 0.8; }
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(500 * br, t); f.frequency.linearRampToValueAtTime(1100 * br, t + dur); f.Q.value = 0.8;
  const g = c.createGain(); g.gain.value = 0.5;
  s.connect(f); f.connect(g); g.connect(mg2Pan(c, pan)); s.start(t); s.stop(t + dur + 0.02);
  return s;
}
Object.assign(MG_SND, { bump: (c, t) => { tone(c, t, 0.09, 110, 0.3, 'sine', 70); } });

/* ---------- 덮개: 새 게임이면 이쪽, 아니면 원래 함수 ---------- */
const _mgPlay = mgPlay, _mgBegin = mgBegin, _mgPrep = mgPrep, _mgStart = mgStart, _mgHear = mgHear, _mgFinish = mgFinish, _mgSummary = mgSummary, _mgAbort = mgAbort, _mgTap = mgTap;
mgPlay = function(){ const st = MG.st; return st && mg2Is(st.g) ? mg2Play(st) : _mgPlay(); };
mgPrep = function(){ const st = MG.st; return st && mg2Is(st.g) ? mg2Prep() : _mgPrep(); };
mgTap = function(){ return MG2.run ? mg2Tap() : _mgTap(); };
mgAbort = function(via){ if(MG2.run) return mg2Abort(via); return _mgAbort(via); };
mgSummary = function(r){ return mg2Is(r.g) ? mg2Summary(r) : _mgSummary(r); };
mgBegin = function(mode, via){
  if(!mg2Is(MG.g)) return _mgBegin(mode, via);
  mgStop(); MG.mode = mode = MG.g === 'quiz' ? 'tm' : mode;
  const g = MG_GAMES[MG.g];
  MG.st = { g: MG.g, mode, n: g.n, i:0, score:0, log:[], cnt:{}, last:null, pow:1, phase:'ready', best0: mgBest(MG.g, mode), streak:0, maxStreak:0 };
  if(MG.g === 'quiz') MG.st.qs = mg2QuizPick();
  mgPrep(); go(mgPlay, via);
};
mgFinish = function(via){
  const st = MG.st;
  if(st && !st.counted && !mgGuard()){ st.counted = true; mg2Stats(st); }
  return _mgFinish(via);
};
mgStart = function(){
  if(!mg2Is(MG.g)) return _mgStart();
  const g = MG_GAMES[MG.g], a = mgBest(MG.g, 'tm'), b = mgBest(MG.g, 'pick'), quiz = MG.g === 'quiz';
  const rec = [a ? `${quiz ? '' : '소리로 하기 '}최고 기록 ${a.best}점 (${a.plays}번 함).` : '기록은 아직 없습니다.', b ? `고르기로 하기 최고 기록 ${b.best}점.` : ''].filter(Boolean);
  const snd = !quiz && !SET.snd && VIEW.gfx ? ['효과음이 꺼져 있어 신호 소리가 나지 않습니다. 화면을 보고 하세요.'] : [];
  const opts = [{ n:1, key:'tm', t: quiz ? '퀴즈 시작' : '소리로 하기', s: quiz ? '10문제를 풉니다.' : MG.g === 'tgt' ? '소리가 목표 칸에 왔을 때 누릅니다. 소리만으로 할 수 있습니다.' : '소리로 방향과 거리를 듣고 달려가 잡습니다. 소리만으로 할 수 있습니다.', act: v => mgBegin('tm', v) }];
  if(!quiz){
    opts.push({ n:2, key:'pick', t:'고르기로 하기', s: g.pick, act: v => mgBegin('pick', v) });
    opts.push({ n:3, key:'hear', t:'신호 소리 들어 보기', s: MG.g === 'tgt' ? '가로 소리와 세로 소리를 들려줍니다.' : '왼쪽 앞, 가운데 제자리, 오른쪽 뒤로 뜨는 공을 차례로 들려줍니다.', act: v => mgHear(v) });
  }
  opts.push({ n: quiz ? 2 : 4, key:'list', t:'다른 미니게임', act: v => { mgStop(); go(mgHome, v); } });
  return { kind:'mg-start', g: MG.g, q:`${g.name}입니다. ${quiz ? '시작할까요?' : '어떻게 할까요?'}`, say:[...g.rules, ...(g.more || []), ...rec, ...snd], back: v => go(mgHome, v), opts };
};
mgHear = function(via){
  if(!mg2Is(MG.g)) return _mgHear(via);
  mgStop();
  const run = MG.hear = { timers:[], nodes:[] }, now = performance.now() + 1500;
  let lines;
  if(MG.g === 'tgt'){
    lines = ['잠시 뒤 들려줍니다: 목표 소리(가운데) 두 번, 가로 소리가 왼쪽에서 오른쪽으로(왼쪽 귀에서 오른쪽 귀로, 낮은 음에서 높은 음으로), 이어서 세로 소리가 낮은 음에서 높은 음으로.'];
    mg2Snd(run, now, (c, t) => [mg2Ping(c, t, 0, mg2XFreq(0.5), 0.3, 0.3, 'sine'), mg2Ping(c, t + 0.5, 0, mg2XFreq(0.5), 0.3, 0.3, 'sine')]);
    mg2Snd(run, now + 1300, (c, t) => { const o = []; for(let k = 0; k <= 12; k++){ const x = k / 12; o.push(mg2Ping(c, t + k * 0.1, mg2XPan(x), mg2XFreq(x), 0.09, 0.22)); } return o; });
    mg2Snd(run, now + 3000, (c, t) => { const o = []; for(let k = 0; k <= 12; k++){ const y = k / 12; o.push(mg2Ping(c, t + k * 0.1, 0, mg2YFreq(y), 0.09, 0.14, 'square')); } return o; });
  } else {
    lines = ['잠시 뒤 공 세 개가 차례로 뜹니다: 왼쪽 앞(낮은 음, 짧게), 가운데 제자리(중간 음), 오른쪽 뒤(높은 음, 길게). 떨어질 때는 째깍 소리가 빨라지다 높은 삐 소리가 납니다.'];
    [[-1, -1, 1.2], [0, 0, 1.6], [1, 1, 2.0]].forEach(([c0, r0, h], i) => mg2FlySound(run, now + i * 3000, c0, r0, c0, r0, Math.round(h * 1000), true));
  }
  go(mgStart, via, lines);
};
function mg2Stats(st){
  const all = mgRecs(), t = all._t && typeof all._t === 'object' ? all._t : {};
  const cn = st.cnt || {};
  if(st.g === 'bat') t.batHr = Math.max(t.batHr || 0, cn.hr || 0);
  if(st.g === 'tgt') t.tgtStreak = Math.max(t.tgtStreak || 0, st.maxStreak || 0);
  if(st.g === 'fly'){ t.flyBest = Math.max(t.flyBest || 0, cn.safe || 0); if((cn.safe || 0) >= st.n) t.flyAll = (t.flyAll || 0) + 1; }
  if(st.g === 'quiz'){ t.quizPlays = (t.quizPlays || 0) + 1; if(st.score >= st.n * 10) t.quizPerfect = (t.quizPerfect || 0) + 1; t.quizBest = Math.max(t.quizBest || 0, st.score); }
  all._t = t;
  ls.set('bb_mini', all);
  if(typeof badgeCheck === 'function' && typeof LG === 'function'){ try{ const L = LG(); if(L && badgeCheck(L) && typeof saveLeague === 'function') saveLeague(); }catch(e){} }
}
function mg2Summary(r){
  const c = r.cnt;
  if(r.g === 'tgt'){ const mx = Math.max(0, ...r.log.map(x => x.streak || 0)); return [`정확 ${c.perfect || 0}, 한 칸 차이 ${c.good || 0}, 두 칸 차이 ${c.weak || 0}, 빗나감 ${c.out || 0}.`, `최고 연속 정확 ${mx}번.`]; }
  if(r.g === 'fly') return [`잡음 ${c.safe || 0}, 몸 날려 잡음 ${c.good || 0}, 놓침 ${c.out || 0}.`];
  return [`맞힌 문제 ${c.safe || 0}개, 틀린 문제 ${c.out || 0}개.`, r.score >= r.n * 10 ? '만점입니다!' : ''];
}

/* ---------- 준비 ---------- */
function mg2Prep(){
  const st = MG.st; st.phase = 'ready'; st.sub = null; st.hitCell = null;
  const lvl = Math.min(2, Math.floor(st.i * 3 / st.n)); st.lvl = lvl;
  if(st.g === 'tgt'){ st.goal = [Math.floor(Math.random() * 3), Math.floor(Math.random() * 3)]; }
  if(st.g === 'fly'){
    const c0 = Math.floor(Math.random() * 3) - 1, r0 = Math.floor(Math.random() * 3) - 1;
    let wc = 0, wr = 0;
    if(lvl >= 1 && Math.random() < 0.75){ const k = Math.floor(Math.random() * 4); if(k < 2) wc = k ? 1 : -1; else wr = k === 3 ? 1 : -1; }
    if(lvl === 2 && Math.random() < 0.5){ if(wc && !wr) wr = Math.random() < 0.5 ? 1 : -1; else if(!wc) wc = Math.random() < 0.5 ? 1 : -1; }
    st.fl = { c0, r0, wc, wr, lc: mg2Clamp(c0 + wc), lr: mg2Clamp(r0 + wr), hang: Math.round([1500, 2000, 2600][r0 + 1] * (lvl === 2 ? 0.9 : 1)) };
  }
  if(st.g === 'quiz') st.q = st.qs[st.i];
}
// 바람 글: mg2WindDir은 밀려 가는 쪽(없으면 빈 글), mg2WindText는 한 문장
const mg2WindDir = f => [f.wc < 0 ? '왼쪽' : f.wc > 0 ? '오른쪽' : '', f.wr < 0 ? '앞쪽(홈 쪽)' : f.wr > 0 ? '뒤쪽(담장 쪽)' : ''].filter(Boolean).join('과 ');
const mg2WindText = f => mg2WindDir(f) ? `바람이 ${mg2WindDir(f)}으로 붑니다` : '바람이 없습니다';

/* ---------- 화면 ---------- */
function mg2Play(st){
  const g = MG_GAMES[st.g], no = st.i + 1, head = `${no}${g.unit}째`;
  const quit = { n:9, key:'quit', t:'그만하기', s:'이번 판을 그만두고 설명 화면으로 돌아갑니다.', act: v => { mgStop(); go(mgStart, v); } };
  const base = { kind:'mg-play', g: st.g, mode: st.mode, back: v => { mgStop(); go(mgStart, v); } };
  if(st.phase === 'end') return { ...base, q:`${g.n}${g.unit} 모두 끝났습니다. 합계 ${st.score}점. 1번을 누르면 결과를 봅니다.`, opts:[{ n:1, key:'k1', t:'결과 보기', act: v => mgFinish(v) }] };
  if(st.g === 'quiz'){
    const q = st.q;
    return { ...base, q:`${head} 문제, ${['초급', '중급', '고급'][q.lvl]}. ${q.q}`, opts:[
      ...q.o.map((t, i) => ({ n: i + 1, key:'a' + (i + 1), ans:i, t, act: v => { if(!mgGuard()) mg2QuizAnswer(i, v); } })), quit] };
  }
  if(st.g === 'tgt'){
    const goal = mg2Cell(st.goal[0], st.goal[1]);
    if(st.phase === 'live'){
      const r = MG2.run, stage = r && r.stage === 'row' ? '세로' : '가로';
      return { ...base, q: stage === '가로' ? `가로 소리입니다. 목표 ${goal}. 소리가 ${MG2_COL[st.goal[0]]}에 왔을 때 아무 키나 누르세요.` : `세로 소리입니다. 목표 ${goal}. 소리가 ${MG2_ROW[st.goal[1]]}(${['높은 음', '중간 음', '낮은 음'][st.goal[1]]})에 왔을 때 누르세요.`,
        opts:[{ n:1, key:'k1', t:'누르기!', act: () => mg2Tap() }] };
    }
    if(st.mode === 'tm') return { ...base, q:`${head}. 목표 ${goal}. ${st.i === 0 ? '1번을 누르면 목표 소리를 두 번 들려주고 가로 소리가 시작됩니다. 목표 칸의 소리가 지나갈 때 아무 키나 누르세요.' : '1번을 누르면 던집니다.'}`,
      opts:[{ n:1, key:'k1', t: st.i === 0 ? '던지기' : '다음 공', s:`목표 ${goal}`, act: () => { if(!mgGuard()) mg2TgtStart(); } }, quit] };
    return { ...base, q:`${head}. 목표 ${goal}. 구종을 고르세요. 세기는 ${MG_POW[st.pow]}입니다.`, opts:[
      ...MG2_PIT.map((p, i) => ({ n: i + 1, key:'k' + (i + 1), pit:i, t:`${p.name} 던지기`, s:`목표에 맞을 확률 ${Math.round(mg2TgtP(i, st.goal, st.pow) * 100)}%. ${p.tip}`, act: v => { if(!mgGuard()) mg2TgtPick(i, v); } })),
      { n:5, key:'pow', t:`세기: ${MG_POW[st.pow]}`, s:'맞히기(정확하지만 약함) → 보통 → 강하게(정확도가 낮지만 정확히 맞히면 2점 덤).', act: () => { st.pow = (st.pow + 1) % 3; stay(`세기 ${MG_POW[st.pow]}.`); } }, quit] };
  }
  // 뜬공 잡기
  const f = st.fl, ball = `${MG2_COL[f.c0 + 1]}으로 ${['앞쪽에 낮게', '제자리 쪽으로 높이', '뒤쪽으로 높이 멀리'][f.r0 + 1]} 떴습니다`;
  if(st.phase === 'live') return { ...base, q:'공이 떴습니다! 4번 왼쪽, 6번 오른쪽, 8번 앞, 2번 뒤로 달리고, 떨어지는 소리(째깍이 빨라지다 높은 삐)에 5번을 누르세요. 점(.)은 멈춤.', opts:[
    { n:4, key:'k4', mv:[-1, 0], t:'왼쪽으로', act: () => mg2Move(-1, 0) }, { n:6, key:'k6', mv:[1, 0], t:'오른쪽으로', act: () => mg2Move(1, 0) },
    { n:8, key:'k8', mv:[0, -1], t:'앞으로', act: () => mg2Move(0, -1) }, { n:2, key:'k2', mv:[0, 1], t:'뒤로', act: () => mg2Move(0, 1) }, { n:5, key:'k5', t:'잡기!', act: () => mg2Catch() }] };
  if(st.mode === 'tm') return { ...base, q:`${head}. ${mg2WindText(f)}. ${st.i === 0 ? '1번을 누르면 타자가 칩니다. 공 소리의 방향과 높이를 잘 들으세요.' : '1번을 누르면 칩니다.'}`,
    opts:[{ n:1, key:'k1', t: st.i === 0 ? '공 기다리기' : '다음 공', s: mg2WindText(f), act: () => { if(!mgGuard()) mg2FlyStart(); } }, quit] };
  if(st.sub === 'row') return { ...base, q:`${head}. 방향은 ${MG2_COL[st.pc + 1]}으로 정했습니다. 거리는 어디로 갈까요?`, opts:[
    ...[-1, 0, 1].map((r, i) => ({ n: i + 1, key:'k' + (i + 1), row:r, t:`${MG2_FR[i]}`, act: v => { if(!mgGuard()) mg2FlyPick(st.pc, r, v); } })), quit] };
  return { ...base, q:`${head}. 타구: ${ball}. ${mg2WindText(f)}. 공이 떨어질 방향은 어디일까요?`, opts:[
    ...[-1, 0, 1].map((c, i) => ({ n: i + 1, key:'k' + (i + 1), col:c, t:`${MG2_COL[i]}`, act: v => { if(!mgGuard()){ st.pc = c; st.sub = 'row'; go(mgPlay, v); } } })), quit] };
}

/* ---------- 과녁 ---------- */
const MG2_PIT = [
  { name:'직구', tip:'위쪽 줄과 한가운데에 강합니다.', b:(c, r) => (r === 0 ? 0.22 : r === 2 ? -0.12 : 0) + (c === 1 && r === 1 ? 0.12 : 0) },
  { name:'슬라이더', tip:'왼쪽·오른쪽 줄에 강합니다.', b:(c, r) => (c !== 1 ? 0.2 : -0.08) },
  { name:'커브', tip:'아래쪽 줄에 강하고 위쪽은 약합니다.', b:(c, r) => (r === 2 ? 0.24 : r === 0 ? -0.15 : 0) },
  { name:'체인지업', tip:'가운데 가로줄에 강합니다.', b:(c, r) => (r === 1 ? 0.18 : 0) + (c === 1 ? 0.04 : 0) },
];
function mg2TgtP(pi, goal, pow){
  return mg2Clamp(0.42 + MG2_PIT[pi].b(goal[0], goal[1]) + [0.08, 0, -0.08][pow], 0.15, 0.85);
}
// 목표에서 맨해튼 거리 d인 칸 가운데 무작위 (없으면 더 가까운 거리)
function mg2CellAt(goal, d){
  for(let k = d; k >= 0; k--){
    const list = []; for(let c = 0; c < 3; c++) for(let r = 0; r < 3; r++) if(Math.abs(c - goal[0]) + Math.abs(r - goal[1]) === k) list.push([c, r]);
    if(list.length) return list[Math.floor(Math.random() * list.length)];
  }
  return goal;
}
function mg2TgtRes(goal, hit, pow, timed, pitchName){
  const st = MG.st, d = Math.abs(hit[0] - goal[0]) + Math.abs(hit[1] - goal[1]);
  const k = d === 0 ? 'perfect' : d === 1 ? 'good' : d === 2 ? 'weak' : 'out', base = [10, 6, 3][d] || 0;
  if(k === 'perfect'){ st.streak++; } else st.streak = 0;
  st.maxStreak = Math.max(st.maxStreak, st.streak);
  const bonus = k === 'perfect' && st.streak >= 2 ? Math.min(5, st.streak - 1) : 0, power = k === 'perfect' && pow === 2 ? 2 : 0;
  const where = mg2Cell(hit[0], hit[1]);
  const text = `${pitchName ? pitchName + ' ' : ''}목표 ${mg2Cell(goal[0], goal[1])}. ${k === 'perfect' ? `${where}에 정확히 꽂혔습니다!` : d >= 3 ? `${where}으로 크게 빗나갔습니다.` : `${where}에 들어갔습니다. ${d}칸 차이.`}${bonus ? ` ${st.streak}연속 덤 ${bonus}점.` : ''}${power ? ' 강한 공 덤 2점.' : ''}`;
  st.hitCell = hit;
  return { g:'tgt', k, pts: base + bonus + power, goal, hit, d, streak: st.streak, text };
}
function mg2TgtPick(pi, via){
  const st = MG.st, p = mg2TgtP(pi, st.goal, st.pow);
  const hit = Math.random() < p ? st.goal : mg2CellAt(st.goal, Math.random() < 0.7 ? 1 : 2);
  mgAfter(mg2TgtRes(st.goal, hit, st.pow, false, MG2_PIT[pi].name), via);
}
function mg2TgtStart(){
  if(MG2.run) return;
  const st = MG.st, fast = mgFast(), now = performance.now(), sc = fast ? 0.35 : 1;
  const P = [1.5, 1.2, 0.95][st.lvl] * sc * 1000, gx = (st.goal[0] + 0.5) / 3, gy = 1 - (st.goal[1] + 0.5) / 3;
  const run = MG2.run = { g:'tgt', stage:'ref', done:false, timers:[], nodes:[], P, off: Math.random() * 2, goal: st.goal, sAt:0, startAt: now + 30, lock:0 };
  const refAt = now + 30, sweepAt = refAt + (fast ? 400 : 1100);
  mg2Snd(run, refAt, (c, t) => [mg2Ping(c, t, mg2XPan(gx), mg2XFreq(gx), 0.28, 0.32, 'sine'), mg2Ping(c, t + 0.45, mg2XPan(gx), mg2XFreq(gx), 0.28, 0.32, 'sine')]);
  mg2TgtSweep(run, 'col', sweepAt, st);
  st.phase = 'live';
  rerender();
}
// 한 방향 소리 시작: 두 바퀴 동안 오감. 그 사이 안 누르면 놓친 것
function mg2TgtSweep(run, stage, at, st){
  run.stage = 'wait'; run.next = stage; run.sAt = at; run.off = Math.random() * 2; run.lock = at + 250;
  const dur = run.P * 2.5;
  mg2Snd(run, at, (c, t) => { const o = [], n = Math.floor(dur / 100);
    for(let k = 0; k <= n; k++){ const x = mg2Tri((k * 100) / run.P + run.off);
      if(stage === 'col') o.push(mg2Ping(c, t + k * 0.1, mg2XPan(x), mg2XFreq(x), 0.09, 0.22));
      else o.push(mg2Ping(c, t + k * 0.1, 0, mg2YFreq(x), 0.09, 0.14, 'square')); }
    return o; });
  run.timers.push(setTimeout(() => { if(MG2.run !== run || run.done) return; run.stage = stage; run.stageT = performance.now(); mg2Refresh(); }, Math.max(0, at - performance.now())));
  run.timers.push(setTimeout(() => { if(MG2.run === run && !run.done && run.stage === stage) mg2TgtEnd(run, stage === 'col' ? null : run.col, null); }, Math.max(0, at - performance.now()) + dur + 120));
}
const mg2Refresh = () => { if(UI.make === mgPlay && UI.S) try{ rerender(); }catch(e){} };
function mg2Tap(){
  const r = MG2.run; if(!r || r.done) return;
  if(UI.make !== mgPlay){ mgStop(); return; }
  if(r.g === 'fly'){ mg2Catch(); return; }
  if(r.g !== 'tgt') return;
  const now = performance.now();
  if(r.stage !== 'col' && r.stage !== 'row') return;
  if(now < r.lock) return;
  const x = mg2Tri((now - r.sAt) / r.P + r.off);
  if(r.stage === 'col'){
    r.col = x < 1 / 3 ? 0 : x < 2 / 3 ? 1 : 2;
    r.x = x; r.timers.forEach(clearTimeout); r.timers = []; mg2Kill();
    mg2Snd(r, now, (c, t) => [mg2Ping(c, t, mg2XPan((r.col + 0.5) / 3), mg2XFreq((r.col + 0.5) / 3), 0.16, 0.3, 'sine')]);
    const st = MG.st, at = now + (mgFast() ? 300 : 900);
    mg2Snd(r, now + 200, (c, t) => { const y = 1 - (st.goal[1] + 0.5) / 3; return [mg2Ping(c, t, 0, mg2YFreq(y), 0.28, 0.2, 'square'), mg2Ping(c, t + 0.45, 0, mg2YFreq(y), 0.28, 0.2, 'square')]; });
    mg2TgtSweep(r, 'row', at, st);
    return;
  }
  const y = x, row = y > 2 / 3 ? 0 : y > 1 / 3 ? 1 : 2;
  mg2TgtEnd(r, r.col, row);
}
function mg2TgtEnd(run, col, row){
  if(run.done) return;
  run.done = true; run.timers.forEach(clearTimeout); mg2Kill(); MG2.run = null;
  const st = MG.st; if(!st || UI.make !== mgPlay) return;
  if(col == null || row == null){
    st.streak = 0;
    mgAfter({ g:'tgt', k:'out', pts:0, goal: st.goal, hit:null, d:9, streak:0, text:`${col == null ? '가로' : '세로'} 소리에서 누르지 않았습니다. 목표 ${mg2Cell(st.goal[0], st.goal[1])}를 놓쳤습니다.` });
    return;
  }
  mgAfter(mg2TgtRes(st.goal, [col, row], 1, true, ''));
}

/* ---------- 뜬공 ---------- */
// 공이 뜨는 소리: 왼쪽·오른쪽 귀(스테레오)가 떨어질 곳으로 서서히 옮겨 가고, 음 높이도 처음 자리에서 떨어질 자리로 옮겨 감
function mg2FlySound(run, t0, c0, r0, lc, lr, hang, demo){
  mg2Snd(run, t0, (c, t) => {
    const nodes = [], o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null, d = hang / 1000;
    SOUNDS.bat(c, t);
    const s = t + 0.12;
    o.type = 'sine'; o.frequency.setValueAtTime(mg2FFreq(r0), s); o.frequency.linearRampToValueAtTime(mg2FFreq(lr), s + d - 0.12);
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.28, s + d * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, s + d - 0.1);
    o.connect(g);
    if(p){ p.pan.setValueAtTime(mg2Clamp(c0 * 0.9), s); p.pan.linearRampToValueAtTime(mg2Clamp(lc * 0.9), s + d - 0.12); g.connect(p); p.connect(c.destination); } else g.connect(c.destination);
    o.start(s); o.stop(s + d + 0.05); nodes.push(o);
    if(demo){ [-0.45, -0.3, -0.15].forEach(k => MG_SND.tick(c, t + d + k)); MG_SND.beat(c, t + d); }
    return nodes;
  });
}
function mg2FlyStart(){
  if(MG2.run) return;
  const st = MG.st, f = st.fl, fast = mgFast(), sc = fast ? 0.3 : 1, now = performance.now();
  const hang = Math.round(f.hang * sc), t0 = now + (fast ? 150 : 900), T = t0 + hang;
  const run = MG2.run = { g:'fly', t0, T, hang, done:false, timers:[], nodes:[], pos:{ c:0, r:0 }, fl: f };
  st.pos = run.pos;
  if(f.wc || f.wr){
    const wp = f.wc ? f.wc * 0.9 : 0;
    mg2Snd(run, now + 60, (c, t) => [mg2Wind(c, t, wp, 0.7, f.wr < 0 ? 0.6 : f.wr > 0 ? 1.6 : 1)]);   // 공이 밀려 가는 쪽에서 들림. 앞으로 미는 바람은 낮게, 뒤로 미는 바람은 높게
  }
  mg2FlySound(run, t0, f.c0, f.r0, f.lc, f.lr, hang, false);
  [-450, -300, -150].forEach(k => mg2Snd(run, T + k * sc, (c, t) => { MG_SND.tick(c, t); return []; }));
  mg2Snd(run, T, (c, t) => { MG_SND.beat(c, t); return []; });
  run.timers.push(setTimeout(() => mg2FlyEnd(run, null), T - now + (fast ? 250 : 450)));
  st.phase = 'live';
  rerender();
}
function mg2Move(dc, dr){
  const r = MG2.run; if(!r || r.done || r.g !== 'fly') return;
  const nc = mg2Clamp(r.pos.c + dc), nr = mg2Clamp(r.pos.r + dr);
  if(nc === r.pos.c && nr === r.pos.r){ mg2Snd(r, performance.now(), (c, t) => { MG_SND.bump(c, t); return []; }); return; }
  r.pos.c = nc; r.pos.r = nr;
  mg2Snd(r, performance.now(), (c, t) => [mg2Ping(c, t, nc * 0.9, mg2FFreq(nr), 0.1, 0.22, 'square')]);
  if(SET.vib && navigator.vibrate) try{ navigator.vibrate(15); }catch(e){}
}
function mg2Catch(){
  const r = MG2.run; if(!r || r.done || r.g !== 'fly') return;
  const e = (performance.now() - r.T) / 1000;
  if(e < -0.7) return;
  mg2FlyEnd(r, e);
}
function mg2FlyEnd(run, e){
  if(run.done) return;
  run.done = true; run.timers.forEach(clearTimeout); mg2Kill(); MG2.run = null;
  const st = MG.st; if(!st || UI.make !== mgPlay) return;
  mgAfter(mg2FlyRes(st.fl, run.pos, e, true));
}
function mg2FlyRes(f, pos, e, timed){
  const dist = Math.abs(pos.c - f.lc) + Math.abs(pos.r - f.lr), land = MG2_FNAME(f.lc, f.lr), me = MG2_FNAME(pos.c, pos.r), tol = 0.22 * mgTol();
  const wind = mg2WindDir(f) ? ` 바람이 ${mg2WindDir(f)}으로 불어 공이 밀렸습니다.` : '';
  const tm = timed && e != null ? ` 타이밍 ${mgSec(e * 1000)}초 ${e < 0 ? '빠름' : '늦음'}.` : '';
  if(e == null) return { g:'fly', lc:f.lc, lr:f.lr, k:'out', pts:0, land, text:`공은 ${land}에 떨어졌습니다.${wind} 잡지 못했습니다.` };
  if(dist === 0 && Math.abs(e) <= tol){ const top = Math.abs(e) <= 0.08 * mgTol(); return { g:'fly', lc:f.lc, lr:f.lr, k:'safe', pts: top ? 12 : 10, land, text:`${land}에서 ${top ? '정확히 ' : ''}잡았습니다!${wind}` }; }
  if(dist === 1 && Math.abs(e) <= tol + 0.05) return { g:'fly', lc:f.lc, lr:f.lr, k:'good', pts:4, land, text:`한 칸 옆(${me})에서 몸을 날려 잡았습니다. 공은 ${land}.${wind}${tm}` };
  return { g:'fly', lc:f.lc, lr:f.lr, k:'out', pts:0, land, text: dist ? `공은 ${land}에 떨어졌고 나는 ${me}에 있었습니다.${wind}` : `자리는 맞았지만 타이밍이 ${e < 0 ? '너무 빨랐습니다' : '너무 늦었습니다'}.${tm}` };
}
function mg2FlyPick(c, r, via){
  const st = MG.st, f = st.fl, dist = Math.abs(c - f.lc) + Math.abs(r - f.lr), x = Math.random();
  let k = 'out', pts = 0;
  if(dist === 0 && x < 0.9){ k = 'safe'; pts = 10; } else if(dist <= 1 && x < (dist === 0 ? 1 : 0.45)){ k = 'good'; pts = 4; }
  const land = MG2_FNAME(f.lc, f.lr), me = MG2_FNAME(c, r), wind = mg2WindDir(f) ? ` 바람이 ${mg2WindDir(f)}으로 불어 공이 밀렸습니다.` : '';
  const text = k === 'safe' ? `${land}에서 잡았습니다!${wind}` : k === 'good' ? `${me}에서 달려가 몸을 날려 잡았습니다. 공은 ${land}.${wind}` : `공은 ${land}에 떨어졌고 나는 ${me}로 갔습니다.${wind}`;
  mgAfter({ g:'fly', lc:f.lc, lr:f.lr, k, pts, land, text }, via);
}
function mg2Abort(via){
  const st = MG.st; mgStop();
  if(!st) return;
  st.phase = 'ready'; st.sub = null;
  go(mgPlay, via, ['멈췄습니다. 이번 공은 세지 않습니다.']);
}
document.addEventListener('keydown', e => {
  const r = MG2.run; if(!r || r.done || UI.make !== mgPlay) return;
  if(e.ctrlKey || e.metaKey || e.altKey || (typeof dlgOpen === 'function' && dlgOpen())) return;
  const stop = ['Escape', '.', 'Backspace'].includes(e.key) || e.code === 'NumpadDecimal';
  const mv = { '4':[-1, 0], ArrowLeft:[-1, 0], '6':[1, 0], ArrowRight:[1, 0], '8':[0, -1], ArrowUp:[0, -1], '2':[0, 1], ArrowDown:[0, 1] }[e.key];
  const tap = /^[0-9]$/.test(e.key) || e.key === ' ' || e.key === 'Enter' || /^Numpad/.test(e.code || '');
  if(!stop && !tap && !mv) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if(e.repeat) return;
  if(stop){ mg2Abort('key'); return; }
  if(r.g === 'fly'){ if(mv) mg2Move(mv[0], mv[1]); else mg2Catch(); return; }
  mg2Tap();
}, true);
document.addEventListener('pointerdown', e => {
  const r = MG2.run; if(!r || r.done || !VIEW.gfx || UI.make !== mgPlay) return;
  const t = e.target.closest && e.target.closest('[data-mg2]'); if(!t) return;
  e.preventDefault();
  const k = t.dataset.mg2;
  if(k === 'tap') mg2Tap(); else if(k === 'catch') mg2Catch(); else if(k === 'mv') mg2Move(+t.dataset.dc, +t.dataset.dr);
}, true);

/* ---------- 퀴즈 ---------- */
function mg2Shuffle(a){ for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// 10문제: 초급 3·중급 4·고급 3. 최근 푼 문제(bb_mini._q)는 뒤로 미룸
function mg2QuizPick(){
  const all = mgRecs(), recent = Array.isArray(all._q) ? all._q : [], out = [];
  [3, 4, 3].forEach((n, lvl) => {
    const ids = MG2_BANK.map((_, i) => i).filter(i => MG2_BANK[i][0] === lvl);
    const fresh = mg2Shuffle(ids.filter(i => !recent.includes(i))), old = ids.filter(i => recent.includes(i)).sort((a, b) => recent.indexOf(a) - recent.indexOf(b));
    fresh.concat(old).slice(0, n).forEach(i => out.push(i));
  });
  return out.map(i => { const b = MG2_BANK[i], o = mg2Shuffle(b.slice(2, 6).map((t, k) => ({ t, ok: k === 0 })));
    return { id: i, lvl: b[0], q: b[1], o: o.map(x => x.t), ans: o.findIndex(x => x.ok), why: b[6] }; });
}
function mg2QuizAnswer(i, via){
  const st = MG.st, q = st.q, ok = i === q.ans;
  const all = mgRecs(), rec = (Array.isArray(all._q) ? all._q : []).filter(x => x !== q.id); rec.push(q.id); all._q = rec.slice(-60); ls.set('bb_mini', all);
  mgAfter({ g:'quiz', k: ok ? 'safe' : 'out', pts: ok ? 10 : 0, id: q.id, picked:i, text:`${ok ? '정답!' : `아쉽습니다. 정답은 ${q.ans + 1}번 ${q.o[q.ans]}.`} ${q.why}` }, via);
}

/* ---------- 문제 은행 ----------
   [등급(0 초급·1 중급·2 고급), 질문, 정답, 오답, 오답, 오답, 풀이 한 줄]. 정답 자리는 판마다 섞음. 규칙·용어·계산 중심(해마다 바뀌는 기록·실존 선수·논란은 넣지 않음) */
const MG2_BANK = [
  // ----- 초급 -----
  [0, '야구에서 한 팀이 수비를 설 때 필드에 서는 선수는 투수·포수를 포함해 모두 몇 명일까요?', '9명', '7명', '10명', '11명', '투수, 포수, 내야수 4명, 외야수 3명으로 9명이 수비에 섭니다.'],
  [0, '공격 팀이 한 이닝에서 아웃을 몇 개 당하면 공격과 수비가 바뀔까요?', '3개', '2개', '4개', '5개', '아웃 3개로 공격이 끝나고 공수가 바뀝니다.'],
  [0, '한 타자가 스트라이크를 몇 개 당하면 삼진 아웃이 될까요?', '3개', '2개', '4개', '5개', '스트라이크 3개면 삼진 아웃입니다.'],
  [0, '볼넷(포볼)으로 타자가 1루에 걸어 나가려면 볼이 몇 개 필요할까요?', '4개', '3개', '5개', '6개', '볼 4개면 볼넷으로 1루에 나갑니다.'],
  [0, '타구가 담장을 넘어가 페어 지역에 떨어지면 무엇일까요?', '홈런', '2루타', '파울', '인필드 플라이', '페어 지역에서 담장을 직접 넘기면 홈런이고 타자와 주자 모두 홈을 밟습니다.'],
  [0, '정식 야구 경기는 보통 몇 회까지 할까요?', '9회', '7회', '10회', '12회', '정규 경기는 9회까지 합니다.'],
  [0, '공격 팀의 선수가 한 번 돌아 홈 플레이트를 밟으면 몇 점일까요?', '1점', '2점', '3점', '0점', '주자가 홈을 밟을 때마다 1점입니다.'],
  [0, '야구장에서 주자가 베이스를 도는 방향은 어느 쪽일까요?', '반시계 방향', '시계 방향', '정해져 있지 않다', '3루에서 1루로', '1루, 2루, 3루, 홈 순서로 반시계 방향으로 돕니다.'],
  [0, '타자가 친 공을 수비수가 땅에 닿기 전에 잡으면 어떻게 될까요?', '타자가 아웃', '타자는 1루로 간다', '파울이 된다', '무효가 된다', '떠서 날아간 공을 땅에 닿기 전에 잡으면 뜬공(플라이) 아웃입니다.'],
  [0, '타자가 1루까지만 가는 안타를 무엇이라고 할까요?', '단타(1루타)', '2루타', '번트', '희생타', '1루까지 가는 안타가 단타입니다.'],
  [0, '2루까지 갈 수 있는 안타를 무엇이라고 할까요?', '2루타', '단타', '3루타', '내야 안타', '타자가 2루까지 가면 2루타입니다.'],
  [0, '포수는 어디에 앉아 있을까요?', '홈 플레이트 뒤', '1루 옆', '마운드 위', '2루 뒤', '포수는 홈 플레이트 뒤에서 투수의 공을 받습니다.'],
  [0, '투수가 서서 공을 던지는 약간 높은 흙 언덕을 무엇이라고 할까요?', '마운드', '더그아웃', '불펜', '배터 박스', '마운드 위 투수판을 밟고 공을 던집니다.'],
  [0, '주자가 다음 베이스까지 달리다 태그나 송구에 잡히지 않고 도착한 것을 무엇이라고 할까요?', '세이프', '아웃', '파울', '볼', '베이스에 먼저 닿으면 세이프입니다.'],
  [0, '공을 휘두르지 않고 방망이를 내밀어 맞히기만 하는 타격을 무엇이라고 할까요?', '번트', '스윙', '도루', '보크', '번트는 방망이를 휘두르지 않고 공에 갖다 대는 타격입니다.'],
  [0, '투수가 던지는 틈에 주자가 다음 베이스로 달려가는 것을 무엇이라고 할까요?', '도루', '번트', '희생플라이', '포일', '도루는 투수가 던지는 틈에 다음 베이스를 훔치는 것입니다.'],
  [0, '경기를 처음부터 던지기 시작하는 투수를 무엇이라고 할까요?', '선발 투수', '마무리 투수', '대타', '포수', '경기를 시작하는 투수가 선발 투수입니다.'],
  [0, '경기 마지막에 나와 리드를 지키는 투수를 보통 무엇이라고 부를까요?', '마무리 투수', '선발 투수', '대주자', '지명타자', '9회에 팀의 승리를 지키는 투수가 마무리 투수입니다.'],
  [0, '한 번의 수비로 아웃 2개를 잡는 것을 무엇이라고 할까요?', '병살(더블플레이)', '삼중살', '희생번트', '도루', '한 번의 플레이로 아웃 두 개를 잡으면 병살입니다.'],
  [0, '1루, 2루, 3루에 모두 주자가 있는 상황을 무엇이라고 할까요?', '만루', '무사', '풀카운트', '완봉', '세 베이스 모두 주자가 있으면 만루입니다.'],
  [0, '타자가 칠 때 서는 자리를 무엇이라고 할까요?', '타석(배터 박스)', '마운드', '불펜', '파울 지역', '타자는 홈 플레이트 옆 타석에 섭니다.'],
  [0, '야구에서 "K"는 보통 무엇을 나타내는 기호일까요?', '삼진', '안타', '홈런', '볼넷', '스코어북에서 삼진을 K로 적습니다.'],
  [0, '주자 없이 타자가 홈런을 치면 몇 점일까요?', '1점', '2점', '4점', '0점', '타자 본인만 홈을 밟으니 1점입니다.'],
  [0, '주자가 3명 있는 만루에서 홈런이 나오면 몇 점일까요?', '4점', '3점', '2점', '1점', '주자 3명과 타자 모두 홈을 밟아 4점입니다.'],
  [0, '야구에서 "대타"는 무슨 뜻일까요?', '원래 타자 대신 나온 타자', '대신 달리는 주자', '대신 던지는 투수', '대신 보는 심판', '타석에 설 선수 대신 다른 타자가 나오는 것이 대타입니다.'],
  [0, '야구에서 "대주자"는 무슨 뜻일까요?', '주자 대신 달리는 선수', '타자 대신 치는 선수', '투수 대신 던지는 선수', '심판 대신 보는 선수', '이미 나간 주자 대신 빠른 선수가 달리는 것이 대주자입니다.'],
  [0, '투수가 던진 공이 스트라이크존을 지나갔는데 타자가 치지 않으면 어떻게 판정할까요?', '스트라이크', '볼', '파울', '데드볼', '스트라이크존을 지나면 치지 않아도 스트라이크입니다.'],
  [0, '투수가 던진 공이 스트라이크존을 벗어나고 타자도 치지 않으면 무엇일까요?', '볼', '스트라이크', '아웃', '파울', '존을 벗어나 치지 않은 공은 볼입니다.'],
  [0, '타자가 친 공이 파울 선 밖에 떨어지면 무엇이라고 할까요?', '파울', '안타', '홈런', '볼', '파울 선 밖에 떨어진 타구는 파울입니다.'],
  [0, '외야수는 모두 몇 명일까요?', '3명', '2명', '4명', '5명', '좌익수, 중견수, 우익수 3명입니다.'],
  [0, '내야수는 투수와 포수를 빼고 몇 명일까요?', '4명', '3명', '5명', '6명', '1루수, 2루수, 3루수, 유격수 4명입니다.'],
  [0, '2루와 3루 사이를 지키는 내야수는 누구일까요?', '유격수', '1루수', '포수', '중견수', '유격수는 2루와 3루 사이를 지킵니다.'],
  [0, '투수가 던진 공에 타자가 몸을 맞으면 어떻게 될까요(타자가 피하려고 했다면)?', '1루로 걸어 나간다', '아웃이 된다', '다시 던진다', '스트라이크', '몸에 맞는 공이면 타자는 1루로 나갑니다.'],
  [0, '한 이닝에서 각 팀은 공격과 수비를 몇 번씩 할까요?', '공격 1번, 수비 1번', '공격 2번, 수비 1번', '공격 1번, 수비 2번', '공격 3번, 수비 3번', '한 이닝에 각 팀이 공격 한 번(초 또는 말), 수비 한 번을 합니다.'],
  [0, '이닝의 "초"에는 어느 팀이 공격할까요?', '원정 팀', '홈 팀', '심판', '두 팀이 같이', '초에는 원정 팀이, 말에는 홈 팀이 공격합니다.'],
  [0, '이닝의 "말"에는 어느 팀이 공격할까요?', '홈 팀', '원정 팀', '두 팀이 같이', '정하지 않는다', '말에는 홈 팀이 공격합니다.'],
  [0, '만루에서 볼넷이 나오면 어떻게 될까요?', '3루 주자가 홈에 들어와 1점', '점수가 없다', '타자가 아웃', '모두 1루로', '밀려서 3루 주자가 홈으로 들어와 1점을 얻습니다(밀어내기).'],
  [0, '한 경기에서 한 명의 투수가 끝까지 던져 상대에게 1점도 안 주고 이기는 것을 무엇이라고 할까요?', '완봉승', '노히트', '퍼펙트', '세이브', '혼자 던져 무득점으로 이기면 완봉승입니다.'],
  [0, '야구에서 "타점"은 무엇을 나타낼까요?', '타자 덕분에 들어온 점수', '타자가 친 공의 수', '안타 수', '삼진 수', '타자의 타격으로 주자가 들어올 때 타점을 얻습니다.'],
  [0, '투수의 기록 "승"은 무엇일까요?', '이긴 팀의 투수 승리', '던진 공의 수', '볼넷의 수', '삼진의 수', '팀이 이길 때 책임이 인정된 투수에게 승리가 주어집니다.'],
  [0, '야구장에서 홈 플레이트의 모양은 어떨까요?', '오각형', '사각형', '삼각형', '원', '홈 플레이트는 오각형입니다.'],
  [0, '지명타자(DH)는 무슨 일을 할까요?', '투수 대신 타석에 서서 타격만 한다', '수비만 한다', '포수 대신 던진다', '심판을 돕는다', '지명타자는 수비를 하지 않고 타격만 합니다.'],
  [0, '야구에서 "안타"는 무엇일까요?', '수비의 실책 없이 타자가 베이스에 나간 타격', '삼진', '볼넷', '병살', '타자가 쳐서 수비가 잡지 못하고 베이스에 나가면 안타입니다.'],
  [0, '타자가 3루까지 가는 안타를 무엇이라고 할까요?', '3루타', '2루타', '단타', '홈런', '3루까지 가면 3루타입니다.'],
  [0, '수비수가 공을 잡고 주자가 가려는 베이스를 먼저 밟는 아웃을 무엇이라고 할까요?', '포스 아웃', '태그 아웃', '플라이 아웃', '삼진 아웃', '강제로 진루해야 하는 주자를 공보다 늦게 도착시키면 포스 아웃입니다.'],
  [0, '타자가 친 땅볼을 야수가 잡아 1루에 던졌는데, 공이 도착하기 전에 타자가 1루를 밟았다면 어떻게 될까요?', '세이프', '아웃', '파울', '무효', '공보다 타자가 먼저 1루에 닿으면 세이프입니다.'],
  [0, '베이스에서 떨어져 있는 주자를, 공을 든 수비수가 글러브로 터치하면 어떻게 될까요?', '태그 아웃', '세이프', '파울', '볼', '공을 든 글러브로 주자를 터치하면 태그 아웃입니다.'],
  [0, '야구에서 베이스는 홈 플레이트까지 포함해 모두 몇 개일까요?', '4개', '3개', '5개', '6개', '1루, 2루, 3루와 홈 플레이트로 4개입니다.'],
  [0, '타자들이 치는 순서를 무엇이라고 할까요?', '타순(타선)', '투구 순서', '수비 순서', '입장 순서', '타자가 타석에 서는 순서를 타순이라고 합니다.'],
  [0, '홈런을 가장 많이 친 선수에게 주어지는 타이틀 이름은 무엇일까요?', '홈런왕', '타격왕', '도루왕', '다승왕', '시즌 홈런 1위에게 홈런왕 타이틀을 줍니다.'],
  [0, '불펜은 무엇을 하는 곳일까요?', '투수들이 몸을 푸는 곳', '관중이 앉는 곳', '심판이 쉬는 곳', '타자가 서는 곳', '불펜에서 대기하는 투수들이 몸을 풀다가 경기에 나갑니다.'],
  [0, '더그아웃은 어떤 곳일까요?', '선수와 감독이 대기하는 곳', '투수가 서는 곳', '포수가 앉는 곳', '심판이 서는 곳', '더그아웃은 경기 중 선수와 코치가 대기하는 곳입니다.'],
  [0, '투수가 주자를 아웃시키려고 베이스로 던지는 공을 무엇이라고 할까요?', '견제구', '폭투', '번트', '희생타', '주자의 도루나 리드를 막으려고 베이스로 던지는 공이 견제구입니다.'],
  // ----- 중급 -----
  [1, '20타수 5안타를 친 타자의 타율은 얼마일까요?', '2할 5푼(0.250)', '2할(0.200)', '3할(0.300)', '2할 2푼 5리', '타율은 안타÷타수이고 5÷20은 0.250입니다.'],
  [1, '볼넷은 타수에 들어갈까요?', '들어가지 않는다', '들어간다', '2개당 1타수', '경우에 따라 다르다', '볼넷은 타수에 넣지 않습니다.'],
  [1, '타수에서 빠지는 것은 다음 중 무엇일까요?', '희생플라이', '삼진', '땅볼 아웃', '뜬공 아웃', '볼넷·몸에 맞는 공·희생번트·희생플라이는 타수에서 뺍니다.'],
  [1, '출루율에 들어가지 않는 것은 무엇일까요?', '실책으로 나간 것', '안타', '볼넷', '몸에 맞는 공', '출루율은 안타·볼넷·몸에 맞는 공으로 나간 비율이고 실책 출루는 넣지 않습니다.'],
  [1, '장타율은 무엇을 무엇으로 나눈 값일까요?', '총 루타 ÷ 타수', '안타 ÷ 타수', '홈런 ÷ 안타', '타점 ÷ 경기 수', '장타율은 총 루타를 타수로 나눕니다.'],
  [1, 'OPS는 무엇을 더한 값일까요?', '출루율 + 장타율', '타율 + 출루율', '타율 + 장타율', '안타 + 홈런', 'OPS는 출루율과 장타율을 더한 것입니다.'],
  [1, '평균자책점(ERA)은 어떻게 계산할까요?', '9이닝당 자책점', '1이닝당 삼진', '승리 수 ÷ 패배 수', '피안타 ÷ 이닝', '자책점×9÷이닝으로 9이닝당 자책점입니다.'],
  [1, '투수가 아웃을 20개 잡았다면 던진 이닝은 얼마일까요?', '6과 3분의 2이닝', '6이닝', '7이닝', '6과 3분의 1이닝', '아웃 3개가 1이닝이라 20개는 6이닝 + 아웃 2개입니다.'],
  [1, '한 타자가 단타 2개, 2루타 1개, 홈런 1개를 쳤다면 총 루타는 몇 개일까요?', '8', '5', '6', '9', '1+1+2+4 = 8루타입니다.'],
  [1, '인필드 플라이는 어떤 경우에 선언될까요?', '주자 1·2루 또는 만루에서 아웃이 2개 미만일 때 내야 뜬공이 나왔을 때', '주자가 없을 때 외야 뜬공', '2아웃 주자 3루', '번트가 파울이 났을 때', '주자가 1·2루 또는 만루이고 무사·1사일 때 쉽게 잡을 내야 뜬공이면 타자가 자동 아웃입니다.'],
  [1, '인필드 플라이가 선언되면 타자는 어떻게 될까요?', '공이 잡히든 말든 아웃', '1루로 간다', '다시 친다', '볼로 센다', '인필드 플라이 선언 시 공을 놓쳐도 타자는 아웃입니다.'],
  [1, '보크(Balk)는 무엇일까요?', '주자가 있을 때 투수가 규정에 어긋나는 동작을 한 것', '포수가 공을 놓친 것', '타자가 방망이를 던진 것', '주자가 일찍 뛴 것', '주자가 있을 때 투수의 부정한 투구 동작이 보크입니다.'],
  [1, '보크가 선언되면 주자는 어떻게 될까요?', '모두 한 베이스씩 진루한다', '모두 아웃', '그대로 있다', '모두 홈으로', '보크가 선언되면 모든 주자가 한 베이스씩 나아갑니다.'],
  [1, '폭투와 포일의 차이는 무엇일까요?', '폭투는 투수 책임, 포일은 포수 책임', '폭투는 포수 책임, 포일은 투수 책임', '둘 다 타자 책임', '같은 말이다', '받을 수 없는 투구는 폭투, 받을 수 있는데 놓치면 포일입니다.'],
  [1, '투수가 던진 공이 포수의 뒤로 빠졌는데 투수 탓으로 기록되는 경우를 무엇이라 할까요?', '폭투', '포일', '실책', '보크', '투수가 잘못 던져 포수가 잡기 어려운 공은 폭투로 기록합니다.'],
  [1, '2아웃에서 3스트라이크째 공을 포수가 놓쳤다면 타자는 어떻게 할 수 있을까요?', '1루로 뛸 수 있다', '무조건 아웃', '2루로 간다', '다시 친다', '2아웃이면 낫아웃으로 1루로 뛸 수 있고, 먼저 1루에 닿으면 세이프입니다.'],
  [1, '희생플라이로 인정되려면 무엇이 필요할까요?', '뜬공을 잡혔지만 3루 주자가 홈에 들어와 득점', '땅볼로 득점', '번트로 득점', '삼진으로 득점', '뜬공이 잡힌 뒤 주자가 태그업해 득점하면 희생플라이입니다.'],
  [1, '태그업은 무엇일까요?', '뜬공이 잡힌 뒤 원래 베이스를 밟고 있다 다음 베이스로 달리는 것', '주자가 일부러 아웃되는 것', '타자가 번트를 대는 것', '투수가 견제하는 것', '뜬공이 잡힌 순간 베이스에 닿아 있던 주자는 공이 잡힌 뒤 진루할 수 있습니다.'],
  [1, '노히트 노런은 무엇일까요?', '안타와 점수를 하나도 주지 않고 이긴 경기', '볼넷을 하나도 주지 않은 경기', '삼진 27개', '무실점이지만 안타는 허용', '안타와 점수 없이 끝내는 것으로, 볼넷이나 실책으로 나간 주자는 있어도 됩니다.'],
  [1, '퍼펙트 게임은 무엇일까요?', '상대 타자를 한 명도 출루시키지 않은 경기', '안타만 허용하지 않은 경기', '삼진만 9개', '실책 없이 끝낸 경기', '9이닝 동안 27명 연속 아웃으로 한 명도 출루시키지 않는 것입니다.'],
  [1, '사이클링 히트는 무엇일까요?', '한 경기에서 단타·2루타·3루타·홈런을 모두 친 것', '한 경기 홈런 3개', '한 경기 4안타', '연속 4경기 안타', '한 선수가 한 경기에서 네 종류의 안타를 모두 치는 것입니다.'],
  [1, '3루 주자가 홈으로 뛰고 타자가 번트를 대는 작전을 무엇이라고 할까요?', '스퀴즈 번트', '히트 앤드 런', '더블 스틸', '희생플라이', '스퀴즈 번트는 3루 주자를 번트로 홈에 불러들이는 작전입니다.'],
  [1, '히트 앤드 런 작전은 무엇일까요?', '주자가 출발하고 타자는 공을 치려는 작전', '타자가 번트하는 작전', '투수가 고의사구를 주는 작전', '두 명이 동시에 도루하는 작전', '주자가 먼저 뛰고 타자가 어떻게든 공을 쳐서 진루를 돕는 작전입니다.'],
  [1, '고의사구는 어떤 것일까요?', '수비 쪽이 일부러 타자에게 볼넷을 주는 것', '투수 실수로 볼넷', '타자의 요청', '심판의 판정 실수', '수비 쪽이 일부러 타자를 1루로 보내는 것입니다. 요즘은 공을 던지지 않고 신호만 해도 됩니다.'],
  [1, '실책(에러)은 무엇일까요?', '정상 수비였다면 잡을 수 있던 플레이를 놓쳐 주자가 살아남은 것', '타자가 삼진당한 것', '투수가 안타를 맞은 것', '주자가 도루한 것', '평범한 수비를 못 해 타자나 주자가 베이스에 나가면 실책입니다.'],
  [1, '야수 선택은 어떤 상황일까요?', '타구를 잡은 야수가 다른 주자를 잡으려다 타자 주자를 살려 준 것', '타자가 삼진당한 것', '주자가 도루에 성공한 것', '투수가 보크를 한 것', '타자를 아웃시킬 수 있었지만 다른 주자를 노려 타자가 살아남으면 야수 선택으로 기록합니다.'],
  [1, '포수의 포지션 번호는 몇 번일까요?', '2번', '1번', '3번', '4번', '투수 1, 포수 2, 1루수 3, 2루수 4, 3루수 5, 유격수 6, 좌익수 7, 중견수 8, 우익수 9입니다.'],
  [1, '스코어북의 "6-4-3"은 누구에게 누구로 이어진 플레이일까요?', '유격수 → 2루수 → 1루수', '유격수 → 3루수 → 1루수', '3루수 → 2루수 → 1루수', '중견수 → 2루수 → 1루수', '6번 유격수, 4번 2루수, 3번 1루수이므로 보통 병살 플레이입니다.'],
  [1, '스코어북에서 숫자 8은 어느 포지션일까요?', '중견수', '좌익수', '우익수', '유격수', '8번은 중견수입니다.'],
  [1, '스코어북에서 숫자 5는 어느 포지션일까요?', '3루수', '유격수', '2루수', '1루수', '5번은 3루수입니다.'],
  [1, '한 경기에서 투수가 승리 투수가 되려면 선발 투수는 보통 최소 몇 회를 던져야 할까요(9이닝 경기)?', '5회', '3회', '7회', '9회', '선발 투수는 5이닝 이상 던지고 팀이 앞선 채 이겨야 승리 투수가 될 수 있습니다.'],
  [1, '퀄리티 스타트의 기준은 무엇일까요?', '선발 투수가 6이닝 이상 던지고 3자책점 이하', '9이닝 완투', '5이닝 무실점', '삼진 10개 이상', '선발 투수가 6이닝 이상, 자책점 3점 이하이면 퀄리티 스타트입니다.'],
  [1, '투수판에서 홈 플레이트까지 거리는 약 몇 미터일까요?', '18.44미터', '12미터', '25미터', '30미터', '투수판에서 홈 플레이트까지 거리는 18.44미터(60피트 6인치)입니다.'],
  [1, '베이스 사이의 거리는 약 몇 미터일까요?', '27.4미터', '18.4미터', '35미터', '20미터', '한 베이스에서 다음 베이스까지는 90피트로 약 27.4미터입니다.'],
  [1, '땅볼 병살타가 나오는 사이 3루 주자가 홈을 밟았을 때 타점은 어떻게 될까요?', '타점이 인정되지 않는다', '1타점', '2타점', '3타점', '땅볼 병살타일 때 득점은 타점으로 기록하지 않습니다.'],
  [1, '야구에서 "라인드라이브"는 어떤 타구일까요?', '땅과 거의 평행하게 빠르게 날아가는 타구', '높이 뜬 타구', '굴러가는 타구', '파울 지역으로 가는 타구', '낮고 빠르게 직선으로 날아가는 타구입니다.'],
  [1, '볼카운트 3볼 2스트라이크 상황을 무엇이라고 부를까요?', '풀카운트', '노카운트', '만루', '타이브레이크', '3볼 2스트라이크가 풀카운트입니다.'],
  [1, '볼카운트는 보통 어떤 순서로 말할까요?', '볼 먼저, 스트라이크 다음', '스트라이크 먼저', '아웃 먼저', '이닝 먼저', '야구에서는 볼-스트라이크 순서로 말합니다.'],
  [1, '아웃 카운트 없이 진행하는 상태를 무엇이라고 부를까요?', '무사', '1사', '2사', '만사', '아웃이 하나도 없는 상태가 무사입니다.'],
  [1, '2루 주자와 1루 주자가 동시에 다음 베이스로 달리는 작전을 무엇이라고 할까요?', '더블 스틸', '스퀴즈', '번트 앤드 런', '고의사구', '두 명이 동시에 도루하는 것을 더블 스틸이라고 합니다.'],
  [1, '3번째 스트라이크를 치지 않고 서서 당하는 삼진을 무엇이라고 할까요?', '루킹 삼진', '스윙 삼진', '낫아웃', '번트 삼진', '방망이를 내지 않고 당한 삼진은 루킹 삼진입니다.'],
  [1, '도루를 시도하다 포수 송구나 태그에 잡히는 것을 무엇이라고 할까요?', '도루 실패(도루사)', '도루 성공', '희생번트', '폭투', '도루 중 아웃이 되면 도루 실패로 기록합니다.'],
  [1, '9회 초가 끝났을 때 홈 팀이 앞서 있다면 9회 말은 어떻게 될까요?', '하지 않고 경기가 끝난다', '그대로 한다', '연장전이 된다', '재경기를 한다', '홈 팀이 이기고 있으면 마지막 말 공격은 하지 않습니다.'],
  [1, '마지막 이닝 말 공격에서 홈 팀이 점수를 내 이기는 순간 경기가 끝나는 것을 무엇이라고 할까요?', '끝내기', '완봉', '콜드게임', '노게임', '홈 팀이 말 공격에서 결승점을 내고 끝내는 것을 끝내기라고 합니다.'],
  [1, '3아웃 중 셋째 아웃이 타자가 1루에 닿기 전에 잡힌 땅볼 아웃일 때, 그 사이 3루 주자가 홈을 밟았다면 점수는 어떻게 될까요?', '인정되지 않는다', '인정된다', '반만 인정된다', '심판이 정한다', '타자 주자가 1루에서 아웃되어 이닝이 끝나면 그 전의 득점은 인정되지 않습니다.'],
  // ----- 고급 -----
  [2, '7이닝 동안 3자책점을 준 투수의 평균자책점은 얼마일까요?', '3.86', '3.00', '4.29', '3.50', '3×9÷7 = 3.857로 약 3.86입니다.'],
  [2, '18이닝 동안 6자책점을 준 투수의 평균자책점은 얼마일까요?', '3.00', '2.00', '6.00', '4.50', '6×9÷18 = 3.00입니다.'],
  [2, '타수 80, 안타 24, 볼넷 10, 몸에 맞는 공 0, 희생플라이 0이면 출루율은 약 얼마일까요?', '0.378', '0.300', '0.425', '0.342', '출루율 = (24+10)÷(80+10) = 34÷90 = 0.378입니다.'],
  [2, '타수 50, 단타 8, 2루타 3, 3루타 1, 홈런 3이면 장타율은 얼마일까요?', '0.580', '0.440', '0.520', '0.640', '총 루타 = 8+6+3+12 = 29, 29÷50 = 0.580입니다.'],
  [2, '10타수 3안타 뒤에 다음 5타수 4안타를 쳤다면 합친 타율은 얼마일까요?', '0.467', '0.300', '0.500', '0.400', '15타수 7안타이므로 7÷15 = 0.467입니다.'],
  [2, '타수 4, 안타 2, 볼넷 1, 희생플라이 1인 경기의 출루율(몸에 맞는 공 없음)은?', '0.500', '0.600', '0.429', '0.750', '(안타 2 + 볼넷 1) ÷ (타수 4 + 볼넷 1 + 희생플라이 1) = 3÷6 = 0.500입니다.'],
  [2, '3이닝 동안 피안타 2개, 볼넷 1개를 준 투수의 WHIP는 얼마일까요?', '1.00', '0.50', '1.50', '2.00', 'WHIP는 (볼넷+피안타)÷이닝이므로 3÷3 = 1.00입니다.'],
  [2, '타순에서 1번 타자를 부르는 말은 무엇일까요?', '리드오프(선두 타자)', '클린업', '하위 타선', '대타', '1번 타자는 출루로 공격을 여는 선두 타자(리드오프)입니다.'],
  [2, '투수가 2사 만루에서 마운드를 내려가면서 만루를 남겼는데 뒤이은 투수가 안타를 맞아 그 주자들이 들어왔다면 점수의 책임은 누구에게 있을까요?', '먼저 던진 투수의 책임 주자', '새로 나온 투수', '포수', '감독', '먼저 던진 투수가 내보낸 주자는 뒤이은 투수가 들여보내도 먼저 던진 투수의 실점입니다(승계 주자).'],
  [2, '타자가 3루 쪽으로 번트를 댔는데 파울 선 안에서 멈췄다. 공이 멈춘 뒤 수비수가 건드리지 않으면 판정은?', '페어', '파울', '아웃', '무효', '번트한 공이 파울 선 안에서 멈추고 닿지 않으면 페어입니다.'],
  [2, '번트를 대려다 파울이 되었고 이미 2스트라이크였다면 어떻게 될까요?', '삼진 아웃', '볼', '무효', '번트 안타', '2스트라이크 후 번트 파울은 삼진 아웃으로 처리합니다.'],
  [2, '타자가 1루를 지나 달렸을 때 어떻게 하면 태그되지 않고 안전할까요?', '2루 쪽으로 방향을 틀지 않고 곧장 1루로 돌아온다', '아무데나 달린다', '파울 선 밖으로 나간다', '더그아웃으로 들어간다', '1루는 지나쳐 달려도 2루로 가려는 동작이 없으면 터치당해도 아웃이 아닙니다.'],
  [2, '수비 방해(인터피어런스)란 무엇일까요?', '타자나 주자가 수비수의 플레이를 방해하는 것', '투수가 느리게 던지는 것', '포수가 공을 놓치는 것', '심판이 판정을 늦추는 것', '타자나 주자가 수비를 방해하면 아웃이 선언될 수 있습니다.'],
  [2, '3아웃 중 세 번째 아웃이 태그 아웃이면 그 아웃 전에 홈에 들어온 점수는 어떻게 될까요?', '인정된다(주자가 먼저 홈을 밟은 경우)', '인정되지 않는다', '반만 인정된다', '무효가 된다', '태그 아웃이 되기 전에 주자가 홈에 먼저 닿았다면 그 점수는 인정됩니다.'],
  [2, '규정 이닝을 채우려면 보통 팀 경기 수의 몇 배의 이닝을 던져야 할까요?', '1배', '0.5배', '2배', '3.1배', '규정 이닝은 팀 경기 수와 같은 수의 이닝(경기 수 × 1)입니다.'],
  [2, '규정 타석은 팀 경기 수에 몇을 곱해서 정할까요?', '3.1', '1', '2', '4.1', '규정 타석은 팀 경기 수 × 3.1입니다.'],
  [2, '병살타가 되기 쉬운 타구는 무엇일까요?', '무사 1루에서 내야수에게 가는 땅볼', '2사 2루 외야 플라이', '무사 만루 삼진', '볼넷', '1루에 주자가 있을 때 내야 땅볼은 2루와 1루에서 두 개의 아웃을 노립니다.'],
  [2, '삼중살(트리플 플레이)은 무엇일까요?', '한 번의 연속 플레이로 아웃 3개를 잡는 것', '아웃 2개', '아웃 4개', '삼진 3개', '한 번의 플레이로 아웃 세 개를 잡으면 삼중살입니다.'],
  [2, '다음 중 투수의 자책점이 아닌 것은 무엇일까요?', '수비 실책으로 나간 주자의 득점', '안타로 나간 주자의 득점', '볼넷으로 나간 주자의 득점', '홈런으로 들어온 점수', '수비 실책으로 나간 주자의 득점은 투수 책임이 아닙니다.'],
  [2, '완투는 무엇일까요?', '한 투수가 끝까지 던진 경기', '무실점 경기', '삼진 10개 이상', '무사사구 경기', '교체 없이 한 투수가 경기를 끝까지 던지면 완투입니다.'],
  [2, '"1⅓이닝"은 아웃이 몇 개일 때일까요?', '4개', '3개', '5개', '6개', '1이닝은 아웃 3개이고 ⅓은 아웃 1개를 더한 것이라 4개입니다.'],
  [2, '"사사구"는 무엇을 합친 말일까요?', '볼넷과 몸에 맞는 공', '안타와 볼넷', '삼진과 볼넷', '실책과 폭투', '사사구는 볼넷과 몸에 맞는 공을 합친 기록입니다.'],
  [2, '타자가 낫아웃으로 1루에 나가려면 어떤 경우에 뛸 수 있을까요?', '1루가 비었거나 2아웃일 때', '1루에 주자가 있을 때만', '언제나', '무사일 때만', '1루가 비었거나 2아웃일 때 3스트라이크째 공을 포수가 놓치면 타자가 뛸 수 있습니다.'],
  [2, '주자가 1루에 있고 타자가 땅볼을 쳤을 때 포스 아웃이 되는 베이스는 어디일까요?', '2루', '3루', '홈', '1루 주자는 아웃이 아니다', '1루 주자는 타자가 1루로 가야 해서 밀려 2루로 가야 하니 2루에서 포스 아웃이 됩니다.'],
  [2, '주자 3루, 타자가 뜬공을 쳤는데 야수가 잡았다. 주자가 점수를 내려면 어떻게 해야 할까요?', '공이 잡힌 뒤 3루를 밟고 홈으로 뛴다', '공이 잡히기 전에 뛴다', '그냥 걸어간다', '뜬공은 점수가 안 된다', '태그업: 공이 잡힌 뒤에 베이스를 밟고 있다가 출발해야 합니다.'],
  [2, '스트라이크존의 좌우 폭은 무엇이 기준일까요?', '홈 플레이트 폭', '타석 크기', '마운드 크기', '심판 키', '홈 플레이트 위를 지나는 공이 스트라이크이니 좌우 폭은 홈 플레이트 폭입니다.'],
  [2, '투수가 투구판을 밟고 있는 상태에서 1루로 던지는 견제는 어떤 때 보크일까요?', '1루 쪽으로 발을 내딛지 않고 던질 때', '1루로 발을 내딛고 던질 때', '타자를 보고 던질 때', '주자가 없을 때', '투수판을 밟은 채 1루에 던질 땐 발을 1루 쪽으로 내디뎌야 하고, 그렇지 않으면 보크입니다.'],
  [2, '타자의 성적에서 "희생번트"는 타수에 포함될까요?', '포함되지 않는다', '포함된다', '삼진일 때만 포함', '안타일 때만 포함', '희생번트는 타수에서 제외합니다.'],
  [2, '야구에서 "블론 세이브"는 무엇일까요?', '세이브 상황에 나왔다가 리드를 지키지 못한 것', '세이브를 기록한 것', '무사사구 경기', '삼진 3개', '세이브 상황에서 리드를 날려 동점이나 역전을 허용하면 블론 세이브입니다.'],
  [2, '"홀드"는 어떤 투수에게 주어지는 기록일까요?', '리드 상황에 나와 리드를 지키고 다음 투수에게 넘긴 중간 투수', '선발 투수', '패전 투수', '대타', '중간 계투가 리드를 지킨 채 다음 투수에게 넘기면 홀드가 인정됩니다.'],
  [2, '무사 1·2루에서 타자가 번트를 대고 1루에서 아웃되는 사이 두 주자가 한 베이스씩 나아갔다. 타자는 어떻게 기록될까요?', '희생번트', '안타', '삼진', '볼넷', '주자를 보내기 위한 번트로 타자가 아웃되면 희생번트로 기록합니다.'],
  [2, '두 팀이 정규 이닝 동안 점수가 같으면 어떻게 진행할까요?', '연장 이닝으로 진행한다(리그 규정에 따라 횟수 제한이 있다)', '바로 우승팀을 정한다', '동전을 던진다', '투수가 바뀐다', '동점이면 연장 이닝을 이어 갑니다.'],
  [2, '담장을 넘기지 않고 타자가 홈까지 달려 들어오는 홈런을 무엇이라고 할까요?', '그라운드 홈런(인사이드 더 파크 홈런)', '끝내기 홈런', '만루 홈런', '솔로 홈런', '수비가 공을 잡는 동안 타자가 모든 베이스를 돌면 그라운드 홈런입니다.'],
  [2, '주자가 밟지 않고 지나친 베이스를 공을 가진 수비수가 밟아 아웃을 요구하는 플레이를 무엇이라고 할까요?', '어필 플레이', '더블 플레이', '스퀴즈 플레이', '히트 앤드 런', '밟지 않은 베이스에 대한 수비 쪽의 항의가 어필 플레이입니다.'],
];

/* ===================== 화면 보며 하기 그림 (skin-mini.js 맨 끝에서 mg2SkinInit()을 부름) =====================
   그림 파일은 새로 만들지 않고 CSS와 있는 아이콘 시트(icons-play·icons-skill2·icons-saga)로 그림 */
const MG2_PIC = { tgt:['icons-play', 2], fly:['icons-skill2', 4], quiz:['icons-saga', 0] };
function mg2Thumb(g, cls = ''){
  const p = MG2_PIC[g];
  return `<span class="mg-thumb mg2-th th-${g} ${cls}" aria-hidden="true">${sheetPic(p[0], p[1], 'mg2-pic')}</span>`;
}
function mg2Hud(st){
  const best = st.best0 ? st.best0.best : null;
  const dots = Array.from({ length: st.n }, (_, i) => `<i class="${i < st.i ? 'd-' + mgDotCls(st.log[i]) : i === st.i && st.phase !== 'end' ? 'now' : ''}"></i>`).join('');
  return `<div class="mg-hud"><span class="mg-dots" aria-hidden="true">${dots}</span><span class="mg-n">${Math.min(st.i + (st.phase === 'end' ? 0 : 1), st.n)}/${st.n}</span>
    <span class="mg-sc"><small>점수</small><b>${st.score}</b></span><span class="mg-bs"><small>최고</small><b>${best ?? '-'}</b></span></div>`;
}
const MG2_FX = [20, 50, 80], MG2_FY = [34, 52, 70];   // 뜬공 칸 자리(%): 왼쪽·가운데·오른쪽 / 앞·제자리·뒤. 외야수가 타자 쪽을 보는 눈높이라 앞(내야 쪽)이 위, 뒤(담장 쪽)가 아래: ▲앞·위 화살표·8번이 화면에서도 위로 움직임
const mg2FPos = (c, r) => [MG2_FX[c + 1], MG2_FY[r + 1]];
function mg2TgtStage(st){
  const live = st.phase === 'live', L = st.last, hit = !live && L && L.g === 'tgt' && L.hit ? L.hit : null, goal = st.goal;
  let cells = '';
  for(let r = 0; r < 3; r++) for(let c = 0; c < 3; c++){
    const isGoal = goal && goal[0] === c && goal[1] === r, isHit = hit && hit[0] === c && hit[1] === r;
    cells += `<span class="tg-c${isGoal ? ' goal' : ''}${isHit ? ' hit' : ''}" style="grid-column:${c + 1};grid-row:${r + 1}">${isGoal ? sheetPic('icons-play', 2, 'tg-pic') : ''}${isHit ? '<i class="tg-ball"></i>' : ''}</span>`;
  }
  const fx = hit && L.pts ? `<b class="tg-pts">+${L.pts}</b>` : hit ? '<b class="tg-pts no">빗나감</b>' : '';
  return `<div class="mg2-st tg" id="tgSt"><div class="tg-board" id="tgBoard">${cells}<span class="tg-lock" id="tgLock"></span><span class="tg-band off" id="tgBand"></span></div>
    ${goal ? `<span class="tg-tag">목표 ${esc(mg2Cell(goal[0], goal[1]))}</span>` : ''}${fx}</div>`;
}
function mg2FlyStage(st){
  const live = st.phase === 'live', f = st.fl, L = st.last, r = MG2.run;
  const pos = (r && r.pos) || st.pos || { c:0, r:0 }, me = mg2FPos(pos.c, pos.r);
  let cells = '';
  for(let rr = -1; rr <= 1; rr++) for(let c = -1; c <= 1; c++){ const p = mg2FPos(c, rr); cells += `<i class="fy-c" style="left:${p[0]}%;top:${p[1]}%"></i>`; }
  const land = !live && L && L.g === 'fly' && L.lc != null ? mg2FPos(L.lc, L.lr) : null;   // 방금 공이 떨어진 곳 (st.fl은 이미 다음 공이라 쓰지 않음)
  const wind = f && (f.wc || f.wr) ? `<span class="fy-wind">${f.wc < 0 ? '◀ ' : ''}${f.wr < 0 ? '▲ ' : f.wr > 0 ? '▼ ' : ''}바람${f.wc > 0 ? ' ▶' : ''}</span>` : '<span class="fy-wind no">바람 없음</span>';
  const hint = st.mode === 'pick' && st.phase !== 'end' && f ? `<span class="fy-hint">타구: ${esc(MG2_COL[f.c0 + 1])} · ${esc(MG2_FR[f.r0 + 1])}</span>` : '';
  return `<div class="mg2-st fy" id="fySt"><span class="fy-wall"></span>${cells}${land ? `<span class="fy-land" style="left:${land[0]}%;top:${land[1]}%"></span>` : ''}
    <span class="fy-sh" id="fyShadow"></span><span class="fy-ball" id="fyBall"></span>
    <span class="fy-me" id="fyMe" style="left:${me[0]}%;top:${me[1]}%">${sheetPic('icons-skill2', 4, 'fy-pic')}</span>${wind}${hint}
    ${!live && L && L.g === 'fly' ? `<b class="tg-pts${L.pts ? '' : ' no'}">${L.pts ? '+' + L.pts : '놓침'}</b>` : ''}</div>`;
}
function mg2QuizBody(S, st){
  const q = st.q, last = st.last, fresh = last && last.g === 'quiz';
  const fb = fresh ? `<p class="qz-fb ${last.pts ? 'ok' : 'bad'}" role="status">${esc(last.text)}</p>` : '<p class="qz-fb">문제를 읽고 보기 번호를 누르세요.</p>';
  const os = (S.opts || []).filter(o => o.ans != null);
  return `${fb}<div class="qz-card"><span class="qz-lv l${q.lvl}">${['초급', '중급', '고급'][q.lvl]}</span><p class="qz-q">${esc(q.q)}</p></div>
    <div class="qz-os">${os.map(o => `<button type="button" class="qz-o c${o.n}" data-sk="opt" data-n="${o.n}"><i>${o.n}</i><span>${esc(o.t)}</span></button>`).join('')}</div>`;
}
function mg2Ctl(S, st){
  const os = (S.opts || []).filter(o => !o.hide && o.key !== 'quit');
  if(st.phase === 'end'){ const o = os[0]; return o ? `<button type="button" class="mg-go" data-sk="opt" data-n="${o.n}">${skIco('flag')}<b>${esc(o.t)}</b><small>합계 ${st.score}점</small></button>` : ''; }
  if(st.g === 'tgt'){
    if(st.phase === 'live'){ const r = MG2.run, row = r && (r.stage === 'row' || r.next === 'row'); return `<button type="button" class="mg-go tap" data-mg2="tap">${sheetPic('icons-play', 2, 'mg2-bi')}<b id="tgBtn">${row ? '높이 맞추기!' : '칸 맞추기!'}</b><small id="tgBtnS">${row ? '세로 소리가 목표 높이에 올 때' : '가로 소리가 목표 칸에 올 때'}</small></button>`; }
    if(st.mode === 'tm'){ const o = os[0]; return `<button type="button" class="mg-go" data-sk="opt" data-n="${o.n}">${skIco('play')}<b>${esc(o.t)}</b><small>목표 ${esc(mg2Cell(st.goal[0], st.goal[1]))}</small></button>`; }
    const pw = os.find(o => o.key === 'pow');
    return `<div class="mg-row c2">${os.filter(o => o.pit != null).map(o => `<button type="button" class="mg-b" data-sk="opt" data-n="${o.n}"><b>${esc(MG2_PIT[o.pit].name)}</b><small>맞힐 확률 ${Math.round(mg2TgtP(o.pit, st.goal, st.pow) * 100)}%</small></button>`).join('')}</div>
      ${pw ? `<button type="button" class="mg-pow" data-sk="opt" data-n="${pw.n}"><small>세기</small>${MG_POW.map((p, i) => `<span class="${i === st.pow ? 'on' : ''}">${esc(p)}</span>`).join('')}</button>` : ''}`;
  }
  // 뜬공
  if(st.phase === 'live') return `<div class="fy-pad"><i></i><button type="button" data-mg2="mv" data-dc="0" data-dr="-1" aria-label="앞으로">▲<small>앞</small></button><i></i>
    <button type="button" data-mg2="mv" data-dc="-1" data-dr="0" aria-label="왼쪽으로">◀<small>왼쪽</small></button><button type="button" class="catch" data-mg2="catch">${sheetPic('icons-skill2', 4, 'mg2-bi')}<b>잡기!</b></button><button type="button" data-mg2="mv" data-dc="1" data-dr="0" aria-label="오른쪽으로">▶<small>오른쪽</small></button>
    <i></i><button type="button" data-mg2="mv" data-dc="0" data-dr="1" aria-label="뒤로">▼<small>뒤</small></button><i></i></div>`;
  if(st.mode === 'tm'){ const o = os[0]; return `<button type="button" class="mg-go" data-sk="opt" data-n="${o.n}">${skIco('play')}<b>${esc(o.t)}</b><small>${esc(mg2WindText(st.fl))}</small></button>`; }
  return `<p class="mg-ask">${st.sub === 'row' ? '떨어질 거리는?' : '떨어질 방향은?'}</p><div class="mg-row c3">${os.map(o => `<button type="button" class="mg-b" data-sk="opt" data-n="${o.n}"><b>${esc(o.t)}</b></button>`).join('')}</div>`;
}
function mg2PlaySkin(S){
  const st = MG.st; if(!st) return null;
  const g = MG_GAMES[st.g], live = st.phase === 'live';
  mgTitle(g.name + (st.mode === 'pick' ? ' · 고르기' : ''));
  const last = st.last, fresh = last && !live && st.g !== 'quiz';
  const msgCls = fresh ? (last.pts >= 10 ? 'top' : last.pts > 0 ? 'ok' : 'bad') : live ? 'live' : '';
  if(st.g === 'quiz') return `${mg2Hud(st)}<div class="mg2-quiz">${st.phase === 'end' ? `<p class="qz-fb ${last && last.pts ? 'ok' : 'bad'}" role="status">${esc(last ? last.text : '')}</p><div class="mg-ctl">${mg2Ctl(S, st)}</div>` : mg2QuizBody(S, st)}</div>`;
  let msg;
  if(fresh) msg = last.text;
  else if(live) msg = st.g === 'tgt' ? (MG2.run && (MG2.run.stage === 'row' || MG2.run.next === 'row') ? '세로 소리! 목표 높이에서 누르세요.' : '가로 소리! 목표 칸에서 누르세요.') : '달려서 자리를 잡고, 떨어질 때 잡기!';
  else if(st.g === 'tgt') msg = st.mode === 'tm' ? `목표 ${mg2Cell(st.goal[0], st.goal[1])}. 던지기를 누르면 목표 소리가 먼저 나옵니다.` : `목표 ${mg2Cell(st.goal[0], st.goal[1])}. 구종을 고르세요.`;
  else msg = st.mode === 'tm' ? `${mg2WindText(st.fl)}.` : `${mg2WindText(st.fl)}. 공이 떨어질 곳을 고르세요.`;
  if(live && !MG2.raf) MG2.raf = requestAnimationFrame(mg2Tick);
  const stage = st.g === 'tgt' ? mg2TgtStage(st) : mg2FlyStage(st);
  return `${mg2Hud(st)}<div class="mg-wrap g-m2 ${st.g}">${stage}</div><p class="mg-msg ${msgCls}" role="status">${esc(msg)}</p><div class="mg-ctl">${mg2Ctl(S, st)}</div>`;
}
function mg2Tick(){
  MG2.raf = 0;
  const r = MG2.run; if(!r || r.done || !VIEW.gfx || UI.make !== mgPlay) return;
  const now = performance.now();
  if(r.g === 'tgt'){
    const band = document.getElementById('tgBand'), lock = document.getElementById('tgLock');
    if(band){
      if(r.stage === 'col' || r.stage === 'row'){
        const x = mg2Tri((now - r.sAt) / r.P + r.off);
        band.className = 'tg-band ' + (r.stage === 'col' ? 'v' : 'h');
        if(r.stage === 'col'){ band.style.left = (x * 100) + '%'; band.style.top = ''; } else { band.style.top = ((1 - x) * 100) + '%'; band.style.left = ''; }
      } else band.className = 'tg-band off';
    }
    if(lock){ const on = r.col != null; lock.className = 'tg-lock' + (on ? ' on' : ''); if(on) lock.style.left = (r.col * 100 / 3) + '%'; }
    const b = document.getElementById('tgBtn'), bs = document.getElementById('tgBtnS'), row = r.stage === 'row' || r.next === 'row';
    if(b && b.textContent !== (row ? '높이 맞추기!' : '칸 맞추기!')){ b.textContent = row ? '높이 맞추기!' : '칸 맞추기!'; if(bs) bs.textContent = row ? '세로 소리가 목표 높이에 올 때' : '가로 소리가 목표 칸에 올 때'; const m = document.querySelector('.mg-msg'); if(m) m.textContent = row ? '세로 소리! 목표 높이에서 누르세요.' : '가로 소리! 목표 칸에서 누르세요.'; }
  } else if(r.g === 'fly'){
    const f = r.fl, k = (now - r.t0) / (r.T - r.t0), ball = document.getElementById('fyBall'), sh = document.getElementById('fyShadow'), me = document.getElementById('fyMe');
    if(me){ const p = mg2FPos(r.pos.c, r.pos.r); me.style.left = p[0] + '%'; me.style.top = p[1] + '%'; }
    if(ball && sh){
      if(k < 0 || k > 1.12){ ball.style.opacity = '0'; sh.style.opacity = '0'; }
      else {
        const kk = Math.min(1, k), H = [50, 6], P0 = mg2FPos(f.c0, f.r0), P1 = mg2FPos(f.lc, f.lr);
        const gx = H[0] + (P0[0] - H[0]) * kk + (P1[0] - P0[0]) * kk * kk, gy = H[1] + (P0[1] - H[1]) * kk + (P1[1] - P0[1]) * kk * kk, h = 4 * kk * (1 - kk) * (24 + (f.r0 + 1) * 6);
        ball.style.opacity = '1'; ball.style.left = gx + '%'; ball.style.top = (gy - h) + '%'; ball.style.transform = `translate(-50%, -50%) scale(${0.7 + h / 80})`;
        sh.style.opacity = '.55'; sh.style.left = gx + '%'; sh.style.top = gy + '%';
      }
    }
  }
  MG2.raf = requestAnimationFrame(mg2Tick);
}
function mg2SkinInit(){
  if(typeof PIC_SHEET !== 'undefined' && !PIC_SHEET['icons-skill2']) PIC_SHEET['icons-skill2'] = [4, 4];
  const th = mgThumb; mgThumb = (g, cls = '') => mg2Is(g) ? mg2Thumb(g, cls) : th(g, cls);
  const pk = CAREER_SK['mg-play']; CAREER_SK['mg-play'] = S => MG.st && mg2Is(MG.st.g) ? mg2PlaySkin(S) : pk(S);
}

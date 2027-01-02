'use strict';
/* ===================== 라디오 중계 1: 방송 짜기 =====================
   컴퓨터끼리 하는 한 경기를 처음부터 끝까지 미리 계산하고, 어느 순간에 누가 무슨 말을 하고 어떤 소리가 나는지를 시간표로 적음.
   소리는 내지 않음(소리 만들기는 radio-mix.js, 틀기와 화면은 radio.js). 그래서 tests/radio.js가 소리 장치 없이 시험할 수 있음.
   - 공 하나의 중계는 경기에서 쓰는 caster.js의 castResult를 그대로 씀. 다만 소리를 트는 대신 CAST.cap이 [조각, 시각]을 받아 적음
   - 그 앞뒤의 라디오다운 말(구종과 구속, 공이 온 곳, 볼카운트, 주자, 타순과 수비 위치, 오늘 성적, 점수 다시 부르기, 이닝 정리)은 여기서 붙임
     자세한 말은 문자 중계 녹음(voice/guide/x_*.mp3, 같은 캐스터 목소리) 가운데 그 공에 맞는 문장을 찾아 씀 (rdMatch)
   - 선수 이름은 녹음이 없어 '4번 타자, 1루수'로 부름. 성 녹음(sn_01~30)이 생기면 '김 선수'까지 말함
   - 같은 씨앗(seed)이면 경기도 말도 똑같음: 멈춘 자리를 다시 만들 수 있게. 그래서 짜는 동안 Math.random도 씨앗 있는 것으로 바꿈
   - 짜는 동안 게임이 쓰는 전역(G·SET·CAST·HL)을 잠깐 바꿔 쓰고, 한 도막이 끝날 때마다 되돌림 (rdSwap). 하던 경기와 섞이지 않음

   방송 = 도막(seg)의 목록. 반 이닝이 한 도막이고, 아주 길면 타석 사이에서 나눔. 시각은 도막 안에서 0부터(초)
   { inn, top, part, kind:'open'|'half'|'close', voice:[[조각, 시각]…], fx:[소리…], snap:[[시각, 상황]…], text:[[시각, 글, 종류]…], chap:[[시각, 장면 이름]…], len } */
const RDP = { tab:null, xm:null };
const RD_CUT = 200;   // 이보다 길어지면 다음 타석에서 도막을 나눔 (한 도막 소리 파일이 10MB 안팎)
const rdNorm = s => String(s).replace(/[^0-9A-Za-z가-힣]/g, '');
// 녹음 목록(voice/radio.json: 조각 → [길이, 앞 빈 시간, 뒤 빈 시간, 말])을 받음
function rdTable(tab){
  RDP.tab = tab; RDP.xm = {};
  Object.keys(tab).forEach(k => { if(/^guide\/x_/.test(k)){ const t = rdNorm(tab[k][3]); if(t && !RDP.xm[t]) RDP.xm[t] = k; } });
}
const rdHas = n => !!(RDP.tab && RDP.tab[n]);
// 낱말 하나의 문자 중계 녹음 ('2안타' → guide/x_685). 없으면 null
const rdX = t => (RDP.xm && RDP.xm[rdNorm(t)]) || null;
// 문장 전체를 문자 중계 녹음으로 말할 수 있으면 조각 목록, 한 낱말이라도 없으면 null (반쯤 말하다 마는 문장이 없게)
function rdMatch(s){
  const w = String(s).replace(/[()]/g, ' ').split(/\s+/).filter(x => rdNorm(x)), out = []; let i = 0;
  while(i < w.length){
    let hit = null;
    for(let j = Math.min(w.length, i + 9); j > i; j--){ const id = rdX(w.slice(i, j).join('')); if(id){ hit = [id, j]; break; } }
    if(!hit) return null;
    out.push(hit[0]); i = hit[1];
  }
  return out.length ? out : null;
}
const rdSents = s => String(s).split(/(?<=[.?!])\s+/);

/* ---------- 전역 잠깐 바꿔 쓰기 ---------- */
function rdRng(seed){ let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const RD_SET = { cast:true, snd:true, deliver:'both', castCount:'idle', castStyle:null, analyst:null };
function rdSwap(P, f){
  const mr = Math.random, g0 = typeof G === 'undefined' ? null : G, ca = {}, se = {}, hl = {};
  const CK = ['cap', 'last', 'said', 'score', 'agree', 'scoreSaid', 'until', 'src'], HK = typeof HL !== 'undefined' ? ['at', 'list', 'last', 'pre', 'cur', 'seq'] : [];
  CK.forEach(k => { ca[k] = CAST[k]; }); HK.forEach(k => { hl[k] = HL[k]; }); Object.keys(RD_SET).forEach(k => { se[k] = SET[k]; });
  Object.assign(CAST, P.cast); if(HK.length) Object.assign(HL, P.hl); Object.assign(SET, RD_SET, { castStyle: P.cfg.style || null, analyst: P.cfg.ana });
  Math.random = P.rnd; G = P.X;
  try{ return f(); }
  finally{
    CK.forEach(k => { P.cast[k] = CAST[k]; CAST[k] = ca[k]; }); HK.forEach(k => { P.hl[k] = HL[k]; HL[k] = hl[k]; }); Object.keys(RD_SET).forEach(k => { if(se[k] === undefined) delete SET[k]; else SET[k] = se[k]; });
    Math.random = mr; G = g0;
  }
}

/* ---------- 말을 시간표에 놓기 ---------- */
// 조각 사이 숨: 숫자와 점수는 바짝, 같은 사람이 이어 말하면 짧게, 사람이 바뀌면 조금 길게
const rdWho = n => /(^|\/)a_/.test(n) ? 'a' : 'c';
const RD_TIGHT = /^(j_|num_|team_\w+_s$|cnt_|inn_|guide\/g_t_)/;
function rdGap(a, b){
  if(rdWho(a) !== rdWho(b)) return 0.26;
  if(RD_TIGHT.test(a) && RD_TIGHT.test(b)) return b === 'j_vs' || a === 'j_vs' || b === 'j_attack' ? 0.02 : 0.07;
  return 0.16;
}
// 조각을 이어 놓음. from: 이 시각부터(도막 안의 초), g0: 앞말과의 숨. 아이디는 녹음이 여럿이면 번갈아 고름. 돌려주는 값: 첫 말이 나는 시각
function rdPut(P, ids, from, g0 = 0.3, late = null){
  let first = null;
  // 타구가 오래 구르는 동안(3루타 같은 것) 너무 오래 조용하면 사이에 한마디
  { const V = P.seg.voice, L = V[V.length - 1]; if(L && from - P.vEnd > 3.8 && /(^|\/)(r_hit|c_sus|c_hit|c_open)/.test(L[0])) rdPut(P, [/c_sus/.test(L[0]) ? 'c_sus3' : 'c_sus1'], P.vEnd + 1.1, 0.2); }
  for(const id of ids.flat(4).filter(Boolean)){
    const nm = /\//.test(id) ? (rdHas(id) ? id : null) : castFile(id); if(!nm || !rdHas(nm)) continue;
    const [d, lead, tail] = RDP.tab[nm], V = P.seg.voice, prev = V[V.length - 1];
    const at = Math.max(0, from - lead, prev ? P.vEnd + (first == null ? g0 : rdGap(prev[0], nm)) - lead : 0);
    if(first == null && late != null && at > from + late) return null;
    V.push([nm, at]); P.vEnd = at + d - tail; if(first == null) first = at + lead;
  }
  return first;
}
const rdSay = (P, g0, ...ids) => rdPut(P, ids, P.vEnd + g0, g0);
// castResult가 부르는 받아쓰기 (CAST.cap). base: 이번 공을 고른 순간
const rdCap = P => ({
  play(ids, at, late){ if(P.mute) ids = ids.filter(id => !P.mute.test(id)); const t = rdPut(P, ids, P.base + at, ids.some(id => id && /^a_/.test(id)) ? 0.28 : 0.1, late); if(t != null && ids.some(id => id && /^a_/.test(id))) P.anaAt = t; return P.vEnd - P.base; },
  dur(id){ const n = CAST.idx && CAST.idx[id] ? id : null, x = n && RDP.tab[n]; return x ? x[0] - x[1] - x[2] + 0.12 : 0.6; },
});

/* ---------- 팀·점수·상황을 부르는 말 ---------- */
// 우리 센터 팀과 내 구단은 팀 이름 녹음이 없으면 '우리 팀'
function rdTeam(T, long){ const id = `team_${T.key}${long ? '' : '_s'}`; return CAST.idx[id] ? id : rdHas('guide/g_t_center') ? 'guide/g_t_center' : null; }
function rdScore(P){
  const X = P.X, r = X.teams.map(runsOf); P.saidPA = X.pa;
  if(r[0] === r[1]) return ['j_score', numClip(r[0]), 'j_vs', numClip(r[1]), 'j_tie'];
  const w = r[0] > r[1] ? 0 : 1;
  return Math.random() < 0.3 ? ['j_score', rdTeam(X.teams[0]), numClip(r[0]), 'j_vs', numClip(r[1]), rdTeam(X.teams[1])] : ['j_score', numClip(r[w]), 'j_vs', numClip(r[1 - w]), rdTeam(X.teams[w]), 'j_lead'];
}
const rdCount = X => X.balls === 3 && X.strikes === 2 ? ['full'] : [`cnt_b${X.balls}`, `cnt_s${X.strikes}`];
const rdSnap = X => ({ i:X.inning, t:X.top, r:X.teams.map(runsOf), b:X.over ? 0 : X.balls, s:X.over ? 0 : X.strikes, o:X.outs, on:X.bases.map(x => x == null ? null : batTeam(X).bat[x].name), n:X.over ? 0 : batTeam(X).bi + 1, bn:X.over ? '' : curBatter(X).name, pn:X.over ? '' : curPitcher(X).name, over:X.over });
function rdMark(P, t, was){ const S = P.seg.snap, s = was || rdSnap(P.X), last = S[S.length - 1]; if(last && JSON.stringify(last[1]) === JSON.stringify(s)) return; S.push([Math.max(t, last ? last[0] : 0), s]); }
const rdOut = n => n ? `out_${n}` : null;

/* ---------- 소리 (관중·방망이·응원) ----------
   n 파일 · t 시각 · off 파일의 몇 초부터 · end 끝나는 시각 · g 크기 또는 [[시각, 크기]…] · bus hit 방망이와 글러브 | react 함성 | song 응원가 | amb 야구장 · far 멀리서 */
const rdFx = (P, o) => { P.seg.fx.push(o); return o; };
const rdOne = a => a[Math.floor(Math.random() * a.length)];
function rdCrowd(P, plan){
  const T = P.base;
  plan.forEach(p => {
    const at = T + p.at, x = { bus:'react', far: p.far ? 1 : 0 };
    if(p.k === 'swell'){ const e = Math.max(T + p.end, at + 0.2); rdFx(P, { ...x, n:'sfx/' + rdOne(CHEER_SND.swell), t:at, off: Math.random() * 1.5, end: e + 0.9, g:[[at, 0], [e, p.lv * 1.5 * p.g], [e + 0.9, 0]] }); return; }
    if(p.k === 'roar'){
      const g = [[at, 0]]; let prev = 0;
      p.steps.forEach(([t, lv], i) => { const v = lv * 0.62 * p.g; if(i) g.push([T + t, prev]); g.push([T + t + (i ? 0.45 : 0.22), v]); prev = v; });
      const e = Math.max(T + p.end, T + p.steps[p.steps.length - 1][0] + 0.5), rel = p.rel || 0.8; g.push([e, prev], [e + rel, 0]);
      rdFx(P, { ...x, n:'sfx/roar', t:at, off: Math.random() * 5, end: e + rel, g });
      if(p.steps[0][1] >= 0.6){ const big = p.steps[p.steps.length - 1][1] > 0.94, d = big ? 7 : 3.8, v = (big ? 0.7 : 0.45) * p.g * (p.far ? 0.45 : 0.75); rdFx(P, { ...x, n: big ? 'sfx/cheer2' : 'sfx/cheer1', t:at, off: big ? 0 : Math.random() * 6, end: at + d, g:[[at, 0], [at + 0.25, v], [at + d - 1.2, v], [at + d, 0]] }); }
      return;
    }
    rdFx(P, { ...x, n:'sfx/' + rdOne(CHEER_SND[p.k]), t:at, g: p.lv * p.g * ({ groan:0.7, clap:0.5, score:0.62, out:0.55 })[p.k] });
  });
}
// 응원가: 타석이 시작될 때 쉬고 있으면 한 조각. 기회면 마무리 구간. 홈 팀은 크게, 원정 팀은 작고 먹먹하게 (cheer.js CH_VENUE)
function rdSong(P, t, loud){
  const X = P.X, off = batIdx(X), late = X.inning >= Math.max(2, X.innings - 1), close = Math.abs(runsOf(X.teams[0]) - runsOf(X.teams[1])) <= 2;
  const rally = X.bases[1] != null || X.bases[2] != null || (late && close && X.bases[0] != null), cat = rally ? 'srally' : 'satk';
  const n = cheerPick(cat, P.songs); (P.songs[cat] = P.songs[cat] || []).push(n);
  const len = CH_SONG[n].len, v = (off ? 1 : 0.55) * (loud || 1);
  P.song = rdFx(P, { bus:'song', n:'bgm/' + n, t, off:0, end: t + len + 1, g:[[t, 0], [t + 0.5, v], [t + len - 0.6, v], [t + len + 1, 0]], far: off ? 0 : 2 });
  rdFx(P, { bus:'song', n:'sfx/clap', t: t + len - 0.3, g: v * 0.45, far: off ? 0 : 2, tail:P.song });
  P.songTo = t + len; P.songRest = 9 + Math.random() * 9;
}
// 부르던 노래를 t에서 그침 (공격이 끝나거나 큰 소리가 날 때)
function rdSongStop(P, t, fade = 1){
  const s = P.song; if(!s || s.end <= t) return;
  const v = rdEnv(s.g, t); s.g = [...s.g.filter(x => x[0] < t), [t, v], [t + fade, 0]]; s.end = t + fade; P.songTo = t + fade;
  P.seg.fx = P.seg.fx.filter(x => x.tail !== s || x.t < t);
}
// 꺾은선 크기에서 시각 t의 값
function rdEnv(g, t){ if(typeof g === 'number') return g; if(t <= g[0][0]) return g[0][1]; for(let i = 1; i < g.length; i++) if(t <= g[i][0]){ const [a, x] = g[i - 1], [b, y] = g[i]; return b > a ? x + (y - x) * (t - a) / (b - a) : y; } return g[g.length - 1][1]; }

/* ---------- 도막 열고 닫기 ---------- */
function rdOpenSeg(P, kind){
  const X = P.X; P.seg = { inn:X.inning, top:X.top, part:0, kind, voice:[], fx:[], snap:[], text:[], chap:[], len:0 };
  P.segs.push(P.seg); P.vEnd = 0; P.song = null; P.songTo = 0; P.anaAt = null; rdMark(P, 0);
}
function rdCloseSeg(P, tail){
  const S = P.seg, e = Math.max(P.vEnd, P.hold || 0) + tail; rdSongStop(P, e - 1.2, 1.2); S.len = Math.round(e * 100) / 100; P.hold = 0;
  S.fx = S.fx.filter(x => x.t < S.len); return S;
}

/* ---------- 방송 짜기 ----------
   cfg: { a 원정, b 홈, inn 이닝, pace 'pitch' 공마다 | 'pa' 타석 위주, ana 해설(often·some·off), style 중계 말투, seed }
   한 번 부를 때마다 도막 하나를 돌려줌 (휴대폰에서 화면이 멈추지 않게 나눠서 짬) */
function rdStart(cfg){
  const P = { cfg, rnd: rdRng(cfg.seed ^ 0x5bd1e995), X:null, segs:[], seg:null, vEnd:0, base:0, songs:{}, song:null, songTo:0, songRest:4, saidPA:0, hold:0, done:false, run:0,
    cast:{ cap:null, last:{}, said:[], score:null, agree:false, scoreSaid:false, until:0, src:[] }, hl:{ at:null, list:[], last:null, pre:null, cur:null, seq:0 }, hlN:0 };
  P.cast.cap = rdCap(P);
  P.X = newGame({ mode:'detail', innings:cfg.inn, teams:[cfg.a, cfg.b], ctrl:['cpu', 'cpu'], seed:cfg.seed });
  P.gen = rdGen(P);
  return P;
}
function rdNext(P){ if(P.done) return null; const r = rdSwap(P, () => P.gen.next()); if(r.done) P.done = true; return r.value || null; }
// 다음 공(또는 견제·판독·송구) 하나
function rdStep(X){
  if(X.pendingThrow) return resolveThrow(X, null);
  if(X.review) return resolveReview(X, aiChallenge(X));
  const pb = aiPickoff(X);
  if(pb >= 0){ doPickoff(X, pb); if(!X.review && X.outs >= 3) endPA(X, true); return flush(X); }
  return playStep(X, aiDefChoice(X), aiOffChoice(X));
}
// 경기 기록에 남길 글: 타석 결과(선수 이름과 함께)와 이닝·교체 소식
function rdText(P, t, r){
  (r.lines || []).forEach(l => {
    let s = l.s || ''; if(l.k === 'd' || l.k === 'p' || l.k === 'n') return;
    if(l.k === 'c' && /수비 위치 변경/.test(s)) return;
    if(l.k === 'r'){ const i = s.lastIndexOf('… '); if(i > 0 && /^제\d+구/.test(s)) s = s.slice(i + 2); if(l.b) s = `${l.b}: ${s}`; }
    P.seg.text.push([t, s, l.k, l]);
  });
}
function* rdGen(P){
  const X = P.X, C = P.cfg, rate = anaRate(), chance = p => Math.random() < p;
  let r = flush(X);
  /* 여는 말 */
  rdOpenSeg(P, 'open');
  rdFx(P, { bus:'react', n:'sfx/organ', t:0.3, g:0.5 });
  rdText(P, 0, r);
  rdPut(P, [CAST.idx.c_rd_open ? 'c_rd_open' : null, 'c_hello', 'c_with', rate ? 'a_hello' : null], 2.6);
  rdSay(P, 0.5, 'guide/x_228', rdTeam(X.teams[0], true), rdX('홈'), rdTeam(X.teams[1], true), 'guide/x_230');
  const open = r.lines.filter(l => l.k === 'i').flatMap(l => rdSents(l.s)).map(rdMatch).filter(x => x && x.length < 4 && !(x.length === 1 && RDP.tab[x[0]][0] < 0.8));
  if(open.length) rdSay(P, 0.45, open.slice(0, 2));
  if(rate) rdSay(P, 0.5, 'c_ask', pick1('a_preview1', 'a_preview2', 'a_preview3'));
  rdSay(P, 0.7, 'playball'); rdFx(P, { bus:'react', n:'sfx/cheer1', t:P.vEnd - 0.2, off:1, end:P.vEnd + 4, g:[[P.vEnd - 0.2, 0], [P.vEnd + 0.2, 0.4], [P.vEnd + 2, 0.4], [P.vEnd + 4, 0]] });
  P.hold = P.vEnd + 2; yield rdCloseSeg(P, 0.8);

  let first = true, half = X.half, guard = 0, lastA = '', late = false, last9 = false;
  rdOpenSeg(P, 'half'); P.vEnd = 0.5;
  while(guard++ < 6000){
    // 공격이 시작될 때: 몇 회, 어느 팀의 공격, 지금 점수
    if(first){
      first = false; half = X.half;
      rdSong(P, 0.2, 1); P.songTo = Math.min(P.songTo, 20);
      rdSay(P, 1.6, `inn_${Math.min(12, X.inning)}${X.top ? 't' : 'b'}`, rdTeam(batTeam(X)), 'j_attack');
      if(X.top && X.inning > 1 && X.inning % 3 === 1 && CAST.idx.c_rd_join1) rdSay(P, 0.5, pick1('c_rd_join1', 'c_rd_join2'));
      if(!late && X.innings >= 5 && X.top && X.inning === X.innings - 2){ late = true; rdSay(P, 0.35, 'c_late', ana(0.6, 'a_late1', 'a_yes1')); }
      if(!last9 && X.inning >= X.innings){ last9 = true; if(X.top || X.innings > 1) rdSay(P, 0.35, 'c_last'); }
      if(X.inning > 1 || !X.top) rdSay(P, 0.4, rdScore(P));
      rdBatter(P, true); rdMark(P, 0);
    }
    if(P.songTo + P.songRest < P.vEnd && !P.X.review) rdSong(P, P.vEnd + 0.2);

    /* 공 하나 */
    const pre = { b:X.balls, s:X.strikes, o:X.outs, on:JSON.stringify(X.bases), r:X.teams.map(runsOf), pa:X.pa, half:X.half, n:X.anim ? X.anim.n : 0, risp: X.bases[1] != null || X.bases[2] != null, pitchNo:X.pitchNo, review:!!X.review, top:X.top, in:X.inning };
    const tense = (pre.s === 2 ? 0.35 : 0) + (pre.b === 3 ? 0.3 : 0) + (pre.risp ? 0.3 : 0) + (X.inning >= X.innings && Math.abs(pre.r[0] - pre.r[1]) <= 1 ? 0.35 : 0);
    const was = rdSnap(X);
    r = rdStep(X);
    const evs = r.events || [], ev1 = k => evs.find(e => e.k === k), pitched = !!ev1('pitch') && X.anim && X.anim.n !== pre.n;
    const ended = X.pa !== pre.pa || X.half !== pre.half || X.over, scored = evs.some(e => e.k === 'score'), A = X.anim;
    const quiet = C.pace === 'pa' && pitched && !ended && evs.every(e => ['pitch', 'call', 'contact', 'throwq'].includes(e.k));
    if(quiet) continue;   // 타석 위주: 승부가 나지 않은 공은 건너뜀 (다음에 볼카운트로 한꺼번에 말함)
    // 던지기 전의 숨. 승부처일수록 길게, 가끔 투수의 움직임을 말함
    let wait = pre.review ? 2.6 : (pre.pitchNo ? 0.5 : 0.75) + Math.random() * 0.8 + tense * (0.5 + Math.random() * 0.8);
    if(C.pace === 'pa' && pitched && pre.pitchNo > 1 && (pre.b || pre.s)){ const t = rdSay(P, 0.5, rdCount({ balls:pre.b, strikes:pre.s })); rdMark(P, t == null ? P.vEnd : t, was); }
    else if(pitched && pre.pitchNo && chance(0.1 + tense * 0.3)) rdSay(P, Math.min(0.9, wait), pre.on !== '[null,null,null]' ? pick1('p_set3', 'p_set1') : 'p_set1'), wait = 0.25 + Math.random() * 0.3;
    // 아슬아슬한 판정의 결말: 판독을 신청했으면 기다렸다가 캐스터가 결과를, 아니면 '판독 신청 없이 원심대로 세이프입니다.'를 말함
    if(pre.review){ const ask = ev1('reviewEnd'); if(ask) rdSay(P, 0.5, rdX('비디오 판독을 신청합니다.'), ana(0.7, 'a_review1', 'a_watch')); else { rdSay(P, 0.9, (r.lines || []).filter(l => l.k === 'c').flatMap(l => rdSents(l.s)).map(rdMatch).find(Boolean)); wait = 0.3; } }
    P.base = P.vEnd + wait; P.anaAt = null;
    P.mute = X.review ? /^(r_review|a_review1|a_watch)/ : null;   // 아직 판독을 신청할지 모르므로 '비디오 판독에 들어갑니다'는 말하지 않음
    const v0 = P.seg.voice.length, res = { ...r, events: evs.filter(e => !(e.k === 'game' && e.e === 'end')) };
    const c = castResult(res, { noAfter:true }); P.mute = null;
    // 캐스터 조각에 없는 일(고의 볼넷, 견제 악송구, 폭투 같은 것): 문자 중계 녹음에서 그 문장을 찾아 말함
    if(P.seg.voice.length === v0 && !X.review){ P.vEnd = Math.max(P.vEnd, P.base - 0.1); rdSay(P, 0.1, evs.some(e => e.k === 'pick') || (r.lines || []).some(l => /견제/.test(l.s)) ? 'r_pickoff' : null, ...(r.lines || []).filter(l => l.k === 'r' || (l.k === 'c' && !/수비 위치/.test(l.s) && !pre.review)).flatMap(l => rdSents(l.s)).filter(s => s.length > 4 && !/^\d아웃/.test(s)).map(rdMatch).filter(Boolean).slice(0, 3)); if(P.dbg && P.seg.voice.length === v0) P.dbg(r); }
    if(X.review) rdSay(P, 0.15, ...rdSents((r.lines.filter(l => l.k === 'r').pop() || {}).s || '').map(s => s.slice(s.lastIndexOf(', ') + 1).trim()).filter(s => /아슬아슬|^원심은/.test(s)).map(rdMatch));
    const said = P.seg.voice.slice(v0), word = said.find(v => /(^|\/)r_/.test(v[0])), tl = pitched ? playTL(A, evs) : null;
    const resT = word ? word[1] + 0.1 : pre.review ? Math.min(P.base, P.vEnd) : P.base + (c ? c.at : 0.4), C0 = tl ? P.base + tl.contact : P.base;
    // 방망이·글러브·관중
    if(tl){
      rdFx(P, { bus:'hit', n:'sfx/pitch', t: P.base + tl.release - 0.15, g:0.5 });
      const hit = evs.find(e => e.k === 'contact') || evs.find(e => e.k === 'call' && e.c === 'whiff');
      if(hit){ const key = hit.k === 'call' ? 'whiff-' + (hit.kind || 's') : hit.bunt ? 'bunt' : batKind(hit.foul ? 'batF' : hit.big ? 'batBig' : 'bat', A); rdFx(P, { bus:'hit', n:'sfx/' + rdOne(REC[key] || REC.bat), t:C0, g:1 }); }
      catchPlan(A, tl, evs).forEach(x => rdFx(P, { bus:'hit', n:'sfx/' + rdOne(CHEER_SND[x.k]), t: P.base + x.at, g: x.v * CATCH_VOL[x.k] }));
    }
    const hm = tl ? hitMoment(A) : null;
    const big = crowdPlan({ evs: res.events, tl, anim: tl ? A : null, hitAt: hm != null ? tl.contact + hm : null, resAt: tl ? 0 : Math.max(0.3, resT - P.base - 0.3), top:pre.top, me:1, risp:pre.risp });
    rdCrowd(P, big); const roarTo = Math.max(0, ...big.filter(p => p.k === 'roar').map(p => P.base + p.end));
    if(scored || X.half !== pre.half) rdSongStop(P, C0 + 0.4, 1.2);
    if(scored || ended) P.vEnd = Math.max(P.vEnd, Math.min(roarTo - 1.2, P.vEnd + (scored ? 1.8 : 0.9)));   // 큰 장면 뒤에는 함성을 잠깐 들려줌
    rdText(P, resT, r); rdMark(P, resT);
    if(typeof HL !== 'undefined' && HL.list.length && HL.seq !== P.hlN){ P.hlN = HL.seq; const h = HL.list[HL.list.length - 1]; P.seg.chap.push([Math.max(0, P.base - 1), h.cap]); }
    else if(scored) P.seg.chap.push([Math.max(0, P.base - 1), `${pre.in}회${pre.top ? '초' : '말'} · ${X.teams[pre.top ? 0 : 1].short} 득점, ${X.teams.map(runsOf).join(' 대 ')}`]);   // 명장면에 들지 않은 득점도 다시 들을 수 있게

    if(X.over){ yield* rdClosing(P, evs); return; }
    if(X.review || X.pendingThrow){ if(X.review) rdFx(P, { bus:'react', n:'sfx/swell1', t:P.vEnd, off:0, end:P.vEnd + 4, g:[[P.vEnd, 0], [P.vEnd + 1.5, 0.3], [P.vEnd + 4, 0]] }); continue; }
    if(!ended){ rdAfterPitch(P, r, pre, said, pitched); continue; }

    /* 타석이 끝난 뒤 */
    // 누가 처리했는지 아직 말하지 않은 아웃: '유격수 땅볼.' · '좌익수가 잡았습니다.'
    { const pl = ev1('play'); if(pl && pl.pos && A.res === 'inplay' && evs.some(e => e.k === 'pa' && e.r === 'out') && !said.some(v => /(^|\/)(pos_|c_left|c_center|c_right)/.test(v[0]))) rdSay(P, 0.25, pl.type === 'gb' ? [rdX(POS[pl.pos]), rdX('땅볼,')] : `pos_${pl.pos}_c`); }
    if(pitched && A.res === 'inplay' && chance(0.18) && P.anaAt == null){ const v = rdSpeed(A); if(v) rdSay(P, 0.4, v); }
    if(pitched && evs.some(e => e.k === 'pa' && e.r === 'k') && chance(0.5)){ const v = rdSpeed(A); if(v) rdSay(P, 0.35, v); }
    // 더 뛰다가 잡힌 주자: 어느 베이스에서 아웃인지 ('2루에서 태그 아웃.')
    if(ev1('play') && (A.bb && A.bb.ps && (A.bb.ps.call || []).some(c => c.out && c.base)) && A.res === 'inplay' && !evs.some(e => e.k === 'pa' && e.r === 'out')){ const w = rdSents((r.lines.find(l => l.k === 'r') || {}).s || '').filter(x => /^(2루|3루|홈)에서 .*아웃\.$/.test(x)).map(rdMatch).find(Boolean); if(w) rdSay(P, 0.3, w); }
    if(X.half !== pre.half){ rdHalfEnd(P, evs, pre); yield rdCloseSeg(P, 0.6); rdOpenSeg(P, 'half'); P.vEnd = 0.2; first = true; continue; }
    if(scored) rdSay(P, 0.4, rdScore(P));
    if(ev1('pchange')) rdSay(P, 0.5, 'r_pitcher_change', ana(0.5, 'a_change1'));
    rdState(P, pre);
    if(P.vEnd > RD_CUT){ const part = P.seg.part; yield rdCloseSeg(P, 0.9); rdOpenSeg(P, 'half'); P.seg.part = part + 1; P.vEnd = 0.3; P.songTo = -99; }
    rdBatter(P);
  }
}
// 구종과 구속: '직구. 148킬로.' (문자 중계 녹음)
function rdSpeed(A){ const a = A && A.t && rdX(PITCH[A.t].name), b = A && A.vel && rdX(Math.round(A.vel) + '킬로'); return a && b ? [a, b] : null; }
// 승부가 아직 안 난 공 뒤: 공이 온 곳·타자의 모습·구종 가운데 하나를 가끔, 볼카운트는 자주
function rdAfterPitch(P, r, pre, said, pitched){
  const X = P.X; if(!pitched){ if(JSON.stringify(X.bases) !== pre.on || X.outs !== pre.o) rdSay(P, 0.5, rdOut(X.outs), runClip(X.bases)); return; }
  const told = said.some(v => /r_(ball([3457]|10)|strike[4679])(-|$)/.test(v[0]));   // 캐스터가 벌써 코스를 말함
  const L = rdSents((r.lines.find(l => l.k === 'p') || {}).s || ''), loc = L.find(s => /공이었습니다\.$/.test(s) && !/실투/.test(s)), act = L.find(s => /^(꼼짝|속지|끝까지 참|서서 공|반쯤|나오던)/.test(s.slice(s.lastIndexOf('… ') + 2)));
  const u = Math.random() + (said.some(v => /c_(two|three)/.test(v[0])) ? 2 : 0), busy = P.anaAt != null;
  const x = u < (busy ? 0.1 : 0.3) && !told && loc ? rdMatch(loc) : u > 0.66 && u < (busy ? 0.7 : 0.84) ? rdSpeed(X.anim) : u > 0.9 && act ? rdMatch(act.slice(act.lastIndexOf('… ') + 2)) : null;
  if(x) rdSay(P, 0.22, x);
  if(X.balls === pre.b && X.strikes === pre.s){ if(Math.random() < 0.3) rdSay(P, 0.3, rdCount(X)); return; }   // 투 스트라이크 뒤의 파울: 그대로
  const key = X.balls === 3 || X.strikes === 2;
  if(X.balls + X.strikes === 1){ if(Math.random() < 0.35) rdSay(P, 0.3, X.balls ? 'cnt_b1' : 'cnt_s1'); }
  else if(key || P.noCnt || Math.random() < 0.7){ rdSay(P, 0.3, rdCount(X)); P.noCnt = false; } else P.noCnt = true;   // 두 번 이어 빼먹지 않음
}
// 타석이 끝난 뒤의 아웃과 주자, 승부처 한마디
function rdState(P, pre){
  const X = P.X, on = X.bases.some(x => x != null), moved = JSON.stringify(X.bases) !== pre.on, d = Math.abs(runsOf(X.teams[0]) - runsOf(X.teams[1])), end = X.inning >= 7 || X.inning >= X.innings - 1;
  rdSay(P, 0.45, rdOut(X.outs) || (moved ? 'out_0' : null), on ? runClip(X.bases) : moved ? 'run_none' : null);
  const risp = X.bases[1] != null || X.bases[2] != null;
  if(risp && X.bases.every(x => x != null)) rdSay(P, 0.35, Math.random() < 0.5 ? 'c_loaded' : null, ana(0.5, 'a_loaded1', 'a_pinch1'));
  else if(risp && moved && X.outs < 2 && Math.random() < 0.35) rdSay(P, 0.35, end && d <= 1 ? 'c_crucial' : pick1('c_scoring', 'c_pinch'), ana(0.5, 'a_yes1', 'a_yes3', 'a_yes4'));
  else if(risp && moved) rdSay(P, 0.35, ana(0.25, 'a_chance1', 'a_chance2'));
  else if(end && d <= 1) rdSay(P, 0.35, ana(0.15, 'a_close1', 'a_late1'));
  else if(X.outs === 2 && on) rdSay(P, 0.35, ana(0.15, 'a_twoout1', 'a_careful'));
}
// 새 타자: '4번 타자, 1루수. 오늘 2타수 1안타.' 점수는 세 타석에 한 번쯤 다시 부름
function rdBatter(P, fresh){
  const X = P.X, T = batTeam(X), B = curBatter(X), sn = typeof SURNAMES !== 'undefined' ? SURNAMES.indexOf(B.name[0]) + 1 : 0, sid = sn ? `sn_${String(sn).padStart(2, '0')}` : '';
  if(!fresh && X.pa - P.saidPA >= 3) rdSay(P, 0.55, Math.random() < 0.4 ? `inn_${Math.min(12, X.inning)}${X.top ? 't' : 'b'}` : null, rdScore(P));
  rdSay(P, 0.7, `bat_${T.bi + 1}`, rdX(POS[B.pos]), CAST.idx[sid] ? sid : null);
  const st = B.st || {}, ab = st.ab || 0, h = st.h || 0, hr = st.hr || 0;
  if(ab && ab <= 6 && h && h <= 5 && Math.random() < 0.85) rdSay(P, 0.25, rdX('오늘'), rdX(ab + '타수'), rdX(h + '안타'));
  else if(ab >= 2 && !h && CAST.idx.c_rd_nohit && Math.random() < 0.6) rdSay(P, 0.25, 'c_rd_nohit');   // '0안타'는 '영안타'로 들려서 쓰지 않음
  else if(!ab && Math.random() < 0.55) rdSay(P, 0.25, rdX(B.hand === 'L' ? '왼손 타자.' : '오른손 타자.'));
  P.vEnd += 0.2;
}
// 이닝 정리와 공수 교대
function rdHalfEnd(P, evs, pre){
  const X = P.X, e = evs.filter(x => x.k === 'inning').pop(), off = X.teams[pre.top ? 0 : 1], r = X.teams.map(runsOf), d = Math.abs(r[0] - r[1]), rate = anaRate();
  if(P.anaAt == null || e.runs >= 3) rdSay(P, 0.45, inningTalk(e));
  rdSay(P, 0.45, 'change');
  rdSay(P, 0.5, rdX(`${e.inning}회${e.top ? '초' : '말'}`), rdX('끝.'), rdTeam(off), e.hits <= 5 ? rdX(e.hits + '안타') : null, e.runs <= 15 ? rdX(e.runs + '점') : null);
  rdSay(P, 0.45, rdScore(P));
  if(r[0] === r[1] && X.inning >= 3) rdSay(P, 0.3, ana(0.4, 'a_close1'));
  else if(d >= 5 && X.inning >= 4) rdSay(P, 0.3, ana(0.5, 'a_big1'));
  else if(d >= 1 && d <= 3 && X.inning >= X.innings - 2) rdSay(P, 0.3, ana(0.4, 'a_behind1'));
  if(CAST.idx.c_rd_break1 && Math.random() < 0.6) rdSay(P, 0.5, pick1('c_rd_break1', 'c_rd_break2'));
  rdFx(P, { bus:'react', n:'sfx/clap', t:P.vEnd - 0.3, g:0.35 });
  rdSongStop(P, P.vEnd, 1);
  const n = cheerPick('satk', P.songs), t = P.vEnd + 0.3; (P.songs.satk = P.songs.satk || []).push(n);   // 쉬는 동안 응원가 한 대목
  rdFx(P, { bus:'song', brk:1, n:'bgm/' + n, t, off:0, end: t + 7.5, g:[[t, 0], [t + 0.4, 1.3], [t + 5.8, 1.3], [t + 7.5, 0]] });
  P.hold = t + 6.6;
}
// 닫는 말
function* rdClosing(P, evs){
  const X = P.X, r = X.teams.map(runsOf), end = evs.find(e => e.k === 'game' && e.e === 'end') || {}, w = r[0] === r[1] ? -1 : r[0] > r[1] ? 0 : 1, rate = anaRate();
  P.base = P.vEnd + 0.15;
  rdCrowd(P, [{ k:'roar', at:0, far:w === 0, g:w === 0 ? 0.8 : 1, steps:[[0, 1.1]], end:6, rel:3.5 }]);
  rdPut(P, [end.walkoff && !P.seg.voice.slice(-3).some(v => /walkoff/.test(v[0])) ? pick1('r_walkoff', 'r_walkoff2') : 'end'], P.base + 0.1, 0.15); P.vEnd += 1.2;
  rdSay(P, 0.5, 'j_score', rdTeam(X.teams[0]), numClip(r[0]), 'j_vs', numClip(r[1]), rdTeam(X.teams[1]));
  if(w >= 0) rdSay(P, 0.5, 'c_winner', rdTeam(X.teams[w], true)); else rdSay(P, 0.4, 'j_tie');
  rdMark(P, P.base);
  if(rate) rdSay(P, 0.6, w >= 0 ? ana(0.5, 'a_end1') : null, 'a_bye');
  rdSay(P, 0.45, 'c_thanks');
  const n = cheerPick('srally', P.songs), t = P.vEnd + 0.4;
  rdSongStop(P, P.vEnd - 2, 1); rdFx(P, { bus:'song', brk:1, n:'bgm/' + n, t, off:0, end: t + 13, g:[[t, 0], [t + 0.5, 1.3], [t + 9, 1.3], [t + 13, 0]] }); P.hold = t + 12;
  P.seg.kind = 'close'; yield rdCloseSeg(P, 1);
}
// 지금 상황을 짧은 글로 (단추·자물쇠 화면·점자)
function rdSitText(s, teams){
  const n = s.on.map((x, i) => x ? `${i + 1}` : '').filter(Boolean), sc = s.r[0] === s.r[1] ? `${s.r[0]} 대 ${s.r[1]} 동점` : s.r[0] > s.r[1] ? `${s.r[0]} 대 ${s.r[1]}, ${teams[0]} 앞섬` : `${s.r[1]} 대 ${s.r[0]}, ${teams[1]} 앞섬`;
  if(s.over) return `경기 끝. ${teams[0]} ${s.r[0]}, ${teams[1]} ${s.r[1]}.`;
  return `${s.i}회${s.t ? '초' : '말'} ${teams[s.t ? 0 : 1]} 공격. ${sc}. ${s.o}아웃, ${n.length === 3 ? '만루' : n.length ? `주자 ${n.join(', ')}루` : '주자 없음'}. ${s.b}볼 ${s.s}스트라이크. ${s.n}번 타자 ${s.bn}.`;
}

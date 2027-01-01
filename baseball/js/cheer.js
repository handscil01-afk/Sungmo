'use strict';
/* ===================== 응원과 관중 반응 =====================
   1) 응원 배경: 공격하는 팀의 응원가(노래 두 곡을 잘라 만든 CH_SONG 열두 조각)를 한 조각씩 무작위로 틀고, 박수로 마무리한 뒤 조금 쉬었다가 다른 조각으로.
      내 팀 공격이면 우리 응원단이 가까이에서, 상대 공격이면 상대 응원단이 멀리서 들리고, 그사이 우리 쪽은 북과 박수만(네 마디 7.5초를 두 번).
      홈 팀 응원은 크게, 원정 팀 응원은 작게(CH_VENUE): 내가 홈이면 우리 노래가 구장을 채우고, 원정이면 한쪽 구석에서 작게 들림.
      득점권·후반 접전이면 마무리 구간(srally)으로 갈아타고, 수비에서 투 스트라이크면 박수가 빨라짐. 노래를 아직 못 받았으면 북 응원(atk·rally)으로 대신함.
   2) 관중 반응: 안타·장타·홈런·득점·도루·아웃·삼진·실책을 내 팀 기준으로. 좋은 일이면 가까이에서 크게, 상대에게 좋은 일이면 멀리서 환호(가까이에서는 탄식).
      2루타·3루타는 타자가 베이스를 지날 때마다 함성이 한 단계씩 커지고, 다 달릴 때까지 이어짐.
   3) 공 잡는 소리: 뜬공 잡기, 땅볼 집기, 베이스에서 송구 받기를 플레이 계산(playsim.js)의 시각에 맞춰.
   언제 무엇을 낼지(crowdPlan·catchPlan·cheerKey)는 소리 장치 없이도 돌아가는 계산이라 tests/cheer.js로 시험함.

   ---------- 소리 파일 대응표 ----------
   소리를 바꾸려면 sfx/에 같은 이름으로 넣거나, 여기 이름을 바꾸면 됨 (docs/SOUND-MAP.md). 여럿이면 그때그때 하나를 고름 */
const CHEER_SND = {
  // 응원가 (bgm/ 폴더, 만드는 법은 tools/cheer_song.py): 공격 · 득점권이나 후반 접전
  satk:['song-a1', 'song-a2', 'song-a3', 'song-b1', 'song-b2', 'song-b3', 'song-b4', 'song-b6'], srally:['song-a4', 'song-a5', 'song-b5', 'song-b7'],
  // 네 마디짜리 응원 (1분에 128박, 7.5초 + 울림)
  // 이름마다 파일이 둘: 처음 부르는 판(ch-atk1.mp3)과 두 번째로 부르는 판(ch-atk1b.mp3)
  atk:['ch-atk1', 'ch-atk2', 'ch-atk3', 'ch-atk4', 'ch-atk5', 'ch-atk6', 'ch-atk7', 'ch-atk8', 'ch-atk9'],
  rally:['ch-rally1', 'ch-rally2', 'ch-rally3', 'ch-rally4', 'ch-rally5'],
  def:['ch-def1', 'ch-def2', 'ch-def3', 'ch-def4', 'ch-def5'], k2:['ch-k2', 'ch-two2', 'ch-two3'],
  // 한 번 치는 북: 득점·홈런 뒤, 삼진·이닝 끝
  score:['st-score'], out:['st-out'],
  // 관중
  roar:['roar'], groan:['groan'], clap:['clap'], swell:['swell1', 'swell2'],
  // 공 잡는 소리: 포수 미트 · 야수 글러브 · 땅볼 집기
  mitt:['mitt1', 'mitt2'], glove:['glove1', 'glove2', 'glove3'], scoop:['scoop1', 'scoop2'],
};
// 공 잡는 소리의 크기: 방망이 소리(speech.js)보다 확실히 작게. 보통으로 맞은 소리와 5~6dB(들리는 크기로 한 배 반쯤) 차이
const CATCH_VOL = { mitt:0.48, glove:0.52, scoop:0.55 };
const CH_BAR = 60 / 128 * 4, CH_LEN = CH_BAR * 4;
// 응원가 조각: len 다음 소리로 넘어가도 되는 길이(초, 뒤의 울림은 뺌), bar 한 마디(초). 중간에 그칠 때는 마디에 맞춤
const CH_SONG = {
  'song-a1':{ len:30, bar:1.875 }, 'song-a2':{ len:30, bar:1.875 }, 'song-a3':{ len:30.4, bar:1.875 }, 'song-a4':{ len:30, bar:1.875 }, 'song-a5':{ len:24.4, bar:1.875 },
  'song-b1':{ len:28.4, bar:2 }, 'song-b2':{ len:14.6, bar:1.6 }, 'song-b3':{ len:14.3, bar:1.846 }, 'song-b4':{ len:30.8, bar:1.846 }, 'song-b5':{ len:15.6, bar:1.846 }, 'song-b6':{ len:14.3, bar:1.846 }, 'song-b7':{ len:25, bar:1.846 },
};
// 응원 크기: 원정 팀 · 홈 팀 (관중이 적은 2군 구장은 둘의 가운데)
const CH_VENUE = [0.5, 1.25], CH_MINOR = 0.8;
const CHEER_LV = { big:1.5, mid:1, low:0.5, off:0 }, CHEER_NAME = { big:'크게', mid:'보통', low:'작게', off:'끔' };
// 처음 값: 화면 보며 하기는 보통, 소리와 글로 하기는 끔 (화면 낭독기를 덮지 않게. 설정에서 켤 수 있음)
const cheerSet = () => CHEER_LV[SET.cheer] != null ? SET.cheer : VIEW.gfx ? 'mid' : 'off';

/* ---------- 누구 편인지 ----------
   내 팀 번호(0 원정 · 1 홈). 관전이거나 한 기기로 둘이 하면 -1: 이때는 홈 팀 관중이 더 많은 것으로 봄 */
function cheerSide(){
  if(typeof G === 'undefined' || !G) return -1;
  if(typeof NET !== 'undefined' && NET.on) return NET.side;
  return G.focusTeam != null ? G.focusTeam : typeof myTeam === 'function' ? myTeam() : -1;
}
// 팀 ti에게 좋은 일이 났을 때 그 환호가 들리는 자리: far 멀리서, g 크기
const cheerFrom = (ti, me) => me < 0 ? { far:false, g: ti === 1 ? 1 : 0.7 } : ti === me ? { far:false, g:1 } : { far:true, g:0.8 };

/* ---------- 관중 반응 계산 ----------
   o: { evs 사건 목록, tl 공의 시간표(없으면 그림 없이 결과만), anim, hitAt·resAt 중계가 안타·결과를 말하는 시각, top 이 공을 칠 때 초였는지, me 내 팀 }
   돌려주는 것: [{ k:'roar'|'groan'|'clap'|'score'|'out'|'swell', at, far, g, lv, steps:[[시각, 크기]…], end, rel }] 시각은 모두 지금부터 몇 초 뒤 */
function crowdPlan(o){
  const all = o.evs || [], lastP = all.map(e => e.k).lastIndexOf('pitch'), evs = lastP > 0 ? all.slice(lastP) : all;   // 여러 공을 한꺼번에 진행했으면 마지막 공만
  const { tl, me } = o, off = o.top ? 0 : 1, def = 1 - off, out = [];
  const find = (k, f) => evs.find(e => e.k === k && (!f || f(e))), pa = r => !!find('pa', e => e.r === r);
  const pl = find('play'), scores = evs.filter(e => e.k === 'score'), steal = find('steal'), pick = find('pick'), rev = find('reviewEnd'), gend = find('game', e => e.e === 'end'), half = find('inning');
  const ps = tl && o.anim && o.anim.bb && o.anim.bb.ps, C = tl ? tl.contact : 0;
  const hitC = find('contact', e => !e.foul), foulC = !!find('contact', e => e.foul) || !!find('call', e => e.c === 'foul');
  const res = tl ? Math.max(tl.result, o.resAt || 0) : o.resAt || (rev ? 2.4 : steal || pick ? 1.1 : 0.6);
  const roar = (ti, at, lv, hold, x = {}) => { const s = cheerFrom(ti, me); out.push({ k:'roar', at, far:s.far, g:s.g, steps: x.steps || [[at, lv]], end: x.end != null ? x.end : at + hold, rel: x.rel || 1.6 }); };
  const groan = (ti, at, lv) => { if(me === ti) out.push({ k:'groan', at, far:false, g:1, lv }); };          // 아쉬움은 우리 쪽에서만 (멀리서는 들리지 않음)
  const hit1 = (k, ti, at, lv) => { const s = cheerFrom(ti, me); if(!s.far) out.push({ k, at, far:false, g:s.g, lv }); };   // 북 한 번·박수는 우리 쪽만
  const big = scores.some(e => e.walkoff || e.lc), risp = o.risp;
  let done = false;

  // 타구가 날아가는 동안 술렁임
  if(tl && (hitC || foulC)) out.push({ k:'swell', at: C + 0.05, end: hitC ? Math.max(C + 0.3, o.hitAt != null ? o.hitAt : res) : Math.max(C + 0.5, res), far:false, g:1, lv: hitC ? (hitC.bunt ? 0.25 : 0.4) : 0.25 });

  // 안타·장타·홈런 (번트 안타 포함)
  const n = pa('hr') ? 4 : pa('b3') ? 3 : pa('b2') ? 2 : pa('b1') ? 1 : 0;
  if(n){
    const t0 = tl && o.hitAt != null ? Math.max(C + 0.2, o.hitAt) : res, steps = [];
    let end = t0 + 1.9, lv = n === 4 ? 0.95 : 0.62;
    steps.push([t0, lv]);
    if(n === 4){ steps.push([t0 + 1.2, 1.15]); end = t0 + 6.5; hit1('score', off, t0 + 1.4, 1); }
    else if(ps){
      // 베이스를 지날 때마다 한 단계씩: 1루를 돌 때, 2루에 닿을 때, 3루에 닿을 때
      const bt = ps.bt || [], reach = Math.max(n, ps.batTried || 0) - (ps.batOut ? 1 : 0);
      for(let b = 0; b < Math.min(reach, 4); b++) if(bt[b] != null && (b > 0 || reach > 1) && C + bt[b] > steps[steps.length - 1][0] + 0.25){ lv = [0.72, 0.9, 1.05, 1.15][b]; steps.push([C + bt[b], lv]); }
      // 앞 주자가 홈에 들어올 때도
      (ps.rm || []).filter(m => m.to === 3 && m.t).sort((a, b) => a.t - b.t).forEach(m => { const t = C + m.t; if(t > t0 + 0.3) steps.push([t, null]); });
      steps.sort((a, b) => a[0] - b[0]);
      let cur = steps[0][1]; steps.forEach(s => { cur = s[1] == null ? Math.min(1.2, cur + 0.14) : Math.max(cur, s[1]); s[1] = cur; });
      end = steps[steps.length - 1][0] + (n > 1 || scores.length ? 2.6 : 1.7);
      if(ps.batOut){ const t = C + ps.batOut.t; end = Math.min(end, Math.max(t0 + 0.6, t + 0.1)); steps.splice(0, steps.length, ...steps.filter(s => s[0] <= end)); roar(def, t + 0.05, 0.6, 1.2); groan(off, t + 0.15, 0.7); }   // 더 뛰다가 아웃
    } else { if(n > 1){ steps.push([t0 + 0.9, [0, 0, 0.85, 1.0][n]]); end = t0 + 3 + n * 0.4; } }
    if(big){ steps.forEach(s => { s[1] = Math.min(1.25, s[1] + 0.12); }); end += 1.5; }
    roar(off, t0, 0, 0, { steps, end, rel: n > 1 || big ? 2.8 : 1.8 });
    if(n < 4 && scores.length) hit1('score', off, end - 0.6, 0.8);
    groan(def, t0 + 0.15, [0, 0.4, 0.6, 0.7, 0.9][n]);
    done = true;
  }
  // 도루: 뛰는 동안 술렁이고, 성공하면 환호, 잡히면 상대 환호와 탄식. 그림(공이 미트에 들어간 뒤 베이스 장면)과 중계의 가운데쯤
  if(steal){
    const t = tl ? C + 2.0 : 1.2;
    out.push({ k:'swell', at: Math.max(0.1, t - 1.3), end: t, far:false, g:1, lv:0.45 });
    if(steal.safe){ roar(off, t, 0.75, 1.6); hit1('out', off, t + 0.7, 0.7); groan(def, t + 0.1, 0.5); }
    else { roar(def, t, 0.72, 1.5); groan(off, t + 0.1, 0.75); }
    done = true;
  }
  if(pick && !pick.safe){ roar(def, 1.15, 0.72, 1.4); groan(off, 1.25, 0.7); done = true; }
  if(!done){
    const err = pl && pl.kind === 'err', sac = scores.length && (pa('out') || err);
    if(pa('k')){ const t = tl ? C + 0.12 : res; roar(def, t, half ? 0.85 : 0.66, half ? 2.0 : 1.3); hit1('out', def, t + 0.5, half ? 1 : 0.8); groan(off, t + 0.1, risp ? 0.75 : 0.45); }
    else if(pa('out')){
      const great = ps && (ps.ev || []).some(e => e.k === 'catch' && (e.dive || e.far)), dp = pl && (pl.outs || 0) >= 2;
      const lv = great ? 0.95 : dp ? 0.9 : half ? 0.8 : 0.5;
      if(!sac) roar(def, res + 0.05, lv, great || dp || half ? 1.9 : 0.9, { rel: 1.3 });
      if(!sac && (dp || half || great)) hit1('out', def, res + 0.55, 0.9);
      else if(!sac) hit1('clap', def, res + 0.2, 0.5);
      if(!sac) groan(off, res + 0.12, hitC && hitC.big || dp ? 0.75 : risp ? 0.65 : 0.32);
    }
    else if(err || pa('safe')){ roar(off, res, 0.62, 1.5); groan(def, res + 0.1, 0.55); }
    else if(pa('bb')){ hit1('clap', off, (tl ? C : 0.2) + 0.5, 0.6); }
    // 아웃·볼넷·폭투 사이에 들어온 점수 (희생타, 밀어내기 등)
    if(scores.length){
      const home = ps && (ps.rm || []).filter(m => m.to === 3 && m.t).map(m => C + m.t).sort((a, b) => a - b)[0], t = Math.max(res, home || 0) + 0.1;
      roar(off, t, big ? 1.0 : 0.8, 2.4, { rel:2.2 }); hit1('score', off, t + 1.2, 0.8); groan(def, t + 0.2, 0.6);
    }
  }
  if(gend && gend.winner >= 0){ const t = Math.max(res + 0.6, ...out.filter(x => x.k === 'roar').map(x => x.steps[x.steps.length - 1][0])); roar(gend.winner, t, 1.15, 6, { rel:3.5 }); hit1('score', gend.winner, t + 0.8, 1); }
  return out;
}

/* ---------- 공 잡는 소리 계산 ----------
   돌려주는 것: [{ at, k:'glove'|'scoop'|'mitt', v }] */
function catchPlan(anim, tl, evs){
  if(!anim || !tl) return [];
  const out = [], C = tl.contact, ps = anim.bb && anim.bb.ps, ff = (evs || []).find(e => e.k === 'foulfly');
  const far = pos => typeof POS_OF !== 'undefined' && POS_OF.includes(pos);
  const foul = (evs || []).some(e => e.k === 'call' && e.c === 'foul');   // 번트 파울은 그림 이름이 'take'라서 따로 봄
  if((anim.res === 'take' || anim.res === 'whiff') && !foul) out.push({ at: C, k:'mitt', v:0.85 });
  else if(anim.res === 'inplay' && ps && ps.kind !== 'hr'){
    const ev = ps.ev || [], dropped = t => ev.some(e => (e.k === 'error' || e.k === 'bobble') && Math.abs(e.t - t) < 0.06);
    ev.forEach(e => {
      if(e.k === 'catch') out.push({ at: C + e.t, k:'glove', v: far(e.pos) ? 0.75 : 0.95 });
      else if(e.k === 'field') out.push({ at: C + e.t, k:'scoop', v:0.95 });
      else if(e.k === 'pickup') out.push({ at: C + e.t, k:'scoop', v: far(e.pos) ? 0.5 : 0.8 });
      else if(e.k === 'ball' && e.t0 > 0.05 && BASE_XY.some(b => dist2(b, e.to) < 0.6) && !dropped(e.t1)) out.push({ at: C + e.t1, k:'glove', v:0.95 });   // 송구를 받음
    });
  }
  else if(ff && ff.caught) out.push({ at: tl.result, k:'glove', v:0.85 });
  if((evs || []).some(e => e.k === 'steal' && e.w !== 'wild')) out.push({ at: C + 1.9, k:'glove', v:0.7 });   // 포수의 송구를 베이스에서 받음
  return out.sort((a, b) => a.at - b.at);
}

/* ---------- 응원 배경을 고르기 ---------- */
// 지금 상황에 맞는 응원 이름표: 'n:atk'(우리 공격) 'n:rally'(우리 기회) 'f:atk'·'f:rally'(상대 공격) 뒤에 '+k2'(투 스트라이크)
function cheerKey(G, me){
  const off = G.top ? 0 : 1, late = G.inning >= Math.max(2, G.innings - 1), close = Math.abs(runsOf(G.teams[0]) - runsOf(G.teams[1])) <= 2;
  const rally = G.bases[1] != null || G.bases[2] != null || (late && close && G.bases[0] != null);
  const near = me < 0 || off === me;
  return `${near ? 'n' : 'f'}:${rally ? 'rally' : 'atk'}${!near && G.strikes === 2 ? '+k2' : ''}`;
}
// 이름표에 맞는 응원 갈래: [{ cat 갈래, far 멀리서, g 크기 }]. 상대 공격이면 상대 응원은 멀리서, 우리 쪽 북과 박수는 한 번 걸러 함께
function cheerParts(key, n){
  const [side, st] = key.split(':'), main = /rally/.test(st) ? 'rally' : 'atk';
  if(side === 'n') return [{ cat: main, far:false, g:1 }];
  if(/k2/.test(st)) return [{ cat:'k2', far:false, g:0.95 }];
  return [{ cat: main, far:true, g:0.85 }, ...(n % 2 === 0 ? [{ cat:'def', far:false, g:0.6 }] : [])];
}
// 그 응원을 부르는 팀(0 원정 · 1 홈). 북과 박수(def·k2)는 내 팀, 나머지는 공격 팀. 내 팀이 없으면(관전) 지금 공격하는 팀
const cheerTeam = (cat, key, me, top) => me < 0 ? (top ? 0 : 1) : cat === 'def' || cat === 'k2' || key[0] === 'n' ? me : 1 - me;
const cheerVenue = (ti, G) => G && G.career && G.career.minor ? CH_MINOR : CH_VENUE[ti];
// 상황이 key로 바뀌었을 때 부르던 것을 그치고 갈아탈지. 노래는 웬만하면 끝까지: 공격이 바뀌거나, 수비에서 투 스트라이크가 되거나 풀리거나, 우리 쪽에 기회가 왔을 때만
function cheerSwap(cur, key){
  if(!cur || cur.key === key) return false;
  if(!cur.song || cur.key[0] !== key[0] || /k2/.test(cur.key) !== /k2/.test(key)) return true;
  return key === 'n:rally' && cur.parts[0].cat === 'satk';
}
// 갈래에서 다음 응원 고르기: 최근에 나온 것(갈래의 절반까지)은 빼고 무작위로
function cheerPick(cat, hist){
  const L = CHEER_SND[cat], h = (hist[cat] || []).slice(-Math.floor(L.length / 2) || L.length), a = L.length > 1 ? L.filter(x => !h.includes(x)) : L;
  return a[Math.floor(Math.random() * a.length)];
}
/* 다음에 낼 응원. 노래(satk·srally)는 한 조각을 한 번, 북과 박수는 같은 상황이면 한 번 더(두 번째 판). 다 불렀거나 상황이 바뀌었으면 새 응원.
   상대 공격이면 상대 노래와 우리 쪽 북·박수를 번갈아 냄(빠르기가 달라 겹치지 않음). 노래가 없을 때는 북 응원끼리 겹침.
   st: { song, pass 몇 번 불렀는지, n 몇 번째 응원, hist 갈래마다 최근 응원, up 갈래마다 미리 골라 둔 응원, cut 부르다 만 노래 { side, name, pos } }, has(이름): 소리가 준비됐는지
   돌려주는 것: { parts:[{ cat, name, far, g, from 노래의 몇 초부터 }], len 다음 응원까지 몇 초, rest 그 가운데 쉬는 시간(초) }. 아직 받지 못했으면 null */
function cheerNext(st, key, has = () => true){
  const S = st.song, songOf = p => CHEER_SND['s' + p.cat] && CHEER_SND['s' + p.cat].some(x => has(x));
  // 북 응원으로 대신하던 중에 노래가 준비됐으면 바로 노래로
  const late = S && !S.song && S.parts[0].cat !== 'def' && songOf(S.parts[0]);
  if(!S || S.key !== key || S.song || late || st.pass >= 2){
    let L = cheerParts(key, st.n), from = 0, song = false;
    const cut = st.cut;
    if(songOf(L[0])){
      song = true; st.cut = null; L = [{ ...L[0], cat:'s' + L[0].cat }];
      if(cut && cut.side === key[0] && has(cut.name)) from = cut.pos;
      else if(key[0] === 'f' && S && S.song && S.key[0] === 'f'){ L = [{ cat:'def', far:false, g:0.7 }]; song = false; }   // 상대 노래 하나가 끝나면 우리 쪽 북과 박수
    }
    const parts = L.map(p => {
      if(from) return { ...p, name: cut.name, from };
      const last = (st.hist[p.cat] || []).slice(-1)[0], up = st.up[p.cat];
      const name = up && has(up) ? up : CHEER_SND[p.cat].find(x => x !== last && has(x));   // 미리 고른 것을 아직 못 받았으면 받아 둔 다른 것으로
      return name && { ...p, name };
    });
    if(!parts[0]) return null;
    st.song = { key, song, parts: parts.filter(Boolean) }; st.pass = 0; st.n++;
    if(!from) st.song.parts.forEach(p => { (st.hist[p.cat] = st.hist[p.cat] || []).push(p.name); st.hist[p.cat] = st.hist[p.cat].slice(-8); st.up[p.cat] = cheerPick(p.cat, st.hist); });
  }
  st.pass++;
  const N = st.song;
  if(N.song){ const p = N.parts[0], rest = 2.2 + st.n % 3 * 0.7; return { parts:[p], len: CH_SONG[p.name].len - (p.from || 0) + rest, rest }; }
  const rest = st.pass === 2 ? (1 + st.n % 2) * CH_BAR : 0;
  return { parts: N.parts.map(p => ({ ...p, name: st.pass === 2 && has(p.name + 'b') ? p.name + 'b' : p.name })), len: CH_LEN + rest, rest };
}

/* ---------- 소리 내기 ---------- */
const CHEER = { bed:null, near:null, far:null, src:[], now:[], next:0, st:{ song:null, pass:0, n:0, hist:{}, up:{}, cut:null }, key:'', quiet:[0, 0], srUntil:0, bad:{} };
const chPick = k => { const L = CHEER_SND[k]; return L[Math.floor(Math.random() * L.length)]; };
// 소리 길: 가까운 응원 · 원정 응원석(near와 같되 조금 먹먹하게) · 멀리서(높은 소리를 깎고 메아리를 더함) → 응원 전체 크기(bed) → 스피커. 관중 반응은 크기 조절(bed)을 거치지 않음
function cheerBus(c){
  if(CHEER.ctx === c) return CHEER;
  const farTo = dest => {
    const inp = c.createGain(), lpf = c.createBiquadFilter(), g = c.createGain(), d = c.createDelay(1), dg = c.createGain();
    lpf.type = 'lowpass'; lpf.frequency.value = 1500; lpf.Q.value = 0.3; g.gain.value = 0.62; d.delayTime.value = 0.21; dg.gain.value = 0.3;
    inp.connect(lpf); lpf.connect(g); g.connect(dest); g.connect(d); d.connect(dg); dg.connect(dest);
    return inp;
  };
  const bed = c.createGain(); bed.gain.value = 0; bed.connect(c.destination);
  const away = c.createBiquadFilter(); away.type = 'lowpass'; away.frequency.value = 3800; away.Q.value = 0.3; away.connect(bed);
  const react = c.createGain(); react.gain.value = 1; react.connect(c.destination);
  Object.assign(CHEER, { ctx: c, bed, near: bed, away, far: farTo(bed), react, reactFar: farTo(react) });
  return CHEER;
}
function cheerLoad(names){ names.forEach(n => { if(!RECBUF[n] && !RECLOAD[n] && !(CHEER.bad[n] > Date.now())){ CHEER.bad[n] = Date.now() + 8000; recLoad(n); } }); }   // 못 받으면 8초 뒤에 다시
function chPlay(c, name, t, gain, dest, list, from = 0){
  const buf = RECBUF[name]; if(!buf){ cheerLoad([name]); return null; }
  const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = gain; s.connect(g); g.connect(dest); s.start(Math.max(c.currentTime, t), from);
  if(from){ g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.4); }   // 부르다 만 자리부터는 서서히
  const x = { s, g, t0: t, t1: t + buf.duration - from, name }; list.push(x); s.onended = () => { const i = list.indexOf(x); if(i >= 0) list.splice(i, 1); };
  return x;
}
// 관중 반응을 부드럽게 줄이며 끝냄 (다음 공을 던질 때)
function crowdFade(c, tc = 0.45){ CHEER.now.splice(0).forEach(x => { try{ const g = x.g.gain, t = c.currentTime; if(g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t); g.setTargetAtTime(0, t, tc); x.s.stop(t + tc * 5); }catch(e){} }); }
function crowdPlay(c, plan){
  if(!plan.length) return;
  const B = cheerBus(c), now = c.currentTime; let q0 = Infinity, q1 = 0;
  plan.forEach(p => {
    const dest = p.far ? B.reactFar : B.react, at = now + p.at;
    if(p.k === 'roar' || p.k === 'swell'){
      const nm = p.k === 'swell' ? chPick('swell') : 'roar', buf = RECBUF[nm];
      if(!buf){ cheerLoad([nm]); if(p.k === 'roar') cheer(c, p.at, p.steps[0][1] > 0.9, p.g); return; }
      const s = c.createBufferSource(), g = c.createGain(), end = now + p.end, rel = p.rel || 0.8; s.buffer = buf; s.connect(g); g.connect(dest); g.gain.setValueAtTime(0.0001, at);
      if(p.k === 'swell'){ g.gain.linearRampToValueAtTime(p.lv * 1.6 * p.g, Math.max(end, at + 0.2)); g.gain.linearRampToValueAtTime(0, Math.max(end, at + 0.2) + 0.9); s.start(at, Math.random() * Math.max(0, buf.duration - (Math.max(end, at + 0.2) + 1 - at))); s.stop(Math.max(end, at + 0.2) + 1); }
      else {
        // 크기 계단: 단계마다 0.35초에 걸쳐 커지고, 그사이는 그대로 이어짐
        let prev = 0;
        p.steps.forEach(([t, lv], i) => { const a = now + t, v = lv * 0.62 * p.g; if(i) g.gain.setValueAtTime(prev, a); g.gain.linearRampToValueAtTime(v, a + (i ? 0.45 : 0.22)); prev = v; });
        const e2 = Math.max(end, now + p.steps[p.steps.length - 1][0] + 0.5); g.gain.setValueAtTime(prev, e2); g.gain.linearRampToValueAtTime(0, e2 + rel);
        const len = e2 + rel - at, off = Math.random() * Math.max(0, Math.min(6, buf.duration - len - 0.2)); s.start(at, off); s.stop(e2 + rel + 0.05);
        if(p.steps[0][1] >= 0.6) cheer(c, p.at, p.steps[p.steps.length - 1][1] > 0.94, p.g * (p.far ? 0.45 : 0.75), dest, CHEER.now);   // 녹음한 환호를 얹어 목소리가 살아 있게
        q0 = Math.min(q0, p.at); q1 = Math.max(q1, p.end + rel * 0.5);
      }
      const x = { s, g }; CHEER.now.push(x); s.onended = () => { const i = CHEER.now.indexOf(x); if(i >= 0) CHEER.now.splice(i, 1); };
    }
    else chPlay(c, chPick(p.k), at, p.lv * p.g * ({ groan:0.7, clap:0.5, score:0.62, out:0.55 })[p.k], dest, CHEER.now);
  });
  if(q1 > 0) CHEER.quiet = [now + q0, now + q1];   // 함성이 나는 동안 응원 배경은 물러남
}
// 결과 하나의 소리: playRec이 부름 (tl·anim은 공을 던진 결과일 때만). 돌려주는 값: 공 잡는 소리를 냈는지
function cheerResult(c, o){
  const evs = o.evs || [], me = cheerSide();
  crowdFade(c);
  if(!evs.length) return;
  const top = typeof G === 'undefined' || !G ? false : evs.some(e => e.k === 'inning') ? !G.top : G.top;   // 이 공을 칠 때가 초인지 (3아웃으로 넘어갔으면 이미 뒤집힘)
  crowdPlay(c, crowdPlan({ ...o, me, top }));
  // 결과가 보이기 전에 응원이 먼저 바뀌어 결과를 알려 주지 않게, 그때까지 지금 응원을 그대로 둠
  CHEER.holdKey = c.currentTime + Math.max(o.tl ? o.tl.result : 0.5, o.resAt || 0, o.hitAt || 0) + 1.2;
  catchPlan(o.anim, o.tl, evs).forEach(x => { const nm = chPick(x.k); if(RECBUF[nm]) recPlay(c, nm, x.at, x.v * CATCH_VOL[x.k], 0, SFX.hit); else { cheerLoad([nm]); try{ SOUNDS[x.k === 'mitt' ? 'glove' : 'mitt'](c, c.currentTime + x.at); }catch(e){} } });
}

// 응원 배경이 나야 하는 때인지
const cheerWant = () => SET.snd !== false && SET.sndKind !== 'synth' && CHEER_LV[cheerSet()] > 0 && !document.hidden && !!(UI.S && UI.S.board) && typeof G !== 'undefined' && !!G && !G.over && !G.pre;
function cheerStop(){ const c = CHEER.ctx; if(!CHEER.src.length && !CHEER.next) return; cheerCut(c.currentTime); CHEER.src.splice(0).forEach(x => { try{ x.g.gain.setTargetAtTime(0, c.currentTime, 0.25); x.s.stop(c.currentTime + 1.2); }catch(e){} }); CHEER.next = 0; CHEER.key = ''; CHEER.st.song = null; }
// 노래를 중간에 그칠 때 자리를 적어 둠: 곧 같은 팀이 다시 부르면 거기부터 이어 감 (투 스트라이크 박수나 잠깐 연 메뉴 뒤에 첫머리만 되풀이되지 않게)
function cheerCut(t){
  const S = CHEER.st.song, p = S && S.song && S.parts[0], pos = p ? t - CHEER.start + (p.from || 0) : 0;
  CHEER.st.cut = p && pos > 2 && pos < CH_SONG[p.name].len - 6 ? { side: S.key[0], team: CHEER.team, name: p.name, pos, at: t } : null;
}
// 메모리를 아끼려고, 지금 부르는 응원과 갈래마다 다음에 부를 것만 풀어 두고 나머지는 비움 (북 하나가 약 3MB, 노래 한 조각이 6~12MB)
function cheerStock(){
  const st = CHEER.st, now = st.song ? st.song.parts.map(p => p.name) : [], song = n => !!CH_SONG[n];
  Object.keys(CHEER_SND).filter(k => /^(s?atk|s?rally|def|k2)$/.test(k)).forEach(k => { if(!st.up[k]) st.up[k] = cheerPick(k, st.hist); });
  // 노래가 준비됐으면 그 갈래의 북 응원은 풀지 않음
  const up = Object.keys(st.up).filter(k => !(k === 'atk' || k === 'rally') || !RECBUF[st.up['s' + k]]).map(k => st.up[k]);
  const want = [...now, ...now.filter(n => !song(n)).map(n => n + 'b'), ...(st.cut ? [st.cut.name] : []), ...up], keep = new Set([...want, ...CHEER.src.map(x => x.name)]);
  Object.keys(RECBUF).forEach(n => { if(/^(ch|song)-/.test(n) && !keep.has(n)){ delete RECBUF[n]; delete RECLOAD[n]; delete CHEER.bad[n]; } });
  cheerLoad(want);
}
// 0.15초마다: 다음 응원을 미리 걸어 두고, 중계·안내·함성이 나는 동안 배경을 줄임
function cheerTick(){
  const c = SFX.ctx;
  if(!c || c.state !== 'running' || !cheerWant()){ cheerStop(); return; }
  const B = cheerBus(c), now = c.currentTime;
  cheerStock();
  // 크기: 말소리가 나오면 줄이고, 끝나면 천천히 되돌림
  const talk = typeof CAST !== 'undefined' && CAST.src.some(s => s.t0 <= now + 0.12 && s.t1 > now), wait = !!G.review || !!G.pendingThrow;
  const guide = (typeof GUIDE !== 'undefined' && !!GUIDE.src) || (typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking) || CHEER.srUntil > now, call = typeof VC !== 'undefined' && VC.on;
  const lv = CHEER_LV[cheerSet()] * 0.42 * (now >= CHEER.quiet[0] - 0.1 && now < CHEER.quiet[1] ? 0.2 : 1) * (talk ? 0.45 : 1) * (guide ? 0.3 : 1) * (wait ? 0.6 : 1) * (call ? 0.35 : 1);
  if(Math.abs(lv - (CHEER.lv || 0)) > 0.004 || CHEER.lvCtx !== c){ B.bed.gain.cancelScheduledValues(now); B.bed.gain.setTargetAtTime(lv, now, lv < (CHEER.lv || 0) ? 0.07 : 0.45); CHEER.lv = lv; CHEER.lvCtx = c; }
  // 경기 밖 배경음악이 다 사그라든 뒤에 시작 (노래 둘이 겹치지 않게)
  if(!CHEER.next && typeof BGM !== 'undefined' && (BGM.v || BGM.offAt > now + 0.9)) return;
  // 상황이 바뀌면 다음 마디에서 갈아탐 (결과가 다 보인 뒤에)
  const st = CHEER.st, me = cheerSide(), key = cheerKey(G, me), free = !(CHEER.holdKey > now), team = cheerTeam('', key, me, G.top);
  if(CHEER.next && free && (key !== CHEER.key || team !== CHEER.team) && CHEER.start != null){
    if(team !== CHEER.team || cheerSwap(st.song, key)){
      const p = st.song && st.song.song ? st.song.parts[0] : null, len = p ? CH_SONG[p.name].bar : CH_BAR, t0 = CHEER.start - (p && p.from || 0);
      const bar = t0 + Math.ceil((now + 0.12 - t0) / len) * len;
      if(bar < CHEER.next - 0.05){
        if(/k2/.test(key)) cheerCut(bar);   // 투 스트라이크가 끝나면 부르던 자리부터 다시
        CHEER.src.forEach(x => { try{ if(x.t0 >= bar - 0.02) x.s.stop(); else if(x.t1 > bar){ x.g.gain.setTargetAtTime(0, bar, CH_SONG[x.name] ? 0.3 : 0.12); x.s.stop(bar + 2); } }catch(e){} });
        CHEER.next = bar + (p && team !== CHEER.team ? 1 : 0);   // 공격이 바뀌면 한숨 돌리고
      }
      if(team !== CHEER.team) st.cut = null;
      if(st.song) st.song = { ...st.song, key:'' };   // 다음 것은 새로 고름
    }
    CHEER.key = key; CHEER.team = team;
  }
  if(!CHEER.next || CHEER.next < now){ CHEER.next = now + 0.2; CHEER.key = key; CHEER.team = team; }
  if(CHEER.next < now + 0.5){
    if(free){ CHEER.key = key; CHEER.team = team; }
    if(st.cut && (now - st.cut.at > 40 || st.cut.team !== CHEER.team)) st.cut = null;
    const x = cheerNext(st, CHEER.key, n => !!RECBUF[n]);
    if(!x){ CHEER.next = now + 0.6; return; }   // 아직 받는 중
    x.parts.forEach(p => {
      const ti = me < 0 ? CHEER.team : cheerTeam(p.cat, CHEER.key, me, G.top), v = p.g * cheerVenue(ti, G), dest = p.far ? B.far : ti === 0 ? B.away : B.near;
      chPlay(c, p.name, CHEER.next, v, dest, CHEER.src, p.from);
      if(CH_SONG[p.name] && RECBUF.clap) chPlay(c, 'clap', CHEER.next + x.len - x.rest - 0.25, v * 0.5, dest, CHEER.src);   // 노래가 끝나면 박수
    });
    CHEER.start = CHEER.next; CHEER.next += x.len;
  }
}
if(typeof window !== 'undefined' && window.setInterval) setInterval(() => { try{ cheerTick(); }catch(e){} }, 150);
// 처음 누를 때 관중·글러브 소리를 미리 받음 (첫 공부터 나오게)
if(typeof document !== 'undefined') ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if(SET.snd !== false && SET.sndKind !== 'synth') cheerLoad([...CHEER_SND.roar, ...CHEER_SND.groan, ...CHEER_SND.clap, ...CHEER_SND.score, ...CHEER_SND.out, ...CHEER_SND.mitt, ...CHEER_SND.glove, ...CHEER_SND.scoop, ...CHEER_SND.swell]); }, { capture:true, once:true }));

// 응원·관중 반응·공 잡는 소리 시험: 소리 장치 없이 계산(cheer.js의 crowdPlan·catchPlan·cheerKey·cheerPhrase)만 여러 경기에 돌려 빠진 소리와 엉뚱한 편의 환호를 찾음.
// 사용법: node baseball/tests/cheer.js [경기 수]
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js'), sfx = path.join(__dirname, '..', 'sfx');
globalThis.SET = {}; globalThis.VIEW = { gfx:true };
['data.js', 'engine.js', 'playsim.js', 'timeline.js', 'ai.js', 'cheer.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }));
const N = +process.argv[2] || 60, bad = [], cnt = {};
const no = (m, x) => { if(bad.length < 20) bad.push(m + ' ' + JSON.stringify(x || '').slice(0, 400)); };
const tick = k => { cnt[k] = (cnt[k] || 0) + 1; };

// 1) 대응표의 파일이 모두 있고, 오프라인 저장 목록(sw.js)에도 있는지
const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
Object.values(CHEER_SND).flat().forEach(n => { if(!fs.existsSync(path.join(sfx, n + '.mp3'))) no('파일 없음', n); if(!sw.includes(`'${n}'`)) no('sw.js 목록에 없음', n); });
['atk', 'rally', 'def', 'k2'].flatMap(k => CHEER_SND[k]).forEach(n => { if(!fs.existsSync(path.join(sfx, n + 'b.mp3'))) no('두 번째 판 파일 없음', n); });
if(!sw.includes('./js/cheer.js')) no('sw.js에 cheer.js 없음');

// 2) 경기를 돌리며 결과마다 확인. 내 팀이 원정·홈·없음인 세 경우 모두
for(let g = 0; g < N; g++) for(const mode of ['detail', 'simple']){
  const G = globalThis.G = newGame({ mode, innings:9, unit: g % 2 ? 'pitch' : 'pa', teams:[TEAMS[g % 10].key, TEAMS[(g + 3) % 10].key], ctrl:['cpu', 'cpu'], seed: 7000 + g }); flush(G);
  let guard = 0;
  while(!G.over && guard++ < 3000){
    const top = G.top, risp = G.bases[1] != null || G.bases[2] != null, n0 = G.anim ? G.anim.n : 0;
    // 번트·도루를 자주 시켜 드문 장면도 모음
    let off = aiOffChoice(G); if(!G.review && mode === 'detail'){ if(guard % 9 === 0 && G.strikes < 2) off = { k:'bunt', g:null }; else if(guard % 7 === 0 && stealCands(G).length) off = { k:'steal', g:null, from: stealCands(G)[0] }; }
    const r = G.review ? resolveReview(G, aiChallenge(G)) : playStep(G, aiDefChoice(G), off), evs = r.events, A = G.anim;
    const tl = evs.some(e => e.k === 'pitch') && A && A.n !== n0 ? playTL(A, evs) : null, hm = tl ? hitMoment(A) : null, hitAt = hm != null ? tl.contact + hm : null;
    const pa = x => evs.some(e => e.k === 'pa' && e.r === x), offT = top ? 0 : 1;
    if(evs.some(e => e.k === 'review')) continue;
    for(const me of [-1, 0, 1]){
      const plan = crowdPlan({ evs, tl, anim: tl ? A : null, hitAt, resAt:0, top, me, risp }), roars = plan.filter(p => p.k === 'roar');
      plan.forEach(p => { if(!(p.at >= 0) || (p.end != null && !(p.end > p.at)) || (p.steps && p.steps.some(s => !(s[1] > 0) || !(s[0] >= p.at - 0.01)))) no('시각이나 크기가 이상함', p); });
      const fromT = ti => roars.filter(p => me < 0 ? p.g === (ti === 1 ? 1 : 0.7) : p.far === (ti !== me));
      const hit = pa('b1') || pa('b2') || pa('b3') || pa('hr');
      if(hit){
        const L = fromT(offT); if(!L.length) no('안타인데 공격 팀 환호가 없음', evs);
        else { const p = L[0], ps = tl && A.bb && A.bb.ps; tick('안타');
          if(evs.some(e => e.k === 'play' && e.bunt)) tick('번트 안타');
          for(let i = 1; i < p.steps.length; i++) if(p.steps[i][1] < p.steps[i - 1][1] || p.steps[i][0] < p.steps[i - 1][0]) no('베이스를 도는데 환호가 줄거나 순서가 거꾸로임', p);
          if(ps && (pa('b2') || pa('b3')) && !ps.batOut){ tick('장타'); if(p.steps.length < 2) no('장타인데 환호가 한 단계뿐', [p, ps.bt]); if(p.end < tl.contact + ps.runT) no('타자가 다 달리기 전에 환호가 끝남', [p, ps.runT]); if(p.steps[p.steps.length - 1][1] <= p.steps[0][1]) no('장타 환호가 커지지 않음', p); }
          if(me === 1 - offT && !plan.some(x => x.k === 'groan')) no('맞았는데 우리 쪽 탄식이 없음', plan); }
      }
      const st = evs.find(e => e.k === 'steal'); if(st){ tick(st.safe ? '도루 성공' : '도루 실패'); if(!fromT(st.safe ? offT : 1 - offT).length) no('도루 반응 없음', evs); }
      if(!hit && !st && (pa('out') || pa('k')) && !evs.some(e => e.k === 'score')){ tick('아웃'); const L = fromT(1 - offT); if(!L.length) no('아웃인데 수비 팀 환호가 없음', evs); if(me === offT && L.some(p => !p.far)) no('내가 공격인데 아웃 환호가 가까이에서 남', plan); if(me === 1 - offT && L.some(p => p.far)) no('내가 수비인데 아웃 환호가 멀리서 남', plan); }
      if(evs.some(e => e.k === 'score') && !fromT(offT).length) no('득점인데 환호가 없음', evs);
    }
    if(tl){ const L = catchPlan(A, tl, evs), ps = A.bb && A.bb.ps;
      if(L.some(x => !(x.at > 0))) no('잡는 소리 시각이 이상함', L);
      if(A.res === 'inplay' && ps && ps.kind !== 'hr'){ tick('타구'); if(!L.length) no('타구인데 공 잡는 소리가 없음', ps); if(['go', 'dp'].includes(ps.kind) && !L.some(x => x.k === 'glove') && !(ps.ev || []).some(e => e.k === 'carry')) no('1루 송구 받는 소리가 없음', ps); }
      if(['take', 'whiff'].includes(A.res) && !evs.some(e => e.k === 'call' && e.c === 'foul') && L[0].k !== 'mitt') no('포수 미트 소리가 없음', L); }
    // 응원 고르기: 파일이 있는 이름만, 상대 공격이면 큰 응원은 멀리서
    for(const me of [-1, 0, 1]){ if(G.over) break; const key = cheerKey(G, me), L = cheerNext({ song:null, pass:0, n: guard, hist:{}, up:{} }, key).parts; tick(key); if(!L.length || L.some(p => !p.name)) no('응원이 비었음', key); if(me >= 0 && batIdx(G) !== me && !/k2/.test(key) && !L[0].far) no('상대 공격인데 응원이 가까이에서 남', key); }
  }
}
['안타', '번트 안타', '장타', '도루 성공', '도루 실패', '아웃', '타구', 'n:atk', 'n:rally', 'f:atk', 'f:rally', 'f:atk+k2'].forEach(k => { if(!cnt[k]) no('시험에 나오지 않은 장면', k); });
// 3) 응원 이어 부르기: 상황이 그대로면 하나를 두 번(두 번째는 b) 부르고 쉰 뒤 다른 응원으로. 모든 응원이 돌아가며 나오는지
{
  const st = { song:null, pass:0, n:0, hist:{}, up:{} }, seen = {}, keys = ['n:atk', 'n:rally', 'f:atk', 'f:rally', 'f:atk+k2']; let key = 'n:atk', prev = null, lastBy = {};
  for(let i = 0; i < 6000; i++){
    if(Math.random() < 0.25) key = keys[Math.floor(Math.random() * keys.length)];
    ['atk', 'rally', 'def', 'k2'].forEach(k => { if(!st.up[k]) st.up[k] = cheerPick(k, st.hist); });
    const x = cheerNext(st, key), nm = x.parts[0].name, base = nm.replace(/(\d)b$/, '$1'), cat = x.parts[0].cat; x.parts.forEach(p => { seen[p.name] = (seen[p.name] || 0) + 1; });
    const cont = prev && prev.key === key && prev.pass === 1;
    if(cont && nm !== prev.base + 'b') no('두 번째로 부르지 않음', [prev, nm]);
    if(!cont){ if(nm !== base) no('처음부터 두 번째 판이 나옴', nm); if(lastBy[cat] === base) no('방금 나온 응원을 바로 다시 고름', base); }
    if((x.rest > 0) !== !!cont) no('쉬는 자리가 다름', x);
    lastBy[cat] = base; prev = { key, base, pass: cont ? 2 : 1 };
  }
  ['atk', 'rally', 'def', 'k2'].flatMap(k => CHEER_SND[k]).forEach(n => { if(!seen[n] || !seen[n + 'b']) no('한 번도 나오지 않은 응원', n); });
  if(cheerNext({ song:null, pass:0, n:0, hist:{}, up:{ atk:'ch-atk3' } }, 'n:atk', () => false)) no('받지 못한 소리를 고름');
  if(cheerNext({ song:null, pass:0, n:0, hist:{}, up:{ atk:'ch-atk3' } }, 'n:atk', n => n === 'ch-atk5').parts[0].name !== 'ch-atk5') no('받아 둔 응원으로 대신하지 못함');
}
console.log(Object.entries(cnt).map(([k, v]) => `${k} ${v}`).join(' · '));
if(bad.length){ console.log('실패:\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('응원·관중 반응 시험 통과');

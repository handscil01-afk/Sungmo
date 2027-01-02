// 라디오 중계(radio-plan.js·radio-mix.js)와 짧은 문장(brief.js)·결과 글(result.js) 시험. 브라우저 없이 돎
// 사용법: node baseball/tests/radio.js [경기 수]
const fs = require('fs'), vm = require('vm'), path = require('path'), B = path.join(__dirname, '..'), N = +process.argv[2] || 40;
globalThis.document = { addEventListener(){}, baseURI:'http://x/' }; globalThis.SET = { voice:'sr', analyst:'some', cast:true, snd:true, brief:true }; globalThis.VIEW = { gfx:false, a11y:true };
globalThis.audio = () => null; globalThis.selfVoice = () => false; globalThis.G = null; globalThis.window = globalThis; globalThis.setInterval = () => 0; globalThis.fetch = () => Promise.reject(new Error('x')); globalThis.location = { origin:'https://x', pathname:'/' };
['data.js', 'engine.js', 'playsim.js', 'timeline.js', 'ai.js', 'speech.js', 'caster.js', 'cheer.js', 'highlights.js', 'radio-plan.js', 'radio-mix.js', 'brief.js', 'result.js'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(B, 'js', f), 'utf8'), { filename:f }));
const ix = JSON.parse(fs.readFileSync(path.join(B, 'voice/index.json'))), tab = JSON.parse(fs.readFileSync(path.join(B, 'voice/radio.json')));
CAST.idx = ix.variants; CAST.styles = ix.styles; CAST.idxP = Promise.resolve(); rdTable(tab);
const errs = [], bad = (...a) => { if(errs.length < 40) errs.push(a.join(' ')); };
const keys = TEAMS.map(t => t.key), NUM = { num_0:0 }; Object.keys(CAST.idx).forEach(k => { const m = /^num_(\d+)$/.exec(k); if(m) NUM[k] = +m[1]; });
const play = cfg => { const P = rdStart(cfg); while(rdNext(P)); return P; };
const base = n => n.replace(/^hype\//, '').replace(/-\d+$/, '');
const len = {}, chk = { cnt:0, out:0, score:0, inn:0, bat:0, run:0 }; let voices = 0, talk = 0, tot = 0, gapMax = 0, longest = 0;
for(let g = 0; g < N; g++){
  const pace = g % 2 ? 'pa' : 'pitch', inn = [3, 5, 7, 9][(g >> 1) % 4], cfg = { a:keys[g % 10], b:keys[(g * 3 + 1) % 10 === g % 10 ? (g + 1) % 10 : (g * 3 + 1) % 10], inn, pace, ana:['some', 'often', 'off'][g % 3], style: g % 5 === 4 ? 'hype' : null, seed:g * 977 + 5 };
  const before = JSON.stringify([SET, CAST.last, CAST.score]), mr = Math.random, P = play(cfg), id = `경기 ${g}(${pace} ${inn}회)`;
  if(JSON.stringify([SET, CAST.last, CAST.score]) !== before || Math.random !== mr || G !== null || CAST.cap) bad(id, '전역이 바뀜');
  if(!P.X.over) bad(id, '경기가 끝나지 않음');
  const min = P.segs.reduce((a, s) => a + s.len, 0) / 60; if(P.X.inning <= inn) (len[pace + inn] = len[pace + inn] || []).push(min);
  P.segs.forEach((s, i) => {
    const at = `${id} 도막 ${i}`; longest = Math.max(longest, s.len); tot += s.len; let e = 0;
    s.voice.forEach(([n, t], k) => {
      const x = tab[n]; if(!x) return bad(at, '모르는 조각', n); if(g < 4 && !fs.existsSync(path.join(B, 'voice', n + '.mp3'))) bad(at, '파일 없음', n);
      if(t + x[1] < e - 0.01) bad(at, `말이 겹침 ${n} ${t.toFixed(2)} < ${e.toFixed(2)}`); if(k) gapMax = Math.max(gapMax, t + x[1] - e);
      e = t + x[0] - x[2]; if(e > s.len + 0.01) bad(at, '도막보다 늦게 끝나는 말', n); voices++; talk += x[0] - x[1] - x[2];
      // 말한 내용이 그 순간의 경기와 맞는지
      const after = s.snap.filter(y => y[0] <= t + 0.35).pop()[1], b = base(n); let m;
      if((m = /^cnt_b(\d)$/.exec(b))){ chk.cnt++; if(+m[1] !== after.b && !s.snap.some(y => y[1].b === +m[1])) bad(at, `볼 ${m[1]}인데 ${after.b} @${t.toFixed(1)}`); }
      if((m = /^cnt_s(\d)$/.exec(b)) && /^cnt_b/.test(base(s.voice[k - 1][0]))){ chk.cnt++; if(pace === 'pitch' && +m[1] !== after.s) bad(at, `스트라이크 ${m[1]}인데 ${after.s} @${t.toFixed(1)}`); }
      if((m = /^out_(\d)$/.exec(b)) && /^(run_|out_)/.test(base((s.voice[k + 1] || ['run_'])[0]))){ chk.out++; if(+m[1] !== after.o && +m[1] !== 3) bad(at, `${m[1]}아웃인데 ${after.o} @${t.toFixed(1)}`); }
      if((m = /^sn_(\d+)$/.exec(b))){ chk.name = (chk.name || 0) + 1; const nm = after.bn || ''; if(nm && SURNAMES[+m[1] - 1] !== nm[0]) bad(at, `${SURNAMES[+m[1] - 1]} 선수인데 ${nm} @${t.toFixed(1)}`); if(!nm) bad(at, '이름을 모름'); }
      if((m = /^bat_(\d)$/.exec(b))){ chk.bat++; if(+m[1] !== after.n) bad(at, `${m[1]}번 타자인데 ${after.n} @${t.toFixed(1)}`); }
      if((m = /^inn_(\d+)([tb])$/.exec(b)) && s.kind !== 'open'){ chk.inn++; if(+m[1] !== Math.min(12, s.inn) || (m[2] === 't') !== s.top) bad(at, `${b}인데 ${s.inn}${s.top}`); }
      if(b === 'j_vs'){ chk.score++; const a1 = s.voice.slice(0, k).reverse().find(v => base(v[0]) in NUM), a2 = s.voice[k + 1]; const q = [NUM[base(a1[0])], NUM[base(a2[0])]].sort().join(), r = after.r.slice().sort().join(); if(after.r.every(z => 'num_' + z in NUM) && q !== r) bad(at, `점수 ${q}인데 ${r} @${t.toFixed(1)}`); }
      if(/^run_/.test(b)){ chk.run++; const on = after.on.map((z, j) => z ? j + 1 : '').join(''), want = { run_none:'', run_1:'1', run_2:'2', run_3:'3', run_12:'12', run_13:'13', run_23:'23', run_123:'123', run_full:'123' }[b]; if(want != null && want !== on) bad(at, `${b}인데 ${on || '없음'} @${t.toFixed(1)}`); }
    });
    if(s.fx.some(f => !(f.t >= 0) || (f.end != null && !(f.end >= f.t)))) bad(at, '소리 시각이 이상함');
    s.fx.forEach(f => { if(g < 6 && !fs.existsSync(path.join(B, f.n + '.mp3'))) bad(at, '소리 파일 없음', f.n); });
    for(let k = 1; k < s.snap.length; k++) if(s.snap[k][0] < s.snap[k - 1][0]) bad(at, '상황 시각이 거꾸로');
  });
  const Z = P.segs[P.segs.length - 1], z = Z.snap[Z.snap.length - 1][1]; if(!z.over || z.r.join() !== P.X.teams.map(runsOf).join()) bad(id, '마지막 점수가 다름');
  const heads = P.segs.filter(s => s.kind !== 'open' && !s.part).length, halves = P.X.inning * 2 - (P.X.half % 2 ? 0 : 1); if(Math.abs(heads - halves) > 1) bad(id, `공격 수 ${heads} / ${halves}`);
  if(g < 3){ const Q = play(cfg); if(JSON.stringify(Q.segs) !== JSON.stringify(P.segs)) bad(id, '같은 씨앗인데 방송이 다름'); }
  // 소리 섞기: 가짜 소리로 시간과 크기(찢어짐 없음)만 확인
  if(g < 2){ const s = P.segs[2], f = new Float32Array(24000 * 8).map((_, i) => Math.sin(i / 9) * 0.5); let n = 0, pk = 0; for(const p of rdMix(s, () => f, 1)){ n += p.length; for(const v of p) pk = Math.max(pk, Math.abs(v)); } if(Math.abs(n / 24000 - s.len) > 0.05) bad(id, `섞은 길이 ${n / 24000} / ${s.len}`); if(pk > 32400) bad(id, '소리가 찢어짐 ' + pk); }
}
/* 5차 녹음(성 부르기·라디오 인사): 들어온 녹음은 그대로, 없는 것은 가짜 길이를 넣고, 겹치지 않는지와 실제로 쓰이는지 */
{ const add = {}; fs.readFileSync(path.join(B, 'voice/script5.txt'), 'utf8').trim().split('\n').forEach(l => { const [, , id, t] = l.split('\t'), m = /^(.*)-(\d)$/.exec(id); CAST.idx[m ? m[1] : id] = m ? +m[2] : 1; tab[id] = tab[id] || [0.5 + t.length * 0.12, 0.06, 0.3, t]; add[id] = 0; });
  for(let g = 0; g < 6; g++) play({ a:keys[g], b:keys[g + 2], inn:5, pace:'pitch', ana:'some', style:null, seed:g * 71 + 3 }).segs.forEach((s, i) => { let e = 0; s.voice.forEach(([n, t]) => { const x = tab[n]; if(t + x[1] < e - 0.01) bad('새 녹음', i, '겹침', n); e = t + x[0] - x[2]; if(n in add) add[n]++; }); });
  const no = Object.keys(add).filter(k => !add[k] && !/center|-2$/.test(k)); if(no.length > 6) bad('새 녹음이 쓰이지 않음', no.join(' ')); Object.keys(add).forEach(k => { delete tab[k]; delete CAST.idx[k.replace(/-\d$/, '')]; }); }
/* 짧은 문장 */
let longB = '', sumA = 0, sumB = 0;
for(let g = 0; g < 30; g++){ const X = newGame({ mode:['simple', 'detail', 'manager'][g % 3], innings:5, teams:['whale', 'star'], ctrl:['cpu', 'cpu'], seed:g * 31 + 2, unit:'pitch' }); let n = 0; flush(X);
  while(!X.over && n++ < 2500) (rdStep(X).lines || []).forEach(l => { if(l.k === 'd') return; const s = briefLine(l); if(!/p|r|n/.test(l.k)) return; sumA += l.s.length; sumB += s.length; if(s.length > longB.length) longB = s;
    if(l.k === 'r'){ const need = [['홈런!', '홈런'], ['삼진', '삼진'], ['볼넷', '볼넷'], ['병살!', '병살'], ['도루 성공', '도루 성공'], ['폭투', '폭투']]; need.forEach(([a, b]) => { if(l.s.includes(a) && !s.includes(b)) bad(`짧은 글에서 ${b}이 빠짐: ${l.s} → ${s}`); }); const o = /(\d)아웃\./.exec(l.s); if(o && !s.includes(o[1] + '아웃')) bad(`아웃이 빠짐: ${l.s} → ${s}`); } });
  const t = resultText(X); if(/@|undefined|NaN|null/.test(t) || !t.includes(`${runsOf(X.teams[0])} 대 ${runsOf(X.teams[1])}`)) bad('결과 글이 이상함: ' + t); }
if(longB.length > 50) bad('짧은 글이 너무 김: ' + longB);
if(briefQ('나, 공격. 타자 4번 김서들, 제3구 2볼 1스트라이크. 어떻게 할까요?').length > 40) bad('질문이 김');
console.log(`경기 ${N}개, 말 조각 ${voices}개, 말하는 시간 ${(talk / tot * 100).toFixed()}%, 가장 긴 침묵 ${gapMax.toFixed(1)}초, 가장 긴 도막 ${longest.toFixed()}초`);
console.log('맞는지 본 말:', Object.entries(chk).map(([k, v]) => `${k} ${v}`).join(', '));
console.log('듣는 시간(분):', Object.entries(len).sort().map(([k, v]) => `${k} ${(v.reduce((a, b) => a + b) / v.length).toFixed(1)}`).join(', '));
console.log(`짧은 문장: 평균 ${(sumB / sumA * 100).toFixed()}% 길이, 가장 긴 글 "${longB}"`);
if(errs.length){ console.log('\n오류:\n' + errs.join('\n')); process.exit(1); } console.log('라디오 시험 통과');

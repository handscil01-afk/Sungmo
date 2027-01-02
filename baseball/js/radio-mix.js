'use strict';
/* ===================== 라디오 중계 2: 소리 만들기 =====================
   시간표(radio-plan.js의 도막) 하나를 소리 파일(WAV) 하나로 섞음. 경기에서처럼 그때그때 소리를 내지 않고 미리 만들어 두는 까닭:
   - <audio>로 트는 소리는 화면이 꺼지거나 다른 앱으로 가도 이어지고, 자물쇠 화면과 이어폰 단추로 멈추고 이을 수 있음. Web Audio로 내는 소리는 휴대폰이 멈춰 버림
   - 뒤로 가기와 빠르기 바꾸기가 음악처럼 됨
   - 말이 나올 자리를 미리 알아서, 말하기 바로 전에 관중과 응원을 부드럽게 줄였다가 끝나면 되돌릴 수 있음
   섞는 계산은 순수한 숫자 계산이라(rdMix) tests/radio.js가 크기와 겹침을 그대로 잼.
   소리는 24000Hz 한 줄(모노): 중계 녹음과 같고, 3분에 9MB쯤 */
const RD_HZ = 24000, RD_BL = 480;   // 0.02초마다 크기를 정함
const RD_LV = { voice:1.2, hit:0.72, react:1.1, song:0.55, amb:0.42 };                        // 소리마다의 바탕 크기
const RD_DUCK = { voice:1, hit:0.8, react:0.55, song:0.3, amb:0.62 };                        // 말하는 동안의 크기 (1이면 그대로)
const RD_VOL = { big:1.5, mid:1, low:0.5, off:0 }, RD_VOLN = { big:'크게', mid:'보통', low:'작게', off:'끔' };   // 관중과 응원 크기 설정
const RD_FAR = [[0, 1], [1500, 0.62], [3800, 0.85]];                                          // 멀리서: [높은 소리를 깎는 자리, 크기]

/* 도막 하나를 섞음. get(이름) → Float32Array(24000Hz) 또는 null. 4초 분량씩 Int16Array로 내놓음 */
function* rdMix(seg, get, vol = 1){
  const N = Math.ceil(seg.len * RD_HZ / RD_BL), out = new Float32Array(RD_BL), ev = [];
  const add = (n, t, o) => { const d = get(n); if(!d || !d.length) return; const off = Math.min(Math.round((o.off || 0) * RD_HZ), Math.max(0, d.length - 1)), s0 = Math.round(t * RD_HZ), len = Math.min(d.length - off, o.end != null ? Math.round((o.end - t) * RD_HZ) : Infinity);
    if(len > 0) ev.push({ d, off, s0, s1: s0 + len, g:o.g == null ? 1 : o.g, bus:o.bus, far:o.far || 0, lp:0, brk:o.brk }); };
  seg.voice.forEach(([n, t]) => add('voice/' + n, t, { bus:'voice' }));
  if(vol > 0 || true) seg.fx.forEach(f => { if(vol > 0 || f.bus === 'hit') add(f.n, f.t, f); });
  // 야구장 소리: 네 가지를 2.5초씩 겹쳐 이어 붙임
  if(vol > 0){ let t = 0, k = (seg.inn * 2 + (seg.top ? 0 : 1) + seg.part) % 4; while(t < seg.len){ const n = `sfx/amb${k % 4 + 1}`, d = get(n); if(!d) break; const L = d.length / RD_HZ, e = t + L; add(n, t, { bus:'amb', end:e, g:[[t, t ? 0 : 1], [t + (t ? 2.5 : 0.01), 1], [e - 2.5, 1], [e, 0]] }); t = e - 2.5; k++; } }
  ev.sort((a, b) => a.s0 - b.s0);
  const talk = rdTalk(seg, N), quiet = rdLoud(seg, N);
  const lv = { voice:1, hit:1, react:1, song:1, amb:1 }; let live = [], p = 0, pcm = new Int16Array(Math.min(N, 200) * RD_BL), w = 0;
  for(let b = 0; b < N; b++){
    const a0 = b * RD_BL, a1 = a0 + RD_BL, tk = talk[b], q = quiet[b], fade = Math.min(1, (b + 1) / 12, (N - b) / 18);
    while(p < ev.length && ev[p].s0 < a1) live.push(ev[p++]);
    out.fill(0);
    for(const e of live){
      const vb = e.bus === 'voice' ? 1 : e.bus === 'hit' ? Math.max(0.6, Math.min(1, vol)) : vol, dk = 1 + (RD_DUCK[e.bus] - 1) * tk, base = RD_LV[e.bus] * vb * dk * (e.bus === 'song' && !e.brk ? 1 - 0.65 * q : 1) * (e.bus === 'voice' ? 1 : fade);
      const s = Math.max(a0, e.s0), x = Math.min(a1, e.s1), fc = RD_FAR[e.far];
      let g0 = base * fc[1], g1 = g0; if(typeof e.g === 'number'){ g0 *= e.g; g1 = g0; } else { g0 *= rdEnv(e.g, s / RD_HZ); g1 *= rdEnv(e.g, x / RD_HZ); }
      // 크기가 갑자기 바뀌지 않게 앞 칸의 끝 크기에서 이어 감
      const from = e.lg == null ? g0 : e.lg; e.lg = g1;
      const st = (g1 - from) / Math.max(1, x - s); let g = from; const d = e.d, o = e.off - e.s0;
      if(fc[0]){ const k = 1 - Math.exp(-2 * Math.PI * fc[0] / RD_HZ); let lp = e.lp; for(let i = s; i < x; i++){ lp += k * (d[i + o] - lp); out[i - a0] += lp * g; g += st; } e.lp = lp; }
      else for(let i = s; i < x; i++){ out[i - a0] += d[i + o] * g; g += st; }
    }
    live = live.filter(e => e.s1 > a1);
    // 꼭대기를 둥글게 눌러 찢어지지 않게 (0.7까지는 그대로)
    for(let i = 0; i < RD_BL; i++){ let v = out[i]; const m = v < 0 ? -v : v; if(m > 0.7){ const y = 0.7 + 0.28 * Math.tanh((m - 0.7) / 0.28); v = v < 0 ? -y : y; } pcm[w++] = v * 32767; }
    if(w === pcm.length){ yield pcm; pcm = new Int16Array(Math.min(N - b - 1, 200) * RD_BL); w = 0; }
  }
}
// 칸마다 말하는 중인지(0~1): 말하기 0.16초 전부터 줄이고, 0.5초 안의 짧은 틈은 이어진 것으로 보고, 끝난 뒤 0.6초에 걸쳐 되돌림
function rdTalk(seg, N){
  const a = new Float32Array(N), S = RD_HZ / RD_BL, spans = []; 
  seg.voice.forEach(([n, t]) => { const x = RDP.tab[n]; if(!x) return; const s = t + x[1], e = t + x[0] - x[2], L = spans[spans.length - 1]; if(L && s - L[1] < 0.5) L[1] = Math.max(L[1], e); else spans.push([s, e]); });
  spans.forEach(([s, e]) => { for(let b = Math.max(0, Math.floor((s - 0.16) * S)); b < Math.min(N, Math.ceil((e + 0.6) * S)); b++){ const t = b / S, v = t < s ? 1 - (s - t) / 0.16 : t <= e ? 1 : 1 - (t - e) / 0.6; if(v > a[b]) a[b] = v; } });
  return a;
}
// 칸마다 함성이 큰 정도(0~1): 함성이 나는 동안 응원가는 물러남
function rdLoud(seg, N){
  const a = new Float32Array(N), S = RD_HZ / RD_BL;
  seg.fx.forEach(f => { if(f.n !== 'sfx/roar') return; for(let b = Math.max(0, Math.floor(f.t * S)); b < Math.min(N, Math.ceil(f.end * S)); b++){ const v = Math.min(1, rdEnv(f.g, b / S) * 2.2); if(v > a[b]) a[b] = v; } });
  return a;
}
function rdWavHead(n){
  const h = new DataView(new ArrayBuffer(44)), s = (o, t) => { for(let i = 0; i < t.length; i++) h.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); h.setUint32(4, 36 + n * 2, true); s(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, RD_HZ, true); h.setUint32(28, RD_HZ * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); s(36, 'data'); h.setUint32(40, n * 2, true);
  return h.buffer;
}

/* ---------- 파일 받아 풀기 (브라우저) ---------- */
const RDB = { buf:new Map(), load:{}, ctx:null, hz:RD_HZ, sec:0 };
const RDB_SEC = 420;   // 풀어 둔 소리는 모두 더해 420초(40MB)까지. 오래 안 쓴 것부터 버림
function rdCtx(){
  if(RDB.ctx) return RDB.ctx; const C = window.OfflineAudioContext || window.webkitOfflineAudioContext; if(!C) return null;
  for(const hz of [RD_HZ, 48000, 44100]) try{ RDB.ctx = new C(1, 1, hz); RDB.hz = hz; return RDB.ctx; }catch(e){}   // 옛 사파리는 24000Hz를 못 만듦: 높은 것으로 풀어 줄임
  return null;
}
function rdToMono(b){
  const n = b.length, k = b.numberOfChannels, a = new Float32Array(b.getChannelData(0));
  if(k > 1){ const c = b.getChannelData(1); for(let i = 0; i < n; i++) a[i] = (a[i] + c[i]) * 0.5; }
  if(Math.abs(b.sampleRate - RD_HZ) < 1) return a;
  const r = b.sampleRate / RD_HZ, m = Math.floor(n / r), o = new Float32Array(m);
  for(let i = 0; i < m; i++){ const x0 = i * r, x1 = Math.min(n, x0 + r); let s = 0, w = 0; for(let j = Math.floor(x0); j < x1; j++){ const u = Math.min(j + 1, x1) - Math.max(j, x0); s += a[j] * u; w += u; } o[i] = w ? s / w : 0; }
  return o;
}
function rdLoad(n){
  if(RDB.buf.has(n)){ const x = RDB.buf.get(n); RDB.buf.delete(n); RDB.buf.set(n, x); return Promise.resolve(); }
  if(RDB.load[n]) return RDB.load[n];
  const c = rdCtx(); if(!c) return Promise.resolve();
  return RDB.load[n] = fetch(new URL(n + '.mp3', document.baseURI).href).then(r => { if(!r.ok) throw new Error(n); return r.arrayBuffer(); })
    .then(ab => new Promise((ok, no) => { const p = c.decodeAudioData(ab, ok, no); if(p && p.then) p.then(ok, no); }))
    .then(b => { const a = rdToMono(b); RDB.buf.set(n, a); RDB.sec += a.length / RD_HZ; }).catch(() => {}).then(() => { delete RDB.load[n]; });
}
function rdTrim(keep){ for(const [n, a] of RDB.buf){ if(RDB.sec <= RDB_SEC) break; if(keep.has(n)) continue; RDB.buf.delete(n); RDB.sec -= a.length / RD_HZ; } }
const rdFiles = (seg, vol) => [...new Set([...seg.voice.map(v => 'voice/' + v[0]), ...seg.fx.filter(f => vol > 0 || f.bus === 'hit').map(f => f.n), ...(vol > 0 ? [1, 2, 3, 4].map(i => 'sfx/amb' + i) : [])])];
// 목록(voice/radio.json)에 없는 새 녹음: 풀어서 길이와 빈 시간을 잼
async function rdMeasure(n){
  await rdLoad('voice/' + n); const a = RDB.buf.get('voice/' + n); if(!a) return;
  let m = 0; for(let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i])); const lo = m * 0.03; let s = 0, e = a.length - 1; while(s < e && Math.abs(a[s]) < lo) s++; while(e > s && Math.abs(a[e]) < lo) e--;
  const r = x => Math.round(x * 100) / 100; RDP.tab[n] = [r(a.length / RD_HZ), r(s / RD_HZ), r((a.length - e) / RD_HZ), ''];
}
// 화면이 멈추지 않게 잠깐 쉼. 화면이 꺼져 있을 때 setTimeout은 1초씩 늦어질 수 있어 MessageChannel을 씀
const rdBreath = (() => { let q = [], ch = null; return () => new Promise(r => { if(!ch){ ch = new MessageChannel(); ch.port1.onmessage = () => { const f = q.shift(); if(f) f(); }; } q.push(r); ch.port2.postMessage(0); }); })();
// 도막 하나 → 소리 파일 주소. stop()이 참이면 그만둠(null)
async function rdRender(seg, vol, stop){
  const names = rdFiles(seg, vol), q = names.slice(), one = async () => { while(q.length && !stop()) await rdLoad(q.shift()); };
  await Promise.all([one(), one(), one(), one(), one(), one()]); if(stop()) return null;
  seg.miss = seg.voice.length ? seg.voice.filter(v => !RDB.buf.has('voice/' + v[0])).length / seg.voice.length : 0;   // 못 받은 말의 비율 (인터넷이 끊겼는지)
  const parts = []; let n = 0;
  for(const p of rdMix(seg, x => RDB.buf.get(x), vol)){ parts.push(p); n += p.length; await rdBreath(); if(stop()) return null; }
  rdTrim(new Set(['sfx/amb1', 'sfx/amb2', 'sfx/amb3', 'sfx/amb4', 'sfx/roar', 'sfx/cheer1']));
  return URL.createObjectURL(new Blob([rdWavHead(n), ...parts], { type:'audio/wav' }));
}

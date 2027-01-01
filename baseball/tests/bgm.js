// 배경음악 시험: 파일 모양(조각내 틀 수 있는지), 반복 길이, 경기 안팎에서 무엇을 트는지, 조각이 빈틈없이 이어지는지 (소리 장치는 흉내)
// 사용법: node baseball/tests/bgm.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..'), bad = [], no = (m, x) => bad.push(m + (x === undefined ? '' : ' ' + JSON.stringify(x))), same = (m, a, b) => { if(a !== b) no(m, [a, b]); };
let clk = 0; const P = () => ({ value:0, setValueAtTime(){}, linearRampToValueAtTime(){}, setTargetAtTime(){}, cancelScheduledValues(){} }), srcs = [];
const ctx = { state:'running', destination:{}, get currentTime(){ return clk; }, createGain: () => ({ gain:P(), connect(){}, disconnect(){} }), createBufferSource: () => ({ connect(){}, start(...a){ srcs.push(a); }, stop(){ this.stopped = true; } }), decodeAudioData: (ab, ok) => { ok({}); } };
Object.assign(globalThis, { SET:{ view:'gfx', voice:'off' }, VIEW:{ gfx:true, a11y:false }, UI:{ S:{ hero:true }, make:null }, SFX:{ ctx }, CAST:{ src:[], until:0 }, G:null, LSRC:'league', selfVoice: () => false, document:{ hidden:false, baseURI:'http://x/', addEventListener(){} } });
globalThis.fetch = async u => { const b = fs.readFileSync(path.join(dir, new URL(u).pathname)); return { ok:true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
vm.runInThisContext(fs.readFileSync(path.join(dir, 'js', 'bgm.js'), 'utf8') + '\n;Object.assign(globalThis, { BGM, BGM_SONG, BGM_SL, BGM_FR, bgmWant, bgmTick, bgmKey });', { filename:'bgm.js' });
// 1) 파일: 프레임마다 384바이트, 앞 프레임에서 빌린 데이터 없음, 표에 적은 프레임 수, 반복 길이가 파일보다 짧음
for(const k of Object.keys(BGM_SONG)) for(const v of ['vocal', 'inst']){
  const b = fs.readFileSync(path.join(dir, 'bgm', `${k}-${v}.mp3`)), n = b.length / BGM_FR; same(`${k}-${v} 프레임 수`, n, BGM_SONG[k].n);
  for(let i = 0; i < n; i++){ const o = i * BGM_FR; if(b[o] !== 0xff || (b[o + 1] & 0xfe) !== 0xfa || b[o + 2] >> 4 !== 9 || (b[o + 2] >> 2 & 3) !== 1 || (b[o + 4] << 1 | b[o + 5] >> 7)){ no(`${k}-${v} 프레임 모양`, i); break; } }
  if(BGM_SONG[k].len > (n - 3) * 0.024) no(k + ' 반복 길이가 파일보다 긺');
}
// 2) 무엇을 트는지
const w = (S, o = {}) => { Object.assign(globalThis, { G:null, LSRC:'league' }, o); UI.S = S; return bgmWant() || '-' + BGM.why; };
same('처음 화면', w({ hero:true }), 'main-vocal'); same('경기 중', w({ board:true }, { G:{} }), '-match'); same('경기 중 설정', w({ onTab(){} }, { G:{} }), '-match');
same('감독 모드 경기 전', w({ board:true }, { G:{ pre:{} } }), 'main-vocal'); same('경기 끝 직후', w({ board:true }, { G:{ over:true } }), '-match');
same('육성', w({ kind:'cr-home' }, { LSRC:'career' }), 'career-vocal'); same('육성에서 연 설정', w({ onTab(){} }, { LSRC:'career' }), 'career-vocal'); same('육성 경기', w({ board:true }, { G:{ career:{} } }), '-match');
same('리그의 시상식', (w({ kind:'lg-home' }), w({ kind:'cr-award' })), 'main-vocal'); same('미니게임 한 판', w({ kind:'mg-play' }), '-match');
SET.bgm = 'off'; same('끔', w({ hero:true }), '-off'); SET.bgm = 'mid'; SET.voice = 'tts'; same('읽어 주기', w({ hero:true }), 'main-inst'); SET.voice = 'off';
VIEW.a11y = true; same('소리와 글로', w({ hero:true }), 'main-inst'); VIEW.a11y = false; document.hidden = true; same('가려짐', w({ hero:true }), '-hide'); document.hidden = false;
// 3) 두 바퀴 넘게 틀어도 조각이 빈틈없이 이어짐
(async () => {
  w({ hero:true }); for(let t = 0; t < 20 && !BGM.v; t++){ bgmTick(); await new Promise(r => setTimeout(r, 5)); } if(!BGM.v) no('시작하지 못함');
  for(let t = 0; t < 1900; t++){ clk += 0.2; bgmTick(); if(t % 5 === 0) await null; await null; await null; }
  let end = null; srcs.forEach(([at, , len]) => { if(end != null && at > end + 1e-6) no('빈틈', [end, at]); end = Math.max(end || 0, at + len); });
  if(srcs.length < 24) no('조각 수', srcs.length);
  const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'); if(!/k !== CACHE && k !== BGM/.test(sw)) no('sw.js가 배경음악 저장분을 지움');
  console.log(bad.length ? bad.join('\n') : `배경음악 통과 (조각 ${srcs.length}개)`); process.exit(bad.length ? 1 : 0);
})();

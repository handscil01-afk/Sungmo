'use strict';
/* ===================== 녹음한 안내 목소리 (읽어 주기: 'rec') =====================
   화면 낭독기·기기 음성 없이 녹음한 목소리만으로 '소리와 글로 하기'를 쓰게 함.
   읽을 글을 문장 부호로 나누고, 그 안의 낱말 묶음을 녹음 문구(voice/guide-lines.json)와 가장 길게 맞춰 voice/guide/아이디.mp3로 틂.
   녹음에 없는 부분(선수 이름, 투구 수 같은 숫자)은 기기 음성으로 읽어 이어 붙임(기기 음성이 없으면 건너뜀). */
const GUIDE = { map:null, p:null, buf:{}, loading:{}, q:[], src:null, utt:null, gen:0 };
const guideNorm = s => String(s).replace(/[^0-9A-Za-z가-힣]/g, '');
// 화면 글과 녹음 문구가 조금 다른 곳 (화면 글 → 녹음 아이디)
const GUIDE_ALIAS = {
  '0볼':'g_c_b0', '1볼':'g_c_b1', '2볼':'g_c_b2', '3볼':'g_c_b3', '0스트라이크':'g_c_s0', '1스트라이크':'g_c_s1', '2스트라이크':'g_c_s2',
  '0아웃':'g_out_0', '1아웃':'g_out_1', '2아웃':'g_out_2', '노아웃':'g_out_0', '원아웃':'g_out_1', '투아웃':'g_out_2',
  '정밀모드직접고르기':'g_m_detail', '가운데높이로':'g_h_1', '더보기':'g_o_more', '공격':'g_off', '수비':'g_def', '번':null,
};
function guideLoadMap(){
  if(GUIDE.map || GUIDE.p) return GUIDE.p;
  const get = f => fetch(new URL(f, document.baseURI).href).then(r => r.json());
  // 녹음 문구 목록 중 실제로 녹음해 둔 것(voice/index.json의 guide)만 씀. 아직 녹음하지 않은 문구는 기기 음성으로
  GUIDE.p = Promise.all([get('voice/guide-lines.json'), get('voice/index.json')]).then(([j, ix]) => {
    const m = {}, made = new Set(ix.guide || []);
    (j.bundles || []).forEach(b => b.lines.forEach(l => { const k = guideNorm(l.text); if(k && !m[k] && made.has(l.id)) m[k] = l.id; }));
    Object.entries(GUIDE_ALIAS).forEach(([k, id]) => { if(id) m[k] = id; });
    // 팀 줄임 이름(웨일즈)도 녹음한 팀 이름으로
    if(typeof TEAMS !== 'undefined') TEAMS.forEach(t => { const id = `g_t_${t.key}`; if(Object.values(m).includes(id) && t.short) m[guideNorm(t.short)] = m[guideNorm(t.short)] || id; });
    GUIDE.map = m; GUIDE.ids = Object.values(m);
  }).catch(() => { GUIDE.map = {}; GUIDE.ids = []; });
  return GUIDE.p;
}
function guideLoad(id){
  const c = audio(); if(!c || GUIDE.buf[id] || GUIDE.loading[id]) return GUIDE.loading[id];
  GUIDE.loading[id] = fetch(new URL(`voice/guide/${id}.mp3`, document.baseURI).href).then(r => r.arrayBuffer())
    .then(ab => new Promise((ok, no) => { const p = c.decodeAudioData(ab, ok, no); if(p && p.then) p.then(ok, no); }))
    .then(b => { GUIDE.buf[id] = b; }).catch(() => {});
  return GUIDE.loading[id];
}
function guidePreload(){ guideLoadMap().then(() => [...new Set(GUIDE.ids)].forEach(guideLoad)); }
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if(SET.voice === 'rec') guidePreload(); }, { capture:true, once:true }));

// 글 → [{id} | {tts:글}] 순서. 낱말(띄어쓰기) 단위로, 앞에서부터 가장 긴 녹음 문구를 찾음
function guidePlan(text){
  const map = GUIDE.map || {}, out = [];
  const pushTTS = t => { t = t.trim(); if(!t) return; const last = out[out.length - 1]; if(last && last.tts != null) last.tts += ' ' + t; else out.push({ tts:t }); };
  String(text).split(/(?<=[.?!,:·])\s+|[()]/).forEach(part => {
    // "1번 치기" → 번호 + 선택지, "제3구" 같은 붙은 말도 낱말로
    const words = part.replace(/(\d+)번\s/g, '$1번 ').split(/\s+/).filter(Boolean);
    let i = 0;
    while(i < words.length){
      let hit = null;
      for(let j = Math.min(words.length, i + 8); j > i; j--){
        const id = map[guideNorm(words.slice(i, j).join(''))];
        if(id){ hit = [id, j]; break; }
      }
      if(hit){ out.push({ id: hit[0] }); i = hit[1]; continue; }
      // 낱말 끝의 조사·문장 부호만 다른 경우(예: "투구 수 80개" 같은 것은 기기 음성)
      pushTTS(words[i]); i++;
    }
  });
  return out;
}
function guideStop(){
  GUIDE.gen++; GUIDE.q = [];
  if(GUIDE.src){ try{ GUIDE.src.onended = null; GUIDE.src.stop(); }catch(e){} GUIDE.src = null; }
  if(GUIDE.utt){ GUIDE.utt = null; try{ speechSynthesis.cancel(); }catch(e){} }
}
function guideSay(text){
  if(!text) return;
  guideStop();
  const gen = GUIDE.gen;
  guideLoadMap().then(() => {
    if(gen !== GUIDE.gen) return;
    const plan = guidePlan(text);
    plan.forEach(x => { if(x.id) guideLoad(x.id); });
    GUIDE.q = plan; guideNext(gen);
  });
}
function guideNext(gen){
  if(gen !== GUIDE.gen) return;
  const x = GUIDE.q.shift();
  if(!x){ if(typeof castUnduck === 'function') castUnduck(); return; }
  if(x.id){
    const go = () => {
      if(gen !== GUIDE.gen) return;
      const b = GUIDE.buf[x.id], c = audio();
      if(!b || !c) return guideNext(gen);
      if(c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {});
      const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination);
      s.onended = () => { if(GUIDE.src === s) GUIDE.src = null; setTimeout(() => guideNext(gen), 60); };
      GUIDE.src = s; s.start();
    };
    if(GUIDE.buf[x.id]) go(); else (guideLoad(x.id) || Promise.resolve()).then(go);
    return;
  }
  // 녹음에 없는 말: 기기 음성으로
  if(!ttsOK()) return guideNext(gen);
  try{
    const u = new SpeechSynthesisUtterance(x.tts), v = koVoice();
    u.lang = v ? v.lang : 'ko-KR'; if(v) u.voice = v; u.rate = SET.rate || 1;
    let done = false; const fin = () => { if(done) return; done = true; if(GUIDE.utt === u) GUIDE.utt = null; guideNext(gen); };
    u.onend = u.onerror = fin; GUIDE.utt = u; window.__utt = u;
    speechSynthesis.speak(u);
    setTimeout(fin, 1500 + x.tts.length * 250);   // onend가 오지 않는 기기 대비
  }catch(e){ guideNext(gen); }
}

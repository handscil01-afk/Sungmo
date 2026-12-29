'use strict';
/* ===================== 녹음한 안내 목소리 (읽어 주기: 'rec') =====================
   화면 낭독기·기기 음성 없이 녹음한 목소리만으로 '소리와 글로 하기'를 쓰게 함.
   읽을 글을 문장 부호로 나누고, 그 안의 낱말 묶음을 녹음 문구(voice/guide-lines.json)와 가장 길게 맞춰 voice/guide/아이디.mp3로 틂.
   녹음에 없는 부분(선수 이름, 투구 수 같은 숫자)은 기기 음성으로 읽어 이어 붙임(기기 음성이 없으면 건너뜀). */
const GUIDE = { map:null, p:null, buf:{}, loading:{}, q:[], src:null, utt:null, gen:0 };
const GUIDE_SKIP = '-';   // 녹음 목록에서 '읽지 않음'
const guideNorm = s => String(s).replace(/[^0-9A-Za-z가-힣]/g, '');
// 화면 글과 녹음 문구가 조금 다른 곳 (화면 글 → 녹음 아이디)
const GUIDE_ALIAS = {
  '0볼':'g_c_b0', '1볼':'g_c_b1', '2볼':'g_c_b2', '3볼':'g_c_b3', '0스트라이크':'g_c_s0', '1스트라이크':'g_c_s1', '2스트라이크':'g_c_s2',
  '0아웃':'g_out_0', '1아웃':'g_out_1', '2아웃':'g_out_2', '노아웃':'g_out_0', '원아웃':'g_out_1', '투아웃':'g_out_2',
  '정밀모드직접고르기':'g_m_detail', '가운데높이로':'g_h_1', '더보기':'g_o_more', '공격':'g_off', '수비':'g_def', '번':null,
};
const GUIDE_ALIAS_TEXT = {
  '어떤 방식으로 할까요?':['어떤 모드로 할까요?'], '경기 시작':['시작하기'], '처음부터 다시 고르기':['바꾸기'],
  '관전 중':[], '무엇을 볼까요?':['관전 중입니다. 무엇을 볼까요?'],
};
function guideLoadMap(){
  if(GUIDE.map || GUIDE.p) return GUIDE.p;
  const get = f => fetch(new URL(f, document.baseURI).href).then(r => r.json());
  // 녹음 문구 목록 중 실제로 녹음해 둔 것(voice/index.json의 guide)만 씀. 아직 녹음하지 않은 문구는 기기 음성으로
  GUIDE.p = Promise.all([get('voice/guide-lines.json'), get('voice/index.json')]).then(([j, ix]) => {
    // 메뉴·질문(안내 목소리 g_)과 문자 중계(캐스터 목소리 x_)는 따로 찾음: 한 문장 안에서 목소리가 섞이지 않게
    const m = {}, rm = {}, made = new Set(ix.guide || []);
    (j.bundles || []).forEach(b => b.lines.forEach(l => { const k = guideNorm(l.text), to = /^x_/.test(l.id) ? rm : m; if(k && !to[k] && made.has(l.id)) to[k] = l.id; }));
    GUIDE.rmap = rm;
    Object.entries(GUIDE_ALIAS).forEach(([k, id]) => { if(id && !m[k]) m[k] = id; });   // 그 말을 따로 녹음했으면 녹음한 것을 씀
    Object.entries(GUIDE_ALIAS_TEXT).forEach(([k, ts]) => { const ids = ts.map(t => m[guideNorm(t)]); if(ids.every(Boolean)) m[guideNorm(k)] = ids.length ? ids : GUIDE_SKIP; });
    // "1회초" 같은 붙은 말은 녹음한 "1회" + "초"로
    for(let i = 1; i <= 9; i++) ['초', '말'].forEach(h => { const a = m[`${i}회`], b = m[h]; if(a && b && !m[`${i}회${h}`]) m[`${i}회${h}`] = [a, b]; });
    // 팀 줄임 이름(웨일즈)도 녹음한 팀 이름으로
    if(typeof TEAMS !== 'undefined') TEAMS.forEach(t => { const id = `g_t_${t.key}`; if(Object.values(m).includes(id) && t.short) m[guideNorm(t.short)] = m[guideNorm(t.short)] || id; });
    GUIDE.map = m; GUIDE.ids = [...Object.values(m), ...Object.values(rm)].flat().filter(id => id !== GUIDE_SKIP);
  }).catch(() => { GUIDE.map = {}; GUIDE.rmap = {}; GUIDE.ids = []; });
  return GUIDE.p;
}
function guideLoad(id){
  const c = audio(); if(!c || GUIDE.buf[id] || GUIDE.loading[id]) return GUIDE.loading[id];
  GUIDE.loading[id] = fetch(new URL(`voice/guide/${id}.mp3`, document.baseURI).href).then(r => r.arrayBuffer())
    .then(ab => new Promise((ok, no) => { const p = c.decodeAudioData(ab, ok, no); if(p && p.then) p.then(ok, no); }))
    .then(b => {
      GUIDE.buf[id] = b;
      // 풀어 둔 소리는 250개까지만 (오래된 것부터 버림: 다시 쓰면 저장된 파일을 다시 풂)
      const ks = Object.keys(GUIDE.buf); if(ks.length > 250) ks.slice(0, ks.length - 250).forEach(k => { delete GUIDE.buf[k]; delete GUIDE.loading[k]; });
    }).catch(() => { delete GUIDE.loading[id]; });
  return GUIDE.loading[id];
}
// 미리 받기: 파일만 받아 두고(서비스 워커·브라우저가 저장) 소리로 풀기는 읽을 때 함. 960개쯤을 한꺼번에 풀면 휴대폰 메모리가 모자람
function guidePreload(){
  if(GUIDE.pre) return; GUIDE.pre = true;
  guideLoadMap().then(() => {
    const ids = [...new Set(GUIDE.ids)];
    const next = () => { const id = ids.shift(); if(!id) return; fetch(new URL(`voice/guide/${id}.mp3`, document.baseURI).href).catch(() => {}).then(next); };
    for(let k = 0; k < 4; k++) next();   // 4개씩 차례로
  });
}
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if(SET.voice === 'rec') guidePreload(); }, { capture:true, once:true }));

// 글 → [{id} | {tts:글}] 순서. 낱말(띄어쓰기) 단위로, 앞에서부터 가장 긴 녹음 문구를 찾음
function guidePlan(text, map){
  map = map || GUIDE.map || {}; const out = [];
  const pushTTS = t => { t = t.trim(); if(!t) return; const last = out[out.length - 1]; if(last && last.tts != null) last.tts += ' ' + t; else out.push({ tts:t }); };
  // 문장 끝에서만 나눔: 쉼표가 든 녹음 문구("히트 앤드 런, 걸었음")도 찾을 수 있게. 괄호는 빼고 이어 읽음
  String(text).replace(/[()]/g, ' ').split(/(?<=[.?!:·])\s+/).forEach(part => {
    const words = part.split(/\s+/).filter(w => guideNorm(w));
    let i = 0;
    while(i < words.length){
      let hit = null;
      for(let j = Math.min(words.length, i + 8); j > i; j--){
        const id = map[guideNorm(words.slice(i, j).join(''))];
        if(id){ hit = [id, j]; break; }
      }
      if(hit){ [].concat(hit[0]).forEach(id => { if(id !== GUIDE_SKIP) out.push({ id }); }); i = hit[1]; continue; }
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
// relay: 앞에 읽을 문자 중계 글(캐스터 목소리 조각으로), text: 이어서 읽을 질문·안내(안내 목소리로)
function guideSay(text, relay){
  if(!text && !relay) return;
  guideStop();
  const gen = GUIDE.gen;
  guideLoadMap().then(() => {
    if(gen !== GUIDE.gen) return;
    // 문자 중계는 캐스터 목소리 조각을 먼저 찾고, 없으면 안내 목소리 조각(경기 소개 같은 글)으로
    const plan = [...(relay ? guidePlan(relay, { ...GUIDE.map, ...GUIDE.rmap }) : []), ...(text ? guidePlan(text, { ...GUIDE.rmap, ...GUIDE.map }) : [])];   // 질문·안내는 안내 목소리 먼저, 없으면 캐스터 목소리 조각(최근 기록 듣기 같은 중계 글)
    plan.forEach(x => { if(x.id) guideLoad(x.id); });
    GUIDE.q = plan;
    // 중계 음성(캐스터·해설)이 말하는 중이면 끝날 때까지 기다렸다가 읽음: 두 목소리가 겹치지 않게 (최대 20초)
    const t0 = Date.now(), wait = () => {
      if(gen !== GUIDE.gen) return;
      const c = SFX.ctx, left = c && typeof CAST !== 'undefined' && CAST.src.length ? CAST.until - c.currentTime : 0;
      if(left > 0.05 && Date.now() - t0 < 20000) return setTimeout(wait, Math.min(500, left * 1000 + 80));
      guideNext(gen);
    };
    wait();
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

// 중계 음성(캐스터·해설)과 함께 들을 때: 문자 중계에서 캐스터가 이미 말한 판정·결과 외침은 빼고, 캐스터가 말하지 않는 자세한 내용만 남김
// (구종·구속·투구 동작, 공이 들어온 곳, 타자의 반응, 잡은 선수·주자 이름과 움직임, 타자 소개와 오늘 성적, 투수 상태, 바람·경기장 따위)
const RELAY_SKIP = [
  /^(볼|볼입니다|스트라이크|스트라이크입니다|파울|헛스윙|안타|홈런|아웃|세이프|볼넷|병살|번트|폭투|포일|삼진|삼진 아웃|루킹 삼진|루킹 삼진입니다|스트라이크 아웃|타자 아웃|직선타 아웃|파울 플라이 아웃|희생 플라이|내야 안타|번트 안타|고의 볼넷|호수비|경기 끝)[.!…]*$/,
  /^(쳤습니다|맞았습니다|딱|쩡|경쾌한 소리|높이 떴습니다|큰 타구|풀스윙|제대로 맞습니다|몸에 맞습니다|높이 뜬 파울)[.!…]*$/,
  /^아슬아슬하게 (볼|볼입니다|볼넷|스트라이크|스트라이크입니다|스트라이크 아웃)[.!]*$/,
  /^(아슬아슬하게 )?심판의 손(이|은) 올라(갑니다|가지 않습니다)\.$/,
  /^\d루타[.!]*$/, /^\d아웃\.$/, /^\d+회(초|말) 끝\.$/, /의 공격입니다\.$/, /^볼넷으로 \d루에 걸어 나갑니다\.$/, /^\d루로 걸어 나갑니다\.$/,
  /^\d루 도루 (성공|실패)!$/, /^비디오 판독을 신청합니다\.$/, /^판독 결과 원심이 뒤집힙니다!$/,
];
function relayExtra(lines){
  return lines.map(s => String(s).split(/(?<=[.!?…])\s+/).filter(x => !RELAY_SKIP.some(r => r.test(x.trim()))).join(' ').trim()).filter(Boolean);
}

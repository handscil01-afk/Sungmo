'use strict';
/* ===================== 선수 꾸미기 (화면 보며 하기) =====================
   img/cr-parts.png: 96×96 칸, 가로 4칸 × 15줄. 부위마다 3줄(12칸)씩
     0~2줄 바탕 얼굴(피부색 12) · 3~5줄 머리 모양 12 · 6~8줄 눈 12 · 9~11줄 입 12 · 12~14줄 장식 8 + 모자 4
   look = { skin, hair(-1 민머리), hc(머리색), eyes, mouth, acc(-1 없음), hat(-1 없음) }
   바탕 → 눈 → 입 → 머리 → 장식 → 모자 차례로 겹치고, 자홍색(#FF00FF 계열)은 팀 색으로 칠함.
   모자는 머리 위 여유 자리까지 써서 크게 씌우고, 모자가 덮는 열에서는 모자 아래 끝보다 위의 머리카락을 지움(모자 밖으로 삐져나온 옆머리는 남김) */
const LOOK_ROW = { skin:0, hair:3, eyes:6, mouth:9, acc:12 };
// 그리는 판은 112칸: 얼굴(96칸)을 (8, 16)에 놓아 머리 위에 모자 자리를 둠. 모자는 칸 위에 붙어 있고, 얼굴 기준 위 끝은 LOOK_HAT_TOP
const LOOK_C = 112, LOOK_OX = 8, LOOK_OY = 16, LOOK_HAT_TOP = [-13, -4, -3, -14];
// 모자 앞 글자 자리(칸 안 좌표: 가운데 x, 가운데 y, 글자 높이). 거꾸로 쓴 모자(1)는 뒤라서 없음
const LOOK_HAT_MARK = [[48.5, 20.5, 15], null, [49, 16.5, 15], [49, 38, 11]];
// 팀 알파벳 (영어 이름 첫 글자, 겹치면 두 글자)
const TEAM_LETTER = { star:'H', whale:'W', thunder:'T', hawk:'R', swallow:'S', turtle:'ST', meteor:'M', knight:'K', beacon:'B', windy:'WD' };
const teamLetter = k => !k ? '' : k === 'center' ? ((typeof CENTER !== 'undefined' && CENTER && CENTER.letter) || 'C') : TEAM_LETTER[k] || '';
const HAIR_COLORS = [null, '#7a4a26', '#e0b04a', '#c0472c', '#b9bcc6', '#3f63d6'];
const HAIR_NAMES = ['검정', '갈색', '금발', '빨강', '은색', '파랑'];
const LOOK_DEF = { skin:2, hair:0, hc:0, eyes:0, mouth:0, acc:-1, hat:0 };
// 부위 고르기 칸: [키, 이름, 고를 수 있는 값]
const LOOK_TABS = [
  ['skin', '피부', [...Array(12).keys()]],
  ['hair', '머리', [-1, ...Array(12).keys()]],
  ['hc', '머리색', [...Array(6).keys()]],
  ['eyes', '눈', [...Array(12).keys()]],
  ['mouth', '입', [...Array(12).keys()]],
  ['acc', '장식', [-1, ...Array(8).keys()]],
  ['hat', '모자', [-1, 0, 1, 2, 3]],
];
const LOOK_PART_NAMES = {
  hair:['짧은 머리', '스포츠머리', '덮은 앞머리', '꽁지머리', '단발', '긴 생머리', '곱슬머리', '레게머리', '묶은 장발', '짧게 깎은 머리', '옆머리 바짝', '웨이브'],
  eyes:['동그란 눈', '웃는 눈', '날카로운 눈', '졸린 눈', '반짝이는 눈', '찡그린 눈', '윙크', '가는 눈', '놀란 눈', '결의에 찬 눈', '처진 눈', '큰 눈'],
  mouth:['미소', '활짝 웃음', '다문 입', '휘파람', '껌 풍선', '놀란 입', '씩 웃음', '메롱', '이 악물기', '작은 입', '함성', '무표정'],
  acc:['아이 블랙', '고글', '동그란 안경', '반창고', '콧수염', '턱수염', '주근깨', '귀걸이'],
  hat:['야구 모자', '거꾸로 쓴 모자', '헬멧', '비니'],
};
const LK = { img:null, ok:false, cache:{} };
function lookLoad(){
  if(LK.img || typeof Image === 'undefined') return;
  LK.img = new Image(); LK.img.crossOrigin = 'anonymous';
  LK.img.onload = () => { LK.ok = true; if(typeof UI !== 'undefined' && UI.S && /^(cr-|wz-)/.test(UI.S.kind || '') && !(document.activeElement && document.activeElement.id === 'wzName') && typeof skinBody === 'function') skinBody(); };
  LK.img.src = 'img/cr-parts.png';
}
function lookFix(o){
  const l = { ...LOOK_DEF, ...(o || {}) };
  for(const [k, , vals] of LOOK_TABS) if(!vals.includes(Number(l[k]))) l[k] = LOOK_DEF[k]; else l[k] = Number(l[k]);
  return l;
}
function lookRandom(){
  const pick = a => a[Math.floor(Math.random() * a.length)];
  return { skin: pick([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), hair: pick([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), hc: Math.random() < 0.6 ? 0 : pick([1, 2, 3, 4, 5]),
    eyes: pick([...Array(12).keys()]), mouth: pick([0, 1, 2, 6, 9, 11]), acc: Math.random() < 0.6 ? -1 : pick([0, 1, 2, 3, 4, 5, 6, 7]), hat: Math.random() < 0.75 ? 0 : pick([-1, 1, 2, 3]) };
}
const lookName = (k, v) => k === 'skin' ? `피부 ${v + 1}` : k === 'hc' ? HAIR_NAMES[v] : v < 0 ? (k === 'hair' ? '민머리' : '없음') : (LOOK_PART_NAMES[k] || [])[v] || String(v + 1);
// 겹쳐 그린 얼굴 그림 주소 (그림을 아직 못 불러왔으면 빈 글자)
// 그림을 그리다 막히면(다른 주소에서 받은 그림이라 캔버스를 못 읽는 경우 등) 빈 얼굴로 넘어가 화면 전체가 깨지지 않게 함
function lookURL(look, color, letter = ''){
  try { return lookURL0(look, color, letter); } catch(e){ console.warn('얼굴 그림 만들기 실패', e); return ''; }
}
function lookURL0(look, color, letter = ''){
  lookLoad(); if(!LK.ok) return '';
  const l = lookFix(look), key = [l.skin, l.hair, l.hc, l.eyes, l.mouth, l.acc, l.hat, color, letter].join(',');
  if(LK.cache[key]) return LK.cache[key];
  const S = 96, C = LOOK_C, cv = document.createElement('canvas'); cv.width = cv.height = C;
  const x = cv.getContext('2d'), T = [1, 3, 5].map(j => parseInt(String(color || '#3b82f6').slice(j, j + 2), 16));
  const layer = () => { const c = document.createElement('canvas'); c.width = c.height = C; c.getContext('2d', { willReadFrequently:true }); return c; };
  const part = (cnv, row, i, dy = 0) => cnv.getContext('2d').drawImage(LK.img, (i % 4) * S, (row + Math.floor(i / 4)) * S, S, S, LOOK_OX, LOOK_OY + dy, S, S);
  // 팀 색: 자홍색 계열을 같은 밝기의 팀 색으로 (바탕 깃·머리끈·모자에만. 입 안·혀의 분홍은 그대로)
  const tint = cnv => {
    const g = cnv.getContext('2d'), d = g.getImageData(0, 0, C, C), p = d.data;
    for(let i = 0; i < p.length; i += 4){
      const r = p[i], gg = p[i + 1], b = p[i + 2];
      if(p[i + 3] && r > 90 && b > 80 && gg < 0.6 * Math.min(r, b) && Math.abs(r - b) < 80){ const v = Math.max(r, b) / 255; p[i] = Math.round(T[0] * v); p[i + 1] = Math.round(T[1] * v); p[i + 2] = Math.round(T[2] * v); }
    }
    g.putImageData(d, 0, 0); return cnv;
  };
  const base = layer(); part(base, LOOK_ROW.skin, l.skin); x.drawImage(tint(base), 0, 0);
  const face = layer(); part(face, LOOK_ROW.eyes, l.eyes); part(face, LOOK_ROW.mouth, l.mouth); x.drawImage(face, 0, 0);
  // 모자와, 열마다 모자가 덮는 가장 아래 줄
  let hat = null, hatBot = null;
  if(l.hat >= 0){
    hat = layer(); part(hat, LOOK_ROW.acc, 8 + l.hat, LOOK_HAT_TOP[l.hat]);
    const d = hat.getContext('2d').getImageData(0, 0, C, C).data; hatBot = new Array(C).fill(-1);
    for(let xx = 0; xx < C; xx++) for(let y = 0; y < C; y++) if(d[(y * C + xx) * 4 + 3]) hatBot[xx] = y;
  }
  if(l.hair >= 0){
    const hv = layer(), h = hv.getContext('2d');
    part(hv, LOOK_ROW.hair, l.hair);
    // 모자 옆으로 가늘게 삐져나온 가닥까지 지우도록 열마다 양옆 4칸 안의 가장 낮은 모자 줄을 씀
    if(hatBot) hatBot.forEach((_, xx) => { let y = -1; for(let k = Math.max(0, xx - 4); k <= Math.min(C - 1, xx + 4); k++) y = Math.max(y, hatBot[k]); if(y > 0) h.clearRect(xx, 0, 1, y - 1); });
    // 모자 바깥 양옆: 모자 가장자리(챙 끝)보다 높이 튀어나온 머리카락도 지움 (그 아래로 내려오는 옆머리·긴 머리는 남김)
    if(hatBot){
      const xs = hatBot.map((y, x) => y > 0 ? x : -1).filter(x => x >= 0);
      if(xs.length){
        const x0 = xs[0], x1 = xs[xs.length - 1], edge = (a, b) => Math.max(...hatBot.slice(a, b + 1));
        const yL = edge(x0, x0 + 5), yR = edge(x1 - 5, x1);
        if(yL > 0) h.clearRect(0, 0, x0, yL - 1);
        if(yR > 0) h.clearRect(x1 + 1, 0, C - x1 - 1, yR - 1);
      }
    }
    const col = HAIR_COLORS[l.hc];
    if(col){   // 머리색: 어두운 점의 밝기를 그 색의 명암으로 (윤곽선은 그대로 어두움)
      const d = h.getImageData(0, 0, C, C), p = d.data, H = [1, 3, 5].map(j => parseInt(col.slice(j, j + 2), 16));
      for(let i = 0; i < p.length; i += 4){
        if(!p[i + 3]) continue;
        const r = p[i], g = p[i + 1], b = p[i + 2];
        if(r > 150 && b > 150 && g < 120) continue;   // 머리끈(자홍색)은 팀 색으로
        const v = Math.min(1.7, (r + g + b) / 3 / 52);
        p[i] = Math.min(255, H[0] * v); p[i + 1] = Math.min(255, H[1] * v); p[i + 2] = Math.min(255, H[2] * v);
      }
      h.putImageData(d, 0, 0);
    }
    x.drawImage(tint(hv), 0, 0);
  }
  if(l.acc >= 0){ const a = layer(); part(a, LOOK_ROW.acc, l.acc); x.drawImage(a, 0, 0); }
  if(hat){
    x.drawImage(tint(hat), 0, 0);
    // 모자 앞에 팀 알파벳 (흰 글자, 진한 테두리)
    const mk = LOOK_HAT_MARK[l.hat];
    if(mk && letter){
      const fs = letter.length > 1 ? Math.round(mk[2] * 0.72) : mk[2];
      x.font = `900 ${fs}px "Arial Black", "Segoe UI", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      const cx = LOOK_OX + mk[0], cy = LOOK_OY + LOOK_HAT_TOP[l.hat] + mk[1] + 1;
      x.lineWidth = 3; x.strokeStyle = 'rgba(20, 20, 40, .85)'; x.lineJoin = 'round'; x.strokeText(letter, cx, cy, 26);
      x.fillStyle = '#fff'; x.fillText(letter, cx, cy, 26);
    }
  }
  return LK.cache[key] = cv.toDataURL();
}
// 꾸미기 판: 부위 고르기 칸(탭)과 고를 것 격자. set 키: 'lt'(탭), 'lk'(값), 'lr'(무작위)
let LOOK_TAB = 'skin';
function lookEditor(look, color){
  const l = lookFix(look), tab = LOOK_TABS.find(t => t[0] === LOOK_TAB) || LOOK_TABS[0], k = tab[0];
  const tabs = `<div class="lk-tabs" role="tablist">${LOOK_TABS.map(([key, name]) => `<button type="button" role="tab" class="${key === k ? 'on' : ''}" aria-selected="${key === k}" data-sk="set" data-k="lt" data-v="${key}">${esc(name)}</button>`).join('')}<button type="button" class="lk-rand" data-sk="set" data-k="lr" data-v="1" aria-label="무작위로 꾸미기">🎲</button></div>`;
  // 머리·머리색은 모자를 벗긴 그림으로 보여 줌
  const shown = v => ({ ...l, [k]: v, ...(k === 'hair' || k === 'hc' ? { hat:-1 } : {}) });
  const grid = tab[2].map(v => `<button type="button" class="lk-o${l[k] === v ? ' on' : ''}" data-sk="set" data-k="lk" data-v="${v}" aria-pressed="${l[k] === v}" aria-label="${esc(lookName(k, v))}" title="${esc(lookName(k, v))}">${k === 'hc' ? `<i class="lk-sw" style="background:${HAIR_COLORS[v] || '#222'}"></i>` : ''}${crFace(shown(v), color, 'xs')}</button>`).join('');
  return `<div class="lk">${tabs}<div class="lk-g n${tab[2].length}">${grid}</div><p class="lk-now">${esc(tab[1])}: ${esc(lookName(k, l[k]))}</p></div>`;
}
// 꾸미기 판의 고르기를 look에 반영 (탭 바꾸기는 look을 바꾸지 않음)
function lookSet(look, key, v){
  if(key === 'lt'){ LOOK_TAB = v; return look; }
  if(key === 'lr') return lookRandom();
  if(key === 'lk'){ const l = lookFix(look); l[LOOK_TAB] = Number(v); return lookFix(l); }
  return look;
}

/* ---------- 모든 선수의 얼굴 (화면 보며 하기) ----------
   playerLook(p): 선수 이름·번호로 정해지는 무작위 얼굴(늘 같은 얼굴). 내 선수(육성)는 꾸민 얼굴
   playerFace(p, teamKey, cls): 얼굴 그림 <span> (팀 색 유니폼·모자, 모자에 팀 알파벳) */
function lookHash(s){ let h = 2166136261; for(const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
function playerLook(p){
  if(!p) return lookFix(LOOK_DEF);
  if(p.look) return lookFix(p.look);
  let h = lookHash(`${p.name}#${p.id || ''}`);
  const pick = n => { const v = h % n; h = Math.floor(h / n) ^ lookHash(String(h)); return v; };
  return lookFix({ skin: pick(12), hair: pick(12), hc: [0, 0, 0, 0, 1, 1, 2, 3, 4, 5][pick(10)], eyes: pick(12), mouth: [0, 1, 2, 6, 9, 11, 0, 2][pick(8)],
    acc: pick(10) < 7 ? -1 : [0, 2, 4, 5, 6][pick(5)], hat: 0 });
}
function playerFace(p, teamKey, cls = ''){
  if(p && p.photo) return `<span class="crf lk-f pic ${cls}" style="background-image:url(${p.photo})" aria-hidden="true"></span>`;   // 우리 센터 팀 선수 사진
  const T = typeof teamInfo === 'function' && teamKey ? teamInfo(teamKey) : null;
  return typeof crFace === 'function' ? crFace(playerLook(p), T ? T.color : '#3b82f6', cls, teamKey) : '';
}

'use strict';
/* ===================== 화면 보며 하기: 선수 육성 화면 =====================
   육성 계산과 화면 정의(career.js·career-life.js)는 그대로 쓰고, 화면 정의의 kind(cr-home 등)와 선택지의 key·item·stat을 보고 그림 화면으로 그림.
   누르면 늘 choose(번호)로 진행해서 소리와 글로 하기와 결과가 같음.
   - cr-home 라커룸(선수 카드·능력치·오늘 경기·훈련·마을·가방) · cr-visit 마을 지도(장소를 눌러 들어감) · cr-shop 용품점
   - cr-bag 가방(장비 칸 5개와 가진 물건) · cr-train 훈련 타일 · cr-info 선수 카드 · cr-face 얼굴 고르기 */

/* ---------- 팀 색 칠하기: 그림의 자홍색(#FF00FF와 그 어두운 색)을 팀 색으로 (밝기는 그대로) ---------- */
const SKT = { cache:{}, wait:{} };
// name: 'faces'처럼 이름만 주면 img/name.png(그림: 자홍색만), 'bg-locker.jpg'처럼 확장자까지 주면 그 파일(사진 배경: 자홍~분홍 빛깔을 photoTint로)
function skTint(name, color){
  const k = name + color, file = `img/${/\.\w+$/.test(name) ? name : name + '.png'}`, photo = /\.jpg$/.test(name);
  if(SKT.cache[k]) return SKT.cache[k];
  if(!SKT.wait[k]){
    SKT.wait[k] = true;
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { try {
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
      if(photo && typeof photoTint === 'function') photoTint(p, color, /shop/.test(name) ? 262 : 295);
      else {
        const T = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
        for(let i = 0; i < p.length; i += 4){
          const r = p[i], g = p[i + 1], b = p[i + 2];
          if(p[i + 3] && r > 90 && b > 80 && g < 0.6 * Math.min(r, b) && Math.abs(r - b) < 80){
            const v = Math.max(r, b) / 255;
            p[i] = Math.round(T[0] * v); p[i + 1] = Math.round(T[1] * v); p[i + 2] = Math.round(T[2] * v);
          }
        }
      }
      x.putImageData(d, 0, 0);
      SKT.cache[k] = photo ? c.toDataURL('image/jpeg', 0.86) : c.toDataURL();
      if(UI.S && /^(cr-|wz-|sg-|as-)/.test(UI.S.kind || '') && !(document.activeElement && document.activeElement.id === 'wzName')) skinBody();
    } catch(e){ console.warn('팀 색 칠하기 실패', e); } };
    im.src = file;
  }
  return file;
}
const crL = () => (typeof LG === 'function' && LSRC === 'career') ? LG() : null;
const crColor = L => L ? teamInfo(L.my).color : '#3b82f6';
// 얼굴 그림(faces.png 4칸 × 3줄)
// i가 꾸미기 값(look 객체)이면 부위를 겹친 그림(look.js)
function crFace(i, color, cls = '', teamKey = null){
  if(i && typeof i === 'object') return `<span class="crf lk-f ${cls}" style="background-image:url(${lookURL(i, color, typeof teamLetter === 'function' ? teamLetter(teamKey) : '')})" aria-hidden="true"></span>`;
  return `<span class="crf ${cls}" style="background-image:url(${skTint('faces', color)});background-position:${(i % 4) * 100 / 3}% ${Math.floor(i / 4) * 50}%" aria-hidden="true"></span>`;
}
const crFaceOf = (L, c, p) => c.look || (c.face ?? faceOf(p.name));
const crNumOf = (c, p) => c.num ?? numOf(p.name);
// 색 바탕 위 글씨: 밝은 바탕(노랑 등)에는 진한 글씨, 어두운 바탕에는 흰 글씨
function inkOn(col){ const m = /^#?([0-9a-f]{6})$/i.exec(String(col || '').trim()); if(!m) return '#fff'; const n = parseInt(m[1], 16), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; const Y = .2126 * f(n >> 16 & 255) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); return Y > .2 ? '#1b1b1b' : '#fff'; }
// 능력치 막대 한 줄: 값, 등급, 성장 점수(작은 막대)
function crStat(p, c, k){
  const v = p[k], pct = k === 'vel' ? clamp((v - 120) / 40, 0, 1) * 100 : clamp(v, 0, 100);
  const gr = k === 'vel' ? grade(clamp((v - 120) * 2.5, 0, 100)) : grade(v);
  const pts = clamp((c.pts && c.pts[k]) || 0, 0, 10) * 10, lim = p.pot && (p.pot[k] ?? 99) - v <= 0;
  return `<div class="cs"><span class="cs-n">${esc(ABIL_NAME[k])}</span><span class="cs-b"><i style="width:${pct}%"></i><em style="width:${pts}%"></em></span><b>${v}${k === 'vel' ? '' : ''}</b><span class="g g-${gr}">${gr}</span>${lim ? '<span class="cs-l">MAX</span>' : ''}</div>`;
}
// 위쪽 자원 줄: 돈·인기·컨디션·피로
// 위쪽 상태 줄용 짧은 금액: 1억 미만은 그대로, 1억 이상은 "1.3억 원"
const crWon = n => n >= 10000 ? `${String(Math.round(n / 1000) / 10).replace(/\.0$/, '')}억 원` : won(n);
function crRes(L){
  const c = L.career, p = myP(L), f = clamp(c.fatigue || 0, 0, 100);
  return `<div class="crres"><span class="rs">${lifeIco(LIFE_I.money)}<b>${esc(crWon(c.money || 0))}</b></span><span class="rs">${lifeIco(LIFE_I.fame)}<b>${c.fame || 0}</b></span>
    <span class="rs">${lifeIco((p.cond ?? 0) >= 0 ? LIFE_I.good : LIFE_I.bad)}<b>${esc(COND[p.cond ?? 0])}</b></span>${c.hurt > 0 ? `<span class="rs">${lifeIco(LIFE_I.hurt)}<b>${c.hurt}일</b></span>` : ''}<span class="rs fat">${lifeIco(LIFE_I.tired, 'sm')}<small>피로</small><span class="fb"><i style="width:${f}%;background:${f > 70 ? '#ff4d5e' : f > 40 ? '#ffb800' : '#2ec463'}"></i></span></span></div>`;
}
const crOpt = (S, key) => (S.opts || []).find(o => !o.hide && o.key === key);
const crBtn = (o, cls, inner) => o ? `<button type="button" class="${cls}" data-sk="opt" data-n="${o.n}">${inner}</button>` : '';
const trainIco = i => `<span class="tico" style="background-position:${(i % 5) * 25}% ${Math.floor(i / 5) * 100}%" aria-hidden="true"></span>`;
const TRAIN_IDX = { con:0, pow:1, eye:2, spd:3, def:4, vel:5, ctl:6, stf:7, sta:8, rest:9, ptc:7, frm:6 };
const itemIco = i => `<span class="iico" style="background-position:${(i % 5) * 25}% ${Math.floor(i / 5) * 100 / 3}%" aria-hidden="true"></span>`;
// 장비 그림: 새 장비(ico2)는 img/items2.png가 들어오면 그 그림, 아직 없으면 비슷한 옛 장비 그림
const gearIco = it => it && it.ico2 != null && typeof NEW_OK === 'object' && NEW_OK.items2 ? `<span class="iico i2" style="background-position:${(it.ico2 % 5) * 25}% ${Math.floor(it.ico2 / 5) * 100 / 3}%" aria-hidden="true"></span>` : itemIco(gearIdx(it));
const goodsIco = id => itemIco(GOODS_ICO + Math.max(0, GOODS.findIndex(g => g.id === id)));

/* ---------- 라커룸 (육성 첫 화면) ---------- */
function crHome(S){
  const L = crL(); if(!L || !L.career || L.career.retired) return null;
  const c = L.career, p = myP(L), col = crColor(L), T = L.teams[L.my], r = myRank(L);
  const where = c.hurt > 0 ? `부상 · ${c.hurt}일 뒤 복귀` : c.where === 'minor' ? '퓨처스리그(2군)' : isPit(p) ? `1군 ${p.role}` : `1군 주전 ${T.bat.indexOf(p) + 1}번`;
  const play = crOpt(S, 'play'), train = crOpt(S, 'train'), visit = crOpt(S, 'visit'), bag = crOpt(S, 'bag'), info = crOpt(S, 'info');
  const day = L.phase === 'season' ? `${L.season}시즌 ${L.day + 1}일째 · ${r.rank}위 ${T.w}승 ${T.l}패 · 남은 ${myLeft(L)}경기` : L.phase === 'post' ? `${L.season}시즌 포스트시즌 · 정규 시즌 ${finalRank(L)}위` : L.final ? `${L.season}시즌 끝 · 정규 시즌 ${finalRank(L)}위${L.champ === L.my ? ' · 우승' : ''}` : `${L.season}시즌 끝`;
  const L2 = L.career.visited === dayKey(L);
  return `${crRes(L)}
  <div class="lock" style="background-image:url(${skTint('bg-locker.jpg', crColor(L))})">
    <div class="pcard">${crFace(crFaceOf(L, c, p), col, 'big', L.my)}<div class="pc-num" style="--tc:${col}">${crNumOf(c, p)}</div>
      <div class="pc-nm"><b>${esc(p.name)}</b><small>${p.age}세 · ${esc(isPit(p) ? '투수' : POS[p.pos])}</small></div>
      <div class="pc-tm">${emb(T, 'sm')}<span>${esc(where)}</span></div></div>
    <div class="pstats">${statKeys(p).map(k => crStat(p, c, k)).join('')}</div>
    ${typeof seasonBoxes === 'function' ? (() => { const ms = mySeason(L); return `<div class="lkss"><span class="lkss-h">${esc(ms.lab)}<br>이번 시즌</span>${seasonBoxes(isPit(p), ms.s).map(([k, v, hi]) => `<span class="lkb${hi ? ' hi' : ''}"><b>${esc(String(v))}</b><small>${esc(k)}</small></span>`).join('')}</div>`; })() : ''}
  </div>
  <p class="crday">${esc(day)}</p>${crStory(L, S)}${typeof dailyStrip === 'function' ? dailyStrip(L, S) : ''}
  ${(() => { const mo = crOpt(S, 'more'); return mo ? `<button type="button" class="crmore" data-sk="opt" data-n="${mo.n}"><b>${esc(mo.t)}</b><small>${esc(mo.s || '')}</small></button>` : ''; })()}
  ${play ? `<button type="button" class="crplay" data-sk="opt" data-n="${play.n}"><span class="pp">▶</span><span><b>${esc(play.t)}</b>${play.s ? `<small>${esc(play.s.replace(/ 가운데 고릅니다\.$/, ''))}</small>` : ''}</span></button>` : ''}
  ${(() => { const sm = [[crOpt(S, 'bag'), 'bag', '가방'], [crOpt(S, 'stand'), 'stand', '팀 순위'], [crOpt(S, 'lead'), 'lead', '기록 순위'], [crOpt(S, 'arch'), 'arch', crOpt(S, 'saga') ? '명예전당' : '명예의 전당'], [crOpt(S, 'cab'), 'cab', '진열장'], [crOpt(S, 'set'), 'set', '설정']].filter(x => x[0]); return hubBtns(sm, sm.length > 5 ? 6 : sm.length > 4 ? 5 : 4).replace('class="hb ', 'class="hb sm '); })()}
  ${(() => {
    const saga = crOpt(S, 'saga'), sgs = saga && typeof SG === 'function' ? SG(L) : null, nv = (o, cls, ico, label, dot) => o ? `<button type="button" class="${cls}" data-sk="opt" data-n="${o.n}">${ico}<b>${label}</b>${fxDot(dot)}</button>` : '';
    const lo = crOpt(S, 'lover'), lface = lo && typeof HERO_ROW === 'object' && HERO_ROW[lo.hid] != null ? `<i class="pp-face" style="--hc:${HEROES[lo.hid].col};background-position:${HERO_ROW[lo.hid] * 100 / 3}% 0" aria-hidden="true"></i>` : hubIco('saga');
    return `<nav class="crnav${lo ? ' n6' : ''}" aria-label="육성 메뉴"><span class="nv on" aria-hidden="true">${hubIco('home')}<b>라커룸</b></span>
    ${nv(train, 'nv', trainIco(isPit(p) ? 5 : 0), '훈련', !S.trained && c.hurt <= 0)}
    ${nv(visit, 'nv', '<span class="mapico" aria-hidden="true"></span>', '마을', !L2)}
    ${nv(saga, 'nv', hubIco('saga'), '이야기', !!(sgs && typeof spFresh === 'function' && spFresh(L)))}
    ${lo ? `<button type="button" class="nv" data-sk="opt" data-n="${lo.n}" aria-label="${esc(lo.t)}">${lface}<b>${sgs && sgs.married ? '가족' : '연인'}</b>${fxDot(!!(sgs && sgs.date !== dayKey(L)))}</button>` : ''}
    ${nv(info, 'nv', crFace(crFaceOf(L, c, p), col, 'sm', L.my), '내 선수', false)}</nav>`; })()}`;
}

// 승격 경쟁 막대(2군일 때)와 라이벌 카드
function crStory(L, S){
  const g = typeof promoteGap === 'function' ? promoteGap(L) : null, r = typeof rivalLine === 'function' ? rivalLine(L) : null;
  // 감독 신뢰도·동료 관계 (career-trust.js): 한 줄에 작은 막대 두 개
  const c = typeof trustInit === 'function' ? trustInit(L.career) : null;
  const tb = (lab, v, col) => `<span class="tr-i"><small>${lab}</small><span class="fb"><i style="width:${v}%;background:${col}"></i></span><b>${Math.round(v)}</b></span>`;
  const tr = c ? `<div class="trustb">${tb('감독 신뢰', c.trust, c.trust >= 65 ? '#2ec463' : c.trust >= 45 ? '#3fa9ff' : '#ff4d5e')}${tb('동료 관계', c.mates, c.mates >= 65 ? '#ff7ab6' : c.mates >= 45 ? '#3fa9ff' : '#9fb3d3')}${c.warned ? '<em class="tr-w">경고</em>' : ''}</div>` : '';
  if(!g && !r) return tr;
  const gp = g ? `<div class="st-g"><small>1군 승격 경쟁 <b>${g.mine}</b> / ${g.need}</small><span class="fb big"><i style="width:${g.pct}%;background:${g.pct >= 100 ? '#2ec463' : '#ffb800'}"></i></span><small>${esc(g.name)}${g.gap ? ` · ${g.gap} 모자람` : ' · 곧 승격!'}</small></div>` : '';
  const ro = S && crOpt(S, 'rival'), rtag = ro ? 'button' : 'div';
  const rv = r ? `<${rtag} ${ro ? `type="button" data-sk="opt" data-n="${ro.n}" aria-label="라이벌 ${esc(r.name)}, ${esc(r.them)}. 눌러서 견주기"` : ''} class="st-r">${emb(teamInfo(r.team), 'sm')}<span><small>라이벌</small><b>${esc(r.name)}</b><i class="st-rs">${esc(r.them)}</i></span><em class="${r.lead > 0 ? 'up' : r.lead < 0 ? 'dn' : ''}">${r.lead > 0 ? '앞섬' : r.lead < 0 ? '뒤처짐' : '팽팽'}</em></${rtag}>` : '';
  return `${tr}<div class="story">${gp}${rv}</div>`;
}
/* ---------- 라이벌과 견주기 ---------- */
function crRival(S){
  const L = crL(); if(!L || !L.career || !S.rv) return null;
  const r = S.rv, c = L.career, p = myP(L), col = crColor(L), rt = teamInfo(r.team);
  const num = v => parseFloat(String(v).replace(/^\./, '0.')) || 0;
  // 한 줄: 라이벌 값 · 이름 · 내 값 (더 좋은 쪽을 굵게. 평균자책과 패는 낮을수록 좋음)
  const rows = r.them.map(([k, v], i) => {
    const m = r.me[i][1], low = k === '평균자책' || k === '패', a = num(v), b = num(m);
    const win = v === '-' || m === '-' || a === b ? 0 : (low ? a < b : a > b) ? -1 : 1;
    return `<div class="rvr"><b class="${win < 0 ? 'w' : ''}">${esc(String(v))}</b><small>${esc(k)}</small><b class="${win > 0 ? 'w' : ''}">${esc(String(m))}</b></div>`;
  }).join('');
  const lead = c.where === 'minor' ? '2군에서는 승부에 기록이 들어가지 않음' : r.lead > 0 ? '지금은 내가 앞섬' : r.lead < 0 ? '지금은 라이벌이 앞섬' : '지금은 팽팽';
  const back = (S.opts || []).find(o => o.n === 9);
  return `<div class="rvh">
      <div class="rvp">${emb(rt, '')}<b>${esc(r.name)}</b><small>${esc(rt.short)} · ${r.age}세 · ${esc(r.pos)}</small><em>종합 ${r.ovr}</em></div>
      <span class="rvvs" aria-hidden="true">VS</span>
      <div class="rvp me">${crFace(crFaceOf(L, c, p), col, 'mid', L.my)}<b>${esc(p.name)}</b><small>${esc(teamInfo(L.my).short)} · ${p.age}세</small><em>종합 ${r.myOvr}</em></div>
    </div>
    <p class="rvlead ${c.where === 'minor' ? '' : r.lead > 0 ? 'up' : r.lead < 0 ? 'dn' : ''}">${esc(lead)}</p>
    <div class="rvt"><div class="rvr hd"><small>라이벌</small><small>이번 시즌</small><small>나 (${esc(r.meLab)})</small></div>${rows}</div>
    <div class="sbr"><span class="sbr-h">라이벌 통산 (지난 시즌까지)</span><div class="sbx-g">${r.themC.map(([k, v, hi]) => `<span class="sbx${hi ? ' hi' : ''}"><b>${esc(String(v))}</b><small>${esc(k)}</small></span>`).join('')}</div></div>
    ${c.rivalWins ? `<p class="crday dk">지금까지 라이벌에게 ${c.rivalWins}번 이겼습니다.</p>` : ''}
    ${back ? `<button type="button" class="crback" data-sk="opt" data-n="${back.n}">돌아가기</button>` : ''}`;
}
/* ---------- 스프링캠프 ---------- */
function crCamp(S){
  const L = crL(); if(!L || !L.career) return null;
  const c = L.career, p = myP(L);
  const tiles = (S.opts || []).filter(o => !o.hide && o.stat).map(o => `<button type="button" class="trt" data-sk="opt" data-n="${o.n}">${trainIco(TRAIN_IDX[o.stat])}<b>${esc(ABIL_NAME[o.stat])} 집중</b><span class="tv">지금 <em>${p[o.stat]}</em></span><span class="tp"><i style="width:${clamp((c.pts && c.pts[o.stat]) || 0, 0, 10) * 10}%"></i></span></button>`).join('');
  const SHORT = { scrim:'연습 경기', rest:'쉬기', skip:'남은 날 건너뛰기' };
  const others = (S.opts || []).filter(o => !o.hide && !o.stat).map(o => `<button type="button" class="mn" data-sk="opt" data-n="${o.n}">${optIcon(o)}<span>${esc(SHORT[o.key] || o.t)}</span></button>`).join('');
  return `${crRes(L)}${(S.say || []).length ? `<div class="crmsg">${S.say.map(l => `<p>${esc(l.s || l)}</p>`).join('')}</div>` : ''}
    <div class="camp"><b>스프링캠프 ${S.day}일째</b><small>개막까지 ${c.camp}일 · 하루에 하나를 고릅니다</small><span class="camp-d">${[1, 2, 3].map(d => `<i class="${d < S.day ? 'done' : d === S.day ? 'now' : ''}"></i>`).join('')}</span></div>
    <div class="trg">${tiles}</div><div class="minors">${others}</div>`;
}
/* ---------- 마을 지도 ---------- */
function crVisit(S){
  { const L0 = crL(); if(L0) Object.values(BLD_IMG).flat().filter(n => !/\//.test(n)).forEach(n => skTint(n, crColor(L0))); }   // 건물 창 그림을 미리 팀 색으로 칠해 둠
  const L = crL(); if(!L || !L.career) return null;
  const c = L.career, done = !!S.done;
  const spots = TOWN.map(t => {
    const os = (t.keys || []).map(k => crOpt(S, k)).filter(Boolean);
    const dayOnly = os.length && os.every(o => o.day);
    const off = done && dayOnly, hurt = t.id === 'hospital' && c.hurt > 0;
    return `<button type="button" class="spot${off ? ' off' : ''}${hurt ? ' hurt' : ''}" data-sk="spot" data-spot="${t.id}" style="left:${t.at[0]}%;top:${t.at[1]}%;width:${t.at[2]}%;height:${t.at[3]}%">
      <span class="sign"><b>${esc(t.name)}</b><small>${esc(off ? '오늘은 끝' : t.desc)}</small></span>${off ? '<em class="stamp">오늘은 끝</em>' : ''}</button>`;
  }).join('');
  // 가로 화면: 지도 옆에 장소 목록 (세로 화면에서는 숨김)
  const side = TOWN.map(t => { const os = (t.keys || []).map(k => crOpt(S, k)).filter(Boolean), off = done && os.length && os.every(o => o.day);
    return `<button type="button" class="tl${off ? ' off' : ''}" data-sk="spot" data-spot="${t.id}" tabindex="-1" aria-hidden="true"><b>${esc(t.name)}</b><small>${esc(off ? '오늘은 끝' : t.desc)}</small></button>`; }).join('');
  return `${crRes(L)}${(S.say || []).length ? `<div class="crmsg">${S.say.map(l => `<p>${esc(l.s || l)}</p>`).join('')}</div>` : ''}<div class="townw"><div class="town">${spots}</div><div class="townl">${side}</div></div>`;
}
function crSpot(id){
  const t = TOWN.find(x => x.id === id); if(!t) return;
  if(t.home){
    go(careerHome, 'click');
    const o = crOpt(UI.S, t.home); if(o) choose(o.n, 'click');
    return;
  }
  const os = t.keys.map(k => crOpt(UI.S, k)).filter(Boolean);
  // 건물마다 그 건물 그림을 위에 보여 주고, 할 수 있는 일을 고름. 그림이 없는 건물은 비슷한 그림을 씀
  const L = crL(), col = L ? crColor(L) : '#3b82f6', img = BLD_IMG[id] || [];
  const bg = img.map(n => `url(${/\//.test(n) ? n : skTint(n, col)})`).join(', ');
  skinNote(null, `${bg ? `<div class="bld" style="background-image:${bg}" aria-hidden="true"><span>${esc(t.name)}</span></div>` : ''}<div class="spotm">${os.map(o => `<button type="button" class="card" data-sk="opt" data-n="${o.n}"><span class="tx"><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span></button>`).join('')}</div>`, t.name);
}
// 건물 그림
// 새 그림체(img/bld-*.jpg, 새 세로 배경 윗부분을 2:1로 자름)는 경로로 적음. 이름만 적으면 옛 png(팀 색 입힘)
const BLD_IMG = { office:['bld-office.jpg'], shop:['bld-shop.jpg'], plaza:['bld-plaza.jpg'], academy:['bld-academy.jpg'], hospital:['bld-hospital.jpg'], house:['bld-house.jpg'], airport:['bld-airport.jpg'], mini:['bld-cage.jpg'] };

/* ---------- 용품점 ---------- */
function crShop(S){
  const L = crL(); if(!L || !L.career) return null;
  const c = L.career, money = c.money || 0;
  const goods = (S.opts || []).filter(o => !o.hide && (o.item || o.goods));
  const other = (S.opts || []).filter(o => !o.hide && !o.item && !o.goods);
  const card = o => {
    const it = o.item ? itemOf(o.item) : GOODS.find(g => g.id === o.goods), ico = o.item ? gearIco(it) : goodsIco(it && it.id);
    const poor = !o.owned && money < o.price;
    return `<button type="button" class="shopc${o.owned ? ' own' : ''}${poor ? ' poor' : ''}" data-sk="opt" data-n="${o.n}">${ico}<span class="tx"><b>${esc(it.name)}</b><span class="pr">${esc(won(o.price))}${o.owned ? ' <i class="own">보유</i>' : ''}</span><small>${esc(o.item ? (o.s || '').replace(/^[^·]*· /, '') : it.desc)}</small></span>${o.goods ? `<em class="cnt">${o.have}개</em>` : ''}</button>`;
  };
  return `${crRes(L)}${(S.say || []).length ? `<div class="crmsg">${S.say.map(l => `<p>${esc(l.s || l)}</p>`).join('')}</div>` : ''}
    <div class="shopg">${goods.map(card).join('')}</div>
    ${other.length ? `<div class="minors">${other.map(o => `<button type="button" class="mn" data-sk="opt" data-n="${o.n}">${optIcon(o)}<span>${esc(o.t.replace(/ \(.*\)$/, ''))}</span></button>`).join('')}</div>` : ''}`;
}

/* ---------- 가방 ---------- */
function crBag(S){
  const L = crL(); if(!L || !L.career) return null;
  const c = L.career, p = myP(L), col = crColor(L);
  const items = (S.opts || []).filter(o => !o.hide && o.item), other = (S.opts || []).filter(o => !o.hide && !o.item);
  const slot = sl => {
    const id = c.equip && c.equip[sl], it = id && itemOf(id), o = it && items.find(x => x.item === id), st = it ? gearState(c, id) : null;
    return `<${o ? 'button type="button" data-sk="opt" data-n="' + o.n + '"' : 'div'} class="slot${it ? ' on' : ''}"><small>${esc(SLOT_NAME[sl])}</small>${it ? gearIco(it) + `<span class="dur"><i style="width:${st.dur}%"></i></span>${st.lv ? `<em>+${st.lv}</em>` : ''}` : '<span class="empty">비어 있음</span>'}</${o ? 'button' : 'div'}>`;
  };
  const sum = Object.values(c.equip || {}).length;
  return `${crRes(L)}${(S.say || []).length ? `<div class="crmsg">${S.say.map(l => `<p>${esc(l.s || l)}</p>`).join('')}</div>` : ''}
    <div class="bag">
      <div class="bag-me">${crFace(crFaceOf(L, c, p), col, 'mid', L.my)}<div class="slots">${['bat', 'glove', 'shoes', 'wrist', 'acc'].map(slot).join('')}</div><small class="bag-sum">장착 ${sum}개 · 누르면 벗기</small></div>
      <div class="bag-inv">${items.length ? items.map(o => { const it = itemOf(o.item); return `<button type="button" class="inv${o.on ? ' on' : ''}" data-sk="opt" data-n="${o.n}">${gearIco(it)}<b>${esc(it.name)}</b><small>${o.on ? '장착 중' : '눌러서 장착'}</small></button>`; }).join('') : '<p class="bag-empty">아직 산 장비가 없습니다.<br>마을의 스포츠 용품점에서 사세요.</p>'}</div>
    </div>
    <div class="minors">${other.map(o => `<button type="button" class="mn" data-sk="opt" data-n="${o.n}">${optIcon(o)}<span>${esc(o.t)}</span></button>`).join('')}</div>`;
}

/* ---------- 훈련 ---------- */
function crTrain(S){
  const L = crL(); if(!L || !L.career) return null;
  const c = L.career, p = myP(L), f = c.fatigue || 0;
  const tiles = (S.opts || []).filter(o => !o.hide && o.key !== 'good').map(o => {
    const k = o.stat || o.key, pts = o.stat ? clamp((c.pts && c.pts[k]) || 0, 0, 10) * 10 : 0;
    const lim = o.stat && p.pot && (p.pot[k] ?? 99) - p[k] <= 0;
    return `<button type="button" class="trt${o.key === 'rest' ? ' rest' : ''}" data-sk="opt" data-n="${o.n}">${trainIco(TRAIN_IDX[k] ?? 9)}<b>${esc(o.t)}</b>${o.stat ? `<span class="tv">${esc(ABIL_NAME[k])} <em>${p[k]}</em>${lim ? ' <i class="cs-l">MAX</i>' : ''}</span><span class="tp"><i style="width:${pts}%"></i></span>` : `<span class="tv">${o.key === 'rest' ? '피로 풀기' : o.key === 'ptc' ? '구종 다듬기 · 새 구종' : o.key === 'frm' ? '팔 각도 익히기' : ''}</span>`}</button>`;
  }).join('');
  // 가진 보약·에너지 음료: 훈련 칸에서 바로 먹기
  const goods = (S.opts || []).filter(o => !o.hide && o.key === 'good');
  const gs = goods.length ? `<div class="trgd">${goods.map(o => `<button type="button" class="trgd-b${o.on ? ' on' : ''}" data-sk="opt" data-n="${o.n}" aria-label="${esc(o.t)}. ${esc(o.s || '')}">${goodsIco(o.good)}<span><b>${esc(o.good === 'tonic' ? '보약' : '에너지 음료')}</b><small>${o.on ? (o.good === 'tonic' ? '먹음 · 다음 훈련 두 배' : '컨디션 최고') : `${o.have}개 · 눌러서 먹기`}</small></span>${o.on ? '<i class="trgd-ok" aria-hidden="true">✓</i>' : ''}</button>`).join('')}</div>` : '';
  const say = (S.say || []).length ? `<div class="crmsg">${S.say.map(l => `<p>${esc(l.s || l)}</p>`).join('')}</div>` : '';
  return `${crRes(L)}${say}${f > 70 ? '<div class="warn">많이 피곤합니다. 쉬지 않으면 효과가 크게 줄고 다치기 쉽습니다.</div>' : ''}${gs}<div class="trg">${tiles}</div><p class="crday">성장 점수(아래 막대)가 10이 되면 능력치가 1 오릅니다.</p>`;
}

/* ---------- 선수 카드 ---------- */
function crInfo(S){
  const L = crL(); if(!L || !L.career) return null;
  const c = L.career, p = myP(L), col = crColor(L), T = L.teams[L.my], pit = isPit(p);
  // 기록 상자: 이번 시즌(1군) · 통산(지난 시즌까지)
  const ss = p.ss || {}, cs = p.cs || {};
  const box = (lab, v, hi) => `<span class="sbx${hi ? ' hi' : ''}"><b>${esc(String(v))}</b><small>${esc(lab)}</small></span>`;
  const bat = x => [box('타율', x.ab ? avgOf(x).toFixed(3).replace(/^0/, '') : '-', avgOf(x) >= .3), box('안타', x.h || 0), box('홈런', x.hr || 0, (x.hr || 0) >= 20), box('타점', x.rbi || 0), box('도루', x.sb || 0)];
  const pitx = x => [box('평균자책', x.out ? eraOf(x).toFixed(2) : '-', x.out && eraOf(x) < 3), box('승', x.w || 0), box('패', x.l || 0), box('세이브', x.sv || 0), box('탈삼진', x.k || 0)];
  const row = (title, x) => `<div class="sbr"><span class="sbr-h">${esc(title)}</span><div class="sbx-g">${(pit ? pitx(x) : bat(x)).join('')}</div></div>`;
  const pitches = pit ? `<div class="pch">${(p.pitches || []).map(x => `<span><b>${esc(PITCH[x.t].name)}</b><i class="g-${String(x.g).toLowerCase()}">${esc(String(x.g))}</i></span>`).join('')}</div>` : '';
  const aw = (p.awards || []).slice(-8).reverse();
  const awards = `<div class="awb">${aw.length ? aw.map(a => `<span class="awc">${awardIco(Math.max(0, awardIdx(a)))}<b>${esc(a.replace(/^(\d+)시즌 /, '$1시즌\n'))}</b></span>`).join('') : '<span class="awn">아직 받은 상이 없습니다. 시즌이 끝나면 시상식이 열립니다.</span>'}</div>`;
  return `<div class="lock info" style="background-image:url(${skTint('bg-locker.jpg', crColor(L))})">
      <div class="pcard">${crFace(crFaceOf(L, c, p), col, 'big', L.my)}<div class="pc-num" style="--tc:${col}">${crNumOf(c, p)}</div>
        <div class="pc-nm"><b>${esc(p.name)}</b><small>${p.age}세 · ${esc(pit ? p.role || '투수' : POS[p.pos])}</small></div><div class="pc-tm">${emb(T, 'sm')}<span>${esc(teamInfo(L.my).short)}</span></div></div>
      <div class="pstats">${statKeys(p).map(k => crStat(p, c, k)).join('')}</div></div>
    ${pitches}${(() => { const ms = typeof mySeason === 'function' ? mySeason(L) : null; return ms && ms.lab !== '1군' ? row(`${L.season}시즌 ${ms.lab}`, ms.s) : row(`${L.season}시즌 1군`, ss); })()}${row('통산 (지난 시즌까지)', cs)}
    <div class="sbr"><span class="sbr-h">수상 ${aw.length ? `${(p.awards || []).length}개` : ''}</span>${awards}</div>
    ${hubBtns([[S.opts.find(o => o.n === 1), 'back', '돌아가기'], [S.opts.find(o => o.key === 'log'), 'list', '업적·경력'], [S.opts.find(o => o.key === 'face' && !o.hide), 'retired', '얼굴 꾸미기']].filter(x => x[0]), 3)}`;
}

/* ---------- 얼굴 고르기 ---------- */
function crFacePick(S){
  const L = crL(), col = L && L.career ? crColor(L) : '#2f7de0';
  return `<div class="faceg">${(S.opts || []).filter(o => !o.hide).map(o => `<button type="button" class="facec" data-sk="opt" data-n="${o.n}" aria-label="${esc(o.t)}">${crFace(o.face, col, 'mid')}</button>`).join('')}</div>`;
}

/* ---------- 대화 창 (이벤트·계약·FA·이야기) ----------
   게임 대화 장면처럼: 장면 배경 그림 위에 말하는 사람을 크게 세우고, 아래에 이름표가 달린 대화 상자와 선택지.
   배경(img/sc-*.jpg, cr-*.png)은 세로 그림이라 세로 화면은 거의 그대로, 가로 화면은 위쪽만 보임 */
// 말하는 사람: [그림, 칸 번호, 이름]. cr-people2·cr-people3은 4칸 × 2줄(자홍색은 팀 색), cr-heroes는 히로인 4명 × 표정 4칸
const WHO = { gm:['cr-people5', 0, '단장'], fan:['cr-people5', 1, '팬'], agent:['cr-people5', 2, '에이전트'], legend:['cr-people5', 3, '레전드 선수'], coach:['cr-people5', 4, '코치'],
  rival:['cr-people5', 5, '라이벌 신인'], mate:['cr-people5', 6, '동료 선수'], press:['cr-people5', 7, '기자'],
  mom:['cr-people3', 0, '어머니'], teacher:['cr-people3', 1, '고교 은사'], interp:['cr-people3', 2, '통역'], natc:['cr-people3', 3, '국가대표 감독'],
  doyun:['cr-people3', 4, '입단 동기'], senior:['cr-people3', 5, '선배'], junho:['cr-people3', 6, '어린이 팬'], rookie:['cr-people3', 7, '신인 후배'],
  dad:['cr-people4', 0, '아버지'], anchor:['cr-people4', 1, '방송 아나운서'], pd:['cr-people4', 2, '예능 PD'], mental:['cr-people4', 3, '심리 상담 코치'],
  hurtmate:['cr-people4', 4, '부상 동료'], rivalp:['cr-people4', 5, '라이벌 선수'], kid1:['cr-kids', 0, '우리 아이'], kid2:['cr-kids', 1, '우리 아이'],
  kidfan:['cr-people6', 0, '어린이 팬'],
  wash:['cr-people7', 0, '세탁실 여사님'], cook:['cr-people7', 1, '구내식당 이모님'], bus:['cr-people7', 2, '구단 버스 기사님'],   // 새 그림(cr-people7, 3칸 한 줄)이 오면 보임. 없으면 실루엣
  keeper:['cr-people6', 4, '구장 관리인'], snack:['cr-people6', 5, '분식집 사장님'], analyst:['cr-people6', 1, '데이터 분석원'], junior:['cr-people4', 7, '모교 후배'] };
const HERO_ROW = { sky:0, chae:1, jiyu:2, seo:3 };
const SHEET_AR = { 'cr-people5':'47 / 60', 'cr-people3':'156 / 240', 'cr-people4':'156 / 240', 'cr-kids':'60 / 76', 'cr-people6':'47 / 60', 'cr-heroes2':'188 / 240', 'cr-people7':'188 / 240' };
/* ---------- 은퇴: 선수 생활 카드 (career-end.js retireCard) ---------- */
function crEnd(S){
  const L = crL(); if(!L || !L.career || !S.end) return null;
  const c = L.career, p = myP(L) || c.p, col = crColor(L), T = L.teams[L.my], e = S.end, pit = isPit(p);
  const boxes = e.stats.map(([k, v]) => `<span class="sbx"><b>${esc(String(v))}</b><small>${esc(k)}</small></span>`).join('');
  const tiles = e.badges.map(([k, v]) => `<span class="endb"><small>${esc(k)}</small><b>${esc(String(v))}</b></span>`).join('');
  return `<div class="lock info end" style="background-image:url(${skTint('bg-locker.jpg', crColor(L))})">
      <div class="pcard">${crFace(crFaceOf(L, c, p), col, 'big', L.my)}<div class="pc-num" style="--tc:${col}">${crNumOf(c, p)}</div>
        <div class="pc-nm"><b>${esc(p.name)}</b><small>${esc(e.age)}세 · ${esc(pit ? p.role || '투수' : POS[p.pos])}</small></div><div class="pc-tm">${emb(T, 'sm')}<span>선수 생활 ${esc(e.seasons)}시즌</span></div></div>
      <div class="pstats">${statKeys(p).map(k => crStat(p, c, k)).join('')}</div></div>
    <div class="sbr"><span class="sbr-h">통산 기록</span><div class="sbx-g">${boxes}</div></div>
    <div class="endg">${tiles}</div>
    ${(e.extra || []).length ? `<p class="endx">${e.extra.map(esc).join(' · ')}</p>` : ''}
    ${sgBtns(S)}`;
}

const SHEET_GRID = { 'cr-kids':[2, 1], 'cr-people7':[3, 1] };   // 그 밖의 인물 시트는 4칸 × 2줄
// 히로인: 이름으로 찾음 (이야기 장면은 who:'h' + 이름). 표정 0 기본 · 1 웃음 · 2 부끄러움 · 3 걱정
const heroOf = S => S.heroine || (typeof HEROES === 'object' && S.who === 'h' ? Object.keys(HEROES).find(k => HEROES[k].n === S.whoName) : null);
function heroFace(S){
  if(S.face != null) return S.face;
  const t = `${S.title || ''} ${S.text || ''} ${[...(S.say || []), ...(S.vn || [])].map(l => l.s || l).join(' ')}`;
  return /고백|설레|연인|좋아해|마음/.test(t) ? 2 : /걱정|미안|아파|다쳤|괜찮아요\?|속상|힘들/.test(t) ? 3 : /축하|최고|웃|좋아요|고마/.test(t) ? 1 : 0;
}
// 장면 배경: 정해 준 것(S.bg) → 히로인·사람·제목에 맞춰 고름
const SC_BG = { cafe:'img/sc-cafe.jpg', park:'img/sc-park.jpg', wedding:'img/sc-wedding.jpg', nation:'img/sc-nation.jpg', abroad:'img/sc-abroad.jpg', airport:'img/sc-airport.jpg', press:'img/sc-press.jpg',
  locker:'img/sc-locker.jpg', office:'img/sc-office.jpg', camp:'img/sc-camp.jpg', stage:'img/sc-stage.jpg', beach:'img/sc-beach.jpg' };
// 새 그림(사용자가 곧 줌): img/index.json에 이름이 적히고 실제로 불러와질 때만 씀. 없으면 인물은 이름 첫 글자 동그라미, 배경은 비슷한 기존 배경, 가족 일러스트는 없이 대화만
const NEW_IMG = { 'cr-people4':'png', 'cr-people7':'png', 'sc-laundry':'jpg', 'sc-canteen':'jpg', 'sc-bus':'jpg', 'items2':'png', 'sc-party':'jpg', 'sc-school':'jpg', 'sc-zoo':'jpg', 'sc-campfire':'jpg', 'sc-themepark':'jpg', 'sc-forest':'jpg', 'sc-farm':'jpg', 'sc-onsen':'jpg', 'sc-campfire2':'jpg', 'sc-home':'jpg', 'sc-studio':'jpg', 'sc-hall':'jpg', 'sc-hometown':'jpg', 'sc-little':'jpg', 'sc-ward':'jpg', 'cg-sky-family':'jpg', 'cg-chae-family':'jpg', 'cg-jiyu-family':'jpg', 'cg-seo-family':'jpg', 'cg-sky-baby':'jpg', 'cg-chae-baby':'jpg', 'cg-jiyu-baby':'jpg', 'cg-seo-baby':'jpg', 'cg-sky-little':'jpg', 'cg-chae-little':'jpg', 'cg-jiyu-little':'jpg', 'cg-seo-little':'jpg' }, NEW_OK = {};
function newImgProbe(){
  if(typeof fetch !== 'function' || typeof Image !== 'function') return;
  fetch(new URL('img/index.json', document.baseURI).href).then(r => r.ok ? r.json() : []).catch(() => []).then(j => {
    const names = Array.isArray(j) ? j : Object.keys(j || {});
    Object.keys(NEW_IMG).filter(n => names.includes(n)).forEach(n => {
      const im = new Image();
      im.onload = () => { NEW_OK[n] = true; if(typeof UI !== 'undefined' && UI.S && /^(cr-talk|cr-shop|cr-shop2|cr-bag|cr-bag2|cr-train)$/.test(UI.S.kind || '') && typeof rerender === 'function') try{ rerender(); }catch(e){} };
      im.onerror = () => {};
      im.src = new URL(`img/${n}.${NEW_IMG[n]}`, document.baseURI).href;
    });
  }).catch(() => {});
}
newImgProbe();
const newOk = u => { const m = /(?:^|\/)([\w-]+)\.(?:png|jpg)$/.exec(u || ''); return !!(m && NEW_OK[m[1]]); };
const BG_NEW = { laundry:'img/sc-laundry.jpg', canteen:'img/sc-canteen.jpg', bus:'img/sc-bus.jpg', home:'img/sc-home.jpg', party:'img/sc-party.jpg', school:'img/sc-school.jpg', zoo:'img/sc-zoo.jpg', campfire:'img/sc-campfire.jpg', themepark:'img/sc-themepark.jpg', forest:'img/sc-forest.jpg', farm:'img/sc-farm.jpg', onsen:'img/sc-onsen.jpg', campfire2:'img/sc-campfire2.jpg', studio:'img/sc-studio.jpg', hall:'img/sc-hall.jpg', hometown:'img/sc-hometown.jpg', little:'img/sc-little.jpg', ward:'img/sc-ward.jpg' };
const BG_FALL = { laundry:'locker', canteen:'cafe', bus:'locker', home:'park', party:'home', school:'home', zoo:'park', campfire:'park', themepark:'park', forest:'park', farm:'park', onsen:'beach', campfire2:'campfire', studio:'press', hall:'stage', hometown:'park', little:'park', ward:'locker' };
const bgUrl = k => BG_NEW[k] ? (NEW_OK['sc-' + k] ? BG_NEW[k] : bgUrl(BG_FALL[k])) : SC_BG[k];   // 새 그림이 없으면 비슷한 그림으로(여러 번 거슬러 올라감)
const HERO_BG = { sky:'press', chae:'locker', jiyu:'cafe', seo:'nation' }, EV_LOVER = { dinner:1, secret:1, birthday:1 };
const EV_BG = { press:'press', fan:'nation', sponsor:'office', dinner:'cafe', secret:'cafe', birthday:'cafe', coach:'camp', senior:'locker', rival:'locker', cold:'locker', family:'park',
  fanmeet:'hall', charity:'hall', tvnews:'studio', variety:'studio', mentor:'locker', slumptalk:'locker', jinx:'locker', auction:'hall', hometown:'hometown', rainday:'camp', mateb:'locker', clubday:'hall', uniform:'hall', vol:'little', photo:'hall', letter:'locker', visit:'ward', sunrise:'park' };
if(typeof EV_BG_MORE === 'object') Object.assign(EV_BG, EV_BG_MORE);   // career-saga2.js의 새 그날의 일 배경
function talkBg(S, L){
  if(S.bg) return bgUrl(S.bg) || S.bg;
  const t = `${S.title || ''}`, h = heroOf(S), c = L.career;
  if(/결혼|청혼/.test(t) && !/기념일/.test(t)) return SC_BG.wedding;
  if(S.date) return SC_BG[S.heroine === 'jiyu' ? 'cafe' : 'park'];
  if(/고백|연인/.test(t) || (S.heroine && S.face === 2)) return SC_BG.park;
  if(h) return SC_BG[HERO_BG[h]];
  if(/국가대표|대표팀|아시안|프리미어|올림픽|클래식/.test(t) || S.who === 'natc') return SC_BG.nation;
  if(c.where === 'abroad' || /해외/.test(t)) return SC_BG.abroad;
  if(S.scene && S.scene.kind && EV_LOVER[S.scene.kind.replace(/^ev-/, '')]){ const sg = typeof SG === 'function' ? SG(L) : null, id = sg && (sg.married || sg.lover); return bgUrl(id && HERO_BG[id] ? HERO_BG[id] : 'home'); }   // 생일·저녁·비밀 이야기: 연인이 있으면 그 사람 배경, 없으면 집
  if(S.scene && S.scene.kind && EV_BG[S.scene.kind.replace(/^ev-/, '')]) return bgUrl(EV_BG[S.scene.kind.replace(/^ev-/, '')]);
  if(S.who === 'press' || /기자|인터뷰|회견/.test(t)) return SC_BG.press;
  if(['gm', 'agent'].includes(S.who) || /계약|결산|FA/.test(t)) return SC_BG.office;
  if(S.who === 'mom' || S.who === 'teacher') return SC_BG.park;
  if({ wash:1, cook:1, bus:1 }[S.who]) return bgUrl({ wash:'laundry', cook:'canteen', bus:'bus' }[S.who]);   // 세탁실·구내식당·구단 버스 (그림이 없으면 라커룸·카페)
  return SC_BG.locker;
}
// 서 있는 사람 그림 (없으면 첫 글자 동그라미, 나는 얼굴)
function talkChar(S, L, col){
  const h = heroOf(S), w = WHO[S.who];
  // 중요한 장면(첫 만남·설레는 사이·데이트·고백·결혼)은 전신 일러스트(img/hero-full.png, 4명 한 줄)
  if(h && HERO_ROW[h] != null && S.full) return `<i class="vn-ch full" style="--ar:296 / 720;background-image:url(img/hero-full.png);background-size:400% 100%;background-position:${HERO_ROW[h] * 100 / 3}% 0" aria-hidden="true"></i>`;
  if(h && HERO_ROW[h] != null) return `<i class="vn-ch" style="--ar:${SHEET_AR['cr-heroes2']};background-image:url(img/cr-heroes2.png);background-size:400% 400%;background-position:${heroFace(S) * 100 / 3}% ${HERO_ROW[h] * 100 / 3}%" aria-hidden="true"></i>`;
  const [gc, gr] = SHEET_GRID[w && w[0]] || [4, 2];
  if(w && (!NEW_IMG[w[0]] || NEW_OK[w[0]])) return `<i class="vn-ch" style="--ar:${SHEET_AR[w[0]]};background-image:url(${skTint(w[0], col)});background-size:${gc * 100}% ${gr * 100}%;background-position:${gc > 1 ? (w[1] % gc) * 100 / (gc - 1) : 0}% ${gr > 1 ? Math.floor(w[1] / gc) * 100 / (gr - 1) : 0}%" aria-hidden="true"></i>`;
  if(S.who === 'h' || S.ini) return `<span class="vn-ini bust" style="--ic:${S.iniCol || col}" aria-hidden="true"><svg viewBox="0 0 100 130"><path class="bd" d="M8 130 C8 92 26 76 50 76 C74 76 92 92 92 130 Z"/><circle class="hd" cx="50" cy="44" r="27"/><path class="cl" d="M38 78 L50 96 L62 78"/></svg><b>${esc(S.ini || '?')}</b></span>`;   // 그림이 아직 없는 사람: 그 사람 색 실루엣과 이름 첫 글자 배지
  return '';   // 말하는 상대가 없는 장면(내 혼잣말·해설)은 그림 없이 배경과 대화 상자만 (내 얼굴 동그라미는 보여 주지 않음)
}
// 결과 글을 주고받는 말로 나눔: "…" 따옴표는 상대가 한 말, 나머지는 해설, 호감도·인기·컨디션 같은 변화는 보상 배지
const VN_CHIP = /\([^()]*(?:[+-]\d|호감도)[^()]*\)|인기 \d+(?: (?:올랐|내렸)습니다)?\.|컨디션 [가-힣 ]+\.|능력 포인트 \d+ 얻음 \(지금 \d+\)\.?|상금 [\d,억만 ]+원\.?/g;
function vnBeats(S, L){
  const out = [], chips = [];
  const spk = (S.who && S.who !== 'me') || (S.ini && S.whoName) ? 'them' : 'n';   // 그림 없이 이름 첫 글자 동그라미로 나오는 사람도 말하는 사람
  const add = (raw) => {
    let t = String(raw.s || raw).trim(); if(!t) return;
    t = t.replace(VN_CHIP, m => { chips.push((m[0] === '(' ? m.slice(1, m.lastIndexOf(')')) : m.replace(/\.$/, '')).trim()); return ' '; }).replace(/\s+/g, ' ').trim();
    if(!t || /^[.,]$/.test(t)) return;
    const m = /^([가-힣 ]{2,12}): (".*")$/.exec(t); if(m){ out.push({ k: spk, t: m[2] }); return; }
    // 한 줄은 한 번에 보여 줌 (말과 해설을 조각내면 "다음"을 여러 번 눌러야 해서 말을 나눠 하는 것처럼 보임, 사용자 요청 12-22)
    out.push({ k: /^"[^"]+"[.!?]?$/.test(t) ? spk : 'n', t });
  };
  if(S.pick) out.push({ k:'me', t: /^["「]/.test(S.pick) ? S.pick : S.pick });
  const sy = (S.say || []).length ? S.say : (S.vn || []);   // vn: 화면 보며 하기에서만 차례로 보이는 줄(은퇴 엔딩·재단 장면). 소리와 글로 하기는 q 한 덩이로 읽음
  sy.forEach(add);
  if(!S.after){
    if(!sy.length) (S.more || []).forEach(l => out.push({ k:'n', t: l }));
    // 사람을 만나 무언가를 한 뒤에는 그날 첫인사를 다시 붙이지 않음 (같은 말을 되풀이하는 것처럼 보임)
    const mt = S.noMain || (S.heroine && S.pick && sy.length) ? '' : S.text || skClean(S.q);   // noMain: 고백·청혼 결과 문장이 마지막 줄로 크게 남게 평소 인사말은 빼 둠
    if(mt && /"[^"]+"/.test(mt) && !/^"/.test(mt)) add(mt); else if(mt) out.push({ k: spk === 'them' ? 'them' : 'n', t: mt, main:true });
  }
  // 짧은 해설이 이어지면 한 장면으로 합침 (말 칸은 그대로)
  const merged = [];
  out.forEach(b => { const prev = merged[merged.length - 1];
    if(prev && b.k === 'n' && prev.k === 'n' && !prev.main && !b.main && prev.t.length + b.t.length <= 110) prev.t = `${prev.t} ${b.t}`; else merged.push({ ...b }); });
  if(!merged.length) merged.push({ k:'n', t:'…' });
  return { beats: merged, chips: chips.filter(Boolean) };
}
// 사람 만나기: 히로인 카드 (일러스트 상반신 · 이름 · 사이 · 호감도 막대 · 도움)
function crPeople(S){
  const L = crL(); if(!L || !L.career || typeof HEROES !== 'object') return null;
  const s = SG(L), today = s.date === dayKey(L);
  const cards = Object.keys(HEROES).map(id => {
    const h = HEROES[id], o = (S.opts || []).find(x => !x.hide && x.hid === id), a = s.aff[id] || 0, t = heroTier(L, id);
    const face = `<i class="pp-face" style="background-position:${HERO_ROW[id] * 100 / 3}% 0" aria-hidden="true"></i>`;
    if(!o) return `<div class="pp-card off" style="--hc:${h.col}">${face}<span class="pp-tx"><b>???</b><small>아직 만나지 않은 사람</small></span></div>`;
    const perk = t ? HBUFF[id][t].split(/[,.]/)[0] : '친구가 되면 도움을 받아요';
    return `<button type="button" class="pp-card" style="--hc:${h.col}" data-sk="opt" data-n="${o.n}">${face}
      <span class="pp-tx"><span class="pp-rel">${esc(hWord(s, id))}</span><b>${esc(h.n)}</b><small>${esc(h.job)}</small>
      <span class="pp-aff" aria-label="호감도 ${a}">${lifeIco(LIFE_I.love, 'sm')}<span class="pp-bar"><i style="width:${clamp(a, 0, 100)}%"></i></span><em>${a}</em></span>
      <span class="pp-perk">${esc(perk)}</span></span></button>`;
  }).join('');
  const back = (S.opts || []).find(o => !o.hide && !o.hid);
  return `${crRes(L)}${(S.say || []).length ? `<div class="crmsg">${S.say.map(l => `<p>${esc(l.s || l)}</p>`).join('')}</div>` : ''}${today ? '<p class="pp-note">오늘은 이미 사람을 만났습니다.</p>' : ''}
    <div class="pp-grid">${cards}</div>${back ? `<button type="button" class="pp-back" data-sk="opt" data-n="${back.n}">${skIco('back')}<b>${esc(back.t)}</b></button>` : ''}`;
}
function crTalk(S){
  const L = crL(); if(!L || !L.career) return null;
  const c = L.career, p = myP(L), col = crColor(L), w = WHO[S.who], h = heroOf(S);
  const cg = S.cg && (!S.cgSoft || newOk(S.cg)) ? S.cg : null;   // 가족 일러스트는 파일이 있을 때만(없으면 대화만)
  const them = S.whoName || (h ? HEROES[h].n : w ? w[2] : S.who === 'h' ? '' : '');
  const themCol = h ? HEROES[h].col : S.iniCol || col;
  const { beats, chips } = vnBeats(S, L), last = beats.length - 1;
  if(S._vi == null) S._vi = navigator.webdriver && !window.__vnStep ? last : 0;   // 자동 시험은 바로 끝 줄부터
  const vi = clamp(S._vi, 0, last), b = beats[vi], end = vi >= last;
  const meName = p.name;
  const name = b.k === 'me' ? meName : b.k === 'them' ? them : '';
  const nameCol = b.k === 'me' ? col : themCol;
  const notes = end && !cg ? [...(S.after ? [] : S.more && (S.say || []).length ? S.more : []), ...(S.note || [])].filter(Boolean).map(l => `<p>${esc(l)}</p>`).join('') : '';
  const list = (S.opts || []).filter(o => !o.hide), teams = list.some(o => o.team);
  const opts = list.map(o => o.team
    ? `<button type="button" class="vn-o team" data-sk="opt" data-n="${o.n}">${emb(teamInfo(o.team), 'big')}<span class="tx"><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span></button>`
    : `<button type="button" class="vn-o${o.n === 9 ? ' back' : ''}" data-sk="opt" data-n="${o.n}">${vnOptIco(o.t)}<span class="tx"><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span><span class="chev">${skIco('next1')}</span></button>`).join('');
  // 사람 만나기처럼 할 일이 많은 화면은 세로 목록 대신 작은 그림 단추로 한두 줄 (그림이 가려지지 않게, 사용자 요청 12-22). 돌아가기는 위쪽 화살표
  const tiles = !teams && S.heroine && list.filter(o => !(o.n === 9 && S.back)).length >= 4;
  const tl = tiles ? list.filter(o => !(o.n === 9 && S.back)) : [];
  const tileHTML = tl.map(o => { const m = /^(.*?)\s*\(([^)]*)\)$/.exec(o.t), main = m ? m[1] : o.t, sub = m ? m[2] : '';
    return `<button type="button" class="vn-tile" data-sk="opt" data-n="${o.n}" aria-label="${esc(o.t)}${o.s ? `. ${esc(o.s)}` : ''}">${vnTileIco(o.t)}<b>${esc(main)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`; }).join('');
  const cols = teams ? ' teams' : list.length >= 5 && list.every(o => !o.s && o.t.length <= 14) ? ' two' : '';
  const chipIco = t => /호감도/.test(t) ? LIFE_I.love : /인기/.test(t) ? LIFE_I.fame : /컨디션/.test(t) ? (/나쁨|최악/.test(t) ? LIFE_I.bad : LIFE_I.good) : /능력 포인트/.test(t) ? LIFE_I.sp : /원/.test(t) ? LIFE_I.money : /피로/.test(t) ? LIFE_I.tired : -1;
  const chipHTML = end && chips.length ? `<div class="vn-chips">${chips.map(t => `<span class="${/[-]\d|내렸|나쁨|피곤/.test(t) ? 'dn' : ''}">${chipIco(t) >= 0 ? lifeIco(chipIco(t)) : ''}${esc(t)}</span>`).join('')}</div>` : '';
  // 같은 배경·같은 사람이면(대사만 넘김, 결과 화면) 등장 움직임을 다시 하지 않음: 그림이 다시 불러와지는 것처럼 깜빡이지 않게
  const bgRaw = talkBg(S, L), bgT = /^img\/(sc-locker|sc-stage)\.jpg$/.test(bgRaw || '') ? skTint(bgRaw.slice(4), col) : bgRaw;
  const sig = `${bgRaw}|${cg || talkChar(S, L, col)}`, still = crTalk.sig === sig; crTalk.sig = sig;
  return `<div class="vn spk-${b.k}${still ? ' still' : ''}" style="background-image:url(${bgT})">
    <div class="vn-top">${crRes(L)}</div>
    <div class="vn-stage${cg ? ' cg' : ''}"><span class="vn-them">${cg ? `<span class="vn-cg"><img src="${cg}" alt=""></span>` : talkChar(S, L, col)}</span></div>
    <button type="button" class="vn-box${b.k === 'n' ? ' narr' : ''}${b.k === 'me' ? ' me' : ''}" style="--tc:${col}" data-sk="vn" ${end ? 'tabindex="-1"' : ''} aria-label="${end ? '' : '다음 대사'}">${name ? `<b class="vn-name" style="--nc:${nameCol};--nf:${inkOn(nameCol)}">${esc(name)}</b>` : ''}
      <span class="vn-txt">${esc(b.t)}</span>${chipHTML}${notes ? `<span class="vn-note">${notes}</span>` : ''}
      ${end ? '' : `<span class="vn-more" aria-hidden="true">▼</span>`}</button>
    ${end ? (tiles ? `<div class="vn-tiles${tl.length > 4 ? ' many' : ''}">${tileHTML}</div>` : `<div class="vn-opts${cols}">${opts}</div>`) : `<div class="vn-opts wait"><button type="button" class="vn-o nx" data-sk="vn"><span class="tx"><b>다음</b><small>${vi + 1} / ${beats.length}</small></span><span class="chev">${skIco('next1')}</span></button><button type="button" class="vn-o skip" data-sk="vnall"><span class="tx"><b>건너뛰기</b></span></button></div>`}
  </div>`;
}
// 사람 만나기 선택지 아이콘
const vnTileIco = t => /^집 꾸미기/.test(t) ? sheetPic('icons-saga', 8, 'lico') : /^추억 앨범/.test(t) ? hubIco('feats') : /^둘만의/.test(t) ? lifeIco(LIFE_I.love) : /나들이/.test(t) ? lifeIco(LIFE_I.rest) : vnOptIco(t) || lifeIco(LIFE_I.msg);
const vnOptIco = t => { const i = /^이야기 나누기|영상 통화/.test(t) ? LIFE_I.msg : /^선물|선물하기$/.test(t) ? LIFE_I.gift : /^데이트/.test(t) ? LIFE_I.date : /고백|청혼/.test(t) ? LIFE_I.love : -1; return i >= 0 ? lifeIco(i) : ''; };

/* ---------- 오늘 경기 대진 카드 ---------- */
function crGame(S){
  const L = crL(); if(!L || !L.career) return null;
  const c = L.career, p = myP(L), col = crColor(L), g = !S.minor && typeof myGameToday === 'function' ? myGameToday(L) : null;
  const me = teamInfo(L.my), opp = g ? teamInfo(g.a === L.my ? g.h : g.a) : null, home = g ? g.h === L.my : true;
  const park = g ? parkInfo(g.h) : null, T = L.teams[L.my];
  const role = c.where === 'minor' ? '퓨처스리그(2군)' : isPit(p) ? `${p.role}` : `${T.bat.indexOf(p) + 1}번 타자`;
  const side = (t, lab) => t ? `<div class="vs-t">${emb(t, 'big')}<b>${esc(t.short)}</b><small>${lab}</small></div>` : `<div class="vs-t"><span class="vs-q">?</span><b>2군 상대</b><small>퓨처스리그</small></div>`;
  const ICON = [isPit(p) ? 'pitch' : 'mine', 'watch', 'skipday'];
  const opts = (S.opts || []).filter(o => !o.hide).map((o, i) => `<button type="button" class="gm-o${i === 0 ? ' pri' : ''}" data-sk="opt" data-n="${o.n}">${hubIco(ICON[i] || 'skipday')}<span class="tx"><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span></button>`).join('');
  return `${crRes(L)}<div class="vs">
      <div class="vs-h">${S.minor ? '퓨처스리그(2군)' : `${L.season}시즌 ${L.day + 1}일째`}${park ? ` · ${esc(park.name)}` : ''}</div>${S.rv ? `<div class="vs-rv">🔥 ${esc(S.rv)}</div>` : ''}${S.hh ? `<div class="vs-hh">${esc(S.hh)}</div>` : ''}
      <div class="vs-row">${side(me, home ? '홈' : '원정')}<span class="vs-x">VS</span>${side(opp, home ? '원정' : '홈')}</div>
      <div class="vs-me">${crFace(crFaceOf(L, c, p), col, 'sm', L.my)}<span><b>${esc(p.name)}</b> · ${esc(role)}${p.cond ? ` · 컨디션 ${esc(COND[p.cond])}` : ''}</span></div>
    </div><div class="gm-opts">${opts}</div>`;
}

/* ---------- 업적 연표 ---------- */
// 시상 아이콘(awards.png 4칸 × 2줄): 우승·MVP·신인왕·홈런왕 / 타격왕·골든글러브·명예의 전당·올스타
const awardIco = i => `<span class="aw" style="background-position:${(i % 4) * 100 / 3}% ${Math.floor(i / 4) * 100}%" aria-hidden="true"></span>`;
const awardIdx = t => /한국시리즈 우승|우승/.test(t) ? 0 : /MVP/.test(t) ? 1 : /신인왕/.test(t) ? 2 : /홈런/.test(t) ? 3 : /타율|타격왕/.test(t) ? 4 : /골든/.test(t) ? 5 : /명예의 전당/.test(t) ? 6 : /올스타/.test(t) ? 7 : -1;
function crLogSkin(S){
  const L = crL(); if(!L || !L.career) return null;
  const c = L.career, p = myP(L) || c.p || {}, by = {};
  (c.ach || []).forEach(a => { (by[a.season] ||= { ach:[], aw:[] }).ach.push(a); });
  (p.awards || []).forEach(a => { const m = /^(\d+)시즌 (.+)$/.exec(a); if(m) (by[m[1]] ||= { ach:[], aw:[] }).aw.push(m[2]); });
  const seasons = Object.keys(by).map(Number).sort((a, b) => b - a);
  const rows = [];
  seasons.forEach(sn => {
    const b = by[sn];
    rows.push(`<div class="pg-r tl-h"><b>${sn}시즌</b>${b.aw.map(a => `<span class="tl-aw">${awardIco(awardIdx(a) < 0 ? 1 : awardIdx(a))}${esc(a)}</span>`).join('')}</div>`);
    b.ach.slice().reverse().forEach(a => { const i = /명예의 전당/.test(a.text) ? 6 : /우승/.test(a.text) ? 0 : -1; rows.push(`<div class="pg-r tl-i">${i >= 0 ? awardIco(i) : '<span class="tl-dot"></span>'}<span><small>${a.day}일째</small>${esc(a.text)}</span></div>`); });
  });
  if(!rows.length) rows.push('<div class="pg-r tl-i"><span class="tl-dot"></span><span>아직 기록이 없습니다.</span></div>');
  return `<div class="pg panel tl">${rows.join('')}${pgNav()}</div>
    <div class="minors">${(S.opts || []).filter(o => !o.hide).map(o => `<button type="button" class="mn" data-sk="opt" data-n="${o.n}">${optIcon(o)}<span>${esc(o.t)}</span></button>`).join('')}</div>`;
}

/* ---------- 이야기 메뉴·특수 능력·도전 과제·지난 이야기·국가대표와 해외 (career-saga.js) ----------
   화면 정의는 소리와 글로 하기와 같이 쓰고(q·note·opts), 여기서는 정의에 붙은 sg·sk·cost·sgi 값으로 카드·표시 칸·연표·메달 카드를 그림 */
// 새 아이콘 묶음(img/index.json에 적혀 있고 실제로 불러와질 때만 씀. 없으면 선 아이콘으로 대신)
const SG_SHEETS = { 'icons-skill1':4, 'icons-skill2':4, 'icons-saga':3 }, SG_OK = {};
function sgSheetProbe(){
  if(typeof fetch !== 'function' || typeof Image !== 'function') return;
  fetch(new URL('img/index.json', document.baseURI).href).then(r => r.ok ? r.json() : []).catch(() => []).then(j => {
    const names = Array.isArray(j) ? j : Object.keys(j || {});
    Object.keys(SG_SHEETS).filter(n => names.includes(n)).forEach(n => {
      const im = new Image();
      im.onload = () => { SG_OK[n] = true; if(typeof UI !== 'undefined' && UI.S && /^sg-/.test(UI.S.kind || '') && typeof rerender === 'function') try{ rerender(); }catch(e){} };
      im.onerror = () => {};
      im.src = new URL(`img/${n}.png`, document.baseURI).href;
    });
  }).catch(() => {});
}
sgSheetProbe();
const sgSheetIco = (sheet, i, cls = '') => { if(!SG_OK[sheet] || i < 0) return ''; const n = SG_SHEETS[sheet], f = i % (n * n), d = (n - 1) || 1;
  return `<span class="sico ${cls}" style="background-image:url(img/${sheet}.png);background-size:${n * 100}% ${n * 100}%;background-position:${(f % n) * 100 / d}% ${Math.floor(f / n) * 100 / d}%" aria-hidden="true"></span>`; };
// 특수 능력 아이콘 순서(icons-skill1 16칸 → icons-skill2 16칸)
const SKILL_ICO = ['clutch', 'late', 'first', 'cut', 'power', 'eagle', 'lead', 'fastk', 'breakk', 't_quick', 't_arm', 't_range', 'steal', 'lefty', 'twoout', 'comeback',
  'ace', 'doctork', 'iron', 'pinpoint', 'strike1', 'closer', 'heavy', 'grounder', 'rubber', 'heart', 'cheer', 'nation', 'abroad', 'lock', 'sp', 'skill'];
const skillIco = (id, cls = '') => {
  const k = SKILL_ICO.indexOf(id), i = k < 0 ? 31 : k, sk = typeof skillOf === 'function' ? skillOf(id) : null;
  return sgSheetIco(i < 16 ? 'icons-skill1' : 'icons-skill2', i % 16, cls) || `<span class="sgi ${cls}">${skIco(id === 'lock' ? 'x' : sk && sk.for === 'pit' ? 'ball' : sk && sk.for === 'bat' ? 'swing' : 'star')}</span>`;
};
const SAGA_ICO = { skill:0, up:1, goal:2, chal:3, people:4, log:5, world:6, album:7, family:8 }, SAGA_FALL = { skill:'star', up:'plus', goal:'flag', chal:'check', people:'team', log:'list', world:'ball', album:'info', family:'home' };
const sagaIco = (k, cls = '') => sgSheetIco('icons-saga', SAGA_ICO[k], cls) || `<span class="sgi ${cls}">${skIco(SAGA_FALL[k] || 'star')}</span>`;
// 아래쪽 단추 줄 (다음 쪽·돌아가기)
const sgBtns = S => `<div class="minors">${(S.opts || []).filter(o => !o.hide && !o.sk).map(o => `<button type="button" class="mn" data-sk="opt" data-n="${o.n}">${optIcon(o)}<span>${esc(o.t)}</span></button>`).join('')}</div>`;
const sgSay = S => (S.say || []).length ? `<div class="crmsg">${S.say.map(l => `<p>${esc(l.s || l)}</p>`).join('')}</div>` : '';
const sgBar = (v, max, col) => `<span class="fb big"><i style="width:${clamp(max ? v * 100 / max : 0, 0, 100)}%;background:${col || '#2ec463'}"></i></span>`;

function sgMenu(S){
  const L = crL(); if(!L || !L.career) return null;
  const list = (S.opts || []).filter(o => !o.hide && o.sgi), back = (S.opts || []).find(o => !o.hide && !o.sgi);
  const order = ['skill', 'up', 'goal', 'chal', 'people', 'log', 'world', 'family'], items = order.map(k => list.find(o => o.sgi === k)).filter(Boolean);
  const nw = S.spNew || [], skip = nw.length ? nw.length - 1 : 0;
  // 새 능력 포인트를 받아 알림 점이 떴으면 맨 위에 까닭을 보여 줌 (사용자 요청 12-12). 그때는 상태 줄을 하나만
  const fresh = nw.length ? `<div class="sgm-new" role="status"><b><i class="rdot" aria-hidden="true"></i>${esc(nw[0].replace(/\s*\(.*$/, ''))}</b>${nw.slice(1, 3).map(l => `<small>${esc(l)}</small>`).join('')}<small class="hint">특수 능력 배우기나 능력치 올리기에 쓸 수 있습니다.</small></div>` : '';
  const st = (S.note || []).slice(skip).filter(l => !/^시즌 목표/.test(l)).slice(0, nw.length ? 1 : 3).map(l => `<p>${esc(l)}</p>`).join('');   // 시즌 목표 줄은 아래 카드에 이미 있어 빼서 길어도 넘치지 않게
  return `${sgSay(S)}${fresh}${st ? `<div class="sgm-st panel">${st}</div>` : ''}
    <div class="sgm-g${items.length >= 8 ? ' many' : ''}">${items.map((o, i) => `<button type="button" class="sgm-c${i === items.length - 1 && items.length % 2 ? ' wide' : ''}${o.hot ? ' hot' : ''}" data-sk="opt" data-n="${o.n}">${sagaIco(o.sgi)}<span class="tx"><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span>${o.hot ? '<em class="sgm-tag">새 포인트</em>' : ''}</button>`).join('')}</div>
    ${back ? `<button type="button" class="pp-back" data-sk="opt" data-n="${back.n}">${skIco('back')}<b>${esc(back.t)}</b></button>` : ''}`;
}
function sgSkill(S){
  const L = crL(); if(!L || !L.career || !S.sg) return null;
  const g = S.sg, full = g.learned >= g.max;
  const have = (g.have || []).map(id => { const k = skillOf(id); return k ? `<span class="sgk-h">${skillIco(id, 'sm')}${esc(k.n)}</span>` : ''; }).join('');
  const cards = (S.opts || []).filter(o => !o.hide && o.sk).map(o => {
    const k = skillOf(o.sk), lack = g.sp < o.cost, st = full ? 'full' : lack ? 'lack' : 'can';
    return `<button type="button" class="pg-r sgk-c ${st}" data-sk="opt" data-n="${o.n}">${skillIco(full ? 'lock' : o.sk)}<span class="tx"><b>${esc(k ? k.n : o.t)}</b><small>${esc(k ? k.d : o.s || '')}</small>
      <em>${st === 'full' ? '여섯 개를 다 배움' : st === 'lack' ? `포인트 부족 (${g.sp}/${o.cost})` : '배우기'}</em></span><i class="cost">${o.cost}<small>점</small></i></button>`;
  }).join('');
  const nav = (S.opts || []).find(o => !o.hide && o.n === 8), back = (S.opts || []).find(o => !o.hide && o.n === 9);
  return `<div class="sgk-top"><span class="sgk-sp">${sgSheetIco('icons-skill2', 14, 'sm') || lifeIco(LIFE_I.sp)}<small>능력 포인트</small><b>${g.sp}</b></span><span class="sgk-ct"><small>배운 능력</small><b>${g.learned}/${g.max}</b></span></div>
    <div class="sgk-have">${have || '<small>아직 배운 능력이 없습니다.</small>'}</div>${sgSay(S)}
    ${cards ? `<div class="pg sgk-pg"><div class="sgk-grid">${cards}</div>${pgNav()}</div>` : `<div class="panel sgk-none"><p>배울 수 있는 특수 능력을 모두 배웠습니다.</p></div>`}
    <div class="minors">${nav ? `<button type="button" class="mn" data-sk="opt" data-n="${nav.n}">${optIcon(nav)}<span>${esc(nav.t)} ${g.page}/${g.pages}</span></button>` : ''}${back ? `<button type="button" class="mn" data-sk="opt" data-n="${back.n}">${optIcon(back)}<span>${esc(back.t)}</span></button>` : ''}</div>`;
}
function sgChal(S){
  const L = crL(); if(!L || !L.career || !S.sg) return null;
  const g = S.sg;
  const rows = g.items.map(x => `<div class="pg-r sgc-r ${x.ok ? 'ok' : 'no'}"><span class="sgc-m" aria-hidden="true">${x.ok ? skIco('check') : ''}</span><b>${esc(x.n)}</b><em>${x.ok ? '달성' : `아직 · 포인트 ${x.sp}`}</em></div>`).join('');
  return `<div class="sgc-top"><b>${g.done}<small> / ${g.total} 달성</small></b>${sgBar(g.done, g.total)}</div>
    <div class="pg sgc-pg"><div class="sgc-list">${rows}</div>${pgNav()}</div>${sgBtns(S)}`;
}
const sgLogIco = t => /우승|금메달/.test(t) ? awardIco(0) : /연인|결혼|만났|청혼/.test(t) ? lifeIco(LIFE_I.love, 'sm') : '';
function sgLogView(S){
  const L = crL(); if(!L || !L.career || !S.sg) return null;
  const rows = []; let last = null;
  (S.sg.items || []).forEach(x => {
    if(x.season !== last){ last = x.season; rows.push(`<div class="pg-r tl-h"><b>${x.season}시즌</b></div>`); }
    const ic = sgLogIco(x.t);
    rows.push(`<div class="pg-r tl-i">${ic || '<span class="tl-dot"></span>'}<span><small>${x.day}일째</small>${esc(x.t)}</span></div>`);
  });
  if(!rows.length) rows.push('<div class="pg-r tl-i"><span class="tl-dot"></span><span>아직 지난 이야기가 없습니다.</span></div>');
  return `<div class="pg panel tl">${rows.join('')}${pgNav()}</div>${sgBtns(S)}`;
}
// 가족: 아내 카드 · 아이 · 앞으로의 소식 · 지난 가족 이야기
function sgFam(S){
  const L = crL(); if(!L || !L.career || !S.sg) return null;
  const g = S.sg, sp = g.spouse, h = HEROES[sp.id];
  const face = `<i class="pp-face" style="background-position:${HERO_ROW[sp.id] * 100 / 3}% 0" aria-hidden="true"></i>`;
  const kids = g.kids.length ? g.kids.map(k => `<span class="sgk-h">${lifeIco(LIFE_I.love, 'sm')}${esc(k.name)} ${k.age}살</span>`).join('') : '<small>아직 아이는 없습니다.</small>';
  const items = (g.items || []).slice(0, 6);
  const rows = items.length ? items.map(x => `<div class="pg-r tl-i"><span class="tl-dot"></span><span><small>${x.season}시즌</small>${esc(x.t)}</span></div>`).join('') : '<div class="pg-r tl-i"><span class="tl-dot"></span><span>아직 가족 이야기가 없습니다.</span></div>';
  return `${sgSay(S)}<div class="sgf"><div class="sgf-l"><div class="pp-card sgf-card" style="--hc:${h.col}">${face}<span class="pp-tx"><span class="pp-rel">결혼 ${sp.years}년째</span><b>${esc(h.n)}</b><small>${esc(h.job)}</small></span></div>
    <div class="sgk-have">${kids}</div><div class="panel sgk-none"><p>${esc(g.next)}</p></div></div>
    <div class="sgf-r"><div class="panel tl sgf-list"><div class="pg-r tl-h"><b>지난 가족 이야기</b></div>${rows}</div></div></div>${sgBtns(S)}`;
}
const SG_MEDAL = { gold:['금', '금메달'], silver:['은', '은메달'], semi:['4', '4강'], group:['조', '조별 리그'] };
function sgWorld(S){
  const L = crL(); if(!L || !L.career || !S.sg) return null;
  const g = S.sg, gold = g.medals.filter(m => m.m === 'gold').length, silver = g.medals.filter(m => m.m === 'silver').length;
  const sum = `<div class="sgw-sum"><span><small>국가대표</small><b>${g.medals.length}회</b></span><span class="gold"><small>금메달</small><b>${gold}</b></span><span class="silver"><small>은메달</small><b>${silver}</b></span><span><small>해외 시즌</small><b>${g.ab ? g.ab.seasons.length : 0}</b></span></div>`;
  const rows = [];
  rows.push('<div class="pg-r sgw-h">국가대표</div>');
  if(g.medals.length) g.medals.slice().reverse().forEach(m => { const t = SG_MEDAL[m.m] || ['?', '']; rows.push(`<div class="pg-r sgw-m ${m.m}"><i aria-hidden="true">${t[0]}</i><span><b>${esc(m.name)}</b><small>${m.season}시즌 · ${t[1]}</small></span></div>`); });
  else rows.push('<div class="pg-r sgw-e">아직 국가대표에 뽑힌 적이 없습니다. 리그에서 손꼽히는 선수가 되거나 인기 40을 넘으면 뽑힙니다.</div>');
  if(g.mil) rows.push('<div class="pg-r sgw-e ok">아시안게임 금메달로 병역 특례 혜택을 받았습니다.</div>');
  rows.push('<div class="pg-r sgw-h">해외 기록</div>');
  if(g.ab){
    g.ab.seasons.slice().reverse().forEach(h => rows.push(`<div class="pg-r sgw-o"><i aria-hidden="true">${h.n}년</i><span><b>${esc(h.lg)} ${esc(h.team)}</b><small>${esc(h.line)}</small></span></div>`));
    if(g.ab.tot) rows.push(`<div class="pg-r sgw-o tot"><i aria-hidden="true">통산</i><span><b>${esc(g.ab.lg)}</b><small>${esc(g.ab.tot)}</small></span></div>`);
    if(!g.ab.seasons.length && !g.ab.tot) rows.push('<div class="pg-r sgw-e">해외에 진출했습니다. 첫 시즌 기록이 쌓이면 여기에 나옵니다.</div>');
  } else rows.push('<div class="pg-r sgw-e">1군에서 세 시즌을 넘게 뛰고 리그 손꼽히는 선수가 되면 시즌 끝에 해외 진출 제안이 옵니다.</div>');
  return `${sum}<div class="pg panel sgw-pg">${rows.join('')}${pgNav()}</div>${sgBtns(S)}`;
}

/* ---------- 우리 센터 팀 만들기 (center.js) ---------- */
function ctHome(S){
  const c = CE.c; if(!c) return null;
  const T = { key:'center', short: c.short, color: c.color }, saved = CENTER;
  CENTER = { ...(CENTER || {}), emblem: c.emblem, embImg: c.embImg, short: c.short };   // 미리보기 엠블럼
  const e = emb(T, 'big'); CENTER = saved;
  return `<div class="ctp" style="--tc:${c.color}">${e}<div class="ctp-tx"><b>${esc(c.name)}</b><small>${esc(c.short)} · ${esc(STYLES[c.style].name)} · ${esc(parkInfo(c.park).name)}</small>
    <span class="ctp-pl">${c.bat.slice(0, 5).map(p => `<i>${esc(p.nick || p.name)}</i>`).join('')}…</span></div></div>` + menuOpts(S);
}
function ctNum(S){
  const pct = (S.val - S.lo) / (S.hi - S.lo) * 100, gr = grade(S.stat === 'vel' ? clamp((S.val - 120) * 2.5, 0, 100) : S.val);
  const b = n => (S.opts || []).find(o => o.n === n);
  const btn = (n, cls) => { const o = b(n); return o ? `<button type="button" class="ctn-b ${cls}" data-sk="opt" data-n="${o.n}">${esc(o.t.replace(' 올리기', '').replace(' 내리기', ''))}</button>` : ''; };
  return `<p class="msub">${esc(skClean(S.q).split('. ')[0])}</p>
    <div class="ctn panel"><b class="ctn-v">${S.val}<small>${S.stat === 'vel' ? 'km' : ''}</small></b><span class="g g-${gr}">${gr}</span>
      <span class="ctn-bar"><i style="width:${pct}%"></i></span><span class="ctn-r"><small>${S.lo}</small><small>${S.hi}</small></span></div>
    <div class="ctn-row"><span>내리기</span>${btn(6, 'dn')}${btn(5, 'dn')}${btn(4, 'dn')}</div>
    <div class="ctn-row"><span>올리기</span>${btn(3, 'up')}${btn(2, 'up')}${btn(1, 'up')}</div>
    <form id="skForm" class="sk-form" autocomplete="off"><input id="skIn" type="text" inputmode="numeric" maxlength="3" placeholder="숫자로 적기" enterkeyhint="done"><button type="submit" class="gb b">적용</button></form>
    ${(() => { const o = b(9); return o ? `<button type="button" class="crplay" data-sk="opt" data-n="${o.n}"><span class="pp">✓</span><span><b>${esc(o.t)}</b></span></button>` : ''; })()}`;
}

/* ---------- 구단 사무실 (리그 감독 모드, office-ui.js) ---------- */
function foHome(S){
  const L = typeof LG === 'function' ? LG() : null; if(!L) return null;
  const T = teamInfo(L.my), col = T.color, pct = clamp(S.pay / S.cap * 100, 0, 100);
  const o = officeFresh(L), off = offseason(L);
  const ICO = { roster:'list', trade:'swap', fa:'flag', draft:'check', moves:'next' };
  const opts = (S.opts || []).filter(x => !x.hide).map(x => `<button type="button" class="fo-b${x.key === 'trade' ? ' pri' : ''}" data-sk="opt" data-n="${x.n}">${skIco(ICO[x.key] || 'next')}<span class="tx"><b>${esc(x.t)}</b>${x.s ? `<small>${esc(x.s)}</small>` : ''}</span></button>`).join('');
  return `<div class="fo" style="background-image:url(img/bg-office.jpg)">
      <div class="fo-gm"><span class="tk-p" style="background-image:url(${skTint('cr-people5', col)});background-position:0 0" aria-hidden="true"></span><span class="tk-nm">단장</span></div>
      <div class="fo-card">${emb(T, 'big')}<b>${esc(T.name)}</b>
        <small>연봉 총액 <b>${eok(S.pay)}</b> / 상한 ${eok(S.cap)}</small><span class="fb big"><i style="width:${pct}%;background:${pct > 95 ? '#ff4d5e' : pct > 80 ? '#ffb800' : '#2ec463'}"></i></span>
        <small>트레이드 ${o.trades}/${TRADE_MAX}${off ? ` · FA ${o.fa}/${FA_MAX} · 드래프트 ${o.drafted ? '마침' : draftPick(L) + '순위'}` : ' · FA·드래프트는 시즌 뒤'}</small></div>
    </div><div class="fo-opts">${opts}</div>`;
}

/* ---------- 포스트시즌 대진표 (league-ui.js bracketScreen) ---------- */
function postBr(S){
  const L = typeof LG === 'function' ? LG() : null; if(!L || !S.B || !L.final) return null;
  const st = { done:'끝', now:'진행 중', wait:'' };
  const tm = (k, b, tbd) => k ? `<span class="pb-t${b.win === k ? ' win' : b.win ? ' out' : ''}${k === L.my ? ' me' : ''}">${emb(teamInfo(k), 'sm')}<b>${esc(teamInfo(k).short)}</b><small>${L.final.indexOf(k) + 1}위</small></span>`
    : `<span class="pb-t tbd"><i class="pb-q" aria-hidden="true">?</i><b>${esc(tbd)}</b></span>`;
  const sc = b => b.w && b.lo ? `<span class="pb-s">${b.w[b.hi] || 0}<i>:</i>${b.w[b.lo] || 0}</span>` : '<span class="pb-s pb-vs">VS</span>';
  const rows = S.B.slice().reverse().map(b => `<div class="pb-r ${b.state}${b.hi === L.my || b.lo === L.my ? ' mine' : ''}"><span class="pb-h"><b>${esc(b.name)}</b><small>${esc(st[b.state] || `먼저 ${b.need}승`)}</small></span>
    <span class="pb-m">${tm(b.hi, b)}${sc(b)}${tm(b.lo, b, b.tbd)}</span></div>`).join('');
  const champ = L.phase === 'done' && L.champ ? `<span class="pb-ch">${emb(teamInfo(L.champ), 'sm')}<b>${esc(teamInfo(L.champ).short)} 우승</b></span>` : '';
  const opts = (S.opts || []).filter(o => !o.hide).map(o => `<button type="button" class="fo-b${o.key === 'close' ? ' pri' : ''}" data-sk="opt" data-n="${o.n}">${skIco(o.key === 'close' ? 'check' : 'next')}<span class="tx"><b>${esc(o.t)}</b></span></button>`).join('');
  return `<div class="as pb-top" style="background-image:url(${skTint('bg-stage.jpg', teamInfo(L.my).color)})"><b class="as-ttl">${esc(S.start ? `${L.season}시즌 포스트시즌 개막` : `${L.season}시즌 포스트시즌`)}</b>${champ}</div>
    <div class="mnote">${(S.note || []).map(l => `<p>${esc(l)}</p>`).join('')}</div><div class="pbk">${rows}</div><div class="fo-opts">${opts}</div>`;
}

/* ---------- 올스타 휴식기 (allstar.js) ---------- */
function asHome(S){
  const L = typeof LG === 'function' ? LG() : null; if(!L) return null;
  const A = asState(L), R = allstarRosters(L), me = allstarMe(L);
  const side = k => `<div class="as-t" style="--tc:${teamInfo(k).color}"><span class="emb big" style="--tc:${teamInfo(k).color}">${k === 'dream' ? 'D' : 'N'}</span><b>${esc(teamInfo(k).name)}</b>
    <small>${R[k].bat.slice(0, 4).map(e => esc((asPlayer(L, e) || {}).name)).join(' · ')}</small>${me === k ? '<em class="stamp">내 선수 선정!</em>' : ''}</div>`;
  const res = [A.derby && A.derby.champ ? `<span>🏆 홈런 더비 <b>${esc(A.derby.champ.name)}</b></span>` : '', A.game ? `<span>⚾ 나눔 ${A.game.score[0]} : ${A.game.score[1]} 드림 · MVP <b>${esc(A.game.mvp)}</b></span>` : ''].filter(Boolean).join('');
  const ICO = { derby:'power', watch:'play', sim:'next', list:'list', close:'check' };
  const opts = (S.opts || []).filter(o => !o.hide).map(o => `<button type="button" class="fo-b${o.key === 'close' ? ' pri' : ''}" data-sk="opt" data-n="${o.n}">${skIco(ICO[o.key] || 'next')}<span class="tx"><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span></button>`).join('');
  return `<div class="as" style="background-image:url(${skTint('bg-stage.jpg', crColor(L))})"><span class="as-ban">${ban3('mvp').replace('MVP', '올스타')}</span><b class="as-ttl">${L.season}시즌 올스타 휴식기</b></div>
    <div class="as-vs">${side('dream')}<span class="vs-x">VS</span>${side('nanum')}</div>${res ? `<div class="as-res">${res}</div>` : ''}<div class="fo-opts">${opts}</div>`;
}
function asDerby(S){
  const L = typeof LG === 'function' ? LG() : null, D = S.D; if(!L || !D) return null;
  const list = D.round === 1 ? D.field : D.round === 2 ? D.final : D.final, cur = !D.champ && list[D.turn];
  const row = (e, sc) => `<div class="db-r${cur && e.id === cur.id ? ' now' : ''}${D.champ && D.champ.id === e.id ? ' win' : ''}">${emb(teamInfo(e.team), 'sm')}<b>${esc(e.name)}</b>${derbyMine(L, e) ? '<i>우리</i>' : ''}<em>${sc ?? '-'}</em></div>`;
  const rows = D.round === 1 ? D.field.map(e => row(e, D.score[e.id])) : D.final.map(e => row(e, D.score[e.id]));
  const lamps = Array.from({ length: AS_OUTS }, (_, i) => `<i class="${i < D.outs ? 'on' : ''}"></i>`).join('');
  const last = D.log[D.log.length - 1] || '홈런 더비 시작!';
  const hr = /홈런!/.test(last);
  const opts = (S.opts || []).filter(o => !o.hide).map((o, i) => `<button type="button" class="${S.mine && o.key !== 'auto' ? `bt bt-${o.key === 'big' ? 'power' : 'contact'}` : 'fo-b' + (i === 0 ? ' pri' : '')}" data-sk="opt" data-n="${o.n}">${skIco(o.key === 'big' ? 'power' : o.key === 'easy' ? 'contact' : 'next')}<b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</button>`).join('');
  return `<div class="db" style="background-image:url(img/bg-pitch-n.png)"><div class="db-h">${D.champ ? '🏆 우승 ' + esc(D.champ.name) : D.round === 1 ? '홈런 더비 예선' : '홈런 더비 결승'}</div>
      <div class="db-tb">${rows.join('')}</div>${cur ? `<div class="db-out">아웃 ${lamps}</div>` : ''}
      <div class="db-say${hr ? ' hr' : ''}">${esc(last)}</div></div>
    <div class="${S.mine ? 'bt-grid n2' : 'fo-opts'}">${opts}</div>`;
}

/* ---------- 한 화면 경기 설정 (app.js matchSetupScreen) ---------- */
function setupSkin(S){
  const A = teamInfo(NEW.a), B = teamInfo(NEW.b), k = NEW.kind, o = key => (S.opts || []).find(x => x.key === key && !x.hide);
  const who = k === '2p' ? ['첫째 사람', '둘째 사람'] : k === 'watch' ? ['원정', '홈'] : ['내 팀', '상대'];
  const tm = (T, key, lab) => `<button type="button" class="su-t" data-sk="opt" data-n="${o(key).n}" style="--tc:${T.color}">${emb(T, 'big')}<b>${esc(T.short)}</b><small>${esc(lab)} · 바꾸기</small></button>`;
  const seg = (label, key, list, cur) => `<div class="su-row"><span>${esc(label)}</span><div class="seg">${list.map(([v, t]) => `<button type="button" class="${v === cur ? 'on' : ''}" data-sk="set" data-k="${key}" data-v="${v}">${esc(t)}</button>`).join('')}</div></div>`;
  const mi = setupModeIdx(), park = parkInfo(k === 'watch' || NEW.first !== 2 ? NEW.b : NEW.a);
  const picks = o('picks'), start = o('start');
  return `<div class="su-l"><div class="su-vs">${tm(A, 'a', who[0])}<span class="vs-x">VS</span>${tm(B, 'b', who[1])}</div>
    <p class="su-park">경기장: ${esc(park.name)}</p>
    <button type="button" class="crplay su-go" data-sk="opt" data-n="${start.n}"><span class="pp">▶</span><span><b>${esc(start.t)}</b><small>${esc(SETUP_MODES[mi][2])} · ${NEW.innings}이닝</small></span></button></div>
    <div class="su-r"><div class="su panel">
      ${seg('경기 방식', 'mode', SETUP_MODES.map((m, i) => [i, m[2]]), mi)}
      ${k !== 'watch' ? seg('공격 순서', 'first', [[1, '먼저 (원정)'], [2, '나중 (홈)']], NEW.first === 2 ? 2 : 1) : ''}
      ${seg('이닝', 'inn', [1, 3, 5, 7, 9].map(n => [n, n + '회']), NEW.innings)}
      ${k === '1p' ? seg('컴퓨터 수준', 'diff', [[0, '쉬움'], [1, '보통'], [2, '어려움']], NEW.diff) : ''}
      ${picks ? `<button type="button" class="su-pk" data-sk="opt" data-n="${picks.n}"><span>직접 고를 것</span><b>${esc(pickName())}</b>${skIco('next1')}</button>` : ''}
    </div></div>`;
}
// 한 화면 경기 설정의 바로 고르는 단추
function setupSet(key, v){
  v = Number(v);
  if(key === 'mode'){ const m = SETUP_MODES[v]; NEW.mode = m[0]; if(m[1]) NEW.unit = m[1]; }
  else if(key === 'first') NEW.first = v;
  else if(key === 'inn') NEW.innings = v;
  else if(key === 'diff') NEW.diff = v;
  rerender();
}

const CAREER_SK = { 'post-br':postBr, 'setup':setupSkin, 'as-home':asHome, 'as-derby':asDerby, 'fo-home':foHome, 'cr-camp':crCamp, 'ct-home':ctHome, 'ct-num':ctNum, 'cr-talk':crTalk, 'cr-people':crPeople, 'sg-menu':sgMenu, 'sg-skill':sgSkill, 'sg-chal':sgChal, 'sg-log':sgLogView, 'sg-world':sgWorld, 'sg-fam':sgFam, 'cr-game':crGame, 'cr-log':crLogSkin, 'cr-home':crHome, 'cr-rival':crRival, 'cr-visit':crVisit, 'cr-shop':crShop, 'cr-bag':crBag, 'cr-train':crTrain, 'cr-info':crInfo, 'cr-face':crFacePick, 'cr-end':crEnd };
function careerSkin(S){
  const f = S && S.kind && CAREER_SK[S.kind];
  if(!f) return null;
  try{ return f(S); }catch(e){ console.warn('육성 화면 그리기 실패', e); if(/[?&]dbg=1/.test(location.search)) return `<pre style="white-space:pre-wrap;font-size:12px;background:#fff;color:#000">${esc(String(e && e.stack || e))}</pre>`; return null; }
}

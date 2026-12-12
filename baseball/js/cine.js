'use strict';
/* ===================== 큰 장면 짧은 영상 (화면 보며 하기) =====================
   우승 · 처음 1군 승격 · 끝내기 · 은퇴식 때 vid/<이름>.webm 또는 .mp4(3초, 소리 없음)를 화면 가득 한 번 보여 줌.
   - 소리와 글로 하기(화면 낭독기)에서는 띄우지 않음: 같은 내용을 글과 음성이 이미 알려 줌
   - 기기의 '동작 줄이기'가 켜져 있으면 영상 대신 멈춘 그림(vid/<이름>.jpg)만 잠깐 보여 줌
   - 영상은 미리 받지 않고 처음 볼 때 받음(sw.js는 vid/를 저장하지 않음). 못 받으면 멈춘 그림, 그것도 없으면 조용히 닫힘
   - 화면을 누르거나 '건너뛰기'·Esc로 바로 닫힘. 설정 > 화면 > 큰 장면 영상(기본 켬)
   - 자동 시험(Playwright)에서는 window.__cine를 켠 때만 띄움 (cutin.js의 __show와 같은 방식) */
const CINE = { win:'우승!', up:'1군 승격!', wo:'끝내기!', retire:'은퇴식' };
const CN = { el:null, done:null, t:0, back:null, key:null };
function cineOn(){ return typeof VIEW !== 'undefined' && VIEW.gfx && SET.cine !== false && !(navigator.webdriver && !window.__cine); }
// key: CINE의 이름, sub: 작은 글씨(누가·무엇), done: 닫힌 뒤 부를 함수. 띄웠으면 true
function cinePlay(key, sub, done){
  if(!CINE[key] || !cineOn()){ if(done) done(); return false; }
  cineClose(true);
  let still = false;
  try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e){}
  const el = document.createElement('div');
  el.className = 'cine';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', `${CINE[key]} ${sub || ''}`.trim());
  el.innerHTML = `<div class="cine-box">${still ? `<img class="cine-v" src="vid/${key}.jpg" alt="">`
      : `<video class="cine-v" poster="vid/${key}.jpg" muted playsinline autoplay preload="auto" aria-hidden="true"><source src="vid/${key}.webm" type="video/webm"><source src="vid/${key}.mp4" type="video/mp4"></video>`}
    <div class="cine-cap"><b>${esc(CINE[key])}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div></div>
    <button type="button" class="cine-skip">건너뛰기</button>`;
  CN.el = el; CN.done = done || null; CN.key = key; CN.back = document.activeElement;
  const btn = el.querySelector('.cine-skip'), v = el.querySelector('video'), img = el.querySelector('img');
  const end = ms => { el.classList.add('end'); btn.textContent = '계속'; clearTimeout(CN.t); if(!window.__cineHold) CN.t = setTimeout(() => cineClose(), ms); };   // __cineHold: 시험 주소(cine=)에서 끝난 화면을 남겨 둠
  // 누른 손가락이 아래 화면의 단추까지 누르지 않도록 click에서 닫고, 다른 입력은 여기서 멈춤
  ['pointerdown', 'pointerup', 'touchstart'].forEach(t => el.addEventListener(t, e => e.stopPropagation()));
  el.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); cineClose(); });
  el.addEventListener('keydown', e => { e.stopPropagation(); if(e.key === 'Escape'){ e.preventDefault(); cineClose(); } });
  if(v){
    v.addEventListener('ended', () => end(2200));
    const bad = () => { const i = new Image(); i.className = 'cine-v'; i.alt = ''; i.onerror = () => cineClose(); i.src = `vid/${key}.jpg`; v.replaceWith(i); end(2600); };
    v.addEventListener('error', bad); const ls = v.querySelectorAll('source'); if(ls.length) ls[ls.length - 1].addEventListener('error', bad);
    const p = v.play(); if(p && p.catch) p.catch(() => end(2600));   // 자동 재생을 막은 기기: 멈춘 그림과 글씨만
    CN.t = setTimeout(() => end(1500), 8000);   // 너무 오래 받거나 멈추면 그만 보여 줌
  } else {
    img.onerror = () => cineClose();
    end(2600);
  }
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  try { btn.focus({ preventScroll:true }); } catch(e){}
  return true;
}
function cineClose(quiet){
  clearTimeout(CN.t); CN.t = 0;
  const el = CN.el, done = CN.done, back = CN.back; CN.el = null; CN.done = null; CN.back = null; CN.key = null;
  if(!el) return;
  const v = el.querySelector('video'); if(v) try { v.pause(); v.querySelectorAll('source').forEach(x => x.remove()); v.load(); } catch(e){}
  if(el.parentNode) el.parentNode.removeChild(el);
  if(!quiet && back && back.isConnected) try { back.focus({ preventScroll:true }); } catch(e){}
  if(done) try { done(); } catch(e){}
}
// 화면을 그린 뒤 띄움(그리는 도중 화면이 바뀌어 초점이 튀지 않게)
function cineSoon(key, sub, done){ if(!cineOn()) return false; setTimeout(() => cinePlay(key, sub, done), 350); return true; }

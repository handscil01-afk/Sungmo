'use strict';
/* ===================== 화면 보며 하기 공통 연출 (화면낭독기로 쓰기에는 쓰지 않음) =====================
   - uiToast(글, 종류): 위쪽에 잠깐 뜨는 알림(보이기만 하고 aria-hidden: 읽어 주는 건 기존 안내가 맡음)
   - fxGain(종류, 숫자): 돈·인기·능력 포인트를 얻을 때 아이콘이 튀고 숫자가 올라감
   - fxCount(요소, 끝값): 숫자 올라가기
   - fxConfetti(): 가벼운 색종이(CSS)
   - fxCard({...}): 획득 창(능력치 오름·시즌 결산)
   - skFxWatch(): 육성 화면을 그릴 때마다 돈·인기·능력치·시즌 변화를 보고 위 연출을 띄움
   - skSlide(): 화면이 바뀔 때 미끄러져 들어오는 짧은 전환
   모두 prefers-reduced-motion이면 움직임 없이 바로 표시 */
const fxReduce = () => { try{ return matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.webdriver === true; }catch(e){ return false; } };   // 자동 시험 브라우저(webdriver)에서도 끔: 움직이는 중에 자리를 재면 틀리게 나옴
const fxOn = () => typeof VIEW !== 'undefined' && VIEW.gfx;
function fxLayer(){
  let el = document.getElementById('fxLayer');
  if(!el){ el = document.createElement('div'); el.id = 'fxLayer'; el.className = 'fx-layer'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  return el;
}
// 위쪽 알림. kind: '' | 'good' | 'warn'
function uiToast(msg, kind = '', ms = 2200){
  if(!fxOn() || !msg) return;
  const el = document.createElement('div'); el.className = 'fx-toast' + (kind ? ' ' + kind : ''); el.textContent = msg;
  const L = fxLayer(); L.querySelectorAll('.fx-toast').forEach((t, i, a) => { if(a.length >= 2) t.remove(); });
  L.appendChild(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), fxReduce() ? 0 : 260); }, ms);
}
function fxCount(el, to, from = 0, ms = 700, fmt = v => String(v)){
  if(!el) return;
  if(fxReduce() || from === to){ el.textContent = fmt(to); return; }
  const t0 = performance.now(); (function f(t){ const k = Math.min(1, (t - t0) / ms); el.textContent = fmt(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))); if(k < 1) requestAnimationFrame(f); })(t0);
}
const FX_ICON = { money:'money', fame:'fame', pts:'good', stat:'good' };
// 돈·인기·능력 포인트 등 얻는 값: 위쪽 상태 줄 가까이에서 아이콘이 튀고 숫자가 올라감
function fxGain(kind, amount, fmt){
  if(!fxOn() || !(amount > 0)) return;
  const f = fmt || (v => '+' + v), el = document.createElement('div'); el.className = 'fx-gain ' + kind;
  const ico = typeof lifeIco === 'function' && typeof LIFE_I === 'object' && LIFE_I[FX_ICON[kind]] != null ? lifeIco(LIFE_I[FX_ICON[kind]]) : '<i class="fx-star"></i>';
  el.innerHTML = `${ico}<b></b>`;
  const anchor = document.querySelector('#sk .crres .rs'), r = anchor ? anchor.getBoundingClientRect() : { left:innerWidth / 2 - 40, bottom:90 };
  const n = fxLayer().querySelectorAll('.fx-gain').length;
  el.style.left = Math.max(8, Math.min(innerWidth - 120, r.left)) + 'px'; el.style.top = (r.bottom + 6 + n * 30) + 'px';
  fxLayer().appendChild(el);
  fxCount(el.querySelector('b'), amount, 0, 600, f);
  setTimeout(() => el.remove(), fxReduce() ? 1800 : 1900);
}
function fxConfetti(n = 36){
  if(!fxOn() || fxReduce()) return;
  const L = fxLayer(), cols = ['#ffc21a', '#ff3d7f', '#3fa9ff', '#2ec463', '#fff', '#ff7a2f'], box = document.createElement('div'); box.className = 'fx-conf';
  for(let i = 0; i < n; i++){
    const p = document.createElement('i'), a = Math.random() * Math.PI - Math.PI / 2 - Math.PI / 2 * 0 , d = 90 + Math.random() * 220;
    p.style.cssText = `--x:${Math.round((Math.random() - .5) * 2 * 160)}px;--y:${Math.round(180 + Math.random() * 360)}px;--r:${Math.round(Math.random() * 720 - 360)}deg;--d:${(.9 + Math.random() * .9).toFixed(2)}s;--l:${Math.round(Math.random() * 100)}%;background:${cols[i % cols.length]};width:${5 + Math.random() * 6 | 0}px;height:${8 + Math.random() * 8 | 0}px;animation-delay:${(Math.random() * .25).toFixed(2)}s`;
    box.appendChild(p);
  }
  L.appendChild(box); setTimeout(() => box.remove(), 2400);
}
// 획득 창: { title, sub, rows:[[이름, 값]], tone:'gold'|'blue' } — 눌러 닫음(2.8초 뒤 자동으로 닫힘)
function fxCard(o){
  if(!fxOn()) return;
  const old = document.querySelector('.fx-card'); if(old) old.remove();
  const el = document.createElement('div'); el.className = 'fx-card ' + (o.tone || 'gold');
  el.innerHTML = `<div class="fc-in"><span class="fc-ray"></span><b class="fc-t">${esc(o.title)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}<div class="fc-r">${(o.rows || []).map(r => `<span><em>${esc(r[0])}</em><b>${esc(r[1])}</b></span>`).join('')}</div><i class="fc-x">눌러서 닫기</i></div>`;
  const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), fxReduce() ? 0 : 220); };
  el.addEventListener('click', kill); fxLayer().appendChild(el); fxConfetti(o.tone === 'blue' ? 18 : 40); setTimeout(kill, o.ms || 3200);
}
// 화면이 바뀔 때 미끄러져 들어오기
let skSlideKey = '';
function skSlide(key){
  if(!fxOn() || fxReduce() || key === skSlideKey) { skSlideKey = key; return; }
  skSlideKey = key; const b = document.getElementById('skBody'), t = document.getElementById('skTop'); if(!b) return;
  [b, t].forEach(e => { if(!e) return; e.classList.remove('fx-in'); void e.offsetWidth; e.classList.add('fx-in'); });
}
/* 육성 변화 보기 */
let fxSnap = null;
function skFxWatch(){
  let L = null; try{ L = typeof crL === 'function' ? crL() : null; }catch(e){}
  if(!L || !L.career || L.career.retired){ fxSnap = null; return; }
  const c = L.career, p = myP(L), id = c.id + '|' + (p && p.name);
  const T = L.teams[L.my], r = typeof myRank === 'function' ? myRank(L) : { rank:0 };
  const now = { id, season:L.season, money:c.money || 0, fame:c.fame || 0, pts:Object.values(c.pts || {}).reduce((a, b) => a + b, 0), stats:Object.fromEntries(statKeys(p).map(k => [k, p[k]])), w:T.w, l:T.l, rank:r.rank, phase:L.phase };
  const was = fxSnap; fxSnap = now;
  if(!was || was.id !== id) return;
  if(now.season > was.season){   // 시즌 결산
    fxCard({ title:`${was.season}시즌 결산`, sub:`${was.w}승 ${was.l}패, 팀 ${was.rank}위`, rows:[['인기', `${was.fame} → ${now.fame}`], ['가진 돈', crWon(now.money)], ...Object.keys(now.stats).filter(k => now.stats[k] !== (was.stats0 || was.stats)[k]).slice(0, 3).map(k => [ABIL_NAME[k], `${(was.stats0 || was.stats)[k]} → ${now.stats[k]}`])], tone:'gold', ms:4200 });
    return;
  }
  const ups = Object.keys(now.stats).filter(k => was.stats[k] != null && now.stats[k] > was.stats[k]);
  if(ups.length){ fxCard({ title:'능력치 상승!', sub: ups.map(k => ABIL_NAME[k]).join(', '), rows: ups.map(k => [ABIL_NAME[k], `${was.stats[k]} → ${now.stats[k]}`]), tone:'blue' }); }
  if(now.money > was.money) fxGain('money', now.money - was.money, v => '+' + crWon(v));
  if(now.fame > was.fame) fxGain('fame', now.fame - was.fame);
  if(now.pts > was.pts && !ups.length) fxGain('pts', now.pts - was.pts, v => `성장 +${v}`);
}
/* 빨간 점: 새 이야기·할 일이 있는 메뉴 */
const fxDot = on => on ? '<i class="rdot" aria-hidden="true"></i>' : '';
// 재단 · 아이와 보내기 화면 위쪽 그림 띠 (다른 육성 화면과 같은 카드 꾸밈)
function fxBanner(S){
  let L = null; try{ L = crL(); }catch(e){} if(!L || !L.career) return '';
  const c = L.career, img = S.kind === 'sg-found' ? 'bld-office' : 'bld-house', fd = (SG(L).fd || {}), tier = fd.tier || 0;
  const chip = S.kind === 'sg-found' ? `<span class="fb-s">재단 ${tier}/3 단계</span>` : '';
  return `<div class="fx-ban" style="background-image:url(img/${img}.jpg)" aria-hidden="true"><b>${S.kind === 'sg-found' ? '야구 재단' : '아이와 보내기'}</b>${chip}<span class="fb-m">${typeof lifeIco === 'function' ? lifeIco(LIFE_I.money) : ''}<em>${esc(crWon(c.money || 0))}</em></span></div>`;
}
try{ if(fxReduce()) document.documentElement.dataset.still = '1'; }catch(e){}   // 움직임 끔(자동 시험 브라우저 포함): 계속 도는 반짝임이 없어져야 단추가 가만히 있음

'use strict';
/* ===================== 지도 · 거리 =====================
   data/dongjak-geo.json: 공공데이터 X·Y좌표(UTM-K, EPSG:5179)를 위경도로 바꾼 작은 파일.
   등록번호로 부동산에 좌표를 붙임(서버 자료는 바꾸지 않음). 센터는 상도로 93(바로 옆 상도로 95의 좌표 사용). */
const CENTER_NAME = '손잡다센터';
const CENTER_ADDR = '서울특별시 동작구 상도로 93';
const APPNAME = 'handscil01-afk.github.io';
const GEO = { center:{ lat:37.500168, lng:126.931043, x:949709.716652, y:1944696.970183 }, by:{}, ok:false };
GEO.p = (async () => {
  try{
    const r = await fetch('data/dongjak-geo.json'); if(!r.ok) throw 0;
    const j = await r.json();
    if(j && j.center) Object.assign(GEO.center, j.center);
    GEO.by = (j && j.byRegno) || {}; GEO.ok = true;
  }catch(e){}
})();

const regKey = a => String((a && a.regno) || '').replace(/\s/g, '');
/* [위도, 경도, x, y] 또는 null */
function geoOf(a){ const g = GEO.by[regKey(a)]; return g && g.length >= 4 ? g : null; }
function distOf(a){
  const g = geoOf(a); if(!g) return null;
  return Math.round(Math.hypot(g[2] - GEO.center.x, g[3] - GEO.center.y));
}
function fmtDist(m){ return m < 1000 ? m + 'm' : (Math.round(m / 100) / 10) + 'km'; }
function distText(a){ const d = distOf(a); return d == null ? '' : '센터에서 ' + fmtDist(d); }

/* 주소에서 괄호·층·호수를 떼어 낸 도로명 주소 (예: "서울특별시 동작구 상도로 26 1층,101호(대방동)" → "서울특별시 동작구 상도로 26") */
function roadAddr(s){
  s = String(s || '').replace(/\([^)]*\)?/g, ' ').replace(/\s+/g, ' ').trim();
  const t = s.split(' ');
  for(let i = 0; i < t.length - 1; i++){
    if(/[로길]$/.test(t[i]) && /^\d+(-\d+)?,?$/.test(t[i + 1])) return t.slice(0, i + 2).join(' ').replace(/,$/, '');
  }
  const m = /^(.*?[동가리]\s*\d+(?:-\d+)?)(?=[\s,]|$)/.exec(s);        // 지번 주소
  if(m) return m[1];
  return s.replace(/[, ]*(지하|지)?\d*층.*$/, '').trim();
}

/* 웹 메르카토르(EPSG:3857) 미터 좌표: 네이버 지도 웹의 길찾기 주소가 이 좌표를 씀 */
function toWebMerc(lat, lng){
  const R = 6378137, x = R * lng * Math.PI / 180, y = R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
  return [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
}
const encN = s => encodeURIComponent(String(s || '').replace(/[,\/]/g, ' ').trim());

/* 지도 링크 만들기. t = { name, addr, geo:[lat,lng,..]|null }
   각 항목: { web, app } (app 은 휴대폰에서 지도 앱을 바로 여는 주소, 없으면 null) 또는 null */
function mapLinks(t){
  const road = roadAddr(t.addr), g = t.geo, c = GEO.center, nm = t.name || road || '목적지';
  const out = { naverView:null, kakaoView:null, naverRoute:null, kakaoRoute:null };
  if(g){
    out.naverView = { web:'https://map.naver.com/p/search/' + encodeURIComponent(road || nm),
      app:'nmap://place?lat=' + g[0] + '&lng=' + g[1] + '&name=' + encodeURIComponent(nm) + '&appname=' + APPNAME };
    out.kakaoView = { web:'https://map.kakao.com/link/map/' + encN(nm) + ',' + g[0] + ',' + g[1], app:null };
    const a = toWebMerc(c.lat, c.lng), b = toWebMerc(g[0], g[1]);
    out.naverRoute = { web:'https://map.naver.com/p/directions/' + a[0] + ',' + a[1] + ',' + encN(CENTER_NAME) + '/' + b[0] + ',' + b[1] + ',' + encN(nm) + '/-/walk',
      app:'nmap://route/walk?slat=' + c.lat + '&slng=' + c.lng + '&sname=' + encodeURIComponent(CENTER_NAME) + '&dlat=' + g[0] + '&dlng=' + g[1] + '&dname=' + encodeURIComponent(nm) + '&appname=' + APPNAME };
    out.kakaoRoute = { web:'https://map.kakao.com/link/from/' + encN(CENTER_NAME) + ',' + c.lat + ',' + c.lng + '/to/' + encN(nm) + ',' + g[0] + ',' + g[1], app:null };
  } else if(road){
    out.naverView = { web:'https://map.naver.com/p/search/' + encodeURIComponent(road), app:'nmap://search?query=' + encodeURIComponent(road) + '&appname=' + APPNAME };
    out.kakaoView = { web:'https://map.kakao.com/link/search/' + encodeURIComponent(road), app:null };
    out.kakaoRoute = { web:'https://map.kakao.com/?sName=' + encodeURIComponent(CENTER_ADDR) + '&eName=' + encodeURIComponent(road), app:null };
  }
  return out;
}
/* 지도 단추(링크). 휴대폰에서는 data-app 이 있으면 지도 앱을 먼저 시도 (app.js 의 클릭 처리) */
function mapAnchor(link, label, cls, aria){
  if(!link) return '';
  return `<a class="${cls || 'btn'}" href="${esc(link.web)}" target="_blank" rel="noopener"${link.app ? ` data-app="${esc(link.app)}"` : ''}${aria ? ` aria-label="${esc(aria)}"` : ''}>${label}${aria ? '' : '<span class="sr"> (새 창)</span>'}</a>`;
}
const isMobileUA = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
/* 지도 앱 열기: 1.5초 안에 화면이 숨겨지지 않으면(앱이 없으면) 웹 주소로 */
function openMapApp(a){
  const app = a.dataset.app, web = a.href; let hid = document.hidden;
  const onVis = () => { if(document.hidden) hid = true; };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', onVis);
  try{ location.href = app; }catch(e){}
  setTimeout(() => {
    document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', onVis);
    if(hid || document.hidden) return;
    let w = null; try{ w = window.open(web, '_blank', 'noopener'); }catch(e){}
    if(!w) openModal(`<h2>웹 지도로 열기</h2><div class="mbody"><p>지도 앱이 열리지 않았어요. 웹 지도로 여시겠어요?</p></div><div class="row end"><button class="btn" data-close>닫기</button><a class="btn primary" href="${esc(web)}" target="_blank" rel="noopener" data-close>웹 지도 열기<span class="sr"> (새 창)</span></a></div>`);
  }, 1500);
}

'use strict';
/* ===================== 작은 도구 ===================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
// 이 기기에 저장 (모든 읽기·쓰기를 try/catch로)
const ls = {
  get(k, d){ try{ const v = localStorage.getItem('off1_' + k); return v == null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem('off1_' + k, JSON.stringify(v)); }catch(e){} },
  del(k){ try{ localStorage.removeItem('off1_' + k); }catch(e){} },
};
const ss = {
  get(k){ try{ return sessionStorage.getItem('off1_' + k); }catch(e){ return null; } },
  set(k, v){ try{ sessionStorage.setItem('off1_' + k, v); }catch(e){} },
};
/* 짧은 알림 (화면 아래에 보이고, 화면낭독기에는 차분하게 한 번 읽힘) */
function toast(msg){
  const box = $('#toast'); if(!box) return;
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  box.appendChild(t);
  while(box.children.length > 1) box.firstChild.remove();
  setTimeout(() => t.remove(), 4200);
}
/* 화면에는 안 보이고 화면낭독기에만 읽히는 알림 */
function announce(msg){
  const box = $('#live'); if(!box) return;
  box.textContent = '';
  setTimeout(() => { box.textContent = msg; }, 60);
}
const sr = s => `<span class="sr">${esc(s)}</span>`;

/* ===================== 페이지 안의 창 (alert/confirm/prompt 대신) =====================
   role=dialog, aria-modal, 초점 가두기, Esc·닫기 후 열기 전 자리로 초점 복귀 */
let modalReturn = null, modalOnClose = null, modalFallback = '';
function openModal(html, opt = {}){
  const root = $('#modalRoot');
  if(root.hidden) modalReturn = document.activeElement;
  else if(modalOnClose){ const f = modalOnClose; modalOnClose = null; try{ f(); }catch(e){} }
  root.hidden = false;
  root.innerHTML = `<div class="modal-back" data-modal-back></div><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mTitle" id="modalBox"></div>`;
  const box = $('#modalBox'); box.innerHTML = html;
  const h = box.querySelector('h2'); if(h){ h.id = 'mTitle'; h.tabIndex = -1; }
  modalOnClose = opt.onClose || null; if(!root.dataset.isopen || opt.fallback) modalFallback = opt.fallback || '';
  root.dataset.isopen = '1';
  ['#app', '#gate'].forEach(s => { const e = $(s); if(e){ e.inert = true; e.setAttribute('aria-hidden', 'true'); } });
  box.onclick = e => {
    if(e.target.closest('[data-close]')){ closeModal(); return; }
    if(opt.onClick) opt.onClick(e, box);
  };
  if(opt.onSubmit) box.onsubmit = e => { e.preventDefault(); opt.onSubmit(e, box); };
  const doFocus = () => { const f = box.querySelector(opt.focus || '[autofocus]') || h || box.querySelector('button'); if(f) f.focus(); };
  doFocus();
  setTimeout(() => { if(!box.contains(document.activeElement)) doFocus(); }, 80);   // 초점이 창 밖에 남았을 때만 다시
  return box;
}
function closeModal(){
  const root = $('#modalRoot'); if(root.hidden) return;
  const cb = modalOnClose; modalOnClose = null;
  root.hidden = true; root.innerHTML = ''; delete root.dataset.isopen;
  ['#app', '#gate'].forEach(s => { const e = $(s); if(e){ e.inert = false; e.removeAttribute('aria-hidden'); } });
  const r = modalReturn; modalReturn = null;
  if(cb){ try{ cb(); }catch(e){} }
  const fb = modalFallback; modalFallback = '';
  if(r && document.contains(r) && r.focus) setTimeout(() => r.focus(), 0);
  else if(fb){ const t = $(fb); if(t) setTimeout(() => t.focus(), 0); }
}
document.addEventListener('keydown', e => {
  const root = $('#modalRoot'); if(!root || root.hidden) return;
  if(e.key === 'Escape'){ e.preventDefault(); closeModal(); return; }
  if(e.key === 'Tab'){
    const box = $('#modalBox'); if(!box) return;
    const f = $$('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])', box).filter(x => x.offsetParent !== null);
    if(!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if(!box.contains(document.activeElement)){ e.preventDefault(); first.focus(); }
    else if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  }
});
/* "예/아니오" 묻는 창. 결과는 콜백으로 */
function confirmModal(title, body, okText, onOk, opt = {}){
  openModal(`<h2>${esc(title)}</h2><div class="mbody">${body}</div><div class="row end"><button class="btn" data-close>${esc(opt.cancel || '취소')}</button><button class="btn ${opt.danger ? 'danger' : 'primary'}" data-ok>${esc(okText)}</button></div>`,
    { fallback:opt.fallback, onClick(e){ if(e.target.closest('[data-ok]')){ closeModal(); setTimeout(onOk, 0); } } });
}

/* ===================== 날짜·시간 ===================== */
const pad2 = n => String(n).padStart(2, '0');
const ymd = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
function relTime(at, now){
  if(!at) return '';
  const s = Math.max(0, ((now || Date.now()) - at) / 1000);
  if(s < 60) return '방금';
  if(s < 3600) return Math.floor(s / 60) + '분 전';
  if(s < 86400) return Math.floor(s / 3600) + '시간 전';
  if(s < 86400 * 7) return Math.floor(s / 86400) + '일 전';
  const d = new Date(at); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
}
function fullTime(at){
  if(!at) return '';
  const d = new Date(at); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function dateKo(s){ const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? (+m[2]) + '월 ' + (+m[3]) + '일' : ''; }
const won = n => (n == null || n === '' || isNaN(n)) ? '' : Number(n).toLocaleString('ko-KR') + '만 원';
const PYEONG = 3.3058;
const toM2 = p => Math.round(p * PYEONG * 10) / 10;
const toPy = m => Math.round(m / PYEONG * 10) / 10;
function hash36(s){ let a = 5381, b = 52711; for(let i = 0; i < s.length; i++){ const c = s.charCodeAt(i); a = ((a * 33) ^ c) >>> 0; b = ((b * 31) + c) >>> 0; } return a.toString(36) + b.toString(36); }
function randKey(n, alpha){
  const A = alpha || 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const a = new Uint32Array(n); (crypto || window.msCrypto).getRandomValues(a);
  let s = ''; for(let i = 0; i < n; i++) s += A[a[i] % A.length]; return s;
}
/* 기기 정보 (이름 옆에 자동으로 함께 기록) */
function deviceInfo(){
  const u = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const os = ios ? (/iPad/.test(u) || (navigator.platform === 'MacIntel') ? '아이패드' : '아이폰') : /Android/.test(u) ? '안드로이드' : /Windows/.test(u) ? 'PC' : /Macintosh/.test(u) ? '맥' : /Linux/.test(u) ? '리눅스' : '기기';
  const br = /KAKAOTALK/i.test(u) ? '카카오톡 안' : /SamsungBrowser/.test(u) ? '삼성 인터넷' : /Edg\//.test(u) ? '엣지' : /Whale/.test(u) ? '웨일' : /Firefox|FxiOS/.test(u) ? '파이어폭스' : /CriOS|Chrome\//.test(u) ? '크롬' : /Safari/.test(u) ? 'Safari' : '브라우저';
  if(os === 'PC' && br === '삼성 인터넷') return 'PC 브라우저';
  return os + ' ' + br;
}
function download(name, text, type = 'text/csv;charset=utf-8'){
  const blob = new Blob(['﻿' + text], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function copyText(t){
  return (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).catch(() => new Promise((res, rej) => {
    const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length);
    let ok = false; try{ ok = document.execCommand('copy'); }catch(e){}
    ta.remove(); ok ? res() : rej();
  }));
}

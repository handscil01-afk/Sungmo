'use strict';
/* ===================== 내 구단: 카드 도감과 묶음 효과 =====================
   저장: CLUB.dex = { seen:{ 카드번호:1 }, got:{ 보상키:1 } }  (한 번이라도 가진 카드 · 이미 받은 보상). CLUB.packq = { one:n, ten:n } 받아 둔 카드팩
   - 카드는 clubGive를 지날 때마다 도감에 적힘(팔거나 떠나도 남음). 옛 저장은 지금 가진 카드로 채움
   - 묶음 효과: 명단(타자 9명 + 투수)에 함께 있으면 능력치가 조금 오름. CLUB_HOOK.boost로 넣어서 혼자 하는 내 구단 경기에만 적용됨(온라인·리그 명단에는 안 넣음)
   - 화면: dexScreen(구단·포지션·등급별 카드 / 묶음 효과 / 보상), 화면 보며 하기 그림은 이 파일 맨 아래에서 CAREER_SK에 등록(kind 'dx-…') */

/* ---------- 도감 저장 ---------- */
function dxEnsure(){
  if(typeof dxRegister === 'function') dxRegister();
  if(!CLUB) return null;
  if(!CLUB.dex || typeof CLUB.dex !== 'object'){ CLUB.dex = { seen:{}, got:{} }; }
  const D = CLUB.dex;
  if(!D.seen || typeof D.seen !== 'object') D.seen = {};
  if(!D.got || typeof D.got !== 'object') D.got = {};
  if(!D.fill){ D.fill = 1; Object.keys(CLUB.cards || {}).forEach(id => { if(CARD[id]) D.seen[id] = 1; }); }   // 옛 저장: 지금 가진 카드로 채움 (한 번만)
  if(!CLUB.packq || typeof CLUB.packq !== 'object') CLUB.packq = { one:0, ten:0 };
  return D;
}
const dxSeen = id => { const D = dxEnsure(); return !!(D && D.seen[id]); };
// clubGive를 지나는 모든 길(뽑기·이적시장·트레이드·빈자리 채우기·보상)에서 도감에 적음
(function(){
  if(typeof clubGive !== 'function' || clubGive.dx) return;
  const give0 = clubGive;
  clubGive = function(id){ give0(id); try{ if(CLUB && CARD[id]){ dxEnsure(); CLUB.dex.seen[id] = 1; } }catch(e){} };
  clubGive.dx = 1;
})();
function packQAdd(kind, n = 1){ dxEnsure(); CLUB.packq[kind] = (CLUB.packq[kind] || 0) + n; clubSave(); }
const packQN = () => { dxEnsure(); return (CLUB.packq.one || 0) + (CLUB.packq.ten || 0); };

/* ---------- 묶어 보기: 구단 · 포지션 · 등급 ---------- */
const DX_POS = [['C', '포수'], ['1B', '1루수'], ['2B', '2루수'], ['3B', '3루수'], ['SS', '유격수'], ['OF', '외야수'], ['DH', '지명타자'], ['SP', '선발 투수'], ['RP', '불펜 투수']];
const DX_LET = ['SS', 'S', 'A', 'B', 'C', 'D'];
const DX_BY = [['team', '구단'], ['pos', '포지션'], ['grade', '등급']];
// 시즌별·레전드 카드 묶음: 288장 도감과 보상은 그대로 두고 따로 봄 (자료가 있을 때만). 보상 없음
if(CARD_SEASON.length) DX_BY.push(['season', '시즌']);
if(CARD_LEG.length) DX_BY.push(['leg', '레전드']);
const dxPosKey = c => ['LF', 'CF', 'RF'].includes(c.pos) ? 'OF' : c.pos;
let DX_G = null;
function dxGroups(by){
  if(!DX_G){
    const srt = ids => ids.sort((a, b) => DX_LET.indexOf(CARD[a].letter) - DX_LET.indexOf(CARD[b].letter) || cardOvr(CARD[b]) - cardOvr(CARD[a]) || (a < b ? -1 : 1));
    const mk = (by, key, name, f) => ({ by, key, name, ids: srt((by === 'season' ? CARD_SEASON : by === 'leg' ? CARD_LEG : CARD_IDS).filter(id => f(CARD[id]))) });
    DX_G = {
      team: [...KBO.teams.map(t => mk('team', t, t, c => !c.fic && c.team === t)), mk('team', 'fic', '가상 유망주', c => !!c.fic)],
      pos: DX_POS.map(([k, n]) => mk('pos', k, n, c => dxPosKey(c) === k)),
      grade: DX_LET.map(l => mk('grade', l, `${l}등급`, c => c.letter === l)),
      // 시즌: 연도마다 (최근 연도부터). 레전드: 구단 이름마다 (지금 10구단에 없는 옛 이름도 그대로, 이름 없으면 '기타')
      season: SEASON_YEARS.map(y => mk('season', String(y), `${y}년`, c => c.year === y && !c.leg && !c.fic && CARD_SEASON.includes(c.id))),
      leg: [...new Set(CARD_LEG.map(id => CARD[id].team || '기타'))].map(t => mk('leg', t, t, c => !!c.leg && (c.team || '기타') === t)),
    };
    Object.values(DX_G).forEach(l => l.forEach(g => { g.id = g.by + ':' + g.key; }));
  }
  return DX_G[by] || [];
}
const dxGroupOf = gid => { const i = String(gid).indexOf(':'), by = String(gid).slice(0, i), key = String(gid).slice(i + 1); return dxGroups(by).find(g => g.key === key) || null; };
const dxHave = g => g.ids.filter(id => dxSeen(id)).length;
const dxOwn = g => g.ids.filter(id => CLUB && CLUB.cards[id]).length;
const dxTotal = () => dxEnsure() ? CARD_IDS.filter(id => CLUB.dex.seen[id]).length : 0;

/* ---------- 모으기 보상 (보상마다 한 번만) ---------- */
// 구단: 5장·10장·전부 / 포지션·등급: 절반·전부 / 전체: 30·60·100·150·200·288
const DX_TEAM_R = [[5, 100, 0], [10, 250, 0], [0, 700, 'one']];   // [장수(0이면 전부), 코인, 카드팩]
const DX_GRADE_ALL = { SS:[1500, 'ten'], S:[900, 'ten'], A:[800, 'one'], B:[500, 'one'], C:[400, 0], D:[300, 0] };
const DX_ALL_R = [[30, 150, 0], [60, 300, 0], [100, 500, 0], [150, 800, 'ten'], [200, 1200, 'ten'], [CARD_IDS.length, 3000, 'ten']];
let DX_R = null;
function dxRewards(){
  if(DX_R) return DX_R;
  const L = [];
  dxGroups('team').forEach(g => DX_TEAM_R.forEach(([n, coin, pack]) => { const need = n || g.ids.length; if(need <= g.ids.length) L.push({ k:`${g.id}:${need}`, gid:g.id, need, coin, pack, t:`${g.name} ${n ? need + '장' : '전부 ' + need + '장'} 모으기` }); }));
  dxGroups('pos').forEach(g => { const half = Math.ceil(g.ids.length / 2), all = g.ids.length, r = x => Math.round(x / 10) * 10;
    L.push({ k:`${g.id}:${half}`, gid:g.id, need:half, coin: r(100 + 4 * all), pack:0, t:`${g.name} 절반 ${half}장 모으기` });
    L.push({ k:`${g.id}:${all}`, gid:g.id, need:all, coin: r(300 + 8 * all), pack: all >= 40 ? 'one' : 0, t:`${g.name} 전부 ${all}장 모으기` }); });
  dxGroups('grade').forEach(g => { const half = Math.ceil(g.ids.length / 2), all = g.ids.length, [coin, pack] = DX_GRADE_ALL[g.key];
    L.push({ k:`${g.id}:${half}`, gid:g.id, need:half, coin: Math.round(coin * 0.35 / 10) * 10, pack:0, t:`${g.name} 절반 ${half}장 모으기` });
    L.push({ k:`${g.id}:${all}`, gid:g.id, need:all, coin, pack, t:`${g.name} 전부 ${all}장 모으기` }); });
  DX_ALL_R.forEach(([n, coin, pack]) => L.push({ k:`all:${n}`, gid:'all', need:n, coin, pack, t:`도감 ${n}장 채우기` }));
  return (DX_R = L);
}
const dxProg = r => r.gid === 'all' ? dxTotal() : dxHave(dxGroupOf(r.gid));
const dxState = r => dxEnsure().got[r.k] ? 'got' : dxProg(r) >= r.need ? 'can' : 'wait';
const PACK_KO = { one:'기본 팩', ten:'묶음 팩' };
const dxRewText = r => `${r.coin}코인${r.pack ? `과 ${PACK_KO[r.pack]} 1개` : ''}`;
function dxClaim(k){
  const r = dxRewards().find(x => x.k === k); dxEnsure();
  if(!r) return { ok:false, text:'그런 보상이 없습니다.' };
  if(CLUB.dex.got[k]) return { ok:false, text:'이미 받은 보상입니다.' };
  if(dxProg(r) < r.need) return { ok:false, text:`아직 모자랍니다. ${dxProg(r)}/${r.need}장.` };
  CLUB.dex.got[k] = 1; coinAdd(r.coin, `도감 보상 ${r.t}`);
  if(r.pack) packQAdd(r.pack, 1);
  CLUB.log.unshift(`도감 보상: ${r.t}. ${dxRewText(r)}을 받았습니다.`); CLUB.log = CLUB.log.slice(0, 60);
  clubSave();
  return { ok:true, text:`${r.t}: ${dxRewText(r)}을 받았습니다.`, pack: r.pack };
}
const dxClaimable = () => dxRewards().filter(r => dxState(r) === 'can');
function dxClaimAll(){ const l = dxClaimable(); l.forEach(r => dxClaim(r.k)); return l; }

/* ---------- 묶음 효과 (명단에 함께 있을 때) ---------- */
// 능력치마다 +4까지, 한 선수 합계 +8까지
const DX_CAP = 4, DX_SUM = 8;
const DX_TH = { spd:62, pow:65, eye:58, def:60, vel:148 };
function dxCtx(){
  const C = CLUB, bats = C.bat.map((b, i) => ({ id:b.id, c:CARD[b.id], pos:b.pos, i })).filter(x => x.c), pits = C.pit.map((id, i) => ({ id, c:CARD[id], i })).filter(x => x.c);
  const all = [...bats, ...pits], team = {};
  all.forEach(x => { if(!x.c.fic) team[x.c.team] = (team[x.c.team] || 0) + 1; });
  return { bats, pits, all, team, maxTeam: Math.max(0, ...Object.values(team)), nTeams: Object.keys(team).length };
}
// 걸림 · 아깝게 모자람(near 문장)
const dxN = (have, need, what) => ({ on: have >= need, near: have === need - 1 ? `${what} 1명만 더 있으면 걸립니다.` : '', have, need });
const DX_FX = [
  { k:'team4', name:'한 지붕 네 식구', d:'같은 구단 선수 4명 이상', fx:'타자 컨택 +1, 투수 제구 +1', t: X => dxN(X.maxTeam, 4, '같은 구단 선수'), a:(p, c) => c.kind === 'b' ? { con:1 } : { ctl:1 } },
  { k:'team7', name:'한 지붕 일곱 식구', d:'같은 구단 선수 7명 이상', fx:'타자 파워 +1, 투수 구위 +1 (네 식구와 함께 걸림)', t: X => dxN(X.maxTeam, 7, '같은 구단 선수'), a:(p, c) => c.kind === 'b' ? { pow:1 } : { stf:1 } },
  { k:'left4', name:'왼손 타선', d:'왼손 타자 4명 이상', fx:'왼손 타자 컨택 +2', t: X => dxN(X.bats.filter(x => x.c.hand === 'L').length, 4, '왼손 타자'), a:(p, c) => c.kind === 'b' && c.hand === 'L' ? { con:2 } : null },
  { k:'speed3', name:'발 빠른 타선', d:`스피드 ${DX_TH.spd} 이상 타자 3명 이상`, fx:'타자 스피드 +2', t: X => dxN(X.bats.filter(x => x.c.spd >= DX_TH.spd).length, 3, '발 빠른 타자'), a:(p, c) => c.kind === 'b' ? { spd:2 } : null },
  { k:'slug3', name:'거포 군단', d:`파워 ${DX_TH.pow} 이상 타자 3명 이상`, fx:'그 거포들 파워 +2', t: X => dxN(X.bats.filter(x => x.c.pow >= DX_TH.pow).length, 3, '거포'), a:(p, c) => c.kind === 'b' && c.pow >= DX_TH.pow ? { pow:2 } : null },
  { k:'clean', name:'클린업 트리오', d:`3·4·5번 타자가 모두 파워 ${DX_TH.pow - 5} 이상`, fx:'3·4·5번 타자 컨택 +2', t: X => { const m = X.bats.filter(x => x.i >= 2 && x.i <= 4 && x.c.pow >= DX_TH.pow - 5).length; return { on: m >= 3, near: m === 2 ? `3·4·5번에 파워 ${DX_TH.pow - 5} 이상 타자 1명만 더 세우면 걸립니다.` : '' }; }, a:(p, c, X) => { const x = X.bats.find(y => y.id === p.id); return x && x.i >= 2 && x.i <= 4 ? { con:2 } : null; } },
  { k:'eye3', name:'눈 좋은 타선', d:`선구안 ${DX_TH.eye} 이상 타자 3명 이상`, fx:'타자 선구안 +2', t: X => dxN(X.bats.filter(x => x.c.eye >= DX_TH.eye).length, 3, '선구안 좋은 타자'), a:(p, c) => c.kind === 'b' ? { eye:2 } : null },
  { k:'def5', name:'철벽 수비', d:`수비 ${DX_TH.def} 이상 타자 5명 이상`, fx:'타자 수비 +2', t: X => dxN(X.bats.filter(x => x.c.def >= DX_TH.def).length, 5, '수비 좋은 타자'), a:(p, c) => c.kind === 'b' ? { def:2 } : null },
  { k:'home8', name:'제 자리 수비', d:'지명타자를 뺀 여덟 자리에 모두 그 자리를 보는 선수', fx:'타자 수비 +1', t: X => dxN(X.bats.filter(x => x.pos !== 'DH' && canPlay(x.c, x.pos)).length, 8, '제 자리 선수'), a:(p, c) => c.kind === 'b' ? { def:1 } : null },
  { k:'rot', name:'선발과 불펜의 짜임새', d:'선발형 투수가 선발 자리에, 불펜형 투수가 4명', fx:'투수 제구 +1, 구위 +1', t: X => { const s = X.pits[0] && X.pits[0].c.starter ? 1 : 0, r = X.pits.filter(x => x.i > 0 && !x.c.starter).length; return { on: s && r >= 4, near: s && r === 3 ? '불펜형 투수 1명만 더 있으면 걸립니다.' : !s && r >= 4 ? '선발 자리에 선발형 투수를 세우면 걸립니다.' : '' }; }, a:(p, c) => c.kind === 'p' ? { ctl:1, stf:1 } : null },
  { k:'lefty2', name:'왼손 투수진', d:'왼손 투수 2명 이상', fx:'왼손 투수 구위 +2', t: X => dxN(X.pits.filter(x => x.c.hand === 'L').length, 2, '왼손 투수'), a:(p, c) => c.kind === 'p' && c.hand === 'L' ? { stf:2 } : null },
  { k:'fast2', name:'강속구 군단', d:`구속 ${DX_TH.vel}킬로미터 이상 투수 2명 이상`, fx:'그 투수들 구위 +2', t: X => dxN(X.pits.filter(x => x.c.vel >= DX_TH.vel).length, 2, '강속구 투수'), a:(p, c) => c.kind === 'p' && c.vel >= DX_TH.vel ? { stf:2 } : null },
  { k:'rookie3', name:'유망주 바람', d:'가상 유망주 3명 이상', fx:'타자 컨택 +1, 선구안 +1, 투수 제구 +1', t: X => dxN(X.all.filter(x => x.c.fic).length, 3, '가상 유망주'), a:(p, c) => c.kind === 'b' ? { con:1, eye:1 } : { ctl:1 } },
  { k:'under', name:'언더독', d:'명단 타자와 투수가 모두 B·C·D등급', fx:'타자 컨택·파워·선구안 +2, 투수 제구·구위 +2', t: X => { const bad = X.all.filter(x => x.c.gr !== 'N').length; return { on: bad === 0 && X.all.length > 0, near: bad === 1 ? 'A등급 이상 선수 1명만 바꾸면 걸립니다.' : '', have: X.all.length - bad, need: X.all.length }; }, a:(p, c) => c.kind === 'b' ? { con:2, pow:2, eye:2 } : { ctl:2, stf:2 } },
  { k:'battery', name:'한 팀 배터리', d:'포수와 선발 투수가 같은 구단', fx:'그 포수 수비 +2, 그 선발 제구 +2', t: X => { const cs = X.bats.find(x => x.pos === 'C'), sp = X.pits[0]; const same = !!(cs && sp && !cs.c.fic && cs.c.team === sp.c.team); return { on: same, near: cs && sp && !same ? '포수와 선발 투수를 같은 구단으로 맞추면 걸립니다.' : '' }; }, a:(p, c, X) => { const cs = X.bats.find(x => x.pos === 'C'), sp = X.pits[0]; return p.id === (cs && cs.id) ? { def:2 } : p.id === (sp && sp.id) ? { ctl:2 } : null; } },
  { k:'key', name:'한 팀 키스톤', d:'유격수와 2루수가 같은 구단', fx:'그 두 선수 수비 +2, 컨택 +1', t: X => { const ss = X.bats.find(x => x.pos === 'SS'), b2 = X.bats.find(x => x.pos === '2B'); const same = !!(ss && b2 && !ss.c.fic && ss.c.team === b2.c.team); return { on: same, near: ss && b2 && !same ? '유격수와 2루수를 같은 구단으로 맞추면 걸립니다.' : '' }; }, a:(p, c, X) => { const ss = X.bats.find(x => x.pos === 'SS'), b2 = X.bats.find(x => x.pos === '2B'); return p.id === (ss && ss.id) || p.id === (b2 && b2.id) ? { def:2, con:1 } : null; } },
  { k:'stars3', name:'스타 군단', d:'S등급 이상 선수 3명 이상', fx:'타자 컨택 +1, 파워 +1, 투수 구위 +1', t: X => dxN(X.all.filter(x => ['E', 'L'].includes(x.c.gr)).length, 3, 'S등급 이상 선수'), a:(p, c) => c.kind === 'b' ? { con:1, pow:1 } : { stf:1 } },
  { k:'union7', name:'연합군', d:'서로 다른 구단 선수가 7개 구단 이상', fx:'타자 스피드 +1, 수비 +1', t: X => dxN(X.nTeams, 7, '다른 구단 선수'), a:(p, c) => c.kind === 'b' ? { spd:1, def:1 } : null },
];
const dxFxState = () => { if(!CLUB) return []; const X = dxCtx(); return DX_FX.map(e => { let r = { on:false, near:'' }; try{ r = e.t(X); }catch(err){} return { e, on: !!r.on, near: r.on ? '' : r.near || '', have: r.have, need: r.need }; }); };
const dxFxOn = () => dxFxState().filter(x => x.on);
// 한 선수에게 걸리는 오름폭 (능력치마다 +4, 합계 +8)
function dxDelta(p, c, X){
  const sum = {};
  X = X || dxCtx();
  dxFxState().forEach(s => { if(!s.on) return; const d = s.e.a(p, c, X); if(d) Object.keys(d).forEach(k => { sum[k] = (sum[k] || 0) + d[k]; }); });
  let left = DX_SUM; const out = {};
  Object.keys(sum).forEach(k => { const v = Math.min(DX_CAP, sum[k], left); if(v > 0){ out[k] = v; left -= v; } });
  return out;
}
CLUB_HOOK.boost.push((p, c) => {
  if(!CLUB || !c || !p) return;
  const d = dxDelta(p, c);
  Object.keys(d).forEach(k => { if(typeof p[k] === 'number') p[k] = Math.min(99, p[k] + d[k]); });
});
const dxLineNote = () => { if(!CLUB) return ''; const n = dxFxOn().length; return `묶음 효과 ${n}개가 걸려 있습니다 (카드 도감에서 자세히 봅니다).`; };

/* ---------- 화면 ---------- */
const DX = { tab:'cards', by:'team', gid:null, page:0, flt:'all', fx:'now', fpage:0, rflt:'can', rpage:0 };
const DX_GPER = 9, DX_FPER = 6, DX_RPER = 5;
// 카드 목록은 가장 큰 글씨(그림 화면)에서 한 쪽에 6장(2줄)으로: 카드가 너무 작아 글자가 잘리지 않게
const dxPer = () => { const d = typeof document !== 'undefined' && document.documentElement; return d && d.dataset && d.dataset.fs === '3' && d.classList && d.classList.contains('skin') ? 6 : 9; };
const dxTabs = [['cards', '모은 카드'], ['fx', '묶음 효과'], ['rew', '보상']];
const dxTabOpts = (cur, key) => dxTabs.map(([k, t], i) => ({ n: i + 1, key:'tab-' + k, t: k === cur ? `${t} (지금 보는 화면)` : t, act: v => { DX.tab = k; DX.page = DX.fpage = DX.rpage = 0; go(k === 'cards' ? dexScreen : k === 'fx' ? dexFxScreen : dexRewScreen, v); } }));
const dxBack = { n:9, key:'back', t:'구단 첫 화면으로', act: v => go(clubHomeScreen, v) };
const dxPageOpts = (pg, pages, redo) => [
  { n:7, key:'prev', t:'앞 쪽', hide: pg <= 0, act: v => redo(pg - 1, v) }, { n:8, key:'next', t:'다음 쪽', hide: pg >= pages - 1, act: v => redo(pg + 1, v) }];
function dexSub(){
  if(!CLUB) return '';
  const can = dxClaimable().length, pk = packQN();
  return `${dxTotal()}/${CARD_IDS.length}장 · 효과 ${dxFxOn().length}개${can ? ` · 보상 ${can}개` : pk ? ` · 카드팩 ${pk}` : ''}`;
}
const dexDot = () => !!CLUB && (dxClaimable().length > 0 || packQN() > 0);
// 첫 화면: 구단 · 포지션 · 등급 별로 모은 수
function dexScreen(){
  dxEnsure(); DX.tab = 'cards';
  if(!DX_BY.some(x => x[0] === DX.by)) DX.by = 'team';
  const all = dxGroups(DX.by), by = DX_BY.find(x => x[0] === DX.by), gpages = Math.max(1, Math.ceil(all.length / DX_GPER)), gpg = Math.min(DX.gpage || 0, gpages - 1), gs = all.slice(gpg * DX_GPER, gpg * DX_GPER + DX_GPER);
  const tot = dxTotal();
  return { kind:'dx-home', skTitle:'카드 도감', tab:'cards', tabs:dxTabs, by:DX.by, byList:DX_BY, pg:gpg, pages:gpages, groups: gs.map(g => ({ id:g.id, name:g.name, have:dxHave(g), own:dxOwn(g), total:g.ids.length, rep: g.ids.filter(id => CLUB.cards[id]).sort((a, b) => cardOvr(CARD[b], CLUB.cards[b].lv) - cardOvr(CARD[a], CLUB.cards[a].lv))[0] || null })),
    set: (k, v) => { if(k === 'by' && DX_BY.some(x => x[0] === v)){ DX.by = v; DX.gpage = 0; } },
    q:`카드 도감입니다. 지금까지 ${tot}장을 모았고 전체는 ${CARD_IDS.length}장입니다. ${by[1]}별로 보고 있습니다. 한 번 가졌던 카드는 팔거나 떠나도 도감에 남습니다.`, back: v => go(clubHomeScreen, v),
    note:[`받을 수 있는 보상 ${dxClaimable().length}개, 받아 둔 카드팩 ${packQN()}개.`],
    opts:[...dxTabOpts('cards'),
      { n:4, key:'by', t:`묶어 보기: ${by[1]}별`, s:`${DX_BY.map(x => x[1] + '별').join(', ')} 차례로 바뀝니다.`, act: v => { const k = DX_BY.map(x => x[0]); DX.by = k[(k.indexOf(DX.by) + 1) % k.length]; DX.gpage = 0; go(dexScreen, v, [`${DX_BY.find(x => x[0] === DX.by)[1]}별로 봅니다.`]); } },
      ...gs.map((g, i) => ({ n: 11 + i, key:'g' + i, t:`${g.name}: ${dxHave(g)}/${g.ids.length}장`, s:`지금 가진 카드 ${dxOwn(g)}장${dxHave(g) === g.ids.length ? ', 모두 모았습니다' : ''}`, act: v => { DX.gid = g.id; DX.page = 0; DX.flt = 'all'; go(dexListScreen, v); } })),
      ...dxPageOpts(gpg, gpages, (p, v) => { DX.gpage = p; go(dexScreen, v); }),
      dxBack] };
}
// 한 묶음의 카드 목록: 가진 것 · 가졌던 것 · 아직 없는 것
const DX_FLT = [['all', '전체'], ['have', '가진 것'], ['past', '가졌다가 보낸 것'], ['none', '아직 없는 것']];
const DX_FLT_S = { all:'전체', have:'가짐', past:'보냄', none:'없음' };
const dxCardState = id => CLUB.cards[id] ? 'have' : dxSeen(id) ? 'past' : 'none';
const DX_ST = { have:'가지고 있음', past:'가졌다가 보냄', none:'아직 없음' };
function dexListScreen(){
  dxEnsure();
  const g = dxGroupOf(DX.gid); if(!g) return dexScreen();
  const all = g.ids.filter(id => DX.flt === 'all' || dxCardState(id) === DX.flt), pages = Math.max(1, Math.ceil(all.length / dxPer())), pg = Math.min(DX.page, pages - 1);
  const show = all.slice(pg * dxPer(), pg * dxPer() + dxPer()), fl = DX_FLT.find(x => x[0] === DX.flt);
  const cnt = s => g.ids.filter(id => dxCardState(id) === s).length;
  return { kind:'dx-list', skTitle:`${g.name} 카드`, gname:g.name, have:dxHave(g), total:g.ids.length, flt:DX.flt, fltList:DX_FLT.map(([k]) => [k, DX_FLT_S[k], k === 'all' ? g.ids.length : cnt(k)]), pg, pages,
    cards: show.map(id => ({ id, st: dxCardState(id) })),
    set: (k, v) => { if(k === 'flt' && DX_FLT.some(x => x[0] === v)){ DX.flt = v; DX.page = 0; } },
    q:`${g.name} 카드 ${g.ids.length}장 가운데 ${dxHave(g)}장을 모았습니다. 보기: ${fl[1]}.${pages > 1 ? ` ${pages}쪽 가운데 ${pg + 1}쪽.` : ''}`, back: v => go(dexScreen, v),
    note:[`지금 가진 카드 ${cnt('have')}장, 가졌다가 보낸 카드 ${cnt('past')}장, 아직 없는 카드 ${cnt('none')}장.`],
    opts:[
      ...show.map((id, i) => { const c = CARD[id], st = dxCardState(id);
        return { n: 11 + i, key:'c' + i, t:`${cardName(c)}: ${cardGrade(c)}, ${POS_KO(c.pos)}, ${DX_ST[st]}`, s:`${c.fic ? '가상 유망주' : c.team}. ${cardStatText(c)}`, act: v => note([`${cardLabel(c)}. ${DX_ST[st]}.`, `${cardStatText(c)}.`, cardRecord(c)].filter(Boolean), v) }; }),
      ...dxPageOpts(pg, pages, (p, v) => { DX.page = p; go(dexListScreen, v); }),
      { n:10, key:'flt', t:`보기: ${fl[1]}`, s:'전체, 가진 것, 가졌다가 보낸 것, 아직 없는 것 차례로 바뀝니다.', act: v => { const k = DX_FLT.map(x => x[0]); DX.flt = k[(k.indexOf(DX.flt) + 1) % k.length]; DX.page = 0; go(dexListScreen, v, [`${DX_FLT.find(x => x[0] === DX.flt)[1]}을 봅니다.`]); } },
      { n:9, key:'back', t:'도감 처음으로', act: v => go(dexScreen, v) }] };
}
// 묶음 효과: 지금 걸린 것 · 아깝게 모자란 것 · 전체
const DX_FXF = [['now', '지금 걸린 효과'], ['near', '아깝게 모자란 효과'], ['all', '전체 효과']];
function dexFxScreen(){
  dxEnsure(); DX.tab = 'fx';
  const st = dxFxState(), on = st.filter(x => x.on), near = st.filter(x => x.near), f = DX.fx;
  const list = f === 'now' ? on : f === 'near' ? near : st, pages = Math.max(1, Math.ceil(list.length / DX_FPER)), pg = Math.min(DX.fpage, pages - 1), show = list.slice(pg * DX_FPER, pg * DX_FPER + DX_FPER);
  const sTxt = x => x.on ? '걸려 있음' : x.near ? x.near : '아직 아님';
  return { kind:'dx-fx', skTitle:'묶음 효과', tab:'fx', tabs:dxTabs, nOn:on.length, nNear:near.length, nAll:st.length, f, fList:DX_FXF, pg, pages, rows: show.map(x => ({ k:x.e.k, name:x.e.name, d:x.e.d, fx:x.e.fx, on:x.on, near:x.near })),
    set: (k, v) => { if(k === 'f' && DX_FXF.some(x => x[0] === v)){ DX.fx = v; DX.fpage = 0; } },
    q:`묶음 효과입니다. 명단(타자 9명과 투수)에 함께 있으면 능력치가 조금 오릅니다. 지금 ${on.length}개가 걸려 있고, 아깝게 모자란 것은 ${near.length}개입니다.`, back: v => go(clubHomeScreen, v),
    note:[`혼자 하는 내 구단 경기에만 적용됩니다. 온라인·리그 경기에는 적용되지 않습니다. 능력치마다 +${DX_CAP}까지, 한 선수 합계 +${DX_SUM}까지 오릅니다.`],
    opts:[...dxTabOpts('fx'),
      { n:4, key:'f', t:`보기: ${DX_FXF.find(x => x[0] === f)[1]}`, s:'지금 걸린 효과, 아깝게 모자란 효과, 전체 효과 차례로 바뀝니다.', act: v => { const k = DX_FXF.map(x => x[0]); DX.fx = k[(k.indexOf(f) + 1) % k.length]; DX.fpage = 0; go(dexFxScreen, v, [`${DX_FXF.find(x => x[0] === DX.fx)[1]}를 봅니다.`]); } },
      ...show.map((x, i) => ({ n: 11 + i, key:'e' + i, t:`${x.e.name}: ${sTxt(x)}`, s:`조건: ${x.e.d}. 효과: ${x.e.fx}.`, act: v => note([`${x.e.name} (${sTxt(x)})`, `조건: ${x.e.d}.`, `효과: ${x.e.fx}.`], v) })),
      ...dxPageOpts(pg, pages, (p, v) => { DX.fpage = p; go(dexFxScreen, v); }),
      dxBack] };
}
// 보상
const DX_RF = [['can', '받을 수 있는 보상'], ['wait', '모으는 중인 보상'], ['got', '받은 보상']];
function dexRewScreen(){
  dxEnsure(); DX.tab = 'rew';
  const all = dxRewards(), n = k => all.filter(r => dxState(r) === k).length, f = DX.rflt, list = all.filter(r => dxState(r) === f).sort((a, b) => f === 'wait' ? (dxProg(b) / b.need) - (dxProg(a) / a.need) : 0);
  const pages = Math.max(1, Math.ceil(list.length / DX_RPER)), pg = Math.min(DX.rpage, pages - 1), show = list.slice(pg * DX_RPER, pg * DX_RPER + DX_RPER), can = dxClaimable(), pk = packQN();
  const rowOf = r => ({ k:r.k, t:r.t, rew:dxRewText(r), st:dxState(r), have:Math.min(dxProg(r), r.need), need:r.need });
  const fin = (res, v) => go(dexRewScreen, v, [res]);
  return { kind:'dx-rew', skTitle:'도감 보상', tab:'rew', tabs:dxTabs, f, fList:DX_RF.map(([k, t]) => [k, t, n(k)]), pg, pages, rows: show.map(rowOf), can:can.length, pk, packs:{ one:CLUB.packq.one || 0, ten:CLUB.packq.ten || 0 },
    set: (k, v) => { if(k === 'f' && DX_RF.some(x => x[0] === v)){ DX.rflt = v; DX.rpage = 0; } },
    q:`도감 보상입니다. 받을 수 있는 보상 ${can.length}개, 받아 둔 카드팩 ${pk}개. 보상은 하나에 한 번만 받습니다.`, back: v => go(clubHomeScreen, v),
    opts:[...dxTabOpts('rew'),
      { n:4, key:'all', t:`받을 수 있는 보상 모두 받기 (${can.length}개)`, hide: !can.length, s: can.map(r => r.t).slice(0, 3).join(', ') + (can.length > 3 ? ' 등' : ''), act: v => { const l = dxClaimAll(); go(dexRewScreen, v, [`보상 ${l.length}개를 받았습니다. 코인 ${l.reduce((s, r) => s + r.coin, 0)}개${l.some(r => r.pack) ? `와 카드팩 ${l.filter(r => r.pack).length}개` : ''}. 가진 코인 ${coins()}개.`]); } },
      { n:5, key:'pack', t:`받아 둔 카드팩 열기 (${pk}개)`, hide: !pk, s:`기본 팩 ${CLUB.packq.one || 0}개, 묶음 팩 ${CLUB.packq.ten || 0}개. 묶음 팩부터 엽니다.`, act: v => dxOpenPack(v) },
      { n:6, key:'f', t:`보기: ${DX_RF.find(x => x[0] === f)[1]} (${list.length}개)`, s:'받을 수 있는 보상, 모으는 중인 보상, 받은 보상 차례로 바뀝니다.', act: v => { const k = DX_RF.map(x => x[0]); DX.rflt = k[(k.indexOf(f) + 1) % k.length]; DX.rpage = 0; go(dexRewScreen, v, [`${DX_RF.find(x => x[0] === DX.rflt)[1]}을 봅니다.`]); } },
      ...show.map((r, i) => { const s = dxState(r); return { n: 11 + i, key:'r' + i, t:`${r.t}: ${s === 'can' ? '받을 수 있음' : s === 'got' ? '받음' : `${dxProg(r)}/${r.need}장`}`, s:`보상 ${dxRewText(r)}.`, act: v => { if(s !== 'can'){ stay(`${r.t}. 보상 ${dxRewText(r)}. ${s === 'got' ? '이미 받았습니다.' : `지금 ${dxProg(r)}장, ${r.need}장이 되면 받습니다.`}`); return; } fin(dxClaim(r.k).text, v); } }; }),
      ...dxPageOpts(pg, pages, (p, v) => { DX.rpage = p; go(dexRewScreen, v); }),
      dxBack] };
}
// 받아 둔 카드팩 열기: 같은 값의 코인을 잠깐 넣고 뽑기 화면과 똑같이 엶(코인은 늘지 않음)
function dxOpenPack(via){
  dxEnsure();
  const kind = (CLUB.packq.ten || 0) > 0 ? 'ten' : (CLUB.packq.one || 0) > 0 ? 'one' : null;
  if(!kind){ stay('받아 둔 카드팩이 없습니다.'); return; }
  CLUB.packq[kind]--; clubSave();
  coinAdd(PACKS[kind].price, `도감·구단 보상 ${PACK_KO[kind]}`);
  if(typeof doPack === 'function') doPack(kind, null, via);
  else openPack(kind, null, false);
}

/* ---------- 화면 보며 하기 (CAREER_SK에 등록: skin-career.js 뒤에 읽히므로 처음 부를 때 등록) ---------- */
const dxE = s => typeof esc === 'function' ? esc(s) : String(s);
const dxBar = (a, b) => `<span class="dx-bar" aria-hidden="true"><i style="width:${b ? Math.round(a / b * 100) : 0}%"></i></span>`;
const dxOpt = (S, key) => (S.opts || []).find(o => o.key === key && !o.hide);
function dxTabsHTML(S){
  return `<div class="ld-tabs cl-tabs dx-tabs" role="tablist">${S.tabs.map(([k, t], i) => { const o = dxOpt(S, 'tab-' + k); return k === S.tab ? `<button type="button" class="on" role="tab" aria-selected="true" tabindex="-1">${dxE(t)}</button>` : `<button type="button" role="tab" aria-selected="false" data-sk="opt" data-n="${o.n}">${dxE(t)}</button>`; }).join('')}</div>`;
}
const dxChips = (list, cur, k) => `<div class="cl-chips dx-chips">${list.map(([v, t, n]) => `<button type="button" class="cl-chip${v === cur ? ' on' : ''}" data-sk="set" data-k="${k}" data-v="${v}" aria-pressed="${v === cur}">${dxE(t)}${n != null ? ` ${n}` : ''}</button>`).join('')}</div>`;
const dxNav = (S, pgKey) => S.pages > 1 ? `<div class="cl-pg dx-pg"><button type="button" class="pg-b" ${dxOpt(S, 'prev') ? `data-sk="opt" data-n="${dxOpt(S, 'prev').n}"` : 'disabled'} aria-label="앞 쪽">${typeof skIco === 'function' ? skIco('back') : '‹'}</button><span>${S.pg + 1} / ${S.pages}</span><button type="button" class="pg-b" ${dxOpt(S, 'next') ? `data-sk="opt" data-n="${dxOpt(S, 'next').n}"` : 'disabled'} aria-label="다음 쪽">${typeof skIco === 'function' ? skIco('next1') : '›'}</button></div>` : '';
const dxBackBtn = (S, label) => { const o = dxOpt(S, 'back'); return o ? `<div class="cl-act">${hubBtns([[o, 'back', label || '구단으로']], 1)}</div>` : ''; };
const DX_TEAMCOL = { LG:'#c30452', '한화':'#fc4e00', SSG:'#ce0e2d', '삼성':'#074ca1', NC:'#315288', KT:'#1a1a1a', KIA:'#ea0029', '롯데':'#041e42', '두산':'#131230', '키움':'#820024', fic:'#6b7280' };
function dxHomeSkin(S){
  const tot = dxTotal(), isT = S.by === 'team' || S.by === 'leg';
  const tiles = S.groups.map((g, i) => { const o = dxOpt(S, 'g' + i), col = isT ? DX_TEAMCOL[g.id.slice(g.id.indexOf(':') + 1)] || '#475569' : (LETTER[g.id.slice(g.id.indexOf(':') + 1)] || {}).color || '#3b82f6', full = g.have === g.total;
    // 묶음마다 대표 카드(가진 카드 가운데 가장 좋은 것)를 카드 뭉치 모양으로, 없으면 흐린 카드 뒷면 (12-23)
    const deck = `<span class="dx-stack" aria-hidden="true"><i class="bk b1"></i><i class="bk b2"></i>${g.rep && typeof clCardHTML === 'function' ? clCardHTML(g.rep, { mini:true }) : '<i class="bk b0"></i>'}</span>`;
    return `<button type="button" class="dx-tile dx-deck${full ? ' full' : ''}${g.rep ? '' : ' empty'}" data-sk="opt" data-n="${o.n}" style="--tc:${col}" aria-label="${dxE(`${o.t}. ${o.s || ''}`)}">${deck}<span class="dx-lab"><b>${dxE(g.name)}</b><span class="dx-n"><em>${g.have}</em>/${g.total}</span></span>${dxBar(g.have, g.total)}${full ? '<i class="dx-ok" aria-hidden="true">완성</i>' : ''}</button>`; }).join('');
  return `${dxTabsHTML(S)}<div class="dx-sum panel"><span><b>${tot}</b> / ${CARD_IDS.length}장</span>${dxBar(tot, CARD_IDS.length)}<small>한 번 가졌던 카드는 팔아도 남습니다</small></div>
    ${dxChips(S.byList.map(([k, t]) => [k, t + '별']), S.by, 'by')}
    <div class="dx-grid c3${S.groups.length < 7 ? ' few' : ''}${S.by === 'leg' ? ' by-leg' : S.by === 'season' ? ' by-season' : ''}">${tiles}</div>${dxNav(S)}${dxBackBtn(S)}`;
}
function dxListSkin(S){
  // 카드 모음과 같은 카드 그림으로 보임. 없는 카드는 흑백으로 흐리게, 보낸 카드는 반쯤 흐리게 (글자 표시도 붙임)
  const cards = S.cards.map((x, i) => { const o = dxOpt(S, 'c' + i); if(!o) return '';
    return `<button type="button" class="cl-gcell dx-card st-${x.st}" data-sk="opt" data-n="${o.n}" aria-label="${dxE(o.t)}">${typeof clCardHTML === 'function' ? clCardHTML(x.id, { mini:true, i }) : ''}${x.st === 'have' ? '' : `<em class="dx-tag" aria-hidden="true">${x.st === 'past' ? '보냄' : '없음'}</em>`}</button>`; }).join('');
  return `<div class="dx-sum panel"><span><b>${dxE(S.gname)}</b> <b>${S.have}</b> / ${S.total}장</span>${dxBar(S.have, S.total)}</div>
    ${dxChips(S.fltList, S.flt, 'flt')}${cards ? `<div class="dx-gal${dxPer() === 6 ? ' g6' : ''}">${cards}</div>` : '<p class="dx-empty panel">이 보기에 해당하는 카드가 없습니다.</p>'}${dxNav(S)}${dxBackBtn(S, '도감으로')}`;
}
function dxFxSkin(S){
  const rows = S.rows.map((r, i) => { const o = dxOpt(S, 'e' + i);
    return `<button type="button" class="dx-fx ${r.on ? 'on' : r.near ? 'near' : ''}" data-sk="opt" data-n="${o.n}" aria-label="${dxE(`${o.t}. ${o.s || ''}`)}"><b>${dxE(r.name)}</b><span>${dxE(r.fx)}</span><small>${dxE(r.on ? '걸려 있음' : r.near || r.d)}</small></button>`; }).join('');
  return `${dxTabsHTML(S)}<p class="dx-info">혼자 하는 내 구단 경기에만 적용 · 능력치마다 +${DX_CAP}까지, 합계 +${DX_SUM}까지</p>
    ${dxChips(S.fList.map(([k, t]) => [k, t.replace(/ 효과$/, ''), k === 'now' ? S.nOn : k === 'near' ? S.nNear : S.nAll]), S.f, 'f')}
    <div class="dx-fxs">${rows || '<p class="dx-empty panel">해당하는 효과가 없습니다.</p>'}</div>${dxNav(S)}${dxBackBtn(S)}`;
}
function dxRewSkin(S){
  const claim = dxOpt(S, 'all'), pack = dxOpt(S, 'pack');
  const rows = S.rows.map((r, i) => { const o = dxOpt(S, 'r' + i);
    return `<button type="button" class="dx-rw st-${r.st}" data-sk="opt" data-n="${o.n}" aria-label="${dxE(`${o.t}. ${o.s || ''}`)}"><span class="dx-rt"><b>${dxE(r.t)}</b><small>${dxE(r.rew)}</small></span>${r.st === 'can' ? '<em class="dx-get">받기</em>' : r.st === 'got' ? '<em class="dx-done">받음</em>' : `<span class="dx-pg2">${r.have}/${r.need}${dxBar(r.have, r.need)}</span>`}</button>`; }).join('');
  return `${dxTabsHTML(S)}<div class="dx-top">${claim ? `<button type="button" class="crplay dx-all" data-sk="opt" data-n="${claim.n}"><span class="pp">★</span><span><b>${dxE(`모두 받기 (${S.can}개)`)}</b></span></button>` : ''}${pack ? `<button type="button" class="dx-pk" data-sk="opt" data-n="${pack.n}"><img src="${PACK_IMG.ten}" alt="" aria-hidden="true"><b>카드팩 열기 ${S.pk}개</b></button>` : ''}</div>
    ${dxChips(S.fList.map(([k, t, n]) => [k, t.replace(/ 보상$/, ''), n]), S.f, 'f')}
    <div class="dx-rws">${rows || '<p class="dx-empty panel">해당하는 보상이 없습니다.</p>'}</div>${dxNav(S)}${dxBackBtn(S)}`;
}
function dxRegister(){
  if(typeof CAREER_SK === 'undefined' || CAREER_SK['dx-home']) return;
  Object.assign(CAREER_SK, { 'dx-home':dxHomeSkin, 'dx-list':dxListSkin, 'dx-fx':dxFxSkin, 'dx-rew':dxRewSkin });
}
if(typeof window !== 'undefined') window.addEventListener('load', dxRegister);

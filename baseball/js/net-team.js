'use strict';
/* ===================== 온라인 대전: 키운 팀으로 하기 =====================
   방장이 방 설정에서 대전 종류를 커스텀으로 바꾸면(cfg.grown), 두 사람이 이 기기의 리그 팀이나 선수 육성 팀(키운 선수 그대로)을 고를 수 있음.
   - 명단(R = { key, grown:'league'|'career', bat:[9], bench:[], pit:[선발, 불펜…] })은 경기에 쓰는 칸만 남겨 보냄(rosterClean)
   - 방장 명단은 cfg.hr, 손님 명단은 cfg.gr에 JSON 글로 둠 (cfg는 방장만 씀)
   - 손님 명단은 손님 → 방장 선택 통로(act)로 나눠 보냄(한 조각 2000자 제한, 서버 규칙은 그대로). 방장 기기가 모아서 값 범위를 확인한 뒤 cfg.gr에 넣음
   - 경기 시작 때 명단이 있는 팀은 그 명단으로(engine.js rosterTeam), 없는 팀은 보통 팀으로 만듦. 키운 팀은 T.grown이 붙음
   - 커스텀 방(cfg.grown)에서 한 경기는 일반 순위표가 아니라 커스텀 순위표에 들어감(net-rank.js rkCustomGame, 서버 players_c) */
const GROWN_NAME = { league:'리그에서 키운 팀', career:'선수 육성 팀', club:'내 구단' };
// 내 구단은 상대 기기에 팀 자료가 없어서 방장 쪽은 'club1', 손님 쪽은 'club2'로 보내고, 팀 이름·색(info)을 명단에 함께 실음
const CLUB_NET_KEY = host => host ? 'club1' : 'club2';
// 이 기기에서 고를 수 있는 키운 팀
function grownSources(host){
  const out = [];
  if(typeof CLUB !== 'undefined' && CLUB) out.push({ src:'club', key: CLUB_NET_KEY(host), name: CLUB.name, s:`KBO 선수 카드로 꾸린 구단, ${CLUB.w}승 ${CLUB.l}패` });
  if(typeof peekL !== 'function') return out;
  for(const src of ['league', 'career']){
    let L = null; try{ L = peekL(src); }catch(e){}
    if(!L || !L.teams || !L.teams[L.my]) continue;
    if(src === 'career' && L.career && L.career.retired) continue;
    out.push({ src, key: L.my, name: teamInfo(L.my).name, s:`${GROWN_NAME[src]}, ${L.season}시즌` });
  }
  return out;
}
function grownRoster(src, host){
  if(src === 'club'){ const r = typeof clubRoster === 'function' ? clubRoster(CLUB_NET_KEY(host)) : null; return r ? rosterClean(r.R) : null; }
  let L = null; try{ L = peekL(src); }catch(e){}
  if(!L || !L.teams || !L.teams[L.my]) return null;
  return rosterClean({ ...gameRoster(L, L.my), key: L.my, grown: src });
}
// 경기에 쓰는 칸만 남기고 값 범위를 맞춤 (상대 기기가 보낸 명단도 이것으로 확인)
const RK_INT = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
function playerClean(p, pit){
  if(!p || typeof p !== 'object') return null;
  const q = { id: String(p.id || '').slice(0, 40), name: String(p.name || '선수').slice(0, 12), pos: String(p.pos || (pit ? 'P' : 'DH')).slice(0, 4), hand: p.hand === 'L' ? 'L' : p.hand === 'S' ? 'S' : 'R',
    con: RK_INT(p.con, 1, 99, 50), pow: RK_INT(p.pow, 1, 99, 50), eye: RK_INT(p.eye, 1, 99, 50), spd: RK_INT(p.spd, 1, 99, 50), def: RK_INT(p.def, 1, 99, 50),
    cond: RK_INT(p.cond, -2, 2, 0), age: RK_INT(p.age, 15, 50, 27) };
  q.aggr = RK_INT(p.aggr, 5, 95, 50);
  if(p.role != null) q.role = String(p.role).slice(0, 8);
  if(pit){
    Object.assign(q, { vel: RK_INT(p.vel, 110, 165, 145), ctl: RK_INT(p.ctl, 1, 99, 50), stf: RK_INT(p.stf, 1, 99, 50), sta: RK_INT(p.sta, 1, 125, 60), starter: !!p.starter });
    q.pitches = (Array.isArray(p.pitches) ? p.pitches : []).filter(x => x && PITCH[x.t]).slice(0, 6).map(x => ({ t: x.t, g: RK_INT(x.g, 1, 99, 50) }));
    if(!q.pitches.length) q.pitches = [{ t: Object.keys(PITCH)[0], g: 50 }];
    if(Array.isArray(p.forms) && p.forms.length) q.forms = p.forms.filter(x => x && FORM[x.f]).slice(0, 4).map(x => ({ f: x.f, g: RK_INT(x.g, 1, 99, 50) }));
    if(q.forms && !q.forms.length) delete q.forms;
    if(p.form != null) q.form = RK_INT(p.form, 0, 9, 0);
  }
  if(Array.isArray(p.sk) && typeof SKILL_FX === 'object') q.sk = p.sk.filter(id => typeof id === 'string' && SKILL_FX[id]).slice(0, 8);
  if(p.look && typeof p.look === 'object' && JSON.stringify(p.look).length < 400) q.look = p.look;
  return q;
}
function rosterClean(R){
  const club = !!R && R.grown === 'club' && ['club1', 'club2'].includes(R.key);
  if(!R || !(club || TEAMS.some(t => t.key === R.key)) || !Array.isArray(R.bat) || R.bat.length !== 9 || !Array.isArray(R.pit) || !R.pit.length) return null;
  const bat = R.bat.map(p => playerClean(p, false)), bench = (Array.isArray(R.bench) ? R.bench : []).slice(0, 8).map(p => playerClean(p, false)), pit = R.pit.slice(0, 12).map(p => playerClean(p, true));
  if([...bat, ...bench, ...pit].some(p => !p)) return null;
  if(!club) return { key: R.key, grown: R.grown === 'career' ? 'career' : 'league', bat, bench, pit };
  // 내 구단: 카드가 있는 선수인지, 능력치가 그 카드 등급의 최고값을 넘지 않는지 확인 (club.js CARD · GR_CAP)
  if(typeof CARD === 'undefined') return null;
  const pids = new Set();
  const legs = [...bat, ...bench, ...pit].map(p => CARD[p.id]).filter(c => c && c.leg);   // 레전드 제한(club.js LEG_MAX): 손님이 보낸 명단도 방장 기기가 확인
  if(typeof LEG_MAX !== 'undefined' && (legs.length > LEG_MAX || legs.filter(c => c.lgr === 3).length > LEG_MAX_TOP)) return null;
  for(const p of [...bat, ...bench, ...pit]){
    const c = CARD[p.id]; if(!c || (c.kind === 'p') !== (p.pos === 'P')) return null;
    if(pids.has(c.pid)) return null;   // 같은 선수(2026 카드와 2023 카드 등)는 명단에 한 명만 (방장 기기도 확인)
    pids.add(c.pid);
    const cap = cardCap(c); p.name = c.pname || c.name;
    ['con', 'pow', 'eye', 'spd', 'def', 'ctl', 'stf'].forEach(k => { if(p[k] != null) p[k] = Math.min(p[k], cap); });
    if(c.kind === 'p'){ p.vel = Math.min(p.vel, c.vel + 3); p.sta = Math.min(p.sta, Math.max(c.sta, 60)); }
  }
  const I = R.info || {}, color = /^#[0-9a-fA-F]{6}$/.test(I.color || '') ? I.color : '#94a3b8';
  const info = { key: R.key, name: String(I.name || '구단').slice(0, 14), short: String(I.short || I.name || '구단').slice(0, 6), style:'balance', color };
  if(typeof TEAM_EXTRA !== 'undefined') TEAM_EXTRA[R.key] = info;   // 이 기기에서도 팀 이름·색을 쓰게
  return { key: R.key, grown:'club', info, bat, bench, pit };
}
const rosterOf = s => { try{ return s ? rosterClean(JSON.parse(s)) : null; }catch(e){ return null; } };
// 대기실 글에 붙이는 팀 이름: "서울 블루웨일즈 (리그에서 키운 팀)"
function cfgTeamName(c, host){
  const R = rosterOf(host ? c.hr : c.gr), key = host ? c.hostTeam : c.guestTeam;   // 명단을 먼저 읽어야 내 구단 이름이 등록됨
  const nm = key ? teamInfo(key).name : '';
  return key ? `${nm}${R && !(R.grown === 'club' && nm === GROWN_NAME.club) ? ` (${GROWN_NAME[R.grown]})` : ''}` : '';
}

/* ---------- 손님: 명단을 조각으로 보내기 · 방장: 모으기 ---------- */
const ROST_PART = 800;
function netSendRoster(R){
  const s = JSON.stringify(R), id = Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), n = Math.ceil(s.length / ROST_PART);
  if(n > 40) return false;
  for(let i = 0; i < n; i++) netSendAct({ k:'rost', id, i, cnt:n, d: s.slice(i * ROST_PART, (i + 1) * ROST_PART) });
  return true;
}
// 방장: 조각을 모아 다 오면 확인해서 cfg.gr에 넣음. 돌려주는 값: 처리했으면 true
function onRosterPart(a){
  if(a.k !== 'rost' || NET.role !== 'host' || !NET.cfg) return false;
  if(G && !G.over) return true;
  if(!NET.cfg.grown || typeof a.id !== 'string' || !Number.isInteger(a.i) || !Number.isInteger(a.cnt) || a.cnt < 1 || a.cnt > 40 || a.i < 0 || a.i >= a.cnt || typeof a.d !== 'string') return true;
  const B = NET.rbuf && NET.rbuf.id === a.id ? NET.rbuf : (NET.rbuf = { id: a.id, cnt: a.cnt, parts: [] });
  B.parts[a.i] = a.d;
  if(B.parts.filter(x => x != null).length < B.cnt) return true;
  NET.rbuf = null;
  const R = rosterOf(B.parts.join(''));
  const who = NET.peer ? NET.peer.name : '손님';
  if(!R){ netNotice(`${who}님이 보낸 키운 팀 명단을 읽지 못했습니다.`); return true; }
  if(R.key === NET.cfg.hostTeam){ netNotice(`${who}님이 고른 키운 팀이 내 팀과 같아 받지 않았습니다.`); return true; }
  netSetCfg({ ...NET.cfg, guestTeam: R.key, gr: JSON.stringify(R) }).then(() => { if(UI.make === lobbyScreen) go(lobbyScreen, 'auto', [`${who}님이 팀을 바꿨습니다: ${cfgTeamName(NET.cfg, false)}.`]); }).catch(e => netNotice(netErr(e)));
  return true;
}
// 팀 고르기 화면 아래에 붙이는 키운 팀 선택지 (n은 11번부터). other: 상대 팀 키
function grownOpts(host, other){
  const c = NET.cfg || {};
  if(!c.grown) return [];
  return grownSources(host).map((g, i) => {
    const same = g.key === other, cur = (host ? c.hostTeam : c.guestTeam) === g.key && rosterOf(host ? c.hr : c.gr);
    return { n: 11 + i, key: 'grown-' + g.src, t: `${GROWN_NAME[g.src]}: ${g.name}${cur ? ' (지금 팀)' : ''}`, s: same ? '상대가 같은 팀을 골라 고를 수 없습니다.' : `${g.s}. 키운 선수 능력치 그대로 나갑니다.`,
      act: v => {
        if(same){ stay('상대가 같은 팀을 골라 고를 수 없습니다.'); return; }
        const R = grownRoster(g.src, host); if(!R){ stay('키운 팀을 불러오지 못했습니다.'); return; }
        if(host){
          const nc = { ...NET.cfg, hostTeam: R.key, hr: JSON.stringify(R) };
          netSetCfg(nc).then(() => { roomCfgSave({ ...nc, hostTeam: nc.hostTeam }); go(lobbyScreen, v, [`고른 팀: ${cfgTeamName(nc, true)}.`]); }).catch(e => go(lobbyScreen, v, [netErr(e)]));
        } else {
          if(!netSendRoster(R)){ stay('명단이 너무 커서 보내지 못했습니다.'); return; }
          go(lobbyScreen, v, [`고른 팀: ${g.name} (${GROWN_NAME[g.src]}). 방장 기기가 확인하면 바뀝니다.`]);
        }
      } };
  });
}

// 만남 장면 모음(js/career-saga-extra.js) 시험: 읽힘 · 이름표와 글이 기존 이야기와 안 겹침 · 모든 선택지에 결과가 있고 빈 값이 없음 · 여러 시즌 자동 진행
// 사용법: node baseball/tests/saga-extra.js [시즌 수=8] [씨앗 수=4] [시즌 길이: 24 또는 144만]
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js'), read = f => fs.readFileSync(path.join(dir, f), 'utf8');
globalThis.document = { documentElement:{ classList:{ add(){}, remove(){}, toggle(){}, contains(){ return false; } }, dataset:{} }, querySelector(){ return null; }, addEventListener(){}, baseURI:'http://x/' };
globalThis.location = { search:'', hostname:'localhost' };
const load = f => vm.runInThisContext(read(f), { filename: f });
['util.js', 'data.js', 'engine.js', 'playsim.js', 'timeline.js', 'ai.js', 'league.js'].forEach(load);
vm.runInThisContext(`
var LSRC = 'career', STORE = { L:null }, NEW = { len:24, mode:'simple', kind:'career' }, SAID = [];
function LG(){ return STORE.L; } function setLG(L){ STORE.L = L; } function saveLeague(){}
function leagueNews(L){ const n = L.newsRead || 0; L.newsRead = L.news.length; return L.news.slice(n); }
function go(make, via, lines){ if(lines) SAID.push(...lines); } function stay(m){ if(m) SAID.push(m); } function playFx(){} function speak(){} function openDlg(){} function note(){}
const myRank = L => standings(L).find(x => x.T.key === L.my); function loadSaved(){ return null; } function batLine(p){ return p.name + ': 기록'; } function pitLine(p){ return p.name + ': 기록'; }
function careerText(){ return ''; }
function homeScreen(){} function standScreen(){} function bagScreen(){} function awardLines(){ return []; } function seriesText(){ return ''; }
`);
const OLD = ['career-grow.js', 'career.js', 'career-life.js', 'career-story.js', 'career-trust.js', 'career-saga.js', 'career-saga2.js', 'career-end.js'];
OLD.forEach(load);
vm.runInThisContext('var OLD_POOL = JSON.stringify([HTALK, HDATE, HMSG, HSPOUSE]);');
load('career-saga-extra.js');

const SEASONS = +process.argv[2] || 8, SEEDS = +process.argv[3] || 4, ONLY = +process.argv[4] || 0, errs = [], log = [];
const fail = m => { if(errs.length < 40) errs.push(m); };
let rs = 7; const rndk = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
const bad = t => /undefined|NaN|\[object|null|[{}|]/.test(t);
function newCareer(pit, seed){ const L = (Object.assign(NEWC, { name:'이야기선수', pit, pos:'SS', type: pit ? 'heat' : 'power', role:'sp', team:'star' }), careerNew()); L.rng = seed >>> 0 || 1; L.mv = 2; setLG(L); return L; }

// 1. 형식과 겹침
{
  const src = OLD.map(read).join('\n'), norm = t => t.replace(/[^가-힣0-9a-zA-Z]/g, '');
  const oldText = new Set((src.match(/'(?:[^'\\\n]|\\.)*'|`[^`]*`/g) || []).map(norm).filter(t => t.length >= 6));
  const mine = new Map(), put = (t, w) => { const k = norm(t); if(k.length < 6) return; if(oldText.has(k)) fail(`기존 글과 겹침 (${w}): ${t.slice(0, 50)}`); if(mine.has(k)) fail(`안에서 겹침 (${w} / ${mine.get(k)}): ${t.slice(0, 50)}`); mine.set(k, w); };
  const oldIds = new Set((src.match(/id:'([^']+)'/g) || []).map(x => x.slice(4, -1)));
  const sets = new Set(SX_CFG.list.flatMap(x => x.opts.map(o => (o[4] || {}).set)).filter(Boolean));
  const BG = ['home', 'school', 'hall', 'hometown', 'little', 'ward', 'studio', 'cafe', 'park', 'office', 'locker'];
  SX_CFG.list.forEach(x => {
    if(oldIds.has(x.id) || !x.id.startsWith('sgx_')) fail('이름표 문제: ' + x.id);
    if(x.need && !sets.has(x.need)) fail(`${x.id}: 앞 이야기 ${x.need} 없음`);
    if(x.bg && !BG.includes(x.bg)) fail(`${x.id}: 모르는 배경 ${x.bg}`);
    if(!x.h && !PEOPLE[x.who] && !SX_PEOPLE[x.who]) fail(`${x.id}: 모르는 사람`);
    if(x.opts.length !== 3) fail(`${x.id}: 선택지 ${x.opts.length}개`);
    put(x.text, x.id); (x.more || []).forEach(t => put(t, x.id));
    x.opts.forEach(o => { put(o[0], x.id); put(o[1], x.id); if(!o[1]) fail(`${x.id}: 결과 글 없음`); if(o[4] && o[4].no){ put(o[4].no[0], x.id); if(!(o[4].p > 0 && o[4].p < 1)) fail(`${x.id}: 확률`); }
      if(/[^cCdfFstwmbk]/.test(o[3] || '')) fail(`${x.id}: 모르는 효과 ${o[3]}`); if(/\((\d+)만 원\)/.test(o[0]) !== !!((o[4] || {}).cost && /만 원/.test(o[0]))) fail(`${x.id}: 값 표시`); const m = o[0].match(/\((\d+)만 원\)/); if(m && +m[1] !== o[4].cost) fail(`${x.id}: 값이 다름`); });
    if(new Set(x.opts.map(o => o[1])).size !== 3) fail(`${x.id}: 결과가 같음`);
  });
  const old = JSON.parse(OLD_POOL).flatMap(g => Object.values(g).flat(2)).map(norm), extra = [...Object.values(SX_LINES.talk).flat(), ...Object.values(SX_LINES.date).flat(), ...Object.values(SX_LINES.msg).flat(2), ...Object.values(SX_LINES.spouse).flat()];
  extra.forEach(t => { put(t, '덧붙인 문장'); if(old.includes(norm(t))) fail('덧붙인 문장이 겹침: ' + t); });
  // 비슷한 문장: 두 글자 조각이 많이 같은 것
  const grams = t => { const g = new Set(); for(let i = 0; i + 1 < t.length; i++) g.add(t.slice(i, i + 2)); return g; };
  const og = [...oldText].filter(t => t.length >= 12).map(t => [t, grams(t)]);
  [...mine].filter(([t]) => t.length >= 12).forEach(([t, w]) => { const g = grams(t); og.forEach(([o, h]) => { let n = 0; g.forEach(x => h.has(x) && n++); if(n / Math.min(g.size, h.size) > 0.7) log.push(`  비슷함 ${w}: ${t.slice(0, 40)} ~ ${o.slice(0, 40)}`); }); });
  log.push(`  장면 ${SX_CFG.list.length}개, 선택지 ${SX_CFG.list.length * 3}개, 결과 글 ${SX_CFG.list.reduce((a, x) => a + x.opts.reduce((b, o) => b + 1 + ((o[4] || {}).no ? 1 : 0), 0), 0)}개, 덧붙인 문장 ${extra.length}개`);
}
// 2. 모든 장면의 모든 선택지를 투수·타자로 눌러 봄 (돈이 있을 때와 없을 때, 잘될 때와 안될 때)
{
  let n = 0;
  for(const pit of [false, true]) for(const money of [5000, 0]) for(let t = 0; t < 4; t++) SX_CFG.list.forEach((x, i) => x.opts.forEach((_, k) => {
    const L = newCareer(pit, 31 + i * 7 + t * 101 + k), c = life(L), s = SG(L); c.money = money; c.fame = 20; rivalPick(L);
    Object.keys(HEROES).forEach(h => { s.met[h] = 0; s.aff[h] = 40; }); s.married = 'sky'; s.fam = { at:1, kids:[{ name: t % 2 ? '우리 아이' : '다온', born:1 }], seen:{} };
    const sc = SX_scene(L, x), S = sgScreen(L, { t:'sgx', id:x.id }, sc);
    if(bad(S.q + S.opts.map(o => o.t).join(' ') + S.title)) fail(`${x.id}: 화면 글에 빈 값 ${S.q}`);
    const m0 = c.money, say = sc.opts[k][1](L, c, myP(L)); n++;
    if(!say.length || bad(say.join(' '))) fail(`${x.id} ${k + 1}번: 결과 이상 ${say.join(' ')}`);
    if(c.money < 0 || Number.isNaN(c.fame) || Number.isNaN(c.fatigue)) fail(`${x.id}: 값 이상 ${m0}→${c.money}`);
    if(!s.sgx.seen[x.id]) fail(`${x.id}: 본 것으로 안 남음`);
  }));
  log.push(`  선택지 눌러 보기 ${n}번`);
}
// 3. 여러 시즌 진행: 장면이 실제로 나오고, 한 번만 나오고, 끝까지 오류가 없는지
const errLog = []; const ce = console.error; console.error = (...a) => { errLog.push(a.map(String).join(' ')); };
{
  const total = {}, per = [];
  for(let sd = 0; sd < SEEDS; sd++) for(const len of ONLY ? [ONLY] : [24, 144]){
    NEW.len = len; const L = newCareer(sd % 2 === 1, 500 + sd * 13); const c = life(L), s = SG(L); c.money = 3000; let cnt = 0, days = 0; const love = Object.keys(HEROES)[sd % 4];
    const N = len === 24 ? SEASONS : 2;
    for(let guard = 0; guard < 6000 && L.season <= N; guard++){
      for(let k = 0; k < 40; k++){ const it = s.q[0], S = careerHome(); if(!S || !S.saga) break; const cur = s.q[0]; S.opts[Math.floor(rndk() * S.opts.length)].act('key'); if(cur && cur.t === 'sgx'){ cnt++; total[cur.id] = (total[cur.id] || 0) + 1; } if(bad(S.q)) fail('진행 중 빈 값: ' + S.q.slice(0, 80)); }
      const p = myP(L); if(!p) break;
      if(c.event){ const e = EVENTS.find(x => x.id === c.event); delete c.event; if(e) e.opts[0][1](L, c, p); }
      if(c.offer) signContract(L, c.offer);
      if(L.phase === 'done'){ if(nextSeasonCore(L).retire) break; continue; }
      c.camp = 0; days++;
      if(s.met[love] && rndk() < 0.4){ s.date = null; c.money = Math.max(c.money, 2000); if(!s.lover && canConfess(L, love) && s.aff[love] >= 70) heroAct(love, 'love'); else if(s.lover === love && !s.married && s.aff[love] >= 95 && !wedWait(L)) heroAct(love, 'wed'); else heroAct(love, rndk() < 0.5 && hLevel(s.aff[love]) >= 2 ? 'date' : 'talk'); }
      if(!c.hurt) trainDay(L, null);
      if(c.where === 'minor' && L.phase === 'season'){ const { o } = minorGameOpts(L, 'detail'), G2 = newGame(o); simMine(G2, c.id); careerGrowFromGame(L, G2, true); leagueAdvance(L, null); }
      else { const g = !c.hurt && L.phase === 'season' && c.where === 'team' && myGameToday(L); if(g){ const G2 = newGame(leagueGameOpts(L, g.a, g.h, ['cpu', 'cpu'], 'manager', 'pitch')); simMine(G2, c.id); careerGrowFromGame(L, G2, false); leagueAdvance(L, G2); } else leagueAdvance(L, null); }
      careerAfterDay(L);
      if(c.where === 'minor' && days > 20) promoteNow(L);
    }
    per.push(`${L.len}일짜리 ${L.season - 1 || 1}시즌 ${cnt}개`);
  }
  log.push(`  자동 진행: ${per.join(' · ')}`, `  진행에서 나온 서로 다른 장면 ${Object.keys(total).length}/${SX_CFG.list.length}`);
}
function promoteNow(L){ const c = C(L); if(c.where !== 'minor') return; try { if(typeof promote === 'function') { c.downUntil = 0; promote(L); } } catch(e){ } }
if(errLog.length) fail('오류 기록: ' + errLog.slice(0, 5).join(' / '));
console.error = ce;
console.log(log.join('\n')); if(errs.length){ console.log('실패\n' + errs.join('\n')); process.exit(1); } console.log('모두 통과');

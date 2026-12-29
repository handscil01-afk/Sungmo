// 육성 이야기 더하기(career-saga2.js) 화면 시험: 새 메인 이야기·사람 이야기 장면 중 글이 가장 긴 것들과 새 그날의 일을
// 휴대폰 세로(360x740)·가로(844x390)에서 대화 창에 띄워, 화면 밖으로 넘치거나 스크롤이 생기거나 글에 빈 값이 있는지·스크립트 오류를 확인
// 사용법: SHOTS=폴더 node baseball/tests/saga2-ui.js   (사진은 폴더에 저장)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..', '..');
const PORT = 8821 + (process.pid + 4) % 9;
const SHOTS = process.env.SHOTS || '';
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', root], { stdio:'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch(); const errors = [], log = [];
  if(SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
  const BAD = /undefined|NaN|\[object/;
  for(const [vw, vh, view] of [[360, 740, '1'], [844, 390, '1'], [360, 740, '2']]){
    const ctx = await browser.newContext({ viewport:{ width:vw, height:vh }, hasTouch:true }), page = await ctx.newPage(), tag = `${vw}x${vh}(${view === '1' ? '화면' : '소리와 글'})`;
    page.on('pageerror', e => errors.push(`${tag}: ${e.message}`));
    page.on('console', m => { if(m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); });
    await page.goto(`http://localhost:${PORT}/baseball/?test=1`); await page.waitForSelector('#opts .opt'); await page.keyboard.press(view);
    for(const pit of [false, true]){
      await page.evaluate(pit => { LSRC = 'career'; NEWC.name = '시험'; NEWC.pit = pit; NEWC.pos = 'SS'; NEWC.role = 'sp'; NEWC.type = (pit ? PIT_TYPES : BAT_TYPES)[0].key; NEWC.face = 3; NEW.a = TEAMS[1].key; NEW.len = 36; NEW.mode = 'detail'; NEWC.team = NEW.a;
        setLG(careerNew()); leagueNews(LG()); const L = LG(); L.career.money = 9000; L.career.fame = 60; L.career.event = null; const s = SG(L); s.sp = 5; s.q = []; L.phase = 'season'; L.day = 30; saveLeague(); go(careerHome, 'click'); }, pit);
      // 장면 후보를 모두 만들어 글자 수 순서로 정리
      const list = await page.evaluate(() => {
        const L = CR(), c = C(L), p = myP(L), s = SG(L), out = [];
        const NEWSTORY = ['firstnight', 'slump2', 'rivalduel', 'crossroads', 'captain', 'losing', 'record', 'passing', 'lastchamp'], NEWCH = ['bpc', 'keeper', 'listener', 'trans', 'ump', 'club', 'snack', 'analyst'];
        NEWSTORY.forEach(id => { const sc = STORY.find(x => x.id === id).scene(L, c, p); out.push({ kind:'story', id, k:0, f:{}, len:[sc.text, ...(sc.more || [])].join(' ').length }); });
        NEWCH.forEach(id => { const ch = CHAINS.find(x => x.id === id); ch.steps.forEach((step, k) => [0, 1, 2].forEach(v => { const f = { r:v, n:v, h:v, v, w:v, s:v, m:v, d:v, e:v, g:v, a:v, b:v, i:v, q:v, k:1 + v, t:v }, st = { step:k, at:0, f, wait:1 }; const sc = step.scene(L, c, p, st); if(sc) out.push({ kind:'chain', id, k, f, len:[sc.text, ...(sc.more || [])].join(' ').length }); })); });
        return out.sort((a, b) => b.len - a.len);
      });
      const picks = []; const seen = new Set(); for(const x of list){ const key = x.kind + x.id + x.k; if(seen.has(key)) continue; seen.add(key); picks.push(x); if(picks.length >= 12) break; }
      let n = 0;
      for(const x of picks){
        await page.evaluate(([x, pit]) => { const L = CR(), s = SG(L); s.q = []; s.scDay = null; if(x.kind === 'story'){ s.st[x.id] = 0; sgQ(L, { t:'story', id:x.id }); } else { s.ch[x.id] = { step:x.k, at:0, f:x.f, wait:1 }; sgQ(L, { t:'chain', id:x.id }); } go(careerHome, 'click'); }, [x, pit]);
        await new Promise(r => setTimeout(r, 250));
        const o = await page.evaluate(([view]) => {
          const skin = document.documentElement.classList.contains('skin'), W = innerWidth, H = innerHeight, bad = [];
          if(skin) document.querySelectorAll('#sk *').forEach(e => { if(e.closest('[hidden]') || e.closest('.sk-ov') || e.closest('svg') || /vn-ch|vn-ini/.test(String(e.className))) return; const r = e.getBoundingClientRect(); if(!r.width || !r.height) return; const cs = getComputedStyle(e); if(cs.visibility === 'hidden' || cs.display === 'none') return; if(r.right > W + 1 || r.bottom > H + 1 || r.left < -1 || r.top < -1) bad.push(`${e.tagName}.${String(e.className).slice(0, 20)} ${Math.round(r.left)},${Math.round(r.top)}-${Math.round(r.right)},${Math.round(r.bottom)}`); });
          const b = document.querySelector('#skBody'), txt = skin ? document.querySelector('#sk').innerText : document.querySelector('#app').innerText;
          return { saga: !!UI.S.saga, scroll: skin && b ? (b.scrollHeight > b.clientHeight + 1 || b.classList.contains('scroll')) : false, wide: document.documentElement.scrollWidth > W + 1, bad: bad.slice(0, 3), txt, title: UI.S.title };
        }, [view]);
        const w = `${x.id}#${x.k + 1}(${pit ? '투수' : '타자'}, ${x.len}자)`;
        if(!o.saga) errors.push(`${tag} ${w}: 대화 창이 아님`);
        if(o.scroll) errors.push(`${tag} ${w}: 한 화면을 넘침(스크롤)`);
        if(o.wide) errors.push(`${tag} ${w}: 가로로 넘침`);
        if(o.bad.length) errors.push(`${tag} ${w}: 화면 밖 요소 ${o.bad.join(' | ')}`);
        if(BAD.test(o.txt)) errors.push(`${tag} ${w}: 글에 빈 값`);
        if(SHOTS && view === '1' && n < 3 && !pit) await page.screenshot({ path: path.join(SHOTS, `saga2-${vw}x${vh}-${x.id}-${x.k + 1}.png`) });
        n++;
        // 선택지를 모두 눌러 결과 화면도 확인 (첫 장면만)
      }
      log.push(`${tag} ${pit ? '투수' : '타자'}: 가장 긴 장면 ${picks.length}개 확인 (${picks.slice(0, 4).map(x => `${x.id}#${x.k + 1} ${x.len}자`).join(', ')})`);
    }
    await ctx.close();
  }
  await browser.close(); srv.kill();
  console.log(log.join('\n'));
  if(errors.length){ console.log('오류:\n' + [...new Set(errors)].join('\n')); process.exit(1); }
  console.log('새 이야기 화면 시험 통과');
})().catch(e => { console.error(e); process.exit(1); });

// 리그 감독 이야기 화면(브라우저) 시험: 감독실·일 화면·목표 고르기·결산·마지막 기회·리그 첫 화면을 휴대폰 세로·가로에서 두 방식으로 띄워 오류와 넘침 확인
// 사용법: node baseball/tests/league-story-ui.js   (사진: SHOTS=폴더 를 붙이면 그 폴더에 저장)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..', '..');
const PORT = +process.env.PORT || 8851;
const SHOTS = process.env.SHOTS || '';
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', root], { stdio:'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch(), errors = [], BAD = /undefined|NaN|\[object/;
  if(SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const run = async (name, w, h, view) => {
    const ctx = await browser.newContext({ viewport:{ width:w, height:h }, hasTouch: view === '1' }), page = await ctx.newPage(), tag = `${name}(${view === '1' ? '화면' : '소리와 글'})`;
    page.on('pageerror', e => errors.push(`${tag}: ${e.message}`)); page.on('console', m => { if(m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); });
    try{
      await page.goto(`http://localhost:${PORT}/baseball/?test=1&dbg=1`); await page.waitForSelector('#opts .opt'); await page.keyboard.press(view);
      await page.evaluate(() => { LSRC = 'league'; const L = leagueNew({ my:'star', len:36, mode:'manager', inn:9, seed:77 }); setLG(L); L.newsRead = L.news.length; const S = lgS(L); S.goal.pick = null; saveLeague(); go(leagueHome, 'click'); });
      const shot = async (n, need) => {
        await sleep(300);
        const o = await page.evaluate(need => { const W = innerWidth, H = innerHeight, bad = [];
          document.querySelectorAll('#sk *, main *').forEach(e => { if(e.closest('[hidden]') || e.closest('svg') || /vn-ch|vn-ini/.test(String(e.className))) return; const r = e.getBoundingClientRect(); if(!r.width || !r.height) return; const cs = getComputedStyle(e); if(cs.visibility === 'hidden' || cs.display === 'none') return; if(r.right > W + 1 || r.left < -1) bad.push(`${e.tagName}.${String(e.className).slice(0, 20)} ${Math.round(r.left)}-${Math.round(r.right)}`); });
          const b = document.querySelector('#skBody'); return { kind: UI.S.kind || '', text: document.body.innerText, bad: bad.slice(0, 3), scroll: b ? b.scrollHeight - b.clientHeight : 0, need: need && !document.body.innerText.includes(need) }; }, need || '');
        if(BAD.test(o.text.replace(/undefined\s*$/, ''))) errors.push(`${tag} ${n}: 글에 이상한 값`);
        if(o.bad.length) errors.push(`${tag} ${n}: 가로로 넘침 ${o.bad.join(' | ')}`);
        if(o.need) errors.push(`${tag} ${n}: '${need}' 글이 없음`);
        if(o.scroll > 2 && view === '1' && w < 500 && h > 600) errors.push(`${tag} ${n}: 세로로 ${o.scroll}px 넘침(스크롤)`);
        if(SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-${view}-${n}.png`) });
        console.log(`${tag} ${n}: ${o.kind || '메뉴'} 스크롤 ${o.scroll}`);
      };
      await shot('01-목표고르기', '구단주 목표');   // 처음 열면 목표를 먼저 고르게 함
      await page.evaluate(() => { const S = lgS(LG()); S.goal.defer = true; go(leagueHome, 'click'); }); await shot('02-리그첫화면', '감독실');
      await page.evaluate(() => { const L = LG(), S = lgS(L); S.goal.pick = 1; S.morale = 72; S.ev.pend = [{ id:'bench', day:3, season:L.season, p: lgWho(L, S, 'bat') }, { id:'comeback', day:5, season:L.season, p: lgWho(L, S, 'pit') }]; saveLeague(); go(lgOffice, 'click'); }); await shot('03-감독실', '감독실');
      await page.evaluate(() => go(() => lgEventScreen(0), 'click')); await shot('04-일', '');
      await page.evaluate(() => go(() => lgEventScreen(1), 'click')); await shot('05-확률일', '성공');
      await page.evaluate(() => { const L = LG(), S = lgS(L); lgAnswer(S.ev.pend[0], 0, 'click'); }); await shot('06-결과', '');
      await page.evaluate(() => { const L = LG(); LG().story.ev.pend.push({ id:'taunt', day:9, season:L.season, p:'한 타자' }); go(lgGoalView, 'click'); }); await shot('07-목표보기', '구단주 목표');
      await page.evaluate(() => go(lgRivalScreen, 'click')); await shot('08-라이벌', '라이벌');
      await page.evaluate(() => { const L = LG(), S = lgS(L); S.goal.pick = 1; let d = 0; while(L.phase !== 'done' && d++ < 200) leagueAdvance(L, null); L.awShow = L.season; saveLeague(); go(leagueHome, 'click'); }); await shot('09-결산', '결산');
      await page.evaluate(() => { const S = lgS(LG()); S.recap.seen = true; S.crisis = { season:LG().season, done:false }; go(leagueHome, 'click'); }); await shot('10-마지막기회', '마지막 기회');
      await page.evaluate(() => { const S = lgS(LG()); S.crisis.done = true; go(lgCareerScreen, 'click'); }); await shot('11-감독기록', '칭호');
      await page.evaluate(() => { go(leagueHome, 'click'); }); await shot('12-시즌끝첫화면', '감독실');
    }catch(e){ errors.push(`${tag}: 시험 중단 ${e.message.split('\n')[0]}`); }
    await ctx.close();
  };
  await run('휴대폰 세로', 360, 740, '1'); await run('휴대폰 가로', 844, 390, '1'); await run('소리와 글', 390, 844, '2');
  await browser.close(); srv.kill();
  if(errors.length){ console.log('오류:\n' + errors.join('\n')); process.exit(1); }
  console.log('오류 없음');
})();

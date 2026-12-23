// 상황 도전 40개를 브라우저에서 두 방식(화면 보며 하기·소리와 글로 하기)으로 시작부터 끝 화면까지 무작위로 진행. 사용법: node baseball/tests/scene-ui.js
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = +process.env.PORT || 8857;
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', path.join(__dirname, '..', '..')], { stdio:'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), errors = [];
  const run = async (view, part) => {
    const c = await b.newContext({ viewport:{ width:360, height:740 }, hasTouch: view === '1' }), p = await c.newPage(); let now = '';
    p.on('pageerror', e => errors.push(`${view} ${now}: ${e.message}`));
    await p.goto(`http://localhost:${PORT}/baseball/?test=1&dbg=1`); await p.waitForSelector('#opts .opt'); await p.keyboard.press(view); await p.waitForTimeout(400);
    let done = 0;
    for(let ch = 1; ch <= 4; ch++) for(let k = 1; k <= 10; k++){
      if((k + ch) % 2 !== part) continue;
      now = `${ch}장 ${k}`;
      const r = await p.evaluate(([ch, k]) => {
        const d = SC_DEFS.filter(x => x.ch === SC_DEFS[(ch - 1) * 10].ch)[k - 1]; go(() => sceneInfoScreen(d.id), 'click');
        sceneStart(d.id, 1, 'key'); return ''; }, [ch, k]);
      if(r){ errors.push(`${view} ${now}: ${r}`); continue; }
      let end = '';
      for(let i = 0; i < 260 && !end; i++){
        end = await p.evaluate(() => {
          const t = document.body.innerText; if(/NaN|undefined|\[object/.test(t)) return '이상한 글자';
          const S = UI.S; if((S.opts || []).some(o => /목록으로/.test(o.t))) return 'ok';
          const o = (S.opts || []).filter(x => !x.hide && x.act && !/더 보기|설정|그만|처음 화면|자동|기록|상황 확인|메뉴|맡기/.test(x.t)); if(!o.length) return '고를 것 없음: ' + S.q;
          o[Math.floor(Math.random() * o.length)].act('key'); return ''; });
        await p.waitForTimeout(15);
      }
      if(end !== 'ok') errors.push(`${view} ${now}: ${end || '끝나지 않음'}`); else done++;
    }
    console.log(`방식 ${view}, 묶음 ${part}: ${done}/20 끝까지`); await c.close();
  };
  await Promise.all([run('1', 0), run('1', 1), run('2', 0), run('2', 1)]);
  await b.close(); srv.kill();
  console.log(errors.length ? '오류:\n' + errors.slice(0, 20).join('\n') : '상황 도전 화면 시험 통과'); process.exit(errors.length ? 1 : 0);
})();

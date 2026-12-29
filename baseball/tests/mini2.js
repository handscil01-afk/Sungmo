// 새 미니게임(js/mini2.js: 과녁 맞히기·뜬공 잡기·야구 상식 퀴즈) 시험
// - 문제 은행: 120개 이상, 문제마다 보기 4개·중복 없음·정답 번호 범위·풀이 있음, 섞기와 최근 문제 피하기
// - 화면 보며 하기(휴대폰 360x740·390x844·가로 844x390·태블릿): 목록(6개, 넘치지 않음) → 설명 → 세 게임을 끝까지(소리로 하기는 판 안에서 완벽하게 누르는 시험용 선수가 해서 점수가 높게 나오는지도 봄), 고르기, 결과
// - 소리와 글로 하기: 숫자 키만으로 끝까지(과녁은 누르기, 뜬공은 4·6·8·2와 5, 퀴즈는 1~4), 재는 도중 점(.)으로 멈추기
// 사용법: node baseball/tests/mini2.js [사진 폴더]   (화면 크기 하나만: M2_ONLY=가로 node …)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const PORT = 8832, shots = process.argv[2] || null;
if(shots) fs.mkdirSync(shots, { recursive:true });

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', root], { stdio:'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch();
  const errors = [], info = [];
  const open = async (view, w, h, tag) => {
    const ctx = await browser.newContext({ viewport:{ width:w, height:h }, hasTouch: view === 'gfx' });
    await ctx.addInitScript(v => {
      try{ if(!sessionStorage.getItem('m2Init')){ sessionStorage.setItem('m2Init', '1'); localStorage.clear(); localStorage.setItem('bb_set', JSON.stringify({ view:v, installDismissed:true })); } }catch(e){}
      new MutationObserver(() => { const b = document.getElementById('skBody'); if(b && b.classList.contains('scroll') && /k-mg-/.test(b.className)) window.__mgScroll = (window.__mgScroll || 0) + 1; })
        .observe(document, { subtree:true, attributes:true, attributeFilter:['class'] });
    }, view);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`${tag}: ${e.message}`));
    page.on('console', m => { if(m.type() === 'error' || /그리기 실패/.test(m.text())) errors.push(`${tag} console: ${m.text()}`); });
    await page.goto(`http://localhost:${PORT}/baseball/`); await page.waitForSelector('#opts .opt', { state:'attached' });
    return { ctx, page };
  };
  const fits = async (page, where) => {
    const v = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight, document.documentElement.scrollWidth, innerWidth, ($('#skBody') || {}).className || '', window.__mgScroll || 0]);
    if(v[0] > v[1] + 1 || v[2] > v[3] + 1) errors.push(`${where}: 한 화면을 넘침 ${v.slice(0, 4).join('/')}`);
    if(/\bscroll\b/.test(v[4]) || v[5]) errors.push(`${where}: #skBody가 scroll이 됨 (${v[4]})`);
  };
  const shot = async (page, name) => { if(shots) await page.screenshot({ path: path.join(shots, name + '.png') }); };
  const kind = page => page.evaluate(() => UI.S.kind || '');

  /* 1. 문제 은행 */
  {
    const { ctx, page } = await open('a11y', 390, 844, '문제 은행');
    const r = await page.evaluate(() => {
      const bad = [], B = MG2_BANK, qs = new Set(), lv = [0, 0, 0];
      B.forEach((b, i) => {
        if(b.length !== 7) bad.push(`${i}: 칸 수 ${b.length}`);
        const [l, q, ...o] = b, why = o.pop();
        if(![0, 1, 2].includes(l)) bad.push(`${i}: 등급 ${l}`); else lv[l]++;
        if(o.length !== 4 || new Set(o).size !== 4 || o.some(x => !x || !String(x).trim())) bad.push(`${i}: 보기 4개·중복 없음이 아님 ${o}`);
        if(!q || q.length < 8) bad.push(`${i}: 질문이 짧음`);
        if(!why || why.length < 8) bad.push(`${i}: 풀이 없음`);
        if(qs.has(q)) bad.push(`${i}: 같은 질문`); qs.add(q);
        if(q.length > 140 || o.some(x => x.length > 80) || why.length > 120) bad.push(`${i}: 글이 너무 김`);
      });
      // 뽑기: 10문제, 3·4·3, 정답 자리 고르게
      const pos = [0, 0, 0, 0], lvc = [0, 0, 0]; let badPick = 0;
      for(let k = 0; k < 300; k++){
        const p = mg2QuizPick(); if(p.length !== 10 || new Set(p.map(x => x.id)).size !== 10) badPick++;
        p.forEach(x => { pos[x.ans]++; lvc[x.lvl]++; if(x.o.length !== 4 || x.ans < 0 || x.ans > 3 || x.o[x.ans] !== B[x.id][2]) badPick++; });
      }
      // 최근 푼 문제 피하기
      const ids0 = B.map((b, i) => i).filter(i => B[i][0] === 0).slice(0, 20);
      const all = mgRecs(); all._q = ids0; ls.set('bb_mini', all);
      let hit = 0; for(let k = 0; k < 100; k++) mg2QuizPick().forEach(x => { if(ids0.includes(x.id)) hit++; });
      return { n: B.length, lv, bad, pos, lvc, badPick, hit };
    });
    info.push(`문제 ${r.n}개 (초급 ${r.lv[0]}·중급 ${r.lv[1]}·고급 ${r.lv[2]}), 정답 자리 분포 ${r.pos}`);
    if(r.n < 120) errors.push(`문제가 120개 미만: ${r.n}`);
    if(r.lv.some(x => x < 30)) errors.push(`등급마다 30개 이상이 아님 ${r.lv}`);
    r.bad.forEach(b => errors.push('문제 은행: ' + b));
    if(r.badPick) errors.push(`문제 뽑기가 이상함 ${r.badPick}`);
    const tot = r.pos.reduce((a, b) => a + b, 0); if(r.pos.some(x => x < tot * 0.18)) errors.push(`정답 자리가 고르지 않음 ${r.pos}`);
    if(r.lvc[0] !== 900 || r.lvc[1] !== 1200 || r.lvc[2] !== 900) errors.push(`등급 구성이 3·4·3이 아님 ${r.lvc}`);
    if(r.hit) errors.push(`최근 푼 문제가 다시 나옴 ${r.hit}번`);
    await ctx.close();
  }

  // 시험용 선수 (판 안에서 시계를 보고 누름)
  const autoTgt = page => page.evaluate(() => new Promise(res => {
    const t0 = performance.now(), tick = () => {
      const r = MG2.run; if(!r || performance.now() - t0 > 20000){ res(); return; }
      if((r.stage === 'col' || r.stage === 'row') && performance.now() > r.lock){
        const x = mg2Tri((performance.now() - r.sAt) / r.P + r.off);
        const want = r.stage === 'col' ? (r.goal[0] + 0.5) / 3 : 1 - (r.goal[1] + 0.5) / 3;
        if(Math.abs(x - want) < 0.06) mg2Tap();
      }
      requestAnimationFrame(tick);
    }; tick();
  }));
  const autoFlyCatch = page => page.evaluate(() => new Promise(res => {
    const tick = () => { const r = MG2.run; if(!r){ res(); return; } if(performance.now() >= r.T - 20){ mg2Catch(); res(); } else requestAnimationFrame(tick); }; tick();
  }));
  const flyMoves = async (page, input) => {
    const f = await page.evaluate(() => ({ lc: MG.st.fl.lc, lr: MG.st.fl.lr }));
    const keys = [];
    for(let i = 0; i < Math.abs(f.lc); i++) keys.push(f.lc < 0 ? '4' : '6');
    for(let i = 0; i < Math.abs(f.lr); i++) keys.push(f.lr < 0 ? '8' : '2');
    for(const k of keys){
      if(input === 'key') await page.keyboard.press(k);
      else { const d = { '4':[-1, 0], '6':[1, 0], '8':[0, -1], '2':[0, 1] }[k]; await page.dispatchEvent(`.fy-pad [data-dc="${d[0]}"][data-dr="${d[1]}"]`, 'pointerdown'); }
    }
  };
  const press = async (page, input, n) => {
    if(input === 'key') return page.keyboard.press(String(n));
    const sel = `#sk [data-sk="opt"][data-n="${n}"]`; await page.waitForSelector(sel, { timeout:4000 }); return page.click(sel);
  };
  // 한 판. mode tm·pick, input key·click. perfectPlay면 시험용 선수가 정확히 누름
  const play = async (page, g, mode, input, tag, check) => {
    await page.evaluate(([g, mode]) => { MG.g = g; mgBegin(mode, 'click'); }, [g, mode]);
    let steps = 0, aborted = false;
    for(; steps < 60; steps++){
      const s = await page.evaluate(() => ({ kind: UI.S.kind, phase: MG.st && MG.st.phase, sub: MG.st && MG.st.sub, i: MG.st && MG.st.i }));
      if(s.kind !== 'mg-play'){ errors.push(`${tag}: 놀이 화면이 아님 ${s.kind}`); break; }
      if(check && steps % 3 === 0) await check(`${tag} ${s.phase} ${s.i}`);
      if(s.phase === 'end'){ await page.waitForTimeout(170); await press(page, input, 1); break; }
      if(g === 'quiz'){
        const pick = await page.evaluate(() => { const q = MG.st.q; return { ans: q.ans, i: MG.st.i }; });
        const n = (pick.i < 7 ? pick.ans : (pick.ans + 1) % 4) + 1;   // 7개 맞히고 3개 틀림
        await press(page, input, n); await page.waitForTimeout(170); continue;
      }
      if(g === 'tgt'){
        if(mode === 'tm'){
          await press(page, input, 1);
          await page.waitForFunction(() => !!MG2.run, null, { timeout:4000 });
          if(steps === 2 && input === 'key'){   // 점(.)으로 멈추기
            await page.waitForTimeout(100); await page.keyboard.press('.');
            const ab = await page.evaluate(() => ({ run: !!MG2.run, i: MG.st.i, phase: MG.st.phase }));
            if(ab.run || ab.phase !== 'ready') errors.push(`${tag}: 점(.)으로 멈추지 않음 ${JSON.stringify(ab)}`); aborted = true; await page.waitForTimeout(170); continue;
          }
          await autoTgt(page);
          await page.waitForFunction(() => !MG2.run, null, { timeout:8000 }); await page.waitForTimeout(170);
        } else { if(Math.random() < 0.3) await press(page, input, 5); await press(page, input, 1 + Math.floor(Math.random() * 4)); await page.waitForTimeout(170); }
        continue;
      }
      // 뜬공
      if(mode === 'tm'){
        await press(page, input, 1);
        await page.waitForFunction(() => !!MG2.run, null, { timeout:4000 });
        if(steps === 2 && input === 'key'){ await page.waitForTimeout(100); await page.keyboard.press('.'); aborted = true; await page.waitForTimeout(170); continue; }
        await flyMoves(page, input); await autoFlyCatch(page);
        await page.waitForFunction(() => !MG2.run, null, { timeout:8000 }); await page.waitForTimeout(170);
      } else {
        const lc = await page.evaluate(() => MG.st.fl.lc + 1), lr = await page.evaluate(() => MG.st.fl.lr + 1);
        await press(page, input, Math.random() < 0.7 ? lc + 1 : 1 + Math.floor(Math.random() * 3)); await page.waitForTimeout(170);
        await press(page, input, Math.random() < 0.7 ? lr + 1 : 1 + Math.floor(Math.random() * 3)); await page.waitForTimeout(170);
      }
    }
    await page.waitForFunction(() => UI.S.kind === 'mg-res', null, { timeout:4000 }).catch(() => errors.push(`${tag}: 결과 화면이 나오지 않음`));
    const r = await page.evaluate(() => MG.res && { score: MG.res.score, n: MG.res.log.length, need: MG.res.n, cnt: MG.res.cnt, saved: (JSON.parse(localStorage.getItem('bb_mini') || '{}')[MG.res.g + (MG.res.mode === 'pick' ? '-c' : '')] || {}).best });
    if(!r || r.n !== r.need) errors.push(`${tag}: 결과 수가 맞지 않음 ${JSON.stringify(r)}`);
    else if(r.saved == null || r.saved < r.score) errors.push(`${tag}: 최고 기록이 저장되지 않음 ${JSON.stringify(r)}`);
    if(check) await check(`${tag} 결과`);
    console.log(`${tag}: ${r && r.score}점 ${r && JSON.stringify(r.cnt)}${aborted ? ' (중간에 멈춤 시험)' : ''}`);
    return r;
  };

  /* 2. 화면 보며 하기 */
  for(const [name, w, h] of [['휴대폰', 360, 740], ['큰 휴대폰', 390, 844], ['가로', 844, 390], ['태블릿', 820, 1180]].filter(v => !process.env.M2_ONLY || process.env.M2_ONLY.split(',').includes(v[0]))){
    const tag = `화면(${name})`, { ctx, page } = await open('gfx', w, h, tag);
    await page.evaluate(() => mgOpen('home', 'click')); await page.waitForSelector('.mg-card');
    const nCards = await page.$$eval('.mg-card', e => e.length);
    if(nCards !== 6) errors.push(`${tag}: 목록 카드가 6개가 아님 ${nCards}`);
    await fits(page, `${tag} 목록`); await shot(page, `${name}-목록`);
    for(const [i, g] of [[4, 'tgt'], [5, 'fly'], [6, 'quiz']]){
      await page.click(`.mg-card[data-n="${i}"]`); await page.waitForSelector('.mg-intro');
      await fits(page, `${tag} ${g} 설명`); await shot(page, `${name}-${g}-설명`);
      if(await page.evaluate(() => MG.g) !== g) errors.push(`${tag}: ${g} 카드가 다른 게임으로 감`);
      await page.evaluate(() => go(mgHome, 'click')); await page.waitForSelector('.mg-card');
    }
    let shotDone = {};
    const check = async where => { await fits(page, where); const m = /(tgt|fly|quiz)/.exec(where); if(m && /ready 1|ready 4/.test(where) && !shotDone[m[1] + where]){ shotDone[m[1] + where] = 1; await shot(page, `${name}-${where.replace(/[ :]/g, '_')}`); } };
    for(const g of ['tgt', 'fly', 'quiz']){
      const r = await play(page, g, 'tm', 'click', `${tag} ${g} 소리로`, check);
      if(g === 'tgt' && r && r.score < 60) errors.push(`${tag}: 과녁 완벽한 선수의 점수가 낮음 ${r.score}`);
      if(g === 'fly' && r && (r.cnt.safe || 0) < 6) errors.push(`${tag}: 뜬공 완벽한 선수가 6개 이상 못 잡음 ${JSON.stringify(r.cnt)}`);
      if(g === 'quiz' && r && r.score !== 70) errors.push(`${tag}: 퀴즈 7개 맞힘인데 점수 ${r.score}`);
      if(g !== 'quiz') await play(page, g, 'pick', 'click', `${tag} ${g} 고르기`, check);
    }
    if(!(await page.$('.mg-res'))) errors.push(`${tag}: 결과 그림이 없음`);
    await shot(page, `${name}-결과`);
    await ctx.close();
  }

  /* 3. 소리와 글로 하기: 키보드만으로 */
  {
    const tag = '소리와 글', { ctx, page } = await open('a11y', 390, 844, tag);
    await page.fill('#cmd', '10'); await page.press('#cmd', 'Enter');
    const optsTxt = await page.$$eval('#opts .opt', els => els.map(e => e.textContent).join(' | '));
    ['타격 연습장', '번트 챌린지', '도루 챌린지', '과녁 맞히기', '뜬공 잡기', '야구 상식 퀴즈'].forEach(n => { if(!optsTxt.includes(n)) errors.push(`${tag}: 목록에 ${n}이 없음`); });
    await page.keyboard.press('4');
    const say = await page.$eval('#say', e => e.textContent);
    if(!/왼쪽/.test(say) || !/점수/.test(say) || !/높은 음/.test(say)) errors.push(`${tag}: 과녁 규칙 글이 부족함`);
    await page.keyboard.press('3');
    if(!/들려줍니다/.test(await page.$eval('#say', e => e.textContent))) errors.push(`${tag}: 과녁 소리 들어 보기 안내가 없음`);
    await page.waitForTimeout(300); await page.keyboard.press('4');   // 다른 미니게임 → 목록
    await page.keyboard.press('5');
    if(!/떨어/.test(await page.$eval('#say', e => e.textContent))) errors.push(`${tag}: 뜬공 규칙 글이 부족함`);
    await page.keyboard.press('3');
    await page.waitForTimeout(200);
    // 한 판씩 (키 누르기). 소리 신호는 켜져 있어도 소리 장치가 없는 환경에서 오류가 없는지도 봄
    for(const g of ['tgt', 'fly']) await play(page, g, 'tm', 'key', `${tag} ${g} 소리로`);
    for(const g of ['tgt', 'fly']) await play(page, g, 'pick', 'key', `${tag} ${g} 고르기`);
    const q1 = await play(page, 'quiz', 'tm', 'key', `${tag} quiz`);
    if(!/결과입니다/.test(await page.$eval('#q', e => e.textContent))) errors.push(`${tag}: 결과 질문이 아님`);
    // 퀴즈 한 문제: 질문 글과 보기 번호, 정답 알림 읽기
    await page.evaluate(() => { MG.g = 'quiz'; mgBegin('tm', 'key'); });
    const qq = await page.$eval('#q', e => e.textContent), ops = await page.$$eval('#opts .opt', e => e.map(x => x.textContent));
    if(!/초급/.test(qq) || ops.length < 5) errors.push(`${tag}: 퀴즈 질문·보기 글이 이상함 ${qq} / ${ops.length}`);
    await page.keyboard.press('1'); await page.waitForTimeout(100);
    const live = await page.$eval('#live', e => e.textContent).catch(() => '');
    if(!/정답|아쉽/.test(live) && !/정답|아쉽/.test(await page.$eval('#say', e => e.textContent))) errors.push(`${tag}: 퀴즈 풀이를 읽어 주지 않음`);
    await page.evaluate(() => mgStop());
    await ctx.close();
  }

  /* 4. 기록·평생 기록 */
  {
    const { ctx, page } = await open('a11y', 390, 844, '기록');
    const r = await page.evaluate(() => {
      const st = { g:'tgt', n:10, score:100, maxStreak:10, cnt:{} }; mg2Stats(st);
      mg2Stats({ g:'quiz', n:10, score:100, cnt:{ safe:10 } }); mg2Stats({ g:'fly', n:8, score:96, cnt:{ safe:8 } });
      return JSON.parse(localStorage.getItem('bb_mini'))._t;
    });
    if(r.tgtStreak !== 10 || r.quizPerfect !== 1 || r.flyAll !== 1 || r.quizPlays !== 1) errors.push(`평생 기록이 이상함 ${JSON.stringify(r)}`);
    // 배지 코인: 큰 배지 300 · 옛 배지 100 · 새 배지 50
    const bc = await page.evaluate(() => [badgeCoin({ champ:{}, h1:{}, quiz100:{} }), badgeCoin({ mg1:{}, hr100:{}, tgt10:{} }), BADGES.length]);
    if(bc[0] !== 450 || bc[1] !== 150 || bc[2] !== 50) errors.push(`배지 코인·개수가 이상함 ${bc}`);
    await ctx.close();
  }

  await browser.close(); srv.kill();
  info.forEach(l => console.log(l));
  if(errors.length){ console.log('오류:\n' + [...new Set(errors)].join('\n')); process.exit(1); }
  console.log('오류 없음');
})().catch(e => { console.error(e); process.exit(1); });

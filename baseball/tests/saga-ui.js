// 육성 이야기 화면(브라우저) 시험: 입단식 대화 창 → 이야기 메뉴·특수 능력·시즌 목표·도전 과제·지난 이야기·국가대표와 해외·사람 만나기·히로인 만나기·추억 앨범
// 화면 보며 하기(휴대폰 세로·가로·태블릿)와 소리와 글로 하기에서, 스크립트 오류·화면 밖으로 넘침·글에 undefined/NaN/[object 가 없는지 확인
// 사용법: node baseball/tests/saga-ui.js   (사진: SHOTS=폴더 node baseball/tests/saga-ui.js 이면 휴대폰 세로 화면을 그 폴더에 저장)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..', '..');
const PORT = 8821 + process.pid % 9;
const SHOTS = process.env.SHOTS || '';

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', root], { stdio:'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch();
  const errors = [];
  if(SHOTS) fs.mkdirSync(SHOTS, { recursive:true });
  const BAD = /undefined|NaN|\[object/;

  // 육성 선수를 만들고 첫 화면까지 (이야기 장면을 끄지 않음)
  const startCareer = async (page, view, pit) => {
    await page.goto(`http://localhost:${PORT}/baseball/`); await page.waitForSelector('#opts .opt'); await page.keyboard.press(view);
    await page.evaluate(pit => { LSRC = 'career'; NEWC.name = '시험'; NEWC.pit = pit; NEWC.pos = 'SS'; NEWC.role = 'sp'; NEWC.type = (pit ? PIT_TYPES : BAT_TYPES)[0].key; NEWC.face = 3; NEW.a = TEAMS[1].key; NEW.len = 36; NEW.mode = 'detail'; NEWC.team = NEW.a;
      setLG(careerNew()); leagueNews(LG()); const L = LG(); L.career.money = 5000; L.career.event = null; SG(CR()).scDay = null; saveLeague(); go(careerHome, 'click'); }, !!pit);
  };
  const run = async (name, w, h, view, body) => {
    if(process.env.ONLY && !name.includes(process.env.ONLY)) return;   // 묶음 하나만: ONLY=가로
    const ctx = await browser.newContext({ viewport:{ width:w, height:h }, hasTouch: view === '1' });
    const page = await ctx.newPage(), tag = `${name}(${view === '1' ? '화면' : '소리와 글'})`;
    page.on('pageerror', e => errors.push(`${tag}: ${e.message}`));
    page.on('console', m => { if(m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); });
    try { await body(page, tag); } catch(e){ errors.push(`${tag}: 시험 중단 ${e.message.split('\n')[0]} ${(e.stack.match(/saga-ui.js:\d+/) || [''])[0]}`); }
    await ctx.close();
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const kinds = page => page.evaluate(() => [UI.S.kind || '', !!UI.S.saga, !!UI.S.after]);
  // 화면 하나를 확인: 한 화면에 들어감, 가로로 넘치지 않음, 화면 밖 요소 없음, 글에 빈 값 없음
  const check = async (page, tag, where, need, shot) => {
    await sleep(250);
    const skin = await page.evaluate(() => document.documentElement.classList.contains('skin'));
    const o = await page.evaluate(([skin, need]) => {
      const W = innerWidth, H = innerHeight, bad = [];
      if(skin){
        document.querySelectorAll('#sk *').forEach(e => {
          if(e.closest('[hidden]') || e.closest('.sk-ov') || e.closest('svg') || /vn-ch|vn-ini/.test(String(e.className))) return;   // 서 있는 사람 그림은 일부러 화면 아래로 잘림
          const r = e.getBoundingClientRect(); if(!r.width || !r.height) return;
          const cs = getComputedStyle(e); if(cs.visibility === 'hidden' || cs.display === 'none') return;
          if(r.right > W + 1 || r.bottom > H + 1 || r.left < -1 || r.top < -1) bad.push(`${e.tagName}.${String(e.className).slice(0, 24)} ${Math.round(r.left)},${Math.round(r.top)}-${Math.round(r.right)},${Math.round(r.bottom)}`);
        });
      }
      const b = document.querySelector('#skBody');
      return { mine: !!document.querySelector('.vn-mine, .vn-me'), scroll: skin && b ? (b.scrollHeight > b.clientHeight + 1 || b.classList.contains('scroll')) : false, wide: document.documentElement.scrollWidth > W + 1, bad: bad.slice(0, 3),
        txt: skin ? document.querySelector('#sk').innerText : document.querySelector('#app').innerText, has: need ? !!document.querySelector(need) : true, kind: UI.S.kind || '' };
    }, [skin, need]);
    if(o.mine) errors.push(`${tag} ${where}: 대화 창에 내 선수 얼굴(.vn-mine·.vn-me)이 보임`);   // 사용자 요청: 내 얼굴 동그라미는 없앰
    if(!o.has) errors.push(`${tag} ${where}: ${need} 없음 (${o.kind})`);
    if(o.scroll) errors.push(`${tag} ${where}: 한 화면을 넘침(스크롤)`);
    if(o.wide) errors.push(`${tag} ${where}: 가로로 넘침`);
    if(o.bad.length) errors.push(`${tag} ${where}: 화면 밖 요소 ${o.bad.join(' | ')}`);
    if(BAD.test(o.txt)) errors.push(`${tag} ${where}: 글에 빈 값 ${o.txt.match(BAD)[0]}`);
    if(shot && SHOTS && skin) await page.screenshot({ path: path.join(SHOTS, `${shot}.png`) });
  };
  const optSel = n => `#sk [data-sk="opt"][data-n="${n}"]`;
  // 소리와 글로 하기에서 지금 화면 글(q·note·선택지)에 빈 값이 없는지
  const goTo = (page, expr) => page.evaluate(e => { go(new Function('return ' + e)(), 'click'); }, expr);

  // 장면(대화 창)을 선택지 첫 번째로 끝까지 넘김. 돌려주는 값: 넘긴 장면 수
  const passScenes = async (page, tag, view, shot) => {
    let n = 0;
    for(let i = 0; i < 40; i++){
      const [k, saga] = await kinds(page);
      if(!(k === 'cr-talk' && saga)) break;
      if(view === '1'){
        await page.evaluate(() => document.querySelectorAll('[class*="fx-card"], .fc').forEach(e => e.click()));   // 시즌 결산 창이 떠 있으면 닫음
        await check(page, tag, `이야기 장면 ${n + 1}`, '.vn .vn-box', n === 0 ? shot : '');
        await page.click('.vn-opts .vn-o, .vn-tiles button');
        for(let j = 0; j < 4 && (await kinds(page))[2]; j++) await page.click('.vn-opts .vn-o, .vn-tiles button');   // 결과 화면은 '계속'
      } else {
        await check(page, tag, `이야기 장면 ${n + 1}`, '');
        await page.keyboard.press('1');
        for(let j = 0; j < 4 && (await kinds(page))[0] === 'cr-talk' && (await kinds(page))[2]; j++) await page.keyboard.press('1');
      }
      n++;
    }
    return n;
  };

  const flow = async (page, tag, view, shotOn, pre = '') => {
    const sh = n => shotOn ? pre + n : '';
    // 1. 입단식 이야기 장면
    const n = await passScenes(page, tag, view, sh('talk-intro'));
    if(!n) errors.push(`${tag}: 입단식 이야기 장면이 나오지 않음`);
    if(!(await page.evaluate(() => !!CR().career.sg.st.intro))) errors.push(`${tag}: 입단식 장면이 끝나지 않음`);
    if((await kinds(page))[0] !== 'cr-home') errors.push(`${tag}: 장면 뒤 라커룸으로 돌아오지 않음 (${(await kinds(page))[0]})`);
    // 포인트와 돈을 넉넉히
    await page.evaluate(() => { const s = SG(CR()); s.sp = 30; CR().career.money = 90000; saveLeague(); });
    // 2. 이야기 메뉴 (라커룸 13번)
    await goTo(page, 'sagaMenu'); await check(page, tag, '이야기 메뉴', view === '1' ? '.sgm-c' : '', sh('saga-menu'));
    const menu = await page.evaluate(() => UI.S.opts.map(o => o.t).join('|'));
    if(!/능력치 올리기/.test(menu) || /능력 포인트로 능력치/.test(menu)) errors.push(`${tag}: 이야기 메뉴 이름이 다름: ${menu}`);
    // 특수 능력: 능력 카드에서 배우기
    await goTo(page, '() => skillScreen(0)'); await check(page, tag, '특수 능력 1쪽', view === '1' ? '.sgk-c' : '', sh('saga-skill'));
    const t0 = await page.evaluate(() => [UI.S.title, UI.S.kind]); if(!(view === '1' ? /^특수 능력 배우기$/ : /^특수 능력 배우기 1\/\d쪽$/).test(t0[0])) errors.push(`${tag}: 특수 능력 제목이 다름 ${t0}`);   // 화면 보며 하기는 쪽 넘김이 하나(.pg)뿐이라 제목에 쪽 수가 없음
    if(view === '1' && await page.evaluate(() => [...document.querySelectorAll('.minors .mn')].some(b => /다음 쪽/.test(b.innerText)))) errors.push(`${tag}: 특수 능력 쪽 넘김이 두 겹`);
    const sk0 = await page.evaluate(() => (myP(CR()).sk || []).length);
    if(view === '1') await page.click('.sgk-c.can'); else await page.keyboard.press('1');
    if(await page.evaluate(() => (myP(CR()).sk || []).length) !== sk0 + 1) errors.push(`${tag}: 특수 능력을 배우지 못함`);
    await check(page, tag, '특수 능력 배운 뒤', view === '1' ? '.sgk-h' : '');
    if(await page.evaluate(() => UI.S.opts.some(o => o.n === 8 && !o.hide))){ view === '1' ? await page.click(optSel(8)) : await page.keyboard.press('8'); await check(page, tag, '특수 능력 2쪽', view === '1' ? '.sgk-c' : ''); }
    // 능력 포인트가 모자란 모습과 여섯 개를 다 배운 모습
    await page.evaluate(() => { SG(CR()).sp = 0; go(() => skillScreen(0), 'click'); }); await check(page, tag, '특수 능력(포인트 부족)', view === '1' ? '.sgk-c.lack' : '');
    await page.evaluate(() => { const p = myP(CR()); SKILLS.filter(k => !k.special && skFits(k, p)).forEach(k => { if(!hasSk(p, k.id)) p.sk = [...(p.sk || []), k.id]; }); p.sk = p.sk.slice(0, 6); SG(CR()).sp = 30; go(() => skillScreen(0), 'click'); });
    await check(page, tag, '특수 능력(가득)', view === '1' ? '.sgk-c.full, .sgk-none' : '');
    await page.evaluate(() => { const p = myP(CR()); p.sk = p.sk.slice(0, 2); saveLeague(); });
    // 능력치 올리기
    await goTo(page, 'spTrainScreen'); await check(page, tag, '능력치 올리기', '');
    const sp0 = await page.evaluate(() => SG(CR()).sp); view === '1' ? await page.click(optSel(1)) : await page.keyboard.press('1');
    if(await page.evaluate(() => SG(CR()).sp) !== sp0 - 1) errors.push(`${tag}: 능력치 올리기에서 포인트가 줄지 않음`);
    // 시즌 목표
    await goTo(page, 'goalScreen'); await check(page, tag, '시즌 목표', '');
    // 도전 과제
    await page.evaluate(() => { const s = SG(CR()); s.done = ['h100', 'hr30', 'w1']; go(() => chalScreen(0), 'click'); });
    await check(page, tag, '도전 과제', view === '1' ? '.sgc-r' : '', sh('saga-chal'));
    if(view === '1'){ const ok = await page.$$eval('.sgc-r.ok', e => e.length); if(!ok) errors.push(`${tag}: 도전 과제 달성 표시가 없음`); }
    if(await page.evaluate(() => UI.S.opts.some(o => o.n === 1 && !o.hide))){ view === '1' ? await page.click(optSel(1)) : await page.keyboard.press('1'); await check(page, tag, '도전 과제 2쪽', view === '1' ? '.sgc-r' : ''); }
    // 지난 이야기: 시즌별 연표
    await page.evaluate(() => { const L = CR(), s = SG(L); s.log = []; for(let i = 1; i <= 14; i++) s.log.push({ season: 1 + Math.floor(i / 5), day: i * 7, t: ['입단식 이야기', '서하늘과 처음 만났습니다', '한국시리즈 우승', '연인이 됨', '사람 이야기: 병원의 소년'][i % 5] }); go(() => sgLogScreen(0), 'click'); });
    await check(page, tag, '지난 이야기', view === '1' ? '.tl-h' : '', sh('saga-log'));
    if(await page.evaluate(() => UI.S.opts.some(o => o.n === 1 && !o.hide))){ view === '1' ? await page.click(optSel(1)) : await page.keyboard.press('1'); await check(page, tag, '지난 이야기 2쪽', view === '1' ? '.tl-h' : ''); }
    // 국가대표와 해외 기록: 처음(아무것도 없음) → 기록이 있을 때
    await goTo(page, 'worldScreen'); await check(page, tag, '국가대표·해외(처음)', view === '1' ? '.sgw-h' : '');
    await page.evaluate(() => { const L = CR(), c = L.career, s = SG(L); s.medals = [{ season:2, name:'아시안게임', m:'gold' }, { season:3, name:'세계 야구 클래식', m:'semi' }, { season:4, name:'프리미어 국제 대회', m:'silver' }, { season:5, name:'아시아 야구 선수권 대회', m:'group' }]; s.mil = true;
      c.abT = 1; c.ab = { lg:'us', team:'오스틴 스타즈', season:2, month:6, adapt:50, st:{}, tot:{ g:140, ab:500, h:150, hr:20, rbi:80, sb:5 }, hist:[{ n:1, lg:'미국 메이저리그', team:'오스틴 스타즈', line:'70경기 타율 .290, 10홈런 40타점' }, { n:2, lg:'미국 메이저리그', team:'오스틴 스타즈', line:'70경기 타율 .300, 10홈런 40타점' }] }; go(worldScreen, 'click'); });
    await check(page, tag, '국가대표·해외(기록 있음)', view === '1' ? '.sgw-m' : '', sh('saga-world'));
    await page.evaluate(() => { const c = CR().career; c.abT = 0; delete c.ab; SG(CR()).medals = []; SG(CR()).mil = false; });
    // 3. 사람 만나기: 히로인 만나기 장면 → 이야기 나누기 → 선물 → 데이트 → 추억 앨범
    await page.evaluate(() => { const L = CR(); meet(L, 'sky'); meet(L, 'jiyu'); SG(CR()).scDay = null; saveLeague(); go(careerHome, 'click'); });
    const m = await passScenes(page, tag, view, sh('talk-hero'));
    if(!m) errors.push(`${tag}: 히로인 첫 만남 장면이 나오지 않음`);
    await goTo(page, 'peopleScreen'); await check(page, tag, '사람 만나기', view === '1' ? '.pp-card' : '', sh('saga-people'));
    await page.evaluate(() => { SG(CR()).date = null; go(() => heroMeet('sky'), 'click'); }); await check(page, tag, '히로인 만나기', view === '1' ? '.vn .vn-box' : '', sh('hero-meet'));
    const greet = await page.evaluate(() => UI.S.text); if(/얼굴 보러|누구 덕분/.test(greet)) errors.push(`${tag}: 처음 본 사이인데 연인 같은 인사말: ${greet}`);
    const a0 = await page.evaluate(() => SG(CR()).aff.sky);
    view === '1' ? await page.click(optSel(1)) : await page.keyboard.press('1'); await check(page, tag, '이야기 나누기', '');
    if(await page.evaluate(() => SG(CR()).aff.sky) <= a0) errors.push(`${tag}: 이야기 나누기로 호감도가 오르지 않음`);
    await page.evaluate(() => { SG(CR()).date = null; go(() => heroMeet('sky'), 'click'); });
    view === '1' ? await page.click(optSel(2)) : await page.keyboard.press('2'); await check(page, tag, '선물 고르기', '');
    const money0 = await page.evaluate(() => CR().career.money); view === '1' ? await page.click(optSel(1)) : await page.keyboard.press('1'); await check(page, tag, '선물한 뒤', '');
    if(await page.evaluate(() => CR().career.money) >= money0) errors.push(`${tag}: 선물을 했는데 돈이 줄지 않음`);
    await page.evaluate(() => { const s = SG(CR()); s.date = null; s.aff.sky = 40; go(() => heroMeet('sky'), 'click'); });
    const dateOpt = await page.evaluate(() => { const o = UI.S.opts.find(o => o.n === 3); return o && !o.hide; }); if(!dateOpt) errors.push(`${tag}: 호감도 40인데 데이트 선택지가 없음`);
    const a1 = await page.evaluate(() => SG(CR()).aff.sky); view === '1' ? await page.click(optSel(3)) : await page.keyboard.press('3'); await check(page, tag, '데이트', '', sh('hero-date'));
    if(await page.evaluate(() => SG(CR()).aff.sky) <= a1) errors.push(`${tag}: 데이트로 호감도가 오르지 않음`);
    // 호감도 단계별 인사말이 달라지는지
    const tiers = await page.evaluate(() => { const L = CR(), s = SG(L), out = []; [0, 20, 40, 60].forEach(a => { s.aff.sky = a; out.push(hTier(s, 'sky') + ':' + hMsgs(s, 'sky').length); }); s.lover = 'sky'; out.push(hTier(s, 'sky')); s.married = 'sky'; out.push(hTier(s, 'sky')); delete s.married; delete s.lover; return out.join(); });
    if(!/^0:\d+,1:\d+,2:\d+,3:\d+,4,5$/.test(tiers)) errors.push(`${tag}: 인사말 단계가 이상함 ${tiers}`);
    // 추억 앨범
    await page.evaluate(() => { const s = SG(CR()); s.aff.sky = 60; s.cg = { sky:['meet', 'love'] }; s.date = null; go(() => heroMeet('sky'), 'click'); });
    view === '1' ? await page.click(optSel(6)) : await page.keyboard.press('6'); await check(page, tag, '추억 앨범', view === '1' ? '.vn' : '', sh('hero-album'));
    if(view === '1' && !(await page.evaluate(() => UI.S.album))) errors.push(`${tag}: 추억 앨범이 열리지 않음`);
    await page.evaluate(() => go(() => heroAlbum('sky', 1), 'click')); await check(page, tag, '추억 앨범 2번째', view === '1' ? '.vn' : '');

    // 4. 새 이야기: 새 인물(그림이 없으면 이름 첫 글자 동그라미) · 그날의 일(방송 출연) · 새 사람 이야기 · 결혼 뒤 가족(메뉴·가족 화면·아이 탄생 장면)
    for(const who of ['dad', 'anchor', 'pd', 'mental', 'hurtmate', 'rivalp', 'kid1', 'kid2']){
      await page.evaluate(w => go(() => { const P = PEOPLE[w]; return { kind:'cr-talk', saga:true, who:w, whoName:P.n, ini:P.ini, iniCol:P.col, bg: w === 'kid2' ? 'little' : w === 'dad' ? 'hometown' : w === 'hurtmate' ? 'ward' : w === 'anchor' || w === 'pd' ? 'studio' : null, title:'새 인물 시험', text:`${P.n}가 말을 겁니다.`, more:['시험 장면입니다.'], q:`${P.n}가 말을 겁니다. 시험 장면입니다.`, opts:[{ n:1, t:'확인', act: v => go(careerHome, v) }] }; }, 'click'), who);
      await check(page, tag, `새 인물 ${who}`, view === '1' ? '.vn .vn-ch' : '', who === 'dad' || who === 'kid1' ? sh('newppl-' + who) : '');
    }
    await page.evaluate(() => { const L = CR(), c = life(L); c.fame = 60; c.event = 'tvnews'; saveLeague(); go(eventScreen, 'click'); });
    await check(page, tag, '방송 출연 이벤트', view === '1' ? '.vn .vn-box' : '', sh('event-tvnews'));
    if(view === '1'){ const bgs = await page.evaluate(() => getComputedStyle(document.querySelector('.vn')).backgroundImage); if(!/sc-(press|studio)\.jpg/.test(bgs)) errors.push(`${tag}: 방송 이벤트 배경이 없음 ${bgs}`); }
    view === '1' ? await page.click('.vn-opts .vn-o, .vn-tiles button') : await page.keyboard.press('1');
    for(let j = 0; j < 4 && (await kinds(page))[0] === 'cr-talk' && (await kinds(page))[2]; j++) view === '1' ? await page.click('.vn-opts .vn-o, .vn-tiles button') : await page.keyboard.press('1');
    await page.evaluate(() => { const L = CR(); const s = SG(L); s.ch = {}; s.ch.dad = { step:0, at:0, f:{}, wait:1 }; sgQ(L, { t:'chain', id:'dad' }); SG(CR()).scDay = null; saveLeague(); go(careerHome, 'click'); });
    await check(page, tag, '새 사람 이야기(아버지)', view === '1' ? '.vn .vn-box' : '', sh('chain-dad'));
    await passScenes(page, tag, view, '');
    await page.evaluate(() => { const L = CR(), s = SG(L); s.ch = {}; s.q = []; saveLeague(); });
    // 결혼 전에는 가족 단추가 없고, 결혼하면 생김
    await goTo(page, 'sagaMenu'); if(await page.evaluate(() => UI.S.opts.some(o => o.sgi === 'family' && !o.hide))) errors.push(`${tag}: 결혼 전인데 가족 단추가 있음`);
    await page.evaluate(() => { const L = CR(), s = SG(L); meet(L, 'jiyu'); s.q = []; s.aff.jiyu = 100; s.lover = s.married = 'jiyu'; s.fam = { at:L.season, kids:[{ name:'다온', born:L.season }], seen:{ newly:L.season, anniv:L.season } }; L.season += 2; saveLeague(); go(sagaMenu, 'click'); });
    await check(page, tag, '이야기 메뉴(가족 단추)', view === '1' ? '.sgm-c' : '', sh('saga-family-menu'));
    if(!(await page.evaluate(() => UI.S.opts.some(o => o.sgi === 'family' && !o.hide)))) errors.push(`${tag}: 결혼했는데 가족 단추가 없음`);
    const nMenu = await page.evaluate(() => UI.S.opts.filter(o => !o.hide && o.sgi).length); if(nMenu !== 8) errors.push(`${tag}: 이야기 메뉴 단추가 ${nMenu}개`);
    await goTo(page, 'familyScreen'); await check(page, tag, '가족 화면', view === '1' ? '.sgf-card' : '', sh('saga-family'));
    const ftxt = await page.evaluate(() => UI.S.q); if(!/다온/.test(ftxt) || !/한지유/.test(ftxt)) errors.push(`${tag}: 가족 소식 글이 이상함: ${ftxt}`);
    // 아이 탄생 장면: 이름 고르기
    await page.evaluate(() => { const L = CR(), s = SG(L), f = s.fam; f.kids = []; f.seen = { newly:1, anniv:1 }; s.q = []; sgQ(L, { t:'fam', id:'baby' }); f.seen.baby = L.season; SG(CR()).scDay = null; saveLeague(); go(careerHome, 'click'); });
    await check(page, tag, '아이 탄생 장면', view === '1' ? '.vn .vn-box' : '', sh('talk-baby'));
    if(view === '1' && !(await page.evaluate(() => !!document.querySelector('.vn-cg img[src*="cg-jiyu-baby"]')))) errors.push(`${tag}: 아이 탄생 일러스트가 나오지 않음`);
    const nb = await page.evaluate(() => UI.S.opts.length); if(nb < 4) errors.push(`${tag}: 아이 이름 고르기 선택지가 ${nb}개`);
    view === '1' ? await page.click('.vn-opts .vn-o, .vn-tiles button') : await page.keyboard.press('1');
    for(let j = 0; j < 4 && (await kinds(page))[0] === 'cr-talk' && (await kinds(page))[2]; j++) view === '1' ? await page.click('.vn-opts .vn-o, .vn-tiles button') : await page.keyboard.press('1');
    if(!(await page.evaluate(() => (SG(CR()).cg.jiyu || []).includes('baby')))) errors.push(`${tag}: 아이 탄생 일러스트 기록이 앨범에 없음`);
    // 리틀야구 입단 장면 일러스트(cg-jiyu-little)와 민서연 아이 탄생 일러스트(cg-seo-baby)
    await page.evaluate(() => { const L = CR(), s = SG(L); s.q = []; s.fam.seen.little = L.season; sgQ(L, { t:'fam', id:'little' }); SG(CR()).scDay = null; saveLeague(); go(careerHome, 'click'); });
    await check(page, tag, '리틀야구 입단 장면', view === '1' ? '.vn .vn-box' : '', sh('talk-little'));
    if(view === '1' && !(await page.evaluate(() => !!document.querySelector('.vn-cg img[src*="cg-jiyu-little"]')))) errors.push(`${tag}: 리틀야구 일러스트가 나오지 않음`);
    await passScenes(page, tag, view, '');
    if(!(await page.evaluate(() => (SG(CR()).cg.jiyu || []).includes('little')))) errors.push(`${tag}: 리틀야구 일러스트 기록이 앨범에 없음`);
    if(await page.evaluate(() => SG(CR()).fam.kids.length) !== 1) errors.push(`${tag}: 아이가 태어나지 않음`);
    // 경기장 장면(가족 일러스트 cg-*-family)
    await page.evaluate(() => { const L = CR(), s = SG(L); s.q = []; s.fam.seen.stadium = L.season; sgQ(L, { t:'fam', id:'stadium' }); SG(CR()).scDay = null; saveLeague(); go(careerHome, 'click'); });
    await check(page, tag, '가족 경기장 장면', view === '1' ? '.vn .vn-box' : '', sh('talk-stadium'));
    if(view === '1' && !(await page.evaluate(() => !!document.querySelector('.vn-cg img')))) errors.push(`${tag}: 가족 일러스트가 나오지 않음`);
    await passScenes(page, tag, view, '');
    if(!(await page.evaluate(() => (SG(CR()).cg.jiyu || []).includes('family')))) errors.push(`${tag}: 가족 일러스트 기록이 앨범에 없음`);
    await page.evaluate(() => { const s = SG(CR()); s.date = null; go(() => heroMeet('jiyu'), 'click'); }); await check(page, tag, '아내 만나기(추억 앨범 단추)', view === '1' ? '.vn .vn-box' : '');
    await goTo(page, 'careerHome'); await check(page, tag, '다시 라커룸', '');
    // 5. 야구 재단·아버지 가게·아이와 보내기 → 은퇴 엔딩 장면 → 선수 생활 카드 (두 보는 방식 모두)
    await page.evaluate(() => { const L = CR(), c = life(L), s = SG(L); c.money = 60000; c.fame = 80; s.q = []; s.date = null; saveLeague(); go(() => foundScreen(), 'click'); });
    await check(page, tag, '야구 재단 화면', view === '1' ? '' : '', sh('found-screen'));
    if(!(await page.evaluate(() => UI.S.kind === 'sg-found' && UI.S.opts.filter(o => !o.hide && o.n < 9).length >= 1 && UI.S.opts.some(o => o.n === 9)))) errors.push(`${tag}: 야구 재단 화면의 단추가 부족함`);
    await page.evaluate(() => foundDo(CR(), 0, 'click'));
    await check(page, tag, '재단 장학금 장면', view === '1' ? '.vn .vn-box' : '', sh('found-scene'));
    if(!(await page.evaluate(() => UI.S.kind === 'cr-talk'))) errors.push(`${tag}: 재단 장면이 대화 창이 아님`);
    for(let j = 0; j < 4 && (await kinds(page))[0] === 'cr-talk'; j++) view === '1' ? await page.click('.vn-opts .vn-o, .vn-tiles button') : await page.keyboard.press('1');
    if(await page.evaluate(() => fdOf(CR()).tier) !== 1) errors.push(`${tag}: 재단 1단계가 기록되지 않음`);
    await page.evaluate(() => dadShopDo(CR(), 'click')); await check(page, tag, '아버지 가게 장면', view === '1' ? '.vn .vn-box' : '', sh('dadshop-scene'));
    for(let j = 0; j < 4 && (await kinds(page))[0] === 'cr-talk'; j++) view === '1' ? await page.click('.vn-opts .vn-o, .vn-tiles button') : await page.keyboard.press('1');
    await goTo(page, 'kidScreen'); await check(page, tag, '아이와 보내기 화면', view === '1' ? '' : '', sh('kid-screen'));
    await page.evaluate(() => { const L = CR(), c = life(L); c.money = 30000; saveLeague(); });
    // 도시 안 사무실 「야구 재단과 큰 선물」 단추
    await goTo(page, "() => visitScreen('office')").catch(() => {});
    await page.evaluate(() => go(careerHome, 'click'));
    // 은퇴: 장면이 차례로 나오고 건너뛰기가 있고 마지막에 선수 생활 카드
    await page.evaluate(() => { const L = CR(); SG(L).q = []; careerRetire('click', '시험 은퇴'); });
    let ns = 0;
    for(let i = 0; i < 20; i++){
      const k = await page.evaluate(() => [UI.S.kind, !!UI.S.saga, UI.S.opts.some(o => /건너뛰고/.test(o.t) && !o.hide)]);
      if(k[0] !== 'cr-talk') break;
      await check(page, tag, `은퇴 엔딩 장면 ${ns + 1}`, view === '1' ? '.vn .vn-box' : '', ns === 0 ? sh('end-1') : ns === 4 ? sh('end-5') : ns === 8 ? sh('end-9') : '');
      if(ns === 0 && !k[2]) errors.push(`${tag}: 은퇴 엔딩에 건너뛰기가 없음`);
      view === '1' ? await page.click('.vn-opts .vn-o, .vn-tiles button') : await page.keyboard.press('1'); ns++;
    }
    if(ns < 4) errors.push(`${tag}: 은퇴 엔딩 장면이 ${ns}개뿐`);
    if(await page.evaluate(() => UI.S.kind) !== 'cr-end') errors.push(`${tag}: 은퇴 엔딩 끝에 선수 생활 카드가 없음 (${await page.evaluate(() => UI.S.kind)})`);
    await check(page, tag, '선수 생활 카드', view === '1' ? '.lock.info.end' : '', sh('end-card'));
    // 건너뛰기: 처음부터 다시 보고 건너뛰면 바로 카드
    await page.evaluate(() => go(() => retireScene(0), 'click'));
    if(view === '1'){ const sk = await page.$('.vn-opts .vn-o:has-text("건너뛰고")'); if(sk) await sk.click(); } else { const n = await page.evaluate(() => UI.S.opts.find(o => /건너뛰고/.test(o.t) && !o.hide).n); await page.keyboard.press(String(n)); }
    if(await page.evaluate(() => UI.S.kind) !== 'cr-end') errors.push(`${tag}: 건너뛰기를 눌러도 카드로 가지 않음`);
    await goTo(page, 'careerHome'); await check(page, tag, '은퇴 뒤 첫 화면', '', sh('retired-home'));
    if(!(await page.evaluate(() => careerHome().opts.some(o => o.key === 'endsc')))) errors.push(`${tag}: 은퇴 뒤 첫 화면에 은퇴식 다시 보기가 없음`);
  };

  for(const [name, w, h] of [['휴대폰 세로', 390, 844], ['휴대폰 가로', 844, 390], ['태블릿', 1024, 768], ['작은 휴대폰', 375, 667]])
    await run(name, w, h, '1', async (page, tag) => { await startCareer(page, '1', name === '휴대폰 가로'); await flow(page, tag, '1', name === '휴대폰 세로' || !!process.env.SHOTS_ALL, name === '휴대폰 세로' ? '' : name + '-'); console.log(`${tag}: 이야기 화면 확인 끝`); });
  // 새 아이콘 묶음(icons-skill1·icons-skill2·icons-saga)이 img/index.json에 적히고 불러와지면 그림 아이콘으로 바뀌는지 (파일은 가짜 그림으로 대신 내줌)
  await run('새 아이콘 연결', 390, 844, '1', async (page, tag) => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    await page.route('**/img/index.json', async r => { const j = await (await r.fetch()).json(); Object.assign(j, { 'icons-skill1':{ w:128, h:128, n:4, rows:4 }, 'icons-skill2':{ w:128, h:128, n:4, rows:4 }, 'icons-saga':{ w:128, h:128, n:3, rows:3 } }); r.fulfill({ json: j }); });
    await page.route(/icons-(skill1|skill2|saga)\.png/, r => r.fulfill({ body: png, contentType:'image/png' }));
    await startCareer(page, '1', false); await passScenes(page, tag, '1', '');
    await page.evaluate(() => { SG(CR()).sp = 30; go(sagaMenu, 'click'); }); await page.waitForSelector('.sgm-c .sico');
    await goTo(page, '() => skillScreen(0)'); await page.waitForSelector('.sgk-c .sico'); await check(page, tag, '특수 능력(그림 아이콘)', '.sgk-c .sico');
  });

  // 새 그림(인물 시트 cr-people4, 배경 sc-home, 가족 일러스트)이 img/index.json에 적히고 불러와지면 그림으로 바뀌는지 (가짜 그림)
  await run('새 그림 연결', 390, 844, '1', async (page, tag) => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    await page.route('**/img/index.json', async r => { const j = await (await r.fetch()).json(); Object.assign(j, { 'cr-people4':{ w:39, h:60, n:4, rows:2, scale:4 }, 'sc-home':{ w:506, h:1024, n:1, rows:1 }, 'sc-hometown':{ w:506, h:1024, n:1, rows:1 }, 'cg-jiyu-family':{ w:512, h:768, n:1, rows:1 } }); r.fulfill({ json: j }); });
    await page.route(/(cr-people4\.png|sc-home\.jpg|sc-hometown\.jpg|cg-jiyu-family\.jpg)/, r => r.fulfill({ body: png, contentType: /jpg/.test(r.request().url()) ? 'image/jpeg' : 'image/png' }));
    await startCareer(page, '1', false); await passScenes(page, tag, '1', ''); await sleep(500);
    await page.evaluate(() => go(() => ({ kind:'cr-talk', saga:true, who:'dad', whoName:'아버지', ini:'아', iniCol:'#8a6d3b', bg:'hometown', title:'시험', text:'왔구나.', more:[], q:'왔구나.', opts:[{ n:1, t:'확인', act: v => go(careerHome, v) }] }), 'click'));
    await sleep(400);
    const o = await page.evaluate(() => ({ ch: !!document.querySelector('.vn-ch'), ini: !!document.querySelector('.vn-ini'), bg: getComputedStyle(document.querySelector('.vn')).backgroundImage }));
    if(!o.ch || o.ini) errors.push(`${tag}: 인물 그림이 연결되지 않음 ${JSON.stringify(o)}`);
    if(!/sc-hometown\.jpg/.test(o.bg)) errors.push(`${tag}: 고향 배경이 연결되지 않음 ${o.bg}`);
    await page.evaluate(() => { const L = CR(), s = SG(L); meet(L, 'jiyu'); s.q = []; s.lover = s.married = 'jiyu'; s.fam = { at:1, kids:[{ name:'다온', born:1 }], seen:{} }; L.season = 4; sgQ(L, { t:'fam', id:'stadium' }); go(careerHome, 'click'); });
    await sleep(400);
    if(!(await page.evaluate(() => !!document.querySelector('.vn-cg img')))) errors.push(`${tag}: 가족 일러스트가 연결되지 않음`);
  });
  await run('소리와 글', 390, 844, '2', async (page, tag) => { await startCareer(page, '2', false); await flow(page, tag, '2', false); console.log(`${tag}: 이야기 화면 확인 끝`); });

  await browser.close(); srv.kill();
  if(errors.length){ console.log('오류:\n' + [...new Set(errors)].join('\n')); process.exit(1); }
  console.log('이야기 화면 시험 통과');
})().catch(e => { console.error(e); process.exit(1); });

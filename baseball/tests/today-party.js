// 모임 대회 계산 시험 (tests/today.js가 부름)
module.exports = ({ run, ok, play }) => {
  run(`var loadSaved = () => null, saveSet = () => {}, applySet = () => {}; function setView(v){ SET.view = v; SET.voice = v === 'gfx' ? 'off' : 'sr'; SET.crowd = v === 'gfx'; SET.cast = true; }`);
  for(const kind of [0, 1, 2]) for(const n of [2, 3, 5, 8]) for(const team of [false, true]){
    run(`ls.set('bb_party', ptNew({ kind:${kind}, team:${team}, ps: Array.from({ length:${n} }, (_, i) => ({ n:'사람' + i, m:'gfx', d:i % 3 })) }))`);
    const rounds = run('ptLoad().defs.length'); ok(new Set(run(`ptLoad().defs.map(x => x.join())`)).size === rounds, '승부 상황이 겹침');
    const today = run(`[0, 1, 2].map(k => tdDayDef(tdToday(), k).id)`); ok(!run(`ptLoad().defs.map(x => 'td-' + x.join('-'))`).some(x => today.includes(x)), '오늘의 승부 상황이 나옴');
    const sum = Array(n).fill(0), seen = Array.from({ length:rounds }, () => new Set()); let guard = 0;
    while(run('ptLoad()') && guard++ < 100){
      const t = run('ptTurn(ptLoad())'), P = run('ptLoad()'), v = play(run('ptDef')(P, t.r), P.ps[t.p].d, run('tdHash')(`${P.seed}/${t.r}/${t.p}`), { m:'party', d:'20270102', k:t.r, pid:P.seed, i:P.i, name:P.ps[t.p].n, title:'모임', short:'차례' }).v;
      ok(!seen[t.r].has(t.p), '한 승부에 두 번 함'); seen[t.r].add(t.p); sum[t.p] += v;
    }
    ok(guard === n * rounds && seen.every(s => s.size === n), `차례 수 ${guard} ≠ ${n * rounds}`);
    const R = run(`ptRank(ls.get('bb_party_last'))`); ok(R.every(x => x.v === sum[x.i]), '합계 다름'); ok(R.every((x, i) => !i || R[i - 1].v >= x.v) && R[0].r === 1, '순위 차례');
    const T = run(`ptTeams(ls.get('bb_party_last'))`); ok(T[0].c + T[1].c === n, '팀 사람 수');
    ok(!/undefined|NaN/.test(run(`ptShareText(ls.get('bb_party_last'))`)), '보내는 글');
  }
  // 화면 방식: 기기 주인의 설정으로 꼭 돌아옴
  for(const o of [{ view:'gfx', voice:'off', crowd:false, cast:false }, { view:'a11y', voice:'sr', crowd:false, cast:true }, { view:'a11y', voice:'tts', crowd:false, cast:true }]){
    run(`Object.assign(SET, ${JSON.stringify(o)})`);
    const got = ['rec', 'gfx', 'sr', 'gfx', 'rec'].map(m => { run(`ptApply('${m}')`); return [m, run('SET.view'), run('SET.voice')]; });
    ok(got.every(([m, v, s]) => m === 'gfx' ? v === 'gfx' && s === 'off' : v === 'a11y' && (m === 'rec' ? s === 'rec' : s === (o.voice === 'tts' ? 'tts' : 'sr'))), '방식 바꾸기 ' + JSON.stringify([o, got]));
    run('ptRestore()'); ok(['view', 'voice', 'crowd', 'cast'].every(k => run('SET')[k] === o[k]), '원래 방식으로 돌아오지 않음 ' + JSON.stringify(o)); ok(run('ptRestore()') === false, '두 번 되돌림');
  }
};

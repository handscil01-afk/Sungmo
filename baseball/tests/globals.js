// 여러 js 파일이 전역 이름을 겹쳐 쓰는지 확인 (const·let이 겹치면 뒤 파일이 통째로 안 돌고, function이 겹치면 조용히 덮임)
// 사용법: node baseball/tests/globals.js   (일부러 다시 정의하는 것은 줄에 "덮어씀" 주석)
const fs = require('fs'), path = require('path'), js = path.join(__dirname, '..', 'js');
const order = [...fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').matchAll(/<script src="js\/([\w-]+\.js)"/g)].map(m => m[1]);
const seen = {}; let bad = 0;
order.forEach(f => fs.readFileSync(path.join(js, f), 'utf8').split('\n').forEach((l, i) => {
  if(/덮어씀/.test(l)) return;
  const m = /^(?:async )?(?:function\*?|const|let|var|class) ([A-Za-z_$][\w$]*)/.exec(l); if(!m) return;
  const names = [m[1]]; if(/^(const|let) /.test(l)) for(const x of l.matchAll(/, ([A-Za-z_$][\w$]*) = [^=>]/g)) if(!/[({\[]/.test(l.slice(0, x.index))) names.push(x[1]);
  names.forEach(n => { if(seen[n] && seen[n][0] !== f){ bad++; console.log(`겹침 ${n}: ${seen[n].join(':')} · ${f}:${i + 1}`); } else seen[n] = [f, i + 1]; });
}));
const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
order.forEach(f => { if(!sw.includes(`./js/${f}`)){ bad++; console.log('sw.js 목록에 없음:', f); } });
console.log(bad ? `문제 ${bad}개` : `전역 이름 ${Object.keys(seen).length}개 겹침 없음`); process.exit(bad ? 1 : 0);

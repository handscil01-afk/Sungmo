const CACHE = 'baseball-v266';
// 배경음악(bgm/*.mp3, 한 곡 2.6MB)과 응원가 조각(bgm/song-*.mp3, 모두 4.8MB)은 미리 받지 않고 처음 틀 때 받아 따로 저장: 게임이 새 판이 되어도 다시 받지 않음. 노래를 바꾸면 이 이름을 올림
const BGM = 'baseball-bgm-1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './css/app.css', './css/skin.css', './css/skin-rank.css', './css/skin-club.css', './css/skin-years.css', './css/skin-pick.css', './css/skin-polish.css', './css/skin-tower.css', './css/skin-town.css', './css/skin-mini2.css', './css/skin-scene.css', './css/skin-radio.css', './css/skin-today.css', './css/skin-trade.css', './css/skin-duo.css', './css/skin-mini.css', './css/skin-show.css', './css/skin-awards.css', './css/skin-daily.css', './css/skin-ui.css', './css/skin-card.css', './img/index.json', './img/card-batter.webp', './img/grade-letters.webp', './img/coin.webp', './img/card-back.webp', './img/pack-one.webp', './img/pack-ten.webp', './img/pack-pos.webp', './img/pack-gift.webp', './img/pack-season.webp', './img/pack-seasonyr.webp', './img/pack-legend.webp', './img/tower-emb.webp', './img/bg-club.webp', './img/bg-draw.webp', './img/bg-market.webp', './img/card-pitcher.webp', ...['bg-pitch', 'bg-field', 'fld-def', 'run-s', 'run-fb', 'pitcher', 'batter', 'catcher', 'fielder', 'banners', 'banners2', 'umpire', 'umpire-s', 'runner', 'tv', 'fielder2', 'runner-s', 'fielder-set', 'run-g', 'run-b', 'slide', 'run-f', 'run-k', 'icons', 'icons2', 'bg-pitch-n', 'bg-field-n', 'emblems', 'faces', 'icons-menu', 'icons-play', 'awards', 'items', 'banners3', 'logo', 'hero', 'cr-town', 'icons-train', 'cr-parts', 'trophies', 'badges', 'cr-cabinet', 'cr-award', 'weather', 'wbands', 'cutin', 'mg-cards', 'mg-machine', 'pitcher-pick', 'steal-cut', 'cr-people3', 'hero-full', 'icons-op', 'icons-life', 'cr-people4', 'icons-skill1', 'icons-skill2', 'icons-saga', 'cr-heroes2', 'cr-people5', 'cr-people6', 'cr-people7', 'cr-kids', 'cr-train2', 'cr-me2', 'cr-life2', 'cr-props2', 'icons-ui', 'icons-ext'].map(n => './img/' + n + '.png'),
  './js/util.js', './js/data.js', './js/engine.js', './js/playsim.js', './js/timeline.js', './js/ai.js', './js/league.js', './js/speech.js', './js/caster.js', './js/cheer.js', './js/guide.js', './js/shell.js', './js/ui.js', './js/gfx.js', './js/net.js', './js/voice.js', './js/game.js', './js/manager.js', './js/league-ui.js', './js/office.js', './js/office-ui.js', './js/allstar.js', './js/career-grow.js', './js/career.js', './js/career-life.js', './js/career-story.js', './js/career-trust.js', './js/career-saga.js', './js/career-saga2.js', './js/career-end.js', './js/career-saga-extra.js', './js/online.js', './js/net-team.js', './js/kbo-data.js', './js/kbo-history.js', './js/kbo-legend.js', './js/club.js', './js/club-ui.js', './js/club-tower.js', './js/club-quest.js', './js/club-dex.js', './js/club-years.js', './js/club-town.js', './js/club-trade.js', './js/net-rank.js', './js/account.js', './js/cloud.js', './js/rank.js', './js/center.js', './js/setup.js', './js/skin.js', './js/skin-career.js', './js/skin-fx.js', './js/look.js', './js/skin-setup.js', './js/skin-hub.js', './js/skin-rank.js', './js/skin-club.js', './js/skin-pick.js', './js/mini.js', './js/mini2.js', './js/skin-mini.js', './js/cutin.js', './js/cine.js', './js/weather.js', './js/highlights.js', './js/badges.js', './js/awards-show.js', './js/skin-awards.js', './js/scene.js', './js/today-data.js', './js/today.js', './js/party.js', './js/brief.js', './js/result.js', './js/radio-plan.js', './js/radio-mix.js', './js/radio.js', './js/duo.js', './js/league-story.js', './js/skin-polish.js', './js/daily.js', './js/paper.js', './js/h2h.js', './js/skin-daily.js', './js/bgm.js', './js/app.js',
  './vendor/jua-subset.woff2', './vendor/firebase-app.js', './vendor/firebase-auth.js', './vendor/firebase-database.js',
  ...['pitch', 'ball', 'strike', 'whiff-p', 'whiff-p2', 'whiff-n', 'whiff-n2', 'whiff-c', 'whiff-c2', 'bat-b1', 'bat-b2', 'bat-f1', 'bat-f2', 'bat-f3', 'bat-w1', 'bat-w2', 'bat-w3', 'bat-n1', 'bat-n2', 'bat-n3', 'bat-g1', 'bat-g2', 'bat-g3', 'bat-s1', 'bat-s2', 'bat-s3', 'bat-h1', 'bat-h2', 'bat-h3', 'foul', 'hit', 'double', 'triple', 'homer', 'out', 'strikeout', 'change', 'batter', 'atbat', 'pitcher', 'mound', 'organ', 'amb1', 'amb2', 'amb3', 'amb4', 'swell1', 'swell2', 'cheer1', 'cheer2', 'hit-nb', 'double-nb', 'triple-nb', 'foul-nb', 'out-nb',
    'st-score', 'st-out', 'roar', 'groan', 'clap', 'mitt1', 'mitt2', 'glove1', 'glove2', 'glove3', 'scoop1', 'scoop2'].map(n => './sfx/' + n + '.mp3')];
// 육성 이야기 장면 배경(sc-*.jpg)과 히로인 일러스트(cg-*.jpg, 약 1.5MB)는 핵심 목록에서 빼고 따로 저장: 한 장이 없거나 실패해도 설치는 계속
// (새 그림이 생기면 이 목록에 이름을 더함. 처음 볼 때 인터넷이 없으면 그림만 빠지고 글·대화는 그대로 나옴)
const IMG = c => Promise.all([
  ...['sc-cafe', 'sc-park', 'sc-wedding', 'sc-nation', 'sc-abroad', 'sc-press', 'sc-home', 'sc-studio', 'sc-hall', 'sc-hometown', 'sc-little', 'sc-ward', 'sc-locker', 'sc-office', 'sc-camp', 'sc-stage', 'sc-beach', 'sc-airport',
    'sc-party', 'sc-school', 'sc-zoo', 'sc-campfire', 'sc-campfire2', 'sc-themepark', 'sc-forest', 'sc-farm', 'sc-onsen', 'sc-laundry', 'sc-canteen', 'sc-bus',
    'bg-locker', 'bg-office', 'bg-stage', 'bg-camp', 'cs-cage', 'cs-gym', 'cs-track', 'cs-bullpen', 'cs-room', 'cs-rehab', 'cs-shop', 'cs-fansign',
    'bld-office', 'bld-shop', 'bld-academy', 'bld-cage', 'bld-hospital', 'bld-house', 'bld-plaza', 'bld-airport'].map(n => './img/' + n + '.jpg'),
  ...['win', 'up', 'wo', 'retire'].map(n => './vid/' + n + '.jpg'),   // 큰 장면 영상의 멈춘 그림 (영상 mp4는 처음 볼 때 받음)
  ...['sky', 'chae', 'jiyu', 'seo'].flatMap(h => ['meet', 'love', 'all', 'family', 'baby', 'little'].map(k => `./img/cg-${h}-${k}.jpg`))].map(u => c.add(u).catch(() => {})));
// 응원(하나에 두 판, 모두 약 6MB)도 따로 저장: 일부가 실패해도 설치는 계속. 경기 중에는 부를 것만 그때그때 풀어 씀 (cheer.js cheerStock)
const CHEERS = c => Promise.all(['ch-atk1', 'ch-atk2', 'ch-atk3', 'ch-atk4', 'ch-atk5', 'ch-atk6', 'ch-atk7', 'ch-atk8', 'ch-atk9', 'ch-rally1', 'ch-rally2', 'ch-rally3', 'ch-rally4', 'ch-rally5', 'ch-def1', 'ch-def2', 'ch-def3', 'ch-def4', 'ch-def5', 'ch-k2', 'ch-two2', 'ch-two3']
  .flatMap(n => [n, n + 'b']).map(n => c.add('./sfx/' + n + '.mp3').catch(() => {})));
// 중계 음성 조각은 voice/index.json에 적힌 것을 함께 저장 (없거나 실패해도 설치는 계속)
const VOICE = c => fetch('./voice/index.json').then(r => r.json()).then(j => {
  const names = (j.made || []).map(n => './voice/' + n + '.mp3');
  // 해설 스타일 녹음(voice/<스타일>/아이디[-번호].mp3)도 함께 저장
  Object.entries(j.styles || {}).forEach(([s, m]) => Object.entries(m).forEach(([id, n]) => { for(let k = 1; k <= n; k++) names.push(`./voice/${s}/${k === 1 ? id : id + '-' + k}.mp3`); }));
  // 녹음한 안내 목소리(voice/guide/아이디.mp3, 약 13MB)는 미리 받지 않음: 읽어 주기를 '녹음한 안내 목소리'로 쓰는 기기만 처음 누를 때 받고(guide.js guidePreload), 아래 fetch에서 저장됨
  return c.addAll(names.concat('./voice/index.json', './voice/guide-lines.json', './voice/radio.json'));
}).catch(() => {});
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).then(() => IMG(c)).then(() => CHEERS(c)).then(() => VOICE(c))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== BGM).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if(req.method !== 'GET') return;
  const url = new URL(req.url);
  // 앱 화면은 인터넷이 되면 항상 새 버전을, 안 되면 저장해 둔 버전을 씀
  if(req.mode === 'navigate'){
    e.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', cp)); return r; })
      .catch(() => caches.match('./index.html').then(r => r || caches.match('./'))));
    return;
  }
  // 앱 파일(css·js)도 새 파일을 먼저 받고, 안 되면 저장해 둔 파일을 씀 (화면과 버전이 어긋나지 않게)
  if(url.origin === location.origin && /\/vid\/[^/]+\.(mp4|webm)$/.test(url.pathname)) return;   // 영상은 기기가 알아서 받음(구간 요청이라 저장하지 않음)
  if(url.origin === location.origin && /\/bgm\/[^/]+\.mp3$/.test(url.pathname)){   // 배경음악은 저장한 것을 먼저
    e.respondWith(caches.open(BGM).then(c => c.match(req).then(m => m || fetch(req).then(r => { if(r.status === 200){ const cp = r.clone(); e.waitUntil(c.put(req, cp).catch(() => {})); } return r; }))));
    return;
  }
  if(url.origin === location.origin){
    e.respondWith(fetch(req).then(r => { if(r && r.ok){ const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; })
      .catch(() => caches.match(req, { ignoreSearch:true })));
  }
});

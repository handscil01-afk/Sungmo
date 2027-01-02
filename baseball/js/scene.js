'use strict';
/* ===================== 상황 도전 =====================
   경기 중간의 아슬아슬한 상황에서 시작해 2~5분 안에 끝내는 도전 40개 (4장 × 10개). 처음 화면 12번.
   - 시작 상태는 sceneBuild(def, diff, seed) 한 곳에서만 만듦: newGame으로 경기를 만들고(감독 모드로 만들어 경기 전 준비 단계에서 멈춘 뒤 모드를 바꿈),
     이닝·초말·아웃·주자(타순 번호)·점수·이닝별 점수·투수 투구 수·승패 투수 후보를 맞추고 beginGame 대신 같은 일을 하는 부분만 직접 함.
   - 경기 상태 G.scene = { id, diff, me(내 팀 0·1), r0(시작 점수), half0, … } 가 저장에 같이 들어가서 도중 저장·이어하기가 그대로 됨.
   - 목표가 정해지는 순간 끝: game.js gameNext가 sceneJudge를 부르고, 끝나면 endScreen이 sceneEnd를 씀.
     G.coinDone = true 로 두어 혼자 하기·내 구단 코인(clubOnGameEnd)에는 섞이지 않음. 온라인·육성·리그·올스타 경기와는 G 칸이 달라 관계없음.
   - 저장 'bb_scene' = { v:1, c:{ 도전id: { s:별 비트(1 성공·2 추가1·4 추가2), d:가장 높은 난이도, p:한 횟수, w:깬 횟수, paid:받은 코인 } }, big:{ 장:1 }, diff, ch }
   - 타격 난이도(easy)는 늘 보통(1)으로 고정해 설정 때문에 성공률이 달라지지 않게 함. 화면은 같은 정의를 두 방식이 씀(스킨 kind 'sc-home'·'sc-info') */

const SC_ME = 'star';   // 우리 팀 (손잡다 핸즈)
const SC_CH = [
  { k:'공격', t:'1장 공격', d:'타석에서 점수를 만들어 냅니다.', big:800 },
  { k:'수비', t:'2장 수비와 투수', d:'마운드에서 위기를 막아 냅니다.', big:1000 },
  { k:'감독', t:'3장 감독의 선택', d:'작전과 교체를 지시해 경기를 이끕니다.', big:1200 },
  { k:'전설', t:'4장 전설의 밤', d:'기록이 걸린 특별한 밤입니다.', big:1800 },
];
const SC_DIFF = ['쉬움', '보통', '어려움'], SC_DMUL = [0.8, 1, 1.25];
const SC_COIN = [[80, 170], [120, 230], [160, 280], [240, 400]];   // 장마다 첫 도전 ~ 열 번째 도전 코인 (보통)

/* 추가 목표 (별 2·3): f(d) d = { rUs, rOp, hUs, hOp, bbUs, bbOp, kUs(우리 투수 삼진), hrUs, sbUs, eUs, nUs(우리 투수 공), nOp(상대 투수 공), lead, over, win } */
const SC_EX = {
  hr:{ t:'홈런 치기', f: d => d.hrUs >= 1 }, h2:{ t:'안타 2개 이상 치기', f: d => d.hUs >= 2 }, r3:{ t:'3점 이상 내기', f: d => d.rUs >= 3 },
  r2:{ t:'2점 이상 내기', f: d => d.rUs >= 2 }, bb1:{ t:'볼넷 고르기', f: d => d.bbUs >= 1 }, sb:{ t:'도루 성공하기', f: d => d.sbUs >= 1 },
  p6:{ t:'상대 투수 공 6개 안에 끝내기', f: d => d.nOp <= 6 }, p10:{ t:'상대 투수 공 10개 안에 끝내기', f: d => d.nOp <= 10 }, lead2:{ t:'2점 차 이상으로 앞서기', f: d => d.lead >= 2 },
  k1:{ t:'삼진 1개 이상 잡기', f: d => d.kUs >= 1 }, k2:{ t:'삼진 2개 이상 잡기', f: d => d.kUs >= 2 }, k3:{ t:'삼진 3개 이상 잡기', f: d => d.kUs >= 3 },
  nobb:{ t:'볼넷 내주지 않기', f: d => d.bbOp === 0 }, noh:{ t:'안타 맞지 않기', f: d => d.hOp === 0 }, norun:{ t:'점수 주지 않기', f: d => d.rOp === 0 },
  noe:{ t:'실책 없이 끝내기', f: d => d.eUs === 0 }, f12:{ t:'공 12개 안에 끝내기', f: d => d.nUs <= 12 }, f9:{ t:'공 9개 안에 끝내기', f: d => d.nUs <= 9 },
  win:{ t:'경기를 이기고 끝내기', f: d => d.win }, lastk:{ t:'삼진을 잡고 끝내기', f: d => d.kUs >= 1 }, noout:{ t:'아웃 하나 더 안 당하고 점수 내기', f: d => d.outUs === 0 },
};

/* 도전 정의. s: 시작 상황 { inn 이닝, role 'bat'|'field'(내가 공격·수비), outs, b:[1루,2루,3루 0|1], sc:[우리,상대], slot 공격 팀 타순(0~8), cnt:[볼,스트라이크], pit:내 투수('ace'|'tired'|'closer'|'mid') opit:상대 투수 }
   r: 규칙(아래 sceneEval), home: 내가 홈 팀, opp: 상대 팀 key, mgr: 감독 모드, tune: 상대 능력치 더하기, ex: 추가 목표 둘, ico: [그림 시트, 칸] */
const SC_DEFS = [
  // ---------- 1장 공격 ----------
  { id:'a1', ch:0, n:'만루 끝내기 찬스', st:'한서준은 팀의 4번 타자입니다. 9회 말 2아웃, 베이스가 가득 찼습니다. 안타 하나면 경기를 뒤집습니다.', g:'이 타석에서 안타로 역전해 경기를 이기기', r:{ t:'walk' }, home:true, opp:'whale', tune:0, easy:2, hero:'한서준',
    s:{ inn:9, role:'bat', outs:2, b:[1,1,1], sc:[3,4], slot:3, opit:'closer' }, ex:['hr', 'p6'], ico:['icons-play', 1] },
  { id:'a2', ch:0, n:'동점을 만들어라', st:'8회 말, 두 점 뒤진 채 무사 1·2루입니다. 이 이닝에 두 점만 내면 동점이 됩니다. 이도윤이 타석에 섭니다.', g:'이번 이닝에 2점 내기', r:{ t:'runs', n:2 }, home:true, opp:'thunder', tune:0, easy:1, hero:'이도윤',
    s:{ inn:8, role:'bat', outs:0, b:[1,1,0], sc:[2,4], slot:5, opit:'ace' }, ex:['r3', 'noout'], ico:['icons-play', 0] },
  { id:'a3', ch:0, n:'대타 한 번의 기회', st:'7회 말 1아웃, 1·2루에 주자가 있고 한 점 뒤집니다. 감독이 벤치의 박지후를 대타로 냈습니다. 공 하나하나를 잘 보세요.', g:'이 타석에서 안타로 2루 주자를 불러들이기', r:{ t:'pa', n:1 }, home:true, opp:'hawk', tune:-10, easy:2, hero:'박지후',
    s:{ inn:7, role:'bat', outs:1, b:[1,1,0], sc:[2,3], slot:7, ph:true, opit:'ace' }, ex:['bb1', 'p6'], ico:['icons-play', 3] },
  { id:'a4', ch:0, n:'발로 만든 한 점', st:'8회 말 1아웃, 1루에 발이 빠른 최하준이 나가 있습니다. 한 점 뒤져 있어서 한 점이 급합니다. 도루와 안타를 노려 보세요.', g:'이번 이닝에 1점 내기', r:{ t:'runs', n:1 }, home:true, opp:'turtle', tune:-10, easy:1, hero:'최하준',
    s:{ inn:8, role:'bat', outs:1, b:[1,0,0], sc:[2,3], slot:6, run:{ base:0, spd:96 }, opit:'ace' }, ex:['sb', 'r2'], ico:['icons-play', 5] },
  { id:'a5', ch:0, n:'연장 승부치기', st:'연장 10회 말, 3대 3 동점입니다. 승부치기라 무사 1·2루에서 시작합니다. 한 점이면 끝입니다.', g:'이번 이닝에 이겨서 끝내기', r:{ t:'walk' }, home:true, opp:'knight', tune:10, easy:0, hero:'정시우',
    s:{ inn:10, role:'bat', outs:0, b:[1,1,0], sc:[3,3], slot:2, opit:'ace' }, ex:['p10', 'noout'], ico:['icons-play', 1] },
  { id:'a6', ch:0, n:'2아웃 3루 주자를 불러라', st:'6회 초 2아웃, 3루에 주자가 있고 한 점 뒤집니다. 안타 하나면 동점입니다. 강민재가 타석에 섭니다.', g:'이번 이닝에 1점 내기', r:{ t:'runs', n:1 }, home:false, opp:'swallow', tune:-20, easy:2, hero:'강민재',
    s:{ inn:6, role:'bat', outs:2, b:[0,0,1], sc:[0,1], slot:3, opit:'ace' }, ex:['r2', 'h2'], ico:['icons-play', 6] },
  { id:'a7', ch:0, n:'투아웃 이후의 희망', st:'9회 말 2아웃, 1·2루입니다. 한 점 뒤져 있어서 안타 하나면 역전도 노려 볼 만합니다. 조예준의 방망이에 모든 것이 걸렸습니다.', g:'이번 이닝에 이겨서 끝내기', r:{ t:'walk' }, home:true, opp:'meteor', tune:-30, easy:2, hero:'조예준',
    s:{ inn:9, role:'bat', outs:2, b:[1,1,0], sc:[4,5], slot:4, opit:'closer' }, ex:['hr', 'bb1'], ico:['icons-play', 6] },
  { id:'a8', ch:0, n:'4번 타자의 한 방', st:'9회 말 1아웃, 1루 주자가 나갔고 한 점 뒤집니다. 4번 윤태오는 올해 홈런을 가장 많이 친 선수입니다.', g:'이번 이닝에 이겨서 끝내기', r:{ t:'walk' }, home:true, opp:'beacon', tune:-20, easy:2, hero:'윤태오',
    s:{ inn:9, role:'bat', outs:1, b:[1,0,0], sc:[4,5], slot:3, hs:{ pow:88, con:70 }, opit:'closer' }, ex:['hr', 'h2'], ico:['icons-play', 1] },
  { id:'a9', ch:0, n:'만루를 살려라', st:'5회 초 1아웃 만루, 아직 0대 0입니다. 이런 기회를 놓치면 흐름이 넘어갑니다. 두 점 이상을 내세요.', g:'이번 이닝에 2점 이상 내기', r:{ t:'runs', n:2 }, home:false, opp:'windy', tune:0, easy:1, hero:'송유찬',
    s:{ inn:5, role:'bat', outs:1, b:[1,1,1], sc:[0,0], slot:6, opit:'ace' }, ex:['r3', 'hr'], ico:['icons-play', 2] },
  { id:'a10', ch:0, n:'마지막 공격', st:'9회 말 무사, 주자가 없고 한 점 뒤집니다. 동점만 만들어도 연장입니다. 하위 타선부터 끈질기게 이어 가세요.', g:'이번 이닝에 동점 이상 만들기', r:{ t:'walk', tie:true }, home:true, opp:'whale', tune:20, easy:2, hero:'오세린',
    s:{ inn:9, role:'bat', outs:0, b:[0,0,0], sc:[3,4], slot:7, opit:'closer' }, ex:['win', 'bb1'], ico:['icons-play', 3] },
  // ---------- 2장 수비와 투수 ----------
  { id:'b1', ch:1, n:'무사 만루를 막아라', st:'9회 초, 한 점 앞서 있는데 무사 만루입니다. 마무리 한유진이 마운드에 올랐습니다. 이번 이닝만 넘기면 이깁니다.', g:'이번 이닝에 동점을 허용하지 않고 끝내기', r:{ t:'hold' }, home:true, opp:'thunder', tune:-30, easy:1, hero:'한유진',
    s:{ inn:9, role:'field', outs:0, b:[1,1,1], sc:[4,3], pit:'closer' }, ex:['k2', 'noe'], ico:['icons-ui', 15] },
  { id:'b2', ch:1, n:'1아웃 만루 위기', st:'8회 초 1아웃 만루입니다. 한 점 앞서 있어서 볼넷은 동점의 길입니다. 마지막 공을 던지세요.', g:'이번 이닝에 리드를 지키고 끝내기', r:{ t:'hold' }, home:true, opp:'hawk', tune:-30, easy:1, hero:'임도겸',
    s:{ inn:8, role:'field', outs:1, b:[1,1,1], sc:[4,3], pit:'tired' }, ex:['k1', 'nobb'], ico:['icons-ui', 15] },
  { id:'b3', ch:1, n:'발 빠른 주자를 묶어라', st:'7회 초 무사 1루, 상대 1번 타자가 도루왕입니다. 한 점 앞서 있습니다. 주자를 신경 쓰며 이닝을 막으세요.', g:'이번 이닝을 무실점으로 막기', r:{ t:'zero' }, home:true, opp:'swallow', tune:10, easy:1, hero:'백서하',
    s:{ inn:7, role:'field', outs:0, b:[1,0,0], sc:[3,2], pit:'ace', fs:{ spd:95 } }, ex:['k2', 'noh'], ico:['icons-play', 9] },
  { id:'b4', ch:1, n:'병살로 끊어라', st:'8회 초 무사 1·2루, 한 점 앞서 있습니다. 땅볼 하나로 두 개의 아웃을 잡으면 분위기가 바뀝니다.', g:'이번 이닝을 무실점으로 막기', r:{ t:'zero' }, home:true, opp:'turtle', tune:-10, easy:1, hero:'노하윤',
    s:{ inn:8, role:'field', outs:0, b:[1,1,0], sc:[4,3], pit:'closer' }, ex:['k2', 'noe'], ico:['icons-play', 8] },
  { id:'b5', ch:1, n:'4번 타자를 넘겨라', st:'6회 초 1아웃 2·3루, 상대 4번 문태현이 타석에 섭니다. 정면 승부도, 거르는 것도 선택입니다. 한 점 앞서 있습니다.', g:'이번 이닝을 무실점으로 막기', r:{ t:'zero' }, home:true, opp:'meteor', tune:-10, easy:1, hero:'배건우',
    s:{ inn:6, role:'field', outs:1, b:[0,1,1], sc:[2,1], pit:'ace', fs:{ pow:90, con:75 }, fslot:3 }, ex:['k1', 'nobb'], ico:['icons-play', 9] },
  { id:'b6', ch:1, n:'지친 선발의 마지막 이닝', st:'7회 초, 선발 신하람의 공이 100개를 넘었습니다. 한 점 앞서 있고 1사 1루에 공에 힘이 빠지고 있습니다. 한 이닝만 더 버티세요.', g:'이번 이닝을 무실점으로 막기', r:{ t:'zero' }, home:true, opp:'windy', tune:30, easy:1, hero:'신하람',
    s:{ inn:7, role:'field', outs:1, b:[1,0,0], sc:[2,1], pit:'tired' }, ex:['k2', 'nobb'], ico:['icons-ui', 15] },
  { id:'b7', ch:1, n:'세이브 상황', st:'9회 초, 한 점 앞서 있습니다. 마무리 강지안이 올라왔는데 무사 2루에서 시작합니다. 한 점 차는 안타 하나면 동점입니다.', g:'리드를 지키고 경기를 끝내기', r:{ t:'hold' }, home:true, opp:'beacon', tune:20, easy:1, hero:'강지안',
    s:{ inn:9, role:'field', outs:0, b:[0,1,0], sc:[3,2], pit:'closer' }, ex:['k2', 'noh'], ico:['icons-ui', 15] },
  { id:'b8', ch:1, n:'삼진으로 끝내라', st:'8회 초 1아웃 3루, 한 점 앞서 있습니다. 뜬공 하나에도 동점이 될 수 있습니다. 삼진이나 땅볼로 이닝을 끝내세요.', g:'이번 이닝을 무실점으로 막기', r:{ t:'zero' }, home:true, opp:'whale', tune:-10, easy:1, hero:'장이솔',
    s:{ inn:8, role:'field', outs:1, b:[0,0,1], sc:[3,2], pit:'closer' }, ex:['lastk', 'nobb'], ico:['icons-ui', 15] },
  { id:'b9', ch:1, n:'연장 수비', st:'연장 10회 초, 동점입니다. 승부치기라 무사 1·2루에서 시작합니다. 한 점도 주면 안 됩니다.', g:'이번 이닝을 무실점으로 막기', r:{ t:'zero' }, home:true, opp:'knight', tune:10, easy:1, hero:'구하준',
    s:{ inn:10, role:'field', outs:0, b:[1,1,0], sc:[3,3], pit:'closer' }, ex:['k2', 'noe'], ico:['icons-play', 8] },
  { id:'b10', ch:1, n:'불펜의 첫 승부', st:'7회 초 1사 1·3루, 한 점 앞서 있습니다. 불펜에서 올라온 마창민이 첫 타자를 상대합니다. 병살이면 최고입니다.', g:'리드를 지키고 이번 이닝 끝내기', r:{ t:'hold' }, home:true, opp:'thunder', tune:0, easy:1, hero:'마창민',
    s:{ inn:7, role:'field', outs:1, b:[1,0,1], sc:[3,2], pit:'mid' }, ex:['k1', 'norun'], ico:['icons-ui', 15] },
  // ---------- 3장 감독의 선택 (감독 모드) ----------
  { id:'c1', ch:2, n:'고의 볼넷이냐 승부냐', st:'8회 초 1아웃 2·3루, 한 점 앞서 있습니다. 상대 4번 타자와 정면으로 붙을지, 거르고 병살을 노릴지 감독이 정합니다.', g:'리드를 지키고 이번 이닝 끝내기', r:{ t:'hold' }, home:true, opp:'meteor', tune:-20, easy:1, mgr:true, hero:'한유진',
    s:{ inn:8, role:'field', outs:1, b:[0,1,1], sc:[3,2], pit:'ace', fslot:3, fs:{ pow:85 } }, ex:['k1', 'noe'], ico:['icons-play', 9] },
  { id:'c2', ch:2, n:'번트냐 강공이냐', st:'7회 말 무사 1루, 한 점 뒤집니다. 번트로 주자를 보낼지, 그대로 칠지 감독이 정합니다.', g:'이번 이닝에 동점 이상 만들기', r:{ t:'runs', n:1 }, home:true, opp:'turtle', tune:0, easy:0, mgr:true, hero:'이도윤',
    s:{ inn:7, role:'bat', outs:0, b:[1,0,0], sc:[2,3], slot:7, opit:'ace' }, ex:['r2', 'noout'], ico:['icons-play', 4] },
  { id:'c3', ch:2, n:'투수 교체 타이밍', st:'7회 초 1사 1·2루, 두 점 앞서 있습니다. 선발 투수가 지쳤습니다. 바꿀지 맡길지 감독이 정합니다.', g:'리드를 지키고 이번 이닝 끝내기', r:{ t:'hold' }, home:true, opp:'whale', tune:10, easy:1, mgr:true, hero:'신하람',
    s:{ inn:7, role:'field', outs:1, b:[1,1,0], sc:[5,3], pit:'tired' }, ex:['k1', 'norun'], ico:['icons-play', 10] },
  { id:'c4', ch:2, n:'대타 승부수', st:'8회 말 2아웃 1·3루, 한 점 뒤집니다. 벤치에 대타가 있습니다. 누구를 낼지, 그대로 갈지 감독이 정합니다.', g:'이번 이닝에 동점 이상 만들기', r:{ t:'runs', n:1 }, home:true, opp:'hawk', tune:-30, easy:2, mgr:true, hero:'박지후',
    s:{ inn:8, role:'bat', outs:2, b:[1,0,1], sc:[2,3], slot:8, opit:'closer' }, ex:['h2', 'r2'], ico:['icons-play', 10] },
  { id:'c5', ch:2, n:'도루 사인', st:'9회 말 1아웃 1루, 발 빠른 최하준이 나가 있고 한 점 뒤집니다. 도루 사인을 낼지 감독이 정합니다.', g:'이번 이닝에 이겨서 끝내기', r:{ t:'walk' }, home:true, opp:'knight', tune:-10, easy:2, mgr:true, hero:'최하준',
    s:{ inn:9, role:'bat', outs:1, b:[1,0,0], sc:[3,4], slot:6, run:{ base:0, spd:96 }, opit:'closer' }, ex:['sb', 'hr'], ico:['icons-play', 5] },
  { id:'c6', ch:2, n:'히트 앤드 런', st:'6회 초 무사 1루, 한 점 뒤집니다. 한 번에 두 베이스를 가려면 히트 앤드 런도 방법입니다.', g:'이번 이닝에 1점 내기', r:{ t:'runs', n:1 }, home:false, opp:'swallow', tune:10, easy:1, mgr:true, hero:'정시우',
    s:{ inn:6, role:'bat', outs:0, b:[1,0,0], sc:[1,2], slot:1, opit:'ace' }, ex:['r2', 'h2'], ico:['icons-play', 7] },
  { id:'c7', ch:2, n:'마무리를 올릴까', st:'9회 초 무사 1루, 두 점 앞서 있습니다. 마무리 투수를 올릴지, 선발에게 맡길지 감독이 정합니다.', g:'리드를 지키고 경기 끝내기', r:{ t:'hold' }, home:true, opp:'beacon', tune:10, easy:1, mgr:true, hero:'강지안',
    s:{ inn:9, role:'field', outs:0, b:[1,0,0], sc:[4,2], pit:'tired' }, ex:['k2', 'noh'], ico:['icons-play', 10] },
  { id:'c8', ch:2, n:'승부치기 작전', st:'연장 10회 말 3대 3, 무사 1·2루입니다. 번트로 보낼지 강공할지, 한 점이면 끝납니다.', g:'이번 이닝에 이겨서 끝내기', r:{ t:'walk' }, home:true, opp:'windy', tune:20, easy:1, mgr:true, hero:'조예준',
    s:{ inn:10, role:'bat', outs:0, b:[1,1,0], sc:[3,3], slot:4, opit:'ace' }, ex:['p10', 'r2'], ico:['icons-play', 7] },
  { id:'c9', ch:2, n:'수비 교체와 시프트', st:'9회 초 1사 만루, 한 점 앞서 있습니다. 내야 수비 위치와 투수 운용을 감독이 정합니다.', g:'리드를 지키고 경기 끝내기', r:{ t:'hold' }, home:true, opp:'thunder', tune:0, easy:1, mgr:true, hero:'한유진',
    s:{ inn:9, role:'field', outs:1, b:[1,1,1], sc:[4,3], pit:'closer' }, ex:['k2', 'noe'], ico:['icons-play', 8] },
  { id:'c10', ch:2, n:'마지막 승부수', st:'9회 말 1아웃 1·2루, 두 점 뒤집니다. 대타, 대주자, 작전을 모두 쓸 수 있습니다. 감독의 마지막 선택입니다.', g:'이번 이닝에 이겨서 끝내기', r:{ t:'walk' }, home:true, opp:'whale', tune:-20, easy:2, mgr:true, hero:'오세린',
    s:{ inn:9, role:'bat', outs:1, b:[1,1,0], sc:[3,5], slot:8, opit:'closer' }, ex:['hr', 'bb1'], ico:['icons-play', 11] },
  // ---------- 4장 전설의 밤 ----------
  { id:'d1', ch:3, n:'사이클링 히트: 안타 하나', st:'윤재하는 오늘 2루타, 3루타, 홈런을 쳤습니다. 단타 하나만 더 치면 사이클링 히트입니다. 7회 말, 두 번 더 기회가 옵니다.', g:'남은 타석에서 안타를 쳐 사이클링 히트 달성하기', r:{ t:'cycle', pas:2 }, home:true, opp:'whale', tune:-20, easy:2, hero:'윤재하',
    s:{ inn:7, role:'bat', outs:1, b:[0,0,0], sc:[6,6], slot:2, cyc:'b1', opit:'ace' }, ex:['p6', 'bb1'], ico:['badges', 5] },
  { id:'d2', ch:3, n:'연장 만루의 밤', st:'연장 10회 말, 5대 5 동점에 1아웃 만루입니다. 문서윤이 타석에 섭니다. 뜬공 하나만 깊게 날아가도 경기가 끝납니다.', g:'이번 이닝에 이겨서 끝내기', r:{ t:'walk' }, home:true, opp:'thunder', tune:30, easy:0, hero:'문서윤',
    s:{ inn:10, role:'bat', outs:1, b:[1,1,1], sc:[5,5], slot:1, opit:'ace' }, ex:['hr', 'p6'], ico:['icons-play', 1] },
  { id:'d3', ch:3, n:'삼자범퇴의 마무리', st:'9회 초, 세 점 앞서 있고 마무리 서윤호가 마운드에 섭니다. 타자 세 명을 모두 아웃으로 돌려세우면 완벽한 마무리입니다. 안타도 볼넷도 실책도 안 됩니다.', g:'타자 셋을 모두 아웃시켜 삼자범퇴로 끝내기', r:{ t:'clean' }, home:true, opp:'swallow', tune:20, easy:1, hero:'서윤호',
    s:{ inn:9, role:'field', outs:0, b:[0,0,0], sc:[5,2], pit:'closer' }, ex:['k1', 'k2'], ico:['icons-ui', 15] },
  { id:'d4', ch:3, n:'노히트 두 이닝', st:'8회 초, 선발 천우혁은 아직 안타를 하나도 맞지 않았습니다. 두 점 앞서 있고 아웃 여섯 개만 남았습니다. 한 번이라도 안타를 맞으면 기록은 사라집니다.', g:'안타 없이 경기를 끝내 노히트 노런 달성하기', r:{ t:'nohit' }, home:true, opp:'meteor', tune:0, easy:1, hero:'천우혁',
    s:{ inn:8, role:'field', outs:0, b:[0,0,0], sc:[2,0], pit:'ace', nh:true }, ex:['k3', 'nobb'], ico:['badges', 6] },
  { id:'d5', ch:3, n:'노히트까지 아웃 세 개', st:'9회 초, 선발 하도윤은 지금까지 안타를 하나도 맞지 않았습니다. 두 점 앞서 있고 아웃 세 개만 남았습니다. 안타 하나라도 맞으면 기록은 사라집니다.', g:'안타 없이 경기를 끝내 노히트 노런 달성하기', r:{ t:'nohit' }, home:true, opp:'swallow', tune:10, easy:1, hero:'하도윤',
    s:{ inn:9, role:'field', outs:0, b:[0,0,0], sc:[2,0], pit:'ace', nh:true }, ex:['k2', 'nobb'], ico:['badges', 6] },
  { id:'d6', ch:3, n:'퍼펙트게임의 문턱', st:'9회 초, 서하람은 한 명의 주자도 내보내지 않았습니다. 볼넷도, 실책도 없습니다. 단 한 명이라도 나가면 퍼펙트는 끝납니다.', g:'주자를 한 명도 내보내지 않고 끝내기', r:{ t:'perfect' }, home:true, opp:'windy', tune:0, easy:1, hero:'서하람',
    s:{ inn:9, role:'field', outs:0, b:[0,0,0], sc:[3,0], pit:'ace', nh:true, pf:true }, ex:['k2', 'k3'], ico:['badges', 7] },
  { id:'d7', ch:3, n:'만루 홈런의 밤', st:'9회 말 1아웃 만루, 세 점 뒤집니다. 만루 홈런이면 그 자리에서 끝납니다. 팬들이 모두 일어났습니다.', g:'이번 이닝에 이겨서 끝내기', r:{ t:'walk' }, home:true, opp:'thunder', tune:0, easy:2, hero:'차민혁',
    s:{ inn:9, role:'bat', outs:1, b:[1,1,1], sc:[2,5], slot:3, hs:{ pow:90 }, opit:'closer' }, ex:['hr', 'p6'], ico:['icons-play', 1] },
  { id:'d8', ch:3, n:'12회 마지막 승부', st:'12회 말, 이 경기의 마지막 이닝입니다. 점수는 4대 4, 무사 2루에서 시작합니다. 이기지 못하면 무승부입니다.', g:'이번 이닝에 이겨서 끝내기', r:{ t:'walk' }, home:true, opp:'knight', tune:10, easy:0, hero:'채은우',
    s:{ inn:12, role:'bat', outs:0, b:[0,1,0], sc:[4,4], slot:5, opit:'ace' }, ex:['p10', 'noout'], ico:['icons-play', 1] },
  { id:'d9', ch:3, n:'전설의 마무리', st:'9회 초 무사 만루, 두 점 앞서 있습니다. 은퇴를 앞둔 마무리 정태산이 마운드에 올랐습니다. 마지막 세이브가 될지도 모릅니다.', g:'리드를 지키고 경기 끝내기', r:{ t:'hold' }, home:true, opp:'hawk', tune:0, easy:1, hero:'정태산',
    s:{ inn:9, role:'field', outs:0, b:[1,1,1], sc:[4,2], pit:'closer' }, ex:['k3', 'noe'], ico:['icons-ui', 15] },
  { id:'d10', ch:3, n:'마지막 타석', st:'9회 말 1아웃, 주자 없이 4대 4 동점입니다. 은퇴하는 4번 타자 윤태오가 마지막 타석에 섭니다. 야구장이 숨을 죽였습니다.', g:'이번 이닝에 이겨서 끝내기', r:{ t:'walk' }, home:true, opp:'beacon', tune:-20, easy:2, hero:'윤태오',
    s:{ inn:9, role:'bat', outs:1, b:[0,0,0], sc:[4,4], slot:3, hs:{ pow:90, con:85, eye:80 }, opit:'closer' }, ex:['hr', 'bb1'], ico:['badges', 14] },
];
const scDef = id => SC_DEFS.find(d => d.id === id) || null;
const scChOf = ch => SC_DEFS.filter(d => d.ch === ch);
const scCoinOf = (d, diff) => { const k = scChOf(d.ch).indexOf(d), [lo, hi] = SC_COIN[d.ch]; return Math.round((lo + (hi - lo) * k / 9) * SC_DMUL[diff] / 10) * 10; };

/* ---------- 시작 상태 만들기 (한 곳) ---------- */
// 상대를 세게(+)·약하게(-): 간단 모드는 타자·투수 능력치가 거의 안 쓰여서 발(주루)과 수비를 함께 조정함 (정밀·감독 모드는 타격 능력치도 씀)
function scTune(T, d, us){
  if(!d) return;
  const up = (o, ks, m = 1) => ks.forEach(k => { if(o[k] != null) o[k] = clamp(Math.round(o[k] + d * m), 20, 99); });
  [...T.bat, ...T.bench].forEach(b => { up(b, ['con', 'pow', 'eye']); up(b, ['spd'], 0.8); });
  T.pit.forEach(p => { up(p, ['ctl', 'stf']); p.vel = clamp(Math.round(p.vel + d / 4), 130, 162); p.pitches.forEach(x => { x.g = clamp(Math.round(x.g + d), 20, 99); }); });
  if(us) [...us.bat, ...us.bench].forEach(b => up(b, ['def'], -0.9));
  T.def = teamDef(T); if(us) us.def = teamDef(us);
}
function scName(G, o, nm){ if(nm){ o.name = nm; if(!G.names.includes(nm)) G.names.push(nm); } }
function scPitcher(G, ti, kind, outsNow, lead){
  const T = G.teams[ti], st = T.pit[0];
  st.used = true; st.gs = true; st.entryLead = 0;
  const pre = Math.max(0, (G.inning - 1) * 3), idx = kind === 'closer' ? 1 : kind === 'mid' ? 2 : 0;
  T.pit.forEach(p => { p.st = { out:0, h:0, r:0, bb:0, k:0, hr:0 }; p.n = 0; p.load = 0; });
  if(idx === 0){
    const n = kind === 'tired' ? 104 + rint(G, 0, 8) : Math.round(pre * 5.2 + outsNow * 5 + 8);
    st.n = n; st.load = n * 1.0; st.st.out = pre + outsNow;
    if(kind === 'tired'){ st.sta = Math.min(st.sta, 96); }
  } else {
    st.n = Math.round(pre * 5.4); st.load = st.n; st.st.out = pre; st.exitLead = lead;
    const P = T.pit[idx]; P.used = true; P.gs = false; P.entryLead = lead; P.n = outsNow * 5; P.load = P.n; P.st.out = outsNow;
    if(idx === 2 && !P.role) P.role = '중간 계투';
    T.pi = idx; return;
  }
  T.pi = 0;
}
function sceneBuild(def, diff, seed){
  const s = def.s, me = def.home ? 1 : 0, op = 1 - me, bat = s.role === 'bat';
  const teams = me ? [def.opp, SC_ME] : [SC_ME, def.opp];
  const G0 = newGame({ mode:'manager', unit:'pitch', innings:9, teams, ctrl: me ? ['cpu', 'human'] : ['human', 'cpu'], who:['', ''], diff, easy:1, rev:2, seed });
  const G = G0;   // G.pre가 남아 있어 beginGame이 아직 안 불림
  if(!def.mgr){ G.mode = 'simple'; G.unit = 'pitch'; G.wind = { dir:'none', spd:0 }; }
  G.easy = clamp((def.easy == null ? 1 : def.easy) + [1, 0, -1][diff], 0, 2);   // 타격 난이도: 도전마다 정하고 쉬움은 한 단계 위, 어려움은 한 단계 아래
  // 능력치 조정
  scTune(G.teams[op], (def.tune || 0) + [-10, 0, 12][diff], G.teams[me]); 
  // 이닝·초말·아웃·카운트
  G.inning = s.inn; G.top = bat ? me === 0 : me === 1; G.outs = s.outs; G.balls = (s.cnt || [0, 0])[0]; G.strikes = (s.cnt || [0, 0])[1];
  G.half = (s.inn - 1) * 2 + (G.top ? 0 : 1);
  const U = G.teams[me], O = G.teams[op], A = G.teams[0], H = G.teams[1], B = bat ? U : O, F = bat ? O : U;   // B 공격 팀, F 수비 팀
  // 이닝별 점수: 끝난 이닝에 나눠 담고, 진행 중인 초·말은 0점으로 시작
  const runs = [0, 0]; runs[me] = s.sc[0]; runs[op] = s.sc[1];
  [0, 1].forEach(ti => {
    const T = G.teams[ti], done = ti === 0 ? (G.top ? s.inn - 1 : s.inn) : s.inn - 1, arr = new Array(done).fill(0);
    for(let k = 0; k < runs[ti]; k++) arr[done ? rint(G, 0, done - 1) : 0]++;
    if(!done && runs[ti]) throw new Error('이닝 없는 점수');
    T.R = arr;
    if(G.top === (ti === 0)) T.R[s.inn - 1] = 0;   // 지금 공격하는 쪽의 이번 이닝
  });
  // 안타·볼넷·실책 (그럴듯하게)
  [0, 1].forEach(ti => { const T = G.teams[ti]; T.H = runs[ti] + rint(G, 1, 4); T.BB = rint(G, 0, 3); T.E = 0; });
  if(s.nh){ F === U ? (O.H = 0, O.BB = s.pf ? 0 : rint(G, 0, 2)) : null; O.E = 0; U.E = 0; if(s.pf) O.BB = 0; }
  // 투수
  scPitcher(G, F === U ? me : op, F === U ? s.pit || 'ace' : s.opit || 'ace', s.outs, runs[F === U ? me : op] - runs[F === U ? op : me]);
  { const other = F === U ? O : U; other.pit[0].used = true; other.pit[0].gs = true; other.pit[0].entryLead = 0; other.pit.forEach(p => { p.st = { out:0, h:0, r:0, bb:0, k:0, hr:0 }; p.n = 0; p.load = 0; }); other.pit[0].st.out = Math.max(0, (s.inn - 1) * 3); other.pit[0].n = Math.round(other.pit[0].st.out * 5.2); other.pit[0].load = other.pit[0].n; }
  // 타순·주자
  const bi = bat ? s.slot : (s.fslot != null ? s.fslot : 3);
  B.bi = bi;
  const occ = [2, 1, 0].filter(k => s.b[k]);
  G.bases = [null, null, null];
  occ.forEach((k, j) => { G.bases[k] = (bi - occ.length + j + 9 * 3) % 9; });
  // 이야기의 주인공 · 특별한 선수
  if(bat){
    if(s.ph){ const nw = U.bench[1]; nw.pos = U.bat[bi].pos; U.gone.push(U.bat[bi]); U.bat[bi] = nw; U.bench.splice(1, 1); nw.role = '교타 대타'; }
    const h = U.bat[bi]; scName(G, h, def.hero); Object.assign(h, s.hs || {});
    if(s.cyc){ const have = { b1:1, b2:1, b3:1, b4:1 }; delete have[s.cyc]; h.st = { ...h.st, pa:4, ab:4, h:3, hr: have.b4 ? 1 : 0, rbi: have.b4 ? 2 : 0, ...have }; U.H = Math.max(U.H, 3); }
    if(s.run){ const r = U.bat[G.bases[s.run.base]]; if(r){ r.spd = s.run.spd; scName(G, r, def.hero); } }
  } else {
    const P = U.pit[U.pi]; scName(G, P, def.hero);
    const fb = O.bat[bi]; if(s.fslot != null) Object.assign(fb, s.fs || {});
    if(s.fs && s.fslot == null){ const r = O.bat[G.bases[[0, 1, 2].find(k => G.bases[k] != null)]]; if(r) Object.assign(r, s.fs); }
  }
  // 승패 투수 후보와 이닝 기록
  const lead = runs[0] - runs[1], leader = lead > 0 ? 0 : lead < 0 ? 1 : -1;
  G.leader = leader; G.dec = leader >= 0 ? { side: leader, w: G.teams[leader].pit[G.teams[leader].pi].id, l: G.teams[1 - leader].pit[G.teams[1 - leader].pi].id } : null;
  G.teams.forEach(T => { T.startIds = T.bat.map(b => b.id); });
  G.pre = null;
  G.night = typeof nightPick === 'function' ? nightPick() : false; G.wx = { s:0, k: G.night ? 'night' : 'sun' }; G.coinDone = true;
  G.scene = { id: def.id, diff, me, r0:[runs[0], runs[1]], half0: G.half, slot: bi, hid: B.bat[bi].id, outs0: s.outs, snap: null };
  // 시작 알림 (beginGame과 같은 일)
  const dm = SC_DIFF[diff];
  emit(G, def.head || `상황 도전 ${def.n}. ${dm} 난이도입니다.`, 'i');   // head: 오늘의 승부·모임 대회 (today.js)
  emit(G, `${halfName(G)}, ${A.short} ${runs[0]} 대 ${H.short} ${runs[1]}. ${G.outs}아웃, ${basesText(G.bases)}.`, 'i');
  emit(G, `목표: ${def.g}.`, 'i');
  fx(G, 'start'); ev(G, { k:'game', e:'start' });
  G.inningLog = []; halfBegin(G);
  G.scene.snap = scSnap(G);
  startPA(G);
  if(s.cnt){ G.balls = s.cnt[0]; G.strikes = s.cnt[1]; }   // startPA가 볼카운트를 0으로 되돌리므로 다시 맞춤
  G.scene.pa0 = B.bat[bi].st.pa;
  return G;
}
// 시작 때의 값을 저장해 둠: 지금과의 차이로 목표·추가 목표를 셈
const scSum = (T, k) => [...T.bat, ...(T.gone || [])].reduce((a, b) => a + ((b.st && b.st[k]) || 0), 0);
function scSnap(G){
  const me = G.scene ? G.scene.me : 0;
  return G.teams.map(T => ({ H:T.H, BB:T.BB, E:T.E, hr:scSum(T, 'hr'), sb:scSum(T, 'sb'), k:teamKs(T), n:T.pit.reduce((a, p) => a + (p.n || 0), 0), out:T.pit.reduce((a, p) => a + p.st.out, 0) }));
}
function scDelta(G){
  const S = G.scene, me = S.me, op = 1 - me, U = G.teams[me], O = G.teams[op], a = S.snap[me], b = S.snap[op];
  const rUs = runsOf(U) - S.r0[me], rOp = runsOf(O) - S.r0[op];
  return { rUs, rOp, hUs: U.H - a.H, hOp: O.H - b.H, bbUs: U.BB - a.BB, bbOp: O.BB - b.BB, kUs: teamKs(U) - a.k, hrUs: scSum(U, 'hr') - a.hr, sbUs: scSum(U, 'sb') - a.sb,
    eUs: U.E - a.E, nUs: U.pit.reduce((x, p) => x + (p.n || 0), 0) - a.n, nOp: O.pit.reduce((x, p) => x + (p.n || 0), 0) - b.n, lead: runsOf(U) - runsOf(O), over: G.over, win: G.over && G.winner === me,
    outUs: O.pit.reduce((x, p) => x + p.st.out, 0) - b.out };
}

/* ---------- 목표 판정 ---------- */
function sceneEval(G, def){
  const S = G.scene, me = S.me, op = 1 - me, U = G.teams[me], O = G.teams[op], d = scDelta(G), r = def.r;
  const ended = G.over || G.half > S.half0, ok = why => ({ ok:true, why }), no = why => ({ ok:false, why });
  const lead = runsOf(U) - runsOf(O);
  switch(r.t){
    case 'walk':
      if(G.over) return G.winner === me ? ok('끝내기로 경기를 이겼습니다.') : no('경기가 졌습니다.');
      if(ended) return r.tie && lead >= 0 ? ok('동점을 만들어 연장으로 갑니다.') : no(lead === 0 ? '동점으로 공격이 끝났습니다. 이겨야 합니다.' : '공격이 끝났습니다. 점수가 모자랍니다.');
      return null;
    case 'runs':
      if(d.rUs >= r.n) return ok(`${r.n}점을 냈습니다.`);
      if(ended) return no('점수를 내지 못하고 공격이 끝났습니다.');
      return null;
    case 'pa': {
      if(d.rUs >= r.n) return ok('이 타석에서 점수를 냈습니다.');
      const T = batTeam(G);
      if(ended || T.bi !== S.slot || T !== U) return no('이 타석에서 점수를 내지 못했습니다.');
      return null; }
    case 'hold':
      if(lead <= 0) return no(lead === 0 ? '동점을 허용했습니다.' : '역전을 허용했습니다.');
      if(ended) return ok('리드를 지키고 이닝을 마쳤습니다.');
      return null;
    case 'zero':
      if(d.rOp > 0) return no('점수를 내줬습니다.');
      if(ended) return ok('무실점으로 이닝을 마쳤습니다.');
      return null;
    case 'clean':
      if(d.hOp > 0 || d.bbOp > 0 || d.eUs > 0) return no(d.hOp > 0 ? '안타를 맞았습니다.' : d.bbOp > 0 ? '볼넷을 내줬습니다.' : '실책으로 주자가 나갔습니다.');
      if(ended) return ok('삼자범퇴로 이닝을 끝냈습니다!');
      return null;
    case 'nohit':
      if(O.H > 0) return no('안타를 맞았습니다. 노히트가 깨졌습니다.');
      if(G.over) return ok('노히트 노런을 달성했습니다!');
      return null;
    case 'perfect':
      if(O.H > 0 || O.BB > 0 || U.E > 0) return no(O.H > 0 ? '안타를 맞았습니다.' : O.BB > 0 ? '볼넷을 내줬습니다.' : '주자가 나갔습니다.');
      if(G.over) return ok('퍼펙트게임을 달성했습니다!');
      return null;
    case 'cycle': {
      const B = U.bat.concat(U.gone || []).find(x => x.id === S.hid);
      if(B && B.cycle) return ok('사이클링 히트를 달성했습니다!');
      const inPA = batTeam(G) === U && batTeam(G).bi === S.slot, started = (B ? B.st.pa : 0) - S.pa0 + 1;
      if(G.over || (!inPA && started >= (r.pas || 1))) return no('사이클링 히트를 놓쳤습니다.');
      return null; }
  }
  return null;
}
function sceneStars(G, def, win){
  const d = scDelta(G); let m = win ? 1 : 0;
  if(win) def.ex.forEach((k, i) => { if(SC_EX[k] && SC_EX[k].f(d)) m |= 2 << i; });
  return m;
}
// gameNext가 부름: 목표가 정해졌으면 그 자리에서 끝냄
function sceneJudge(res){
  const g = G; if(!g || !g.scene || g.scene.res) return res;
  if(g.scene.td) return typeof tdJudge === 'function' ? tdJudge(res) : res;   // 오늘의 승부·모임 대회는 점수로 셈 (today.js)
  const def = scDef(g.scene.id); if(!def) return res;
  let v = null; try{ v = sceneEval(g, def); }catch(e){ console.warn('상황 도전 판정 실패', e); }
  if(!v) return res;
  const S = g.scene;
  S.res = { ok: v.ok, why: v.why, mask: sceneStars(g, def, v.ok) };
  if(!g.over){
    if(g.hs && !g.hs.done) halfEnd(g);
    g.over = true; const a = runsOf(g.teams[0]), h = runsOf(g.teams[1]); g.winner = a > h ? 0 : h > a ? 1 : -1;
    fx(g, 'end'); ev(g, { k:'game', e:'end', walkoff:!!g.walkoff, winner:g.winner });
  }
  emit(g, `도전 ${v.ok ? '성공' : '실패'}! ${v.why}`, 'i');
  const sv = sceneRecord(def, S.diff, v.ok, S.res.mask);
  S.res.coin = sv.coin; S.res.big = sv.big; S.res.first = sv.first;
  if(sv.coin) emit(g, `코인 ${sv.coin}개를 받았습니다. 가진 코인 ${coins()}.`, 'i');
  if(sv.big) emit(g, `${SC_CH[def.ch].t}을 모두 깼습니다! 큰 보상 ${sv.big}코인을 받았습니다.`, 'i');
  const r = flush(g);
  return res ? { ...res, lines:[...(res.lines || []), ...r.lines], fx:[...(res.fx || []), ...r.fx], events:[...(res.events || []), ...r.events] } : r;
}

/* ---------- 저장 (bb_scene) ---------- */
const scSave = () => { const v = ls.get('bb_scene', null); return v && typeof v === 'object' && v.c ? v : { v:1, c:{}, big:{}, diff:1, ch:0 }; };
const scRec = (sv, id) => sv.c[id] || { s:0, d:0, p:0, w:0, paid:0 };
const scStars = m => (m & 1 ? 1 : 0) + (m & 2 ? 1 : 0) + (m & 4 ? 1 : 0);
const scCleared = (sv, id) => !!(scRec(sv, id).s & 1);
function scOpen(sv, d){
  const list = scChOf(d.ch), k = list.indexOf(d), u = list.findIndex(x => !scCleared(sv, x.id));
  return scCleared(sv, d.id) || u < 0 || k <= u + 2;
}
function sceneRecord(def, diff, ok, mask){
  const sv = scSave(), r = scRec(sv, def.id), out = { coin:0, big:0, first:false };
  r.p++; sv.c[def.id] = r;
  if(ok){
    r.w++; out.first = !(r.s & 1);
    r.s |= mask; r.d = Math.max(r.d, diff);
    const pay = scCoinOf(def, diff);
    if(pay > r.paid){ out.coin = pay - r.paid; r.paid = pay; try{ coinAdd(out.coin, `상황 도전 ${def.n}`); }catch(e){} }
    if(!sv.big[def.ch] && scChOf(def.ch).every(x => scCleared(sv, x.id))){ sv.big[def.ch] = 1; out.big = SC_CH[def.ch].big; try{ coinAdd(out.big, `상황 도전 ${SC_CH[def.ch].t} 완료`); }catch(e){} }
  }
  ls.set('bb_scene', sv);
  return out;
}
function sceneSub(){
  const sv = scSave(), n = SC_DEFS.filter(d => scCleared(sv, d.id)).length, st = SC_DEFS.reduce((a, d) => a + scStars(scRec(sv, d.id).s), 0);
  return n || st ? `${n}/${SC_DEFS.length}개 깸, 별 ${st}/${SC_DEFS.length * 3}개` : '아슬아슬한 경기 상황에서 시작하는 짧은 도전 40개';
}

/* ---------- 화면 ---------- */
const SCN = { ch:null, diff:null, id:null };
const scBaseText = b => { const on = [0, 1, 2].filter(i => b[i]); return !on.length ? '주자 없음' : on.length === 3 ? '만루' : '주자 ' + on.map(i => (i + 1) + '루').join(' '); };
function scSit(d){
  const s = d.s, me = d.home ? 1 : 0, bat = s.role === 'bat', top = bat ? !me : !!me;
  const us = s.sc[0], th = s.sc[1];
  return { inn:s.inn, top, outs:s.outs, b:s.b, us, th, bat, txt:`${s.inn}회 ${top ? '초' : '말'}, ${s.outs}아웃, ${scBaseText(s.b)}. 우리 팀 ${us}점, 상대 ${th}점. 우리 팀은 ${bat ? '공격' : '수비'}${s.cnt ? `, 카운트 ${s.cnt[0]}볼 ${s.cnt[1]}스트라이크` : ''}.` };
}
const scStarsTxt = m => '★'.repeat(scStars(m)) + '☆'.repeat(3 - scStars(m));
function scnHomeScreen(){
  const sv = scSave();
  if(SCN.ch == null) SCN.ch = sv.ch || 0;
  if(SCN.diff == null) SCN.diff = sv.diff != null ? sv.diff : 1;
  const ch = SCN.ch, list = scChOf(ch), tot = list.filter(d => scCleared(sv, d.id)).length;
  const back = v => go(homeScreen, v);
  const opts = [
    ...SC_CH.map((c, i) => ({ n: i + 1, key:'ch' + i, t:`${c.t}${i === ch ? ' (지금 보는 장)' : ''}`, s:`${scChOf(i).filter(d => scCleared(sv, d.id)).length}/10개 깸. ${c.d}`, act: () => { SCN.ch = i; sv.ch = i; ls.set('bb_scene', sv); stay(`${c.t}. ${scChOf(i).filter(d => scCleared(sv, d.id)).length}개 깼습니다.`); } })),
    { n:5, key:'diff', t:`난이도: ${SC_DIFF[SCN.diff]}`, s:'쉬움은 상대가 약하고 코인이 조금 적습니다. 어려움은 상대가 강하고 코인이 더 많습니다. 별은 같습니다.', act: () => { SCN.diff = (SCN.diff + 1) % 3; sv.diff = SCN.diff; ls.set('bb_scene', sv); stay(`난이도 ${SC_DIFF[SCN.diff]}`); } },
    ...list.map((d, i) => { const r = scRec(sv, d.id), open = scOpen(sv, d);
      return { n: 11 + i, key:'c' + i, t:`${i + 1}. ${d.n}`, s: open ? `${r.s & 1 ? `깸, 별 ${scStars(r.s)}개. ` : '아직 못 깸. '}${d.g}.` : '잠김. 앞의 도전을 먼저 깨세요.', lock: !open,
        act: v => open ? go(() => sceneInfoScreen(d.id), v) : stay('잠겨 있습니다. 앞의 도전을 먼저 깨세요.') }; }),
    { n:9, key:'back', t:'처음 화면으로', act: back },
  ];
  return { kind:'sc-home', skTitle:'상황 도전', q:`상황 도전. ${SC_CH[ch].t}, ${tot}/10개 깼습니다. 도전을 고르세요. 장은 1번부터 4번, 도전은 11번부터 20번입니다.`, back, ch, diff: SCN.diff, opts,
    note:[SC_CH[ch].d, `별은 성공, 추가 목표 둘로 도전마다 최대 3개입니다. 처음 깰 때 코인을 받고, 다시 하면 코인은 없습니다. 장 열 개를 모두 깨면 큰 보상 ${SC_CH[ch].big}코인.`] };
}
function sceneInfoScreen(id){
  const d = scDef(id); if(!d) return scnHomeScreen();
  const sv = scSave(), r = scRec(sv, id), diff = SCN.diff == null ? 1 : SCN.diff, sit = scSit(d), list = scChOf(d.ch), k = list.indexOf(d), nxt = list[k + 1];
  const coin = scCoinOf(d, diff), paid = r.paid;
  const say = [d.st, `시작 상황: ${sit.txt}`, `목표: ${d.g}.`, `별 2개째: ${SC_EX[d.ex[0]].t}. 별 3개째: ${SC_EX[d.ex[1]].t}. (목표를 이뤘을 때만 셉니다.)`,
    paid >= coin ? `이미 코인을 받았습니다. 다시 해도 코인은 없습니다.` : `처음 깨면 코인 ${coin - paid}개${paid ? ' (더 높은 난이도라 차액)' : ''}.`, d.mgr ? '감독 모드입니다. 선수는 알아서 하고 작전과 교체를 지시합니다.' : `${sit.bat ? '타석에서 직접 고르는' : '마운드에서 직접 던지는'} 간단 모드(공 하나씩)입니다.`];
  const back = v => go(scnHomeScreen, v);
  return { kind:'sc-info', q:`${d.n}. 난이도 ${SC_DIFF[diff]}. 시작할까요?`, back, def:d, sit, rec:r, coin, diff, note: say, skTitle:'상황 도전',
    opts:[
      { n:1, key:'go', t:'시작하기', s:`${SC_DIFF[diff]} 난이도로 바로 시작합니다.`, act: v => sceneStart(d.id, diff, v) },
      { n:2, key:'diff', t:`난이도: ${SC_DIFF[diff]}`, s:'누를 때마다 쉬움, 보통, 어려움으로 바뀝니다.', act: () => { SCN.diff = (diff + 1) % 3; const s2 = scSave(); s2.diff = SCN.diff; ls.set('bb_scene', s2); stay(`난이도 ${SC_DIFF[SCN.diff]}`); } },
      { n:3, key:'next', hide: !nxt || !scOpen(sv, nxt), t:'다음 도전 보기', act: v => go(() => sceneInfoScreen(nxt.id), v) },
      { n:9, key:'back', t:'목록으로', act: back }] };
}
function sceneStart(id, diff, via){
  const d = scDef(id); if(!d) return;
  G = sceneBuild(d, diff, (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  GS.opts = { scene:id, diff }; GS.pend = { def:null, off:null }; GS.auto = null; GS.holder = -1; GS.sel = null;
  UI.logG = null;
  const sv = scSave(); sv.ch = d.ch; sv.diff = diff; ls.set('bb_scene', sv);
  const r = flush(G);
  gameNext(via, r);
}
// 끝 화면 (game.js endScreen이 부름)
function sceneEnd(){
  if(G.scene.td) return tdEnd();   // 오늘의 승부·모임 대회 (today.js)
  const S = G.scene, d = scDef(S.id), res = S.res || { ok:false, why:'경기가 끝났습니다.', mask:0 }, sv = scSave(), list = scChOf(d.ch), nxt = list[list.indexOf(d) + 1];
  const best = scRec(sv, d.id), stars = scStars(res.mask), n = res.ok ? stars : 0;
  const exLine = d.ex.map((k, i) => `${res.mask & (2 << i) ? '달성' : '못 이룸'}: ${SC_EX[k].t}`).join(', ');
  const q = `${res.ok ? '도전 성공!' : '도전 실패.'} ${res.why} ${res.ok ? `별 ${n}개. ${exLine}.` : '다시 도전해 보세요.'}${res.coin ? ` 코인 ${res.coin}개를 받았습니다.` : res.ok ? ' 코인은 처음 깰 때만 받습니다.' : ''}${res.big ? ` ${SC_CH[d.ch].t} 완료 보상 ${res.big}코인.` : ''}`;
  return { kind:'sc-end', board:true, q, def:d, res, stars: n, best, coin: res.coin || 0, opts:[
    { n:1, key:'again', t:'다시 하기', s:`${SC_DIFF[S.diff]} 난이도로 같은 도전을 처음부터 합니다. 코인은 없습니다.`, act: v => { const dd = S.diff; G = null; sceneStart(d.id, dd, v); } },
    { n:2, key:'next', hide: !nxt || !scOpen(sv, nxt), t:'다음 도전', s: nxt ? nxt.n : '', act: v => { G = null; go(() => sceneInfoScreen(nxt.id), v); } },
    { n:3, key:'list', t:'목록으로', act: v => { G = null; SCN.ch = d.ch; go(scnHomeScreen, v); } },
    { n:4, t:'점수판', act: v => note(scoreboard(G), v, 'score') },
    { n:5, t:'경기 기록 전체', act: v => go(() => logScreen(), v) },
    { n:9, key:'home', t:'처음 화면으로', act: v => { G = null; go(homeScreen, v); } },
  ] };
}

/* ---------- 화면 보며 하기 ---------- */
const scEsc = s => typeof esc === 'function' ? esc(s) : String(s);
function scDia(sit){
  const on = k => sit.b[k] ? ' on' : '';
  return `<span class="sc-dia" aria-hidden="true"><i class="sc-b b2${on(1)}"></i><i class="sc-b b3${on(2)}"></i><i class="sc-b b1${on(0)}"></i><i class="sc-b hp"></i></span>`;
}
function scOutDots(n){ return `<span class="sc-outs" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`; }
function scHomeSkin(S){
  const sv = scSave(), ch = S.ch, list = scChOf(ch);
  const opt = k => (S.opts || []).find(o => o.key === k);
  const tabs = SC_CH.map((c, i) => { const o = opt('ch' + i), n = scChOf(i).filter(d => scCleared(sv, d.id)).length;
    return `<button type="button" class="${i === ch ? 'on' : ''}" data-sk="opt" data-n="${o.n}" aria-pressed="${i === ch}"><b>${scEsc(c.k)}</b><small>${n}/10</small></button>`; }).join('');
  const tiles = list.map((d, i) => { const o = opt('c' + i), r = scRec(sv, d.id), open = scOpen(sv, d), pic = typeof sheetPic === 'function' && PIC_SHEET[d.ico[0]] ? sheetPic(d.ico[0], d.ico[1], 'sc-pic') : '';
    return `<button type="button" class="sc-tile${open ? '' : ' sc-lk'}${r.s & 1 ? ' done' : ''}" data-sk="opt" data-n="${o.n}" aria-label="${scEsc(`${o.t}. ${o.s}`)}">${pic}<span class="sc-no">${i + 1}</span><b>${scEsc(d.n)}</b><span class="sc-st" aria-hidden="true">${open ? scStarsTxt(r.s) : '잠김'}</span></button>`; }).join('');
  const dif = opt('diff'), bk = opt('back');
  return `<div class="sc-wrap"><div class="sc-tabs" role="group" aria-label="장">${tabs}</div>
    <p class="sc-ch">${scEsc(SC_CH[ch].d)}</p><div class="sc-grid">${tiles}</div>
    <div class="sc-bar"><button type="button" class="sc-btn" data-sk="opt" data-n="${dif.n}">${scEsc(dif.t)}</button><button type="button" class="sc-btn ghost" data-sk="opt" data-n="${bk.n}">처음 화면</button></div></div>`;
}
function scInfoSkin(S){
  const d = S.def, sit = S.sit, opt = k => (S.opts || []).find(o => o.key === k && !o.hide), go1 = opt('go'), df = opt('diff'), nx = opt('next'), bk = opt('back');
  return `<div class="sc-wrap sc-info"><h2 class="sc-h">${scEsc(d.n)}</h2><p class="sc-story">${scEsc(d.st)}</p>
    <div class="sc-board" role="group" aria-label="${scEsc('시작 상황. ' + sit.txt)}"><div class="sc-bl"><b class="sc-in">${sit.inn}회 ${sit.top ? '초' : '말'}</b>${scOutDots(sit.outs)}<small>${sit.outs}아웃</small></div>${scDia(sit)}
      <div class="sc-sc"><span><small>우리</small><b>${sit.us}</b></span><span><small>상대</small><b>${sit.th}</b></span><em>${sit.bat ? '공격' : '수비'}</em></div></div>
    <ul class="sc-goal"><li><b>목표</b> ${scEsc(d.g)}</li><li><b>★★</b> ${scEsc(SC_EX[d.ex[0]].t)}</li><li><b>★★★</b> ${scEsc(SC_EX[d.ex[1]].t)}</li></ul>
    <p class="sc-rw">처음 깨면 <b>코인 ${S.coin}</b> · 난이도 ${scEsc(SC_DIFF[S.diff])}${S.rec.s & 1 ? ' · 지금까지 별 ' + scStars(S.rec.s) + '개' : ''}</p>
    <div class="sc-bar"><button type="button" class="sc-btn go" data-sk="opt" data-n="${go1.n}">시작하기</button><button type="button" class="sc-btn" data-sk="opt" data-n="${df.n}">${scEsc(df.t)}</button>${nx ? `<button type="button" class="sc-btn" data-sk="opt" data-n="${nx.n}">다음 도전</button>` : ''}<button type="button" class="sc-btn ghost" data-sk="opt" data-n="${bk.n}">목록</button></div></div>`;
}
if(typeof CAREER_SK !== 'undefined') Object.assign(CAREER_SK, { 'sc-home':scHomeSkin, 'sc-info':scInfoSkin });

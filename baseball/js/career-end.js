'use strict';
/* ===================== 육성 이야기 모드: 은퇴 엔딩 장면 · 야구 재단과 큰 선물 · 아이와 보내기 · 배우자와의 대화 =====================
   career-saga.js 다음에 불러옴 (이야기 인물·히로인·가족 이야기 함수를 그대로 씀).
   저장: L.career.sg.fd = { tier 재단 단계(0~3), dad 아버지 가게 단장한 시즌, kid{ 아이와 보낸 일: 시즌 } }, L.career.endSc = 은퇴 엔딩 장면 목록(글만, 다시 볼 수 있음)
   장면은 모두 대화 창(kind 'cr-talk')으로: 화면 보며 하기는 인물·배경 그림, 소리와 글로 하기는 같은 글(q)을 차례로 읽음 */

/* ---------- 공통: 대화 창 장면 한 장 ---------- */
// d: { title, who, name, ini, col, heroine, full, cg, cgSoft, bg, say[], text, opts? }
function talkScene(d, next){
  const lines = (d.say || []).filter(Boolean);
  return { kind:'cr-talk', saga:true, retire: !!d.retire, title:d.title, who:d.who || 'me', whoName:d.name, ini:d.ini, iniCol:d.col, heroine:d.heroine, full:d.full, cg:d.cg, cgSoft:d.cgSoft, bg:d.bg, vn:lines, text:d.text || '',
    q:`${d.title ? `${d.title}. ` : ''}${lines.join(' ')}${d.text ? ` ${d.name ? `${d.name}: ` : ''}${d.text}` : ''}`.trim(), opts: d.opts || [{ n:1, t:'확인', act: next }] };
}
const fdOf = L => { const s = SG(L); s.fd ||= { tier:0, dad:0, kid:{} }; s.fd.kid ||= {}; return s.fd; };
const chDone = (s, id) => { const st = s.ch[id]; return st && st.done ? (st.f || {}) : null; };
// 글 속 {아이이가}·{아이와}·{아이의}·{아이에게}를 아이 이름(없으면 '우리 아이')으로 바꿈
const kidSay = (L, t) => t.replace(/\{아이(이가|와|의|에게)\}/g, (m, k) => { const nm = kidName(L); return k === '이가' ? josa(nm, '이', '가') : k === '와' ? josa(nm, '과', '와') : nm + k; });

/* ---------- 결혼한 뒤 배우자와의 대화 ----------
   이야기 나누기를 누르면 연애 때 문장이 아니라 부부 이야기가 나옴. '*'로 시작하면 아이가 있을 때만, '!'로 시작하면 위로(다쳤거나 컨디션이 나쁠 때 자주) */
const HSPOUSE = {
  sky:['아침 식탁에서 신문을 펼치다 말고 "오늘 1면은 누가 될까요?" 하며 웃습니다. 우리 집 아침은 늘 기사 이야기로 시작합니다.',
    '마감이 코앞인데도 내 양말 짝을 찾아 주겠다며 서랍을 뒤집습니다. 결국 짝짝이 양말을 신고 출근했습니다.',
    '중계를 보다가 기자석 습관이 나와 수첩에 기록을 적고 있습니다. "남편 기록은 제가 제일 정확히 알아요."',
    '"오늘 경기 전에 헤드라인을 하나 지어 놨어요. 이기면 그대로 쓸 거예요!"',
    '퇴근길에 산 붕어빵을 봉지째 내밉니다. "기사 쓰다가 당신 생각나서요."',
    '"오늘 신문에 우리 팀 기사가 세 개나 났어요. 그중 하나는 내가 쓴 거예요."',
    '주말 아침, 둘이 소파에 앉아 지난 시즌 기사 스크랩북을 넘겨 봅니다.',
    '"내일 인터뷰가 있는데 연습 상대가 되어 줘요. 당신이라면 뭐라고 대답할지 궁금해요."',
    '*{아이이가} 신문지를 구겨 공을 만들어 던집니다. 서하늘이 "미래의 야구 담당 기자 후보예요" 하고 웃습니다.',
    '*{아이에게} 읽어 줄 동화를 쓰는 중이랍니다. 주인공은 야구 하는 아빠라고 합니다.',
    '!"기사는 이틀이면 잊혀요. 그래도 당신이 던진 공 하나하나는 내가 다 기억하고 있어요."',
    '!"안 좋은 기사가 나왔다고요? 제가 직접 반박 칼럼을 쓸게요. 마감은 오늘 밤이에요."'],
  chae:['퇴근하고 오면 말없이 허브차를 내려 줍니다. 김이 오르는 컵을 받으니 하루가 풀립니다.',
    '"장 볼 목록에 단백질과 채소 비율까지 적었어요. 이번 주는 이대로 먹어요."',
    '경기 중계를 보며 투구 수와 스윙 폼을 하나하나 짚어 보다가, 안타가 나오자 조용히 주먹을 쥡니다.',
    '"오늘은 어깨가 좀 무거워 보였어요. 경기 끝나면 바로 집에 와요. 풀어 줄게요."',
    '"오늘 장바구니에 몰래 과자 넣은 거 봤어요. 이번만 봐줄게요."',
    '저녁을 먹고 둘이 동네 공원을 한 바퀴 걷습니다. 걸음 수를 세며 웃습니다.',
    '베란다 화분에 방울토마토가 열렸다며 첫 열매를 반으로 나눠 줍니다.',
    '"베개 높이가 안 맞는 것 같아요. 새 베개 주문해 놨어요."',
    '*{아이의} 키를 문틀에 표시하며 "스트레칭 잘하니까 쑥쑥 크네요" 하고 뿌듯해합니다.',
    '*{아이와} 거실에서 같이 스트레칭을 합니다. 윤채원이 "아빠가 제일 어설퍼요"라며 웃습니다.',
    '!"괜찮아요. 몸은 정직해서 쉬면 돌아와요. 그동안은 내가 곁에서 지켜볼게요."',
    '!"오늘 결과는 잊어요. 내일 아침엔 제일 좋아하는 달걀 요리를 해 줄게요."'],
  jiyu:['"새벽에 빵 반죽을 하는데 위층에서 인기척이 나면 괜히 든든해요." 가게 불이 일찍부터 켜져 있습니다.',
    '일요일 아침, 가게 문을 닫고 둘이 느긋하게 원두를 골랐습니다. 이런 날이 제일 좋다고 합니다.',
    '"오늘 경기 날이라 가게 TV를 제일 큰 걸로 바꿨어요. 손님들이 다 당신 응원하러 와요!"',
    '"경기 있는 날 메뉴를 새로 만들었어요. 이름은 「역전 라테」예요."',
    '가게에서 남은 크루아상을 데워 줍니다. 버터 향이 집 안에 퍼집니다.',
    '"오늘 손님이 당신 사인을 받고 싶대요. 커피값 대신 받아 줄까 봐요."',
    '주말 저녁, 둘이 부엌에서 새 디저트를 만들다가 반은 먹어 버렸습니다.',
    '"원두 볶는 날이라 머리카락에서 커피 냄새가 나요. 싫어요?"',
    '*{아이이가} 가게 바닥에서 공을 굴리다 단골 할머니 무릎에 안착했습니다. 한지유가 "벌써 인기 선수예요" 하고 웃습니다.',
    '*{아이에게} 우유 거품으로 야구공 모양을 그려 줬더니 "또 해 줘요!" 하고 조릅니다.',
    '!"오늘은 아무것도 묻지 않을게요. 따뜻한 커피 한 잔이면 충분하잖아요."',
    '!"잘 안 풀리는 날엔 가게 창가에 앉아 있어요. 커피 향이 걱정을 조금은 데려가 줄 거예요."'],
  seo:['저녁을 먹다가 갑자기 일어나 "새 응원 동작이 떠올랐어요!" 하며 거실을 한 바퀴 돕니다.',
    '아침부터 "오늘의 기분은 응원가로 정해요!" 하며 거실에서 동작을 가르쳐 줍니다. 어설프게 따라 했습니다.',
    '"오늘 응원단 막내가 실수했는데 제가 더 크게 웃어 줬어요. 잘했죠?"',
    '퇴근한 민서연이 목에 손수건을 두르고 "오늘은 속삭이기만 할게요" 하고 속삭입니다.',
    '주말 아침부터 동네 놀이터 철봉에 오래 매달리기 내기를 했습니다. 졌습니다.',
    '"이번 시즌 응원가 앨범 표지에 당신 등번호를 넣었어요!"',
    '*{아이이가} 방방이를 흔들며 "아빠 파이팅!"을 외칩니다. 민서연이 "응원단장 후계자예요!" 하고 환호합니다.',
    '*{아이와} 둘이서 만든 응원가를 합창합니다. 가사에는 아빠 이름이 열 번 나옵니다.',
    '!"괜찮아요! 오늘 못 쳐도 내일 쳐요! 제가 목이 쉴 때까지 응원할게요!"',
    '!"기죽지 마요. 응원단장은 지는 날에 제일 크게 노래 불러야 해요."']
};
// 결혼한 사람과의 이야기: 배우자 전용 문장 (아이 이야기는 아이가 있을 때만, 몸이 안 좋을 땐 위로 쪽으로)
function heroTalkLine(L, id){
  const s = SG(L), c = C(L), p = myP(L);
  if(s.married !== id || !HSPOUSE[id]) return sgPick(L, HTALK[id]);
  const kid = kidOf(L);
  let pool = HSPOUSE[id].filter(t => t[0] !== '*' || kid);
  const down = (c.hurt || 0) > 0 || (p && (p.cond || 0) < 0);
  const comfort = pool.filter(t => t[0] === '!');
  if(down && comfort.length && rnd(L) < 0.7) pool = comfort;
  else pool = pool.filter(t => t[0] !== '!' || rnd(L) < 0.35);
  const t = sgFresh(L, 'sp-' + id, pool.length ? pool : HSPOUSE[id]).replace(/^[*!]/, '');
  return kid ? kidSay(L, t) : t;
}

/* ---------- 야구 재단 · 큰 선물 ----------
   돈 단위는 만 원(won()). 연봉·상금 규모를 보면 4~6시즌에 3억 3천만 원쯤이 모임: 장학금 3천만 + 리틀야구장 1억 + 재단 2억 */
const FOUND = [
  { id:'schol', n:'장학금', cost:3000, desc:'야구를 하고 싶어도 형편이 어려운 아이들에게 장학금을 전합니다.', fame:3, trust:2, sp:1,
    scene:(L, p) => ({ who:'kidfan', name:'장학생 아이들', bg:'hall', title:'장학금 전달식',
      say:[`구단 강당에서 장학금 전달식이 열렸습니다. ${p.name}의 이름이 적힌 봉투를 아이들이 두 손으로 받습니다.`, '맨 앞의 아이는 낡은 글러브를 가슴에 꼭 안고 있습니다.'], text:'"이 돈으로 새 글러브도 사고 야구 계속할 수 있어요! 꼭 선수님처럼 될게요!"' }) },
  { id:'little', n:'동네 리틀야구장 고치기', cost:10000, desc:'비가 새고 그물이 찢어진 동네 리틀야구장을 새로 고칩니다.', fame:5, trust:3, sp:1,
    scene:(L, p) => ({ who:'kidfan', name:'리틀야구 아이들', bg:'little', title:'새로 단장한 리틀야구장',
      say:['낡았던 동네 리틀야구장에 새 그물과 새 흙이 깔렸습니다.', `덕아웃 벽에는 「${p.name} 구장」이라는 작은 간판이 걸렸습니다.`], text:'"우와, 구장이 새것 같아요! 오늘 여기서 처음 홈런 칠래요!"' }) },
  { id:'found', n:'손잡다 야구 재단 설립', cost:20000, desc:'장학금과 야구장 지원을 이어 갈 「손잡다 야구 재단」을 세웁니다.', fame:8, trust:5, sp:2,
    scene:(L, p) => ({ who:'gm', name:'재단 사무국장', bg:'hall', title:'손잡다 야구 재단 출범식',
      say:['강당 한가운데 「손잡다 야구 재단」 현판이 올라갑니다. 장학금을 받았던 아이들과 리틀야구 선수들이 나란히 서 있습니다.', `${p.name}이(가) 이사장으로 첫 인사를 했습니다.`], text:'"이사장님 덕분에 재단이 시작됩니다. 선수 생활이 끝나도 이 일은 계속될 거예요."' }) },
];
const DAD_COST = 6000;
function foundDo(L, i, v){
  const c = life(L), p = myP(L), fd = fdOf(L), F = FOUND[i];
  if(!F || fd.tier !== i){ stay('이미 한 일이거나 순서가 아닙니다.'); return; }
  if(c.money < F.cost){ stay(`돈이 모자랍니다. ${won(F.cost - c.money)}이 더 있어야 합니다.`); return; }
  c.money -= F.cost; fd.tier = i + 1; c.fame += F.fame; trustAdd(L, F.trust);
  crLog(L, `${F.n}: ${won(F.cost)}을 기부했습니다.`); sgLog(L, `${F.n} (${won(F.cost)})`);
  const d = F.scene(L, p);
  d.say = [...d.say, `인기 ${F.fame}.`, `(감독 신뢰도 +${F.trust})`, spGive(L, F.sp), ...chalCheck(L, {})];
  saveLeague(); go(() => talkScene(d, v2 => go(foundScreen, v2)), v);
}
function dadShopDo(L, v){
  const c = life(L), s = SG(L), fd = fdOf(L), m = (s.ch.mom && s.ch.mom.f || {}).m || 0;
  if(fd.dad){ stay('아버지 가게는 이미 새로 단장했습니다.'); return; }
  if(c.money < DAD_COST){ stay(`돈이 모자랍니다. ${won(DAD_COST - c.money)}이 더 있어야 합니다.`); return; }
  c.money -= DAD_COST; fd.dad = L.season; c.fame += 2; trustAdd(L, 1);
  crLog(L, '아버지 가게를 새로 단장해 드렸습니다.'); sgLog(L, '아버지 가게 새 단장');
  const reopen = (s.ch.mom && s.ch.mom.f && s.ch.mom.f.m === 0);
  const d = { who:'dad', name:'아버지', bg:'hometown', title: reopen ? '아버지의 새 가게' : '아버지 가게 새 단장',
    say: reopen ? ['정리했던 가게 자리에 새 간판이 올라갔습니다. 아버지가 낡은 앞치마를 새것으로 갈아입으셨습니다.', '어머니가 문 앞에서 눈시울을 붉힙니다.']
      : ['낡았던 치킨집이 새 간판과 새 주방으로 다시 태어났습니다. 어머니가 개업 떡을 이웃에 돌립니다.', '벽에는 내 경기 사진이 액자로 걸려 있습니다.'],
    text:`"이 녀석아, 돈은 네가 쓸 데 쓰라니까. …고맙다. 평생 가게 문 열 때마다 네 생각 하마."`, };
  d.say.push('인기 2.', '(감독 신뢰도 +1)', spGive(L, 1), ...chalCheck(L, {}));
  saveLeague(); go(() => talkScene(d, v2 => go(foundScreen, v2)), v);
}
function foundScreen(msg){
  const L = CR(), c = life(L), s = SG(L), fd = fdOf(L), F = FOUND[fd.tier];
  const dadOk = !!(s.ch.mom || s.ch.dad), dadDone = !!fd.dad;
  const note = [`가진 돈 ${won(c.money)}. 모은 기부 단계 ${fd.tier}/${FOUND.length}.`,
    FOUND.map((x, i) => `${i < fd.tier ? '완료' : i === fd.tier ? '다음' : '아직'}: ${x.n} (${won(x.cost)})`).join(', ') + '.',
    dadOk ? (dadDone ? '아버지 가게는 새로 단장했습니다.' : `아버지 가게 새 단장 선물: ${won(DAD_COST)}.`) : '고향 가족 이야기를 보면 아버지 가게 선물을 할 수 있습니다.'];
  return { kind:'sg-found', title:'야구 재단과 큰 선물', q:`야구 재단과 큰 선물입니다. 가진 돈 ${won(c.money)}. ${F ? `다음은 ${F.n}, ${won(F.cost)}입니다.` : '재단까지 모두 세웠습니다.'}`, say: msg, note, back: v => go(visitScreen, v), opts:[
    { n:1, key:'found', t: F ? `${F.n} (${won(F.cost)})` : '손잡다 야구 재단 (모두 세움)', hide: !F, s: F ? `${F.desc} 인기와 감독 신뢰도가 오릅니다.` : '', act: v => foundDo(L, fd.tier, v) },
    { n:2, key:'dad', t:`아버지 가게 새 단장 (${won(DAD_COST)})`, hide: !dadOk || dadDone, s:'낡은 가게를 새로 꾸며 드립니다. 한 번만 할 수 있습니다.', act: v => dadShopDo(L, v) },
    { n:9, t:'돌아가기', act: v => go(visitScreen, v) }] };
}
CHAL.push({ id:'found1', n:'장학금 기부', chk:(L, c, p, x, s) => !!(s.fd && s.fd.tier >= 1) },
  { id:'found3', n:'손잡다 야구 재단 설립', sp:2, chk:(L, c, p, x, s) => !!(s.fd && s.fd.tier >= 3) },
  { id:'dadshop', n:'아버지 가게 새 단장', chk:(L, c, p, x, s) => !!(s.fd && s.fd.dad) });

CG.retire = ['은퇴식', 'family'];   // 추억 앨범 항목 (결혼했으면 가족 일러스트, 연인이면 고백 일러스트: heroAlbum이 고름)

/* ---------- 결혼 뒤 아이와 보내기 (가족 화면에서) ---------- */
const KID_DO = [
  { id:'gift', n:'아이 선물 사 주기', cost:30, ok:() => true, desc:'생일이든 아니든 작은 선물을 사 줍니다.',
    say:(L, k, a, sp) => a < 3 ? ['소리 나는 야구공 장난감을 사 주었습니다.', '아이가 깔깔 웃으며 공을 물고 놓지 않습니다.'] : a < 7 ? [`아이에게 ${a}살 기념 선물로 작은 유니폼을 사 주었습니다. "이거 입고 아빠처럼 던질래요!"`] : [`아이에게 새 운동화를 사 주었습니다. "아빠, 이거 신으면 정말 빨라지는 거 맞죠?"`], fx:'c' },
  { id:'trip', n:'가족 나들이 (80만 원)', cost:80, ok:() => true, desc:'온 가족이 하루 놀러 갑니다. 피로가 풀립니다.',
    say:(L, k, a, sp) => [`${josa(sp, '과', '와')} ${a < 3 ? '아이를 데리고 가까운 공원에 다녀왔습니다.' : '아이와 놀이공원에 다녀왔습니다. 아이가 회전목마를 세 번이나 탔습니다.'}`, '돌아오는 길 차 안에서 아이가 먼저 잠들었습니다.'], fx:'Ct' },
  { id:'lesson', n:'아이 야구 레슨 (100만 원)', cost:100, ok:(L, k, a, f) => a >= 4 && !!f.seen.little, desc:'리틀야구에 들어간 아이에게 코치 레슨을 시켜 줍니다.',
    say:(L, k, a, sp) => ['레슨장 한쪽에서 아이가 공을 던지는 모습을 지켜보았습니다.', '"아빠, 코치님이 폼이 좋대요! 나 오늘 공 세 개나 멀리 던졌어요!"'], fx:'Fs' },
  { id:'glove', n:'아이 새 글러브 (50만 원)', cost:50, ok:(L, k, a, f) => a >= 4 && !!f.seen.little, desc:'크게 자란 아이에게 맞는 새 글러브를 사 줍니다.',
    say:(L, k, a, sp) => ['매장에서 아이가 글러브를 낀 채 한참 주먹을 쥐었다 폈다 합니다.', `"아빠 글러브랑 똑같은 가죽이에요?" 아이의 눈이 반짝입니다.`], fx:'c' },
];
function kidSpend(id, v){
  const L = CR(), c = life(L), p = myP(L), s = SG(L), f = famOf(L), k = kidOf(L), fd = fdOf(L), K = KID_DO.find(x => x.id === id), h = HEROES[s.married];
  if(!f || !k || !K) return;
  const a = kidAge(L, k);
  if(!K.ok(L, k, a, f)){ stay('아직은 할 수 없습니다.'); return; }
  if(fd.kid[id] === L.season){ stay('이번 시즌에는 이미 했습니다.'); return; }
  if(c.money < K.cost){ stay(`돈이 모자랍니다. ${won(K.cost - c.money)}이 더 있어야 합니다.`); return; }
  c.money -= K.cost; fd.kid[id] = L.season;
  const lines = K.say(L, k, a, h.n), fx = [...famFx(L, c, p, K.fx), aff(L, s.married, 3)].filter(Boolean);
  saveLeague();
  go(() => talkScene({ title:K.n.replace(/ \(.*\)$/, ''), who: a < 4 ? 'kid1' : 'kid2', name:kidName(L), bg: id === 'lesson' || id === 'glove' ? 'little' : id === 'trip' ? 'park' : 'home', say:[...lines.slice(0, -1), ...fx], text:lines[lines.length - 1] }, v2 => go(kidScreen, v2)), v);
}
function kidScreen(){
  const L = CR(), c = life(L), s = SG(L), f = famOf(L), k = kidOf(L), fd = fdOf(L);
  if(!f || !k) return familyScreen();
  const a = kidAge(L, k);
  return { kind:'sg-kid', title:'아이와 보내기', q:`아이와 보내기입니다. ${kidName(L)}, ${a}살. 가진 돈 ${won(c.money)}.`, note:[`${kidName(L)}, ${a}살. 가진 돈 ${won(c.money)}. 한 가지는 시즌에 한 번씩 할 수 있습니다.`], back: v => go(familyScreen, v), opts:[
    ...KID_DO.map((K, i) => { const used = fd.kid[K.id] === L.season, can = K.ok(L, k, a, f); return { n:i + 1, t:K.n, hide: !can, s: used ? '이번 시즌에는 이미 했습니다.' : K.desc, act: v => kidSpend(K.id, v) }; }),
    { n:9, t:'돌아가기', act: v => go(familyScreen, v) }] };
}
(() => {
  const fam0 = familyScreen;
  familyScreen = function(){
    const S = fam0();
    if(S && S.opts && kidOf(CR())) S.opts.unshift({ n:1, key:'kid', t:'아이와 보내기', s:'선물·나들이·야구 레슨. 아이가 반응합니다.', act: v => go(kidScreen, v) });
    return S;
  };
})();

/* ---------- 은퇴 엔딩 장면 ----------
   careerRetire가 retireScenes(L)로 장면 목록(글만)을 만들어 c.endSc에 저장 → retireScene(i)를 차례로 보여 줌 → 마지막에 선수 생활 카드(retireCard)
   순서: 기자회견 → 라커룸 인사 → 이야기 결과(최대 5) → 배우자·연인·친구 → 아이 → 재단 → 팬들의 함성 */
const HEND = {
  married:{ sky:'"수고했어요. 이제 내 기사 소재는 당신의 은퇴 뒤 일상이에요. 매일 1면감이겠죠?"', chae:'"어깨가 이제 쉬어도 돼요. 오늘부터는 내가 매일 스트레칭을 도와줄게요."',
    jiyu:'"고생했어요. 오늘부터 가게 창가 자리는 평생 당신 자리예요."', seo:'"최고의 선수, 최고의 남편! 오늘 응원가는 제가 만든 것 중에 제일 길어요!"' },
  lover:{ sky:'"오늘 기사 제목은 정했어요. 「그의 마지막 타석은 끝이 아니라 시작」."', chae:'"이제 어깨 걱정 없이 박수만 칠 수 있겠네요. 수고했어요, 정말."',
    jiyu:'"커피 내려 놓을게요. 오늘은 가게 문 닫고 천천히 이야기해요."', seo:'"목이 쉬어도 좋아요. 오늘만큼은 끝까지 불러 줄게요!"' },
  friend:{ sky:'"기자로서 가장 오래 지켜본 선수였어요. 이 이야기는 꼭 책으로 쓸게요."', chae:'"끝까지 크게 안 다치고 마쳐서 다행이에요. 수고 많았어요."',
    jiyu:'"가게에 언제든 들러요. 선수님 자리는 늘 비워 둘게요."', seo:'"응원단장은 오늘 눈물이 나서 노래를 못 부르겠어요… 수고했어요!"' },
};
function retireScenes(L){
  const c = C(L), p = myP(L) || c.p, s = SG(L), fd = fdOf(L), out = [];
  const R = { pit:isPit(p), cs:p.cs || {} };
  const push = d => out.push({ retire:true, who:'me', say:[], text:'', ...d });
  // 1. 은퇴 기자회견
  push({ who:'press', name:'기자', bg:'press', title:'은퇴 기자회견',
    say:[`${p.name}, ${p.age}세. 은퇴 기자회견장에 카메라 불빛이 가득합니다.`, `${p.seasons}시즌, ${careerText(R)}.`, (p.awards || []).length ? `수상 ${p.awards.length}개를 남겼습니다.` : '화려한 수상 기록은 없지만 한 시대를 함께 뛰었습니다.',
      c.final && /명예의 전당에 헌액/.test(c.final.join(' ')) ? '명예의 전당 헌액이 함께 발표되었습니다.' : '명예의 전당 기준에는 조금 모자랐습니다.', `"야구를 할 수 있어서 행복했습니다." 마이크를 잡은 ${p.name}의 목소리가 떨립니다.`],
    text:'"마지막으로 팬들께 한 말씀 더 부탁드립니다."' });
  // 2. 라커룸 인사 (동료 · 코치 · 선배)
  const sen = chDone(s, 'senior'), rk = chDone(s, 'rookie'), dy = chDone(s, 'doyun');
  push({ who: sen ? 'senior' : 'mate', name: sen ? PEOPLE.senior.n : '동료 선수들', bg:'locker', title:'라커룸의 마지막 인사',
    say:['사물함을 비우러 들어온 라커룸. 동료들이 한 줄로 서서 박수를 칩니다.', `박태수 코치가 "${p.name}, 네 자리는 끝까지 비워 두마" 하며 어깨를 두드립니다.`, sen ? '강철민 선배가 말없이 사물함에 붙은 내 이름표를 쓰다듬습니다.' : ''].filter(Boolean),
    text: sen ? '"인마, 박수 칠 때 떠나는 거라고 했지? 잘 떠난다. 수고했다."' : '"선배, 우리 팀의 자랑이었습니다. 수고하셨습니다!"' });
  // 3. 이야기 결과 (많이 본 순서대로 최대 5)
  const items = [];
  const j1 = chDone(s, 'junho'), j2 = chDone(s, 'junho2');
  if(j1) items.push({ who:'junho', name:PEOPLE.junho.n, bg: j2 ? 'little' : 'hall', title:'병원에서 만난 준호',
    say:[j2 ? '리틀야구 유니폼을 입은 준호가 관중석 맨 앞줄에서 손을 흔듭니다.' : '관중석에서 낯익은 모자를 쓴 소년이 팻말을 들고 서 있습니다.', j1.hit ? '병실에서 약속했던 그 경기를 아이는 아직도 이야기합니다.' : '병실에서 나눈 인사가 아이에게 힘이 되었습니다.', j2 && j2.n ? '준호가 내 등번호와 같은 번호를 단 유니폼을 자랑스럽게 펼쳐 보입니다.' : ''].filter(Boolean),
    text: j2 ? '"형! 저 이제 리틀야구 에이스예요! 형처럼 끝까지 뛰는 선수가 될래요!"' : '"형! 저 건강해졌어요! 형 덕분에 매일 웃었어요!"' });
  const dd = chDone(s, 'dad'), mm = chDone(s, 'mom');
  if(dd || mm) items.push({ who:'dad', name:PEOPLE.dad.n, bg:'hometown', title:'아버지와 어머니',
    say:[fd.dad ? '새로 단장한 가게 문을 닫고 부모님이 구장에 오셨습니다. 아버지는 낡은 가죽 글러브를 들고 계십니다.' : '고향에서 올라온 부모님이 관중석 한쪽에 나란히 앉아 계십니다. 아버지의 손에는 낡은 글러브가 들려 있습니다.',
      dd && dd.v === 2 ? '고향 공터에서 처음 공을 받아 주시던 그날이 떠오릅니다.' : '캐치볼을 하던 어린 시절이 떠오릅니다.', '어머니가 손수건으로 눈을 가립니다.'],
    text:'"야구장이 이렇게 큰 줄 몰랐다. …네가 저 아래에서 이렇게 오래 뛰었구나. 수고했다, 내 아들."' });
  const tc = chDone(s, 'teacher'), t2 = chDone(s, 'teacher2');
  if(tc || t2) items.push({ who:'teacher', name:PEOPLE.teacher.n, bg:'park', title:'고교 은사님의 편지',
    say:['고교 은사 오창석 감독님이 보낸 꽃바구니가 라커룸 앞에 놓여 있습니다.', t2 && t2.v === 2 ? '감독님 은퇴식에 직접 찾아갔던 날이 생각납니다.' : '고향 운동장에서 처음 공을 던지던 날이 생각납니다.', '편지는 감독님의 낡은 글씨로 가득합니다.'],
    text:'"네 공은 운동장이 아니라 사람들 마음에 가장 멀리 날아갔다. 장하다."' });
  const rv = chDone(s, 'rivalp');
  if(rv) items.push({ who:'rivalp', name:`${rv.nm || '라이벌'} 선수`, bg:'locker', title:'라이벌의 한마디',
    say:['다른 팀 유니폼을 입은 라이벌이 라커룸 문 앞에 서 있습니다.', '한참 동안 말없이 서 있다가 먼저 손을 내밉니다.'],
    text: rv.v === 2 ? '"먼저 손 내밀어 줘서 고마웠다. 너 덕분에 나도 끝까지 뛸 수 있었어."' : rv.v === 1 ? '"끝까지 서로 안 졌지. 그게 너와 나의 야구였다."' : '"그때 한마디 못 한 게 마음에 남았다. 수고했다. 정말로."' });
  if(dy) items.push({ who:'doyun', name:PEOPLE.doyun.n, bg:'locker', title:'입단 동기 한도윤',
    say:['라커룸 구석에서 입단 동기 한도윤이 웃으며 걸어옵니다.', dy.h === 2 ? '야간 특훈을 하던 그 케이지가 떠오릅니다.' : dy.h === 1 ? '코치가 된 도윤이 손에 노트를 들고 있습니다.' : '멀리서 응원했다는 문자가 떠오릅니다.'],
    text: dy.h === 2 ? '"1군 첫 안타 치던 날 기억나냐? 네가 제일 먼저 달려와 줬지. 평생 못 잊는다."' : dy.h === 1 ? '"코치 연수 덕분에 길을 찾았어. 네 덕분이다. 수고했다."' : '"멀리서 계속 응원했다. 정말 끝까지 해냈구나."' });
  if(rk) items.push({ who:'rookie', name:PEOPLE.rookie.n, bg:'locker', title:'신인 후배 이강',
    say:['이제는 어엿한 주전이 된 후배 이강이 라커룸 앞에서 모자를 벗습니다.', rk.m === 2 ? '같이 해가 질 때까지 던지고 치던 특훈이 떠오릅니다.' : '내 신인 시절 이야기를 해 주던 날이 떠오릅니다.'],
    text:'"선배님이 알려 주신 건 평생 잊지 않을게요. 선배님 번호, 제가 이어받고 싶다고 구단에 말씀드렸어요."' });
  const hm = chDone(s, 'hurtmate');
  if(hm) items.push({ who:'hurtmate', name:PEOPLE.hurtmate.n, bg:'locker', title:'부상에서 돌아온 동료',
    say:['재활을 마치고 돌아온 동료가 목발 없이 걸어옵니다.', hm.v === 2 ? '병실에서 같이 웃던 밤이 떠오릅니다.' : '라커룸마다 돌며 응원 편지를 받던 날이 떠오릅니다.'],
    text:'"그때 와 줘서 다시 일어날 수 있었어. 이제는 네가 쉴 차례야."' });
  const ks = chDone(s, 'kids');
  if(ks && ks.ok) items.push({ who:'kidfan', name:'유소년 야구단 아이들', bg:'little', title:'유소년 야구단의 꽃다발',
    say:['유소년 야구단 아이들이 작은 손으로 꽃다발을 한 아름 안고 왔습니다.'], text:'"선수님처럼 끝까지 뛰는 선수가 될게요! 수고하셨습니다!"' });
  items.slice(0, 5).forEach(push);
  // 4. 배우자 · 연인 · 친구 / 아이
  const f = s.married ? famOf(L) : null, k = f && kidOf(L), mid = s.married || s.lover || Object.keys(s.met).filter(id => (s.aff[id] || 0) >= 35).sort((a, b) => (s.aff[b] || 0) - (s.aff[a] || 0))[0];
  if(mid){
    const h = HEROES[mid], kind = s.married === mid ? 'married' : s.lover === mid ? 'lover' : 'friend';
    const cgk = kind === 'married' ? (k ? 'family' : 'wed') : kind === 'lover' ? 'love' : null;
    push({ who:'h', name:h.n, ini:h.ini, col:h.col, heroine:mid, bg: kind === 'married' ? 'home' : 'park', title: kind === 'married' ? `${h.n}: 은퇴식 맨 앞줄` : kind === 'lover' ? `${h.n}: 마지막 경기 뒤` : `${h.n}의 인사`,
      cg: cgk ? cgUrl(mid, cgk) : null, cgSoft: kind === 'married', full: kind !== 'married' && kind === 'lover',
      say: kind === 'married' ? [`은퇴식 맨 앞줄에서 ${josa(h.n, '이', '가')} 가장 크게 박수를 칩니다.`, HF[mid].retire] : kind === 'lover' ? [`관중석의 ${josa(h.n, '이', '가')} 눈물을 닦으며 달려옵니다.`] : [`${h.job} ${h.n}이(가) 먼 길을 달려 은퇴식에 왔습니다.`],
      text:HEND[kind][mid] });
    if(kind === 'married' && k){
      const a = kidAge(L, k), nm = kidName(L), little = !!f.seen.little;
      push({ who: a < 4 ? 'kid1' : 'kid2', name:nm, bg: little ? 'little' : 'home', title:`${nm}의 꽃다발`, cg: little ? cgUrl(mid, 'little') : null, cgSoft:true,
        say: a < 3 ? [`${josa(nm, '이', '가')} 엄마 품에서 작은 손으로 박수를 칩니다.`] : a < 12 ? [`${josa(nm, '이', '가')} 꽃다발을 안고 단상으로 달려옵니다.`, little ? '리틀야구 유니폼을 입은 아이가 마지막 공을 받아 줍니다.' : ''].filter(Boolean) : [`${josa(nm, '이', '가')} 내 등번호가 적힌 유니폼을 입고 나란히 서서 함께 인사합니다.`],
        text: a < 3 ? '"아…빠! 아빠!"' : a < 12 ? '"아빠 최고! 나도 아빠처럼 멋진 야구 선수 될래요!"' : '"아빠가 끝까지 뛰는 걸 보면서 컸어요. 저도 그렇게 할게요."' });
    }
  }
  // 5. 재단
  if(fd.tier >= 1){
    const t = fd.tier, F = FOUND[t - 1];
    push({ who:'kidfan', name: t === 3 ? '손잡다 야구 재단 아이들' : t === 2 ? '리틀야구 아이들' : '장학생 아이들', bg: t === 2 ? 'little' : 'hall', title:'야구가 이어 준 아이들',
      say:[t === 3 ? '손잡다 야구 재단 이름이 적힌 현수막이 관중석에 걸렸습니다.' : t === 2 ? '내 이름이 붙은 리틀야구장의 아이들이 유니폼을 맞춰 입고 왔습니다.' : '장학금으로 야구를 계속하게 된 아이들이 꽃을 들고 왔습니다.', `${F.n}으로 시작된 일이 아이들에게 이어졌습니다.`],
      text: t === 3 ? '"선수님이 던진 공은 끝났어도 재단이 던진 마음은 계속 이어질 거예요!"' : t === 2 ? '"우리 구장에서 선수님처럼 되는 게 꿈이에요!"' : '"장학금 덕분에 글러브를 샀어요! 열심히 할게요!"' });
  }
  // 6. 팬들의 마지막 함성
  const fame = c.fame || 0;
  push({ who:'fan', name:'팬들', bg:'nation', title:'마지막 함성',
    say:['마지막 경기가 끝나자 경기장의 모든 조명이 켜집니다.', `관중석 가득한 팬들이 ${p.name}의 이름을 부르기 시작합니다.`, s.met.seo ? '민서연이 이끄는 응원단이 내 응원가를 마지막으로 크게 부릅니다.' : '', fame >= 100 ? '전광판에는 지난 시즌들의 장면이 흘러갑니다. 구장 전체가 눈물바다가 됩니다.' : '전광판에 내 얼굴이 크게 나옵니다.'].filter(Boolean),
    text:`"${p.name}! ${p.name}! ${p.name}!" 함성이 오래도록 그치지 않습니다.` });
  return out;
}
// 추억 앨범에 「은퇴식」을 남김 (결혼한 사람은 가족 일러스트, 연인은 고백 일러스트)
function retireAlbum(L){
  const s = SG(L), id = s.married || s.lover; if(!id) return;
  s.cg ||= {}; (s.cg[id] ||= []).includes('retire') || s.cg[id].push('retire');
}
// 엔딩 장면 한 장 (i번째). 장면이 모두 끝나면 선수 생활 카드
function retireScene(i){
  const L = CR(), c = C(L), list = c.endSc || [];
  if(!list.length || i >= list.length) return retireCard();
  const d = list[i], last = i === list.length - 1, tot = list.length;
  // 은퇴식을 시작할 때(다시 보기 포함) 은퇴식 영상(cine.js). 같은 화면을 다시 그릴 때는 되풀이하지 않음
  if(i === 0 && typeof cineSoon === 'function' && Date.now() - (retireScene.at || 0) > 20000){ const p = myP(L) || c.p; if(cineSoon('retire', `${p ? p.name + ', ' : ''}고마웠습니다`)) retireScene.at = Date.now(); }
  const S0 = talkScene({ ...d, title:`${d.title} (${i + 1}/${tot})`, retire:true, opts:[
    { n:1, t: last ? '선수 생활 카드 보기' : '다음 장면', s: last ? '' : `${i + 1} / ${tot}`, act: v => go(() => retireScene(i + 1), v) },
    { n:2, t:'건너뛰고 선수 생활 카드 보기', hide: last, act: v => go(retireCard, v) }] });
  return S0;
}
// 마지막: 선수 생활 카드 (통산 기록 · 수상 · 명예의 전당 · 도전 과제 · 만난 사람)
function retireCard(){
  const L = CR(), c = C(L), s = SG(L), p = myP(L) || c.p, pit = isPit(p), cs = p.cs || {}, fd = fdOf(L), yrs = p.seasons ?? Math.max(1, L.season || 1);
  const fit = CHAL.filter(x => !(x.bat && pit) && !(x.pit && !pit) && chalType(L, x));
  const hof = (L.hof || []).some(h => h.id === p.id);
  const stats = pit ? [['평균자책', cs.out ? eraOf(cs).toFixed(2) : '-'], ['승', cs.w || 0], ['패', cs.l || 0], ['세이브', cs.sv || 0], ['탈삼진', cs.k || 0]]
    : [['타율', cs.ab ? avgOf(cs).toFixed(3).replace(/^0/, '') : '-'], ['안타', cs.h || 0], ['홈런', cs.hr || 0], ['타점', cs.rbi || 0], ['도루', cs.sb || 0]];
  const gold = s.medals.filter(m => m.m === 'gold').length, met = Object.keys(s.met).length, ppl = Object.values(s.ch).filter(v => v.done).length;
  const badges = [['수상', `${(p.awards || []).length}개`], ['명예의 전당', hof ? '헌액' : '없음'], ['도전 과제', `${s.done.length}/${fit.length}`], ['만난 사람', `${met}명`], ['사람 이야기', `${ppl}개`], ['국제 대회', s.medals.length ? `${s.medals.length}번${gold ? `, 금 ${gold}` : ''}` : '없음']];
  const extra = [s.married ? `${josa(HEROES[s.married].n, '과', '와')} 결혼${kidOf(L) ? `, 아이 ${kidName(L)}` : ''}` : s.lover ? `연인 ${HEROES[s.lover].n}` : '', fd.tier ? `${FOUND[fd.tier - 1].n}까지 기부` : '', c.abT ? '해외 진출' : ''].filter(Boolean);
  const note = [`${p.name}, 선수 생활 ${yrs}시즌. 통산 ${stats.map(([k, v]) => `${k} ${v}`).join(', ')}.`, badges.map(([k, v]) => `${k} ${v}`).join(', ') + '.', extra.length ? `${extra.join(', ')}.` : '', ...(c.final || []).slice(-1)].filter(Boolean);
  return { kind:'cr-end', title:'선수 생활 카드', end:{ name:p.name, seasons:yrs, age:p.age, stats, badges, extra }, q:`선수 생활 카드입니다. ${note.join(' ')}`, note, back: v => go(careerHome, v), opts:[
    { n:1, t:'확인', act: v => go(careerHome, v) },
    { n:2, t:'은퇴식 다시 보기', hide: !(c.endSc && c.endSc.length), act: v => go(() => retireScene(0), v) }] };
}
// 은퇴한 뒤 첫 화면: 은퇴식 다시 보기 · 추억 앨범
(() => {
  const home0 = careerHome;
  careerHome = function(){
    const r = home0.apply(this, arguments), L = LG();
    try {
      const c = L && L.career;
      if(c && c.retired && r && r.opts && !r.kind){
        const s = SG(L), id = s.married || s.lover;
        if(c.endSc && c.endSc.length && !r.opts.some(o => o.key === 'endsc')) r.opts.push({ n:3, key:'endsc', t:'은퇴식 다시 보기', s:'은퇴 기자회견부터 마지막 함성까지', act: v => go(() => retireScene(0), v) });
        if(id && ((s.cg || {})[id] || []).length && !r.opts.some(o => o.key === 'album')) r.opts.push({ n:4, key:'album', t:'추억 앨범', s:`${HEROES[id].n}와(과) 함께한 장면`, act: v => go(() => heroAlbum(id, 0), v) });
      }
    } catch(e){ console.error(e); }
    return r;
  };
})();

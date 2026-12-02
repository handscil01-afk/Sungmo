# 사무실 찾기 (office-hunt) 작업기록

손잡다장애인자립생활센터가 동작구 안에서 노유자시설 사무실을 구하는 일을 직원 6~7명이 휴대폰으로 나눠 기록하는 앱.
폴더 `office-hunt/`, Firebase RTDB 루트 `office1`(프로젝트 handscil-sports), `?demo=1` 연습 모드.

## 확정 방침
- 구조: `index.html` + `css/app.css` + `js/*.js`(일반 script, 빌드 없음). caption 앱의 store.js(firebaseDB/demoDB)·pwa.js·util.js 패턴 재사용. Firebase SDK는 `caption/vendor/` 복사 + 라이선스.
- 마스터: `office1/meta/master`가 비어 있을 때 처음 시작한 기기. 초대 키 `secret/key`(마스터만 읽음), 링크 `#k=키`. 마스터 복구 코드 `secret/recovery`.
- 규칙 설계(서버 `sports-day/database.rules.json`의 `office1` 부분을 추가만 함):
  - `meta`: 누구나 읽기(마스터 uid·이름만). 쓰기는 비어 있을 때 처음 시작하는 기기, 또는 `recover/<내uid>`에 복구 코드를 넣어 맞는 기기.
  - `join/<uid>/key`: 본인만 쓰기, 값이 `secret/key`와 같을 때만. `members/<uid>`는 join 키가 맞고 차단(`banned`) 아닐 때만 만들 수 있음(키가 노출되지 않게 members 읽기는 마스터·본인만).
  - `roster/<uid>`: 직원 목록(이름·기기·마지막 접속), 회원이 읽음, 본인이 씀. 마스터는 지울 수 있음.
  - 자료(`agencies`, `listings`, `log`, `config`): 회원만 읽기·쓰기, `by`는 자기 uid, 메모는 쓴 사람만 고치기·지우기.
  - 직원 내보내기·키 재발급·복구 코드 바꾸기는 마스터만.
- 공공데이터: 아래 "공공데이터" 참고.

## 진행 기록
- (시작) CLAUDE.md, caption/js/store.js·pwa.js·util.js, sports-day/database.rules.json 구조 확인. 현재 브랜치 claude/cool-feynman-dd5qbd.
- 공공데이터: seoul/data.go.kr/localdata/브이월드/네이버/구글 모두 이 환경의 외부 접속 제한(프록시 403, openapi.seoul.go.kr 연결 끊김)으로 막힘. 우회하지 않음. `office-hunt/data/dongjak-seed.json`은 빈 틀(items: [])로 두고, 앱에서 CSV·JSON 불러오기로 넣을 수 있게 함. 네이버 검수도 같은 이유로 못 함(앱의 "네이버에서 확인" 버튼·실재 확인 표시로 직원이 확인).
- 서버 규칙: sports-day/database.rules.json 끝에 office1 추가(다른 앱 규칙 그대로). Firebase 에뮬레이터(firebase-tools 13, java)가 이 환경에서 떠서 규칙 시험 53건 모두 통과(시험 스크립트는 scratchpad/tools/rulestest.mjs).
- 앱 파일 작성: index.html, css/app.css, js/{config,util,store,pwa,data,core,session,lists,detail,settings,app}.js, manifest, sw.js, 아이콘 3종, vendor(복사).

## 시험 (완료)
- 규칙: 에뮬레이터(`--project handscil-sports`로 띄워야 앱의 RTDB_URL 이름공간과 규칙이 맞음) 직접 시험 53건 통과(마스터 가로채기·비회원 읽기쓰기·틀린 키·by 위조·메모 남의 것 수정·직원 내보내기·키 재발급·복구 코드 등).
- 앱 전체 흐름: Playwright로 `?demo=1`과 `?emu=1`(진짜 규칙) 둘 다 e2e 2벌 통과, 콘솔 오류 0건. 마스터 시작→복구 코드→초대 링크→두 번째 기기 자동 등록→이름→부동산 추가·상태·메모·다시 연락·기타 상태→매물 추가·점검→실시간 반영(새 변경 n건, 상세 알림, 입력 중 칸 보존)→조건 문구·상태 이름 공유→내보내기·재가입 차단→키 재발급→복구 코드→CSV 내보내기·불러오기.
- 화면: 휴대폰 세로(390×844)·가로(844×390)·태블릿(820×1180) 스크린샷 확인.
- 접근성: aria 스냅샷으로 탭·목록 항목·단추 이름·모달 확인, 모달 초점 가둠·복귀, 탭 방향키(수동 활성).
## 고친 일(시험 중 발견)
- 모달 루트의 data-open 속성이 목록 열기 클릭 처리와 겹쳐 모든 모달 단추가 막힘 → 이름 변경.
- 가입 시 서버가 거절하기 전의 낙관적 로컬 쓰기 때문에 구독이 먼저 시작돼 다음 가입이 안 되던 문제 → 가입·마스터 시작 중에는 화면 전환 보류, 직원 자격이 없어지면 구독 정리(stopData).
- `display-mode: fullscreen`이 전체화면 API로도 참이 되어 전체화면 끄기 단추가 사라지던 문제 → 홈 화면 앱 판정에서 API 전체화면 제외.
- 모달·상세 초점을 늦게 주면 빠른 입력 때 초점을 빼앗아 글이 엉뚱한 칸에 들어감 → 즉시 초점.
## 막힌 일 / 건너뛴 일
- 공공데이터·네이버 검수: 위 "공공데이터" 참고. 동작구 목록은 비어 있음(사람이 파일을 받아 불러오기 필요).
- 실제 휴대폰(보이스오버·톡백·한소네)과 실제 Firebase 서버(규칙 게시 전)에서의 시험은 못 함. 카카오톡 앱 안 브라우저 다시 열기는 코드만 복사(실기기 시험 못 함).
## 남은 일
- Firebase 콘솔에 `sports-day/database.rules.json` 게시(사용자).
- 공공데이터 기본 목록 채우기(사용자가 파일을 받거나, 네트워크가 되는 환경에서 변환).

## 2026-12-02 기본 목록 채움
- 사용자가 서울 열린데이터광장 OA-23037에서 동작구만 CSV(cp949)로 내려받아 줌: 826곳 중 영업중 821곳만 `data/dongjak-seed.json`(version 2)으로 변환. 전화번호 없는 곳 99곳. 휴업 4·업무정지 1 제외.
- openapi.seoul.go.kr:8088은 http 전용이라 이 작업 환경 프록시(HTTPS CONNECT만)로는 못 씀. 네이버 자동 검수는 하지 않음(앱 안 "네이버에서 확인"으로 직원 확인).
- 연습 모드에서 불러오기 시험: 821곳 들어감, 동별 묶음·검색 정상, 오류 0. sw.js 캐시 office-hunt-v2.

## 2판 (동 탭·상세 탭·지도·거리·최근 기록)
- 동 탭: 부동산 목록 위에 role=tablist "동 고르기"(전체 + 곳 수 많은 순 동, 동 미상은 맨 뒤). 숫자는 상태 필터·검색 결과 기준, 마지막 동은 localStorage. 방향키는 이동만, Enter로 선택. 50곳씩 "더 보기". 동별 묶음 제목은 없앰. 정렬 "동별"은 "상호 가나다순"으로 대체(저장된 값 dong은 name으로 읽음).
- 상세 탭: 부동산(상태/메모/매물/정보), 매물(기본/필수·조건/접근성·안전/메모). 머리는 항상 보이고 패널 안에서만 스크롤. 매물은 한 form + 패널 숨기기, 저장 막대는 form 밖에서 `form=` 속성으로 연결. 가로·태블릿은 2열 격자(왼쪽 머리·저장, 오른쪽 탭).
- 최근 기록: `act:{n,by,at,what}`를 실제 행동(saveAgency/saveListing의 what, 메모는 stampParent)에만 씀. 불러오기는 쓰지 않음 → 이미 서버에 있는 821곳(by/at만 있음)은 act가 없어 자동으로 "아직 기록 없음". 머리줄은 기록 중 ref가 `i:`(불러오기)인 것 제외. 서버 규칙: agencies/listings의 `$f` 검증이 객체 act를 막지 않아(자식 규칙 없음, by가 본인이면 통과) **규칙 변경 없음 → 재게시 불필요**. 단 메모 쓸 때 부모에 by/n/at도 함께 씀(규칙이 by==본인을 요구). 에뮬레이터로 act 쓰기를 직접 돌려 보지는 못함(규칙 읽어서 확인만).
- 좌표: pyproj(EPSG:5179→4326)로 `data/dongjak-geo.json` 생성, 819곳(좌표 없는 2곳 제외: 디에이치방배멘토부동산중개법인(분사무소), 렉슨프라퍼티공인중개사사무소). 모두 위도 37.47~37.52·경도 126.90~126.99 안. 동별 평균(노량진동 37.511,126.942 / 사당동 37.485,126.976 등)과 노량진로·사당로 주소 순서가 실제 위치와 맞음. 센터 = 상도로 95 1층 좌표(X=949709.716652, Y=1944696.970183) → 37.500168,126.931043. 이 곳(행복한부동산공인중개사사무소)은 센터와 같은 좌표라 0m로 나옴.
- 지도 링크 근거(이 환경은 외부 접속이 막혀 실제 열어 보지 못함): 카카오 `link/map`·`link/from/…/to/…`는 공식 형식(이름,위도,경도). 네이버 앱 `nmap://place`·`nmap://route/walk`는 공식 URL 스킴(위도·경도). 네이버 웹 길찾기 `map.naver.com/p/directions/출발x,y,이름/도착x,y,이름/-/walk`는 웹 메르카토르(EPSG:3857) 미터 좌표를 쓰는 것으로 기억해 변환해 넣음(확인 못 함). 좌표 없는 곳은 도로명 주소 검색(네이버 `p/search/주소`, 카카오 `link/search/주소`)이고, 주소만 있는 길찾기는 카카오 `?sName=&eName=`(확인 못 함). 주소만으로 만들 수 있는 네이버 길찾기 주소를 몰라 좌표 없는 곳·매물에는 네이버 길찾기 단추를 두지 않음.
- 시험: Playwright ?demo=1 e2e(v2/e2e2.js) 통과·콘솔 오류 0. 스크린샷 v2/shots/(phone/land/tablet).

## 3판 (간단 화면·보기 좋은 화면·아이콘)
- 목표: 화면낭독기·한소네 사용자에게는 상호·거리순만 쫙 나오는 간단 화면, 보는 사람에게는 산뜻한 화면. 다른 앱에서도 쓸 기준 구조.
- 구조: `<html data-view="visual|sr">`(js/view.js)가 기준. 방식은 기기별 localStorage(`off1_view_x`, 연습 모드는 uid별). 갈라지는 부분은 함수 하나씩(agItem_sr/visual, lsItem_sr/visual, agActs_sr/visual, lsActs_sr/visual, logItem 안 분기). 정적 마크업은 `.v-only/.s-only`, 아이콘은 `.ico`(sr에서 display:none)로 CSS가 갈라서 방식을 바꿔도 다시 그릴 것이 적음.
- 방식 고르기: 이름 입력 직후 "어떻게 쓰시겠어요?"(초점은 제목), 이미 이름이 있는 기기에는 한 번. 설정 맨 위 "보는 방식" 라디오, 머리줄 "보는 방식" 단추(sr는 글, visual은 눈 아이콘)로 창을 띄워 바꿈.
- 부동산 목록 sr: 제목 "부동산 n곳" → 부동산 추가 → 검색 → 동 탭 → 상태 select·정렬 select → 오늘 연락할 곳 n곳 단추 → 목록(단추 하나씩). layoutLists()가 정렬 select·오늘 칸을 방식에 맞춰 옮겨 DOM 순서 = 보이는 순서.
- 아이콘: 사용자 그림 25개(img/icons, 128×128)를 ICONS 표로 연결, agency.png 로 존재 확인 후 사용, 없으면 인라인 SVG. 다크 모드에서는 그림 뒤에 밝은 둥근 바탕. sw.js CORE에 png 25개 추가(tools/cut_icons.py 는 제외), 캐시 office-hunt-v5.
- 색 체계(visual): 바탕 #f1f7fa, 주 색 청록 #0a6a7d, 머리줄 청록 그라데이션. 상태 배지 색 토큰 --c-<상태>-bg/fg(안 가 봄 회색·전화함 파랑·연락 기다림 주황·다녀옴 초록·매물 받음 보라·해당 매물 없음 회갈색·제외 빨강·기타 남색). 다크 모드 토큰 별도.
- 시험: scratchpad/v3/e2e3.js (방식·화면 크기·다크 조합). 두 방식 모두 전체 흐름·콘솔 오류 0.

## 4판 (설정 탭·밝기 설정·보는 방식 단추 정리)
- 사용자 요청: 보는 방식은 처음에 고른 뒤 맨 위에 없어도 됨(설정에서만), 밝게/어둡게 설정 추가, 설정을 한 줄로 늘어놓지 말고 탭으로 나눌 것, 스크롤 최대한 적게(모든 앱 공통 규칙). 추가 요청: 부동산 정렬 처음 값은 두 방식 모두 가까운 순, 화면낭독기 방식의 상태·정렬 select 를 한 줄에 절반씩.
- 1단계 머리줄 `#viewBtn`·`viewSwitch`·`openViewModal`·`.viewbtn` CSS 삭제. 처음 고르기 문구는 "나중에 설정에서 언제든 바꿀 수 있어요."
- 2단계 밝기: 저장 `off1_theme`('light'|'dark', 없으면 자동). `applyTheme()`(view.js)가 `<html data-theme>`를 넣고 뺌, `theme-color`·`color-scheme` 메타 갱신. `index.html` head 인라인 스크립트가 저장값을 먼저 적용(깜빡임 방지). CSS 어두운 토큰 4곳(:root, visual 토큰, visual 머리줄, 아이콘 바탕)을 `@media(prefers-color-scheme:dark){ :root:not([data-theme=light]) … }` + `:root[data-theme=dark]` 쌍으로 바꿈. 화면낭독기(검은 바탕)·화면 보며 쓰기 모두 적용.
- 3단계 설정 탭: 하위 탭 줄(role=tablist, aria-label "설정 나누기", 방향키·Home/End, 고른 탭 `off1_settab` 기억). 화면(보는 방식·밝기·글자 크기 라디오, 자동 전체화면, 설치·전체화면) / 내 정보(이름, 이 기기, 접속한 직원) / 문구(안쪽 탭: 조건 문구·부동산 상태·매물 상태, `off1_txtab`) / 자료(내보내기, 불러오기, 마스터만 기본 목록, 앱 정보) / 마스터(마스터 기기에만: 초대 링크, 키 새로 만들기, 복구 코드). 탭 전환 시 초점은 패널 제목(h2, 눈에는 안 보이게 숨김 — 탭 이름과 같은 글). 휴대폰 세로 390×844에서 모든 패널이 스크롤 없이 들어감. 가로 폭 640px 이상은 2열.
- 4단계 정렬: 저장 키를 `off1_agSort2`로 올리고 기본 'near'(예전 저장값은 무시되어 한 번 가까운 순으로 바뀜). sr 방식의 부동산·매물 위 상태·정렬 select 는 한 줄 절반씩(layoutLists 가 매물 정렬 칸도 옮김).
- 시험: scratchpad/v4/e2e4.js (두 방식 × 휴대폰 세로·가로·태블릿). 가로 휴대폰(높이 390)은 머리줄·탭 줄이 커서 설정 패널이 어쩔 수 없이 스크롤됨. sw.js 캐시 office-hunt-v6.


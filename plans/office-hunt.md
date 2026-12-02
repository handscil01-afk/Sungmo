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

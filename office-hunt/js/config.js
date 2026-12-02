'use strict';
/* ===================== 설정 =====================
   가을운동회 점수판(sports-day)·점자 골든벨·문자통역과 같은 파이어베이스 프로젝트(handscil-sports)를 씀.
   사무실 찾기 자료는 Realtime Database 의 office1 아래에만 둠 (규칙: sports-day/database.rules.json 의 office1 부분) */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDihHD0cldHyY0MWViA_R0yb-nkIoJ_-4I",
  authDomain: "handscil-sports.firebaseapp.com",
  projectId: "handscil-sports",
  storageBucket: "handscil-sports.firebasestorage.app",
  messagingSenderId: "431367162993",
  appId: "1:431367162993:web:fa488b8e5d0acc98ffdfd0"
};
const ROOT = 'office1';
const RTDB_URL = 'https://handscil-sports-default-rtdb.asia-southeast1.firebasedatabase.app';
const QS = new URLSearchParams(location.search);
// 주소 뒤에 ?demo=1 을 붙이면 이 브라우저에만 저장하는 연습 모드 (탭마다 다른 기기처럼 동작)
const DEMO = QS.has('demo');
// 개발용: 내 PC(localhost)에서 ?emu=1 을 붙이면 Firebase 에뮬레이터에 연결
const EMU = QS.has('emu') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const APP_VER = '1';                          // 판 번호 (바꾸면 sw.js 캐시 이름도)
const APP_ADDR = 'handscil01-afk.github.io/Sungmo/office-hunt/';

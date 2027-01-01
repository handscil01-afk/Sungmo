#!/bin/sh
# 배경음악 만들기: 받은 노래 파일(mp3·wav)을 게임이 조각내 틀 수 있는 모양으로 바꿈 (js/bgm.js 머리말 참고)
# 사용법: sh baseball/tools/bgm_build.sh 원본.mp3 이름 [앞에서 자를 초] [끝 초]   → baseball/bgm/이름.mp3
# - 앞에 무음 3프레임(0.072초)을 붙임: 첫 조각도 다른 조각처럼 3프레임을 버리고 시작하게
# - 128kbps 고정, 프레임끼리 데이터를 빌리지 않게(-reservoir 0), 머리표 없음: 프레임 하나가 꼭 384바이트라 아무 데서나 잘라도 그대로 풀림
# 새 노래를 넣으면 js/bgm.js의 BGM_SONG에 길이(프레임 수)와 반복 길이(마디 수 × 4박 × 60 ÷ 빠르기)를 적고, sw.js의 BGM 이름을 하나 올림
set -e
src=$1; name=$2; from=${3:-0}; to=${4:-600}; out=$(dirname "$0")/../bgm/$name.mp3
ffmpeg -v error -y -i "$src" -map 0:a -map_metadata -1 -af "atrim=$from:$to,asetpts=PTS-STARTPTS,areverse,afade=t=in:d=0.25,areverse,volume=-2dB,aresample=48000,adelay=3456S:all=1" \
  -ac 2 -c:a libmp3lame -b:a 128k -reservoir 0 -write_xing 0 -id3v2_version 0 -write_id3v1 0 "$out"
echo "$name: $(( $(wc -c < "$out") / 384 ))프레임"

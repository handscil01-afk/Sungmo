# 5차 녹음(캐스터 목소리, 문자 중계): '소리와 글로 하기'에서 문자 중계 문장을 녹음한 목소리로 읽기 위한 조각
# 사용법: python3 baseball/tools/voice5_relay.py 조각목록.json 출력.md
#   조각목록.json: {phr:[문구…], num:[숫자 붙은 말…]} (컴퓨터끼리 경기의 기록 문장에서 선수 이름·팀·숫자·구종·수비 위치를 빼고 남은 조각)
#   voice/guide-lines.json에 G5- 묶음으로 더하고(이미 있으면 바꿈), 붙여 넣을 녹음 프롬프트를 만듦
import sys, json, os
src, md = sys.argv[1:3]
here = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(here, '..', 'voice', 'guide-lines.json')
g = json.load(open(P)); d = json.load(open(src))
g['bundles'] = [b for b in g['bundles'] if not b['code'].startswith('G5')]
used = {l['id'] for b in g['bundles'] for l in b['lines']}
VOICE = 'Puck'
STYLE = '한국어 스포츠 중계 캐스터, 30대 남성. 큰 외침이 아니라 경기 상황을 자세히 짚어 주는 차분하고 또렷한 중계 말투. 일정한 속도로 또박또박. 문장 끝의 말줄임표(…)는 살짝 늘여 읽음.'
new = []
def add(title, texts, start):
    for k in range(0, len(texts), 18):
        n = len(new) + 1; code = f'G5-{n:02d}'
        lines = [{ 'id': f'x_{start + k + i:03d}', 'text': t } for i, t in enumerate(texts[k:k + 18])]
        new.append({ 'code': code, 'title': f'{title} {k // 18 + 1}', 'voice': VOICE, 'lines': lines })
add('문자 중계 문장', d['phr'], 1)
add('숫자 붙은 말', d['num'], 600)
g['bundles'] += new; g['style5'] = STYLE
json.dump(g, open(P, 'w'), ensure_ascii=False, indent=1)
tot = sum(len(b['lines']) for b in new)
out = [f'# 손잡다 야구: 문자 중계 녹음 프롬프트 (캐스터 목소리)\n\n묶음 {len(new)}개, 문장 {tot}개입니다. 묶음 하나씩 회색 칸 전체를 복사해 붙여 넣으세요.',
       f"목소리는 캐스터와 같은 {VOICE}(캐스터 이하늘)입니다. 만든 파일 이름은 각 칸 맨 앞의 [묶음 번호]로 저장해 주세요.",
       '문장 사이를 2초씩 꼭 쉬어야 자를 수 있습니다. 안내문까지 읽어 버리면 그 묶음만 다시 만들어 주세요.\n']
for k, b in enumerate(new, 1):
    body = '\n\n'.join(l['text'] for l in b['lines'])
    out.append(f"## {k}. {b['code']} · {b['title']} · {len(b['lines'])}문장\n\n```\n[{b['code']}] Voice: {VOICE}\n\n"
        'Read the following Korean lines aloud exactly as written, word for word, in order. Do not read these instructions. '
        'Do not add, remove, repeat, or improvise anything. Read numbers in natural Korean. Pause for about two seconds of complete silence between lines.\n'
        f"Voice and tone: {STYLE}\n\nLines:\n{body}\n```\n")
open(md, 'w').write('\n'.join(out)); print(len(new), tot)

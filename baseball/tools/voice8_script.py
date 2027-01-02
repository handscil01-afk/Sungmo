# 5차 녹음 대본(라디오 중계)을 만듦: python3 baseball/tools/voice8_script.py
# 만드는 것: voice/script5.txt(번호·묶음·아이디·글), voice/prompts5_studio/묶음.txt, docs/VOICE-SCRIPT-STUDIO-5.md
# 그다음 python3 baseball/tools/voice_studio_lines.py 를 돌리면 녹음 앱(voice-studio) 맨 앞에 새 묶음이 나옴
# 녹음을 넣은 뒤에는 python3 baseball/tools/radio_index.py 로 voice/radio.json(조각 길이)을 다시 만듦
import os
H = os.path.dirname(os.path.abspath(__file__)); V = os.path.join(H, '..', 'voice'); D = os.path.join(H, '..', 'docs')
SN = ['김','이','박','최','정','강','조','윤','장','임','한','오','서','신','권','황','안','송','류','홍','전','고','문','양','손','배','백','허','남','노']   # js/data.js SURNAMES와 같은 차례
B = [
 ('R1', '또렷하고 친근한 라디오 중계 목소리. 타자를 소개하며 이름을 부르는 말. 끝을 살짝 내려 짧게', [(f'sn_{i + 1:02d}', f'{s} 선수.') for i, s in enumerate(SN)], '선수의 성 부르기'),
 ('R2', '라디오를 듣는 사람에게 편안하게 말을 거는 목소리', [
  ('c_rd_open', '여기는 손잡다 야구 라디오, 소리로 만나는 야구 중계방송입니다.'),
  ('c_rd_join1', '지금 막 들어오신 분들을 위해 점수를 다시 알려 드리겠습니다.'), ('c_rd_join2', '방금 함께하신 분들도 반갑습니다. 경기 상황을 전해 드리겠습니다.'),
  ('c_rd_break1', '잠시 숨을 고르고 다시 이어 가겠습니다.'), ('c_rd_break2', '공수가 바뀌는 동안 응원 소리 들으시겠습니다.'),
  ('c_rd_nohit', '오늘은 아직 안타가 없습니다.'), ('c_rd_nohit-2', '아직 첫 안타를 기다리고 있습니다.'),
  ('team_center', '우리 센터 팀'), ('team_center_s', '우리 센터'),
 ], '라디오 인사와 안내'),
]
WHO = '캐스터 이하늘 (지금까지의 녹음과 같은 목소리, 같은 Voice)'
os.makedirs(os.path.join(V, 'prompts5_studio'), exist_ok=True); rows, md, n = [], [], 0
total = sum(len(b[2]) for b in B)
md += ['# 5차 녹음 대본: 라디오 중계', '', f'라디오 중계에서 선수를 "김 선수"처럼 부르고, 라디오다운 인사를 하게 하는 줄입니다. 모두 {total}줄입니다.', '',
 '- 중계 녹음실(voice-studio)을 열면 이 묶음이 맨 앞에 나옵니다.', '- 일부만 녹음해도 됩니다. 코드는 이미 연결되어 있고, 녹음이 없는 줄은 건너뜁니다.', '']
for c, tone, L, d in B:
    st = f'한국어 스포츠 중계 캐스터. {tone}. 문장마다 2초 쉬고 다음 문장을 읽음.'; body = '\n\n'.join(t for _, t in L)
    md += [f'### {c} · {d}', '', f'- **Speaker/Voice**: {WHO}', f'- **Style 칸**: {st}', '- **본문 칸**:', '', '```', body, '```', '', '아이디 순서: ' + ', '.join(f'`{i}`' for i, _ in L), '']
    open(os.path.join(V, 'prompts5_studio', c + '.txt'), 'w', encoding='utf-8').write(f'Speaker: {WHO}\nStyle 칸: {st}\n\n본문 칸 (아래를 그대로 붙여 넣기):\n{body}\n')
    for i, t in L: n += 1; rows.append(f'{n}\t{c}\t{i}\t{t}')
open(os.path.join(V, 'script5.txt'), 'w', encoding='utf-8').write('\n'.join(rows) + '\n'); open(os.path.join(D, 'VOICE-SCRIPT-STUDIO-5.md'), 'w', encoding='utf-8').write('\n'.join(md))
print(len(B), '묶음', total, '줄')

# 6차 녹음(안내 목소리 Kore, 보충): 녹음 목소리로 경기해 보며 기기 음성으로 빠지던 말을 모은 것
#   지금 상황 듣기(0번), 숫자 0~20과 10번~20번, 오늘 타수·안타, 경기 준비 메뉴, 정밀 모드 단계, 키 안내 답
# 사용법: python3 baseball/tools/voice6_guide.py 출력.md  → voice/guide-lines.json에 G6- 묶음을 더하고(이미 있으면 바꿈) 녹음 프롬프트를 만듦
# (voice4_guide.py는 guide-lines.json을 처음부터 다시 쓰므로 G5·G6 뒤에 다시 돌리지 말 것)
import sys, json, os
here = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(here, '..', 'voice', 'guide-lines.json')
g = json.load(open(P)); g['bundles'] = [b for b in g['bundles'] if not b['code'].startswith('G6')]
VOICE = g['voice']; STYLE = g['style']
B = []
def bundle(code, title, lines): B.append({ 'code': code, 'title': title, 'lines': [{ 'id': i, 'text': t } for i, t in lines] })
bundle('G6-01', '지금 상황 듣기', [
  ('g_s_check', '지금 상황 확인'), ('g_s_score', '점수'), ('g_s_count', '볼카운트'), ('g_s_off', '공격'), ('g_s_def', '수비'),
  ('g_s_bat', '타자'), ('g_s_pit', '투수'), ('g_s_run', '주자'), ('g_s_today', '오늘'), ('g_s_pc', '투구 수'), ('g_s_ea', '개'),
  ('g_s_rev', '비디오 판독 남은 기회'), ('g_s_align', '수비 위치'), ('g_s_in', '내야'), ('g_s_of', '외야'), ('g_s_wx', '날씨'),
  ('g_s_nowind', '바람 없음'), ('g_s_q', '지금 질문')])
bundle('G6-02', '숫자 0~17', [(f'g_d_{k}', str(k)) for k in range(0, 18)])
bundle('G6-03', '숫자 18~20, 10번~20번', [(f'g_d_{k}', str(k)) for k in range(18, 21)] + [(f'g_n_{k}', f'{k}번') for k in range(10, 21)] + [('g_b1', '1루'), ('g_b2', '2루'), ('g_b3', '3루')])
bundle('G6-04', '오늘 타수·안타', [(f'g_ab_{k}', f'{k}타수') for k in range(0, 7)] + [(f'g_hit_{k}', f'{k}안타') for k in range(0, 6)] + [('g_s_now', '지금'), ('g_s_none', '없음')])
bundle('G6-05', '경기 준비 메뉴', [
  ('g_q_myteam', '내 팀을 고르세요.'), ('g_q_away', '원정 팀을 고르세요.'), ('g_q_home2', '홈 팀을 고르세요.'), ('g_m_myteam', '내 팀'),
  ('g_q_p1team', '첫째 사람의 팀을 고르세요.'), ('g_q_p2team', '둘째 사람의 팀을 고르세요.'), ('g_m_p1', '첫째 사람'), ('g_m_p2', '둘째 사람'),
  ('g_m_cpu', '컴퓨터'), ('g_m_away', '원정'), ('g_m_home', '홈'), ('g_q_view', '어떤 방식으로 하실지 골라 주세요. 나중에 설정에서 바꿀 수 있습니다.'),
  ('g_m_visual', '화면 보며 하기, 비장애인 모드'), ('g_m_sr', '소리와 글로 하기, 시각장애인 모드'), ('g_m_go', '경기 시작'), ('g_m_reset', '처음부터 다시 고르기'),
  ('g_o_subin', '교체하기'), ('g_q_watch2', '관전 중')])
bundle('G6-06', '정밀 모드 단계·목록 화면', [
  ('g_q_level', '정밀 모드 단계를 고르세요.'), ('g_s_cpu', '고르지 않는 것은 컴퓨터가 정합니다.'), ('g_lv_1', '1단계는 간단 모드입니다.'),
  ('g_lv_2', '2단계'), ('g_lv_3', '3단계'), ('g_lv_4', '4단계'), ('g_lv_one', '하나만 고르기'), ('g_lv_two', '둘 고르기'), ('g_lv_all', '전부 고르기'), ('g_lv_all2', '전부'),
  ('g_q_which', '무엇을 직접 고를까요? 나머지는 컴퓨터가 정합니다.'), ('g_lv_t', '구종만'), ('g_lv_z', '코스만'), ('g_lv_w', '세기만'),
  ('g_lv_tz', '구종과 코스'), ('g_lv_tw', '구종과 세기'), ('g_lv_zw', '코스와 세기'), ('g_lv_free', '내 맘대로 고르기')])
bundle('G6-07', '목록·키 안내', [
  ('g_o_done2', '다 됐어요'), ('g_q_roster', '명단입니다. 위 글을 한 줄씩 읽어 보세요.'), ('g_q_log', '경기 기록입니다. 위 글을 한 줄씩 읽어 보세요.'),
  ('g_o_who', '지금 타자와 투수'), ('g_o_recent', '최근 기록'), ('g_o_throw2', '던지기'),
  ('g_k_cant', '번은 지금 고를 수 없습니다.'), ('g_k_noback', '뒤로 갈 곳이 없습니다.'), ('g_k_game', '경기 중에만 쓰는 키입니다.'),
  ('g_k_again', '우물 정 키를 누르면 선택지를 다시 듣습니다.'), ('g_m_last', '지난번 설정으로 바로 시작')])
ids = [l['id'] for b in g['bundles'] + B for l in b['lines']]; assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1]
g['bundles'] += B
json.dump(g, open(P, 'w'), ensure_ascii=False, indent=1)
tot = sum(len(b['lines']) for b in B)
out = [f'# 손잡다 야구: 안내 목소리 보충 녹음 프롬프트\n\n묶음 {len(B)}개, 문장 {tot}개입니다. 묶음 하나씩 회색 칸 전체를 복사해 붙여 넣으세요.',
       f'목소리는 앞의 안내 목소리와 같은 {VOICE}입니다. 만든 파일 이름은 각 칸 맨 앞의 [묶음 번호]로 저장해 주세요(예: G6_01.wav).',
       '숫자와 짧은 낱말이 많아서 문장 사이를 2초씩 꼭 쉬어야 자를 수 있습니다. 숫자는 "영, 일, 이, 삼…"처럼 읽습니다. 안내문까지 읽어 버리면 그 묶음만 다시 만들어 주세요.\n']
for k, b in enumerate(B, 1):
    body = '\n\n'.join(l['text'] for l in b['lines'])
    out.append(f"## {k}. {b['code']} · {b['title']} · {len(b['lines'])}문장\n\n```\n[{b['code']}] Voice: {VOICE}\n\n"
        'Read the following Korean lines aloud exactly as written, word for word, in order. Do not read these instructions. '
        'Do not add, remove, repeat, or improvise anything. Read each number as a Korean number word (0 is 영). '
        'Pause for about two seconds of complete silence between lines.\n'
        f"Voice and tone: {STYLE}\n\nLines:\n{body}\n```\n")
open(sys.argv[1], 'w').write('\n'.join(out)); print(len(B), tot)

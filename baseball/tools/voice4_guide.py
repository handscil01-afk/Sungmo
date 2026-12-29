# 4차 녹음(안내 목소리): '소리와 글로 하기'를 화면 낭독기·기기 음성 없이 녹음한 목소리만으로 쓰기 위한 문구
# 사용법: python3 baseball/tools/voice4_guide.py 출력.md  → 녹음 프롬프트(묶음마다 한 칸) + baseball/voice/guide-lines.json
# 선수 이름, 투구 수·체력 같은 그때그때 바뀌는 숫자는 녹음할 수 없어서 기기 음성으로 읽음
import sys, json, os
VOICE = 'Kore'
STYLE = '한국어 안내 음성, 차분하고 또렷한 30대 여성 아나운서. 게임 메뉴와 질문을 읽어 주는 목소리. 감정을 싣지 않고 일정한 속도와 높이로, 또박또박.'
B = []
def bundle(code, title, lines): B.append({ 'code': code, 'title': title, 'lines': [{ 'id': i, 'text': t } for i, t in lines] })
bundle('G4-01', '경기 질문 (공격·투구)', [
  ('g_q_bat', '어떻게 할까요?'), ('g_q_bat2', '어떻게 칠까요?'), ('g_q_pitch', '어떤 공을 던질까요?'), ('g_q_def2', '어떻게 승부할까요?'),
  ('g_q_loc', '어디로 던질까요? 몸쪽은 타자 쪽입니다.'), ('g_q_height', '어느 높이로 던질까요? 좌우는 포수가 정합니다.'),
  ('g_q_edge', '얼마나 붙일까요? 바깥쪽 칸일수록 존에서 멀어집니다.'), ('g_q_pow', '얼마나 세게 던질까요?'),
  ('g_q_guess', '무엇을 노릴까요?'), ('g_q_swing', '스윙을 얼마나 세게 할까요? 번호가 클수록 세게 칩니다.'),
  ('g_q_aim', '어느 칸으로 올 공을 노릴까요? 가운데 칸은 노리지 않는 것과 같습니다.'),
  ('g_q_align', '수비 위치를 고르세요.'), ('g_q_tactic', '작전을 고르세요.'), ('g_q_pick', '누구를 견제할까요?'),
  ('g_q_steal', '누구를 뛰게 할까요?'), ('g_q_sub', '누구로 바꿀까요?')])
bundle('G4-02', '경기 질문 (송구·판정·끝)', [
  ('g_thr_gb', '땅볼을 잡았습니다.'), ('g_thr_hit', '공을 잡았습니다. 주자들이 더 가려고 합니다.'), ('g_thr_tag', '뜬공을 잡았습니다. 주자들이 태그업을 노립니다.'),
  ('g_q_throw', '어디로 던질까요?'), ('g_q_appeal', '아슬아슬한 판정입니다. 어떻게 할까요?'), ('g_q_review', '비디오 판독을 신청할까요?'),
  ('g_q_handoff', '기기를 넘겨받았으면 1번을 누르세요.'), ('g_q_more', '더 보기입니다. 무엇을 할까요?'), ('g_q_watch', '관전 중입니다. 무엇을 볼까요?'),
  ('g_q_end', '경기가 끝났습니다. 무엇을 할까요?'), ('g_q_end_as', '올스타전이 끝났습니다. 무엇을 할까요?'), ('g_q_again', '경기가 끝났습니다. 한 판 더 할까요?'),
  ('g_q_wait', '방장이 한 판 더를 고르면 새 경기가 시작됩니다.'), ('g_off', '공격입니다.'), ('g_def', '수비입니다.'), ('g_turn', '차례입니다.'),
  ('g_nokey', '없는 번호입니다.')])
bundle('G4-03', '선택지 (공격)', [
  ('g_o_swing', '치기'), ('g_o_hard', '강하게 치기'), ('g_o_normal', '보통 치기'), ('g_o_contact', '맞히기'), ('g_o_take', '지켜보기'),
  ('g_o_bunt', '번트'), ('g_o_sbunt', '기습 번트'), ('g_o_hitrun', '히트 앤드 런'), ('g_o_hitrun_on', '히트 앤드 런, 걸었음'),
  ('g_o_guess', '노림수'), ('g_o_fast', '직구 계열 노리기'), ('g_o_break', '변화구 노리기'), ('g_o_noguess', '구종 노리지 않기'),
  ('g_o_pull', '당겨치기'), ('g_o_oppo', '밀어치기'), ('g_o_nodir', '방향 노리지 않기'), ('g_o_steal', '도루')])
bundle('G4-04', '선택지 (수비)', [
  ('g_o_throw', '공 던지기'), ('g_o_last', '지난 공 그대로'), ('g_o_sign', '포수 사인대로 던지기'), ('g_o_align', '수비 위치 바꾸기'),
  ('g_o_tactic', '작전'), ('g_o_pickoff', '견제'), ('g_o_ibb', '고의 볼넷'), ('g_o_pchange', '투수 교체'), ('g_o_pstate', '지금 투수 상태 듣기'),
  ('g_o_strike', '스트라이크로 승부'), ('g_o_bait', '유인구'), ('g_o_attack', '정면 승부'), ('g_o_bait2', '유인구 승부'),
  ('g_o_defsub', '대수비'), ('g_o_done', '다 됐어요, 공 고르러 가기'), ('g_o_auto', '맡기기'), ('g_o_more', '더 보기')])
bundle('G4-05', '코스와 붙이기', [
  ('g_z_00', '높은 몸쪽'), ('g_z_01', '높은 가운데'), ('g_z_02', '높은 바깥쪽'), ('g_z_10', '몸쪽'), ('g_z_11', '한가운데'), ('g_z_12', '바깥쪽'),
  ('g_z_20', '낮은 몸쪽'), ('g_z_21', '낮은 가운데'), ('g_z_22', '낮은 바깥쪽'), ('g_h_0', '높게'), ('g_h_1', '가운데 높이'), ('g_h_2', '낮게'),
  ('g_e_in', '존 안쪽으로'), ('g_e_edge', '구석에 걸치게'), ('g_e_out', '존 밖으로 빼기')])
bundle('G4-06', '구종과 세기', [
  ('g_pt_FB', '직구'), ('g_pt_SI', '투심'), ('g_pt_CT', '커터'), ('g_pt_SL', '슬라이더'), ('g_pt_CU', '커브'), ('g_pt_CH', '체인지업'), ('g_pt_FK', '포크'),
  ('g_w_1', '가장 느리게'), ('g_w_2', '아주 가볍게'), ('g_w_3', '힘 빼고'), ('g_w_4', '조금 약하게'), ('g_w_5', '보통'), ('g_w_6', '조금 세게'),
  ('g_w_7', '힘 주고'), ('g_w_8', '전력 투구'), ('g_w_9', '최대 전력')])
bundle('G4-07', '수비 위치·송구·주자', [
  ('g_al_i0', '내야 전진 수비'), ('g_al_i1', '내야 보통 수비'), ('g_al_i2', '내야 후진 수비'), ('g_al_o0', '외야 전진 수비'), ('g_al_o1', '외야 보통 수비'), ('g_al_o2', '외야 후진 수비'),
  ('g_b_0', '1루로'), ('g_b_1', '2루로'), ('g_b_2', '3루로'), ('g_b_3', '홈으로'), ('g_b_none', '던지지 않고 중계'), ('g_b_rec', '컴퓨터 추천'), ('g_b_ai', '컴퓨터가 고르게 하기'),
  ('g_r_1', '1루 주자'), ('g_r_2', '2루 주자'), ('g_r_3', '3루 주자')])
bundle('G4-08', '판정·차례·더 보기', [
  ('g_o_appeal', '강하게 어필하기'), ('g_o_accept', '판정 받아들이기'), ('g_o_review', '판독 신청'), ('g_o_noreview', '신청하지 않기'), ('g_o_ready', '준비됐어요'),
  ('g_o_board', '점수판'), ('g_o_roster', '명단'), ('g_o_autopa', '이번 타석 맡기기'), ('g_o_autoinn', '이번 이닝 맡기기'), ('g_o_set', '설정'),
  ('g_o_leave', '방에서 나가기'), ('g_o_quit', '경기 그만하기'), ('g_o_back', '돌아가기'), ('g_o_cancel', '취소'), ('g_o_chat', '채팅과 음성 대화')])
bundle('G4-09', '관전·경기 끝 메뉴', [
  ('g_o_nextp', '다음 공'), ('g_o_nextpa', '다음 타석'), ('g_o_topa', '이번 타석 끝까지'), ('g_o_toinn', '이번 이닝 끝까지'), ('g_o_toend', '경기 끝까지'),
  ('g_o_career', '육성 화면으로'), ('g_o_league', '리그 화면으로'), ('g_o_allstar', '올스타 휴식기로 돌아가기'), ('g_o_log', '경기 기록 전체'),
  ('g_o_hl', '명장면 다시 보기'), ('g_o_again', '같은 설정으로 다시 하기'), ('g_o_again2', '한 판 더'), ('g_o_home', '처음 화면으로')])
bundle('G4-10', '번호', [(f'g_n_{k}', f'{k}번') for k in range(1, 10)] + [('g_n_0', '0번'), ('g_n_star', '별표'), ('g_n_hash', '우물 정')])
bundle('G4-11', '투구 순서', [(f'g_pn_{k}', f'제{k}구') for k in range(1, 16)])
bundle('G4-12', '볼카운트·아웃', [
  ('g_c_b0', '노 볼'), ('g_c_b1', '원 볼'), ('g_c_b2', '투 볼'), ('g_c_b3', '쓰리 볼'), ('g_c_s0', '노 스트라이크'), ('g_c_s1', '원 스트라이크'), ('g_c_s2', '투 스트라이크'),
  ('g_c_full', '풀카운트'), ('g_out_0', '노 아웃'), ('g_out_1', '원 아웃'), ('g_out_2', '투 아웃')])
bundle('G4-13', '주자 상황·이닝', [
  ('g_run_none', '주자 없음'), ('g_run_1', '주자 1루'), ('g_run_2', '주자 2루'), ('g_run_3', '주자 3루'), ('g_run_12', '주자 1, 2루'), ('g_run_13', '주자 1, 3루'),
  ('g_run_23', '주자 2, 3루'), ('g_run_full', '만루')] + [(f'g_inn_{k}', f'{k}회') for k in range(1, 10)] + [('g_top', '초'), ('g_bot', '말')])
bundle('G4-14', '타순', [(f'g_bat_{k}', f'{k}번 타자') for k in range(1, 10)] + [('g_score', '점수는'), ('g_vs', '대'), ('g_tie', '동점입니다.')])
bundle('G4-15', '처음 화면', [
  ('g_q_home', '무엇을 할까요?'), ('g_m_1p', '혼자 하기'), ('g_m_2p', '둘이 하기'), ('g_m_online', '온라인 대전'), ('g_m_league', '리그'), ('g_m_career', '선수 육성'),
  ('g_m_watch', '컴퓨터끼리 관전'), ('g_m_resume', '이어하기'), ('g_m_help', '설정과 게임 방법'), ('g_m_install', '홈 화면에 설치하기'), ('g_m_mini', '미니게임'),
  ('g_q_mode', '어떤 모드로 할까요?'), ('g_m_simple', '간단 모드'), ('g_m_detail', '정밀 모드, 직접 고르기'), ('g_m_manager', '감독 모드')])
bundle('G4-16', '경기 준비', [
  ('g_q_simple', '간단 모드를 어떻게 진행할까요?'), ('g_m_onebyone', '공 하나씩'), ('g_m_perpa', '타석 한 번에'), ('g_q_team', '어느 팀으로 할까요?'), ('g_q_team2', '상대 팀을 고르세요.'),
  ('g_m_anyteam', '아무 팀이나'), ('g_m_prevteam', '앞 쪽 팀 보기'), ('g_m_nextteam', '다른 팀 더 보기'), ('g_q_side', '먼저 공격할까요?'),
  ('g_m_first', '먼저 공격'), ('g_m_later', '나중에 공격'), ('g_m_random', '무작위'), ('g_q_inn', '몇 이닝 경기를 할까요?')])
bundle('G4-17', '경기 준비 2', [(f'g_m_inn{k}', f'{k}이닝') for k in (1, 3, 5, 7, 9)] + [
  ('g_q_diff', '컴퓨터 팀의 수준을 고르세요.'), ('g_m_easy', '쉬움'), ('g_m_normal', '보통'), ('g_m_hard', '어려움'),
  ('g_q_start', '이대로 시작할까요?'), ('g_m_start', '시작하기'), ('g_m_change', '바꾸기')])
bundle('G4-18', '팀 이름', [
  ('g_t_star', '손잡다 핸즈'), ('g_t_whale', '서울 블루웨일즈'), ('g_t_thunder', '대구 썬더볼츠'), ('g_t_hawk', '부산 레드호크스'), ('g_t_swallow', '광주 스위프트'),
  ('g_t_turtle', '인천 스톤터틀즈'), ('g_t_meteor', '대전 메테오스'), ('g_t_knight', '수원 나이츠'), ('g_t_beacon', '창원 비컨스'), ('g_t_windy', '제주 윈디스'),
  ('g_t_center', '우리 팀'), ('g_t_dream', '드림 올스타'), ('g_t_nanum', '나눔 올스타')])
here = os.path.dirname(os.path.abspath(__file__))
ids = [l['id'] for b in B for l in b['lines']]; assert len(ids) == len(set(ids))
json.dump({ 'voice': VOICE, 'style': STYLE, 'bundles': B }, open(os.path.join(here, '..', 'voice', 'guide-lines.json'), 'w'), ensure_ascii=False, indent=1)
out = [f'# 손잡다 야구: 안내 목소리 녹음 프롬프트\n\n묶음 {len(B)}개, 문장 {len(ids)}개입니다. 묶음 하나씩 회색 칸 전체를 복사해 붙여 넣으세요.',
       f'목소리는 모두 {VOICE}입니다(캐스터·해설과 다른 세 번째 목소리). 만든 파일 이름은 각 칸 맨 앞의 [묶음 번호]로 저장해 주세요.',
       '짧은 낱말이 많아서 문장 사이를 2초씩 꼭 쉬어야 자를 수 있습니다. 안내문까지 읽어 버리면 그 묶음만 다시 만들어 주세요.\n']
for k, b in enumerate(B, 1):
    body = '\n\n'.join(l['text'] for l in b['lines'])
    out.append(f"## {k}. {b['code']} · {b['title']} · {len(b['lines'])}문장\n\n```\n[{b['code']}] Voice: {VOICE}\n\n"
        'Read the following Korean lines aloud exactly as written, word for word, in order. Do not read these instructions. '
        'Do not add, remove, repeat, or improvise anything. Pause for about two seconds of complete silence between lines.\n'
        f"Voice and tone: {STYLE}\n\nLines:\n{body}\n```\n")
open(sys.argv[1], 'w').write('\n'.join(out)); print(len(B), len(ids))

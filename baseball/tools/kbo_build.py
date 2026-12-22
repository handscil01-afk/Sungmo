#!/usr/bin/env python3
"""2026 KBO 정규 시즌 기록(tools/kbo2026/*.txt) -> js/kbo-data.js

기록 출처: 스탯티즈 내맘대로 프로야구 기록실(mykbo.statiz.co.kr), 2026-12-22에 옮겨 적음.
- bat.txt: 포지션별(포수~지명타자) 타석 순 20명. 줄: 랭킹 이름 구단 점수 타석 출장 타수 득점 안타 2루타 3루타 홈런 타점 도루 도루실패 볼넷 삼진 타율 출루율 장타율 OPS
- pit.txt: 이닝 순 130명 + 세이브 순 10명 + 홀드 순 20명 (정렬한 칸이 점수 뒤로 옴)
등급: 타자는 규정 타석(446)의 절반 이상인 선수의 OPS 순위, 투수는 선발 60이닝·불펜 30이닝 이상인 선수의
평균자책점 순위와 WHIP 순위를 더한 순위(선발·불펜 따로). 상위 3% 레전드, 다음 12% 에픽, 다음 35% 레어, 나머지와 기준 미달은 일반.
능력치는 게임 눈금(20~99)에 맞춘 계산값이고, 타석 방향·구종은 기록에 없어 이름으로 정한 값임(실제와 다를 수 있음).
실행: python3 tools/kbo_build.py  (baseball 폴더에서)
"""
import json, re, os, hashlib
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'js', 'kbo-data.js')
POSN = {2:'C', 3:'1B', 4:'2B', 5:'3B', 6:'SS', 7:'LF', 8:'CF', 9:'RF', 10:'DH'}
SPECTRUM = ['C', 'SS', '2B', 'CF', '3B', 'RF', 'LF', '1B', 'DH']   # 어려운 수비 자리부터
TEAMS = ['LG', '한화', 'SSG', '삼성', 'NC', 'KT', 'KIA', '롯데', '두산', '키움']
QUAL_PA = 446          # 규정 타석 144경기 x 3.1
GRADE_CUT = [0.03, 0.15, 0.50]   # 레전드 · 에픽까지 · 레어까지 (누적)
CAP = {'N':75, 'R':82, 'E':90, 'L':99}   # 등급별 능력치 최고값(강화 한도)

def num(s): return float(s.replace(',', ''))
def ip(s):
    w, f = s.split('.'); return int(w) + int(f) / 3
def hsh(s, mod):
    return int(hashlib.md5(s.encode()).hexdigest()[:8], 16) % mod
def cl(v, lo=20, hi=99): return max(lo, min(hi, int(round(v))))

# ---------- 타자 ----------
bats = {}
pos = None
for line in open(os.path.join(HERE, 'kbo2026', 'bat.txt'), encoding='utf-8'):
    line = line.strip()
    m = re.match(r'#pos=(\d+)', line)
    if m: pos = POSN[int(m.group(1))]; continue
    if not line or line[0] == '#': continue
    f = line.split()
    assert len(f) == 21, line
    k = (f[1], f[2])
    if k in bats: bats[k]['pos'].add(pos); continue
    v = list(map(num, f[4:]))
    PA, G, AB, R, H, D2, D3, HR, RBI, SB, CS, BB, SO, AVG, OBP, SLG, OPS = v
    bats[k] = dict(name=f[1], team=f[2], pos={pos}, PA=int(PA), G=int(G), AB=int(AB), H=int(H), d2=int(D2), d3=int(D3), HR=int(HR), RBI=int(RBI), SB=int(SB), BB=int(BB), SO=int(SO), AVG=AVG, OBP=OBP, SLG=SLG, OPS=OPS)

LG_ = dict(AVG=.265, ISO=.130, HRr=.022, BBr=.090, Kr=.175, SBr=.015, T3=.004)
def reg(x, lg, n, k=200):   # 적은 타석은 리그 평균 쪽으로
    return (x * n + lg * k) / (n + k)
for b in bats.values():
    n = b['PA']
    avg = reg(b['AVG'], LG_['AVG'], b['AB'], 180)
    iso = reg(b['SLG'] - b['AVG'], LG_['ISO'], b['AB'], 180)
    hrr = reg(b['HR'] / n, LG_['HRr'], n)
    bbr = reg(b['BB'] / n, LG_['BBr'], n)
    kr = reg(b['SO'] / n, LG_['Kr'], n)
    sbr = reg(b['SB'] / n, LG_['SBr'], n)
    t3 = reg(b['d3'] / n, LG_['T3'], n)
    p = sorted(b['pos'], key=lambda x: SPECTRUM.index(x))
    if len(p) > 1 and p[-1] == 'DH': p = p[:-1] + ['DH']
    b['pos'] = p[0] if not (len(p) > 1 and p[0] == 'DH') else p[1]
    b['alt'] = [x for x in p if x != b['pos']]
    b['con'] = cl(50 + (avg - .265) * 380 - (kr - .175) * 60)
    b['pow'] = cl(48 + (iso - .130) * 230 + (hrr - .022) * 420)
    b['eye'] = cl(50 + (bbr - .090) * 330 + (.175 - kr) * 70)
    b['spd'] = cl(46 + (sbr - .015) * 900 + (t3 - .004) * 2500)
    base = dict(C=58, SS=64, **{'2B':60}, CF=62, **{'3B':56}, RF=54, LF=50, **{'1B':46}, DH=38)[b['pos']]
    b['def'] = cl(base + (b['spd'] - 50) * 0.25 + hsh(b['name'] + 'd', 9) - 4)
    b['aggr'] = cl(50 + (kr - .175) * 150 - (bbr - .090) * 180, 5, 95)
    b['hand'] = 'L' if hsh(b['name'] + b['team'], 100) < 33 else 'R'

qual = sorted([b for b in bats.values() if b['PA'] >= QUAL_PA / 2], key=lambda b: -b['OPS'])
def grade_of(i, n):
    q = (i + 1) / n
    return 'L' if q <= GRADE_CUT[0] + 1e-9 else 'E' if q <= GRADE_CUT[1] + 1e-9 else 'R' if q <= GRADE_CUT[2] + 1e-9 else 'N'
for b in bats.values(): b['gr'] = 'N'
for i, b in enumerate(qual): b['gr'] = grade_of(i, len(qual))
# 레전드는 최소 1명
if not any(b['gr'] == 'L' for b in qual): qual[0]['gr'] = 'L'

# ---------- 투수 ----------
pits = {}
mode = 'IP'
for line in open(os.path.join(HERE, 'kbo2026', 'pit.txt'), encoding='utf-8'):
    line = line.strip()
    if line.startswith('#sort=SV'): mode = 'SV'; continue
    if line.startswith('#sort=HLD'): mode = 'HLD'; continue
    if not line or line[0] == '#': continue
    f = line.split()
    assert len(f) == 24, line
    v = f[4:]
    if mode == 'IP': IP, G, W, L, SV, BS, HLD, BH = v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7]
    elif mode == 'SV': SV, G, W, L, BS, HLD, BH, IP = v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7]
    else: HLD, G, W, L, SV, BS, BH, IP = v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7]
    R, ER, BF, AB, H, D2, D3, HR, BB, SO, WP, ERA = v[8:]
    k = (f[1], f[2], IP, G)
    if k in pits: continue
    pits[k] = dict(name=f[1], team=f[2], IPs=IP, IP=ip(IP), G=int(G), W=int(W), L=int(L), SV=int(SV), HLD=int(HLD), ER=int(ER), BF=int(BF), H=int(H), HR=int(HR), BB=int(BB), SO=int(SO), ERA=num(ERA))
LP = dict(K9=7.6, BB9=3.6, H9=9.0, HR9=0.9)
for p in pits.values():
    n = p['IP']
    p['starter'] = n / p['G'] >= 3.0
    p['WHIP'] = (p['H'] + p['BB']) / n
    k9 = reg(p['SO'] * 9 / n, LP['K9'], n, 40)
    bb9 = reg(p['BB'] * 9 / n, LP['BB9'], n, 40)
    h9 = reg(p['H'] * 9 / n, LP['H9'], n, 40)
    hr9 = reg(p['HR'] * 9 / n, LP['HR9'], n, 40)
    p['ctl'] = cl(50 + (LP['BB9'] - bb9) * 14)
    p['stf'] = cl(50 + (k9 - LP['K9']) * 7 + (LP['H9'] - h9) * 5 + (LP['HR9'] - hr9) * 10)
    p['vel'] = cl(143 + (k9 - 6.5) * 2.2 + (0 if p['starter'] else 1.5), 133, 158)
    p['sta'] = cl(78 + (n / p['G'] - 5) * 12, 62, 115) if p['starter'] else cl(30 + (n / p['G'] - 1) * 16, 20, 45)
    p['hand'] = 'L' if hsh(p['name'] + p['team'], 100) < 28 else 'R'
    pool = ['SL', 'CU', 'CH', 'FK', 'SI', 'CT']
    ex = sorted(pool, key=lambda c: hsh(p['name'] + p['team'] + c, 997))[:3 if p['starter'] else 2]
    p['pitches'] = ['FB'] + ex
    p['role'] = '마무리' if p['SV'] >= 10 else ''
for role in (True, False):
    need = 60 if role else 30
    qs = [p for p in pits.values() if p['starter'] == role and p['IP'] >= need]
    era = sorted(qs, key=lambda p: p['ERA']); wh = sorted(qs, key=lambda p: p['WHIP'])
    sc = {id(p): era.index(p) + wh.index(p) + p['ERA'] / 100 for p in qs}
    qs.sort(key=lambda p: sc[id(p)])
    for i, p in enumerate(qs): p['gr'] = grade_of(i, len(qs))
    if qs and not any(p['gr'] == 'L' for p in qs): qs[0]['gr'] = 'L'
for p in pits.values(): p.setdefault('gr', 'N')

# 등급마다 주요 능력치에 조금 더해 주고(등급 차이가 느껴지게), 등급 최고값(강화 한도)을 넘지 않게
BONUS = {'N':0, 'R':1, 'E':3, 'L':6}
for b in bats.values():
    for s_ in ('con', 'pow', 'eye'): b[s_] = cl(b[s_] + BONUS[b['gr']])
    for s_ in ('con', 'pow', 'eye', 'spd', 'def'): b[s_] = min(CAP[b['gr']], b[s_])
for p in pits.values():
    for s_ in ('ctl', 'stf'): p[s_] = min(CAP[p['gr']], cl(p[s_] + BONUS[p['gr']] * 1.4))

# ---------- 내보내기 (짧은 배열) ----------
def bid(b): return 'k' + hashlib.md5(('b' + b['name'] + b['team']).encode()).hexdigest()[:6]
def pid(p): return 'k' + hashlib.md5(('p' + p['name'] + p['team'] + p['IPs']).encode()).hexdigest()[:6]
B = sorted(bats.values(), key=lambda b: (TEAMS.index(b['team']), -b['PA']))
P = sorted(pits.values(), key=lambda p: (TEAMS.index(p['team']), -p['IP']))
ids = set()
rows_b, rows_p = [], []
for b in B:
    i = bid(b); assert i not in ids; ids.add(i)
    rows_b.append([i, b['name'], TEAMS.index(b['team']), b['pos'], '/'.join(b['alt']), b['gr'], b['hand'], b['con'], b['pow'], b['eye'], b['spd'], b['def'], b['aggr'],
                   b['G'], b['PA'], b['AVG'], b['HR'], b['RBI'], b['SB'], b['OBP'], b['SLG'], b['OPS']])
for p in P:
    i = pid(p); assert i not in ids; ids.add(i)
    rows_p.append([i, p['name'], TEAMS.index(p['team']), 1 if p['starter'] else 0, p['role'], p['gr'], p['hand'], p['vel'], p['ctl'], p['stf'], p['sta'], ''.join(x[0] + x[1] for x in p['pitches'][1:]),
                   p['G'], p['IPs'], p['W'], p['L'], p['SV'], p['HLD'], p['SO'], p['ERA'], round(p['WHIP'], 2)])
js = ["'use strict';",
      "/* ===================== 2026 KBO 선수 카드 자료 (자동으로 만든 파일: tools/kbo_build.py) =====================",
      "   기록 출처: 스탯티즈 내맘대로 프로야구 기록실(mykbo.statiz.co.kr), 2026 정규 시즌. 사진과 구단 로고는 넣지 않음.",
      "   등급(gr): L 레전드 · E 에픽 · R 레어 · N 일반. 능력치는 게임 눈금으로 바꾼 값. 타석 방향과 구종은 기록에 없어 이름으로 정한 값(실제와 다를 수 있음)",
      "   타자 칸: id, 이름, 구단 번호, 주 포지션, 다른 포지션(/로 구분), 등급, 손, 컨택, 파워, 선구안, 스피드, 수비, 적극성, 경기, 타석, 타율, 홈런, 타점, 도루, 출루율, 장타율, OPS",
      "   투수 칸: id, 이름, 구단 번호, 선발(1), 역할, 등급, 손, 구속, 제구, 구위, 체력, 구종(FB 뒤에 붙는 것), 경기, 이닝, 승, 패, 세이브, 홀드, 삼진, 평균자책점, WHIP */",
      "const KBO = {",
      "  season: 2026, src: '스탯티즈 내맘대로 프로야구 기록실 (2026 정규 시즌)',",
      "  teams: " + json.dumps(TEAMS, ensure_ascii=False) + ",",
      "  cap: " + json.dumps(CAP) + ",",
      "  bat: [",
      *["    " + json.dumps(r, ensure_ascii=False, separators=(',', ':')) + "," for r in rows_b],
      "  ],",
      "  pit: [",
      *["    " + json.dumps(r, ensure_ascii=False, separators=(',', ':')) + "," for r in rows_p],
      "  ],",
      "};",
      "if(typeof module !== 'undefined') module.exports = { KBO };", ""]
open(OUT, 'w', encoding='utf-8').write('\n'.join(js))
from collections import Counter
print('batters', len(B), Counter(b['gr'] for b in B), 'qual', len(qual))
print('pitchers', len(P), Counter(p['gr'] for p in P), 'starters', sum(p['starter'] for p in P))
print('pos', Counter(b['pos'] for b in B))

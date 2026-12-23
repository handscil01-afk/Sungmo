#!/usr/bin/env python3
"""한국어·일본어 위키백과에서 옮겨 적은 시즌별 기록(source/*.txt) -> kbo-history.js
실행: node -e "console.log(JSON.stringify(require('../../js/kbo-data.js').KBO))" > /tmp/kbo.json && python3 kbo_history_build.py /tmp/kbo.json  (결과가 이 폴더에 생기면 js 폴더로 옮김)
능력치와 등급은 baseball/tools/kbo_build.py와 같은 식을 씀. 다른 점은 파일 머리말에 적음."""
import json, re, os, sys, glob
HERE = os.path.dirname(os.path.abspath(__file__))
KBO = json.load(open(sys.argv[1], encoding='utf-8'))
T = KBO['teams']; CAP = KBO['cap']; READ = '2026-12-23'
# 위키 표의 오타를 같은 표 안의 루타·평균자책점·통산 줄로 확인해 바로잡은 값: (이름, 연도, 칸, 원래, 바로잡음)
FIXB = [('구자욱',2016,'HR',24,14),('구자욱',2022,'H',119,120),('최정',2006,'TB',None,109),('최정',2020,'D2',40,22),('최정',2021,'D3',0,1),
 ('김현수',2020,'H',151,181),('최형우',2013,'AB',573,511),('한동희',2023,'AB',353,319),('양의지',2014,'AB',266,296),
 ('김휘집',2022,'D2',13,12),('김휘집',2022,'TB',None,112),('장성우',2023,'TB',None,173),('홍창기',2024,'AB',637,524),
 ('오지환',2017,'AB',300,335),('오지환',2017,'H',85,91),('오지환',2020,'AB',591,526),('오지환',2021,'AB',532,464),('오지환',2021,'H',62,118),('오지환',2021,'D3',19,2),
 ('심우준',2024,'R',222,22),('채은성',2024,'TB',None,202),('최재훈',2013,'H',14,24),('최재훈',2022,'AB',264,364),
 ('이지영',2016,'H',126,116),('이지영',2016,'HR',12,7),('이지영',2018,'HR',8,2),
 ('김상수',2016,'H',117,97),('김상수',2016,'HR',9,3),('김호령',2016,'H',127,121),('황성빈',2022,'AB',302,320),('박찬호',2019,'HR',0,2),
 ('전의산',2023,'H',67,27),('전의산',2023,'BB',25,15),('안재석',2021,'TB',66,69),('김동헌',2023,'TB',61,66),('권동진',2021,'AB',86,67),('오윤석',2022,'RBI',4,37),('박정현',2021,'D3',1,0),('박정현',2022,'D3',0,1),('김도환',2024,'TB',1,0),
 # 일본어 위키 표에서 고의4구와 사구가 서로 바뀐 줄 (타석·출루율·통산 사구 77개와 맞춤)
 ('디아즈',2025,'HBP',10,6),('김현수',2022,'HBP',7,5),('김현수',2023,'HBP',4,1)]
FIXP = [('이승민',2020,'IP','2.1','26.1'),('김재윤',2024,'IP','65.0','66.0'),('전상현',2024,'IP','50.0','66.0'),('박상원',2022,'ER',4,3),
 ('류현진',2010,'BF',456,756),('노경은',2015,'IP','57.1','58.1'),('노경은',2016,'IP','9.2','94.2'),('임기영',2024,'HR',61,8),('소형준',2022,'ER',55,58),
 ('배제성',2023,'IP','103.1','130.1'),('곽도규',2023,'IP','12.2','11.2'),('최준용',2022,'R',0,35),('최준용',2022,'ER',0,32),
 ('이용찬',2024,'ER',47,37),('조영건',2025,'ER',9,49),('김범수',2022,'IP','68.0','66.0'),('김범수',2023,'IP','66.1','62.1'),
 ('이민석',2022,'ERA','5.38','5.88'),('이민석',2022,'R',20,27),('양창섭',2022,'G',2,9),('양창섭',2022,'ERA','9.82','8.41'),
 ('김진호',2022,'IP','54.0','42.2'),('이상규',2020,'ER',22,23),('이상규',2020,'R',22,23),('이상규',2021,'IP','30.1','6.0'),
 ('조상우',2014,'ER',29,19),('조병현',2021,'L',2,0),('박세웅',2022,'ER',16,68)]
# 위키 표에 타석·출루율이 그대로 적혀 있는 선수(희생타까지 든 진짜 값). REAL[이름][연도] = (타석 또는 None, 출루율 또는 None)
REAL = json.load(open(os.path.join(HERE, 'source', 'real_obp.json'), encoding='utf-8'))
for l in open(os.path.join(HERE, 'source', 'real_ja.txt'), encoding='utf-8'):
    if l.strip() and l[0] != '#':
        nm, y, pa, ob = l.split(); REAL.setdefault(nm, {})[y] = (int(pa), float(ob))
# 2026 카드의 손 표시가 많이 틀려서 공개 자료로 확인한 손(source/hand.txt)을 씀. HAND[pid] = 'L'·'R'·'S'(양손)
def load_hands():
    m, kind, h = {}, None, None
    for l in open(os.path.join(HERE, 'source', 'hand.txt'), encoding='utf-8'):
        l = l.strip()
        if not l or l[0] == '#': continue
        if l[0] == '[': kind, h = ('pit' if l[1] == '투' else 'bat'), l[4]; continue
        for w in l.split():
            ids = [w[2:]] if w[:2] == 'k:' else [r[0] for r in KBO[kind] if r[1] == w]
            assert ids, w
            for i in ids: assert i not in m, w; m[i] = h
    return m
HAND = load_hands()
def hand_of(c): h = HAND.get(c[0]); return h if h in ('L', 'R') else c[6]   # 양손이거나 확인 못 한 선수는 카드 값 그대로
BC = 'G AB R H D2 D3 HR TB RBI SB BB HBP SO'.split()
PC = 'ERA G W L SV HLD BF IP H HR BB HBP SO R ER'.split()

def load(kind, cols):
    out = []
    for fn in sorted(glob.glob(os.path.join(HERE, 'source', kind + '_*.txt'))):
        for l in open(fn, encoding='utf-8'):
            l = l.strip()
            if not l or l[0] == '#': continue
            if l[0] == '@':
                a = l[1:].split('|'); out.append(dict(name=a[0], card=a[1], title=a[2], pid=(a + [None])[3] if len(a) > 3 else None, rows=[])); t = None
            elif l[0] == 'T': t = l[2:]
            elif l[0] == 'C': continue
            else:
                f = l.split(); assert len(f) == len(cols) + 1, l
                d = dict(zip(cols, f[1:]))
                for c in cols:
                    if c not in ('ERA', 'IP'): d[c] = int(d[c])
                out[-1]['rows'].append([int(f[0]), t.split('/')[-1], d])
    return out
def fix(ps, F):
    n = 0
    for nm, y, c, old, new in F:
        r = [r for p in ps if p['name'] == nm for r in p['rows'] if r[0] == y]
        assert len(r) == 1, (nm, y)
        if old is not None: assert r[0][2][c] == old, (nm, y, c, r[0][2][c])
        r[0][2][c] = new; n += 1
    return n
def cl(v, lo=20, hi=99): return max(lo, min(hi, int(round(v))))
def reg(x, lg, n, k): return (x * n + lg * k) / (n + k)
def ip(s): w, f = s.split('.'); return int(w) + int(f) / 3
LG_ = dict(AVG=.265, ISO=.130, HRr=.022, BBr=.090, Kr=.175, SBr=.015, T3=.004)
LP = dict(K9=7.6, BB9=3.6, H9=9.0, HR9=0.9)
BASE = dict(C=58, SS=64, **{'2B':60}, CF=62, **{'3B':56}, RF=54, LF=50, **{'1B':46}, DH=38)
BONUS = {'N':0, 'R':1, 'E':3, 'L':6}
def sched(y): return 144 if y >= 2015 else 128 if y >= 2013 else 133 if y >= 2009 else 126 if y >= 2005 else 133

def bat_ab(d, PA, OBP, pos, gr):
    AVG = d['H'] / d['AB'] if d['AB'] else 0; SLG = d['TB'] / d['AB'] if d['AB'] else 0; n = max(PA, 1)
    avg = reg(AVG, LG_['AVG'], d['AB'], 180); iso = reg(SLG - AVG, LG_['ISO'], d['AB'], 180)
    hrr, bbr, kr, sbr, t3 = [reg(d[a] / n, LG_[b], PA, 200) for a, b in (('HR','HRr'),('BB','BBr'),('SO','Kr'),('SB','SBr'),('D3','T3'))]
    b = dict(con=cl(50 + (avg - .265) * 380 - (kr - .175) * 60), pow=cl(48 + (iso - .130) * 230 + (hrr - .022) * 420),
             eye=cl(50 + (bbr - .090) * 330 + (.175 - kr) * 70), spd=cl(46 + (sbr - .015) * 900 + (t3 - .004) * 2500))
    b['def'] = cl(BASE[pos] + (b['spd'] - 50) * 0.25)
    aggr = cl(50 + (kr - .175) * 150 - (bbr - .090) * 180, 5, 95)
    for s in ('con', 'pow', 'eye'): b[s] = cl(b[s] + BONUS[gr])
    return [min(CAP[gr], b[s]) for s in ('con', 'pow', 'eye', 'spd', 'def')] + [aggr]
def pit_ab(d, n, st, gr):
    k9, bb9, h9, hr9 = [reg(d[a] * 9 / n, LP[b], n, 40) for a, b in (('SO','K9'),('BB','BB9'),('H','H9'),('HR','HR9'))]
    ctl = cl(50 + (LP['BB9'] - bb9) * 14); stf = cl(50 + (k9 - LP['K9']) * 7 + (LP['H9'] - h9) * 5 + (LP['HR9'] - hr9) * 10)
    vel = cl(143 + (k9 - 6.5) * 2.2 + (0 if st else 1.5), 133, 158)
    sta = cl(78 + (n / d['G'] - 5) * 12, 62, 115) if st else cl(30 + (n / d['G'] - 1) * 16, 20, 45)
    return [vel, min(CAP[gr], cl(ctl + BONUS[gr] * 1.4)), min(CAP[gr], cl(stf + BONUS[gr] * 1.4)), sta]

# 등급 기준: 2026 카드에서 같은 등급을 받은 선수들의 성적 안에서 몇 번째에 드는지
CUT = [('L', .03), ('E', .15), ('R', .50)]
def gr_of(q): return next((g for g, c in CUT if q <= c + 1e-9), 'N')
QB = sorted([r[21] for r in KBO['bat'] if r[14] >= 223], reverse=True)
def grade_b(ops, PA, y):
    if PA < 223 * sched(y) / 144: return 'N'
    return gr_of((sum(o > ops for o in QB) + 1) / len(QB))
QP = {st: [(r[19], r[20]) for r in KBO['pit'] if r[3] == st and ip(str(r[13])) >= (60 if st else 30)] for st in (0, 1)}
def pscore(e, w, st): return sum(a < e for a, _ in QP[st]) + sum(b < w for _, b in QP[st])
SC = {st: sorted(pscore(e, w, st) for e, w in QP[st]) for st in (0, 1)}
def grade_p(e, w, n, st, y):
    if n < (60 if st else 30) * sched(y) / 144: return 'N'
    s = pscore(e, w, st); return gr_of((sum(x < s for x in SC[st]) + 1) / len(SC[st]))

def r3(x): return round(x + 1e-9, 3)
def main():
    BP, PP = load('bat', BC), load('pit', PC); nf = fix(BP, FIXB) + fix(PP, FIXP)
    rb, rp, est, src, ja, frm, chk = [], [], {}, {}, {}, {}, []
    def note(p, pid):
        if p['title'].startswith('ja:'):
            ja[pid] = p['title'][3:]
            for y, _, _ in p['rows']:
                if y != 2026: frm[f'{pid}-{y}'] = 'ja'
        else: src[pid] = p['title']
    def card(kind, p):
        c = [r for r in KBO[kind] if r[1] == p['name'] and T[r[2]] == p['card'] and (not p['pid'] or r[0] == p['pid'])]
        assert len(c) == 1, (p['name'], p['card'], len(c)); return c[0]
    for p in BP:
        c = card('bat', p); note(p, c[0])
        for y, t, d in p['rows']:
            PA0 = d['AB'] + d['BB'] + d['HBP']; OBP0 = (d['H'] + d['BB'] + d['HBP']) / PA0 if PA0 else 0
            if d['H'] + d['D2'] + 2 * d['D3'] + 3 * d['HR'] != d['TB']: chk.append(('루타', p['name'], y))
            if y == 2026: chk.append(('2026b', p['name'], d['G'], c[13], d['H'] / d['AB'], c[15], d['HR'], c[16])); continue
            rpa, robp = REAL.get(p['name'], {}).get(str(y), (None, None))
            PA = rpa or PA0; OBP = robp if robp is not None else OBP0
            AVG = d['H'] / d['AB'] if d['AB'] else None; SLG = d['TB'] / d['AB'] if d['AB'] else None
            ops = r3(OBP + (SLG or 0)); g = grade_b(ops, PA, y); i = f'{c[0]}-{y}'
            rb.append([i, c[0], y, p['name'], t, c[3], c[4], g, hand_of(c), *bat_ab(d, PA, OBP, c[3], g), d['G'], rpa,
                       None if AVG is None else r3(AVG), d['HR'], d['RBI'], d['SB'], robp, None if SLG is None else r3(SLG),
                       None if robp is None or SLG is None else r3(robp + r3(SLG))])
            if rpa is None or robp is None: est[i] = [PA, r3(OBP), ops]
    for p in PP:
        c = card('pit', p); note(p, c[0])
        for y, t, d in p['rows']:
            n = ip(d['IP'])
            if y == 2026: chk.append(('2026p', p['name'], d['G'], c[12], float(d['ERA']), c[19], d['IP'], c[13])); continue
            if n == 0: chk.append(('이닝0', p['name'], y)); continue
            if abs(d['ER'] * 9 / n - float(d['ERA'])) > .0101: chk.append(('자책', p['name'], y, round(d['ER'] * 9 / n, 2), d['ERA']))
            st = 1 if n / d['G'] >= 3 else 0; hand = hand_of(c); w = round((d['H'] + d['BB']) / n + 1e-9, 2); e = float(d['ERA']); g = grade_p(e, w, n, st, y)
            v, ct, sf, sa = pit_ab(d, n, st, g)
            pt = c[11] if st == c[3] else c[11][:4] if not st else c[11]
            rp.append([f'{c[0]}-{y}', c[0], y, p['name'], t, st, '마무리' if d['SV'] >= 10 else '', g, hand, v, ct, sf, sa, pt,
                       d['G'], d['IP'], d['W'], d['L'], d['SV'], d['HLD'], d['SO'], e, w])
    # 기록 일부만 확인한 시즌: 카드로는 쓰지 않고 part에 따로 둠
    part, psrc = dict(bat=[], pit=[]), {}
    num = lambda v: None if v == '-' else float(v) if '.' in v else int(v)
    for l in open(os.path.join(HERE, 'source', 'partial.txt'), encoding='utf-8'):
        if not l.strip() or l[0] == '#': continue
        k, nm, tm, y, t, vals, sr = l.strip().split('|'); c = card(k, dict(name=nm, card=tm, pid=None)); i = f'{c[0]}-{y}'
        assert i not in {r[0] for r in rb + rp}, i
        v = vals.split()
        if k == 'bat': assert len(v) == 9; row = [i, c[0], int(y), nm, t, c[3], c[4], None, hand_of(c)] + [None] * 6 + [num(x) for x in v]
        else:
            assert len(v) == 9; ipv = None if v[1] == '-' else v[1]
            row = [i, c[0], int(y), nm, t, c[3], '마무리' if v[4] != '-' and int(v[4]) >= 10 else '', None, hand_of(c)] + [None] * 4 + [c[11], num(v[0]), ipv] + [num(x) for x in v[2:]]
        part[k].append(row); psrc[i] = sr
    order = {r[0]: i for i, r in enumerate(KBO['bat'] + KBO['pit'])}
    for L in (rb, rp, part['bat'], part['pit']): L.sort(key=lambda r: (order[r[1]], r[2]))
    ys = [r[2] for r in rb + rp]
    miss = {k: [f"{r[1]}({T[r[2]]})" for r in KBO[k] if r[0] not in {x[1] for x in L}] for k, L in (('bat', rb), ('pit', rp))}
    J = lambda r: json.dumps(r, ensure_ascii=False, separators=(',', ':'))
    head = open(os.path.join(HERE, 'source', 'header.txt'), encoding='utf-8').read().format(
        nb=len({r[1] for r in rb}), tb=len(KBO['bat']), sb=len(rb), nj=len(frm), npt=len(psrc), np=len({r[1] for r in rp}), tp=len(KBO['pit']), sp=len(rp), y0=min(ys), y1=max(ys), nf=nf, d=READ)
    js = ["'use strict';", head.rstrip(), "const KBO_HIST = {", f"  src: '한국어·일본어 위키백과 각 선수 문서의 연도별 기록 표 (CC BY-SA 4.0, {READ} 읽음)',",
          "  bat: [", *['    ' + J(r) + ',' for r in rb], "  ],", "  pit: [", *['    ' + J(r) + ',' for r in rp], "  ],",
          "  /* 기록 일부만 확인한 시즌. 칸 순서는 위와 같지만 능력치·등급이 null이라 카드로 내보내면 안 되고, 지난 기록 보기에만 쓸 수 있음. 출처는 partSrc */",
          "  part: {", "    bat: [", *['      ' + J(r) + ',' for r in part['bat']], "    ],", "    pit: [", *['      ' + J(r) + ',' for r in part['pit']], "    ],", "  },",
          "  partSrc: " + J(psrc) + ",",
          "  /* 희생타를 뺀 계산값(진짜 기록 아님): 카드 id -> [타석, 출루율, OPS]. 화면에 쓰려면 '약'을 붙이세요. */",
          "  est: {", *['    ' + J(k) + ':' + J(v) + ',' for k, v in est.items()], "  },",
          "  /* 선수(pid)마다 기록을 읽은 한국어 위키백과 문서 제목 */", "  wiki: " + J(src) + ",",
          "  /* 일본어 위키백과 문서 제목(pid마다)과, 거기서 읽은 시즌 카드 id */", "  wikiJa: " + J(ja) + ",", "  fromJa: " + J(sorted(frm)) + ",", "};",
          "if(typeof module !== 'undefined') module.exports = { KBO_HIST };", ""]
    open(os.path.join(HERE, 'kbo-history.js'), 'w', encoding='utf-8').write('\n'.join(js))
    json.dump(dict(miss=miss, chk=chk), open('/tmp/hist_chk.json', 'w'), ensure_ascii=False)
    NM = dict(zip(BC + PC, '경기 타수 득점 안타 2루타 3루타 홈런 루타 타점 도루 볼넷 사구 삼진 평균자책점 경기 승 패 세이브 홀드 타자수 이닝 피안타 피홈런 볼넷 사구 탈삼진 실점 자책점'.split()))
    low = lambda L, k: ', '.join(L)
    U = open(os.path.join(HERE, 'source', 'uncertain.txt'), encoding='utf-8').read()
    fx = [f"- {n} {y}: {NM[c]} {'표와 다름' if o is None else o} → {v}" for n, y, c, o, v in FIXB + FIXP]
    open(os.path.join(HERE, 'kbo-history-gaps.md'), 'w', encoding='utf-8').write(
        f"# KBO 지난 시즌 자료: 빠진 것과 확인이 필요한 것\n\n{READ}에 한국어·일본어 위키백과를 읽고 만든 목록입니다.\n\n"
        f"## 지난 시즌 기록이 없는 선수\n\n타자 {len(miss['bat'])}명: {', '.join(miss['bat'])}\n\n투수 {len(miss['pit'])}명: {', '.join(miss['pit'])}\n\n" + U.strip() +
        f"\n\n## 위키 표의 오타를 바로잡은 칸 ({len(fx)}칸)\n\n같은 표의 루타, 타율, 평균자책점, 통산 줄과 맞는 값으로만 고쳤습니다.\n\n" + '\n'.join(fx) + '\n')
    # 2026 카드에서 손을 바꿀 선수 목록 (kbo-data.js는 여기서 고치지 않음)
    HT = dict(l.strip().split('|') for l in open(os.path.join(HERE, 'source', 'hand_titles.txt'), encoding='utf-8') if l.strip() and l[0] != '#')
    fixh, keep = [], []
    for k in ('bat', 'pit'):
        for c in KBO[k]:
            h = HAND.get(c[0]); s_ = HT.get(c[0]) or ('한국어 위키백과 ' + src[c[0]] if c[0] in src else '한국어 위키백과 ' + c[1])
            row = dict(id=c[0], name=c[1], team=T[c[2]], kind='치는 손' if k == 'bat' else '던지는 손', now=c[6], right=h, source=s_)
            if h in ('L', 'R') and h != c[6]: fixh.append(row)
            elif h not in ('L', 'R'): keep.append(row)
    json.dump(dict(note='kbo-data.js의 손(7번째 칸)이 틀린 선수. now=지금 값, right=바른 값 (L 왼손, R 오른손). keep은 양손 타자나 확인 못 한 선수라 그대로 둠(S 양손).', read=READ, fix=fixh, keep=keep),
              open(os.path.join(HERE, 'kbo-2026-hand-fix.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('손 확인', len(HAND), '바꿀 선수', len(fixh), '그대로', [r['name'] for r in keep])
    from collections import Counter
    print('타자', len({r[1] for r in rb}), '명', len(rb), '시즌', Counter(r[7] for r in rb)); print('투수', len({r[1] for r in rp}), '명', len(rp), '시즌', Counter(r[7] for r in rp)); print(min(ys), max(ys))
main()

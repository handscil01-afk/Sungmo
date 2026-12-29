#!/usr/bin/env python3
"""KBO 레전드 카드 자료: tools/kbo-legend/*.txt -> js/kbo-legend.js

- bat.txt, pit.txt: 한국어 위키백과 선수 문서의 연도별·통산 기록 표를 옮겨 적은 것. who.txt: 손·투구폼·소개
- 한 선수의 대표 시즌마다 카드 한 장. 같은 선수의 카드는 pid(선수 번호)가 같음
- 능력치는 kbo_build.py(2026 카드)와 같은 눈금과 계산식. 구종·구속·수비는 기록에 없어 게임용으로 정한 값
실행: python3 tools/legend_build.py  (baseball 폴더에서). 숫자가 서로 맞지 않는 줄은 화면에 알려 줌
"""
import os, re, json, hashlib
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, 'kbo-legend'); OUT = os.path.join(HERE, '..', 'js', 'kbo-legend.js')
TEAMS = ['LG', '한화', 'SSG', '삼성', 'NC', 'KT', 'KIA', '롯데', '두산', '키움']          # kbo-data.js와 같은 순서
FR = {'MBC':'LG', '빙그레':'한화', 'SK':'SSG', '해태':'KIA', 'OB':'두산', '넥센':'키움', '우리':'키움'}   # 지금 구단으로 이어진 옛 이름. 현대·태평양·삼미·쌍방울은 없어진 구단(-1)
fr = lambda t: TEAMS.index(FR.get(t, t)) if FR.get(t, t) in TEAMS else -1
TB_SRC = {('류중일',1990):182, ('류중일',1991):135, ('류중일',0):1207, ('데이비스',1999):299, ('데이비스',2001):277, ('데이비스',0):1667}   # 출처 표의 루타 (장타율 = 루타 / 타수)
CUT = {3:.18, 2:.55}                # 등급 점수 순위: 위 18% 불멸, 55%까지 전설, 나머지 명예
CAP = {3:99, 2:95, 1:90}            # 등급별 능력치 최고값
BON = {'b':{3:9, 2:6, 1:4}, 'p':{3:12, 2:9, 1:6}}
warn = []
def cl(v, lo=20, hi=99): return max(lo, min(hi, int(round(v))))
def reg(x, lg, n, k): return (x * n + lg * k) / (n + k)
def ip(s): w, f = s.split('.'); return int(w) + int(f) / 3
def num(s): return None if s == '-' else float(s) if '.' in s else int(s)

who = {}
for l in open(os.path.join(SRC, 'who.txt'), encoding='utf-8'):
    if l.strip() and l[0] != '#': n, th, bt, form, say = l.rstrip('\n').split('|'); who[n] = dict(th=th, bt=bt, form=form, say=say)

BK = ['G','PA','AB','R','H','D2','D3','HR','RBI','SB','CS','BB','SO','AVG','OBP','SLG','OPS']
PK = ['W','L','ERA','G','GS','SV','HLD','IP','H','HR','BB','SO','R','ER','WHIP']
def row(keys, txt, tag):
    v = txt.split(); assert len(v) == len(keys), (tag, len(v), txt)
    o = {}
    for k, s in zip(keys, v):
        if s.endswith('*'): o['BBH'] = int(s[:-1]); o[k] = None
        elif k == 'IP': o['IPs'] = s; o['IP'] = ip(s)
        else: o[k] = num(s)
    o.setdefault('BBH', None); return o
def near(a, b, e, tag, what):
    if a is not None and b is not None and abs(a - b) > e: warn.append(f'{tag}: {what} 표 {a} / 계산 {b:.3f}')
def chk_b(o, name, y):
    tag = f'{name} {y or "통산"}'
    near(o['AVG'], o['H'] / o['AB'], .0011, tag, '타율')
    tb = o['H'] + o['D2'] + 2 * o['D3'] + 3 * o['HR'] if o['D2'] is not None else TB_SRC.get((name, y))
    if tb is not None:
        if o['SLG'] is None: o['SLG'] = round(tb / o['AB'], 3); o['slgCalc'] = 1
        else: near(o['SLG'], tb / o['AB'], .0011, tag, '장타율')
    if None not in (o['OBP'], o['SLG'], o['OPS']): near(o['OPS'], o['OBP'] + o['SLG'], .0021, tag, 'OPS')
def chk_p(o, name, y):
    tag = f'{name} {y or "통산"}'
    near(o['ERA'], o['ER'] * 9 / o['IP'], .011, tag, '평균자책점')
    if o['WHIP'] is None and o['BB'] is not None: o['WHIP'] = round((o['H'] + o['BB']) / o['IP'] + 1e-9, 2); o['whipCalc'] = 1
    elif o['WHIP'] is not None: near(o['WHIP'], (o['H'] + o['BB']) / o['IP'], .011, tag, 'WHIP')

def load(fn, keys, chk):
    out, cur = [], None
    for l in open(os.path.join(SRC, fn), encoding='utf-8'):
        l = l.strip()
        if not l or l[0] == '#': continue
        f = l.split('|')
        if f[0] == 'P': cur = dict(name=f[1], page=f[2], pos=f[3], alt=[x for x in f[4].split('/') if x], span=f[5], club=f[6], S=[], Y=[]); out.append(cur)
        elif f[0] == 'C': cur['C'] = None if f[1] == '+' else row(keys, f[1], cur['name'])
        elif f[0] == 'Y': cur['Y'].append(row(keys, f[2], cur['name']))
        else:
            m = re.match(r'(\d{4})([RS]?)(?:@(\w+))?$', f[1]); y = int(m.group(1))
            o = row(keys, f[3], cur['name'] + f[1]); o.update(year=y, team=f[2], role=m.group(2), at=m.group(3)); chk(o, cur['name'], y); cur['S'].append(o)
    for p in out:
        if p['C'] is None:      # 출처의 통산 줄이 시즌 줄과 맞지 않는 선수: 시즌을 모두 더함
            A = p['S'] + p['Y']; c = {k: sum(a[k] for a in A) for k in ('W','L','G','GS','SV','HLD','H','HR','BB','SO','R','ER')}
            t = round(sum(a['IP'] for a in A) * 3); c['IP'] = t / 3; c['IPs'] = f'{t // 3}.{t % 3}'; c['ERA'] = round(c['ER'] * 9 / c['IP'], 2); c['WHIP'] = round((c['H'] + c['BB']) / c['IP'], 2); c['BBH'] = None; c['sum'] = 1; p['C'] = c
        else: chk(p['C'], p['name'], 0)
        p.update(who[p['name']]); p['pid'] = 'g' + hashlib.md5(('kbo-legend' + p['name'] + p['span'][:4]).encode()).hexdigest()[:6]
    return out
B, P = load('bat.txt', BK, chk_b), load('pit.txt', PK, chk_p)

LG = dict(AVG=.265, ISO=.130, HR=.022, BB=.090, K=.175, SB=.015, T3=.004)
for p in B:
    for s in p['S']:
        ab = s['AB']; bb = s['BB'] if s['BB'] is not None else s['BBH']; n = s['PA'] or ab + bb + 6
        avg = reg(s['AVG'], LG['AVG'], ab, 120); iso = reg(s['SLG'] - s['AVG'], LG['ISO'], ab, 120)
        hr, bbr, k, sb = reg(s['HR'] / n, LG['HR'], n, 130), reg(bb / n, LG['BB'], n, 130), reg(s['SO'] / n, LG['K'], n, 130), reg(s['SB'] / n, LG['SB'], n, 130)
        t3 = reg(s['D3'] / n, LG['T3'], n, 130) if s['D3'] is not None else LG['T3']
        s['pos'] = s['at'] or p['pos']; s['alt'] = [x for x in [p['pos'], *p['alt']] if x != s['pos']]
        s['con'] = 50 + (avg - .265) * 380 - (k - .175) * 60; s['pow'] = 48 + (iso - .130) * 230 + (hr - .022) * 420
        s['eye'] = 50 + (bbr - .090) * 330 + (.175 - k) * 70; s['spd'] = cl(46 + (sb - .015) * 620 + (t3 - .004) * 1800, 25, 97)
        base = dict(C=62, SS=68, **{'2B':64}, CF=66, **{'3B':60}, RF=58, LF=54, **{'1B':50}, DH=40)[s['pos']]
        s['def'] = cl(base + (s['spd'] - 50) * .25 + 4, 30, 88); s['aggr'] = cl(50 + (k - .175) * 150 - (bbr - .090) * 180, 5, 95); s['hand'] = p['bt']
        s['score'] = s['con'] * .28 + s['pow'] * .28 + s['eye'] * .18 + s['spd'] * .12 + s['def'] * .14
LP = dict(K=7.6, BB=3.6, H=9.0, HR=.9)
for p in P:
    for s in p['S']:
        n = s['IP']; bb = s['BB'] if s['BB'] is not None else s['BBH'] * .9; f = lambda v, k: reg(v * 9 / n, LP[k], n, 30)
        k9, bb9, h9, hr9 = f(s['SO'], 'K'), f(bb, 'BB'), f(s['H'], 'H'), (f(s['HR'], 'HR') if s['HR'] is not None else LP['HR'])
        s['starter'] = (s['role'] or p['pos'][0]) == 'S'
        s['ctl'] = 50 + (LP['BB'] - bb9) * 14; s['stf'] = 50 + (k9 - LP['K']) * 6 + (LP['H'] - h9) * 7 + (LP['HR'] - hr9) * 12
        s['vel'] = cl(145 + (k9 - 6.5) * 1.8 + (0 if s['starter'] else 1.5) - (6 if '언더' == p['form'] else 0), 134, 156)
        s['sta'] = cl(88 + (n / s['G'] - 5) * 11, 78, 115) if s['starter'] else cl(32 + (n / s['G'] - 1) * 14, 26, 50)
        s['hand'] = p['th']; s['pitches'] = re.findall('..', p['alt'][0]) if s['starter'] else re.findall('..', p['alt'][0])[:2]
        s['roleKo'] = '마무리' if not s['starter'] and s['SV'] >= 10 else ''
        s['score'] = s['ctl'] * .38 + s['stf'] * .42 + (s['vel'] - 120) * .6 + (3 - s['ERA']) * 6 + (max(-4, min(12, (n - 180) / 9)) if s['starter'] else (s['SV'] + s['HLD']) / 6)
def grade(L, kind):
    L.sort(key=lambda x: -x[1]['score'])
    for i, (p, s) in enumerate(L):
        q = (i + 1) / len(L); s['lg'] = 3 if q <= CUT[3] else 2 if q <= CUT[2] else 1
        for k in (('con', 'pow', 'eye') if kind == 'b' else ('ctl', 'stf')): s[k] = min(CAP[s['lg']], cl(s[k] + BON[kind][s['lg']], 30))
        for k in (('spd', 'def') if kind == 'b' else ()): s[k] = min(CAP[s['lg']], s[k])
LB = [(p, s) for p in B for s in p['S']]; LS = [(p, s) for p in P for s in p['S'] if s['starter']]; LR = [(p, s) for p in P for s in p['S'] if not s['starter']]
grade(LB, 'b'); grade(LS, 'p'); grade(LR, 'p')

cid = lambda p, s: p['pid'] + 'y' + str(s['year'])[2:]
carB = lambda c: [c[k] for k in ('G','PA','AB','R','H','D2','D3','HR','RBI','SB','BB','SO','AVG','OBP','SLG','OPS')]
carP = lambda c: [c['G'], c['GS'], c['IPs'], c['W'], c['L'], c['SV'], c['HLD'], c['H'], c['HR'], c['BB'], c['SO'], c['ER'], c['ERA'], c['WHIP']]
players = [[p['pid'], p['name'], k, p['page'], p['span'], p['club'], p['th'], p['bt'], p['form'], (carB if k == 'b' else carP)(p['C']), p['say']] for k, L in (('b', B), ('p', P)) for p in L]
def rows_b():
    for p in B:
        for s in sorted(p['S'], key=lambda s: s['year']): yield [cid(p, s), p['pid'], p['name'], s['year'], s['team'], fr(s['team']), s['pos'], '/'.join(s['alt']), s['lg'], s['hand'], s['con'], s['pow'], s['eye'], s['spd'], s['def'], s['aggr'], *carB(s)]
def rows_p():
    for p in P:
        for s in sorted(p['S'], key=lambda s: s['year']): yield [cid(p, s), p['pid'], p['name'], s['year'], s['team'], fr(s['team']), int(s['starter']), s['roleKo'], s['lg'], s['hand'], s['vel'], s['ctl'], s['stf'], s['sta'], ''.join(s['pitches']), *carP(s)]
RB, RP = list(rows_b()), list(rows_p())
ids = [r[0] for r in RB + RP]; assert len(ids) == len(set(ids)); assert len({p[0] for p in players}) == len(players)
J = lambda r: '    ' + json.dumps(r, ensure_ascii=False, separators=(',', ':')) + ','
head = open(os.path.join(SRC, 'head.txt'), encoding='utf-8').read(); tail = open(os.path.join(SRC, 'tail.js'), encoding='utf-8').read()
open(OUT, 'w', encoding='utf-8').write(head + 'const KBO_LEGEND = {\n  src: \'한국어 위키백과 선수별 연도별 기록 표 (2026-12-23 확인, CC BY-SA 4.0)\',\n  teams: ' + json.dumps(TEAMS, ensure_ascii=False)
  + ',\n  players: [\n' + '\n'.join(map(J, players)) + '\n  ],\n  bat: [\n' + '\n'.join(map(J, RB)) + '\n  ],\n  pit: [\n' + '\n'.join(map(J, RP)) + '\n  ],\n};\n' + tail)
if __name__ == '__main__':
    from collections import Counter
    print('선수', len(players), '타자', len(B), '투수', len(P), '| 카드', len(ids), '타자', len(RB), '투수', len(RP))
    print('등급', Counter(s['lg'] for L in (LB, LS, LR) for _, s in L))
    for n, L in (('타자', LB), ('선발', LS), ('불펜', LR)): print(n, ' '.join(f"{s['lg']}{p['name']}{str(s['year'])[2:]}({s['score']:.0f})" for p, s in L))
    print('맞지 않는 줄', len(warn)); print('\n'.join(warn))

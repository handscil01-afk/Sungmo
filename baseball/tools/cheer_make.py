#!/usr/bin/env python3
"""응원 소리(북·막대풍선·응원단 목소리)와 공 잡는 소리를 코드로 만듦 → sfx/*.mp3

  쓰는 법:  python3 tools/cheer_make.py            (모두 다시 만들기)
            python3 tools/cheer_make.py ch-atk1    (이름을 적은 것만)
  필요한 것: numpy, scipy, ffmpeg

- 북: 북면의 울림(원형 막의 진동 비율) + 가죽 때리는 소리 + 북채 소리 + 몸통 울림. 여러 사람이 치는 것처럼
  사람마다 북 크기·세기·박자가 조금씩 다름. 휴대폰 스피커는 아주 낮은 소리를 못 내서, 가죽 소리(200~1200Hz)를 넉넉히 넣음
- 막대풍선·손뼉: 짧은 타격 소리 수십 개를 조금씩 어긋나게 겹침
- 응원단 목소리: 남녀 수십 명의 목청 소리(톱니파)를 입 모양(포먼트)으로 걸러 겹침. 가락과 구호는 이 게임을 위해 새로 지은 것
- 야구장 울림: 관중석에 부딪혀 돌아오는 소리 + 퍼지는 잔향
- 함성(roar)·탄식(groan)은 이미 있던 sfx/cheer1.mp3·cheer2.mp3를 잘게 겹쳐 길고 고르게 만든 것
실제 구단 응원가나 방송 소리는 쓰지 않음.

박자: 1분에 128박, 네 마디 = 7.5초. 파일은 7.5초보다 울림만큼 더 길고, js/cheer.js가 7.5초마다 다음 것을 겹쳐 이어 틂(끊기는 틈 없음)
"""
import os, subprocess, sys, zlib
import numpy as np
from scipy import signal

SR = 44100
BPM = 128
S16 = 60 / BPM / 4          # 16분음표 길이(초)
BAR = S16 * 16
HERE = os.path.dirname(os.path.abspath(__file__))
SFX = os.path.join(HERE, '..', 'sfx')
n_of = lambda sec: int(round(sec * SR))
db = lambda x: 10 ** (x / 20)


def rng_of(name):
    return np.random.default_rng(zlib.crc32(name.encode()))


def bp(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x)


def lp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'lowpass', fs=SR, output='sos'), x)


def hp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'highpass', fs=SR, output='sos'), x)


def add(buf, x, at, gain=1.0):
    i = n_of(at)
    if i < 0:
        x = x[-i:]; i = 0
    k = min(len(x), len(buf) - i)
    if k > 0:
        buf[i:i + k] += x[:k] * gain


# ---------- 북 ----------
MODES = np.array([1.0, 1.593, 2.136, 2.296, 2.653, 2.917, 3.156, 3.5, 3.652, 4.06, 4.6, 5.13])   # 원형 막의 진동 비율


def drum(r, f0, t60, vel=1.0, slap=1.0, body=(190, 330), bright=0.55, dur=0.9):
    """북 한 번. vel이 클수록 밝고 크게, 치는 순간 음이 살짝 높았다가 내려앉음"""
    n = n_of(dur); t = np.arange(n) / SR
    out = np.zeros(n)
    glide = 1 + 0.16 * vel * np.exp(-t / 0.03)
    for i, m in enumerate(MODES):
        a = (bright * (0.7 + 0.5 * vel)) ** i * r.uniform(0.75, 1.25) * (0.42 if i == 0 else 1.35 if i < 4 else 1.1)   # 가장 낮은 울림만 크면 웅웅거려서 낮추고 그 위 울림을 키움
        tau = t60 / 6.9 / (1 + 0.42 * i)
        ph = 2 * np.pi * np.cumsum(f0 * m * r.uniform(0.985, 1.015) * glide) / SR
        out += a * np.sin(ph + r.uniform(0, 0.6)) * np.exp(-t / tau)
    out *= 1 - np.exp(-t / 0.0012)
    nz = r.standard_normal(n)
    sl = bp(nz * np.exp(-t / 0.020), 230, 1500) * 2.6 + bp(nz * np.exp(-t / 0.006), 1400, 5200) * 1.1   # 가죽 · 북채
    shell = np.zeros(n)
    for b in body:      # 몸통(나무통) 울림
        c = signal.iirpeak(b * r.uniform(0.96, 1.04), 7, fs=SR)
        shell += signal.lfilter(*c, sl) * 1.7
    x = out * 0.8 + (sl * 0.95 + shell * 1.25) * slap * (0.5 + 0.7 * vel)
    return np.tanh(x * 0.9 * vel) * r.uniform(0.92, 1.05)


def stick_pool(r, k=70, kind='balloon'):
    """막대풍선(속이 빈 통 소리) 또는 손뼉 하나하나"""
    pool = []
    for _ in range(k):
        n = n_of(0.09); t = np.arange(n) / SR
        dec = r.uniform(0.010, 0.022) if kind == 'balloon' else r.uniform(0.005, 0.011)
        nz = r.standard_normal(n) * np.exp(-t / dec) * (1 - np.exp(-t / 0.0006))
        if kind == 'balloon':
            f = r.uniform(420, 980)
            x = signal.lfilter(*signal.iirpeak(f, 2.2, fs=SR), nz) * 2.6 + signal.lfilter(*signal.iirpeak(f * 2.1, 3, fs=SR), nz) * 1.3 + bp(nz, 1500, 5000) * 0.35
        else:
            f = r.uniform(900, 2300)
            x = signal.lfilter(*signal.iirpeak(f, 1.8, fs=SR), nz) * 2.4 + bp(nz, 2000, 7000) * 0.4
        pool.append(x * r.uniform(0.25, 1.0) ** 1.4)
    return pool


# ---------- 응원단 목소리 ----------
VOW = {'o': (470, 830, 2750, 3450), 'a': (860, 1280, 2800, 3600), 'eo': (640, 1040, 2700, 3500), 'i': (320, 2250, 2950, 3600), 'u': (360, 780, 2500, 3400)}
VG = (1.0, 0.62, 0.20, 0.11)


def singer(r, n, notes, female, shout=0.0):
    """notes: [(시작 초, 길이 초, 음 높이(반음), 모음 또는 (모음, 모음), 세기, 끌어내리기 반음)]"""
    base = 146.8 * (2 if female else 1)
    det = r.normal(0, 0.16) if r.random() < 0.85 else r.normal(0, 0.55)     # 가끔 음정이 틀리는 사람
    late = r.normal(0.012, 0.022)
    f = np.full(n, base); amp = np.zeros(n)
    vowels = {}
    for st, ln, semi, vow, vel, bend in notes:
        s = st + late + r.normal(0, 0.016); L = ln * r.uniform(0.86, 1.0)
        i0 = max(0, n_of(s)); m = min(n, n_of(s + L)) - i0
        if m <= 10:
            continue
        tt = np.arange(m) / SR
        cur = base * 2 ** ((semi + det) / 12)
        ctr = cur * 2 ** (bend * (tt / L) ** 1.3 / 12) * (1 - 0.07 * np.exp(-tt / 0.045))   # 밑에서 밀어 올리며 시작
        ctr *= 1 + 0.006 * np.sin(2 * np.pi * r.uniform(4.6, 6.0) * tt + r.uniform(0, 6)) * np.clip(tt / 0.3, 0, 1)
        f[i0:i0 + m] = ctr
        at, rl = r.uniform(0.022, 0.05) * (0.6 if shout else 1), r.uniform(0.05, 0.10)
        e = np.clip(tt / at, 0, 1) * np.clip((L - tt) / rl, 0, 1) ** 0.8
        if shout:
            e *= np.exp(-tt / (L * 1.4))
        e *= vel * r.uniform(0.8, 1.1)
        amp[i0:i0 + m] = np.maximum(amp[i0:i0 + m], e)
        vs = vow if isinstance(vow, tuple) else (vow, vow)
        x = np.clip((tt / L - 0.38) / 0.22, 0, 1)
        for v, g in ((vs[0], 1 - x), (vs[1], x)):
            vowels.setdefault(v, np.zeros(n))[i0:i0 + m] += g if vs[0] != vs[1] else 0.5
    jit = signal.lfilter([0.02], [1, -0.98], r.standard_normal(n)) * 0.012
    ph = np.cumsum(f * (1 + jit)) / SR + r.random()
    saw = 2 * (ph % 1) - 1
    src = lp(saw, 2600 if not shout else 4200, 1) + r.standard_normal(n) * (0.10 + 0.22 * shout)
    src *= amp
    k = (1.14 if female else 1.0) * r.uniform(0.93, 1.07) * (1 + 0.10 * shout)
    out = np.zeros(n)
    for v, g in vowels.items():
        y = src * g
        for fr, gg in zip(VOW[v], VG):
            b, a = signal.iirpeak(min(fr * k, 9000), 6.5 if fr < 1500 else 9, fs=SR)
            out += signal.lfilter(b, a, y) * gg
    return out * r.uniform(0.45, 1.0)


def choir(r, n, notes, people=44, shout=0.0, girls=0.42):
    out = np.zeros(n)
    for _ in range(people):
        out += singer(r, n, notes, r.random() < girls, shout)
    return out / np.sqrt(people)


# ---------- 야구장 울림 ----------
def stadium(x, r, wet=0.38, t60=1.5):
    n = n_of(t60 * 1.1); t = np.arange(n) / SR
    ir = r.standard_normal(n) * 10 ** (-3 * t / t60)
    ir = lp(ir, 2600, 1) * np.clip((t - 0.018) / 0.05, 0, 1)
    ir = hp(ir, 160, 1)
    ir /= np.sqrt((ir ** 2).sum())
    for d, g in ((0.031, 0.30), (0.047, 0.24), (0.083, 0.22), (0.127, 0.17), (0.196, 0.13), (0.274, 0.09)):   # 관중석에 부딪혀 돌아오는 소리
        i = n_of(d * r.uniform(0.97, 1.03)); ir[i:i + 40] += lp(r.standard_normal(40), 5000, 1) * g * 0.35
    y = signal.fftconvolve(x, ir)[:len(x)]
    return x + y * wet


def finish(x, peak=-1.5, rms=None, drive=1.0):
    x = hp(x, 45, 2)
    if rms is not None:
        # 귀에 들리는 크기로 맞춤: 휴대폰이 잘 못 내는 낮은 소리는 빼고 잼
        h = hp(x, 260, 2); loud = h[np.abs(x) > np.abs(x).max() * 0.01]
        x = x * db(rms) / np.sqrt((loud ** 2).mean())
    x = np.tanh(x * drive) / drive
    m = np.abs(x).max()
    if m > db(peak):
        x = np.tanh(x / m * 1.4) / np.tanh(1.4) * db(peak)
    return x


# ---------- 네 마디 응원 ----------
def hits(bars):
    """'X' 세게, 'x' 여리게, 'o' 아주 여리게. 마디마다 16칸"""
    s = ''.join(b.replace(' ', '').replace('|', '') for b in bars)
    assert len(s) == 64, (len(s), bars)
    return [(i * S16, {'X': 1.0, 'x': 0.62, 'o': 0.38}[c]) for i, c in enumerate(s) if c != '.']


def phrase(name, big=None, mid=None, stick=None, clap=None, sing=None, call=None, swell=None, gains=(1, 1, 1, 1, 1, 1), tail=1.25, wet=0.36):
    r = rng_of(name); L = n_of(BAR * 4 + tail)
    gb, gm, gs, gc, gv, gk = gains
    cres = lambda at: 1 if not swell else swell[0] + (swell[1] - swell[0]) * at / (BAR * 4)
    mix = np.zeros(L)
    if big:        # 큰북 세 사람
        for p in range(3):
            f0 = [66, 74, 82][p] * r.uniform(0.97, 1.03); late = r.normal(0, 0.005); g = [1.0, 0.8, 0.7][p]
            for at, v in hits(big):
                add(mix, drum(r, f0, 0.62, v * cres(at) * r.uniform(0.9, 1.08)), at + 0.012 + late + r.normal(0, 0.0055), 0.52 * g * gb * (0.45 + 0.55 * v) * cres(at))
    if mid:        # 작은북 네 사람
        for p in range(4):
            f0 = [168, 181, 196, 212][p] * r.uniform(0.97, 1.03); late = r.normal(0, 0.006)
            for at, v in hits(mid):
                add(mix, drum(r, f0, 0.32, v * cres(at) * r.uniform(0.85, 1.1), slap=1.25, body=(420, 690), bright=0.62, dur=0.45), at + 0.012 + late + r.normal(0, 0.006), 0.27 * gm * (0.4 + 0.6 * v) * cres(at))
    for pat, kind, g, people, sd in ((stick, 'balloon', gs, 85, 0.017), (clap, 'hand', gc, 110, 0.022)):
        if not pat:
            continue
        pool = stick_pool(r, 70, kind); lates = r.normal(0.010, 0.010, people)
        for at, v in hits(pat):
            for p in range(people):
                if r.random() < 0.9:
                    add(mix, pool[(p * 7 + int(at * 97)) % 70], at + 0.012 + lates[p] + r.normal(0, sd), 0.085 * g * (0.5 + 0.5 * v) * cres(at))
    if sing:
        mix += choir(r, L, [(a * S16, l * S16, s, v, cres(a * S16), b) for a, l, s, v, b in sing], 46) * 0.66 * gv
    if call:
        notes = [(a * S16, 0.30, s, v, cres(a * S16), b) for a, s, v, b in call]
        mix += choir(r, L, notes, 52, shout=1.0, girls=0.35) * 1.05 * gk
    mix = stadium(mix, r, wet)
    fade = n_of(0.35); mix[-fade:] *= np.linspace(1, 0, fade) ** 2
    return finish(mix, peak=-1.5, rms=-20.5)


EI = ('eo', 'i')
PHRASES = {
    # 내 팀 공격: 기본 박자 · 떼창 · 구호 · 막대풍선
    'ch-atk1': dict(big=['X.......X.X.....', 'X.......X.X.....', 'X.......X.X.....', 'X...X...X.X.X...'],
                    mid=['....x..x....x.oo', '....x..x....x...', '....x..x....x.oo', '..x...x...x...xx'],
                    stick=['....X.......X...', '....X.......X...', '....X.......X...', 'X...X...X.X.X...'],
                    call=[(48 + 12, 7, EI, 3)]),
    'ch-atk2': dict(big=['X...x...X...x...'] * 3 + ['X...x...X.X.X...'],
                    mid=['..o...o...o...oo'] * 4,
                    stick=['....X.......X...'] * 4,
                    sing=[(0, 4, 0, 'o', 0), (4, 2, 0, 'o', 0), (6, 2, 4, 'o', 0), (8, 7, 7, 'o', 0),
                          (16, 4, 9, 'o', 0), (20, 2, 7, 'o', 0), (22, 2, 4, 'o', 0), (24, 7, 2, 'o', 0),
                          (32, 4, 4, 'o', 0), (36, 2, 4, 'o', 0), (38, 2, 7, 'o', 0), (40, 5, 9, 'o', 0), (46, 2, 7, 'o', 0),
                          (48, 2, 4, 'o', 0), (50, 2, 2, 'o', 0), (52, 8, 0, 'o', -1)], gains=(0.85, 0.9, 0.85, 1, 1.15, 1)),
    'ch-atk3': dict(big=['X...X...X.......', 'X...X...X.......', 'X...X...X.......', 'X.X.X.X.X.......'],
                    mid=['............x.x.', '............x.x.', '............x.x.', '.x.x.x.x....X...'],
                    stick=['X...X...X.......', 'X...X...X.......', 'X...X...X.......', 'X.X.X.X.X.......'],
                    call=[(12, 5, EI, 3), (28, 5, EI, 3), (44, 5, EI, 3), (60, 8, EI, 3)]),
    'ch-atk4': dict(big=['X.....X.X.......', 'X.....X.X.......', 'X.....X.X.......', 'X.....X.X...X...'],
                    mid=['x.oox.oox.oox.oo'] * 3 + ['x.oox.oox.xxx.xx'],
                    stick=['....X.X.....X.X.'] * 3 + ['....X.X.X.X.X...'], gains=(1, 0.85, 1.15, 1, 1, 1)),
    # 득점권·후반 접전: 몰아치는 박자와 함께 올라가는 떼창
    'ch-rally1': dict(big=['X.x.X.x.X.x.X.x.'] * 3 + ['X.x.X.x.X.X.X.X.'],
                      mid=['..x...x...x...xx'] * 3 + ['..x...x.xxxxxxxx'],
                      stick=['X...X...X...X...', 'X...X...X...X...', 'X.X.X.X.X.X.X.X.', 'X.X.X.X.X.X.X.X.'],
                      sing=[(0, 7, 0, 'o', 0), (8, 7, 4, 'o', 0), (16, 7, 5, 'o', 0), (24, 7, 7, 'o', 0),
                            (32, 4, 9, 'o', 0), (36, 4, 9, 'o', 0), (40, 4, 11, 'o', 0), (44, 4, 11, 'o', 0), (48, 11, 12, ('o', 'a'), 0)],
                      swell=(0.72, 1.12), gains=(0.95, 0.95, 0.95, 1, 1.05, 1)),
    'ch-rally2': dict(big=['X.xxX.xxX.xxX.xx'] * 3 + ['X.xxX.xxX.X.X.X.'],
                      mid=['....X.......X...'] * 4,
                      stick=['X...X...X...X...'] * 3 + ['X.X.X.X.X.X.X...'],
                      call=[(4, 5, EI, 3), (12, 5, EI, 3), (20, 5, EI, 3), (28, 5, EI, 3), (36, 7, EI, 3), (44, 7, EI, 3), (56, 9, EI, 3)], swell=(0.82, 1.1)),
    # 내 팀 수비: 드문드문 북과 박수
    'ch-def1': dict(big=['X...............', 'X...............', 'X...............', 'X.......X.......'],
                    clap=['....X.X.X.......', '....X.X.X.......', '....X.X.X.......', '....X.X.....X.X.'], stick=['....x.x.x.......'] * 4, gains=(0.95, 1, 0.7, 1.4, 1, 1)),
    'ch-def2': dict(big=['x.......x.......'] * 4, mid=['..o...o...o...o.'] * 4,
                    clap=['X...X...X.X.X...'] * 4, gains=(0.85, 0.75, 1, 1.5, 1, 1)),
    # 수비에서 투 스트라이크: 점점 빨라지고 커지는 박수
    'ch-k2': dict(big=['x...x...x...x...', 'x...x...x...x...', 'X...X...X...X...', 'X.X.X.X.X.X.X.X.'],
                  clap=['X...X...X...X...', 'X...X...X...X...', 'X.X.X.X.X.X.X.X.', 'X.X.X.X.X.X.X.X.'],
                  stick=['X...X...X...X...', 'X...X...X...X...', 'X.X.X.X.X.X.X.X.', 'X.X.X.X.X.X.X.X.'],
                  sing=[(32, 15, 0, 'o', 3), (48, 14, 4, 'o', 4)], swell=(0.6, 1.15), gains=(0.9, 1, 0.75, 1.4, 0.8, 1)),
}


# ---------- 짧은 북 소리 ----------
def sting(name, seq, call=None, tail=1.6, wet=0.42):
    """seq: [(초, 'B' 큰북|'M' 작은북|'S' 막대풍선, 세기)]"""
    r = rng_of(name); L = n_of(max(a for a, _, _ in seq) + tail); mix = np.zeros(L); pool = stick_pool(r)
    for at, k, v in seq:
        if k == 'B':
            for p in range(3):
                add(mix, drum(r, [62, 70, 79][p], 0.8, v), at + 0.01 + r.normal(0, 0.005), 0.6 * (0.4 + 0.6 * v))
        elif k == 'M':
            for p in range(4):
                add(mix, drum(r, [165, 178, 193, 209][p], 0.32, v, slap=1.25, body=(420, 690), bright=0.62, dur=0.45), at + 0.01 + r.normal(0, 0.006), 0.28 * (0.4 + 0.6 * v))
        else:
            for p in range(90):
                add(mix, pool[r.integers(70)], at + 0.012 + r.normal(0.008, 0.018), 0.085 * v)
    if call:
        mix += choir(r, L, call, 56, shout=1.0, girls=0.35) * 1.1
    mix = stadium(mix, r, wet); f = n_of(0.4); mix[-f:] *= np.linspace(1, 0, f) ** 2
    return finish(mix, rms=-19)


def st_score():
    roll = [(i * 0.052, 'M', 0.35 + 0.6 * i / 13) for i in range(14)] + [(i * 0.104, 'B', 0.4 + 0.5 * i / 7) for i in range(7)]
    end = [(0.78, k, 1.0) for k in 'BMS'] + [(1.02, k, 1.0) for k in 'BS'] + [(1.26, k, 1.1) for k in 'BMS']
    return sting('st-score', roll + end, [(1.26, 0.55, 7, ('u', 'a'), 1.0, 2)])


def st_out():
    return sting('st-out', [(0.0, 'B', 0.95), (0.0, 'S', 0.9), (0.234, 'B', 0.95), (0.234, 'S', 0.9), (0.469, 'B', 1.05), (0.469, 'M', 1.0), (0.469, 'S', 1.0)], None, 1.3)


# ---------- 함성 · 탄식 · 박수 ----------
def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(SFX, name + '.mp3'), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def grains(r, src, sec, rate=(0.96, 1.05), glen=(0.7, 1.5), dens=9):
    """관중 녹음의 고른 부분에서 조각을 떼어 겹겹이 이어 길고 고른 함성으로"""
    L = n_of(sec); out = np.zeros(L + SR * 3); step = np.mean(glen) / dens; t = -glen[1]
    while t < sec:
        s = src[r.integers(len(src))]; g = r.uniform(*glen); rt = r.uniform(*rate); need = n_of(g * rt) + 2
        i = r.integers(0, len(s) - need); seg = s[i:i + need]
        m = n_of(g); x = np.interp(np.arange(m) * rt, np.arange(need), seg) * np.hanning(m)
        add(out, x / (np.sqrt((seg ** 2).mean()) + 1e-6), t); t += step * r.uniform(0.6, 1.4)
    return out[:L]


def roar():
    r = rng_of('roar'); a, b = load('cheer1'), load('cheer2')
    src = [a[n_of(1.0):n_of(9.0)], b[n_of(0.6):n_of(7.0)]]
    x = grains(r, src, 19)
    env = signal.filtfilt(*signal.butter(2, 0.7, fs=SR), np.abs(x)); x = x / np.maximum(env, env.mean() * 0.3)   # 크기를 고르게
    x[:n_of(0.05)] *= np.linspace(0, 1, n_of(0.05)); f = n_of(0.5); x[-f:] *= np.linspace(1, 0, f)
    return finish(x, peak=-2, rms=-18)


def groan():
    """아쉬워하는 '아~': 낮아지는 목소리 여럿 + 낮춘 관중 소리"""
    r = rng_of('groan'); sec = 2.6; L = n_of(sec); t = np.arange(L) / SR
    mix = np.zeros(L)
    for _ in range(80):
        st = max(0.0, r.normal(0.12, 0.09)); ln = r.uniform(0.9, 1.7)
        mix += singer(r, L, [(st, ln, r.normal(6, 3), ('a', 'eo'), r.uniform(0.5, 1), -r.uniform(4, 8))], r.random() < 0.4, 0.25)
    mix /= np.sqrt(80)
    mix *= 0.55 / np.sqrt((mix ** 2).mean()) * 0.18
    b = grains(r, [load('crowd')[n_of(80):n_of(90)], load('cheer1')[n_of(1):n_of(9)]], sec, rate=(0.68, 0.8))
    env = np.clip(t / 0.18, 0, 1) * np.exp(-np.maximum(0, t - 0.5) / 0.7)
    b = lp(b, 1500) * env; b *= 0.07 / np.sqrt((b ** 2).mean())
    x = stadium(mix + b, r, 0.4); f = n_of(0.6); x[-f:] *= np.linspace(1, 0, f)
    return finish(x, peak=-2.5, rms=-18.5)


def clap():
    r = rng_of('clap'); sec = 5.0; L = n_of(sec); mix = np.zeros(L); pool = stick_pool(r, 70, 'hand')
    for p in range(170):
        per = r.uniform(0.2, 0.31); t = r.uniform(0, 0.5); end = r.uniform(3.2, 4.9); g = r.uniform(0.3, 1) ** 1.5; s = pool[r.integers(70)]
        while t < end:
            add(mix, s, t, 0.12 * g * r.uniform(0.7, 1.1)); t += per * r.uniform(0.93, 1.07)
    x = stadium(mix, r, 0.3); f = n_of(1.0); x[-f:] *= np.linspace(1, 0, f)
    return finish(x, peak=-3, rms=-21)


# ---------- 공 잡는 소리 ----------
def leather(name, lo, pop, dec, click, scrape=0.0, wet=0.10, gain=-2.0):
    r = rng_of(name); n = n_of(0.5); t = np.arange(n) / SR
    nz = r.standard_normal(n)
    thud = np.sin(2 * np.pi * np.cumsum(lo * (1 + 0.5 * np.exp(-t / 0.012))) / SR) * np.exp(-t / (dec * 1.3))       # 손바닥 쪽 낮은 울림
    p1 = sum(signal.lfilter(*signal.iirpeak(f, 2.6, fs=SR), nz * np.exp(-t / dec)) * g for f, g in pop)            # 가죽 주머니가 '퍽' 하는 소리
    ck = bp(nz * np.exp(-t / 0.0022), 1800, 7000) * click                                                         # 공이 닿는 순간
    x = thud * 0.32 + p1 * 2.0 + ck
    x *= 1 - np.exp(-t / 0.0005)
    if scrape:                                                                                                    # 흙에서 퍼 올리는 소리
        s = bp(r.standard_normal(n), 900, 4200) * np.exp(-((t - 0.035) / 0.03) ** 2) * scrape
        x = np.concatenate([np.zeros(n_of(0.03)), x])[:n] + s
    x = stadium(x, r, wet, 0.9); f = n_of(0.15); x[-f:] *= np.linspace(1, 0, f)
    return np.tanh(x / np.abs(x).max() * 1.6) / np.tanh(1.6) * db(gain)


CATCH = {
    'mitt1': ('mitt1', 128, ((420, 1.0), (930, 1.2), (1700, 0.6)), 0.019, 0.75),
    'mitt2': ('mitt2', 118, ((380, 1.0), (840, 1.3), (1500, 0.7)), 0.021, 0.65),
    'glove1': ('glove1', 175, ((640, 1.0), (1280, 0.8), (2400, 0.3)), 0.012, 0.60),
    'glove2': ('glove2', 160, ((560, 1.0), (1120, 0.9), (2050, 0.3)), 0.014, 0.50),
    'glove3': ('glove3', 190, ((720, 1.0), (1500, 0.7), (2700, 0.3)), 0.011, 0.65),
    'scoop1': ('scoop1', 150, ((520, 1.0), (1000, 0.7)), 0.012, 0.25, 0.5, 0.08, -5.0),
    'scoop2': ('scoop2', 140, ((470, 1.0), (920, 0.8)), 0.013, 0.20, 0.6, 0.08, -5.0),
}
ALL = {**{k: (lambda k=k: phrase(k, **PHRASES[k]), 80) for k in PHRASES},
       'st-score': (st_score, 80), 'st-out': (st_out, 80), 'roar': (roar, 72), 'groan': (groan, 72), 'clap': (clap, 72),
       **{k: (lambda k=k: leather(*CATCH[k]), 80) for k in CATCH}}


def save(name, x, kbps):
    raw = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', os.path.join(SFX, name + '.mp3')], input=raw, check=True)
    print(f'{name:10s} {len(x) / SR:6.2f}초  {os.path.getsize(os.path.join(SFX, name + ".mp3")) // 1024}KB')


if __name__ == '__main__':
    want = sys.argv[1:] or list(ALL)
    if len(want) > 1:
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(3) as ex:
            list(ex.map(subprocess.run, [[sys.executable, os.path.abspath(__file__), w] for w in want]))
    else:
        fn, kb = ALL[want[0]]; save(want[0], fn(), kb)

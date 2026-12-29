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

박자: 1분에 128박, 네 마디 = 7.5초. 파일은 7.5초보다 울림만큼 더 길고, js/cheer.js가 7.5초마다 다음 것을 겹쳐 이어 틂(끊기는 틈 없음).
응원마다 파일이 둘: 처음 부르는 판(ch-atk1)과, 사람이 늘고 북이 몰아치며 함성으로 끝나는 두 번째 판(ch-atk1b)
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


# ---------- 진짜에 가까운 작은북 (아래쪽 울림줄이 떨리는 소리) ----------
def snare(r, f0, vel=1.0, dur=0.42):
    """북면 울림은 짧고, 북 아래에 걸린 쇠줄이 '차르르' 떠는 소리가 0.1~0.2초 남음. 세게 칠수록 밝고 줄이 오래 떪"""
    n = n_of(dur); t = np.arange(n) / SR; v = float(np.clip(vel, 0.12, 1.25))
    head = np.zeros(n); glide = 1 + 0.10 * v * np.exp(-t / 0.012)
    for m, a, tau in ((1.0, 1.0, 0.030), (1.55, 0.50, 0.024), (2.1, 0.28, 0.018), (2.75, 0.18, 0.013), (3.4, 0.12, 0.010)):
        head += a * np.sin(2 * np.pi * np.cumsum(f0 * m * r.uniform(0.985, 1.015) * glide) / SR + r.uniform(0, 0.5)) * np.exp(-t / (tau * r.uniform(0.9, 1.15) * (0.8 + 0.3 * v)))
    # 울림줄: 북면이 움직일 때마다 줄이 부딪히므로 소리가 고르지 않게 떨림. 높은 소리일수록 조금 늦게까지 남음
    nz = r.standard_normal(n); buzz = 0.55 + 0.45 * np.abs(np.sin(np.pi * f0 * 1.02 * t + r.uniform(0, 3))) ** 0.7
    crackle = np.interp(t, np.arange(0, dur + 0.01, 0.004), r.gamma(3.0, 1 / 3.0, len(np.arange(0, dur + 0.01, 0.004))))
    wire = np.zeros(n)
    for lo, hi, g, tau in ((700, 1700, 0.62, 0.034), (1700, 3600, 1.0, 0.052), (3600, 7200, 0.66, 0.062), (7200, 12500, 0.26, 0.055)):
        k = tau * (0.62 + 0.5 * v) * r.uniform(0.9, 1.12)
        wire += bp(nz * np.exp(-t / k), lo, hi) * g * (v ** 0.35 if lo > 3000 else 1)
    wire *= buzz * crackle * (1 - np.exp(-t / 0.0022))
    tick = bp(r.standard_normal(n) * np.exp(-t / 0.0028), 1500, 7500) * 0.55                       # 북채가 닿는 순간
    ring = signal.lfilter(*signal.iirpeak(f0 * r.uniform(4.2, 4.9), 22, fs=SR), tick) * 0.5       # 쇠테의 얇은 울림
    x = head * 0.80 * (0.55 + 0.45 * v) + wire * 0.80 + tick * (0.4 + 0.6 * v) + ring
    return np.tanh(x * 1.1) * v ** 1.15 * r.uniform(0.94, 1.05)


def snare_line(r, L, pat, cres, people=4):
    """작은북 여러 사람: 사람마다 북이 다르고, 오른손·왼손 세기가 다르며, 세게 치는 곳에는 앞꾸밈(플램)이나 짧은 떨림(드래그)이 붙음"""
    out = np.zeros((2, L))
    for p in range(people):
        f0 = [188, 203, 219, 236, 196][p % 5] * r.uniform(0.98, 1.02); late = r.normal(0, 0.006); pan = np.linspace(-0.5, 0.5, people)[p]
        left = r.uniform(0.74, 0.9)
        for k, (at, v) in enumerate(hits(pat)):
            hand = left if k % 2 else 1.0; vv = v * hand * r.uniform(0.8, 1.12) * cres(at); t0 = at + 0.012 + late + r.normal(0, 0.0065)
            if v < 0.5 and r.random() < 0.12:
                continue                                                             # 여린 음은 가끔 빠뜨림
            add2(out, snare(r, f0, vv), t0, 0.34, pan)
            if v > 0.55 and r.random() < 0.34:                                        # 앞꾸밈
                add2(out, snare(r, f0 * 1.01, vv * r.uniform(0.25, 0.42), 0.2), max(0, t0 - r.uniform(0.018, 0.032)), 0.34, pan)
            elif v < 0.7 and r.random() < 0.3:                                        # 잔떨림: 북채가 튀어 두세 번 더 닿음
                gap = r.uniform(0.024, 0.036)
                for q in range(1, r.integers(2, 4)):
                    add2(out, snare(r, f0, vv * 0.62 ** q, 0.18), t0 + q * gap * r.uniform(0.92, 1.08), 0.30, pan)
    return out


# ---------- 여러 사람이 넓게 앉아 외치는 응원단 ----------
def add2(buf, x, at, g=1.0, pan=0.0):
    a = (pan + 1) * np.pi / 4
    add(buf[0], x, at, g * np.cos(a) * 1.414); add(buf[1], x, at, g * np.sin(a) * 1.414)


def crowd_choir(r, L, notes, people, shout=0.0, girls=0.42):
    """앞쪽 사람들은 또렷하게, 뒤쪽 사람들은 조금 늦고 먹먹하게. 거기에 실제 관중 녹음(crowd·cheer1)의 거친 결을 같은 모양으로 입혀 더함"""
    out = np.zeros((2, L))
    for p in range(people):
        back = r.random() < 0.38; d = r.uniform(0.035, 0.10) if back else 0.0
        nt = [(a + d, l * r.uniform(0.9, 1.1), s + (12 if r.random() < 0.06 else 0), v, g * (1 if r.random() < 0.93 else 0.2), b * r.uniform(0.6, 1.5)) for a, l, s, v, g, b in notes]
        girl = r.random() < girls
        x = singer(r, L, [(a, l, s + (5 if shout and not girl else 0), v, g, b) for a, l, s, v, g, b in nt], girl, shout)   # 외칠 때는 목소리가 높아짐
        if back:
            x = lp(x, 1900, 1) * 0.8
        add2(out, x, 0, 1.0, r.uniform(-0.95, 0.95))
    out /= np.sqrt(people)
    # 여럿이 크게 지르는 목소리의 또렷함: 1~1.6kHz와 2.4~4.2kHz를 살려 웅얼거리지 않게
    out = np.array([c - lp(c, 430, 1) * 0.5 + bp(c, 950, 1700) * 0.8 + bp(c, 2300, 4300) * (3.2 if not shout else 2.0) for c in out])
    w = signal.get_window('hann', 1024); res = np.zeros_like(out)
    for c in range(2):
        _, _, V = signal.stft(out[c], SR, w, 1024, 768)
        src = grains(r, [load('cheer1')[n_of(1):n_of(9)], load('crowd')[n_of(20):n_of(80)]], L / SR + 0.1)[:L]
        _, _, C = signal.stft(src, SR, w, 1024, 768); m = min(V.shape[1], C.shape[1]); V, C = V[:, :m], C[:, :m]
        sm = lambda M, k: signal.convolve(M, np.ones((k, 3)) / (3 * k), 'same')
        Y = sm(np.abs(V), 5) * C / (sm(np.abs(C), 25) + 1e-6)
        y = signal.istft(Y, SR, w, 1024, 768)[1]; k = min(L, len(y)); res[c, :k] = y[:k]
    res *= np.sqrt((out ** 2).mean() / ((res ** 2).mean() + 1e-12))
    return out * 0.72 + res * 0.72


def whistles(r, L, times):
    """관중석에서 드문드문 들리는 손가락 휘파람"""
    out = np.zeros((2, L))
    for at, ln in times:
        n = n_of(ln); t = np.arange(n) / SR; f = r.uniform(2100, 2700) * (1 + 0.22 * np.sin(np.pi * np.clip(t / ln, 0, 1)) + 0.008 * np.sin(2 * np.pi * 27 * t))
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / ln) ** 0.6 * (0.8 + 0.2 * r.standard_normal(n) * 0.3)
        add2(out, x, at, 0.05, r.uniform(-0.9, 0.9))
    return out


def phrase2(name, big=None, mid=None, stick=None, clap=None, sing=(), harm=(), call=(), wh=(), swell=None, gains=None, tail=1.25, wet=0.30, bed=0.15, up=False, key=0):
    """네 마디 응원 (풍성한 판). 북 구성은 그대로 두고 떼창·구호·막대풍선·손뼉을 앞으로 끌어냄. 좌우로 퍼지게 스테레오로 만듦.
    up: 같은 응원을 두 번째로 부를 때. 사람이 늘고 점점 커지며, 마지막 마디에 북이 몰아치고, 끝나면 함성과 박수로 마무리함 (뒤에는 잠깐 쉼)
    key: 떼창의 높낮이를 반음 단위로 옮김"""
    if key:
        sing, harm = ([(a, l, s + key, v, b) for a, l, s, v, b in x] for x in (sing, harm))
    if up:
        swell = (swell[0] + 0.12, swell[1] + 0.06) if swell else (1.0, 1.14); tail = 2.4
        big = up_fill(big, 'X...X...X.X.X.X.'); mid = up_fill(mid or ['................'] * 4, 'x.xxx.xxx.xxxxxx'); stick = up_fill(stick or clap, 'X...X...X.X.X.X.'); wh = [*wh, (44, 0.5), (58, 0.6), (66, 0.7)]
    n_sing, n_harm, n_call = (125, 60, 140) if up else (90, 40, 110)
    r = rng_of(name + ('/up' if up else '/2')); L = n_of(BAR * 4 + tail); G = {**dict(big=1, mid=1, stick=1, clap=1, sing=1, call=1), **(gains or {})}
    cres = lambda at: 1 if not swell else swell[0] + (swell[1] - swell[0]) * min(1, at / (BAR * 4))
    drums = np.zeros((2, L)); hand = np.zeros((2, L)); voice = np.zeros((2, L))
    if big:        # 큰북 세 사람
        for p in range(3):
            f0 = [66, 74, 82][p] * r.uniform(0.97, 1.03); late = r.normal(0, 0.005); g = [1.0, 0.8, 0.7][p]
            for at, v in hits(big):
                add2(drums, drum(r, f0, 0.62, v * cres(at) * r.uniform(0.88, 1.08)), at + 0.012 + late + r.normal(0, 0.0055), 0.50 * g * G['big'] * (0.45 + 0.55 * v) * cres(at), [0, -0.35, 0.35][p])
    if mid:
        drums += snare_line(r, L, mid, cres) * 0.86 * G['mid']
    for pat, kind, g, people, sd in ((stick, 'balloon', G['stick'], 170, 0.019), (clap, 'hand', G['clap'], 200, 0.024)):
        if not pat:
            continue
        pool = stick_pool(r, 90, kind); lates = r.normal(0.012, 0.012, people); pans = r.uniform(-1, 1, people)
        for at, v in hits(pat):
            for p in range(people):
                if r.random() < 0.88:
                    add2(hand, pool[(p * 7 + int(at * 97)) % 90], at + 0.012 + lates[p] + r.normal(0, sd), 0.070 * g * (0.5 + 0.5 * v) * cres(at), pans[p])
    if sing:
        nt = [(a * S16, l * S16, s, v, cres(a * S16), b) for a, l, s, v, b in sing]
        voice += crowd_choir(r, L, nt, n_sing) * 1.0 * G['sing']
        if harm:   # 아래·위 화음을 따라 부르는 사람들
            voice += crowd_choir(r, L, [(a * S16, l * S16, s, v, cres(a * S16), b) for a, l, s, v, b in harm], n_harm, girls=0.55) * 0.55 * G['sing']
    if call:
        voice += crowd_choir(r, L, [(a * S16, (0.30 if len(c) < 1 else c[0] * S16), s, v, cres(a * S16), b) for a, s, v, b, *c in [(*x, 2.6) if len(x) == 4 else x for x in call]], n_call, shout=1.0, girls=0.36) * 1.25 * G['call']
    if wh:
        voice += whistles(r, L, [(a * S16, l) for a, l in wh])
    if up:         # 두 번째는 목소리가 앞장서게
        voice *= 1.4; drums *= 0.95
    mix = drums + hand + voice
    if up:         # 다 부른 뒤의 함성과 박수
        t = np.arange(L) / SR; e = np.clip((t - S16 * 55) / 0.9, 0, 1) * np.clip((L / SR - t) / 1.7, 0, 1) ** 1.3; ref = np.sqrt((mix ** 2).mean()); pool = stick_pool(r, 70, 'hand')
        for c in range(2):
            b = hp(grains(r, [load('cheer1')[n_of(1):n_of(9)]], L / SR + 0.1)[:L], 300); mix[c] += b / np.sqrt((b ** 2).mean()) * ref * 0.62 * e
        for p in range(130):
            at = BAR * 4 - r.uniform(0, 0.5); per = r.uniform(0.17, 0.28); g = r.uniform(0.4, 1); pan = r.uniform(-1, 1)
            while at < L / SR - 0.4:
                add2(mix, pool[r.integers(70)], at, 0.05 * g * min(1, (L / SR - at) / 1.5), pan); at += per * r.uniform(0.92, 1.08)
    if bed:        # 늘 깔리는 관중의 웅성거림 (다음 묶음과 겹치는 자리에서 자연스럽게 이어지게 앞뒤를 흐림)
        t = np.arange(L) / SR; f = np.clip(t / 0.9, 0, 1) * np.clip((L / SR - t) / tail, 0, 1); ref = np.sqrt((mix ** 2).mean())
        for c in range(2):
            b = grains(r, [load('cheer1')[n_of(1):n_of(9)], load('crowd')[n_of(10):n_of(80)]], L / SR + 0.1)[:L]; b = lp(hp(b, 250), 5000, 1); mix[c] += b / np.sqrt((b ** 2).mean()) * ref * bed * 2.4 * f * np.array([cres(min(x, BAR * 4)) for x in t[::4410]]).repeat(4410)[:L]
    out = []
    for c in range(2):
        out.append(stadium(mix[c], np.random.default_rng(zlib.crc32(f'{name}{c}'.encode())), wet))
    mix = np.array(out); fade = n_of(0.35); mix[:, -fade:] *= np.linspace(1, 0, fade) ** 2
    mix = finish2(mix, -19.6 if up else -20.5)
    lv = 10 * np.log10((np.array([hp(c, 260, 2) for c in mix])[:, :n_of(BAR * 4)] ** 2).mean()); mix *= db(min(0, (-18.3 if up else -19.3) - lv))   # 응원마다 크기가 들쭉날쭉하지 않게
    return mix, dict(drums=drums, hand=hand, voice=voice)


def up_fill(pat, last):
    """마지막 마디만 몰아치는 박자로 바꿈 (이미 있던 세게 치는 자리는 남김)"""
    if not pat:
        return pat
    return [*pat[:3], ''.join('X' if a == 'X' or b == 'X' else b if b != '.' else a for a, b in zip(pat[3], last))]


def finish2(x, rms):
    x = np.array([hp(c, 45, 2) for c in x]); h = np.array([hp(c, 260, 2) for c in x]); a = np.abs(x)
    x = x * db(rms) / np.sqrt((h[a > a.max() * 0.01] ** 2).mean())
    # 튀는 순간만 부드럽게 눌러 전체가 꽉 차게
    env = np.abs(x).max(0); env = signal.lfilter([1 - np.exp(-1 / (0.05 * SR))], [1, -np.exp(-1 / (0.05 * SR))], env); g = np.minimum(1, (0.16 / np.maximum(env, 1e-4)) ** 0.35)
    x = np.tanh(x * g * 1.12); m = np.abs(x).max()
    return np.tanh(x / m * 1.3) / np.tanh(1.3) * db(-1.5) if m > db(-1.5) else x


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


# 풍성한 판에서 더하거나 바꾸는 것: 북 박자(big·mid)는 위와 같고, 구호·떼창·막대풍선·손뼉을 더함. 가락과 구호는 모두 새로 지음
OH = 'o'
_t = lambda notes, d: [(a, l, s + d, v, b) for a, l, s, v, b in notes]
_at4 = [(0, 6, 0, 'o', 0), (6, 2, 0, 'o', 0), (8, 6, 4, 'o', 0), (14, 2, 2, 'o', 0), (16, 6, 0, 'o', 0), (22, 2, -3, 'o', 0), (24, 7, 0, 'a', 0),
        (32, 6, 4, 'o', 0), (38, 2, 4, 'o', 0), (40, 6, 7, 'o', 0), (46, 2, 5, 'o', 0), (48, 4, 4, 'o', 0), (52, 4, 2, 'o', 0), (56, 7, 0, 'a', 0)]
RICH = {
    'ch-atk1': dict(clap=['....X.......X...'] * 3 + ['X...X...X.X.X...'],
                    call=[(b * 16 + q, 5, OH, 2, 2.2) for b in range(3) for q in (4, 12)] + [(48, 5, OH, 1, 2.4), (52, 5, OH, 1, 2.4), (60, 9, EI, 3, 3.4)],
                    sing=[(0, 3.6, 0, 'o', 0), (16, 3.6, 4, 'o', 0), (32, 3.6, 7, 'o', 0)], wh=[(30, 0.45)], gains=dict(sing=1.0, call=1.35)),
    'ch-atk2': dict(clap=['....X.......X...'] * 4,
                    harm=[(0, 4, -5, 'o', 0), (4, 2, -5, 'o', 0), (6, 2, 0, 'o', 0), (8, 7, 4, 'o', 0), (16, 4, 5, 'o', 0), (20, 2, 4, 'o', 0), (22, 2, 0, 'o', 0), (24, 7, -1, 'o', 0),
                          (32, 4, 0, 'o', 0), (36, 2, 0, 'o', 0), (38, 2, 4, 'o', 0), (40, 5, 5, 'o', 0), (46, 2, 4, 'o', 0), (48, 2, 0, 'o', 0), (50, 2, -1, 'o', 0), (52, 8, -5, 'o', -1)],
                    call=[(61, 9, EI, 3, 2.6)], gains=dict(call=0.8, stick=1.0)),
    'ch-atk3': dict(clap=['X...X...X.......'] * 3 + ['X.X.X.X.X.......'],
                    sing=[(b * 16 + a, 3.4, s, 'o', 0) for b, n in enumerate(((0, 0, 4), (0, 4, 7), (4, 7, 9))) for a, s in zip((0, 4, 8), n)] + [(48, 1.8, 7, 'o', 0), (50, 1.8, 7, 'o', 0), (52, 1.8, 9, 'o', 0), (54, 1.8, 9, 'o', 0), (56, 3.6, 12, 'a', 0)],
                    harm=[(b * 16 + a, 3.4, s - 5, 'o', 0) for b, n in enumerate(((0, 0, 4), (0, 4, 7), (4, 7, 9))) for a, s in zip((0, 4, 8), n)],
                    call=[(12, 7, EI, 3, 3.0), (28, 7, EI, 3, 3.0), (44, 7, EI, 3, 3.0), (60, 10, EI, 3, 3.4)], gains=dict(sing=0.9)),
    'ch-atk4': dict(clap=['....X.......X...'] * 4, sing=_at4, harm=_t(_at4, 7), call=[(30, 7, EI, 3, 2.0), (62, 7, EI, 3, 2.0)], gains=dict(mid=0.85, stick=1.0, call=0.85)),
    'ch-rally1': dict(clap=['X...X...X...X...'] * 2 + ['X.X.X.X.X.X.X.X.'] * 2,
                      harm=[(0, 7, -5, 'o', 0), (8, 7, 0, 'o', 0), (16, 7, 0, 'o', 0), (24, 7, 4, 'o', 0), (32, 7, 5, 'o', 0), (40, 7, 7, 'o', 0), (48, 11, 7, ('o', 'a'), 0)],
                      call=[(4, 5, OH, 2, 2.4), (12, 5, OH, 2, 2.4), (20, 5, OH, 2, 2.4), (28, 5, OH, 2, 2.4), (60, 12, ('a', 'a'), 2, 3.6)], wh=[(26, 0.4), (50, 0.6), (56, 0.5)], gains=dict(call=0.8)),
    'ch-rally2': dict(clap=['X...X...X...X...'] * 3 + ['X.X.X.X.X.X.X...'],
                      sing=[(0, 15, 0, 'o', 0), (16, 15, 2, 'o', 0), (32, 15, 4, 'o', 0), (48, 7, 7, 'o', 0), (56, 7, 12, ('o', 'a'), 0)],
                      call=[(4, 6, EI, 3, 3.0), (12, 6, EI, 3, 3.0), (20, 6, EI, 3, 3.0), (28, 6, EI, 3, 3.0), (36, 8, EI, 3, 3.0), (44, 8, EI, 3, 3.0), (48, 8, OH, 1, 1.8), (50, 8, OH, 1, 1.8), (52, 9, OH, 1, 1.8), (56, 11, EI, 3, 4.0)], wh=[(34, 0.5), (47, 0.5)], gains=dict(sing=0.95, call=1.2)),
    'ch-def1': dict(call=[(b * 16 + q, s, v, 2, 1.8) for b in range(3) for q, s, v in ((4, 4, OH), (6, 4, OH), (8, 7, 'a'))] + [(52, 4, OH, 2, 1.8), (54, 4, OH, 2, 1.8), (60, 7, EI, 3, 2.8)], gains=dict(stick=0.8, clap=1.2, call=1.0)),
    'ch-def2': dict(stick=['X...X...X.X.X...'] * 4, sing=[(0, 7, 0, 'o', 0), (8, 6, 4, 'o', 0), (16, 7, 2, 'o', 0), (24, 6, 0, 'o', 0), (32, 7, 4, 'o', 0), (40, 6, 7, 'o', 0), (48, 7, 4, 'o', 0), (56, 7, 0, 'o', 0)],
                    gains=dict(big=0.85, mid=0.7, stick=0.6, clap=1.2, sing=0.55)),
    'ch-k2': dict(call=[(a, 3, OH, 2, 1.8) for a in (0, 4, 8, 12)] + [(a, 5, OH, 2, 1.8) for a in (16, 20, 24, 28)] + [(60, 12, 'a', 1, 3.6)], wh=[(40, 0.5), (54, 0.6)], gains=dict(big=0.9, stick=0.7, clap=1.2, sing=1.0, call=0.95)),
}


def third(notes, minor=False):
    """세 음 아래를 따라 부르는 화음 (으뜸음에서는 네 음 아래)"""
    sc = [0, 2, 3, 5, 7, 8, 10] if minor else [0, 2, 4, 5, 7, 9, 11]; out = []
    for a, l, s, v, b in notes:
        o, d = divmod(s, 12); i = sc.index(d); j = i - 2 if i else -3
        out.append((a, l, sc[j % 7] + 12 * (o + j // 7), v, b))
    return out


def song(*bars, end='a'):
    """마디마다 [(칸, 길이, 음)…]. 마지막 음은 입을 벌려 마무리"""
    L = [(i * 16 + a, l, s, 'o', 0) for i, b in enumerate(bars) for a, l, s in b]; a, l, s, v, b = L[-1]
    return [*L[:-1], (a, l, s, (v, end) if l > 5 else end, b)]


every = lambda bars, L: [(b * 16 + a, *x) for b in bars for a, *x in L]
_a5 = song([(0, 3.6, 7), (4, 1.8, 9), (6, 1.8, 7), (8, 5.6, 4)], [], [(0, 3.6, 5), (4, 1.8, 7), (6, 1.8, 5), (8, 5.6, 2)])
_a6 = song([(0, 2.7, 0), (3, 2.7, 3), (6, 1.8, 5), (8, 5.6, 7)], [(0, 2.7, 7), (3, 2.7, 5), (6, 1.8, 3), (8, 5.6, 5)], [(0, 2.7, 3), (3, 2.7, 5), (6, 1.8, 7), (8, 3.6, 10), (12, 3.6, 7)], [(0, 2.7, 5), (3, 2.7, 3), (6, 1.8, -2), (8, 5.8, 0)])
_a7 = song([], [(0, 3.6, 0), (4, 3.6, 4), (8, 5.6, 7)], [], [(0, 3.6, 7), (4, 3.6, 4), (8, 5.6, 0)])
_a8 = song([(0, 2.5, 7), (3, 2.5, 7), (6, 1.8, 9), (8, 1.8, 7), (10, 1.8, 5), (12, 3.4, 4)], [(0, 2.5, 5), (3, 2.5, 5), (6, 1.8, 7), (8, 1.8, 5), (10, 1.8, 4), (12, 3.4, 2)],
           [(0, 2.5, 4), (3, 2.5, 4), (6, 1.8, 5), (8, 1.8, 7), (10, 1.8, 9), (12, 3.4, 11)], [(0, 2.5, 12), (3, 2.5, 9), (6, 1.8, 7), (8, 6.5, 12)])
_a9 = song([(0, 7.6, 4), (8, 5.6, 7), (14, 1.8, 5)], [(0, 7.6, 4), (8, 5.6, 2)], [(0, 7.6, 5), (8, 5.6, 9), (14, 1.8, 7)], [(0, 3.7, 4), (4, 3.7, 2), (8, 5.8, 0)])
_r3 = song(*[[(q + a, l, s) for q in (0, 8) for a, l, s in ((0, 1.8, x), (2, 1.8, x), (4, 3.6, y))] for x, y in ((0, 3), (3, 5), (5, 7))], [(0, 3.7, 7), (4, 3.7, 10), (8, 8, 12)])
_r5 = song([(0, 7.4, 0), (8, 7.4, 7)], [(0, 7.4, 2), (8, 7.4, 9)], [(0, 3.7, 4), (4, 3.7, 7), (8, 3.7, 9), (12, 3.7, 12)], [(0, 3.7, 12), (4, 3.7, 14), (8, 8, 16)])
# 12월 29일에 더 지은 응원. 가락과 구호는 모두 이 게임을 위해 새로 지은 것
MORE = {
    # 공격 5: 앞에서 부르면 북과 함께 외쳐서 받음
    'ch-atk5': dict(big=['X...x...X.......', 'X...X...X...X...', 'X...x...X.......', 'X...X.X.X...X...'], mid=['....x.......x.oo', 'x...x...x...x...', '....x.......x.oo', 'x...x.x.x...xxxx'],
                    stick=['....X.......X...', 'X...X...X.......', '....X.......X...', 'X...X.X.X.......'], clap=['....X.......X...', 'X...X...X.......', '....X.......X...', 'X...X.X.X.......'],
                    sing=_a5, harm=third(_a5), call=[(16, 5, OH, 2, 2.6), (20, 5, OH, 2, 2.6), (24, 8, EI, 3, 3.6), (48, 5, OH, 2, 2.6), (52, 5, OH, 2, 1.8), (54, 5, OH, 2, 1.8), (56, 9, EI, 3, 3.8)], key=2, gains=dict(call=1.2, sing=1.05)),
    # 공격 6: 단조 행진
    'ch-atk6': dict(big=['X..X..X.X.......'] * 3 + ['X..X..X.X...X...'], mid=['x..x..x.x...x.oo', 'x..x..x.x...x...'] * 2, stick=['....X.......X...'] * 4, clap=['....X.......X...'] * 4,
                    sing=_a6, harm=third(_a6, True), call=[(14, 5, OH, 2, 1.8), (30, 7, EI, 3, 2.0), (62, 9, EI, 3, 2.4)], key=1, gains=dict(call=0.95, stick=0.9)),
    # 공격 7: 북이 한 마디 앞장서고 떼창이 한 마디 받음
    'ch-atk7': dict(big=['X..X..X...X.X...', 'X.......X.......', 'X..X..X...X.X...', 'X...X...X.X.X...'], mid=['x.oxx.oxx.xx.xoo', '....x.......x.oo', 'x.oxx.oxx.xx.xoo', '....x.......xxxx'],
                    stick=['X..X..X...X.X...', '....X.......X...'] * 2, clap=['X..X..X...X.X...', '....X.......X...'] * 2, sing=_a7, harm=third(_a7),
                    call=every((0, 2), [(0, 4, OH, 2, 1.8), (3, 4, OH, 2, 1.8), (6, 4, OH, 2, 1.8), (10, 4, OH, 2, 1.4), (12, 7, EI, 3, 2.8)]) + [(62, 9, EI, 3, 2.4)], key=3, gains=dict(call=1.1, sing=1.1, mid=1.1)),
    # 공격 8: 짧게 끊어 부르는 빠른 가락
    'ch-atk8': dict(big=['X..X..X.X...X...'] * 3 + ['X..X..X.X.X.X...'], mid=['x..x..x.x.x.x.oo'] * 3 + ['x..x..x.x.x.xxxx'], stick=['....X.......X...'] * 4, clap=['X..X..X.....X...'] * 4,
                    sing=_a8, harm=third(_a8), call=[(63, 9, EI, 3, 2.6)], key=-2, gains=dict(sing=1.1, call=0.9, mid=0.9)),
    # 공격 9: 느리고 웅장하게
    'ch-atk9': dict(big=['X.......X.X.....'] * 3 + ['X...X...X.X.X...'], mid=['x.oox.oox.oox.oo'] * 3 + ['x.oox.oox.xxx.xx'], stick=['........X.......'] * 3 + ['....X...X.X.X...'], clap=['....X.......X...'] * 4,
                    sing=_a9, harm=third(_a9), call=[(30, 7, EI, 3, 2.2), (62, 9, EI, 3, 2.4)], key=4, gains=dict(mid=0.9, sing=0.95, call=0.8)),
    # 득점 기회 3: 한 계단씩 올라가는 단조 떼창
    'ch-rally3': dict(big=['X...X...X...X.X.'] * 3 + ['X...X...X.X.X.X.'], mid=['..x...x...x...xx'] * 2 + ['x.x.x.x.x.x.x.xx', 'xxx.xxx.xxxxxxxx'], stick=['X...X...X...X...'] * 2 + ['X.X.X.X.X.X.X.X.'] * 2, clap=['X...X...X...X...'] * 2 + ['X.X.X.X.X.X.X.X.'] * 2,
                      sing=_r3, harm=third(_r3, True), call=[(b * 16 + a, 5, OH, 2, 1.8) for b in range(3) for a in (6, 14)] + [(62, 11, ('a', 'a'), 2, 3.0)], wh=[(30, 0.4), (52, 0.6)], swell=(0.76, 1.12), key=1, gains=dict(call=0.9)),
    # 득점 기회 4: 말 달리는 박자에 세 번 외치고 어이
    'ch-rally4': dict(big=['X.xxX.xxX.X.X...'] * 3 + ['X.xxX.xxX.X.X.X.'], mid=['....X.......X.oo'] * 3 + ['....X...xxxxxxxx'], stick=['X...X...X.X.X...'] * 3 + ['X.X.X.X.X.X.X...'], clap=['X...X...X.X.X...'] * 3 + ['X.X.X.X.X.X.X...'],
                      sing=[(0, 15, 0, 'o', 0), (16, 15, 5, 'o', 0), (32, 15, 7, 'o', 0), (48, 7, 9, 'o', 0), (56, 8, 12, ('o', 'a'), 0)],
                      call=every((0, 1, 2), [(8, 4, OH, 2, 1.8), (10, 5, OH, 2, 1.8), (12, 7, EI, 3, 3.4)]) + [(48, 5, OH, 2, 1.8), (50, 5, OH, 2, 1.8), (52, 6, OH, 2, 1.8), (54, 7, OH, 2, 1.8), (56, 11, EI, 3, 4.2)], wh=[(26, 0.4), (46, 0.5)], swell=(0.82, 1.1), key=2, gains=dict(call=1.25, sing=0.95)),
    # 득점 기회 5: 길게 끌어 올리는 떼창
    'ch-rally5': dict(big=['X...x...X...x...'] * 2 + ['X.x.X.x.X.x.X.x.', 'X.X.X.X.X.X.X.X.'], mid=['........oooooooo'] * 2 + ['xoxoxoxoxoxoxoxo', 'xxxxxxxxxxxxxxxx'], stick=['X...X...X...X...'] * 2 + ['X.X.X.X.X.X.X.X.'] * 2, clap=['....X.......X...'] * 2 + ['X...X...X...X...', 'X.X.X.X.X.X.X.X.'],
                      sing=_r5, harm=third(_r5), call=[(46, 6, OH, 2, 2.0), (62, 11, ('a', 'a'), 2, 3.4)], wh=[(24, 0.5), (40, 0.6), (56, 0.6)], swell=(0.7, 1.14), key=-5, gains=dict(sing=1.1, call=0.9)),
    # 수비 3: 두 번 치고 세 번 치는 박수에 낮은 떼창
    'ch-def3': dict(big=['X.......x.......'] * 3 + ['X...X...X...X...'], clap=['X.X...X.X.X.....'] * 3 + ['X.X.X.X.X.X.X...'], stick=['X.X...X.X.X.....'] * 3 + ['X.X.X.X.X.X.X...'],
                    sing=[(0, 14, 0, 'u', 0), (16, 14, 2, 'u', 0), (32, 14, 4, 'u', 0), (48, 11, 0, ('u', 'o'), 0)], call=every((0, 1, 2), [(6, 4, OH, 2, 1.8), (8, 4, OH, 2, 1.8), (10, 6, 'a', 2, 2.4)]) + [(60, 8, EI, 3, 2.8)], key=3, gains=dict(big=0.9, stick=0.6, clap=1.2, sing=0.6, call=1.0)),
    # 수비 4: 느린 북과 단조 허밍, 두 박마다 박수
    'ch-def4': dict(big=['X..x....X..x....'] * 4, mid=['....o.......o...'] * 4, clap=['....X.......X...'] * 3 + ['....X...X.X.X...'], stick=['....X.......X...'] * 3 + ['....X...X.X.X...'],
                    sing=[(0, 7.4, 0, 'o', 0), (8, 5.6, 3, 'o', 0), (16, 7.4, 5, 'o', 0), (24, 5.6, 3, 'o', 0), (32, 7.4, 7, 'o', 0), (40, 5.6, 5, 'o', 0), (48, 7.4, 3, 'o', 0), (56, 5.8, 0, 'o', 0)], call=[(30, 7, EI, 3, 2.0), (62, 8, EI, 3, 2.4)], key=2, gains=dict(big=0.85, mid=0.7, stick=0.6, clap=1.25, sing=0.75, call=0.8)),
    # 수비 5: 짝짝짝 다음에 두 번 외침
    'ch-def5': dict(big=['X.......X...X...'] * 4, clap=['X.X.X...........'] * 3 + ['X.X.X...X.X.X...'], stick=['X.X.X...........'] * 3 + ['X.X.X...X.X.X...'], mid=['x.x.x.oo........'] * 4,
                    call=every((0, 1, 2), [(8, 5, OH, 2, 2.4), (12, 6, OH, 4, 2.4)]) + [(56, 4, OH, 2, 1.8), (58, 4, OH, 2, 1.8), (60, 8, EI, 3, 3.0)], gains=dict(big=0.9, mid=0.7, stick=0.75, clap=1.25, call=1.1)),
    # 투 스트라이크 2: 박수가 두 배씩 빨라지며 목소리가 올라감
    'ch-two2': dict(big=['X...X...X...X...'] * 2 + ['X.X.X.X.X.X.X.X.'] * 2, mid=['........oooooooo', 'oooooooooooooooo', 'xoxoxoxoxoxoxoxo', 'xxxxxxxxxxxxxxxx'], clap=['X...X...X...X...', 'X.X.X.X.X.X.X.X.', 'X.X.X.X.X.X.X.X.', 'XxXxXxXxXxXxXxXx'], stick=['X...X...X...X...'] * 2 + ['X.X.X.X.X.X.X.X.'] * 2,
                    sing=[(0, 15, 0, 'o', 0), (16, 15, 3, 'o', 0), (32, 15, 7, 'o', 0), (48, 15, 12, ('o', 'a'), 0)], call=[(62, 11, ('a', 'a'), 2, 3.0)], wh=[(34, 0.5), (52, 0.6)], swell=(0.72, 1.14), key=-3, gains=dict(big=0.9, mid=0.7, stick=0.6, clap=1.1, call=0.9)),
    # 투 스트라이크 3: 쿵 짝에 맞춰 어이, 점점 촘촘하게
    'ch-two3': dict(big=['X.......X.......'] * 2 + ['X...X...X...X...', 'X.X.X.X.X.X.X...'], clap=['....X.......X...'] * 2 + ['..X...X...X...X.', 'X.X.X.X.X.X.X...'], stick=['....X.......X...'] * 2 + ['..X...X...X...X.', 'X.X.X.X.X.X.X...'], mid=['....x.......x.oo'] * 2 + ['..x...x...x...xx', 'x.x.x.x.xxxxxxxx'],
                    call=[(a, 5, EI, 3, 2.8) for a in (4, 12, 20, 28)] + [(a, 5, OH, 2, 2.0) for a in (32, 36, 40, 44)] + [(48, 4, OH, 2, 1.8), (50, 4, OH, 2, 1.8), (52, 4, OH, 2, 1.8), (54, 4, OH, 2, 1.8), (56, 10, EI, 3, 4.0)], wh=[(44, 0.5)], swell=(0.8, 1.12), gains=dict(big=0.95, clap=1.15, stick=0.8, call=1.15)),
}
SONGS = [*PHRASES, *MORE]      # 응원 이름. 이름 뒤에 b가 붙은 파일은 두 번째로 부르는 판


def rich(name, up=False):
    spec = MORE[name] if name in MORE else {**{k: v for k, v in PHRASES[name].items() if k != 'gains'}, **RICH[name]}
    return phrase2(name, **spec, up=up)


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
                add(mix, snare(r, [188, 203, 219, 236][p], v), at + 0.01 + r.normal(0, 0.006), 0.42)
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
ALL = {**{k + b: (lambda k=k, b=b: rich(k, b == 'b')[0], 128) for k in SONGS for b in ('', 'b')},
       'st-score': (st_score, 80), 'st-out': (st_out, 80), 'roar': (roar, 72), 'groan': (groan, 72), 'clap': (clap, 72),
       **{k: (lambda k=k: leather(*CATCH[k]), 80) for k in CATCH}}


def save(name, x, kbps):
    """x: 모노 (길이,) 또는 스테레오 (2, 길이)"""
    ch = 1 if x.ndim == 1 else x.shape[0]
    raw = (np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', os.path.join(SFX, name + '.mp3')], input=raw, check=True)
    print(f'{name:10s} {x.shape[-1] / SR:6.2f}초  {os.path.getsize(os.path.join(SFX, name + ".mp3")) // 1024}KB')


if __name__ == '__main__':
    want = sys.argv[1:] or list(ALL)
    if len(want) > 1:
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(3) as ex:
            list(ex.map(subprocess.run, [[sys.executable, os.path.abspath(__file__), w] for w in want]))
    else:
        fn, kb = ALL[want[0]]; save(want[0], fn(), kb)

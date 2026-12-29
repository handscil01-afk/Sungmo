#!/usr/bin/env python3
"""배트·투구·헛스윙·경기장 소리·술렁임·함성·오르간을 코드로 만듦 → sfx/*.mp3   (응원과 글러브 소리는 cheer_make.py)

  쓰는 법:  python3 tools/sfx_make.py            (모두 다시 만들기)
            python3 tools/sfx_make.py bat-n1     (이름을 적은 것만)

- 배트: 공이 닿는 1천분의 1초 충격이 나무의 떨림(휘는 떨림 170·560Hz, 통이 울리는 떨림 1.1~4.5kHz)을 깨우는 모양을 흉내 냄.
  정통으로 맞을수록 휘는 떨림이 적고 '딱' 소리가 또렷하며 관중석에 울려 돌아옴. 빗맞으면 손이 울리는 둔한 떨림이 큼
- 경기장 소리(amb)·술렁임(swell): 관중 녹음을 0.1~0.3초 조각으로 잘게 부수어(절반은 거꾸로) 스무 겹 넘게 겹치고, 뜻 없는 홀소리를 웅얼거리는
  만든 목소리를 섞음. 낱말이 이어지는 길이보다 조각이 짧아 말이 알아들리지 않음
- 함성(roar·cheer1·cheer2): 원래 녹음(tools/src-sfx)을 같은 방법으로 부수어 겹쳐, 소리의 결은 두고 말은 지움
- 오르간: 가락은 이 게임을 위해 새로 지은 것
"""
import os, sys
import numpy as np
from scipy import signal
import cheer_make as M
from cheer_make import SR, n_of, rng_of, bp, lp, hp, add, add2, db, stadium, singer, grains, load, stick_pool, save


def fade(x, a=0.002, b=0.05):
    i, j = n_of(a), n_of(b); x = x.copy(); x[..., :i] *= np.linspace(0, 1, i); x[..., -j:] *= np.linspace(1, 0, j) ** 1.5; return x


def level(x, peak):
    return x / np.abs(x).max() * db(peak)


def loud(x, ms=0.06):
    """귀에 들리는 크기(A 보정): 가장 큰 0.06초"""
    y = np.concatenate([np.zeros(4410), x, np.zeros(4410)]); f = np.fft.rfftfreq(len(y), 1 / SR) + 1e-9
    w = (12194 ** 2 * f ** 4) / ((f ** 2 + 20.6 ** 2) * np.sqrt((f ** 2 + 107.7 ** 2) * (f ** 2 + 737.9 ** 2)) * (f ** 2 + 12194 ** 2)) * 1.2589
    k = n_of(ms); return 10 * np.log10(np.convolve(np.fft.irfft(np.fft.rfft(y) * w, len(y)) ** 2, np.ones(k) / k, 'same').max() + 1e-12)


def to_loud(x, target, peak=-0.9):
    """들리는 크기를 target에 맞춤. 꼭대기가 넘치면 부드럽게 눌러서"""
    x = x / np.abs(x).max(); g = 0.5
    for _ in range(12):
        g *= db(target - loud(np.tanh(x * g) if g > 0.6 else x * g))
    y = np.tanh(x * g) if g > 0.6 else x * g; return y * min(1, db(peak) / np.abs(y).max())


# ---------- 배트 ----------
# loud 들리는 크기. 앱에서 나는 크기는 보통이 공 잡는 소리보다 5~6dB 크고, 정통과 아주 잘 맞음은 그보다 1~2dB 더 큼 (공 잡는 소리 크기는 js/cheer.js CATCH_VOL)
BAT = dict(   # bend 휘는 떨림 · crack 통의 떨림 · snap 닿는 순간의 잡음 · dec 떨림 길이 · f 음높이 배율 · tail 울림(dB) · slap 관중석에서 돌아오는 소리(dB)
    f=dict(bend=0.15, crack=0.45, snap=1.30, dec=0.55, f=1.35, tail=-38, slap=-46, sec=0.35, loud=-17, lo=900),
    w=dict(bend=1.15, crack=0.45, snap=0.55, dec=1.10, f=0.84, tail=-37, slap=-44, sec=0.40, loud=-18.8, lo=120),
    n=dict(bend=0.35, crack=0.80, snap=1.10, dec=1.00, f=1.00, tail=-35, slap=-36, sec=0.50, loud=-14.5, lo=200),
    g=dict(bend=0.18, crack=0.95, snap=1.35, dec=1.10, f=1.08, tail=-33, slap=-31, sec=0.65, loud=-13.2, lo=240),
    h=dict(bend=0.14, crack=1.05, snap=1.55, dec=1.25, f=1.00, tail=-31, slap=-26, sec=0.90, loud=-12.2, lo=220),
    b=dict(bend=0.90, crack=0.35, snap=0.35, dec=0.75, f=0.78, tail=-39, slap=-48, sec=0.35, loud=-21, lo=140))


def bat(name):
    k = name[4]; p = BAT[k]; r = rng_of(name); L = n_of(p['sec']); t = np.arange(L) / SR; x = np.zeros(L)
    q = p['f'] * r.uniform(0.95, 1.06)
    for f, a, d in ((172, 0.5, 0.030), (565, 0.9, 0.016), (1130, 0.45, 0.009)):                        # 배트가 휘며 떠는 소리
        x += p['bend'] * a * np.sin(2 * np.pi * f * r.uniform(0.96, 1.04) * t + r.uniform(0, 1)) * np.exp(-t / (d * p['dec'] * r.uniform(0.9, 1.1)))
    for f, a, d in ((1180, 1.0, 0.0062), (1690, 0.9, 0.0052), (2350, 0.75, 0.0042), (3200, 0.6, 0.0034), (4400, 0.4, 0.0026), (6100, 0.25, 0.0018)):   # '딱': 나무라서 금방 멎음
        x += p['crack'] * a * np.sin(2 * np.pi * f * q * r.uniform(0.97, 1.03) * t + r.uniform(0, 6)) * np.exp(-t / (d * p['dec'] * r.uniform(0.85, 1.15)))
    nz = r.standard_normal(L)
    x += p['snap'] * (bp(nz * np.exp(-t / 0.0016), 1200, 11000) * 1.6 + bp(nz * np.exp(-t / (0.0062 * p['dec'])), 750 * q, 4200 * q) * 1.5)
    x *= 1 - np.exp(-t / 0.00015)
    x = hp(x, p['lo'], 1); x = np.tanh(x / np.abs(x).max() * 2.2)                                       # 세게 맞은 순간을 눌러 꽉 차게
    # 야구장 울림: 음이 남지 않게, '딱'의 크기만 따라가는 잡음으로 퍼짐. 잘 맞을수록 관중석에 부딪혀 한 번 더 들림
    far = lp(hp(r.standard_normal(L), 300, 1), 1700, 2); far /= rms(far); tail = far * np.clip((t - 0.012) / 0.02, 0, 1) * np.exp(-t / (0.10 + 0.06 * (p['tail'] + 39) / 8)) * db(p['tail'])
    for d, g in ((0.118, 0), (0.205, -5), (0.31, -9)):
        i = n_of(d * r.uniform(0.94, 1.06)); m = min(L - i, n_of(0.05)); u = np.arange(m) / SR; tail[i:i + m] += lp(r.standard_normal(m), 2400, 1) * 2.4 * np.exp(-u / 0.012) * np.clip(u / 0.002, 0, 1) * db(p['slap'] + g)
    return to_loud(fade(x + tail, 0.0003, p['sec'] * 0.4), p['loud'])


# ---------- 바람 가르는 소리 ----------
def whoosh(name, sec, f0, f1, peak_at, q, peak, low=0.25):
    """잡음을 좁은 띠로 걸러 가운데 높이를 올렸다 내림. 배트나 공이 지나가며 가까워졌다 멀어지는 모양"""
    r = rng_of(name); L = n_of(sec); t = np.arange(L) / SR; u = t / sec
    env = np.where(u < peak_at, (u / peak_at) ** 2.2, np.exp(-(u - peak_at) / (1 - peak_at) * 4.2)); nz = r.standard_normal(L)
    f = f0 + (f1 - f0) * np.clip(np.where(u < peak_at, u / peak_at, 1 - (u - peak_at) / (1 - peak_at) * 0.7), 0, 1) ** 1.3
    y = np.zeros(L); s1 = s2 = 0.0                                                                     # 시각마다 가운데 높이가 바뀌는 띠 거르개
    for i in range(L):
        g = 2 * np.sin(np.pi * min(f[i], 9000) / SR); hi = nz[i] - s2 - s1 / q; s1 += g * hi; s2 += g * s1; y[i] = s1
    y = y * env + lp(nz, 500, 1) * env * low * 2 + hp(nz, 4500, 1) * env ** 2 * 0.10
    return level(fade(stadium(y, r, 0.10, 0.7), 0.004, 0.05), peak)


# ---------- 관중 ----------
def shred(r, src, sec, glen=(0.10, 0.28), dens=22, rate=(0.9, 1.12)):
    """녹음을 낱말보다 짧은 조각으로 부수어 겹침. 절반은 거꾸로 이어 말이 남지 않게"""
    src = [*src, *[s[::-1].copy() for s in src]]
    return grains(r, src, sec, rate, glen, dens)


def talkers(r, L, people, loud=1.0):
    """뜻 없는 홀소리를 말하듯 웅얼거리는 사람들 (좌우로 흩어 앉음)"""
    out = np.zeros((2, L)); V = ['o', 'a', 'eo', 'i', 'u']; sec = L / SR
    for _ in range(people):
        g = r.random() < 0.45; nt = []; t = r.uniform(-1, 3); far = r.uniform(0.2, 1.0) ** 1.5
        while t < sec:
            for _ in range(r.integers(2, 9)):                                                          # 한마디: 마디 2~8개, 1초에 네댓 개
                ln = r.uniform(0.10, 0.26)
                if 0 < t < sec - 0.3:
                    nt.append((t, ln, r.uniform(-7, 3), (V[r.integers(5)], V[r.integers(5)]), r.uniform(0.4, 1.0), r.uniform(0, 3)))
                t += ln + r.uniform(0.0, 0.07)
            t += r.exponential(2.2) + 0.4
        if nt:
            add2(out, lp(singer(r, L, nt, g, 0.05), 1200 + 1800 * far, 1), 0, far * loud, r.uniform(-1, 1))
    return out / np.sqrt(people)


def tame(x, lo, hi, tilt=900):
    """멀리서 들리는 소리처럼 높은 쪽을 눕힘"""
    return np.array([lp(lp(hp(c, lo, 2), hi, 1), tilt * 3, 1) for c in x])


def rms(x):
    return np.sqrt((x ** 2).mean())


def amb(name):
    """잔잔한 경기장 소리 18초. 앞뒤 2초는 앱이 서로 겹쳐 이음"""
    r = rng_of(name); sec = 20.0; L = n_of(sec); t = np.arange(L) / SR
    crowd = load('crowd'); a = n_of(4) + r.integers(0, n_of(40)); src = [crowd[a:a + n_of(30)]]
    base = np.array([shred(r, src, sec) for _ in range(2)]); base /= rms(base)
    for c in range(2):                                                                                 # 조각마다의 크기 차이를 고르게
        env = signal.filtfilt(*signal.butter(2, 1.2, fs=SR), np.abs(base[c])); base[c] /= np.maximum(env, env.mean() * 0.4) / env.mean()
    talk = talkers(r, L, 70); talk /= rms(talk) + 1e-9
    air = np.array([lp(r.standard_normal(L), 420, 1) for _ in range(2)]); air /= rms(air)                # 바람과 먼 도시의 낮은 소리
    slow = 1 + 0.26 * np.sin(2 * np.pi * t / r.uniform(7, 11) + r.uniform(0, 6)) + 0.14 * np.sin(2 * np.pi * t / r.uniform(3.1, 4.7) + r.uniform(0, 6))
    x = tame(base, 170, 3400, 1300) ; x /= rms(x); x = (x * 0.62 + tame(talk, 170, 2400) / rms(tame(talk, 170, 2400)) * 0.42) * slow + air * 0.16
    far = np.zeros((2, L)); pool = stick_pool(r, 40, 'hand')
    for _ in range(r.integers(1, 3)):                                                                  # 드문드문 멀리서 손뼉
        at = r.uniform(3, 15); pan = r.uniform(-0.9, 0.9)
        for p in range(r.integers(3, 8)):
            u = at + r.uniform(0, 0.4); per = r.uniform(0.24, 0.36)
            for _ in range(r.integers(4, 9)):
                add2(far, pool[r.integers(40)], u, 0.05 * r.uniform(0.3, 1), pan + r.uniform(-0.1, 0.1)); u += per * r.uniform(0.94, 1.06)
    if r.random() < 0.6:
        far += M.whistles(r, L, [(r.uniform(4, 14), r.uniform(0.3, 0.5))]) * 0.35
    far = np.array([stadium(lp(c, 2600, 1), np.random.default_rng(i), 0.9, 1.8) for i, c in enumerate(far)])
    x = x * 0.1 + far * 0.5
    x = np.array([stadium(c, np.random.default_rng(i + 9), 0.35, 1.6) for i, c in enumerate(x)])[:, n_of(1.5):n_of(1.5) + n_of(18)]
    h = np.array([hp(c, 260, 2) for c in x]); x *= db(-24) / rms(h)
    return np.tanh(x)


def swell(name):
    """타구가 날아가는 동안의 '오오~': 웅성거림 위로 목소리들이 천천히 올라감. 크기는 앱이 키움"""
    r = rng_of(name); sec = 7.0; L = n_of(sec); t = np.arange(L) / SR; voice = np.zeros((2, L))
    for _ in range(110):
        st = max(0, r.exponential(0.9) - 0.1); nt = []; p = r.uniform(-3, 4)
        while st < sec - 0.6:
            ln = min(r.uniform(0.9, 2.4), sec - st - 0.1); nt.append((st, ln, p + st * 0.55, ('o', 'u') if r.random() < 0.5 else ('u', 'o'), r.uniform(0.4, 1), -r.uniform(0.3, 2.0))); st += ln + r.uniform(0.05, 0.5)
        add2(voice, lp(singer(r, L, nt, r.random() < 0.42, 0.15), 2600, 1), 0, r.uniform(0.3, 1), r.uniform(-1, 1))
    voice /= rms(voice); b = np.array([shred(r, [load('crowd')[n_of(5):n_of(60)], load('cheer1')[n_of(1):n_of(9)]], sec) for _ in range(2)]); b = tame(b, 200, 3000); b /= rms(b)
    x = np.array([stadium(c, np.random.default_rng(i), 0.4) for i, c in enumerate(voice * 0.75 + b * 0.6)]); h = np.array([hp(c, 260, 2) for c in x])
    return fade(np.tanh(x * db(-19) / rms(h)), 0.05, 0.3)


def cheerful(name, src, sec, target, decay=None):
    """함성: 원래 녹음의 결은 두고 말만 지움"""
    r = rng_of(name); L = n_of(sec); t = np.arange(L) / SR
    x = np.array([shred(r, src, sec, (0.16, 0.38), 18, (0.95, 1.07)) for _ in range(2)])
    for c in range(2):
        env = signal.filtfilt(*signal.butter(2, 0.9, fs=SR), np.abs(x[c])); x[c] /= np.maximum(env, env.mean() * 0.3)
    if decay:                                                                                          # 터졌다가 천천히 가라앉는 모양
        x *= np.clip(t / 0.25, 0, 1) * np.where(t < decay, 1.0, np.exp(-(t - decay) / (sec - decay) * 2.0))
    x += M.whistles(r, L, [(r.uniform(0.5, sec - 1), r.uniform(0.35, 0.7)) for _ in range(int(sec / 3))]) * rms(x) * 1.6
    x /= rms(x); x = np.array([hp(c, 90, 2) for c in x]); h = np.array([hp(c, 260, 2) for c in x])
    return fade(np.tanh(x * db(target) / rms(h) * 1.05), 0.03, 0.6)


def atbat():
    """새 타자가 들어설 때: 웅성거림 위로 손뼉이 모였다 흩어짐"""
    r = rng_of('atbat'); sec = 4.5; L = n_of(sec); t = np.arange(L) / SR
    x = amb('amb-atbat')[:, n_of(3):n_of(3) + L] * 1.6; pool = stick_pool(r, 60, 'hand'); h = np.zeros((2, L))
    for _ in range(90):
        u = r.uniform(0.1, 1.2); end = r.uniform(2.0, 3.9); per = r.uniform(0.2, 0.32); g = r.uniform(0.3, 1); pan = r.uniform(-1, 1)
        while u < end:
            add2(h, pool[r.integers(60)], u, 0.05 * g, pan); u += per * r.uniform(0.93, 1.07)
    h = np.array([stadium(lp(c, 5000, 1), np.random.default_rng(i), 0.4) for i, c in enumerate(h)])
    return level(fade(x + h, 0.05, 1.0), -7)


# ---------- 오르간 ----------
def organ():
    """경기 시작을 알리는 오르간. 가락은 새로 지음 (올림 가락 두 번 → 손뼉을 부르는 끝맺음)"""
    r = rng_of('organ'); B = 60 / 132; seq = []; t = 0
    A = [(0, .5), (4, .5), (7, .5), (9, 1), (7, .5), (4, 1)]; C = [(2, .5), (5, .5), (9, .5), (11, 1), (9, .5), (7, 1)]; D = [(12, .5), (12, .5), (11, .5), (9, .5), (7, 1), (12, 2)]
    for ph, ch in ((A, (-12, -8, -5)), (C, (-10, -7, -3)), (D, (-12, -8, -5))):
        t0 = t
        for s, l in ph:
            seq.append((t, l * B * 0.86, s, 1.0)); t += l * B
        u = t0
        while u < t - 0.05:
            [seq.append((u, B * 0.42, c, 0.42)) for c in ch]; u += B
    L = n_of(t + 1.6); T = np.arange(L) / SR; x = np.zeros(L)
    for at, ln, s, g in seq:
        i = n_of(at); n = n_of(ln + 0.05); tt = np.arange(n) / SR; f = 392 * 2 ** (s / 12) / (1 if g > .5 else 1)
        y = sum(a * np.sin(2 * np.pi * f * h * tt * (1 + 0.0009 * np.sin(2 * np.pi * 6.4 * (tt + at)))) for h, a in ((0.5, .5), (1, 1), (1.5, .28), (2, .55), (3, .3), (4, .22), (6, .08)))
        y *= np.clip(tt / 0.008, 0, 1) * np.clip((ln + 0.05 - tt) / 0.045, 0, 1) * (1 + 0.10 * np.sin(2 * np.pi * 6.4 * (tt + at))); x[i:i + n] += y * g * 0.2
        add(x, bp(r.standard_normal(n_of(0.008)), 1500, 5000) * 0.05, at)
    pool = stick_pool(r, 60, 'hand')
    for k in (0, .5, 1, 2):                                                                            # 끝나며 손뼉
        for p in range(70):
            add(x, pool[r.integers(60)], t - 2 * B + 2 * B + k * B * 0.5 + r.normal(0.02, 0.02), 0.03)
    return level(fade(stadium(x, r, 0.42, 1.7), 0.005, 0.6), -4)


C1 = lambda: [load('cheer1')[n_of(1):n_of(9)]]
C2 = lambda: [load('cheer2')[n_of(0.6):n_of(7)]]
ALL = {**{f'bat-{k}{i}': (lambda n=f'bat-{k}{i}': bat(n), 96) for k in 'fwnghb' for i in (1, 2, 3) if not (k == 'b' and i == 3)},
       'pitch': (lambda: whoosh('pitch', 0.34, 500, 2100, 0.62, 1.6, -7), 80),
       **{f'whiff-{k}{"" if i == 1 else i}': (lambda k=k, i=i, a=a: whoosh(f'whiff-{k}{i}', a[0] * (1 if i == 1 else 0.93), a[1], a[2] * (1 if i == 1 else 1.1), a[3], a[4], a[5], a[6]), 80)
          for k, a in dict(p=(0.46, 260, 1750, 0.55, 1.5, -6.5, 0.5), n=(0.38, 320, 1900, 0.52, 1.7, -8.5, 0.3), c=(0.28, 420, 2300, 0.48, 1.9, -11, 0.15)).items() for i in (1, 2)},
       **{f'amb{i}': (lambda i=i: amb(f'amb{i}'), 80) for i in (1, 2, 3, 4)}, **{f'swell{i}': (lambda i=i: swell(f'swell{i}'), 80) for i in (1, 2)},
       'roar': (lambda: cheerful('roar', C1() + C2(), 19, -18), 96), 'cheer1': (lambda: cheerful('cheer1', C1(), 11.4, -18.5), 96), 'cheer2': (lambda: cheerful('cheer2', C2(), 10, -19, 4.5), 96),
       'atbat': (atbat, 80), 'organ': (organ, 96)}

if __name__ == '__main__':
    for n in sys.argv[1:] or list(ALL):
        fn, kb = ALL[n]; save(n, fn(), kb)

#!/usr/bin/env python3
# 응원가 만들기: 받은 노래 두 곡을 구간별로 잘라 bgm/song-*.mp3로 만듦 (js/cheer.js의 CH_SONG이 틂)
# 사용법: python3 baseball/tools/cheer_song.py a=첫곡.mp3 b=둘째곡.mp3   (ffmpeg와 numpy가 있어야 함)
# - 자르는 자리는 모두 마디의 첫 박. 앞은 0.01초 먼저 시작해 부드럽게 열고, 뒤는 야외 울림을 만들어 붙여 뚝 끊기지 않게 함
# - 구간마다 크기를 -15.5 LUFS로 맞춤(북 응원 ch-*와 같게). 홈·원정 크기 차이는 파일이 아니라 게임이 냄
# 노래를 바꾸면 CUT과 js/cheer.js의 CH_SONG(길이·마디)을 고치고, sw.js의 BGM 이름을 하나 올림
import os, re, subprocess, sys
import numpy as np
SR = 48000
# 이름: (곡, 시작 초, 끝 초, 끝에서 사그라드는 초). 사그라드는 시간이 짧으면 노래가 이어지는 자리를 자른 것
CUT = {
  'song-a1': ('a', 0.825, 30.825, 0.03), 'song-a2': ('a', 30.825, 60.825, 0.03), 'song-a3': ('a', 60.825, 91.3, 0.35), 'song-a4': ('a', 92.700, 122.700, 0.03), 'song-a5': ('a', 122.700, 149.0, 0.3),
  'song-b1': ('b', 2.000, 30.430, 0.03), 'song-b2': ('b', 30.430, 45.35, 0.3), 'song-b3': ('b', 46.000, 60.55, 0.3), 'song-b4': ('b', 60.770, 91.65, 0.1), 'song-b5': ('b', 91.920, 107.55, 0.1), 'song-b6': ('b', 107.620, 121.87, 0.1), 'song-b7': ('b', 124.230, 151.0, 0.3),
}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'bgm')

def read(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, dtype='<f4').reshape(-1, 2).astype('f8')
def lufs(x):
    r = subprocess.run(['ffmpeg', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype('<f4').tobytes(), capture_output=True).stderr.decode()
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1])
# 야외 울림: 0.17초·0.34초 뒤에 벽에서 돌아오는 소리와, 1초 남짓 사라지는 잔향. 높은 소리부터 사라짐
def tail_ir(sec=1.5):
    n = int(sec * SR); t = np.arange(n) / SR; rng = np.random.default_rng(7); ir = rng.standard_normal((n, 2)) * np.exp(-t / 0.28)[:, None] * 0.02
    F = np.fft.rfft(ir, axis=0); f = np.fft.rfftfreq(n, 1 / SR); ir = np.fft.irfft(F / np.sqrt(1 + (f / 2500) ** 4)[:, None], n, axis=0)
    for d, g in ((0.17, 0.3), (0.34, 0.14)): ir[int(d * SR)] += g
    return ir
def conv(x, ir):
    n = 1 << int(np.ceil(np.log2(len(x) + len(ir)))); return np.fft.irfft(np.fft.rfft(x, n, axis=0) * np.fft.rfft(ir, n, axis=0), n, axis=0)[:len(x) + len(ir)]

src = {k: read(v) for k, v in (a.split('=', 1) for a in sys.argv[1:])}
ir = tail_ir()
for name, (s, a, b, fo) in CUT.items():
    x = src[s][int((a - 0.01) * SR):int(b * SR)].copy(); n = len(x); k = int(0.008 * SR); x[:k] *= np.linspace(0, 1, k)[:, None]
    k = int(fo * SR); x[-k:] *= np.cos(np.linspace(0, np.pi / 2, k))[:, None] ** 2
    y = np.zeros((n + len(ir), 2)); y[:n] = x
    w = conv(x[-2 * SR:], ir); on = np.clip((np.arange(len(w)) - (2 * SR - int(0.05 * SR))) / (0.05 * SR), 0, 1)[:, None]   # 울림은 잘린 뒤에만 들림
    y[n - 2 * SR:] += (w * on)[:len(y) - n + 2 * SR]
    k = int(0.3 * SR); y[-k:] *= np.linspace(1, 0, k)[:, None]
    y *= 10 ** ((-15.5 - lufs(x)) / 20)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'alimiter=limit=0.85:level=0:attack=2:release=60', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', os.path.join(OUT, name + '.mp3')], input=y.astype('<f4').tobytes(), check=True)
    print(f'{name}: 길이 {b - a:.2f}초, 파일 {os.path.getsize(os.path.join(OUT, name + ".mp3")) // 1024}KB')

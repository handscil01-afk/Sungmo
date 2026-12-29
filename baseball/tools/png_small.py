#!/usr/bin/env python3
"""고해상도 그림 용량 줄이기: 256색 팔레트(반투명 포함)로 바꿔 저장. 색이 너무 상하면(평균 차이 3 넘음) 원래 파일을 둠.
사용법: python3 -I baseball/tools/png_small.py <png 파일들>"""
import sys, os
import numpy as np
from PIL import Image
for f in sys.argv[1:]:
    im = Image.open(f); before = os.path.getsize(f)
    rgba = im.convert('RGBA')
    q = rgba.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    diff = np.abs(np.array(q.convert('RGBA')).astype(int) - np.array(rgba).astype(int))[..., :3].mean()
    if diff > 3: print('그대로', f, round(diff, 2)); continue
    tmp = f + '.tmp.png'; q.save(tmp, optimize=True)
    after = os.path.getsize(tmp)
    if after < before: os.replace(tmp, f)
    else: os.remove(tmp)
    print(f, before // 1024, '→', min(before, after) // 1024, 'KB', '차이', round(diff, 2))

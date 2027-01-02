# 라디오 중계(js/radio.js)가 쓰는 녹음 목록: python3 baseball/tools/radio_index.py   (ffmpeg 필요)
# 녹음 조각마다 [길이(초), 앞 빈 시간, 뒤 빈 시간, 말] 을 재어 voice/radio.json에 적음.
# 라디오는 소리를 미리 섞어 만들므로 조각을 풀기 전에 길이를 알아야 하고, 빈 시간을 알아야 말과 말을 바짝 붙일 수 있음.
# 새 녹음을 넣은 뒤 다시 돌리면 좋음. 안 돌려도 됨: 목록에 없는 녹음은 기기에서 그때 잼 (radio.js rdMeasure)
import os, json, array, subprocess
from concurrent.futures import ThreadPoolExecutor
here = os.path.dirname(os.path.abspath(__file__)); V = os.path.join(here, '..', 'voice')
text = {}
for b in json.load(open(os.path.join(here, '..', '..', 'voice-studio', 'lines.json'), encoding='utf-8'))['bundles']:
    for l in b['lines']: text.setdefault(l['id'], l['text'])
idx = json.load(open(os.path.join(V, 'index.json'), encoding='utf-8')); made = set(idx.get('guide', []))
guide = {l['id']: l['text'] for b in json.load(open(os.path.join(V, 'guide-lines.json'), encoding='utf-8'))['bundles'] for l in b['lines'] if l['id'] in made and (l['id'].startswith('x_') or l['id'] == 'g_t_center')}
nm = lambda i, k: i if k == 1 else f'{i}-{k}'
L = [(nm(i, k), text.get(nm(i, k), text.get(i, ''))) for i, n in idx['variants'].items() for k in range(1, n + 1)]
L += [(f'{s}/{nm(i, k)}', text.get(nm(i, k), text.get(i, ''))) for s, m in idx.get('styles', {}).items() for i, n in m.items() for k in range(1, n + 1)]
L += [(f'guide/{i}', t) for i, t in guide.items()]
def measure(x):
    n, t = x
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(V, n + '.mp3'), '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], capture_output=True).stdout
    a = array.array('h'); a.frombytes(raw); F = 80   # 0.01초씩
    e = [max(abs(s) for s in a[i:i + F]) for i in range(0, len(a) - F + 1, F)]
    lo = max(e) * 0.03; on = [i for i, x in enumerate(e) if x > lo]   # 가장 큰 소리보다 30dB 작으면 빈 시간
    return n, [round(len(a) / 8000, 2), round(on[0] * .01, 2), round(len(a) / 8000 - (on[-1] + 1) * .01, 2), t]
with ThreadPoolExecutor(8) as p: out = dict(p.map(measure, L))
json.dump(out, open(os.path.join(V, 'radio.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), '조각,', round(sum(v[0] for v in out.values())), '초, 말이 없는 것', [n for n, v in out.items() if not v[3]][:10])

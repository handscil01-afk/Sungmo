import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(int)
fg = (a.min(axis=2) < 235)                     # 흰 바탕이 아닌 곳
big = ndi.binary_dilation(fg, iterations=8)
lab, n = ndi.label(big)
boxes = {}
for i, sl in enumerate(ndi.find_objects(lab), 1):
    m = (lab[sl] == i) & fg[sl]
    if m.sum() < 30: lab[sl][lab[sl]==i] = 0; continue
    ys, xs = np.nonzero(m); y0, x0 = sl[0].start, sl[1].start
    boxes[i] = [y0+ys.min(), x0+xs.min(), y0+ys.max(), x0+xs.max()]
# 가까운 조각끼리 합치기 (합친 크기가 한 아이콘 크기를 넘지 않을 때만)
def gap(a,b): return max(0, max(a[0],b[0])-min(a[2],b[2]), max(a[1],b[1])-min(a[3],b[3]))
changed=True
while changed:
    changed=False; ks=sorted(boxes)
    best=None
    for x in range(len(ks)):
        for y in range(x+1,len(ks)):
            A,B=boxes[ks[x]],boxes[ks[y]]
            M=[min(A[0],B[0]),min(A[1],B[1]),max(A[2],B[2]),max(A[3],B[3])]
            g=gap(A,B)
            if g<45 and max(M[2]-M[0],M[3]-M[1])<235 and (best is None or g<best[0]): best=(g,ks[x],ks[y],M)
    if best:
        g,i,j,M=best; boxes[i]=M; del boxes[j]; lab[lab==j]=i; changed=True
objs=[(b[0],b[1],b[2],b[3],i) for i,b in boxes.items()]
print('found', len(objs))
names = ['agency','listing','log','settings','cond','call','sms','map','route','search','add','back','memo','date','assignee',
 'st-none','st-called','st-waiting','st-visited','st-got','st-nolisting','st-excluded','center','access','fire']
objs.sort(key=lambda o: (o[0]+o[2])/2)
rows = [sorted(objs[r*5:(r+1)*5], key=lambda o:(o[1]+o[3])/2) for r in range(5)]
for r in range(5):
  for c in range(5):
    y0,x0,y1,x1,i = rows[r][c]; p=3
    y0,x0=max(0,y0-p),max(0,x0-p); y1,x1=min(a.shape[0]-1,y1+p),min(a.shape[1]-1,x1+p)
    crop = a[y0:y1+1, x0:x1+1]
    own = (lab[y0:y1+1, x0:x1+1] == i)
    white = crop.min(axis=2) >= 235
    # 바깥 흰색 = 가장자리와 이어진 흰색만 투명 (안쪽 흰 벽·글자칸은 남김)
    wl, _ = ndi.label(white | ~own)
    edge = set(np.unique(np.concatenate([wl[0], wl[-1], wl[:,0], wl[:,-1]]))) - {0}
    bg = np.isin(wl, list(edge)) & (white | ~own)
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    # 가장자리 부드럽게: 바깥과 맞닿은 밝은 픽셀은 반투명
    lum = crop.min(axis=2)
    soft = (~bg) & ndi.binary_dilation(bg, iterations=1) & (lum > 200)
    alpha[soft] = (255 - (lum[soft]-200)*255//55).clip(60,255)
    rgba = np.dstack([crop.astype(np.uint8), alpha])
    h, w = alpha.shape; s = max(h, w)
    canvas = Image.new('RGBA', (s, s), (0,0,0,0)); canvas.paste(Image.fromarray(rgba,'RGBA'), ((s-w)//2, (s-h)//2))
    canvas.resize((128,128), Image.LANCZOS).save(f'{out}/{names[r*5+c]}.png', optimize=True)
    print(names[r*5+c], (x1-x0, y1-y0))

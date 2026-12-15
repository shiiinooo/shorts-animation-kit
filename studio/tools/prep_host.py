"""Turn host pose images (white background, blank dark-teal screen) into engine assets. Run from the project root:
  .venv/bin/python studio/tools/prep_host.py brand/character studio/host
Input: brand/character/<pose>.png (idle.png required; files starting with _ are skipped, e.g. _character_sheet.png).
Output: studio/host/<pose>.png (transparent, aligned), studio/host/host_data.js (screen masks, face homographies,
screen quads and antenna-ball positions used for reactions and the antenna glow)."""
import base64, io, json, pathlib, sys
import numpy as np, cv2
from PIL import Image
from scipy import ndimage
src, dst = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); dst.mkdir(exist_ok=True)
CW, CH, CHAR_H, FW, FH = 1000, 1100, 1040, 400, 300
FEET = (450, CH-20)   # body centre x, sole y on the canvas

def cutout(rgb):
    a = rgb.astype(np.int32)
    near = np.sqrt(((255-a)**2).sum(-1)) < 26
    sat = a.max(-1)-a.min(-1); shadowish = (a.min(-1) > 185) & (sat < 14)
    lab, _ = ndimage.label(near | shadowish)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    alpha = np.where(np.isin(lab, list(border)), 0, 255).astype(np.uint8)
    return cv2.GaussianBlur(cv2.erode(alpha, np.ones((3, 3), np.uint8), 1), (3, 3), 0)

def screen(rgb, alpha):
    r, g, b = [rgb[..., i].astype(int) for i in range(3)]
    m = (r < 70) & (g > 30) & (g < 110) & (b > 30) & (b < 110) & (abs(g-b) < 25) & (g-r > 8) & (alpha > 0)
    lab, n = ndimage.label(m)
    if n == 0: raise SystemExit("no blank screen found")
    big = lab == (np.argmax(ndimage.sum(m, lab, range(1, n+1)))+1)
    return ndimage.binary_opening(ndimage.binary_fill_holes(big), iterations=2)

def homography(src, dst):
    A, B = [], []
    for (x, y), (u, v) in zip(src, dst):
        A += [[x, y, 1, 0, 0, 0, -u*x, -u*y], [0, 0, 0, x, y, 1, -v*x, -v*y]]; B += [u, v]
    h = np.linalg.solve(np.array(A, float), np.array(B, float))
    H = np.array([[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]])
    return [H[0, 0], H[1, 0], 0, H[2, 0], H[0, 1], H[1, 1], 0, H[2, 1], 0, 0, 1, 0, H[0, 2], H[1, 2], 0, H[2, 2]]

data = {"canvas": [CW, CH], "feet": list(FEET), "poses": {}}
files = [f for f in sorted(src.glob('*.png')) if not f.name.startswith('_')]
if not (src/'idle.png').exists(): raise SystemExit("idle.png is required")
def load(f):
    rgb = np.array(Image.open(f).convert('RGB')); alpha = cutout(rgb); return rgb, alpha, screen(rgb, alpha)
_r, _a, _s = load(src/'idle.png'); _ys = np.nonzero(_a > 128)[0]
K_IDLE = CHAR_H/(_ys.max()-_ys.min()); REF = np.sqrt(_s.sum())   # idle sets the scale; others match its screen size
for f in files:
    pose = f.stem; rgb, alpha, scr = load(f)
    ys, xs = np.nonzero(alpha > 128); y0, y1 = ys.min(), ys.max()
    r, g, b = [rgb[..., i].astype(int) for i in range(3)]
    body = (r > 190) & (g > 70) & (g < 165) & (b < 90) & (r-g > 60) & (alpha > 0)   # accent orange (v1 hoodie: indigo)
    hood = (b > 120) & (r < 90) & (g < 70) & (alpha > 0)
    m = body if body.sum() > 2000 else hood
    cx = np.nonzero(m)[1].mean() if m.any() else xs.mean()
    lime = (g > 180) & (r > 120) & (r < 230) & (b < 110) & (g-b > 100) & (alpha > 0)
    lab, n = ndimage.label(lime); ant = None
    if n:   # antenna ball = the biggest lime blob above the screen (the power LED is a smaller one on the bezel)
        sizes = ndimage.sum(lime, lab, range(1, n+1)); k = int(np.argmax(sizes))+1
        if sizes[k-1] > 300: ay, ax = np.nonzero(lab == k); ant = (ax.mean(), ay.mean(), np.sqrt(sizes[k-1]/np.pi))
    k = K_IDLE*REF/np.sqrt(scr.sum()); M = np.float32([[k, 0, FEET[0]-cx*k], [0, k, FEET[1]-y1*k]])
    img = cv2.warpAffine(np.dstack([rgb, alpha]), M, (CW, CH), flags=cv2.INTER_AREA, borderValue=(0, 0, 0, 0))
    Image.fromarray(img, 'RGBA').save(dst/f'{pose}.png')
    mw = cv2.warpAffine(scr.astype(np.uint8)*255, M, (CW, CH), flags=cv2.INTER_LINEAR)
    mask = np.zeros((CH, CW, 4), np.uint8); mask[..., :3] = 255; mask[..., 3] = mw
    buf = io.BytesIO(); Image.fromarray(mask, 'RGBA').save(buf, 'PNG')
    cnt = max(cv2.findContours((mw > 128).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea).reshape(-1, 2).astype(float)
    s, d = cnt.sum(1), cnt[:, 0]-cnt[:, 1]
    q = np.array([cnt[s.argmin()], cnt[d.argmax()], cnt[s.argmax()], cnt[d.argmin()]]); q = q.mean(0)+(q-q.mean(0))*.9
    data["poses"][pose] = {"img": f"{pose}.png", "mask": "data:image/png;base64,"+base64.b64encode(buf.getvalue()).decode(),
                           "m3d": [round(v, 8) for v in homography([(0, 0), (FW, 0), (FW, FH), (0, FH)], q)],
                           "quad": q.round(1).tolist(),
                           "ant": [round(ant[0]*k+M[0, 2], 1), round(ant[1]*k+M[1, 2], 1), round(ant[2]*k, 1)] if ant else None}
    print(f"{pose:10s} ok  screen quad {q.round(0).tolist()}")
(dst/'host_data.js').write_text("window.HOST="+json.dumps(data)+";\n")

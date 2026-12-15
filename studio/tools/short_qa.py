"""Automatic QA of a finished vertical short (adapted from the MIT claude-animated-shorts tools/3d/short_qa.py).
  .venv/bin/python studio/tools/short_qa.py episodes/<ep>/renders/final.mp4            # -> episodes/<ep>/renders/qa/report.md
  .venv/bin/python studio/tools/short_qa.py final.mp4 --out qa_dir --sheets             # + 2 s contact sheets (60 frames each)
  .venv/bin/python studio/tools/short_qa.py final.mp4 --planned 4.1-4.4,30.2-30.5       # ignore planned flashes / dissolves (s)
Checks, every frame at the file's fps:
  picture  black frames, single-frame glitches (a frame unlike both neighbours), frozen stretches (>= 12 identical frames),
           dead stretches (> 2 s with almost no change; STYLE.md "no dead moment over 2 s"), frame 0 moving, hard cuts (info)
  sound    integrated loudness (target -14 LUFS +-1), true peak (<= -1 dBTP), clipping, clicks/pops (sample jumps far above the
           local level), silent gaps (>= .7 s under -45 dBFS) and silent seconds (STYLE.md "no silent second")
  length   35-45 s (house length test, eps 018+; change with --min/--max)
Exit code 1 if any FAIL. Report lines start with PASS / WARN / FAIL / INFO.
"""
import argparse, json, pathlib, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser(); ap.add_argument('video'); ap.add_argument('--out')
ap.add_argument('--lufs', type=float, default=-14.0); ap.add_argument('--min', type=float, default=35.0); ap.add_argument('--max', type=float, default=45.0)
ap.add_argument('--planned', default='', help='comma list of a-b second spans to ignore for glitch/cut checks')
ap.add_argument('--sheets', action='store_true', help='write 2 s contact sheets (frame numbers burned in, reviewer only)')
a = ap.parse_args()
vid = pathlib.Path(a.video).resolve()
out = pathlib.Path(a.out).resolve() if a.out else vid.parent/'qa'; out.mkdir(parents=True, exist_ok=True)
run = lambda *c: subprocess.run(c, capture_output=True, text=True)
R, fails, warns = [], 0, 0
def rep(level, msg):
    global fails, warns
    fails += level == 'FAIL'; warns += level == 'WARN'; R.append(f'{level:4}  {msg}')
def spans(idx, gap=1):   # [3,4,5,9] -> [(3,5),(9,9)]
    S = []
    for i in idx:
        if S and i - S[-1][1] <= gap: S[-1][1] = i
        else: S.append([i, i])
    return [tuple(s) for s in S]

# ---------------- specs + length ----------------
if not vid.is_file(): sys.exit(f'short_qa: no such file {vid}')
pr = json.loads(run('ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels:format=duration', '-of', 'json', str(vid)).stdout)
if not any(s['codec_type'] == 'video' for s in pr.get('streams', [])): sys.exit(f'short_qa: no video stream in {vid}')
v = next(s for s in pr['streams'] if s['codec_type'] == 'video'); au = [s for s in pr['streams'] if s['codec_type'] == 'audio']
num, den = map(int, v['r_frame_rate'].split('/')); FPS = num/den; dur = float(pr['format']['duration'])
R.append(f"# QA {vid.name}\n\nSPECS {v['width']}x{v['height']} {FPS:g} fps, {v.get('nb_frames')} frames, {dur:.2f} s; audio: "
         + (', '.join(f"{s['codec_name']} {s['sample_rate']} Hz {s['channels']}ch" for s in au) if au else 'NONE') + '\n')
rep('PASS' if (v['width'], v['height']) == (1080, 1920) else 'WARN', f"size {v['width']}x{v['height']} (vertical 1080x1920 expected)")
rep('PASS' if a.min <= dur <= a.max else 'WARN', f'length {dur:.2f} s (target {a.min:g}-{a.max:g} s)')
planned = []
for s in filter(None, a.planned.split(',')):
    x, y = map(float, s.split('-')); planned.append((x, y))
isplanned = lambda f: any(x - 1/FPS <= f/FPS <= y + 1/FPS for x, y in planned)

# ---------------- sound ----------------
if not au: rep('FAIL', 'no audio stream')
else:
    e = run('ffmpeg', '-nostats', '-i', str(vid), '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-').stderr
    tail = e[e.rfind('Summary:'):]; val = lambda key: float(tail.split(key, 1)[1].split()[0]) if key in tail else float('nan')
    I, LRA, TP = val('I:'), val('LRA:'), val('Peak:')
    rep('PASS' if abs(I - a.lufs) <= 1.0 else 'FAIL', f'loudness {I:.1f} LUFS integrated (target {a.lufs:g} +-1), LRA {LRA:.1f} LU')
    rep('PASS' if TP <= -1.0 else 'WARN', f'true peak {TP:.1f} dBTP (<= -1 wanted)')
    SR = 48000
    ch = int(au[0]['channels']); xs = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(vid), '-map', '0:a:0', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
    xs = xs[:len(xs)//ch*ch].reshape(-1, ch); x = xs.mean(1)                 # per-channel for clipping, the channel mean for the rest
    clip = int((np.abs(xs) >= .999).sum()); rep('PASS' if clip == 0 else 'WARN', f'clipping: {clip} samples at full scale (max {np.abs(xs).max():.3f})')
    # silent gaps: 50 ms RMS under -45 dBFS for >= .7 s; silent seconds: whole 1 s windows under -40 dBFS
    hop = SR//20; n = len(x)//hop; rms = np.sqrt(np.mean(x[:n*hop].reshape(n, hop).astype(np.float64)**2, 1) + 1e-12); db = 20*np.log10(rms)
    gaps = [(s, e2) for s, e2 in spans(np.nonzero(db < -45)[0]) if (e2 - s + 1)*hop/SR >= .7]
    rep('PASS' if not gaps else 'WARN', 'silent gaps (>= .7 s under -45 dBFS): ' + (', '.join(f'{s*hop/SR:.2f}-{(e2+1)*hop/SR:.2f} s' for s, e2 in gaps) or 'none'))
    secs = [k for k in range(int(len(x)/SR)) if 20*np.log10(np.sqrt(np.mean(x[k*SR:(k+1)*SR].astype(np.float64)**2)) + 1e-12) < -40]
    rep('PASS' if not secs else 'WARN', 'silent seconds (1 s windows under -40 dBFS): ' + (', '.join(f'{k}-{k+1} s' for k in secs) or 'none'))
    # clicks/pops: a one- or two-sample spike in the second difference (a jump the waveform can't make smoothly): crest > 10
    # inside its 5 ms block AND > 10x the +-50 ms context level AND > .02. Calibrated on ep 024 (1 hit, a click SFX) with
    # injected impulses, steps and 2-sample spikes (all found). Speech onsets and SFX attacks are spread out and pass.
    d2 = np.abs(np.diff(x, 2)); W = SR//200
    nb = len(d2)//W; blk = d2[:nb*W].reshape(nb, W); peak = blk.max(1); level = np.sqrt(np.mean(blk.astype(np.float64)**2, 1))
    ctx = np.array([np.median(level[max(0, i-10):i+11]) for i in range(nb)])
    hit = np.nonzero((peak > 10*np.maximum(level, 1e-6)) & (peak > 10*np.maximum(ctx, 1e-4)) & (peak > .02))[0]
    clicks = [((s*W + W/2)/SR, float(peak[s:e2+1].max())) for s, e2 in spans(hit, 4)]
    edge = [f'start {abs(x[0]):.3f}' if abs(x[0]) > .01 else '', f'end {abs(x[-1]):.3f}' if abs(x[-1]) > .01 else '']
    rep('PASS' if not clicks and not any(edge) else 'WARN', f'clicks/pops: {len(clicks)}' + (' at ' + ', '.join(f'{t:.2f} s' for t, _ in sorted(clicks, key=lambda c: -c[1])[:12]) if clicks else '')
        + ('; non-zero ' + ' / '.join(filter(None, edge)) if any(edge) else '') + ' (listen there; an intended click SFX also shows up)')

# ---------------- picture (streamed at 180x320) ----------------
w, h = 180, 320
dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', str(vid), '-vf', f'scale={w}:{h}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
lum = np.array([.2126, .7152, .0722], np.float32); mean, p98, diff, skip = [], [], [], []
thumbs = []; prev = prev2 = None
while True:
    b = dec.stdout.read(w*h*3)
    if len(b) < w*h*3: break
    F = np.frombuffer(b, np.uint8).reshape(h, w, 3); L = (F.astype(np.float32)/255) @ lum
    mean.append(float(L.mean())); p98.append(float(np.percentile(L, 98)))
    Fi = F.astype(np.int16)
    if prev is not None: diff.append(float(np.abs(Fi - prev).mean()))
    if prev2 is not None: skip.append(float(np.abs(Fi - prev2).mean()))      # frame i vs i-2
    prev2, prev = prev, Fi
    if a.sheets: thumbs.append(np.asarray(Image.fromarray(F).resize((108, 192))))
dec.wait()
mean, p98, diff, skip = map(np.array, (mean, p98, diff, skip)); n = len(mean)
black = [i for i in range(n) if mean[i] < .02 and p98[i] < .06]
rep('PASS' if not black else 'FAIL', 'black frames: ' + (', '.join(f'{s}-{e2} ({s/FPS:.2f} s)' for s, e2 in spans(black)) or 'none'))
rep('PASS' if n > 1 and diff[0] > .3 else 'WARN', f'frame 0 moving (diff to frame 1 = {diff[0] if n > 1 else 0:.2f}, > .3 wanted)')
med = np.array([np.median(diff[max(0, i-8):i+9]) for i in range(len(diff))])
cuts = [i+1 for i in range(len(diff)) if diff[i] > 3*med[i] + 6 and not isplanned(i+1)]
# glitch: frame i differs from both neighbours while the neighbours match each other (one wrong frame)
gl = [i for i in range(1, n-1) if diff[i-1] > 6 and diff[i] > 6 and skip[i-1] < .35*min(diff[i-1], diff[i]) and not isplanned(i)]
rep('PASS' if not gl else 'FAIL', 'single-frame glitches: ' + (', '.join(f'{i} ({i/FPS:.2f} s)' for i in gl[:20]) or 'none'))
frozen = [(s, e2+1) for s, e2 in spans([i for i in range(len(diff)) if diff[i] < .02]) if e2 + 1 - s >= 12]
rep('PASS' if not frozen else 'WARN', 'frozen stretches (>= 12 identical frames): ' + (', '.join(f'{s/FPS:.2f}-{e2/FPS:.2f} s' for s, e2 in frozen) or 'none'))
dead = [(s, e2+1) for s, e2 in spans([i for i in range(len(diff)) if diff[i] < .3], 3) if (e2 + 1 - s)/FPS > 2]
rep('PASS' if not dead else 'WARN', 'dead stretches (> 2 s with almost no change): ' + (', '.join(f'{s/FPS:.2f}-{e2/FPS:.2f} s' for s, e2 in dead) or 'none'))
R.append(f"INFO  hard cuts / big jumps: {len(cuts)}" + (' at ' + ', '.join(f'{c/FPS:.2f}' for c in cuts[:40]) + ' s' if cuts else '')
         + ' (3D v2 style wants whips/dissolves instead, see STYLE.md "3D v2")')
held = (diff < .3).mean()*100 if len(diff) else 0
R.append(f'INFO  motion: mean frame diff {diff.mean():.2f}; held frames (diff < .3) {held:.0f} %; luma mean {np.median(mean):.3f}')
np.savez(out/'perframe.npz', mean=mean, p98=p98, diff=diff)
if a.sheets and thumbs:
    for k in range(0, n, 60):
        S = Image.new('RGB', (1080, 1152), 'black'); d = ImageDraw.Draw(S)
        for j in range(min(60, n - k)):
            x0, y0 = (j % 10)*108, (j // 10)*192; S.paste(Image.fromarray(thumbs[k+j]), (x0, y0))
            d.rectangle([x0, y0, x0+40, y0+12], fill='black'); d.text((x0+2, y0+1), str(k+j), fill='yellow')
        S.save(out/f'sheet_{k:04d}.jpg', quality=85)
R.append(f'\nRESULT  {"FAIL" if fails else "WARN" if warns else "PASS"}  ({fails} fail, {warns} warn)')
(out/'report.md').write_text('\n'.join(R) + '\n', encoding='utf-8')
print('\n'.join(R)); print('report ->', out/'report.md')
sys.exit(1 if fails else 0)

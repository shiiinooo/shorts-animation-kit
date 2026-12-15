"""Render an episode to MP4 (run from the project root with .venv/bin/python).
  studio/tools/render.py episodes/001-tap-to-pay                       # -> episodes/001-tap-to-pay/renders/final.mp4, voice from vo/ if present
  studio/tools/render.py episodes/001-tap-to-pay --stills 1.5,6,12     # preview PNGs + contact sheet -> renders/stills/
  studio/tools/render.py episodes/001-tap-to-pay --no-vo -o renders/sfx_only.mp4
An episode is a folder with episode.js (+ assets/ for images, vo/ with seg01..segNN clips, one per talk line:
each clip is placed on its shot and each shot is stretched/squeezed to the clip's real length),
or vo/full.mp3 = one take (ElevenLabs route; time it first with align.py --write). --workers 4 renders faster.
Landscape: an episode with EPISODE.stage = {w: 1920, h: 1080} renders at that size (contact thumbs 480x270).
Stills: "--stills 12.5,30" or with labels "--stills 12.5:r14,30:r27" (time + label printed under each thumb; also writes contact.jpg).
3D motion blur (world3d W3.whips / W3.blur): rendered in the page as averaged sub-frames; "--blur 0" turns it off (fast previews), "--blur 8" overrides the sub-frame count.
QA a finished render: studio/tools/short_qa.py episodes/<ep>/renders/final.mp4 (black/frozen frames, pops, silences, loudness, length).
"""
import argparse, json, os, pathlib, shutil, subprocess, sys, tempfile
import numpy as np
from playwright.sync_api import sync_playwright
KIT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(KIT/'tools')); from sfx import synth
FPS = 30
GL_ARGS = ['--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']   # WebGL for the 3D layer (world3d.js)

def render_chunk(job_path):
    """worker process for --workers: renders frames [f0, f1) of a prepared build to one MP4 chunk"""
    J = json.loads(pathlib.Path(job_path).read_text())
    with sync_playwright() as p:
        b = p.chromium.launch(args=GL_ARGS); pg = b.new_page(viewport={'width': J['w'], 'height': J['h']}, device_scale_factor=1); pg.set_default_timeout(300000)   # a loaded machine can stall one frame past Playwright's 30 s default
        if J['env']: pg.add_init_script(f"window.VO_ENV={json.dumps(J['env'])};")
        if J.get('blur') is not None: pg.add_init_script(f"window.W3_BLUR={int(J['blur'])};")
        pg.goto(J['url']); pg.evaluate("window.ready")
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-',
                               '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', str(FPS), J['out']], stdin=subprocess.PIPE)
        for k, te in enumerate(J['times']):
            pg.evaluate(f"render({te})"); ff.stdin.write(pg.screenshot(type='jpeg', quality=93))
            if k % 900 == 0: print(f"  chunk {J['f0']}: {k}/{len(J['times'])}", flush=True)
        ff.stdin.close(); ff.wait(); b.close()
if len(sys.argv) == 3 and sys.argv[1] == '--chunk': render_chunk(sys.argv[2]); sys.exit()
ap = argparse.ArgumentParser(); ap.add_argument('episode'); ap.add_argument('-o', '--out')
ap.add_argument('--vo'); ap.add_argument('--vo-dir'); ap.add_argument('--no-vo', action='store_true'); ap.add_argument('--stills'); ap.add_argument('--sfx-gain', type=float, default=.35); ap.add_argument('--lufs', type=float, default=-14.0)
ap.add_argument('--gap', type=float, help='minimum pause between talk lines in seconds (default: EPISODE.gap or .4)')
ap.add_argument('--workers', type=int, default=1, help='parallel browser processes for the final render (chunks are concatenated)')
ap.add_argument('--blur', type=int, help='3D sub-frame motion blur samples on whip/blur spans (0 = off for quick previews; default: as the episode sets)')
a = ap.parse_args()

ep = pathlib.Path(a.episode).resolve(); EP_DIR = ep if ep.is_dir() else ep.parent; EP_JS = ep/'episode.js' if ep.is_dir() else ep
if not a.out: a.out = str(EP_DIR/'renders'/('stills' if a.stills else 'final.mp4'))
elif not pathlib.Path(a.out).is_absolute(): a.out = str(EP_DIR/a.out)
if not a.vo and not a.vo_dir and not a.no_vo and (EP_DIR/'vo').is_dir() and any((EP_DIR/'vo').glob('seg*.*')): a.vo_dir = str(EP_DIR/'vo')
if not a.vo and not a.vo_dir and not a.no_vo:   # one-take voiceover (ElevenLabs route): vo/full.mp3, timed with align.py
    a.vo = next((str(EP_DIR/'vo'/f) for f in ('full.mp3', 'full.wav') if (EP_DIR/'vo'/f).exists()), None)
if a.no_vo: a.vo = a.vo_dir = None
build = pathlib.Path(tempfile.mkdtemp(prefix='build_'))
for f in ('engine.html', 'engine.js', 'world3d.js'):
    if (KIT/'engine'/f).exists(): shutil.copy(KIT/'engine'/f, build/f)
shutil.copytree(KIT/'engine'/'three', build/'three')
shutil.copytree(KIT/'fonts', build/'fonts')
for f in (KIT/'host').iterdir(): shutil.copy(f, build/f.name)
shutil.copy(EP_JS, build/'episode.js')
if (EP_DIR/'assets').is_dir(): shutil.copytree(EP_DIR/'assets', build/'assets')

def vo_envelope(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32); hop = 16000 // FPS
    rms = np.array([np.sqrt(np.mean(x[i:i+hop]**2)) for i in range(0, len(x), hop)])
    rms = np.convolve(rms, np.ones(3)/3, 'same'); ref = np.percentile(rms[rms > 1e-4], 95) if (rms > 1e-4).any() else 1
    return np.clip(rms/ref, 0, 1).round(3).tolist(), len(x)/16000

def decode(path, sr=48000):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)
def speech_bounds(x, sr=48000, thr=.02):
    hop = sr//100; e = np.array([np.abs(x[i:i+hop]).max() if len(x[i:i+hop]) else 0 for i in range(0, len(x), hop)])
    idx = np.nonzero(e > thr*max(e.max(), 1e-6))[0]
    return (idx[0]/100, (idx[-1]+1)/100) if len(idx) else (0, len(x)/sr)

warp = None   # (episode knots, real knots)
env, vo_dur = (vo_envelope(a.vo) if a.vo else (None, 0))
with sync_playwright() as p0:
    b0 = p0.chromium.launch(args=GL_ARGS); pg0 = b0.new_page(); pg0.goto((build/'engine.html').as_uri())
    meta = pg0.evaluate("window.ready.then(()=>({talk:EPISODE.talk||[],duration:EPISODE.duration,gap:EPISODE.gap,stage:EPISODE.stage||null}))"); b0.close()
VW, VH = ((meta['stage'] or {}).get('w') or 1080), ((meta['stage'] or {}).get('h') or 1920); LAND = VW > VH
if a.vo_dir:
    clips = sorted(pathlib.Path(a.vo_dir).glob('seg*.*'))
    talk = meta['talk']
    if len(clips) != len(talk): sys.exit(f"found {len(clips)} clips, episode has {len(talk)} talk lines")
    SR = 48000; ek, rk = [0.0], [0.0]; placed = []; t_real = talk[0][0]
    min_gap = a.gap if a.gap is not None else (meta.get('gap') or .4)
    ek.append(talk[0][0]); rk.append(talk[0][0])
    for i, (c, (s0, e0, *_)) in enumerate(zip(clips, talk)):
        x = decode(c); lead, end = speech_bounds(x); speech = end-lead
        nxt = talk[i+1][0] if i+1 < len(talk) else meta['duration']
        if e0 < nxt: ek.append(e0); rk.append(t_real+speech)   # speech end is its own knot: longer pauses never drift the words
        gap = max(nxt-e0, min_gap)
        placed.append((t_real-lead, x)); print(f"{c.name}: speech {speech:.2f}s (slot {e0-s0:.2f}s)")
        t_real += speech+gap; ek.append(nxt); rk.append(t_real)
    total = rk[-1]; buf = np.zeros(int(total*SR)+SR)
    for st, x in placed:
        i0 = int(max(st, 0)*SR); x = x[int(max(-st, 0)*SR):]; buf[i0:i0+len(x)] += x[:len(buf)-i0]
    buf = buf[:int(total*SR)]; buf *= .95/max(np.abs(buf).max(), 1e-6)
    import wave
    with wave.open(str(build/'vo.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((buf*32767).astype(np.int16).tobytes())
    a.vo = str(build/'vo.wav'); warp = (ek, rk)
    env_r, vo_dur = vo_envelope(a.vo)
    e2r = lambda te: float(np.interp(te, ek, rk))
    env = [env_r[min(len(env_r)-1, round(e2r(k/FPS)*FPS))] for k in range(int(meta['duration']*FPS)+1)]
with sync_playwright() as p:
    b = p.chromium.launch(args=GL_ARGS); pg = b.new_page(viewport={'width': VW, 'height': VH}, device_scale_factor=1); pg.set_default_timeout(300000)
    if env: pg.add_init_script(f"window.VO_ENV={json.dumps(env)};")
    if a.blur is not None: pg.add_init_script(f"window.W3_BLUR={a.blur};")
    pg.goto((build/'engine.html').as_uri()); info = pg.evaluate("window.ready")
    dur = warp[1][-1] if warp else max(info['duration'], vo_dur)
    r2e = (lambda tr: float(np.interp(tr, warp[1], warp[0]))) if warp else (lambda tr: tr)
    if a.stills:
        out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True); shots = []
        req = [(float(s.split(':', 1)[0]), s.split(':', 1)[1] if ':' in s else '') for s in a.stills.split(',') if s.strip()]
        for t, _ in req:
            pg.evaluate(f"render({t})"); f = out/f"still_{t:05.1f}.png"; pg.screenshot(path=str(f)); shots.append(f)
        from PIL import Image, ImageDraw, ImageFont
        tw, th = (480, 270) if LAND else (270, 480); labelled = LAND or any(l for _, l in req); band = 34 if labelled else 0
        ims = [Image.open(f).convert('RGB').resize((tw, th), Image.LANCZOS) if LAND else Image.open(f).resize((tw, th)) for f in shots]; cols = min(4 if LAND else 6, len(ims)); rows = -(-len(ims)//cols)
        sheet = Image.new('RGB', (tw*cols, (th+band)*rows), 'white'); dr = ImageDraw.Draw(sheet)
        try: font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 20)
        except Exception: font = ImageFont.load_default()
        for i, im in enumerate(ims):
            x, y = (i % cols)*tw, (i//cols)*(th+band); sheet.paste(im, (x, y))
            if band:
                t, l = req[i]; dr.text((x+10, y+th+6), f"{int(t//60)}:{t % 60:04.1f}  ({t:.1f} s)" + (f"   {l}" if l else ''), fill=(20, 20, 30), font=font)
                dr.rectangle([x, y, x+tw-1, y+th-1], outline=(200, 200, 205))
        sheet.save(out/'contact_sheet.png')
        if labelled: sheet.save(out/'contact.jpg', quality=88)
        print('stills ->', out); b.close(); sys.exit()
    silent = build/'silent.mp4'
    if a.workers > 1:   # parallel: N browser processes render consecutive chunks, then a lossless concat
        b.close(); NF = int(dur*FPS); cuts = [NF*k//a.workers for k in range(a.workers+1)]; procs, parts = [], []
        for k in range(a.workers):
            part = build/f'chunk{k:02d}.mp4'; job = build/f'job{k:02d}.json'; parts.append(part)
            job.write_text(json.dumps({'w': VW, 'h': VH, 'env': env, 'url': (build/'engine.html').as_uri(), 'out': str(part), 'f0': cuts[k], 'blur': a.blur,
                                       'times': [r2e(f/FPS) for f in range(cuts[k], cuts[k+1])]}))
            procs.append(subprocess.Popen([sys.executable, __file__, '--chunk', str(job)]))
        print(f'rendering {NF} frames on {a.workers} workers', flush=True)
        if any(pr.wait() for pr in procs): sys.exit('a render worker failed')
        (build/'list.txt').write_text(''.join(f"file '{x}'\n" for x in parts))
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(build/'list.txt'), '-c', 'copy', str(silent)], check=True)
    else:
      ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-',
                             '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', str(silent)], stdin=subprocess.PIPE)
      for f in range(int(dur*FPS)):
          pg.evaluate(f"render({r2e(f/FPS)})"); ff.stdin.write(pg.screenshot(type='jpeg', quality=93))
      ff.stdin.close(); ff.wait(); b.close()
cues = [[c[0], float(np.interp(c[1], warp[0], warp[1])) if warp else c[1], *c[2:]] for c in info['sfx']]
import sfx as _sfx; _sfx.SOUND_DIRS[:] = [EP_DIR/'sounds']   # episode sounds (openverse_sfx.py) beat the kit
synth(cues, dur, str(build/'sfx.wav'))
pathlib.Path(a.out).parent.mkdir(parents=True, exist_ok=True)
if a.vo:
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', a.vo, '-i', str(build/'sfx.wav'), '-filter_complex',
                    # SFX duck under the voice (sidechain), so a sound effect never covers a word
                    f'[1:a]aformat=channel_layouts=stereo,volume=1.0,asplit=2[v][vk];[2:a]volume={a.sfx_gain}[s0];'
                    f'[s0][vk]sidechaincompress=threshold=0.02:ratio=6:attack=8:release=220[s];[v][s]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.95[m]',
                    '-map', '0:v', '-map', '[m]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', a.out], check=True)
else:
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(build/'sfx.wav'), '-c:v', 'copy', '-c:a', 'aac',
                    '-b:a', '192k', '-shortest', a.out], check=True)
# final loudness pass (two-pass loudnorm to the social-media standard)
raw = build/'mixed.mp4'; shutil.move(a.out, raw)
meas = subprocess.run(['ffmpeg', '-i', str(raw), '-af', f'loudnorm=I={a.lufs}:TP=-1.5:LRA=9:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
m = json.loads(meas[meas.rindex('{'):meas.rindex('}')+1])
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-c:v', 'copy', '-af',
                f"loudnorm=I={a.lufs}:TP=-1.5:LRA=9:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,"
                "aresample=48000,alimiter=limit=0.8:attack=1:release=60:level=0",   # linear loudnorm can overshoot TP; cap peaks ~-2 dBFS so AAC doesn't clip
                '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', a.out], check=True)
print('video ->', a.out, f'({dur:.1f}s, {a.lufs} LUFS)')

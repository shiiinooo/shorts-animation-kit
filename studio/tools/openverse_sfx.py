"""Fetch real CC0 sound effects from Openverse for every sound an episode uses -> episodes/<ep>/sounds/<type>.wav.
render.py plays these instead of the kit, placed so each sample's loudest moment lands on its cue frame (sfx.SOUND_DIRS).

  .venv/bin/python studio/tools/openverse_sfx.py episodes/018-slug              # every sfx type found in episode.js
  .venv/bin/python studio/tools/openverse_sfx.py episodes/018-slug --only thud  # refetch one type (next candidate)

Searches https://api.openverse.org/v1/audio/?q=...&license=cc0 (no key needed). episodes/<ep>/sounds/queries.json
({"thud": "door slam heavy"}) overrides the default search per type. Each pick is trimmed, loudness-matched to the
kit's version of that type, and logged in sounds/CREDITS.md (CC0 needs no credit; we log the source anyway).
Writes sounds/preview.mp3: every pick in order, to listen before rendering.
"""
import argparse, io, json, pathlib, re, subprocess, sys, urllib.parse, urllib.request, wave
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]; KIT = ROOT/'studio'/'sfx_kit'; SR = 48000
API = 'https://api.openverse.org/v1/audio/'
# default search + (min, max) source length in seconds + max kept length
TYPES = {
    'tick': ('tick click short', .02, .6, .07), 'click': ('button click', .02, .6, .1), 'pop': ('pop bubble', .03, .8, .2),
    'blip': ('blip beep game', .03, .8, .25), 'bloop': ('bloop cartoon', .05, 1.2, .35), 'swoosh': ('swoosh', .1, 1.2, .5),
    'whoosh': ('whoosh', .15, 2., .9), 'whip': ('whip swish fast', .08, 1., .4), 'thud': ('thud impact', .08, 1.5, .5),
    'stamp': ('stamp paper', .05, 1.2, .35), 'ding': ('ding bell', .15, 3., 1.), 'boing': ('boing cartoon', .15, 1.8, .6),
    'scratch': ('record scratch', .15, 2., .6), 'zap': ('electric zap', .08, 2., .6), 'riser': ('riser whoosh build', .4, 4., 1.2),
    'shrink': ('cartoon shrink', .2, 2.5, .8), 'mystery': ('suspense sting', .4, 4., 1.5), 'fail': ('fail trombone', .4, 4., 1.6),
    'cash': ('cash register', .2, 3., 1.),
}

def get(url, binary=False):
    req = urllib.request.Request(url, headers={'User-Agent': 'shorts-kit-sfx/1.0 (local video tool)'})
    with urllib.request.urlopen(req, timeout=30) as r: return r.read() if binary else json.load(r)

def decode(data):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], input=data, capture_output=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32)/32768

def load_wav(f):
    w = wave.open(str(f)); return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32)/32768

def save_wav(f, a):
    w = wave.open(str(f), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(a, -1, 1)*32767).astype(np.int16).tobytes())

def shape(a, keep, ref):
    pk = np.abs(a).max()
    idx = np.where(np.abs(a) > pk*10**(-40/20))[0]; a = a[max(0, idx[0]-int(.005*SR)):idx[-1]+int(.05*SR)]   # cut silence
    n = min(len(a), int(keep*SR)); a = a[:n].copy()
    f = max(int(n*.3), int(.01*SR)); a[-f:] *= np.linspace(1, 0, f)**1.5                                      # no ringing tails
    target = np.sum(ref**2) if ref is not None else (.16*10**(-3/20))**2*len(a)                               # same energy as the kit sound
    a *= np.sqrt(target/max(np.sum(a**2), 1e-9)); m = np.abs(a).max()
    return a*(.95/m) if m > .95 else a

def types_in(ep_js):
    js = ep_js.read_text()   # sound-map rows ['type', time-expression, gain] and sfx('type', ...) calls
    found = set(re.findall(r"""\[\s*['"]([a-z]+)['"]\s*,""", js)) | set(re.findall(r"""sfx\(\s*['"]([a-z]+)['"]""", js))
    return sorted(t for t in found if t in TYPES)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('episode'); ap.add_argument('--only'); ap.add_argument('--candidates', type=int, default=20)
    a = ap.parse_args(); ep = pathlib.Path(a.episode).resolve(); out = ep/'sounds'; out.mkdir(exist_ok=True)
    qf = out/'queries.json'; queries = json.loads(qf.read_text()) if qf.exists() else {}
    used_f = out/'used.json'; used = json.loads(used_f.read_text()) if used_f.exists() else {}   # ids already tried per type (refetch = next one)
    kinds = [a.only] if a.only else sorted(set(types_in(ep/'episode.js')) | set(queries))
    credits = {}
    cf = out/'credits.json'
    if cf.exists(): credits = json.loads(cf.read_text())
    for k in kinds:
        if not a.only and (out/f'{k}.wav').exists(): continue   # already fetched: --only <type> picks the next candidate
        q, lo, hi, keep = TYPES.get(k, (k, .05, 3., 1.2)); q = queries.get(k, q)
        res = None
        for _ in range(3):   # Openverse is sometimes slow: retry the search before giving up on this type
            try: res = get(API + '?' + urllib.parse.urlencode({'q': q, 'license': 'cc0', 'page_size': a.candidates}))['results']; break
            except Exception as e: err = e
        if res is None: print(f'{k:8s} search failed ({err}); kit sound stays'); continue
        pick = None
        for r in res:
            d = (r.get('duration') or 0)/1000
            if r['id'] in used.get(k, []) or not (lo <= d <= hi): continue
            try: sig = decode(get(r['url'], binary=True))
            except Exception: continue
            if len(sig) < int(.02*SR) or np.abs(sig).max() < 10**(-40/20): continue   # broken or silent
            pick = (r, sig); break
        if not pick: print(f'{k:8s} no CC0 match for "{q}" ({lo}-{hi} s); kit sound stays'); continue
        r, sig = pick; used.setdefault(k, []).append(r['id'])
        ref = load_wav(KIT/f'{k}.wav') if (KIT/f'{k}.wav').exists() else None
        save_wav(out/f'{k}.wav', shape(sig, keep, ref))
        credits[k] = {'query': q, 'title': r['title'], 'creator': r.get('creator'), 'source': r.get('source'),
                      'page': r.get('foreign_landing_url'), 'license': r.get('license'), 'license_url': r.get('license_url'), 'openverse_id': r['id']}
        print(f"{k:8s} {r['title'][:50]!r} by {r.get('creator')} ({r.get('source')}, {r.get('license')})")
    used_f.write_text(json.dumps(used, indent=1)); cf.write_text(json.dumps(credits, indent=1))
    rows = ''.join(f"| `{k}.wav` | {c['title']} | {c['creator']} | {c['page']} | {c['license'].upper()} | search: \"{c['query']}\" |\n" for k, c in sorted(credits.items()))
    (out/'CREDITS.md').write_text('# Sound credits (Openverse, CC0: no attribution required; logged anyway)\n\n| File | Title | Creator | Source page | Licence | Note |\n| --- | --- | --- | --- | --- | --- |\n' + rows)
    gap = np.zeros(int(.6*SR), np.float32); parts = []
    for k in sorted(credits):
        if (out/f'{k}.wav').exists(): parts += [load_wav(out/f'{k}.wav'), gap]
    if parts:
        save_wav(out/'_preview.wav', np.concatenate(parts))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(out/'_preview.wav'), '-b:a', '192k', str(out/'preview.mp3')]); (out/'_preview.wav').unlink()
        print('preview ->', out/'preview.mp3', '(' + ', '.join(sorted(credits)) + ')')

if __name__ == '__main__':
    main()

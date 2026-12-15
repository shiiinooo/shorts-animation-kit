"""Synthesize the episode's sound-effect cues (no music). synth(cues, duration, path).
Recorded kit: a type with studio/sfx_kit/<type>.wav plays that sample (pitch params like pop(freq) shift it relative to the
synth default); types without a kit file fall back to the synth below. SFX_MODE=synth forces the old synth sounds (A/B)."""
import numpy as np, wave, os, pathlib
KIT = pathlib.Path(__file__).resolve().parents[1]/'sfx_kit'
KIT_DEFAULT_F = {'pop': 880, 'tick': 2200, 'ding': 1318.5, 'blip': 1250}   # synth default freqs: a param shifts the sample by p/default
_kit_cache = {}
SOUND_DIRS = []   # per-episode folders checked before the kit (render.py adds episodes/<ep>/sounds); their samples are peak-aligned
def _peak(a):     # offset (s) of the loudest moment: argmax of a 10 ms smoothed envelope
    n = max(1, int(.01*SR)); env = np.convolve(np.abs(a), np.ones(n)/n, 'same'); return int(np.argmax(env))/SR
def kit(kind, p=None, with_peak=False):
    if os.environ.get('SFX_MODE') == 'synth': return (None, 0.) if with_peak else None
    ep_f = next((d/f'{kind}.wav' for d in SOUND_DIRS if (d/f'{kind}.wav').exists()), None)
    f = ep_f or KIT/f'{kind}.wav'
    if not f.exists(): return (None, 0.) if with_peak else None
    kind = str(f)   # cache key: the actual file
    if kind not in _kit_cache:
        w = wave.open(str(f)); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float)/32768
        if w.getnchannels() == 2: a = a.reshape(-1, 2).mean(1)
        if w.getframerate() != SR: a = np.interp(np.arange(0, len(a), w.getframerate()/SR), np.arange(len(a)), a)
        _kit_cache[kind] = a
    a = _kit_cache[kind]
    base = pathlib.Path(kind).stem
    if p and base in KIT_DEFAULT_F:
        r = float(np.clip(p/KIT_DEFAULT_F[base], .5, 2.)); a = np.interp(np.arange(0, len(a)-1, r), np.arange(len(a)), a)
    if not with_peak: return a
    return a, (_peak(a) if ep_f else 0.)   # episode sounds land their loudest moment on the cue; kit sounds start on the cue
SR = 48000
_rng = np.random.default_rng(3)
def pop(f=880, d=.09):
    tt = np.arange(int(d*SR))/SR; return np.sin(2*np.pi*f*tt*(1+2*np.exp(-tt*60)))*np.exp(-tt*45)
def _whoosh(d, lo, hi):
    n = int(d*SR); x = _rng.standard_normal(n); y = 0.; out = np.zeros(n)
    for i in range(n):
        a = lo+(hi-lo)*np.sin(np.pi*i/n); y += a*(x[i]-y); out[i] = y
    return out*np.sin(np.pi*np.arange(n)/n)**2
def ding(f=1318.5):
    tt = np.arange(int(1.1*SR))/SR
    return (np.sin(2*np.pi*f*tt)+.5*np.sin(2*np.pi*f*1.5*tt)+.25*np.sin(2*np.pi*f*2.01*tt))*np.exp(-tt*4.5)
def click(): n = int(.012*SR); return _rng.standard_normal(n)*np.exp(-np.arange(n)/SR*500)
def thud():
    tt = np.arange(int(.3*SR))/SR; return np.sin(2*np.pi*(80+140*np.exp(-tt*28))*tt)*np.exp(-tt*12)
def bloop():
    tt = np.arange(int(.2*SR))/SR; return np.sin(2*np.pi*(260+500*tt)*tt)*np.exp(-tt*18)
def tick(f=2200): tt = np.arange(int(.03*SR))/SR; return np.sin(2*np.pi*f*tt)*np.exp(-tt*160)
def _fm(f0, f1, d, decay):   # sine with an exponential pitch glide f0 -> f1
    tt = np.arange(int(d*SR))/SR; f = f1+(f0-f1)*np.exp(-tt*8/d)
    return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*decay)
def boing():
    tt = np.arange(int(.45*SR))/SR; f = 180+260*tt/.45+40*np.sin(2*np.pi*18*tt)*np.exp(-tt*6)
    return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*7)
def zap():
    tt = np.arange(int(.5*SR))/SR; f = 300+2600*tt/.5
    return (np.sign(np.sin(2*np.pi*np.cumsum(f)/SR))*.25+_rng.standard_normal(len(tt))*.08)*np.sin(np.pi*tt/.5)**.6*.8
def stamp():
    t2 = thud(); c = np.zeros_like(t2); k = click(); c[:len(k)] = k*1.5
    n = int(.12*SR); c[:n] += _rng.standard_normal(n)*np.exp(-np.arange(n)/SR*40)*.5
    return t2*1.3+c
def shrink():
    tt = np.arange(int(.55*SR))/SR; f = 1400*np.exp(-tt*5)+120
    return np.sin(2*np.pi*np.cumsum(f)/SR)*np.sin(np.pi*tt/.55)*.7+_whoosh(.55, .02, .25)*.6
def riser():
    n = int(1.2*SR); return _whoosh(1.2, .01, .5)*np.linspace(0, 1, n)**2*1.4
def blip(f=1250): return _fm(f*1.6, f, .14, 30)*.8
def whip(): return _whoosh(.22, .08, .6)*1.3
def scratch():   # record scratch: noisy saw with a fast down-up pitch wobble (.38 s)
    d = .38; tt = np.arange(int(d*SR))/SR; f = 260+900*np.abs(np.cos(np.pi*tt/d*1.6))
    saw = 2*((np.cumsum(f)/SR) % 1)-1
    return (saw*.45+_whoosh(d, .06, .55)*.9)*np.sin(np.pi*tt/d)**.4
def heart():     # lub-dub heartbeat (low thump, a softer one .17 s later)
    def th(f0, d, k): tt = np.arange(int(d*SR))/SR; return np.sin(2*np.pi*np.cumsum(f0+90*np.exp(-tt*30))/SR)*np.exp(-tt*k)
    a, b = th(55, .28, 14), th(70, .24, 16)*.6; n = int(.17*SR); out = np.zeros(n+len(b)); out[:len(a)] += a; out[n:] += b
    return out
def snip():      # scissors snip: two short bright clicks 40 ms apart + a tiny swoosh (.2 s)
    n = int(.2*SR); out = np.zeros(n); tt = np.arange(int(.018*SR))/SR
    c = (np.sin(2*np.pi*5200*tt)*.6+_rng.standard_normal(len(tt))*.5)*np.exp(-tt*380)
    for k, g in ((0, 1.0), (int(.04*SR), .8)): out[k:k+len(c)] += c*g
    w = _whoosh(.12, .05, .5)*.35; out[int(.05*SR):int(.05*SR)+len(w)] += w
    return out
def pad(f=220.0, d=2.6):   # soft music-bed chord (root, fifth, major tenth), slow swell in and out: end screens, silent title cards
    tt = np.arange(int(d*SR))/SR; env = np.minimum(1, tt/.7)*np.minimum(1, (d-tt)/1.1)**1.5
    x = sum(g*np.sin(2*np.pi*f*k*tt+ph) for k, g, ph in ((1, 1, 0), (1.5, .55, 1.1), (2.52, .35, 2.3), (.5, .4, .7)))
    return x*(1+.15*np.sin(2*np.pi*3.1*tt))*env*.35
def ring(d=.45):  # 008: soft two-tone digital phone trill (1320/1660 Hz alternating at 18 Hz), gentle attack and release
    tt = np.arange(int(d*SR))/SR; f = np.where(np.floor(tt*36) % 2 == 0, 1320.0, 1660.0)
    env = np.minimum(1, tt/.02)*np.minimum(1, (d-tt)/.08)
    return (np.sin(2*np.pi*np.cumsum(f)/SR)+.25*np.sin(4*np.pi*np.cumsum(f)/SR))*env*.7
def buzz(d=.45):  # 008: phone vibration hum (150 Hz, rough, slightly pulsing)
    tt = np.arange(int(d*SR))/SR; ph = 2*np.pi*np.cumsum(150+6*np.sin(2*np.pi*9*tt))/SR
    x = np.sign(np.sin(ph))*.35+np.sin(ph)*.65+_rng.standard_normal(len(tt))*.05
    return x*np.minimum(1, tt/.03)*np.minimum(1, (d-tt)/.06)*(.8+.2*np.sin(2*np.pi*24*tt))
def slurp(d=.55):  # 014: wet reverse suck (rising band-passed noise + a low gulp at the end)
    tt = np.arange(int(d*SR))/SR; n = _rng.standard_normal(len(tt)); f = 300+1400*(tt/d)**1.6
    x = np.sin(2*np.pi*np.cumsum(f)/SR)*n*.6 + np.sin(2*np.pi*np.cumsum(120+200*(tt/d))/SR)*.5
    return x*np.minimum(1, tt/.35)**2*np.minimum(1, (d-tt)/.04)
def pour(d=1.6):  # 014: soft fuel-pour hiss (low-passed noise with a slow wobble); chain several for a bed
    n = _rng.standard_normal(int(d*SR)); y = np.convolve(n, np.ones(9)/9, 'same'); tt = np.arange(len(y))/SR
    return y*.9*(.75+.25*np.sin(2*np.pi*3.1*tt))*np.minimum(1, tt/.12)*np.minimum(1, (d-tt)/.25)
def glug():  # 014: two low bubbles (glug-glug)
    a = _fm(180, 420, .13, 18); b = _fm(150, 360, .15, 16); out = np.zeros(int(.34*SR)); out[:len(a)] += a; i = int(.17*SR); out[i:i+len(b)] += b[:len(out)-i]; return out
def synth(cues, duration, path):
    N = int(SR*duration); mix = np.zeros(N)
    W, Ws = _whoosh(.75, .015, .32), _whoosh(.3, .03, .45)
    make = {'whoosh': lambda p: W, 'swoosh': lambda p: Ws, 'pop': lambda p: pop(p or 880), 'tick': lambda p: tick(p or 2200),
            'bloop': lambda p: bloop(), 'thud': lambda p: thud(), 'ding': lambda p: ding(p or 1318.5), 'click': lambda p: click(),
            'boing': lambda p: boing(), 'zap': lambda p: zap(), 'stamp': lambda p: stamp(), 'shrink': lambda p: shrink(),
            'riser': lambda p: riser(), 'blip': lambda p: blip(p or 1250), 'whip': lambda p: whip(),
            'scratch': lambda p: scratch(), 'heart': lambda p: heart(), 'snip': lambda p: snip(), 'pad': lambda p: pad(p or 220.0),
            'ring': lambda p: ring(), 'buzz': lambda p: buzz(p or .45),
            'slurp': lambda p: slurp(), 'pour': lambda p: pour(p or 1.6), 'glug': lambda p: glug()}
    KIT_ONLY = {'mystery': 'riser', 'fail': 'boing', 'cash': 'ding'}   # kit-only types; synth fallback if the kit file is missing
    for c in cues:
        kind, t, g = c[0], float(c[1]), float(c[2]) if len(c) > 2 else .3
        prm = c[3] if len(c) > 3 else None
        sig, pk = kit(kind, prm, with_peak=True)
        if sig is None: sig, pk = make[KIT_ONLY.get(kind, kind)](prm), 0.
        if pk and t - pk < 0: sig = sig[int((pk-t)*SR):]; t = 0.   # peak-aligned sample that would start before 0: cut its head
        else: t -= pk
        i = int(max(t, 0)*SR)
        if i >= N: continue
        j = min(N, i+len(sig)); mix[i:j] += sig[:j-i]*g
    if np.max(np.abs(mix)) > 0: mix /= np.max(np.abs(mix))/.89
    st = (np.stack([mix, mix], 1)*32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())

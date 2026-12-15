"""The host's voiceover (free, local option), generated locally with Kokoro (model in voice/models/kokoro, no internet needed).
Run from the project root:
  .venv/bin/python studio/tools/tts.py episodes/001-tap-to-pay            # all lines -> episodes/001-tap-to-pay/vo/seg01.wav ...
  .venv/bin/python studio/tools/tts.py episodes/001-tap-to-pay --only 3,7 # regenerate just lines 3 and 7 (1-based)
  .venv/bin/python studio/tools/tts.py episodes/001-tap-to-pay --speed 1.12   # one-off speed override
  .venv/bin/python studio/tools/tts.py --say "Any test line" -o /tmp/test.wav # quick audition of the locked voice

Voice settings: voice/VOICE.json. Spoken-only spellings: voice/pronunciations.json (captions keep the original text).
Every clip is trimmed, high-passed, gently compressed and level-matched. See voice/VOICE_GUIDE.md.
"""
import os; os.environ.setdefault('HF_HUB_OFFLINE', '1')
import argparse, glob, json, pathlib, re, shutil, subprocess, tempfile, warnings
warnings.filterwarnings('ignore')
import numpy as np, soundfile as sf, torch
from kokoro import KModel, KPipeline

ROOT = pathlib.Path(__file__).resolve().parents[2]
VOICE, MODEL = ROOT/'voice', ROOT/'voice'/'models'/'kokoro'
SR = 24000

def load_cfg():
    return json.loads((VOICE/'VOICE.json').read_text())
def lexicon():
    p = VOICE/'pronunciations.json'; return json.loads(p.read_text()) if p.exists() else {}
def spoken(text, lex):
    for k, v in lex.items():
        text = re.sub(r'(?<![\w-])' + re.escape(k) + r'(?![\w-])', v, text)
    return text
def voice_pack(spec):
    """'am_puck' or a blend 'am_puck,am_michael' (equal mix) or 'am_puck:0.6,am_michael:0.4' (weighted)."""
    packs, ws = [], []
    for part in spec.split(','):
        name, _, w = part.strip().partition(':')
        packs.append(torch.load(MODEL/'voices'/f'{name}.pt', weights_only=True)); ws.append(float(w or 1))
    ws = torch.tensor(ws)/sum(ws)
    return sum(p*w for p, w in zip(packs, ws))
_pipes = {}
def pipeline(lang):
    if lang not in _pipes:
        model = KModel(repo_id='hexgrad/Kokoro-82M', config=str(MODEL/'config.json'), model=str(MODEL/'kokoro-v1_0.pth')).eval()
        _pipes[lang] = KPipeline(lang_code=lang, repo_id='hexgrad/Kokoro-82M', model=model)
    return _pipes[lang]
def synth(text, voice, lang, speed):
    return np.concatenate([np.asarray(x) for _, _, x in pipeline(lang)(text, voice=voice_pack(voice), speed=speed)])

def clean(raw, dst, lufs):
    """trim edges, 80 Hz high-pass, gentle compression, level-match"""
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-af',
        'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03,areverse,'
        'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.06,areverse,'
        f'highpass=f=80,acompressor=threshold=-20dB:ratio=2.5:attack=5:release=80,loudnorm=I={lufs}:TP=-2:LRA=7,apad=pad_dur=0.04',
        '-ar', '48000', '-ac', '1', str(dst)], check=True)
def duration(p):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(p)],
                                capture_output=True, text=True).stdout)

def talk_lines(js):
    """Evaluate the episode with Node so computed talk arrays work; fall back to literal [start, end, "line"] entries."""
    n = shutil.which('node') or next(iter(sorted(glob.glob(os.path.expanduser('~/.nvm/versions/node/*/bin/node')), reverse=True)), None)
    if n:
        code = f"""global.window={{}};eval(require('fs').readFileSync({json.dumps(str(js))},'utf8').replace(/^const (EPISODE)\\b/gm,'global.$1'));
console.log(JSON.stringify(EPISODE.talk.map(l=>l[2])))"""
        r = subprocess.run([n, '-e', code], capture_output=True, text=True)
        if r.returncode == 0: return json.loads(r.stdout)
    return [m[1] for m in re.findall(r'\[\s*[-\d.]+\s*,\s*[-\d.]+\s*,\s*(["\'])(.*?)\1\s*\]', pathlib.Path(js).read_text())]

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('episode', nargs='?'); ap.add_argument('-o', '--out')
    ap.add_argument('--only', default=''); ap.add_argument('--speed', type=float); ap.add_argument('--say')
    ap.add_argument('--voice', help='override VOICE.json voice for an audition')
    a = ap.parse_args()
    cfg = load_cfg(); lex = lexicon(); speed = a.speed or cfg['speed']; voice = a.voice or cfg['voice']
    tmp = pathlib.Path(tempfile.mkdtemp())
    if a.say:
        out = pathlib.Path(a.out or 'say.wav'); sf.write(tmp/'raw.wav', synth(spoken(a.say, lex), voice, cfg['lang'], speed), SR)
        clean(tmp/'raw.wav', out, cfg['clip_lufs']); print(f'{out}  {duration(out):.2f}s'); raise SystemExit
    ep = pathlib.Path(a.episode).resolve(); js = ep/'episode.js' if ep.is_dir() else ep
    out = pathlib.Path(a.out) if a.out else js.parent/'vo'; out.mkdir(parents=True, exist_ok=True)
    lines = talk_lines(js); only = {int(x) for x in a.only.split(',') if x.strip()}
    if not only:
        for old in out.glob('seg*.*'): old.unlink()   # a full run replaces every clip so the count always matches the script
    print(f"voice {voice}  lang {cfg['lang']}  speed {speed}  {len(lines)} lines -> {out}")
    total = 0
    for i, line in enumerate(lines, 1):
        if only and i not in only: continue
        say = spoken(line, lex); raw = tmp/f'raw{i:02d}.wav'
        sf.write(raw, synth(say, voice, cfg['lang'], speed), SR)
        dst = out/f'seg{i:02d}.wav'; clean(raw, dst, cfg['clip_lufs']); d = duration(dst); total += d
        print(f"seg{i:02d}  {d:4.2f}s  {line}" + (f"   (spoken: {say})" if say != line else ''))
    print(f'speech total {total:.1f}s')

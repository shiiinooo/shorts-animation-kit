"""Time every talk line (and every word) to a one-take voiceover with Whisper, so the animation lands on the words.
Run from the project root:
  .venv/bin/python studio/tools/align.py episodes/005-my-topic            # prints the timed talk lines (vo/full.mp3)
  .venv/bin/python studio/tools/align.py episodes/005-my-topic --write    # also writes them into episode.js
  .venv/bin/python studio/tools/align.py episodes/005-my-topic --audio vo/other_take.mp3 --write
Each talk entry becomes [start, end, "text", [start of every word]]. The episode's W(line, 'word') helper uses those
word times (see episodes/004-card-typo-check/episode.js). The Whisper model (small.en, ~250 MB) downloads on first use.
"""
import argparse, difflib, json, pathlib, re, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from episode_io import episode_js, talk_lines, write_talk


def norm(w):
    return re.sub(r"[^a-z0-9']", '', w.lower().replace('’', "'"))


ap = argparse.ArgumentParser(); ap.add_argument('episode'); ap.add_argument('--audio'); ap.add_argument('--write', action='store_true')
ap.add_argument('--model', default='small.en'); ap.add_argument('--tail', type=float, default=.7, help='seconds held after the last word')
a = ap.parse_args()
js = episode_js(a.episode); ep = js.parent
audio = pathlib.Path(a.audio) if a.audio else next((ep/'vo'/f for f in ('full.mp3', 'full.wav') if (ep/'vo'/f).exists()), None)
if audio and not audio.is_absolute() and not audio.exists(): audio = ep/audio
if not audio or not audio.exists(): raise SystemExit('no voiceover found: put it at vo/full.mp3 or pass --audio')
lines = talk_lines(js)

from faster_whisper import WhisperModel
model = WhisperModel(a.model, device='cpu', compute_type='int8')
import numpy as np   # decode with ffmpeg (16 kHz mono float), so no PyAV version issues
pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(audio), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'],
                                   capture_output=True, check=True).stdout, np.float32)
segs, _ = model.transcribe(pcm, word_timestamps=True, initial_prompt=' '.join(lines), vad_filter=False)
heard = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]
if not heard: raise SystemExit('Whisper heard no words')

# script words -> heard words: exact matches via difflib, gaps interpolated between their neighbours
script = [(li, w) for li, l in enumerate(lines) for w in l.split()]
sm = difflib.SequenceMatcher(None, [norm(w) for _, w in script], [norm(w) for w, _, _ in heard], autojunk=False)
st, en = [None]*len(script), [None]*len(script)
for blk in sm.get_matching_blocks():
    for k in range(blk.size):
        _, s, e = heard[blk.b + k]; st[blk.a + k], en[blk.a + k] = s, e
for i, (tag, i1, i2, j1, j2) in enumerate(sm.get_opcodes()):   # a replaced run (e.g. "1950s" vs "nineteen fifties") spans its heard words
    if tag == 'replace':
        s0, e0 = heard[j1][1], heard[j2-1][2]; n = i2 - i1
        for k in range(n):
            st[i1+k] = s0 + (e0-s0)*k/n; en[i1+k] = s0 + (e0-s0)*(k+1)/n
known = [i for i in range(len(script)) if st[i] is not None]
if not known: raise SystemExit('could not match the take to the script: is it the right audio?')
for i in range(len(script)):
    if st[i] is None:
        prv = max((k for k in known if k < i), default=None); nxt = min((k for k in known if k > i), default=None)
        a0 = en[prv] if prv is not None else 0.; b0 = st[nxt] if nxt is not None else en[known[-1]] + .3
        st[i], en[i] = a0, max(a0, b0)
matched = sum(b.size for b in sm.get_matching_blocks())
rows = []
for li, text in enumerate(lines):
    idx = [i for i, (l, _) in enumerate(script) if l == li]
    rows.append((st[idx[0]], en[idx[-1]], text, [st[i] for i in idx]))
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(audio)],
                           capture_output=True, text=True).stdout or 0)
total = max(rows[-1][1] + a.tail, dur + .3)
for i, (s, e, t, _) in enumerate(rows, 1):
    print(f'{i:2d}  {s:6.2f} - {e:6.2f}  {t}')
print(f'take {dur:.2f}s, {matched}/{len(script)} words matched exactly, duration {total:.2f}s')
if matched < .7*len(script): print('WARNING: under 70% matched: listen to the take; it may not follow the script')
out = {'duration': round(total, 2), 'talk': [[round(s, 2), round(e, 2)] for s, e, _, _ in rows]}
(ep/'vo'/'line_times.json').write_text(json.dumps(out, indent=1))
if a.write:
    write_talk(js, rows, total); print('updated', js)
else:
    print('dry run: add --write to put these times into episode.js')

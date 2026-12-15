"""Voice audition: the same test script read by every candidate -> voice/previews/<name>.wav. Run from the project root:
  .venv/bin/python studio/tools/voice_previews.py
Edit CANDIDATES to try other voices or blends ('am_puck,am_michael' = equal mix, 'am_puck:0.7,am_michael:0.3' = weighted).
"""
import pathlib, sys
import numpy as np, soundfile as sf
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from tts import ROOT, SR, synth

OUT = ROOT/'voice'/'previews'; OUT.mkdir(exist_ok=True)
SCRIPT = [
    "Tap your card. Beep. Paid. But how?",
    "Your card doesn't even have a battery.",
    "So let's look inside.",
    "That field powers your card, but only from a few centimetres away.",
    "Copy the code, and it won't work twice.",
    "Now you know what's inside. What should I open next?",
]
# (file name, lang code, voice or blend, speed)
CANDIDATES = [
    ('01_am_puck', 'a', 'am_puck', 1.1),
    ('02_am_fenrir', 'a', 'am_fenrir', 1.1),
    ('03_am_michael', 'a', 'am_michael', 1.1),
    ('04_bm_george', 'b', 'bm_george', 1.1),
    ('05_bm_fable', 'b', 'bm_fable', 1.1),
    ('06_blend_puck_fenrir', 'a', 'am_puck,am_fenrir', 1.1),
    ('07_blend_puck_michael', 'a', 'am_puck,am_michael', 1.1),
]
GAP = np.zeros(int(SR*.35), np.float32)
only = set(sys.argv[1:])
for name, lang, voice, speed in CANDIDATES:
    if only and name not in only: continue
    parts = []
    for line in SCRIPT: parts += [synth(line, voice, lang, speed), GAP]
    sf.write(OUT/f'{name}.wav', np.concatenate(parts), SR); print('wrote', name)

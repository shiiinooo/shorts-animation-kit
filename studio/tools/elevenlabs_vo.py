"""Voiceover with ElevenLabs: the whole script in ONE take (natural flow, no cut-off words), saved as vo/full.mp3.
Run from the project root:
  .venv/bin/python studio/tools/elevenlabs_vo.py --list-voices             # voices on your account (pick one, put its id in voice/VOICE.json)
  .venv/bin/python studio/tools/elevenlabs_vo.py episodes/005-my-topic --estimate   # characters (= roughly the credits) it will cost
  .venv/bin/python studio/tools/elevenlabs_vo.py episodes/005-my-topic     # -> episodes/005-my-topic/vo/full.mp3
  .venv/bin/python studio/tools/elevenlabs_vo.py --say "Test line" -o /tmp/test.mp3
Then time the lines to the take:  .venv/bin/python studio/tools/align.py episodes/005-my-topic --write
Needs ELEVENLABS_API_KEY in the environment or in a .env file at the project root (never commit it).
Settings: the "elevenlabs" section of voice/VOICE.json. Spoken-only spellings: voice/pronunciations_elevenlabs.json.
"""
import argparse, json, pathlib, re, subprocess, sys, urllib.error, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from episode_io import ROOT, episode_js, talk_lines

API = 'https://api.elevenlabs.io/v1'


def api_key():
    import os
    k = os.environ.get('ELEVENLABS_API_KEY')
    env = ROOT/'.env'
    if not k and env.exists():
        for line in env.read_text().splitlines():
            if line.strip().startswith('ELEVENLABS_API_KEY='):
                k = line.split('=', 1)[1].strip().strip('"\'')
    if not k:
        raise SystemExit('Set ELEVENLABS_API_KEY (export it, or put ELEVENLABS_API_KEY=... in .env at the project root).')
    return k


def call(path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body else None,
                                 headers={'xi-api-key': api_key(), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        msg = e.read().decode(errors='replace')
        hint = '\nTip: check "model_id" in voice/VOICE.json against the models your plan offers.' if 'model' in msg.lower() else ''
        raise SystemExit(f'ElevenLabs error {e.code}: {msg}{hint}')


def cfg():
    c = json.loads((ROOT/'voice'/'VOICE.json').read_text()).get('elevenlabs', {})
    if not c.get('voice_id'):
        raise SystemExit('Put your voice_id in voice/VOICE.json -> "elevenlabs" (find it with --list-voices).')
    return c


def spoken(text):
    p = ROOT/'voice'/'pronunciations_elevenlabs.json'
    for k, v in (json.loads(p.read_text()) if p.exists() else {}).items():
        text = re.sub(r'(?<![\w-])' + re.escape(k) + r'(?![\w-])', v, text)
    return text


def tts(text, out):
    c = cfg()
    body = {'text': text, 'model_id': c.get('model_id', 'eleven_multilingual_v2')}
    if c.get('voice_settings'):
        body['voice_settings'] = c['voice_settings']
    audio = call(f"/text-to-speech/{c['voice_id']}?output_format=mp3_44100_128", body)
    out = pathlib.Path(out); out.parent.mkdir(parents=True, exist_ok=True); out.write_bytes(audio)
    d = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(out)],
                       capture_output=True, text=True).stdout.strip()
    print(f'{out}  {float(d or 0):.2f}s')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('episode', nargs='?'); ap.add_argument('-o', '--out')
    ap.add_argument('--say'); ap.add_argument('--list-voices', action='store_true'); ap.add_argument('--estimate', action='store_true')
    a = ap.parse_args()
    if a.list_voices:
        for v in json.loads(call('/voices'))['voices']:
            print(f"{v['voice_id']}  {v['name']}  ({v.get('category', '')})  {', '.join(str(x) for x in (v.get('labels') or {}).values())}")
        raise SystemExit
    if a.say:
        tts(spoken(a.say), a.out or 'say.mp3'); raise SystemExit
    if not a.episode:
        ap.error('give an episode folder, --say or --list-voices')
    js = episode_js(a.episode); lines = talk_lines(js)
    text = ' '.join(spoken(l.strip()) for l in lines)
    print(f'{len(lines)} lines, {len(text)} characters, about {len(text.split())} words')
    if a.estimate:
        print('Credits: about 1 per character on most models (more on some newer ones). Check your balance at elevenlabs.io.')
        raise SystemExit
    tts(text, a.out or js.parent/'vo'/'full.mp3')
    print('next: .venv/bin/python studio/tools/align.py', js.parent.relative_to(ROOT) if js.parent.is_relative_to(ROOT) else js.parent, '--write')

# 3. Pick your voice

Two options. Pick one and set `"provider"` in [voice/VOICE.json](../voice/VOICE.json); Claude's audio producer follows it. Keep the same voice forever: it's part of your character.

| | **A. ElevenLabs** (recommended) | **B. Kokoro** (free, local) |
| --- | --- | --- |
| Sound | very natural, energetic, real social-media delivery | good, a bit flatter |
| Cost | paid plan; about 1 credit per character (a 40 s script is about 600-1,000 characters) | free forever, offline |
| How it's made | the **whole script in one take** (`vo/full.mp3`), then Whisper times every line and word | one clip per line (`vo/seg01.wav`...), placed on its shot automatically |
| Install | `./setup.sh` | `./setup.sh --kokoro` (about 1 GB) |

The example (ep 004) uses ElevenLabs: the "Liam - Energetic, Social Media Creator" voice.

---

## A. ElevenLabs

### 1. Key
1. Make an account at [elevenlabs.io](https://elevenlabs.io) and pick a plan with enough credits (Starter is enough for a few videos a month).
2. Profile → **API Keys** → create a key.
3. In the repo root: `cp .env.example .env` and paste the key into `.env`. (`.env` is git-ignored; never commit it.)

### 2. Choose a voice
Browse the Voice Library on the site, add one you like to "My Voices", then:

```bash
.venv/bin/python studio/tools/elevenlabs_vo.py --list-voices
.venv/bin/python studio/tools/elevenlabs_vo.py --say "Get one digit of your card wrong, and the site knows instantly." -o /tmp/test.mp3 && open /tmp/test.mp3
```

Put the `voice_id` in `voice/VOICE.json` → `elevenlabs.voice_id`, and set `"provider": "elevenlabs"`.

- `model_id`: `eleven_multilingual_v2` is the safe default. If your plan offers a newer model, put its id here.
- `voice_settings`: lower `stability` = more expressive, higher = steadier. Tweak once, then leave it.

### 3. Per episode

```bash
.venv/bin/python studio/tools/elevenlabs_vo.py episodes/<ep> --estimate   # characters = roughly the credits
.venv/bin/python studio/tools/elevenlabs_vo.py episodes/<ep>              # -> vo/full.mp3 (one take, one charge)
.venv/bin/python studio/tools/align.py episodes/<ep> --write              # Whisper: each talk line gets [start, end, text, word times]
.venv/bin/python studio/tools/render.py episodes/<ep> --workers 4         # uses vo/full.mp3 automatically
```

Why one take: splitting into one request per line clips words where the voice runs lines together, and the gaps between clips sound unnatural. One take + Whisper timing keeps the real flow, and the animation still lands exactly on the words (`W(line, 'word')` in episode.js).

If a word is mispronounced, add a spoken spelling to `voice/pronunciations_elevenlabs.json` (`{"Luhn": "Loon"}`); captions keep the real spelling.

**Alternative:** if your Claude account has the ElevenLabs connector (claude.ai → Settings → Connectors), Claude can generate the take there instead of with an API key; save it as `vo/full.mp3` and run `align.py` the same way.

---

## B. Kokoro (local)

```bash
./setup.sh --kokoro                                                      # once: installs Kokoro + downloads the model
.venv/bin/python studio/tools/voice_previews.py                          # auditions -> voice/previews/*.wav
```

Listen, pick one (or a blend like `am_puck,am_michael`), put it in `voice/VOICE.json` → `voice`, set `"provider": "kokoro"`. Voices: `am_*` American male, `af_*` American female, `bm_*`/`bf_*` British ([full list](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)).

Per episode:

```bash
.venv/bin/python studio/tools/tts.py episodes/<ep>            # one clip per talk line -> vo/seg01.wav ...
.venv/bin/python studio/tools/tts.py episodes/<ep> --only 3   # redo just line 3
.venv/bin/python studio/tools/render.py episodes/<ep> --workers 4
```

render.py stretches each shot to its clip's real length, so timing is automatic. Fix pronunciations in `voice/pronunciations.json` (`{"GPS": "G P S"}`). Details: [voice/VOICE_GUIDE.md](../voice/VOICE_GUIDE.md).

If an episode folder has both `vo/seg*.wav` and `vo/full.mp3`, the per-line clips win. Delete the ones you're not using.

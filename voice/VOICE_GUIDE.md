> **Note:** this guide covers the **Kokoro** (local) option. For ElevenLabs, see docs/3-VOICE.md.

# The host voiceover guide (Kokoro, local)

The host's voice is generated **locally** with Kokoro-82M, with no credits, no uploads and the same voice in every video.
One voice, one speed, one loudness, locked for the whole channel. Consistency is the brand: viewers recognise the host by ear before they see him.

## 1. The voice

| Setting | Value | Where |
| --- | --- | --- |
| Engine | Kokoro-82M, runs offline | model: `voice/models/kokoro/`, env: `.venv/` (project root) |
| Voice | **am_puck + am_michael equal blend** (preview 07) | `VOICE.json` → `voice` |
| Language code | `a` = American English, `b` = British English (must match the voice prefix `am_`/`bm_`) | `VOICE.json` → `lang` |
| Speed | 1.0 (Kokoro's natural pace; 1.1 felt rushed on phone, Oct 2026) | `VOICE.json` → `speed` |
| Clip loudness | -18 LUFS per clip; the final mix is normalised to -14 LUFS by render.py | `VOICE.json` → `clip_lufs` |

Rules:
- **Never change the voice, blend or speed between episodes** once `VOICE.json` says LOCKED. If it has to change, do it at a clean break (a new series) and re-voice the channel trailer.
- A blend (`am_puck,am_michael`) is an average of two voices; weighted blends work too (`am_puck:0.7,am_michael:0.3`). It makes the host sound unique to this channel, but it must be written exactly the same way every time. Available voices: `voice/models/kokoro/voices/`.
- Speed range 0.95-1.05. Above that he gets breathless and words blur.
- Pauses: render.py keeps at least 0.4 s between lines (`EPISODE.gap` or `--gap` to change it). Pauses are where the viewer absorbs the visual, so don't squeeze them.

### Picking the voice
`previews/` holds the same the host script read by every candidate. Listen on **phone speakers** at normal volume, because that's where people hear him:
1. Does he sound like a friendly know-it-all mate, not a newsreader or an ad?
2. Are "Beep. Paid." and the question at the end lively?
3. Does "a few centimetres" stay clear at this speed?
4. Would you still like hearing it in the 100th video?

Then set `voice` and `lang` in `VOICE.json`. To try more candidates, edit the list in `studio/tools/voice_previews.py` and run `.venv/bin/python studio/tools/voice_previews.py`. Quick single-line test of the current voice: `.venv/bin/python studio/tools/tts.py --say "Your line" -o /tmp/test.wav`.

## 2. Writing lines for the host's voice

The host's character: a confident, warm, slightly cheeky tech-savvy friend. He explains, he doesn't lecture.

**Line format** (each `talk` line in the episode = one clip):
- 2-4.5 s per line, at most 12 words, **one idea per line**.
- Short words, spoken English: "doesn't", "it's", "let's". Never "utilise", "in order to", "furthermore".
- Every line should either reveal something, set up a question, or land a punchline. Cut lines that only connect.

**Punctuation is your direction**. Kokoro reads pacing from it:
| Write | Effect |
| --- | --- |
| `Tap. Beep. Paid.` | Short punchy beats, a pause after each |
| `But how?` | Rising question; end hooks and comment asks with `?` |
| `It's not broken, it's adapting.` | Comma = short breath, keeps it flowing |
| `And her brain sees... motion.` | `...` = dramatic pause before the payoff (max one per video) |
| `It does NOT` | Capitals don't change emphasis reliably. Rephrase instead: "It really doesn't" |
| `—` (em dash) | Avoid; use a comma or a full stop |

**Numbers, units and acronyms**: write them the way they should be *heard*:
- Numbers: words for small ones ("four", "sixty times a second"), digits only if `pronunciations.json` handles them.
- Units: write "centimetres", "per cent", "milliseconds". Symbols like `%`, `~`, `°` are read badly or skipped.
- Acronyms: add them to `pronunciations.json` (e.g. `"NFC": "N F C"`). The captions still show "NFC"; only the voice uses the spoken form. Words that should be read as words (SIM, PIN) need their own entry too.
- Brand names: test once; add a spelling if Kokoro trips (`"iPhone": "eye phone"`).
- For exact control, Kokoro accepts phonemes inline: `[Kokoro](/kˈOkəɹO/)`. Use this only as a last resort, because the captions show the raw text. Put it in `pronunciations.json` as the *value* instead.

**Script shape** (same for every episode; matches STYLE.md's retention rules):
1. Hook (0-2 s): the everyday moment + "But how?"
2. Open loop: one surprising fact that gets paid off later.
3. "So let's look inside." the host's signature transition line (use it, or a close variant, every episode).
4. 2-4 steps, each one short line of "what" plus one of "why it matters".
5. Payoff: answer the hook in one line.
6. Sign-off: "Now you know what's inside." + the comment question ("What should I open next?").

## 3. Generating the clips

```bash
.venv/bin/python studio/tools/tts.py episodes/<episode>      # writes episodes/<episode>/vo/seg01.wav ...
```
- Writes `seg01.wav … segNN.wav`, one per talk line, in order. No matching step is needed.
- Each clip is trimmed (leading/trailing silence), high-passed at 80 Hz, gently compressed and level-matched to -18 LUFS.
- Fix one line: edit the episode, then `--only 7` regenerates just seg07 (the others are untouched).
- Try a different pace for a single run: `--speed 1.12` (don't commit it unless you change VOICE.json).

Then render with the voice:
```bash
.venv/bin/python studio/tools/render.py episodes/<episode>    # uses vo/ automatically -> renders/final.mp4
```
render.py places every clip on its shot, stretches each shot to the clip's real length, drives the host's mouth from the audio, sits the SFX under the voice (`--sfx-gain`, default .35) and normalises the final mix to -14 LUFS.

## 4. Review checklist (listen once, on a phone, before rendering the final)

- [ ] Every acronym and number sounds right (add fixes to `pronunciations.json`, regenerate with `--only`).
- [ ] No line sounds flat or robotic. Usually it's too long or has no punctuation: split it or add a comma.
- [ ] Questions rise at the end. Add `?` and keep the question short.
- [ ] No clip starts with a breath/click or ends mid-word (the trim is automatic; regenerate if not).
- [ ] Pace feels the same as the last episode (same `speed` in VOICE.json).
- [ ] In the render, effects never cover a word: lower `--sfx-gain` (e.g. .25) if they do.
- [ ] Final file reports -14 LUFS (render.py prints it).

## 5. Troubleshooting

| Problem | Fix |
| --- | --- |
| A word is mispronounced | Add it to `pronunciations.json`, regenerate that line with `--only N` |
| A line sounds rushed | Shorten it or split it into two talk lines; don't drop the global speed |
| Odd pause mid-sentence | Remove the comma, or rewrite as two short sentences |
| Strange emphasis | Rephrase; Kokoro has no emphasis tags (unlike ElevenLabs `[excited]`) |
| Clips sound louder/quieter than each other | They are level-matched automatically; check that nothing else re-processed them |
| `tts.py` can't read the talk lines | It evaluates the episode with Node; without Node it only finds literal `[start, end, "line"]` entries |
| Voice sounds different from an older episode | Compare `VOICE.json` with that episode's settings; voice, lang and speed must match |

## 6. Files

| File | Purpose |
| --- | --- |
| `VOICE.json` | The locked voice settings used by every episode |
| `pronunciations.json` | Spoken spellings (captions keep the original) |
| `previews/` (made by `studio/tools/voice_previews.py`) | Voice audition: the same script read by every candidate |
| `models/kokoro/` | The Kokoro model and voice packs (local copy, ~320 MB) |
| `../studio/tools/tts.py` | Episode → seg01..segNN clips |

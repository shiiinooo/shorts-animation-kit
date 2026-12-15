# Explainer Shorts Kit

Make vertical explainer videos (YouTube Shorts, TikTok, Reels) in the style of the **bank-card / Luhn-check episode**: a little mascot host, bold animated headlines, a real object (the card) that slides, tilts, x-rays and breaks into digit tiles, step pills, word-by-word captions and a punchy voiceover.

Everything is made on your Mac. The animation is **code, not AI video**: each episode is one JavaScript file (`episode.js`) that the engine turns into 1080x1920 frames, then mixes the voice, sound effects and loudness (-14 LUFS) into an MP4.

▶️ **See the target:** [episodes/004-card-typo-check/renders/final.mp4](episodes/004-card-typo-check/renders/final.mp4)

```
/daily: scout your niche (inspiration creators + search + what people ask) → top 3 topics ✋ you pick
  → Claude writes the script (facts checked, hook first)       ✋ you approve
  → Claude storyboards it and builds episode.js
  → voice: ElevenLabs (one take) or Kokoro (free, local)
  → live preview in Cutroom: you comment on frames, Claude fixes ✋ you approve
  → final.mp4 + titles, captions and hashtags for each platform
```

## Setup: let Claude Code do it

You need a Mac, [Claude Code](https://claude.com/claude-code) and, for drawing your character, the Codex CLI (Claude installs it for you). Open Claude Code in your home folder and paste:

```
Clone https://github.com/shiiinooo/shorts-animation-kit into ~/shorts-kit, then read
~/shorts-kit/SETUP.md and follow it to install everything on my Mac. Ask me when you
need me (my password, a login, a choice), then show me how to use the kit.
```

Claude installs the tools, sets up your voice (ElevenLabs or free local Kokoro), renders the example to prove it works, then shows you the workflow. It asks before anything that needs you. Afterwards, open Claude Code inside `~/shorts-kit` for every session.

## Guides (if you want to read or do it by hand)

| Step | Guide | Time |
| --- | --- | --- |
| 1 | [Install](docs/1-INSTALL.md): Homebrew tools, Python env, render the example | 15 min |
| 2 | [Make your character](docs/2-CHARACTER.md) with Claude + Codex (or ChatGPT), then turn the poses into engine assets | 1-2 h |
| 3 | [Pick your voice](docs/3-VOICE.md): ElevenLabs (paid, best) **or** Kokoro (free, offline) | 10 min |
| 4 | [Make a video](docs/4-MAKE-A-VIDEO.md): the `/episode` workflow in Claude Code, and how ep 004 is built | per video: 1-2 h |

**Before you publish anything:** the host in `studio/host/` is a plain **placeholder robot** (drawn by `studio/tools/make_placeholder_host.py`), only there so the example renders. Replace it with your own character (step 2) before you post. Also change the channel name on the example card ("MY CHANNEL") and the `@yourchannel` tag.

## What's in here

```
CLAUDE.md          instructions Claude Code reads every session (you're the boss, Claude is the producer)
AGENTS.md          the same, for Codex
.claude/           the production team (scriptwriter, visual-director, audio-producer, editor) + /episode and /new-host
brand/             YOUR channel: HOST.md (character bible), character/ (your pose PNGs), CHARACTER_PROMPTS.md
voice/             VOICE.json (ElevenLabs or Kokoro settings), pronunciations
studio/
  STYLE.md         the house style and every engine builder (read this before editing an episode)
  HOOKS.md         the playbook for the first 5 seconds
  engine/          engine.html + engine.js (+ 3D layer, three.js)
  host/            processed poses the engine uses (a placeholder robot until you add yours)
  fonts/ sfx_kit/  fonts and recorded sound effects
  tools/           render.py, make_placeholder_host.py, tts.py (Kokoro), elevenlabs_vo.py, align.py (Whisper timing), prep_host.py, short_qa.py, openverse_sfx.py
tools/cutroom/     live preview + frame-exact comments to Claude (used before every final render)
research/          the Topic Radar: your niche, inspiration creators, scouted videos, idea bank, dashboard
episodes/
  _template/       copy this for every new video
  004-card-typo-check/   the worked example: brief, script, shots, episode.js, assets, voice, final render
```

## Cheat sheet

```bash
.venv/bin/python studio/tools/scout.py search                                   # this week's top Shorts in your niche
.venv/bin/python studio/tools/dashboard.py && open research/dashboard.html       # the Topic Radar
.venv/bin/python studio/tools/render.py episodes/<ep> --stills 1,5,9 --blur 0    # preview PNGs + contact sheet
.venv/bin/python studio/tools/elevenlabs_vo.py episodes/<ep>                     # ElevenLabs: whole script, one take -> vo/full.mp3
.venv/bin/python studio/tools/align.py episodes/<ep> --write                     # time every line/word to that take
.venv/bin/python studio/tools/tts.py episodes/<ep>                               # Kokoro: one clip per line -> vo/seg01.wav ...
.venv/bin/python studio/tools/render.py episodes/<ep> --workers 4                # final -> renders/final.mp4
.venv/bin/python studio/tools/short_qa.py episodes/<ep>/renders/final.mp4        # automatic QA (black frames, silence, loudness, length)
.venv/bin/python studio/tools/prep_host.py brand/character studio/host           # after adding/changing poses
```

## Licences
Fonts (Anton, DM Sans, Instrument Serif, JetBrains Mono, Share Tech Mono) are SIL Open Font License. three.js is MIT. Kokoro is Apache 2.0. Every image used in an episode is logged with its licence in that episode's `assets/CREDITS.md`.

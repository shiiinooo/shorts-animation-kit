# Explainer shorts studio

Vertical explainer shorts (YouTube Shorts, TikTok, Reels), 35-45 s, hosted by the channel's mascot (brand/HOST.md). Everything is made locally: the animation is code (studio/engine), the voice is ElevenLabs or Kokoro (voice/VOICE.json "provider"). No AI video.

## Folder map
```
brand/      HOST.md (character bible + channel identity), CHARACTER_PROMPTS.md, character/ (pose sources + _character_sheet.png), prompts/
voice/      VOICE.json (provider + settings), pronunciations.json (Kokoro), pronunciations_elevenlabs.json, VOICE_GUIDE.md
studio/     STYLE.md (rules + every builder), HOOKS.md (first 5 s playbook), engine/ (engine.html, engine.js, world3d.js),
            host/ (processed poses), fonts/, sfx_kit/, tools/
episodes/   _template/ and one folder per video NNN-slug/: brief.md script.md shots.md episode.js assets/ (+CREDITS.md) vo/ renders/ publish.md
            004-card-typo-check/ is the reference episode (the "bank card" format)
research/   the Topic Radar: niche.json, watchlist.json (inspiration creators), idea_seeds.json, data/<date>/ (scouted videos, topics, report), dashboard.html, ideas.md
tools/      cutroom/ (the live review room, see "Cutroom review")
docs/       the human guides (install, character, voice, workflow); SETUP.md = the setup script for Claude
.venv/      the one Python env. Always run tools as: .venv/bin/python studio/tools/<tool>.py, from the repo root
```

## The team (subagents in .claude/agents)
| Agent | Owns | Writes |
| --- | --- | --- |
| `trend-scout` | last-7-day top videos in the niche (inspiration creators + YouTube search), outlier scores, the idea bank, topics, dashboard + report | research/data/<date>/, research/dashboard.html |
| `scriptwriter` | topic research, fact-checking with sources, hook + retention-shaped script in the host's voice | brief.md, script.md |
| `visual-director` | storyboard with the engine toolkit, licensed real images/logos, thumbnail concept | shots.md, assets/, assets/CREDITS.md |
| `audio-producer` | the voiceover (provider from voice/VOICE.json), pronunciations, timing, levels, SFX balance | vo/, pronunciations |
| `editor` | episode.js, preview stills, fixes, final render, QA, publishing pack | episode.js, renders/, publish.md |

You (the main session) are the **producer**: run the pipeline, pass context between agents, and stop at the gates.

## Daily routine (`/daily`): the main way to make a video
First run: ask the niche, inspiration channels (optional) and own handles → niche.json, watchlist.json, idea_seeds.json. Then: scout → dashboard + top 3 picks ✋ → reference pack (`scout.py refs`) → script modeled on the winners ✋ → visuals + voice → live cut in Cutroom ✋ → final render → SEO pack with proven hashtags ✋ → the user posts. Full steps: `.claude/skills/daily/SKILL.md`. Adapt the winners' patterns, never copy their lines, titles or thumbnails.

## Pipeline (`/episode <topic>`, when the user already knows the topic)
1. `cp -R episodes/_template episodes/NNN-slug` (next number).
2. **scriptwriter** → brief.md + script.md. ✋ **Gate 1**: show the recommended angle, hook and the script table; wait.
3. **visual-director** → shots.md + assets; **editor** builds episode.js from shots.md; **audio-producer** → voice:
   - ElevenLabs: `elevenlabs_vo.py <ep> --estimate` (tell the user the credit cost), then `elevenlabs_vo.py <ep>` (ONE take, never per line), then `align.py <ep> --write`.
   - Kokoro: `tts.py <ep>` (one clip per line).
4. **editor** → stills + contact sheet + hook strip, fixes. Then **Cutroom review** (below): the user watches the live cut with the voice and leaves comments. ✋ **Gate 2**: fix every comment; wait until the user says it's good. **Never run the final render before that.**
5. **editor** → final render + `short_qa.py` + publish.md; **audio-producer** checks the mix. ✋ **Gate 3**: final.mp4 path, publish.md, thumbnail prompt, what needs a human listen.

New character: `/new-host`. Changes after delivery: edit script/episode.js, re-voice only what changed (Kokoro `tts.py --only N`; ElevenLabs: a new take of the whole script + `align.py --write`), re-render.

## Cutroom review (always, before any final render)
Cutroom is a live preview + comment room for the episode (tools/cutroom/README.md). It plays `episode.js` in the browser with the voice and SFX, no render needed, and hot-reloads on every save.
1. Serve it once per session, in the background: `tools/cutroom/bin/cutroom serve .` (port 4810). If the port is taken, it's probably already running.
2. Give the user the link: `http://127.0.0.1:4810/?ep=<NNN-slug>` (and `open` it). Tell them: Space plays; press **C**, mark the frame, type a note, Enter. ⌘S saves code edits.
3. Listen for comments: run `tools/cutroom/bin/cutroom wait . --timeout 3600` in the background. It exits with the comment text, the frame PNG paths (Read them) and the line on screen. The header shows "Claude is watching". Comments also arrive with the user's next chat message (the UserPromptSubmit hook in .claude/settings.json), or print them with `cutroom inbox .`.
4. Fix each comment in episode.js (the preview reloads by itself), then answer it: `tools/cutroom/bin/cutroom reply . <id> "what changed" --resolve`. Restart `wait` after each batch.
5. Only when the user says it's good: the final render.

## House rules
- Facts verified with sources, never invented. Unverifiable → cut or soften.
- One voice forever (voice/VOICE.json); change it only when the user asks.
- Character, palette, fonts and layout stay identical across episodes (brand/HOST.md, studio/STYLE.md).
- Every episode follows STYLE.md's Retention rules and studio/HOOKS.md: moving frame 0, hook ≤ 12 everyday words with stakes, one aha, change every 1-1.5 s, one dive + x-ray moment, end on a punchline (no tutorial tail), captions on, no silent second, 35-45 s.
- Clone a winning reference's beats and pacing, never its look, lines, titles or thumbnails.
- Episodes cited in STYLE.md and HOOKS.md other than 004 aren't in this repo.
- `studio/host/` ships with a placeholder robot (make_placeholder_host.py). Until the user has run /new-host, remind them before any final render meant for posting.
- Images from the internet only with a clear licence, logged in assets/CREDITS.md; logos unaltered and used only to identify the brand.
- Never print, log or commit the ElevenLabs key (.env).
- Nothing is published or uploaded anywhere without the user's explicit go.

## Commands
```bash
.venv/bin/python studio/tools/render.py episodes/<ep> --stills 1,5,9 --blur 0   # previews -> renders/stills/contact_sheet.png
.venv/bin/python studio/tools/render.py episodes/<ep> --workers 4 --blur 8      # final -> renders/final.mp4 (-14 LUFS); voice from vo/seg*.wav or vo/full.mp3
.venv/bin/python studio/tools/elevenlabs_vo.py episodes/<ep> [--estimate]       # ElevenLabs one take -> vo/full.mp3
.venv/bin/python studio/tools/align.py episodes/<ep> --write                    # Whisper line + word times -> episode.js talk
.venv/bin/python studio/tools/tts.py episodes/<ep> [--only 3,7]                 # Kokoro per-line clips -> vo/seg01.wav ...
.venv/bin/python studio/tools/short_qa.py episodes/<ep>/renders/final.mp4       # QA: black/frozen frames, silence, loudness, length
.venv/bin/python studio/tools/openverse_sfx.py episodes/<ep>                    # real CC0 SFX for each sound type -> sounds/
.venv/bin/python studio/tools/prep_host.py brand/character studio/host          # after adding/changing poses
.venv/bin/python studio/tools/scout.py watchlist | instagram | search          # this week's niche videos -> research/data/<today>/
.venv/bin/python studio/tools/scout.py refs episodes/<ep> <url> ...           # reference pack: metadata, thumbnails, transcripts
.venv/bin/python studio/tools/ideas.py --comments                           # idea bank: autocomplete, comments, calendar -> research/ideas.md
.venv/bin/python studio/tools/hashtags.py --topic "a,b" --youtube-search     # proven hashtags per platform -> research/hashtags.json
.venv/bin/python studio/tools/dashboard.py && open research/dashboard.html   # the Topic Radar
tools/cutroom/bin/cutroom serve .                                            # live review room -> http://127.0.0.1:4810/?ep=<ep>
tools/cutroom/bin/cutroom wait . --timeout 3600                              # (background) wake on the user's next comment
```

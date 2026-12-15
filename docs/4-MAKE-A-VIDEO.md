# 4. Make a video

## The easy way: `/daily`

```bash
cd ~/shorts-kit
claude
> /daily
```

The first time, Claude asks your niche and any channels that inspire you (optional) and your own handles. Then every day:
1. **Scout**: the last 7 days of top Shorts, TikToks and Reels from your inspiration creators and from a YouTube search of your niche, each scored against that creator's normal (3× = breaking out), plus what people type into YouTube/Google and ask in comments. You get `research/dashboard.html` and a report with the **top 3 topics**. ✋ You pick.
2. Claude downloads the best reference videos for that topic (metadata, thumbnails, transcripts) and models the script on what made them work.
3. Then the steps below, ending with an SEO pack whose hashtags are ranked by how the posts that used them actually performed.

## Already know the topic: `/episode`

```bash
cd ~/shorts-kit
claude
> /episode how contactless payment works
```

Claude is the **producer**. It runs a small team of subagents (in `.claude/agents/`) and stops at three gates for your OK:

| Step | Who | Output | Gate |
| --- | --- | --- | --- |
| 1 | `scriptwriter` | `brief.md` (angles, hook options, fact sheet with sources), `script.md` (the lines) | ✋ **1**: approve the angle, hook and script |
| 2 | `visual-director` | `shots.md` (storyboard), `assets/` (licensed images + `CREDITS.md`) | |
| 3 | `editor` | `episode.js` | |
| 4 | `audio-producer` | the voice (ElevenLabs one take + timing, or Kokoro clips) | |
| 5 | `editor` + you | stills, then the **live cut in Cutroom** (browser preview with voice): you comment on any frame, Claude fixes it live | ✋ **2**: say it's good |
| 6 | `editor` + `audio-producer` | `renders/final.mp4`, QA report, `publish.md` (titles, captions, hashtags per platform) | ✋ **3**: watch it, then post it yourself |

Tips:
- In Cutroom: Space plays, ←/→ steps a frame, **C** adds a comment (draw a box or arrow on the frame, type, Enter). Claude sees the exact frame and the line being spoken. You can also drag a talk line on the timeline to retime it, or edit the code and press ⌘S.
- Give it a reference: paste the link of a top-performing short on your topic and say "clone its beats". The best results came from copying a winner's **structure and pacing**, never its look or its words.
- To change something after delivery, just say it ("line 4 is too long", "make the card bigger at 12 s"). Claude edits, re-voices only what changed, and re-renders.
- Nothing gets posted automatically. You upload `final.mp4` yourself.

## The house rules (why the example works)
Full list in [studio/STYLE.md](../studio/STYLE.md) "Retention rules" and [studio/HOOKS.md](../studio/HOOKS.md). The short version:

1. **Frame 0 is already moving.** No fade in. The first headline starts at t = -0.35 s.
2. **Hook in under 2 s with stakes**, in at most 12 everyday words, naming something the viewer owns or does plus a contradiction: "Get one digit of your card wrong, and the site knows instantly, without even asking your bank."
3. **One "aha" per video**, at most 3-4 steps, simple words.
4. **Something changes every 1-1.5 s**: a word, a pose, an object, a reaction. Never a static frame for 2 s.
5. **One "inside" moment**: the host dives into the object, then an x-ray.
6. **End on a punchline**, then one save or comment ask, then loop back to frame 0. No tutorial tail.
7. **35-45 s.** Captions always on. Never a silent second.
8. Facts verified with sources; images only with a clear licence, logged in `assets/CREDITS.md`.

## How ep 004 is built (read it next to the file)
[episodes/004-card-typo-check/episode.js](../episodes/004-card-typo-check/episode.js) is one `EPISODE` object:

- **`talk`**: one entry per spoken line: `[start, end, "text", [start time of every word]]`. These times come from `align.py` (Whisper on the ElevenLabs take). The engine draws the word-by-word captions and lip-sync from them.
- **`setup()`**: everything visual, built with the engine's builders and plain HTML/SVG:
  - **Timing helpers.** `Ls(i)` / `Le(i)` are the start/end of line *i*, and `W(i, 'word')` is the moment that word is spoken. Every animation is keyed to these, so it always lands on the voice, even after a re-record.
  - **Key times** (lines 44-64): named moments like `tDive = W(4, 'digit') + .15`.
  - **Host**: `poses`, `expr` (face), `react` (! ? idea sweat), `moves` (hop/slide), `look` (eye direction), all derived from the same times.
  - **CARD**: one live card element (an SVG card plus embossed digits) driven by a keyframe track (`key(t, {cx, cy, w, rot, ry, op}, dur, ease)`), with entrances, glints, digit rolls and an x-ray layer.
  - **TILES**: the 2x8 digit grid that flies out of the x-rayed card, with ×2 labels, results and colour states.
  - **PILLS**: the step bar (Double · Add digits · Total · Ends in 0) that ticks as each step finishes.
  - **Sum box**: the counter that rolls to 80, then 85 after the typo.
  - **Sound map**: `sfx('whoosh', t, gain)` calls placed by hand on visible events (STYLE.md "Sound design").

To make your own version of this format (an object, then x-ray, tiles, steps, a sum, a twist), tell Claude: *"build this episode in the ep 004 format"*. The editor copies its helpers (card track, tiles, pills, headings) and swaps the object and the steps.

## Manual commands (what the team runs)

```bash
cp -R episodes/_template episodes/005-my-topic
# write script.md, shots.md, episode.js ...
.venv/bin/python studio/tools/render.py episodes/005-my-topic --stills 0.5,3,6,10 --blur 0   # quick previews
# voice: see docs/3-VOICE.md
.venv/bin/python studio/tools/render.py episodes/005-my-topic --workers 4 --blur 8              # final
.venv/bin/python studio/tools/short_qa.py episodes/005-my-topic/renders/final.mp4               # QA report
.venv/bin/python studio/tools/openverse_sfx.py episodes/005-my-topic                            # optional: real CC0 sounds per cue type
```

For a live preview while you edit, open `studio/engine/engine.html` through any local server that serves the episode next to the engine files (render.py builds exactly this in a temp folder), or ask Claude to set one up.

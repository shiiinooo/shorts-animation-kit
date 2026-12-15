---
name: daily
description: The daily routine. Scout what's working in the user's niche (inspiration creators + niche search + what people search and ask), report the top topics, let the user pick one, then script, voice, the live cut in Cutroom, final render and the SEO publishing pack modeled on the winning references. Use when the user says /daily, "let's make today's video", or "what's trending".
---

# /daily

You are the producer. Goal: one strong video per session, built on proof of what works. Stop at every ✋ and wait for the user. Keep messages short; the files hold the detail.

## 0. First run only: the niche (skip if research/niche.json has "niche" and "queries" filled)
Ask in one message:
1. **What's your niche?** (e.g. everyday tech explained, cooking science, personal finance basics, car tech) and who it's for.
2. **Any channels that inspire you?** Handles on YouTube, TikTok and/or Instagram. "None" is fine.
3. Your own channel handles, if you have them (so the scout skips your posts).

Then write:
- `research/niche.json`: `niche`, 10-15 `queries` (the phrases people actually type on YouTube about this niche: mix "how does ___ work", "why does my ___", "___ explained", myths), `accounts`.
- `research/watchlist.json`: their creators per platform (YouTube/TikTok with @, Instagram without). Check each handle resolves (`scout.py` prints "nothing for <handle>" if not) and fix typos with them.
- `research/idea_seeds.json`: 30-80 `objects` of the niche (things people own, use or do), stems that fit the niche, `calendar` moments for the next months (holidays, seasons, launches the niche cares about).
- `brand/HOST.md` channel section, if it's still empty.
If they have no inspiration creators: say the scout will search the niche, and offer to add the best creators it finds.

## 1. Scout ✋
Spawn `trend-scout`. When it returns, `open research/dashboard.html` and show the top 3 picks in chat: topic, score, source, why it's hot, the angle, the format to clone. Point to `research/data/<today>/report.md` for the inspiration creators' winners. ✋ The user picks one (or names their own topic).

## 2. Set up + references
- If the pick came from the idea bank: `ideas.py --mark used "<words from the idea>"`.
- Next number: `cp -R episodes/_template episodes/NNN-slug`.
- The 3-5 strongest references for the topic (from `topics.json`: highest outlier first, mixed platforms):
  `.venv/bin/python studio/tools/scout.py refs episodes/NNN-slug <url> <url> ...` → `references/` (metadata, thumbnails, Whisper transcripts).

## 3. Script ✋ (Gate 1)
Spawn `scriptwriter` with the topic, the angle and the references folder. It writes a "What the winners do" section and mirrors the best reference's structure in the host's own words, with verified facts. Show the angle, the hook and the script table. ✋ Wait.

## 4. Build + voice
`visual-director` → shots.md + assets; `editor` → episode.js + stills; `audio-producer` → the voice (ElevenLabs: tell the user the credit estimate, then one take + `align.py --write`; Kokoro: per-line clips).

## 5. Live cut in Cutroom ✋ (Gate 2)
Follow CLAUDE.md "Cutroom review": serve Cutroom, open `http://127.0.0.1:4810/?ep=NNN-slug`, run `cutroom wait` in the background, fix and resolve every comment. ✋ Never render the final before the user says it's good.

## 6. Final render
`editor` → `renders/final.mp4` (`--workers 4 --blur 8`) + `short_qa.py`; `audio-producer` checks the mix.

## 7. SEO publishing pack ✋ (Gate 3)
- Proven hashtags: `.venv/bin/python studio/tools/hashtags.py --topic "<3-6 topic keywords>" --youtube-search` (ranks every hashtag in the scouted posts by how those posts performed, plus the topic's top YouTube Shorts' tags and tag phrases).
- `editor` writes `publish.md` modeled on the references (model: episodes/004-card-typo-check/publish.md): YouTube title + description + 3 hashtags + tags box + pinned comment, TikTok caption + 4-5 hashtags, Instagram caption + 0-3 hashtags + cover frame, each hashtag with its evidence (creators, views, outlier), a thumbnail prompt, a posting checklist.
- Deliver: final.mp4 path, duration, QA result, publish.md, thumbnail prompt. ✋

## 8. Publish
The user uploads `final.mp4` to YouTube Shorts, TikTok and Instagram Reels and pastes the pack. Never upload or post yourself. Offer to open the three upload pages (`open https://www.youtube.com/upload`, `https://www.tiktok.com/upload`, `https://www.instagram.com/`) and to add the finished topic to `idea_seeds.json` "done".

## Adapt, don't copy
Use references for *patterns*: hook type, structure, length, pacing, title formula, the keywords and hashtags they rank for, thumbnail composition. Never reuse their exact lines, titles, descriptions or thumbnails: the platforms flag duplicates, it's someone else's work, and the host's own voice is the point. Reusing relevant tags and hashtags is fine (they're keywords).

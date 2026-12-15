---
name: episode
description: Produce a new explainer short from a topic with the production team (scriptwriter → visual-director → editor + audio-producer), stopping at the three approval gates. Use when the user asks for a new video/episode/short/reel, or types /episode <topic>.
---

# /episode <topic>

You are the producer. Follow the pipeline in CLAUDE.md. Keep each update to the user short; the files hold the detail.

0. **Check the setup**: `.venv` exists (else point to docs/1-INSTALL.md); `brand/HOST.md` is filled in; `studio/host/` holds the user's own character (if it's still the placeholder robot, say so and offer `/new-host`; it's fine to continue for practice); `voice/VOICE.json` has a provider (ElevenLabs needs `voice_id` and `.env`).
1. **Set up**: the next number (`ls episodes`), slug from the topic (kebab-case, ≤ 4 words): `cp -R episodes/_template episodes/NNN-slug`. If the user gave a reference video link, save it in brief.md. No topic → the scriptwriter proposes 3 and the user picks.
2. **Script**: spawn `scriptwriter` with the topic, folder and user notes. Show the user the recommended angle, the hook (+ score), the script table, the length estimate and anything unverified. ✋ Wait. Send edits back to the same scriptwriter (SendMessage).
3. **Build**: spawn `visual-director` → shots.md + assets. Then `editor` → episode.js (talk verbatim from script.md). Then `audio-producer` → voice (for ElevenLabs, tell the user the credit estimate first, then one take + `align.py --write`).
4. **Preview in Cutroom**: the editor renders the contact sheet + hook strip and fixes what it sees. Then follow CLAUDE.md "Cutroom review": serve Cutroom, open `http://127.0.0.1:4810/?ep=<ep>` for the user, run `cutroom wait` in the background, fix and resolve every comment. ✋ Wait until the user says it's good. Never start the final render before that.
5. **Final**: editor renders `renders/final.mp4`, runs short_qa.py, writes publish.md; the audio-producer checks the mix. Deliver: final path, duration, QA result, publish.md summary, the thumbnail prompt, what needs a human listen. ✋ Done until the user asks for changes.

Never upload or post anything. The user does that.

# Setup guide for Claude Code

**You are Claude Code, setting up this kit for the user on their Mac.** Do the installs yourself, step by step. Stop and ask only where a step needs the user: their password, a browser login, an account, a choice. Keep messages short and friendly: the user may not be technical. Tell them what you're doing in one line per step, not the commands' output.

The repo should already be cloned (the user's prompt asked you to). Work from its root. If it isn't cloned yet: `git clone https://github.com/shiiinooo/shorts-animation-kit ~/shorts-kit && cd ~/shorts-kit`.

## 1. Check the machine
- macOS: `sw_vers`. Apple Silicon or Intel both work. Need about 3 GB free (`df -h ~`).
- Homebrew: `command -v brew`. If it's missing, it needs the user's password, so ask them to run this in their own Terminal and tell you when it's done:
  `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"`
  and then the two `eval "$(/opt/homebrew/bin/brew shellenv)"` lines it prints at the end.

## 2. Install the tools
`brew install uv ffmpeg node git` (skip any that `command -v` already finds). Check each with `--version`.

## 3. Ask which voice they want
Explain in two lines, then ask:
- **ElevenLabs** (recommended): the most natural voice; a paid plan, about 1 credit per character (one 40 s video is about 600-1,000 characters, so the Starter plan covers several videos a month).
- **Kokoro**: free, runs offline on the Mac; good but flatter; a ~1 GB extra download.

They can add the other one later.

## 4. Build the studio env
- ElevenLabs: `./setup.sh`
- Kokoro: `./setup.sh --kokoro`

It takes several minutes (Python packages + Chromium for rendering; Kokoro adds PyTorch and the model). Run it in the background and tell the user it's working. It must end with `studio env ready` (and `local voice (Kokoro) ready` for Kokoro). On failure, read the error and fix it: `.venv/bin/python -m playwright install chromium` for browser errors; `brew install espeak-ng` if Kokoro complains about espeak; delete `.venv` and re-run for a broken env.

## 5. Voice setup
**ElevenLabs:**
1. If they have no account: elevenlabs.io → sign up → pick a plan.
2. The API key: profile → API Keys → Create. **Never ask them to paste the key in the chat.** Run `cp .env.example .env && open -e .env` and ask them to replace `paste-your-key-here` with the key, save, and tell you when done. Never print `.env`.
3. Check it: `.venv/bin/python studio/tools/elevenlabs_vo.py --list-voices`.
4. Help them pick a voice: they can browse the Voice Library on the site and add one to "My Voices". Generate 2-3 auditions of the same line with `--say "Get one digit of your card wrong, and the site knows instantly." -o /tmp/voice_<name>.mp3` (temporarily setting `voice_id` in `voice/VOICE.json`) and `open` them so they can listen. A short test costs about 60 credits each; say so first.
5. Write the chosen `voice_id` into `voice/VOICE.json` → `elevenlabs.voice_id`, with `"provider": "elevenlabs"`.

**Kokoro:** run `.venv/bin/python studio/tools/voice_previews.py`, `open voice/previews/`, let them listen and pick, then set `voice` in `voice/VOICE.json` and `"provider": "kokoro"`.

## 6. Prove it works
```bash
.venv/bin/python studio/tools/render.py episodes/004-card-typo-check --stills 1,8,14,28,40,50 --blur 0
open episodes/004-card-typo-check/renders/stills/contact_sheet.png
open episodes/004-card-typo-check/renders/final.mp4
```
Show them the stills (made on their Mac just now) and the example video: "this is the style you'll make".

## 7. Cutroom (the review room)
Nothing to install: it runs on the kit's `.venv`. When they first open Claude Code inside `~/shorts-kit`, Claude Code may ask them to trust the project's settings (`.claude/settings.json` has a hook that brings their Cutroom comments into the chat); tell them to accept.

## 8. Codex (for drawing their character)
`command -v codex`. If missing: `npm install -g @openai/codex`. Then ask them to run `codex login` in their own Terminal (it opens a browser) and tell you when done. Check with `codex --version`. If they don't use Codex, ChatGPT works too (docs/2-CHARACTER.md explains how).

## 9. Show them how to use it
In a short message (no wall of text), explain:
1. **The robot on screen is a placeholder.** First job: their own character, with `/new-host` (Claude designs it with them and Codex draws the poses). About an hour.
2. **Then every video starts with `/daily`.** The first time, Claude asks their niche and any channels that inspire them (optional). Every day it scouts what's working in the niche on YouTube, TikTok and Instagram plus what people search and ask, shows a report and a dashboard with the top 3 topics, they pick one, and Claude studies the winning videos, writes the script, storyboards it, animates it in code, makes the voice and renders the MP4, stopping for their OK at the topic, the script, the live cut in Cutroom and the final video with its SEO pack (titles, captions, hashtags for each platform). They post it themselves. If they already know the topic: `/episode <topic>`.
3. **Before every final render, Claude opens the video in Cutroom** (a live preview in the browser, with the voice). They watch it and leave notes right on the frame (press C); Claude fixes them live. Show them Cutroom now on the example: `tools/cutroom/bin/cutroom serve .` in the background, then `open "http://127.0.0.1:4810/?ep=004-card-typo-check"`.
4. **Tips:** give Claude a link to a top-performing short on the topic and say "clone its beats"; keep videos 35-45 s; change anything by just saying it ("make line 4 shorter", "bigger card at 12 s").
5. Where things are: `episodes/` (one folder per video, `renders/final.mp4` is the result), `brand/HOST.md` (their character), `docs/` (guides if they want to read).

6. **How to start a session:** the commands only exist when Claude Code is opened inside the kit. Every time: open Terminal, `cd ~/shorts-kit`, `claude`. The first time, accept "trust this folder".

End with exactly what to do next: "Close this chat, then in Terminal run `cd ~/shorts-kit && claude` and type **/new-host** to make your character. After that, **/daily** finds today's topic." (This setup session was started outside the kit, so /new-host and /daily don't work here yet.)

## Rules while you do this
- Never print, log or commit `.env` or any key.
- Don't change the house style files (studio/STYLE.md, studio/HOOKS.md, the engine) during setup.
- If something fails twice the same way, stop and explain it plainly instead of looping.

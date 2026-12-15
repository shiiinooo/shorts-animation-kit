# 1. Install (macOS, by hand)

> The easy way: paste the prompt from the README into Claude Code and it follows SETUP.md for you. This page is the manual version.

## Tools
Install [Homebrew](https://brew.sh) if you don't have it, then:

```bash
brew install uv ffmpeg node git
```

- **uv** builds the Python env, **ffmpeg** encodes video and audio, **node** reads `episode.js`, **git** gets the kit.
- **Claude Code** (`npm install -g @anthropic-ai/claude-code`, then run `claude`) and the **Codex CLI** (`npm install -g @openai/codex`, then `codex login`). Claude runs the production; Codex draws your character.

## Get the kit

```bash
git clone <this repo's URL> ~/shorts-kit
cd ~/shorts-kit
```

## Build the env

Pick one:

```bash
./setup.sh            # ElevenLabs voice (smaller install)
./setup.sh --kokoro   # also the free local voice, Kokoro (adds PyTorch + a 330 MB model, about 1 GB in total)
```

You can run `./setup.sh --kokoro` later if you change your mind. It ends with `studio env ready`.

## Check it works: render the example

```bash
.venv/bin/python studio/tools/render.py episodes/004-card-typo-check --stills 1,8,14,28,40,50 --blur 0
open episodes/004-card-typo-check/renders/stills/contact_sheet.png
```

That should take under a minute and show six frames of the card episode. Then the full video (a few minutes; `--workers 4` uses 4 CPU cores):

```bash
.venv/bin/python studio/tools/render.py episodes/004-card-typo-check -o renders/my_render.mp4 --workers 4
open episodes/004-card-typo-check/renders/my_render.mp4
```

The voice is in `vo/full.mp3`, so the render picks it up automatically.

## Troubleshooting
- `playwright` / Chromium errors: `.venv/bin/python -m playwright install chromium`
- `Node.js is needed`: `brew install node`, then open a new terminal.
- Blank 3D layer or WebGL errors: the renderer uses software WebGL (SwiftShader), so no GPU is needed. Update Chromium with the command above.
- Everything is run **from the repo root** with `.venv/bin/python`.

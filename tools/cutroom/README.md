# Cutroom

A live preview, edit and review room for videos that are written as code, made to work with Claude.
It's like a small Premiere where the timeline is the episode's code: you watch it before any render, retime lines,
edit code, and leave frame-exact comments that go straight to Claude, who fixes them while the preview hot-reloads.

```
tools/cutroom/bin/cutroom serve . --open      # from the repo root; editor at http://127.0.0.1:4810
```

## What it does
- **Program monitor (Live):** runs the composition's own `render(t)` in the browser, in sync with the voice track and
  sound effects. No render needed. **Rendered** switches to the last `renders/final.mp4` to compare.
- **Timeline:** comments, talk lines (drag to move, drag edges to trim, double-click to edit), beats and markers
  (`EPISODE.beats`, `EPISODE.markers = [[t, 'label'], …]`), SFX cues, and the voice waveform. Zoom with ⌘/Ctrl+wheel.
- **Comments to Claude:** press **C**, mark the frame (box, arrow, point or pen), type, press Enter. Cutroom saves
  the exact frame (rendered headless by the real renderer), plus a copy with your mark, the timecode, the frame number,
  the In/Out range and the line on screen, to `<episode>/review/`, and queues it for Claude.
- **Code:** edit `episode.js` (and the episode's other text files) with ⌘S. Every change on disk, by you or by Claude,
  hot-reloads the preview at the same frame.
- **Jobs:** the project's commands (stills, final render, QA) run from the header, and their logs stream in.

## How comments reach Claude
1. **Live:** while Claude runs `cutroom wait <project>` in the background, a new comment wakes it immediately. The
   header shows "Claude is watching" in green.
2. **On your next message:** the hook below (already in this kit's `.claude/settings.json`) makes every chat message
   carry the queued comments, with paths to the frames.
3. **By hand:** `cutroom inbox <project>` prints them.

Claude answers with `cutroom reply <project> c004 "what changed" --resolve`, and the reply appears on the comment.
A reply from you re-queues the comment.

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {"hooks": [{"type": "command", "timeout": 15,
        "command": "$CLAUDE_PROJECT_DIR/tools/cutroom/bin/cutroom inbox \"$CLAUDE_PROJECT_DIR\" --hook 2>/dev/null || true"}]}
    ]
  }
}
```

## Hooking up a project: `cutroom.json` in the project root
A composition is an HTML page that defines `window.ready` (a promise resolving to `{duration, sfx}`) and `render(t)`,
with the episode object in a global `EPISODE` (`talk: [[start, end, text, [word starts]], …]`, optional `beats`,
`markers`, `stage: {w, h}`). This kit's `cutroom.json` (repo root) is the reference:

| key | meaning |
| --- | --- |
| `episodes` | folder holding one folder per episode (each with `episode_file`) |
| `entry` | the page to load (served with a small bridge script injected) |
| `mounts` | `[[url prefix, folder]]`, first match wins; `{ep}` = the episode folder. This builds the page's virtual root. |
| `audio` / `segments` | the voice: one full take (first that exists), else one clip per talk line |
| `sfx_dirs` | where `<type>.wav` sound effects are found |
| `preview_inject` / `still_inject` | JS run first in the live preview / exact-frame captures (e.g. turn off motion blur live) |
| `chromium_args` | for the headless exact-frame renderer |
| `commands` | header buttons: `{name: {label, cmd}}` with `{ep}`, `{t}` (playhead), `{audio_arg}` |

## Keys
Space play/pause · J K L shuttle · ←/→ frame (⇧ = 1 s) · ↑/↓ previous/next line · I/O in/out, X clear · ⌥L loop ·
C comment · 1-4 box/arrow/point/pen · + − \ zoom/fit · ⌘S save code · Esc cancel

## Files
`cutroom.py` (server + CLI, stdlib + optional playwright), `web/` (the editor, vanilla JS + CodeMirror from cdnjs),
(it runs on the kit's `.venv`, which already has playwright). State: `<project>/.cutroom/`, comments: `<episode>/review/`.

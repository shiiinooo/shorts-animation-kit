# 2. Make your own character

Your host is a set of PNG poses. The engine animates them: entrances, hops, squash on pose changes, reaction icons, an antenna glow, and **a live face (eyes, blinks, mouth that talks in sync with the voice) drawn on the character's screen**.

The fastest route: in Claude Code, type **`/new-host`**. Claude asks you about the character, writes the prompts, has Codex draw the sheet and every pose, checks them, and installs them. The rest of this page explains what happens, so you can also do it by hand.

## The one design rule: a blank screen for a face

The engine finds the face area by its colour. So your character needs:

| Must have | Why |
| --- | --- |
| **A flat, blank screen in dark teal `#0F3B3A`** as the face (a TV head, a monitor, a phone, a visor, a microwave door, a game console...) with no eyes, no reflections, no text | The engine draws the face there and moves it with every pose. It must be the biggest dark-teal area and never covered by hands. |
| **A plain pure white background**, full body from top to feet, some empty space around | `prep_host.py` cuts the character out by removing the white that touches the edges. |
| **No pure white parts on the character** (use cream, light grey, any colour) | Near-white areas touching the background would get cut away. |
| The same 3/4 view and lighting in every pose, portrait 2:3 | So poses swap smoothly. |

Optional: a small **lime-green ball (`#C9F04E`)** somewhere on top (an antenna, a bobble, a light) lights up on "idea" moments.

Everything else is yours: shape, colours, personality, name.

## Step by step

### 1. Character sheet (the design)
Fill the description block in [brand/CHARACTER_PROMPTS.md](../brand/CHARACTER_PROMPTS.md) (or let `/new-host` do it), then ask Codex to draw the sheet:

```bash
codex exec -s workspace-write --skip-git-repo-check - < brand/prompts/00_sheet.txt
```

The prompt file ends with "save the image to brand/character/_character_sheet.png". Regenerate until you love it. A sheet shows the same character from the front, three-quarter, side and back.

You can also use ChatGPT: keep every image in **one** chat, paste the sheet prompt first, then the poses, and save each file yourself.

### 2. The poses
The input format `prep_host.py` expects (white background, blank dark-teal screen, full body) looks like [docs/examples/pose_input_example.png](examples/pose_input_example.png), the placeholder robot's idle pose.

With the sheet attached, so every pose matches the design:

```bash
codex exec -s workspace-write --skip-git-repo-check -i brand/character/_character_sheet.png - < brand/prompts/idle.txt
```

(Pass the prompt on stdin with `-`, as above. If you put the prompt text after `-i <image>`, Codex reads it as a second image path.)

Make at least `idle` (required) and `point`. The full set the example episodes use is:

| File | Pose |
| --- | --- |
| `idle.png` | standing relaxed (**required**) |
| `point.png` | pointing up/right at something |
| `present.png` | both arms open toward the right, "ta-da" |
| `explain.png` | teacher gesture, counting a point |
| `think.png` | hand under the screen, head tilted |
| `shrug.png` | big shrug |
| `oops.png` | startled, leaning back |
| `celebrate.png` | arms up, small hop |
| `guide.png` | walking forward, pointing ahead |
| `peek.png` | crouching, peeking around a corner |

A pose an episode asks for that you don't have falls back to `point`, then `idle`, so you can start small. Codex also saves every image in `~/.codex/generated_images/`.

Check each image: the screen is blank and dark teal, the full body is visible, the background is white. If something drifts, the fix-up lines at the bottom of CHARACTER_PROMPTS.md help.

### 3. Turn them into engine assets

```bash
.venv/bin/python studio/tools/prep_host.py brand/character studio/host
```

This cuts out every pose, scales them all to match `idle`, finds the screen (the face goes there) and the lime ball, and writes `studio/host/<pose>.png` and `studio/host/host_data.js`. It prints `ok` per pose, or `no blank screen found` if a pose has no clear teal screen: regenerate that one.

Delete the placeholder robot's poses first, so none of them are left over: `rm studio/host/*.png studio/host/host_data.js`.

### 4. Test

```bash
.venv/bin/python studio/tools/render.py episodes/004-card-typo-check --stills 1,8,28,40 --blur 0
open episodes/004-card-typo-check/renders/stills/contact_sheet.png
```

Your character should now be doing ep 004. If he looks too big or small, or stands in the wrong spot, change `host: {feetX, y, scale}` in the episode (and in `episodes/_template/episode.js` for all future episodes).

### 5. Write the character bible
Fill [brand/HOST.md](../brand/HOST.md): name, personality, catchphrases, the channel's promise. The scriptwriter reads it, so every script sounds like your character.

## Optional extras
- **Face colours**: the face is drawn by `faceSVG()` / `drawFace()` in `studio/engine/engine.js` (mint-green eyes on dark teal). Ask Claude to change its colour or style.
- **Thumbnails**: the prompt template in CHARACTER_PROMPTS.md, generated with Codex with the sheet attached (`-i`), then upscaled to 1080x1920.
- **Profile picture / banner**: same idea, prompts at the end of CHARACTER_PROMPTS.md.

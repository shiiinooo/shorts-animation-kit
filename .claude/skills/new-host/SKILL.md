---
name: new-host
description: Design the channel's own mascot host with the user, generate the character sheet and poses with the Codex CLI's image generation, check them, and install them into the engine (prep_host.py). Use when the user types /new-host or asks to create/change their character or poses.
---

# /new-host

Goal: replace the placeholder robot in `studio/host/` with the user's own character. Read `docs/2-CHARACTER.md` and `brand/CHARACTER_PROMPTS.md` first.

## 1. Design (talk with the user)
Ask a few short questions (one message): what the character is (it needs a **screen face**: TV, monitor, phone, visor, microwave…), name, colours, one memorable detail, personality, channel name and topics. Offer 2-3 quick concepts if they're unsure. Then:
- Fill `brand/HOST.md`.
- Write the DESCRIPTION block in `brand/CHARACTER_PROMPTS.md`, respecting the rules: blank flat dark-teal `#0F3B3A` screen as the face (the biggest dark-teal area), no pure white parts, optional lime `#C9F04E` ball on top, simple shapes.
- Write one complete prompt file per image into `brand/prompts/`: `00_sheet.txt`, then `idle.txt`, `point.txt`, `present.txt`, `explain.txt`, `think.txt`, `shrug.txt`, `oops.txt`, `celebrate.txt`, `guide.txt`, `peek.txt`. Each = intro + DESCRIPTION + pose line + RULES (from CHARACTER_PROMPTS.md), ending with: `Generate ONE image with your image generation tool, then copy the generated PNG to brand/character/<file>.png.`

## 2. Character sheet
Check Codex is installed and logged in (`codex --version`; if missing: `npm install -g @openai/codex` then `codex login`, which the user must run themselves).
```bash
codex exec -s workspace-write --skip-git-repo-check - < brand/prompts/00_sheet.txt
```
→ `brand/character/_character_sheet.png` (if Codex didn't copy it, take the newest file in `~/.codex/generated_images/`). Show it to the user. ✋ Iterate until they love it.

## 3. Poses (sheet attached, prompt on stdin)
```bash
codex exec -s workspace-write --skip-git-repo-check -i brand/character/_character_sheet.png - < brand/prompts/idle.txt
```
`idle` first, then the rest (they're independent; run a few in parallel in the background). Look at every result: blank dark-teal screen, full body, white background, matches the sheet. Redo any that drift, adding a fix-up line from CHARACTER_PROMPTS.md to the prompt file. Show the set to the user. ✋

## 4. Install and test
```bash
rm -f studio/host/*.png studio/host/host_data.js          # remove the placeholder robot
.venv/bin/python studio/tools/prep_host.py brand/character studio/host
.venv/bin/python studio/tools/render.py episodes/004-card-typo-check --stills 1,6,8,28,40,50 --blur 0
```
`no blank screen found` → that pose's screen isn't clear dark teal: regenerate it. Look at the contact sheet: the face sits on the screen in every pose, the size and position look right. Adjust `host: {feetX, y, scale}` in `episodes/_template/episode.js` if needed. Show the contact sheet. ✋

## 5. Extras (offer)
Profile picture and a first thumbnail style, from the prompts at the end of CHARACTER_PROMPTS.md, same Codex command with `-i` the sheet.

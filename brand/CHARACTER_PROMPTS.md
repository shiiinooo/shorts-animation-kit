# Character prompts (Codex, ChatGPT or any image model)

Fill in the two blocks below once. Every prompt is then built as:

```
[SHEET or POSE intro] + DESCRIPTION + Pose line + RULES
```

`/new-host` in Claude Code does this for you and writes one ready file per image into `brand/prompts/`.

---

## DESCRIPTION (your character, one paragraph; colours as hex codes)

```
<NAME>, an original mascot: <what it is, e.g. "a small friendly robot whose head is a rounded retro TV set in mint (#BFE8D8)">. The face is a screen that is completely blank: flat solid dark teal (#0F3B3A), no face, no eyes, no reflections, no text. <optional: "On top, a short antenna ending in a glossy lime-green ball (#C9F04E).">. Body: <shape, colour hex, clothes or none>. Arms and hands: <...>. Legs and feet: <...>. <One memorable detail, e.g. a tail, a backpack, a cable>. Proportions: big head, small body, about <2-2.5> heads tall.
```

Rules for the design: no pure white parts (use cream or light grey), the screen is the biggest dark-teal area, simple iconic shapes that read at tiny sizes.

## RULES (added to every pose)

```
The screen stays completely blank: flat solid dark teal (#0F3B3A), no face, no eyes, no reflections, no text, never covered by hands or anything else. Full body visible from the top of the head to the feet, centred, with some empty space around. Three-quarter view, body turned slightly toward the right side of the image. Soft 3D vinyl toy style, Pixar-like, smooth matte plastic with subtle gloss, soft studio lighting from the top left, gentle contact shadow. Plain flat pure white background, no text, no other objects. Portrait 2:3.
```

---

## 0. Character sheet → `brand/character/_character_sheet.png` (landscape 3:2)

```
Create a character design sheet of DESCRIPTION
Show the same character in 4 views side by side: front, three-quarter, side, back. Full body, standing, neutral relaxed pose, arms by the sides. Style: soft 3D vinyl toy, Pixar-like stylised render, smooth matte plastic with subtle gloss, soft studio lighting from the top left, gentle contact shadow. Very simple, iconic shapes that stay readable at tiny sizes. Consistent proportions in every view. Plain flat pure white background, no text, no labels, no props. Landscape 3:2.
```

## Poses → `brand/character/<file>` (attach the sheet; start each with "Using the exact character from the attached character sheet: DESCRIPTION Identical design, colours and proportions.")

| File | Pose line |
| --- | --- |
| `idle.png` | Pose: standing relaxed, weight on one foot, one hand resting on the hip. |
| `point.png` | Pose: leaning forward eagerly, the right arm stretched up and to the right, pointing at something off-screen; the other hand on the belly. |
| `present.png` | Pose: both arms open wide toward the right side, palms up, proudly revealing something standing next to them; leaning slightly back with confidence. |
| `explain.png` | Pose: mid-explanation, the right arm bent at chest height with the hand raised like counting a point; the left hand slightly forward, open, gesturing; a friendly teacher stance. |
| `think.png` | Pose: thinking, head tilted slightly, one hand touching the bottom edge of the head like stroking a chin (below the screen, not covering it), the other arm folded across the body. |
| `shrug.png` | Pose: a big exaggerated shrug, both arms raised at the elbows with palms up, shoulders lifted, head tilted. |
| `oops.png` | Pose: startled "oops" reaction, leaning back in surprise, both hands raised beside the head (not covering the screen), one foot lifted off the ground. |
| `celebrate.png` | Pose: celebrating, both arms thrown straight up in victory, a small joyful hop with both feet just off the ground. |
| `guide.png` | Pose: walking forward in a confident tour-guide stride, mid-step, the right arm pointing ahead toward the right, the left arm swinging back. |
| `peek.png` | Pose: crouching low and leaning to the right as if sneakily peeking around a corner, one hand cupped beside the head as if listening, the other hand on the knee. |

---

## Thumbnail / cover (9:16; attach the sheet) → `episodes/<ep>/renders/thumbnail.png`

```
Vertical 9:16 thumbnail for a short everyday-tech explainer. The same character as the reference image, <NAME>: <one-line description>. Identical design and colours. The screen shows a glowing mint-green cartoon face with big surprised eyes and an open smile. The character stands in the lower-left third, leaning in and pointing up and to the right. On the right, large and glossy: [THE EVERYDAY OBJECT], cut open to reveal [ONE GLOWING INNER PART]. Two or three small accents: purple four-point sparkle stars and one lime glossy sphere. At the top, huge bold condensed black uppercase text "[2-3 WORDS]" with a smaller italic serif line under it reading "[SHORT HOOK]". Clear empty space at the very top and bottom edges. Soft 3D vinyl toy render, soft studio lighting from the top left. Background: light grey graph-paper grid with a soft white glow. Bright, high contrast, readable at small size on a phone. No other text, no logos, no watermark.
```

If the text comes out misspelled, generate without it and add the text in Anton + Instrument Serif italic (studio/fonts). Codex outputs about 940x1672: upscale with `ffmpeg -i in.png -vf scale=1080:1920:flags=lanczos thumbnail.png`.

## Profile picture (1:1; attach the sheet)

```
Square profile picture of the same character as the reference image, <NAME>, head and shoulders, centred, the screen showing a glowing mint-green happy face, waving. Soft 3D vinyl toy render, soft studio lighting. Solid <BRAND COLOUR> background. No text.
```

---

## Fix-up lines (send after any result that drifts)
- "Keep everything identical but make the screen completely blank, flat dark teal, no face."
- "Same pose, but match the character sheet exactly: <the 2-3 details that drifted>."
- "Show the full body including the feet; zoom out a little."
- "Make the background pure flat white with no shadows on the wall, only a soft contact shadow under the feet."

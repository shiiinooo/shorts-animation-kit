> **Note:** read "the host" as **your character**. Episode numbers cited here are from the channel this kit grew out of and aren't in this repo, except **004** (`episodes/004-card-typo-check`).

# Style and engine reference

## Look
- Canvas 1080x1920, 30 fps. Light grey grid-paper background with a soft vignette (built in).
- Safe area: content inside x 60-940, y 160-1540. Platform buttons cover the right edge and the bottom.
- Host zone: the host stands bottom-left, x 0-470, y 970-1550. Keep other content out of it; the right side (x 480-1000, y 1000-1480) is the hero-object zone while the host is on screen.
- **One text layer for speech: the bottom subtitles** (built automatically from `talk`, fixed at y≈1495 centred at x 640, current word in lime). Never repeat the voice in big headline text: viewers can't read two places at once (user feedback, episode 002). Keep hero objects out of y 1440-1550.
- **One exception (014): the frame-0 text hook.** A two-line, huge condensed uppercase hook in the top third (line 1 white, line 2 accent orange) may sit on screen for the first ~2 s, already readable by 0.3 s, IF it does not repeat the spoken line (014: voice "Click. One more squeeze…", text "DON'T SQUEEZE / AFTER THE CLICK"). It fades out before the first cut and never returns mid-video. It doubles as the cover frame.
- Other on-screen text only *labels* things (a part name, a menu item, a number) in 1-3 words, never re-types the sentence.
- **Clarity first:** one idea per video, one continuous scene the viewer stays oriented in, literal visuals over symbols, one moving thing at a time. If a viewer can't follow it with the sound off, it's too busy.
- No music. Sound effects only, one per visual event. Builders add them automatically (headline swoosh/thud, object pops, flow ticks, wave pulses, pose clicks, caption ticks, transitions); add extra with `sfx()` or turn the automatic ones off with `autoSfx: false`. Check that no second of the video is silent.

## Type
| Role | Font class | Typical size | Use |
| --- | --- | --- | --- |
| Connecting words | `serif` (Instrument Serif italic) | 76-96 | "It takes a", "is the waiter." |
| Key term | `anton` (Anton, uppercase) | 140-240 | REQUEST, API, KITCHEN. |
| Hook / question pill | `bigPill` (DM Sans 800, white on indigo) | 110-150 | "What's an API?" |
| Numbers | `counter` (DM Sans 800, orange glow) | 220-250 | counting 0 -> 18° |
| Code | `mono` (JetBrains Mono) | 36-47 | requests, JSON, commands |

## Colour
`INK #18181c`, `INDIGO #2A13B5` (main accent, the tech term), `ORANGE #F28C18` (numbers, responses), `RED #D9363E` (wrong / forbidden), `GREEN #1FA855` (success), lime `#C9F04E` (accent spheres, request pills). Glossy chip gradients: `G.violet`, `G.indigo`, `G.orange`, `G.teal`.

## Motion rules
- **Easing (user rule, 2026-10-27): nothing linear.** Entrances ease out (`eo`: fast start, soft landing), exits ease in (`ei`: slow start, accelerate away), interface pieces (cards, pills, labels, popups) spring in with a slight overshoot (`bo`), and camera moves use `eio`. In episode.js never feed a raw `p` into `lerp` for motion, scale or opacity; wrap it in `eo`/`ei`/`eio`/`bo`. The only linear things allowed are constant motions like a scrolling counter tick, a rotating gear or a flowing light pulse. The engine's built-ins follow this (exits switched to `ei` on 2026-10-27).
- Something new every 0.5-1 s; each scene builds, holds briefly, then blurs out.
- Scene changes use `sweep(t)` (grey arc + sparkle star + lime sphere).
- Numbers count instead of appearing. Labels sit in dotted selection boxes. Metaphor objects morph into tech objects.
- The camera pushes in 2.5% within each beat (from `EPISODE.beats`).

## Episode file format (see episodes/001-tap-to-pay/episode.js)
`const EPISODE = { title, duration, beats, host, talk, poses, expr, sfx, setup() }`
- `talk`: `[start, end, "line"]`, drives the host's mouth (until real VO) and is the script. Optional 4th element: an array of real word start times (one per space-separated word, e.g. from Whisper on a one-take VO); captions then highlight on the real words.
- `poses`: `[start, end, "point"]` windows; idle otherwise. Names = files in brand/character: idle, point (new thing appears), present (showing an object), explain (listing, mid-explanation), think (question), shrug (doesn't exist / it depends), oops (errors, mistakes), celebrate (success, hops), guide (walking tour, "let's go"), peek (sneaking a look, secrets), plugged (battery, power, charging, resting). Every pose change wobbles automatically. Pose changes crossfade over .08 s, which can leave a half-transparent double the host on a frame; set `host: {poseFade: 0}` for a hard switch (used from 021).
- `expr`: also `x` (dizzy X eyes: broken, error) and `z` (flat lids: sleepy, unimpressed).
- `moves`: `[t, feetX, feetY, scale, dur, 'hop'|'slide'|'shrink']`. The host travels; hops arc and squash on landing (auto boing). Use a 0.05 s 'slide' hidden inside a `dive`/`whip` to teleport or resize him (tiny the host inside a device: scale .3).
- `react`: `[t, kind, dur]` with kind `!`, `?`, `!?`, `lines` (surprise lines), `sweat`, `idea` (antenna glows + sparks). Auto SFX. Use one per scene.
- `antenna`: `[t0, t1]` windows where the antenna ball glows. `look`: `[t0, t1, dx, dy]` eye direction (-1..1).
- `captions`: omit for defaults, `false` to turn off, or `{y, x, size, max}` (max = characters per caption chunk). 3D episodes: `{style: 'pill', ...}` + `capKeys` (see "3D layer").
- Builders can add sound: `sfx(type, t, gain, param)`; many builders add their own (stamp, xray, callout, steps, counter, whip, dive, moves, react).
- `expr`: `[start, end, "w"|"h"|"s"]` wide, happy, annoyed.
- `sfx`: `[type, time, gain, param]`, types: whoosh, swoosh, pop(freq), tick(freq), bloop, thud, ding(freq), click, blip(freq), zap, stamp, shrink, riser, whip, boing, scratch, plus the mood stings **mystery** (plot twist / act 2), **fail** (comic fail) and **cash** (cha-ching). Since 2026-10-26 these play recorded samples from `studio/sfx_kit/` (ElevenLabs-generated, made for the host); a param pitch-shifts the sample. Types without a kit file use the old synth. `SFX_MODE=synth` forces the old sounds for A/B.
- `host`: `{feetX, y, scale, enter}` (defaults 165, 951, .55, .15) or `false` for no host.
- One talk line = one voiceover clip. Keep lines short (2-4.5 s) so they can be generated and re-timed one by one.

## Builders (call inside setup())
| Builder | Signature | What it does |
| --- | --- | --- |
| `line` | `line(x, y, t0, t1, [[text, cls, size, color?], ...], stagger=.16)` | Kinetic text line, word-by-word blur-in, blur-out at t1. `stagger` may be an array of per-word offsets from t0 (e.g. `[0, 1.5, 2.2]`) to land each word on its spoken word |
| `SER` | `SER('word', 'word')` | Shortcut for serif words at 86 px |
| `L3` | `L3(t0, t1, ['lead','words'], 'KEY', color, ['tail','words'])` | 3-line headline (serif / Anton / serif). **Retired for spoken lines** (subtitles carry speech); only for a silent title card or a number/stat label |
| `bigPill` | `bigPill(x, y, t0, t1, html, size)` | Indigo pill that wipes in (hook, question) |
| `pop` | `pop(el, x, y, t0, t1, {d, dx(t), dy(t), rot(t), sc(t)})` | Bounce-in / blur-out any element, with optional motion |
| `mk` | `mk(html)` | Create an element on the stage |
| `chip` | `chip(size, G.indigo, IC.braces)` | Glossy rounded icon chip. Icons: person, waiter, pot, phone, braces, server, pin, card, chat |
| `dotbox` | `dotbox(innerHtml)` | Dotted selection-box label |
| `travel` | `travel(label, bg, fg, x, [[t, y], ...], tEnd)` | Pill that moves along keyframes (data packets) |
| `counter` | `counter(x, y, t0, t1, from, to, countStart, dur, fmt, size)` | Counting number |
| `star` | `star(x, y, size, [[t0, t1], ...], rot0)` | Parked sparkle accent |
| `sweep` | `sweep(t)` | Scene transition |
| custom | `items.push(t => { ... })` | Any per-frame animation; helpers `show`, `pos`, `eo`, `eio`, `bo`, `P`, `clamp`, `lerp` |

CSS classes for hand-built objects: `.card` (white paper card), `.label` (small spaced caps), `.pill`, `.sphere` (lime ball), `.chip`.

## Retention toolkit (v2)
| Builder | Signature | Use |
| --- | --- | --- |
| `camKey` | `camKey(t, zoom, focusX, focusY, dur=.6)` | Glide the camera; returns to normal with `camKey(t, 1)` |
| `punch` | `punch(t, amt=.05)` | Quick zoom hit on a key word or impact. `L3` adds one automatically |
| `shake` | `shake(t, px=16, dur=.35)` | Impacts, errors |
| `whip` | `whip(t, dir=1)` | Whip-pan scene change at t (swap content exactly at t) |
| `dive` | `dive(t, x, y, {zoom=5, blur=1, dur=.5})` | Zoom INTO a point ending at t: the "shrink inside the device" transition. Lower `zoom`/`blur` keep the subject readable (005 uses zoom 2.6, blur .3) |
| `xray` | `xray(x, y, w, h, t0, t1, outer, inner, {scan, dur, close})` | Signature cutaway: shell scanned away to show the inside |
| `DEV` | `DEV.phone(w,h)`, `DEV.card(w,h)`, `DEV.terminal(w,h)` → `{outer, inner, parts}` | Toy device art; `parts` = named points as fractions of w,h for callouts |
| `flow` | `flow(svgPath, t0, t1, {color, width, pulses, reverse})` | Glowing signal path with travelling pulses |
| `waves` | `waves(x, y, t0, t1, {dir, spread, r, color})` | Radio waves: Wi-Fi, NFC, Bluetooth, GPS |
| `callout` | `callout(x, y, targetX, targetY, t0, t1, html)` | Label with a leader line to a part |
| `spotlight` | `spotlight(x, y, r, t0, t1)` | Dim everything created before it except one circle |
| `stamp` | `stamp(x, y, t0, t1, 'FALSE', RED, size)` | Myth verdicts and punchlines (punch + shake + sound) |
| `steps` | `steps([t1, t2, t3], tEnd)` | Progress pips at the top for multi-step explainers |
| `svgLayer` | `svgLayer(innerSvg)` | Free drawing in stage coordinates |
| `DEV.airtag` | `DEV.airtag(w, h=w)` → `{outer, back, inner, parts}` | Round tracker tag (toy shape, no logo): white face, steel `back`, open PCB `inner` with `data-part` battery / speaker / chip / uwb (light one with `el.querySelector('[data-part=chip]')`). parts: battery, speaker, chip, uwb, center |
| `DEV.keys` | `DEV.keys(w)` → `{html}` | Key bundle (split ring, brass + steel key, loop holder, tag puck), box w x 1.1w |
| `DEV.taxiSeat` | `DEV.taxiSeat(w, h)` → `{html}` | Taxi back-seat backdrop band (backrest, cushion, yellow checker door strip, rear window). Use 1080 x 600 at (0, 820); the host stands in front |
| `DEV.bag` | `DEV.bag(w, h)` → `{outer, inner, parts}` | Tote bag with a front pocket; inner shows wallet, phone and a small tag (`data-part="tag"`). parts: tag, pocket |
| `MAP` | `MAP(w, h, {pin: [fx, fy]})` → svg string | Generic toy map (parks, river, roads, no labels or app UI). Use as a phone screen (`DEV.phone(w, h, MAP(...))`) or wrapped in a rounded div as a city backdrop |
| `strike` | `strike(x, y, size, t0, t1, color=RED)` | Diagonal strike bar drawn across a size x size box ("no GPS", "can't read"); adds shake + thud |
| `tap` | `tap(x, y, t)` | Finger-tap mark (lime dot + expanding ring, .45 s) with a click: buttons, menu items |
| `world` | `world(t0, t1, keys, {fadeIn, fadeOut})` → container | One continuous scene with its own slow camera, so the host stays put while the world zooms/pans. keys = `[t, zoom, fx, fy, dur, sx=fx, sy=fy, opacity=1]`: world point (fx,fy) lands on screen (sx,sy). Add pieces with `mk(html,'abs',W)` + `pop`, or move a builder's layer in with `W.appendChild(waves(...))`. Pull-back = zoom one world down to a spot while the next (a map) zooms in from that spot |
| `statusTag` | `statusTag([[t, 'OFFLINE'], [t, 'DETECTED'], ..., [t, null]], {x, y, colors})` | Always-visible state chip (fixed UI layer, top-left x 60, y 186): coloured dot + state word, small pop + blip on each change, `null` hides it. The viewer's anchor in a process story. Default colours in `STATUS_COL` (OFFLINE grey, BROADCASTING/NEARBY Bluetooth blue, DETECTED orange, REPORTED green, LAST SEEN indigo, PRECISE the host orange) |
| `person` | `person(w, feetY, t0, t1, [[t, feetX], ...], {color, dark, screen, parent, face, steps})` → `{el, h, x(t), phone(t)}` | Simple grey figure holding a phone (height 3.3 w). Walks between the x keyframes (legs swing with distance, faces the direction of travel, soft footstep ticks). `phone(t)` = phone position in stage coords, for rings / flows. Use a colour (e.g. `#8C7DFF`) for "you" |
| `bubble` | `bubble(x, y, r, t0, t1, {dome, color, parent, pulse})` | Translucent range bubble: `dome: true` stands on the floor line y (floor ellipse + wire arcs), else a circle around (x,y). Grows in, breathes, a soft ring sweeps out every `pulse` s (0 = off). Bluetooth range, "detected" rings on phones, "nearby" |
| `DEV.suitcase` | `DEV.suitcase(w, h, {color, tag})` → `{html, parts}` | Hard-shell suitcase (handle, ribs, wheels) with a small white tag on a loop (no logo; `tag: false` hides it). parts: tag, handle |
| `DEV.watch` | `DEV.watch(w, {tilt})` → `{html, back, parts}` | Generic toy smartwatch (no logo, no OS UI). `html` = side view, box w x .3w = the case, glass face leaning back above it, sensor bump below; `back` = underside (.7w square: glass disc, 2 LEDs, 4 sensors). data-part: face, bpm, heart, led1, led2, sensorL, sensorR, bump / bled1, bled2, bsens. Used in 005 |
| `camRot` | `camRot(t, deg, dur=.35, px=-300, py=800)` | Stage swing: glides the whole stage (world + the host, not captions/UI) to `deg` around screen point (px,py); `camRot(t, 0)` levels it. Arm swings, impacts |
| `EPISODE.hostAt` | `hostAt(t, {x, y, s, arc}) → {x, y, s, arc}` | Optional hook to post-process the host's position each frame. Glue tiny the host to a `world()`: treat moves as world coords and map with `W.cam(t)` (see 005) |
| `world().cam` | `W.cam(t)` → `{z, fx, fy, sx, sy}`, `W.toScreen(x, y, t)` | Read a world's camera: place stage-level callouts on world points, glue the host |
| `finger` | `finger([[t, tipX, tipY, press], ...], {angle=27, parent, scale})` → `{el, at(t)}` | Toy pointing hand from the right edge (index finger, fist, INDIGO sleeve running off-screen, never across the captions). Glides between keys; `press` 0-1 squashes the tip. Keys in stage coords (use `W.toScreen` for world targets). Tap near the right end of a button so its label stays readable. Used in 006 (frame 0, line 17, loop) |
| `burst` | `burst(x, y, t, {parent, scale, colors, stars, silent})` → ray layer | Tap celebration: 12 lime/orange rays, 8 confetti squares with gravity, 2 stars (stage parent only), pop + tick. Put it under a button (`parent.insertBefore(L, btn)`) so the label stays readable |
| `DEV.band` | `DEV.band(w, {h=.42w, color, tag, label='TOKEN', icon, fields, avatar, footer, corner, mw})` → `{outer, inner, mini, h}` | Festival wristband (woven stripes, snap clasp, hang tag). `inner` = cream sleeve with field rows `[label, value, part, 'clock'?]` (each `data-part` with a `.hl` highlight bar, scaleX 0→1), drawn avatar `photo`, `footer`, `corner` tag; `mini` = small band (`mw` px) for handles and list rows. Tokens, passes, tickets |
| `DEV.house` | `DEV.house(w, h, {color, roof, sign})` → `{html, parts}` | Toy app building: roof sign with pixel heart, window (`win` + `eyes`), hinged door (`door`, rotateY), `handle`, door `scanner` lens |
| `DEV.gatehouse` | `DEV.gatehouse(w, h, {sign})` → `{html, parts}` | Toy gatehouse tower (white, steel trim, INDIGO roof, plain-text sign). `front` (fade it to show the inside), `door`, `blind` (scaleY), inside: lime `arch` + `scanbar`, steel `safe` with `vault` slot, hinged `safedoor`, `dial` |
| `EPISODE.stage` | `stage: {w: 1920, h: 1080}` | Opt-in frame size (default portrait 1080x1920, so Shorts are unchanged). The stage, UI layer, `svgLayer`, `spotlight`, `steps`, `world()`, the camera centre, `whip` and `sweep()` all follow it (globals `STW/STH`, scale `STX/STY`). render.py reads it for the viewport. Long-form 16:9 layout (002): the host feet (235, 1000) at scale .36 (`host.y = 1000 - 1080*.36`), content x 500-1880, captions `{x: 1140, y: 1008, size: 52, max: 30}`. Keep `camKey` pushes at fx <= ~990 and fy ~540 or the host / the fixed top bars get cut |
| `DEV.vault` | `DEV.vault(w, h=w)` → `{outer, inner, parts}` | Toy steel safe (no logo): `outer` closed, `inner` already open. data-part: `door` (hinge left, swing with `rotateY(-100deg)`), `dial`, `lock` (orange padlock on the handle) with its svg `shackle`, `interior` (dark indigo), `glow` (lime light, opacity 0→1), `slot` (dashed). parts: dial, lock, slot, center. Secure Element, bank vault (010) |
| `DEV.server` | `DEV.server(w, h, {sign})` → `{html, parts}` | Toy graphite server tower (no logo): dark glass `screen` (top 30 %, empty, fill it from the episode: a code, a mini ring), 4 drive bays with green `led0..3` (blink them yourself), a dashed lime `slot` on the face, a plain mono `sign` tag on top ("website"). parts: screen, slot, sign, center. "The website's side" of a login (012) |
| `DEV.keyboard` | `DEV.keyboard(w)` → `{html, w, h: .62w, key(L), cell(L), letters, mount(parent, x, y)}` | Generic toy QWERTY phone keyboard (graphite keys, cream DM letters, plain "space", no logos). Native layout at w 1080: keys 96 x 140 on a 108 x 160 pitch, row 1 centres 54 + 108 i. `mount()` returns the live keyboard `K` with two layers: **painted keys** (never move) and **hit boxes** (one per letter, filling its pitch cell, mint). `K.at(L, cell?)` (parent coords), `K.boxTo(L, t, dur, rect, 'norm'/'win'/'lose'/'dim'/'bright')`, `K.grow(L, t, dur, px, style)`, `K.stateReset(t)`, `K.breathe(t, seed, {big, small})` (seeded re-layout), `K.flash(L, t, {key, box, amt, color})`, `K.ring(L, t0, t1, color)`, `K.xrayOn(t, dur)` / `K.xrayOff(t, dur)` (lime scan bar: paint to .35, boxes in, `zap`), `K.paintFade(t0, t1, op)`, `K.mods.push((t, L, keyRect) => ({dx, blur, skew, op}))` for letter effects. Used in 013 |
| `thumb` | `thumb([[t, x, y, press], ...], {angle=24, parent, scale})` → `{el, at(t)}` | Giant top-down thumb (skin, nail, knuckle crease, widening into the palm off the right edge). (x, y) = the contact point under the pad. Press squashes the tip and grows a contact shadow; lifted = 4 % bigger with a softer shadow; click on every press. Put it in a `world()` so it zooms with the keyboard. Sibling of `finger()`. Used in 013 |
| `DEV.phone2007` | `DEV.phone2007(w)` → `{html, h: 1.9w, screen, kb, kbX, kbY, parts}` | Generic toy first-generation phone (silver rim, black face, grille, round home button, no logo); 2:3 screen with message bubbles and a toy `DEV.keyboard` in its bottom part (`kb.key(L)` + `kbX/kbY` locate a key). Used in 013 |
| render.py extras | `--workers N`, `--stills 12.5:r14,30:r27` | `--workers` renders N chunks in parallel browser processes and concatenates them losslessly (use 6 for a 3-minute long-form). `t:label` stills print time + label under each thumb and also write `contact.jpg` (landscape thumbs are 480x270) |

`waves(..., {spread: 360})` now draws full rings (fixed: it used to draw nothing at 360).
Icons (027): seat (car seat, side view), horn (air horn + 2 sound arcs). SFX (027): `buzz` now takes a length param in s (`sfx('buzz', t, g, 1.8)`; default .45): a road-rumble / growl bed. Icons (015): tv, webcam, satellite, barcode. Icons (014): sensor, cpu, wire ("no electronics" trio). SFX (014): `slurp` (wet reverse suck), `pour` (fuel hiss, param = length s, chain for a bed), `glug` (two low bubbles). `hudSpeed` fmt `'2'` = money with two decimals (`{pre: '$', unit: '', fmt: '2'}`).
Icons added: wifi, bolt, lock, bank, battery, signal (cell bars), plane. Gradients added: `G.accent`, `G.lime`. Icons (002): globe, cloud, key, envelope, speaker, bell, gear, shield, search, radar. Icons (004): laptop. Icons (005): shoe, racket. Icons (006): calendar, contact, folder, bookmark, moon, renew, scissors. Icons (010): link (two chain links: tied to, linked). SFX (006): `snip` (scissors: two clicks + a tiny swoosh). SFX (long-form 002): `pad` (soft music-bed chord with a slow swell, param = root Hz, ~2.6 s): end screens / silent cards, chain one every ~2.4 s. Icons (long-form 002): coins. SFX (005): `scratch` (record scratch), `heart` (lub-dub). `G.steel` (grey chip). `icInk(IC.x)` = same icon with an ink stroke for light chips (`G.lime`, white tiles). Colours: `ACCENT #FF6B2C`, `LIME`, `CREAM`.

## 3D layer (world3d.js, first used in 011)
A low-poly Three.js night world (r160, vendored in `studio/engine/three/`) drawn on a WebGL canvas `#w3` behind `#stage`, so the host, captions and 2D overlays sit on top. render.py runs it on SwiftShader (about 0.35-0.5 s per frame; the first frame of each new scene is slower while shaders compile).
- Load it with `preload: async () => { W3 = await (await import('./world3d.js')).create({fog, exposure, bloom, bloomThreshold, ambient, moon}) }`, build the world in `setup()`, drive it with `W3.on(t => ...)` updaters, and end setup with `items.push(t => W3.render(t))`.
- **Everything is a pure function of t** (no clocks; `W3.rnd` is seeded). Car paths, cameras and effects are functions of t, so stills, render workers and the loop all agree.
- **Camera work happens in 3D.** The 2D `punch`/`camKey`/`dive`/`camRot`/`whip` move only `#stage` (the host + overlays). Use `W3.shots(t => ({p, l, fov, roll}))` with one function per scene and hard cuts at scene changes (pick the scene by t), plus `W3.punch`/`W3.shake`. For a whip feel use `sfx('whip', t - .16)` only. **From 026: replace the hard cuts with `W3.whips` / `W3.dissolves` (see "3D v2" below).** Set `beats: [0, 9999]` so the 2D push doesn't drift the host.
- **Fog per scene** (`W3.fog(d)` in an updater): ~.011 on the road, .002-.0008 for high aerials, .02-.035 to hide everything behind small side sets (a hallway, an office) placed 250 m off the road.
- Lights cost time on every pixel: keep side-set lights in groups and switch `visible` per scene.

| Builder | Signature | What it does |
| --- | --- | --- |
| scenery | `W3.sky({top, horizon, moon})`, `W3.land({avoid: [[x, z, r]]})`, `W3.forest({x0, x1, z0, z1, n, clear, avoid: [[x0, x1, z0, z1]]})`, `W3.highway({z0, z1, lanes, barrier})` → `W3.road.x(i)` | Gradient sky dome + stars + moon (follows the camera), hills kept off side sets, instanced pines, divided motorway (lane 0 at x 2.85) with a concrete barrier |
| `W3.yellowCam` | `yellowCam(z, {x, armTo, h, tilt, scale})` → `{group, head, lens, parts: {lens, leds, board, top}, setIR(k, lit), xray(k)}` | UK yellow pole camera facing +z: pole, arm, head with hood, textured lens, 12-LED IR ring. `setIR` = LED glow (lit = how many). `xray(k)` scans the housing away with a clipping plane + lime scan ring, revealing barrel, LED board, green PCB + chip, cable |
| `W3.cones` | `cones({x, z0, z1, step, lampEvery, period})` | Instanced traffic cones with blinking amber lamps. Set `period` so the video length is a whole number of blinks (clean loop) |
| `W3.limitSign` / `W3.signPlate` | `limitSign(n, pos, {size, h})`, `signPlate(text, pos, {w, h, glyph})` | UK red-ring limit sign; white sub-plate ("AVERAGE SPEED CHECK" + camera glyph) |
| `W3.car` | `car({color, emissive, plate, light, rearBg})` → `{group, setBrake, setLights(k, glare), setPlateGlow, setPlateText, plateChar(i), plateCenter()}` | Low-poly sedan facing -z. `light: true` adds a headlight spot + red brake glow (hero car only). Plates use a condensed plate face (0 and O look alike); `plateChar(i)` = world point of character i for per-character boxes. `glare` dims the lamps for telephoto plate shots |
| `W3.beam` | `beam({color, radius, spot, light})` → `{set(op, from, to, rad)}` | IR cone (edge-glow shader, brighter toward the target) + glowing pool on the road + optional tint light |
| `W3.ghost` | `ghost(group, {color, opacity})` → `{set(op)}` | Wireframe copy (edges, no fog) of any group, original hidden: "no police car" |
| `W3.toScreen` | `toScreen(vec3, t)` → `{x, y, behind}` | World point to stage px at time t (runs that frame's updaters + camera, cached). Anchor labels, strikes and boxes on 3D things |
| `W3.snapshot` | `snapshot(t, pos, look, fov, w, h)` → dataURL | Still of time t from any camera. Call it in `setup()` (polaroids) so every render worker gets identical pixels |
| `W3.punch` / `W3.shake` | `punch(t, amt)`, `shake(t, metres, dur)` | 3D camera hit: fov squeeze / position jitter |
| `W3.isoCity` (015) | `isoCity({x0, x1, z0, z1, pitch: 10, avoid: [[x, z, r]], colors})` → `{group, blocks, wave(t0, [x, z], speed, color, {dur, rise}), glow(i, k, color)}` | Isometric night city: instanced dark-teal blocks (seeded heights, window texture) on a street grid with lane dashes, one LineSegments of block edges + additive roof caps. `wave` lights edges + roofs ring by ring ("100 million homes"). Runs its own updater. Use `avoid` to keep lots (and the camera side of a house) clear |
| `W3.glassHouse` (015) | `glassHouse({pos, w: 9, d: 7, h: 3.4, roof: 6, color, person, edge: 1.5, poolOp})` → `{group, parts: {tv, router, routerFace, couch, door, roof, phone, center, bowl}, setScreen(mode, k), setGlow(k), setRoof(v), setSlump(k), fadePerson(k), popcorn, leds(t), person}` | ref01's glowing wireframe cutaway house (neon bars, faint back walls, floor glow), couch, wall TV, router on a shelf, phone. `setScreen('off' / 'play' (k = t) / 'lock' (k 0..1))`, the lock art = `paintLockCard`. `setRoof(false)` for top-down room shots. Mint is much brighter in bloom than orange: use `edge: 1.0, poolOp: .2` for mint |
| `W3.hotel` (015) | `hotel({pos, w, d, h: 26, color, youColor})` → `{group, room, you, tv, setScreen, rise(k), setGlow(k), parts: {tv(), bed(), suitcase(), you(), router(), room(), top(), phone()}}` | Striped tower with one glass room sticking out of its +z face (bed, suitcase, TV, router, seated violet "you" with a phone). parts are functions (the tower rises: `rise(k)` scales y from the ground) |
| `W3.trail` (015) | `trail([[x, z], ...], {color, width: .4, dashed, dots: 4, speed, dot, dotGain})` → `{set(op, progress, t), at(u), total}` | The 3D `flow()`: glowing street strip + soft halo + travelling dots, drawn on with `progress`. For a seamless loop pick `speed` so END·speed·20/total is a whole number (015 `loopSp`) |
| `W3.dome` (015) | `dome(center, r, color, {shellOp, wireOp, wire})` → `{set(k, t), pulse(t0)}` | Translucent hemisphere + 3 wire arcs + floor ring; `pulse` sends a ring up over it. "Netflix Household" |
| `W3._tv` / `W3._figure` / `W3.bar` (015) | `_tv(parent, pos, {w})`, `_figure(parent, pos, {color})` → `{setSlump, fade, head()}`, `bar(a, b, r, mat)` | Building blocks of the above: canvas-screen TV, low-poly seated person, thick neon edge between two points |
| `W3.prepare` / `W3.render` | `prepare(t)`, `render(t)` | Run updaters + camera for t (cached) / draw the frame |

### 3D v2: whips, dissolves, motion blur, real look (2026-11-11, first used in 026)
Ported (MIT) from the claude-animated-shorts cartoon-3d pipeline; techniques only, the host's look stays the host's. **All opt-in:** an episode that doesn't call them renders pixel-identical (024 checked). For new 3D episodes: **no hard cuts.** Inside one place, change shots with a whip; between places, dissolve. Every hold creeps (a slow push-in), so QA never sees a freeze.
```js
preload: async () => { W3 = await (await import('./world3d.js')).create({look: 'real', dof: true, textures: ['assets/backdrop.png'],
  sun: {az: 35, el: 45, intensity: 1.8, size: 30}, fog: .02, sky: '#0b1222', exposure: 1.1, bloom: .4, bloomThreshold: .85}); },
// setup():
const sceneAt = t => {...};                                        // your scene table, as in 024/025
W3.shots(t => sceneAt(W3.st(t)).cam(t));                            // W3.st(t) picks the scene (dissolves keep both sides live)
W3.on(t => {const s = sceneAt(W3.st(t)); STREET.visible = s.place === 'street'; ...});   // animate with t, choose with W3.st(t)
W3.whips([Ls(3), wd(6, 'chip')]);                                  // same-place shot changes: 10-frame camera travel + 6-sub-frame blur
W3.dissolves([Ls(5), Ls(11)]);                                      // place changes: 9-frame cross-fade
W3.dof(t => sceneAt(W3.st(t)).dof);                                // per scene {cInf: 12, focus: hero.position} or null (sharp)
STREET.add(W3.backdrop('assets/backdrop.png', {pos: [0, 10, -45], w: 70}));   // painted far plane behind real props
```

| Builder | Signature | Use |
| --- | --- | --- |
| `W3.whips` | `whips([t \| [t, frames], ...], {frames: 10, blur: 6})` | At each scene change t the camera travels from the outgoing shot's framing (t - 5 f) to the incoming one's (t + 5 f), smootherstep, with sub-frame motion blur. Only within one place (same set visible on both sides). One `sfx('whoosh', t - .1)` per whip |
| `W3.dissolves` | `dissolves([t \| [t, frames], ...], {frames: 9})` | Cross-fade of the two worlds over 8-10 frames centred on t, for place changes. Pick scenes with `W3.st(t)` and both worlds stay live; without it each side holds its cut frame while it fades |
| `W3.st` | `st(t)` → t | Scene clock: use it only to CHOOSE the scene (`sceneAt(W3.st(t))`), in both the updaters and the shots function |
| `W3.blur` | `blur(t0, t1, subs = 4)` | Motion blur on any fast span (spin, crash zoom). Costs `subs` renders per frame |
| `create` look options | `look: 'real'`, `shadows: 'soft' \| 'hard' \| 'vsm'`, `dof: true \| {maxCoC: 24, half: true, near: false}`, `env`, `sun`, `textures: [...]` | `look: 'real'` = smooth shading (`W3.mat` drops flatShading, roughness .55), a generated soft-light environment (reflections + fill), a shadow-casting sun, softer hemi/key, no moon. Old palette + fog + bloom options still apply. `shadows` alone works on the old look too |
| `W3.sun` | `sun({az: 35, el: 50, color, intensity: 1.6, size: 40, mapSize: 2048, center, bias, normalBias})` → `{light, set(o)}` | World-fixed key light (az 0 = toward -z, 90 = +x) casting the soft shadows. Its shadow box (`size` m) follows the camera's look point (or `center`), texel-snapped so shadows don't swim. Per place: `sun.set({az, el, size})` in an updater. Tight `size` = sharper shadows |
| `W3.shadowify` / `W3.blob` | `shadowify(group)`, `blob(pos, r, {opacity: .45})` | Every lit mesh casts + receives automatically on the first render; call `shadowify` for things added later, `userData.noShadow = true` to exclude. `blob` = soft round contact shadow under a prop |
| `W3.env` | `env({top, horizon, ground, intensity: 1, boxes: [[[dx, dy, dz], size, color, power]]})` | Image-based soft light from a generated gradient room with soft-box panels (PMREM). Night default: navy dome + a cool soft box above-front |
| `W3.dof` | `dof({cInf, focus, maxCoC} \| t => ({...}) \| null)` | Lens blur (needs `create({dof: true})`). `cInf` = blur radius in px at 1080x1920 for things at infinity: close-ups 12-16, mediums 8-12, wides 0. `focus` = world point / Vector3 / metres, default = the camera's look point. Half-res gather + full-res composite: in-focus edges stay crisp. Off (0 / null) costs nothing |
| `W3.load` / `W3.tex` / `W3.backdrop` | `load([...urls])` (or `create({textures})`); `backdrop(src, {pos, w, h, rotY, lookAt} \| {mode: 'cylinder', center, radius: 80, arc: 120, yaw, y} \| {mode: 'screen', parallax: .04}, {tint, opacity, alpha, fog, lit})` | Painted image from `assets/` behind real 3D props. `plane` = a far wall; `cylinder` = a panorama around a place (parallax as the camera moves); `screen` = fills the frame behind everything (painted sky). Unlit and not tone-mapped (colours as painted), so keep painted whites under ~85 % or raise `bloomThreshold`. Generate backdrops as the host's own art (brand/IMAGE_PROMPTS.md style) or use licensed images logged in CREDITS.md |

- **Render cost (SwiftShader):** `look: 'real'` + soft shadows about +25 % per frame; DOF about the same again; each blurred whip frame = 6 renders and each dissolve frame = 2 (about 11 + 9 frames per transition). Preview with `--blur 0`.
- **Commands:** `render.py episodes/<ep> --stills ... --blur 0` (fast previews without motion blur), `--blur 8` (more sub-frames for the final). After every final render: `.venv/bin/python studio/tools/short_qa.py episodes/<ep>/renders/final.mp4` → `renders/qa/report.md` (FAIL: black frames, one-frame glitches, loudness off -14 ±1; WARN: frozen ≥ 12 f, dead stretch > 2 s, silent gaps/seconds, clicks, clipping, true peak > -1 dBTP, length outside 35-45 s; INFO: hard cuts). `--sheets` adds 2 s contact sheets; `--planned 4.1-4.4` ignores a planned flash. Exit code 1 on FAIL.

**HUD kit for 3D episodes (engine.js, fixed UI layer, ref01 look):**

| Builder | Signature | Use |
| --- | --- | --- |
| captions `style: 'pill'` | `captions: {style: 'pill', y, x, size: 44, max: 26, words: 5, bg, dim, shadow}` (014 phone-legibility setting: size 50, bg .78, dim .6, shadow .6) + `EPISODE.capKeys = {line: 'word'}` | Small white DM caption on a faint dark pill, words not yet spoken dimmed, one key word per line underlined in lime as it is spoken. Keep it clear of the host's head (011: x 590, y 1452 with the host at scale .3, feet (150, 1800)) |
| `hudPill` | `hudPill([[t, 'TEXT', dotColor], [t, null]], {y: 225})` | Top-centre mono pill with a glowing dot: the scene's anchor ("● AVERAGE SPEED CHECK", "● CAM 1 · INFRARED") |
| `tagLine` | **Don't use (user, 2026-10-26).** | Tiny grey disclaimer under the captions ("ILLUSTRATION · SIMPLIFIED", "NOT TO SCALE", "RECREATED"). The user found it meaningless clutter: never add it to a new episode. Kept in the engine only so old episodes still render. |
| `hudSpeed` | `hudSpeed([[t, value, note, {pre, unit, bar, noteColor, roll, fmt}], [t, null]], {x: 60, y: 1260, size})` | Bottom-left readout: coloured bar, big number rolling between keys, unit, grey note. `fmt: 'time'` for m:ss, `'1'` for one decimal; a second instance at y 1160 for TRIP / AVERAGE |
| `viewfinder` | `viewfinder(t0, t1, 'CAM 1 · INFRARED', '23:41:07', {gray, box})` | Four corner brackets, blinking REC dot, label + clock; turns `#w3` grayscale meanwhile (camera's-eye view) |
| `stopwatch` | `stopwatch(x, y, r, t0, t1, [[t, seconds], ...], {color, label})` | Dial with crown, sweeping lime hand + swept wedge, mono m:ss readout |
| `polaroid` | `polaroid(src, caption, w, {parent, aspect})` → el (`el.tick` = green tick badge) | Instant photo of a `W3.snapshot`; animate with `pop()` |
| `label3` | `label3(t0, t1, text, t => [x, y], {off: [dx, dy], color, light})` | Reference-style part label: small dark mono pill with a coloured square and a thin white leader to a moving target (use `W3.toScreen`) |
| `matchBar` (015) | `matchBar([[t, {l, lc, op: '≠' \| '=' \| null, oc, r \| null, rc, check}], [t, null]], {y: 200, pulse: [t, ...]})` | ref01's chip bar, the host style: dark panel x 60-1020, key glyph + label each side, mono operator pill in the middle, empty slots dimmed. The viewer's anchor in a "does it match?" story. Never at the same time as the frame-0 hook band |
| `DEV.router` (015) | `DEV.router(w, h)` → `{outer, inner, parts}` | Toy home router (cream shell, graphite face, LED row, 2 antennas, no logo). `inner`: teal PCB with 3 inbound lanes, funnel, stamp pad, ONE exit pipe, a stamp `arm` (translateY it to slam; `head` = lime block). parts: lane1..3, stampPt, exit, hinge, funnel. Pair with `xray()` |
| `DEV.envelope` (015) | `DEV.envelope(w, {from, color, icon, iconBg, tag, houseFill})` → `{html, h: .62w, setFrom(el, text, color)}` | Paper envelope: flap, stamp square, FROM block (house icon + mono return address, `data-part` from / addr / house), optional device tag. The "return address = public IP" object. Use only reserved documentation IPs (203.0.113.x, 198.51.100.x) |
| `lockCard` / `paintLockCard` (015) | `lockCard(w, {lines})` → html (h .56w); `paintLockCard(ctx, w, h)` | The host-styled "NOT PART OF / THIS HOUSEHOLD" card (dark teal, accent orange border, lock chip, cream DM 800). A paraphrase, never an app's real screen, no logo on it. The canvas painter is on `globalThis` so 3D TVs draw the same card |
| `chapters` (024) | `chapters([[t, '01 RUSH HOUR'], ..., [t, null]], {x: 64, y: 232, n, color: '#3fd8ff', w: 1000, size: 34})` | ref01 chapter marker: top-left glowing diamond, mono label typed on, a progress rail with n ticks and a pill knob that slides to the current chapter (tick in the sound map yourself; autoSfx adds one) |
| `infoCard` (024) | `infoCard(t0, t1, title, sub, [x, y] \| t => [x, y], {size: 64, sub: 26, dark, accent, w, rot})` → el | Floating label card: big DM title + small mono subline, frosted pale (default) or dark glass (`dark`); springs in, floats, fades. Update `el.firstElementChild.firstElementChild.textContent` per frame for a rolling number (024 balance) |
| captions pill extras (024) | `captions: {style: 'pill', keyColor: '#3fd8ff', bgRGB: '9,13,24', border: '1.5px solid ...', radius: 16}` | `keyColor` turns the `capKeys` word that colour when spoken (ref01 look) instead of the lime underline |
| `keyGlyph` (015) | `keyGlyph(color, size)` → svg | Small key glyph (matchBar, key tags) |

### Sound design (since the recorded kit, 2026-10-26)
- **`autoSfx: false` on every new episode.** The builders' automatic sounds (a click on every pose change, a boing or swoosh on every the host move) were made for the old quiet synth beeps. With recorded samples they sound random (ep 017 v3: 23 auto clicks, plus 6 sounds in 1.5 s around the dive). Write a deliberate sound map instead.
- **Every sound must match something you can SEE, and its meaning must fit:** a door slam = thud, a note grabbed = soft tick, a stamp = stamp, a reveal = pop, cash out = cash, the act 2 turn = mystery. Never zap on something that isn't electric, never boing on something that isn't bouncing.
- **One sound per event and about one accent per 1-1.5 s.** Never two sounds within 0.3 s, except a whoosh that lands into a thud.
- **The host's moves are silent.** The dive gets at most one soft whoosh into the inside shot.
- **Never the `shrink` sound** (user, 2026-11-12: remove it from the whole project). engine.js drops it in `sfx()` (`SFX_BANNED`), so dives, the host moves and old sound maps stay silent where it used to play. Add other banned sounds to that set.
- **Headlines:** one soft swoosh when a NEW headline lands, not on every word change.
- **Stings** (mystery, fail, cash) at most once each per video, only on real story turns.
- The renderer ducks all SFX under the voice; still keep them out of the loudest word of each line.

## Retention rules (every episode)
0. **No disclaimer lines** ("ILLUSTRATION · SIMPLIFIED", "RECREATED · NOT TO SCALE"): the user finds them meaningless; never use `tagLine` in new episodes.
0. **Simple first (user strategy, 2026-10-26).** One "aha" per video, at most 3 steps, one stakes beat, one tip, max 4-5 facts. Everyday words in the voice AND on screen: labels say SECRET BOX, not REJECT BIN. Hook ≤ 12 everyday words naming a thing the viewer owns or does plus a contradiction, clear to a 12-year-old (studio/HOOKS.md). The big idea is said 3 times. Model: ep 017 v3.
1. **Frame 0 is already moving.** Start the first headline at t = -0.35 and objects at t = -0.3, host `enter: -.8`. No fade from empty.
2. **Hooks follow studio/HOOKS.md (top priority from 2026-10-27):** the formula, the 0-5 s shot plan (close-up action filling ≥ 60% of the frame, a change every ≤ 0.7 s, a ≤ 6-word problem headline, the first camera move by 4.5 s) and the 12-point checklist. **Hook in the first 2 s, with stakes:** frame 0 shows the most surprising image of the video, and line 1 has fear, money, privacy or an impossible-sounding fact in it ("Someone can't empty your account by walking past you"). Rotate hook types (fear · impossible · "you've been doing it wrong" · direct question · myth) and never use the same opening shape two episodes in a row; "Your ___ …" ran 9 episodes straight and became predictable. Then an open loop you pay off later.
3. **Something changes every 1-1.5 s:** a new word, a pose, a punch, an object, a reaction. Never hold a static frame for more than 2 s.
4. **One signature "inside" moment per video:** `dive` into the device, tiny the host (scale .3) inside, then an `xray` reveal.
5. **Show progress** with `steps` only when the steps ARE the story (004's four-step check). Never use them for a settings tutorial tacked on at the end.
6. **The host reacts once per scene** (`react`, `expr`, pose), so he feels alive and not like a sticker.
7. **End on a punchline, not a tutorial:** the last 5 s land one sharp line that flips or sharpens the hook ("The tap isn't the scary part. The guy watching you type your PIN is."), then a one-line save or comment ask, then the loop back into frame 0. No menu paths or settings walkthroughs in the last third: Instagram avg watch is 17-19 s on 50-55 s videos, so viewers leave before a tail tutorial starts (eps 007-010: 0.13-0.35% saves).
8. **Length: 35-45 s, one master for all three platforms.** Hook 0-5 s, aha by about 20-25 s, punchline by 40 s; no second act. Never pad. (TikTok's Creator Rewards only pays for videos over 60 s, and only from 10K followers, so short wins while you grow.)
9. **Clone a proven format, not just the topic:** for every episode, pick the single best reference video and mirror its shot order and pacing, but NOT its visual look (ep 015 cloned a same-topic reel's look and Instagram barely showed it; visuals stay the host house style) (copying a winner's structure almost 1:1 beat every episode that only took the topic). The host's character, voice and lines stay ours.

## Images (assets)
Files in the episode's `assets/` folder are available to the engine as `assets/<file>` (credits in `assets/CREDITS.md`).
- `img(file, width, {round, shadow})` → element; animate with `pop(el, x, y, t0, t1)`. Product shots, screenshots, photos.
- `logo(file, size, {fill, bg})` → a logo on a glossy white tile, same family as `chip()`. Never recolour, crop or distort a logo.

## Changing a finished episode
Edit `talk` and the matching scene in `setup()`, regenerate only the changed lines (`tts.py --only N`) and re-render. Shots stretch to the new clip lengths automatically, so other scenes keep their sync.

## Voice
Local Kokoro, settings in `voice/VOICE.json`, guide in `voice/VOICE_GUIDE.md`. One clip per talk line (`studio/tools/tts.py`), already trimmed and level-matched; render.py mixes SFX under the voice and normalises the final to -14 LUFS.

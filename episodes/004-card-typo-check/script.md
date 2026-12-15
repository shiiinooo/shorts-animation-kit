# 004: How a website catches a card typo without asking your bank, script

Mirrors a top-performing reference reel: same story, beat order, worked example (4539 1488 0343 6467 → 80; typo 0**3**43 → 0**8**43 → 85), panels and pacing, in the host's own words. Voice: ElevenLabs Liam, one continuous take. The host is the teacher: small (about a quarter of the frame width) next to the content, pointing at the tile being talked about. He never covers the digits. Subtitles only. The step headings ("Step 1: Double" etc.) are on-screen labels, as in the reference, not big headlines repeating the voice. Persistent pill bar from line 6 on: `Double · Add digits · Total · Ends in 0`, each pill ticks when its step is done (as in the reference).

Times assume about 3.2 words/s like the reference, with short holds on the step labels.

| # | Time (s) | Spoken line | On screen (reference frame → the host version) |
| --- | --- | --- | --- |
| 1 | 0.0-3.2 | Get one digit of your card wrong, and the site knows instantly, | (ref f01-f05) Frame 0 is already moving: a checkout window "shop.example/checkout · Running shoes $49.99". The card number types itself, 4539 1488 0**8**… The field goes red with "⚠ Invalid card number" and Pay greys out. The host small, bottom left, `oops`, pointing at the red 8. |
| 2 | 3.2-4.8 | without even asking your bank. | (ref f05) Under the checkout: laptop icon - - - - bank icon, dashed line. A red ✕ lands on the line and a chip reads "0 requests sent to the bank". The host `point`s at the ✕. |
| 3 | 4.9-5.7 | But how? | (ref f07) The checkout fades back. "But **how**?" with "how" boxed in accent colour. The host `think`, react `?`. |
| 4 | 6.0-8.6 | Your card's last digit is the check digit. | (ref f09) A generic dark card (**no Visa logo**: "MY BANK", 4539 1488 0343 6467, 11/27). Label "The check digit". **Dive + x-ray moment:** the host `guide` shrinks onto the card and taps the final **7**, which glows yellow. |
| 5 | 8.8-12.4 | It's picked so the whole number passes a tiny math test. | (ref f12) The card slides down small. The number pops out into a 2×8 grid of tiles, last tile **7** in yellow. Label "A simple **math test**", sub "the whole number has to pass it". The host (back to small, beside the grid) `present`. |
| 6 | 12.8-17.2 | Step one. Skip the last digit, double every other one, going left. | (ref sheet panel 4) Pill bar appears with "Double" active. Label "Step 1: Double", sub "Skip the last digit. Double every second one, moving left." The 7 greys out with "SKIP". "×2" pops above positions 15, 13, 11 … 1, right to left, and those tiles go purple. The host `explain`, finger sweeping right → left. |
| 7 | 17.5-20.8 | Step two. Two-digit answer? Add those digits together. | (ref panels 5-6) Pill "Add digits" active. Label "Step 2: **Add digits**", sub "Two-digit result? Add the two digits together." Results appear under the tiles: 8, 6, 2, **16**, 0, 8, **12**, **12**. The 16 and both 12s flash orange. The host `point`s at the 16. |
| 8 | 21.0-23.8 | So sixteen becomes one plus six: seven. | (ref panel 6) A callout box shows "16" → "1 + 6" → **7**. The 16 under the 8 tile flips to a teal 7, then both 12s flip to 3. The host `present`. |
| 9 | 24.1-25.9 | Step three. Add up every digit. | (ref panel 7) Pill "Total" active. Label "Step 3: Total", sub "Add up all 16 digits." The result row lights tile by tile, and a sum box fills "8+5+6+9+2+4+7+8+0+3+8+3+3+4+3+7" with a counter ticking up. The host `explain`. |
| 10 | 26.0-27.4 | Here, that's eighty. | (ref sheet row 2 panel 1) Counter lands on a big **80**. The host `point`s at it. |
| 11 | 27.8-31.4 | Step four. It ends in zero, so the number checks out. | (ref "Step 4: Ends in 0") Pill "Ends in 0" active. Label "Step 4: Ends in 0", sub "Ends in zero = passes the check". The 0 of 80 pulses green ✓. The host `celebrate` (small hop). |
| 12 | 31.8-33.4 | Now change just one digit. | (ref f34) Label "Change **one** number", sub "This 3 becomes an 8". The 2nd tile of row 2 (position 10, the "3" of 0343) rolls 3 → 8 and turns red. The host `peek`, pointing at it. |
| 13 | 33.7-35.5 | The total jumps to eighty-five. | (ref f36) The sum string updates (…+0+**8**+8+…) and the counter climbs 80 → **85**. The box border turns red with ✕. Label "**Invalid**", sub "85 doesn't end in zero". The host `oops`. |
| 14 | 35.8-39.4 | No zero at the end, so the site knows it's a typo. | Quick callback to the hook: the checkout field "4539 1488 0**8**43 6467" with "⚠ Invalid card number" slides in beside the 85 ✕. Laptop - - ✕ - - bank in a small inset. The host `present`. |
| 15 | 39.7-41.2 | That's the Luhn algorithm. | (ref sheet row 2 panel 4) The generic card centred. Label "The **Luhn** algorithm" with "Luhn" boxed. The host `point`. |
| 16 | 41.4-45.0 | Born at IBM in the 1950s, still on almost every card. | (ref panel 5) Same card, sub "IBM · 1950s · on almost every card today". Recap chip: "Double · Add digits · Total · Ends in 0". The host `explain`. (No IBM logo needed. If used, it must be unaltered and credited.) |
| 17 | 45.3-47.4 | Try it on your own card, and save this. | (ref last panel) Label "Save **this**", sub "Try it on your own card". Small card plus a "🔖 SAVE THIS" tag. The host `present`, holding the bookmark tag. |
| 18 | 47.5-49.4 | Just never post your number in the comments. | A speech-bubble comment with a card number blurred and struck through in red, chip "keep it to yourself". The host `peek`, finger to lips. |
| 19 | 49.6-51.1 | Did yours land on zero? | Comment-style bubble "Did yours land on 0?" with a big **0**. The host `present`, waving. Loop: the checkout window slides back in with the cursor blinking in the empty card field, ready to type frame 0 again. |

## Length and credits
- **19 lines, 144 words.** At the reference's measured pace (about 3.2 wps plus label holds) that's **about 50-51 s**. The house Kokoro formula (144 × 0.34 + 19 × 0.35) gives 56 s, but Liam reads faster than Kokoro. Use the reference pace.
- Producer edit (done): "Now you know what's inside." is cut from line 19, which now ends on "Did yours land on zero?" (about 1.5 s saved, ~50 s total). If it still runs long, make line 17 just "Try it on your own card."
- **Narration character count:** about **772 characters** (lines plus spaces between them). With "nineteen-fifties" written out it's about **783**. One take of Liam is about 0.8K credits per generation. Budget about 2.5K for 3 takes.

## Pronunciation / TTS notes (ElevenLabs Liam)
- **Luhn** → "loon". Type `Loon` in the TTS text. Captions stay "Luhn".
- **1950s** → type `nineteen-fifties`. Captions show "1950s".
- **IBM** → letters "I B M". Liam handles it fine. Test once.
- Numbers in the voice are already written as words (sixteen, eighty, eighty-five, zero). Captions can show digits.
- No Kokoro entries are needed for this episode. If it's ever re-voiced with Kokoro, add `Luhn → loon` to `voice/pronunciations.json`.

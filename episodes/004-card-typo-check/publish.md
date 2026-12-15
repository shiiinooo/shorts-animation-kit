# 004 Publishing pack: How a website catches a card typo without asking your bank

Video: `renders/final.mp4` (51.7 s, -14 LUFS, one ElevenLabs take) · Cover: frame at 40.5 s, or a generated thumbnail (brand/CHARACTER_PROMPTS.md "Thumbnail")
Search phrase: **how does a website know my card number is wrong** (variants: luhn algorithm explained, credit card check digit, invalid card number)

## Modeled on
| Reference | Platform | Views | Outlier | Title / first line | Top hashtags |
| --- | --- | --- | --- | --- | --- |
| ref01 (a tech-explainer reel) | Instagram Reels | ~350K in 2 days | ~2× the creator's normal | A question about catching a card typo instantly, without the bank, + 2 emoji | #TechFacts #LuhnAlgorithm #CyberSecurity |

What we take from it (the formula, not the words): a question-shaped first line built on the everyday moment ("typo in your card number" + "without your bank"), 1-2 emoji at the end of the hook, the steps as one short value line, a "save this" call to action, and 3-4 hashtags: one broad category tag, one topic tag, one adjacent tag. What we change: our own wording, our comment question ("Did yours land on 0?"), a safety line, and the "typo check, not security" fact the reference leaves out. #CyberSecurity is swapped for a more accurate topic tag: Luhn isn't security, and the caption says so.

## YouTube Shorts
**Title** (best first)
1. How Does a Website Know Your Card Number Is Wrong? 💳
2. The Luhn Algorithm: Why One Card Typo Gets Caught Instantly

**Description**
```
Mistype one digit of your card number and the checkout turns red, before anything reaches your bank. The site runs the Luhn check right in your browser: skip the last digit, double every second digit going left, add up all the digits, and the total has to end in 0.
It only catches typos. Passing the test doesn't mean a card is real.

Did yours land on 0? Tell me below, but never post your card number 👇

Sources: Scientific American; ISO/IEC 7812-1; US Patent 2,950,048 (H. P. Luhn, IBM).
#techfacts #luhnalgorithm #creditcard
```

**Tags**
```
how does a website know my card number is wrong, luhn algorithm, luhn algorithm explained, credit card check digit, invalid card number, card number typo, check digit, how credit card numbers work, credit card number validation, mod 10 algorithm, luhn check, credit card math, how checkout works, tech facts, how it works
```

**Pinned comment**
```
Quick safety note: do the math on paper or in your head, and never type your real card number in a comment (or anywhere you didn't mean to pay). Passing the Luhn test only means the number is well-formed, not that it's a real card 🔒
```

## TikTok
**Caption** (≤ 150 characters)
```
Get one card digit wrong and the site knows instantly, without your bank 💳 Did yours land on 0? #techfacts #luhnalgorithm #creditcard #techtok
```

## Instagram Reels
**Caption**
```
How does a website catch a typo in your card number without asking your bank? 💳
The last digit is a check digit: double every second digit, add them all up, and the total must end in 0.
It's a 1950s IBM typo check, not security. Passing doesn't mean the card is real.
Did yours land on 0? 👇 (Never post your number!)

💾 Save this for later.

#techfacts #luhnalgorithm #creditcard
```
**Cover frame:** 40.5 s (the card with "The Luhn algorithm", the host pointing). The heading, card and host all sit inside the centre 3:4 grid crop Instagram shows on the profile.

## Hashtags
- YouTube: exactly 3 in the description (they show above the title). The title and the first description line carry the search phrase; tags matter little.
- TikTok: 4-5 specific topic and community tags. Never #fyp / #viral.
- Instagram: 0-3. Most outlier reels use few or none; the keyword-rich first line is what gets found.
- Each tag needs evidence: it's used by well-performing posts on THAT platform for this topic (search the platform for the topic and look at the top posts). #cybersecurity was dropped on purpose: inaccurate for a typo check.

## Thumbnail
- **Reference cover:** the reel's default frame: the dark navy card centred on a white grid, the bold black condensed heading above with the keyword in a box, no face, no extra text. Calm, high contrast, readable at grid size.
- **Ours:** the same job with the host: the card, the heading "The Luhn algorithm" with "Luhn" boxed, the host bottom-left pointing up at the card. Use frame 40.5 s, or generate one ("ONE TYPO / and the site knows", the host pointing at a card with one red digit) with the Thumbnail prompt. If you want the VISA wordmark on it, composite the real card from `assets/` over the generated one instead of asking the image model for a logo.

## Credits
No on-screen or description credit is legally required (see assets/CREDITS.md). Visa appears only to identify the kind of card (nominative use, approved white colourway, unaltered). Nothing says or implies that Visa endorses the video.

## What I'd tweak next time
Hold the inside-the-card moment a beat longer. With a fast read, the dive into the 7 lasts under a second; a 0.3 s pause after "last digit" in the voice would let it land.

## Posting checklist
- [ ] Upload the same `renders/final.mp4` to YouTube Shorts, TikTok and Instagram Reels.
- [ ] Paste each platform's title or caption and hashtags above; add the YouTube tags and pin the comment.
- [ ] Set the cover (frame 40.5 s or the generated thumbnail).
- [ ] Note the three post URLs and, after 48 h, the views, likes and saves, so the next pack can learn from what worked.

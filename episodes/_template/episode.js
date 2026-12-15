// EPISODE NNN: "<title>". See studio/STYLE.md and the reference episodes/004-card-typo-check/episode.js.
// Voice: ElevenLabs one take (vo/full.mp3) -> `align.py <ep> --write` fills talk with real line + word times;
//        Kokoro (vo/seg01.wav ...) -> render.py stretches each shot to its clip. Key every animation to Ls/Le/W below.
const EPISODE = {
  title: '<title>', duration: 40,
  autoSfx: false,                               // hand-made sound map only (STYLE.md "Sound design")
  beats: [0, 40],                               // scene-change times (camera push resets each beat)
  host: {feetX: 170, y: 1060, scale: .42, enter: -.8},
  talk: [
    [0.00, 2.40, "Hook line."],
    [2.70, 3.40, "But how?"],
  ],
  poses: [],                                    // [start, end, 'point'|'present'|'explain'|'think'|'shrug'|'oops'|'celebrate'|'guide'|'peek']
  expr: [],                                     // [start, end, 'w'|'h'|'s'|'x'|'z']
  react: [],                                    // [t, '!'|'?'|'!?'|'lines'|'sweat'|'idea', dur]
  moves: [],                                    // [t, feetX, feetY, scale, dur, 'hop'|'slide']
  look: [],                                     // [t0, t1, dx, dy]
  setup() {
    // ---------- timing helpers: line start/end, and the moment a word is spoken ----------
    const T = EPISODE.talk, Ls = i => T[i-1][0], Le = i => T[i-1][1];
    const W = (li, word, n = 0) => {const [s, e, txt, wts] = T[li-1]; const ws = txt.replace(/\s+/g, ' ').trim().split(' ');
      const v = ws.map(w => w.replace(/[^\w']/g, '').length + 1.6), tot = v.reduce((a, b) => a + b, 0); let acc = s, k = 0;
      const real = Array.isArray(wts) && wts.length === ws.length;
      for (let i = 0; i < ws.length; i++) {if (ws[i].toLowerCase().replace(/[^\w']/g, '').startsWith(word.toLowerCase()) && k++ === n) return real ? wts[i] : acc; acc += (e-s)*v[i]/tot}
      console.warn('W: word not found', li, word); return s;};

    // ---------- host, derived from the same times ----------
    EPISODE.poses = [[0, Le(1), 'point'], [Ls(2), Le(2), 'think']];
    EPISODE.react = [[Ls(2) + .1, '?']];

    // ---------- scenes ----------
    // frame 0 already moving: start the first headline at t = -0.35
    line(90, 230, -.35, Le(1), SER('hook', 'words'), .12);
    sfx('swoosh', W(2, 'how'), .2);
  },
};

// EPISODE 004: "How a website catches a card typo without asking your bank" (the Luhn check).
// Copies the reference reel's layout (references/inspo.mp4): checkout -> card -> 2x8 digit tiles + pill bar -> sum box -> Luhn card.
// TIMING: every animation below is keyed to a talk line (Ls/Le = line start/end) or a spoken word (W(line, 'word')).
// When the one-take ElevenLabs VO is aligned (Whisper word times), only the [start, end] pairs in `talk` need editing;
// poses, reactions, beats and the duration are derived from them in setup().
// Helpers are episode-local (CARD track, TILES, PILLS, head/sub/hbox, CHECKOUT, bubbles). The engine only gained IC.laptop.
(() => {try {const f = new FontFace('CardMono', 'url(assets/fonts/ShareTechMono-Regular.ttf)'); document.fonts.add(f); f.load()} catch (e) {}})();
const EPISODE = {
  title: 'How a website catches a card typo without asking your bank', duration: 51.71,
  host: {feetX: 170, y: 1060, scale: .42, enter: -.8},
  talk: [
    [0.00, 3.46, "Get one digit of your card wrong, and the site knows instantly,", [0.00, 0.20, 0.60, 0.86, 1.02, 1.16, 1.44, 1.82, 2.22, 2.34, 2.54, 2.80]],
    [3.74, 5.06, "without even asking your bank.", [3.74, 3.96, 4.18, 4.48, 4.72]],
    [5.56, 6.04, "But how?", [5.56, 5.70]],
    [6.68, 8.84, "Your card's last digit is the check digit.", [6.68, 6.78, 7.20, 7.48, 7.82, 8.02, 8.18, 8.46]],
    [9.22, 12.40, "It's picked so the whole number passes a tiny math test.", [9.22, 9.50, 9.70, 9.98, 10.12, 10.42, 10.68, 11.08, 11.32, 11.66, 11.92]],
    [13.06, 16.96, "Step one. Skip the last digit, double every other one, going left.", [13.06, 13.08, 14.04, 14.06, 14.24, 14.48, 15.14, 15.32, 15.78, 15.98, 16.26, 16.62]],
    [17.72, 20.72, "Step two. Two-digit answer? Add those digits together.", [17.72, 17.74, 18.42, 18.82, 19.60, 19.80, 20.00, 20.28]],
    [21.26, 23.88, "So sixteen becomes one plus six: seven.", [21.26, 21.34, 21.94, 22.40, 22.76, 23.00, 23.68]],
    [24.62, 26.70, "Step three. Add up every digit.", [24.62, 24.70, 25.52, 25.68, 25.88, 26.32]],
    [27.02, 27.94, "Here, that's eighty.", [27.02, 27.50, 27.72]],
    [28.50, 31.62, "Step four. It ends in zero, so the number checks out.", [28.50, 28.74, 29.08, 29.60, 29.82, 29.98, 30.42, 30.70, 30.90, 31.06, 31.30]],
    [32.14, 33.64, "Now change just one digit.", [32.14, 32.22, 32.52, 32.88, 33.26]],
    [34.04, 35.32, "The total jumps to eighty-five.", [34.04, 34.14, 34.44, 34.72, 34.90]],
    [36.00, 38.72, "No zero at the end, so the site knows it's a typo.", [36.00, 36.22, 36.46, 36.70, 36.84, 37.14, 37.36, 37.48, 37.74, 38.08, 38.38, 38.44]],
    [39.26, 40.60, "That's the Luhn algorithm.", [39.26, 39.64, 39.78, 40.08]],
    [41.16, 44.90, "Born at IBM in the 1950s, still on almost every card.", [41.16, 41.24, 41.40, 41.80, 42.04, 42.16, 43.10, 43.50, 43.78, 44.10, 44.56]],
    [45.42, 47.30, "Try it on your own card, and save this.", [45.42, 45.54, 45.64, 45.76, 45.88, 46.04, 46.64, 46.72, 46.98]],
    [47.70, 49.50, "Just never post your number in the comments.", [47.70, 47.84, 48.32, 48.58, 48.74, 48.92, 49.10, 49.22]],
    [50.08, 51.00, "Did yours land on zero?", [50.08, 50.22, 50.40, 50.62, 50.80]],
  ],
  poses: [], expr: [], react: [], moves: [], look: [],   // filled in setup() from the talk timings
  setup() {
    // ---------- timing helpers (same word timing as the engine captions) ----------
    const T = EPISODE.talk, Ls = i => T[i-1][0], Le = i => T[i-1][1];
    // word start: real Whisper time when talk[i][3] is given (one per word), else the engine's letter-weighted estimate
    const W = (li, word, n = 0) => {const [s, e, txt, wts] = T[li-1]; const ws = txt.replace(/\s+/g, ' ').trim().split(' ');
      const v = ws.map(w => w.replace(/[^\w']/g, '').length + 1.6), tot = v.reduce((a, b) => a + b, 0); let acc = s, k = 0;
      const real = Array.isArray(wts) && wts.length === ws.length;
      for (let i = 0; i < ws.length; i++) {if (ws[i].toLowerCase().replace(/[^\w']/g, '').startsWith(word.toLowerCase()) && k++ === n) return real ? wts[i] : acc; acc += (e-s)*v[i]/tot}
      console.warn('W: word not found', li, word); return s;};
    const END = Math.max(Le(19) + .7, 51.41 + .3);   // take = 51.41 s, then the loop frame EPISODE.duration = +END.toFixed(2);

    // ---------- key times (all relative to the voice) ----------
    const tType0 = .05, tErr = W(1, 'instantly'), tTypeEnd = tErr - .12, dtT = (tTypeEnd - tType0)/18, tTypo = tType0 + 11*dtT;
    const tRow = Ls(2), tX = W(2, 'asking'), tReq = W(2, 'bank');
    const tGhost = Ls(3) - .05, tHow = W(3, 'how');
    const tCard4 = Ls(4) - .25, tGold = Math.max(W(4, 'card'), tCard4 + .55), tDive = W(4, 'digit') + .15, tTap = W(4, 'check'), tBack = Math.max(Le(4) - .1, tTap + .5);
    const tScan = Ls(5) + .2, tFly = W(5, 'whole'), tCheck = W(5, 'passes') + .05, tMath = W(5, 'math'), tPills = Le(5) - .4;
    const tSkip = W(6, 'skip'), tDbl = W(6, 'double'), tLeft = W(6, 'left'), tDblBox = tLeft + .3;
    const tRes = W(7, 'two', 1), tAddBox = W(7, 'together'), t16 = Le(7) - .5;
    const tOnePlus = W(8, 'one'), tSeven = W(8, 'seven');
    const tGrey = Ls(9) + .45, tBox = W(9, 'add'), tTerm0 = W(9, 'every');
    const tTotBox = Ls(10) + .4, t80 = W(10, 'eighty');
    const tZero = W(11, 'zero'), tEndsBox = tZero + .3, tValid = W(11, 'checks'), tAllDone = Le(11) - .5;
    const tOne = W(12, 'one'), tTileRoll = W(12, 'digit') + .15, tCardOut = Math.max(Le(12) - .1, tOne + .9);
    const tTermFlip = Ls(13), tJump = W(13, 'jumps'), t85 = W(13, 'eighty'), tInvalid = Ls(13) + .25;
    const tNoZero = W(14, 'zero'), tSite = W(14, 'site'), tTypoC = W(14, 'typo'), tShk = Le(14) - .6;
    const tSweep = Ls(15) - .25, tLuhn = W(15, 'luhn');
    const tRecap = W(16, 'almost');
    const tSave = W(17, 'save'), tRibbon = Le(17) - .5;
    const tPost = W(18, 'post'), tComments = W(18, 'comments');
    const tZ = W(19, 'zero'), tLoop = Le(19) - .05;
    const tGridOut = tSweep + .05;

    // ---------- the host (derived from the same times) ----------
    EPISODE.beats = [0, Ls(3), Ls(4), Ls(5), Ls(6), Ls(7), Ls(8), Ls(9), Ls(11), Ls(12), Ls(13), Ls(14), Ls(15), Ls(17), Ls(18), Ls(19), END];
    EPISODE.poses = [
      [0, tErr - .05, 'point'], [tErr, Le(1) - .05, 'oops'], [Ls(2), Le(2), 'point'], [Ls(3) - .05, Le(3) + .2, 'think'],
      [Ls(4), tDive - .1, 'point'], [tDive, tBack - .05, 'guide'], [tBack + .5, tFly - .05, 'present'], [tFly, Le(5) + .2, 'explain'],
      [Ls(6), tDbl - .1, 'explain'], [tDbl, tLeft + .3, 'point'], [tLeft + .35, Le(6) + .1, 'explain'],
      [Ls(7) + .1, Le(7), 'point'], [Ls(8), Le(8), 'present'], [Ls(9), Le(9), 'explain'], [Ls(10), Le(10) + .2, 'point'],
      [Ls(11), tValid - .05, 'explain'], [tValid, Le(11), 'celebrate'], [Ls(12), Le(12), 'peek'], [Ls(13), Le(13), 'oops'],
      [Ls(14), tTypoC - .05, 'present'], [tTypoC, Le(14), 'point'], [Ls(15), Le(15), 'point'], [Ls(16), Le(16), 'explain'],
      [Ls(17), Le(17), 'present'], [Ls(18), Le(18), 'peek'], [Ls(19), Le(19) - .1, 'present'],
    ];
    EPISODE.expr = [[tErr, Le(1), 'w'], [tTap, tBack, 'h'], [W(7, 'add'), Le(7), 'w'], [tSeven, Le(8), 'h'], [t80, Le(10), 'h'],
      [tValid, Le(11), 'h'], [Ls(13), Le(13), 'w'], [tLuhn, Le(15), 'h'], [Ls(17), Le(17), 'h'], [Ls(18), Le(18), 's'], [Ls(19), END, 'h']];
    EPISODE.react = [[tErr + .1, '!'], [Ls(3) + .1, '?'], [tTap + .1, 'idea'], [tFly, 'lines'], [Ls(6) + .1, 'idea'], [W(7, 'two', 1), '?'],
      [tValid + .1, 'lines'], [tOne + .1, '!?'], [t85 + .1, 'sweat'], [tTypoC + .1, '!'], [tLuhn, 'idea'], [tPost + .1, 'sweat'], [Ls(19) + .2, '?']];
    EPISODE.moves = [[tDive - .04, 560, 1110, .3, .05, 'slide'], [tBack, 170, 1513.6, .42, .5, 'hop']];
    EPISODE.look = [[0, tErr, .8, -.6], [Ls(2), Le(2), .8, -.4], [tDbl, tDbl + .5, .9, -.5], [tDbl + .5, tDbl + 1, .3, -.6],
      [tDbl + 1, tLeft + .3, -.3, -.6], [Ls(7), Le(7), .5, -.8], [Ls(9), Le(9), .6, -.3], [Ls(10), Le(10), 1, .1],
      [Ls(12), Le(12), .8, .2], [Ls(16), Le(16), .4, -.5]];

    // ---------- palette + small utils ----------
    const C = {blue: '#2563EB', vio: '#7C3AED', vio2: '#8B5CF6', teal: '#0D9488', orange: '#EA580C', red: '#DC2626', green: '#16A34A',
      gold: '#CA8A04', ink: '#18181C', grey: '#6B7280', line: '#E5E7EB'};
    const hx = h => {h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i+2), 16))};
    const mix = (a, b, p) => {const A = hx(a), B = hx(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], clamp(p)))).join(',')})`};
    const bk = t => {t = clamp(t); const c1 = .9, c3 = c1 + 1; return 1 + c3*Math.pow(t-1, 3) + c1*Math.pow(t-1, 2)};
    const win = (t, a, b, fi = .25, fo = .3) => clamp((t - a)/fi)*(1 - clamp((t - b)/fo));
    const blipIn = (t, f = 1200, g = .2) => sfx('blip', t, g, f);
    const WARN = (s, col = C.red) => `<svg viewBox="0 0 100 90" width="${s}" height="${s*.9}" style="vertical-align:-${s*.12}px;margin-right:${s*.3}px"><path d="M50 6L95 84H5Z" fill="${col}" stroke="${col}" stroke-width="8" stroke-linejoin="round"/><path d="M50 34V58" stroke="#fff" stroke-width="10" stroke-linecap="round"/><circle cx="50" cy="71" r="6" fill="#fff"/></svg>`;
    const XSVG = (s, col = '#fff', w = 14) => `<svg viewBox="0 0 100 100" width="${s}" height="${s}" style="display:block"><path d="M28 28L72 72M72 28L28 72" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/></svg>`;
    const CHECK = (s, col = '#fff', w = 13) => `<svg viewBox="0 0 100 100" width="${s}" height="${s}" style="display:block"><path d="M24 52L42 70L76 32" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

    // =====================================================================================
    // CARD: one live card (assets/card_blank.svg + embossed CardMono text) driven by a keyframe track.
    // It never sits still: idle float, entrances slide in with a 3D tilt, glints, digit rolls, an x-ray layer.
    // =====================================================================================
    const NUM = '4539 1488 0343 6467', KX = k => 112 + 52.69*k, DIG = '0123456789';
    const EMB = 'text-shadow:3px 3.5px 0 rgba(0,8,20,.85),-1.6px -1.6px 0 rgba(255,255,255,.5)';
    const XT = (j) => [69 + 136*(j % 8), j < 8 ? 190 : 410];   // x-ray tile top-left in card px (110 x 140)
    const cardEl = mk(`<div style="position:relative;width:1200px;height:757px">
      <div style="position:absolute;inset:0;border-radius:52px;box-shadow:0 40px 60px -20px rgba(10,20,50,.45),0 12px 24px rgba(10,20,50,.18)"></div>
      <div class="xin" style="position:absolute;inset:0;border-radius:52px;overflow:hidden;background:#0B1424;background-image:linear-gradient(rgba(120,170,255,.07) 2px,transparent 2px),linear-gradient(90deg,rgba(120,170,255,.07) 2px,transparent 2px);background-size:40px 40px">
        ${[...NUM.replace(/ /g, '')].map((d, j) => {const [x, y] = XT(j); return `<div class="xt" style="position:absolute;left:${x}px;top:${y}px;width:110px;height:140px;border-radius:18px;background:#13203A;box-shadow:inset 0 0 0 3px ${j === 15 ? '#EAB308' : '#2B3E66'},0 0 26px rgba(80,140,255,.25);display:flex;align-items:center;justify-content:center;font:96px/1 Anton;color:${j === 15 ? '#FDE047' : '#fff'};text-shadow:0 0 18px ${j === 15 ? 'rgba(253,224,71,.8)' : 'rgba(140,190,255,.6)'}">${d}</div>`}).join('')}
        <div style="position:absolute;left:69px;top:600px;font:700 34px DM;letter-spacing:6px;color:rgba(160,200,255,.7)">16 DIGITS · 1 RULE</div></div>
      <div class="face" style="position:absolute;inset:0;border-radius:52px;overflow:hidden">
        <img src="assets/card_blank.svg" style="position:absolute;left:0;top:0;width:1200px;height:757px">
        <div class="num" style="position:absolute;left:112px;top:402.4px;font:92px/92px CardMono;color:#DFE4EC;white-space:nowrap;${EMB}">${[...NUM].map((c, k) => c === ' ' ? '<span style="display:inline-block;width:52.69px"></span>' :
          `<span class="cd" data-k="${k}" style="display:inline-block;width:52.69px;height:92px;overflow:hidden;vertical-align:top"><span class="st" style="display:block;transform:translateY(${-92*+c}px)">${[...DIG].map(d => `<span style="display:block;height:92px">${d}</span>`).join('')}</span></span>`).join('')}</div>
        <div style="position:absolute;left:222px;top:557.6px;font:58px/58px CardMono;letter-spacing:3px;color:#DFE4EC;${EMB}">11/27</div>
        <div style="position:absolute;left:116px;top:648.4px;font:52px/52px CardMono;letter-spacing:7px;color:#DFE4EC;${EMB}">MY CHANNEL</div>
        <div class="ul" style="position:absolute;left:${KX(11) + 4}px;top:500px;width:44px;height:8px;border-radius:4px;background:#F28C18;box-shadow:0 0 14px #F28C18"></div>
        <div class="gl" style="position:absolute;top:-300px;left:-400px;width:150px;height:1400px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,1),rgba(255,255,255,0));filter:blur(10px);transform:rotate(22deg)"></div></div>
      <div class="bar" style="position:absolute;left:-40px;width:1280px;height:18px;border-radius:9px;background:${LIME};box-shadow:0 0 40px 14px rgba(201,240,78,.75)"></div>
      <div class="gbox" style="position:absolute;left:${KX(18) - 8}px;top:394px;width:68px;height:112px;border:6px solid ${C.gold};border-radius:12px;background:rgba(254,249,195,.22);box-sizing:border-box"></div>
      <div class="glab" style="position:absolute;right:30px;top:-74px;font:700 40px DM;color:${C.gold};white-space:nowrap;display:flex;align-items:center;gap:10px">check digit<svg viewBox="0 0 40 50" width="30" height="38"><path d="M20 4V40M6 28L20 44L34 28" fill="none" stroke="${C.gold}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    </div>`);
    cardEl.style.transformOrigin = '600px 378.5px';
    const face = cardEl.querySelector('.face'), xin = cardEl.querySelector('.xin'), xts = cardEl.querySelectorAll('.xt'), bar = cardEl.querySelector('.bar');
    const gl = cardEl.querySelector('.gl'), gbox = cardEl.querySelector('.gbox'), glab = cardEl.querySelector('.glab'), ul = cardEl.querySelector('.ul');
    const cds = {}; cardEl.querySelectorAll('.cd').forEach(e => cds[+e.dataset.k] = {e, st: e.querySelector('.st')});
    // track: [t, values, dur, ease]
    const CK = []; const key = (t, v, d = .6, e = 'io') => CK.push([t, v, d, e]);
    const cardAt = t => {let s = {cx: 1800, cy: 1000, w: 560, rot: 0, ry: 0, op: 0};
      for (const [kt, v, d, e] of CK) {if (t < kt) break; const r = d <= 0 ? 1 : (t - kt)/d, p = e === 'b' ? bk(r) : e === 'o' ? eo(r) : e === 'i' ? Math.pow(clamp(r), 2) : eio(r);
        const n = {...s}; for (const k in v) n[k] = lerp(s[k], v[k], p); s = n} return s};
    const enter = (t, to, d = .6, from = {}) => {key(t, {cx: to.cx + 700, cy: to.cy + (from.dy || 0), w: to.w*.85, rot: from.rot ?? (to.rot || 0) + 6, ry: -30, op: 1}, 0);
      key(t, {cx: to.cx, cy: to.cy, w: to.w, rot: to.rot || 0, ry: 0}, d, 'b'); sfx('whoosh', t, .2);};
    const exit = (t, to = {}) => {key(t, {cx: 1750, cy: 1250, ry: 25, rot: -8, op: 0, ...to}, .45, 'i'); sfx('whoosh', t, .22);};
    const glints = []; const glint = t => {glints.push(t); sfx('swoosh', t, .12);};
    const sways = [[Ls(16), Le(16)]];
    // the card's live digits: rolls[k] = [[t0, dur, from, to, colour]]
    const rolls = {11: [], 18: []};
    const roll = (k, from, to, t0, dur = .45, col = '#FF5A5A') => {rolls[k].push([t0, dur, from, to, col]);
      if (dur > .05) for (let d = 1; d <= Math.abs(to - from); d++) sfx('tick', t0 + dur*d/Math.abs(to - from)*.85, .14, 2000 + d*120);};

    // L1 card under the checkout, mid-slide at frame 0
    const P1 = {cx: 730, cy: 1010, w: 560}; enter(-.35, P1, .7);
    exit(Ls(2) - .05);
    // L4 big card -> dive into the 7 -> giant card (tiny host inside) -> pull back
    const BIG = {cx: 540, cy: 766, w: 940}; enter(tCard4, BIG); glint(tCard4 + .45);
    const GS = 2444/1200, GIANT = {cx: 800 - (1086 - 600)*GS, cy: 700 - (446 - 378.5)*GS, w: 2444, rot: 0};
    key(tDive, GIANT, 0); key(tBack, BIG, .5, 'io');
    // L5 x-ray, digits fly out, card parks small bottom-right
    const PARK = {cx: 845, cy: 1214, w: 330, rot: -4}; key(tFly + .05, PARK, .7, 'io');
    exit(Ls(6) - .25);
    // L12 the card comes back for the typo
    enter(Ls(12) + .15, {cx: 740, cy: 1250, w: 540, rot: -3}, .55, {rot: -8}); glint(Ls(12) + .6);
    roll(11, 3, 8, tOne); exit(tCardOut); roll(11, 8, 3, tCardOut + .6, .01);
    // L15-19 the Luhn card
    enter(Ls(15), {cx: 540, cy: 804, w: 828}); key(tLuhn, {w: 900}, .5, 'o'); glint(tLuhn + .2);
    key(Ls(17) - .3, {cx: 540, cy: 640, w: 440, rot: 0}, .5, 'io'); glint(Ls(17) + .5);
    key(Ls(19) - .1, {cx: 470, cy: 640, w: 440, rot: -3}, .6, 'io');
    exit(tLoop);
    CK.sort((a, b) => a[0] - b[0]);
    const floatY = t => Math.sin(t*2.094)*6, floatR = t => Math.sin(t*2.094 + 1)*1.2;
    const cardPt = (t, px, py) => {const s = cardAt(t), k = s.w/1200; return [s.cx + (px - 600)*k, s.cy + (py - 378.5)*k + floatY(t)]};
    const [d7x, d7y] = cardPt(tDive - .3, 1086, 446); dive(tDive, d7x, d7y);
    tap(800, 700, tTap); sfx('ding', tTap, .3, 1320); sfx('whoosh', tBack, .18);
    items.push(t => {const s = cardAt(t); if (!show(cardEl, s.op > .005)) return;
      let ry = s.ry; for (const [a, b] of sways) ry += 8*Math.sin((t - a)*2.094)*win(t, a, b, .5, .5);
      cardEl.style.opacity = clamp(s.op).toFixed(3);
      cardEl.style.transform = `translate(${(s.cx - 600).toFixed(1)}px,${(s.cy - 378.5 + floatY(t)).toFixed(1)}px) perspective(1600px) rotateY(${ry.toFixed(2)}deg) rotate(${(s.rot + floatR(t)).toFixed(2)}deg) scale(${(s.w/1200).toFixed(4)})`;
      // x-ray scan
      const sc = eio((t - tScan)/.6)*(1 - eio((t - (tFly + .35))/.4));
      face.style.clipPath = sc > .001 ? `inset(${(sc*100).toFixed(2)}% 0 0 0 round 52px)` : '';
      xin.style.display = sc > .001 ? 'block' : 'none';
      xts.forEach((x, j) => x.style.opacity = t < tFly + j*.04 ? 1 : 0);
      bar.style.display = t >= tScan && t < tScan + .6 ? 'block' : 'none'; bar.style.top = (sc*757 - 9) + 'px';
      // glint
      const g = glints.find(a => t >= a && t < a + .55); gl.style.display = g !== undefined ? 'block' : 'none';
      if (g !== undefined) {gl.style.left = lerp(-400, 1500, eio((t - g)/.5)) + 'px'; gl.style.opacity = (.22*Math.sin(Math.PI*clamp((t - g)/.5))).toFixed(3)}
      // check-digit box + label; typo underline
      const gb = win(t, tGold, tBack + .2, .2, .3); gbox.style.opacity = gb; glab.style.opacity = win(t, tGold, tDive - .3, .2, .2);
      gbox.style.transform = `scale(${1 + .08*Math.sin(Math.PI*clamp((t - tTap)/.4))})`;
      ul.style.opacity = (.85*win(t, tTypo, Le(1), .2, .3)).toFixed(2);
      // live digits
      for (const k in rolls) {let v = +NUM[k], col = '#DFE4EC', glow = '';
        for (const [a, d, f, to, c] of rolls[k]) {if (t < a) break; const p = d <= .02 ? 1 : clamp((t - a)/d); v = lerp(f, to, eo(p)) + (p < 1 ? .08*Math.sin(Math.PI*p) : 0); col = p >= 1 ? (to === 3 ? '#DFE4EC' : c) : '#DFE4EC'}
        if (+k === 18) {const gw = win(t, tTap, tBack + .3, .15, .3); if (gw > 0) {col = mix('#DFE4EC', '#FDE047', gw); glow = `,0 0 ${30*gw}px rgba(253,224,71,${.9*gw})`}}
        if (+k === 11 && col !== '#DFE4EC') glow = ',0 0 26px rgba(255,90,90,.9)';
        cds[k].st.style.transform = `translateY(${(-92*v).toFixed(1)}px)`; cds[k].e.style.color = col;
        cds[k].e.style.textShadow = `3px 3.5px 0 rgba(0,8,20,.85),-1.6px -1.6px 0 rgba(255,255,255,.5)${glow}`;}});
    sfx('zap', tScan, .25); sfx('zap', tFly + .35, .14);

    // =====================================================================================
    // Headings (labels, Anton, centred), keyword box (hbox), grey sub-lines
    // =====================================================================================
    function head(t0, t1, words, o = {}) {
      const y = o.y ?? 290, size = o.size ?? 112;
      const el = mk(`<div style="display:flex;justify-content:center;align-items:center;gap:${(size*.24).toFixed(0)}px;width:1080px;font:${size}px/1.2 Anton;color:${o.color || C.ink};white-space:nowrap"></div>`);
      const row = el.firstElementChild;
      const sp = words.map((w, i) => {const s = document.createElement('span'); s.style.cssText = 'position:relative;display:inline-block;padding:0 6px'; s.textContent = w;
        if (o.box && o.box[0] === i) s.innerHTML += `<i style="position:absolute;left:-6px;right:-6px;top:${size*.1}px;bottom:${size*.04}px;border:4px solid ${o.box[1]};background:${o.box[1]}1F;border-radius:6px;display:block">${['left:-9px;top:-9px', 'right:-9px;top:-9px', 'left:-9px;bottom:-9px', 'right:-9px;bottom:-9px'].map(c => `<b style="position:absolute;${c};width:14px;height:14px;background:#fff;border:3px solid ${o.box[1]};box-sizing:border-box"></b>`).join('')}</i>`;
        row.appendChild(s); return s});
      const bx = o.box ? sp[o.box[0]].querySelector('i') : null;
      asfx('thud', t0 + .08, .26); if (o.box) sfx('tick', o.box[2], .22, 1800);
      items.push(t => {if (!show(el, t >= t0 - .01 && t <= t1 + .4)) return; const out = eo((t - t1)/.3);
        pos(el, 0, y - el.offsetHeight/2); el.style.transform = `translateY(${(-20*out).toFixed(1)}px)`;
        el.style.opacity = (1 - out).toFixed(3); el.style.filter = out > 0 ? `blur(${(out*12).toFixed(1)}px)` : '';
        sp.forEach((s, i) => {const p = eo((t - t0 - (o.st ? o.st[i] : i*.14))/.4); s.style.opacity = p.toFixed(3);
          s.style.filter = p < 1 ? `blur(${((1 - p)*16).toFixed(1)}px)` : ''; s.style.transform = `translateX(${((1 - p)*-24).toFixed(1)}px)`;});
        if (bx) {const q = clamp((t - o.box[2])/.25); bx.style.clipPath = `inset(-20px ${((1 - eo(q))*100).toFixed(1)}% -20px -20px)`; bx.style.opacity = q > 0 ? 1 : 0;
          sp[o.box[0]].style.color = q > 0 ? mix(o.color || C.ink, o.box[1], q*2) : ''; if (q > 0 && q < 1) sp[o.box[0]].style.transform = `scale(${1 + .06*Math.sin(Math.PI*q)})`;}});
      return el;}
    function sub(t0, t1, parts, o = {}) {   // parts: 'text' or [[text, t], ...]
      const ps = typeof parts === 'string' ? [[parts, t0]] : parts;
      const el = mk(`<div style="width:1080px;text-align:center;font:700 ${o.size || 34}px DM;color:${o.color || '#6B7280'};white-space:nowrap;letter-spacing:-.3px">${ps.map(([s]) => `<span style="display:inline-block;margin:0 6px">${s}</span>`).join('')}</div>`);
      const sp = el.querySelectorAll('span'); ps.forEach(([, t]) => sfx('swoosh', t, .08));
      items.push(t => {if (!show(el, t >= t0 && t <= t1 + .4)) return; const out = eo((t - t1)/.3); pos(el, 0, (o.y ?? 393) - el.offsetHeight/2);
        el.style.opacity = 1 - out; el.style.filter = out > 0 ? `blur(${out*10}px)` : ''; el.style.transform = `translateY(${-16*out}px)`;
        sp.forEach((s, i) => {const p = eo((t - ps[i][1])/.3); s.style.opacity = p; s.style.transform = `translateY(${(1 - p)*14}px)`});});
      return el;}

    // =====================================================================================
    // L1-L3: CHECKOUT panel + "laptop - - x - - bank" row (group G1 ghosts on "But how?")
    // =====================================================================================
    const SHOE = `<svg viewBox="0 0 100 60" width="66" height="40"><path d="M6 46L9 18Q22 22 31 12L46 30Q62 34 82 36Q95 38 95 48V52H6Z" fill="${C.blue}"/><path d="M30 24L36 30M36 18L42 26" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M6 52H95" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/></svg>`;
    function CHECKOUT(t0, t1, o = {}) {
      const el = mk(`<div style="position:relative;width:960px;height:500px;border-radius:28px;background:#fff;box-shadow:0 40px 70px -30px rgba(20,20,40,.35),0 0 0 1.5px rgba(0,0,0,.05);overflow:hidden">
        <div style="position:absolute;left:0;right:0;top:0;height:64px;background:#F7F8FA;border-bottom:2px solid #EEF0F3"></div>
        ${['#FF5F57', '#FEBC2E', '#28C840'].map((c, i) => `<i style="position:absolute;left:${30 + i*30}px;top:24px;width:16px;height:16px;border-radius:50%;background:${c}"></i>`).join('')}
        <div style="position:absolute;left:150px;top:15px;font:24px/34px Mono;color:#9CA3AF">shop.example/checkout</div>
        <div style="position:absolute;left:40px;top:94px;height:66px;display:flex;align-items:center;gap:18px;font:700 40px DM;color:${C.ink}">${SHOE}Running shoes</div>
        <div style="position:absolute;right:40px;top:90px;font:58px/72px Anton;color:${C.ink}">$49.99</div>
        <div style="position:absolute;left:42px;top:184px;font:700 22px DM;letter-spacing:3px;color:${C.grey}">CARD NUMBER</div>
        <div class="fld" style="position:absolute;left:40px;top:222px;width:880px;height:100px;border-radius:16px;box-sizing:border-box;display:flex;align-items:center;padding-left:28px;font:52px Mono;white-space:pre"><span class="tx"></span><i class="caret" style="display:inline-block;width:4px;height:58px;background:${C.blue};margin-left:3px"></i></div>
        <div class="err" style="position:absolute;left:42px;top:334px;font:700 28px DM;color:${C.red};display:flex;align-items:center">${WARN(30)}Invalid card number</div>
        <div class="pay" style="position:absolute;left:40px;top:384px;width:880px;height:90px;border-radius:16px;display:flex;align-items:center;justify-content:center;font:700 34px DM">Pay $49.99</div></div>`);
      const fld = el.querySelector('.fld'), tx = el.querySelector('.tx'), caret = el.querySelector('.caret'), err = el.querySelector('.err'), pay = el.querySelector('.pay');
      const text = o.text || '', typ = o.typeT || [], tE = o.err ?? 99; let last = '';
      items.push(t => {if (!show(el, t >= t0 && t <= t1 + .4)) return;
        const a = eo((t - t0)/.5), out = eo((t - t1)/.35); pos(el, 60, 300 + (1 - a)*40 + (o.shk && t > o.shk && t < o.shk + .3 ? 6*Math.sin((t - o.shk)*60) : 0));
        el.style.opacity = (lerp(.6, 1, a)*(1 - out)).toFixed(3); el.style.filter = out > 0 ? `blur(${out*14}px)` : '';
        const n = typ.filter(x => t >= x).length, e = clamp((t - tE)/.2);
        const html = [...text.slice(0, n)].map((c, j) => j === o.typo ? `<span style="color:${e > 0 ? C.red : C.ink};background:${t - typ[j] < .6 && e <= 0 ? '#FED7AA' : 'transparent'};border-radius:6px">${c}</span>` : c).join('') + '|' + e.toFixed(1);
        if (html !== last) {tx.innerHTML = html.split('|')[0]; last = html} tx.style.color = C.ink;
        fld.style.background = mix('#FFFFFF', '#FEF2F2', e); fld.style.boxShadow = `inset 0 0 0 3px ${mix(C.blue, C.red, e)},0 0 0 ${(6*(1 - e)).toFixed(1)}px rgba(37,99,235,.15)`;
        caret.style.opacity = e >= 1 ? 0 : ((t - (typ[n-1] ?? t0)) < .35 || Math.floor(t*2.6) % 2 === 0 ? 1 : 0);
        err.style.opacity = e; err.style.transform = `translateY(${(1 - e)*-14}px)`;
        pay.style.background = mix('#18181C', '#D1D5DB', e); pay.style.color = mix('#FFFFFF', '#9CA3AF', e);});
      return el;}
    const G1 = mk(''); G1.style.cssText += ';width:1080px;height:1920px';
    const TYP = [...Array(19)].map((_, j) => tType0 + j*dtT);
    const co1 = CHECKOUT(-.3, Le(3) + .05, {text: '4539 1488 0843 6467', typeT: TYP, typo: 11, err: tErr}); G1.appendChild(co1);
    TYP.forEach((x, j) => {if ('4539 1488 0843 6467'[j] !== ' ') sfx('tick', x, .12, j === 11 ? 1500 : 2400)});
    sfx('thud', tErr, .35); sfx('tick', tErr, .2, 200); shake(tErr, 8); camKey(tErr, 1.05, 540, 560, .4); camKey(Ls(2) - .15, 1, 540, 960, .45);
    // row
    const lap = chip(130, G.steel, IC.laptop), bnk = chip(130, G.indigo, IC.bank);
    pop(lap, 105, 815, tRow, Le(3) + .05); pop(bnk, 845, 815, tRow + .15, Le(3) + .05); G1.appendChild(lap); G1.appendChild(bnk);
    const dash = svgLayer(`<path d="M250 880 H830" stroke="#9CA3AF" stroke-width="5" stroke-dasharray="14 10" stroke-linecap="round"/>`); G1.appendChild(dash);
    const xc = mk(`<div style="width:88px;height:88px;border-radius:50%;background:${C.red};box-shadow:0 12px 24px -8px rgba(220,38,38,.6),0 0 0 6px #fff;display:flex;align-items:center;justify-content:center">${XSVG(60)}</div>`, 'abs', G1);
    const req = mk(`<div style="background:#fff;border-radius:999px;padding:14px 30px;font:700 30px DM;color:${C.ink};white-space:nowrap;box-shadow:0 14px 26px -12px rgba(20,20,40,.35)"><b style="color:${C.red}">0</b> requests sent to the bank</div>`, 'abs', G1);
    pop(req, 540 - 230, 970, tReq, Le(3) + .05); sfx('whoosh', tRow, .25); sfx('tick', tRow + .4, .15, 1800); sfx('stamp', tX, .28); punch(tX + .05, .04);
    items.push(t => {show(G1, t >= -.3 && t < Le(3) + .5); show(dash, t >= tRow + .2 && t < Le(3) + .5);
      const q = eio((t - tRow - .2)/.4); dash.style.clipPath = `inset(0 ${((1 - q)*100).toFixed(1)}% 0 0)`; dash.style.opacity = t > tX ? .4 : 1;
      if (show(xc, t >= tX && t < Le(3) + .5)) {const p = eo((t - tX)/.18); pos(xc, 540 - 44, 880 - 44); xc.style.transform = `scale(${lerp(1.6, 1, p)})`; xc.style.opacity = clamp((t - tX)/.08)}
      const g = eo((t - tGhost)/.3), out = eo((t - Le(3))/.3);
      G1.style.opacity = (lerp(1, .2, g)*(1 - out)).toFixed(3); G1.style.filter = g > 0 ? `blur(${(g*6 + out*10).toFixed(1)}px)` : '';});
    head(Ls(3) - .05, Le(3) + .05, ['But', 'how', '?'], {y: 600, size: 140, st: [0, .2, .3], box: [1, C.blue, tHow + .15]});
    punch(tHow + .15, .05);

    // =====================================================================================
    // L4-L5 headings
    // =====================================================================================
    head(Ls(4), tDive - .15, ['The', 'check digit'], {box: [1, C.gold, tGold]});
    head(Ls(5), Ls(6) - .3, ['A tiny', 'math test'], {box: [1, C.blue, tMath]});
    sub(Ls(5) + .25, Ls(6) - .3, 'the whole number has to pass it');

    // =====================================================================================
    // TILES: the 2 x 8 grid (fly out of the x-rayed card), labels, results
    // =====================================================================================
    const D = [...'4539148803436467'].map(Number);
    const tileX = i => 57 + 123*(i % 8), tileY = i => i < 8 ? 495 : 780, resY = i => i < 8 ? 683 : 968;
    const ST = {dark: ['#13203A', '#2B3E66', 2, '#FFFFFF'], plain: ['#FFFFFF', '#E5E7EB', 2, '#18181C'], check: ['#FEF9C3', '#EAB308', 3, '#18181C'],
      skip: ['#F3F4F6', '#D1D5DB', 2, '#C4C5C9'], dbl: ['#F5F3FF', '#8B5CF6', 3, '#18181C'], two: ['#FFF7ED', '#EA580C', 3, '#18181C'],
      fix: ['#F0FDFA', '#0D9488', 3, '#18181C'], chg: ['#FEF2F2', '#DC2626', 3, '#DC2626']};
    const RS = {dbl: C.vio, fix: C.teal, plain: '#6B7280', chg: C.red};
    const TI = D.map((d, i) => {
      const el = mk(`<div style="position:relative;width:104px;height:134px;border-radius:16px;display:flex;align-items:center;justify-content:center">
        <div style="height:100px;width:104px;overflow:hidden"><div class="st" style="font:84px/100px Anton;text-align:center">${[...DIG].map(x => `<div style="height:100px">${x}</div>`).join('')}</div></div></div>`);
      const lab = mk(`<div style="font:800 26px DM;white-space:nowrap"></div>`), res = mk(`<div style="perspective:400px"><div class="in"></div></div>`);
      const [px, py] = XT(i), [sx, sy] = cardPt(tFly, px + 55, py + 70), ss = 110*(cardAt(tFly).w/1200)/104;
      return {el, st: el.querySelector('.st'), lab, res, rin: res.querySelector('.in'), d, src: [sx, sy, ss], t0: tFly + i*.04,
        states: [[-99, 'dark', .2], [tFly + i*.04 + .15, 'plain', .35]], rolls: [], pulses: [], labs: [], results: [], _rk: ''};});
    const state = (i, name, t, d = .2) => {TI[i].states.push([t, name, d]); TI[i].states.sort((a, b) => a[0] - b[0]);};
    const label = (i, txt, t, col) => {TI[i].labs.push([t, txt, col]); sfx('pop', t, .16, 740 + (TI.length - i)*28)};
    const result = (i, v, s, t, kind = 'drop') => {TI[i].results.push([t, v, s, kind]); TI[i].results.sort((a, b) => a[0] - b[0]);};
    const pulse = (i, t, a = .15) => TI[i].pulses.push([t, a]);
    TI.forEach((o, i) => sfx('pop', o.t0 + .45, .1, 520 + i*45));
    const resHTML = (v, s) => s === 'two' ? `<span style="display:inline-flex;align-items:center;justify-content:center;width:64px;height:56px;border-radius:10px;background:${C.orange};color:#fff;font:40px/1 Anton;box-shadow:0 8px 14px -6px rgba(234,88,12,.6)">${v}</span>`
      : `<span style="font:50px/1 Anton;color:${RS[s]}">${v}</span>`;
    TI.forEach((o, i) => items.push(t => {
      const on = t >= o.t0 && t <= tGridOut + .4; show(o.el, on); if (!on) {show(o.lab, false); show(o.res, false); return}
      const k = eio((t - o.t0)/.5), gx = tileX(i) + 52, gy = tileY(i) + 67, [sx, sy, ss] = o.src;
      const out = eo((t - tGridOut)/.35);
      let cur = o.states[0], prev = cur; for (const s of o.states) {if (t >= s[0]) {prev = cur; cur = s}}
      const p = clamp((t - cur[0])/cur[2]), A = ST[prev[1]], B = ST[cur[1]];
      let sc = lerp(ss, 1, k)*(1 - .15*out);
      if (cur[0] > o.t0 + .6) sc *= 1 + .08*Math.sin(Math.PI*clamp((t - cur[0])/.25));
      for (const [pt, a] of o.pulses) sc *= 1 + a*Math.sin(Math.PI*clamp((t - pt)/.3));
      pos(o.el, lerp(sx, gx, k) - 52, lerp(sy, gy, k) - 67 - Math.sin(Math.PI*k)*70);
      o.el.style.transform = `scale(${sc.toFixed(3)})`; o.el.style.opacity = (1 - out).toFixed(3); o.el.style.filter = out > 0 ? `blur(${out*14}px)` : '';
      o.el.style.background = mix(A[0], B[0], p); o.el.style.boxShadow = `inset 0 0 0 ${lerp(A[2], B[2], p).toFixed(1)}px ${mix(A[1], B[1], p)},0 10px 18px -12px rgba(20,20,40,.35)`;
      o.st.style.color = mix(A[3], B[3], p);
      let v = o.d; for (const [a, d, f, to] of o.rolls) {if (t < a) break; const q = clamp((t - a)/d); v = lerp(f, to, eo(q)) + (q < 1 ? .08*Math.sin(Math.PI*q) : 0)}
      o.st.style.transform = `translateY(${(-100*v).toFixed(1)}px)`;
      // label
      const L = o.labs.filter(l => t >= l[0]).pop();
      if (show(o.lab, !!L && out < 1)) {o.lab.firstElementChild.textContent = L[1]; o.lab.firstElementChild.style.color = L[2]; const q = bo((t - L[0])/.35);
        pos(o.lab, gx - o.lab.offsetWidth/2, tileY(i) - 25 - o.lab.offsetHeight/2); o.lab.style.transform = `scale(${Math.max(q, 0)*(1 - .2*out)})`; o.lab.style.opacity = clamp((t - L[0])/.12)*(1 - out);}
      // result
      let ri = -1; o.results.forEach((r, j) => {if (t >= r[0]) ri = j});
      if (show(o.res, ri >= 0 && out < 1)) {const r = o.results[ri], d = t - r[0]; let [_, rv, rs] = r, rot = 0, dy = 0, op = 1, rsc = 1;
        if (r[3] === 'flip' && d < .3 && ri > 0) {if (d < .15) {[, rv, rs] = o.results[ri-1]; rot = d/.15*90} else rot = -(1 - (d - .15)/.15)*90}
        else if (r[3] !== 'flip' && d < .25) {dy = -20*(1 - eo(d/.25)); op = clamp(d/.15)}
        if (r[3] === 'big') {rsc = Math.max(bo(d/.4), 0); dy = 0}
        for (const [pt, a] of o.pulses) rsc *= 1 + a*Math.sin(Math.PI*clamp((t - pt)/.3));
        const rk = rv + rs; if (rk !== o._rk) {o.rin.innerHTML = resHTML(rv, rs); o._rk = rk}
        pos(o.res, gx - o.res.offsetWidth/2, resY(i) - o.res.offsetHeight/2 + dy); o.res.style.opacity = op*(1 - out);
        o.rin.style.transform = `rotateX(${rot}deg) scale(${rsc.toFixed(3)})`;}}));

    // L5: check digit goes yellow
    state(15, 'check', tCheck); sfx('ding', tCheck, .16, 1175);
    // pill bar (fixed UI layer)
    const PL = [['Double', C.blue], ['Add digits', C.vio], ['Total', C.teal], ['Ends in 0', C.orange]];
    const pillsEl = mk(`<div style="display:flex;gap:16px;width:1080px;justify-content:center">${PL.map(([n], i) => `<div class="pl" style="width:222px;height:72px;border-radius:999px;display:flex;align-items:center;justify-content:center;gap:12px;font:700 28px DM;white-space:nowrap;box-sizing:border-box">
      <span class="nc" style="width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:800 20px DM">${i + 1}</span><span class="nm">${n}</span></div>`).join('')}</div>`, 'abs', UI);
    const pls = [...pillsEl.querySelectorAll('.pl')];
    const PS = [[tPills, -1], [Ls(6), 0], [Ls(7), 1], [Ls(9), 2], [Ls(11), 3], [tAllDone, 4]];
    PS.slice(1).forEach(([t]) => blipIn(t, 1400, .22));
    items.push(t => {if (!show(pillsEl, t >= tPills && t <= tSweep + .35)) return; pos(pillsEl, 0, 175 - 36);
      pillsEl.style.opacity = (clamp((t - tPills)/.3)*(1 - clamp((t - tSweep)/.3))).toFixed(3);
      let cur = -1, ct = 0; for (const [a, i] of PS) if (t >= a) {cur = i; ct = a}
      pls.forEach((p, i) => {const [, col] = PL[i], nc = p.querySelector('.nc'), nm = p.querySelector('.nm');
        if (i === cur) {p.style.background = col; p.style.boxShadow = `0 10px 24px -8px ${col}AA`; nm.style.color = '#fff'; nc.style.background = 'rgba(255,255,255,.25)'; nc.style.color = '#fff'; nc.innerHTML = i + 1;
          p.style.transform = `scale(${1 + .06*Math.sin(Math.PI*clamp((t - ct)/.3))})`;}
        else if (i < cur) {p.style.background = '#fff'; p.style.boxShadow = `inset 0 0 0 2px ${C.line},0 6px 14px -10px rgba(20,20,40,.3)`; nm.style.color = C.ink; nc.style.background = col; nc.innerHTML = CHECK(24);
          p.style.transform = cur === 4 ? `scale(${1 + .06*Math.sin(Math.PI*clamp((t - ct - i*.06)/.3))})` : '';}
        else {p.style.background = '#fff'; p.style.boxShadow = `inset 0 0 0 2px ${C.line}`; nm.style.color = '#9CA3AF'; nc.style.background = '#F3F4F6'; nc.style.color = '#9CA3AF'; nc.innerHTML = i + 1; p.style.transform = ''}});});

    // =====================================================================================
    // L6 Step 1: skip + double
    // =====================================================================================
    head(Ls(6), Ls(7) - .3, ['Step 1:', 'Double'], {box: [1, C.blue, tDblBox]});
    sub(Ls(6) + .25, Ls(7) - .3, 'skip the last · double every 2nd');
    state(15, 'skip', tSkip); label(15, 'SKIP', tSkip, '#9CA3AF');
    [14, 12, 10, 8, 6, 4, 2, 0].forEach((i, n) => {const t = tDbl + n*.18; label(i, '×2', t, C.vio); state(i, 'dbl', t)});
    {const an = mk(`<div style="font:700 30px DM;color:${C.vio};white-space:nowrap">← every second digit, from the right</div>`);
     const a0 = tDbl + .2, a1 = Le(6) - .55; sfx('swoosh', a0, .15);
     items.push(t => {if (!show(an, t >= a0 && t <= a1 + .35)) return; const p = eo((t - a0)/.4), out = eo((t - a1)/.3);
       pos(an, 540 - an.offsetWidth/2 + (1 - p)*300, 940 - 20); an.style.opacity = p*(1 - out); an.style.filter = out ? `blur(${out*10}px)` : '';});}

    // =====================================================================================
    // L7-L8 Step 2: add digits
    // =====================================================================================
    head(Ls(7), Ls(9) - .3, ['Step 2:', 'Add digits'], {box: [1, C.vio, tAddBox]});
    sub(Ls(7) + .25, Ls(9) - .3, 'two-digit result? add the two digits');
    [0, 2, 4, 6, 8, 10, 12, 14].forEach((i, n) => {const t = tRes + n*.15, v = D[i]*2;
      if (v > 9) {result(i, v, 'two', t, 'big'); state(i, 'two', t); sfx('pop', t, .26, 520)} else {result(i, v, 'dbl', t); sfx('pop', t, .14, 990)}});
    pulse(6, t16, .2); sfx('blip', t16, .2, 1100);
    // callout box (16 -> 1 + 6 -> 7)
    {const cbW = mk(`<div style="width:520px;height:130px;border-radius:18px;background:#fff;box-shadow:inset 0 0 0 3px ${C.teal},0 20px 34px -18px rgba(20,20,40,.35);display:flex;align-items:center;justify-content:center;gap:18px;font:90px/1 Anton;color:${C.teal};white-space:nowrap"></div>`), cb = cbW.firstElementChild;
     const c0 = Ls(8), c1 = Ls(9) - .2; let last = ''; sfx('pop', c0, .25, 880); sfx('tick', tOnePlus, .2, 1600); sfx('ding', tSeven, .3, 990); punch(tSeven, .04);
     const ARW = `<svg viewBox="0 0 60 40" width="54" height="36"><path d="M4 20H50M36 6L52 20L36 34" fill="none" stroke="${C.teal}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
     items.push(t => {if (!show(cbW, t >= c0 && t <= c1 + .35)) return; const p = bo((t - c0)/.45), out = eo((t - c1)/.3);
       const h = '<span>16</span>' + (t >= tOnePlus ? ARW + '<span>1 + 6</span>' : '') + (t >= tSeven ? ARW + '<span style="font-size:110px">7</span>' : '');
       if (h !== last) {cb.innerHTML = h; last = h}
       pos(cbW, 470, 1070); cbW.style.transform = `scale(${Math.max(p, 0)*(1 - .1*out)})`; cbW.style.opacity = clamp((t - c0)/.2)*(1 - out); cbW.style.filter = out ? `blur(${out*12}px)` : '';});}
    result(6, 7, 'fix', tSeven + .3, 'flip'); state(6, 'fix', tSeven + .3); sfx('tick', tSeven + .3, .2, 1500);
    result(12, 3, 'fix', tSeven + .7, 'flip'); state(12, 'fix', tSeven + .7); sfx('tick', tSeven + .7, .2, 1500);
    result(14, 3, 'fix', tSeven + .82, 'flip'); state(14, 'fix', tSeven + .82); sfx('tick', tSeven + .82, .2, 1700);

    // =====================================================================================
    // L9-L14 Step 3 / Step 4 / the typo: sum box
    // =====================================================================================
    head(Ls(9), Ls(11) - .3, ['Step 3:', 'Total'], {box: [1, C.teal, tTotBox]});
    sub(Ls(9) + .25, Ls(11) - .3, 'add up all 16 digits');
    [1, 3, 5, 7, 9, 11, 13, 15].forEach((i, n) => {result(i, D[i], 'plain', tGrey + n*.08); sfx('tick', tGrey + n*.08, .08, 1200 + n*60)});
    const FIN = [8, 5, 6, 9, 2, 4, 7, 8, 0, 3, 8, 3, 3, 4, 3, 7];
    const tTerm = FIN.map((_, k) => tTerm0 + k*(t80 - tTerm0)/15);
    tTerm.forEach((x, k) => {pulse(k, x, .15); sfx('tick', x, .12, 1700 + k*40)});
    sfx('ding', t80, .3, 880); punch(t80, .05);
    head(Ls(11), Ls(12) - .3, ['Step 4:', 'Ends in 0'], {box: [1, C.orange, tEndsBox]});
    sub(Ls(11) + .25, Ls(12) - .3, "if it ends in 0, it's valid");
    sfx('tick', tZero, .2, 1500); sfx('ding', tValid, .3, 1320); sfx('bloop', tValid + .05, .25); punch(tValid, .04);
    star(930, 120, 90, [[tAllDone, tAllDone + 1.2]]);
    const box = mk(`<div style="position:relative;width:520px;height:240px;border-radius:22px;background:#fff">
      <div class="eq" style="position:absolute;left:0;right:0;top:18px;text-align:center;font:25px Mono;color:#374151;white-space:nowrap"></div>
      <div class="num" style="position:absolute;left:0;right:0;top:50px;height:150px;display:flex;justify-content:center;align-items:center;gap:6px;font:150px/150px Anton;color:${C.ink}"></div>
      <div class="tag" style="position:absolute;left:0;right:0;top:190px;height:40px;display:flex;justify-content:center"></div></div>`);
    const eq = box.querySelector('.eq'), num = box.querySelector('.num'), tagEl = box.querySelector('.tag'); let lastEq = '', lastNum = '', lastTag = '';
    const bx0 = tBox, bx1 = tGridOut;
    const boxDX = t => 700*eio((t - Ls(12))/.3) - 700*eio((t - tCardOut)/.35);
    items.push(t => {if (!show(box, t >= bx0 && t <= bx1 + .4)) return; const p = bo((t - bx0)/.45), out = eo((t - bx1)/.35);
      pos(box, 470 + boxDX(t), 1060); box.style.transform = `scale(${Math.max(p, 0)*(1 - .1*out)})`; box.style.opacity = clamp((t - bx0)/.2)*(1 - out); box.style.filter = out ? `blur(${out*12}px)` : '';
      // equation
      const n = tTerm.filter(x => t >= x).length;
      const e = FIN.slice(0, n).map((v, k) => k === 9 && t >= tTermFlip ? `<b style="color:${C.red}">8</b>` : v).join('+');
      if (e !== lastEq) {eq.innerHTML = e; lastEq = e}
      // number
      let val = FIN.slice(0, n).reduce((a, b) => a + b, 0); if (t >= tJump) val = Math.round(lerp(80, 85, eo((t - tJump)/Math.max(t85 - tJump, .2))));
      const red = t >= t85, green = t >= tValid && t < Ls(12) - .4;
      const col = red ? C.red : green ? C.green : C.ink, s = String(val);
      const zb = win(t, tZero, Ls(12) - .5, .2, .3), rz = t >= tNoZero ? .5 + .5*Math.sin((t - tNoZero)*9) : 0;
      const h = [...s].map((c, k) => {const last = k === s.length - 1;
        if (last && c === '0' && zb > 0) return `<span style="border-radius:10px;box-shadow:0 0 0 5px rgba(22,163,74,${zb.toFixed(2)});padding:0 6px">${c}</span>`;
        if (last && c === '5' && rz > 0) return `<span style="border-radius:50%;box-shadow:0 0 0 ${(4 + 8*rz).toFixed(1)}px rgba(220,38,38,${(.25 + .35*(1 - rz)).toFixed(2)});padding:0 10px">${c}</span>`;
        return `<span>${c}</span>`}).join('') + (red ? `<span style="display:inline-block;margin-left:22px;transform:scale(${Math.max(bo((t - t85)/.35), 0).toFixed(3)})">${XSVG(96, C.red, 16)}</span>` : '');
      if (h + col !== lastNum) {num.innerHTML = h; num.style.color = col; lastNum = h + col}
      const nk = tTerm.find(x => t >= x && t < x + .2); num.style.transform = `scale(${nk !== undefined ? 1.04 : 1 + .06*Math.sin(Math.PI*clamp((t - t80)/.3))})`;
      // border + tag
      const bc = red ? C.red : green ? C.green : null;
      box.firstElementChild.style.boxShadow = `${bc ? `inset 0 0 0 3px ${bc},` : ''}0 24px 40px -20px rgba(20,20,40,.35),0 0 0 1.5px rgba(0,0,0,.05)`;
      let tg = ''; if (green) tg = `<span style="display:flex;align-items:center;gap:6px;padding:4px 18px;border-radius:999px;background:${C.green};color:#fff;font:800 24px DM">${CHECK(24)}VALID</span>`;
      if (t >= tTypoC) tg = `<span style="padding:4px 20px;border-radius:999px;background:#FEE2E2;color:${C.red};font:800 24px DM;letter-spacing:2px;box-shadow:inset 0 0 0 2px ${C.red};display:inline-block;transform:scale(${lerp(1.6, 1, eo((t - tTypoC)/.18)).toFixed(3)})">TYPO CAUGHT</span>`;
      if (tg !== lastTag) {tagEl.innerHTML = tg; lastTag = tg}});
    // L12 change one number
    head(Ls(12), tInvalid - .05, ['Change', 'one', 'number'], {box: [1, C.red, tOne + .2]});
    sub(Ls(12) + .25, tInvalid - .05, 'this 3 becomes an 8');
    TI[9].rolls.push([tTileRoll, .45, 3, 8]); state(9, 'chg', tTileRoll + .4); result(9, 8, 'chg', tTileRoll + .5, 'flip');
    for (let d = 1; d <= 5; d++) sfx('tick', tTileRoll + .45*d/5*.85, .13, 2000 + d*120); sfx('thud', tTileRoll + .4, .2);
    // L13 invalid
    head(tInvalid, tSweep, ['Invalid'], {color: C.red, box: [0, C.red, t85]});
    sub(tInvalid + .25, tSweep, "85 doesn't end in 0");
    sfx('tick', tTermFlip, .2, 900); sfx('thud', t85, .35); shake(t85, 10);
    for (let k = 0; k < 5; k++) sfx('tick', lerp(tJump, t85, k/5), .12, 1800 + k*100);
    // L14 the checkout field again (callback to the hook)
    {const mf = mk(`<div style="position:relative;width:520px;height:96px;border-radius:14px;background:#FEF2F2;box-shadow:inset 0 0 0 3px ${C.red},0 16px 30px -16px rgba(20,20,40,.35);display:flex;align-items:center;justify-content:center;font:34px Mono;color:${C.ink};white-space:pre">4539 1488 0<b style="color:${C.red}">8</b>43 6467<div style="position:absolute;left:18px;top:-17px;padding:0 10px;background:#fff;border-radius:8px;font:800 22px DM;color:${C.red};display:flex;align-items:center">${WARN(22)}Invalid card number</div></div>`);
     sfx('swoosh', tSite, .2); sfx('pop', tSite + .1, .2, 660); sfx('thud', tTypoC, .3); punch(tTypoC, .05); sfx('tick', tShk, .15, 600);
     items.push(t => {if (!show(mf, t >= tSite && t <= tGridOut + .4)) return; const p = eo((t - tSite)/.4), out = eo((t - tGridOut)/.35);
       const sh = t > tShk && t < tShk + .35 ? 6*Math.sin((t - tShk)*55) : 0;
       pos(mf, 470 + sh, 1326 + (1 - p)*60); mf.style.opacity = p*(1 - out); mf.style.filter = out ? `blur(${out*12}px)` : '';});}

    // =====================================================================================
    // L15-L19 Luhn card, recap, save, comments, loop
    // =====================================================================================
    sweep(tSweep);
    head(Ls(15), Le(16) + .1, ['The', 'Luhn', 'algorithm'], {box: [1, C.ink, tLuhn]});
    sub(W(16, 'ibm'), Le(16) + .1, [['IBM', W(16, 'ibm')], ['·', W(16, '1950s')], ['1950s', W(16, '1950s')], ['·', W(16, 'still')], ['on almost every card', W(16, 'still')]]);
    {const rc = mk(`<div style="background:#fff;border-radius:999px;padding:14px 30px;font:700 30px DM;color:#9CA3AF;white-space:nowrap;box-shadow:0 16px 30px -14px rgba(20,20,40,.35)">${PL.map(([n]) => `<span>${n}</span>`).join(' · ')}</div>`);
     const rs = rc.querySelectorAll('span'); pop(rc, 0, 1120, tRecap, Le(16) + .1);
     items.push(t => {pos(rc, 640 - rc.offsetWidth/2, 1120); rs.forEach((s, i) => {const on = t >= tRecap + .3 + i*.3; s.style.color = on ? PL[i][1] : '#9CA3AF'})});
     PL.forEach((_, i) => sfx('tick', tRecap + .3 + i*.3, .14, 1200 + i*130));}
    // L17 save
    head(Ls(17), Le(17) + .15, ['Save', 'this'], {box: [1, C.green, tSave + .2]});
    sub(Ls(17) + .4, Le(17) + .15, 'try it on your own card');
    {const sv = mk(`<div style="position:relative;width:560px;height:130px;border-radius:18px;background:#fff;box-shadow:0 22px 40px -18px rgba(20,20,40,.4);display:flex;align-items:center;gap:26px;padding-left:34px;box-sizing:border-box">
       <svg class="rb" viewBox="0 0 56 72" width="56" height="72" style="overflow:visible"><path d="M6 4H50V68L28 52L6 68Z" stroke="${C.red}" stroke-width="6" stroke-linejoin="round"/></svg>
       <div><div style="font:50px/1 Anton;color:${C.ink}">SAVE THIS</div><div style="font:700 24px DM;color:#9CA3AF;margin-top:6px">@yourchannel</div></div></div>`);
     const rb = sv.querySelector('.rb'), rp = rb.querySelector('path'); pop(sv, 450, 900, tSave, Le(17) + .1); sfx('ding', tRibbon, .3, 1500);
     items.push(t => {const f = clamp((t - tRibbon)/.2); rp.setAttribute('fill', f > 0 ? mix('#FFFFFF', C.red, f) : '#fff'); rb.style.transform = `translateY(${8*eo(f)}px)`});}
    // L18 never post your number
    const bubble2 = (inner, ring = '#D1D5DB') => `<div style="position:relative;width:540px;border-radius:26px;background:#fff;box-shadow:0 22px 40px -18px rgba(20,20,40,.4);padding:24px 28px 26px 112px;box-sizing:border-box">
       <div class="av" style="position:absolute;left:24px;top:24px;width:64px;height:64px;border-radius:50%;background:#E5E7EB;box-shadow:0 0 0 5px ${ring}"></div>${inner}
       <svg viewBox="0 0 40 30" width="40" height="30" style="position:absolute;left:48px;bottom:-24px"><path d="M0 0H40L6 30Z" fill="#fff"/></svg></div>`;
    {const cm = mk(bubble2(`<div style="width:150px;height:16px;border-radius:8px;background:#E5E7EB;margin:6px 0 16px"></div>
       <div style="font:700 34px DM;color:${C.ink}">my card number:</div><div class="nb" style="position:relative;display:inline-block;font:700 34px DM;color:${C.ink};margin-top:4px">4539 1488 0343 6467<i style="position:absolute;left:-6px;top:50%;height:8px;margin-top:-4px;border-radius:4px;background:${C.red};display:block"></i></div>`));
     const nb = cm.querySelector('.nb'), sk = nb.querySelector('i'); pop(cm, 470, 830, Ls(18), Le(18) + .05); sfx('bloop', Ls(18), .25); sfx('thud', tPost + .15, .3);
     items.push(t => {const b = clamp((t - tPost)/.3), s2 = eo((t - tPost - .15)/.2); nb.style.filter = `blur(${(8*b).toFixed(1)}px)`; sk.style.width = (s2*(nb.offsetWidth + 12)) + 'px'; sk.style.filter = 'none'});
     const lk = mk(`<div style="display:flex;align-items:center;gap:16px;background:#fff;border-radius:999px;padding:12px 30px 12px 14px;font:800 32px DM;color:${C.ink};white-space:nowrap;box-shadow:0 16px 30px -14px rgba(20,20,40,.35)"><span style="width:50px;height:50px;border-radius:50%;background:${C.red};display:flex;align-items:center;justify-content:center">${IC.lock.replace('<svg ', '<svg width="30" height="30" ')}</span>keep it to yourself</div>`);
     pop(lk, 500, 1090, tComments, Le(18) + .05);}
    // L19 did yours land on zero?
    {const cm = mk(bubble2(`<div style="font:800 28px DM;color:${ACCENT};margin:2px 0 8px">your channel</div><div style="font:700 44px/1.15 DM;color:${C.ink}">Did yours land on <b style="color:${C.green}">0</b>?</div>`, ACCENT));
     cm.querySelector('.av').style.background = 'radial-gradient(circle at 35% 30%,#FFB27A,#FF6B2C 60%,#D9480F)';
     pop(cm, 470, 860, Ls(19), tLoop);
     const z = mk(`<div style="position:relative;font:170px/1 Anton;color:${C.green};text-shadow:0 14px 24px rgba(22,163,74,.35)">0<i style="position:absolute;left:50%;top:50%;width:160px;height:160px;margin:-80px 0 0 -80px;border-radius:50%;border:6px solid ${C.green};box-sizing:border-box;display:block"></i></div>`);
     const zr = z.querySelector('i'); pop(z, 820, 545, tZ, tLoop); sfx('ding', tZ + .05, .3, 1568); sfx('bloop', tZ + .5, .15);
     items.push(t => {const ph = ((t - tZ)/.5) % 1; zr.style.transform = `scale(${.7 + ph*.9})`; zr.style.opacity = (t >= tZ ? 1 - ph : 0).toFixed(2)});}
    // keep the dive's engine shrink sound under the voice ("last digit is")
    (EPISODE.sfx || []).forEach(c => {if (c[0] === 'shrink') c[2] = .28});
    // loop: the empty checkout slides back to its frame-0 spot
    CHECKOUT(tLoop + .1, END + 1, {text: ''}); sfx('swoosh', tLoop, .25);
  },
};

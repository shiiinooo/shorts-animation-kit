// Cutroom editor. Live program monitor (the composition's own render(t)), timeline, comments → Claude, code.
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
async function api(path, o = {}) {
  const init = {method: o.method || 'GET', headers: {}};
  if (o.body !== undefined) {
    if (typeof o.body === 'string') { init.body = o.body; init.headers['content-type'] = 'text/plain'; }
    else { init.body = JSON.stringify(o.body); init.headers['content-type'] = 'application/json'; }
  }
  const r = await fetch(path, init);
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json() : await r.text();
  if (!r.ok) throw new Error(data && data.error || data || r.statusText);
  return data;
}
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', ms); }

const S = {
  proj: null, ep: null, info: null, win: null, ready: false, ver: 0,
  dur: 10, fps: 30, t: 0, playing: false, rate: 1, loop: false, inP: null, outP: null,
  talk: [], marks: [], beats: [], sfx: [], stage: {w: 1080, h: 1920},
  comments: [], selC: null, selTalk: null, src: 'live', tool: 'rect', commenting: false, draft: null,
  pps: 40, renderMs: 0, err: null,
};

/* ------------------------------------------------------------------ audio: one WebAudio clock */
const AC = new (window.AudioContext || window.webkitAudioContext)();
const master = AC.createGain(); master.connect(AC.destination);
const voGain = AC.createGain(); voGain.connect(master);
const sfxGain = AC.createGain(); sfxGain.gain.value = .7; sfxGain.connect(master);
let voBuf = null, voPeaks = null, sfxBufs = {}, nodes = [], clock = {ctx0: 0, t0: 0, perf0: 0};
const rv = $('#rvideo');

function curT() {
  if (S.src === 'render') return rv.currentTime;
  if (S.rate === 1) return clock.t0 + (AC.currentTime - clock.ctx0);
  return clock.t0 + (performance.now() - clock.perf0) / 1000 * S.rate;
}
// browsers keep an AudioContext muted until a user gesture: unlock on the first click/key, and show the state
async function unlockAudio() { if (AC.state !== 'running') { try { await AC.resume(); } catch (_) {} } audioBadge(); }
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, unlockAudio, {capture: true}));
AC.onstatechange = () => audioBadge();
function audioBadge() {
  const el = $('#audioState'); if (!el) return;
  const ok = AC.state === 'running', vo = !!voBuf, n = Object.values(sfxBufs).filter(Boolean).length;
  el.textContent = !ok ? '🔇 click to enable sound' : `🔊 ${vo ? 'voice' : 'no voice'} · ${n} sfx`;
  el.classList.toggle('bad', !ok || !vo);
}
async function play(rate = 1) {
  if (AC.state !== 'running') { await unlockAudio(); }
  if (S.playing) stop();
  S.rate = rate; S.playing = true; S.lastCue = S.t;
  if (S.t >= S.dur - 1 / S.fps && rate > 0) S.t = S.inP ?? 0;
  if (S.src === 'render') { rv.currentTime = S.t; rv.playbackRate = Math.abs(rate); rv.play(); }
  else {
    AC.resume();
    clock = {ctx0: AC.currentTime + .04, t0: S.t, perf0: performance.now()};
    if (rate === 1 && voBuf) { const s = AC.createBufferSource(); s.buffer = voBuf; s.connect(voGain); s.start(clock.ctx0, Math.max(0, S.t)); nodes.push(s); }
  }
  $('#bPlay').textContent = '❚❚';
  requestAnimationFrame(tick);
}
function stop() {
  nodes.forEach(n => { try { n.stop(); } catch (_) {} }); nodes = [];
  if (S.src === 'render') rv.pause();
  S.playing = false; S.rate = 1; $('#bPlay').textContent = '▶';
}
function toggle() { S.playing ? stop() : play(1); }
function scheduleSfx(t) {
  if (S.rate !== 1 || S.src === 'render') return;
  const ahead = t + .2;
  for (const c of S.sfx) {
    if (c[1] > S.lastCue && c[1] <= ahead) {
      const b = sfxBufs[c[0]]; if (!b) continue;
      const s = AC.createBufferSource(); s.buffer = b; const g = AC.createGain(); g.gain.value = Math.min(1.2, (c[2] ?? .3) * 1.8);
      s.connect(g); g.connect(sfxGain); s.start(Math.max(AC.currentTime, clock.ctx0 + (c[1] - clock.t0))); nodes.push(s);
    }
  }
  S.lastCue = Math.max(S.lastCue, ahead);
}
function tick() {
  if (!S.playing) return;
  let t = curT();
  const end = S.loop && S.outP != null ? S.outP : S.dur, start = S.loop && S.inP != null ? S.inP : 0;
  if (S.rate > 0 && t >= end) { if (S.loop) { S.t = start; play(S.rate); return; } t = S.dur; S.t = t; stop(); draw(); return; }
  if (S.rate < 0 && t <= 0) { S.t = 0; stop(); draw(); return; }
  S.t = t; scheduleSfx(t); draw();
  requestAnimationFrame(tick);
}
let drawPending = false;
function requestDraw() { if (S.playing || drawPending) return; drawPending = true; requestAnimationFrame(() => { drawPending = false; draw(); }); }
function seek(t, keepPlaying = true) {
  t = clamp(t, 0, S.dur); const was = S.playing && keepPlaying, rate = S.rate;
  if (S.playing) stop(); S.t = t;
  if (S.src === 'render') rv.currentTime = t;
  if (was) play(rate); else requestDraw();
}
const snapF = t => Math.round(t * S.fps) / S.fps;

/* ------------------------------------------------------------------ drawing */
function renderLive(t) {
  if (!S.win || !S.ready || S.src !== 'live') return;
  const a = performance.now();
  try { S.win.render(t); if (S.err && S.err.startsWith('render')) hideErr(); }
  catch (e) { showErr('render(' + t.toFixed(2) + '): ' + (e && e.stack || e)); }
  S.renderMs = S.renderMs * .85 + (performance.now() - a) * .15;
}
function draw() {
  renderLive(S.t);
  if (S.src === 'render' && !S.playing && Math.abs(rv.currentTime - S.t) > .5 / S.fps) rv.currentTime = S.t;
  $('#tc').textContent = fmt(S.t); $('#fr').textContent = 'f ' + Math.round(S.t * S.fps);
  $('#perf').textContent = S.src === 'live' && S.ready ? `${S.renderMs.toFixed(0)} ms/f` : '';
  $('#playhead').style.left = (S.t * S.pps) + 'px';
  followPlayhead();
  drawOverlay();
  highlightTalk();
}
function followPlayhead() {
  if (!S.playing) return;
  const b = $('#tlBody'), x = S.t * S.pps;
  if (x < b.scrollLeft + 40 || x > b.scrollLeft + b.clientWidth - 60) b.scrollLeft = x - 120;
}

/* ------------------------------------------------------------------ monitor layout */
function fit() {
  const m = $('#monitor'), r = m.getBoundingClientRect(), {w, h} = S.stage;
  const sc = Math.min((r.width - 24) / w, (r.height - 24) / h);
  const scr = $('#screen'), W = Math.round(w * sc), H = Math.round(h * sc);
  scr.style.width = W + 'px'; scr.style.height = H + 'px';
  scr.style.left = Math.round((r.width - W) / 2) + 'px'; scr.style.top = Math.round((r.height - H) / 2) + 'px';
  const f = $('#frame'); f.style.width = w + 'px'; f.style.height = h + 'px'; f.style.transform = `scale(${sc})`;
  const o = $('#overlay'), dpr = devicePixelRatio || 1; o.width = W * dpr; o.height = H * dpr;
  S.scale = sc; drawOverlay();
}
addEventListener('resize', () => { fit(); layoutTimeline(); });

/* ------------------------------------------------------------------ loading an episode */
window.addEventListener('message', e => { if (e.data && e.data.cutroom === 'error') showErr(`${e.data.msg}${e.data.src ? `  (${e.data.src}:${e.data.line})` : ''}`); });
function showErr(m) { S.err = String(m); const el = $('#err'); el.textContent = S.err; el.style.display = 'block'; }
function hideErr() { S.err = null; $('#err').style.display = 'none'; }

async function loadProject() {
  S.proj = await api('/api/project');
  $('#projName').textContent = '· ' + S.proj.name; S.fps = S.proj.fps;
  const sel = $('#epSel'); sel.innerHTML = S.proj.episodes.map(e => `<option>${esc(e)}</option>`).join('');
  const want = new URLSearchParams(location.search).get('ep') || localStorage.getItem('cutroom.ep') || S.proj.default || S.proj.episodes[S.proj.episodes.length - 1];
  sel.value = S.proj.episodes.includes(want) ? want : S.proj.episodes[S.proj.episodes.length - 1];
  sel.onchange = () => loadEp(sel.value);
  await loadEp(sel.value);
  pollStatus(); setInterval(pollStatus, 3000);
}
async function loadEp(ep) {
  stop(); S.ep = ep; sfxBufs = {}; S.selC = null; S.selTalk = null; S.inP = S.outP = null; try { localStorage.setItem('cutroom.ep', ep); } catch (_) {}
  history.replaceState(null, '', '?ep=' + encodeURIComponent(ep));
  S.info = await api(`/api/ep/${ep}/info`);
  $('#cmdBtns').innerHTML = Object.entries(S.info.commands).map(([k, l]) => `<button data-cmd="${esc(k)}">${esc(l)}</button>`).join('');
  $$('#cmdBtns button').forEach(b => b.onclick = () => runCmd(b.dataset.cmd));
  rv.src = S.info.renders.includes('renders/final.mp4') ? `/media/${ep}/renders/final.mp4` : (S.info.renders[0] ? `/media/${ep}/${S.info.renders[0]}` : '');
  connectEvents(); loadFiles(); await loadComments();
  await reloadComp(0, true);
  loadAudio();
}
function reloadComp(t = S.t, first = false) {
  return new Promise(res => {
    const f = $('#frame'); S.ready = false; S.win = null; $('#loading').style.display = 'block';
    f.onload = async () => {
      const w = f.contentWindow;
      try {
        const info = await w.ready;
        const E = w.__cutroom.ep() || {};
        S.win = w; S.ready = true; hideErr();
        S.dur = +(info && info.duration || E.duration || 10); S.sfx = (info && info.sfx) || E.sfx || [];
        S.talk = (E.talk || []).map((r, i) => ({i, s: +r[0], e: +r[1], text: String(r[2] ?? ''), words: Array.isArray(r[3]) ? r[3] : null}));
        S.beats = E.beats || []; S.marks = (E.markers || []).map(m => Array.isArray(m) ? {t: +m[0], label: String(m[1] ?? '')} : m);
        S.stage = E.stage && E.stage.w ? E.stage : {w: S.proj.viewport[0], h: S.proj.viewport[1]};
        S.t = clamp(t, 0, S.dur);
        $('#durTxt').textContent = ' / ' + fmt(S.dur);
        fit(); if (first) zoomFit(); else layoutTimeline(); loadSfx(); renderInspector(); renderEpInfo();
      } catch (e) { showErr('load: ' + (e && e.stack || e)); }
      $('#loading').style.display = 'none'; requestDraw(); res();
    };
    f.src = `/comp/${S.ep}/${S.info.entry}?v=${++S.ver}`;
  });
}
async function loadAudio() {
  voBuf = null; voPeaks = null; drawWave();
  try {
    if (S.info.audio) voBuf = await AC.decodeAudioData(await (await fetch(S.info.audio)).arrayBuffer());
    else if (S.info.segments.length && S.talk.length) {   // one clip per talk line: lay them out on their lines
      const bufs = await Promise.all(S.info.segments.map(async u => AC.decodeAudioData(await (await fetch(u)).arrayBuffer())));
      const sr = bufs[0].sampleRate, out = AC.createBuffer(1, Math.ceil((S.dur + 2) * sr), sr), d = out.getChannelData(0);
      bufs.forEach((b, i) => { const st = Math.round((S.talk[i] ? S.talk[i].s : 0) * sr), x = b.getChannelData(0); for (let k = 0; k < x.length && st + k < d.length; k++) d[st + k] += x[k]; });
      voBuf = out;
    }
  } catch (e) { toast('Voice: ' + e.message); }
  if (voBuf) { const x = voBuf.getChannelData(0), per = Math.floor(voBuf.sampleRate / 200); voPeaks = new Float32Array(Math.ceil(x.length / per)); for (let i = 0; i < voPeaks.length; i++) { let m = 0; for (let k = i * per, e = Math.min(x.length, k + per); k < e; k++) m = Math.max(m, Math.abs(x[k])); voPeaks[i] = m; } }
  drawWave(); audioBadge();
}
async function loadSfx() {
  const ep = S.ep, kinds = [...new Set(S.sfx.map(c => c[0]))].filter(k => !(k in sfxBufs));
  await Promise.all(kinds.map(async k => {
    sfxBufs[k] = null;
    try { const r = await fetch(`/sfx/${ep}/${k}.wav`); if (r.ok && S.ep === ep) sfxBufs[k] = await AC.decodeAudioData(await r.arrayBuffer()); } catch (_) {}
  }));
  audioBadge();
}

/* ------------------------------------------------------------------ server events */
let es = null;
function connectEvents() {
  if (es) es.close();
  es = new EventSource('/api/events?ep=' + encodeURIComponent(S.ep));
  es.onmessage = async ev => {
    const m = JSON.parse(ev.data);
    if (m.type === 'reload') { const was = S.playing; stop(); toast('Files changed: reloading the preview'); await reloadComp(S.t); loadFiles(true); if (was) play(); }
    else if (m.type === 'comments') loadComments();
    else if (m.type === 'job') onJob(m);
  };
}
async function pollStatus() {
  try {
    const s = await api('/api/status'), el = $('#claude');
    el.classList.toggle('live', s.claude_watching); el.classList.toggle('queued', !s.claude_watching && s.queued > 0);
    $('#claudeTxt').textContent = s.claude_watching ? (s.queued ? `Claude watching · ${s.queued} queued` : 'Claude is watching') : (s.queued ? `${s.queued} queued for Claude` : 'Claude');
    el.title = s.claude_watching ? 'Claude is waiting for comments: a new one reaches the chat right away.'
      : 'Comments are queued. They reach Claude automatically with your next chat message (or right away when Claude is watching).';
  } catch (_) {}
}

/* ------------------------------------------------------------------ timeline */
function zoomFit() { const w = $('#tlBody').clientWidth - 30; S.pps = clamp(w / Math.max(S.dur, 1), 4, 600); layoutTimeline(); }
function zoom(k, anchorT = S.t) {
  const b = $('#tlBody'), x0 = anchorT * S.pps - b.scrollLeft;
  S.pps = clamp(S.pps * k, 4, 600); layoutTimeline(); b.scrollLeft = anchorT * S.pps - x0;
}
function layoutTimeline() {
  const W = Math.ceil(S.dur * S.pps) + 200;
  $('#tlInner').style.width = W + 'px';
  const lane = k => $(`.lane[data-k="${k}"]`);
  // talk
  lane('talk').innerHTML = S.talk.map(c => `<div class="clip${S.selTalk === c.i ? ' sel' : ''}" data-i="${c.i}" style="left:${c.s * S.pps}px;width:${Math.max(4, (c.e - c.s) * S.pps)}px" title="${esc(c.text)}">`
    + `<div class="eL"></div>${c.i + 1}. ${esc(c.text)}${(c.words || []).map(w => `<div class="w" style="left:${(w - c.s) * S.pps}px"></div>`).join('')}<div class="eR"></div></div>`).join('');
  // beats + markers
  const bt = S.beats.length > 2 ? S.beats.slice(0, -1).map((b, i) => `<div class="seg-b" style="left:${b * S.pps}px;width:${(S.beats[i + 1] - b) * S.pps - 2}px" title="beat ${i + 1}"></div>`).join('') : '';
  lane('marks').innerHTML = bt + S.marks.map(m => `<div class="mark" style="left:${m.t * S.pps}px">${esc(m.label)}</div>`).join('');
  // sfx
  lane('sfx').innerHTML = S.sfx.map(c => `<div class="cue" style="left:${c[1] * S.pps}px" title="${esc(c[0])} @ ${c[1].toFixed(2)}s · gain ${c[2]}"><span>${S.pps > 60 ? esc(c[0]) : ''}</span></div>`).join('');
  layoutComments();
  layoutInOut(); drawRuler(); drawWave(); draw();
  bindClips();
}
function layoutComments() {
  const vis = S.comments.filter(c => c.status !== 'resolved' || $('#showResolved').checked);
  $('.lane[data-k="comments"]').innerHTML = vis.map(c => (c.range ? `<div class="crange" style="left:${c.range[0] * S.pps}px;width:${(c.range[1] - c.range[0]) * S.pps}px"></div>` : '')
    + `<div class="cmk ${c.status}" data-id="${c.id}" style="left:${c.t * S.pps}px" title="${esc(c.id + ': ' + c.text)}">${c.id.slice(1).replace(/^0+/, '')}</div>`).join('');
  $$('.cmk').forEach(el => el.onclick = e => { e.stopPropagation(); selectComment(el.dataset.id, true); });
}
function layoutInOut() {
  const b = $('#inoutBox');
  if (S.inP == null && S.outP == null) { b.style.display = 'none'; $('#inout').textContent = ''; return; }
  const a = S.inP ?? 0, z = S.outP ?? S.dur;
  b.style.display = 'block'; b.style.left = a * S.pps + 'px'; b.style.width = (z - a) * S.pps + 'px';
  $('#inout').textContent = `In ${fmt(a)} · Out ${fmt(z)} · ${(z - a).toFixed(2)} s${S.loop ? ' · loop' : ''}`;
}
function drawRuler() {
  const c = $('#ruler'), b = $('#tlBody'), dpr = devicePixelRatio || 1, W = b.clientWidth, H = 26;
  c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px';
  const g = c.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  const x0 = b.scrollLeft, steps = [.1, .25, .5, 1, 2, 5, 10, 15, 30, 60], major = steps.find(s => s * S.pps >= 70) || 60, minor = major / 5;
  g.fillStyle = '#878a94'; g.strokeStyle = '#3a3c44'; g.font = '10.5px ui-monospace,Menlo,monospace';
  for (let t = Math.floor(x0 / S.pps / minor) * minor; t * S.pps < x0 + W; t += minor) {
    const x = Math.round(t * S.pps - x0) + .5, isM = Math.abs(t / major - Math.round(t / major)) < 1e-6;
    g.beginPath(); g.moveTo(x, isM ? 10 : 18); g.lineTo(x, H); g.stroke();
    if (isM) g.fillText(fmt(Math.max(0, t)).replace(/\.00$/, ''), x + 3, 10);
  }
}
function drawWave() {
  const c = $('#wave'), b = $('#tlBody'), dpr = devicePixelRatio || 1, W = b.clientWidth, H = 69;
  c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px';
  const g = c.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  if (!voPeaks) { g.fillStyle = '#5c5f68'; g.font = '11px sans-serif'; g.fillText(S.info && (S.info.audio || S.info.segments.length) ? 'loading voice…' : 'no voice file', 10, 38); return; }
  g.fillStyle = '#3f8f8a'; const x0 = b.scrollLeft, mid = H / 2;
  for (let x = 0; x < W; x++) {
    const t0 = (x0 + x) / S.pps, t1 = (x0 + x + 1) / S.pps; let m = 0;
    for (let i = Math.floor(t0 * 200); i < Math.ceil(t1 * 200) && i < voPeaks.length; i++) m = Math.max(m, voPeaks[i]);
    const h = Math.max(1, m * (H - 8)); g.fillRect(x, mid - h / 2, 1, h);
  }
}
$('#tlBody').addEventListener('scroll', () => { drawRuler(); drawWave(); });
$('#tlBody').addEventListener('wheel', e => {
  if (e.ctrlKey || e.metaKey) { e.preventDefault(); const r = $('#tlBody').getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, ($('#tlBody').scrollLeft + e.clientX - r.left) / S.pps); }
  else if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $('#tlBody').scrollLeft += e.deltaY; e.preventDefault(); }
}, {passive: false});
function tAt(clientX) { const b = $('#tlBody'), r = b.getBoundingClientRect(); return clamp((clientX - r.left + b.scrollLeft) / S.pps, 0, S.dur); }
$('#tlInner').addEventListener('mousedown', e => {
  if (e.target.closest('.clip,.cmk')) return;
  const go = ev => seek(snapF(tAt(ev.clientX)), false);
  go(e); const up = () => { removeEventListener('mousemove', go); removeEventListener('mouseup', up); };
  addEventListener('mousemove', go); addEventListener('mouseup', up);
});
function bindClips() {
  $$('.clip').forEach(el => {
    const c = S.talk[+el.dataset.i];
    el.ondblclick = () => { selectTalk(c.i); setTab('right', 'inspector'); setTimeout(() => $('#tText') && $('#tText').focus(), 30); };
    el.onmousedown = e => {
      e.stopPropagation(); selectTalk(c.i, false);
      const mode = e.target.classList.contains('eL') ? 'L' : e.target.classList.contains('eR') ? 'R' : 'M';
      const x0 = e.clientX, s0 = c.s, e0 = c.e; let moved = false;
      const snapTo = t => { const pts = [S.t, ...S.talk.filter(o => o !== c).flatMap(o => [o.s, o.e])]; for (const p of pts) if (Math.abs(p - t) * S.pps < 7) return p; return Math.round(t * 100) / 100; };
      const mv = ev => {
        const d = (ev.clientX - x0) / S.pps; if (Math.abs(ev.clientX - x0) > 2) moved = true; if (!moved) return;
        el.classList.add('drag');
        if (mode === 'M') { const ns = snapTo(s0 + d); c.s = ns; c.e = ns + (e0 - s0); }
        if (mode === 'L') c.s = Math.min(snapTo(s0 + d), c.e - .1);
        if (mode === 'R') c.e = Math.max(snapTo(e0 + d), c.s + .1);
        el.style.left = c.s * S.pps + 'px'; el.style.width = (c.e - c.s) * S.pps + 'px';
        $('#tc').textContent = fmt(mode === 'R' ? c.e : c.s);
      };
      const up = async () => {
        removeEventListener('mousemove', mv); removeEventListener('mouseup', up); el.classList.remove('drag');
        if (!moved) { seek(c.s, false); return; }
        await saveTalk(c, s0, e0);
      };
      addEventListener('mousemove', mv); addEventListener('mouseup', up);
    };
  });
}
async function saveTalk(c, s0, e0, newText) {
  try {
    await api(`/api/ep/${S.ep}/talk`, {method: 'POST', body: {old_text: c.text, start: c.s, end: c.e, text: newText ?? c.text}});
    toast(`Line ${c.i + 1}: ${c.s.toFixed(2)} → ${c.e.toFixed(2)} s saved to ${S.info.episode_file}`);
  } catch (err) { c.s = s0; c.e = e0; layoutTimeline(); toast('Not saved: ' + err.message, 5000); }
}
function highlightTalk() {
  const i = S.talk.findIndex(c => S.t >= c.s && S.t < c.e);
  if (i === S.curTalk) return; S.curTalk = i;
  $$('.clip').forEach(el => el.style.filter = +el.dataset.i === i ? 'brightness(1.35)' : '');
}

/* ------------------------------------------------------------------ comments */
async function loadComments() {
  S.comments = await api(`/api/ep/${S.ep}/comments`);
  const open = S.comments.filter(c => c.status !== 'resolved' && c.status !== 'wontfix').length;
  $('#cCount').textContent = open ? open : '';
  renderCommentList(); layoutComments(); if (S.selC) renderInspector(); drawOverlay(); pollStatus();
}
function renderCommentList() {
  const show = $('#showResolved').checked, list = S.comments.filter(c => show || (c.status !== 'resolved' && c.status !== 'wontfix')).slice().reverse();
  $('#cList').innerHTML = list.length ? list.map(c => `<div class="cc${S.selC === c.id ? ' sel' : ''}" data-id="${c.id}">
      ${c.still ? `<img loading="lazy" src="/media/${S.ep}/${c.still}?v=${c.created}">` : '<div class="ph">—</div>'}
      <div><div class="meta"><b>${c.id}</b> <span>${fmt(c.t)}</span><span>f ${c.frame}</span><span class="grow"></span><span class="chip ${c.status}">${c.status}</span></div>
      <div class="txt">${esc(c.text) || '<span class="dim">(mark only)</span>'}</div>
      ${c.replies.map(r => `<div class="rep ${r.by === 'you' ? 'you' : ''}"><b>${esc(r.by)}:</b> ${esc(r.text)}</div>`).join('')}
      <div class="acts">${c.status === 'resolved' || c.status === 'wontfix' ? `<button data-a="reopen">Reopen</button>` : `<button data-a="resolve">Resolve</button>`}
        <button data-a="reply">Reply</button><button data-a="del">Delete</button></div></div></div>`).join('')
    : `<div class="empty">No comments yet.<br><br>Pause on a frame, press <b>C</b> (or 💬 Comment), mark the spot, type what should change and press Enter. Claude gets the exact frame.</div>`;
  $$('.cc').forEach(el => {
    el.onclick = e => { if (e.target.closest('button')) return; selectComment(el.dataset.id, true); };
    $$('button', el).forEach(b => b.onclick = () => commentAction(el.dataset.id, b.dataset.a));
  });
}
$('#showResolved').onchange = () => { renderCommentList(); layoutComments(); };
async function commentAction(id, a) {
  if (a === 'resolve') await api(`/api/ep/${S.ep}/comments/${id}`, {method: 'PATCH', body: {status: 'resolved'}});
  if (a === 'reopen') await api(`/api/ep/${S.ep}/comments/${id}`, {method: 'PATCH', body: {status: 'queued'}});
  if (a === 'del' && confirmDel(id)) await api(`/api/ep/${S.ep}/comments/${id}`, {method: 'DELETE'});
  if (a === 'reply') { selectComment(id, true); setTab('right', 'inspector'); setTimeout(() => $('#cReply') && $('#cReply').focus(), 30); return; }
  loadComments();
}
function confirmDel(id) { const el = $(`.cc[data-id="${id}"] [data-a="del"]`); if (el && el.dataset.armed) return true; if (el) { el.dataset.armed = 1; el.textContent = 'Sure?'; } return false; }
function selectComment(id, go) {
  S.selC = id; S.selTalk = null; const c = S.comments.find(x => x.id === id); if (!c) return;
  if (go) seek(c.t, false);
  if (c.range) { S.inP = c.range[0]; S.outP = c.range[1]; layoutInOut(); }
  renderCommentList(); renderInspector(); setTab('right', 'inspector'); drawOverlay();
}
function selectTalk(i, go = true) { S.selTalk = i; S.selC = null; $$('.clip').forEach(el => el.classList.toggle('sel', +el.dataset.i === i)); renderInspector(); if (go) seek(S.talk[i].s, false); }

/* comment tool: draw on the overlay */
function setCommenting(on) {
  S.commenting = on; $('#monitor').classList.toggle('commenting', on); $('#commentBtn').classList.toggle('on', on);
  $$('#toolSeg button').forEach(b => b.classList.toggle('on', on && b.dataset.tool === S.tool));
  if (on) { if (S.playing) stop(); toast('Mark the spot on the frame (or press Enter for a note without a mark)'); }
  else { S.draft = null; hidePop(); drawOverlay(); }
}
$('#commentBtn').onclick = () => setCommenting(!S.commenting);
$$('#toolSeg button').forEach(b => b.onclick = () => { S.tool = b.dataset.tool; setCommenting(true); });
const ov = $('#overlay');
const norm = e => { const r = ov.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; };
ov.addEventListener('mousedown', e => {
  if (!S.commenting || $('#pop').style.display === 'block') return;
  const p = norm(e); S.draft = {kind: S.tool, pts: [p, p]};
  const mv = ev => { const q = norm(ev); if (S.tool === 'pen') S.draft.pts.push(q); else S.draft.pts[1] = q; drawOverlay(); };
  const up = () => {
    removeEventListener('mousemove', mv); removeEventListener('mouseup', up);
    const [a, b] = [S.draft.pts[0], S.draft.pts[S.draft.pts.length - 1]], small = Math.hypot((a[0] - b[0]) * S.stage.w, (a[1] - b[1]) * S.stage.h) < 18;
    if (small && S.draft.kind !== 'pen') S.draft = {kind: 'point', pts: [a]};
    drawOverlay(); showPop();
  };
  addEventListener('mousemove', mv); addEventListener('mouseup', up);
});
function shapeDraw(g, sh, W, H, lw, full) {
  if (!sh || !sh.pts || !sh.pts.length) return;
  const P = sh.pts.map(([x, y]) => [x * W, y * H]); g.save();
  g.lineWidth = lw; g.strokeStyle = '#ff9f43'; g.fillStyle = 'rgba(255,159,67,.14)'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = lw * 2; g.lineJoin = g.lineCap = 'round';
  if (sh.kind === 'rect') { const [a, b] = [P[0], P[P.length - 1]]; g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); g.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); }
  if (sh.kind === 'point') { g.beginPath(); g.arc(P[0][0], P[0][1], lw * 5, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(P[0][0], P[0][1], lw * 1.2, 0, 7); g.fillStyle = '#ff9f43'; g.fill(); }
  if (sh.kind === 'arrow') { const [a, b] = [P[0], P[P.length - 1]], an = Math.atan2(b[1] - a[1], b[0] - a[0]), h = lw * 6; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] - h * Math.cos(an - .45), b[1] - h * Math.sin(an - .45)); g.lineTo(b[0] - h * Math.cos(an + .45), b[1] - h * Math.sin(an + .45)); g.closePath(); g.fillStyle = '#ff9f43'; g.fill(); }
  if (sh.kind === 'pen') { g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
  if (full && full.label) { g.shadowBlur = 0; g.font = `800 ${lw * 9}px sans-serif`; const [x, y] = P[0]; g.fillStyle = '#ff9f43'; g.fillRect(x - 2, y - lw * 12, g.measureText(full.label).width + lw * 3, lw * 11); g.fillStyle = '#111'; g.fillText(full.label, x, y - lw * 3.5); }
  g.restore();
}
function drawOverlay() {
  const o = $('#overlay'), g = o.getContext('2d'); g.clearRect(0, 0, o.width, o.height);
  const lw = 2.5 * (devicePixelRatio || 1);
  if (S.draft) shapeDraw(g, S.draft, o.width, o.height, lw);
  const c = S.selC && S.comments.find(x => x.id === S.selC);
  if (c && !S.draft && Math.abs(c.t - S.t) < 1.01 / S.fps) shapeDraw(g, c.shape, o.width, o.height, lw, {label: c.id});
  if (!S.commenting) for (const x of S.comments) if (x.id !== S.selC && x.status !== 'resolved' && x.status !== 'wontfix' && Math.abs(x.t - S.t) < .51 / S.fps) shapeDraw(g, x.shape, o.width, o.height, lw * .7, {label: x.id});
}
function showPop() {
  const pop = $('#pop'), m = $('#monitor').getBoundingClientRect(), scr = $('#screen').getBoundingClientRect();
  let x = scr.right - m.left + 10, y = scr.top - m.top + 10;
  if (S.draft) { const p = S.draft.pts[S.draft.pts.length - 1]; x = scr.left - m.left + p[0] * scr.width + 14; y = scr.top - m.top + p[1] * scr.height + 10; }
  x = clamp(x, 8, m.width - 350); y = clamp(y, 8, m.height - 170);
  pop.style.left = x + 'px'; pop.style.top = y + 'px'; pop.style.display = 'block';
  const line = talkAt(S.t);
  $('#popH').innerHTML = `Comment at <b>${fmt(S.t)}</b> · frame ${Math.round(S.t * S.fps)}${S.inP != null && S.outP != null ? ` · range ${fmt(S.inP)}→${fmt(S.outP)}` : ''}${line ? `<br>Line ${line.i + 1}: “${esc(line.text)}”` : ''}`;
  $('#popNote').textContent = S.info.stills ? '' : 'no exact frame capture (playwright missing)';
  $('#popTxt').value = ''; setTimeout(() => $('#popTxt').focus(), 20);
}
function hidePop() { $('#pop').style.display = 'none'; }
$('#popCancel').onclick = () => setCommenting(false);
$('#popSend').onclick = () => sendComment();
$('#popTxt').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendComment(); } if (e.key === 'Escape') setCommenting(false); });
function talkAt(t) { return S.talk.find(c => t >= c.s && t < c.e) || null; }
function contextAt(t) {
  const c = talkAt(t); if (!c) return {};
  let word = null; if (c.words) { const ws = c.text.split(/\s+/); let k = -1; c.words.forEach((w, i) => { if (t >= w) k = i; }); if (k >= 0) word = ws[k]; }
  return {line: c.i + 1, text: c.text, word};
}
async function sendComment() {
  const text = $('#popTxt').value.trim(), shape = S.draft, t = S.t, frame = Math.round(t * S.fps);
  if (!text && !shape) { toast('Type what should change, or mark the frame'); return; }
  $('#popSend').disabled = true; $('#popNote').textContent = 'capturing the exact frame…';
  const body = {t, frame, fps: S.fps, shape, text, range: S.inP != null && S.outP != null ? [S.inP, S.outP] : null, context: contextAt(t)};
  try {
    const r = await fetch(`/api/ep/${S.ep}/still?t=${t.toFixed(4)}`);
    if (!r.ok) throw new Error((await r.json()).error);
    const img = await createImageBitmap(await r.blob()), c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0); body.png_clean = c.toDataURL('image/png');
    shapeDraw(g, shape, c.width, c.height, Math.max(4, c.width / 220)); body.png = c.toDataURL('image/png');
  } catch (e) { body.capture_error = String(e.message || e); }
  try { const c = await api(`/api/ep/${S.ep}/comments`, {method: 'POST', body}); toast(`${c.id} queued for Claude`); S.selC = c.id; }
  catch (e) { toast('Comment not saved: ' + e.message, 5000); }
  $('#popSend').disabled = false; setCommenting(false); await loadComments();
}

/* ------------------------------------------------------------------ inspector */
function renderInspector() {
  const el = $('#insp');
  const c = S.selC && S.comments.find(x => x.id === S.selC);
  if (c) {
    el.innerHTML = `<h3>${c.id} · <span class="chip ${c.status}">${c.status}</span></h3>
      <div class="dim">${fmt(c.t)} · frame ${c.frame}${c.range ? ` · range ${fmt(c.range[0])}→${fmt(c.range[1])}` : ''}${c.context && c.context.line ? `<br>Line ${c.context.line}: “${esc(c.context.text)}”` : ''}</div>
      ${c.still ? `<img src="/media/${S.ep}/${c.still}?v=${c.created}">` : `<div class="dim">${esc(c.capture_error || 'no frame')}</div>`}
      <label>Comment<textarea id="cText" rows="3">${esc(c.text)}</textarea></label>
      <div class="row"><button id="cSave">Save text</button><button id="cGo">Go to frame</button></div>
      ${c.replies.map(r => `<div class="dim"><b>${esc(r.by)}</b> · ${esc(r.at)}<br><span style="color:var(--text);white-space:pre-wrap">${esc(r.text)}</span></div>`).join('')}
      <label>Reply (re-queues it for Claude)<textarea id="cReply" rows="2" placeholder="Not quite: …"></textarea></label>
      <div class="row"><button id="cRep" class="accent">Send reply</button></div>`;
    $('#cSave').onclick = async () => { await api(`/api/ep/${S.ep}/comments/${c.id}`, {method: 'PATCH', body: {text: $('#cText').value}}); loadComments(); toast('Saved'); };
    $('#cGo').onclick = () => seek(c.t, false);
    $('#cRep').onclick = async () => { const v = $('#cReply').value.trim(); if (!v) return; await api(`/api/ep/${S.ep}/comments/${c.id}`, {method: 'PATCH', body: {reply: v, by: 'you', status: 'queued'}}); loadComments(); toast('Reply queued for Claude'); };
    return;
  }
  const t = S.selTalk != null && S.talk[S.selTalk];
  if (t) {
    el.innerHTML = `<h3>Talk line ${t.i + 1}</h3>
      <div class="row"><label>Start (s)<input id="tS" type="number" step=".01" value="${t.s.toFixed(2)}"></label><label>End (s)<input id="tE" type="number" step=".01" value="${t.e.toFixed(2)}"></label></div>
      <label>Text<textarea id="tText" rows="3">${esc(t.text)}</textarea></label>
      <div class="row"><button id="tApply" class="accent">Apply to ${esc(S.info.episode_file)}</button><button id="tPlay">Play line</button></div>
      <div class="dim">Changing the text here changes captions only. The voice take stays the same, so ask Claude for a new take if the words change.</div>`;
    $('#tApply').onclick = async () => { const s0 = t.s, e0 = t.e; t.s = +$('#tS').value; t.e = +$('#tE').value; await saveTalk(t, s0, e0, $('#tText').value.trim()); };
    $('#tPlay').onclick = () => { S.inP = t.s; S.outP = t.e; layoutInOut(); seek(t.s, false); play(); };
    return;
  }
  el.innerHTML = `<h3>${esc(S.ep || '')}</h3><div class="kv" style="padding:0">
    <div>Duration <b>${S.dur.toFixed(2)} s</b> · ${S.fps} fps · ${Math.round(S.dur * S.fps)} frames</div>
    <div>Stage <b>${S.stage.w}×${S.stage.h}</b></div><div>Talk lines <b>${S.talk.length}</b> · SFX cues <b>${S.sfx.length}</b></div>
    <div>Voice <b>${esc(S.info && (S.info.audio || (S.info.segments.length ? S.info.segments.length + ' clips' : 'none')) || '')}</b></div>
    <div class="dim">Select a talk clip or a comment to inspect it.</div></div>`;
}
function renderEpInfo() {
  $('#epInfo').innerHTML = `<div>Episode <b>${esc(S.ep)}</b></div><div>Duration <b>${S.dur.toFixed(2)} s</b></div>
    <div>Renders</div>${S.info.renders.map(r => `<div><a style="color:var(--accent)" href="/media/${S.ep}/${r}" target="_blank">${esc(r)}</a></div>`).join('') || '<div>none</div>'}
    <div>Files</div>${S.info.files.map(f => `<div>${esc(f)}</div>`).join('')}`;
}

/* ------------------------------------------------------------------ code + docs */
let cm = null, codeFile = null, codeDirty = false;
function initCode() {
  cm = CodeMirror($('#codeWrap'), {theme: 'material-darker', mode: 'javascript', lineNumbers: true, lineWrapping: false, indentUnit: 2, tabSize: 2});
  cm.on('change', (_, ch) => { if (ch.origin !== 'setValue') { codeDirty = true; $('#codeState').textContent = '● unsaved'; } });
  cm.setOption('extraKeys', {'Cmd-S': saveCode, 'Ctrl-S': saveCode});
}
async function loadFiles(fromDisk = false) {
  const files = S.info.files, code = files.filter(f => /\.(js|json|css|html)$/.test(f)), docs = files.filter(f => /\.(md|txt|csv)$/.test(f));
  $('#fileSel').innerHTML = files.map(f => `<option${f === (codeFile || S.info.episode_file) ? ' selected' : ''}>${esc(f)}</option>`).join('');
  $('#docSel').innerHTML = docs.map(f => `<option>${esc(f)}</option>`).join('');
  if (!fromDisk || !codeDirty) await openCode(codeFile && files.includes(codeFile) ? codeFile : S.info.episode_file, fromDisk);
  else $('#codeState').textContent = '⚠ changed on disk (your edits are unsaved)';
  if (docs.length) openDoc($('#docSel').value);
}
async function openCode(f, keepScroll) {
  const txt = await api(`/api/ep/${S.ep}/file?path=${encodeURIComponent(f)}`), info = cm.getScrollInfo(), cur = cm.getCursor();
  codeFile = f; cm.setOption('mode', f.endsWith('.md') ? 'markdown' : 'javascript'); cm.setValue(txt); codeDirty = false; $('#codeState').textContent = '';
  if (keepScroll) { cm.scrollTo(info.left, info.top); cm.setCursor(cur); }
}
$('#fileSel').onchange = () => openCode($('#fileSel').value);
async function saveCode() {
  if (!codeFile) return;
  await api(`/api/ep/${S.ep}/file?path=${encodeURIComponent(codeFile)}`, {method: 'PUT', body: cm.getValue()});
  codeDirty = false; $('#codeState').textContent = 'saved'; toast(`${codeFile} saved: reloading`);
}
$('#saveBtn').onclick = saveCode;
async function openDoc(f) { $('#docView').textContent = f ? await api(`/api/ep/${S.ep}/file?path=${encodeURIComponent(f)}`) : ''; }
$('#docSel').onchange = () => openDoc($('#docSel').value);

/* ------------------------------------------------------------------ jobs */
const jobLogs = {};
async function runCmd(name) {
  const j = await api(`/api/ep/${S.ep}/run/${name}`, {method: 'POST', body: {t: S.t}});
  jobLogs[j.id] = {...j, log: []}; S.curJob = j.id; setTab('left', 'jobs'); renderJobs(); toast(`${j.label} started`);
}
function onJob(m) {
  const j = jobLogs[m.id] || (jobLogs[m.id] = {id: m.id, label: m.id, log: [], status: 'running'});
  if (m.line != null) j.log.push(m.line); if (m.status) { j.status = m.status; toast(`${j.label}: ${m.status}`); if (m.status === 'done') api(`/api/ep/${S.ep}/info`).then(i => { S.info = i; renderEpInfo(); }); }
  renderJobs();
}
function renderJobs() {
  $('#jobList').innerHTML = Object.values(jobLogs).reverse().map(j => `<div class="job" data-id="${j.id}"><b>${esc(j.label)}</b><span class="dim">${esc(j.status)}</span></div>`).join('') || '<div class="empty">Render jobs started from the header show their log here.</div>';
  $$('.job').forEach(el => el.onclick = () => { S.curJob = el.dataset.id; renderJobs(); });
  const j = jobLogs[S.curJob]; $('#jobLog').textContent = j ? `$ ${j.cmd || ''}\n` + j.log.slice(-400).join('\n') : '';
  $('#jobLog').scrollTop = 1e9;
}

/* ------------------------------------------------------------------ chrome: tabs, source, transport, keys */
function setTab(side, name) {
  $$(`.tabs[data-for="${side}"] button`).forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  $$(`#${side} .tab`).forEach(t => t.classList.toggle('on', t.dataset.tab === name));
  if (name === 'code' && cm) setTimeout(() => cm.refresh(), 0);
}
$$('.tabs').forEach(n => $$('button', n).forEach(b => b.onclick = () => setTab(n.dataset.for, b.dataset.tab)));
$$('#srcSeg button').forEach(b => b.onclick = () => {
  if (b.dataset.src === 'render' && !rv.src) { toast('No render yet for this episode'); return; }
  stop(); S.src = b.dataset.src; $$('#srcSeg button').forEach(x => x.classList.toggle('on', x === b));
  rv.style.display = S.src === 'render' ? 'block' : 'none'; $('#frame').style.visibility = S.src === 'render' ? 'hidden' : 'visible';
  rv.currentTime = S.t; requestDraw();
});
$('#bPlay').onclick = toggle; $('#bStart').onclick = () => seek(S.inP ?? 0); $('#bEnd').onclick = () => seek(S.dur);
$('#bPrev').onclick = () => seek(snapF(S.t) - 1 / S.fps, false); $('#bNext').onclick = () => seek(snapF(S.t) + 1 / S.fps, false);
$('#bLoop').onclick = () => { S.loop = !S.loop; $('#bLoop').classList.toggle('on', S.loop); layoutInOut(); };
$('#voVol').oninput = e => { voGain.gain.value = +e.target.value; };
$('#sfxVol').oninput = e => { sfxGain.gain.value = +e.target.value; };
$('#zIn').onclick = () => zoom(1.5); $('#zOut').onclick = () => zoom(1 / 1.5); $('#zFit').onclick = zoomFit;
$('#ruler').addEventListener('dblclick', zoomFit);
$('#claude').onclick = () => toast('Comments go to Claude: right away when Claude is watching (green), otherwise with your next chat message.', 5000);

addEventListener('keydown', e => {
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.closest && e.target.closest('.CodeMirror')) return;
  const k = e.key;
  if (k === ' ') { e.preventDefault(); toggle(); }
  else if (k === 'ArrowLeft') { e.preventDefault(); seek(snapF(S.t) - (e.shiftKey ? 1 : 1 / S.fps), false); }
  else if (k === 'ArrowRight') { e.preventDefault(); seek(snapF(S.t) + (e.shiftKey ? 1 : 1 / S.fps), false); }
  else if (k === 'ArrowUp') { e.preventDefault(); const p = [...S.talk].reverse().find(c => c.s < S.t - .05); seek(p ? p.s : 0, false); }
  else if (k === 'ArrowDown') { e.preventDefault(); const n = S.talk.find(c => c.s > S.t + .01); if (n) seek(n.s, false); }
  else if (k === 'Home') seek(0); else if (k === 'End') seek(S.dur);
  else if (k === 'i') { S.inP = snapF(S.t); if (S.outP != null && S.outP <= S.inP) S.outP = null; layoutInOut(); }
  else if (k === 'o') { S.outP = snapF(S.t); if (S.inP != null && S.inP >= S.outP) S.inP = null; layoutInOut(); }
  else if (k === 'x') { S.inP = S.outP = null; layoutInOut(); }
  else if (k === 'l' && e.altKey) $('#bLoop').click();
  else if (k === 'l') play(S.playing && S.rate >= 1 ? Math.min(S.rate * 2, 4) : 1);
  else if (k === 'k') stop();
  else if (k === 'j') play(S.playing && S.rate < 0 ? Math.max(S.rate * 2, -4) : -1);
  else if (k === 'c') setCommenting(!S.commenting);
  else if (k === 'Enter' && S.commenting && $('#pop').style.display !== 'block') { S.draft = null; showPop(); }
  else if (k === 'Escape') { if (S.commenting) setCommenting(false); S.selC = null; S.selTalk = null; renderInspector(); renderCommentList(); drawOverlay(); }
  else if ('1234'.includes(k) && k.length === 1) { S.tool = ['rect', 'arrow', 'point', 'pen'][+k - 1]; setCommenting(true); }
  else if (k === '+' || k === '=') zoom(1.5); else if (k === '-') zoom(1 / 1.5); else if (k === '\\') zoomFit();
  else return;
});
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); saveCode(); } });
rv.addEventListener('ended', () => stop());

initCode();
loadProject().catch(e => showErr('Cutroom: ' + e.message));

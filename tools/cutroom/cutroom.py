#!/usr/bin/env python3
"""Cutroom: a live preview / edit / review room for code-driven videos made with Claude.

  cutroom serve  <project> [--port 4810] [--open]   # the editor at http://127.0.0.1:4810
  cutroom inbox  <project> [--peek] [--hook]        # print comments queued for Claude (and mark them delivered)
  cutroom wait   <project> [--timeout 3600]         # block until a comment is queued, then print it (run in the background)
  cutroom reply  <project> <id> "text" [--resolve]  # Claude answers a comment (shows in the editor)
  cutroom list   <project> [--ep NNN] [--all]       # list comments

A project is any folder with a cutroom.json (see README.md). Episodes are HTML compositions that expose
window.ready (a promise) and render(t) (draws time t), like this kit's studio engine.
"""
import argparse, base64, datetime, http.server, json, mimetypes, os, pathlib, queue, re, shlex, subprocess, sys, threading, time, urllib.parse, webbrowser

HERE = pathlib.Path(__file__).resolve().parent
WEB = HERE / 'web'
TEXT_EXT = {'.js', '.md', '.json', '.txt', '.html', '.css', '.py', '.csv'}
SKIP_SIG = {'renders', 'review', 'references', '.git', 'node_modules', '__pycache__'}


def now():
    return datetime.datetime.now().isoformat(timespec='seconds')


def fmt_t(t):
    return f"{int(t // 60)}:{t % 60:05.2f}"


# ----------------------------------------------------------------------------------------------- project
class Project:
    def __init__(self, root):
        self.root = pathlib.Path(root).expanduser().resolve()
        cfgp = self.root / 'cutroom.json'
        if not cfgp.exists():
            sys.exit(f'cutroom: no cutroom.json in {self.root} (see {HERE / "README.md"})')
        self.cfg = json.loads(cfgp.read_text())
        self.ep_root = (self.root / self.cfg.get('episodes', 'episodes')).resolve()
        self.ep_file = self.cfg.get('episode_file', 'episode.js')
        self.entry = self.cfg.get('entry', 'engine.html')
        self.fps = self.cfg.get('fps', 30)
        self.state_dir = self.root / '.cutroom'
        self.state_dir.mkdir(exist_ok=True)
        self.lock = threading.RLock()

    # episodes
    def episodes(self):
        out = []
        for d in sorted(self.ep_root.iterdir()):
            if d.is_dir() and not d.name.startswith(('_', '.')) and (d / self.ep_file).exists():
                out.append(d.name)
        return out

    def ep_dir(self, ep):
        d = (self.ep_root / ep).resolve()
        if d.parent != self.ep_root or not d.is_dir():
            raise KeyError(f'no episode {ep}')
        return d

    def sub(self, s, ep):
        return s.replace('{ep}', str(self.ep_dir(ep)))

    def path(self, s, ep):
        return (self.root / self.sub(s, ep)).resolve()

    # files of the composition, through the mount table (first match wins)
    def resolve_comp(self, ep, rel):
        rel = urllib.parse.unquote(rel).lstrip('/')
        if '..' in pathlib.PurePosixPath(rel).parts:
            return None
        for prefix, target in self.cfg.get('mounts', [['', '{ep}/']]):
            if rel.startswith(prefix):
                base = self.path(target, ep)
                cand = (base / rel[len(prefix):]).resolve()
                if cand.is_file() and (cand == base or base in cand.parents):
                    return cand
        return None

    def mount_dirs(self, ep):
        return [self.path(t, ep) for _, t in self.cfg.get('mounts', [])]

    def audio(self, ep):
        for a in self.cfg.get('audio', []):
            p = self.path(a, ep)
            if p.is_file():
                return p
        return None

    def segs(self, ep):
        pat = self.cfg.get('segments')
        if not pat:
            return []
        d = self.path(pat.rsplit('/', 1)[0], ep)
        return sorted(d.glob(pat.rsplit('/', 1)[1])) if d.is_dir() else []

    def sound(self, ep, kind):
        for d in self.cfg.get('sfx_dirs', []):
            for ext in ('.wav', '.mp3', '.ogg'):
                p = self.path(d, ep) / f'{kind}{ext}'
                if p.is_file():
                    return p
        return None

    def sig(self, ep):
        """change signature of everything the preview depends on"""
        ed = self.ep_dir(ep)
        best, n = 0.0, 0
        for d in {*self.mount_dirs(ep), ed}:
            if not d.is_dir():
                continue
            inside_ep = d == ed or ed in d.parents
            it = (x for x in d.rglob('*') if not (set(x.relative_to(d).parts) & SKIP_SIG)) if inside_ep else d.iterdir()
            for f in it:
                if f.is_file():
                    try:
                        best = max(best, f.stat().st_mtime); n += 1
                    except OSError:
                        pass
        return f'{best:.3f}:{n}'

    # comments
    def cpath(self, ep):
        return self.ep_dir(ep) / 'review' / 'comments.json'

    def comments(self, ep):
        p = self.cpath(ep)
        return json.loads(p.read_text()) if p.exists() else []

    def save_comments(self, ep, cs):
        p = self.cpath(ep)
        p.parent.mkdir(parents=True, exist_ok=True)
        tmp = p.with_suffix('.tmp')
        tmp.write_text(json.dumps(cs, indent=1, ensure_ascii=False))
        tmp.replace(p)
        (self.state_dir / 'inbox.signal').write_text(now())

    def add_comment(self, ep, d):
        with self.lock:
            cs = self.comments(ep)
            n = 1 + max([int(c['id'][1:]) for c in cs if c['id'][1:].isdigit()] or [0])
            cid = f'c{n:03d}'
            frames = self.ep_dir(ep) / 'review' / 'frames'
            frames.mkdir(parents=True, exist_ok=True)
            files = {}
            for key, name in (('png', f'{cid}.png'), ('png_clean', f'{cid}_clean.png')):
                if d.get(key, '').startswith('data:image'):
                    (frames / name).write_bytes(base64.b64decode(d[key].split(',', 1)[1]))
                    files[key] = f'review/frames/{name}'
            c = {'id': cid, 'ep': ep, 't': round(float(d['t']), 4), 'frame': int(d.get('frame', round(float(d['t']) * self.fps))),
                 'fps': d.get('fps', self.fps), 'range': d.get('range'), 'shape': d.get('shape'), 'text': d.get('text', '').strip(),
                 'context': d.get('context') or {}, 'status': 'queued', 'created': now(), 'still': files.get('png'),
                 'clean': files.get('png_clean'), 'capture_error': d.get('capture_error'), 'replies': []}
            cs.append(c)
            self.save_comments(ep, cs)
            return c

    def patch_comment(self, ep, cid, d):
        with self.lock:
            cs = self.comments(ep)
            for c in cs:
                if c['id'] == cid:
                    if 'text' in d: c['text'] = d['text']
                    if 'status' in d: c['status'] = d['status']
                    if d.get('reply'):
                        c['replies'].append({'by': d.get('by', 'you'), 'text': d['reply'], 'at': now()})
                        if d.get('by', 'you') == 'you' and c['status'] in ('resolved', 'delivered'):
                            c['status'] = 'queued'
                    self.save_comments(ep, cs)
                    return c
            raise KeyError(cid)

    def delete_comment(self, ep, cid):
        with self.lock:
            cs = [c for c in self.comments(ep) if c['id'] != cid]
            self.save_comments(ep, cs)

    def all_comments(self):
        out = []
        for ep in self.episodes():
            out += self.comments(ep)
        return out

    # talk lines: retime / retext one row of the TALK array in episode.js
    def edit_talk(self, ep, d):
        f = self.ep_dir(ep) / self.ep_file
        src = f.read_text()
        old = json.dumps(d['old_text'], ensure_ascii=False)
        row = re.compile(r'\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*' + re.escape(old) + r'(\s*,\s*\[([^\]]*)\])?')
        hits = list(row.finditer(src))
        if len(hits) != 1:
            raise ValueError(f'found {len(hits)} talk rows with that text in {self.ep_file}; edit it in the Code tab')
        m = hits[0]
        s0, e0 = float(m.group(1)), float(m.group(2))
        s1, e1 = round(float(d['start']), 2), round(float(d['end']), 2)
        text = d.get('text', d['old_text'])
        out = f'[{s1:.2f}, {e1:.2f}, {json.dumps(text, ensure_ascii=False)}'
        if m.group(3):
            words = [float(x) for x in m.group(4).split(',') if x.strip()]
            n = len(text.split())
            if n == len(words):
                k = (e1 - s1) / max(e0 - s0, 1e-6)
                words = [round(s1 + (w - s0) * k, 2) for w in words]
            else:   # text changed length: spread the words evenly
                words = [round(s1 + (e1 - s1) * i / max(n, 1), 2) for i in range(n)]
            out += ', [' + ', '.join(f'{w:g}' for w in words) + ']'
        f.write_text(src[:m.start()] + out + src[m.end():])
        return {'start': s1, 'end': e1, 'text': text}


# ------------------------------------------------------------------------------------------ inbox (CLI)
def describe(c, proj):
    ed = proj.ep_dir(c['ep'])
    lines = [f"### {c['id']} · {c['ep']} · {fmt_t(c['t'])} (frame {c['frame']} @ {c['fps']} fps)"]
    if c.get('range'):
        lines.append(f"Range: {fmt_t(c['range'][0])} → {fmt_t(c['range'][1])}")
    sh = c.get('shape')
    if sh and sh.get('pts'):
        xs = [p[0] for p in sh['pts']]; ys = [p[1] for p in sh['pts']]
        if sh['kind'] == 'point':
            where = f"point at x {xs[0]*100:.0f}%, y {ys[0]*100:.0f}%"
        elif sh['kind'] == 'arrow':
            where = f"arrow from ({xs[0]*100:.0f}%, {ys[0]*100:.0f}%) to ({xs[-1]*100:.0f}%, {ys[-1]*100:.0f}%)"
        else:
            where = f"{sh['kind']} over x {min(xs)*100:.0f}-{max(xs)*100:.0f}%, y {min(ys)*100:.0f}-{max(ys)*100:.0f}%"
        lines.append(f"Marked: {where} of the frame")
    ctx = c.get('context') or {}
    if ctx.get('line'):
        lines.append(f"On screen: line {ctx['line']} \"{ctx.get('text', '')}\"" + (f" (word \"{ctx['word']}\")" if ctx.get('word') else ''))
    lines.append(f"Comment: {c['text'] or '(no text, see the mark)'}")
    for r in c.get('replies', []):
        lines.append(f"  ↳ {r['by']}: {r['text']}")
    if c.get('still'):
        lines.append(f"Frame with mark: {ed / c['still']}")
    if c.get('clean'):
        lines.append(f"Clean frame: {ed / c['clean']}")
    if c.get('capture_error'):
        lines.append(f"(frame capture failed: {c['capture_error']})")
    return '\n'.join(lines)


def take_queued(proj, mark=True):
    out = []
    with proj.lock:
        for ep in proj.episodes():
            cs = proj.comments(ep)
            q = [c for c in cs if c['status'] == 'queued']
            if q:
                out += q
                if mark:
                    for c in q:
                        c['status'] = 'delivered'; c['delivered'] = now()
                    proj.save_comments(ep, cs)
    return out


def inbox_text(proj, cs):
    head = f"## Cutroom review: {len(cs)} new comment{'s' if len(cs) != 1 else ''} from the editor\n"
    tail = (f"\nAnswer each with: {HERE / 'bin' / 'cutroom'} reply {proj.root} <id> \"what you changed\" --resolve"
            "\n(the editor hot-reloads when episode files change, so the user sees the fix live)")
    return head + '\n\n'.join(describe(c, proj) for c in cs) + tail


def heartbeat(proj):
    (proj.state_dir / 'watching').write_text(str(time.time()))


# ----------------------------------------------------------------------------------- exact frame stills
class Stiller(threading.Thread):
    """one headless Chromium that renders exact frames with the composition's own render(t)"""

    def __init__(self, proj, port):
        super().__init__(daemon=True)
        self.proj, self.port, self.q, self.err = proj, port, queue.Queue(), None

    def grab(self, ep, t, timeout=180):
        if self.err:
            raise RuntimeError(self.err)
        box, ev = {}, threading.Event()
        self.q.put((ep, t, box, ev))
        if not ev.wait(timeout):
            raise RuntimeError('frame capture timed out')
        if 'err' in box:
            raise RuntimeError(box['err'])
        return box['png']

    def run(self):
        try:
            from playwright.sync_api import sync_playwright
        except Exception as e:  # noqa
            self.err = f'playwright not installed in this Python ({sys.executable}); run setup.sh'
            return
        args = self.proj.cfg.get('chromium_args', [])
        vw, vh = self.proj.cfg.get('viewport', [1080, 1920])
        with sync_playwright() as p:
            b = p.chromium.launch(args=args)
            pages = {}
            while True:
                ep, t, box, ev = self.q.get()
                try:
                    sig = self.proj.sig(ep)
                    if ep not in pages or pages[ep][1] != sig:
                        if ep in pages:
                            pages[ep][0].close()
                        pg = b.new_page(viewport={'width': vw, 'height': vh}, device_scale_factor=1)
                        pg.set_default_timeout(300000)
                        pg.goto(f'http://127.0.0.1:{self.port}/comp/{ep}/{self.proj.entry}?mode=still')
                        st = pg.evaluate("window.ready.then(()=>{const E=window.__cutroom.ep();return E&&E.stage||null})")
                        if st and (st.get('w'), st.get('h')) != (vw, vh):
                            pg.set_viewport_size({'width': st['w'], 'height': st['h']})
                        pages[ep] = (pg, sig)
                    pg = pages[ep][0]
                    pg.evaluate(f'render({float(t)})')
                    box['png'] = pg.screenshot(type='png')
                except Exception as e:  # noqa
                    box['err'] = str(e).splitlines()[0][:300]
                    pages.pop(ep, None)
                ev.set()


# ---------------------------------------------------------------------------------------------- server
class Hub:
    """server-sent events + file watching + render jobs"""

    def __init__(self, proj):
        self.proj = proj
        self.clients = []   # (ep, Queue)
        self.cl_lock = threading.Lock()
        self.jobs, self.job_n = {}, 0
        threading.Thread(target=self.watch, daemon=True).start()

    def send(self, ep, msg):
        with self.cl_lock:
            for e, q in self.clients:
                if ep is None or e == ep:
                    q.put(msg)

    def watch(self):
        sigs, csigs = {}, {}
        while True:
            time.sleep(.6)
            with self.cl_lock:
                eps = {e for e, _ in self.clients}
            for ep in eps:
                try:
                    s = self.proj.sig(ep)
                    cp = self.proj.cpath(ep)
                    cs = cp.stat().st_mtime if cp.exists() else 0
                except Exception:  # noqa
                    continue
                if ep in sigs and sigs[ep] != s:
                    self.send(ep, {'type': 'reload'})
                if ep in csigs and csigs[ep] != cs:
                    self.send(ep, {'type': 'comments'})
                sigs[ep], csigs[ep] = s, cs

    def run_job(self, ep, name, t):
        spec = self.proj.cfg.get('commands', {}).get(name)
        if not spec:
            raise KeyError(name)
        ed = self.proj.ep_dir(ep)
        audio = self.proj.audio(ep)
        cmd = spec['cmd'].format(ep=shlex.quote(str(ed.relative_to(self.proj.root))), t=f'{float(t or 0):.2f}',
                                 audio_arg=(' --vo ' + shlex.quote(str(audio.relative_to(self.proj.root)))) if audio else '')
        self.job_n += 1
        jid = f'j{self.job_n}'
        job = {'id': jid, 'ep': ep, 'name': name, 'label': spec.get('label', name), 'cmd': cmd, 'log': [], 'status': 'running', 'started': now()}
        self.jobs[jid] = job

        def go():
            pr = subprocess.Popen(cmd, shell=True, cwd=self.proj.root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
            for line in pr.stdout:
                job['log'].append(line.rstrip())
                self.send(ep, {'type': 'job', 'id': jid, 'line': line.rstrip()})
            job['status'] = 'done' if pr.wait() == 0 else f'failed ({pr.returncode})'
            self.send(ep, {'type': 'job', 'id': jid, 'status': job['status']})
        threading.Thread(target=go, daemon=True).start()
        return job


def make_handler(proj, hub, stiller):
    cfg = proj.cfg

    class H(http.server.BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *a):
            pass

        # helpers
        def send_bytes(self, data, ctype, code=200, extra=None):
            self.send_response(code)
            self.send_header('Content-Type', ctype)
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            for k, v in (extra or {}).items():
                self.send_header(k, v)
            self.end_headers()
            if self.command != 'HEAD':
                self.wfile.write(data)

        def json(self, obj, code=200):
            self.send_bytes(json.dumps(obj, ensure_ascii=False).encode(), 'application/json; charset=utf-8', code)

        def fail(self, code, msg):
            self.json({'error': msg}, code)

        def body(self):
            n = int(self.headers.get('Content-Length') or 0)
            raw = self.rfile.read(n) if n else b''
            return json.loads(raw) if raw and 'json' in (self.headers.get('Content-Type') or '') else raw

        def file(self, p):
            ctype = mimetypes.guess_type(str(p))[0] or 'application/octet-stream'
            if p.suffix == '.js':
                ctype = 'text/javascript'
            data = p.read_bytes()
            rng = self.headers.get('Range') or ''
            # byte ranges (Safari only plays <audio>/<video> from servers that answer 206 Partial Content)
            if rng.startswith('bytes=') and ',' not in rng:
                a, _, b = rng[6:].partition('-')
                n = len(data)
                if a == '':
                    start, end = max(0, n - int(b)), n - 1
                else:
                    start, end = int(a), (int(b) if b else n - 1)
                end = min(end, n - 1)
                if start <= end:
                    return self.send_bytes(data[start:end + 1], ctype, 206,
                                           {'Content-Range': f'bytes {start}-{end}/{n}', 'Accept-Ranges': 'bytes'})
            self.send_bytes(data, ctype, 200, {'Accept-Ranges': 'bytes'})

        # routing
        def do_HEAD(self):
            self.do_GET()

        def do_GET(self):
            self._wrap('GET')

        def do_POST(self):
            self._wrap('POST')

        def do_PUT(self):
            self._wrap('PUT')

        def do_PATCH(self):
            self._wrap('PATCH')

        def do_DELETE(self):
            self._wrap('DELETE')

        def _wrap(self, m):
            try:
                self.route(m)
            except KeyError as e:
                self.fail(404, str(e))
            except ValueError as e:
                self.fail(400, str(e))
            except (BrokenPipeError, ConnectionResetError):
                pass
            except Exception as e:  # noqa
                try:
                    self.fail(500, f'{type(e).__name__}: {e}')
                except OSError:
                    pass

        def route(self, m):
            u = urllib.parse.urlparse(self.path)
            qs = dict(urllib.parse.parse_qsl(u.query))
            parts = [urllib.parse.unquote(x) for x in u.path.split('/') if x]

            if m == 'GET' and (not parts or parts == ['index.html']):
                return self.file(WEB / 'index.html')
            if m == 'GET' and parts[0] == 'web':
                p = (WEB / '/'.join(parts[1:])).resolve()
                if WEB in p.parents and p.is_file():
                    return self.file(p)
                raise KeyError(u.path)

            # the composition itself, through the mount table
            if m == 'GET' and parts[0] == 'comp' and len(parts) >= 3:
                ep, rel = parts[1], '/'.join(parts[2:])
                p = proj.resolve_comp(ep, rel)
                if not p:
                    raise KeyError(rel)
                if rel == proj.entry:
                    still = qs.get('mode') == 'still'
                    inject = cfg.get('still_inject' if still else 'preview_inject', '')
                    head = ('<script>window.CUTROOM=' + json.dumps('still' if still else 'preview') + ';' + inject +
                            "window.addEventListener('error',e=>{try{parent.postMessage({cutroom:'error',msg:String(e.message),src:String(e.filename||'').split('/').pop(),line:e.lineno},'*')}catch(_){}});"
                            "window.addEventListener('unhandledrejection',e=>{try{parent.postMessage({cutroom:'error',msg:String(e.reason&&(e.reason.stack||e.reason))},'*')}catch(_){}});</script>")
                    tail = "<script>window.__cutroom={ep:()=>typeof EPISODE!=='undefined'?EPISODE:null};</script>"
                    html = p.read_text()
                    html = re.sub(r'<head>', '<head>' + head, html, count=1)
                    html = html.replace('</body>', tail + '</body>', 1) if '</body>' in html else html + tail
                    return self.send_bytes(html.encode(), 'text/html; charset=utf-8')
                return self.file(p)

            # episode files (audio, renders, frames)
            if m == 'GET' and parts[0] == 'media' and len(parts) >= 3:
                ed = proj.ep_dir(parts[1])
                p = (ed / '/'.join(parts[2:])).resolve()
                if ed in p.parents and p.is_file():
                    return self.file(p)
                raise KeyError(u.path)

            if m == 'GET' and parts[0] == 'sfx' and len(parts) == 3:
                p = proj.sound(parts[1], parts[2].rsplit('.', 1)[0])
                if not p:
                    raise KeyError(parts[2])
                return self.file(p)

            if parts[0] != 'api':
                raise KeyError(u.path)
            a = parts[1:]

            if m == 'GET' and a == ['project']:
                return self.json({'name': cfg.get('name', proj.root.name), 'root': str(proj.root), 'episodes': proj.episodes(),
                                  'fps': proj.fps, 'viewport': cfg.get('viewport', [1080, 1920]), 'default': cfg.get('default_episode')})
            if m == 'GET' and a == ['status']:
                w = proj.state_dir / 'watching'
                watching = w.exists() and time.time() - float(w.read_text() or 0) < 15
                q = sum(1 for c in proj.all_comments() if c['status'] == 'queued')
                return self.json({'claude_watching': watching, 'queued': q})
            if m == 'GET' and a == ['events']:
                return self.events(qs.get('ep'))
            if a and a[0] == 'jobs' and m == 'GET':
                if len(a) == 1:
                    return self.json([{k: v for k, v in j.items() if k != 'log'} for j in hub.jobs.values()])
                j = hub.jobs[a[1]]
                return self.json(j)

            if len(a) >= 2 and a[0] == 'ep':
                ep = a[1]
                ed = proj.ep_dir(ep)
                rest = a[2:]
                if m == 'GET' and rest == ['info']:
                    audio = proj.audio(ep)
                    files = sorted(str(f.relative_to(ed)) for f in ed.iterdir() if f.is_file() and f.suffix in TEXT_EXT)
                    renders = sorted(str(f.relative_to(ed)) for f in (ed / 'renders').glob('*.mp4')) if (ed / 'renders').is_dir() else []
                    return self.json({'ep': ep, 'entry': proj.entry, 'audio': f'/media/{ep}/{audio.relative_to(ed)}' if audio and ed in audio.parents else None,
                                      'segments': [f'/media/{ep}/{s.relative_to(ed)}' for s in proj.segs(ep)] if not audio else [],
                                      'files': files, 'renders': renders, 'episode_file': proj.ep_file,
                                      'commands': {k: v.get('label', k) for k, v in cfg.get('commands', {}).items()},
                                      'stills': stiller.err is None})
                if rest == ['file']:
                    p = (ed / qs['path']).resolve()
                    if ed not in p.parents or p.suffix not in TEXT_EXT:
                        raise ValueError('not an editable episode file')
                    if m == 'GET':
                        return self.send_bytes(p.read_bytes(), 'text/plain; charset=utf-8')
                    if m == 'PUT':
                        b = self.body()
                        p.write_bytes(b if isinstance(b, bytes) else json.dumps(b).encode())
                        return self.json({'ok': True, 'bytes': p.stat().st_size})
                if rest == ['comments']:
                    if m == 'GET':
                        return self.json(proj.comments(ep))
                    if m == 'POST':
                        c = proj.add_comment(ep, self.body())
                        hub.send(ep, {'type': 'comments'})
                        return self.json(c)
                if len(rest) == 2 and rest[0] == 'comments':
                    if m == 'PATCH':
                        c = proj.patch_comment(ep, rest[1], self.body())
                        hub.send(ep, {'type': 'comments'})
                        return self.json(c)
                    if m == 'DELETE':
                        proj.delete_comment(ep, rest[1])
                        hub.send(ep, {'type': 'comments'})
                        return self.json({'ok': True})
                if m == 'GET' and rest == ['still']:
                    png = stiller.grab(ep, float(qs.get('t', 0)))
                    return self.send_bytes(png, 'image/png')
                if m == 'POST' and rest == ['talk']:
                    return self.json(proj.edit_talk(ep, self.body()))
                if m == 'POST' and len(rest) == 2 and rest[0] == 'run':
                    b = self.body() or {}
                    j = hub.run_job(ep, rest[1], b.get('t') if isinstance(b, dict) else 0)
                    return self.json({k: v for k, v in j.items() if k != 'log'})
            raise KeyError(u.path)

        def events(self, ep):
            q = queue.Queue()
            with hub.cl_lock:
                hub.clients.append((ep, q))
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Connection', 'keep-alive')
            self.end_headers()
            try:
                self.wfile.write(b': hello\n\n'); self.wfile.flush()
                while True:
                    try:
                        msg = q.get(timeout=15)
                        self.wfile.write(f'data: {json.dumps(msg)}\n\n'.encode())
                    except queue.Empty:
                        self.wfile.write(b': ping\n\n')
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
            finally:
                with hub.cl_lock:
                    hub.clients.remove((ep, q))
            self.close_connection = True
    return H


def serve(proj, port, open_browser):
    stiller = Stiller(proj, port)
    stiller.start()
    hub = Hub(proj)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), make_handler(proj, hub, stiller))
    srv.daemon_threads = True
    url = f'http://127.0.0.1:{port}/'
    (proj.state_dir / 'server.json').write_text(json.dumps({'url': url, 'pid': os.getpid(), 'started': now()}))
    print(f'Cutroom · {proj.cfg.get("name", proj.root.name)} · {url}', flush=True)
    if open_browser:
        threading.Timer(.6, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


# ------------------------------------------------------------------------------------------------- CLI
def main():
    ap = argparse.ArgumentParser(prog='cutroom', description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest='cmd', required=True)
    s = sp.add_parser('serve'); s.add_argument('project'); s.add_argument('--port', type=int, default=4810); s.add_argument('--open', action='store_true')
    s = sp.add_parser('inbox'); s.add_argument('project'); s.add_argument('--peek', action='store_true'); s.add_argument('--hook', action='store_true')
    s = sp.add_parser('wait'); s.add_argument('project'); s.add_argument('--timeout', type=float, default=3600)
    s = sp.add_parser('reply'); s.add_argument('project'); s.add_argument('id'); s.add_argument('text'); s.add_argument('--resolve', action='store_true'); s.add_argument('--ep')
    s = sp.add_parser('list'); s.add_argument('project'); s.add_argument('--ep'); s.add_argument('--all', action='store_true')
    a = ap.parse_args()

    if a.cmd == 'inbox' and a.hook:   # hook mode: silent unless there is something, never fails the prompt
        try:
            proj = Project(a.project)
        except SystemExit:
            return
        cs = take_queued(proj, mark=True)
        if cs:
            print(inbox_text(proj, cs))
        return
    proj = Project(a.project)
    if a.cmd == 'serve':
        serve(proj, a.port, a.open)
    elif a.cmd == 'inbox':
        cs = take_queued(proj, mark=not a.peek)
        print(inbox_text(proj, cs) if cs else 'cutroom: no new comments')
    elif a.cmd == 'wait':
        t_end = time.time() + a.timeout
        while time.time() < t_end:
            heartbeat(proj)
            cs = take_queued(proj, mark=True)
            if cs:
                print(inbox_text(proj, cs), flush=True)
                return
            time.sleep(1)
        print('cutroom: no comments before the timeout')
    elif a.cmd == 'reply':
        for ep in ([a.ep] if a.ep else proj.episodes()):
            if any(c['id'] == a.id for c in proj.comments(ep)):
                c = proj.patch_comment(ep, a.id, {'reply': a.text, 'by': 'claude', **({'status': 'resolved'} if a.resolve else {})})
                print(f"{c['id']} ({ep}) -> {c['status']}")
                return
        sys.exit(f'cutroom: no comment {a.id}')
    elif a.cmd == 'list':
        for ep in ([a.ep] if a.ep else proj.episodes()):
            for c in proj.comments(ep):
                if a.all or c['status'] != 'resolved':
                    print(f"{c['id']}  {ep}  {fmt_t(c['t'])}  [{c['status']}]  {c['text'][:80]}")


if __name__ == '__main__':
    main()

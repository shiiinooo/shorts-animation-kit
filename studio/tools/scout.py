"""Trend scouting data tool (free sources: yt-dlp). Run from the project root with .venv/bin/python.

  studio/tools/scout.py watchlist                     # last-7-day Shorts/TikToks of every creator in research/watchlist.json,
                                                      #   scored vs. each creator's own median -> research/data/<today>/{youtube,tiktok}.json
  studio/tools/scout.py search                        # YouTube keyword search (research/niche.json) to discover new creators
  studio/tools/scout.py instagram                     # Instagram watchlist: reel view counts from each creator's public reels tab
                                                      #   (headless browser, no login) + captions/likes via yt-dlp -> data/<today>/instagram.json
  studio/tools/scout.py enrich tiktok urls.txt         # TikTok/Instagram URLs found in the browser -> research/data/<today>/<platform>.json
  studio/tools/scout.py enrich instagram urls.txt --extra extra.json   # extra = {url: {"views": 123456}} read from the page
  studio/tools/scout.py refs episodes/005-x URL [URL ...]   # reference pack: metadata, thumbnails, Whisper transcripts -> <ep>/references/
Config: research/niche.json (search queries) and research/watchlist.json (inspiration creators per platform). Data: research/data/<today>/.

Every video record: platform, id, url, title, description, creator, creator_followers, views, likes, comments, shares,
published (YYYY-MM-DD), age_days, duration_s, tags, hashtags, thumbnail, query, er (likes/views), vpf (views/follower),
outlier (views / the creator's median views over their last ~30 posts; 3+ = clearly beating their normal).
"""
import argparse, concurrent.futures as cf, datetime as dt, glob, json, os, pathlib, re, shutil, subprocess, sys, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
RES = ROOT/'research'
YTDLP = str(ROOT/'.venv'/'bin'/'yt-dlp')
TODAY = dt.date.today().isoformat()
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
NODE = shutil.which('node') or next(iter(sorted(glob.glob(os.path.expanduser('~/.nvm/versions/node/*/bin/node')), reverse=True)), None)
JS = ['--js-runtimes', f'node:{NODE}'] if NODE else []

def ytdlp_json(args, timeout=60):
    try:
        r = subprocess.run([YTDLP, '--socket-timeout', '20', '--no-warnings', *JS, *args], capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:   # one slow video must not stop a whole run
        return None
    lines = [l for l in r.stdout.strip().splitlines() if l.startswith('{')]
    return json.loads(lines[-1]) if lines else None

def hashtags(text):
    return sorted({h.lower() for h in re.findall(r'#(\w+)', text or '')})

def record(d, platform, query=None):
    up = d.get('upload_date') or (dt.datetime.fromtimestamp(d["timestamp"], dt.timezone.utc).strftime('%Y%m%d') if d.get('timestamp') else None)
    pub = f'{up[:4]}-{up[4:6]}-{up[6:]}' if up else None
    views, likes, fol = d.get('view_count'), d.get('like_count'), d.get('channel_follower_count')
    text = ' '.join(filter(None, [d.get('title'), d.get('description')]))
    if (d.get('title') or '').startswith('Video by') and d.get('description'):   # Instagram: the caption's first line is the real title/hook
        d = {**d, 'title': d['description'].strip().split('\n')[0][:150]}
    return {'platform': platform, 'id': d.get('id'), 'url': d.get('webpage_url') or d.get('url'),
            'title': (d.get('title') or '').strip(), 'description': (d.get('description') or '').strip(),
            'creator': d.get('uploader') or d.get('channel'), 'creator_followers': fol,
            'views': views, 'likes': likes, 'comments': d.get('comment_count'), 'shares': d.get('repost_count'),
            'published': pub, 'age_days': (dt.date.today()-dt.date.fromisoformat(pub)).days if pub else None,
            'duration_s': d.get('duration'), 'tags': d.get('tags') or [], 'hashtags': hashtags(text),
            'thumbnail': d.get('thumbnail') or next((t.get('url') for t in reversed(d.get('thumbnails') or []) if t.get('url')), None), 'query': query,
            'er': round(likes/views, 4) if likes and views else None,
            'vpf': round(views/fol, 2) if views and fol else None}

def grab_thumbs(rows, out):
    """download thumbnails now (TikTok/Instagram image links expire) -> data/<date>/thumbs/<id>.jpg"""
    (out/'thumbs').mkdir(exist_ok=True)
    def one(r):
        dst = out/'thumbs'/f"{r['id']}.jpg"
        urls = [r.get('thumbnail')] + ([f"https://i.ytimg.com/vi/{r['id']}/hqdefault.jpg"] if r['platform'] == 'youtube' else [])
        for u in filter(None, urls):
            if dst.exists(): break
            try:
                req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'})
                data = urllib.request.urlopen(req, timeout=20).read()
                if len(data) > 2000: dst.write_bytes(data)
            except Exception: pass
        if dst.exists(): subprocess.run(['sips', '-Z', '360', str(dst)], capture_output=True)
    with cf.ThreadPoolExecutor(8) as ex: list(ex.map(one, rows))

def save(platform, rows):
    out = RES/'data'/TODAY; out.mkdir(parents=True, exist_ok=True)
    grab_thumbs([r for r in rows if r.get('id')], out)
    p = out/f'{platform}.json'
    old = {r['id']: r for r in json.loads(p.read_text())} if p.exists() else {}
    old.update({r['id']: r for r in rows if r.get('id')})
    p.write_text(json.dumps(sorted(old.values(), key=lambda r: -(r['views'] or r['likes'] or 0)), indent=1, ensure_ascii=False))
    print(f'{platform}: {len(rows)} new/updated, {len(old)} total -> {p.relative_to(ROOT)}')

def median(xs):
    xs = sorted(x for x in xs if x); return xs[len(xs)//2] if xs else None

def cmd_watchlist(a):
    wl = json.loads((RES/'watchlist.json').read_text())
    if not any(wl.get(k) for k in ('youtube', 'tiktok')): print('watchlist: no YouTube/TikTok creators yet (research/watchlist.json), skipped'); return
    win = json.loads((RES/'niche.json').read_text()).get('window_days', 7)
    since = dt.date.today() - dt.timedelta(days=win)
    def yt_channel(h):
        d = ytdlp_json(['--flat-playlist', '-J', '--playlist-end', '30', f'https://www.youtube.com/{h}/shorts'], timeout=90)
        if not d or not d.get('entries'): print('  youtube: nothing for', h); return []
        E = d['entries']; base = median(e.get('view_count') for e in E)
        rows = []
        for e in E[:15]:   # newest first; dates need the full record
            full = ytdlp_json(['-j', '--skip-download', f"https://www.youtube.com/shorts/{e['id']}"])
            if not full: continue
            r = record(full, 'youtube', h); r['creator_followers'] = r['creator_followers'] or d.get('channel_follower_count')
            if not r['published'] or dt.date.fromisoformat(r['published']) < since: break
            r['outlier'] = round(r['views']/base, 2) if r['views'] and base else None; rows.append(r)
        return rows
    def tt_user(h):
        d = ytdlp_json(['--flat-playlist', '-J', '--playlist-end', '30', f'https://www.tiktok.com/{h}'], timeout=120)
        if not d or not d.get('entries'): print('  tiktok: nothing for', h); return []
        E = d['entries']; base = median(e.get('view_count') for e in E); rows = []
        for e in E:
            e.setdefault('webpage_url', f"https://www.tiktok.com/{h}/video/{e['id']}")
            r = record(e, 'tiktok', h)
            if not r['published'] or dt.date.fromisoformat(r['published']) < since: continue
            r['outlier'] = round(r['views']/base, 2) if r['views'] and base else None; rows.append(r)
        return rows
    for plat, fn in (('youtube', yt_channel), ('tiktok', tt_user)):
        hs = wl.get(plat, [])
        with cf.ThreadPoolExecutor(4) as ex: res = list(ex.map(fn, hs))
        rows = [r for rs in res for r in rs]
        print(f'{plat}: {len(hs)} creators, {len(rows)} posts in the last {win} days'); save(plat, rows)

def ig_count(t):
    t = t.strip().upper().replace(',', '')
    m = re.match(r'([\d.]+)\s*([KMB]?)', t)
    return int(float(m.group(1))*{'': 1, 'K': 1e3, 'M': 1e6, 'B': 1e9}[m.group(2)]) if m else None

def cmd_instagram(a):
    """public reels tab of every Instagram watchlist creator (view counts are visible logged out), outlier = views / creator median"""
    from playwright.sync_api import sync_playwright
    wl = json.loads((RES/'watchlist.json').read_text()); win = json.loads((RES/'niche.json').read_text()).get('window_days', 7)
    if not wl.get('instagram'): print('instagram: no creators in research/watchlist.json, skipped'); return
    grid = {}
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1280, 'height': 1600}, user_agent=UA)
        for h in wl.get('instagram', []):
            try:
                pg.goto(f'https://www.instagram.com/{h}/reels/', wait_until='domcontentloaded'); pg.wait_for_timeout(4500)
                r = pg.evaluate("""()=>({head:((document.querySelector('header')||{}).innerText||''),
                    links:[...document.querySelectorAll('a[href*="/reel/"]')].map(a=>[a.getAttribute('href').split('?')[0], a.innerText.split('\\n')[0]])})""")
                fol = re.search(r'([\d.,]+\s*[KMB]?)\s+followers', r['head'], re.I)
                grid[h] = {'followers': ig_count(fol.group(1)) if fol else None,
                           'reels': [(l.rstrip('/').split('/')[-1], ig_count(v)) for l, v in r['links'] if ig_count(v)]}
                print(f"  instagram {h}: {len(grid[h]['reels'])} reels, followers {grid[h]['followers']}")
            except Exception as ex: print('  instagram: failed for', h, ex)
        b.close()
    rows = []
    def detail(item):
        h, code, views, base, fol = item
        d = ytdlp_json(['-j', '--skip-download', f'https://www.instagram.com/reel/{code}/'])
        r = record(d, 'instagram', h) if d else {'platform': 'instagram', 'id': code, 'url': f'https://www.instagram.com/reel/{code}/', 'creator': h}
        r.update(views=views, creator=h, creator_followers=fol, url=f'https://www.instagram.com/reel/{code}/', id=code,
                 outlier=round(views/base, 2) if base else None)
        if r.get('likes'): r['er'] = round(r['likes']/views, 4)
        return r
    todo = []
    for h, g in grid.items():
        base = median(v for _, v in g['reels'])
        todo += [(h, c, v, base, g['followers']) for c, v in g['reels']]
    with cf.ThreadPoolExecutor(5) as ex: rows = list(ex.map(detail, todo))
    recent = [r for r in rows if r.get('age_days') is None or r['age_days'] <= win]
    print(f'instagram: {len(rows)} reels read, {len(recent)} from the last {win} days'); save('instagram', recent)
    (RES/'data'/TODAY/'instagram_all.json').write_text(json.dumps(rows, indent=1, ensure_ascii=False))   # all-time grid, for "best of" analysis

def cmd_search(a):
    cfg = json.loads((RES/'niche.json').read_text())
    win, per, keep = cfg.get('window_days', 7), cfg.get('per_query', 150), cfg.get('keep_top', 40)
    cand = {}
    def search(q):   # YouTube's own filter: uploaded this week, sorted by view count
        u = 'https://www.youtube.com/results?search_query=' + urllib.parse.quote_plus(q) + '&sp=CAMSBAgDEAE%253D'
        d = ytdlp_json(['--flat-playlist', '-J', '--playlist-end', str(per), u], timeout=90) or {}
        return q, d.get('entries') or []
    with cf.ThreadPoolExecutor(6) as ex:
        for q, entries in ex.map(search, cfg['queries']):
            for e in entries:
                if (e.get('duration') or 999) > 180 or not e.get('view_count'): continue
                if e['id'] not in cand: cand[e['id']] = (e, q)
    top = sorted(cand.values(), key=lambda x: -x[0]['view_count'])[:keep]
    print(f'{len(cand)} shorts from the last {win} days, fetching details for the top {len(top)}')
    def detail(item):
        e, q = item
        d = ytdlp_json(['-j', '--skip-download', f"https://www.youtube.com/shorts/{e['id']}"])
        return record(d or e, 'youtube', q)
    with cf.ThreadPoolExecutor(8) as ex:
            rows = [r for r in ex.map(detail, top) if r.get('age_days') is not None and r['age_days'] <= win]
    for r in rows: r['source'] = 'search'
    save('youtube', rows)
    known = set(json.loads((RES/'watchlist.json').read_text()).get('youtube', []))
    new = sorted({r['creator'] for r in rows if r['views'] and r['views'] > 20000} - known)
    if new: print('creators worth adding to the watchlist (check their handles):', ', '.join(new))

def cmd_enrich(a):
    urls = [u.strip() for u in pathlib.Path(a.urls).read_text().split() if u.startswith('http')]
    extra = json.loads(pathlib.Path(a.extra).read_text()) if a.extra else {}
    def one(u):
        d = ytdlp_json(['-j', '--skip-download', u])
        r = record(d, a.platform) if d else {'platform': a.platform, 'id': u.rstrip('/').split('/')[-1], 'url': u}
        r.update({k: v for k, v in extra.get(u, {}).items() if v is not None})
        if r.get('likes') and r.get('views'): r['er'] = round(r['likes']/r['views'], 4)
        return r
    with cf.ThreadPoolExecutor(6) as ex:
        rows = list(ex.map(one, urls))
    bad = [r['url'] for r in rows if not r.get('published')]
    win = json.loads((RES/'niche.json').read_text()).get('window_days', 7)
    old = [r for r in rows if r.get('age_days') is not None and r['age_days'] > win]
    if not a.keep_old: rows = [r for r in rows if r not in old]
    if old and not a.keep_old: print(f'dropped {len(old)} posts older than {win} days (use --keep-old to keep them)')
    save(a.platform, rows)
    if bad: print('no metadata for:', *bad, sep='\n  ')

def fmt_n(n): return '-' if n is None else f'{n:,}'

_whisper = None
def transcribe(url, stem):
    """download the audio and transcribe it locally (faster-whisper base.en), with [m:ss] timestamps; works on all platforms"""
    global _whisper
    subprocess.run([YTDLP, *JS, '-q', '--no-warnings', '-f', 'ba/b', '-o', f'{stem}.%(ext)s', url], capture_output=True)
    files = list(stem.parent.glob(stem.name + '.*'))
    if not files: return None
    import numpy as np
    from faster_whisper import WhisperModel
    pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(files[0]), '-t', '180', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'],
                                       capture_output=True).stdout, np.float32)
    for f in files: f.unlink()
    if not len(pcm): return None
    _whisper = _whisper or WhisperModel('base.en', device='cpu', compute_type='int8', download_root=str(ROOT/'studio'/'models'/'whisper'))
    segs, _ = _whisper.transcribe(pcm, vad_filter=True)
    return '\n'.join(f'[{int(x.start)//60}:{int(x.start)%60:02d}] {x.text.strip()}' for x in segs)

def cmd_refs(a):
    out = pathlib.Path(a.episode)/'references'; out.mkdir(parents=True, exist_ok=True)
    pack = []
    for i, u in enumerate(a.urls, 1):
        plat = 'youtube' if 'youtu' in u else 'tiktok' if 'tiktok' in u else 'instagram'
        d = ytdlp_json(['-j', '--skip-download', u])
        if not d: print('skip (no metadata):', u); continue
        r = record(d, plat); r['ref'] = i; pack.append(r)
        if r.get('thumbnail'):
            try: urllib.request.urlretrieve(r['thumbnail'], out/f'ref{i:02d}_thumb.jpg')
            except Exception as e: print('thumb failed', u, e)
        tr = transcribe(u, out/f'ref{i:02d}_audio')
        if tr:
            (out/f'ref{i:02d}_transcript.txt').write_text(tr)
            if r.get('duration_s'): r['words_per_s'] = round(len(tr.split())/r['duration_s'], 2)
    (out/'references.json').write_text(json.dumps(pack, indent=1, ensure_ascii=False))
    print(f'{len(pack)} references -> {out}')

ap = argparse.ArgumentParser(); sub = ap.add_subparsers(dest='cmd', required=True)
sub.add_parser('watchlist'); sub.add_parser('search'); sub.add_parser('instagram')
e = sub.add_parser('enrich'); e.add_argument('platform', choices=['tiktok', 'instagram', 'youtube']); e.add_argument('urls'); e.add_argument('--extra'); e.add_argument('--keep-old', action='store_true')
r = sub.add_parser('refs'); r.add_argument('episode'); r.add_argument('urls', nargs='+')
a = ap.parse_args()
{'watchlist': cmd_watchlist, 'search': cmd_search, 'instagram': cmd_instagram, 'enrich': cmd_enrich, 'refs': cmd_refs}[a.cmd](a)

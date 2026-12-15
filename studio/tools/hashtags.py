"""Proven hashtags, per platform, from what competitors' posts actually earned (run from the project root).
  .venv/bin/python studio/tools/hashtags.py                                   # top proven hashtags per platform -> research/hashtags.json
  .venv/bin/python studio/tools/hashtags.py --topic "speed camera,driving,ticket"   # + topic tags for an episode
  .venv/bin/python studio/tools/hashtags.py --topic "..." --youtube-search    # also pull tags from the top YouTube Shorts for the topic (yt-dlp)
Reads every research/data/<date>/{instagram_all,instagram,tiktok,youtube}.json (newest copy of each post wins), skips your own posts (handles in research/niche.json "accounts").
A hashtag counts as proven when posts from 2+ different creators used it; it is ranked by the median outlier
(views ÷ that creator's median) of those posts, so a tag that only rides one huge account doesn't win.
"""
import argparse, glob, json, re, statistics as st, subprocess, sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]; RES = ROOT/'research'
MINE = {str(v).lower().lstrip('@') for v in json.load(open(RES/'niche.json')).get('accounts', {}).values() if v}
SPAM = {'fyp', 'foryou', 'foryoupage', 'viral', 'trending', 'explore', 'explorepage', 'reels', 'shorts', 'short', 'reel', 'fy', 'fypシ', 'xyzbca', 't'}

def posts():
    seen = {}
    for f in sorted(glob.glob(str(RES/'data'/'*'/'*.json'))):
        if Path(f).name in ('topics.json',): continue
        try: d = json.load(open(f))
        except Exception: continue
        for x in d if isinstance(d, list) else []:
            if isinstance(x, dict) and x.get('platform') and x.get('id'): seen[(x['platform'], x['id'])] = x
    return [x for x in seen.values() if str(x.get('creator') or '').lower().lstrip('@') not in MINE]

def tags_of(x):
    ts = {t.lower().lstrip('#') for t in (x.get('hashtags') or [])}
    ts |= set(re.findall(r'#(\w+)', (x.get('description') or '') + ' ' + (x.get('title') or ''), re.U))
    if x['platform'] == 'youtube': ts |= {re.sub(r'\s+', '', t.lower()) for t in (x.get('tags') or [])}
    return {t.lower() for t in ts if t and t.lower() not in SPAM and len(t) > 1}

def rank(xs, min_creators=2):
    agg = defaultdict(list)
    for x in xs:
        for t in tags_of(x): agg[t].append(x)
    out = []
    for t, ps in agg.items():
        cr = {p.get('creator') for p in ps}
        if len(cr) < min_creators: continue
        outl = [p['outlier'] for p in ps if p.get('outlier')]; vw = [p['views'] for p in ps if p.get('views')]
        out.append({'tag': t, 'posts': len(ps), 'creators': len(cr), 'median_outlier': round(st.median(outl), 2) if outl else None,
                    'median_views': int(st.median(vw)) if vw else None, 'best': max(ps, key=lambda p: p.get('views') or 0).get('url')})
    return sorted(out, key=lambda r: ((r['median_outlier'] or 0) * min(r['creators'], 4), r['median_views'] or 0), reverse=True)

def yt_topic(q, n=40):
    """tags + hashtags of the top YouTube Shorts for a search phrase (yt-dlp, no login)"""
    r = subprocess.run([str(ROOT/'.venv/bin/yt-dlp'), '-j', '--skip-download', '--match-filter', 'duration<=180',
                        f'ytsearch{n}:{q} #shorts'], capture_output=True, text=True, timeout=600)
    xs = []
    for line in r.stdout.splitlines():
        try: d = json.loads(line)
        except Exception: continue
        xs.append({'platform': 'youtube', 'id': d.get('id'), 'creator': d.get('channel'), 'views': d.get('view_count') or 0,
                   'outlier': None, 'tags': d.get('tags') or [], 'description': d.get('description') or '', 'title': d.get('title') or '',
                   'url': d.get('webpage_url')})
    return xs

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--topic', default=''); ap.add_argument('--youtube-search', action='store_true')
    ap.add_argument('--top', type=int, default=15); a = ap.parse_args()
    allp = posts(); res = {}
    for plat in ('instagram', 'tiktok', 'youtube'):
        xs = [x for x in allp if x['platform'] == plat]
        res[plat] = {'posts': len(xs), 'proven': rank(xs)[:60]}
    if a.topic:
        kws = [k.strip().lower() for k in a.topic.split(',') if k.strip()]
        pats = [re.compile(r'\b' + re.escape(k) + r's?\b') for k in kws]   # whole words: "car" must not match "card"
        hit = lambda x: any(p.search(((x.get('title') or '') + ' ' + (x.get('description') or '') + ' ' + ' '.join(tags_of(x))).lower().replace('#', ' ')) for p in pats)
        for plat in res:
            xs = [x for x in allp if x['platform'] == plat and hit(x)]
            if plat == 'youtube' and a.youtube_search:
                for k in kws[:2]: xs += yt_topic(k)
            res[plat]['topic_posts'] = len(xs)
            if plat == 'youtube':   # raw tag PHRASES (the YouTube tags box), by creators using them and their views
                ph = defaultdict(list)
                for x in xs:
                    for t in {t.strip().lower() for t in (x.get('tags') or []) if 2 < len(t.strip()) < 60}: ph[t].append(x)
                res[plat]['tag_phrases'] = sorted(({'phrase': t, 'creators': len({p.get('creator') for p in ps}), 'views': sum(p.get('views') or 0 for p in ps)}
                    for t, ps in ph.items() if any(re.search(r'\b' + re.escape(k), t) for k in kws)), key=lambda r: (r['creators'], r['views']), reverse=True)[:30]
            agg = defaultdict(list)
            for x in xs:
                for t in tags_of(x): agg[t].append(x)
            res[plat]['topic'] = sorted(({'tag': t, 'posts': len(ps), 'creators': len({p.get('creator') for p in ps}), 'views': sum(p.get('views') or 0 for p in ps)}
                                         for t, ps in agg.items()), key=lambda r: (r['creators'], r['views']), reverse=True)[:40]
    (RES/'hashtags.json').write_text(json.dumps(res, indent=1))
    for plat, r in res.items():
        print(f"\n== {plat} ({r['posts']} competitor posts)  proven: tag · creators · median outlier · median views")
        for t in r['proven'][:a.top]: print(f"  #{t['tag']:<24} {t['creators']:>2} creators  {t['median_outlier'] or '-':>5}x  {t['median_views'] or 0:>9,}")
        if a.topic:
            print(f"  -- topic ({r.get('topic_posts', 0)} matching posts): tag · creators · total views")
            for t in r.get('topic', [])[:a.top]: print(f"  #{t['tag']:<24} {t['creators']:>2} creators  {t['views']:>11,}")
    if res['youtube'].get('tag_phrases'):
        print('\n== youtube TAG PHRASES for the topic (tags box): phrase · creators · views')
        for t in res['youtube']['tag_phrases'][:a.top]: print(f"  {t['phrase']:<45} {t['creators']:>2}  {t['views']:>10,}")
    print('\n-> research/hashtags.json')

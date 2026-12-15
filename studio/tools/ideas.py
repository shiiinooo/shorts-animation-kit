"""Idea bank: video ideas from what people actually ask, not only from what creators already posted (run from the project root).
  .venv/bin/python studio/tools/ideas.py                 # autocomplete (YouTube + Google) + calendar -> research/ideas.json + research/ideas.md
  .venv/bin/python studio/tools/ideas.py --comments      # also mine comments on this week's top YouTube outliers in the niche (yt-dlp)
  .venv/bin/python studio/tools/ideas.py --mark used "your phone changed the time"   # mark the ideas whose text contains this as used
Seeds (stems, objects of the niche, theme families, done topics, calendar) live in research/idea_seeds.json; edit them there.
The bank keeps every idea it has ever seen (first_seen, times_seen), so an idea that keeps coming back is a steady search demand.
Scores are a pre-filter: fit is an automatic guess at the studio/HOOKS.md checklist (0-12), demand comes from autocomplete position,
search on both YouTube and Google, comment likes and how often it shows up. The scriptwriter still scores the real hook.
"""
import argparse, concurrent.futures as cf, datetime as dt, glob, json, re, subprocess, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]; RES = ROOT/'research'
YTDLP = str(ROOT/'.venv'/'bin'/'yt-dlp')
TODAY = dt.date.today()
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
SEEDS = json.load(open(RES/'idea_seeds.json'))
BANK = RES/'ideas.json'

OFF = re.compile(r'\b(roblox|minecraft|fortnite|smell|smells|worth|tax|insurance|lyrics|song|movie|meaning|reddit|price|cost to|near me|for sale|'
                 r'wallpaper|ringtone|case|cases|game|games|hack apk|free|download|login|sign up|customer service|number|stock|review|vs|meme)\b')
JARGON = re.compile(r'\b(api|protocol|algorithm|kernel|firmware|bios|dns|ip address|ssl|tls|encryption|cache|ram|cpu|gpu|nfc|rfid|lte|5g|mhz|ghz|ssd|os)\b')
CONTRA2 = re.compile(r"\b(without|even|still|but|never|can't|cant|doesn't|doesnt|won't|wont|isn't|before|yet|no)\b")
CONTRA1 = re.compile(r'\b(when|keep|keeps|randomly|not|always|only|faster|slower|wrong|different)\b')
ACTION = re.compile(r'\b(tap|type|typing|charge|charging|plug|press|scan|pay|swipe|drive|unlock|ring|beep|turn|turns|flicker|vibrate|show|shows|say|says|'
                    r'die|dies|drop|freeze|click|buzz|blink|light|lights|open|lock|beeps|heat|hot|track|know|knows|find|read|hear)\b')
STAKES = re.compile(r'\b(slow|die|dies|drain|draining|battery|money|charge|pay|bill|fine|hack|hacked|track|tracking|spy|listen|listening|safe|danger|'
                    r'lost|wrong|overheat|hot|crash|broken|stolen|scam|empty|late|data|privacy|dead)\b')
BAIT = re.compile(r'\b(should|really|true|myth|actually|does it|is it bad|bad for|okay to|ok to|safe to)\b')
MYSTERY = re.compile(r"\b(how (does|do|can|did) .*\b(know|tell|detect|sense|find|hear|see|remember|work without|work with no)\b|without|with no|by itself|on its own|"
                     r"by themselves|always|never|in the dark|while i sleep|at night|so fast|so slow|make ice|still work)\b")
TROUBLE = re.compile(r"\b(not working|not work|doesn'?t work|doesnt work|not charging|not turning on|won'?t|wont|fix|not connecting|not detected|not showing|"
                     r"not recognizing|disconnecting|can'?t (type|read|connect|find|charge|hear|open|send|download|update|join|pair)|not typing|say no power|keep crashing|keeps crashing|how to|how do i|how can i|not loading|not sending|error|reset|set up|setup)\b")
STOP = set('why does do is are how my the a an i im i m me to of on in it and when what so be can can t cant s t its your this that with for from up all sudden really very going down suddenly'.split())
SAME = {'die': 'drain', 'dies': 'drain', 'dying': 'drain', 'draining': 'drain', 'drains': 'drain', 'quickly': 'fast', 'iphone': 'phone', 'android': 'phone', 'tyre': 'tire', 'tyres': 'tire', 'tires': 'tire', 'working': 'work', 'works': 'work', 'keeps': 'keep',
        'turns': 'turn', 'turning': 'turn', 'knows': 'know', 'by': '', 'itself': 'self', 'own': 'self', 'off': 'off', 'automatically': 'self'}
REQ = re.compile(r"(?i)\b((can you|could you|pls|please|now) (do|make|explain)|do (a|one) (on|about)|make (a|one) (on|about)|video (on|about)|what about|"
                 r"(how|why) (does|do|is|can|did) (the|a|my|your|it|they|phones?|cars?) [^?]{3,}\?)")

def norm(q): return re.sub(r'\s+', ' ', re.sub(r"[^a-z0-9' ]", ' ', q.lower())).strip()

def suggest(q, yt):
    u = 'https://suggestqueries.google.com/complete/search?client=firefox&hl=en' + ('&ds=yt' if yt else '') + '&q=' + urllib.parse.quote(q)
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=15) as r:
            return json.loads(r.read().decode('utf-8', 'replace'))[1]
    except Exception:
        return []

def autocomplete():
    """every stem x object, on YouTube and Google; keeps suggestions that still mention the object"""
    jobs = [(f'{s} {o}', o, yt) for s in SEEDS['stems'] for o in SEEDS['objects'] for yt in (True, False)]
    out = {}
    with cf.ThreadPoolExecutor(6) as ex:
        for (q, o, yt), sugs in zip(jobs, ex.map(lambda j: suggest(j[0], j[2]), jobs)):
            for pos, s in enumerate(sugs):
                n = norm(s)
                if not re.search(rf'\b{re.escape(o.split()[0])}', n) or len(n.split()) < 4 or n == norm(q): continue
                r = out.setdefault(n, {'question': s, 'sources': set(), 'best_pos': 99, 'hits': 0})
                r['sources'].add('youtube autocomplete' if yt else 'google autocomplete'); r['best_pos'] = min(r['best_pos'], pos); r['hits'] += 1
    return out

def yt_videos():
    """this week's top 8 YouTube outliers in the niche (short ones), from the latest scout run"""
    urls = []
    latest = sorted(glob.glob(str(RES/'data'/'*'/'youtube.json')))
    if latest:
        xs = [x for x in json.load(open(latest[-1])) if (x.get('duration_s') or 999) <= 180]
        urls += [x['url'] for x in sorted(xs, key=lambda x: x.get('outlier') or 0, reverse=True)[:8]]
    return list(dict.fromkeys(urls))

def comments_of(url):
    try:
        r = subprocess.run([YTDLP, '-j', '--skip-download', '--no-warnings', '--write-comments', '--extractor-args',
                            'youtube:max_comments=150,all,0,0;comment_sort=top', url], capture_output=True, text=True, timeout=180)
        d = json.loads(r.stdout.strip().splitlines()[-1])
    except Exception:
        return url, None, []
    return url, d.get('title'), d.get('comments') or []

def comment_ideas():
    out = {}
    with cf.ThreadPoolExecutor(4) as ex:
        for url, title, cs in ex.map(comments_of, yt_videos()):
            for c in cs:
                t = re.sub(r'\s+', ' ', c.get('text') or '').strip()
                if not (12 <= len(t) <= 220) or not REQ.search(t) or not any(re.search(rf'\b{re.escape(o)}', t.lower()) for o in SEEDS['objects']): continue
                n = norm(t)
                r = out.setdefault(n, {'question': t, 'sources': set(), 'best_pos': 99, 'hits': 0, 'likes': 0, 'from': url})
                r['sources'].add('comment'); r['hits'] += 1; r['likes'] = max(r['likes'], c.get('like_count') or 0)
    return out

def calendar_ideas():
    out = {}
    for ev in SEEDS['calendar']:
        days = (dt.date.fromisoformat(ev['date']) - TODAY).days
        if not -1 <= days <= 21: continue
        for q in ev['ideas']:
            out[norm(q)] = {'question': q, 'sources': {f"calendar: {ev['event']} ({ev['date']}, in {days} d)"}, 'best_pos': 99, 'hits': 1, 'days_to': days}
    return out

def fit(q):
    """automatic guess at the HOOKS.md checklist, 0-2 per line"""
    n = norm(q); words = n.split(); objs = [o for o in SEEDS['objects'] if o in n]
    s = [2 if objs and re.search(r'\b(my|your)\b', n) else 1 if objs else 0,
         2 if CONTRA2.search(n) else 1 if CONTRA1.search(n) else 0,
         max(0, 2 - len(JARGON.findall(n)) - (len(words) > 14)),
         2 if ACTION.search(n) else 1 if objs else 0,
         2 if STAKES.search(n) else 1,
         2 if BAIT.search(n) else 1 if n.startswith(('why', 'how')) else 0]
    return sum(s), s

def kind(q):
    n = norm(q)
    return 'troubleshooting' if TROUBLE.search(n) else 'mystery' if MYSTERY.search(n) else 'other'

def cluster(q):
    """near-duplicates share a key: 'why is my face id not working' = 'why does my face id not work'"""
    return ' '.join(sorted({SAME.get(w, w) for w in norm(q).replace("'", ' ').split() if w not in STOP} - {''}))

def family(q):
    n = norm(q)
    return next((f for f, ks in SEEDS['hit_families'].items() if any(re.search(rf'\b{re.escape(k)}\b', n) for k in ks)), None)

def done(q):
    n = norm(q)
    return next((e for e, ks in SEEDS['done'].items() if any(k in n for k in ks)), None)

def demand(r):
    d = 0
    if r['best_pos'] < 99: d += max(0, 5 - r['best_pos'] // 2)                  # top of autocomplete = most searched
    d += 2 if len({s for s in r['sources'] if 'autocomplete' in s}) == 2 else 0  # asked on both YouTube and Google
    d += min(2, r['hits'] - 1)
    if r.get('likes'): d += min(4, r['likes'] // 5 + 1)
    if 'days_to' in r: d += 6 if r['days_to'] <= 7 else 4
    return min(10, d)

def score(r):
    f, parts = fit(r['question']); fam = family(r['question']); k = kind(r['question'])
    bonus = {'mystery': 20, 'other': 0, 'troubleshooting': -35}[k]   # explainers win on how-it-works; repair searches want a tutorial
    return max(0, round(f / 12 * 45 + demand(r) / 10 * 25 + bonus + (8 if fam else 0))), f, parts, fam

def merge(found):
    bank = json.load(open(BANK)) if BANK.exists() else {}
    for k, r in found.items():
        if OFF.search(k): continue
        sc, f, parts, fam = score(r)
        b = bank.setdefault(k, {'question': r['question'], 'first_seen': TODAY.isoformat(), 'times_seen': 0, 'status': 'new', 'sources': []})
        b.update(last_seen=TODAY.isoformat(), score=sc, fit=f, fit_parts=parts, demand=demand(r), family=fam, kind=kind(k), cluster=cluster(k),
                 sources=sorted(set(b['sources']) | r['sources']), times_seen=b['times_seen'] + 1)
        if r.get('likes'): b['likes'] = max(b.get('likes', 0), r['likes']); b['from'] = r.get('from')
        if b['status'] == 'new' and done(k): b['status'] = f'done ({done(k)})'
        if b['times_seen'] > 1: b['score'] = min(100, sc + min(10, 2 * (b['times_seen'] - 1)))   # keeps coming back = steady demand
    json.dump(bank, open(BANK, 'w'), indent=1, ensure_ascii=False)
    return bank

def table(rows):
    lines = ['| Score | Idea | Fit | Demand | Where it came from |', '| --- | --- | --- | --- | --- |']
    for r in rows:
        src = ', '.join(r['sources']) + (f" ({r['likes']} likes)" if r.get('likes') else '') + (f", seen {r['times_seen']}x" if r['times_seen'] > 1 else '') + (f", +{r['similar']} similar" if r.get('similar') else '')
        lines.append(f"| {r['score']} | {r['question']} | {r['fit']}/12 | {r['demand']}/10 | {src} |")
    return '\n'.join(lines)

def write_md(bank):
    live = [r for r in bank.values() if r['status'] == 'new']
    def top(xs, n):
        seen, out = {}, []
        for r in sorted(xs, key=lambda r: r['score'], reverse=True):
            c = r.get('cluster') or norm(r['question'])
            cs = set(c.split())   # also merge when one is the other plus a word ('battery drain fast' / 'battery drain fast phone')
            twin = seen.get(c) or next((v for k, v in seen.items() if len(cs) >= 3 and (cs <= set(k.split()) or set(k.split()) <= cs)), None)
            if twin: twin['similar'] = twin.get('similar', 0) + 1; continue
            seen[c] = r = dict(r); out.append(r)
        return out[:n]
    live = [r for r in live if r.get('kind') != 'troubleshooting']
    cal = [r for r in live if any(s.startswith('calendar') for s in r['sources']) and r['last_seen'] == TODAY.isoformat()]
    com = [r for r in live if 'comment' in r['sources']]
    fam = [r for r in live if r.get('family')]
    md = [f'# Idea bank ({TODAY.isoformat()})', '',
          f'{len(bank)} ideas seen so far, {len(live)} open. Made by `studio/tools/ideas.py`; seeds in `research/idea_seeds.json`. '
          'Scores are a pre-filter (fit = automatic HOOKS.md guess, demand = autocomplete position, both engines, comment likes, repeats). '
          'Turn a pick into a hook with studio/HOOKS.md before scripting.', '',
          '## Coming up (calendar, next 21 days)', table(top(cal, 10)) if cal else '_Nothing dated in the next 21 days._', '',
          '## Matches your theme families (idea_seeds.json)', table(top(fam, 12)) if fam else '_No theme families set yet._', '',
          '## Top 30 overall', table(top(live, 30)), '']
    if com: md += ['## Asked in comments', table(top(com, 15)), '']
    (RES/'ideas.md').write_text('\n'.join(md))

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--comments', action='store_true'); ap.add_argument('--mark', nargs=2, metavar=('STATUS', 'TEXT'))
    a = ap.parse_args()
    if a.mark:
        bank = json.load(open(BANK)); hit = [k for k in bank if norm(a.mark[1]) in k]
        for k in hit: bank[k]['status'] = a.mark[0]
        json.dump(bank, open(BANK, 'w'), indent=1, ensure_ascii=False); write_md(bank)
        print(f'{len(hit)} idea(s) marked {a.mark[0]}'); raise SystemExit
    found = autocomplete(); print(f'autocomplete: {len(found)} questions')
    found |= calendar_ideas()
    if a.comments:
        c = comment_ideas(); print(f'comments: {len(c)} requests/questions'); found |= c
    bank = merge(found); write_md(bank)
    live = sorted((r for r in bank.values() if r['status'] == 'new' and r.get('kind') != 'troubleshooting'), key=lambda r: r['score'], reverse=True)
    print(f'{len(bank)} in the bank, {len(live)} open (repair searches hidden) -> research/ideas.md')
    for r in live[:15]: print(f"{r['score']:>4}  {r['question']}  [{', '.join(r['sources'])}]")

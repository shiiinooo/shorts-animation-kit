"""Build the daily topic radar: research/dashboard.html (+ a dated copy in research/data/<date>/). Run from the project root:
  .venv/bin/python studio/tools/dashboard.py [YYYY-MM-DD]     # default: latest research/data/<date>
Reads research/data/<date>/{youtube,tiktok,instagram}.json (studio/tools/scout.py), topics.json (written by the trend-scout
agent). Self-contained HTML, inline SVG charts, light + dark.
"""
import datetime as dt, html, json, math, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]; RES = ROOT/'research'
scouted = sorted(p.parent.name for p in (RES/'data').glob('*/youtube.json'))   # days that have radar data
DAY = sys.argv[1] if len(sys.argv) > 1 else scouted[-1]
D = RES/'data'/DAY
PLATS = [('youtube', 'YouTube Shorts', 1), ('tiktok', 'TikTok', 2), ('instagram', 'Instagram Reels', 3)]
NAME = {p: n for p, n, _ in PLATS}; SLOT = {p: s for p, _, s in PLATS}

def load(p):
    f = D/f'{p}.json'; return json.loads(f.read_text()) if f.exists() else []
videos = [v for p, _, _ in PLATS for v in load(p)]
byid = {v['id']: v for v in videos}
topics = json.loads((D/'topics.json').read_text()) if (D/'topics.json').exists() else []
e = html.escape

def thumb(v):
    return f"{{T}}{v['id']}.jpg" if (D/'thumbs'/f"{v['id']}.jpg").exists() else ''

def fmt(n):
    if n is None: return '–'
    n = float(n)
    for div, suf in ((1e9, 'B'), (1e6, 'M'), (1e3, 'K')):
        if abs(n) >= div: return f'{n/div:.1f}'.rstrip('0').rstrip('.') + suf
    return f'{n:.0f}'

# ---------- chart A: topics, views stacked by platform ----------
def chart_topics():
    if not topics: return '<p class="muted">No topics.json yet: the trend-scout clusters videos into topics.</p>'
    rows = []
    for t in topics[:12]:
        vs = [byid[i] for i in t.get('video_ids', []) if i in byid]
        per = {p: sum(v.get('views') or 0 for v in vs if v['platform'] == p) for p, _, _ in PLATS}
        rows.append((t, per, sum(per.values())))
    mx = max([r[2] for r in rows] + [1]); W, LW, RW, H, G = 760, 290, 130, 26, 12
    bw = W-LW-RW; y = 0; svg = []
    for t, per, tot in rows:
        x = LW; segs = [(p, per[p]) for p, _, _ in PLATS if per[p] > 0]
        for k, (p, val) in enumerate(segs):
            w = max(bw*val/mx - (2 if k < len(segs)-1 else 0), 1.5); last = k == len(segs)-1
            r = 4 if last else 0
            path = (f'M{x} {y} H{x+w-r} Q{x+w} {y} {x+w} {y+r} V{y+H-r} Q{x+w} {y+H} {x+w-r} {y+H} H{x} Z' if last else
                    f'M{x} {y} H{x+w} V{y+H} H{x} Z')
            svg.append(f'<path class="mark f{SLOT[p]}" d="{path}" data-tip="{e(t["label"])}|{NAME[p]}: {fmt(val)} views"/>')
            x += w + 2
        svg.append(f'<text class="lab" x="{LW-10}" y="{y+H/2+5}" text-anchor="end">{e(t["label"] if len(t["label"]) <= 38 else t["label"][:36]+"…")}</text>')
        svg.append(f'<text class="val" x="{x+8}" y="{y+H/2+5}">{fmt(tot)} · fit {t.get("fit", "?")}/10</text>')
        y += H + G
    return f'<svg viewBox="0 0 {W} {y}" class="chart" role="img" aria-label="Views per topic by platform">{"".join(svg)}</svg>'

# ---------- chart B: outlier scatter ----------
def chart_scatter():
    pts = [v for v in videos if v.get('views') and v.get('outlier')]
    if not pts: return '<p class="muted">No outlier data yet.</p>'
    W, H, L, B, T, R = 760, 380, 56, 40, 14, 20
    lo = 10**math.floor(math.log10(min(v['views'] for v in pts))); hi = 10**math.ceil(math.log10(max(v['views'] for v in pts)))
    ymax = max(4, min(25, math.ceil(max(v['outlier'] for v in pts))))
    X = lambda v: L + (W-L-R)*(math.log10(v)-math.log10(lo))/(math.log10(hi)-math.log10(lo))
    Y = lambda o: H-B - (H-B-T)*min(o, ymax)/ymax
    g = []
    for k in range(int(math.log10(lo)), int(math.log10(hi))+1):
        x = X(10**k); g.append(f'<line class="grid" x1="{x}" x2="{x}" y1="{T}" y2="{H-B}"/><text class="tick" x="{x}" y="{H-B+20}" text-anchor="middle">{fmt(10**k)}</text>')
    step = 1 if ymax <= 6 else 2 if ymax <= 12 else 5
    for o in range(0, ymax+1, step):
        g.append(f'<line class="grid" x1="{L}" x2="{W-R}" y1="{Y(o)}" y2="{Y(o)}"/><text class="tick" x="{L-8}" y="{Y(o)+4}" text-anchor="end">{o}×</text>')
    for o, lab in ((1, "creator's normal"), (3, 'breakout')):
        if o <= ymax: g.append(f'<line class="ref" x1="{L}" x2="{W-R}" y1="{Y(o)}" y2="{Y(o)}"/><text class="reflab" x="{L+6}" y="{Y(o)-6}">{lab}</text>')
    g.append(f'<line class="axis" x1="{L}" x2="{W-R}" y1="{H-B}" y2="{H-B}"/>')
    g.append(f'<text class="tick" x="{(W+L)/2}" y="{H-4}" text-anchor="middle">views (log scale)</text>')
    for v in sorted(pts, key=lambda v: v['views']):
        tip = f"{e((v.get('title') or '')[:70])}|{NAME[v['platform']]} · {e(v.get('creator') or '')}|{fmt(v['views'])} views · {v['outlier']}× normal · {v.get('age_days')}d old"
        g.append(f'<a href="{e(v["url"])}" target="_blank"><circle class="dot f{SLOT[v["platform"]]}" cx="{X(v["views"]):.1f}" cy="{Y(v["outlier"]):.1f}" r="7" data-tip="{tip}"/></a>')
    return f'<svg viewBox="0 0 {W} {H}" class="chart" role="img" aria-label="Outlier score against views">{"".join(g)}</svg>'

# ---------- topic cards ----------
def cards():
    out = []
    for n, t in enumerate(topics[:8], 1):
        vs = sorted([byid[i] for i in t.get('video_ids', []) if i in byid], key=lambda v: -(v.get('outlier') or 0))
        refs = ''.join(f'<a class="ref" href="{e(v["url"])}" target="_blank" title="{e(v["title"])}"><img loading="lazy" src="{thumb(v)}" alt=""><span><i class="sw s{SLOT[v["platform"]]}"></i>{fmt(v.get("views") or v.get("likes"))} · {v.get("outlier") or "–"}×</span></a>' for v in vs[:3])
        best = max([v.get('outlier') or 0 for v in vs] + [0])
        out.append(f'''<div class="card"><div class="rank">#{n}</div><h3>{e(t["label"])}</h3>
          <div class="meta">{e(t.get("pillar", ""))} · fit {t.get("fit", "?")}/10 · {len(vs)} videos · best {best}×</div>
          <p><b>Why it's hot:</b> {e(t.get("why", ""))}</p><p><b>Your angle:</b> {e(t.get("angle", ""))}</p>
          <div class="refs">{refs}</div></div>''')
    return '<div class="cards">' + ''.join(out) + '</div>' if out else ''

# ---------- table ----------
def table():
    vs = sorted(videos, key=lambda v: (-(v.get('outlier') or 0), -(v.get('views') or 0)))[:40]
    tmap = {i: t['label'] for t in topics for i in t.get('video_ids', [])}
    rows = ''.join(f'''<tr><td><a href="{e(v["url"])}" target="_blank"><img loading="lazy" src="{thumb(v)}" alt=""></a></td>
      <td><i class="sw s{SLOT[v["platform"]]}"></i>{NAME[v["platform"]].split()[0]}</td><td class="t"><a href="{e(v["url"])}" target="_blank">{e((v.get("title") or "Caption unavailable")[:90])}</a><div class="muted">{e(v.get("creator") or "")} · {e(tmap.get(v["id"], ""))}</div></td>
      <td class="n" data-v="{v.get("views") or 0}">{fmt(v.get("views"))}</td><td class="n" data-v="{v.get("likes") or 0}">{fmt(v.get("likes"))}</td>
      <td class="n" data-v="{v.get("er") or 0}">{f"{v['er']*100:.1f}%" if v.get("er") else "–"}</td><td class="n" data-v="{v.get("outlier") or 0}">{v.get("outlier") or "–"}×</td>
      <td class="n" data-v="{v.get("age_days") or 0}">{v.get("age_days")}d</td></tr>''' for v in vs)
    return f'''<table id="vt" class="sortable"><thead><tr><th></th><th>Platform</th><th>Video</th><th class="n">Views</th><th class="n">Likes</th><th class="n">Eng.</th><th class="n">Outlier</th><th class="n">Age</th></tr></thead><tbody>{rows}</tbody></table>'''

def ideas_block():
    f = RES/'ideas.json'
    if not f.exists(): return ''
    bank = json.loads(f.read_text())
    live = sorted((r for r in bank.values() if r.get('status') == 'new' and r.get('kind') != 'troubleshooting'), key=lambda r: -r.get('score', 0))[:10]
    if not live: return ''
    rows = ''.join(f'<tr><td class="n">{r.get("score")}</td><td class="t">{e(r["question"])}</td><td class="muted">{e(", ".join(r.get("sources", [])))}</td></tr>' for r in live)
    return f'<h2>What people search and ask (idea bank)</h2><table><thead><tr><th class="n">Score</th><th>Idea</th><th>Source</th></tr></thead><tbody>{rows}</tbody></table>'

counts = ' · '.join(f'{NAME[p]}: {sum(v["platform"] == p for v in videos)}' for p, _, _ in PLATS)
legend = '<div class="legend">' + ''.join(f'<span><i class="sw s{s}"></i>{n}</span>' for _, n, s in PLATS) + '</div>'
page = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Topic Radar {DAY}</title><style>
:root{{color-scheme:light;--page:#f9f9f7;--surface:#fcfcfb;--ink:#0b0b0b;--ink2:#52514e;--muted:#898781;--grid:#e1e0d9;--axis:#c3c2b7;--ring:rgba(11,11,11,.10);--up:#006300;--down:#b42318;
 --s1:#2a78d6;--s2:#eb6834;--s3:#1baf7a}}
@media (prefers-color-scheme:dark){{:root:where(:not([data-theme="light"])){{color-scheme:dark;--page:#0d0d0d;--surface:#1a1a19;--ink:#fff;--ink2:#c3c2b7;--muted:#898781;--grid:#2c2c2a;--axis:#383835;--ring:rgba(255,255,255,.10);--up:#0ca30c;--down:#f97066;--s1:#3987e5;--s2:#d95926;--s3:#199e70}}}}
:root[data-theme="dark"]{{color-scheme:dark;--page:#0d0d0d;--surface:#1a1a19;--ink:#fff;--ink2:#c3c2b7;--muted:#898781;--grid:#2c2c2a;--axis:#383835;--ring:rgba(255,255,255,.10);--up:#0ca30c;--down:#f97066;--s1:#3987e5;--s2:#d95926;--s3:#199e70}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--page);color:var(--ink);font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}}
main{{max-width:1120px;margin:0 auto;padding:28px 16px 60px}}h1{{font-size:28px;margin:0 0 4px}}h2{{font-size:18px;margin:34px 0 10px}}h3{{margin:2px 34px 6px 0;font-size:17px}}
.muted{{color:var(--muted)}}.sub{{color:var(--ink2);font-size:13px}}
.panel{{background:var(--surface);border-radius:14px;box-shadow:0 0 0 1px var(--ring);padding:18px}}
.kpis{{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}}.tile{{background:var(--surface);border-radius:14px;box-shadow:0 0 0 1px var(--ring);padding:16px}}
.tl{{color:var(--ink2);font-size:13px;font-weight:600}}.hero{{font-size:40px;font-weight:700;margin:4px 0 8px}}.of{{font-size:16px;color:var(--muted);font-weight:500}}
.meter{{height:8px;border-radius:4px;background:var(--grid);overflow:hidden;margin-bottom:8px}}.meter b{{display:block;height:100%;border-radius:4px}}
.up{{color:var(--up);font-weight:600}}.down{{color:var(--down);font-weight:600}}
.sw{{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:0}}.s1{{background:var(--s1)}}.s2{{background:var(--s2)}}.s3{{background:var(--s3)}}
.legend{{display:flex;gap:18px;flex-wrap:wrap;color:var(--ink2);font-size:13px;margin-bottom:8px}}
.chart{{width:100%;height:auto;display:block;overflow:visible}}.chart text{{font:12px system-ui,sans-serif}}
.lab{{fill:var(--ink);font-size:13px!important}}.val{{fill:var(--ink2)}}.tick{{fill:var(--muted)}}.reflab{{fill:var(--ink2);font-weight:600}}
.grid{{stroke:var(--grid);stroke-width:1}}.axis{{stroke:var(--axis);stroke-width:1}}.ref{{stroke:var(--ink2);stroke-width:1.5}}
.f1{{fill:var(--s1)}}.f2{{fill:var(--s2)}}.f3{{fill:var(--s3)}}.dot{{stroke:var(--surface);stroke-width:2;cursor:pointer}}
.ln{{fill:none;stroke-width:2}}.l1{{stroke:var(--s1)}}.l2{{stroke:var(--s2)}}.l3{{stroke:var(--s3)}}
.mark:hover,.dot:hover{{opacity:.8}}
.cards{{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}}.card{{background:var(--surface);border-radius:14px;box-shadow:0 0 0 1px var(--ring);padding:16px;position:relative}}
.card p{{margin:6px 0;color:var(--ink2);font-size:14px}}.card p b{{color:var(--ink)}}.rank{{position:absolute;right:14px;top:12px;font-weight:800;color:var(--muted)}}.meta{{font-size:13px;color:var(--muted)}}
.refs{{display:flex;gap:8px;margin-top:10px}}.refs a{{flex:0 0 calc((100% - 16px)/3);text-decoration:none;color:var(--ink2);font-size:12px}}.refs img{{width:100%;aspect-ratio:9/12;object-fit:cover;border-radius:8px;background:var(--grid);display:block;margin-bottom:4px}}
table{{width:100%;border-collapse:collapse;background:var(--surface);border-radius:14px;overflow:hidden;box-shadow:0 0 0 1px var(--ring)}}
th,td{{padding:8px 10px;text-align:left;border-bottom:1px solid var(--grid);vertical-align:middle}}th{{font-size:12px;color:var(--muted);cursor:pointer;user-select:none;position:sticky;top:0;background:var(--surface)}}
td img{{width:44px;height:58px;object-fit:cover;border-radius:6px;display:block;background:var(--grid)}}.n{{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}}td.t a{{color:var(--ink);text-decoration:none;font-weight:600}}
td .muted{{font-size:12px}}
#tip{{position:fixed;pointer-events:none;background:var(--surface);color:var(--ink);box-shadow:0 0 0 1px var(--ring),0 8px 24px rgba(0,0,0,.18);border-radius:8px;padding:8px 10px;font-size:13px;max-width:320px;display:none;z-index:9}}
#tip b{{display:block;margin-bottom:2px}}
.how{{color:var(--ink2);font-size:14px}}
@media (max-width:640px){{.hero{{font-size:32px}}td:nth-child(5),th:nth-child(5),td:nth-child(6),th:nth-child(6){{display:none}}}}
</style></head><body><main>
<h1>Topic Radar</h1><div class="sub">{DAY} · last 7 days · {counts}</div>
<h2>Today's topic picks</h2><p class="how">Pick one and tell Claude, for example <b>"make topic #2"</b>. Thumbnails link to the reference videos.</p>{cards()}
{ideas_block()}
<h2>Which topics are pulling views</h2><div class="panel">{legend}{chart_topics()}<p class="sub">Total views of this week's videos per topic, split by platform. Instagram hides view counts, so its videos count by likes in the table below.</p></div>
<h2>Breakout videos</h2><div class="panel">{legend}{chart_scatter()}<p class="sub">Each dot is a video: further right = more views, higher = more above that creator's usual. Click a dot to open it.</p></div>
<h2>All videos (click a column to sort)</h2>{table()}
</main><div id="tip"></div>
<script>
const tip=document.getElementById('tip');
document.querySelectorAll('[data-tip]').forEach(el=>{{
  el.addEventListener('mousemove',ev=>{{const [a,...b]=el.dataset.tip.split('|');tip.innerHTML='<b></b>'+b.map(()=>'<div></div>').join('');
    tip.firstChild.textContent=a;[...tip.querySelectorAll('div')].forEach((d,i)=>d.textContent=b[i]);tip.style.display='block';
    tip.style.left=Math.min(ev.clientX+14,innerWidth-330)+'px';tip.style.top=(ev.clientY+14)+'px'}});
  el.addEventListener('mouseleave',()=>tip.style.display='none')}});
document.querySelectorAll('table.sortable th').forEach(th=>th.addEventListener('click',()=>{{
  const i=th.cellIndex,tb=th.closest('table').tBodies[0],rows=[...tb.rows],dir=th.dataset.d=th.dataset.d==='1'?'-1':'1';
  rows.sort((a,b)=>{{const x=a.cells[i],y=b.cells[i];const vx=x.dataset.v??x.textContent,vy=y.dataset.v??y.textContent;
    return (isNaN(vx)||isNaN(vy)?String(vx).localeCompare(vy):vx-vy)*dir}});rows.forEach(r=>tb.appendChild(r))}}));
</script></body></html>'''
(D/'dashboard.html').write_text(page.replace('{T}', 'thumbs/'))
(RES/'dashboard.html').write_text(page.replace('{T}', f'data/{DAY}/thumbs/'))
print(f'dashboard -> research/dashboard.html ({len(videos)} videos, {len(topics)} topics)')

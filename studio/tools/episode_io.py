"""Shared helpers: read an episode's talk lines and rewrite its talk block (no heavy imports)."""
import glob, json, os, pathlib, re, shutil, subprocess

ROOT = pathlib.Path(__file__).resolve().parents[2]


def node_bin():
    return shutil.which('node') or next(iter(sorted(glob.glob(os.path.expanduser('~/.nvm/versions/node/*/bin/node')), reverse=True)), None)


def episode_js(path):
    p = pathlib.Path(path).resolve()
    return p/'episode.js' if p.is_dir() else p


def talk_lines(js):
    """The spoken text of every talk line, in order. Evaluates the episode with Node so computed arrays work."""
    n = node_bin()
    if not n:
        raise SystemExit('Node.js is needed to read episode.js (brew install node)')
    code = f"""global.window={{}};eval(require('fs').readFileSync({json.dumps(str(js))},'utf8').replace(/^const (EPISODE)\\b/gm,'global.$1'));
console.log(JSON.stringify(EPISODE.talk.map(l=>l[2])))"""
    r = subprocess.run([n, '-e', code], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit('could not read episode.js:\n' + r.stderr[-1500:])
    return json.loads(r.stdout)


def _block(src, key):
    """(start, end) of the array literal after `key: [` (string-aware bracket matching)."""
    m = re.search(r'\b' + key + r'\s*:\s*\[', src)
    if not m:
        return None
    i, depth, q = m.end() - 1, 0, None
    while i < len(src):
        c = src[i]
        if q:
            if c == '\\': i += 1
            elif c == q: q = None
        elif c in '"\'`': q = c
        elif c == '[': depth += 1
        elif c == ']':
            depth -= 1
            if depth == 0:
                return m.end() - 1, i + 1
        i += 1
    return None


def write_talk(js, rows, duration=None):
    """rows: [(start, end, text, [word starts])]. Replaces the talk array (and a literal `duration: N`)."""
    src = pathlib.Path(js).read_text()
    b = _block(src, 'talk')
    if not b:
        raise SystemExit('no `talk: [` block found in ' + str(js))
    body = '[\n' + ''.join(f"    [{s:.2f}, {e:.2f}, {json.dumps(t, ensure_ascii=False)}, [{', '.join(f'{w:.2f}' for w in ws)}]],\n"
                           for s, e, t, ws in rows) + '  ]'
    src = src[:b[0]] + body + src[b[1]:]
    if duration is not None:
        src = re.sub(r'(\bduration\s*:\s*)[\d.]+', lambda m: f'{m.group(1)}{duration:.2f}', src, count=1)
    pathlib.Path(js).write_text(src)

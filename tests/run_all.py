"""Run the regression tests against the BUILT app in dist/.

    python3 tests/run_all.py                 # build, then every test, 4 at a time
    python3 tests/run_all.py test5 test22    # only these
    python3 tests/run_all.py -j 1            # one at a time (slow machine)
    python3 tests/run_all.py --no-build      # use dist/ as it is
    python3 tests/run_all.py --shard 2/4     # CI: the 2nd quarter of the tests

Needs: pip install -r requirements.txt  (+ Chrome; set CHROME=/path if find_chrome() below does not find it).
Windows: the same commands with `py` instead of `python3`, e.g. py tests\\run_all.py test21
Every test serves dist/ on its own port, so they can run side by side; two tests on one port stop the run right here."""
import os, re, sys, time, subprocess
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # Windows pipes are not UTF-8 by default
PY = [sys.executable, '-X', 'utf8']   # the tests print and write Vietnamese; -I ignores PYTHONUTF8, so pass it as an option

def find_chrome():
    """Chrome on Windows / macOS; None = the tests' own default (/usr/bin/google-chrome)"""
    places = [os.path.join(os.environ[v], 'Google', 'Chrome', 'Application', 'chrome.exe') for v in ('PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA') if os.environ.get(v)]
    places.append('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
    return next((p for p in places if os.path.isfile(p)), None)
if not os.environ.get('CHROME') and find_chrome(): os.environ['CHROME'] = find_chrome()   # every test reads CHROME

args = sys.argv[1:]; jobs = 4; shard = None; build = True; names = []
while args:
    a = args.pop(0)
    if a == '-j': jobs = int(args.pop(0))
    elif a.startswith('-j'): jobs = int(a[2:])
    elif a == '--shard': shard = args.pop(0)
    elif a == '--no-build': build = False
    else: names.append(a[:-3] if a.endswith('.py') else a)

def key(s): return (0, int(s[4:])) if s[4:].isdigit() else (1, s)
# tests are test<N>.py (old ones) or test_<name>.py (new ones: a name never clashes between branches)
if not names:
    names = sorted((f[:-3] for f in os.listdir(HERE) if re.fullmatch(r'test(\d+|_\w+)\.py', f)), key=key)
if shard:
    k, n = map(int, shard.split('/')); names = names[k - 1::n]

# one port per test: two tests on the same port only fail when they happen to run at the same moment, so check every test file, not just the chosen ones
PORT_RE = re.compile(r"""localhost:(\d+)|127\.0\.0\.1:(\d+)|['"]http\.server['"]\s*,\s*['"](\d+)|^\s*PORT\s*=\s*['"]?(\d+)""", re.M)
def port_errors(folder=HERE):
    used = {}; bad = []
    for f in sorted(os.listdir(folder)):
        if not re.fullmatch(r'test(\d+|_\w+)\.py', f): continue
        src = open(os.path.join(folder, f), encoding='utf-8').read(); ports = {int(next(filter(None, m))) for m in PORT_RE.findall(src)}
        if not ports and 'http.server' in src: bad.append(f'{f}: cannot read its port, write it as a number (PORT = 9xxx)')
        for p in ports: used.setdefault(p, []).append(f)
    bad += [f'port {p} is used by {", ".join(fs)}' for p, fs in sorted(used.items()) if len(fs) > 1]
    if bad: bad.append(f'free port to use: {next(p for p in range(9600, 65536) if p not in used)}')
    return bad
errs = port_errors()
if errs: print('Every test needs its own port:\n  ' + '\n  '.join(errs)); sys.exit(1)

if build:
    r = subprocess.run(PY + [os.path.join(ROOT, 'tools', 'build.py'), '--check'], capture_output=True, encoding='utf-8', errors='replace')
    print((r.stdout + r.stderr).strip())
    if r.returncode: sys.exit(1)

def run(n):
    t0 = time.time()
    try:
        r = subprocess.run(PY + ['-I', os.path.join(HERE, n + '.py')], capture_output=True, encoding='utf-8', errors='replace', timeout=900)
        out = (r.stdout + r.stderr).strip().splitlines(); code = r.returncode
    except subprocess.TimeoutExpired:
        out, code = ['TIMEOUT'], -1
    last = out[-1] if out else ''
    ok = code == 0 and bool(re.search(r"ERR(ORS)? \[\]$", last))
    print(('OK  ' if ok else 'FAIL'), n, f'({time.time() - t0:.0f}s)', '|', last[:150], flush=True)
    if not ok:   # keep the whole output of a failed test: it is what you need to fix it
        os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
        open(os.path.join(HERE, 'out', n + '.log'), 'w', encoding='utf-8').write('\n'.join(out))
    return n, ok

t0 = time.time()
with ThreadPoolExecutor(max(1, jobs)) as ex:
    res = list(ex.map(run, names))
bad = [n for n, ok in res if not ok]
print(f'\n{len(names) - len(bad)}/{len(names)} passed in {time.time() - t0:.0f}s')
print('All passed' if not bad else f'Failed: {bad}  (logs: tests/out/<name>.log)')
for n in bad:   # the end of each failed test's output, so the CI log alone shows what broke (artifacts are not always reachable)
    try: tail = open(os.path.join(HERE, 'out', n + '.log'), encoding='utf-8').read().splitlines()[-60:]
    except OSError: tail = []
    print(f'\n--- {n} (last {len(tail)} lines) ---'); print('\n'.join(tail))
sys.exit(1 if bad else 0)

import os, sys, re, glob
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9934'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Lỗi bỏ qua: không còn `catch {}` rỗng trong src/js; mọi lỗi nhỏ đi qua softFail (ghi console 1 lần mỗi chỗ + softFail.log),
# và app vẫn chạy khi localStorage bị chặn hoàn toàn.
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)

empty = []
for f in glob.glob(os.path.join(ROOT, 'src', 'js', '**', '*.js'), recursive=True):
    for i, l in enumerate(open(f, encoding='utf-8')):
        if re.search(r"catch *(\([A-Za-z_$]*\))? *\{ *\}", l): empty.append(f'{os.path.basename(f)}:{i+1}')
check('no empty catch blocks', not empty, empty[:5])

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; warns = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'warning' and '[Frame] bỏ qua lỗi' in m.text and warns.append(m.text))
        # localStorage throws on every call (like some private modes / blocked storage)
        await pg.add_init_script("""(() => { const bad = () => { throw new Error('storage blocked'); };
          for (const k of ['getItem', 'setItem', 'removeItem']) Storage.prototype[k] = bad; })()""")
        await pg.goto('http://localhost:9934/index.html'); await pg.wait_for_timeout(2500)
        ok = await pg.evaluate("typeof S === 'object' && S.frames.length >= 1 && !!document.querySelector('#view')")
        check('app starts with blocked localStorage', ok)
        n = await pg.evaluate("(softFail.log || []).length")
        check('soft failures are recorded', n > 0, n)
        await pg.evaluate("saveSettings(); saveSettings(); 0")
        same = await pg.evaluate("softFail.log.filter(x => x.where === 'basics:46').length")
        check('each failure logged in softFail.log', same >= 2, same)
        check('console warns once per place', len(warns) == len(set(w.split(':')[0] + w.split(':')[1] for w in warns)), len(warns))
        await b.close()
        print('ERR', errs)
        if errs: fails.append('pageerror')

asyncio.run(main())
if fails: print('FAILED', fails); sys.exit(1)

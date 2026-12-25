import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9891'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Small safety fixes: saveNow() really waits for the save (also one already running + the one queued after it),
# so "Tải lại ngay" never reloads before the work is written; IndexedDB reads reject on abort instead of hanging;
# the service worker keeps onnxruntime/model files in a cache named after their version, carrying unchanged files over.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9891/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        # a save is already running when the change comes in: saveNow waits for the queued one too
        r = await pg.evaluate("""(async()=>{curFrame().dur=500; scheduleSave(); saveProject(); curFrame().dur=777; scheduleSave();
            const ok=await saveNow(); const rec=await idbGet('project:'+curProjId); return [ok, rec.frames[0].dur, saving, saveAgain, saveT];})()""")
        ok(r[0] and r[1] == 777 and not r[2] and not r[3] and r[4] is None, 'saveNow waits until the newest change is written')
        # the update dialog saves with saveNow before reloading
        src = await (await pg.request.get('http://localhost:9891/index.html')).text()
        i = src.find("Tải lại ngay', value: true"); ok(i > 0 and 'await saveNow()' in src[i:i+400], '"Tải lại ngay" awaits saveNow() before reloading')
        ok(await pg.evaluate("(async()=>{await idbPut('t-x',5); return await idbGet('t-x')})()") == 5, 'idbGet still reads normally')
        # service worker cache of big files
        sw = await (await pg.request.get('http://localhost:9891/sw.js')).text()
        ok("RUNTIME = 'fs-runtime-ort" in sw, 'runtime cache name carries the onnxruntime version')
        a = sw.index('const RUNTIME_SIZES'); c0 = sw.index('async function carryRuntime'); c1 = sw.index("self.addEventListener('activate'")
        name = sw.split("RUNTIME = '")[1].split("'")[0]
        code = "const RUNTIME = %r;\n" % name + sw[a:sw.index('\n', a)] + "\n" + sw[c0:c1].replace('{{', '{').replace('}}', '}') + "\nreturn [RUNTIME_SIZES, carryRuntime];"
        r = await pg.evaluate("""async ([code])=>{
            const [SZ, carry] = new Function(code)();
            const u = 'http://localhost:9891/u2netp-model.js', m = 'http://localhost:9891/migan-1.js';
            const old = await caches.open('fs-runtime'); await old.put(u, new Response(new Uint8Array(SZ['u2netp-model.js'])));
            await old.put(m, new Response(new Uint8Array(10)));   // stale: a different size than this build
            const o2 = await caches.open('fs-runtime-ort1.0.0-aaaa'); await o2.put('http://localhost:9891/x.wasm', new Response('x'));
            const cur = (await caches.keys()).find(k => k.startsWith('fs-runtime-ort') && k !== 'fs-runtime-ort1.0.0-aaaa') || null;
            if (cur) await caches.delete(cur);
            await carry(await caches.keys());
            const keys = await caches.keys(), nc = await caches.open(Object.keys(SZ).length ? keys.find(k => k.startsWith('fs-runtime-ort')) : '');
            const hu = await nc.match(u), hm = await nc.match(m);
            return [keys.filter(k => k.startsWith('fs-runtime')), !!hu, hu ? (await hu.blob()).size === SZ['u2netp-model.js'] : false, !!hm];
        }""", [code])
        ok(len(r[0]) == 1 and r[0][0] == name, 'old runtime caches removed, only the versioned one is left')
        ok(r[1] and r[2], 'an unchanged model (same size) is carried over: no new download')
        ok(not r[3], 'a changed file is dropped and fetched fresh')
        print('ERR', errs); await b.close()
asyncio.run(main()); srv.kill()

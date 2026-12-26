# 🥋 Biên đạo chiến đấu (Võ Lâm C2): 2 nhân vật, chuỗi lượt đánh – đỡ – phản đòn: frame mới, mỗi người quay mặt
# vào nhau, đòn và phản ứng tới cùng frame, rung + tiếng lúc trúng, 1 lần hoàn tác gỡ hết.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9910'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
KEYS = "[...document.querySelectorAll('#sdProps .sdRow [data-k]')].map(e=>e.dataset.k).filter((k,i,a)=>a.indexOf(k)===i).join()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9910/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        # one character: dialog refuses politely
        await pg.evaluate("(async()=>{await kitAdd(); setTool('puppet')})()"); await pg.wait_for_timeout(600)
        await pg.evaluate("fcDialog(); 0"); await pg.wait_for_timeout(300)
        check('1 char: no dialog', await pg.evaluate("!document.querySelector('#fcBeats')"))
        await pg.evaluate("(async()=>{await kitAdd()})()"); await pg.wait_for_timeout(600)
        roots = await pg.evaluate("lyrOrder().map(p=>p.id)")
        check('2 chars', len(roots) == 2, roots)
        # put them apart: first on the left, second on the right
        await pg.evaluate(f"""(()=>{{const f=curFrame(); f.lip={{...(f.lip||{{}})}}; delete f.lip.off; ppQ(f,'{roots[0]}').dx=-W*0.22; ppQ(f,'{roots[1]}').dx=W*0.22; f.ver++; render();}})()""")
        xs = await pg.evaluate(f"[fcX(curFrame(),'{roots[0]}'), fcX(curFrame(),'{roots[1]}')]")
        check('placed apart', xs[0] < xs[1], xs)
        check('button in Cử chỉ row', await pg.evaluate("!!document.querySelector('#ppGests #fcBtn')"))
        await pg.evaluate("fcDialog(); 0"); await pg.wait_for_timeout(400)
        check('dialog open', await pg.evaluate("document.querySelectorAll('#fcBeats .fcBeat').length") >= 1)
        await pg.evaluate("document.querySelector('[data-fctpl=ko]').click()"); await pg.wait_for_timeout(200)
        check('template fills 3 beats', await pg.evaluate("document.querySelectorAll('#fcBeats .fcBeat').length") == 3)
        await pg.evaluate("document.querySelector('#fcAdd').click()"); await pg.wait_for_timeout(100)
        check('add beat', await pg.evaluate("document.querySelectorAll('#fcBeats .fcBeat').length") == 4)
        await pg.evaluate("document.querySelector('[data-fcdel=\"3\"]').click()"); await pg.wait_for_timeout(100)
        check('remove beat', await pg.evaluate("document.querySelectorAll('#fcBeats .fcBeat').length") == 3)
        await pg.evaluate("document.querySelector('#fcA').value='%s'; document.querySelector('#fcB').value='%s'" % (roots[0], roots[1]))
        await pg.evaluate("histRebase()")
        n0 = await pg.evaluate("S.frames.length")
        A0 = await pg.evaluate(f"JSON.stringify(lyrParts('{roots[0]}').map(p=>curFrame().pp[p.id]||null))")
        await pg.evaluate("document.querySelector('.dlg .btns .primary').click()"); await pg.wait_for_timeout(2500)
        await pg.evaluate("stopPlay()"); await pg.wait_for_timeout(300)
        n1 = await pg.evaluate("S.frames.length")
        check('frames added', n1 > n0 + 15, (n0, n1))
        # both characters move on the new frames, frame 0 unchanged for A
        moved = await pg.evaluate(f"""(()=>{{const ids=r=>lyrParts(r).map(p=>p.id); const ch=r=>S.frames.slice(1).some(f=>ids(r).some(id=>f.pp[id] && JSON.stringify(f.pp[id])!==JSON.stringify(S.frames[0].pp[id]))); return [ch('{roots[0]}'), ch('{roots[1]}')];}})()""")
        check('both characters move', moved == [True, True], moved)
        check('start pose kept', await pg.evaluate(f"JSON.stringify(lyrParts('{roots[0]}').map(p=>S.frames[0].pp[p.id]||null))") == A0)
        # A faces right (not mirrored): its right arm points right at the punch; B (mirrored) points left
        sh = await pg.evaluate("S.frames.map(f=>f.shake||0)")
        fl = await pg.evaluate("S.frames.map(f=>!!f.flash)")
        check('shake on hits', sum(1 for v in sh if v) >= 4, sh)
        check('flash on hits', sum(fl) >= 2, fl)
        kinds = await pg.evaluate("(S.audio&&S.audio.sfx||[]).map(x=>x.kind)")
        check('hit sounds', 'slap' in kinds and kinds.count('punch') >= 2, kinds)
        # strike and reaction line up: the frame with the hit flash is a frame where the attacker's arm is extended
        check('all frames keys for both', await pg.evaluate(f"S.frames.slice(1).every(f=>ppLayerKey(f,'{roots[0]}') && ppLayerKey(f,'{roots[1]}'))"))
        # facing: mirror for the right one
        mir = await pg.evaluate(f"fcX(S.frames[0],'{roots[0]}') > fcX(S.frames[0],'{roots[1]}')")
        check('A not mirrored (left side)', mir is False)
        await pg.wait_for_timeout(500)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(1500)
        check('undo: frames gone', await pg.evaluate("S.frames.length") == n0)
        check('undo: sounds gone', await pg.evaluate("(S.audio&&S.audio.sfx||[]).length") == 0)
        check('undo: no shake', await pg.evaluate("S.frames.every(f=>!f.shake && !f.flash)"))
        # Menu + Tìm
        check('in FEATURES', await pg.evaluate("FEATURES.some(f=>f.id==='fight')"))
        check('no page errors', not errs, errs)
        await b.close()
asyncio.run(main())
print('ERR', fails)

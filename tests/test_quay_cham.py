# 🐢 Quay chậm / tua nhanh 1 đoạn (đợt 6, tính năng 49): thanh Chọn nhiều → 🐢 Tốc độ, 0,5× thêm frame giữa cho nhân vật ghép
# (tư thế nội suy, không giật), 2× chia thời lượng, 〰 chậm ở giữa, âm thanh Đổi theo / Giữ nguyên, frame vẽ tay, 1 bước undo.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9991'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9991/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{await kitAdd(); setTool('puppet'); addFrame(); addFrame(); addFrame(); selectFrame(0)})()"); await pg.wait_for_timeout(900)
        rid = await pg.evaluate("lyrOrder()[0].id")
        await pg.evaluate(f"""(()=>{{S.frames.forEach((f,i)=>{{ f.dur=100; if (f.lip && f.lip.off) {{ f.lip = {{...f.lip}}; delete f.lip.off; }} ppLayerSetKey(f,'{rid}', i===0||i===3); }});
          const q=ppQ(S.frames[3],'{rid}'); q.dx=(q.dx||0)+300; ppRetween();
          S.audio = S.audio || {{}}; S.audio.sfx = [{{id:'s1', frameId:S.frames[2].id, dt:0.05, kind:'kick', vol:0.9}}, {{id:'s2', frameId:S.frames[3].id, dt:0.02, kind:'kick', vol:0.9}}];}})()""")
        DX = f"S.frames.map(f=>Math.round(((f.pp||{{}})['{rid}']||{{}}).dx||0))"
        dx0 = await pg.evaluate(DX)
        check('setup tween', dx0[0] == 0 and dx0[3] == 300 and dx0[1] < dx0[2], dx0)
        # select all 4 frames, open 🐢 from the multi-select bar
        await pg.evaluate("mselStart(); S.frames.forEach(f=>msel.add(f.id)); mselSync()"); await pg.wait_for_timeout(200)
        vis = await pg.evaluate("!!$('#sloBtn') && $('#sloBtn').offsetParent!==null")
        check('🐢 button on Chọn nhiều bar', vis)
        await pg.click('#sloBtn'); await pg.wait_for_timeout(300)
        await pg.click('[data-slo="0.5"]'); await pg.wait_for_timeout(100)
        info = await pg.inner_text('#sloInfo')
        check('preview text: 0.40 s → 0.80 s, 4 frames added', '0.40' in info and '0.80' in info and 'thêm 4' in info, info)
        T0 = await pg.evaluate("clipStart(S.audio.sfx[0],'sfx')")
        await pg.click('.dlg .btns >> text=✓ Đổi tốc độ'); await pg.wait_for_timeout(900)
        await pg.evaluate("stopPlay()")
        n = await pg.evaluate("S.frames.length"); dx1 = await pg.evaluate(DX)
        check('0.5× = 8 frames', n == 8, n)
        check('in-between poses interpolate (smooth, increasing)', all(dx1[i] < dx1[i + 1] for i in range(6)) and dx1[0] == 0, dx1)
        tot = await pg.evaluate("S.frames.reduce((a,f)=>a+f.dur,0)")
        check('twice as long', tot == 800, tot)
        T1 = await pg.evaluate("clipStart(S.audio.sfx[0],'sfx')")
        check('audio follows (Đổi theo): sfx later', abs(T1 - (T0 * 2)) < 0.02, (T0, T1))
        check('selection = new range', await pg.evaluate("msel.size") == 8)
        # one undo step
        await pg.wait_for_timeout(500); await pg.evaluate("undo()"); await pg.wait_for_timeout(600)
        check('undo: back to 4 frames', await pg.evaluate("S.frames.length") == 4 and await pg.evaluate(DX) == dx0)
        check('undo: sfx back', abs(await pg.evaluate("clipStart(S.audio.sfx[0],'sfx')") - T0) < 0.001)
        # 2× fast, audio kept in place
        r = await pg.evaluate("(async()=>{const r=await sloApply([0,1,2,3],{sp:2, ramp:false, mid:true, au:'keep'}); return [S.frames.map(f=>f.dur), clipStart(S.audio.sfx[0],'sfx'), r.added]})()")
        check('2×: half durations, no frames added', r[0] == [50, 50, 50, 50] and r[2] == 0, r)
        check('2× + Giữ nguyên: sfx stays at the same second', abs(r[1] - T0) < 0.011, (r[1], T0))
        await pg.wait_for_timeout(500); await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        # 〰 ramp: middle slowest
        m = await pg.evaluate("sloPlan(6, {sp:0.25, ramp:true})")
        check('ramp plan: slow in the middle', m[2] > 2.5 and m[0] < 1.5 and m[5] < 1.5, m)
        # hand-drawn only (no puppet): longer frames, no extra frames
        r = await pg.evaluate("(async()=>{const s=S.pp; S.pp={parts:[]}; const r=await sloApply([0,1],{sp:0.5, mid:true, au:'follow'}); const out=[S.frames.length, S.frames[0].dur, S.frames[1].dur, r.added]; S.pp=s; return out})()")
        check('hand-drawn: dur ×2, no copies', r == [4, 200, 200, 0], r)
        await pg.wait_for_timeout(500); await pg.evaluate("undo()"); await pg.wait_for_timeout(500)
        # menu + find entries
        check('menu item', await pg.evaluate("MENU_GROUPS.some(g=>JSON.stringify(g).includes('\"slo\"'))"))
        check('find entry', await pg.evaluate("fdSearch('quay cham').some(x=>x.id==='slo')"))
        await pg.set_viewport_size({'width': 820, 'height': 1180}); await pg.wait_for_timeout(400)
        await pg.evaluate("mselStart(); msel.add(S.frames[1].id); msel.add(S.frames[2].id); mselSync(); void sloDialog()"); await pg.wait_for_timeout(400)
        await pg.screenshot(path=os.path.join(OUT, 'quay_cham.png'))
        await pg.keyboard.press('Escape')
        print('ERR', errs)
        await b.close()
        if errs: fails.append('page errors')
asyncio.run(main())
if fails: print('FAILED', fails); sys.exit(1)

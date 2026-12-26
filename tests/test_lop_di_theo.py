import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
srv = subprocess.Popen([sys.executable,'-m','http.server','9747'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🦴 Xưởng ghép xương › 🔗 Đi theo / ⧉🔗 Nhân bản đi theo: a copy of the arm lies on it one layer above and moves exactly with it
# (also when put aside), touching it to pose turns the arm, it has no bone of its own, and it stays linked after ✓ Xong on stage.
INK = (30, 30, 40)
def sheet(path):
    im = Image.new('RGB', (1000, 700), 'white'); d = ImageDraw.Draw(im)
    d.rounded_rectangle((420, 150, 580, 450), 18, fill=(40, 110, 230), outline=INK, width=6)   # body
    d.rounded_rectangle((100, 100, 160, 400), 18, fill=(255, 214, 170), outline=INK, width=6)   # arm
    d.ellipse((800, 100, 900, 200), fill=(230, 60, 60), outline=INK, width=6)                    # loose patch
    im.save(path)
REL = "((a,b)=>{ const m=mMul(mInv(a),b); return m.map(v=>Math.round(v*1000)/1000); })"
async def main():
    sheet(os.path.join(OUT, 'ldt_parts.png'))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9747/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        await pg.evaluate("rsOpen()"); await pg.wait_for_timeout(500)
        await pg.set_input_files('#rsFile', os.path.join(OUT, 'ldt_parts.png')); await pg.wait_for_timeout(1500)
        if await pg.evaluate("RS.pcs.length") != 3: errs.append('expected 3 pieces')
        # body = widest, arm = tall thin, patch = the round one on the right
        await pg.evaluate("""(()=>{ const s=[...RS.pcs].sort((a,b)=>a.x-b.x); window._arm=s[0]; window._body=s[1]; window._patch=s[2];
          _body.name='Thân'; _arm.name='Tay'; _patch.name='Miếng';
          const top=mApply(rsA(_arm),_arm.c.width/2,8); rsLink(_arm,_body,{x:top.x,y:top.y}); RS.sel=_arm.id; rsSync(); })()""")
        if await pg.evaluate("_arm.parent!==_body.id"): errs.append('arm should hang on the body')
        u0 = await pg.evaluate("RS.undo.length")
        await pg.click('#rsProps [data-rsb="twin"]'); await pg.wait_for_timeout(200)
        r = await pg.evaluate("""(()=>{ const t=rsPc(RS.sel); window._tw=t; return {par:t.parent, fw:t.fw, same:[t.x,t.y,t.r,t.s,t.fl].join()===[_arm.x,_arm.y,_arm.r,_arm.s,_arm.fl].join(),
          above:t.z>_arm.z, undo:RS.undo.length, n:RS.pcs.length, j:Math.hypot(rsJD(t).x-rsJD(_arm).x, rsJD(t).y-rsJD(_arm).y)}; })()""")
        if r['par'] != await pg.evaluate("_arm.id") or r['fw'] != 1: errs.append('copy should follow the arm: %s' % r)
        if not r['same'] or not r['above']: errs.append('copy should lie exactly on the arm, one layer above: %s' % r)
        if r['undo'] != u0 + 1 or r['n'] != 4: errs.append('one undo step, 4 pieces: %s' % r)
        if r['j'] > 0.5: errs.append('follower joint should sit on the arm joint: %s' % r['j'])
        # put it aside (offset), then pose the arm: the offset copy keeps its place relative to the arm
        await pg.evaluate("_tw.x+=25; _tw.y+=10; rsChanged()")
        rel0 = await pg.evaluate("(()=>{ const {M}=rsMats(); return (%s)(M[_arm.id],M[_tw.id]); })()" % REL)
        await pg.evaluate("rsMode('pose'); RS.pose[_arm.id]=50; rsDraw()")
        rel1 = await pg.evaluate("(()=>{ const {M}=rsMats(); return (%s)(M[_arm.id],M[_tw.id]); })()" % REL)
        moved = await pg.evaluate("(()=>{ const {M}=rsMats(); return Math.abs(M[_tw.id][4]-rsA(_tw)[4])+Math.abs(M[_tw.id][5]-rsA(_tw)[5]); })()")
        if rel0 != rel1 or moved < 5: errs.append('copy should turn with the arm: %s %s %s' % (rel0, rel1, moved))
        if await pg.evaluate("rsTwinOf(_tw)!==_arm"): errs.append('posing the copy should turn the arm')
        await pg.screenshot(path='lop_di_theo_xuong.png')
        await pg.evaluate("RS.pose={}; rsMode('arrange')")
        # 🔗 Đi theo select: the loose patch follows the arm from where it lies now
        await pg.evaluate("RS.sel=_patch.id; rsSync()")
        await pg.select_option('#rsFw', await pg.evaluate("_arm.id")); await pg.wait_for_timeout(150)
        if await pg.evaluate("!(_patch.fw===1 && _patch.parent===_arm.id)"): errs.append('select should link the patch to the arm')
        pr0 = await pg.evaluate("(()=>{ const {M}=rsMats(); return (%s)(M[_arm.id],M[_patch.id]); })()" % REL)
        # dragging the arm (☑ kéo cả mảnh đã gắn OFF) still carries its followers
        await pg.evaluate("RS.kids=false")
        g = await pg.evaluate("(()=>{ const {M}=rsMats(), c=mApply(mMul(RS.vw,M[_arm.id]),_arm.c.width/2,_arm.c.height*0.7), r=RS.cv.getBoundingClientRect(); return {x:r.left+c.x/DPR, y:r.top+c.y/DPR}; })()")
        await pg.mouse.move(g['x'], g['y']); await pg.mouse.down(); await pg.mouse.move(g['x'] + 30, g['y'] + 20, steps=5); await pg.mouse.up(); await pg.wait_for_timeout(150)
        pr1 = await pg.evaluate("(()=>{ const {M}=rsMats(); return (%s)(M[_arm.id],M[_patch.id]); })()" % REL)
        if pr0 != pr1: errs.append('patch should move with the dragged arm: %s %s' % (pr0, pr1))
        # ✓ Xong → stage
        await pg.evaluate("void rsFinish()"); await pg.wait_for_timeout(300)
        await pg.click(".dlg .btns >> text=✓ Tạo nhân vật"); await pg.wait_for_function("!RS && S.pp", timeout=30000); await pg.wait_for_timeout(300)
        s = await pg.evaluate("""(()=>{ const P=id=>S.pp.parts.find(q=>q.id===id), arm=P(_arm.id), tw=P(_tw.id), pa=P(_patch.id), f=curFrame();
          const M0=ppMats(ppPoseFor(f)), rel0=(%s)(M0[arm.id],M0[tw.id]);
          f.pp[arm.id]={...(f.pp[arm.id]||{}), r:45}; const M1=ppMats(ppPoseFor(f)), rel1=(%s)(M1[arm.id],M1[tw.id]);
          return {tw:!!tw, fw:tw&&tw.fw, pfw:pa&&pa.fw, meta:ppPartMeta(tw).fw, up:ppFwUp(tw)===arm, same:rel0.join()===rel1.join(),
            tip:Math.hypot(arm.tip.x-arm.px, arm.tip.y-arm.py), h:arm.c.height}; })()""" % (REL, REL))
        if not s['tw'] or s['fw'] != 1 or s['pfw'] != 1 or s['meta'] != 1: errs.append('followers should be saved on stage: %s' % s)
        if not s['up'] or not s['same']: errs.append('on stage the copy should follow the arm: %s' % s)
        if s['tip'] < 0.5 * s['h']: errs.append('the arm bone should still end at its far end, not at the follower: %s' % s)
        await b.close()
        print('ERR', errs)
asyncio.run(main())

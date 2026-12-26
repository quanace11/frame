import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, math, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9919'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R3] Bảng 🧊 Xương 3D bằng tay thật ở tablet ngang và dọc: mở, dáng mẫu, xoay hướng, kéo bàn tay (IK), kéo hông, thanh trượt, lùi bước,
# đặt keyframe, quay người, xem thử, bỏ keyframe, hỏi trước khi bỏ dáng, chạm bằng ngón tay, nút ≥ 44 px.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1).replace("'Đệ tử',false", "'Đệ tử',true")
# liên kết khớp R2 cho mọi góc, như người dùng nhận đề xuất
MAP = "(async()=>{for(const g of vwAll()) for(const r of g) await rjWrite([[r,{...rjAuto(r,rjOf(r)).mapping,mirrorSwap:true}]]); histFlush();})()"
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,redoStack.length,S.cur]);})()"
async def run(b, vw, vh, W, H, tag):
    ctx = await b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
    def good(c, m): ok(c, f'[{tag}] {m}')
    async def shot(n): await pg.wait_for_timeout(200); await pg.screenshot(path=f'rig_r3_{n}_{tag}.png')
    async def fits(what):
        r = await ev("(()=>{const d=[...document.querySelectorAll('.ov')].pop().querySelector('.dlg'), v=e=>e.offsetParent; return {small:[...d.querySelectorAll('button,select')].filter(v).filter(e=>{const r=e.getBoundingClientRect();return r.height<43.5||r.width<43.5;}).map(e=>e.id||e.textContent.slice(0,20)), over:d.scrollWidth-d.clientWidth};})()"); good(not r['small'] and r['over'] <= 1, f'{what}: nút ≥ 44 px, không tràn ngang {r}')
    async def mark(id): return await ev("id=>{const e=document.querySelector('#r3Cv'),b=e.getBoundingClientRect(),m=e.r3.marks.find(q=>q.id===id);return [b.left+m.x,b.top+m.y]}", id)
    async def drag(p, dx, dy): await pg.mouse.move(*p); await pg.mouse.down(); await pg.mouse.move(p[0]+dx/2, p[1]+dy/2); await pg.mouse.move(p[0]+dx, p[1]+dy); await pg.mouse.up(); await pg.wait_for_timeout(80)
    async def doll(): return await ev("document.querySelector('#r3Pv').toDataURL()")
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    await pg.goto('http://localhost:9919/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
    await ev("void r3Dialog()"); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)   # chưa có nhân vật nhiều góc: chỉ đường, không lỗi
    await ev(f"createProject({W},{H},'R3 ui')"); await pg.wait_for_function(f"W==={W}&&H==={H}"); await ev(FIX); await ev(SEED); await ev(MAP); await pg.wait_for_timeout(500); s0 = await ev(STATE)
    await ev("ppSel=T.a0; void vwSetupDialog(T.a0)"); await pg.click('#vw3d'); await pg.wait_for_selector('.r3Dlg'); await pg.wait_for_timeout(200); await fits('tab Dáng'); d0 = await doll(); good('Chính diện' in await pg.inner_text('#r3PvCap'), 'mở từ Góc nhân vật, thấy hình 2D của góc đang dùng')
    # dáng mẫu + hướng: hình 2D đổi theo, dự án chưa đổi
    await pg.click('[data-r3p=punch]'); d1 = await doll(); await pg.click('[data-r3y="90"]'); d2 = await doll(); good(len({d0, d1, d2}) == 3 and 'Nghiêng' in await pg.inner_text('#r3PvCap') and '•' in await pg.inner_text('#r3State'), 'dáng mẫu, đổi hướng: hình 2D xem trước đổi góc'); await shot('dam_90'); await pg.click('[data-r3y="45"]'); good('lệch 45' in await pg.inner_text('#r3PvCap'), 'hướng chưa có hình riêng: nói rõ lệch bao nhiêu'); await pg.click('[data-r3y="90"]')
    # kéo bàn tay phải = IK: điểm đi theo tay, khuỷu gập
    m0 = await mark('wristR'); el = await ev("R3D.key.p.elbowR||0"); await drag(m0, -40, -30); m1 = await mark('wristR'); good(math.dist(m1, (m0[0] - 40, m0[1] - 30)) < 2 and await ev("R3D.key.p.elbowR") > el + 5, f'kéo bàn tay: tới đúng chỗ thả {m1}')
    a0 = [await mark(k) for k in ('ankleL', 'ankleR', 'pelvis')]; await drag(a0[2], 0, 25); a1 = [await mark(k) for k in ('ankleL', 'ankleR', 'pelvis')]; good(max(math.dist(a0[i], a1[i]) for i in (0, 1)) < 6 and a1[2][1] - a0[2][1] > 12, f'kéo hông xuống: nhún, 2 bàn chân đứng yên {a0} {a1}'); await shot('ik')
    y0 = await ev("R3D.key.yaw"); bx = await ev("(()=>{const r=document.querySelector('#r3Cv').getBoundingClientRect();return [r.left+20,r.top+20]})()"); await drag(bx, 50, 0); good(abs(await ev("R3D.key.yaw") - y0 - 30) < .5, 'kéo chỗ trống: xoay hướng'); await pg.click('#r3Undo'); good(await ev("R3D.key.yaw") == y0, 'lùi 1 bước chỉnh trong bảng')
    await pg.click('[data-r3g=armL]'); sl = pg.locator('#r3s-armOutL'); await sl.focus(); await pg.keyboard.press('ArrowRight'); good(await ev("R3D.key.p.armOutL") == 1 + 8 * 0 + await ev("(R3_POSES.find(q=>q[0]==='punch')[2].armOutL)"), 'thanh trượt từng khớp'); await pg.click('#r3Mirror'); good(await ev("R3D.key.p.armOutR") == 13, 'đổi trái ↔ phải'); await pg.click('#r3Undo')
    good(await ev(STATE) == s0, 'chỉnh trong bảng: dự án y nguyên')
    # đặt keyframe; hình trên khung = hình xem trước
    want = await ev("(()=>{const R=r3Draft(R3D.group,R3D.i,R3D.key),c=makeCanvas(W,H); drawPuppet(c.getContext('2d'),R.f.pp,R.f.lip); return c.toDataURL();})()"); u = await ev("undoStack.length"); await pg.click('.r3Dlg .btns >> text=Đặt keyframe'); await pg.wait_for_timeout(300); got = await ev("(()=>{const f=S.frames[0],c=makeCanvas(W,H); drawPuppet(c.getContext('2d'),f.pp,f.lip); return c.toDataURL();})()"); good(want == got and await ev("undoStack.length") == u + 1 and '◆' in await pg.inner_text('#r3State'), 'đặt keyframe: từng pixel như xem trước, 1 bước hoàn tác')
    # sang frame 4, dáng khác: tự chuyển
    for _ in range(3): await pg.click('#r3Next')
    await pg.click('[data-r3p=guard]'); await pg.click('[data-r3y="180"]'); await pg.click('.r3Dlg .btns >> text=Đặt keyframe'); await pg.wait_for_timeout(300); good(await ev("[1,2].every(i=>r3At(T.A,i)&&!S.frames[i].r3)") and await ev("vwKindOn(S.frames[3],vwShown(S.frames[3],vwAll()[0]))") == 'back', 'frame 4 đặt keyframe: 2 frame giữa tự chuyển')
    await pg.click('[data-r3t=move]'); await fits('tab Chuyển động'); n = await ev("S.frames.length"); await pg.fill('#r3SpinN', '8'); await pg.click('#r3Spin'); await pg.wait_for_function(f"S.frames.length==={n+8}"); await pg.wait_for_timeout(300); await shot('quay'); good(await pg.locator('[data-r3k]').count() == 3, 'quay người: thêm 8 frame, danh sách 3 keyframe')
    await pg.click('#r3Play'); await pg.wait_for_timeout(700); good(await ev("R3D.play.i>0"), 'xem thử chạy'); await pg.click('#r3Play'); good(await ev("R3D.play===null"), 'dừng'); await pg.click('[data-r3del="0"]'); await pg.wait_for_timeout(300); good(await pg.locator('[data-r3k]').count() == 2, 'bỏ keyframe')
    await pg.click('[data-r3t=body]'); await fits('tab Bộ xương'); await pg.locator('[id="r3s-len-thigh"]').focus(); await pg.keyboard.press('ArrowRight'); await pg.click('#r3LenOk'); await pg.wait_for_timeout(200); good(await ev("!!ppPart(T.a0).s3.len.thigh&&!!ppPart(T.a90).s3.len.thigh"), 'lưu độ dài xương cho mọi góc'); await shot('bo_xuong')
    # chạm bằng ngón tay + hỏi trước khi bỏ
    await pg.click('[data-r3t=pose]'); await pg.touchscreen.tap(*(await pg.locator('[data-r3p=sit]').evaluate("e=>{e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}"))); s1 = await ev(STATE); await pg.keyboard.press('Escape'); await pg.wait_for_selector('text=chưa ghi >> visible=true'); await pg.click('.ov:last-child .btns >> text=Quay lại'); good(await pg.locator('.r3Dlg').count() == 1, 'đóng khi chưa ghi: hỏi trước'); await pg.keyboard.press('Escape'); await pg.click('text=Bỏ dáng này'); await pg.wait_for_selector('.r3Dlg', state='detached'); good(await ev(STATE) == s1 and await ev("R3D===null"), 'bỏ dáng: dự án y nguyên')
    good(await ev("fdSearch('xuong 3d')[0].id") == 'rig3d', '🔎 tìm thấy'); good(not errs, f'không có lỗi JavaScript {errs}'); await ctx.close(); return errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        r = await asyncio.gather(run(b, 1180, 820, 1280, 720, 'ngang'), run(b, 820, 1180, 720, 1280, 'doc')); print('ERR', sum(r, [])); await b.close()
asyncio.run(main()); srv.kill()

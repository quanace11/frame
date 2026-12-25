import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9947'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# Bảng 🎥 Camera 3D và 🥋 Đánh nhau 3D bằng tay thật, tablet ngang + dọc: mở, kéo khung để bay quanh, thanh trượt, phông 3D, đặt keyframe,
# động tác máy, xem cảnh, hỏi trước khi bỏ góc; chọn người, sửa lượt, xem thử xương, dựng, hoàn tác 1 lần; nút ≥ 44 px, không tràn ngang.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1).replace("'Đệ tử',false", "'Đệ tử',true").replace("'Sư huynh',false", "'Sư huynh',true")
MAP = "(async()=>{for(const g of vwAll()) for(const r of g) await rjWrite([[r,{...rjAuto(r,rjOf(r)).mapping,mirrorSwap:true}]]); histFlush();})()"
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,redoStack.length,S.cur]);})()"
async def run(b, vw, vh, W, H, tag):
    ctx = await b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
    def good(c, m): ok(c, f'[{tag}] {m}')
    async def shot(n): await pg.wait_for_timeout(200); await pg.screenshot(path=f'cam3d_{n}_{tag}.png')
    async def fits(what):
        r = await ev("(()=>{const d=[...document.querySelectorAll('.ov')].pop().querySelector('.dlg'),v=e=>e.offsetParent; return {small:[...d.querySelectorAll('button,select')].filter(v).filter(e=>{const r=e.getBoundingClientRect();return r.height<43.5||r.width<43.5}).map(e=>(e.id||e.textContent)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)),wide:d.scrollWidth-d.clientWidth,out:[...d.querySelectorAll('*')].filter(v).filter(e=>e.getBoundingClientRect().right>d.getBoundingClientRect().right+1).map(e=>e.id||e.className).slice(0,5)}})()")
        good(not r['small'] and r['wide'] <= 1 and not r['out'], f'{what}: nút ≥ 44 px, không tràn ngang {r}')
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    await pg.goto('http://localhost:9947/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
    await ev("void c3Dialog()"); await pg.wait_for_timeout(200); good(await ev("!C3D&&!document.querySelector('.ov .rjDlg')"), 'dự án trống: chỉ nhắc thêm nhân vật'); await ev("void f3Dialog()"); await pg.click('text=Đã hiểu')
    await ev(f"createProject({W},{H},'C3 ui')"); await pg.wait_for_function(f"W==={W}&&H==={H}"); await ev(FIX); await ev(SEED); await ev(MAP); await pg.wait_for_timeout(500); await ev("selectFrame(0)"); s0 = await ev(STATE)
    pic = "document.querySelector('#c3Cv').toDataURL()"
    await ev("void menuRun('cam3d')"); await pg.wait_for_selector('#c3Cv'); await pg.wait_for_timeout(300); await fits('Góc máy'); p0 = await ev(pic); await shot('goc_may')
    box = await pg.locator('#c3Cv').bounding_box(); cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2; a0 = await ev("C3D.c.a"); await pg.mouse.move(cx, cy); await pg.mouse.down(); await pg.mouse.move(cx - 30, cy); await pg.mouse.move(cx - box['width'] / 4, cy); await pg.mouse.up(); await pg.wait_for_timeout(150); good(abs(await ev("C3D.c.a") - a0 - 45) < 1, 'kéo ngang ¼ khung = bay 45°'); good(await ev(pic) != p0, 'hình đổi theo máy')
    d0 = await ev("C3D.c.d"); f0 = await ev("c3Foot(C3D.c)"); await pg.mouse.wheel(0, -400); await pg.wait_for_timeout(150); good(await ev("C3D.c.d") < d0 * .7 and abs(await ev("c3Foot(C3D.c)") - f0) < .5, 'lăn = lại gần, chỗ chân đứng yên trên khung')
    s = pg.locator('#c3s-h'); await s.focus(); h0 = await ev("C3D.c.h"); await pg.keyboard.press('ArrowRight'); good(await ev("C3D.c.h") > h0, 'thanh trượt độ cao'); await pg.click('[data-c3b=arena]'); await pg.click('[data-c3a="45"]'); await pg.wait_for_timeout(150)
    good('chưa ghi' in await pg.inner_text('#c3State') and await ev(STATE) == s0, 'chỉnh trong bảng: dự án y nguyên')
    await pg.keyboard.press('Escape'); await pg.click('.ov .btns >> text=Quay lại'); await pg.wait_for_timeout(100); want = await ev(pic); u = await ev("undoStack.length"); await pg.click('.rjDlg .btns >> text=Đặt keyframe'); await pg.wait_for_timeout(500)
    good(await ev("undoStack.length") == u + 1 and await ev("!!S.frames[0].c3&&stgOf(S.frames[0]).bk==='arena'"), 'Đặt keyframe = 1 bước hoàn tác, có phông 3D')
    df = await ev("""async want=>{const f=S.frames[0],c=makeCanvas(W,H),x=c.getContext('2d'); drawFrameBase(x,f,bgOf(f)); const im=new Image(); im.src=want; await im.decode(); const d=makeCanvas(W,H),y=d.getContext('2d'); y.drawImage(im,0,0); const A=x.getImageData(0,0,W,H).data,B=y.getImageData(0,0,W,H).data; let n=0; for(let i=0;i<A.length;i+=4) if(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2])>12) n++; return n}""", want); good(df == 0, f'hình trên khung = đúng hình xem trước (lệch {df} điểm ảnh)')
    for g in await ev("[...document.querySelectorAll('[data-c3on]')].map(e=>e.dataset.c3on)"): await pg.click(f'[data-c3on="{g}"]'); await pg.click('.ov:last-child >> text=Đồng ý'); await pg.wait_for_timeout(500)
    good(await ev("vwAll().every(g=>!vwShown(S.frames[0],g)||r3At(g[0].vw.g,0))&&!document.querySelector('[data-c3on]')"), 'cho nhân vật đứng bằng 3D cả cảnh')
    await pg.click('[data-c3t=move]'); await fits('Chuyển động'); n = await ev("S.frames.length"); await pg.fill('#c3Deg', '180'); await pg.fill('#c3N', '12'); await pg.click('#c3Go'); await pg.wait_for_function(f"S.frames.length>={max(n, 13)}"); await pg.wait_for_timeout(700); good(await ev("Math.abs(c3At(12).a-c3At(0).a-180)<.01&&c3At(6).a>c3At(0).a+80"), 'Bay quanh 180° trong 12 frame'); await shot('chuyen_dong')
    good(await ev("new Set(S.frames.slice(0,13).map(f=>vwKindOn(f,vwShown(f,vwAll()[0])))).size===3"), 'nhân vật mẫu có 3 góc: hiện đủ trước, nghiêng, sau khi máy bay nửa vòng')
    await pg.click('#c3Play'); await pg.wait_for_timeout(700); good(await ev("C3D.play.i>0"), 'xem cảnh chạy'); await pg.click('#c3Play'); await pg.click('#c3Off'); await pg.wait_for_timeout(500); good(await ev("!c3Keys(0).length&&!c3Of(S.frames[3])"), 'tắt camera 3D'); await pg.click('.rjDlg .btns >> text=Đóng'); await pg.wait_for_timeout(150)
    if await pg.locator('.ov .btns >> text=Bỏ góc này').count(): await pg.click('.ov .btns >> text=Bỏ góc này')
    await pg.wait_for_timeout(200); good(await ev("C3D===null&&!document.querySelector('.ov')"), 'đóng bảng')
    # đánh nhau
    await ev("selectFrame(0)"); await pg.wait_for_timeout(500); s1 = await ev(STATE); n = await ev("S.frames.length"); await ev("void menuRun('fight3d')"); await pg.wait_for_selector('#f3Cv'); await pg.wait_for_timeout(400); await fits('Đánh nhau 3D')
    await pg.click('[data-f3p=finish]'); await pg.click('#f3Add'); good(await ev("F3D.beats.length") == 4, 'mẫu Hạ gục + thêm lượt'); await pg.select_option('[data-f3=atk][data-n="3"]', 'front'); await pg.select_option('[data-f3=re][data-n="3"]', 'dodge'); await pg.click('[data-f3x="3"]'); await pg.click('[data-f3up="1"]'); good(await ev("F3D.beats.map(b=>b.atk).join()") == 'jab,low,round', 'sửa, bỏ, đổi chỗ lượt')
    await pg.select_option('#f3Cam', 'cuts'); await pg.select_option('#f3Bk', 'field'); t0 = await ev("F3D.t"); await pg.wait_for_timeout(500); good(await ev("F3D.t") != t0, 'xem thử xương đang chạy'); await pg.click('#f3Play'); await ev("(()=>{const e=document.querySelector('#f3T');e.value=F3D.plan.marks[0].at;e.dispatchEvent(new Event('input'))})()"); await shot('danh_nhau'); good(await ev(STATE) == s1, 'xem thử: dự án y nguyên')
    k = await ev("F3D.plan.n"); u = await ev("undoStack.length"); await pg.click('#f3Go'); await pg.wait_for_function(f"S.frames.length==={n + k}", timeout=60000); await pg.wait_for_timeout(800); good(await ev("playing"), 'dựng xong thì phát thử'); await ev("stopPlay()"); await pg.wait_for_timeout(700)
    good(await ev("undoStack.length") == u + 1 and await ev("S.frames.every(f=>c3Of(f))"), f'thêm {k} frame, có camera, 1 bước hoàn tác'); await ev("undo()"); await pg.wait_for_timeout(700); good(await ev("S.frames.length") == n and await ev("!c3Of(S.frames[0])"), '↶ 1 lần là bỏ hết')
    # Đánh nhóm: thêm người thứ ba, mở lựa chọn nhóm từ bảng 3D và dựng qua API
    await ev("S.cur=S.frames.length-1; selectFrame(S.cur)"); await ev("async()=>{const e=await vwLibSave(vwAll()[0][0].id,'Ba'); await charLibAdd(e.id); histFlush();}"); await pg.wait_for_timeout(300)
    C = await ev("vwAll()[2][0].vw.g"); CF = await ev("S.frames[S.cur].id"); rc = await ev("async([g,f])=>FrameStudio3D.setKeys(g,[{frameId:f,yaw:180,x:W*.82,pose:{}}])", [C,CF]); good(rc['ok'] and await ev("vwAll().length") == 3, 'thêm và đặt hướng nhân vật thứ ba')
    await ev("void f3Dialog()"); await pg.wait_for_selector('#f3Cv'); await pg.click('.ov .btns >> text=👥 Đánh nhóm'); await pg.wait_for_selector('#f3gBody'); good(await pg.locator('[data-gfighter]').count() == 3 and await pg.locator('[data-g]').count() == 10, 'bảng nhóm có 3 người và 2 lượt'); await pg.click('#f3gAdd'); good(await pg.locator('[data-g]').count() == 15, 'thêm lượt nhóm'); await pg.click('[data-gx="2"]'); good(await pg.locator('[data-g]').count() == 10, 'bỏ lượt nhóm'); await pg.locator('[data-gfighter]').nth(0).uncheck(); good(await pg.locator('#f3gGo').is_disabled(), 'chỉ còn 2 người thì khoá dựng'); await pg.locator('[data-gfighter]').nth(0).check(); good(not await pg.locator('#f3gGo').is_disabled(), 'chọn lại người thứ ba thì mở dựng'); await fits('Đánh nhóm 3D')
    val = "[...document.querySelectorAll('[data-g]')].map(e=>e.value).join()"; v0 = await ev(val); await pg.locator('[data-gfighter]').nth(1).uncheck(); await pg.locator('[data-gfighter]').nth(1).check(); good(await ev(val) == v0, 'bỏ tích rồi tích lại: các lượt như cũ')
    good(await ev("(L=>new Set(L).size===3&&L.every((t,n)=>t.startsWith(n+1+'. ')))([...document.querySelectorAll('[data-gfighter]')].map(e=>e.parentNode.textContent))"), 'mỗi người 1 số, trùng tên vẫn phân biệt được'); by, tg = pg.locator('[data-g=by][data-n="0"]'), pg.locator('[data-g=target][data-n="0"]'); b0, t0 = await by.input_value(), await tg.input_value(); await by.select_option(t0); good([await by.input_value(), await tg.input_value()] == [t0, b0], 'chọn trùng mục tiêu thì đổi chỗ 2 người'); await by.select_option(b0)
    c0 = await ev("S.cur"); s2 = await ev(STATE); await pg.locator('.dlg h3').last.click(); await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(300); good(c0 > 0 and await ev("S.cur") == c0 and await ev(STATE) == s2, 'phím tắt của app không chạy sau lưng bảng'); await pg.wait_for_function("/Thêm \\d+ frame/.test(document.querySelector('#f3gMsg').textContent)"); nf = int(re.search(r'Thêm (\d+) frame', await pg.inner_text('#f3gMsg')).group(1)); good(await ev(STATE) == s2, f'báo trước {nf} frame, dự án y nguyên'); await shot('danh_nhom')
    ng = await ev("S.frames.length"); ug = await ev("undoStack.length"); await pg.click('.ov .btns >> text=✓ Dựng trận nhóm'); await pg.wait_for_function(f"S.frames.length>{ng}", timeout=60000); await pg.wait_for_timeout(500); good(await ev("undoStack.length") == ug + 1 and await ev("S.frames.length") == ng + nf, 'dựng nhóm qua bảng = 1 bước hoàn tác, đúng số frame đã báo'); await ev("undo()"); await pg.wait_for_timeout(400); good(await ev("S.frames.length") == ng, 'hoàn tác trận nhóm: trả đúng số frame')
    good(await ev("fdSearch('camera 3d')[0].id") == 'cam3d' and await ev("fdSearch('danh nhau 3d')[0].id") == 'fight3d', '🔎 tìm thấy'); good(not errs, f'không có lỗi JavaScript {errs}'); await ctx.close(); return errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        r = await asyncio.gather(run(b, 1180, 820, 1080, 1080, 'ngang'), run(b, 820, 1180, 720, 1280, 'doc')); print('ERR', sum(r, [])); await b.close()
asyncio.run(main()); srv.kill()

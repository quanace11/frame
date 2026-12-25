import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, math, re, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9929'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R2] Bảng 🦴 Liên kết khớp bằng tay thật (chuột / chạm): tablet ngang (2 góc cạnh nhau) và tablet dọc (đổi qua lại, không mất nháp).
# Tự nhận diện → xem trước → áp dụng 1 bước hoàn tác, kéo khớp và điểm neo trên hình, tư thế nghỉ, kiểm tra xương, hỏi trước khi bỏ nháp.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
FIX = re.search(r'FIX = r"""(.*?)"""', open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(), re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1)
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,redoStack.length,S.cur]);})()"
async def run(b, vw, vh, W, H, tag):
    wide = vw >= 900; ctx = await b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
    def good(c, m): ok(c, f'[{tag}] {m}')
    async def shot(n): await pg.wait_for_timeout(200); await pg.screenshot(path=f'rig_r2_{n}_{tag}.png')
    async def fits(what):
        r = await ev("(()=>{const d=[...document.querySelectorAll('.ov')].pop().querySelector('.dlg'), v=e=>e.offsetParent&&!e.closest('[hidden]'); return {small:[...d.querySelectorAll('button,select')].filter(v).filter(e=>{const r=e.getBoundingClientRect();return r.height<43.5||r.width<43.5;}).map(e=>e.id||e.textContent.slice(0,20)), over:d.scrollWidth-d.clientWidth};})()"); good(not r['small'] and r['over'] <= 1, f'{what}: nút ≥ 44 px, không tràn ngang {r}')
    async def mark(cv, id): return await ev("([c,id])=>{const e=document.querySelector(c),b=e.getBoundingClientRect(),m=e.rj.marks.find(q=>q.id===id);return m?[b.left+m.x,b.top+m.y]:null}", [cv, id])
    async def at(id): return await ev("id=>{const m=document.querySelector('#rjEditCv').rj.marks.find(q=>q.id===id);return [m.x,m.y]}", id)   # trong khung hình (bảng có thể tự cuộn)
    async def drag(p, dx, dy): await pg.mouse.move(*p); await pg.mouse.down(); await pg.mouse.move(p[0]+dx/2, p[1]+dy/2); await pg.mouse.move(p[0]+dx, p[1]+dy); await pg.mouse.up(); await pg.wait_for_timeout(80)
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    await pg.goto('http://localhost:9929/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
    await ev(f"createProject({W},{H},'R2 ui')"); await pg.wait_for_function(f"W==={W}&&H==={H}"); await ev(FIX); await ev(SEED); await pg.wait_for_timeout(500); s0 = await ev(STATE)
    # mở từ 🔄 Góc nhân vật
    await ev("ppSel=T.a0; void vwSetupDialog(T.a0)"); await pg.click('#vwRig'); await pg.wait_for_selector('.rjDlg'); await pg.wait_for_timeout(200)
    good(await ev("[...document.querySelectorAll('[data-rjv]')].map(e=>e.textContent.split('°')[0])") == ['0', '90', '180'] and await ev("document.querySelectorAll('.rjSt[data-st=unset]').length>=24"), 'bảng mở từ Góc nhân vật: 3 góc, mọi khớp "chưa thiết lập"')
    vis = "s=>!!document.querySelector(s).offsetParent"; good([await ev(vis, '#rjEditCv'), await ev(vis, '#rjRefCv')] == [True, wide], 'màn rộng: 2 góc cạnh nhau; màn hẹp: 1 góc + nút đổi'); await fits('tab Khớp')
    # tự nhận diện: đề xuất, chưa ghi
    await pg.click('#rjGo'); await pg.wait_for_selector('#rjAuto'); await shot('nhan_dien'); await fits('đề xuất'); good('19 khớp mới' in await pg.inner_text('#rjAuto') and 'ngược' in await pg.inner_text('#rjAuto') and await ev("!ppPart(T.a0).rj") , 'đề xuất 19 khớp, nói rõ nhãn trái / phải ngược bên, chưa ghi gì')
    await pg.click('.rjDlg .btns >> text=Xem trước'); await pg.wait_for_selector('[data-rjpv]'); await shot('xem_truoc'); good('Thêm' in await pg.inner_text('.ov:last-child .body') and await ev("!ppPart(T.a0).rj"), 'xem trước: danh sách thay đổi + hình có xương, vẫn chưa ghi'); await pg.click('.ov:last-child .btns >> text=Quay lại'); good(await ev(STATE) == s0, 'nhận diện + xem trước: dự án y nguyên')
    await pg.click('#rjTake')
    # góc 90° (khớp cần xác nhận vì hướng nghiêng)
    await pg.click('[data-rjv] >> nth=1'); await pg.click('#rjGo'); await pg.wait_for_selector('#rjAuto'); n = await ev("document.querySelectorAll('#rjBody .rjSt[data-st=confirm]').length"); good(n > 0, f'90°: {n} khớp vàng cần xác nhận vì chỉ đoán theo trước / sau')
    await pg.click('#rjBody [data-rj=elbowR]'); await pg.click('[data-rjok]'); good(await ev("RJD.draft.get(T.a90).joints.elbowR.source") == 'manual' and await ev("document.querySelector('#rjBody [data-rj=elbowR] .rjSt').dataset.st") == 'ok', 'bấm "Đúng rồi": khớp thành xanh'); await shot('xac_nhan')
    await pg.click('#rjOkAll'); good(await ev("document.querySelectorAll('#rjBody [data-rj] > .rjSt[data-st=confirm]').length") == 0 and await ev("Object.values(RJD.draft.get(T.a90).joints).every(b=>b.confidence===undefined||b.confidence>=0.7)"), 'xem xong thì xác nhận hết các khớp vàng bằng 1 nút')
    # kéo khớp trên hình: điểm mới = chỗ thả, tính theo tỉ lệ hiển thị
    p0 = await mark('#rjEditCv', 'elbowR'); e0 = await at('elbowR'); k = await ev("document.querySelector('#rjEditCv').rj.k"); l0 = await ev("(l=>[l.x,l.y])(rjLocal(RJD.draft.get(T.a90).joints.elbowR))"); await drag(p0, 24, -18); q = await ev("RJD.draft.get(T.a90).joints.elbowR"); good(q['type'] == 'point' and q['source'] == 'manual' and math.dist((q['x'], q['y']), (l0[0] + 24/k, l0[1] - 18/k)) < 0.05 and math.dist(await at('elbowR'), (e0[0]+24, e0[1]-18)) < 0.1, 'kéo chấm khớp: điểm tới đúng chỗ thả (sai số < 0,05 px hình)')
    # chưa có khớp → chọn hàng rồi chạm hình = đặt
    await pg.click('#rjBody [data-rj=neck]'); hp = await mark('#rjEditCv', 'head'); await pg.touchscreen.tap(hp[0], hp[1] - 40); await pg.wait_for_timeout(100); q = await ev("RJD.draft.get(T.a90).joints.neck"); good(q and q['source'] == 'manual' and q['partId'] == await ev("T.part(T.a90,'head').id"), 'chọn hàng Cổ rồi chạm vào đầu: gắn lên đúng mảnh Đầu')
    # đổi kiểu bằng ô chọn
    await pg.click('#rjBody [data-rj=wristL]'); await pg.select_option('[data-rjf=type]', 'hidden'); good(await ev("document.querySelector('#rjBody [data-rj=wristL] .rjSt').dataset.st") == 'hidden' and 'ước lượng' in await pg.inner_text('#rjBody [data-rj=wristL]'), 'đánh dấu Bị che: giữ vị trí ước lượng'); await fits('ô sửa khớp')
    # đổi góc qua lại không mất nháp
    d = await ev("JSON.stringify([...RJD.draft])")
    if wide: await pg.click('#rjSwapView'); await pg.wait_for_timeout(80); good(await ev("RJD.edit===T.a0&&RJD.ref===T.a90"), '⇆ đổi góc đang chỉnh và góc tham chiếu'); await pg.click('#rjSwapView')
    else:
        await pg.click('[data-rjp=ref]'); await pg.wait_for_timeout(80); good([await ev(vis, '#rjEditCv'), await ev(vis, '#rjRefCv')] == [False, True] and await ev("RJD.sel.id") == 'wristL', 'chuyển sang góc tham chiếu: khớp đang chọn vẫn giữ'); await shot('tham_chieu'); await pg.click('[data-rjp=edit]')
    await pg.click('[data-rjv] >> nth=2'); await pg.click('[data-rjv] >> nth=1'); good(await ev("JSON.stringify([...RJD.draft])") == d and await ev("[...document.querySelectorAll('[data-rjv]')].map(e=>e.textContent.includes('•'))") == [True, True, False], 'đổi góc nhiều lần: nháp của cả hai góc còn nguyên')
    # điểm neo: kéo và thêm mới
    await pg.click('[data-rjt=anchors]'); await pg.wait_for_timeout(80); g0 = await mark('#rjEditCv', 'gripR'); e0 = await at('gripR'); await drag(g0, 14, 10); good(await ev("RJD.sel.id") == 'gripR' and math.dist(await at('gripR'), (e0[0]+14, e0[1]+10)) < 0.1, 'kéo điểm neo cầm đồ trên hình')
    await pg.click('#rjAdd'); await pg.wait_for_selector('#rjName'); await pg.click('[data-rjidea] >> nth=0'); await pg.click('.ov:last-child .btns .primary'); await pg.wait_for_timeout(120); a = await ev("Object.entries(RJD.draft.get(T.a90).anchors).find(([k,v])=>v.name)"); good(a and a[1]['name'] == 'Điểm phóng chưởng' and await ev("RJD.sel.id") == a[0], 'thêm điểm neo tự đặt tên'); p1 = await mark('#rjEditCv', a[0]); e0 = await at(a[0]); await drag(p1, 20, -12); good(math.dist(await at(a[0]), (e0[0]+20, e0[1]-12)) < 0.1, 'kéo điểm neo mới'); await shot('diem_neo'); await fits('tab Điểm neo')
    # Esc / Đóng khi còn nháp: hỏi, không mất
    await pg.keyboard.press('Escape'); await pg.wait_for_selector('text=Có thay đổi chưa áp dụng'); await pg.click('.ov:last-child >> text=Quay lại'); good(await ev("!!RJD && RJD.draft.get(T.a90).joints.neck!==undefined"), 'Esc khi còn nháp: hỏi trước, quay lại thì còn nguyên')
    u = await ev("undoStack.length"); await pg.click('.rjDlg .btns >> text=Áp dụng'); await pg.wait_for_timeout(300); good(await ev("undoStack.length") == u + 1 and await ev("!!ppPart(T.a0).rj&&!!ppPart(T.a90).rj&&!ppPart(T.a180).rj") and 'Đã lưu hết' in await pg.inner_text('#rjState'), 'Áp dụng: 2 góc trong 1 bước hoàn tác')
    # tư thế nghỉ
    await pg.click('[data-rjv] >> nth=0'); await pg.click('[data-rjt=rest]'); good('Chưa đặt' in await pg.inner_text('#rjBody'), 'tư thế nghỉ: chưa đặt'); await pg.click('#rjRestSet'); await pg.wait_for_timeout(100); t = await pg.inner_text('#rjBody'); good('lấy từ frame 1' in t and 'Bắp tay trái' in t and 'không phải chiều dài thật 3D' in t, 'lấy dáng frame này làm nghỉ, có bảng chiều dài'); await shot('tu_the_nghi'); await fits('tab Tư thế nghỉ')
    await pg.click('.rjDlg .btns >> text=Áp dụng'); await pg.wait_for_timeout(250)
    await ev("(()=>{const f=S.frames[0]; f.pp={...f.pp}; ppLayerSetKey(f,T.a0,true); ppQ(f,T.part(T.a0,'armR').id).r=-70; histFlush(); scheduleSave();})()"); await pg.wait_for_timeout(500); await pg.click('#rjRestGo'); await pg.wait_for_selector('text=Đưa về tư thế nghỉ ở đâu?'); good(await ev("S.frames[0].pp[T.part(T.a0,'armR').id].r") == -70, 'khôi phục: hỏi phạm vi trước khi làm'); await shot('khoi_phuc'); await pg.click('.ov:last-child .btns >> text=Chỉ frame 1'); await pg.wait_for_timeout(500); good(await ev("(S.frames[0].pp[T.part(T.a0,'armR').id]||{}).r||0") == 0 and await ev("!!RJD"), 'chỉ frame 1 về tư thế nghỉ, bảng vẫn mở')
    # kiểm tra xương: tạo lỗi, chạm dòng lỗi thì tới khớp đó
    await pg.click('[data-rjt=joints]'); await pg.click('#rjBody [data-rj=elbowL]') if not await pg.query_selector('.rjRow.on[data-rj=elbowL]') else None; await pg.select_option('[data-rjf=type]', ''); await pg.click('[data-rjt=check]'); t = await pg.inner_text('#rjBody'); good('thiếu Khuỷu tay trái' in t, 'kiểm tra: báo thiếu Khuỷu tay trái'); await shot('kiem_tra'); await pg.click('#rjBody >> text=thiếu Khuỷu tay trái'); good(await ev("RJD.tab==='joints'&&RJD.sel.id==='elbowL'") and await ev("document.querySelector('#rjBody [data-rj=elbowL] .rjSt').dataset.st") == 'error', 'chạm dòng lỗi: tới đúng khớp, màu đỏ + ký hiệu')
    # bật tắt, phóng to, kéo khung
    await pg.click('#rjBones'); good(await ev("!document.querySelector('#rjEditCv').rj.marks.some(m=>!m.a)"), 'tắt xương'); await pg.click('#rjBones'); k = await ev("document.querySelector('#rjEditCv').rj.k"); await pg.click('#rjIn'); good(abs(await ev("document.querySelector('#rjEditCv').rj.k") / k - 1.4) < 0.01, 'phóng to'); await pg.click('#rjFit')
    m0 = await ev("JSON.stringify(ppPart(T.a0).rj)"); await pg.click('.rjDlg .btns >> text=Đóng'); await pg.click('.ov:last-child >> text=Bỏ thay đổi'); await pg.wait_for_timeout(250); good(await ev("RJD===null") and m0 == await ev("JSON.stringify(ppPart(T.a0).rj)") and await pg.query_selector('#vwManagerRows') is not None, 'bỏ nháp: dữ liệu đã lưu không đổi, về bảng Góc nhân vật')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
    # 🔎 và nhân vật chưa có nhóm góc
    good(await ev("fdSearch('lien ket khop').some(q=>(q.id||(q.f&&q.f.id))==='rigmap')"), '🔎 Tìm "lien ket khop" thấy tính năng'); await ev("(async()=>{for(const r of ppRoots()) if(r.vw) await vwUnlink(r.id);})()"); await pg.wait_for_timeout(400); await ev("ppSel=T.a0; void rjDialog(T.a0)"); await pg.wait_for_selector('#vwFirst'); good(True, 'chưa có nhóm góc: đưa tới bảng tạo góc')
    good(not errs, f'không có lỗi JavaScript {errs}'); await ctx.close(); return errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        r = await asyncio.gather(run(b, 1280, 800, 1280, 720, 'ngang'), run(b, 800, 1180, 720, 1280, 'doc')); print('ERR', sum(r, [])); await b.close()
asyncio.run(main()); srv.kill()

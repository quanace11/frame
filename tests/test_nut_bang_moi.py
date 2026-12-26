import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, re, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9859'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# CHẠM NÚT THẬT (pg.tap, màn cảm ứng) ở các bảng mới: 🗡 Kiếm và va chạm · 👁 Lớp xem kiểm tra · ✋ Kho bàn tay · 🥋 Bảng chọn thế · ⏱ Khoảng chuyển ·
# 🥢 Ghép hai vai · 📜 Hồ sơ võ học · 🤺 Bài thử kiếm · 🔄 Quay người. Gọi thẳng hàm bằng evaluate thì nút không đóng bảng / nút bị thay giữa lúc chạm vẫn
# "xanh", nên ở đây evaluate chỉ dùng để MỞ bảng và ĐỌC kết quả. Nút nào test riêng của bảng đã chạm rồi thì không lặp lại.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
read = lambda f: open(os.path.join(HERE, f), encoding='utf-8').read()
FIX = read('assets/r25_fixture.js'); WPN = read('test_vu_khi_3d.py'); READY = re.search(r'READY = """(.*?)"""', WPN, re.S).group(1); HOLD = re.search(r'WP = await ev\("""(.*?)"""', WPN, re.S).group(1)
BLADE = re.search(r'SETUP = """(.*?)"""', read('test_kiem_va_cham.py'), re.S).group(1)
SIG = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.dur,f.pp,f.ppK,f.r3,f.nh,f.ps||0,f.kb||0]),S.pp.parts.map(p=>[p.id,p.vh||0,(p.alts||[]).length]),((S.audio&&S.audio.sfx)||[]).length])"
HANDPIC = "f=>{const c=makeCanvas(160,240),x=c.getContext('2d'); x.fillStyle='#e8b08a'; x.fillRect(20,20,120,200); x.fillStyle=f; x.fillRect(20,120,120,50); return c.toDataURL().split(',')[1];}"
async def page(b, name, errs, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=True); await ctx.add_init_script("setInterval(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')),200)")
    pg = await ctx.new_page(); pg.set_default_timeout(12000); pg.on('pageerror', lambda e: errs.append(str(e)))
    for _ in range(40):
        try: await pg.goto('http://localhost:9859/index.html'); break
        except Exception: await pg.wait_for_timeout(150)
    await pg.wait_for_timeout(700); await pg.tap('text=Bắt đầu vẽ'); await pg.evaluate("n=>createProject(1280,720,n)", name); await pg.wait_for_function("W===1280&&H===720&&S.frames.length===1"); return pg
def tools(pg):
    async def tap(q, wait=80): await pg.locator(q).first.scroll_into_view_if_needed(); await pg.tap(q); await pg.wait_for_timeout(wait)
    async def opened(m, q): await pg.evaluate("m=>{window._d=menuRun(m);}", m); await pg.wait_for_selector(q)
    async def shut(): await tap('.ov .btns >> text=Đóng'); await pg.wait_for_selector('.ov', state='detached')
    return pg.evaluate, tap, opened, shut

async def fight(b, errs):   # 2 người nhiều góc cầm vũ khí, 1 trận 3 lượt
    pg = await page(b, 'nut 3D', errs, 1280, 800); ev, tap, opened, shut = tools(pg); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY, 330); await pg.wait_for_timeout(450); await ev("histFlush()"); WP = await ev(HOLD, [A, B])
    C = await ev("async([a,b,f])=>{const q=(by,atk,re)=>fgClean({by,atk,re}), r=await fgApply(gnGroup(a),gnGroup(b),[q('a','thrust','block'),q('b','slash','block'),q('a','slash','block')],{at:S.frames.findIndex(x=>x.id===f),fps:24,fx:true}); histFlush(); return r.contacts.map(c=>c.i);}", [A, B, WP[2]]); ok(len(C) == 3, f'trận thử: chạm ở frame {C}')

    # --- 🥢 Ghép hai vai ---
    await ev("i=>selectFrame(i)", C[0]); await opened('beatpair', '.gnTag'); idle = lambda: pg.wait_for_function("GND&&!GND.busy&&GND.pairs.length===3"); await idle()
    r = await pg.locator('#gnTl').bounding_box(); await tap('.gnR0 .gnTag >> nth=1', 200); await idle(); await pg.touchscreen.tap(r['x'] + r['width'] - 8, r['y'] + 8); await pg.wait_for_timeout(200); await idle(); ok(await ev("GND.sel") is None, '🥢 chạm chỗ trống trên hai hàng: bỏ chọn, tua tới đó')
    for n in (2, 0): await tap(f'.gnR1 .gnTag >> nth={n}', 200); await idle(); ok(await ev("[GND.pairs.indexOf(gnSel()),S.cur]") == [n, C[n]], f'🥢 rồi chạm thẻ cặp {n + 1}: vẫn chọn được')
    t = await ev("gnSel().t"); await tap('[data-gnmv="1"]', 200); await idle(); t1 = await ev("gnSel().t"); await tap('[data-gnmv="-1"]', 200); await idle(); t2 = await ev("gnSel().t"); ok(abs(t1 - t - .05) < .002 and abs(t2 - t) < .002, f'🥢 +0,05 rồi −0,05: {t:.2f} → {t1:.2f} → {t2:.2f}')
    w = await ev("[GND.A,GND.B]"); await pg.select_option('#gnB', w[0]); await idle(); ok(await ev("[GND.A,GND.B]") == w[::-1], '🥢 chọn hàng dưới = người hàng trên: hai hàng đổi chỗ'); await shut()

    # --- ⏱ Khoảng chuyển ---
    await opened('stancegap', '#ntCv'); ready = lambda: pg.wait_for_function("NTD&&!NTD.busy&&NTD.pics&&NTD.baseAt!==null"); await ready(); who = await ev("NTD.ch.id"); other = await ev("NTD.chars.find(c=>c!==NTD.ch).id"); await tap(f'[data-ntc="{other}"]'); await ready(); ok(await ev("NTD.ch.id") == other, '⏱ đổi sang người kia'); await tap(f'[data-ntc="{who}"]'); await ready(); ok(await ev("NTD.ch.id") == who, '⏱ đổi về')
    at = "ntAt(NTD.t)"; await tap('[data-ntgo="hit"]'); h = await ev(at); ok(h == await ev("ntMarks().hit.i"), '⏱ Xem hình này: tới đúng hình chạm'); await tap('#ntPrev'); ok(await ev(at) == h - 1, '⏱ ◀ lùi 1 frame')
    gap = "(M=>M.hit.t-M.ant.t)(ntMarks())"; g0 = await ev(gap); await tap('[data-ntd="ant,1"]', 200); await ready(); g1 = await ev(gap); await tap('[data-ntd="ant,-1"]', 200); await ready(); g2 = await ev(gap); ok(abs(g1 - g0 - .05) < .002 and abs(g2 - g0) < .002, f'⏱ + rồi − lấy đà: {g0:.2f} → {g1:.2f} → {g2:.2f} giây')
    await tap('[data-ntlock="hit"]', 200); await ready(); ok(await ev("ntMarks().hit.src") == 'own', '⏱ khoá mốc: ghi thành mốc của phim'); await tap('#ntDrop', 200); await ready(); ok(await ev("ntMarks().hit.src") != 'own' and not await pg.locator('#ntDrop').count(), '⏱ Bỏ các mốc đã đặt'); await shut()

    # --- 🥋 Bảng chọn thế ---
    await opened('stancepick', '#bthCv'); free = lambda: pg.wait_for_function("BTD&&!BTD.busy"); await free(); i = await ev("S.cur"); await tap('#bthPrev', 200); await free(); a = await ev("S.cur"); await tap('#bthNext', 200); await free(); ok([a, await ev("S.cur")] == [i - 1, i], '🥋 ◀ ▶ đổi frame')
    pic = "document.querySelector('#bthCv').toDataURL()"; await tap('[data-bthf="1"]', 250); p1 = await ev(pic); f1 = await ev("BTD.full"); await tap('[data-bthf="0"]', 250); ok(f1 and not await ev("BTD.full") and await ev(pic) != p1, '🥋 Cả khung / Sát người'); await shut()

    # --- ✋ Kho bàn tay ---
    s0 = await ev(SIG); u0 = await ev("undoStack.length"); await opened('handlib', '#hnCv'); pic = "document.querySelector('#hnCv').toDataURL()"
    async with pg.expect_file_chooser() as fc: await pg.tap('#hnAdd')
    await (await fc.value).set_files([{'name': n, 'mimeType': 'image/png', 'buffer': base64.b64decode(await ev(HANDPIC, c))} for n, c in (('tay_phai_nghieng_nam_kiem_01.png', '#ff00c8'), ('tay_trai_nghieng_thu_the_01.png', '#00c8ff'))]); await pg.wait_for_function("HND&&hnRows().filter(q=>!q.old).length===2")
    await tap('[data-hnp="0"]')
    near = await ev(pic); await tap('#hnFull'); full = await ev(pic); await tap('#hnNear'); ok(full != near and await ev(pic) == near, '✋ Cả người / Bàn tay'); await tap('#hnFl'); ok(await ev("HND.fl") and await ev(pic) != near, '✋ Lật ngang'); await tap('#hnFl')
    g = await ev("!!HND.sel.g"); await tap('#hnGrip'); g1 = await ev("!!HND.sel.g"); await tap('#hnGrip'); ok(g1 != g and await ev("!!HND.sel.g") == g, '✋ bỏ / thêm điểm nắm'); m = await ev("HND.sel.mir!==0"); await tap('#hnMir'); ok(await ev("HND.sel.mir!==0") != m, '✋ Được dùng khi lật ngang')
    await tap('[data-hnt="time"]'); v = await ev("[...document.querySelectorAll('#hnLR option')].map(o=>o.value).find(v=>v&&v!=='-')||'-'"); await pg.select_option('#hnLR', v); n = await ev("S.frames.length"); await pg.fill('#hnA', '2'); await pg.fill('#hnB', '4'); await pg.tap('#hnSet'); await pg.wait_for_timeout(100)   # gõ xong chạm nút ngay
    lock = "S.frames.map((f,i)=>(hnOver(i)||{}).R||'')"; L = await ev(lock); ok(L[1:4] == [v] * 3 and not any(L[:1] + L[4:]), f'✋ Khóa đoạn 2–4: {v}'); await pg.fill('#hnA', '1'); await tap('[data-hnr="1,3"]'); ok(await pg.input_value('#hnA') == '2' and await pg.input_value('#hnB') == '4', '✋ chạm đoạn đã khóa: điền lại số frame')
    await tap('#hnOff'); ok(not any(await ev(lock)), '✋ Mở khóa đoạn này'); await tap('#hnNow'); L = await ev(lock); ok(all(L[1:4]) and not any(L[4:]), f'✋ Khóa hình đang hiện: {L[1]}')
    await tap('[data-hnt="miss"]'); a = await ev("HND.need.length"); await tap('[data-hnw="1"]'); c = await ev("HND.need.length"); await tap('[data-hnw="0"]'); ok(c > a and await ev("HND.need.length") == a, f'✋ Phim này cần ({a}) / Cả bộ cầm kiếm ({c})')
    await tap('[data-hnt="pics"]'); n = await ev("hnRows().length"); await tap('#hnDel'); ok(await ev("hnRows().length") == n - 1, '✋ Bỏ hình này'); await shut(); ok(await ev(SIG) == s0 and await ev("undoStack.length") == u0, '✋ Đóng không lưu: dự án y nguyên')

    # --- 👁 Lớp xem kiểm tra ---
    await ev("()=>{menuRun('ckview');}"); await pg.wait_for_selector('#ckBar:not([hidden])'); await pg.wait_for_function("CK.data")
    for k in ('foot', 'wrist', 'tip'): a = await ev("k=>!!CK[k]", k); await tap(f'[data-ck="{k}"]'); c = await ev("k=>[!!CK[k],document.querySelector(`[data-ck=${k}]`).classList.contains('on')]", k); await tap(f'[data-ck="{k}"]'); ok(c == [not a, not a] and await ev("k=>!!CK[k]", k) == a, f'👁 bật / tắt {k}')
    a = await ev("CK.span"); await tap('[data-ck="span"]'); ok(await ev("CK.span") != a, '👁 đổi độ dài vệt'); await tap('[data-ck="list"]'); await pg.wait_for_selector('.ov'); ok('Kiểm tra' in await pg.inner_text('.ov h3'), '👁 chạm số lỗi: mở 🩺 Kiểm tra chuyển động'); await shut(); await tap('[data-ck="off"]'); ok(await ev("!CK.on&&ckBar.hidden"), '👁 ✕ tắt')

    # --- 🔄 Quay người ---
    await ev("async g=>{for(const [i,a] of [[1,90],[3,180]]){const r=await FrameStudioViews.switchAt(g,a,S.frames[i].id,'from'); if(!r.ok) throw Error(r.error.message);} await selectFrame(0);}", A); await ev("g=>{window._d=vwTurnDialog(vwAll().find(q=>q[0].vw.g===g)[0].id);}", A); await pg.wait_for_selector('[data-vti].on')
    on = "+document.querySelector('[data-vti].on').dataset.vti"; n = await pg.locator('[data-vti]').count(); await tap('[data-vti="1"]'); a = await ev(on); await tap('#vtPrev'); c = await ev(on); await tap('#vtNext'); ok([a, c, await ev(on)] == [1, 0, 1], '🔄 chạm 1 hình, ◀ Trước, Sau ▶')
    await tap('#vtPlay'); await pg.wait_for_function(f"{on}!==1"); await tap('#vtPlay'); a = await ev(on); await pg.wait_for_timeout(700); ok(await ev(on) == a, '🔄 Chạy chậm rồi Dừng: đứng yên'); q = await ev("[...document.querySelectorAll('#vtPick option')].length"); ok(q >= 2, f'🔄 có {q} lần quay')
    s = await pg.inner_text('#vtStrip'); await pg.select_option('#vtPick', str(q - 1)); await pg.wait_for_function("t=>document.querySelector('#vtStrip').innerText!==t", arg=s); f = int(await pg.inner_text('[data-vti].on b')); await tap('text=📍 Tới frame này'); await pg.wait_for_selector('.ov', state='detached'); await pg.wait_for_function(f"S.cur==={f - 1}"); ok(True, f'🔄 📍 Tới frame {f}: bảng đóng, tới đúng frame')

async def blades(b, errs):   # 2 người mẫu, 2 kiếm đặt đúng từng đoạn thẳng cho trước
    pg = await page(b, 'nut kiem', errs, 820, 1180); ev, tap, opened, shut = tools(pg); W, H, A, B = await ev(BLADE); cx, cy, u = W / 2, H / 2, W / 10; hi, lo, fl = [cx - 3 * u, cy - 2 * u, cx + u, cy - 2 * u], [cx - 3 * u, cy + 2 * u, cx + u, cy + 2 * u], [cx + 3 * u, cy + .3 * u, cx - u, cy + .3 * u]
    await ev("L=>T.all(L)", [[hi, fl]] * 3 + [[lo, fl]] * 3); await pg.wait_for_timeout(450); clips = "S.audio.sfx.filter(c=>c.kb).length"; steps = "undoStack.length"

    # --- 🗡 va chạm: đặt tiếng, đổi loại, Tới ---
    await opened('blades', '#kbBody'); n = await ev(steps); await tap('[data-kbsync]', 150); ok(await ev(clips) == 1 and await ev(steps) == n + 1 and '1 chỗ đã có' in await pg.inner_text('#kbFx'), '🗡 ✨ Đặt đúng chỗ chạm: 1 tiếng, 1 bước hoàn tác, dòng chữ đổi theo')
    await pg.select_option('[data-kbk="0"]', 'off'); await pg.wait_for_function("kbScan().events[0].kind==='off'"); ok(await pg.input_value('[data-kbk="0"]') == 'off', '🗡 đổi loại thành Không tính'); await pg.select_option('[data-kbk="0"]', 'block'); await pg.wait_for_function("kbScan().events[0].kind==='block'")
    await tap('[data-kbe="0"] [data-kba="ev"]'); await pg.wait_for_selector('.ov', state='detached'); await pg.wait_for_function("S.cur===2"); ok(True, '🗡 va chạm → Tới: đóng bảng, tới frame 3')
    # --- 🔴 xuyên người: Tới, Cố ý, Xoay kiếm ---
    await ev("()=>{S.frames.forEach(f=>{ppQ(f,T.rb).dx=W*.15;f.ver++;}); histFlush();}"); x, y, w = await ev("(()=>{const f=S.frames[0],M=ppMats(ppPoseFor0(f)),p=lyrParts(T.rb).find(p=>p.role==='torso'),q=mApply(M[p.id],p.ox+p.c.width/2,p.oy+p.c.height/2),l=mApply(M[p.id],p.ox,p.oy);return [q.x,q.y,Math.abs(q.x-l.x)];})()")
    away = [W + 3 * u, H - 2 * u, W + 3 * u, H - 6 * u]; thru = [x - w - 2 * u, y, x + w + 1.5 * u, y]; back = [thru[0] - 2 * w - 4 * u, y, thru[2] - 2 * w - 4 * u, y]; await ev("L=>T.all(L)", [[back, away]] * 2 + [[thru, away]] * 3 + [[back, away]]); await ev("selectFrame(0)"); await pg.wait_for_timeout(450)
    await opened('blades', '[data-kbw]'); await tap('[data-kba="ok"]', 150); a = await ev("kbThrough().every(w=>w.ok)"); await tap('[data-kba="un"]', 150); ok(a and await ev("kbThrough().every(w=>!w.ok)"), '🗡 ✓ Cố ý rồi Bỏ dấu'); await tap('[data-kba="go"]'); await pg.wait_for_selector('.ov', state='detached'); await pg.wait_for_function("S.cur===3||S.cur===2"); ok(await ev("!!MC.mark"), '🗡 chỗ xuyên → Tới: có vòng đỏ')
    HAND = "()=>JSON.stringify(S.frames.map(f=>Object.entries(f.pp).filter(([k])=>k!==T.A&&k!==T.B)))"; TW = "(()=>{const M=ppMats(ppPoseFor0(S.frames[3])),b=kbBlade(ppPart(T.A),M);return Math.atan2(b.b.y-b.a.y,b.b.x-b.a.x)*180/Math.PI;})()"
    h0 = await ev(HAND); d0 = await ev(TW); await opened('blades', '[data-kba="turn"]'); n = await ev(steps); await tap('[data-kba="turn"]'); await pg.wait_for_selector('#kbTv')
    for _ in range(3): await tap('[data-kbd="5"]', 40)
    await tap('[data-kbd="-5"]'); ok(await pg.inner_text('#kbDegT') == '+10°', '🗡 + 5° ba lần, − 5° một lần: +10°'); await tap('.ov .btns >> text=✓ Xoay'); await pg.wait_for_selector('#kbBody'); d = (await ev(TW) - d0 + 540) % 360 - 180; ok(abs(abs(d) - 10) < .2 and await ev(HAND) == h0 and await ev(steps) == n + 1, f'🗡 ✓ Xoay: kiếm quay {d:.1f}°, tay chân đứng yên, 1 bước hoàn tác, về lại bảng chính')
    # --- tiếng hụt, tiếng chân ---
    await shut(); await ev("undo()"); up = [x - w - 6 * u, y - 2.5 * u, x - w - 2.4 * u, y - 6.1 * u]; short = [x - w - 5.4 * u, y, x - w - .8 * u, y]; await ev("L=>T.all(L)", [[up, away]] * 3 + [[short, away]] + [[up, away]] * 2)
    await ev("""()=>{const L=lyrParts(T.rb), g=S.frames; g.forEach((f,i)=>{const up=i===1||i===2; for(const [r,a] of [['legR',-40],['shinR',55]]){const p=L.find(p=>p.role===r); ppQ(f,p.id).r=up?a:0;} f.ver++;}); histFlush();}"""); await pg.wait_for_timeout(450); q = await ev("(s=>[s.miss.length,s.foot.length])(mvtScan())"); ok(q[0] > 0 and q[1] > 0, f'cảnh thử: {q[0]} cú hụt, {q[1]} lần đặt chân')
    await opened('blades', '[data-mvts="miss"]')
    for k in ('miss', 'foot'): await tap(f'[data-mvts="{k}"]', 150); ok(await ev("k=>S.audio.sfx.filter(c=>c.me&&c.me.k===k).length===mvtScan()[k].filter(e=>!e.off).length", k), f'🗡 Đặt tiếng {k}')
    i = await ev("mvtScan().foot[0].i"); await tap('#mvtFeet summary'); await tap('[data-mvtg="0"]'); await pg.wait_for_selector('.ov', state='detached'); await pg.wait_for_function(f"S.cur==={i}"); ok(True, f'🗡 lần đặt chân → Tới frame {i + 1}')

    # --- 📜 Hồ sơ võ học ---
    await opened('vohoc', '#vhAdd'); n = await ev(steps)
    for t in ('Quyền A', 'Cước B'): await pg.fill('#vhNew', t); await tap('#vhAdd')
    ok(await pg.locator('[data-vhx]').count() == 2, '📜 ＋ Thêm 2 môn'); await tap('[data-vhx="0"]'); ok(await pg.locator('[data-vhx]').count() == 1 and 'Cước B' in await pg.inner_text('.stTree'), '📜 ✕ bỏ môn đầu'); P = "fvPeople().map(p=>(vhOf(p).hoc||[]).map(q=>q.n)).flat()"; ok(await ev(P) == [], '📜 chưa Lưu thì dự án chưa đổi')
    await tap('.ov .btns >> text=✓ Lưu'); await pg.wait_for_selector('.ov', state='detached'); await pg.wait_for_function(f"{steps}>{n}"); ok(await ev(P) == ['Cước B'], '📜 ✓ Lưu: ghi vào nhân vật')

    # --- 🤺 Bài thử kiếm và chưởng ---
    await opened('msample', '.ov >> text=Dựng trong dự án mới'); await tap('.ov >> text=Dựng trong dự án mới'); await pg.wait_for_selector('.ov >> text=▶ Phát thử', timeout=60000); ok(await ev("S.frames.length>=95") and '✅' in await pg.inner_text('.ov .k1Tab'), '🤺 Dựng trong dự án mới: có báo cáo'); await tap('.ov >> text=▶ Phát thử', 0); await pg.wait_for_selector('.ov', state='detached'); await pg.wait_for_function("playing"); ok(True, '🤺 ▶ Phát thử: đóng bảng và phát'); await ev("stopPlay()")

async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None, args=['--no-sandbox'])
        await fight(b, errs); await blades(b, errs); await b.close()
    print('ERR', errs)
    if errs: sys.exit(1)
asyncio.run(main()); srv.kill()

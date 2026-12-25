import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, base64, math, shutil, wave, struct, atexit
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
# 🎬 E9 · phim thử 24 giây (Frame VL E9): dựng cả phim bằng hộp thoại của app, 16:9 và 9:16, rồi đo + chỉnh lại.
#   0–5 s   lia qua rừng, hai người nhìn nhau, nói luân phiên, Lão đổi vẻ mặt giữa câu (😀 bộ biểu cảm) mà vẫn nói tiếp
#   5–10 s  Lão rút gậy, bước, 🥢 quét gậy, Bạch đỡ: vệt, tiếng và tia lửa cùng 1 điểm chạm trên gậy
#   10–15 s Lão 🕊 nhảy qua đầu sang bên kia (đổi bên), 👀 tự quay mặt lại, 🔮 tung chưởng; Bạch nhảy tránh, chưởng bay qua
#           (kiểm tra hình học: dù đặt "trúng" chưởng cũng không chạm người) và đánh gãy 🎋 trúc phía sau
#   15–20 s Bạch đáp: bụi ở chân, 🍂 lá cuốn, 🎐 khăn + hồ lô đi trễ sau thân, bóng ở sàn, không tiếng trúng người
#   20–24 s máy cận mặt Bạch sửng sốt, Lão nói câu chốt, máy về toàn cảnh; trúc vẫn gãy, có nhạc nền (tự hạ dưới lời)
# + ZIP lưu / mở lại, rồi thay RIÊNG biểu cảm, 1 tiếng (nhóm Đỡ) và số lá: mỗi lần chỉ phần đó đổi, hai phần kia giữ nguyên;
#   ảnh trước/sau ở 4 mốc (đối mặt, va chạm, nhảy, tiếp đất), MP4 720p 24 fps = 576 hình, tiếng đầu + cuối, đo hiệu năng,
#   2 hồ sơ trình duyệt (trống / khoá Gemini giả): 0 yêu cầu AI. Mỗi bước ghi rõ làm bằng giao diện (UI) hay script.
# FS_E9_ONLY=16x9 (hoặc 9x16) để chạy 1 tỉ lệ khi sửa.
PORT = 9833
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
atexit.register(srv.kill); time.sleep(1)
EV = os.path.join(OUT, 'vl-e9'); os.makedirs(EV, exist_ok=True)
SRC = os.path.join(EV, 'src'); os.makedirs(SRC, exist_ok=True)
INK = (25, 20, 18, 255); SKIN = (242, 201, 160, 255)

# ---- Bạch "nhập từ ngoài": 10 lớp xương + khăn + hồ lô (12 lớp PNG vẽ bằng code, thiết kế gốc)
def make_layers():
    Wc, Hc = 400, 820; robe = (236, 232, 220, 255); pants = (107, 91, 75, 255); shoe = (51, 45, 40, 255)
    def canvas(): im = Image.new('RGBA', (Wc, Hc), (0, 0, 0, 0)); return im, ImageDraw.Draw(im)
    def limb(d, a, b, w, col):
        d.line([a, b], fill=INK, width=w + 10); [d.ellipse([p[0] - (w + 10) / 2, p[1] - (w + 10) / 2, p[0] + (w + 10) / 2, p[1] + (w + 10) / 2], fill=INK) for p in (a, b)]
        d.line([a, b], fill=col, width=w); [d.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=col) for p in (a, b)]
    files = []
    def save(name, im): p = os.path.join(SRC, name + '.png'); im.save(p); files.append(p)
    save('head', head_img('calm'))
    for side, sx in (('R', 1), ('L', 0)):
        X = (lambda x: 400 - x) if sx else (lambda x: x)
        im, d = canvas(); limb(d, (X(105), 305), (X(95), 415), 34, robe); d.ellipse([X(95) - 20, 410, X(95) + 20, 450], fill=INK); d.ellipse([X(95) - 15, 415, X(95) + 15, 445], fill=SKIN); save('forearm_' + side, im)
        im, d = canvas(); limb(d, (X(148), 190), (X(105), 310), 40, robe); save('arm_' + side, im)
    im, d = canvas(); d.rectangle([180, 150, 220, 185], fill=SKIN, outline=INK, width=5); d.polygon([(140, 175), (260, 175), (278, 440), (122, 440)], fill=robe, outline=INK); d.line([(200, 180), (200, 440)], fill=INK, width=4); save('torso', im)
    for side, sx in (('R', 1), ('L', 0)):
        X = (lambda x: 400 - x) if sx else (lambda x: x)
        im, d = canvas(); limb(d, (X(165), 585), (X(160), 750), 40, pants); d.ellipse([X(160) - 38, 738, X(160) + 22, 790], fill=INK); d.ellipse([X(160) - 33, 743, X(160) + 17, 785], fill=shoe); save('shin_' + side, im)
        im, d = canvas(); limb(d, (X(175), 425), (X(165), 595), 46, pants); save('leg_' + side, im)
    # 🎐 khăn quàng (đuôi bay sau lưng) + hồ lô đeo hông: tên lớp để 🪄 Tự nhận theo tên mảnh
    im, d = canvas(); d.polygon([(165, 178), (235, 178), (240, 200), (160, 200)], fill=(200, 60, 50, 255), outline=INK); d.polygon([(232, 190), (300, 300), (282, 312), (222, 205)], fill=(200, 60, 50, 255), outline=INK); save('khan', im)
    im, d = canvas(); d.ellipse([238, 392, 272, 426], fill=(196, 150, 60, 255), outline=INK, width=4); d.ellipse([230, 420, 280, 480], fill=(196, 150, 60, 255), outline=INK, width=4); d.line([(255, 360), (255, 394)], fill=INK, width=4); save('ho lo', im)
    return files

# đầu (không vẽ miệng: miệng là mảnh 👄 riêng): mày + mắt khác nhau theo biểu cảm, cùng cỡ lớp gốc → đặt đúng chỗ
def head_img(kind, beard=False):
    im = Image.new('RGBA', (400, 820), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse([125, 15, 275, 175], fill=INK); d.ellipse([131, 21, 269, 169], fill=SKIN); d.chord([125, 10, 275, 120], 180, 360, fill=(230, 230, 230, 255) if beard else (40, 30, 26, 255))
    eye = {'calm': 7, 'smug': 4, 'angry': 6, 'shock': 12, 'doubt': 6, 'panic': 11}[kind]
    for cx in (177, 223): d.ellipse([cx - eye, 96 - eye, cx + eye, 96 + eye], fill=INK)
    br = {'calm': (0, 0), 'smug': (-6, 6), 'angry': (10, -10), 'shock': (-12, -12), 'doubt': (8, -4), 'panic': (-10, 8)}[kind]
    d.line([(162, 78 + br[0]), (190, 78 - br[0] + br[1])], fill=INK, width=6); d.line([(210, 78 - br[0] + br[1]), (238, 78 + br[0])], fill=INK, width=6)
    if beard: d.polygon([(160, 140), (240, 140), (215, 210), (185, 210)], fill=(235, 235, 235, 255), outline=INK)
    return im
def face_files(who, kinds, beard):
    out = []
    for name, k in kinds:
        dd = os.path.join(SRC, who); os.makedirs(dd, exist_ok=True); p = os.path.join(dd, f'{name}.png'); head_img(k, beard).crop((120, 5, 280, 220) if beard else (120, 5, 280, 180)).save(p); out.append(p)
    return out

# ---- câu thoại (WAV): khoảng lặng đầu để câu tự rơi đúng chỗ khi thêm ở frame đầu đoạn
def make_voice(name, lead, sylls, f0):
    sr = 22050; seg = [0.0] * int(lead * sr)
    vowels = [(800, 1250), (330, 800), (290, 2300), (520, 1450)]
    for k in range(sylls):
        F1, F2 = vowels[k % 4]; n = int(0.22 * sr)
        for i in range(n):
            t = i / sr; env = math.sin(math.pi * i / n) ** 0.6; v = 0.0
            for h in range(1, 24):
                f = f0 * h; a = math.exp(-((f - F1) / 180) ** 2) + 0.6 * math.exp(-((f - F2) / 260) ** 2) + 0.02
                v += a * math.sin(2 * math.pi * f * t) / h ** 0.3
            seg.append(0.12 * env * v)
        seg += [0.0] * int(0.05 * sr)
    seg += [0.0] * int(0.2 * sr)
    return write_wav(name, seg, sr)
def write_wav(name, seg, sr):
    p = os.path.join(SRC, name)
    with wave.open(p, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(b''.join(struct.pack('<h', max(-32000, min(32000, int(x * 32000)))) for x in seg))
    return p
# nhạc nền 25 s (ngũ cung, nhỏ) + 1 tiếng đỡ khác (gõ gỗ) để thay riêng nhóm Đỡ
def make_music():
    sr = 11025; notes = [220, 247, 277, 330, 370]; seg = []
    for k in range(int(25 / 0.5)):
        f = notes[(k * 3) % 5]; n = int(0.5 * sr)
        seg += [0.05 * math.sin(2 * math.pi * f * i / sr) * min(1, i / 200, (n - i) / 400) for i in range(n)]
    return write_wav('nhac-nen.wav', seg, sr)
def make_knock():
    sr = 22050; n = int(0.25 * sr)
    return write_wav('do-go.wav', [0.6 * math.exp(-i / (0.02 * sr)) * math.sin(2 * math.pi * 900 * i / sr) for i in range(n)], sr)
def make_leaf():
    im = Image.new('RGBA', (40, 24), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.ellipse([2, 4, 38, 20], fill=(110, 150, 60, 255), outline=(50, 70, 30, 255), width=2)
    p = os.path.join(SRC, 'la.png'); im.save(p); return p

LAYERS = make_layers()
FACES_A = face_files('lao', [('Bình thản', 'calm'), ('Đắc ý', 'smug'), ('Cáu', 'angry'), ('Sửng sốt', 'shock')], True)
FACES_B = face_files('bach', [('Bình thản', 'calm'), ('Nghi ngờ', 'doubt'), ('Hoảng', 'panic'), ('Sửng sốt', 'shock')], False)
VA = make_voice('lao-noi.wav', 0.3, 7, 115)      # 0,3 → ~2,4 s (đổi mặt giữa câu ở ~1,2 s)
VB = make_voice('bach-noi.wav', 2.8, 6, 160)     # 2,8 → ~4,6 s
VC = make_voice('lao-chot.wav', 0.9, 5, 110)     # thêm ở 20 s: ~20,9 → 22,4 s
MUSIC = make_music(); KNOCK = make_knock(); LEAF = make_leaf()

STEPS = []   # (tỉ lệ, bước, 'UI' | 'script', ghi chú)
def step(tag, name, how, note=''):
    STEPS.append((tag, name, how, note)); print(f'[{tag}] {how:6} {name} {note}', flush=True)

async def main():
    report = {}; only = os.environ.get('FS_E9_ONLY', '')
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        for w, h, key, vp in [(1280, 720, False, (1280, 800)), (720, 1280, True, (820, 1180))]:
            if only and only != f'{w // 80}x{h // 80}': continue
            report[f'{w}x{h}'] = await scene(b, w, h, key, vp)
        await b.close()
    json.dump({'report': report, 'steps': STEPS}, open(os.path.join(EV, 'vl-e9.json'), 'w'), ensure_ascii=False, indent=1)
    errs = [e for r in report.values() for e in r['errs']]
    print('UI steps', sum(1 for s in STEPS if s[2] == 'UI'), 'script steps', sum(1 for s in STEPS if s[2] == 'script'))
    print('ERR', errs)

SEG = [0, 5, 10, 15, 20, 24]
async def scene(b, w, h, key, vp):
    tag = f'{w}x{h}'; errs = []
    def ok(cond, name, extra=''):
        print(('OK  ' if cond else 'FAIL'), f'[{tag}]', name, extra, flush=True)
        if not cond: errs.append(f'[{tag}] {name} {extra}'[:300])
    ctx = await b.new_context(viewport={'width': vp[0], 'height': vp[1]})
    pg = await ctx.new_page(); pgerr = []; ai = []
    pg.on('pageerror', lambda e: pgerr.append(str(e)))
    async def block(route):
        ai.append(route.request.url[:60]); await route.abort()
    await ctx.route('https://generativelanguage.googleapis.com/**', block)
    await ctx.route('**/*googleapis.com/**generat*', block)
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    if key: await pg.add_init_script("localStorage.setItem('fs-gemini-key','FAKE-E9-KEY')")
    AIC = {}
    await pg.goto(f'http://localhost:{PORT}/index.html')
    await pg.wait_for_selector('.dlg .btns >> text=Bắt đầu vẽ')
    ready = await pg.evaluate('performance.now()'); AIC['tải app'] = len(ai)
    await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); pg.set_default_timeout(30000)
    async def esc_all():
        for _ in range(4):
            if await pg.locator('.ov').count(): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    async def stop():
        await pg.evaluate('(() => { if (playing) stopPlay(); })()')
    async def settle(ms=700):
        await pg.wait_for_timeout(ms); await pg.evaluate('histFlush()')
    async def choose(click_sel, files):   # nút mở hộp chọn tệp của app → chọn tệp (người dùng làm y như vậy)
        async with pg.expect_file_chooser() as fc: await pg.click(click_sel)
        await (await fc.value).set_files(files)

    # ---- 1. dự án, rừng trúc, 2 vai, sân khấu, bộ tiếng, nhạc
    await pg.evaluate('void pszDialog()'); await pg.fill('#pszW', str(w)); await pg.fill('#pszH', str(h))
    await pg.click('.dlg .btns >> text=＋ Tạo dự án'); await pg.wait_for_function(f'W === {w} && H === {h}')
    step(tag, f'Dự án {w}×{h}', 'UI', '📐 Cỡ khác: gõ rộng × cao')
    await pg.evaluate('void bfDialog()'); await pg.click('[data-bfn="3"]'); await pg.click('.dlg .btns >> text=✓ Chèn rừng trúc')
    await pg.wait_for_function('ppRoots().filter(r => r.ob).length >= 3'); await esc_all()
    step(tag, 'Rừng trúc 2.5D, 3 thân trúc', 'UI', 'Menu → Chèn 🎋')
    async def panel(sel):
        await pg.click('[data-tool="puppet"]'); await pg.click('#moreBtn'); await pg.click(sel)
    await panel('#frameStudioControlBtn'); await pg.click('.dlg .btns >> text=Thêm mẫu'); await pg.click('[data-kf="red"]')
    await pg.click('.dlg .btns >> text=Thêm võ sĩ'); await pg.wait_for_function('ppRoots().some(r => r.kit?.o?.fighter)'); await esc_all()
    step(tag, 'Lão = võ sĩ mẫu', 'UI', 'Thêm… → 🎬 Điều khiển cảnh → Thêm mẫu')
    await pg.set_input_files('#imgFile', LAYERS); await pg.wait_for_selector('.ov .ml-row')
    roles = await pg.evaluate('ML.list.map(L => L.role)')
    ok(sorted(r for r in roles if r) == sorted(['head', 'torso', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR']), 'nhập 12 lớp: đủ 10 vai trò xương + khăn, hồ lô', roles)
    await pg.click('.ov:last-child .btns >> text=✓ Thêm vào frame'); await pg.wait_for_function('ppRoots().some(r => !r.ob && !r.kit && lyrParts(r.id).length >= 12)'); await pg.wait_for_timeout(500); await esc_all()
    step(tag, 'Bạch = nhân vật nhập (12 lớp PNG, ngoài bộ mẫu)', 'UI', '🖼 Nhập ảnh nhiều lớp → ✓ Thêm vào frame')
    ids = await pg.evaluate("""(() => { const a = ppRoots().find(r => r.kit?.o?.fighter), b = ppRoots().find(r => !r.ob && !r.kit && lyrParts(r.id).length >= 12);
      a.lname = 'Lão'; b.lname = 'Tiểu Bạch'; const of = (rid, role) => lyrParts(rid).find(p => p.role === role)?.id, nm = (rid, n) => lyrParts(rid).find(p => libNorm(p.name || '').includes(n))?.id;
      return { a: a.id, b: b.id, aR: of(a.id, 'foreR'), bHead: of(b.id, 'head'), scarf: nm(b.id, 'khan'), gourd: nm(b.id, 'ho lo'), trunks: ppRoots().filter(r => r.ob).map(r => r.id) }; })()""")
    ok(ids['scarf'] and ids['gourd'], 'khăn + hồ lô là mảnh riêng của Bạch', (ids['scarf'], ids['gourd']))
    for rid in (ids['a'], ids['b']):
        await pg.evaluate(f"(() => {{ setTool('puppet'); ppSel = '{rid}'; ppSyncBar(); }})()")
        await pg.evaluate("document.querySelector('#swFillBtn').click()"); await pg.wait_for_timeout(500); await esc_all()
    mouths = await pg.evaluate(f"[lyrParts('{ids['a']}').find(p => p.role === 'mouth')?.id, lyrParts('{ids['b']}').find(p => p.role === 'mouth')?.id]")
    ok(all(mouths), 'mỗi người có mảnh Miệng riêng', mouths); ids['ma'], ids['mb'] = mouths
    step(tag, 'Bộ miệng cho 2 vai', 'UI', 'nút 👄 Điền đủ bộ miệng (chọn layer bằng script)')
    # 😀 bộ biểu cảm cố định của từng vai: 📥 Nhập biểu cảm → 🖼 Chọn ảnh… (4 ảnh mỗi vai)
    for rid, files in ((ids['a'], FACES_A), (ids['b'], FACES_B)):
        await pg.evaluate(f"void setImportDialog('{rid}')"); await pg.wait_for_selector('#setImpPick')
        await choose('#setImpPick', files); await pg.wait_for_selector('#setImpList [data-sin="3"]')
        await pg.click('.dlg .btns >> text=✓ Nhập')
        # chờ đủ 4 bộ biểu cảm (máy CI chậm: chờ cố định 0,7 s có lúc chưa xong → thiếu tên)
        await pg.wait_for_function(f"(ppPart('{rid}').sets || []).filter(s => s.k === 'face').length >= 4", timeout=20000); await settle()
    sets = await pg.evaluate(f"(() => {{ const n = rid => (ppPart(rid).sets || []).filter(s => s.k === 'face').map(s => [s.name, s.id]); return {{ a: n('{ids['a']}'), b: n('{ids['b']}') }}; }})()")
    SA, SB = dict(sets['a']), dict(sets['b'])
    ok({'Bình thản', 'Đắc ý', 'Cáu', 'Sửng sốt'} <= set(SA) and {'Bình thản', 'Nghi ngờ', 'Hoảng', 'Sửng sốt'} <= set(SB), 'mỗi vai 4 biểu cảm riêng, đặt tên theo tệp', sets)
    step(tag, 'Bộ biểu cảm cố định: Lão 4, Bạch 4', 'UI', '📥 Nhập biểu cảm → 🖼 Chọn ảnh… (4 ảnh) → ✓ Nhập')
    # đặt 2 người + 3 thân trúc trên sàn (kéo trên khung = script ở đây)
    await pg.evaluate("""(ids => { const st = stgOf(curFrame()), hy = st.hy, ry = st.ry, tall = (ry - hy) * 0.95;
      const feet = (rid, f) => { const P = ppPoseFor0(f); STG_TAG.delete(P); const M = ppMats(P); return stgFoot(rid, M, P); };
      const put = (rid, x, y, tall) => { const f = curFrame(), q = ppQ(f, rid);
        if (tall) { const M = ppMats(ppPoseFor0(f)); let y0 = 1e9, y1 = -1e9; lyrParts(rid).forEach(p => { if (!p.c) return; [[p.ox, p.oy], [p.ox + p.c.width, p.oy + p.c.height]].forEach(([u, v]) => { const g = mApply(M[p.id], u, v); y0 = Math.min(y0, g.y); y1 = Math.max(y1, g.y); }); });
          const s = tall / (y1 - y0); q.sx = (q.sx || 1) * s; q.sy = (q.sy || 1) * s; f.ver++; }
        const ft = feet(rid, f); q.dx = (q.dx || 0) + x - ft.x; q.dy = (q.dy || 0) + y - ft.y; f.ver++; };
      put(ids.a, W * 0.3, ry, tall); put(ids.b, W * 0.6, ry, tall * 0.92);
      put(ids.trunks[0], W * 0.06, ry); put(ids.trunks[1], W * 0.94, ry); put(ids.trunks[2], W * 0.5, hy + (ry - hy) * 0.3);
      scheduleSave(); })""", ids)
    await settle()
    step(tag, 'Đặt 2 người + 3 thân trúc trên sàn', 'script', 'tương đương kéo ⬚ trên khung')
    await pg.evaluate('void stgDialog()'); await pg.wait_for_selector('#stgList')
    for rid in (ids['a'], ids['b']):
        if not await pg.is_checked(f'[data-stgr="{rid}"]'): await pg.check(f'[data-stgr="{rid}"]')
    await pg.click('.dlg .btns >> text=✓ Dùng cho cảnh này'); await settle()
    step(tag, '2 người đứng trên sân khấu (bóng, độ sâu)', 'UI', '🏟 Sân khấu: tích 2 layer')
    await pg.evaluate('void kxDialog()'); await pg.wait_for_selector('#kxBox'); await esc_all()
    step(tag, 'Bộ tiếng của dự án', 'UI', '🔊 Kho tiếng')

    # ======== đoạn 1 (0–5 s): thoại luân phiên, Lão đổi mặt giữa câu
    await pg.evaluate('selectFrame(0)'); await pg.fill('#durIn', '5'); await pg.dispatch_event('#durIn', 'change')
    step(tag, 'Frame đầu dài 5 giây', 'UI', 'ô Thời lượng')
    for f in (VA, VB):
        await pg.evaluate('selectFrame(0)'); await pg.set_input_files('#voiceFile', f); await pg.wait_for_timeout(700)
    ok(await pg.evaluate('voiceClips().length') == 2, 'thêm 2 câu thoại')
    step(tag, '2 câu thoại (WAV)', 'UI', '🎚 ＋ Giọng (ô chọn tệp)')
    await pg.evaluate('void rlDialog()'); await pg.wait_for_selector('.rlRow[data-rl="1"]')
    await pg.select_option('.rlRow[data-rl="0"] select[data-rlk="rid"]', ids['a']); await pg.fill('.rlRow[data-rl="0"] .rlSay', 'Tiểu tử, gậy này đã đợi ngươi ba mươi năm!')
    await pg.select_option('.rlRow[data-rl="1"] select[data-rlk="rid"]', ids['b']); await pg.fill('.rlRow[data-rl="1"] .rlSay', 'Ba mươi năm… lão không đi tìm việc khác à?')
    await pg.click('.dlg .btns >> text=✓ Nhép miệng theo vai'); await pg.wait_for_timeout(1500); await stop(); await settle()
    step(tag, 'Thoại theo vai: Lão nói rồi Bạch nói', 'UI', '🎭 Thoại theo vai')
    async def face(rid, sid, t):   # 😀 chạm tên biểu cảm ở hàng 😀 (tab Tạo dáng) khi đang xem frame lúc t
        await pg.evaluate(f"""(() => {{ const T = frameStartTimes(); let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= {t}) i++; selectFrame(i); setTool('puppet'); ppSel = '{rid}'; ppSyncBar(); }})()""")
        if await pg.evaluate("getComputedStyle(document.getElementById('ppbar')).display === 'none' && !document.getElementById('lyrPanel').hidden"):
            await pg.click('#lyrBtn'); await pg.wait_for_timeout(300)   # màn dọc: bảng bên (Kho/Thuộc tính) che bảng Ghép → đóng như người dùng
        await pg.click(f'#setRow [data-set="{sid}"]')
        await pg.wait_for_function(f"(curFrame().pp || {{}})['{rid}']?.fs === '{sid}'", timeout=15000); await settle(400)
    await face(ids['a'], SA['Bình thản'], 0.05); await face(ids['b'], SB['Nghi ngờ'], 0.05)
    await face(ids['a'], SA['Đắc ý'], 1.25)
    step(tag, 'Lão bắt đầu Bình thản, đổi sang Đắc ý giữa câu (1,25 s); Bạch Nghi ngờ', 'UI', 'hàng 😀 ở tab Tạo dáng: chạm tên biểu cảm')
    await pg.evaluate('selectFrame(0)'); await pg.evaluate('void faDialog()'); await pg.wait_for_selector('#faScope')
    await pg.select_option('[data-fas="0"] select[data-fak="rid"]', ids['a']); await pg.select_option('[data-fas="1"] select[data-fak="rid"]', ids['b']); await pg.select_option('#faScope', 'all'); await pg.click('text=✓ Cho nhìn nhau'); await pg.wait_for_selector('text=Đã cho nhìn nhau'); await settle()
    step(tag, 'Hai người nhìn nhau', 'UI', '👀 Đối mặt, cả phim')
    await pg.evaluate("""(() => { const f = S.frames[0]; f.cam = { z: 1, x: W / 2, y: H / 2, s: { z: 1.8, x: W * 0.86, y: H * 0.45 }, tr: 'smooth', d: 3.2, e: 'inout' }; f.ver++; scheduleSave(); })()""")
    await settle()
    step(tag, 'Lia mở màn: từ cận rừng trúc bên phải ra toàn cảnh 2 người', 'script', 'key camera ở frame 1 (tab 🎥 kéo khung cũng đặt được)')
    await pg.evaluate('selectFrame(0)'); await pg.set_input_files('#musicFile', MUSIC); await pg.wait_for_timeout(800)
    await pg.evaluate("(() => { if (!S.atlOpen) atlToggle && atlToggle(); })()"); await pg.wait_for_timeout(300)
    duck = await pg.evaluate("(() => { const b = document.querySelector('#atlDuck'); if (b && !(S.audio.duck && S.audio.duck.on)) b.click(); return !!(S.audio.duck && S.audio.duck.on); })()")
    ok(duck, 'nhạc nền tự hạ dưới lời thoại (🔉 Tự hạ nhạc)')
    step(tag, 'Nhạc nền + tự hạ nhạc khi có lời', 'UI', '🎚 ＋ Nhạc, 🔉 Tự hạ nhạc')
    s1 = await pg.evaluate('S.frames.length')

    # ======== đoạn 2 (5–10 s): rút gậy, bước, quét, đỡ
    await pg.evaluate('selectFrame(S.frames.length - 1)')
    await pg.evaluate("sdOpen('kho')"); await pg.click('[data-libtab="asset"]'); await pg.fill('#libQ', 'gay'); await pg.wait_for_timeout(500)
    card = pg.locator('.libCard[data-id="asset:prop:staff"] .libUse').first
    if await card.count(): await card.click(); await pg.wait_for_function("ppRoots().some(r => r.prop && r.prop.k === 'staff')", timeout=15000); how = 'UI'
    else: await pg.evaluate("void assetToLayer('prop', 'staff')"); await pg.wait_for_function("ppRoots().some(r => r.prop && r.prop.k === 'staff')", timeout=15000); how = 'script'
    await esc_all()
    ids['st'] = await pg.evaluate("ppRoots().find(r => r.prop && r.prop.k === 'staff')?.id")
    ok(bool(ids['st']), 'có layer gậy'); step(tag, 'Thêm gậy', how, 'Kho → Hình → tìm "gay" → chạm thẻ 🗡')
    await pg.evaluate("S.frames.forEach(f => ppOffEdit(f, off => { off[%s] = 0; }))" % json.dumps(ids['st']))
    step(tag, 'Gậy hiện ở mọi frame', 'script', 'như 📍 Hiện ở… → mọi frame')
    async def kc_open(rid, at='S.frames.length - 1'):
        await pg.evaluate(f'selectFrame({at})'); await pg.evaluate(f"void kcDialog('{rid}')"); await pg.wait_for_selector('#kcPrev')
    await kc_open(ids['a'], 0); await pg.click('[data-kca="back"]'); await pg.wait_for_timeout(600); await stop(); await settle()
    await kc_open(ids['a']); await pg.click(f'[data-kca="draw"][data-kch="{ids["aR"]}"]'); await pg.wait_for_timeout(800); await stop(); await settle()
    step(tag, 'Gậy đeo lưng từ frame 1, rút ra tay phải đầu đoạn 2', 'UI', '🕊 Khinh công… → 🎒 Đeo lưng, ✋ Rút ra tay phải')
    await pg.evaluate(f"void wtDialog('{ids['st']}')"); await pg.wait_for_selector('#wtCv'); await pg.click('.dlg .btns >> text=✓ Xong'); await settle()
    ok(await pg.evaluate(f"wtOn(ppPart('{ids['st']}'))"), 'vệt gậy bật'); step(tag, 'Vệt gậy', 'UI', '⚔ Vệt gậy (Thuộc tính → Layer)')
    async def fight(atk, re):
        await pg.evaluate("(() => { selectFrame(S.frames.length - 1); setTool('puppet'); })()")
        await pg.evaluate('void fcDialog()'); await pg.wait_for_selector('#fcBeats')
        await pg.select_option('#fcA', ids['a']); await pg.select_option('#fcB', ids['b'])
        while await pg.locator('[data-fcdel]').count() > 1: await pg.click('[data-fcdel="1"]')
        await pg.select_option('.fcBeat[data-fci="0"] [data-fck="by"]', 'a'); await pg.select_option('.fcBeat[data-fci="0"] [data-fck="atk"]', atk)
        await pg.select_option('.fcBeat[data-fci="0"] [data-fck="re"]', re)
        for c in ('#fcLock', '#fcFx'): await pg.check(c)
        await pg.uncheck('#fcDuo')
        await pg.click('.dlg .btns >> text=✓ Tạo trận đánh'); await pg.wait_for_timeout(1500); await stop(); await settle()
        return await pg.evaluate('({ ev: FC_OUT.events.map(e => ({ kind: e.kind, frameId: e.frameId, t: e.targetId })), steps: FC_OUT.steps.filter(s => s.side === "in").length })')
    ev2 = await fight('sweep', 'block')
    print('fight', ev2)
    step(tag, 'Lão bước tới, quét gậy, Bạch đỡ', 'UI', '🥋 Đánh nhau…: 🥢 Quét gậy → 🛡 Đỡ, ☑ Căn điểm chạm, ☑ Rung + tiếng')
    s2 = await pg.evaluate('S.frames.length')

    # ======== đoạn 3 (10–15 s): Lão nhảy qua đầu sang bên kia, quay mặt lại; Bạch nhảy tránh
    async def jump(rid, dx, H, n):
        await kc_open(rid)
        land = await pg.evaluate(f"(() => {{ const a = kcFoot(curFrame(), '{rid}'); return {{ x: Math.max(W * 0.12, Math.min(W * 0.88, a.x + W * {dx})), y: a.y }}; }})()")
        bb = await pg.locator('#kcPrev').bounding_box()
        await pg.mouse.click(bb['x'] + land['x'] / w * bb['width'], bb['y'] + land['y'] / h * bb['height'])
        await pg.fill('#kcH', str(H)); await pg.fill('#kcN', str(n)); await pg.click('.dlg .btns >> text=🕊 Nhảy'); await pg.wait_for_timeout(1000); await stop(); await settle()
        return land
    landA = await jump(ids['a'], 0.55 if w > h else 0.4, 0.7, 8)   # màn dọc hẹp: đáp gần hơn để tay phóng chưởng còn ở TRONG cây trúc bên phải
    step(tag, 'Lão nhảy qua đầu Bạch, đáp bên phải (đổi bên)', 'UI', '🕊 Khinh công…: chạm chỗ đáp, Cao 0,7, 8 hình bay')
    await pg.evaluate('selectFrame(S.frames.length - 1)'); await pg.evaluate('void faDialog()'); await pg.wait_for_selector('#faScope')
    await pg.select_option('[data-fas="0"] select[data-fak="rid"]', ids['a']); await pg.select_option('[data-fas="1"] select[data-fak="rid"]', ids['b']); await pg.select_option('#faScope', 'all'); await pg.click('text=✓ Cho nhìn nhau'); await pg.wait_for_selector('text=Đã cho nhìn nhau'); await settle()
    step(tag, 'Sau khi đổi bên, hai người tự quay lại nhìn nhau', 'UI', '👀 Đối mặt, cả phim')
    sA = await pg.evaluate('S.frames.length')
    landB = await jump(ids['b'], -0.1, 0.95, 10)
    step(tag, 'Bạch bật nhảy tránh, đáp lùi', 'UI', '🕊 Khinh công…: Cao 0,95, 10 hình bay')
    sB = await pg.evaluate('S.frames.length')
    # ======== đoạn 4 (15–20 s) + 5 (20–24 s): thêm thời gian, căn mỗi đoạn đúng mốc
    await pg.evaluate('selectFrame(S.frames.length - 1)')
    for _ in range(6): await pg.evaluate('lgAddSecond()'); await pg.wait_for_timeout(150)
    await settle(); step(tag, 'Thêm 6 giây cuối (thu thế, cận mặt, câu chốt)', 'script', 'Dòng layer → ＋ 1 giây (6 lần)')
    s5 = await pg.evaluate('S.frames.length')
    # mốc đáp của Bạch = đầu đoạn 4: frame đầu tiên sau đỉnh nhảy mà chân về sàn
    landIdx = await pg.evaluate(f"""(() => {{ const hs = []; for (let i = {sA}; i < {sB}; i++) {{ const P = ppPoseFor(S.frames[i]), M = ppMats(P), e = STG_ON.get(M)?.get('{ids['b']}'); hs.push(e ? e.h : 0); }}
      const top = hs.indexOf(Math.max(...hs)); let k = top; while (k < hs.length && hs[k] > 0.5) k++; return {sA} + k; }})()""")
    async def fit(a, b, ms):
        await pg.evaluate(f"""(() => {{ const F = S.frames.slice({a}, {b}), tot = F.reduce((s, f) => s + f.dur, 0); let acc = 0, prev = 0;
          F.forEach((f, k) => {{ acc += f.dur; const e = k === F.length - 1 ? {ms} : Math.round(acc / tot * {ms}); f.dur = Math.max(1, e - prev); prev = e; }}); scheduleSave(); }})()""")
        await settle()
    s4 = await pg.evaluate(f'Math.min({s5} - 6, {landIdx} + 12)')   # 12 hình sau khi chạm sàn (đáp + đứng lên) rồi thu thế
    nA = await pg.evaluate(f"S.frames.slice({s4}, {s5}).length")
    s45 = s4 + round(nA * 5 / 9)
    await fit(s1, s2, 5000); await fit(s2, landIdx, 5000); await fit(landIdx, s45, 5000); await fit(s45, s5, 4000)
    total = await pg.evaluate('frameStartTimes().at(-1)')
    B = await pg.evaluate('frameStartTimes()')
    bounds = [0, B[s1], B[s2], B[landIdx], B[s45], total]
    ok(all(abs(bounds[k] - SEG[k]) < 1e-6 for k in range(6)), 'phim 24 giây, đoạn 0–5–10–15–20–24', bounds)
    step(tag, 'Căn đoạn đúng mốc 5 / 10 / 15 / 20 / 24 s', 'script', 'chia lại thời lượng frame theo tỉ lệ (ô Thời lượng / 📋 Bảng thời gian làm tay được)')
    # 🔮 chưởng: phóng sao cho tới chỗ Bạch đúng lúc Bạch lên cao nhất (Bạch = Né)
    pk = await pg.evaluate(f"""(() => {{ const T = frameStartTimes(); let best = -1, bi = {sA}; for (let i = {sA}; i < {landIdx}; i++) {{ const P = ppPoseFor(S.frames[i]), M = ppMats(P), e = STG_ON.get(M)?.get('{ids['b']}'); if (e && e.h > best) {{ best = e.h; bi = i; }} }}
      const fa = kcFoot(S.frames[bi], '{ids['a']}'), fb = kcFoot(S.frames[bi], '{ids['b']}'), fly = Math.abs(fa.x - fb.x) / W;   // chưởng bay W mỗi giây
      const t = T[bi] - fly; let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t) i++; return {{ peak: bi, launch: Math.max({s2}, i) }}; }})()""")
    await pg.evaluate(f"selectFrame({pk['launch']})")
    await pg.evaluate(f"void zcDialog('{ids['a']}')"); await pg.wait_for_selector('#zcPierce')
    await pg.click(f'[data-zcr-{ids["b"]}="dodge"]'); await pg.click('[data-zcd="-1"]'); await pg.click('[data-zcs="R"]')
    await pg.click('.dlg .btns >> text=🔮 Phóng'); await pg.wait_for_timeout(1500); await stop(); await settle()
    step(tag, 'Lão tung chưởng về phía Bạch đang nhảy, chưởng làm gãy trúc phía sau', 'UI', '🔮 Phóng chưởng: Tay phải, ← Phía trái, Bạch = Né')
    # 🍂 lá: 1 layer từ ảnh PNG, 13 lá, chưởng bay qua thì cuốn
    await pg.evaluate('void emDialog()')
    async with pg.expect_file_chooser() as fc: await pg.click('.dlg .btns >> text=🖼 Ảnh PNG…')
    await (await fc.value).set_files(LEAF); await pg.wait_for_selector('#emN')
    await pg.fill('#emN', '13'); await pg.dispatch_event('#emN', 'input')
    if not await pg.is_checked('#emZc'): await pg.check('#emZc')
    await pg.click('.dlg .btns >> text=✓ Xong'); await settle()
    ids['leaf'] = await pg.evaluate("ppRoots().find(r => r.em)?.id")
    ok(bool(ids['leaf']) and await pg.evaluate(f"ppPart('{ids['leaf']}').em.n") == 13, '13 lá trên 1 layer')
    step(tag, '13 lá rơi, chưởng bay qua thì cuốn lá', 'UI', 'Menu → Chèn 🍂 Hạt từ hình → 🖼 Ảnh PNG…, Số lượng 13, ☑ Chưởng cuốn hạt')
    # 🎐 khăn + hồ lô đi trễ sau thân
    await pg.evaluate(f"void folDialog('{ids['b']}')"); await pg.wait_for_selector('#folAuto')
    await pg.click('#folAuto')
    if not await pg.is_checked('#folOn'): await pg.check('#folOn')
    await pg.click('.dlg .btns >> text=✓ Áp dụng'); await settle()
    fols = await pg.evaluate(f"[ppPart('{ids['scarf']}').fol || null, ppPart('{ids['gourd']}').fol || null]")
    ok(all(fols), 'khăn + hồ lô có chuyển động phụ (tự nhận theo tên)', fols)
    step(tag, 'Khăn + hồ lô của Bạch có độ trễ', 'UI', '🎐 Chuyển động phụ → 🪄 Tự nhận theo tên mảnh → ✓ Áp dụng')
    # ======== đoạn 5 (20–24 s): cận mặt Bạch sửng sốt, Lão nói câu chốt, về toàn cảnh
    await face(ids['b'], SB['Sửng sốt'], 20.02)
    step(tag, 'Bạch sửng sốt từ 20 s', 'UI', 'hàng 😀: chạm Sửng sốt')
    await pg.evaluate(f"""(() => {{ const T = frameStartTimes(), at = t => {{ let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t + 1e-9) i++; return i; }};
      const i0 = at(20), i1 = at(22.6), f = S.frames[i0], P = ppPoseFor0(f), M = ppMats(P), hd = ppPart('{ids['bHead']}'), c = mApply(M[hd.id], hd.ox + hd.c.width / 2, hd.oy + hd.c.height / 2);
      f.cam = camClamp({{ z: 2.4, x: c.x, y: c.y, tr: 'smooth', d: 0.35, e: 'out' }}); f.ver++;
      const g = S.frames[i1]; g.cam = {{ z: 1, x: W / 2, y: H / 2, tr: 'smooth', d: 1.1, e: 'inout' }}; g.ver++; scheduleSave(); window._e9cam = [i0, i1]; }})()""")
    await settle()
    step(tag, 'Máy cận mặt Bạch ở 20 s, về toàn cảnh từ 22,6 s', 'script', 'key camera (tab 🎥 làm tay được)')
    await pg.evaluate("(() => { const T = frameStartTimes(); let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= 20) i++; selectFrame(i); })()")
    await pg.set_input_files('#voiceFile', VC); await pg.wait_for_timeout(700)
    ok(await pg.evaluate('voiceClips().length') == 3, 'thêm câu chốt')
    await pg.evaluate('void rlDialog()'); await pg.wait_for_selector('.rlRow[data-rl="2"]')
    await pg.select_option('.rlRow[data-rl="2"] select[data-rlk="rid"]', ids['a']); await pg.fill('.rlRow[data-rl="2"] .rlSay', 'Thôi… để mai đánh tiếp, lão quên uống thuốc.')
    await pg.click('.dlg .btns >> text=✓ Nhép miệng theo vai'); await pg.wait_for_timeout(1500); await stop(); await settle()
    step(tag, 'Câu chốt của Lão', 'UI', '🎚 ＋ Giọng + 🎭 Thoại theo vai')
    total = await pg.evaluate('frameStartTimes().at(-1)')
    ok(abs(total - 24) < 1e-6, 'phim vẫn dài đúng 24 giây', total)
    AIC['dựng bằng giao diện'] = len(ai)

    # ======== kiểm tra từng đoạn
    J = dict(ids=ids, s1=s1, s2=s2, sA=sA, land=landIdx, SA=SA, SB=SB)
    CHECK = """(async J => { const { ids } = J, T = frameStartTimes(), at = t => { let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t + 1e-9) i++; return i; };
      const fid = id => S.frames.findIndex(f => f.id === id), tOf = (id, dt) => T[fid(id)] + (dt || 0), out = {};
      const mv = (mid, a, b) => S.frames.map((f, i) => ({ c: (T[i] + T[i + 1]) / 2, v: f.lip && f.lip.m ? f.lip.m[mid] : null })).filter(o => o.c > a && o.c < b).map(o => o.v);
      const talk = v => v && v !== 'closed';
      out.aTalkBefore = mv(ids.ma, 0.35, 1.2).some(talk); out.mvA = mv(ids.ma, 0.2, 2.5).join(','); out.aTalkAfter = mv(ids.ma, 1.3, 2.3).some(talk);
      out.bQuietWhileA = mv(ids.mb, 0.35, 2.3).every(v => !talk(v)); out.bTalk = mv(ids.mb, 2.9, 4.5).some(talk); out.aQuietWhileB = mv(ids.ma, 2.9, 4.5).every(v => !talk(v));
      const fs = (rid, t) => { const i = at(t); for (let k = i; k >= 0; k--) { const q = S.frames[k].pp && S.frames[k].pp[rid]; if (q && q.fs) return q.fs; } return null; };
      out.faceA = [fs(ids.a, 0.5), fs(ids.a, 1.6)]; out.faceB = [fs(ids.b, 0.5), fs(ids.b, 21)];
      const look = i => { const P = ppPoseFor0(S.frames[i]); return [faLook(P, ids.a, faCfg(ids.a)), faLook(P, ids.b, faCfg(ids.b))]; };
      const foot = (rid, i) => { const P = ppPoseFor(S.frames[i]), M = ppMats(P), d = STG_ON.get(M), e = d && d.get(rid); return e ? { x: e.x, y: e.y, h: e.h } : null; };
      out.look0 = look(0); out.lookSwap = look(J.sA); out.lookEnd = look(S.frames.length - 1);
      out.x0 = [foot(ids.a, 0).x, foot(ids.b, 0).x]; out.xSwap = [foot(ids.a, J.sA).x, foot(ids.b, J.sA).x];
      // nhìn đổi bao nhiêu lần theo thời gian (vượt nhau 1 lần = đổi 1 lần)
      let flips = 0; for (let i = 1; i < S.frames.length; i++) if (look(i)[0] !== look(i - 1)[0]) flips++; out.flipsA = flips;
      out.cam0 = camAt(0, 0); out.cam5 = camAt(at(4.9), 4.9 - T[at(4.9)]);
      out.zd = ppRoots().filter(r => r.zd).map(r => r.zd);
      const fa = []; for (let i = 0; i < J.s1; i++) fa.push(foot(ids.a, i)); out.aFootDrift1 = Math.max(...fa.map(e => Math.hypot(e.x - fa[0].x, e.y - fa[0].y)));
      const shadow = (rid, i) => { const f = S.frames[i], P = ppPoseFor(f), M = ppMats(P), c = makeCanvas(), cx = c.getContext('2d'); stgShadow(cx, rid, M, P, f.lip); const g = STG_ON.get(M), e = g.get(rid); const fl = stgInv(stgOf(f), e.x, e.y); const d = cx.getImageData(Math.round(e.x) - 4, Math.round(e.y) - 2, 8, 8).data; let a = 0; for (let k = 3; k < d.length; k += 4) a = Math.max(a, d[k]); return a; };
      out.shadow1 = shadow(ids.a, 0);
      const sfx = (S.audio.sfx || []).map(c => ({ k: c.kx || c.kind, t: tOf(c.frameId, c.dt), x: c.x, y: c.y }));
      out.sfx = sfx.map(c => [c.k, +c.t.toFixed(3)]); const blk = sfx.filter(c => c.k === 'block'); out.block = blk.map(c => +c.t.toFixed(3)); out.hit = sfx.filter(c => c.k === 'hit').map(c => +c.t.toFixed(3));
      const kb = blk[0];
      if (kb) { const i = at(kb.t + 1e-4); out.blockPt = [kb.x, kb.y]; out.heldAtBlock = (kcHolder(S.frames[i], ids.st) || {}).id === ids.aR;
        const st = ppPart(ids.st), P = ppPoseFor(S.frames[i]), M = ppMats(P), tip = mApply(M[ids.st], st.ox + st.wt.b[0] * st.c.width, st.oy + st.wt.b[1] * st.c.height);
        const g = mApply(M[ids.st], st.ox + st.prop.g.x * st.c.width, st.oy + st.prop.g.y * st.c.height), vx = tip.x - g.x, vy = tip.y - g.y, L2 = vx * vx + vy * vy || 1;
        const u = Math.max(0, Math.min(1, ((kb.x - g.x) * vx + (kb.y - g.y) * vy) / L2)); out.shaftU = u; out.offShaft = Math.hypot(g.x + vx * u - kb.x, g.y + vy * u - kb.y);
        const sm = wtSamples(st, T[i], M, P, i); out.trailN = sm ? sm.length : 0;
        // tia lửa (kxDraw) + rung đọc cùng clip: cùng mốc với tiếng
        out.shakeAtBlock = !!(S.frames[i].shake || S.frames[Math.max(0, i - 1)].shake); }
      // đoạn 3: chưởng; thử lại với Bạch = Trúng: chưởng vẫn không chạm người (né thật, không xuyên qua)
      const zr = ppPart(ids.a).zc || [], z = zr[0]; out.zcN = zr.length;
      const zc = zcEvents(); out.zc = zc.map(e => [e.kind, +(tOf(e.frameId, e.offsetMs / 1000)).toFixed(3), e.targetId]);
      if (z) { const P = zcPath(ids.a, z); out.zcFrom = P && [P.t0, P.from.X]; const r = zcSolveRaw(ids.a, { ...z, re: { [ids.b]: 'hit' } }, S.pp.parts.filter(p => p.brk && p.brk.src === z.id));
        out.wouldHitB = r ? r.ev.filter(e => e.targetId === ids.b).map(e => [e.kind, +e.tau.toFixed(3)]) : null;
        // khoảng cách gần nhất từ quả chưởng tới hình Bạch, lấy mẫu 1/120 s
        let dmin = 1e9; if (P) for (let tau = 0; tau <= P.dur; tau += 1 / 120) { const S1 = zcPose(P.t0 + tau), st = stgOf(S1.f); if (!st) continue; const a = zcAt(P, tau / P.dur), q = stgProj(st, a.X, a.Z, a.H), bx = zcBox(ids.b, S1.M, S1.pose); if (!bx) continue;
          const dx = Math.max(bx[0] - q.x, 0, q.x - bx[2]), dy = Math.max(bx[1] - q.y, 0, q.y - bx[3]); dmin = Math.min(dmin, Math.hypot(dx, dy)); }
        out.zcClear = dmin; }
      const brk = S.pp.parts.filter(p => p.brk).map(p => ({ id: p.id, t: +tOf(p.brk.at, (p.brk.ms || 0) / 1000).toFixed(3) })); out.brk = brk; { const P = z && zcPath(ids.a, z); out.zdbg = P ? { P, objs: bfObjects(S.frames[at(P.t0)], P.t0).map(o => [o.id, o.name, o.hb.map(Math.round), o.Z == null ? null : +o.Z.toFixed(1)]) } : null; }
      // đoạn 4: Bạch đáp (bụi ở chân), bóng ở sàn khi bay, khăn + hồ lô trễ sau thân
      const fb = []; for (let i = J.sA; i < J.land + 6; i++) fb.push([+(T[i]).toFixed(3), foot(ids.b, i), i]);
      out.bAir = fb.filter(([, e]) => e && e.h > 2).length; out.bTop = Math.max(...fb.map(([, e]) => e ? e.h : 0));
      const air = fb.filter(([, e]) => e && e.h > 5).sort((p, q) => q[1].h - p[1].h)[0]; out.shadowAir = air ? shadow(ids.b, air[2]) : 0;
      const sx = sxEvents(); out.sx = sx.map(e => [e.k, +e.t.toFixed(3), e.rid || e.actorId || '']);
      const lands = sx.filter(e => e.k === 'land' && e.t > 14 && e.t < 16.5); out.landDust = lands.map(e => [+e.t.toFixed(3), e.x != null ? Math.round(e.x) : null]);
      out.landFoot = (() => { const i = J.land, e = foot(ids.b, i); return e ? [Math.round(e.x), Math.round(e.y)] : null; })();
      const off = (id, t) => { folMemo = null; const i = at(t), o = folOffsets({ i, tIn: t - T[i] }); return o && o[id] || 0; };
      out.fol = [15.05, 15.25, 15.5, 16, 17, 19.5].map(t => [t, +off(ids.scarf, t).toFixed(2), +off(ids.gourd, t).toFixed(2)]);
      // lá: cùng seed + mốc = cùng chỗ (tua 2 lần), chưởng làm lá dời
      const lp = ppPart(ids.leaf), A1 = JSON.stringify(emParts(lp, 12.0).slice(0, 5)), A2 = JSON.stringify(emParts(lp, 12.0).slice(0, 5)); out.leafSame = A1 === A2;
      out.leafPush = (() => { const eo = lp.em, e0 = { ...eo, n: Math.max(eo.n || 0, 80) };   /* many leaves + several seeds: the random seed must not decide whether one is near the blast */ const zp = z && zcPath(ids.a, z), ts = zp ? [0.1, 0.2, 0.35, 0.5, 0.75, 1].map(u => zp.t0 + u * zp.dur) : [12.6]; let m = 0; for (const sd of [eo.seed, 11, 222, 3333, 4444]) for (const tz of ts) { const e1 = { ...e0, seed: sd }; lp.em = { ...e1, zc: 0 }; const a = emParts(lp, tz); lp.em = e1; const b = emParts(lp, tz); for (let k = 0; k < Math.min(a.length, b.length); k++) m = Math.max(m, Math.hypot(a[k].x - b[k].x, a[k].y - b[k].y)); } lp.em = eo; return m; })();
      out.leafDbg = (() => { const zp = z && zcPath(ids.a, z), bl = emBlasts().map(b => ({ t0: +b.t0.toFixed(2), n: b.pts.length, a: b.pts[0] && [Math.round(b.pts[0].x), Math.round(b.pts[0].y)], e: b.pts.length && [Math.round(b.pts[b.pts.length - 1].x), Math.round(b.pts[b.pts.length - 1].y), +b.pts[b.pts.length - 1].t.toFixed(2)] })), tz = zp ? zp.t0 + 0.3 * zp.dur : 12.6;
        return { zp: zp && { t0: +zp.t0.toFixed(2), dur: +zp.dur.toFixed(2) }, em: lp.em, bl, leaves: emParts(lp, tz).map(q => [Math.round(q.x), Math.round(q.y)]) }; })();
      // đoạn 5: cận mặt rồi về toàn cảnh, trúc vẫn gãy, câu chốt
      out.cam20 = camAt(at(20.6), 20.6 - T[at(20.6)]); const iL = S.frames.length - 1; out.camEnd = camAt(iL, S.frames[iL].dur / 1000 - 0.01);
      out.aTalkEnd = mv(ids.ma, 20.95, 22.3).some(talk); out.bQuietEnd = mv(ids.mb, 20.95, 22.3).every(v => !talk(v));
      out.brokenEnd = brk.length ? bkState(ppPart(brk[0].id), T[iL] + S.frames[iL].dur / 1000 - 0.01) : null;
      out.scenes = sceneList().length; out.poses = new Set(S.frames.map(f => JSON.stringify(f.pp))).size; out.n = S.frames.length;
      out.duck = !!(S.audio.duck && S.audio.duck.on); out.music = musicClips().length;
      return out; })"""
    chk = await pg.evaluate(CHECK, J)
    print('checks', json.dumps(chk, ensure_ascii=False)[:4000])
    ok(chk['aTalkBefore'] and chk['aTalkAfter'], 'đoạn 1: Lão vẫn nói tiếp sau khi đổi mặt giữa câu', (chk['aTalkBefore'], chk['aTalkAfter']))
    ok(chk['faceA'] == [SA['Bình thản'], SA['Đắc ý']], 'đoạn 1: Lão Bình thản → Đắc ý giữa câu', chk['faceA'])
    ok(chk['bQuietWhileA'] and chk['bTalk'] and chk['aQuietWhileB'], 'đoạn 1: nói luân phiên, ai nói người đó mở miệng')
    ok(chk['look0'][0] == -chk['look0'][1] and chk['look0'][0] != 0, 'đoạn 1: hai người nhìn nhau', chk['look0'])
    ok(abs(chk['cam0']['z'] - chk['cam5']['z']) > 0.3 and abs(chk['cam0']['x'] - chk['cam5']['x']) > w * 0.1, 'đoạn 1: máy lia qua rừng', (chk['cam0'], chk['cam5']))
    ok(len(set(chk['zd'])) >= 2, 'đoạn 1: lớp xa / gần khác độ sâu (thị sai)', chk['zd'])
    ok(chk['aFootDrift1'] <= 2, 'đoạn 1: chân trụ Lão đứng yên lúc nói', round(chk['aFootDrift1'], 2))
    ok(chk['shadow1'] > 10, 'đoạn 1: có bóng dưới chân', chk['shadow1'])
    ok(len(chk['block']) == 1 and 5 <= chk['block'][0] <= 10, 'đoạn 2: đúng 1 tiếng đỡ trong 5–10 s', chk['block'])
    ok(chk.get('heldAtBlock'), 'đoạn 2: gậy trong tay phải lúc đỡ')
    ok(chk.get('offShaft', 99) <= 3 and chk.get('shaftU', 0) >= 0.5, 'đoạn 2: tiếng + tia lửa ở điểm chạm trên nửa ngoài cây gậy', (chk.get('offShaft'), chk.get('shaftU')))
    ok(chk.get('trailN', 0) >= 3, 'đoạn 2: vệt gậy lúc quét', chk.get('trailN'))
    ok(chk['x0'][0] < chk['x0'][1] and chk['xSwap'][0] > chk['xSwap'][1], 'đoạn 3: hai người đổi bên', (chk['x0'], chk['xSwap']))
    ok(chk['lookSwap'][0] == -chk['look0'][0] and chk['lookSwap'][1] == -chk['look0'][1], 'đoạn 3: sau khi đổi bên tự quay lại nhìn nhau', chk['lookSwap'])
    ok(chk['flipsA'] <= 2, 'đoạn 3: Lão đổi hướng ít lần (không lật qua lật lại)', chk['flipsA'])
    ok(chk.get('zcN') == 1 and chk.get('wouldHitB') == [], 'đoạn 3: chưởng không chạm Bạch (thử lại với Bạch = Trúng vẫn không trúng)', (chk.get('wouldHitB'), chk.get('zcClear')))
    ok(len(chk['brk']) == 1 and 10 <= chk['brk'][0]['t'] <= 16 and chk['brk'][0]['id'] == ids['trunks'][0], 'đoạn 3: chưởng làm gãy đúng 1 cây trúc phía sau', [chk['brk'], ids['trunks'], chk.get('zdbg')])
    ok(not chk['hit'], 'cả phim: không có tiếng trúng người', chk['hit'])
    ok(chk['bAir'] >= 5 and chk['bTop'] > 20, 'đoạn 3: Bạch lên không', (chk['bAir'], chk['bTop']))
    ok(chk['shadowAir'] > 10, 'đoạn 3–4: bóng ở sàn lúc Bạch bay', chk['shadowAir'])
    ok(len(chk['landDust']) >= 1, 'đoạn 4: bụi lúc Bạch đáp (khoảng 15 s)', (chk['landDust'], chk['landFoot']))
    fl = chk['fol']; moving = [abs(s) + abs(g) for _, s, g in fl[:3]]; rest = abs(fl[-1][1]) + abs(fl[-1][2])
    ok(max(moving) > 1 and rest < max(moving) * 0.5, 'đoạn 4: khăn + hồ lô lệch trễ khi đáp rồi về chỗ nghỉ', fl)
    ok(chk['leafSame'] and chk['leafPush'] > 1, 'đoạn 3–4: lá cùng seed cùng chỗ, chưởng cuốn lá', [chk['leafPush'], chk.get('leafDbg')])
    ok(chk['faceB'][1] == SB['Sửng sốt'] and chk['cam20']['z'] > 1.8, 'đoạn 5: cận mặt Bạch sửng sốt', (chk['faceB'], chk['cam20']))
    ok(chk['aTalkEnd'] and chk['bQuietEnd'], 'đoạn 5: Lão nói câu chốt, Bạch im')
    ok(abs(chk['camEnd']['z'] - 1) < 0.02, 'đoạn 5: máy về toàn cảnh', chk['camEnd'])
    ok(chk['brokenEnd'] is not None, 'đoạn 5: cây vẫn gãy ở cuối phim', chk['brokenEnd'])
    ok(chk['duck'] and chk['music'] >= 1, 'nhạc nền tự hạ dưới lời')
    ok(chk['scenes'] == 1, '1 cảnh: hiệu ứng không bị kéo sang cảnh khác')
    ok(chk['poses'] > 30, 'nhiều tư thế khác nhau', chk['poses'])
    await pg.evaluate('selectFrame(0)'); await pg.wait_for_timeout(300)
    await pg.screenshot(path=os.path.join(EV, f'giao-dien-{tag}.png'))
    AIC['kiểm tra'] = len(ai)

    # ======== ZIP: lưu, mở lại thành dự án khác
    SNAP = """() => ({ ids: S.frames.map(f => f.id), dur: S.frames.map(f => f.dur), cam: S.frames.map(f => f.cam || null),
          sfx: (S.audio.sfx || []).map(c => [c.frameId, c.kx || c.kind, c.dt, c.x ?? null]), voices: voiceClips().map(c => [c.rid || '', c.frameId]),
          parts: S.pp.parts.map(p => [p.id, p.role || '', p.zc || null, p.brk || null, p.wt || null, p.em || null, p.fol || null, (p.sets || []).map(s => s.id)]),
          faces: S.frames.map(f => JSON.stringify(Object.fromEntries(Object.entries(f.pp || {}).filter(([k, q]) => q && q.fs).map(([k, q]) => [k, q.fs])))),
          kit: JSON.stringify({ ...(S.audio.kit || {}), files: ((S.audio.kit || {}).files || []).map(f => f.id) }) })"""
    before = await pg.evaluate(SNAP); old = await pg.evaluate('curProjId')
    await pg.evaluate("""() => { window._e9MakeZip = makeZip; makeZip = files => { window._e9Zip = window._e9MakeZip(files); return window._e9Zip; }; exportZip(); }""")
    await pg.wait_for_selector('.dlg:has-text("Xuất xong")', timeout=60000); await pg.click('.dlg .btns >> text=Đóng')
    data = await pg.evaluate("""async () => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1]); r.onerror = rej; r.readAsDataURL(window._e9Zip); })""")
    open(os.path.join(EV, f'vl-e9-{tag}.zip'), 'wb').write(base64.b64decode(data))
    step(tag, 'Xuất ZIP', 'UI', 'Menu → Tệp → 💾 Xuất ZIP (bắt tệp bằng script)')
    tz = time.time()
    await pg.evaluate("""async () => importZip(new File([window._e9Zip], 'e9.zip', { type: 'application/zip' }))""")
    await pg.wait_for_function('typeof curProjId !== "undefined"'); first = await pg.evaluate("""async () => { const t = performance.now(); render(); await new Promise(r => requestAnimationFrame(r)); return performance.now() - t; }""")
    t_open = time.time() - tz
    step(tag, 'Mở lại ZIP thành dự án mới', 'script', 'importZip = 📁 Dự án → Nhập ZIP / kéo thả')
    after = await pg.evaluate(SNAP)
    ok(await pg.evaluate('curProjId') != old, 'mở ZIP = dự án mới')
    for k in before: ok(before[k] == after[k], f'ZIP giữ nguyên: {k}')
    AIC['ZIP'] = len(ai)

    # ======== 4 mốc trước/sau (đối mặt 1,5 s · va chạm · đỉnh nhảy · tiếp đất), rồi thay riêng 3 thứ
    kb = chk['block'][0] if chk['block'] else 7.5
    tPeak = await pg.evaluate(f"frameStartTimes()[{pk['peak']}] + 0.01"); tLand = await pg.evaluate(f"frameStartTimes()[{landIdx}] + 0.02")
    MOMENTS = [('doi-mat', 1.5), ('va-cham', kb + 0.01), ('nhay', tPeak), ('tiep-dat', tLand), ('can-mat', 20.3)]   # ngay sau mốc biểu cảm 20,02 s (cùng câu, trước mốc đổi kế tiếp)
    SHOT = """async ts => { await fontsReady(); const T = frameStartTimes(), out = [];
      for (const t of ts) { let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t + 1e-9) i++; for (let k = Math.max(0, i - 2); k <= Math.min(S.frames.length - 1, i + 1); k++) { await ensureLoaded(S.frames[k]); await ensureLoaded(bgOf(S.frames[k])); }
        const c = makeCanvas(W, H), cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H);
        const live = ppSmoothOn(), f = S.frames[i], bg = bgOf(f), base = makeCanvas(); drawFrameBase(base.getContext('2d'), f, bg, live);
        drawFrameFx(cx, i, base, t, t - T[i], null, live ? ppLiveOver(i, t - T[i], false) : null); out.push(c.toDataURL('image/jpeg', 0.85)); } return out; }"""
    async def shots(): return await pg.evaluate(SHOT, [t for _, t in MOMENTS])
    pre = await shots()
    DIAG = f"""(() => {{ const t = 20.3, T = frameStartTimes(); let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= t) i++; const tIn = t - T[i], live = ppSmoothOn();
      const P = live ? ppPoseAt(i, tIn) : ppPoseFor0(S.frames[i]), h = ppPart('{ids['bHead']}'), cam = camAt(i, tIn), M = ppMats(P), hp = M[h.id] ? mApply(M[h.id], h.px, h.py) : null, im = ppImg(h, P[h.id]), corners = M[h.id] ? [[im.x,im.y],[im.x+im.c.width,im.y],[im.x,im.y+im.c.height],[im.x+im.c.width,im.y+im.c.height]].map(([x,y])=>mApply(M[h.id],x,y)) : [];
      const headBox = corners.length ? [Math.min(...corners.map(p=>p.x)),Math.min(...corners.map(p=>p.y)),Math.max(...corners.map(p=>p.x)),Math.max(...corners.map(p=>p.y))] : null;
      return {{ i, tIn: Math.round(tIn * 1000), live, v: P[h.id] && P[h.id].v, fs: P['{ids['b']}'] && P['{ids['b']}'].fs, cam: [cam.z, Math.round(cam.x), Math.round(cam.y)], camFull: [cam.z,cam.x,cam.y], head: hp && [Math.round(hp.x), Math.round(hp.y)], headBox, hid: !!(P[h.id] && P[h.id].h), off: !!(S.frames[i].lip && S.frames[i].lip.off && S.frames[i].lip.off['{ids['b']}']) }}; }})()"""
    face_before = await pg.evaluate(DIAG)
    print('cận mặt trước', face_before)
    SIG = """() => ({ face: JSON.stringify(S.frames.map(f => Object.entries(f.pp || {}).filter(([k, q]) => q && q.fs).map(([k, q]) => k + ':' + q.fs))), sound: JSON.stringify((S.audio.kit || {}).g || {}), leaves: (ppRoots().find(r => r.em) || {}).em?.n })"""
    sig0 = await pg.evaluate(SIG)
    # (1) chỉ thay biểu cảm của Bạch lúc cận mặt: Sửng sốt → Hoảng
    await face(ids['b'], SB['Hoảng'], 20.02)
    sig1 = await pg.evaluate(SIG)
    ok(sig1['face'] != sig0['face'] and sig1['sound'] == sig0['sound'] and sig1['leaves'] == sig0['leaves'], 'thay riêng biểu cảm: tiếng và lá giữ nguyên')
    step(tag, 'Sau khi mở lại: thay riêng biểu cảm lúc cận mặt', 'UI', 'hàng 😀: chạm Hoảng')
    # (2) chỉ thay tiếng đỡ: 🔊 Kho tiếng → hàng Đỡ → ＋ chọn tệp
    await pg.evaluate('void kxDialog()'); await pg.wait_for_selector('[data-kx="block"] [data-kxa="imp"]')
    await choose('[data-kx="block"] [data-kxa="imp"]', KNOCK); await pg.wait_for_function("(kxG('block').f || '') !== ''"); await esc_all(); await settle()
    sig2 = await pg.evaluate(SIG)
    ok(sig2['sound'] != sig1['sound'] and sig2['face'] == sig1['face'] and sig2['leaves'] == sig1['leaves'], 'thay riêng tiếng đỡ: biểu cảm và lá giữ nguyên')
    step(tag, 'Sau khi mở lại: thay riêng tiếng đỡ bằng tệp gõ gỗ', 'UI', '🔊 Kho tiếng → hàng 🛡 Đỡ → ＋')
    # (3) chỉ đổi số lá 13 → 30
    await pg.evaluate(f"void emDialog('{ids['leaf']}')"); await pg.wait_for_selector('#emN')
    await pg.fill('#emN', '30'); await pg.dispatch_event('#emN', 'input'); await pg.click('.dlg .btns >> text=✓ Xong'); await settle()
    sig3 = await pg.evaluate(SIG)
    ok(sig3['leaves'] == 30 and sig3['face'] == sig2['face'] and sig3['sound'] == sig2['sound'], 'đổi riêng số lá 13 → 30: biểu cảm và tiếng giữ nguyên', sig3['leaves'])
    step(tag, 'Sau khi mở lại: đổi riêng số lá 13 → 30', 'UI', '🍂 Hạt (Thuộc tính → Layer) → Số lượng')
    # hình biểu cảm của đầu nạp lười sau khi mở lại: chờ có đủ rồi mới chụp (máy CI chậm có lúc chụp khi hình mới chưa giải mã)
    await pg.wait_for_function(f"(ppPart('{ids['bHead']}').alts || []).every(a => a.c && a.c.width)", timeout=15000)
    post = await shots()
    face_after = await pg.evaluate(DIAG)
    print('cận mặt sau', face_after)
    tw = 320 if w > h else 180; th = round(tw * h / w)
    sheet = Image.new('RGB', (len(MOMENTS) * (tw + 6) + 6, 2 * (th + 6) + 26), (30, 30, 30)); dd = ImageDraw.Draw(sheet)
    for k, (name, t) in enumerate(MOMENTS):
        for r, src in enumerate((pre, post)):
            im = Image.open(__import__('io').BytesIO(base64.b64decode(src[k].split(',')[1]))).convert('RGB').resize((tw, th))
            sheet.paste(im, (6 + k * (tw + 6), 20 + r * (th + 6)))
        dd.text((8 + k * (tw + 6), 4), f'{name} {t:.2f}s', fill=(255, 255, 255))
    sheet.save(os.path.join(EV, f'vl-e9-{tag}-truoc-sau.png'))
    def face_pixels(data, diag):
        im = Image.open(__import__('io').BytesIO(base64.b64decode(data.split(',')[1]))).convert('L')
        box, cam = diag.get('headBox'), diag.get('camFull')
        if not box or not cam: raise AssertionError('Không xác định được vùng đầu để so sánh biểu cảm')
        z, cx, cy = cam
        sx = [w / 2 + (x - cx) * z for x in (box[0], box[2])]
        sy = [h / 2 + (y - cy) * z for y in (box[1], box[3])]
        x0, x1, y0, y1 = min(sx), max(sx), min(sy), max(sy)
        pad = max(12, max(x1 - x0, y1 - y0) * 0.35)
        crop = im.crop((max(0, int(x0-pad)), max(0, int(y0-pad)), min(w, int(x1+pad)), min(h, int(y1+pad))))
        return crop.resize((64, 64)).tobytes()
    diff = []
    for k in range(len(MOMENTS)):
        before = Image.open(__import__('io').BytesIO(base64.b64decode(pre[k].split(',')[1]))).convert('L').resize((64, 64)).tobytes()
        after = Image.open(__import__('io').BytesIO(base64.b64decode(post[k].split(',')[1]))).convert('L').resize((64, 64)).tobytes()
        if k == 4:
            before, after = face_pixels(pre[k], face_before), face_pixels(post[k], face_before)
        diff.append(sum(abs(a - b) for a, b in zip(before, after)) / 4096)
    print('trước/sau (độ khác trung bình)', dict(zip([m for m, _ in MOMENTS], [round(d, 2) for d in diff])))
    hv = await pg.evaluate(f"(() => {{ const T = frameStartTimes(); let i = 0; while (i < S.frames.length - 1 && T[i + 1] <= 21) i++; const P = ppPoseFor0(S.frames[i]), h = ppPart('{ids['bHead']}'); return [i, P['{ids['b']}'] && P['{ids['b']}'].fs, P[h.id] && P[h.id].v, (h.alts || []).map(a => !!(a.c && a.c.width))]; }})()")
    ok(diff[4] > 0.3, 'ảnh trước/sau: lúc cận mặt khác (biểu cảm mới)', [diff, hv])

    # ======== xuất MP4 720p 24 fps, đo thời gian vẽ từng hình (bật / tắt hiệu ứng)
    out = {'app_ready_ms': round(ready), 'zip_open_s': round(t_open, 2), 'first_render_ms': round(first, 1), 'diff_before_after': diff}
    has = await pg.evaluate("typeof VideoEncoder === 'function'")
    async def export(fx, keep):
        return await pg.evaluate("""async ([fx, keep]) => { S.xfOpt.vfps = 24; S.xfOpt.res = 1; SX.on = fx ? 1 : 0; MB.on = false;
          const p0 = ppPart(window._e9st); if (p0 && p0.wt) p0.wt = { ...p0.wt, on: fx ? 1 : 0 }; WT_MEMO.clear(); S.frames.forEach(f => { f.ver++; f.playKey = ''; });
          if (!await fastVideoCfg(...vxResSize(...xrOut()), vxFps())) return null;
          const ms = [], o = xrDraw; xrDraw = (cx, fn) => { const t = performance.now(); const r = o(cx, fn); ms.push(performance.now() - t); return r; };
          const t0 = performance.now(); let firstAt = null; const m = s => { if (firstAt == null) firstAt = performance.now() - t0; };
          let blob; try { blob = await exportVideoFast(m, () => false); } finally { xrDraw = o; }
          const el = performance.now() - t0; if (!blob) return null; ms.sort((a, b) => a - b);
          if (keep) window._e9Mp4 = blob;
          return { export_s: +(el / 1000).toFixed(2), frames: ms.length, p95_ms: +ms[Math.floor(ms.length * 0.95)].toFixed(1), p50_ms: +ms[Math.floor(ms.length / 2)].toFixed(1), first_ms: firstAt == null ? null : Math.round(firstAt), size: blob.size }; }""", [fx, keep])
    await pg.evaluate(f"window._e9st = '{ids['st']}'")
    if has:
        off = await export(False, False); on = await export(True, True)
        out['fx_on'] = on; out['fx_off'] = off
        ok(on and on['frames'] == 576, 'xuất 576 hình (24 s × 24)', on)
        if on:
            b64 = await pg.evaluate("""() => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1]); r.onerror = rej; r.readAsDataURL(window._e9Mp4); })""")
            mp4 = os.path.join(EV, f'vl-e9-{tag}.mp4'); open(mp4, 'wb').write(base64.b64decode(b64))
            if shutil.which('ffprobe'):
                st = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-count_frames', '-show_entries', 'stream=codec_type,width,height,nb_read_frames,duration,r_frame_rate', '-of', 'json', mp4]))['streams']
                out['ffprobe'] = st; print('ffprobe', st)
                v = next((s for s in st if s['codec_type'] == 'video'), None)
                ok(v and abs(int(v['nb_read_frames']) - 576) <= 1 and (v['width'], v['height']) == (w, h), 'MP4: 576 ± 1 hình, đúng cỡ', v)
                ok(any(s['codec_type'] == 'audio' for s in st), 'MP4 có tiếng')
                def rms(ss, d):
                    r = subprocess.run(['ffmpeg', '-v', 'info', '-ss', str(ss), '-t', str(d), '-i', mp4, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
                    for line in r.splitlines():
                        if 'mean_volume' in line: return float(line.split('mean_volume:')[1].split()[0])
                    return -999
                a0, a1 = rms(0, 0.5), rms(23.5, 0.5); out['audio_db'] = [a0, a1]
                ok(a0 > -70 and a1 > -70, 'MP4: có tiếng ở 0,5 s đầu và cuối', (a0, a1))
                vo, mu = rms(0.6, 1.4), rms(5.2, 1.0); out['voice_vs_music_db'] = [vo, mu]
                ok(vo > mu + 3, 'MP4: lúc có lời to hơn lúc chỉ có nhạc (lời rõ trên nhạc)', (vo, mu))
                shots5 = []
                for k, t in enumerate((2.5, 7.5, 12.5, 17.5, 21.0), 1):
                    pth = os.path.join(EV, f'vl-e9-{tag}-doan{k}.png')
                    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', str(t), '-i', mp4, '-frames:v', '1', pth], check=True); shots5.append(pth)
                ims = [Image.open(s).convert('RGB') for s in shots5]; tw = 360 if w > h else 200; th = round(tw * h / w)
                strip = Image.new('RGB', (tw * 5 + 24, th + 8), (30, 30, 30))
                for k, im in enumerate(ims): strip.paste(im.resize((tw, th)), (4 + k * (tw + 4), 4))
                strip.save(os.path.join(EV, f'vl-e9-{tag}-5-doan.png'))
            else: print('UNVERIFIED: ffprobe unavailable')
    else: print('UNVERIFIED: WebCodecs unavailable'); out['export'] = 'chưa kiểm chứng'
    step(tag, 'Xuất MP4 720p 24 fps (bật / tắt hiệu ứng)', 'script', '⚡ Xuất nhanh gọi thẳng để đo thời gian từng hình')
    AIC['xuất'] = len(ai); out['ai_requests'] = AIC
    ok(not ai, '0 yêu cầu tới dịch vụ AI', AIC)
    ok(not pgerr, 'không có lỗi trang', pgerr[:3])
    out['checks'] = chk; out['errs'] = errs; print('metrics', json.dumps({k: v for k, v in out.items() if k not in ('checks', 'ffprobe')}, ensure_ascii=False))
    await ctx.close()
    return out
asyncio.run(main())

import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, base64, math, shutil, wave, struct, atexit
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
# 🎬 D9 · bài ghép 15 giây (Frame VL D9): dựng cả cảnh rừng trúc bằng hộp thoại của app, 16:9 và 9:16.
#   0–3 s  lia qua trúc, hai người nói luân phiên (🎭 Thoại theo vai), 👀 đối mặt
#   3–6 s  🎒 → ✋ rút gậy, 🥋 vung gậy → đỡ: ⚔ vệt gậy, tia lửa + tiếng đỡ cùng 1 mốc
#   6–9 s  🕊 người kia bật né, đáp xuống: bóng trên sàn, bụi lúc đáp, không có tiếng trúng
#   9–12 s 🖐 chưởng → né, 🔮 chưởng bay qua làm 🎋 trúc phía sau gãy (lá + bụi)
#   12–15 s thu thế, máy về toàn cảnh, trúc vẫn gãy
# + ZIP lưu / mở lại, đổi riêng nhịp vung gậy sau khi mở lại (tiếng, tia lửa, gãy trúc đi theo), xuất MP4 720p 24 fps
#   = 360 hình, tiếng ở đầu + cuối, đo thời gian tới hình đầu, p95 thời gian vẽ, thời gian xuất khi bật/tắt hiệu ứng,
#   2 hồ sơ trình duyệt (trống / khoá Gemini giả): 0 yêu cầu AI. Mỗi bước ghi rõ làm bằng giao diện (UI) hay script.
PORT = 9832
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
atexit.register(srv.kill); time.sleep(1)
EV = os.path.join(OUT, 'vl-d9'); os.makedirs(EV, exist_ok=True)
SRC = os.path.join(EV, 'src'); os.makedirs(SRC, exist_ok=True)

# ---- nhân vật "nhập từ ngoài": 10 lớp PNG vẽ bằng code (thiết kế gốc), tên lớp = vai trò xương
def make_layers():
    Wc, Hc = 400, 820; ink = (25, 20, 18, 255); skin = (242, 201, 160, 255); robe = (236, 232, 220, 255); pants = (107, 91, 75, 255); shoe = (51, 45, 40, 255)
    def canvas(): im = Image.new('RGBA', (Wc, Hc), (0, 0, 0, 0)); return im, ImageDraw.Draw(im)
    def limb(d, a, b, w, col):
        d.line([a, b], fill=ink, width=w + 10); [d.ellipse([p[0] - (w + 10) / 2, p[1] - (w + 10) / 2, p[0] + (w + 10) / 2, p[1] + (w + 10) / 2], fill=ink) for p in (a, b)]
        d.line([a, b], fill=col, width=w); [d.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=col) for p in (a, b)]
    files = []
    def save(name, im): p = os.path.join(SRC, name + '.png'); im.save(p); files.append(p)
    im, d = canvas(); d.ellipse([125, 15, 275, 175], fill=ink); d.ellipse([131, 21, 269, 169], fill=skin); d.chord([125, 10, 275, 120], 180, 360, fill=(40, 30, 26, 255))
    d.ellipse([170, 88, 184, 104], fill=ink); d.ellipse([216, 88, 230, 104], fill=ink); save('head', im)
    for side, sx in (('R', 1), ('L', 0)):
        X = (lambda x: 400 - x) if sx else (lambda x: x)
        im, d = canvas(); limb(d, (X(105), 305), (X(95), 415), 34, robe); d.ellipse([X(95) - 20, 410, X(95) + 20, 450], fill=ink); d.ellipse([X(95) - 15, 415, X(95) + 15, 445], fill=skin); save('forearm_' + side, im)
        im, d = canvas(); limb(d, (X(148), 190), (X(105), 310), 40, robe); save('arm_' + side, im)
    im, d = canvas(); d.rectangle([180, 150, 220, 185], fill=skin, outline=ink, width=5); d.polygon([(140, 175), (260, 175), (278, 440), (122, 440)], fill=robe, outline=ink); d.line([(200, 180), (200, 440)], fill=ink, width=4); save('torso', im)
    for side, sx in (('R', 1), ('L', 0)):
        X = (lambda x: 400 - x) if sx else (lambda x: x)
        im, d = canvas(); limb(d, (X(165), 585), (X(160), 750), 40, pants); d.ellipse([X(160) - 38, 738, X(160) + 22, 790], fill=ink); d.ellipse([X(160) - 33, 743, X(160) + 17, 785], fill=shoe); save('shin_' + side, im)
        im, d = canvas(); limb(d, (X(175), 425), (X(165), 595), 46, pants); save('leg_' + side, im)
    return files

# ---- hai câu thoại (WAV): khoảng lặng đầu để câu tự rơi đúng chỗ khi thêm ở frame 1
def make_voice(name, lead, sylls, f0):
    sr = 22050; seg = []; seg += [0.0] * int(lead * sr)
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
    p = os.path.join(SRC, name)
    with wave.open(p, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(b''.join(struct.pack('<h', max(-32000, min(32000, int(x * 32000)))) for x in seg))
    return p

LAYERS = make_layers()
VA = make_voice('lao-noi.wav', 0.25, 4, 115)     # 0.25 → ~1.3 s
VB = make_voice('bach-noi.wav', 1.5, 4, 160)     # 1.5 → ~2.6 s
VC = make_voice('lao-ket.wav', 1.6, 4, 110)      # đoạn 5: 13,6 → ~14,7 s (tiếng ở cuối phim)

STEPS = []   # (tỉ lệ, bước, 'UI' | 'script', ghi chú)
def step(tag, name, how, note=''):
    STEPS.append((tag, name, how, note)); print(f'[{tag}] {how:6} {name} {note}', flush=True)

async def main():
    report = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        for w, h, key, vp in [(1280, 720, False, (1280, 800)), (720, 1280, True, (820, 1180))]:
            report[f'{w}x{h}'] = await scene(b, w, h, key, vp)
        await b.close()
    json.dump({'report': report, 'steps': STEPS}, open(os.path.join(EV, 'vl-d9.json'), 'w'), ensure_ascii=False, indent=1)
    errs = [e for r in report.values() for e in r['errs']]
    print('UI steps', sum(1 for s in STEPS if s[2] == 'UI'), 'script steps', sum(1 for s in STEPS if s[2] == 'script'))
    print('ERR', errs)

SEGS = [(0, 3), (3, 6), (6, 9), (9, 12), (12, 15)]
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
    if key: await pg.add_init_script("localStorage.setItem('fs-gemini-key','FAKE-D9-KEY')")
    AIC = {}
    t0 = time.time()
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

    # ---- 1. dự án W×H: 📁 Dự án → 📐 Cỡ khác
    await pg.evaluate('void pszDialog()'); await pg.fill('#pszW', str(w)); await pg.fill('#pszH', str(h))
    await pg.click('.dlg .btns >> text=＋ Tạo dự án'); await pg.wait_for_function(f'W === {w} && H === {h}')
    step(tag, f'Dự án {w}×{h}', 'UI', '📐 Cỡ khác: gõ rộng × cao')
    # ---- 2. 🎋 rừng trúc (Menu → Chèn): 3 thân trúc
    await pg.evaluate('void bfDialog()'); await pg.click('[data-bfn="3"]'); await pg.click('.dlg .btns >> text=✓ Chèn rừng trúc')
    await pg.wait_for_function('ppRoots().filter(r => r.ob).length >= 3'); await esc_all()
    step(tag, 'Rừng trúc 2.5D, 3 thân trúc', 'UI', 'Menu → Chèn 🎋')
    # ---- 3. Lão = võ sĩ mẫu (🎬 Điều khiển cảnh → Thêm mẫu), Bạch = nhân vật nhập 10 lớp PNG (🖼 Nhập ảnh)
    async def panel(sel):
        await pg.click('[data-tool="puppet"]'); await pg.click('#moreBtn'); await pg.click(sel)
    await panel('#frameStudioControlBtn'); await pg.click('.dlg .btns >> text=Thêm mẫu'); await pg.click('[data-kf="red"]')
    await pg.click('.dlg .btns >> text=Thêm võ sĩ'); await pg.wait_for_function('ppRoots().some(r => r.kit?.o?.fighter)'); await esc_all()
    step(tag, 'Lão = võ sĩ mẫu', 'UI', 'Thêm… → 🎬 Điều khiển cảnh → Thêm mẫu')
    await pg.set_input_files('#imgFile', LAYERS); await pg.wait_for_selector('.ov .ml-row')
    roles = await pg.evaluate('ML.list.map(L => L.role)')
    ok(sorted(roles) == sorted(['head', 'torso', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR']), 'nhập 10 lớp: đoán đủ vai trò từ tên lớp', roles)
    await pg.click('.ov:last-child .btns >> text=✓ Thêm vào frame'); await pg.wait_for_function('ppRoots().some(r => !r.ob && !r.kit && lyrParts(r.id).length >= 10)', timeout=20000); await pg.wait_for_timeout(300); await esc_all()
    step(tag, 'Bạch = nhân vật nhập (10 lớp PNG, ngoài bộ mẫu)', 'UI', '🖼 Nhập ảnh nhiều lớp → ✓ Thêm vào frame')
    ids = await pg.evaluate("""(() => { const a = ppRoots().find(r => r.kit?.o?.fighter), b = ppRoots().find(r => !r.ob && !r.kit && lyrParts(r.id).length >= 10);
      a.lname = 'Lão'; b.lname = 'Tiểu Bạch'; const of = (rid, role) => lyrParts(rid).find(p => p.role === role)?.id;
      return { a: a.id, b: b.id, aR: of(a.id, 'foreR'), aL: of(a.id, 'foreL'), bR: of(b.id, 'foreR'), trunks: ppRoots().filter(r => r.ob).map(r => r.id) }; })()""")
    # 👄 điền bộ miệng cho từng người (nút trong tab Mảnh & hình)
    for rid in (ids['a'], ids['b']):
        await pg.evaluate(f"(() => {{ setTool('puppet'); ppSel = '{rid}'; ppSyncBar(); }})()")
        await pg.evaluate("document.querySelector('#swFillBtn').click()"); await pg.wait_for_timeout(500); await esc_all()
    mouths = await pg.evaluate(f"[lyrParts('{ids['a']}').find(p => p.role === 'mouth')?.id, lyrParts('{ids['b']}').find(p => p.role === 'mouth')?.id]")
    ok(all(mouths), 'mỗi người có mảnh Miệng riêng', mouths); ids['ma'], ids['mb'] = mouths
    step(tag, 'Bộ miệng cho 2 vai', 'UI', 'nút 👄 Điền đủ bộ miệng (chọn layer bằng script)')
    # đặt 2 người + 3 thân trúc trên sàn (kéo trên khung = script ở đây)
    await pg.evaluate("""(ids => { const st = stgOf(curFrame()), hy = st.hy, ry = st.ry, tall = (ry - hy) * 0.95;
      const feet = (rid, f) => { const P = ppPoseFor0(f); STG_TAG.delete(P); const M = ppMats(P); return stgFoot(rid, M, P); };
      const put = (rid, x, y, tall) => { const f = curFrame(), q = ppQ(f, rid);
        if (tall) { const M = ppMats(ppPoseFor0(f)); let y0 = 1e9, y1 = -1e9; lyrParts(rid).forEach(p => { if (!p.c) return; [[p.ox, p.oy], [p.ox + p.c.width, p.oy + p.c.height]].forEach(([u, v]) => { const g = mApply(M[p.id], u, v); y0 = Math.min(y0, g.y); y1 = Math.max(y1, g.y); }); });
          const s = tall / (y1 - y0); q.sx = (q.sx || 1) * s; q.sy = (q.sy || 1) * s; f.ver++; }
        const ft = feet(rid, f); q.dx = (q.dx || 0) + x - ft.x; q.dy = (q.dy || 0) + y - ft.y; f.ver++; };
      put(ids.a, W * 0.3, ry, tall); put(ids.b, W * 0.58, ry, tall * 0.92);
      put(ids.trunks[0], W * 0.9, ry); put(ids.trunks[1], W * 0.06, ry); put(ids.trunks[2], W * 0.5, hy + (ry - hy) * 0.3);
      scheduleSave(); })""", ids)
    await settle()
    step(tag, 'Đặt 2 người + 3 thân trúc trên sàn', 'script', 'tương đương kéo ⬚ trên khung')
    # 🏟 sân khấu: cho cả 2 người đứng trên sàn
    await pg.evaluate('void stgDialog()'); await pg.wait_for_selector('#stgList')
    for rid in (ids['a'], ids['b']):
        if not await pg.is_checked(f'[data-stgr="{rid}"]'): await pg.check(f'[data-stgr="{rid}"]')
    await pg.click('.dlg .btns >> text=✓ Dùng cho cảnh này'); await settle()
    ok(await pg.evaluate(f"(() => {{ const s = stgOf(curFrame()); return !!(s && s.on['{ids['a']}'] && s.on['{ids['b']}']); }})()"), 'sân khấu bật cho 2 người')
    step(tag, '2 người đứng trên sân khấu (bóng, độ sâu)', 'UI', '🏟 Sân khấu: tích 2 layer')
    # 🔊 Kho tiếng: mở 1 lần = bộ tiếng của dự án (đồng bộ va chạm)
    await pg.evaluate('void kxDialog()'); await pg.wait_for_timeout(400); await esc_all()
    step(tag, 'Bộ tiếng của dự án', 'UI', '🔊 Kho tiếng')

    # ======== đoạn 1 (0–3 s): thoại
    await pg.evaluate('selectFrame(0)'); await pg.fill('#durIn', '3'); await pg.dispatch_event('#durIn', 'change')
    step(tag, 'Frame đầu dài 3 giây', 'UI', 'ô Thời lượng')
    for f in (VA, VB):
        await pg.evaluate('selectFrame(0)'); await pg.set_input_files('#voiceFile', f); await pg.wait_for_timeout(700)
    ok(await pg.evaluate('voiceClips().length') == 2, 'thêm 2 câu thoại')
    step(tag, '2 câu thoại (WAV)', 'UI', '🎚 ＋ Giọng (ô chọn tệp)')
    await pg.evaluate('void rlDialog()'); await pg.wait_for_selector('.rlRow[data-rl="1"]')
    await pg.select_option('.rlRow[data-rl="0"] select[data-rlk="rid"]', ids['a']); await pg.fill('.rlRow[data-rl="0"] .rlSay', 'Tiểu tử, đứng lại!')
    await pg.select_option('.rlRow[data-rl="1"] select[data-rlk="rid"]', ids['b']); await pg.fill('.rlRow[data-rl="1"] .rlSay', 'Lão là ai?')
    await pg.click('.dlg .btns >> text=✓ Nhép miệng theo vai'); await pg.wait_for_timeout(1500); await stop(); await settle()
    step(tag, 'Thoại theo vai: Lão nói rồi Bạch nói', 'UI', '🎭 Thoại theo vai')
    await pg.evaluate('selectFrame(0)'); await pg.evaluate('void faDialog()'); await pg.wait_for_selector('#faScope')
    await pg.select_option('#faScope', 'all'); await pg.click('text=✓ Cho nhìn nhau'); await pg.wait_for_timeout(600); await settle()
    step(tag, 'Hai người nhìn nhau', 'UI', '👀 Đối mặt, cả phim')
    await pg.evaluate("""(() => { const f = S.frames[0]; f.cam = { z: 1, x: W / 2, y: H / 2, s: { z: 1.7, x: W * 0.84, y: H * 0.5 }, tr: 'smooth', d: 2.6, e: 'inout' }; f.ver++; scheduleSave(); })()""")
    await settle()
    step(tag, 'Lia mở màn: từ cận trúc bên phải ra toàn cảnh 2 người', 'script', 'key camera ở frame 1 (tab 🎥 kéo khung cũng đặt được)')
    s1 = await pg.evaluate('S.frames.length')

    # ======== đoạn 2 (3–6 s): rút gậy, vung, đỡ
    await pg.evaluate('selectFrame(S.frames.length - 1)')
    await pg.evaluate("sdOpen('kho')"); await pg.click('[data-libtab="asset"]'); await pg.fill('#libQ', 'gay'); await pg.wait_for_timeout(500)
    card = pg.locator('.libCard[data-id="asset:prop:staff"] .libUse').first
    if await card.count():
        await card.click(); await pg.wait_for_function("ppRoots().some(r => r.prop && r.prop.k === 'staff')", timeout=15000); how = 'UI'
    else:
        await pg.evaluate("void assetToLayer('prop', 'staff')"); await pg.wait_for_function("ppRoots().some(r => r.prop && r.prop.k === 'staff')", timeout=15000); how = 'script'
    await esc_all()
    ids['st'] = await pg.evaluate("ppRoots().find(r => r.prop && r.prop.k === 'staff')?.id")
    ok(bool(ids['st']), 'có layer gậy')
    step(tag, 'Thêm gậy', how, 'Kho → Hình → tìm "gay" → chạm thẻ 🗡')
    await pg.evaluate("S.frames.forEach(f => ppOffEdit(f, off => { off[%s] = 0; }))" % json.dumps(ids['st']))
    step(tag, 'Gậy hiện ở mọi frame', 'script', 'như 📍 Hiện ở… → mọi frame')
    async def kc_open(rid, at='S.frames.length - 1'):
        await pg.evaluate(f'selectFrame({at})'); await pg.evaluate(f"void kcDialog('{rid}')"); await pg.wait_for_selector('#kcPrev')
    await kc_open(ids['a'], 0); await pg.click('[data-kca="back"]'); await pg.wait_for_timeout(600); await stop(); await settle()
    await kc_open(ids['a']); await pg.click(f'[data-kca="draw"][data-kch="{ids["aR"]}"]'); await pg.wait_for_timeout(800); await stop(); await settle()
    step(tag, 'Đeo gậy sau lưng từ frame 1 rồi rút ra tay phải ở đầu đoạn 2', 'UI', '🕊 Khinh công… → 🎒 Đeo lưng (frame 1), ✋ Rút ra tay phải')
    held = await pg.evaluate(f"(() => kcHolder(S.frames.at(-1), '{ids['st']}'))()")
    ok(bool(held) and held.get('id') == ids['aR'], 'gậy nằm trong tay phải Lão', held)
    back0 = await pg.evaluate(f"(() => kcHolder(S.frames[0], '{ids['st']}'))()")
    ok(bool(back0) and back0.get('bk') == 1, 'đoạn 1: gậy đeo sau lưng Lão', back0)
    # ⚔ vệt gậy (Thuộc tính → Layer → Vệt)
    await pg.evaluate(f"void wtDialog('{ids['st']}')"); await pg.wait_for_selector('#wtCv'); await pg.click('.dlg .btns >> text=✓ Xong'); await settle()
    ok(await pg.evaluate(f"wtOn(ppPart('{ids['st']}'))"), 'vệt gậy bật')
    step(tag, 'Vệt gậy', 'UI', '⚔ Vệt gậy (Thuộc tính → Layer)')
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
        return await pg.evaluate('FC_OUT.events.map(e => ({ kind: e.kind, frameId: e.frameId, ms: e.offsetMs || 0, t: e.targetId }))')
    ev2 = await fight('slash', 'block')
    step(tag, 'Lão vung gậy, Bạch đỡ', 'UI', '🥋 Đánh nhau…: ⚔ Chém → 🛡 Đỡ, ☑ Căn điểm chạm, ☑ Rung + tiếng')
    print('fight events', ev2)
    s2 = await pg.evaluate('S.frames.length')

    # ======== đoạn 3 (6–9 s): Bạch bật né, đáp xuống
    await kc_open(ids['b'])
    land = await pg.evaluate(f"(() => {{ const f = curFrame(), a = kcFoot(f, '{ids['b']}'); return {{ x: Math.min(W * 0.78, a.x + W * 0.1), y: a.y }}; }})()")
    bb = await pg.locator('#kcPrev').bounding_box()
    await pg.mouse.click(bb['x'] + land['x'] / w * bb['width'], bb['y'] + land['y'] / h * bb['height'])
    await pg.fill('#kcH', '0.45'); await pg.fill('#kcN', '8'); await pg.click('.dlg .btns >> text=🕊 Nhảy tới chỗ đáp'); await pg.wait_for_timeout(1000); await stop(); await settle()
    step(tag, 'Bạch bật nhảy lùi, đáp xuống', 'UI', '🕊 Khinh công…: chạm chỗ đáp trên hình, Cao 0,45, 8 hình bay')
    s3 = await pg.evaluate('S.frames.length')
    # căn 3 đoạn đầu đúng 3 giây (đổi thời lượng từng frame = ô Thời lượng)
    async def fit(a, b, ms):
        await pg.evaluate(f"""(() => {{ const F = S.frames.slice({a}, {b}), tot = F.reduce((s, f) => s + f.dur, 0); let acc = 0, prev = 0;
          F.forEach((f, k) => {{ acc += f.dur; const e = k === F.length - 1 ? {ms} : Math.round(acc / tot * {ms}); f.dur = Math.max(1, e - prev); prev = e; }}); scheduleSave(); }})()""")
        await settle()
    await fit(0, s1, 3000); await fit(s1, s2, 3000); await fit(s2, s3, 3000)
    step(tag, 'Căn đoạn 1–3 đúng 3 giây mỗi đoạn', 'script', 'chia lại thời lượng frame theo tỉ lệ (ô Thời lượng / 📋 Bảng thời gian làm tay được)')

    # ======== đoạn 4 (9–12 s): chưởng, né, trúc gãy
    ev4 = await fight('palm', 'dodge')
    step(tag, 'Lão tung chưởng, Bạch né', 'UI', '🥋 Đánh nhau…: 🖐 Chưởng → 💨 Né')
    s4a = await pg.evaluate('S.frames.length')
    await fit(s3, s4a, 3000)
    rel = await pg.evaluate("(() => { const e = FC_OUT.events.find(e => e.kind === 'dodge') || FC_OUT.events[0]; return S.frames.findIndex(f => f.id === e.frameId); })()")
    await pg.evaluate(f'selectFrame({max(s3, rel - 1)})')
    await pg.evaluate(f"void zcDialog('{ids['a']}')"); await pg.wait_for_selector('#zcPierce')
    await pg.click(f'[data-zcr-{ids["b"]}="dodge"]'); await pg.click('[data-zcd="1"]'); await pg.click('[data-zcs="R"]')
    await pg.click('.dlg .btns >> text=🔮 Phóng'); await pg.wait_for_timeout(1500); await stop(); await settle()
    step(tag, 'Chưởng bay qua chỗ Bạch đã né, làm gãy trúc phía sau', 'UI', '🔮 Phóng chưởng (Thuộc tính → Layer): Tay phải, → Phía phải, Bạch = Né')
    s4 = await pg.evaluate('S.frames.length')
    if s4 > s4a:   # chưởng bay quá cuối phim → app thêm frame
        await fit(s3, s4, 3000)

    # ======== đoạn 5 (12–15 s): thu thế, máy về toàn cảnh
    await pg.evaluate('selectFrame(S.frames.length - 1)')
    for _ in range(3): await pg.evaluate('lgAddSecond()'); await pg.wait_for_timeout(200)
    await settle()
    step(tag, 'Thêm 3 giây cuối', 'script', 'Dòng layer → ＋ 1 giây (3 lần)')
    s5 = await pg.evaluate('S.frames.length')
    await fit(s4, s5, 3000)
    await pg.evaluate(f"""(() => {{ const f = S.frames[{s4}]; f.cam = {{ z: 1, x: W / 2, y: H / 2, tr: 'smooth', d: 1.2, e: 'inout' }}; f.ver++; scheduleSave(); }})()""")
    await settle()
    step(tag, 'Máy về toàn cảnh ở đầu đoạn 5', 'script', 'key camera')
    await pg.evaluate(f'selectFrame({s4})'); await pg.set_input_files('#voiceFile', VC); await pg.wait_for_timeout(700)
    ok(await pg.evaluate('voiceClips().length') == 3, 'thêm câu thoại cuối')
    await pg.evaluate('void rlDialog()'); await pg.wait_for_selector('.rlRow[data-rl="2"]')
    await pg.select_option('.rlRow[data-rl="2"] select[data-rlk="rid"]', ids['a']); await pg.fill('.rlRow[data-rl="2"] .rlSay', 'Hôm nay tha cho ngươi.')
    await pg.click('.dlg .btns >> text=✓ Nhép miệng theo vai'); await pg.wait_for_timeout(1500); await stop(); await settle()
    step(tag, 'Câu thoại cuối của Lão khi thu thế', 'UI', '🎚 ＋ Giọng + 🎭 Thoại theo vai')
    s5 = await pg.evaluate('S.frames.length')
    total = await pg.evaluate('frameStartTimes().at(-1)')
    ok(abs(total - 15) < 1e-6, 'phim dài đúng 15 giây', total)
    B = await pg.evaluate('frameStartTimes()')
    bounds = [0, B[s1], B[s2], B[s3], B[s4], total]
    ok(all(abs(bounds[k] - 3 * k) < 1e-6 for k in range(6)), 'mỗi đoạn đúng 3 giây', bounds)
    AIC['dựng bằng giao diện'] = len(ai)

    # ======== kiểm tra từng đoạn
    J = dict(ids=ids, s=[0, s1, s2, s3, s4, s5])
    chk = await pg.evaluate("""(async J => { const { ids } = J, T = frameStartTimes(), at = t => { let i = T.findIndex((v, k) => k < S.frames.length && t < T[k + 1]); return i < 0 ? S.frames.length - 1 : i; };
      const fid = id => S.frames.findIndex(f => f.id === id), tOf = (id, dt) => T[fid(id)] + (dt || 0);
      const out = {};
      // đoạn 1: miệng ai người nấy, nhìn nhau, camera lia, các lớp khác độ sâu
      const mv = (mid, a, b) => S.frames.map((f, i) => ({ c: (T[i] + T[i + 1]) / 2, v: f.lip && f.lip.m ? f.lip.m[mid] : null })).filter(o => o.c > a && o.c < b).map(o => o.v);
      out.aTalk = mv(ids.ma, 0.35, 1.2).some(v => v && v !== 'closed'); out.bQuietWhileA = mv(ids.mb, 0.35, 1.2).every(v => !v || v === 'closed');
      out.bTalk = mv(ids.mb, 1.6, 2.5).some(v => v && v !== 'closed'); out.aQuietWhileB = mv(ids.ma, 1.6, 2.5).every(v => !v || v === 'closed');
      const look = i => { const P = ppPoseFor0(S.frames[i]); return [faLook(P, ids.a, faCfg(ids.a)), faLook(P, ids.b, faCfg(ids.b))]; };
      out.look0 = look(0); out.lookEnd = look(S.frames.length - 1);
      const c0 = camAt(0, 0), c1 = camAt(at(2.95), 2.95 - T[at(2.95)]); out.cam0 = c0; out.cam1 = c1;
      out.zd = ppRoots().filter(r => r.zd).map(r => r.zd);
      const foot = (rid, i) => { const P = ppPoseFor(S.frames[i]), M = ppMats(P), d = STG_ON.get(M), e = d && d.get(rid); return e ? { x: e.x, y: e.y, h: e.h } : null; };
      const fa = []; for (let i = 0; i < J.s[1]; i++) fa.push(foot(ids.a, i)); out.aFootDrift1 = Math.max(...fa.map(e => Math.hypot(e.x - fa[0].x, e.y - fa[0].y)));
      const shadow = (rid, i) => { const f = S.frames[i], P = ppPoseFor(f), M = ppMats(P), c = makeCanvas(), cx = c.getContext('2d'); stgShadow(cx, rid, M, P, f.lip); const e = STG_ON.get(M).get(rid); const d = cx.getImageData(Math.round(e.x) - 4, Math.round(Math.max(e.y, stgOf(f).ry * 0 + e.y)) - 2, 8, 8).data; let a = 0; for (let k = 3; k < d.length; k += 4) a = Math.max(a, d[k]); return a; };
      out.shadow1 = shadow(ids.a, 0);
      // đoạn 2: gậy trong tay, đỡ = tiếng + tia lửa cùng mốc, vệt theo đầu gậy
      const sfx = (S.audio.sfx || []).map(c => ({ k: c.kx || c.kind, t: tOf(c.frameId, c.dt), x: c.x, y: c.y, ev: c.ev }));
      out.sfx = sfx.map(c => [c.k, +c.t.toFixed(3)]);
      const blk = sfx.filter(c => c.k === 'block'); out.block = blk.map(c => +c.t.toFixed(3));
      out.hit = sfx.filter(c => c.k === 'hit').map(c => +c.t.toFixed(3));
      const kb = blk[0];
      if (kb) { const i = at(kb.t + 1e-4); out.blockPt = [kb.x, kb.y]; out.heldAtBlock = (kcHolder(S.frames[i], ids.st) || {}).id === ids.aR;
        const st = ppPart(ids.st), P = ppPoseFor(S.frames[i]), M = ppMats(P), tip = mApply(M[ids.st], st.ox + st.wt.b[0] * st.c.width, st.oy + st.wt.b[1] * st.c.height);
        out.tipToBlock = Math.hypot(tip.x - kb.x, tip.y - kb.y);
        const g = st.prop && st.prop.g ? mApply(M[ids.st], st.ox + st.prop.g.x * st.c.width, st.oy + st.prop.g.y * st.c.height) : tip, vx = tip.x - g.x, vy = tip.y - g.y, L2 = vx * vx + vy * vy || 1;
        const u = Math.max(0, Math.min(1, ((kb.x - g.x) * vx + (kb.y - g.y) * vy) / L2)); out.shaftU = u; out.offShaft = Math.hypot(g.x + vx * u - kb.x, g.y + vy * u - kb.y);
        const sm = wtSamples(st, T[i], M, P, i); out.trailN = sm ? sm.length : 0; }
      // đoạn 3: Bạch trên không, đáp có bụi, bóng ở sàn
      const fb = []; for (let i = J.s[2]; i < J.s[3]; i++) fb.push([+(T[i]).toFixed(3), foot(ids.b, i)]);
      out.bAir = fb.filter(([, e]) => e && e.h > 2).length; out.bTop = Math.max(...fb.map(([, e]) => e ? e.h : 0));
      const air = fb.find(([, e]) => e && e.h > 5); out.shadowAir = air ? shadow(ids.b, at(air[0] + 1e-4)) : 0;
      const sx = sxEvents(); out.sx = sx.map(e => [e.k, +e.t.toFixed(3)]);
      // đoạn 4: chưởng rời tay, né rồi gãy
      const zc = zcEvents(); out.zc = zc.map(e => [e.kind, +(tOf(e.frameId, e.offsetMs / 1000)).toFixed(3), e.targetId]);
      const brk = ppPart(ids.trunks[0]).brk; out.brk = brk ? { t: +tOf(brk.at, (brk.ms || 0) / 1000).toFixed(3) } : null;
      out.brkOthers = ids.trunks.slice(1).map(id => !!ppPart(id).brk);
      // đoạn 5: camera toàn cảnh, trúc vẫn gãy ở cuối
      const iL = S.frames.length - 1; out.camEnd = camAt(iL, S.frames[iL].dur / 1000 - 0.01);
      out.brokenEnd = brk ? bkState(ppPart(ids.trunks[0]), T[iL] + S.frames[iL].dur / 1000 - 0.01) : null;
      out.scenes = sceneList().length;
      out.poses = new Set(S.frames.map(f => JSON.stringify(f.pp))).size; out.n = S.frames.length;
      return out; })""", J)
    print('checks', json.dumps(chk, ensure_ascii=False)[:3000])
    ok(chk['aTalk'] and chk['bQuietWhileA'], 'đoạn 1: Lão nói, miệng Bạch đứng yên')
    ok(chk['bTalk'] and chk['aQuietWhileB'], 'đoạn 1: Bạch nói, miệng Lão đứng yên')
    ok(chk['look0'][0] == -chk['look0'][1] and chk['look0'][0] != 0, 'đoạn 1: hai người nhìn nhau', chk['look0'])
    ok(abs(chk['cam0']['z'] - chk['cam1']['z']) > 0.3 and abs(chk['cam0']['x'] - chk['cam1']['x']) > w * 0.1, 'đoạn 1: máy lia qua trúc', (chk['cam0'], chk['cam1']))
    ok(len(set(chk['zd'])) >= 2, 'đoạn 1: lớp xa / gần khác độ sâu (thị sai)', chk['zd'])
    ok(chk['aFootDrift1'] <= 2, 'đoạn 1: chân trụ Lão đứng yên lúc nói', round(chk['aFootDrift1'], 2))
    ok(chk['shadow1'] > 10, 'đoạn 1: có bóng dưới chân', chk['shadow1'])
    ok(len(chk['block']) == 1 and 3 <= chk['block'][0] <= 6, 'đoạn 2: 1 tiếng đỡ trong 3–6 s', chk['block'])
    ok(chk.get('heldAtBlock'), 'đoạn 2: gậy trong tay phải lúc đỡ')
    ok(chk.get('offShaft', 99) <= 3 and chk.get('shaftU', 0) >= 0.5, 'đoạn 2: điểm đỡ nằm trên nửa ngoài cây gậy (mũi nếu với tới)', (chk.get('offShaft'), chk.get('shaftU'), chk.get('tipToBlock')))
    ok(chk.get('trailN', 0) >= 3, 'đoạn 2: có vệt gậy lúc vung', chk.get('trailN'))
    ok(chk.get('blockPt') and chk['blockPt'][0] is not None, 'đoạn 2: tia lửa có toạ độ điểm đỡ (tiếng + tia lửa + rung chung 1 mốc)', chk.get('blockPt'))
    ok(not [t for t in chk['hit'] if 6 <= t <= 9], 'đoạn 3: không có tiếng trúng người', chk['hit'])
    ok(chk['bAir'] >= 4 and chk['bTop'] > 10, 'đoạn 3: Bạch lên không', (chk['bAir'], chk['bTop']))
    ok(chk['shadowAir'] > 10, 'đoạn 3: bóng còn ở sàn lúc bay', chk['shadowAir'])
    lands = [t for k, t in chk['sx'] if k == 'land' and 6 <= t <= 9]
    ok(len(lands) >= 1, 'đoạn 3: bụi lúc đáp', chk['sx'])
    zk = [k for k, t, _ in chk['zc'] if 9 <= t <= 12.5]
    ok('dodge' in zk and 'break' in zk and zk.index('dodge') < zk.index('break'), 'đoạn 4: chưởng: né trước, gãy trúc sau', chk['zc'])
    ok(chk['brk'] and 9 <= chk['brk']['t'] <= 12, 'đoạn 4: trúc phía sau gãy trong 9–12 s', chk['brk'])
    ok(not any(chk['brkOthers']), 'đoạn 4: trúc ngoài đường bay / lệch độ sâu không gãy', chk['brkOthers'])
    ok(any(k == 'break' for k, t in chk['sx']), 'đoạn 4: lá + bụi ở chỗ gãy')
    ok(not [t for t in chk['hit'] if 9 <= t <= 12], 'đoạn 4: né = không có tiếng trúng', chk['hit'])
    ok(abs(chk['camEnd']['z'] - 1) < 0.02, 'đoạn 5: máy về toàn cảnh', chk['camEnd'])
    ok(chk['brokenEnd'] is not None, 'đoạn 5: trúc vẫn gãy ở cuối phim', chk['brokenEnd'])
    ok(chk['scenes'] == 1, '1 cảnh: hiệu ứng không bị kéo sang cảnh khác')
    ok(chk['poses'] > 20, 'nhiều tư thế khác nhau (không phải 1 khung đứng im)', chk['poses'])
    await pg.evaluate('selectFrame(0)'); await pg.wait_for_timeout(300)
    await pg.screenshot(path=os.path.join(EV, f'giao-dien-{tag}.png'))

    # ======== JSON dự phòng (🎬 Cảnh cục bộ): lỗi bị từ chối, sự kiện hợp lệ nhận
    await panel('#frameLocalSceneBtn')
    desc = json.loads(await pg.input_value('#frameSceneJson'))['project']
    ok('FAKE-D9' not in json.dumps(desc), 'bản mô tả cảnh không chứa khoá')
    await pg.fill('#frameSceneJson', '{"cmd":"eval","code":"alert(1)"}'); await pg.click('#frameScenePaste')
    res = await pg.inner_text('#frameSceneResult')
    ok('add-event' not in res, 'JSON lạ bị từ chối', res[:120])
    await esc_all()
    step(tag, 'JSON dự phòng: lệnh lạ bị từ chối', 'UI', '🎬 Cảnh cục bộ → Dán JSON')
    AIC['JSON'] = len(ai)

    # ======== ZIP: lưu, mở lại thành dự án khác
    async def snap():
        return await pg.evaluate("""() => ({ ids: S.frames.map(f => f.id), dur: S.frames.map(f => f.dur), cam: S.frames.map(f => f.cam || null), stg: S.frames.map(f => f.lip?.stg || null),
          sfx: (S.audio.sfx || []).map(c => [c.frameId, c.kx || c.kind, c.dt, c.x ?? null]), voices: voiceClips().map(c => [c.rid || '', c.frameId]),
          parts: S.pp.parts.map(p => [p.id, p.role || '', p.zc || null, p.brk || null, p.wt || null]), held: S.frames.map(f => JSON.stringify(Object.fromEntries(Object.entries(f.pp || {}).filter(([k, q]) => q && q.tgh)))) })""")
    before = await snap(); old = await pg.evaluate('curProjId')
    await pg.evaluate("""() => { window._d9MakeZip = makeZip; makeZip = files => { window._d9Zip = window._d9MakeZip(files); return window._d9Zip; }; exportZip(); }""")
    await pg.wait_for_selector('.dlg:has-text("Xuất xong")', timeout=60000); await pg.click('.dlg .btns >> text=Đóng')
    data = await pg.evaluate("""async () => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1]); r.onerror = rej; r.readAsDataURL(window._d9Zip); })""")
    zpath = os.path.join(EV, f'vl-d9-{tag}.zip'); open(zpath, 'wb').write(base64.b64decode(data))
    step(tag, 'Xuất ZIP', 'UI', 'Menu → Tệp → 💾 Xuất ZIP (bắt tệp bằng script)')
    tz = time.time()
    await pg.evaluate("""async () => importZip(new File([window._d9Zip], 'd9.zip', { type: 'application/zip' }))""")
    await pg.wait_for_function('typeof curProjId !== "undefined"'); first = await pg.evaluate("""async () => { const t = performance.now(); render(); await new Promise(r => requestAnimationFrame(r)); return performance.now() - t; }""")
    t_open = time.time() - tz
    step(tag, 'Mở lại ZIP thành dự án mới', 'script', 'importZip = 📁 Dự án → Nhập ZIP / kéo thả')
    after = await snap()
    ok(await pg.evaluate('curProjId') != old, 'mở ZIP = dự án mới')
    for k in before: ok(before[k] == after[k], f'ZIP giữ nguyên: {k}')
    AIC['ZIP'] = len(ai)
    # ======== đổi riêng nhịp vung gậy (frame ngay trước lúc đỡ +125 ms, 5 frame cuối −25 ms mỗi frame): tiếng, tia lửa, gãy trúc đi theo
    sh = await pg.evaluate("""async () => { const T0 = frameStartTimes(), c = S.audio.sfx.find(c => c.kx === 'block'), i = S.frames.findIndex(f => f.id === c.frameId);
        const ev = () => { const T = frameStartTimes(), fi = id => S.frames.findIndex(f => f.id === id); const b = S.audio.sfx.find(c => c.kx === 'block'), z = zcEvents().find(e => e.kind === 'break'), s = sxEvents().find(e => e.k === 'break');
          return { blk: T[fi(b.frameId)] + b.dt, spark: [b.x, b.y], brk: z ? T[fi(z.frameId)] + z.offsetMs / 1000 : null, leaf: s ? s.t : null, total: T.at(-1), frameStart: T[fi(b.frameId)] }; };
        const a = ev(); selectFrame(i - 1); const d0 = S.frames[i - 1].dur;
        const inp = document.querySelector('#durIn'); inp.value = ((d0 + 125) / 1000).toString(); inp.dispatchEvent(new Event('change'));
        for (let k = S.frames.length - 5; k < S.frames.length; k++) { selectFrame(k); inp.value = ((S.frames[k].dur - 25) / 1000).toString(); inp.dispatchEvent(new Event('change')); }
        await new Promise(r => setTimeout(r, 700)); histFlush(); const b = ev(); return { a, b, d5: S.frames.slice(-6).map(f => f.dur) }; }""")
    print('swing retime', sh)
    ok(abs(sh['b']['blk'] - sh['a']['blk'] - 0.125) < 1e-6 and abs(sh['b']['blk'] - sh['b']['frameStart'] - (sh['a']['blk'] - sh['a']['frameStart'])) < 1e-6, 'đổi nhịp vung: tiếng đỡ dời đúng 125 ms, vẫn ở mốc đỡ', sh)
    ok(sh['a']['spark'] == sh['b']['spark'], 'đổi nhịp vung: tia lửa cùng clip / cùng điểm với tiếng')
    ok(sh['a']['brk'] is not None and abs(sh['b']['brk'] - sh['a']['brk'] - 0.125) < 1e-6 and abs(sh['b']['leaf'] - sh['a']['leaf'] - 0.125) < 1e-6, 'đổi nhịp vung: gãy trúc + lá dời theo', sh)
    ok(abs(sh['b']['total'] - 15) < 1e-6, 'đổi nhịp vung: phim vẫn 15 giây', sh['b']['total'])
    step(tag, 'Đổi riêng nhịp vung gậy sau khi mở lại', 'UI', 'ô Thời lượng của frame trước lúc đỡ (+0,125 s) và 5 frame cuối (−0,025 s mỗi frame)')

    # ======== xuất MP4 720p 24 fps, đo thời gian vẽ từng hình (bật / tắt hiệu ứng)
    out = {'app_ready_ms': round(ready), 'zip_open_s': round(t_open, 2), 'first_render_ms': round(first, 1)}
    has = await pg.evaluate("typeof VideoEncoder === 'function'")
    async def export(fx, keep):
        return await pg.evaluate("""async ([fx, keep]) => { S.xfOpt.vfps = 24; S.xfOpt.res = 1; SX.on = fx ? 1 : 0; MB.on = false;
          const p0 = ppPart(window._d9st); if (p0 && p0.wt) p0.wt = { ...p0.wt, on: fx ? 1 : 0 }; WT_MEMO.clear(); S.frames.forEach(f => { f.ver++; f.playKey = ''; });
          if (!await fastVideoCfg(...vxResSize(...xrOut()), vxFps())) return null;
          const ms = [], o = xrDraw; xrDraw = (cx, fn) => { const t = performance.now(); const r = o(cx, fn); ms.push(performance.now() - t); return r; };
          const t0 = performance.now(); let firstAt = null; const m = s => { if (firstAt == null && /0\\.0|0\\.[0-9]/.test(s)) firstAt = performance.now() - t0; };
          let blob; try { blob = await exportVideoFast(m, () => false); } finally { xrDraw = o; }
          const el = performance.now() - t0; if (!blob) return null; ms.sort((a, b) => a - b);
          if (keep) window._d9Mp4 = blob;
          return { export_s: +(el / 1000).toFixed(2), frames: ms.length, p95_ms: +ms[Math.floor(ms.length * 0.95)].toFixed(1), p50_ms: +ms[Math.floor(ms.length / 2)].toFixed(1), first_ms: firstAt == null ? null : Math.round(firstAt), size: blob.size }; }""", [fx, keep])
    await pg.evaluate(f"window._d9st = '{ids['st']}'")
    if has:
        off = await export(False, False); on = await export(True, True)
        out['fx_on'] = on; out['fx_off'] = off
        ok(on and on['frames'] == 360, 'xuất 360 hình (15 s × 24)', on)
        if on:
            b64 = await pg.evaluate("""() => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1]); r.onerror = rej; r.readAsDataURL(window._d9Mp4); })""")
            mp4 = os.path.join(EV, f'vl-d9-{tag}.mp4'); open(mp4, 'wb').write(base64.b64decode(b64))
            if shutil.which('ffprobe'):
                st = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-count_frames', '-show_entries', 'stream=codec_type,width,height,nb_read_frames,duration,r_frame_rate', '-of', 'json', mp4]))['streams']
                out['ffprobe'] = st; print('ffprobe', st)
                v = next((s for s in st if s['codec_type'] == 'video'), None)
                ok(v and abs(int(v['nb_read_frames']) - 360) <= 1 and (v['width'], v['height']) == (w, h), 'MP4: 360 ± 1 hình, đúng cỡ', v)
                ok(any(s['codec_type'] == 'audio' for s in st), 'MP4 có tiếng')
                def rms(ss, d):
                    r = subprocess.run(['ffmpeg', '-v', 'info', '-ss', str(ss), '-t', str(d), '-i', mp4, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
                    for line in r.splitlines():
                        if 'mean_volume' in line: return float(line.split('mean_volume:')[1].split()[0])
                    return -999
                a0, a1 = rms(0, 0.5), rms(14.5, 0.5); out['audio_db'] = [a0, a1]
                ok(a0 > -70 and a1 > -70, 'MP4: có tiếng ở 0,5 s đầu và cuối', (a0, a1))
                shots = []
                for k, t in enumerate((1.5, 4.5, 7.5, 10.5, 13.5), 1):
                    pth = os.path.join(EV, f'vl-d9-{tag}-doan{k}.png')
                    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', str(t), '-i', mp4, '-frames:v', '1', pth], check=True); shots.append(pth)
                ims = [Image.open(s).convert('RGB') for s in shots]; tw = 360 if w > h else 200; th = round(tw * h / w)
                strip = Image.new('RGB', (tw * 5 + 24, th + 8), (30, 30, 30))
                for k, im in enumerate(ims): strip.paste(im.resize((tw, th)), (4 + k * (tw + 4), 4))
                strip.save(os.path.join(EV, f'vl-d9-{tag}-5-doan.png'))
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

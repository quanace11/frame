import os, sys, re, math
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, base64
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9759'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🔮 Chưởng + 💥 trúc gãy khi 🎥 Camera 3D bật (stage-blast.js, stage-break.js, emitter.js). A, B và 1 thân trúc đứng trên 1 đường
# thẳng trong thế giới; Python tự chiếu 3D → khung (P3) rồi so với quả chưởng, chỗ lóe và cú gãy app vẽ, ở nhiều góc máy:
#  - tay phóng ở cùng độ xa với người phóng, kể cả máy ở 90° và tay nằm giữa khung
#  - bắn trúng B ở mọi góc; B đứng xa hơn hẳn thì không trúng dù 2 hình chồng nhau trên khung
#  - "→ Phía phải" = bay sang phải của khung ở mọi góc; trúc đổ theo hướng bay nhìn thấy
#  - máy bay tiếp sau lúc trúng: chỗ lóe đi theo; đổi góc máy = tính lại cú gãy trong cùng 1 bước hoàn tác; tắt máy = như cũ
#  - nhân vật nhiều góc 🔄: chưởng ra từ góc đang hiện, không tự trúng góc khác của chính mình, phản ứng chung cho mọi góc
B4 = open(os.path.join(HERE, 'test_vl_b4.py'), encoding='utf-8').read()
SETUP = re.search(r'SETUP = r"""(.*?)"""', B4, re.S).group(1); COMMON = re.search(r'COMMON = r"""(.*?)"""', B4, re.S).group(1)
R1 = open(os.path.join(HERE, 'test_rig_r1.py'), encoding='utf-8').read(); FIX = re.search(r'FIX = r"""(.*?)"""', R1, re.S).group(1)
SEED = re.search(r'SEED = """(.*?)"""', open(os.path.join(HERE, 'test_rig_r2.py'), encoding='utf-8').read(), re.S).group(1).replace("'Đệ tử',false", "'Đệ tử',true").replace("'Sư huynh',false", "'Sư huynh',true")
D2 = math.pi / 180

def P3(W, st, X, Z, Hh):   # máy ảnh viết riêng, theo docs/camera-3d.md: {x, y, dep}
    c = st['c']; C = st['ry'] - st['hy']; a = c['a'] * D2; dx, dz = X - c['x'], Z - c['z']
    dep = c['d'] - dx * math.sin(a) + dz * math.cos(a); s = W / dep
    hy = st['hy'] + C * W / (W + c['z']) - C * c['h'] * W / c['d'] + c['v']
    return {'x': W / 2 + (c['o'] + dx * math.cos(a) + dz * math.sin(a)) * s, 'y': hy + (C * c['h'] - Hh) * s, 'dep': dep}

async def run(pg, w, h, errs, tag):
    ev = pg.evaluate
    def good(c, m):
        print(('OK ' if c else 'FAIL ') + tag + ' ' + m, flush=True)
        if not c: errs.append(tag + ' ' + m)
    await ev(SETUP + "(%s)" % json.dumps([w, h])); await ev(COMMON); T = await ev("_T"); A, B, TR = T['A'], T['B'], T['T']; F = await ev("S.frames.map(f => f.id)")
    async def cam(keys):
        r = await ev("async k => { const r = await FrameStudioCamera3D.setKeys(k); histFlush(); return r; }", keys)
        if not r['ok']: raise SystemExit(str(r))
    look = lambda a, i=0: {'frameId': F[i], 'camera': {'fit': {'layerIds': [A, B, TR], 'angle': a}}, 'ease': 'linear'}
    # aim at the middle of B, in the world (what the dialog does)
    AIM = """async ([tgt, z]) => { z = {id:'zc1', at:S.frames[0].id, ms:400, ch:.4, side:'R', tg:null, dir:1, sp:W*1.2, r:W*.03, col:'#7fd8ff', re:{}, pierce:false, v:.8, seed:3, ...z};
      if (tgt) { const t = zcT0(z), P = zcPose(t), ft = STG_ON.get(P.M).get(tgt), b = zcBox(tgt, P.M, P.pose), H1 = zcHand(_T.A, 'R', t), q = c3Unview(stgOf(P.f), (b[0]+b[2])/2, H1.y, stgD()/ft.s); z.tg = {X:q.X, Z:q.Z, H:H1.H}; }
      const r = await zcSet(_T.A, z); histFlush(); return r && {ev:r.ev, stop:r.stop, t0:r.path.t0, dur:r.path.dur, from:r.path.from, to:r.path.to, brk:ppPart(_T.T).brk||null}; }"""
    blast = lambda z={}, tgt=B: ev(AIM, [tgt, z])
    st = lambda i=0: ev("i => stgOf(S.frames[i])", i)
    at = lambda r, tau: [r['from'][k] + (r['to'][k] - r['from'][k]) * tau / r['dur'] for k in ('X', 'Z', 'H')]
    cen = lambda t, x, y, R: ev("([t, x, y, R]) => _cen(_fx(t), x, y, R)", [t, x, y, R])

    # ---- không có camera: mốc để so
    r0 = await blast({'re': {B: 'dodge'}}); brk0 = r0['brk']; good([e['kind'] for e in r0['ev']] == ['dodge', 'break'], 'không camera: né rồi gãy trúc như cũ')
    un = await ev("""() => { const S0 = stgOf(S.frames[0]), out = []; for (const c of [null, ...[0,45,90,135,180,225,270,315].map(a => ({a, x:20, z:30, o:10, d:W+900, h:1.1, v:7}))]) for (const x of [W/2, W*.1, W*.9]) { const st = {...S0, c}, q = c3Unview(st, x, H*.4, W*1.3), p = c3World(st, q.X, q.Z, q.H); out.push(Math.max(Math.abs(p.x-x), Math.abs(p.y-H*.4), Math.abs(p.dep-W*1.3))); } return Math.max(...out); }""")
    good(un < 1e-6, f'khung → thế giới → khung ở 8 góc + không camera, cả giữa khung: lệch {un}')

    for a in (0, 40, 90, 140, 180, 250, 320):
        await cam([look(a)]); s = await st(); r = await blast({'re': {B: 'hit'}})
        hd = await ev("t => { const P = zcPose(t), h = zcHand(_T.A, 'R', t), hp = zcHandPart(_T.A, 'R'), q = mApply(P.M[hp.id], hp.tip.x, hp.tip.y), ft = STG_ON.get(P.M).get(_T.A); return {h, q, dep: stgD()/ft.s}; }", r['t0'])
        p = P3(w, s, hd['h']['X'], hd['h']['Z'], hd['h']['H']); good(math.hypot(p['x'] - hd['q']['x'], p['y'] - hd['q']['y']) < .01 and abs(p['dep'] - hd['dep']) < .01, f'máy {a}°: chưởng ra đúng bàn tay, cùng độ xa với người phóng')
        kinds = [(e['kind'], e['targetId']) for e in r['ev']]; good(kinds == [('hit', B)] and not r['brk'], f'máy {a}°: bắn B thì trúng B {kinds}')
        if kinds != [('hit', B)]: continue
        tau = r['stop']['tau']; X = at(r, tau); q = P3(w, s, *X); bd = await ev("t => stgD()/STG_ON.get(zcPose(t).M).get(_T.B).s", r['t0'] + tau)
        good(math.hypot(q['x'] - r['stop']['point']['x'], q['y'] - r['stop']['point']['y']) < .5 and abs(q['dep'] - bd) <= .1 * w + 8, f"máy {a}°: chỗ trúng đúng điểm 3D, quả chưởng đã tới gần B (lệch xa {abs(q['dep'] - bd):.0f})")
        c = await cen(r['t0'] + tau + .1, q['x'], q['y'], w * .2); good(c and math.hypot(c['x'] - q['x'], c['y'] - q['y']) < 2, f'máy {a}°: vòng sóng vẽ đúng chỗ đó')
        # B né → bay tới cây; trúc đổ theo hướng bay nhìn thấy
        r = await blast({'re': {B: 'dodge'}}); kinds = [(e['kind'], e['targetId']) for e in r['ev']]; sx = P3(w, s, *at(r, .3))['x'] - P3(w, s, *at(r, 0))['x']
        good(kinds == [('dodge', B), ('break', TR)] and (abs(sx) < 3 or r['brk']['dir'] == (1 if sx > 0 else -1)), f'máy {a}°: né rồi gãy trúc, đổ đúng phía {kinds}')

    # ---- máy 90°: A, B thẳng hàng theo hướng nhìn, hình chồng nhau; bay ngang khung trước mặt A thì không đụng B ở phía xa
    await cam([look(90)]); s = await st(); r = await blast({'da': 90, 'dir': 1}, None); a0, a1 = P3(w, s, *at(r, 0)), P3(w, s, *at(r, .3))
    ov = await ev("t => { const P = zcPose(t), a = zcBox(_T.A, P.M, P.pose), b = zcBox(_T.B, P.M, P.pose), h = zcHand(_T.A, 'R', t); return {a, b, h:[h.x, h.y]}; }", r['t0'])
    good(ov['b'][0] < ov['a'][2] and ov['b'][2] > ov['a'][0] and not r['ev'], f"máy 90°: B ở xa phía sau, chưởng bay ngang trước mặt không trúng B {[(e['kind']) for e in r['ev']]}")
    good(a1['x'] - a0['x'] > w * .1 and abs(a1['dep'] - a0['dep']) < .01, 'máy 90°, → Phía phải: bay sang phải của khung, không bay ra xa')

    # ---- hộp thoại: "→ Phía phải" khi máy ở 180°
    await cam([look(180)]); s = await st()
    await ev("async () => { await zcRemove(_T.A, 'zc1'); histFlush(); void zcDialog(_T.A); }"); await pg.wait_for_selector('[data-zcd="1"]'); await pg.click('[data-zcd="1"]'); await pg.click('.dlg .btns >> text=Phóng'); await pg.wait_for_function("zcList(ppPart(_T.A)).length === 1"); await pg.wait_for_timeout(300); await ev("stopPlay(); histFlush()")
    q = await ev("() => { const z = _z(), r = zcSolve(_T.A, z); return {z, from:r.path.from, to:r.path.to, dur:r.path.dur}; }"); d = P3(w, s, *at(q, .2))['x'] - P3(w, s, *at(q, 0))['x']; good(d > w * .05 and q['z']['da'] == 180, f'máy 180°, bấm → Phía phải: bay sang phải khung ({d:.0f} px)')
    await ev("id => { void zcDialog(_T.A, id); }", q['z']['id']); on = await pg.eval_on_selector_all('[data-zcd].on', 'L => L.map(b => b.dataset.zcd)'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); good(on == ['1'], 'mở lại: nút → Phía phải vẫn sáng'); await ev("async id => { await zcRemove(_T.A, id); histFlush(); }", q['z']['id'])

    # ---- máy bay tiếp sau lúc trúng: chỗ lóe đi theo điểm 3D; lá 🍂 bị đẩy theo đúng đường bay nhìn thấy
    await ev("async () => { await selectFrame(2); await ensureLoaded(S.frames[2]); for (const f of [...S.frames]) f.dur = 100; await ppSnapStep(async () => { const L = []; for (let k = 0; k < 27; k++) { const g = frameCopyOf(S.frames[2], false); g.dur = 100; L.push(g); } S.frames.push(...L); loaded.push(...L); return {addedFrames: L}; }); histFlush(); }")
    F = await ev("S.frames.map(f => f.id)"); n = len(F)
    away = look(150, 20); away['camera']['fit']['layerIds'] = [A]; await cam([look(-30), away])   # máy vừa vòng vừa tiến về A nên B trôi hẳn trên khung
    r = await blast({'re': {B: 'hit'}}); good([e['kind'] for e in r['ev']] == ['hit'], 'máy đang bay vòng: vẫn trúng B')
    tau = r['stop']['tau']; X = at(r, tau); pts = []
    for dt in (.05, .25):
        i = int((r['t0'] + tau + dt) * 10 + 1e-6); q = P3(w, await st(i), *X); c = await cen(r['t0'] + tau + dt, q['x'], q['y'], w * .15); pts.append((q, c))
    good(all(c and math.hypot(c['x'] - q['x'], c['y'] - q['y']) < 2 for q, c in pts) and math.hypot(pts[0][0]['x'] - pts[1][0]['x'], pts[0][0]['y'] - pts[1][0]['y']) > 5, f'chỗ lóe đi theo điểm 3D khi máy bay tiếp {pts}')
    bl = await ev("() => emBlasts()[0].pts.map(p => [p.t, p.x, p.y])"); mx = 0
    for t, x, y in bl[::3]:
        q = P3(w, await st(min(n - 1, int(t * 10 + 1e-6))), *at(r, t - r['t0'])); mx = max(mx, math.hypot(q['x'] - x, q['y'] - y))
    good(len(bl) > 3 and mx < .01, f'🍂 hạt nhận đúng đường bay qua máy: lệch {mx:.4f} px')
    await blast({'re': {B: 'dodge'}})
    await ev("""(tag) => { const r = zcSolve(_T.A, _z()), t0 = r.path.t0, k = .4, ts = [t0-.1, t0+r.ev[0].tau, t0+r.ev[1].tau, t0+r.ev[1].tau+.6], c = makeCanvas(Math.round(W*k)*4, Math.round(H*k)), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      ts.forEach((t, j) => { const { i } = zcIdx(t), b = makeCanvas(W, H), bx = b.getContext('2d'); alClock = {i, t}; try { drawPuppet(bx, zcPose(t).pose, ppLipAt(i, 0)); } finally { alClock = null; } zcDrawAt(bx, t); x.drawImage(b, j*Math.round(W*k), 0, Math.round(W*k), Math.round(H*k)); }); window._png = c.toDataURL(); }""", tag)
    open('chuong_camera_3d_%s.png' % tag.replace(':', 'x'), 'wb').write(base64.b64decode((await ev("window._png")).split(',')[1]))

    # ---- đổi góc máy SAU khi đã phóng: cú gãy tính lại, chung 1 bước hoàn tác; tắt máy = như lúc chưa có máy
    BR = "() => { const b = ppPart(_T.T).brk || null, e = zcSolve(_T.A, _z()).ev.find(e => e.kind === 'break'); return [b, e ? Math.round((_z().ms || 0) + e.tau * 1000) : null, e ? e.y : null]; }"
    b0 = await ev(BR); u0 = await ev("undoStack.length"); await cam([look(200), look(170, 20)]); b1 = await ev(BR)
    good(b1[0] and [b1[0]['ms'], b1[0]['y']] == b1[1:] and b1[0]['dir'] == -b0[0]['dir'] and await ev("undoStack.length") == u0 + 1, f'đổi góc máy: cú gãy khớp đường bay mới, 1 bước hoàn tác')
    await ev("(async () => { await undo(); histFlush(); })()"); b2 = await ev(BR); good(b2 == b0, 'hoàn tác: cú gãy trở lại như trước')

async def group(pg, w, h, errs, tag):   # nhân vật nhiều góc 🔄
    ev = pg.evaluate
    def good(c, m):
        print(('OK ' if c else 'FAIL ') + tag + ' ' + m, flush=True)
        if not c: errs.append(tag + ' ' + m)
    await ev(f"createProject({w},{h},'chuong goc')"); await pg.wait_for_function(f"W==={w}&&H==={h}"); await ev(FIX); await ev(SEED); await ev("(async()=>{for(const g of vwAll()) for(const r of g) await rjWrite([[r,{...rjAuto(r,rjOf(r)).mapping,mirrorSwap:true}]]); histFlush();})()"); await pg.wait_for_timeout(400)
    F = await ev("S.frames.map(f => f.id)"); G = await ev("[T.A, T.B]")
    for g, x, y in ((G[0], .3, 90), (G[1], .7, 270)):
        r = await ev("async a => FrameStudio3D.setKeys(...a)", [g, [{'frameId': F[0], 'yaw': y, 'x': w * x, 'ease': 'linear'}, {'frameId': F[-1], 'yaw': y, 'x': w * x, 'end': True}]]); assert r['ok'], r
    R = await ev("vwAll().map(g => vwShown(S.frames[0], g).id)")
    r = await ev("async a => { const r = await FrameStudioCamera3D.setKeys(...a); histFlush(); return r; }", [[{'frameId': F[0], 'camera': {'fit': {'layerIds': R, 'angle': -40}}, 'ease': 'linear'}, {'frameId': F[-1], 'camera': {'fit': {'layerIds': R, 'angle': 50}}}]]); assert r['ok'], r
    q = await ev("""async () => { const [ga, gb] = [T.A, T.B].map(g => vwAll().find(q => q[0].vw.g === g)), f0 = S.frames[0], n = S.frames.length, a = vwShown(f0, ga), b = vwShown(f0, gb), seen = new Set(S.frames.map(f => vwShown(f, ga).id)), out = [];
      for (const re of ['hit', 'block', 'dodge']) for (let i = 0; i < n - 1; i++) { const f = S.frames[i], z = {id:'g1', at:f.id, ms:0, ch:.1, side:'R', tg:null, dir:1, sp:W*3, r:20, col:'#7fd8ff', re:{[b.id]: re}, pierce:false, v:.8, seed:1}, h = zcHand(a.id, 'R', zcT0(z)), P = zcPose(zcT0(z)), sh = vwShown(f, ga);
        if (!h) { out.push([re, i, 'mất tay']); continue; }
        const hp = zcHandPart(sh.id, 'R'), m = mApply(P.M[hp.id], hp.tip.x, hp.tip.y), ft = STG_ON.get(P.M).get(vwShown(f, gb).id), bb = zcBox(vwShown(f, gb).id, P.M, P.pose), c = c3Unview(stgOf(f), (bb[0]+bb[2])/2, (bb[1]+bb[3])/2, stgD()/ft.s); z.tg = {X:c.X, Z:c.Z, H:c.H};
        const r = await zcSet(a.id, z); histFlush(); out.push([re, i, Math.hypot(m.x-h.x, m.y-h.y) < .01, r.ev.map(e => [e.kind, zcMan(e.targetId) === T.B])]); }
      return {angles: seen.size, out}; }""")
    bad = [x for x in q['out'] if len(x) < 4 or not x[2] or x[3] != [[x[0], True]]]
    good(q['angles'] > 1 and not bad, f"nhân vật {q['angles']} góc đổi hình theo máy: chưởng ra từ góc đang hiện, chỉ B phản ứng, đúng 1 lần ({len(q['out'])} lần bắn) {bad[:4]}")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        async def one(w, h, tag, fn):   # 4 trang chạy cùng lúc cho nhanh
            pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
            await pg.goto('http://localhost:9759/index.html'); await pg.wait_for_timeout(1000); await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
            await fn(pg, w, h, errs, tag); await pg.close()
        await asyncio.gather(*[one(w, h, t, fn) for w, h, t in ((1280, 720, '16:9'), (720, 1280, '9:16')) for fn in (run, group)])
        print('ERR', errs)
        await b.close()
        if errs: raise SystemExit(1)

asyncio.run(main())

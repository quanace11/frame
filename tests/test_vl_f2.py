import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9835'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL F2] 📐 Giới hạn khớp cho mọi chuyển động (docs/giai-doan-2-vo-thuat.md, F2).
#   - dáng do cử chỉ / AI ghi thẳng vào (gối gập ngược) được vẽ trong giới hạn, dữ liệu gốc không bị ghi đè
#   - frame tự chuyển giữa 2 keyframe đi qua phía cho phép (không quay đường ngắn qua gối gập ngược), cả 🌊 phát mượt
#   - cử chỉ có sẵn trên võ sĩ mẫu: mọi frame nằm trong giới hạn
#   - lật nhân vật: giới hạn lật theo (gối vẫn gập đúng phía cơ thể)
#   - kéo bàn chân quá tầm: báo "Ngoài tầm", không kéo dài xương
#   - 🤪 bỏ giới hạn ở 1 frame: hình theo đúng số đã ghi, frame khác vẫn giữ; 1 bước hoàn tác; Thuộc tính có hàng; ZIP giữ
COMMON = r"""() => {
  window._rel = (f, id) => { const p = ppPart(id), par = ppPart(p.parent), M = ppMats(ppPoseFor0(f)), a = M[par.id], b = M[id];
    return Math.round((Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0])) / DEG * 10) / 10; };
  window._inside = (id, r) => jlInside(ppPart(id), r);
  window._seg = (f, id) => { const p = ppPart(id), par = ppPart(p.parent), M = ppMats(ppPoseFor0(f)), S0 = mApply(M[par.id], par.px, par.py), E = mApply(M[id], p.px, p.py), t = ppTipOf(p), H = mApply(M[id], t.x, t.y);
    return { L1: Math.hypot(E.x - S0.x, E.y - S0.y), L2: Math.hypot(H.x - E.x, H.y - E.y), cross: (E.x - S0.x) * (H.y - E.y) - (E.y - S0.y) * (H.x - E.x), H }; };
}"""
SETUP = r"""async () => {
  await createProject(1280, 720, 'F2');
  await kitAdd({ ...kitOpt, c: KIT_FIGHTERS[0].c, fighter: true });
  const rid = ppRoots()[0].id; setTool('puppet'); ppSel = rid; ppSyncBar();
  jlAuto();
  lyrParts(rid).filter(p => /^shin/.test(p.role)).forEach(p => { p.al = [-5, 150]; });   // võ sĩ mẫu đứng thẳng nhìn thẳng: chưa đoán được phía gập, đặt như kéo cung 📐
  const role = r => lyrParts(rid).find(p => p.role === r);
  for (let i = 1; i < 5; i++) { const f = frameCopyOf(S.frames[0]); S.frames.push(f); loaded.push(f); }
  histRebase(); render();
  return { rid, shin: role('shinL').id, leg: role('legL').id, fore: role('foreR').id, al: role('shinL').al, alF: role('foreR').al, n: lyrParts(rid).filter(p => p.al).length };
}"""
def ok(c, m, d=''):
    print(('OK ' if c else 'FAIL ') + m, d if not c else '')
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9835/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        r = await pg.evaluate(SETUP); await pg.evaluate(COMMON); rid, shin, fore = r['rid'], r['shin'], r['fore']
        print('giới hạn', r['al'], r['alF'], r['n'])
        ok(r['al'] and r['alF'] and r['n'] >= 7, '📐 cả người: gối, khuỷu, đầu, đùi có giới hạn')
        # ---- 1. a pose written straight in (gesture / AI) with the knee bent backwards
        lo, hi = r['al']; bad = lo - 60 if lo > -120 else hi + 60
        res = await pg.evaluate(f"""(() => {{ const f = S.frames[0], q = ppQ(f, '{shin}'); q.r = {bad}; f.ver++; return [_rel(f, '{shin}'), q.r, _inside('{shin}', _rel(f, '{shin}'))]; }})()""")
        ok(res[2] and res[1] == bad, f'gối gập ngược {bad}° được vẽ ở {res[0]}° (trong giới hạn), số đã ghi giữ nguyên', res)
        # ---- 2. tweens go through the allowed side
        tw = await pg.evaluate(f"""(() => {{ const p = ppPart('{shin}'), keep = p.al; p.al = [-100, 170];
          const [f0, f1, f2] = S.frames; f0.ppKey = true; f2.ppKey = true; f1.ppKey = false; ppQ(f0, '{shin}').r = -90; ppQ(f2, '{shin}').r = 160; ppRetween();
          const mid = ppPoseFor0(f1)['{shin}'].r, smooth = [0.2, 0.5, 0.8].map(u => ppPoseAt(0, f0.dur / 1000 * (1 - 0.16 * (1 - u)), false)['{shin}'].r);
          const out = [mid, jlInside(p, mid), smooth, smooth.every(v => jlInside(p, v))]; p.al = keep; return out; }})()""")
        ok(abs(tw[0] - 35) < 1 and tw[1] and tw[3], 'frame tự chuyển + 🌊 phát mượt đi qua phía cho phép (-90° → 160° qua 35°, không qua 180°)', tw)
        await pg.evaluate(f"(() => {{ S.frames.forEach(f => {{ const q = ppQ(f, '{shin}'); q.r = 0; f.ppKey = true; }}); ppRetween(); histRebase(); }})()")
        # ---- 3. built-in gestures stay inside the limits on every frame
        g = await pg.evaluate(f"""(async () => {{ selectFrame(0); ppSel = '{rid}'; const n0 = S.frames.length; for (const k of ['kick', 'punch', 'beg']) if (GESTURES[k]) await ppGesture(k);
          const lim = lyrParts('{rid}').filter(p => p.parent && jlHas(p)); let bad = [];
          S.frames.forEach((f, i) => lim.forEach(p => {{ const v = _rel(f, p.id); if (!jlInside(p, v)) bad.push([i, p.role, v]); }}));
          return [S.frames.length - n0, bad.slice(0, 5)]; }})()""")
        ok(g[0] > 0 and not g[1], f'cử chỉ (đá, đấm, quỳ): {g[0]} frame mới, mọi khớp trong giới hạn', g)
        await pg.evaluate("undo(); undo(); undo()"); await pg.wait_for_timeout(300)
        # ---- 4. flip: limits follow the facing
        fl = await pg.evaluate(f"""(() => {{ const f = S.frames[0]; ppQ(f, '{shin}').r = {(lo + hi) / 2}; f.ver++; const a = _seg(f, '{shin}').cross; ppQ(f, '{rid}').fl = 1; f.ver++; const b = _seg(f, '{shin}').cross; delete ppQ(f, '{rid}').fl; f.ver++; return [a, b]; }})()""")
        ok(fl[0] * fl[1] < 0, 'lật nhân vật: gối gập theo hướng mới (giới hạn lật theo)', fl)
        # ---- 5. too far: tell, never stretch
        far = await pg.evaluate(f"""(() => {{ const f = S.frames[0], s0 = _seg(f, '{shin}'); $('#toast').textContent = ''; action = {{ kind: 'test' }};
          const t = {{ x: s0.H.x + 900, y: s0.H.y + 400 }}; ppIKDrag(ppPart('{shin}'), t, f); action = null; const s1 = _seg(f, '{shin}');
          return [$('#toast').textContent, Math.abs(s1.L1 - s0.L1), Math.abs(s1.L2 - s0.L2), _inside('{shin}', _rel(f, '{shin}'))]; }})()""")
        ok('Ngoài tầm' in far[0] and far[1] < 0.5 and far[2] < 0.5 and far[3], 'kéo bàn chân quá tầm: báo Ngoài tầm, xương không dài ra, gối trong giới hạn', far)
        # ---- 6. 🤪 limits off on one frame (Thuộc tính row)
        await pg.evaluate(f"(() => {{ S.frames.forEach(f => {{ ppQ(f, '{shin}').r = {bad}; f.ppKey = true; ppLayerSetKey(f, '{rid}', true); f.ver++; }}); histRebase(); selectFrame(1); setTool('puppet'); ppSel = '{rid}'; }})()")
        row = await pg.evaluate("(() => { const g = propsFor(sdSel()).flatMap(x => x.rows || []).find(x => x.k === 'jx'); if (!g) return null; const t0 = g.text(); g.run(); return [t0, g.text()]; })()")
        ok(row and '✓' in row[0] and '🤪' in row[1], 'Thuộc tính → Layer: hàng 📐 Giới hạn khớp, chạm = 🤪 bỏ ở frame này', row)
        fr = await pg.evaluate(f"[_rel(S.frames[1], '{shin}'), _rel(S.frames[0], '{shin}'), _rel(S.frames[2], '{shin}')]")
        ok(abs(((fr[0] - bad + 540) % 360) - 180) < 0.5 and fr[1] != fr[0] and fr[2] != fr[0], f'🤪 frame 2 vẽ đúng {bad}° như đã ghi, frame khác vẫn giữ giới hạn', fr)
        await pg.evaluate("histFlush(); undo()"); await pg.wait_for_timeout(200)
        ok(await pg.evaluate(f"!(S.frames[1].pp['{rid}'] || {{}}).jx"), 'hoàn tác 1 bước bật lại giới hạn')
        await pg.evaluate("redo()"); await pg.wait_for_timeout(200)
        pre = await pg.evaluate(f"[(S.frames[1].pp['{rid}'] || {{}}).jx, ppPart('{shin}').al, _rel(S.frames[1], '{shin}')]")
        await pg.evaluate("()=>{ window._zip = null; window._mz = window._mz || makeZip; makeZip = files => { window._zip = window._mz(files); return window._zip; }; exportZip(); }")
        await pg.wait_for_function('window._zip', timeout=30000)
        await pg.evaluate("(async () => { const z = await window._zip; await importZip(new File([z instanceof Blob ? z : new Blob([z])], 'f2.zip')); })()"); await pg.wait_for_timeout(1500)
        await pg.evaluate(COMMON)
        post = await pg.evaluate(f"[(S.frames[1].pp['{rid}'] || {{}}).jx, ppPart('{shin}').al, _rel(S.frames[1], '{shin}')]")
        ok(pre == post and pre[0] == 1, 'ZIP mở lại giữ giới hạn và 🤪', [pre, post])
        ok(not errs, 'không có lỗi trang', errs)
        print('ERR', errs)
        await br.close()
asyncio.run(main())

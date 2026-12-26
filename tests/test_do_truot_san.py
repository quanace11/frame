import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, math
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9809'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 2.5D · PR 1A "Đo hiện trạng" (docs/2.5d.md): the standard pan scene built by code, then MEASURED, not fixed.
# Scene (1280×720): floor grid + a red stake under each ankle (bg layer = nấc Giữa), far mountain (🏔 Rất xa),
# player B standing far up the floor (Xa), player A near (Gần), bamboo in front (🔍 Rất gần). Nobody moves.
# Camera: ONE smooth key, 3 s, linear, pans left → right while zooming 1.2× → 1.36×, 🌊 Phát mượt on.
# Measured with the same functions the picture is drawn with (camAt + camApply, ppPoseAt + ppMats + zdApply):
#  - drift = screen distance between each ankle (shin tip) and its stake on the floor, at the start / middle / end
#    and every 1/24 s, played forwards and scrubbed backwards (must give the same numbers)
#  - parallax: how far bamboo / A / floor / B / mountain slide on screen over the pan
#  - play prep (buildPlayCache, cold), draw time per 24 fps video frame (mean, p95, frames over 41.7 ms), JS heap
# Control: the same scene with every layer at Giữa must show 0 drift (proves the measurement itself is right).
# Results: printed, tests/out/do_truot_san.json, picture tests/out/do_truot_san.png (green = stake, pink = ankle).
# Only sanity is asserted. The drift with Gần/Xa is the known problem PR 1B fixes: it is reported, not failed on.
SETUP = r"""(async () => {
  await createProject(1280, 720, '2.5D · đo hiện trạng');
  S.ppSmooth = true; S.showPP = true; S.showBg = true;
  const HY = Math.round(H * 0.42), f0 = curFrame(); f0.dur = 1000;
  const mk = (w, h, draw) => { const c = makeCanvas(w, h); draw(c.getContext('2d')); return c; };
  const addLayer = async (name, c, ox, oy, zd) => { const p = { id: newId(), name, lname: name, role: '', parent: null, z: 0, ox, oy, px: ox + c.width / 2, py: oy + c.height / 2, c, alts: [] };
    if (zd) p.zd = zd; await encodePart(p); ppPushChar([p]); return p; };
  // 🏔 far mountains (Rất xa), on the horizon
  const mtn = await addLayer('Núi', mk(Math.round(W * 0.9), Math.round(H * 0.26), x => { const w = x.canvas.width, h = x.canvas.height;
    x.fillStyle = '#8fa3b8'; x.beginPath(); x.moveTo(0, h); [[0.12, 0.35], [0.25, 0.7], [0.4, 0.1], [0.55, 0.6], [0.7, 0.25], [0.85, 0.65], [1, 0.4]].forEach(([u, v]) => x.lineTo(u * w, v * h)); x.lineTo(w, h); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0.36 * w, 0.22 * h); x.lineTo(0.4 * w, 0.1 * h); x.lineTo(0.44 * w, 0.22 * h); x.fill(); }), Math.round(W * 0.05), HY - Math.round(H * 0.26), 2);
  // two players: B far (Xa), A near (Gần)
  const place = (parts, foot, tall) => {
    const root = parts.find(p => !p.parent), f = curFrame(); f.pp = f.pp || {};
    const ext = () => { const M = ppMats(f.pp); let y0 = 1e9, y1 = -1e9; parts.forEach(p => { const m = M[p.id]; [[p.ox, p.oy], [p.ox + p.c.width, p.oy + p.c.height]].forEach(([x, y]) => { const q = mApply(m, x, y); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }); }); return y1 - y0; };
    f.pp[root.id] = { r: 0, dx: 0, dy: 0, sx: 1, sy: 1 }; const s = tall / ext(); f.pp[root.id].sx = s; f.pp[root.id].sy = s;
    const M = ppMats(f.pp), sh = parts.filter(p => /^shin/.test(p.role)).map(p => mApply(M[p.id], p.tip.x, p.tip.y));
    f.pp[root.id].dx = foot.x - (sh[0].x + sh[1].x) / 2; f.pp[root.id].dy = foot.y - Math.max(sh[0].y, sh[1].y);
    if (foot.zd) root.zd = foot.zd;
    return root;
  };
  const B = place(await kitAdd({ ...kitOpt, num: 9 }), { x: W * 0.66, y: H * 0.64, zd: 1 }, H * 0.3);
  const A = place(await kitAdd({ ...kitOpt, num: 10 }), { x: W * 0.34, y: H * 0.9, zd: -1 }, H * 0.56);
  // 🎋 bamboo in front (Rất gần), at the left edge
  const bam = await addLayer('Trúc', mk(Math.round(W * 0.07), Math.round(H * 0.98), x => { const w = x.canvas.width, h = x.canvas.height; x.fillStyle = '#3f8f3a'; x.fillRect(w * 0.3, 0, w * 0.4, h);
    x.fillStyle = '#2b6b28'; for (let y = h * 0.12; y < h; y += h * 0.16) x.fillRect(w * 0.25, y, w * 0.5, h * 0.012);
    x.fillStyle = '#4fae47'; for (let y = h * 0.2; y < h; y += h * 0.3) { x.beginPath(); x.ellipse(w * 0.75, y, w * 0.3, h * 0.025, -0.5, 0, 7); x.fill(); } }), Math.round(W * 0.03), Math.round(H * 0.01), -2);
  // ankles + their stakes (the ankle on the floor before the camera moves = the anchor)
  const f = curFrame(), M0 = ppMats(f.pp), feet = [];
  for (const [nm, r] of [['A', A], ['B', B]]) S.pp.parts.filter(p => /^shin/.test(p.role) && ppCharOf(p) === r.id).forEach(p => feet.push({ who: nm, id: p.id, side: p.role.slice(-1), anchor: mApply(M0[p.id], p.tip.x, p.tip.y) }));
  // floor: sky, ground, perspective grid, stakes
  const bg = bgOf(f); await ensureLoaded(bg); const x = bg.canvas.getContext('2d');
  const sky = x.createLinearGradient(0, 0, 0, HY); sky.addColorStop(0, '#cfe6f7'); sky.addColorStop(1, '#eef6fb'); x.fillStyle = sky; x.fillRect(0, 0, W, HY);
  x.fillStyle = '#efe3c8'; x.fillRect(0, HY, W, H - HY); x.strokeStyle = '#c7b48d'; x.lineWidth = 1.5;
  for (let k = -12; k <= 12; k++) { x.beginPath(); x.moveTo(W / 2, HY); x.lineTo(W / 2 + k * W * 0.16, H * 1.6); x.stroke(); }
  for (let k = 1; k <= 14; k++) { const y = HY + (H - HY) * (Math.pow(1.32, k) - 1) / (Math.pow(1.32, 14) - 1) * 1.05; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
  x.strokeStyle = '#d32f2f'; x.lineWidth = 3; feet.forEach(q => { const a = q.anchor; x.beginPath(); x.arc(a.x, a.y, 9, 0, 7); x.moveTo(a.x - 14, a.y); x.lineTo(a.x + 14, a.y); x.moveTo(a.x, a.y - 14); x.lineTo(a.x, a.y + 14); x.stroke(); });
  bg.ver++; f.ver++;
  // 3 frames × 1 s, nobody moves; one smooth camera key on frame 1 for the whole 3 s
  f.cam = { z: 1.36, x: W * 0.62, y: H * 0.55, tr: 'smooth', d: 3, e: 'linear', s: { z: 1.2, x: W * 0.42, y: H * 0.55 } };
  for (let k = 0; k < 2; k++) { const g = frameCopyOf(f, false); g.dur = 1000; S.frames.push(g); loaded.push(g); }
  buildStrip(); await selectFrame(0); requestRender();
  window._T = { A: A.id, B: B.id, bam: bam.id, mtn: mtn.id, feet, zd: { [A.id]: -1, [B.id]: 1, [bam.id]: -2, [mtn.id]: 2 } };
  return { n: S.frames.length, W, H, feet: feet.length, total: frameStartTimes()[S.frames.length] };
})()"""
# where everything lands on screen at film time t (the same functions as drawFrameFx0 + ppLiveOver + drawPuppet)
MEASURE = r"""(() => {
  const T = frameStartTimes(), n = S.frames.length, cx = document.createElement('canvas').getContext('2d');
  window._at = t => {
    let i = 0; while (i < n - 1 && T[i + 1] <= t + 1e-9) i++; const tIn = t - T[i];
    const cam = camAt(i, tIn); cx.resetTransform(); camApply(cx, cam, 0, 0, 0); const D = cx.getTransform(), C = [D.a, D.b, D.c, D.d, D.e, D.f];
    let pose = ppPoseAt(i, tIn, false); const lip = bwLipAt(i, tIn, ppLipAt(i, tIn)); if (lip && lip.mv) pose = ppApplyMv(pose, lip.mv);
    const M = ppMats(pose); zdCam = zdAny() ? { z: cam.z, x: cam.x, y: cam.y } : null; try { zdApply(M); } finally { zdCam = null; }
    const feet = _T.feet.map(q => { const p = ppPart(q.id), a = mApply(C, q.anchor.x, q.anchor.y), k = mApply(C, ...Object.values(mApply(M[p.id], p.tip.x, p.tip.y)));
      return { who: q.who, side: q.side, ax: a.x, ay: a.y, kx: k.x, ky: k.y, d: Math.hypot(k.x - a.x, k.y - a.y) }; });
    const lay = {}; for (const id of [_T.bam, _T.A, _T.B, _T.mtn]) { const p = ppPart(id); lay[id] = mApply(C, ...Object.values(mApply(M[id], p.px, p.py))); }
    lay.floor = mApply(C, W / 2, H * 0.8);
    return { t, i, tIn, z: cam.z, x: cam.x, y: cam.y, feet, lay };
  };
  window._run = (back) => { const out = []; for (let k = 0; k <= 72; k++) out.push(_at((back ? 72 - k : k) / 24)); if (back) out.reverse(); return out; };
  window._setZd = on => { for (const id in _T.zd) { const p = ppPart(id); if (on) p.zd = _T.zd[id]; else delete p.zd; } };
  return true;
})()"""
TIMING = r"""(async () => {
  const mem = () => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : null;
  const out = { heap0: mem(), prep: [] };
  for (let k = 0; k < 3; k++) { freePlayCache(); const t0 = performance.now(); const ok = await buildPlayCache(null); out.prep.push({ ms: Math.round((performance.now() - t0) * 10) / 10, ok }); }
  out.cache = S.frames.map(f => f.play ? f.play.width + 'x' + f.play.height : null); out.cacheMB = Math.round(S.frames.reduce((s, f) => s + (f.play ? f.play.width * f.play.height * 4 : 0), 0) / 1048576 * 10) / 10;
  out.heap1 = mem();
  const c = makeCanvas(W, H), x = c.getContext('2d', { willReadFrequently: false }), T = frameStartTimes(), n = S.frames.length, ms = [];
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k < 72; k++) {   // pass 0 = warm-up, pass 1 = measured
    const t = k / 24; let i = 0; while (i < n - 1 && T[i + 1] <= t + 1e-9) i++; const tIn = t - T[i];
    const t0 = performance.now(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    drawFrameFx(x, i, S.frames[i].play, t, tIn, null, ppLiveOver(i, tIn, false)); x.getImageData(0, 0, 1, 1);   // getImageData = wait for the GPU
    if (pass) ms.push(performance.now() - t0);
  }
  const s = [...ms].sort((a, b) => a - b), r = v => Math.round(v * 100) / 100;
  out.draw = { n: ms.length, mean: r(ms.reduce((a, b) => a + b, 0) / ms.length), p50: r(s[Math.floor(s.length * 0.5)]), p95: r(s[Math.min(s.length - 1, Math.floor(s.length * 0.95))]), max: r(s[s.length - 1]), over: ms.filter(v => v > 1000 / 24).length };
  out.heap2 = mem();
  out.env = { ua: navigator.userAgent, cores: navigator.hardwareConcurrency, mem: navigator.deviceMemory || null, dpr: devicePixelRatio, pq: pqLv(), build: (document.querySelector('meta[name=fs-build]') || {}).content || null };
  return out;
})()"""
# 3 moments of the real picture side by side, stake (green) and ankle (pink) marked; ankles that left the picture are not checked
SHOT = r"""((ts) => { const o = makeCanvas(W * ts.length / 2, H / 2), ox = o.getContext('2d'), T = frameStartTimes(), n = S.frames.length, chk = [];
  ts.forEach((t, j) => { const c = makeCanvas(W, H), x = c.getContext('2d'); let i = 0; while (i < n - 1 && T[i + 1] <= t + 1e-9) i++; const tIn = t - T[i];
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); drawFrameFx(x, i, S.frames[i].play, t, tIn, null, ppLiveOver(i, tIn, false));
    const m = _at(t), only = makeCanvas(W, H), oc = only.getContext('2d'); drawFrameFx0(oc, i, makeCanvas(W, H), t, tIn, null, ppLiveOver(i, tIn, false));   // characters alone, no floor
    m.feet.filter(q => Math.round(q.kx) >= 0 && Math.round(q.ky) >= 0 && Math.round(q.kx) < W && Math.round(q.ky) < H).forEach(q => chk.push({ t, who: q.who, side: q.side, a: oc.getImageData(Math.round(q.kx), Math.round(q.ky), 1, 1).data[3] }));
    m.feet.forEach(q => { x.lineWidth = 3; x.strokeStyle = '#00c853'; x.beginPath(); x.arc(q.ax, q.ay, 7, 0, 7); x.stroke(); x.strokeStyle = '#ff2fa0'; x.beginPath(); x.arc(q.kx, q.ky, 4, 0, 7); x.stroke(); x.beginPath(); x.moveTo(q.ax, q.ay); x.lineTo(q.kx, q.ky); x.stroke(); });
    x.font = 'bold 34px sans-serif'; x.fillStyle = '#000a'; x.fillRect(0, 0, 330, 50); x.fillStyle = '#fff'; x.fillText(`t = ${t.toFixed(1)} s · zoom ${m.z.toFixed(2)}×`, 12, 36);
    ox.drawImage(c, j * W / 2, 0, W / 2, H / 2); });
  return { url: o.toDataURL('image/png'), chk }; })"""

def r2(v): return round(v, 2)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--enable-precise-memory-info'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto('http://localhost:9809/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ')
        info = await pg.evaluate(SETUP); print('scene', info)
        if info != {'n': 3, 'W': 1280, 'H': 720, 'feet': 4, 'total': 3}: errs.append('scene should be 3 frames × 1 s at 1280×720 with 4 ankles: %s' % info)
        await pg.evaluate(MEASURE); await pg.wait_for_timeout(300)
        # control: every layer at Giữa → ankles never leave their stakes (the measurement itself is right)
        await pg.evaluate("_setZd(false)")
        ctl = max(q['d'] for s in await pg.evaluate("_run(false)") for q in s['feet'])
        print('control (all Giữa) max drift px', r2(ctl))
        if ctl > 0.5: errs.append('with every layer at Giữa the ankles should stay on their stakes: %.2f px' % ctl)
        # the real scene: Gần / Xa / Rất gần / Rất xa
        await pg.evaluate("_setZd(true)")
        fw = await pg.evaluate("_run(false)"); bw = await pg.evaluate("_run(true)")
        diff = max(abs(a[k] - b_[k]) for a, b_ in zip(fw, bw) for k in ('z', 'x', 'y')) if len(fw) == len(bw) else 1e9
        diff = max(diff, max((abs(qa['d'] - qb['d']) for a, b_ in zip(fw, bw) for qa, qb in zip(a['feet'], b_['feet'])), default=1e9))
        if diff > 1e-6: errs.append('scrubbing backwards should land on the same numbers: %g' % diff)
        z0, z1 = fw[0]['z'], fw[-1]['z']; print('zoom', r2(z0), '→', r2(z1), 'cam x', r2(fw[0]['x']), '→', r2(fw[-1]['x']))
        if abs(z0 - 1.2) > 0.01 or abs(z1 - 1.36) > 0.01: errs.append('camera should zoom 1.2× → 1.36×: %s → %s' % (z0, z1))
        drift = {}
        for name, s in (('start', fw[0]), ('middle', fw[36]), ('end', fw[-1])):
            drift[name] = {f"{q['who']}{q['side']}": r2(q['d']) for q in s['feet']}
            print('drift', name, 't=%.1fs' % s['t'], drift[name])
        mx = {}
        for q in (q for s in fw for q in s['feet']):
            k = q['who']; mx[k] = max(mx.get(k, 0), q['d'])
        print('max drift px over 3 s:', {k: r2(v) for k, v in mx.items()}, '(target ≤ 2 px)')
        ids = await pg.evaluate("_T")
        names = {ids['bam']: 'bamboo (Rất gần)', ids['A']: 'A (Gần)', 'floor': 'floor (Giữa)', ids['B']: 'B (Xa)', ids['mtn']: 'mountain (Rất xa)'}
        par = {nm: r2(math.hypot(fw[-1]['lay'][k]['x'] - fw[0]['lay'][k]['x'], fw[-1]['lay'][k]['y'] - fw[0]['lay'][k]['y'])) for k, nm in names.items()}
        print('slide on screen over the pan px', par)
        if not (par['bamboo (Rất gần)'] > par['A (Gần)'] > par['floor (Giữa)'] > par['B (Xa)'] > par['mountain (Rất xa)']):
            errs.append('near layers should slide more than far ones: %s' % par)
        tm = await pg.evaluate(TIMING)
        print('play prep (cold, 3×) ms', [x['ms'] for x in tm['prep']], 'cache', tm['cache'], tm['cacheMB'], 'MB')
        print('draw per 24 fps frame ms', tm['draw'], '(budget 41.7)')
        print('JS heap MB', tm['heap0'], '→', tm['heap1'], '→', tm['heap2'])
        if not all(x['ok'] for x in tm['prep']): errs.append('play cache should build: %s' % tm['prep'])
        if tm['draw']['n'] != 72 or not all(math.isfinite(tm['draw'][k]) for k in ('mean', 'p95', 'max')): errs.append('draw timing: %s' % tm['draw'])
        # the measured ankle is where the boot is really drawn (the numbers match the picture)
        sh = await pg.evaluate(SHOT, [0, 1.5, 3])
        off = [c for c in sh['chk'] if c['a'] < 200]
        if len(sh['chk']) < 8 or off: errs.append('measured ankle should sit on the drawn foot: %s' % sh['chk'])
        import base64; open('do_truot_san.png', 'wb').write(base64.b64decode(sh['url'].split(',', 1)[1]))
        res = {'scene': info, 'camera': {'zoom': [r2(z0), r2(z1)], 'x': [r2(fw[0]['x']), r2(fw[-1]['x'])], 'seconds': 3, 'ease': 'linear'},
               'depth': {'A': 'Gần (-1)', 'B': 'Xa (1)', 'bamboo': 'Rất gần (-2)', 'mountain': 'Rất xa (2)', 'floor/stakes': 'Giữa (bg)'},
               'drift_px': drift, 'drift_max_px': {k: r2(v) for k, v in mx.items()}, 'control_all_middle_px': r2(ctl), 'slide_px': par,
               'per_24th': [{'t': r2(s['t']), **{f"{q['who']}{q['side']}": r2(q['d']) for q in s['feet']}} for s in fw],
               'timing': tm}
        json.dump(res, open('do_truot_san.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        await b.close()
        print('ERR', errs)

asyncio.run(main())

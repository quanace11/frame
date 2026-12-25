import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# Nhân vật lật gương (mảnh gốc `fl`, vd. góc nhìn dùng hình lật) phải tạo dáng, đánh nhau đúng như nhân vật thường;
# 🧍 Kho nhân vật: tên layer, nút trên thẻ không đè nhau, nhân vật cao hơn khung được thu vừa. Chỉ dùng cầu thủ / võ sĩ mẫu vẽ bằng code.
PORT = 9917
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c, info=''):
    print(('OK  ' if c else 'FAIL') + ' ' + name + (f' {info}' if info != '' else ''))
    if not c: fails.append(name)
# 2 võ sĩ mẫu; `fl` = lật gương người thứ nhất
SETUP = r"""async ([w, h, fl]) => {
  await createProject(w, h, 'lat'); for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f = curFrame(), [a, b] = ppRoots().map(p => p.id); window._ab = [a, b];
  for (const id of [a, b]) ppOffSet(f, id, 0);
  if (fl) { const c0 = vwBox(f, a); ppQ(f, a).fl = 1; const c1 = vwBox(f, a); ppQ(f, a).dx = (ppQ(f, a).dx || 0) + c0.x - c1.x; }
  fcShift(f, a, W * .3 - fcX(f, a), 0); fcShift(f, b, W * .7 - fcX(f, b), 0); ppSel = a; histRebase();
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(800); await pg.click('text=Bắt đầu vẽ')
        ev = pg.evaluate
        for fl in (0, 1):
            tag = 'mirrored' if fl else 'normal'
            await ev(SETUP, [1280, 720, fl])
            # IK: bàn tay / bàn chân tới đúng chỗ kéo
            r = await ev(r"""() => { const f = curFrame(), out = {}; for (const role of ['foreL', 'foreR', 'shinL', 'shinR']) {
              const p = lyrParts(_ab[0]).find(q => q.role === role), up = ppPart(p.parent), M = ppMats(ppPoseFor(f)), s = mApply(M[up.id], up.px, up.py), t = ppTipOf(p), h = mApply(M[p.id], t.x, t.y), L = Math.hypot(h.x - s.x, h.y - s.y);
              const to = { x: s.x + L * .5, y: s.y + L * .6 }; ppIKDrag(p, to, f); const g = mApply(ppMats(ppPoseFor(f))[p.id], t.x, t.y); out[role] = Math.hypot(g.x - to.x, g.y - to.y); } return out; }""")
            ok(f'{tag}: IK puts hands and feet on the target', all(v < 1.5 for v in r.values()), {k: round(v, 2) for k, v in r.items()})
            # góc tay tuyệt đối (tư thế mẫu, cử chỉ)
            r = await ev(r"""() => { const f = curFrame(); ppApplyAbs(f, { armL: 200, foreL: 250, armR: -20, foreR: 30, legL: 100 }, _ab[0]); const M = ppMats(ppPoseFor(f));
              return Object.entries({ armL: 200, foreL: 250, armR: -20, foreR: 30, legL: 100 }).map(([role, want]) => { const p = lyrParts(_ab[0]).find(q => q.role === role), t = ppTipOf(p), a = mApply(M[p.id], p.px, p.py), z = mApply(M[p.id], t.x, t.y); return Math.abs(wrapRad(Math.atan2(z.y - a.y, z.x - a.x) - want * DEG)) / DEG; }); }""")
            ok(f'{tag}: pose angles are screen angles', max(r) < 0.6, [round(v, 2) for v in r])
            # kéo xoay: mảnh đi theo ngón tay
            await ev("()=>{ setTool('puppet'); ppDrag='rotate'; ppSyncBar(); fitView(); const p=lyrParts(_ab[0]).find(q=>q.role==='armL'); ppSel=p.id; render(); }"); await pg.wait_for_timeout(200)
            r = await ev(r"""() => { const f = curFrame(), p = lyrParts(_ab[0]).find(q => q.role === 'armL'), at = () => mApply(ppMats(ppPoseFor(f))[p.id], ppTipOf(p).x, ppTipOf(p).y), s = mApply(ppMats(ppPoseFor(f))[p.id], p.px, p.py), h = at();
              const a0 = Math.atan2(h.y - s.y, h.x - s.x), L = Math.hypot(h.x - s.x, h.y - s.y) * .7, a1 = a0 + .6, P = a => ({ x: s.x + L * Math.cos(a), y: s.y + L * Math.sin(a) });
              return { p0: P(a0), p1: P(a1), a1 }; }""")
            await ev(r"""([r]) => { const f = curFrame(), p = lyrParts(_ab[0]).find(q => q.role === 'armL'); window._rot = [p, r]; }""", [r])
            got = await ev(r"""() => { const [p, r] = _rot, f = curFrame(); const wp = mApply(ppMats(ppPoseFor(f))[p.id], p.px, p.py); action = { kind: 'pprot', part: p, wp, r0: ppQ(f, p.id).r || 0, a0: Math.atan2(r.p0.y - wp.y, r.p0.x - wp.x), before: ppState(f) };
              ppMove(r.p1); action = null; const M = ppMats(ppPoseFor(f)), t = ppTipOf(p), s = mApply(M[p.id], p.px, p.py), h = mApply(M[p.id], t.x, t.y); return Math.abs(wrapRad(Math.atan2(h.y - s.y, h.x - s.x) - r.a1)) / DEG; }""")
            ok(f'{tag}: a rotated arm follows the finger', got < 1.5, round(got, 2))
        # 🥋 đánh nhau: người lật gương không gập gối ngược, không trượt chân; số frame trả về = số frame thêm
        await ev(SETUP, [1280, 720, 1])
        r = await ev(r"""async () => { const n0 = S.frames.length, n = await fcApply({ a: _ab[0], b: _ab[1], beats: [{ by: 'a', atk: 'punch', re: 'block' }, { by: 'b', atk: 'kick', re: 'hit' }], dur: 80, fx: true, lock: true, reach: 'step', hitMs: 0 });
          const ends = S.frames.map(f => { const M = ppMats(ppPoseFor0(f)); return Math.max(...lyrParts(_ab[0]).filter(p => /^shin/.test(p.role)).map(p => mApply(M[p.id], ppTipOf(p).x, ppTipOf(p).y).y)); });
          const kick = new Set(FC_OUT.steps.filter(s => s.actor === _ab[0]).flatMap(s => { const a = S.frames.findIndex(f => f.id === s.from), b = S.frames.findIndex(f => f.id === s.to); return Array.from({ length: b - a + 1 }, (_, k) => a + k); }));
          return { n, last: S.frames.length - 1, n0, lift: Math.max(...ends.map((y, i) => kick.has(i) ? 0 : Math.abs(y - ends[0]))), ev: FC_OUT.events.filter(e => e.kind === 'block' || e.kind === 'hit').length }; }""")
        ok('fight with a mirrored fighter: supporting foot stays on the ground', r['lift'] < 0.02 * 720, r)
        # ⚔ có vũ khí: app chèn thêm hình cho mũi kiếm đi mượt, số frame trả về phải gồm cả chúng
        await ev(SETUP, [1280, 720, 0])
        r = await ev(r"""async () => { for (const id of _ab) { await prAdd('sword'); const w = ppRoots().filter(p => p.prop).sort((x, y) => y.z - x.z)[0]; ppOffSet(curFrame(), w.id, 0); await prHold(w.id, lyrParts(id).find(p => p.role === (id === _ab[0] ? 'foreR' : 'foreL')).id); }
          const n = await fcApply({ a: _ab[0], b: _ab[1], beats: FC_TPL.sword[1].map(x => ({ ...x })), dur: 42, fx: true, lock: true, reach: 'step', hitMs: 0, rh: { on: true, pre: 1, wind: 1, rel: 1, fol: 1, rec: 1, stop: 1 }, hr: true }); return { n, last: S.frames.length - 1 }; }""")
        ok('sword fight reports every frame it used', r['n'] == r['last'], r)
        # 🩺 góc của nhân vật nhiều góc: không báo nhầm trái ↔ phải
        r = await ev(r"""() => { const a = ppPart(_ab[0]), ps = lyrParts(a.id), sw = () => { for (const [x, y] of [['armL', 'armR'], ['foreL', 'foreR'], ['legL', 'legR'], ['shinL', 'shinR']]) { const p = ps.find(q => q.role === x), q = ps.find(z => z.role === y); p.role = y; q.role = x; } };
          const n = () => rkCheck(a.id).issues.filter(i => i.code === 'SIDE').length; sw(); const single = n(); a.vw = { g: 'g', k: 'front' }; const view = n(); delete a.vw; sw(); return { single, view }; }""")
        ok('🩺 left/right warning: kept for a single character, not for an angle of a group', r['single'] == 2 and r['view'] == 0, r)
        # 🧍 Kho: tên, cỡ, nút
        await ev(r"""async () => { await charLibStore(lyrParts(_ab[0]), 'Kiếm khách áo trắng', { link: false }); const L = await charLib(), rec = await charRecOf(L[0].id); rec.h = 1920; rec.w = 1080; for (const q of rec.parts) if (!q.parent) delete q.lname; await idbPut('char:' + L[0].id, rec); await createProject(1280, 300, 'thap'); }""")
        r = await ev(r"""async () => { const L = await charLib(); await charLibAdd(L[0].id); const r = ppRoots()[0], b = vwBox(curFrame(), r.id); return { name: lyrName(r), top: b.y - b.h, bottom: b.y, H, n: S.pp.parts.length }; }""")
        ok('layer keeps the name from the kho', r['name'].startswith('Kiếm khách áo trắng'), r['name'])
        ok('a character taller than the frame is fitted, head to foot', r['top'] >= -1 and r['bottom'] <= r['H'] + 1, r)
        await ev("()=>{histCheck&&histCheck()}"); await pg.wait_for_timeout(600); await ev("()=>undo()"); await pg.wait_for_timeout(300)
        ok('one undo takes it away', await ev("!S.pp || S.pp.parts.length===0"))
        await ev("void charLibDialog()"); await pg.wait_for_selector('#chList .ch-item'); await pg.wait_for_timeout(300)
        r = await ev(r"""() => { const it = document.querySelector('#chList .ch-item'), c = it.getBoundingClientRect(), B = [...it.querySelectorAll('.btn')].map(x => x.getBoundingClientRect()); return { inside: B.every(q => q.left >= c.left - 1 && q.right <= c.right + 1), big: B.every(q => q.height >= 42 && q.width >= 42), over: B.some((q, i) => B.some((z, j) => j > i && q.left < z.right - 1 && z.left < q.right - 1 && q.top < z.bottom - 1 && z.top < q.bottom - 1)), n: B.length }; }""")
        ok('kho card: every button inside its card, none overlapping', r['inside'] and r['big'] and not r['over'], r)
        await pg.screenshot(path='nhan_vat_lat_kho.png')
        await b.close(); print('ERR', errs)
        if fails or errs: sys.exit(1)
asyncio.run(main())

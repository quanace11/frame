import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9763'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL A2] Tầm đánh và né (docs/2.5d-chia-viec.md, mục A2), 🥋 Biên đạo chiến đấu với Căn điểm chạm bật.
# Thử đấm, đá, đỡ, né trên 2 bộ xương khác tỉ lệ (mẫu: 2 võ sĩ như nhau / A nhỏ 0,8 tay dài 1,35, B to 1,15) ở 2 độ sâu
# trên sân khấu (bàn chân y = 590 đúng cỡ, y = 470 xa hơn):
#   - đòn trúng / đỡ: điểm chạm (event x, y) nằm trong hình mảnh đích của người kia (đọc alpha của hình mảnh)
#   - xa quá tầm: bước lấy đà (Bước tới) hoặc hụt (Đánh hụt); chân trụ ≤ 2 px trong từng pha trụ
#   - thử lỗi: trùng hình nhưng lệch Z / xa quá tầm / đã né → không mốc trúng, không tiếng trúng, không rung / chớp,
#     không dời gốc (người kia đứng yên, gốc người đánh không nhảy)
#   - tắt Căn điểm chạm = như cũ; hoàn tác / làm lại 1 bước
SETUP = r"""async ([o]) => {
  await createProject(1280, 720, 'A2');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f = curFrame(), [a, b] = ppRoots().map(p => p.id);
  for (const id of [a, b]) ppOffSet(f, id, 0);
  if (o.prop) {   // bộ xương thứ 2: A nhỏ, tay dài; B to
    ppQ(f, a).sx = ppQ(f, a).sy = 0.8; for (const p of lyrParts(a)) if (/^(arm|fore)[LR]$/.test(p.role)) ppQ(f, p.id).sy = 1.35;
    ppQ(f, b).sx = ppQ(f, b).sy = 1.15;
  }
  await stgSet({ hy: 288, ry: 590, on: { [a]: 1, [b]: 1 } }, S.frames);
  const place = (id, x, y) => { const v = stgXZH(f, id), q = ppQ(f, id); q.dx = (q.dx || 0) + x - v.ft.x; q.dy = (q.dy || 0) + y - v.ft.y; };
  const s = o.right ? 1 : -1; place(a, W / 2 + s * o.gap * W / 2, o.foot); place(b, W / 2 - s * o.gap * W / 2, o.footB || o.foot);
  histRebase();
  window._ab = [a, b];
  const n = await fcApply({ a, b, beats: [o.beat], dur: 80, fx: true, hitMs: 0, lock: o.lock !== false, reach: o.reach || 'step' });
  return n;
}"""
MEASURE = r"""(n) => {
  const [a, b] = window._ab, fr = S.frames.slice(0, n + 1);
  const at = (i, p, pt) => mApply(ppMats(ppPoseFor0(fr[i]))[p.id], pt.x, pt.y);
  // điểm pt nằm trong hình mảnh p ở frame i (alpha > 30, bán kính 2 px)
  const inside = (i, p, pt) => { const P = ppPoseFor0(fr[i]), M = ppMats(P), im = ppImg(p, P[p.id]), l = mApply(mInv(M[p.id]), pt.x, pt.y), A = ppAlphaH(im.holder);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = Math.floor(l.x - im.x) + dx, y = Math.floor(l.y - im.y) + dy; if (x >= 0 && y >= 0 && x < im.c.width && y < im.c.height && A[y * im.c.width + x] > 30) return true; } return false; };
  const ev = FC_OUT.events, hitEv = ev.find(e => e.kind === 'hit' || e.kind === 'block');
  const r = { n, events: ev.map(e => e.kind + (e.reason ? ':' + e.reason : '')), stepIn: FC_OUT.steps.filter(q => q.side === 'in').length,
    sfx: (S.audio.sfx || []).map(x => x.kind), flash: fr.filter(x => x.flash).length, shake: fr.filter(x => x.shake).length };
  if (hitEv) {
    const i = fr.findIndex(x => x.id === hitEv.frameId), tp = ppPart(hitEv.targetPartId), hand = ppPart(hitEv.partId), tip = at(i, hand, ppTipOf(hand));
    r.target = tp.role; r.inZone = inside(i, tp, { x: hitEv.x, y: hitEv.y }); r.tipErr = Math.hypot(tip.x - hitEv.x, tip.y - hitEv.y);
    r.zoneOk = hitEv.kind !== 'block' || /^(fore|arm)[LR]$/.test(tp.role);
  }
  // pha trụ ≤ 2 px (bỏ các frame thuộc pha bước app ghi)
  r.feet = {};
  for (const [who, nm] of [[a, 'A'], [b, 'B']]) for (const sd of ['L', 'R']) {
    const shin = lyrParts(who).find(p => p.role === 'shin' + sd), pos = fr.map((_, i) => at(i, shin, ppTipOf(shin))), swing = new Set();
    for (const st of FC_OUT.steps) if (st.actor === who && st.foot === sd) { const i0 = fr.findIndex(x => x.id === st.from), i1 = fr.findIndex(x => x.id === st.to); for (let i = i0; i < (i1 > i0 ? i1 : i0 + 1); i++) swing.add(i); }
    let anchor = pos[0], worst = 0;
    pos.forEach((p, i) => { if (swing.has(i)) { anchor = null; return; } if (!anchor) { anchor = p; return; } worst = Math.max(worst, Math.hypot(p.x - anchor.x, p.y - anchor.y)); });
    r.feet[nm + sd] = +worst.toFixed(2);
  }
  // hụt: người kia đứng yên ở dáng đầu; gốc người đánh không nhảy (bước lớn nhất giữa 2 frame liền nhau của tâm hông)
  const piv = i => lyrParts(b).filter(p => !/^(leg|shin)[LR]$/.test(p.role)).map(p => at(i, p, { x: p.px, y: p.py })), p0 = piv(0);   // thân, đầu, tay (chân: đo ở pha trụ)
  r.defStill = fr.every((_, i) => piv(i).every((q, k) => Math.hypot(q.x - p0[k].x, q.y - p0[k].y) <= 0.5));
  const root = ppPart(a), hip = fr.map((_, i) => at(i, root, { x: root.px, y: root.py }));
  r.rootJump = +Math.max(...hip.slice(1).map((p, i) => Math.hypot(p.x - hip[i].x, p.y - hip[i].y))).toFixed(1);
  // trùng hình: trong lúc đánh, đầu nắm tay / bàn chân của A (đứng bên trái) đi qua giữa hình B, ngang tầm thân B
  const sw = ev.find(e => e.kind === 'miss'); if (sw) r.overlap = fr.some((_, i) => { const bx = fcBounds(fr[i], lyrParts(b)); return lyrParts(a).filter(p => /^(fore|shin)[LR]$/.test(p.role)).some(g => { const t = at(i, g, ppTipOf(g)); return t.x >= (bx.l + bx.r) / 2 && t.y >= bx.t && t.y <= bx.b; }); });
  return r;
}"""
HIT_SFX = {'punch', 'slap', 'crash'}
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9763/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        run = lambda o: pg.evaluate(SETUP, [o])
        table = []
        BEATS = [('punch', 'hit'), ('kick', 'hit'), ('punch', 'block'), ('kick', 'block'), ('punch', 'dodge'), ('kick', 'dodge')]
        print('xương  chân y  đòn            frame  bước  sự kiện                 đích     trong vùng  chân trụ lớn nhất')
        for prop in [0, 1]:
            for foot in [590, 470]:
                for atk, re in BEATS:
                    for gap in [0.06, 0.32]:
                        o = {'prop': prop, 'foot': foot, 'gap': gap, 'right': gap > 0.1 and prop == 1, 'beat': {'by': 'a', 'atk': atk, 're': re}}
                        n = await run(o); r = await pg.evaluate(MEASURE, n); r.update(o); table.append(r)
                        tag = f"xương {prop + 1} y={foot} {atk}→{re} gap {int(gap * 100)}%"
                        print(f"{prop + 1:>5}  {foot:>6}  {atk + '→' + re:<14} {n:>5}  {r['stepIn']:>4}  {str(r['events']):<22}  {r.get('target', '-'):<8} {str(r.get('inZone', '-')):<10}  {max(r['feet'].values())}")
                        ok(max(r['feet'].values()) <= 2, f'{tag}: stance feet ≤ 2 px {r["feet"]}')
                        if re == 'dodge':
                            ok(r['events'] == ['swing', 'dodge'] and not (set(r['sfx']) & HIT_SFX) and r['flash'] == 0 and r['shake'] == 0, f'{tag}: dodged = no hit mark, no hit sound, no shake / flash')
                        else:
                            ok(r['events'] == ['swing', re if re == 'block' else 'hit'] and r['inZone'] and r['zoneOk'] and r['tipErr'] <= 1, f'{tag}: contact inside the target ({r.get("target")}, tip {r.get("tipErr", 0):.2f} px)')
                            if gap > 0.1: ok(r['stepIn'] > 0, f'{tag}: out of reach → {r["stepIn"]} run-up steps')
        # thử lỗi 1: trùng hình nhưng lệch Z (B đứng xa hơn, trên hình nắm tay / bàn chân A nằm trong khung hình của B)
        for prop in [0, 1]:
            for atk in ['punch', 'kick']:
                o = {'prop': prop, 'foot': 590, 'footB': 430, 'gap': 0.06 if prop == 0 else 0.02, 'beat': {'by': 'a', 'atk': atk, 're': 'hit'}}
                n = await run(o); r = await pg.evaluate(MEASURE, n); print('lệch Z', prop + 1, atk, {k: r[k] for k in ['events', 'sfx', 'flash', 'shake', 'defStill', 'rootJump', 'overlap', 'stepIn']})
                ok(r['events'] == ['swing', 'miss:z'] and r['overlap'], f'xương {prop + 1} {atk}: overlapping on screen but different Z → miss (no hit mark)')
                ok(not (set(r['sfx']) & HIT_SFX) and r['sfx'] == ['whoosh'] and r['flash'] == 0 and r['shake'] == 0, f'xương {prop + 1} {atk}: only a whoosh, no hit sound / shake / flash')
                ok(r['defStill'] and r['stepIn'] == 0 and r['rootJump'] <= 5 and max(r['feet'].values()) <= 2, f'xương {prop + 1} {atk}: no root shift (defender still, attacker hip moves ≤ {r["rootJump"]} px per frame, feet planted)')
        # thử lỗi 2: xa quá tầm, chọn Đánh hụt
        for prop in [0, 1]:
            o = {'prop': prop, 'foot': 470, 'gap': 0.4, 'reach': 'miss', 'beat': {'by': 'a', 'atk': 'punch', 're': 'hit'}}
            n = await run(o); r = await pg.evaluate(MEASURE, n); print('xa quá tầm', prop + 1, {k: r[k] for k in ['events', 'sfx', 'flash', 'shake', 'defStill', 'rootJump', 'stepIn', 'n']})
            ok(r['events'] == ['swing', 'miss:reach'] and r['sfx'] == ['whoosh'] and r['flash'] == 0 and r['shake'] == 0 and r['defStill'] and r['stepIn'] == 0 and r['rootJump'] <= 5 and max(r['feet'].values()) <= 2, f'xương {prop + 1}: out of reach + Đánh hụt → miss, no step, no hit sound, defender still')
        # tắt Căn điểm chạm = như cũ (lệch Z vẫn trúng như trước, 15 frame, không bước)
        n = await run({'prop': 0, 'foot': 590, 'footB': 430, 'gap': 0.04, 'lock': False, 'beat': {'by': 'a', 'atk': 'punch', 're': 'hit'}}); r = await pg.evaluate(MEASURE, n)
        ok(n == 15 and r['stepIn'] == 0 and r['sfx'] == ['punch'] and r['flash'] == 1, 'Căn điểm chạm off: old behaviour')
        # hoàn tác / làm lại 1 bước
        n = await run({'prop': 1, 'foot': 470, 'gap': 0.32, 'beat': {'by': 'a', 'atk': 'kick', 're': 'block'}})
        ok(await pg.evaluate("""async (n) => { const ids = S.frames.map(f => f.id); await undo(); if (S.frames.length !== 1) return false; await redo(); return S.frames.length === n + 1 && S.frames.every((f, i) => f.id === ids[i]); }""", n), 'undo removes the whole fight, redo brings it back')
        r = await pg.evaluate(MEASURE, n); ok(r['inZone'] and max(r['feet'].values()) <= 2, 'after redo the block still lands on the guard arm')
        # giao diện: ô "Xa quá tầm" có nhãn, chọn Đánh hụt thì không bước
        await run({'prop': 0, 'foot': 590, 'gap': 0.4, 'lock': False, 'beat': {'by': 'a', 'atk': 'punch', 're': 'hit'}})
        await pg.evaluate('void fcDialog()'); await pg.wait_for_selector('#fcReach')
        ok(await pg.get_attribute('#fcReach', 'aria-label') == 'Khi xa quá tầm', 'labelled select')
        await pg.check('#fcLock'); await pg.select_option('#fcReach', 'miss'); await pg.click('.dlg .btns >> text=Tạo trận đánh')
        await pg.wait_for_function('FC_OUT.events.some(e => e.kind === "miss")', timeout=20000)
        st = await pg.evaluate('({steps: FC_OUT.steps.filter(q => q.side === "in").length, ev: FC_OUT.events.map(e => e.kind + (e.reason ? ":" + e.reason : "")), reach: fcState().reach})')
        print('dialog run', st)
        ok(st['steps'] == 0 and 'miss:reach' in st['ev'] and st['reach'] == 'miss', 'dialog: Đánh hụt chosen → misses, remembered')
        await pg.evaluate("fcState().reach = 'step'; fcState().lock = false; fcStore()")
        with open('vl_a2.json', 'w') as fo: json.dump(table, fo, ensure_ascii=False, indent=1)
        await b.close()
        print('ERR', errs)
        if errs: raise SystemExit(1)
asyncio.run(main())

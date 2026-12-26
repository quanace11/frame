import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9844'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL H3] 💢 Phản ứng trúng đòn theo chỗ trúng + hướng lực: 7 chỗ trúng cho 7 phản ứng khác nhau (mặt: đầu bật trước thân;
# bụng: gập về phía người đánh; chân: hông hạ / khuỵu; dưới cằm: bị hất lên…), lực mạnh chuyển động lớn hơn lực nhẹ, lùi trượt / bay
# ra tuỳ thiết lập, kết thúc ở thế thủ (tư thế hồi phục), không phản ứng trước lúc chạm, khớp không hở, 1 bước hoàn tác,
# tắt 💢 = dáng giật mình cũ; hộp thoại có ô Chỗ trúng / Lực / Kết quả.
SETUP = r"""async ([o]) => {
  await createProject(1280, 720, 'H3');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f = curFrame(), [a, b] = ppRoots().map(p => p.id);
  for (const id of [a, b]) ppOffSet(f, id, 0);
  await stgSet({ hy: 288, ry: 590, on: { [a]: 1, [b]: 1 } }, S.frames);
  const place = (id, x, y) => { const v = stgXZH(f, id), q = ppQ(f, id); q.dx = (q.dx || 0) + x - v.ft.x; q.dy = (q.dy || 0) + y - v.ft.y; };
  place(a, W / 2 - 0.06 * W / 2, 590); place(b, W / 2 + 0.06 * W / 2, 590);
  histRebase(); histFlush(); window._ab = [a, b]; window._u0 = undoStack.length;
  return await fcApply({ a, b, beats: [o.beat], dur: 80, fx: true, hitMs: 0, lock: true, reach: 'step', hr: o.hr !== false, rh: o.rh });
}"""
MEASURE = r"""(n) => {
  const [a, b] = window._ab, fr = S.frames, ix = id => fr.findIndex(g => g.id === id), rx = FC_OUT.reacts[0];
  const hitE = FC_OUT.events.find(e => e.kind === 'hit'), hi = hitE ? ix(hitE.frameId) : -1;
  const role = r => lyrParts(b).find(p => p.role === r), root = ppPart(b), W0 = (i, p, pt) => mApply(ppMats(ppPoseFor0(fr[i]))[p.id], pt.x, pt.y);
  const ang = (i, p) => { const M = ppMats(ppPoseFor0(fr[i]))[p.id]; return Math.atan2(M[1], M[0]) * 180 / Math.PI; };   // góc trên màn hình
  const d = (x, y) => ((x - y + 540) % 360) - 180;
  const box = ppBoxOf(fr[0], b), hh = Math.abs(mApply(box.M, 0, box.y1).y - mApply(box.M, 0, box.y0).y);
  const tor = role('torso') || root, head = role('head'), arms = ['armL', 'armR'].map(role).filter(Boolean);
  const hip = i => W0(i, root, { x: root.px, y: root.py }), base = hi - 1, feet = i => fcFeet(fr[i], b);
  const r = { n, hi, hh, rx: rx ? { zone: rx.zone, lv: rx.lv, out: rx.out, s: rx.s, nf: rx.frames.length } : null, frames: [] };
  if (hi < 1) return r;
  const last = rx ? ix(rx.frames[rx.frames.length - 1]) : Math.min(fr.length - 1, hi + 8);
  for (let i = base; i <= last; i++) r.frames.push({ i, t: +d(ang(i, tor), ang(base, tor)).toFixed(1), h: head ? +d(ang(i, head), ang(base, head)).toFixed(1) : 0, a: +arms.map(p => d(ang(i, p), ang(base, p))).reduce((m, v) => Math.abs(v) > Math.abs(m) ? v : m, 0).toFixed(1),
    hx: +(hip(i).x - hip(base).x).toFixed(1), hy: +(hip(i).y - hip(base).y).toFixed(1), fy: +Math.max(...Object.values(feet(i)).map(p => Math.abs(p.y - feet(base)[Object.keys(feet(i))[0]].y))).toFixed(1) });
  // trước lúc chạm: tay + đầu của người trúng không đổi
  r.early = 0; for (let i = 1; i < hi; i++) for (const p of lyrParts(b)) if (p.parent && !/^(leg|shin)/.test(p.role) && Math.abs(d(((fr[i].pp[p.id] || {}).r || 0), ((fr[0].pp[p.id] || {}).r || 0))) > 0.5) r.early++;
  // hồi phục: frame cuối phản ứng, mảnh con (trừ chân) về dáng lúc trước khi chạm
  r.recover = Math.max(...lyrParts(b).filter(p => p.parent && !/^(leg|shin)/.test(p.role)).map(p => Math.abs(d((fr[last].pp[p.id] || {}).r || 0, (fr[base].pp[p.id] || {}).r || 0))));
  r.recoverRoot = Math.abs(d((fr[last].pp[b] || {}).r || 0, (fr[base].pp[b] || {}).r || 0));
  // khớp không hở
  let gap = 0; for (let i = base; i <= last; i++) { const M = ppMats(ppPoseFor0(fr[i])); for (const p of lyrParts(b)) if (p.parent && M[p.id] && M[p.parent]) { const u = mApply(M[p.id], p.px, p.py), v = mApply(M[p.parent], p.px, p.py); gap = Math.max(gap, Math.hypot(u.x - v.x, u.y - v.y)); } }
  r.gap = +gap.toFixed(3);
  // chân trụ không trượt: bàn chân chạm sàn ở 2 frame liền nhau thì không dời ngang
  r.slip = 0; const F0 = feet(base);
  for (let i = base + 1; i <= last; i++) { const A = feet(i - 1), B = feet(i); for (const sd in B) if (A[sd] && Math.abs(A[sd].y - F0[sd].y) < 1 && Math.abs(B[sd].y - F0[sd].y) < 1) r.slip = Math.max(r.slip, Math.abs(B[sd].x - A[sd].x)); }
  r.slip = +r.slip.toFixed(2); r.undo = (histFlush(), undoStack.length - window._u0);
  return r;
}"""
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9844/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        async def run(beat, **kw):
            n = await pg.evaluate(SETUP, [{'beat': {'by': 'a', 'atk': 'punch', 're': 'hit', **beat}, **kw}]); return await pg.evaluate(MEASURE, n)
        pk = lambda r, k: max(r['frames'], key=lambda q: abs(q[k]))
        sig = {}
        for hz in ['face', 'chin', 'chest', 'belly', 'shoulder', 'leg', 'back']:
            r = await run({'hz': hz, 'lv': 'mid', 'out': 'stay'})
            F = r['frames']; print(hz, r['rx'], [(q['t'], q['h'], q['a'], q['hx'], q['hy']) for q in F[:6]], 'gap', r['gap'], 'rec', r['recover'])
            ok(r['rx'] and r['rx']['zone'] == hz, f'{hz}: phản ứng đúng chỗ trúng')
            ok(r['early'] == 0, f'{hz}: không phản ứng trước lúc chạm')
            ok(r['gap'] < 0.5 and r['recover'] < 2 and r['recoverRoot'] < 2, f'{hz}: khớp không hở ({r["gap"]}), về thế thủ (lệch {r["recover"]}°, gốc {r["recoverRoot"]}°)')
            ok(r['undo'] == 1, f'{hz}: 1 bước hoàn tác')
            sig[hz] = (pk(r, 't')['t'], pk(r, 'h')['h'], pk(r, 'a')['a'], pk(r, 'hy')['hy'], r['rx']['s'], F)
        s = sig['face'][4]   # hướng lực (+1 = sang phải)
        # mặt: đầu bật trước, thân theo sau
        F = sig['face'][5]; ih = next(k for k, q in enumerate(F) if abs(q['h']) >= 0.6 * abs(sig['face'][1])); it = next(k for k, q in enumerate(F) if abs(q['t']) >= 0.6 * abs(sig['face'][0]))
        ok(ih < it and sig['face'][1] * s > 0, f'mặt: đầu bật theo hướng lực trước (hình {ih}), thân theo sau (hình {it})')
        ok(sig['belly'][0] * s < -10, f'bụng: gập người về phía người đánh ({sig["belly"][0]}°)')
        ok(sig['chest'][0] * s > 10, f'ngực: bật thân ra sau ({sig["chest"][0]}°)')
        ok(sig['leg'][3] > 0.04 * 300, f'chân: hông hạ xuống, khuỵu ({sig["leg"][3]} px)')
        ok(sig['chin'][3] < -3 and sig['chin'][1] * s > 20, f'dưới cằm: ngửa đầu + bị hất lên ({sig["chin"][1]}°, hông {sig["chin"][3]} px)')
        ok(sig['back'][0] * s > 10, f'lưng: chúi theo hướng lực ({sig["back"][0]}°)')
        ok(abs(sig['shoulder'][2]) > 25, f'vai: tay văng ({sig["shoulder"][2]}°)')
        keys = list(sig); vec = {k: sig[k][:4] for k in keys}
        dmin = min(sum(abs(x - y) for x, y in zip(vec[a], vec[b])) for i, a in enumerate(keys) for b in keys[i + 1:])
        ok(dmin > 8, f'7 chỗ trúng = 7 phản ứng khác nhau (khác nhau ít nhất {dmin:.1f})')
        # lực: mạnh lớn hơn nhẹ
        L, Hv = await run({'hz': 'chest', 'lv': 'light', 'out': 'stay'}), await run({'hz': 'chest', 'lv': 'heavy', 'out': 'stay'})
        ok(abs(pk(Hv, 't')['t']) > 1.5 * abs(pk(L, 't')['t']) and abs(Hv['frames'][-1]['hx']) > abs(L['frames'][-1]['hx']) and Hv['rx']['nf'] > L['rx']['nf'], f'mạnh > nhẹ: góc {pk(L, "t")["t"]} → {pk(Hv, "t")["t"]}, bị đẩy {L["frames"][-1]["hx"]} → {Hv["frames"][-1]["hx"]}')
        # lùi trượt / bay ra
        St, Bk, Fl = await run({'hz': 'chest', 'lv': 'heavy', 'out': 'stay'}), await run({'hz': 'chest', 'lv': 'heavy', 'out': 'back'}), await run({'hz': 'chest', 'lv': 'heavy', 'out': 'fly'})
        ok(Bk['frames'][-1]['hx'] * s > St['frames'][-1]['hx'] * s + 0.05 * Bk['hh'] and Bk['frames'][-1]['fy'] < 3, f'lùi lại: lùi xa hơn ({St["frames"][-1]["hx"]} → {Bk["frames"][-1]["hx"]}), đứng lại trên sàn')
        ok(Bk['slip'] < 1.5, f'lùi lại: bước từng chân, chân đang chạm sàn không trượt ({Bk["slip"]} px)')
        ok(min(q['hy'] for q in Fl['frames']) < -0.08 * Fl['hh'] and Fl['frames'][-1]['hx'] * s > Bk['frames'][-1]['hx'] * s and Fl['frames'][-1]['fy'] < 3, f'bay ra: rời đất (hông {min(q["hy"] for q in Fl["frames"])}), bay xa hơn, đáp xuống sàn')
        ok(Fl['gap'] < 0.5 and Fl['recover'] < 2, 'bay ra: khớp không hở, về thế thủ')
        # hài: bẹp người
        Cm = await run({'hz': 'face', 'lv': 'comic'})
        sq = await pg.evaluate("(() => { const b = window._ab[1]; return Math.max(...FC_OUT.reacts[0].frames.map(id => { const q = S.frames.find(f => f.id === id).pp[b] || {}; return Math.abs((q.sx ?? 1) - 1) + Math.abs((q.sy ?? 1) - 1); })); })()")
        ok(Cm['rx']['out'] == 'fly' and sq > 0.2, f'hài: bẹp / giãn người ({sq:.2f}), bay ra')
        # tự chọn theo chỗ nhắm
        for tg, want in [('head', ['face', 'chin']), ('torso', ['chest', 'belly']), ('legs', ['leg'])]:
            r = await run({'atk': 'kick' if tg == 'legs' else 'punch', 'tg': tg})
            ok(r['rx']['zone'] in want, f'tự chọn: nhắm {tg} → {r["rx"]["zone"]}')
        # mặc định theo lực của đòn (H1)
        r = await run({'tg': 'torso', 'f': 'heavy'}); ok(r['rx']['lv'] == 'heavy' and r['rx']['out'] == 'back', f'đòn 💥 Mạnh: phản ứng mạnh, lùi lại ({r["rx"]})')
        # tắt 💢 = dáng giật mình cũ
        r = await run({'tg': 'torso'}, hr=False); ok(r['rx'] is None, 'tắt 💢: không dựng phản ứng mới')
        # hộp thoại
        await pg.evaluate("setTool('puppet'); FC = null; localStorage.removeItem('fs-fight'); void fcDialog()"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#fcHr').is_checked(), 'hộp thoại: 💢 bật sẵn')
        ok(await pg.locator('.fcBeat select[data-fck="hz"]').count() >= 1 and await pg.locator('.fcBeat select[data-fck="out"]').count() >= 1, 'hộp thoại: lượt Trúng đòn có ô Chỗ trúng + Kết quả')
        await pg.select_option('.fcBeat select[data-fck="re"] >> nth=0', 'hit'); await pg.wait_for_timeout(100)
        ok(await pg.locator('.fcBeat[data-fci="0"] select[data-fck="hz"]').count() == 1, 'đổi sang Trúng đòn: hiện ô Chỗ trúng')
        await pg.select_option('.fcBeat[data-fci="0"] select[data-fck="hz"]', 'belly')
        await pg.screenshot(path='vl_h3_dialog.png')
        await pg.click('.dlg .btns >> text=✓ Tạo trận đánh')
        await pg.wait_for_function('FC_OUT && FC_OUT.reacts && FC_OUT.reacts.length >= 1', timeout=30000)
        ok(await pg.evaluate("FC_OUT.reacts[0].zone") == 'belly', 'hộp thoại: lượt 1 trúng bụng')
        print('ERR', errs)
        await br.close()
asyncio.run(main())

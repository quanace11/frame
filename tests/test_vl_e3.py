import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9820'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL E3] Nhịp chiến đấu (docs/2.5d-chia-viec.md, việc 05): 🥋 với 🥁 Nhịp bật, Căn điểm chạm bật, trên 🏟 sân khấu.
# Đấm, đá, chưởng, đổi bên: pha chuẩn bị / tích lực / phát lực / va chạm / dư lực / thu thế được ghi (FC_OUT.phases, tách với
# FC_OUT.steps = pha bước); trong phát lực hông → vai → tay (mảnh gần gốc tới nửa đường trước); chân trụ ≤ 2 px ở pha trụ;
# dừng hình 0–3 hình chỉ khi trúng / đỡ (hụt, né: không); tua chậm (ppPoseAt) không hở khớp; 📐 giới hạn góc giữ nguyên;
# tắt Nhịp = như cũ; đổi độ dài pha đổi số frame; 1 bước hoàn tác; hộp thoại có hàng Nhịp.
SETUP = r"""async ([o]) => {
  await createProject(1280, 720, 'E3');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f = curFrame(), [a, b] = ppRoots().map(p => p.id);
  for (const id of [a, b]) ppOffSet(f, id, 0);
  if (o.al) for (const p of lyrParts(a)) if (o.al[p.role]) p.al = o.al[p.role];
  await stgSet({ hy: 288, ry: 590, on: { [a]: 1, [b]: 1 } }, S.frames);
  const place = (id, x, y) => { const v = stgXZH(f, id), q = ppQ(f, id); q.dx = (q.dx || 0) + x - v.ft.x; q.dy = (q.dy || 0) + y - v.ft.y; };
  const s = o.right ? 1 : -1; place(a, W / 2 + s * o.gap * W / 2, 590); place(b, W / 2 - s * o.gap * W / 2, 590);
  histRebase(); window._ab = [a, b];
  window._u0 = undoStack.length;
  return await fcApply({ a, b, beats: [o.beat], dur: 80, fx: true, hitMs: 0, lock: true, reach: o.reach || 'step', rh: o.rh });
}"""
MEASURE = r"""(n) => {
  const [a, b] = window._ab, fr = S.frames.slice(0, n + 1), idx = id => fr.findIndex(f => f.id === id);
  const W0 = (P, p, pt) => mApply(ppMats(P)[p.id], pt.x, pt.y);
  const at = (i, p, pt) => W0(ppPoseFor0(fr[i]), p, pt);
  const r = { n, events: FC_OUT.events.map(e => e.kind + (e.reason ? ':' + e.reason : '')), phases: FC_OUT.phases.map(x => ({ re: x.re, stop: x.stop, len: Object.fromEntries(Object.entries(x.ph).map(([k, v]) => [k, v.length])) })) };
  const ph = FC_OUT.phases[0];
  if (ph) {
    // phát lực: chuỗi từ gốc tới mảnh đánh (event partId, không có thì cẳng tay / ống chân phải)
    const ev = FC_OUT.events.find(e => e.partId), tipP = ev ? ppPart(ev.partId) : lyrParts(a).find(p => p.role === 'foreR');
    const chain = []; for (let q = tipP; q; q = q.parent ? ppPart(q.parent) : null) chain.unshift(q);
    const rel = [idx(ph.ph.wind.length ? ph.ph.wind[ph.ph.wind.length - 1] : ph.ph.pre[ph.ph.pre.length - 1]), ...ph.ph.rel.map(idx)];
    r.chain = chain.map(p => { const A = rel.map(i => (fr[i].pp[p.id] || {}).r || 0), d = k => ((A[k] - A[0] + 540) % 360) - 180, tot = d(A.length - 1);
      let half = null;   // lúc đi được nửa đường (nội suy giữa 2 frame)
      if (Math.abs(tot) >= 2) for (let k = 1; k < A.length; k++) { const u0 = d(k - 1) / tot, u1 = d(k) / tot; if (u1 >= 0.5) { half = +(k - 1 + (0.5 - u0) / Math.max(1e-6, u1 - u0)).toFixed(2); break; } }
      return { role: p.role || 'root', tot: +tot.toFixed(1), half }; });
    // khoảng phát lực: frame trúng có dừng hình?
    const hitF = fr[idx(ph.ph.hit[0])]; r.hitDur = hitF.dur;
    // pha bước không trùng pha đòn
    const stepIds = new Set(); for (const st of FC_OUT.steps.filter(s => s.actor === a && (s.side === 'in' || s.side === 'out'))) { const i0 = idx(st.from), i1 = idx(st.to); for (let i = i0; i <= i1; i++) if (fr[i]) stepIds.add(fr[i].id); }
    r.stepOverlap = Object.values(ph.ph).flat().filter(id => stepIds.has(id)).length;
  }
  r.stepIn = FC_OUT.steps.filter(q => q.side === 'in').length;
  // chân trụ ≤ 2 px (bỏ frame bước)
  r.feet = {};
  for (const [who, nm] of [[a, 'A'], [b, 'B']]) for (const sd of ['L', 'R']) {
    const shin = lyrParts(who).find(p => p.role === 'shin' + sd), pos = fr.map((_, i) => at(i, shin, ppTipOf(shin))), swing = new Set();
    for (const st of FC_OUT.steps) if (st.actor === who && st.foot === sd) { const i0 = idx(st.from), i1 = idx(st.to); for (let i = i0; i < (i1 > i0 ? i1 : i0 + 1); i++) swing.add(i); }
    let anchor = pos[0], worst = 0;
    pos.forEach((p, i) => { if (swing.has(i)) { anchor = null; return; } if (!anchor) { anchor = p; return; } worst = Math.max(worst, Math.hypot(p.x - anchor.x, p.y - anchor.y)); });
    r.feet[nm + sd] = +worst.toFixed(2);
  }
  // tua chậm: 8 điểm trong mỗi frame, khớp con trùng khớp trên mảnh cha
  let gap = 0;
  for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) {
    const P = ppPoseAt(i, fr[i].dur * k / 8 / 1000), M = ppMats(P);
    for (const p of [...lyrParts(a), ...lyrParts(b)]) { if (!p.parent || !M[p.id] || !M[p.parent]) continue; const u = mApply(M[p.id], p.px, p.py), v = mApply(M[p.parent], p.px, p.py); gap = Math.max(gap, Math.hypot(u.x - v.x, u.y - v.y)); }
  }
  r.gap = +gap.toFixed(3);
  // 📐 giới hạn góc
  r.alOut = 0; for (const p of lyrParts(a)) if (p.al) for (const f of fr) { const q = f.pp[p.id]; if (q && !q.ws && ((q.r || 0) < p.al[0] - 0.01 || (q.r || 0) > p.al[1] + 0.01)) r.alOut++; }
  r.undo = undoStack.length - window._u0;
  return r;
}"""
RH = {'on': True, 'pre': 1, 'wind': 1, 'rel': 1, 'fol': 1, 'rec': 1, 'stop': 2}
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9820/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        async def run(o):
            n = await pg.evaluate(SETUP, [o]); return await pg.evaluate(MEASURE, n)
        rows = []
        for atk in ['punch', 'kick', 'palm']:
            for right in [False, True]:
                for gap in [0.06, 0.32]:
                    r = await run({'beat': {'by': 'a', 'atk': atk, 're': 'hit'}, 'gap': gap, 'right': right, 'rh': RH})
                    rows.append([atk, right, gap, r]); ph = r['phases'][0] if r['phases'] else None
                    nm = f'{atk} {"phải" if right else "trái"} cách {gap}'
                    print(nm, json.dumps({k: r.get(k) for k in ['events', 'phases', 'chain', 'feet', 'hitDur', 'gap', 'stepIn', 'stepOverlap']}, ensure_ascii=False))
                    ok(ph and all(ph['len'][k] > 0 for k in ['pre', 'rel', 'hit', 'fol', 'rec']), nm + ': đủ pha chuẩn bị / phát lực / va chạm / dư lực / thu thế')
                    ok(r['events'].count('hit') == 1, nm + ': trúng')
                    moving = [c for c in r['chain'] if c['half'] is not None]
                    ok(len(moving) >= 2 and all(moving[k]['half'] <= moving[k + 1]['half'] for k in range(len(moving) - 1)) and moving[0]['half'] < moving[-1]['half'], nm + ': phát lực từ gốc ra ngọn (hông → vai → tay) ' + str(moving))
                    ok(max(r['feet'].values()) <= 2, nm + ': chân trụ ≤ 2 px ' + str(r['feet']))
                    ok(r['hitDur'] == 80 + 160, nm + ': dừng 2 hình lúc trúng')
                    ok(r['gap'] < 0.5, nm + f': tua chậm không hở khớp ({r["gap"]} px)')
                    ok(r['undo'] == 1, nm + ': 1 bước hoàn tác')
                    if gap > 0.3: ok(r['stepIn'] > 0 and r['stepOverlap'] == 0, nm + ': pha bước ghi riêng, không lẫn vào pha đòn')
        json.dump([[a, rt, g, r] for a, rt, g, r in rows], open('vl_e3.json', 'w'), ensure_ascii=False, indent=1)
        # hụt / né: không dừng hình
        for re, reach, gap in [('dodge', 'step', 0.06), ('hit', 'miss', 0.32)]:
            r = await run({'beat': {'by': 'a', 'atk': 'punch', 're': re}, 'gap': gap, 'reach': reach, 'rh': RH})
            ok(r['phases'][0]['stop'] == 0 and r['hitDur'] == 80, f'{re}/{reach}: không dừng hình ({r["events"]}, dur {r["hitDur"]})')
        # dừng hình 0 / 3
        for st in [0, 3]:
            r = await run({'beat': {'by': 'a', 'atk': 'kick', 're': 'block'}, 'gap': 0.06, 'rh': {**RH, 'stop': st}})
            ok(r['hitDur'] == 80 + 80 * st, f'đỡ: dừng {st} hình (dur {r["hitDur"]})')
        # độ dài pha: chuẩn bị ×2, phát lực ×2 → dài hơn
        r1 = await run({'beat': {'by': 'a', 'atk': 'punch', 're': 'hit'}, 'gap': 0.06, 'rh': RH})
        r2 = await run({'beat': {'by': 'a', 'atk': 'punch', 're': 'hit'}, 'gap': 0.06, 'rh': {**RH, 'pre': 2, 'rel': 2, 'rec': 0.5}})
        L1, L2 = r1['phases'][0]['len'], r2['phases'][0]['len']
        ok(L2['pre'] > L1['pre'] and L2['rel'] > L1['rel'] and L2['rec'] < L1['rec'], f'đổi độ dài pha: {L1} → {L2}')
        # 📐 giới hạn góc cẳng tay giữ nguyên cả khi dư lực
        # giới hạn = đúng tầm góc của chiêu khi không có nhịp; dư lực (vượt dáng trúng) không được ra ngoài
        n = await pg.evaluate(SETUP, [{'beat': {'by': 'a', 'atk': 'punch', 're': 'dodge'}, 'gap': 0.06}])
        al = await pg.evaluate("(n) => { const o = {}; for (const p of lyrParts(window._ab[0])) if (/^(arm|fore)[LR]$/.test(p.role)) { const v = S.frames.slice(0, n + 1).map(f => (f.pp[p.id] || {}).r || 0); o[p.role] = [Math.min(...v) - 0.5, Math.max(...v) + 0.5]; } return o; }", n)
        r = await run({'beat': {'by': 'a', 'atk': 'punch', 're': 'dodge'}, 'gap': 0.06, 'rh': RH, 'al': al})
        ok(r['alOut'] == 0, '📐 khớp khoá: không frame nào vượt giới hạn góc')
        # tắt Nhịp = như cũ
        poses = []
        for rh in [None, {**RH, 'on': False}]:
            n = await pg.evaluate(SETUP, [{'beat': {'by': 'a', 'atk': 'punch', 're': 'block'}, 'gap': 0.06, 'rh': rh}])
            poses.append(await pg.evaluate("(n) => JSON.stringify([S.frames.length, FC_OUT.phases.length, S.frames.map(f => [f.dur, Object.values(f.pp).map(q => [q.r || 0, q.dx || 0, q.dy || 0].map(v => +v.toFixed(3)))])])", n))
        ok(poses[0] == poses[1], 'tắt Nhịp: y như trước')
        # hộp thoại: hàng Nhịp, chọn rồi nhớ
        await pg.evaluate(SETUP.replace("return await fcApply", "return 0; await fcApply"), [{'beat': {'by': 'a', 'atk': 'punch', 're': 'hit'}, 'gap': 0.06}])
        await pg.evaluate("setTool('puppet'); void fcDialog()"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#frOn').count() == 1 and await pg.locator('[data-frk]').count() == 6, 'hộp thoại có hàng 🥁 Nhịp (5 pha + dừng hình)')
        await pg.screenshot(path='vl_e3_dialog.png')
        await pg.select_option('[data-frk="stop"]', '3'); await pg.select_option('[data-frk="pre"]', '1.5')
        await pg.select_option('.fcBeat select[data-fck="atk"] >> nth=0', 'palm')
        await pg.click('.dlg .btns >> text=✓ Tạo trận đánh'); await pg.wait_for_timeout(1500)
        st = await pg.evaluate("JSON.parse(localStorage.getItem('fs-fight')).rh")
        ph = await pg.evaluate("FC_OUT.phases.map(x => x.atk)")
        ok(st['stop'] == 3 and st['pre'] == 1.5 and 'palm' in ph, f'hộp thoại: lưu {st}, đòn {ph}')
        print('ERR', errs)
        await b.close()
asyncio.run(main())

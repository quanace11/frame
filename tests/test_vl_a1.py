import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9762'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL A1] Khoá chân khi 🥋 Căn điểm chạm (docs/2.5d-chia-viec.md, mục A1).
# Cảnh lỗi: 2 võ sĩ mẫu, 1280×720, sân khấu bật (chân trời 288, đường chuẩn 590), cùng độ sâu, gốc cách nhau 16 / 32 / 56%
# bề ngang, A đấm trúng B, Căn điểm chạm bật. Trước sửa: cả gốc A trượt về phía B nên đầu ống chân trái dịch ngang
# ~102 / 307 / 614 px trong đoạn đánh. Sau sửa đo theo pha (FC_OUT.steps = pha bước chủ động do app ghi):
#   - mỗi pha trụ của cả 4 bàn chân: lệch lớn nhất so với đầu pha ≤ 2 px
#   - tay chạm đúng giữa thân B (≤ 1 px), bước tới / bước về là pha bước riêng, bàn chân đặt xuống vẫn trên sàn
#   - đổi bên (A đứng bên phải), thêm 1 độ sâu khác; tắt Căn điểm chạm = như cũ; hoàn tác / làm lại 1 bước
#   - thử lỗi: bỏ 1 xương chân → báo đúng vai trò thiếu, không sửa cảnh
SETUP = r"""async ([gap, right, foot, lock, beat]) => {
  await createProject(1280, 720, 'A1');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f = curFrame(), [a, b] = ppRoots().map(p => p.id);
  for (const id of [a, b]) ppOffSet(f, id, 0);
  await stgSet({ hy: 288, ry: 590, on: { [a]: 1, [b]: 1 } }, S.frames);
  const place = (id, x) => { const v = stgXZH(f, id), q = ppQ(f, id); q.dx = (q.dx || 0) + x - v.ft.x; q.dy = (q.dy || 0) + foot - v.ft.y; };
  const s = right ? 1 : -1; place(a, W / 2 + s * gap * W / 2); place(b, W / 2 - s * gap * W / 2);
  histRebase();
  window._ab = [a, b];
  return fcApply({ a, b, beats: [beat || { by: 'a', atk: 'punch', re: 'hit' }], dur: 80, fx: true, hitMs: 0, lock });
}"""
MEASURE = r"""(n) => {
  const [a, b] = window._ab, fr = S.frames.slice(0, n + 1), hit = fr.findIndex(x => x.flash);
  const at = (i, p, pt) => mApply(ppMats(ppPoseFor0(fr[i]))[p.id], pt.x, pt.y);
  const r = { n, hit, steps: FC_OUT.steps.length, stepIn: FC_OUT.steps.filter(q => q.side === 'in').length, events: FC_OUT.events.map(e => e.kind) };
  const hitEv = FC_OUT.events.find(e => e.kind === 'hit');
  if (hit >= 0) {
    const hand = ppPart(hitEv ? hitEv.partId : lyrParts(a).find(p => /^fore/.test(p.role)).id), body = lyrParts(b).find(p => p.role === 'torso');
    const u = at(hit, hand, ppTipOf(hand)), v = at(hit, body, fcSurface(fr[hit], body, tgCenter(body), fcX(fr[hit], a))); r.contact = Math.hypot(u.x - v.x, u.y - v.y);
    r.evOk = !!hitEv && hitEv.frameId === fr[hit].id && Math.hypot(hitEv.x - v.x, hitEv.y - v.y) < 1.01 && hitEv.version === 1 && hitEv.targetId === b;
  }
  // độ lệch trong từng pha trụ (bỏ các frame thuộc pha bước app đã ghi)
  r.feet = {}; r.planted = true;
  for (const [who, nm] of [[a, 'A'], [b, 'B']]) for (const sd of ['L', 'R']) {
    const shin = lyrParts(who).find(p => p.role === 'shin' + sd), pos = fr.map((_, i) => at(i, shin, ppTipOf(shin)));
    const swing = new Set();
    for (const st of FC_OUT.steps) if (st.actor === who && st.foot === sd) { const i0 = fr.findIndex(x => x.id === st.from), i1 = fr.findIndex(x => x.id === st.to); for (let i = i0; i < (i1 > i0 ? i1 : i0 + 1); i++) swing.add(i); }
    let anchor = pos[0], worst = 0;
    pos.forEach((p, i) => { if (swing.has(i)) { anchor = null; return; } if (!anchor) { anchor = p; return; } worst = Math.max(worst, Math.hypot(p.x - anchor.x, p.y - anchor.y)); });
    r.feet[nm + sd] = +worst.toFixed(2);
    // bước tới / về của A: chân đặt xuống vẫn ở trên sàn (cùng độ sâu với lúc đầu)
    if (who === a) for (const st of FC_OUT.steps.filter(q => q.actor === a && q.foot === sd && q.side !== 'attack')) { const i1 = fr.findIndex(x => x.id === st.to); if (Math.abs(pos[i1].y - pos[0].y) > 2) r.planted = false; }
    if (nm === 'A' && sd === 'L') r.legacyDx = Math.round(hit >= 0 ? pos[hit].x - pos[0].x : 0);   // số đo cũ: từ dáng đầu tới cú chạm (giờ gồm cả bước tới)
  }
  return r;
}"""
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9762/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        table = []
        print('gap  bên   độ sâu  frame  bước tới  chạm(px)  pha trụ lớn nhất A L/R · B L/R (px)  dịch ngang cũ → nay')
        BEFORE = {0.16: 102, 0.32: 307, 0.56: 614}   # đo trên main 012afeb bằng cùng cảnh (tests/out/vl_a1.json ghi lại)
        for gap in [0.16, 0.32, 0.56]:
            for right in [False, True]:
                for foot in ([590, 470] if gap == 0.32 else [590]):
                    n = await pg.evaluate(SETUP, [gap, right, foot, True, None])
                    r = await pg.evaluate(MEASURE, n)
                    r.update(gap=gap, right=right, foot=foot); table.append(r)
                    print(f"{int(gap*100):>3}%  {'phải' if right else 'trái'}  y={foot}  {n:>5}  {r['stepIn']:>8}  {r['contact']:>8.2f}  {r['feet']}  {BEFORE[gap]} → {r['legacyDx']}")
                    tag = f'{int(gap*100)}% {"right" if right else "left"} foot y={foot}'
                    ok(r['contact'] <= 1, f'{tag}: fist lands on the torso ({r["contact"]:.2f} px)')
                    ok(max(r['feet'].values()) <= 2, f'{tag}: every stance phase drifts ≤ 2 px {r["feet"]}')
                    ok(r['stepIn'] > 0 and r['planted'], f'{tag}: out of reach → {r["stepIn"]} active steps in, feet land on the floor')
                    ok(r['evOk'] and r['events'] == ['swing', 'hit'], f'{tag}: swing + hit events for B / D at the contact point')
        # with the arm in reach no step is taken at all: only IK
        n = await pg.evaluate(SETUP, [0.06, False, 590, True, None]); r = await pg.evaluate(MEASURE, n)
        print('in reach', r)
        ok(r['stepIn'] == 0 and r['contact'] <= 1 and max(r['feet'].values()) <= 2 and n == 15, 'in reach: arm IK only, no step, no extra frames')
        # block + kick on the other side
        n = await pg.evaluate(SETUP, [0.32, True, 590, True, {'by': 'a', 'atk': 'kick', 're': 'block'}]); r = await pg.evaluate(MEASURE, n)
        print('kick → block', r['feet'], r['events'])
        ok(max(r['feet'].values()) <= 2 and r['events'] == ['swing', 'block'], 'kick → block: stance feet ≤ 2 px, block event')
        # lock off = the old behaviour (no steps, no extra frames)
        n = await pg.evaluate(SETUP, [0.32, False, 590, False, None]); r = await pg.evaluate(MEASURE, n)
        ok(n == 15 and r['steps'] == 0, 'Căn điểm chạm off: unchanged (15 frames, no steps)')
        # undo / redo = 1 step
        n = await pg.evaluate(SETUP, [0.32, False, 590, True, None])
        ok(await pg.evaluate("""async (n) => { const ids = S.frames.map(f => f.id); await undo(); if (S.frames.length !== 1) return false; await redo(); return S.frames.length === n + 1 && S.frames.every((f, i) => f.id === ids[i]); }""", n), 'undo removes the whole fight, redo brings it back')
        r = await pg.evaluate(MEASURE, n); ok(max(r['feet'].values()) <= 2 and r['contact'] <= 1, 'after redo the feet are still planted')
        # thử lỗi: bỏ 1 xương chân → báo đúng vai trò, không sửa cảnh
        miss = await pg.evaluate(r"""async () => {
          await createProject(1280, 720, 'A1 thiếu chân');
          for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
          const f = curFrame(), [a, b] = ppRoots().map(p => p.id);
          for (const id of [a, b]) ppOffSet(f, id, 0);
          ppQ(f, a).dx = -200; ppQ(f, b).dx = 200;
          const shin = lyrParts(a).find(p => p.role === 'shinL'); shin.role = '';
          histRebase();
          const before = JSON.stringify(S.frames.map(x => x.pp)), n0 = S.frames.length;
          const n = await fcApply({ a, b, beats: [{ by: 'a', atk: 'punch', re: 'hit' }], dur: 80, fx: true, lock: true });
          const t = [...document.querySelectorAll('#toast')].map(e => e.textContent).join(' ');
          return { n, same: S.frames.length === n0 && JSON.stringify(S.frames.map(x => x.pp)) === before, roles: FC_OUT.missing && FC_OUT.missing.roles, toast: t, undo: undoStack.length };
        }""")
        print('missing leg', miss)
        ok(miss['n'] == 0 and miss['same'] and miss['roles'] == ['shinL'] and 'Ống chân trái (shinL)' in miss['toast'], 'missing shin: names the missing role, scene untouched')
        # UI: the option is labelled for people and for a chat driving the browser
        await pg.evaluate(SETUP, [0.32, False, 590, False, None])
        await pg.evaluate('void fcDialog()'); await pg.wait_for_selector('#fcLock')
        ok(await pg.get_attribute('#fcLock', 'aria-label') == 'Căn điểm chạm, giữ chân trụ', 'labelled checkbox')
        await pg.check('#fcLock'); await pg.click('.dlg .btns >> text=Tạo trận đánh')
        await pg.wait_for_function('FC_OUT.steps.some(q => q.side === "in")', timeout=20000)
        st = await pg.evaluate('({n: S.frames.length, cur: S.cur, steps: FC_OUT.steps.map(q => q.side), ev: FC_OUT.events.map(e => e.kind), dlg: !!document.querySelector(".dlg")})')
        print('dialog run', st)
        ok(st['n'] > 30 and 'in' in st['steps'], 'dialog with the box ticked steps in')
        with open('vl_a1.json', 'w') as fo: json.dump({'before_px': BEFORE, 'after': table}, fo, ensure_ascii=False, indent=1)
        await b.close()
        print('ERR', errs)
        assert not errs
asyncio.run(main())

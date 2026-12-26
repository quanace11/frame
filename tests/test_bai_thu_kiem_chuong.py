import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9127'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🤺 Bài thử kiếm và chưởng: dữ liệu Codex giữ nguyên văn, quy đổi góc, chân trụ, tua 2 chiều, phát 1× và 0,25×,
# lật hướng (tay thuận, lớp tay, lớp kiếm, chân trụ), không chạm nhau, dự án cũ còn nguyên, 1 bước hoàn tác, thiếu bộ phận thì báo.
ERR = []
# bản gốc của Codex, chép riêng ở đây để ai sửa số trong app thì test này đỏ
SRC = '''const keys=[
[0,[0,30,3,12,84,9,7,130],[0,49,4,21,97,132,9,135]],
[13,[9,34,4,21,93,14,5,124],[19,58,7,43,105,147,14,132]],
[24,[-23,58,1,9,87,3,11,135],[30,67,9,55,108,142,16,134]],
[29,[61,79,17,69,102,2,-30,13],[-34,84,-10,71,102,139,9,118]],
[32,[62,77,16,70,101,2,-34,6],[-68,96,-15,78,99,133,5,103]],
[38,[9,47,6,18,92,6,-9,68],[-49,105,-5,17,81,111,29,136]],
[44,[-33,49,-5,6,71,13,5,116],[47,92,18,4,65,104,71,104]],
[49,[-42,54,-7,4,69,17,10,129],[60,100,21,0,62,95,76,102]],
[61,[-16,39,1,15,95,22,12,125],[0,122,7,37,112,148,23,92]],
[66,[28,56,9,50,107,6,-8,53],[-12,126,3,32,107,142,20,90]],
[78,[7,38,4,24,91,-7,6,110],[-10,104,3,24,98,134,17,119]],
[94,[0,30,3,12,84,9,7,130],[0,49,4,21,97,132,9,135]]]
function sampleAt(f,s){
 let j=1;while(j<keys.length-1&&keys[j][0]<f)j++
 let a=keys[j-1],b=keys[j],k=s>0?1:2
 return a[k].map((v,i)=>{
 let delay=s<0&&j===3&&i===3?2:0
 let u=Math.max(0,Math.min(1,(f-a[0]-delay)/(b[0]-a[0]-delay)))
 return v+(b[k][i]-v)*u*u*(3-2*u)})
}'''
SHOT = '''async (L) => { const cv = makeCanvas(1920, 540 * Math.ceil(L.length / 2)), x = cv.getContext('2d');
  for (let n = 0; n < L.length; n++) { const f = S.frames[L[n]], b = bgOf(f), t = makeCanvas(W, H); await ensureLoaded(f); await ensureLoaded(b); drawFrameBase(t.getContext('2d'), f, b, false);
    const X = (n % 2) * 960, Y = (n / 2 | 0) * 540; x.drawImage(t, X, Y, 960, 540); x.font = '30px sans-serif'; x.fillText('Hình ' + L[n], X + 20, Y + 40); }
  return cv.toDataURL().split(',')[1]; }'''
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None, args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 900})
        pg.on('pageerror', lambda e: ERR.append(str(e)))
        await pg.goto('http://localhost:9127/index.html'); await pg.wait_for_function('typeof mspBuild === "function" && S.frames && S.frames.length', timeout=30000)
        await pg.add_style_tag(content='.ov:not(.keep){display:none}'); await pg.wait_for_timeout(500)

        r = await pg.evaluate('''src => { const at = new Function(src + ';return [keys, sampleAt]')(); let n = 0;
          for (const s of [1, -1]) for (let f = 0; f <= 94; f += 0.5) if (JSON.stringify(at[1](f, s)) !== JSON.stringify(mspSample(f, s))) n++;
          return { keys: JSON.stringify(at[0]) === JSON.stringify(MSP_KEYS), n }; }''', SRC)
        assert r == {'keys': True, 'n': 0}, r
        # quy ước: đâm ở hình 29 chỉ ra trước cho cả 2 hướng mặt, lật là soi gương
        r = await pg.evaluate('''() => { const v = mspSample(29, 1), a = mspRead(v, 1, 1, 1), b = mspRead(v, 1, -1, 1), c = d => Math.cos(d * DEG); return [a.dx, a.dy, a.lean, ...a.main, a.tool, c(a.main[0]) + c(b.main[0]), c(a.tool) + c(b.tool), a.dx + b.dx, a.lean + b.lean]; }''')
        assert [round(x, 6) for x in r] == [15.25, 19.75, 17, 21, -12, -2, 0, 0, 0, 0], r
        print('OK du lieu nguyen van + quy uoc')

        pid0 = await pg.evaluate('curProjId'); r = await pg.evaluate('mspBuild()'); assert r['ok'] and r['frames'] == 95 and r['short'] < 0.01 and not r['soft'], r
        assert pid0 in await pg.evaluate('(async () => (await projIndex()).map(x => x.id))()') and await pg.evaluate('curProjId') != pid0, 'du an cu'
        c = await pg.evaluate('mspCheck(4)'); print('do', c)
        assert c['angle'] < 0.01 and c['hip'] < 0.01 and c['grip'] < 0.01 and c['knee'] == 0, c
        assert c['slip'] <= 2 and c['slipSub'] <= 2 and c['gap'] > 0, c
        assert abs(c['secs'] - 95 / 30) < 0.001 and await pg.evaluate('S.fps') == 30
        assert await pg.evaluate("S.marks.map(m => m.name + ':' + S.frames.findIndex(f => f.id === m.at))") == [f'Hình {i}:{i}' for i in (13, 29, 32, 44, 61, 66)]
        # thước đo phải bắt được lỗi: xoay 1 cẳng tay 5° thì góc lệch 5°, dời người 3 px thì chân trượt
        r = await pg.evaluate('''() => { const f = S.frames[40], keep = ppClone(f.pp), b = MSP_OUT.palm.body; f.pp[b.foreArmL.id].r += 5; const a = mspCheck(1).angle; f.pp = ppClone(keep); f.pp[MSP_OUT.sword.r].dx += 3; const s = mspCheck(1); f.pp = keep; return [a, s.slip, s.slipAt]; }''')
        assert abs(r[0] - 5) < 0.01 and abs(r[1] - 3) < 0.05 and r[2] == 40, r
        print('OK goc, hong, chan tru, khong cham')

        # tua xuôi rồi tua ngược: mỗi hình phải ra đúng cùng 1 ảnh
        r = await pg.evaluate('''async () => { const shot = async i => { await selectFrame(i); const f = S.frames[i], b = bgOf(f), c = makeCanvas(320, 180), x = c.getContext('2d', { willReadFrequently: true }); await ensureLoaded(f); await ensureLoaded(b); x.scale(320 / W, 180 / H); drawFrameBase(x, f, b, false); const d = x.getImageData(0, 0, 320, 180).data; let h = 7; for (let k = 0; k < d.length; k++) h = (h * 31 + d[k]) | 0; return h; };
          const L = [0, 13, 24, 29, 32, 38, 44, 49, 61, 66, 78, 94], A = [], B = []; for (const i of L) A.push(await shot(i)); for (const i of [...L].reverse()) B.unshift(await shot(i)); return { same: A.every((h, i) => h === B[i]), n: new Set(A).size, loop: A[0] === A[11] }; }''')
        assert r == {'same': True, 'n': 11, 'loop': True}, r
        print('OK tua 2 chieu')

        # phát thật: 1× rồi 0,25× (đoạn 24 → 44), hình phải đi tới lần lượt
        play = '''async ([a, b, sp]) => { await selectFrame(a); playSpeed = sp; playRangeOnce = [a, b]; const loop = S.loop; S.loop = false; const seen = []; let t0 = 0, t1 = 0; await startPlay();
          await new Promise(res => { const tick = () => { const now = performance.now(), i = playing ? playIdx : -1; if (i >= 0 && seen[seen.length - 1] !== i) { if (!seen.length) t0 = now; seen.push(i); t1 = now; } if (!playing || now - t0 > 60000) res(); else requestAnimationFrame(tick); }; tick(); });
          S.loop = loop; playSpeed = 1; return { ms: t1 - t0, seen }; }'''
        for a, b, sp, want in ((0, 94, 1, 94000 / 30), (24, 44, 0.25, 20 * 4000 / 30)):
            r = await pg.evaluate(play, [a, b, sp]); print('phat', sp, round(r['ms']), 'ms, can', round(want), 'thay', len(r['seen']), 'hinh')
            assert r['seen'] == sorted(r['seen']) and r['seen'][0] <= a + 2 and r['seen'][-1] >= b - 1, r
            assert abs(r['ms'] - want) < want * 0.05 + 100, (r['ms'], want)   # hình theo đồng hồ, không cộng dồn (test_phat_dung_gio.py)
        print('OK phat 1x va 0,25x')

        # lật hướng: vẫn tay phải thật, nhưng tay phải sang phía xa máy nên vẽ sau thân, kiếm sau người; chân trụ đứng yên
        r = await pg.evaluate('''() => { const o = MSP_OUT.sword, out = {}; for (const face of [1, -1]) { const c = { ...mspCast(o.r, 1, o.w, face).c, ws: o.ws, sc: o.sc, base: { ...o.base } }; c.w0 = mspStance(c); const B = c.body, foot = []; let slip = 0, knee = 0, q;
            for (let n = 0; n < 95; n++) { const f = { pp: ppClone(S.frames[0].pp) }; mspPut(f, c, mspSample(n, 1)); q = f.pp; const M = ppMats(f.pp); ['L', 'R'].forEach((k, i) => { const t = mspAt(M, B['shin' + k], ppTipOf(B['shin' + k])), a = mspAt(M, B['thigh' + k], mspPiv(B['thigh' + k])), b = mspAt(M, B['shin' + k], mspPiv(B['shin' + k])); if (!foot[i]) foot[i] = t; slip = Math.max(slip, mspFar(t, foot[i])); if ((b.x - (a.x + t.x) / 2) * face < -1) knee++; }); }
            const M = ppMats(q), sh = kcShaft(ppPart(o.w)); out[face] = { main: c.main, arm: B.upperArmR.name, front: B.foreArmR.z > B.torso.z, offFront: B.foreArmL.z > B.torso.z, wz: q[o.w].tgh.z, tip: Math.sign(mspAt(M, ppPart(o.w), sh.b).x - mspAt(M, ppPart(o.w), sh.g).x), slip, knee }; } return out; }''')
        print('lat', r)
        for face, near in (('1', True), ('-1', False)):
            q = r[face]; assert q['main'] == 'R' and q['front'] is near and q['offFront'] is not near and q['wz'] == (1 if near else -1) and q['tip'] == int(face) and q['slip'] <= 2 and q['knee'] == 0, (face, q)
        r = await pg.evaluate('({ main: MSP_OUT.palm.main, front: MSP_OUT.palm.body.palmR.z > MSP_OUT.palm.body.torso.z })'); assert r == {'main': 'R', 'front': False}, r
        print('OK lat huong')
        open('bai_thu_6_hinh.png', 'wb').write(base64.b64decode(await pg.evaluate(SHOT, [13, 29, 32, 44, 61, 66])))

        # dùng cho 2 nhân vật có sẵn: thêm 95 frame, 1 bước hoàn tác, frame cũ giữ nguyên
        r = await pg.evaluate('''async () => { const o = MSP_OUT, before = JSON.stringify(S.frames.map(f => f.pp)), n = S.frames.length; await selectFrame(0); const res = await mspApply({ sword: o.palm.r, weapon: o.sword.w, palm: o.sword.r }), c = mspCheck(4), mid = S.frames.length; await undo(); return { ok: res.ok, from: res.from, mid: mid - n, back: S.frames.length - n, same: JSON.stringify(S.frames.map(f => f.pp)) === before, c }; }''')
        assert r['ok'] and r['from'] == 1 and r['mid'] == 95 and r['back'] == 0 and r['same'], r
        c = r['c']; assert c['angle'] < 0.01 and c['slip'] <= 2 and c['slipSub'] <= 2 and c['gap'] > 0 and c['knee'] == 0, c
        r = await pg.evaluate('''async () => { const id = MSP_OUT.sword ? S.pp.parts.find(p => p.name === 'Cẳng tay phải').id : 0; S.pp.parts = S.pp.parts.filter(p => p.id !== id && p.parent !== id); const R = ppRoots().filter(q => !q.prop).map(q => q.id), n = S.frames.length; const e = await mspApply({ sword: R[0], palm: R[1] }); return [e.ok, e.error && e.error.code, e.error && e.error.message, S.frames.length === n]; }''')
        assert r[0] is False and r[1] == 'MISSING_PARTS' and 'Cẳng tay phải' in r[2] and r[3], r
        print('OK nhan vat co san, hoan tac, thieu bo phan')

        await pg.evaluate("document.querySelectorAll('.ov').forEach(o => o.remove()); 0"); await pg.add_style_tag(content='.ov:not(.keep){display:flex !important}')
        await pg.evaluate('(() => { menuRun("msample"); return 0; })()'); await pg.get_by_role('button', name='Dựng trong dự án mới').click(); await pg.get_by_role('button', name='Phát thử').wait_for(timeout=20000)
        t = await pg.locator('.k1Tab').inner_text(); assert t.count('✅') == 4 and '❌' not in t, t
        await pg.screenshot(path='bai_thu_hop.png'); await pg.get_by_role('button', name='Phát thử').click(); await pg.wait_for_timeout(400); assert await pg.evaluate('!!playing')
        print('OK hop thoai')
        await br.close()
asyncio.run(main())
print('ERR', ERR); assert not ERR, ERR

# Frame VL E7 · 🎐 Chuyển động phụ: tóc, râu, tà áo, dây, hồ lô có độ trễ, quán tính, giới hạn riêng.
# Chạy rồi dừng: vật đi sau thân rồi về chỗ nghỉ; tắt = đúng dáng gốc; thiếu mảnh riêng thì bỏ qua;
# tua ngược / cắt cảnh không giật, không cộng dồn; hộp thoại qua Menu, 1 lần hoàn tác, ZIP giữ cấu hình.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9830'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)

# off(i, t) of a piece, fresh (no memo)
OFF = "((id, i, t) => { folMemo = null; const o = folOffsets({ i, tIn: t }); return o && o[id] || 0; })"
# film samples: [frame, tIn] every 40 ms over frames 0..5 (400 ms each)
SAMPLES = [[i, round(t * 0.04, 3)] for i in range(6) for t in range(10)]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9830/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{await kitAdd(); setTool('puppet'); for (let k = 0; k < 5; k++) addFrame(); selectFrame(0)})()"); await pg.wait_for_timeout(800)
        rid = await pg.evaluate("lyrOrder()[0].id")
        head = await pg.evaluate(f"lyrParts('{rid}').find(p=>p.role==='head').id")
        fore = await pg.evaluate(f"lyrParts('{rid}').find(p=>p.role==='foreL').id")
        await pg.evaluate(f"ppPart('{head}').name = 'Tóc'; ppPart('{fore}').name = 'Hồ lô'; lyrParts('{rid}').forEach(p => {{ if (p.parent && p.id !== '{head}' && p.id !== '{fore}') p.name = 'Mảnh ' + p.role; }})")
        # 6 frames, 400 ms: rest at 0, runs right on 1..2 (keys), stops from 3
        await pg.evaluate(f"""(()=>{{ const X = [0, 0, 150, 300, 300, 300]; S.frames.forEach((f,i)=>{{ if (f.lip && f.lip.off) {{ f.lip = {{...f.lip}}; delete f.lip.off; }} f.dur=400; const q=ppQ(f,'{rid}'); q.dx=(q.dx||0)+X[i]; f.ppKey=true; ppLayerSetKey(f,'{rid}',true); f.ver++; }}); ppRetween(); }})()""")
        await pg.evaluate("histRebase()")

        # ---- 1. Menu → Nhân vật → hộp thoại, 🪄 Tự nhận theo tên, ✓ Áp dụng = 1 bước
        await pg.evaluate(f"ppSel = '{rid}'; menuRun('secmo')"); await pg.wait_for_timeout(300)
        check('dialog opens from menu', await pg.evaluate("!!document.querySelector('#folRows .folRow')"))
        await pg.click('#folAuto'); await pg.wait_for_timeout(200)
        kinds = await pg.evaluate("[...document.querySelectorAll('#folRows .folRow')].map(r => r.querySelector('[data-fk=k]').value)")
        check('🪄 finds hair + gourd only', sorted(k for k in kinds if k) == ['gourd', 'hair'], kinds)
        await pg.click('.dlg .btns >> text=✓ Áp dụng'); await pg.wait_for_timeout(700)
        fh, fg = await pg.evaluate(f"[ppPart('{head}').fol, ppPart('{fore}').fol]")
        check('applied kinds', fh and fh['k'] == 'hair' and fg and fg['k'] == 'gourd', (fh, fg))
        check('saved via ppPartMeta', await pg.evaluate(f"ppPartMeta(ppPart('{head}')).fol.k") == 'hair')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('one undo removes both', await pg.evaluate(f"!ppPart('{head}').fol && !ppPart('{fore}').fol"))
        await pg.evaluate("redo()"); await pg.wait_for_timeout(300)
        check('redo brings back', await pg.evaluate(f"ppPart('{head}').fol && ppPart('{head}').fol.k") == 'hair')

        # ---- 2. chạy rồi dừng: đi sau thân, rồi về chỗ nghỉ
        await pg.evaluate(f"folApply('{rid}', [{{id:'{head}', fol:{{k:'hair', lv:2}}}}, {{id:'{fore}', fol:{{k:'gourd', lv:2}}}}], true)")
        tr = await pg.evaluate(f"(() => {{ const f = {OFF}; return {SAMPLES}.map(([i,t]) => f('{head}', i, t)); }})()")
        peak = max(abs(v) for v in tr)
        check('hair swings while running', peak > 2, round(peak, 2))
        # behind: tip of the hair is left of the no-swing tip (body runs right) at the first clear swing
        BEHIND = f"""((id) => {{ for (const [i,t] of {SAMPLES}) {{ folMemo = null; const o = folOffsets({{i, tIn: t}}); const v = o && o[id] || 0; if (Math.abs(v) < 0.5) continue;
          let T = t; for (let k = 0; k < i; k++) T += S.frames[k].dur / 1000; const P = dynPoseAt(T), p = ppPart(id), tip = p.tip || {{x: p.px, y: p.py + 40}};
          const a = mApply(ppMats(P)[id], tip.x, tip.y), P2 = {{...P, [id]: {{...(P[id]||{{}}), r: ((P[id]||{{}}).r||0) + v}}}}, c = mApply(ppMats(P2)[id], tip.x, tip.y); return c.x - a.x; }} return null; }})"""
        bh = await pg.evaluate(BEHIND + f"('{head}')")
        bg = await pg.evaluate(BEHIND + f"('{fore}')")
        check('hair trails behind body', bh is not None and bh < 0, bh)
        check('gourd trails behind body', bg is not None and bg < 0, bg)
        rest = await pg.evaluate(f"{OFF}('{head}', 5, 0.39)")
        check('back to rest after stop', abs(rest) < 1, rest)
        after_stop = max(abs(v) for (i, t), v in zip(SAMPLES, tr) if i == 3)
        check('still swings just after stop', after_stop > 0.5, round(after_stop, 2))

        # ---- 3. độ trễ, quán tính, giới hạn riêng từng mảnh
        FIRST = f"((id) => {{ const f = {OFF}; for (const [i,t] of {SAMPLES}) if (Math.abs(f(id,i,t)) > 0.5) return i*0.4+t; return 99; }})"
        PEAK = f"((id) => {{ const f = {OFF}; return Math.max(...{SAMPLES}.map(([i,t]) => Math.abs(f(id,i,t)))); }})"
        await pg.evaluate(f"folSet(ppPart('{head}'), {{k:'hair', lv:2, d:0}})"); t0 = await pg.evaluate(FIRST + f"('{head}')")
        await pg.evaluate(f"folSet(ppPart('{head}'), {{k:'hair', lv:2, d:250}})"); t1 = await pg.evaluate(FIRST + f"('{head}')")
        check('delay makes it start later', t1 > t0 + 0.15, (t0, t1))
        await pg.evaluate(f"folSet(ppPart('{head}'), {{k:'hair', lv:2, m:0.3}})"); m0 = await pg.evaluate(PEAK + f"('{head}')")
        await pg.evaluate(f"folSet(ppPart('{head}'), {{k:'hair', lv:2, m:2.5}})"); m1 = await pg.evaluate(PEAK + f"('{head}')")
        check('inertia throws further', m1 > m0 * 1.5, (round(m0, 2), round(m1, 2)))
        await pg.evaluate(f"folSet(ppPart('{head}'), {{k:'hair', lv:3, m:3, lo:4, hi:6}})")
        lim = await pg.evaluate(f"(() => {{ const f = {OFF}; const v = {SAMPLES}.map(([i,t]) => f('{head}',i,t)); return [Math.min(...v), Math.max(...v)]; }})()")
        check('limits per side', lim[0] >= -4.001 and lim[1] <= 6.001 and (lim[0] < -1 or lim[1] > 1), lim)
        g1 = await pg.evaluate(PEAK + f"('{fore}')")
        check('other piece keeps own settings', g1 > 2 and await pg.evaluate(f"ppPart('{fore}').fol.k") == 'gourd', round(g1, 2))
        await pg.evaluate(f"folSet(ppPart('{head}'), {{k:'hair', lv:2}})")

        # ---- 4. tua ngược / tua lại: cùng kết quả, không cộng dồn
        fw = await pg.evaluate(f"(() => {{ folMemo = null; return {SAMPLES}.map(([i,t]) => {{ const o = folOffsets({{i, tIn:t}}); return o && o['{head}'] || 0; }}); }})()")
        bw = await pg.evaluate(f"(() => {{ folMemo = null; return {SAMPLES}.slice().reverse().map(([i,t]) => {{ const o = folOffsets({{i, tIn:t}}); return o && o['{head}'] || 0; }}).reverse(); }})()")
        check('scrub back = same as forward', max(abs(a - c) for a, c in zip(fw, bw)) < 1e-9)
        again = await pg.evaluate(f"(() => {{ for (let k = 0; k < 3; k++) for (const [i,t] of {SAMPLES}) folOffsets({{i, tIn:t}}); folMemo = null; const o = folOffsets({{i:3, tIn:0.12}}); return o && o['{head}'] || 0; }})()")
        check('no drift after many passes', abs(again - fw[SAMPLES.index([3, 0.12])]) < 1e-9)

        # ---- 5. cắt cảnh: cảnh mới bắt đầu đứng yên
        await pg.evaluate("S.frames[3].scene = 'Cảnh 2'")
        c0 = await pg.evaluate(f"{OFF}('{head}', 3, 0)")
        check('scene cut starts at rest', abs(c0) < 0.05, c0)
        cs = await pg.evaluate(f"(() => {{ const f = {OFF}; return [0,0.04,0.08,0.12,0.2].map(t => f('{head}',3,t)); }})()")
        check('no jolt after cut', max(abs(v) for v in cs) < 1, cs)
        await pg.evaluate("delete S.frames[3].scene")
        # teleport inside a scene: spring restarts, no big kick
        await pg.evaluate(f"(()=>{{ const f = S.frames[4]; const q = ppQ(f,'{rid}'); q.dx += 700; for (const g of S.frames.slice(5)) ppQ(g,'{rid}').dx += 700; ppLayerSetEase(S.frames[3],'{rid}','hold'); ppRetween(); S.frames.forEach(f => f.ver++); }})()")
        tp = await pg.evaluate(f"(() => {{ const f = {OFF}; return Math.max(...[0,0.04,0.08,0.12,0.2,0.3].map(t => Math.abs(f('{head}',4,t)))); }})()")
        check('teleport does not jolt', tp < 3, round(tp, 2))
        await pg.evaluate(f"(()=>{{ for (const g of S.frames.slice(4)) ppQ(g,'{rid}').dx -= 700; ppLayerSetEase(S.frames[3],'{rid}','inout'); ppRetween(); S.frames.forEach(f => f.ver++); }})()")

        # ---- 6. tắt = đúng dáng gốc (phát + vẽ)
        DIFF = "(()=>{const a=document.createElement('canvas'); a.width=W; a.height=H; const b2=document.createElement('canvas'); b2.width=W; b2.height=H; folMemo=null; ppLiveOver(3,0.08,false)(a.getContext('2d')); drawPuppet(b2.getContext('2d'), ppPoseAt(3,0.08,false), ppLipAt(3,0.08)); const A=a.getContext('2d').getImageData(0,0,W,H).data, B=b2.getContext('2d').getImageData(0,0,W,H).data; let n=0; for(let i=3;i<A.length;i+=16) if(Math.abs(A[i]-B[i])>40) n++; return n})()"
        d_on = await pg.evaluate(DIFF)
        check('playback draws the swing', d_on > 50, d_on)
        await pg.evaluate("histRebase()")
        await pg.evaluate(f"ppSel = '{rid}'; void folDialog('{rid}')"); await pg.wait_for_timeout(300)
        await pg.evaluate("(()=>{const e=document.querySelector('#folOn'); e.checked=false; e.dispatchEvent(new Event('change'))})()")
        await pg.click('.dlg .btns >> text=✓ Áp dụng'); await pg.wait_for_timeout(700)
        check('switch off stored on root', await pg.evaluate(f"!!(ppPart('{rid}').fol && ppPart('{rid}').fol.off)"))
        check('off = no offsets', await pg.evaluate("folMemo=null, folOffsets({i:3,tIn:0.08})") is None)
        d_off = await pg.evaluate(DIFF)
        check('off = exact original pose', d_off < 5, d_off)
        check('pieces keep their settings when off', await pg.evaluate(f"ppPart('{head}').fol.k") == 'hair')
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo turns it back on', await pg.evaluate("!!(folMemo=null, folOffsets({i:3,tIn:0.08}))"))

        # ---- 7. Thuộc tính: layer + mảnh
        await pg.evaluate(f"lyrSelect('{rid}'); sdOpen('props'); sdPropsSync(true)"); await pg.wait_for_timeout(200)
        keys = await pg.evaluate("[...document.querySelectorAll('#sdProps .sdRow [data-k]')].map(e=>e.dataset.k)")
        check('layer has 🎐 row', 'folr' in keys, keys)
        await pg.evaluate(f"ppSel='{head}'; sdPropsSync(true)"); await pg.wait_for_timeout(200)
        sel = await pg.evaluate("(document.querySelector('#sdProps [data-k=fol]')||{}).value")
        check('piece row shows the kind', sel == 'hair', sel)

        # ---- 8. ZIP giữ cấu hình
        await pg.evaluate(f"folSet(ppPart('{head}'), {{k:'hair', lv:3, d:120, m:1.4, lo:20, hi:30}})"); await pg.wait_for_timeout(500)
        cfg0 = await pg.evaluate(f"[ppPart('{head}').fol, ppPart('{fore}').fol]")
        await pg.evaluate("()=>{ window._zip = null; window._mz = window._mz || makeZip; makeZip = files => { window._zip = window._mz(files); return window._zip; }; exportZip(); }")
        for _ in range(60):
            if await pg.evaluate("!!window._zip"): break
            await pg.wait_for_timeout(250)
        await pg.evaluate("(async () => { const z = await window._zip; await importZip(new File([z instanceof Blob ? z : new Blob([z])], 'e7.zip')); })()"); await pg.wait_for_timeout(1500)
        cfg1 = await pg.evaluate("(() => { const ps = S.pp.parts; return [ps.find(p => p.name === 'Tóc'), ps.find(p => p.name === 'Hồ lô')].map(p => p && p.fol); })()")
        check('ZIP keeps settings', cfg1 == cfg0, (cfg0, cfg1))

        # ---- 9. thiếu mảnh riêng: bỏ qua
        await pg.evaluate("(()=>{ S.pp.parts.forEach(p => { if (p.parent) { delete p.fol; p.name = 'Mảnh ' + (p.role || ''); } }); folMemo = null; })()")
        rid2 = await pg.evaluate("lyrOrder()[0].id")
        await pg.evaluate(f"ppSel = '{rid2}'; void folDialog('{rid2}')"); await pg.wait_for_timeout(300)
        await pg.click('#folAuto'); await pg.wait_for_timeout(200)
        k2 = await pg.evaluate("[...document.querySelectorAll('#folRows [data-fk=k]')].map(e => e.value).filter(Boolean)")
        check('no named pieces: 🪄 picks nothing', k2 == [], k2)
        await pg.click('.dlg .btns >> text=Huỷ'); await pg.wait_for_timeout(200)
        n0 = await pg.evaluate(f"folApply('{rid2}', [{{id:'nope', fol:{{k:'hair'}}}}, {{id:'{rid2}', fol:{{k:'hair'}}}}], true)")
        check('unknown / root ids skipped', n0 == 0 and await pg.evaluate("folMemo=null, folOffsets({i:3,tIn:0.1})") is None, n0)
        # a layer with only one piece: dialog explains, nothing breaks
        one = await pg.evaluate("(async ()=>{ const c = document.createElement('canvas'); c.width = 80; c.height = 120; c.getContext('2d').fillRect(0,0,80,120); const pr = imgToLayer(c); await new Promise(r => setTimeout(r, 300)); await Promise.race([pr, new Promise(r => setTimeout(r, 1500))]); return lyrOrder().find(r => lyrParts(r.id).length === 1).id; })()")
        await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o => o.remove())")
        r1 = await pg.evaluate(f"folDialog('{one}')")
        check('single-piece layer: no dialog', r1 is None and not await pg.evaluate("!!document.querySelector('#folRows')"))
        # old level number still works as before
        await pg.evaluate(f"ppPart('{head}') ; folSet(S.pp.parts.find(p => p.name && p.parent), 2)")
        check('old level value still works', await pg.evaluate("!!folCfg(S.pp.parts.find(p => p.fol === 2))"))
        await b.close()
        check('no page errors', not errs, errs)
asyncio.run(main())
print('FAILS', fails)
print('ERR', fails)

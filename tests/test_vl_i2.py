# 🛠 Xưởng chiêu (Frame VL I2): tạo / sửa / nhân bản / xoá / lưu mẫu chiêu không cần code; nhiều hiệu ứng trong 1 chiêu
# (tích lực, phát lực %, tầm đánh, màu, cường độ, tiếng, camera đẩy gần → toàn cảnh); thử trên 2 cặp nhân vật (cấu trúc giữ nguyên);
# xuất / nhập .fschieu.json; danh sách cho AI + chọn chiêu theo lời; 1 lần hoàn tác; sửa lần dùng không dời nhân vật 2 lần.
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9875'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)

def struct(uid):
    # cấu trúc 1 lần dùng, bỏ các hình lướt tới (phụ thuộc chỗ đứng): số hình, chỗ tích lực / chạm, thời lượng, hiệu ứng, camera
    return f"""(()=>{{const fr=S.frames.filter(f=>f.cq&&f.cq.id==='{uid}'), pre=new Set(CQ_OUT.pre); const m=fr.filter(f=>!pre.has(f.id));
      return JSON.stringify(m.map(f=>[f.dur, f.sl?f.sl.k+f.sl.c:'', !!f.flash, f.cam?f.cam.tr+Math.round(f.cam.z*10):'', f.id===CQ_OUT.hit, f.id===CQ_OUT.charge]));}})()"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("localStorage.removeItem('fs-chieu')")
        await pg.goto('http://localhost:9875/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{await kitAdd(); await kitAdd(); await kitAdd(); await kitAdd(); setTool('puppet')})()"); await pg.wait_for_timeout(1800)
        R = await pg.evaluate("lyrOrder().map(p=>p.id)")
        check('4 characters', len(R) == 4, R)
        A, B, C, D = R
        # A, B đứng gần nhau; C, D xa hơn; frame 2 = bản sao để xem frame sau lần dùng có bị dời theo không
        await pg.evaluate(f"""(()=>{{const f=curFrame(); f.lip={{...(f.lip||{{}})}}; delete f.lip.off; ppQ(f,'{A}').dx=-W*0.15; ppQ(f,'{B}').dx=W*0.1; ppQ(f,'{C}').dx=-W*0.35; ppQ(f,'{D}').dx=W*0.35; ppQ(f,'{D}').sx=0.8; ppQ(f,'{D}').sy=0.8; f.ver++;
          S.frames.push(frameCopyOf(f)); S.frames.push(frameCopyOf(f)); render(); histRebase();}})()""")
        cx = lambda i, r: f"cqCenter(S.frames[{i}], '{r}').x"
        last = "S.frames.length-1"

        # ---- mẫu có sẵn ví dụ của đề bài + danh sách cho AI
        tpc = await pg.evaluate("cqClean(cqGet('b:tpc'))")
        check('Thanh Phong Chưởng fields', tpc['ch'] == 0.8 and tpc['rs'] == 150 and tpc['rng'] == 600 and tpc['cam'] == 'pushwide' and tpc['col'] == '#ffd84a' and tpc['str'] == 0.85, tpc)
        cat = await pg.evaluate("cqCatalog()")
        ct = next((c for c in cat if c['id'] == 'b:tpc'), None)
        check('catalog lists all', len(cat) == await pg.evaluate("cqAll().length") and ct and ct['effects']['rangePx'] == 600 and ct['effects']['camera'] == 'pushwide' and 'fore' in ct['roles'], ct)
        txt = await pg.evaluate("cqAiText()")
        check('AI text = JSON after first line', json.loads(txt.split('\n', 1)[1])[0]['id'] == 'b:punch')
        picks = await pg.evaluate("[cqPick('chưởng đánh bật lùi'), cqPick('quét gậy'), cqPick('vận khí', {people: 1}), cqPick('chém kiếm'), cqPick('xyz qqq')]")
        check('AI pick', picks == ['b:tpc', 'b:sweep', 'b:qi', 'b:slash', None], picks)

        # ---- dùng Thanh Phong Chưởng cho A → B
        g0 = await pg.evaluate(f"Math.abs({cx(0, B)} - {cx(0, A)})")
        xl0 = await pg.evaluate(cx(2, A))
        n0 = await pg.evaluate("S.frames.length")
        n = await pg.evaluate(f"(async()=>{{ S.cur = 0; return await cqApply(cqGet('b:tpc'), '{A}', '{B}'); }})()")
        out = await pg.evaluate("CQ_OUT")
        check('applied', n > 3 and await pg.evaluate("S.frames.length") == n0 + n, [n, out])
        check('dash frames before the move', len(out['pre']) >= 2, out['pre'])
        ip = await pg.evaluate(f"S.frames.findIndex(f=>f.id==='{out['pre'][-1]}')")
        g1 = await pg.evaluate(f"Math.abs({cx(ip, B)} - {cx(ip, A)})")
        check('range: gap = 600 px', abs(g1 - 600) < 12, [g0, g1])
        dA = await pg.evaluate(f"{cx(ip, A)} - {cx(0, A)}")
        xl1 = await pg.evaluate(cx(f'{last}', A))
        check('frames after the move follow A', abs((xl1 - xl0) - dA) < 3, [xl0, xl1, dA])
        ch = await pg.evaluate(f"S.frames.find(f=>f.id==='{out['charge']}').dur")
        check('charge 0.8 s', ch >= 800, ch)
        rel = await pg.evaluate(f"(()=>{{const fr=S.frames, a=fr.findIndex(f=>f.id==='{out['charge']}')+1, h=fr.findIndex(f=>f.id==='{out['hit']}'); return fr.slice(a, h).map(f=>f.dur);}})()")
        check('release 150% = 53 ms', len(rel) >= 1 and all(d == 53 for d in rel), rel)
        hf = await pg.evaluate(f"(()=>{{const f=S.frames.find(f=>f.id==='{out['hit']}'); return [f.sl, !!f.flash, f.shake||0];}})()")
        check('hit: focus lines in colour + flash + shake', hf[0] and hf[0]['c'] == '#ffd84a' and hf[1] and hf[2] > 0, hf)
        sl = await pg.evaluate(f"(()=>{{const fr=S.frames, a=fr.findIndex(f=>f.id==='{out['charge']}')+1, h=fr.findIndex(f=>f.id==='{out['hit']}'); return fr.slice(a, h).every(f=>f.sl&&f.sl.k==='h'&&f.sl.c==='#ffd84a');}})()")
        check('speed lines while releasing', sl)
        cams = await pg.evaluate(f"S.frames.filter(f=>f.cq&&f.cq.id==='{out['id']}'&&f.cam).map(f=>[f.cam.tr, Math.round(f.cam.z*100)])")
        check('camera push in → wide', len(cams) == 2 and cams[0][0] == 'smooth' and cams[0][1] > 140 and cams[1] == ['smooth', 100], cams)
        zh = await pg.evaluate(f"(()=>{{const h=S.frames.findIndex(f=>f.id==='{out['hit']}'); return camAt(h, 0).z;}})()")
        check('camera close at the hit', zh > 1.4, zh)
        snd = await pg.evaluate(f"S.audio.sfx.filter(c=>S.frames.some(f=>f.id===c.frameId&&f.cq&&f.cq.id==='{out['id']}')).map(c=>c.kind)")
        check('sound boom', 'boom' in snd, snd)
        s1 = await pg.evaluate(struct(out['id']))
        uid = out['id']

        # ---- sửa lần dùng (dựng lại): không dời A 2 lần; gỡ = A về chỗ cũ
        await pg.evaluate(f"(async()=>{{ S.cur = 1; await cqApply(cqGet('b:tpc'), '{A}', '{B}', {{id: '{uid}'}}); }})()")
        check('rebuild: no double shift', abs(await pg.evaluate(cx(f'{last}', A)) - xl1) < 3)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(200)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo: 1 step, all back', await pg.evaluate("S.frames.length") == n0 and abs(await pg.evaluate(cx(f'{last}', A)) - xl0) < 1)
        await pg.evaluate("redo()"); await pg.wait_for_timeout(300)
        k = await pg.evaluate(f"(async()=>await cqRemove('{uid}'))()")
        check('remove use: A back in later frames', k == n and abs(await pg.evaluate(cx(f'{last}', A)) - xl0) < 2, [k, n])

        # ---- thử trên cặp khác (C → D, khác cỡ, đứng xa): cấu trúc chiêu giữ nguyên
        await pg.evaluate(f"(async()=>{{ S.cur = 0; await cqApply(cqGet('b:tpc'), '{A}', '{B}'); }})()")
        s1 = await pg.evaluate(struct(await pg.evaluate("CQ_OUT.id")))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        await pg.evaluate(f"(async()=>{{ S.cur = 0; await cqApply(cqGet('b:tpc'), '{C}', '{D}'); }})()")
        o2 = await pg.evaluate("CQ_OUT")
        s2 = await pg.evaluate(struct(o2['id']))
        check('other pair: same structure', s1 == s2, [s1, s2])
        ip = await pg.evaluate(f"S.frames.findIndex(f=>f.id==='{o2['pre'][-1]}')") if o2['pre'] else 0
        check('other pair: gap 600', abs(await pg.evaluate(f"Math.abs({cx(ip, D)} - {cx(ip, C)})") - 600) < 12)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)

        # ---- xưởng: tạo mới (1 người, động tác nền trong kho), lưu, sửa, nhân bản, xoá
        await pg.evaluate("cqDialog(); 0"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('#cqNew').click()"); await pg.wait_for_timeout(100)
        await pg.evaluate("document.querySelector('[data-cqkind=\"solo\"]').click()"); await pg.wait_for_timeout(100)
        check('solo: base move list', await pg.evaluate("document.querySelectorAll('#cqG option').length") >= 20)
        await pg.evaluate("""(()=>{const q=s=>document.querySelector(s); q('#cqName').value='Kim Cương Quyền'; q('#cqG').value='palm'; q('#cqG').dispatchEvent(new Event('change',{bubbles:true}));
          q('#cqCh').value='0.5'; q('#cqRs').value='200'; q('#cqCol').value='#33aaff'; q('#cqCam').value='push'; q('#cqSl').checked=true; q('#cqFl').checked=true; q('#cqStr').value='0.9';
          q('#cqCh').dispatchEvent(new Event('change',{bubbles:true})); q('#cqSave').click();})()"""); await pg.wait_for_timeout(200)
        mine = await pg.evaluate("cqMine()")
        check('saved new', len(mine) == 1 and mine[0]['name'] == 'Kim Cương Quyền' and mine[0]['k'] == 'solo' and mine[0]['g'] == 'palm' and mine[0]['ch'] == 0.5 and mine[0]['rs'] == 200 and mine[0]['col'] == '#33aaff' and mine[0]['cam'] == 'push' and mine[0]['sl'] and mine[0]['fl'] and mine[0]['str'] == 0.9, mine)
        await pg.evaluate("(()=>{const q=s=>document.querySelector(s); q('#cqCh').value='1.2'; q('#cqCh').dispatchEvent(new Event('input',{bubbles:true})); q('#cqSave').click();})()"); await pg.wait_for_timeout(200)
        mine = await pg.evaluate("cqMine()")
        check('edit = overwrite', len(mine) == 1 and mine[0]['ch'] == 1.2, mine)
        await pg.wait_for_timeout(500)
        pv = await pg.evaluate("(()=>{const c=document.querySelector('#cqPv'); const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; const s=new Set(); for(let i=0;i<d.length;i+=16) s.add(d[i]+','+d[i+1]+','+d[i+2]); return s.size;})()")
        check('preview draws', pv > 3, pv)
        await pg.evaluate("document.querySelector('#cqDup').click()"); await pg.wait_for_timeout(200)
        mine = await pg.evaluate("cqMine()")
        check('duplicate', len(mine) == 2 and mine[1]['name'] == 'Kim Cương Quyền (bản sao)' and mine[1]['id'] != mine[0]['id'] and mine[1]['ch'] == 1.2, [m['name'] for m in mine])
        await pg.evaluate("document.querySelector('#cqDelT').click()"); await pg.wait_for_timeout(100)
        check('delete asks again', len(await pg.evaluate("cqMine()")) == 2)
        await pg.evaluate("document.querySelector('#cqDelT').click()"); await pg.wait_for_timeout(200)
        mine = await pg.evaluate("cqMine()")
        check('delete', len(mine) == 1 and mine[0]['name'] == 'Kim Cương Quyền', [m['name'] for m in mine])
        await pg.evaluate("document.querySelector('#cqAsk').value='kim cương'; document.querySelector('#cqAskGo').click()"); await pg.wait_for_timeout(100)
        check('find by words selects mine', await pg.evaluate("document.querySelector('[data-cqt].on').dataset.cqt") == mine[0]['id'])
        await pg.evaluate("document.querySelector('.dlg .btns button').click()"); await pg.wait_for_timeout(300)

        # ---- dùng chiêu tự tạo (1 người)
        n0 = await pg.evaluate("S.frames.length")
        n = await pg.evaluate(f"(async()=>{{ S.cur = 0; return await cqApply(cqGet('{mine[0]['id']}'), '{A}', ''); }})()")
        o3 = await pg.evaluate("CQ_OUT")
        cams = await pg.evaluate(f"S.frames.filter(f=>f.cq&&f.cq.id==='{o3['id']}'&&f.cam).length")
        after = await pg.evaluate(f"(()=>{{const i=S.frames.findIndex(f=>f.id==='{o3['frames'][-1]}'); const g=S.frames[i+1]; return g&&g.cam?[g.cam.tr, g.cam.z]:null;}})()")
        check('own solo move applied', n > 3 and await pg.evaluate("S.frames.length") == n0 + n and cams == 1 and after == ['cut', 1], [n, cams, after])
        ch = await pg.evaluate(f"S.frames.find(f=>f.id==='{o3['charge']}').dur")
        check('own: charge 1.2 s, blue lines', ch >= 1200 and await pg.evaluate(f"S.frames.filter(f=>f.cq&&f.cq.id==='{o3['id']}'&&f.sl&&f.sl.c==='#33aaff').length") > 0, ch)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo own', await pg.evaluate("S.frames.length") == n0)

        # ---- xuất / nhập giữa dự án (file .fschieu.json)
        js = await pg.evaluate("cqExportBlob().text()")
        o = json.loads(js)
        check('export file', o['fschieu'] == 1 and len(o['list']) == 1 and o['list'][0]['name'] == 'Kim Cương Quyền')
        await pg.evaluate("localStorage.removeItem('fs-chieu')")
        k = await pg.evaluate(f"cqImportText({json.dumps(js)})")
        mine2 = await pg.evaluate("cqMine()")
        same = {kk: v for kk, v in mine2[0].items() if kk != 'id'} == {kk: v for kk, v in o['list'][0].items() if kk != 'id'}
        check('import: same move, new id', k == 1 and len(mine2) == 1 and same and mine2[0]['id'] != o['list'][0]['id'], mine2)
        k = await pg.evaluate(f"cqImportText({json.dumps(js)})")
        check('import again: renamed', k == 1 and await pg.evaluate("cqMine().map(t=>t.name)") == ['Kim Cương Quyền', 'Kim Cương Quyền (nhập)'])
        check('bad file refused', await pg.evaluate("cqImportText('{\"x\":1}')") == 0 and len(await pg.evaluate("cqMine()")) == 2)
        check('built-ins unchanged', await pg.evaluate("cqGet('b:tpc').rng") == 600)
        check('no page errors', not errs, errs)
        await b.close()
asyncio.run(main())
print('ERR', fails)

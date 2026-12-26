# 📜 Thư viện chiêu (Frame VL E8): mẫu chiêu theo vai trò xương (đấm–đỡ, đá–né, quét gậy, chém kiếm, chưởng, bật né, vận khí),
# dùng lại cho 2 cặp vai khác id + đổi bên + tốc độ; thiếu vũ khí / khớp thì báo TRƯỚC khi áp dụng (không đổi cảnh);
# 👻 tàn ảnh khi lướt; sửa 1 lần dùng không đổi mẫu và các lần dùng khác; 1 lần hoàn tác; lưu + mở ZIP giữ lần dùng.
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9841'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)

USES = "cqUses().map(u => ({id: u.id, i: u.i, n: u.n, name: u.d.name, a: u.d.a, b: u.d.b, sp: u.d.t.sp}))"
def framesOf(uid):
    return f"JSON.stringify(S.frames.filter(f => f.cq && f.cq.id === '{uid}').map(f => [f.id, f.dur, f.pp, f.shake || 0, !!f.flash, f.ghost || null]))"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("localStorage.removeItem('fs-chieu')")
        await pg.goto('http://localhost:9841/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{await kitAdd(); await kitAdd(); await kitAdd(); setTool('puppet')})()"); await pg.wait_for_timeout(1500)
        R = await pg.evaluate("lyrOrder().map(p=>p.id)")
        check('3 characters', len(R) == 3, R)
        A, B, C = R
        await pg.evaluate(f"""(()=>{{const f=curFrame(); f.lip={{...(f.lip||{{}})}}; delete f.lip.off; ppQ(f,'{A}').dx=-W*0.25; ppQ(f,'{B}').dx=W*0.1; ppQ(f,'{C}').dx=W*0.3; f.ver++; render(); histRebase();}})()""")
        check('button in Cử chỉ row', await pg.evaluate("!!document.querySelector('#ppGests #cqBtn')"))
        check('in FEATURES + menu', await pg.evaluate("FEATURES.some(f=>f.id==='chieu') && MENU_GROUPS.flat(3).some(x=>x==='chieu')"))
        check('7 built-in templates', await pg.evaluate("['b:punch','b:kick','b:sweep','b:slash','b:palm','b:hop','b:qi'].every(id => cqGet(id))"))
        tpl0 = await pg.evaluate("JSON.stringify(CQ_TPL)")

        # ---- thiếu vũ khí: báo trước, cảnh không đổi (API + UI)
        n0 = await pg.evaluate("S.frames.length")
        r = await pg.evaluate(f"(async()=>{{ const n = await cqApply(cqGet('b:sweep'), '{A}', '{B}'); return [n, CQ_OUT.missing]; }})()")
        check('no staff: refused', r[0] == 0 and any(m['weapon'] == 'staff' and m['actor'] == A for m in r[1]), r)
        check('no staff: frames unchanged', await pg.evaluate("S.frames.length") == n0)
        await pg.evaluate("cqDialog(); 0"); await pg.wait_for_timeout(400)
        await pg.evaluate(f"document.querySelector('#cqA').value='{A}'; document.querySelector('#cqB').value='{B}'; document.querySelector('#cqA').dispatchEvent(new Event('change',{{bubbles:true}}))")
        await pg.evaluate("document.querySelector('[data-cqt=\"b:sweep\"]').click()"); await pg.wait_for_timeout(200)
        stat = await pg.evaluate("document.querySelector('#cqStat').textContent")
        check('dialog warns about staff', 'gậy' in stat, stat)
        await pg.evaluate("document.querySelector('.dlg .btns .primary').click()"); await pg.wait_for_timeout(400)
        warn = await pg.evaluate("[...document.querySelectorAll('.dlg')].map(d=>d.textContent).join('|')")
        check('confirm before apply', 'Chưa đủ' in warn, warn[:120])
        await pg.evaluate("[...document.querySelectorAll('.dlg .btns button')].find(b=>b.textContent==='Huỷ').click()"); await pg.wait_for_timeout(400)
        check('cancel: nothing added', await pg.evaluate("S.frames.length") == n0 and await pg.evaluate("cqUses().length") == 0)

        # ---- thiếu khớp: vai C không có cẳng tay phải → báo đúng vai, đúng khớp
        await pg.evaluate(f"(()=>{{ const p = lyrParts('{C}').find(q=>q.role==='foreR'); window._cfr = p.id; p.role = ''; }})()")
        miss = await pg.evaluate(f"cqCheck(cqGet('b:punch'), '{C}', '{B}')")
        check('missing joint reported for C', any(m['actor'] == C and m['roles'] for m in miss), miss)
        check('no false report for A/B', await pg.evaluate(f"cqCheck(cqGet('b:punch'), '{A}', '{B}').length") == 0)
        await pg.evaluate("ppPart(window._cfr).role = 'foreR'")

        # ---- cầm gậy rồi quét gậy qua giao diện
        await pg.evaluate("void assetToLayer('prop', 'staff')"); await pg.wait_for_timeout(800)
        st = await pg.evaluate("ppRoots().find(r => r.prop && r.prop.k === 'staff').id")
        await pg.evaluate(f"(async()=>{{ await prHold('{st}', lyrParts('{A}').find(p=>p.role==='foreR').id); }})()"); await pg.wait_for_timeout(600)
        check('holding staff: check ok', await pg.evaluate(f"cqCheck(cqGet('b:sweep'), '{A}', '{B}').length") == 0)
        await pg.evaluate("selectFrame(0)"); await pg.wait_for_timeout(200)
        await pg.evaluate("cqDialog(); 0"); await pg.wait_for_timeout(400)
        await pg.evaluate(f"document.querySelector('#cqA').value='{A}'; document.querySelector('#cqB').value='{B}'")
        await pg.evaluate("document.querySelector('[data-cqt=\"b:sweep\"]').click()"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('.dlg .btns .primary').click()"); await pg.wait_for_timeout(2500)
        await pg.evaluate("stopPlay()"); await pg.wait_for_timeout(300)
        U = await pg.evaluate(USES)
        check('sweep use recorded', len(U) == 1 and U[0]['name'] == '🥢 Quét gậy' and U[0]['n'] > 6, U)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(1200)
        check('undo sweep: 1 step', await pg.evaluate("S.frames.length") == n0 and await pg.evaluate("cqUses().length") == 0)
        await pg.evaluate("redo()"); await pg.wait_for_timeout(1200)
        check('redo sweep', await pg.evaluate("cqUses().length") == 1)

        # ---- mọi mẫu có sẵn, hai cặp vai khác id + đổi bên
        await pg.evaluate("S.cur = S.frames.length - 1")
        res = {}
        for tid, a, bb in [('b:punch', A, B), ('b:punch', C, A), ('b:kick', B, C), ('b:slash', A, B), ('b:palm', B, A), ('b:hop', A, C), ('b:qi', C, '')]:
            n = await pg.evaluate(f"(async()=>{{ S.cur = S.frames.length - 1; return await cqApply(cqGet('{tid}'), '{a}', '{bb}', {{force: true}}); }})()")
            res[tid + a[-3:]] = n
        check('all templates produce frames', all(v > 0 for v in res.values()), res)
        U = await pg.evaluate(USES)
        check('8 uses', len(U) == 8, len(U))
        both = [u for u in U if u['name'] == '👊 Đấm – đỡ']
        check('punch reused on 2 pairs (different ids, sides)', len(both) == 2 and both[0]['a'] != both[1]['a'] and both[1]['b'] == A, both)
        # each use moves its own actors
        moved = await pg.evaluate(f"""(()=>{{const u=cqUses().find(x=>x.d.name==='👊 Đấm – đỡ' && x.d.a==='{C}'); const fr=S.frames.filter(f=>f.cq&&f.cq.id===u.id), f0=S.frames[u.i-1];
          const mv=r=>fr.some(f=>lyrParts(r).some(p=>JSON.stringify(f.pp[p.id]||null)!==JSON.stringify(f0.pp[p.id]||null))); return [mv('{C}'), mv('{A}')];}})()""")
        check('second pair: C attacks, A reacts', moved == [True, True], moved)
        g = await pg.evaluate("(()=>{const u=cqUses().find(x=>x.d.name==='🦵 Đá – né'); return S.frames.filter(f=>f.cq&&f.cq.id===u.id&&f.ghost).length;})()")
        check('👻 afterimage on dash frames', g >= 1, g)
        fl = await pg.evaluate("(()=>{const u=cqUses().find(x=>x.d.name==='🌀 Vận khí'); return S.frames.filter(f=>f.cq&&f.cq.id===u.id&&f.sl&&f.sl.k==='focus').length;})()")
        check('qi: focus lines', fl >= 1, fl)
        # hop dodge: defender rises (jump) at the contact
        hop = await pg.evaluate(f"""(()=>{{const u=cqUses().find(x=>x.d.name==='🦘 Bật né'); const fr=S.frames.filter(f=>f.cq&&f.cq.id===u.id); const y0=cqCenter(S.frames[u.i-1],'{C}').y; return Math.min(...fr.map(f=>cqCenter(f,'{C}').y)) - y0;}})()""")
        check('hop dodge: defender jumps', hop < -20, hop)

        # ---- sửa riêng 1 lần dùng: tốc độ ×2, lực 1, tàn ảnh tắt
        punch = [u for u in U if u['name'] == '👊 Đấm – đỡ' and u['a'] == A][0]
        other = [u for u in U if u['name'] == '👊 Đấm – đỡ' and u['a'] == C][0]
        kick = [u for u in U if u['name'] == '🦵 Đá – né'][0]
        o0 = await pg.evaluate(framesOf(other['id'])); k0 = await pg.evaluate(framesOf(kick['id'])); p0 = await pg.evaluate(framesOf(punch['id']))
        total0 = await pg.evaluate("S.frames.length")
        await pg.evaluate("histRebase()")
        await pg.evaluate(f"cqEditUse('{punch['id']}'); 0"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('[data-cqsp=\"2\"]').click()"); await pg.wait_for_timeout(100)
        await pg.evaluate("document.querySelector('#cqStr').value='1'"); await pg.evaluate("document.querySelector('#cqFlash').checked=true")
        await pg.evaluate("document.querySelector('.dlg .btns .primary').click()"); await pg.wait_for_timeout(2500)
        await pg.evaluate("stopPlay()"); await pg.wait_for_timeout(300)
        U2 = await pg.evaluate(USES)
        pu = [u for u in U2 if u['id'] == punch['id']]
        check('edited use keeps id + place', len(pu) == 1 and pu[0]['i'] == punch['i'], pu)
        check('edited use is faster', pu and pu[0]['sp'] == 40, pu)
        check('edited use: flash on hit', await pg.evaluate(f"S.frames.some(f=>f.cq&&f.cq.id==='{punch['id']}'&&f.flash)"))
        check('other punch use unchanged', await pg.evaluate(framesOf(other['id'])) == o0)
        check('kick use unchanged', await pg.evaluate(framesOf(kick['id'])) == k0)
        check('template unchanged', await pg.evaluate("JSON.stringify(CQ_TPL)") == tpl0)
        check('still 8 uses', len(U2) == 8, len(U2))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(1500)
        check('undo edit: 1 step back', await pg.evaluate(framesOf(punch['id'])) == p0 and await pg.evaluate("S.frames.length") == total0)
        await pg.evaluate("redo()"); await pg.wait_for_timeout(1500)
        check('redo edit', await pg.evaluate(f"cqUses().find(u=>u.id==='{punch['id']}').d.t.sp") == 40)

        # ---- 💾 Lưu thành mẫu (mẫu của tôi) không đụng mẫu gốc
        await pg.evaluate("cqDialog(); 0"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('[data-cqt=\"b:kick\"]').click()"); await pg.wait_for_timeout(100)
        await pg.evaluate("document.querySelector('#cqStr').value='0.3'; document.querySelector('#cqName').value='Đá nhẹ'; document.querySelector('#cqSave').click()"); await pg.wait_for_timeout(200)
        mine = await pg.evaluate("JSON.parse(localStorage.getItem('fs-chieu')||'[]')")
        check('my template saved', len(mine) == 1 and mine[0]['name'] == 'Đá nhẹ' and abs(mine[0]['str'] - 0.3) < 0.01, mine)
        check('built-in kick unchanged', await pg.evaluate("cqGet('b:kick').str") == 0.6)
        await pg.evaluate("document.querySelector('[data-cqm=\"uses\"]').click()"); await pg.wait_for_timeout(200)
        check('uses tab lists 8', await pg.evaluate("document.querySelectorAll('#cqUses [data-cqu]').length") == 8)
        await pg.evaluate("[...document.querySelectorAll('.dlg .btns button')].find(b=>b.textContent==='Đóng').click()"); await pg.wait_for_timeout(300)

        # ---- 🗑 Gỡ 1 lần dùng = frame + tiếng của nó, 1 bước
        nb = await pg.evaluate("S.frames.length")
        sfx_on = await pg.evaluate(f"(S.audio.sfx||[]).filter(c=>S.frames.some(f=>f.id===c.frameId&&f.cq&&f.cq.id==='{kick['id']}')).length")
        await pg.evaluate(f"(async()=>{{ await cqRemove('{kick['id']}'); }})()"); await pg.wait_for_timeout(800)
        check('remove use', await pg.evaluate("S.frames.length") == nb - kick['n'] and await pg.evaluate("cqUses().length") == 7)
        check('its sounds gone, no orphans', sfx_on >= 1 and await pg.evaluate("(S.audio.sfx||[]).every(c=>S.frames.some(f=>f.id===c.frameId))"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(1200)
        check('undo remove', await pg.evaluate("cqUses().length") == 8)

        # ---- ZIP giữ lần dùng (bản sao mẫu), sửa được sau khi mở lại
        sig = await pg.evaluate("JSON.stringify(cqUses().map(u=>[u.n,u.d.name,u.d.t.sp]))")
        await pg.evaluate("()=>{ window._zip = null; window._mz = window._mz || makeZip; makeZip = files => { window._zip = window._mz(files); return window._zip; }; exportZip(); }")
        for _ in range(80):
            if await pg.evaluate("!!window._zip"): break
            await pg.wait_for_timeout(250)
        await pg.evaluate("(async () => { const z = await window._zip; await importZip(new File([z instanceof Blob ? z : new Blob([z])], 'e8.zip')); })()"); await pg.wait_for_timeout(2500)
        check('ZIP keeps uses', await pg.evaluate("JSON.stringify(cqUses().map(u=>[u.n,u.d.name,u.d.t.sp]))") == sig)
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(500)
        check('no page errors', not errs, errs)
        await b.close()
asyncio.run(main())
print('ERR', fails)

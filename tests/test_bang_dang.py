import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen(['python3','-m','http.server','9831'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 🦴 Bảng dáng (như Bone & Pose Manager của Moho): kho dáng dùng chung, lưu / áp cho nhân vật khác, chỉ 1 phần, lật, trộn %, nhiều frame, 1 bước undo
FAILS=[]
def ok(name, cond, extra=''):
    print(('OK  ' if cond else 'FAIL'), name, extra)
    if not cond: FAILS.append(name)
ABS = "((ch)=>{const a=ppCurAbs(curFrame(),ch);return Object.fromEntries(Object.entries(a).map(([k,v])=>[k,Math.round(((v%360)+360)%360)]))})"
def near(a, b, d=3): return min(abs(a - b) % 360, 360 - abs(a - b) % 360) <= d
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1366,'height':1024}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script('localStorage.removeItem("fs-posebank")')
        await pg.goto('http://localhost:9831/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        await pg.evaluate('(async()=>{await kitAdd(); await kitAdd()})()'); await pg.wait_for_timeout(500)
        A, B = await pg.evaluate('ppRoots().map(r=>r.id)')
        await pg.click('#pmBtn'); await pg.wait_for_timeout(200)
        ok('panel opens with built-in poses', await pg.evaluate("!document.getElementById('pmPanel').hidden && document.querySelectorAll('#pmList .pmItem').length >= 8"))
        # pose A: set arms by code, then save the whole body
        await pg.evaluate(f'''(()=>{{ppSel="{A}"; const f=curFrame(); ppApplyAbs(f,{{armL:200,foreL:240,armR:-30,foreR:-60,legL:120,legR:60}},"{A}"); ppRetween(); render()}})()''')
        absA = await pg.evaluate(f'{ABS}("{A}")')
        await pg.click('#pmSave'); await pg.wait_for_timeout(200); await pg.fill('#pmNameIn', 'Ăn mừng thử'); await pg.click('.dlg .btns >> text=Lưu'); await pg.wait_for_timeout(200)
        bank = await pg.evaluate('pmLoad()')
        ok('pose stored in the shared bank', len(bank) == 1 and bank[0]['name'] == 'Ăn mừng thử' and bank[0]['own'] == A and len(bank[0]['groups']) == 5, bank and bank[0]['groups'])
        await pg.screenshot(path='bang_dang_panel.png')
        # apply to character B (another character → by role + screen angles)
        await pg.evaluate(f'ppSel="{B}"')
        absB0 = await pg.evaluate(f'{ABS}("{B}")')
        await pg.click(f'[data-pmid="{bank[0]["id"]}"]'); await pg.wait_for_timeout(400)
        absB = await pg.evaluate(f'{ABS}("{B}")')
        ok('B copies the arm + leg angles', all(near(absB[r], absA[r]) for r in ['armL','foreL','armR','foreR','legL','legR']), [absA, absB])
        ok('A unchanged', await pg.evaluate(f'{ABS}("{A}")') == absA)
        await pg.wait_for_timeout(300); await pg.click('#undoBtn'); await pg.wait_for_timeout(300)
        ok('undo puts B back', all(near(v, absB0[k]) for k, v in (await pg.evaluate(f'{ABS}("{B}")')).items()))
        # only the right arm, mirrored → B's LEFT arm gets A's right arm (mirrored), the rest stays
        await pg.click('[data-pms="L"]'); await pg.click('[data-pmg="legR"]'); await pg.click('[data-pmg="body"]'); await pg.click('#pmMir'); await pg.wait_for_timeout(100)
        ok('only right arm switch on', await pg.evaluate("[...PM.on].join()") == 'armR', await pg.evaluate("[...PM.on]"))
        await pg.click(f'[data-pmid="{bank[0]["id"]}"]'); await pg.wait_for_timeout(400)
        m = await pg.evaluate(f'{ABS}("{B}")')
        ok('mirror: right-arm switch takes the pose\'s left arm onto the right side', near(m['armR'], (180 - absA['armL']) % 360) and near(m['foreR'], (180 - absA['foreL']) % 360), [m, absA])
        ok('mirror: other limbs stay', all(near(m[r], absB0[r]) for r in ['armL','foreL','legL','legR']), [m, absB0])
        await pg.wait_for_timeout(300); await pg.click('#undoBtn'); await pg.wait_for_timeout(300)
        # 50% blend on 2 selected frames, all parts, no mirror
        await pg.evaluate("PM.on=new Set(PM_ALL); PM.mir=false; PM.amt=50; pmRender()")
        await pg.evaluate("(async()=>{ await insertFrames(1,[frameCopyOf(S.frames[0]), frameCopyOf(S.frames[0])]); msel.clear(); msel.add(S.frames[1].id); msel.add(S.frames[2].id); await selectFrame(1) })()"); await pg.wait_for_timeout(300)
        await pg.evaluate(f'ppSel="{B}"')
        await pg.click(f'[data-pmid="{bank[0]["id"]}"]'); await pg.wait_for_timeout(400)
        h = await pg.evaluate(f'''[1,2].map(i=>{{const f=S.frames[i];const a=ppCurAbs(f,"{B}");return Math.round(((a.armL%360)+360)%360)}})''')
        exp = absB0['armL'] + (((absA['armL'] - absB0['armL'] + 540) % 360) - 180) / 2
        ok('50% blend on both selected frames', all(near(v, exp % 360, 4) for v in h), [h, exp, absA['armL'], absB0['armL']])
        ok('selected frames become keyframes of B', await pg.evaluate(f'[1,2].every(i=>ppLayerKey(S.frames[i],"{B}"))'))
        ok('frame 1 unchanged', near((await pg.evaluate(f'{ABS}("{B}")' if False else f'(()=>{{const a=ppCurAbs(S.frames[0],"{B}");return Math.round(((a.armL%360)+360)%360)}})()')), absB0['armL']))
        # same character → exact pose of every piece
        await pg.evaluate(f'(async()=>{{msel.clear(); await selectFrame(2); ppSel="{A}"; PM.amt=100; pmRender()}})()'); await pg.wait_for_timeout(200)
        await pg.click(f'[data-pmid="{bank[0]["id"]}"]'); await pg.wait_for_timeout(400)
        ok('same character: exact angles back', all(near(v, absA[k], 1) for k, v in (await pg.evaluate(f'{ABS}("{A}")')).items()))
        # rename + delete
        await pg.click('#pmRen'); await pg.wait_for_timeout(200); await pg.fill('#pmNameIn', 'Đổi tên'); await pg.click('.dlg .btns >> text=Đổi tên'); await pg.wait_for_timeout(200)
        ok('renamed', await pg.evaluate('pmLoad()[0].name') == 'Đổi tên')
        await pg.fill('#pmFind', 'chống cằm'); await pg.wait_for_timeout(100)
        ok('search filters', await pg.evaluate("document.querySelectorAll('#pmList .pmItem').length") == 1)
        await pg.fill('#pmFind', ''); await pg.click(f'[data-pmid="{bank[0]["id"]}"]'); await pg.wait_for_timeout(300)
        await pg.click('#pmDel'); await pg.wait_for_timeout(200); await pg.click('.dlg .btns >> text=Xoá'); await pg.wait_for_timeout(200)
        ok('deleted', await pg.evaluate('pmLoad().length') == 0)
        if FAILS: print('FAILS', FAILS)
        print('ERR', errs + [f'FAIL {x}' for x in FAILS]); await b.close()
asyncio.run(main())

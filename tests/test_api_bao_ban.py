import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, glob, re, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9858'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# apiBusy() (char-views-api.js): đang mở BẤT KỲ hộp thoại nào thì lệnh ghi của MỌI API ngoài đều trả BUSY, dự án không đổi; đóng rồi thì thôi báo bận.
# Trước đây mỗi API chép tay danh sách bảng nên bảng Ghép hai vai bị sót. Lệnh do chính app gọi (Đánh nhóm, có hộp tiến độ của nó) vẫn chạy.
ERR = []
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
READY = re.search(r'READY = """(.*?)"""', open(os.path.join(HERE, 'test_vu_khi_3d.py'), encoding='utf-8').read(), re.S).group(1)
# mỗi API 1 lệnh ghi. Đầu vào cố ý sai: không bận thì trả mã lỗi khác, nên test không sửa gì trong dự án
CALLS = """async()=>{ const L={Views:a=>a.apply({}),Rig:a=>a.removeAnchor('x',0,'x'),'3D':a=>a.removeKeys('x',[1]),Calib:a=>a.resetCalibration('x'),Camera3D:a=>a.setKeys('x'),Fight3D:a=>a.createFight({}),AirFight:a=>a.create({}),FightDirector:a=>a.render({}),
  Poses:a=>a.addHands('x'),FightFx:a=>a.addEffects('x'),StageFX:a=>a.setOptions({x:1}),Blades:a=>a.setKind('x','x'),MotionEvents:a=>a.sync({types:['x']}),Control:a=>a.run('x','x',0,80),Voice:a=>a.removeVoice('x')}, o={};
  for(const k in L){ const r=await L[k](window['FrameStudio'+k]); o[k]=r.ok?'ok':r.error?r.error.code:r.message===API_BUSY?'BUSY':'khac'; } return o; }"""
# mở bằng Menu; phần tử chỉ bảng đó có
DLG = [('beatpair', '#gnTl'), ('stancegap', '#ntBar'), ('stancepick', '#bthCv'), ('handlib', '#hnCv'), ('vohoc', '#vhBody'), ('blades', '.ov .dlg'), ('msample', '.ov .dlg'), ('fightfx', '.ov .dlg'), ('fight3d', '#f3Cv'), ('projects', '.ov .dlg')]
async def main():
    # trong mã nguồn: file API nào báo BUSY cũng phải hỏi apiBusy(), không tự chép điều kiện
    own = []
    for f in glob.glob(os.path.join(ROOT, 'src', 'js', '**', '*.js'), recursive=True):
        for n, l in enumerate(open(f, encoding='utf-8'), 1):
            if re.search(r"(err|bad)\('BUSY'", l) and 'apiBusy()' not in l: own.append(f'{os.path.basename(f)}:{n}')
    ok(not own, f'mọi chỗ báo BUSY đều dùng apiBusy() {own}')
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1280, 'height': 900}); pg = await ctx.new_page(); pg.on('pageerror', lambda e: ERR.append(str(e))); ev = pg.evaluate
        for _ in range(40):
            try: await pg.goto('http://localhost:9858/index.html'); break
            except Exception: await pg.wait_for_timeout(150)
        await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ'); await ev("createProject(1280,720,'ban')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); await ev(READY, 330); await pg.wait_for_timeout(450); await ev("histFlush()")
        apis = await ev("Object.keys(window).filter(k=>/^FrameStudio/.test(k)).map(k=>k.slice(11)).sort()"); free = await ev(CALLS); ok(sorted(free) == apis, f'thử đủ {len(apis)} API: {apis}'); ok('BUSY' not in free.values() and 'INTERNAL' not in free.values(), f'không mở gì: không API nào báo bận {free}')
        n = await ev("undoStack.length")
        for m, q in DLG:
            await ev("m=>{window._d=menuRun(m);}", m); await pg.wait_for_selector(q); r = await ev(CALLS); ok(set(r.values()) == {'BUSY'}, f"mở {m}: mọi API báo BUSY {[k for k, v in r.items() if v != 'BUSY']}")
            await pg.keyboard.press('Escape'); await pg.wait_for_selector('.ov', state='detached')
        ok(await ev(CALLS) == free and await ev("undoStack.length") == n, 'đóng hết: chạy lại được, không có bước hoàn tác nào thêm')
        await ev("()=>{action={kind:'x'};}"); r = await ev(CALLS); await ev("()=>{action=null;}"); ok(set(r.values()) == {'BUSY'}, 'đang kéo / vẽ: mọi API báo BUSY')
        r = await ev("async()=>{const a=progress('a'), x=apiBusy(); a.close(); const c=progress('c',true), y=apiBusy(); c.close(); return [x,y,apiBusy()];}"); ok(r == [True, False, False], 'hộp tiến độ: báo bận, trừ hộp chờ chính lệnh API')
        await b.close()
asyncio.run(main()); srv.kill()
print('ERR', ERR)
if ERR: sys.exit(1)

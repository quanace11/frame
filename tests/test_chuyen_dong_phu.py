# 🎐 Chuyển động phụ (Võ Lâm B3): mảnh con (tóc, tay áo, râu…) có p.fol lắc theo khi nhân vật chuyển động.
# Chỉ khi phát mượt / xuất (dynAt), khung sửa giữ đúng dáng; hàng Thuộc tính; lưu qua ppPartMeta; hoàn tác.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9908'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
KEYS = "[...document.querySelectorAll('#sdProps .sdRow [data-k]')].map(e=>e.dataset.k).filter((k,i,a)=>a.indexOf(k)===i).join()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:9908/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        await pg.evaluate("(async()=>{await kitAdd(); setTool('puppet'); addFrame(); addFrame(); addFrame(); selectFrame(0)})()"); await pg.wait_for_timeout(800)
        rid = await pg.evaluate("lyrOrder()[0].id")
        head = await pg.evaluate(f"lyrParts('{rid}').find(p=>p.role==='head').id")
        # frames 0..3, 250 ms each; the body swings 0 -> 40° -> 40 -> 40 (moves then stops)
        await pg.evaluate(f"""(()=>{{S.frames.forEach((f,i)=>{{ if (f.lip && f.lip.off) {{ f.lip = {{...f.lip}}; delete f.lip.off; }} f.dur=250; const q=ppQ(f,'{rid}'); q.r=i?40:0; q.dx=(q.dx||0)+(i?200:0); f.ppKey=true; ppLayerSetKey(f,'{rid}',true); f.ver++; }}); }})()""")
        # Thuộc tính: child piece has the row, root does not
        await pg.evaluate(f"lyrSelect('{rid}'); sdOpen('props'); sdPropsSync(true)"); await pg.wait_for_timeout(200)
        check('root has no 🎐 row', 'fol' not in (await pg.evaluate(KEYS)).split(','))
        await pg.evaluate(f"ppSel='{head}'; sdPropsSync(true)"); await pg.wait_for_timeout(200)
        keys = (await pg.evaluate(KEYS)).split(',')
        check('piece has 🎐 row', 'fol' in keys, keys)
        await pg.evaluate("histRebase()")
        await pg.evaluate("(()=>{const e=document.querySelector('#sdProps [data-k=fol]'); e.value='3'; e.dispatchEvent(new Event('change',{bubbles:true}))})()"); await pg.wait_for_timeout(700)
        check('fol set', await pg.evaluate(f"ppPart('{head}').fol") == 3)
        check('saved via ppPartMeta', await pg.evaluate(f"ppPartMeta(ppPart('{head}')).fol") == 3)
        # editing: no swing
        same = await pg.evaluate("(()=>{const P=S.frames[2].pp; return folPose(P)===P})()")
        check('edit frame keeps exact pose', same)
        # playing: after the body stopped (frame 2, 0.1 s in) the head still swings
        off = await pg.evaluate("folMemo=null, (folOffsets({i:2, tIn:0.1})||{})")
        v = off.get(head, 0)
        check('head swings after stop', abs(v) > 1, v)
        later = await pg.evaluate("folMemo=null, ((folOffsets({i:3, tIn:0.24})||{})[" + repr(head) + "]||0)")
        check('swing dies down', abs(later) < abs(v), (v, later))
        # drawing while playing differs from the edit pose
        DIFF = "(()=>{const a=document.createElement('canvas'); a.width=W; a.height=H; const b2=document.createElement('canvas'); b2.width=W; b2.height=H; folMemo=null; ppLiveOver(2,0.1,false)(a.getContext('2d')); const f=S.frames[2]; drawPuppet(b2.getContext('2d'), ppPoseAt(2,0.1,false), ppLipAt(2,0.1)); const A=a.getContext('2d').getImageData(0,0,W,H).data, B=b2.getContext('2d').getImageData(0,0,W,H).data; let n=0; for(let i=3;i<A.length;i+=16) if(Math.abs(A[i]-B[i])>40) n++; return n})()"
        d = await pg.evaluate(DIFF)
        check('playback draws the swing', d > 50, d)
        # undo
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        check('undo removes', not await pg.evaluate(f"ppPart('{head}').fol"))
        check('no fol = no offsets', await pg.evaluate("folMemo=null, folOffsets({i:2,tIn:0.1})") is None)
        d2 = await pg.evaluate(DIFF)
        check('no fol = same drawing', d2 < 5, d2)
        await b.close()
        check('no page errors', not errs, errs)
asyncio.run(main())
print('FAILS', fails)
print('ERR', fails)

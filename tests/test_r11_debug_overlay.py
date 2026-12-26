import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9826'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R11] 🏷 Nhãn khớp / lớp trong bảng 🦴 Liên kết khớp + FrameStudioRig.getDebug: bên giải phẫu, gần / xa, thứ tự lớp, id mảnh,
# chân dẫn / chân trụ, mảnh lẫn bên, góc lật. Chỉ xem: không đổi dự án, mặc định tắt.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
READY = """async()=>{for(const [n,t] of [[R25.a,'Tiểu hiệp'],[R25.b,'Sư tỷ']]) await vwSetGroup(n.root[0],Object.fromEntries(R25.angles.map(a=>[R25.KIND[a],n.root[a]])),t,true); R25.A=ppPart(R25.a.root[0]).vw.g; R25.B=ppPart(R25.b.root[0]).vw.g;
  const L=S.pp.parts.filter(p=>p.vw); await rjWrite(L.map(r=>[r,rjAuto(r,rjOf(r)).mapping]));
  await selectFrame(5); await r3Write(vwGroup(R25.a.root[0]),[[5,{v:1,yaw:90,x:475,y:640,h:0,s:330,p:{},e:'inout'}]]); await r3Write(vwGroup(R25.b.root[0]),[[5,{v:1,yaw:270,x:805,y:640,h:0,s:264,p:{},e:'inout'}]]); histFlush(); return [R25.A,R25.B,S.frames[5].id];}"""
SIG = "()=>JSON.stringify([S.frames.map(f=>[f.id,f.pp,f.r3,f.lip]),S.pp.parts.map(p=>[p.id,p.rj||null,p.tip||null]),undoStack.length,S.cur])"
# số điểm ảnh gần màu [r, g, b] trên khung đang chỉnh
INK = "c=>{const e=document.querySelector('#rjEditCv'),d=e.getContext('2d').getImageData(0,0,e.width,e.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(c.every((v,k)=>Math.abs(d[i+k]-v)<12))n++;return n;}"
BLUE, RED, PINK, TXL, TXR, SUP = [47, 123, 255], [224, 32, 42], [214, 31, 127], [20, 89, 189], [179, 20, 29], [11, 143, 77]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); pg = await b.new_page(viewport={'width': 1280, 'height': 800}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def dbg(*a): return await ev("a=>FrameStudioRig.getDebug(...a)", list(a))
        await pg.goto('http://localhost:9826/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
        await ev("createProject(1280,720,'r11')"); await pg.wait_for_function("W===1280&&H===720"); await ev(FIX); await ev("R25.seed()"); A, B, F0 = await ev(READY); await pg.wait_for_timeout(450); await ev("histFlush()")
        r = await ev("async o=>FrameStudioFight3D.createFight(o)", {'motion': 'grounded', 'fighterA': A, 'fighterB': B, 'frameId': F0, 'fps': 30, 'start': 'guard', 'a': {'lead': 'L'}, 'b': {'lead': 'L'}, 'beats': [{'by': 'a', 'attack': 'swap'}, {'by': 'a', 'attack': 'palm', 'reaction': 'hit'}]}); ok(r['ok'], 'dựng đoạn thử (A bắt đầu chân trái, đổi chân rồi đánh)'); await pg.wait_for_timeout(450); await ev("histFlush()")
        s0 = await ev(SIG)
        # --- API: 8 góc ---
        for a in range(0, 360, 45):
            d = await dbg(A, a, None); P = d['parts']; own = await ev("([g,a])=>FrameStudioRig.getMapping(g,a).mirrored", [A, a])
            ok(d['ok'] and [q['order'] for q in P] == list(range(1, len(P) + 1)) and all(q['partId'] for q in P) and not any(q['sideMismatch'] for q in P), f'{a}°: {len(P)} mảnh có id, thứ tự lớp 1..n, không mảnh nào lẫn bên')
            limbs = [q for q in P if q['side']]; ok({q['side'] for q in limbs} == {'L', 'R'}, f'{a}°: có cả mảnh trái và phải')
            if a % 180 == 0: ok(all(q['depth'] is None for q in P), f'{a}°: chính diện / sau lưng không có gần xa')
            elif not own: ok(all((q['depth'] == 'near') == ((q['side'] == 'R') == (a < 180)) for q in limbs), f"{a}°: bên {'phải' if a < 180 else 'trái'} gần người xem")
        # --- chân dẫn / trụ theo frame, có đòn đổi chân ---
        first, last = r['addedFrameIds'][1], r['addedFrameIds'][-1]; ang = await ev("([g,id])=>{const f=S.frames.find(q=>q.id===id);return vwAngleOf(vwKindOn(f,vwShown(f,vwAll().find(q=>q[0].vw.g===g))));}", [A, first])
        d1 = await dbg(A, ang, first); d2 = await dbg(A, ang, last); ok(d1['feet']['lead'] == 'L' and d2['feet']['lead'] == 'R' and d1['feet']['support'] == ['L', 'R'], f"góc {ang}°: chân dẫn trái lúc đầu, phải sau đòn đổi chân ({d1['feet']} → {d2['feet']})")
        air = await ev("([g,ids])=>ids.map(id=>S.frames.findIndex(f=>f.id===id)).filter(i=>['L','R'].some(s=>r3KeyOf(S.frames[i],g).g[s].m==='step')).map(i=>[r3KeyOf(S.frames[i],g).g,rjFeet(g,i)])", [A, r['addedFrameIds']]); ok(len(air) > 3 and all(('L' in f['support']) == (g['L']['m'] in ('lock', 'pivot')) and ('R' in f['support']) == (g['R']['m'] in ('lock', 'pivot')) for g, f in air), f'{len(air)} frame đang bước: chân nhấc không bị ghi là chân trụ')
        ok((await dbg(A, ang, None))['feet'] is None and (await dbg(A, 7))['error']['code'] == 'INVALID_ANGLE' and (await dbg(A, 0, 'x'))['error']['code'] == 'FRAME_NOT_FOUND', 'hình gốc: không có chân dẫn; tham số sai báo đúng lỗi')
        # --- lật ngang có đổi tên bên; gắn nhầm bên ---
        t = await ev("""i=>{const root=ppPart(R25.a.root[90]), m=rjOf(root), a=rjDebug(root,m,null,true), b=rjDebug(root,{...m,mirrorSwap:true},null,true), bad=rjCopy(m); [bad.joints.kneeL,bad.joints.kneeR]=[bad.joints.kneeR,bad.joints.kneeL]; [bad.bones.shinL,bad.bones.shinR]=[bad.bones.shinR,bad.bones.shinL]; for(const k in bad.bones) if(!bad.bones[k]) delete bad.bones[k];
          return {same:a.parts.every((p,n)=>p.depth===b.parts[n].depth), flip:a.parts.every((p,n)=>!p.side||p.side!==b.parts[n].side), n:rjDebug(root,bad).parts.filter(p=>p.sideMismatch).map(p=>p.name)};}""", 0); ok(t['same'] and t['flip'] and len(t['n']) >= 2, f"hình lật có đổi tên bên: trái ↔ phải, gần / xa giữ nguyên; đùi mang nhầm ống chân bên kia thì báo {t['n']}")
        # --- bảng ---
        await ev("id=>selectFrame(S.frames.findIndex(f=>f.id===id))", first); await ev("r=>{void rjDialog(r)}", await ev("([g,id])=>{const f=S.frames.find(q=>q.id===id);return vwShown(f,vwAll().find(q=>q[0].vw.g===g)).id;}", [A, first])); await pg.wait_for_selector('#rjLabels'); await pg.wait_for_timeout(200); s1 = await ev(SIG)
        ok(await ev("!RJD.labels&&document.querySelector('#rjDbg').hidden") and await ev(INK, TXL) == 0 and await ev(INK, PINK) > 20, 'mặc định tắt: không có nhãn, màu xương như cũ')
        await pg.click('#rjLabels'); ok(await ev("document.querySelector('#rjLabels').classList.contains('on')") and await ev(INK.replace('rjEditCv', 'rjRefCv'), BLUE) > 20 and await ev(INK, RED) > 20 and await ev(INK, PINK) == 0 and await ev(INK, TXL) > 20 and await ev(INK, TXR) > 20, 'bật: xương trái xanh (hình 0°, vì ở 90° xương phải che kín xương trái), phải đỏ, có nhãn')
        n = await ev("lyrParts(RJD.edit).filter(p=>p.c&&!p.psh).map(p=>p.id)"); t = await pg.inner_text('#rjDbg'); ok(all(i in t for i in n) and 'Gần' in t and 'Xa' in t, f'bảng có id của cả {len(n)} mảnh, gần / xa')
        await pg.click('[data-rjpose=frame]'); await pg.wait_for_timeout(100); t = await pg.inner_text('#rjDbg'); ok('Chân dẫn: trái' in t and 'trái + phải' in t and await ev(INK, SUP) > 20, 'chọn Frame: có chân dẫn, chân trụ, vòng xanh lá ở cổ chân'); await pg.screenshot(path='r11_nhan_ngang.png')
        await pg.click('#rjBones'); ok(await ev(INK, RED) == 0 and await ev(INK, TXL) > 20 and await ev("document.querySelector('#rjEditCv').rj.marks.length") == 0, 'tắt 🦴 Xương: nhãn vẫn còn'); await pg.click('#rjBones')
        await pg.set_viewport_size({'width': 800, 'height': 1180}); await pg.wait_for_timeout(200); await pg.screenshot(path='r11_nhan_doc.png'); q = await ev("(()=>{const d=document.querySelector('.rjDlg'),c=document.querySelector('#rjLabels').getBoundingClientRect();return [d.scrollWidth-d.clientWidth,c.height];})()"); ok(q[0] <= 1 and q[1] >= 43.5, f'màn dọc: không tràn ngang, nút đủ to {q}')
        await pg.click('#rjLabels'); ok(await ev("document.querySelector('#rjDbg').hidden") and await ev(INK, TXL) == 0, 'tắt: hết nhãn'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); ok(await ev(SIG) == s1 == s0.replace(s0[s0.rindex(','):], s1[s1.rindex(','):]), 'chỉ xem: dự án và lịch sử hoàn tác không đổi')
        await b.close(); ok(not errs, f'không có lỗi trang {errs}'); print('ERR', errs)
asyncio.run(main()); srv.kill()

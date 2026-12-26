import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, json, math, subprocess, time, zipfile
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9860'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R2.5] 📐 Hiệu chuẩn đa góc: model rig-calib.js + bảng rig-calib-ui.js + mọi đường lưu trữ.
# Nhân vật thử (tests/assets/r25_fixture.js) vẽ bằng công thức nên biết trước đỉnh sọ, mặt đất, hông THẬT của từng góc: so với số đó,
# không so với số app tự đo. Chạy ở 1280×720 (tablet ngang) và 720×1280 (tablet dọc).
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
FIX = open(os.path.join(ASSETS, 'r25_fixture.js'), encoding='utf-8').read()
HELP = """window.Q={
  G:x=>vwAll().find(g=>g[0].vw.g===R25[x]), nv:x=>x==='A'?R25.a:R25.b,
  // timeline: dáng, lớp phủ, camera của mọi frame + bộ xương (không kể hiệu chuẩn và liên kết khớp)
  line:()=>JSON.stringify([S.cur,S.frames.map(f=>[f.id,f.dur,f.pp,f.ppK,f.ppE,f.ppKey,f.lip,f.cam,f.r3||null]),S.pp.parts.map(p=>[p.id,p.role,p.parent,p.z,p.ox,p.oy,p.px,p.py,p.tip||null,p.al||null])]),
  rc:()=>JSON.stringify(ppRoots().map(r=>[r.rc||null,r.rj||null])),
  // sai số so với hình thật, đơn vị của góc chuẩn: {góc: {skull, ground, x, s}}; so với chiều cao thật của góc chuẩn
  truth:(x,D)=>{const g=Q.G(x),nv=Q.nv(x),ref=rcRefRoot(g,D),H=R25.truth(nv,vwAngleOf(ref.vw.k)).height*rcCal(ref,D).s,o={H}; for(const r of g){const a=vwAngleOf(r.vw.k),t=R25.truth(nv,a),T=rcMat(r,rcCal(r,D)); if(!T){o[a]=null;continue;} const s=mApply(T,t.skullTop.x,t.skullTop.y),e=mApply(T,t.ground.x,t.ground.y); o[a]={height:(e.y-s.y)/H-1,ground:e.y,x:e.x,even:Math.abs(T[0]-T[3])+Math.abs(T[1])+Math.abs(T[2])};} return o;}}; 0"""
async def run(b, W, H, tag):
    ctx = await b.new_context(viewport={'width': 1180, 'height': 820} if W > H else {'width': 820, 'height': 1180}, has_touch=True, accept_downloads=True)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
    def good(c, m): ok(c, f'[{tag}] {m}')
    async def undo(n=1):
        for _ in range(n): await ev("undo()"); await pg.wait_for_timeout(250)
    async def tap(sel): await pg.click(sel); await pg.wait_for_timeout(120)
    async def shot(name): await pg.wait_for_timeout(150); await pg.screenshot(path=f'r25_{name}_{tag}.png')
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    await pg.goto('http://localhost:9860/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
    await ev(f"createProject({W},{H},'R25 {tag}')"); await pg.wait_for_function(f"W==={W}&&H==={H}"); await ev(FIX); await ev(HELP); await ev("R25.seed()"); await pg.wait_for_timeout(450)
    pics, line = await ev("R25.pics()"), await ev("Q.line()")
    n = await ev("Q.G('A').map(r=>lyrParts(r.id).length)"); good(n == [15, 15, 15, 14, 15], f'nhân vật thử: 5 góc có {n} mảnh')

    # ---- 1–5: tự căn so với hình thật; nháp không ghi gì
    before = await ev("(()=>{const g=Q.G('A'),nv=R25.a,h=g.map(r=>{const t=R25.truth(nv,vwAngleOf(r.vw.k)),M=rcMatBefore(r,g);return mApply(M,0,t.ground.y).y-mApply(M,0,t.skullTop.y).y;});return Math.max(...h)/Math.min(...h)-1})()")
    for x in 'AB':
        q = await ev("x=>{window['D'+x]=rcAuto(Q.G(x)); const t=Q.truth(x,window['D'+x].drafts); return {t,items:window['D'+x].items}}", x); t = q['t']; hh = t.pop('H'); px = 720 / 720
        worst = max(abs(v['height']) for v in t.values()) * 100; good(worst <= 1, f'nhân vật {x}: tự căn chiều cao, 5 góc lệch chiều cao thật tối đa {worst:.2f}% (trước hiệu chuẩn các góc lệch nhau tới {before*100:.0f}%)')
        # đổi từ đơn vị góc chuẩn ra khung 720p: nhân vật cao đúng như góc chuẩn trên khung
        k = await ev("x=>{const g=Q.G(x),r=rcRefRoot(g,window['D'+x].drafts);return 1/rcCal(r,window['D'+x].drafts).s*720/Math.min(W,H)}", x); worst = max(abs(v['ground']) * k * px for v in t.values()); good(worst <= 2, f'nhân vật {x}: tự căn mặt đất, chân lệch tối đa {worst:.2f} px ở 720p')
        good(all(v['even'] < 1e-9 for v in t.values()), f'nhân vật {x}: chỉ 1 hệ số cỡ cho cả 2 chiều, không méo'); good(all(not i['missing'] for i in q['items']), f'nhân vật {x}: không góc nào thiếu mốc')
        worst = max(abs(v['x']) for v in t.values()) / hh * 100; good(worst <= 1.5, f'nhân vật {x}: tâm lệch giữa người thật tối đa {worst:.2f}%')
    good(await ev("Q.line()") == line and await ev("ppRoots().every(r=>!r.rc)"), 'tính và xem trước: chưa ghi gì, timeline y nguyên')
    # tóc búi và vũ khí: bỏ hẳn chúng khỏi hình thì cỡ tính ra vẫn thế
    r = await ev("""(()=>{const g=Q.G('A'),r=g.find(q=>q.vw.k==='front'),h=R25.part(r.id,'Bàn tay phải'),b=R25.part(r.id,'Tóc'),keep=[h.c,h.ox,h.oy,b.c],s=D=>D.drafts.get(r.id).s,a=s(rcAuto(g)),box=vwRestH(r.id);
      h.c=makeCanvas(20,20); h.c.getContext('2d').fillRect(0,0,20,20); h.ox=h.px-10; h.oy=h.py; b.c=makeCanvas(1,1); const c=s(rcAuto(g)),box2=vwRestH(r.id); [h.c,h.ox,h.oy,b.c]=keep; return [a,c,box,box2]})()""")
    good(abs(r[0] / r[1] - 1) < 0.002 and r[2] / r[3] > 1.08, f'gậy và tóc không ảnh hưởng cỡ (hộp bao đổi {100*(r[2]/r[3]-1):.0f}%, cỡ đổi {100*abs(r[0]/r[1]-1):.3f}%)')

    # ---- 5–6: đổi toạ độ 2 chiều, lật, 100 vòng
    r = await ev("""(()=>{const g=Q.G('A'),D=DA.drafts,f=S.frames[0]; let e1=0,e2=0,e3=0,n=0; for(const r of g){const c=rcCal(r,D); for(const p of lyrParts(r.id)) for(const fl of [false,true]) for(const q of [{x:p.px,y:p.py},{x:p.ox,y:p.oy},p.tip]){const a=rcLocalToChar(r,p.id,q,c,fl),b=rcCharToLocal(r,p.id,a,c,fl); e1=Math.max(e1,Math.hypot(b.x-q.x,b.y-q.y)); const w=rcCharToWorld(r,a,f,c,fl),z=rcWorldToChar(r,w,f,c,fl); e2=Math.max(e2,Math.hypot(z.x-a.x,z.y-a.y)); const m=rcLocalToChar(r,p.id,q,c,!fl); e3=Math.max(e3,Math.abs(m.x+a.x)+Math.abs(m.y-a.y)); n++;}} return [e1,e2,e3,n]})()""")
    good(max(r[:2]) < 0.01, f'hình gốc ↔ nhân vật ↔ khung: sai {max(r[:2]):.1e} px ở {r[3]} điểm'); good(r[2] < 1e-6, 'lật ngang: mọi điểm soi gương đúng qua trục giữa, cùng độ cao')
    r = await ev("""(()=>{const D=DA.drafts,o=[]; for(const g of Q.G('A')){const c=rcCal(g,D); for(const s of ['L','R']){const a=rcSkeleton(g,c,false).grips[s],b=rcSkeleton(g,c,true).grips[s],h=rcGrip(g,s,c); if(!a||!h) continue; const w=rcWeaponMat(g,s,c,ppMats({})),z=ppPart(h.partId),P={[z.id]:{r:50,sx:1.4,sy:1.4}},m=rcWeaponMat(g,s,c,ppMats(P)).M,t=mApply(ppMats(P)[z.id],h.x,h.y); o.push([Math.hypot(m[4]-t.x,m[5]-t.y), Math.abs(rcAngleDiff(Math.atan2(w.M[1],w.M[0])/DEG+50, Math.atan2(m[1],m[0])/DEG)), b?Math.abs(a.x+b.x)+Math.abs(a.y-b.y)+Math.abs(rcAngleDiff(180-a.angle,b.angle)):0]);}} return o})()""")
    good(len(r) >= 9 and all(q[0] < 1e-6 and q[1] < 1e-6 and q[2] < 1e-6 for q in r), f'điểm cầm + vũ khí thử theo tay khi xoay, đổi cỡ, lật ({len(r)} bàn tay)')
    r = await ev("(()=>{const g=Q.G('A'),D=DA.drafts,a=JSON.stringify(g.map(q=>rcMat(q,rcCal(q,D)))),F=rcTurnFrames(g,{turns:100}); let last=null; for(const f of F) if(f.rootId) last=rcMat(ppPart(f.rootId),D.get(f.rootId),f.fl); return [F.length,a===JSON.stringify(g.map(q=>rcMat(q,rcCal(q,D)))),F[0].angle===F[F.length-1].angle,JSON.stringify(last)===JSON.stringify(rcMat(ppPart(F[0].rootId),D.get(F[0].rootId),F[0].fl))]})()"); good(r[0] == 801 and all(r[1:]), 'xoay 100 vòng: không tích luỹ sai số')

    # ---- 7–8: góc xoay
    r = await ev("[754.57,-170.23,-754.57,360,180,-180,540,NaN].map(rcAngleNorm).concat(rcAngleDiff(170,-170),rcAngleDiff(-170,170),rcAngleDiff(0,754.57),rcAngleSplit(754.57).turns)")
    good([round(v, 2) for v in r] == [34.57, -170.23, -34.57, 0, 180, 180, 180, 0, 20, -20, 34.57, 2], 'chuẩn hoá góc và lệch ngắn nhất')
    r = await ev("rcAngleIssues(Q.G('A').find(q=>q.vw.k==='rearR')).map(q=>[q.name,q.deg,Math.round(q.base*100)/100,q.turns,q.frames.length,q.fixable])"); good(r == [['Cẳng tay trái', 754.57, 34.57, 2, 6, True]], f'cảnh báo góc quá 1 vòng, kể cả khi góc đang ẩn: {r}')
    r = await ev("""(async()=>{const A=Q.G('A').find(q=>q.vw.k==='rearR'),fr=R25.part(A.id,'Cẳng tay trái').id,hd=R25.part(A.id,'Đầu').id; S.frames.forEach((f,i)=>{f.pp={...f.pp,[hd]:{r:i*144}};}); scheduleSave(); histFlush(); const m=()=>JSON.stringify(S.frames.map(f=>ppMats(f.pp)[fr].concat(ppMats(f.pp)[hd]).map(v=>Math.round(v*1e4)/1e4))),a=m(),spin=rcAngleIssues(A).find(q=>q.partId===hd),n=await rcFixFrames(A);
      return [n,a===m(),S.frames.map(f=>f.pp[fr].r),S.frames.map(f=>f.pp[hd].r),!!(spin&&spin.spin&&!spin.fixable)]})()""")
    good(r[0] == 1 and r[1] and all(abs(v - 34.57) < 1e-6 for v in r[2]), 'bỏ vòng thừa khi người dùng xác nhận: 34,57°, hình mọi frame y nguyên'); good(r[3] == [0, 144, 288, 432, 576, 720] and r[4], 'vòng xoay có chủ đích (0 → 720°) được giữ')
    await pg.wait_for_timeout(300); await undo(2); good(await ev("Q.line()") == line, 'hoàn tác: timeline trở về như cũ')

    # ---- bảng 📐: mở từ 🔄 Góc nhân vật, chỉnh, xem trước, áp dụng
    await ev("ppSel=R25.a.root[0]; void vwSetupDialog(R25.a.root[0])"); await pg.wait_for_selector('#vwCal'); await pg.click('#vwCal'); await pg.wait_for_selector('.rcuDlg'); await pg.wait_for_timeout(300)
    good(await ev("rcDone(RCD.draft.get(RCD.edit))") is False and 'chưa hiệu chuẩn' in await pg.inner_text('#rcEditCap'), 'mở từ 🔄 Góc nhân vật, ghi rõ góc chưa hiệu chuẩn'); await shot('1_truoc')
    await tap('[data-rca=all]'); r = await ev("Q.truth('A',RCD.draft)"); r.pop('H'); good(all(abs(v['height']) < 0.01 for v in r.values()), 'nút Hiệu chuẩn tất cả góc: mọi góc cùng chiều cao thật'); good(await ev("ppRoots().every(r=>!r.rc)") and await ev("Q.line()") == line, 'bản nháp: chưa ghi vào dự án'); await shot('2_canh_nhau')
    async def hot(name): return await ev("n=>{const c=document.querySelector('#rcEditCv'),b=c.getBoundingClientRect(),m=c.rc.marks.find(q=>q.id===n);return m&&[b.left+m.x,b.top+m.y,c.rc.V.k]}", name)
    async def drag(name, dx, dy):
        x, y, k = await hot(name); await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + dx / 2, y + dy / 2); await pg.mouse.move(x + dx, y + dy); await pg.mouse.up(); await pg.wait_for_timeout(200); return x, y, k
    x, y, k = await drag('skullTop', 0, 30); q = await hot('skullTop'); good(abs(q[1] - y - 30) < 0.6 and abs(q[0] - x) < 0.6, 'kéo mốc đỉnh sọ: mốc nằm đúng dưới ngón tay')
    s0 = await ev("RCD.draft.get(RCD.edit).s"); await tap('[data-rca=height]'); s1 = await ev("RCD.draft.get(RCD.edit).s"); q = await hot('skullTop'); g = await ev("(()=>{const c=document.querySelector('#rcEditCv'),b=c.getBoundingClientRect();return b.top+c.rc.V.ty-rcRefH()*c.rc.V.k})()"); good(s1 > s0 * 1.05 and abs(q[1] - g) < 0.6, 'Tự căn chiều cao theo mốc đặt tay: mốc về đúng vạch Đỉnh sọ')
    await tap('[data-rcz=skullTop]'); await tap('[data-rca=height]'); good(abs(await ev("RCD.draft.get(RCD.edit).s") - s0) < 1e-9, 'bỏ mốc đặt tay: về đúng cỡ app đo')
    others = await ev("JSON.stringify([...RCD.draft].filter(q=>q[0]!==RCD.edit))"); await pg.fill('#rcn-s', '2'); await pg.press('#rcn-s', 'Tab'); await pg.fill('#rcn-x', '12'); await pg.press('#rcn-x', 'Tab'); await pg.fill('#rcn-y', '-7'); await pg.press('#rcn-y', 'Tab'); good(await ev("(()=>{const c=RCD.draft.get(RCD.edit);return [c.s,c.d.x,c.d.y]})()") == [2, 12, -7] and others == await ev("JSON.stringify([...RCD.draft].filter(q=>q[0]!==RCD.edit))"), 'gõ cỡ, lệch X / Y: chỉ góc đang chỉnh đổi')
    for _ in range(3): await tap('[data-rct=undo]')
    good(abs(await ev("RCD.draft.get(RCD.edit).s") - s0) < 1e-9, '↶ Lùi 1 bước trong bảng')
    rel = "(()=>{const D=RCD.draft,g=rcGroupD(),s=g.map(r=>D.get(r.id).s);return s.map(v=>v/s[0])})()"; a = await ev(rel); await pg.fill('#rcn-h', '800'); await pg.press('#rcn-h', 'Tab'); good(abs(await ev("rcRefH()") - 800) < 1e-6 and all(abs(u / v - 1) < 1e-9 for u, v in zip(a, await ev(rel))), 'sửa chiều cao tham chiếu: mọi góc đổi cùng nhau'); await pg.select_option('[data-rcs=ref]', await ev("R25.a.root[180]")); await pg.wait_for_timeout(200)
    good(await ev("rcRefRoot(rcGroupD(),RCD.draft).id===R25.a.root[180]&&Math.abs(RCD.draft.get(R25.a.root[180]).s-1)<1e-9") and all(abs(u / v - 1) < 1e-9 for u, v in zip(a, await ev(rel))), 'đổi góc chuẩn: các góc vẫn khớp nhau'); await tap('[data-rct=undo]'); await tap('[data-rct=undo]')
    # bàn chân
    await tap(f'[data-rcv="{await ev("R25.a.root[135]")}"]'); await tap('[data-rctab=feet]'); t = await pg.inner_text('#rcBody'); good('đang bước' in t and 'chân phải' in t, 'góc 135°: chân trái đang bước nên mặt đất tính theo chân phải'); await shot('3_ban_chan')
    x, y, k = await drag('groundR', 10, 24); q = await hot('groundR'); good(abs(q[1] - y - 24) < 0.6 and await ev("RCD.draft.get(RCD.edit).map.anchors.groundR.source") == 'manual', 'kéo điểm chạm đất'); await tap('[data-rca=ground]'); q = await hot('groundR'); g = await ev("(()=>{const c=document.querySelector('#rcEditCv');return c.getBoundingClientRect().top+c.rc.V.ty})()"); good(abs(q[1] - g) < 0.6, 'Tự căn mặt đất: điểm chạm đất nằm đúng vạch'); await tap('[data-rct=undo]'); await tap('[data-rct=undo]')
    await pg.select_option('[data-rcs=feetR]', 'none'); await pg.select_option('[data-rcs=feetL]', 'lift'); await pg.wait_for_timeout(150); good('Chưa chân nào chạm đất' in await pg.inner_text('#rcBody') and await ev("rcMeasure(rcRoot(RCD.edit),rcFull(rcRoot(RCD.edit))).ground") is None, 'không chân nào chạm đất: báo thiếu, không tự bịa'); await tap('[data-rcput=ground]'); bx = await pg.locator('#rcEditCv').bounding_box(); await pg.mouse.click(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] * 0.93); await pg.wait_for_timeout(200); good(await ev("!!RCD.draft.get(RCD.edit).marks.ground"), 'đặt điểm mặt đất riêng bằng 1 chạm')
    for _ in range(3): await tap('[data-rct=undo]')
    # hướng xương + góc bất thường, điểm cầm, xếp chồng
    await tap('[data-rctab=dir]'); t = await pg.inner_text('#rcBody'); good('754.6°' in t and '34.6°' in t and '2 vòng' in t, 'bảng báo góc 754,57° = 34,57° + 2 vòng'); await tap('#rcFix'); good('34.6°' in await pg.inner_text('.ov:last-child'), 'xem trước số cũ → mới, có hỏi'); await tap('.ov:last-child .btns .btn:first-child'); good(await ev("Q.line()") == line, 'chọn Để nguyên: keyframe không đổi'); await shot('4_huong_xuong')
    await tap('[data-rcrest=frame]'); good(await ev("(()=>{const r=RCD.draft.get(RCD.edit).map.rest.pose[R25.part(RCD.edit,'Cẳng tay trái').id].r;return Math.abs(r-34.57)<0.01})()"), 'lấy dáng nghỉ từ frame: góc đưa về 34,57°'); await tap('[data-rct=undo]')
    await tap(f'[data-rcv="{await ev("R25.a.root[0]")}"]'); await tap('[data-rctab=grip]'); await tap('[data-rcw=sword]'); await tap('[data-rch=L]'); a0 = await ev("rcGrip(rcRoot(RCD.edit),'L',rcFull(rcRoot(RCD.edit))).a"); q = await hot('gripL'); p = await hot('aim'); L = math.hypot(p[0] - q[0], p[1] - q[1]); await pg.mouse.move(p[0], p[1]); await pg.mouse.down(); await pg.mouse.move(q[0] + 20, q[1] - 60); await pg.mouse.move(q[0], q[1] - L); await pg.mouse.up(); await pg.wait_for_timeout(200)
    r = await ev("(()=>{const c=rcFull(rcRoot(RCD.edit)),k=rcSkeleton(rcRoot(RCD.edit),c,false).grips.L;return [rcGrip(rcRoot(RCD.edit),'L',c).a,k.angle,RCD.draft.get(R25.a.root[45]).grip]})()"); good(abs(r[1] + 90) < 1 and abs(r[0] - a0) > 5 and r[2] == {}, 'kéo hướng cầm lên thẳng: kiếm chỉ thẳng lên, góc khác không đổi'); await shot('5_diem_cam')
    await tap('[data-rct=over]'); await tap('[data-rct=bones]'); await tap('[data-rct=names]'); good(await pg.locator('#rcRefCv').is_visible() is False and await pg.locator('#rcOp').is_visible(), 'xếp chồng: 1 khung + thanh độ rõ'); await shot('6_xep_chong')
    dots = "document.querySelector('#rcEditCv').getContext('2d').getImageData(0,0,400,400).data.reduce((a,b)=>a+b,0)"; a = await ev(dots); await pg.locator('#rcOp').fill('0.1'); await pg.wait_for_timeout(200); good(a != await ev(dots), 'kéo độ rõ: hình đổi ngay'); await tap('[data-rct=side]')
    await tap('[data-rctab=check]'); good(await pg.locator('#rcVerdict').get_attribute('data-st') == await ev("rcReport(rcGroupD(),{drafts:rcDrafts()}).rows.find(q=>q.rootId===RCD.edit).status"), 'tab Kiểm tra dùng chung kết quả với báo cáo'); await tap('#rcTurn'); await pg.wait_for_selector('[data-rcpane=after] canvas'); await pg.wait_for_timeout(250); await shot('7_xoay'); await tap('.ov:last-child .btns .primary')
    # nút đủ to, bảng không che nhân vật, không tràn ngang
    small = []; over = []
    for k in ['fit', 'feet', 'dir', 'grip', 'check']:
        await tap(f'[data-rctab={k}]'); r = await ev("(()=>{const d=document.querySelector('.rcuDlg'),o=[]; d.querySelectorAll('button,select,input[type=number]').forEach(e=>{const b=e.getBoundingClientRect(); if(b.width&&(b.height<43.5||(e.tagName==='BUTTON'&&b.width<43.5))) o.push((e.id||e.textContent).slice(0,24)+' '+Math.round(b.width)+'x'+Math.round(b.height));}); const s=document.querySelector('.rjSide').getBoundingClientRect(),c=document.querySelector('#rcEditCv').getBoundingClientRect(),B=document.querySelector('#rcBody'); return [o,d.scrollWidth>d.clientWidth+1||B.scrollWidth>B.clientWidth+1,innerWidth>899&&s.left<c.right-1]})()"); small += r[0]; over += [k] if r[1] or r[2] else []
    good(not small, f'mọi nút ≥ 44 px {small[:5]}'); good(not over, f'không tràn ngang, bảng không đè lên hình {over}')
    # xem trước → áp dụng = 1 bước hoàn tác
    want = await ev("JSON.stringify([...RCD.draft].map(([i,c])=>[c.s,c.o,c.d,c.grip]))"); n0 = await ev("undoStack.length"); await pg.click('.rcuDlg > .btns >> text=Xem trước'); await pg.wait_for_selector('.rcuSheet canvas'); await shot('8_xem_truoc'); good(await ev("ppRoots().every(r=>!r.rc)"), 'Xem trước: vẫn chưa ghi'); await tap('.ov:last-child .btns .primary'); await pg.wait_for_timeout(400)
    got = "JSON.stringify(Q.G('A').slice().sort((a,b)=>vwAngleOf(a.vw.k)-vwAngleOf(b.vw.k)).map(r=>{const c=rcOf(r);return [c.s,c.o,c.d,c.grip]}))"; good(await ev(got) == want and await ev("undoStack.length") == n0 + 1, 'Áp dụng: ghi đúng bản nháp, 1 bước hoàn tác'); await pg.click('.rcuDlg > .btns >> text=Huỷ'); await pg.wait_for_timeout(200)
    good(await ev("RCD===null") and await ev("Q.line()") == line and await ev("R25.pics()") == pics, 'sau khi áp dụng: hình, khớp, keyframe y nguyên')
    rcA = await ev("Q.rc()"); await undo(); good(await ev("ppRoots().every(r=>!r.rc)"), 'hoàn tác'); await ev("redo()"); await pg.wait_for_timeout(300); good(await ev("Q.rc()") == rcA, 'làm lại')
    # Huỷ có hỏi, không ghi
    await ev("void rcDialog(R25.a.root[0])"); await pg.wait_for_selector('.rcuDlg'); await tap('[data-rca=reset]'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200); await tap('.ov:last-child >> text=Bỏ thay đổi'); await pg.wait_for_timeout(200); good(await ev("RCD===null") and await ev("Q.rc()") == rcA, 'Huỷ: hỏi lại, bỏ thay đổi, không ghi')
    # khôi phục
    await ev("void rcDialog(R25.a.root[0])"); await pg.wait_for_selector('.rcuDlg'); await tap('[data-rca=restore]'); await tap('.ov:last-child .btns .primary'); await pg.click('.rcuDlg > .btns >> text=Áp dụng'); await pg.wait_for_timeout(400); good(await ev("Q.G('A').every(r=>!r.rc)") and await ev("R25.pics()") == pics, 'Khôi phục dữ liệu ban đầu: bỏ hết hiệu chuẩn, hình y nguyên'); await pg.click('.rcuDlg > .btns >> text=Huỷ'); await undo(); good(await ev("Q.rc()") == rcA, 'hoàn tác khôi phục')

    # ---- 9–10: 2 nhân vật độc lập, 8 hướng
    a = await ev("JSON.stringify(Q.G('B').map(r=>r.rc||null))"); good(a == json.dumps([None] * 5, separators=(',', ':')), 'nhân vật thứ hai không bị ảnh hưởng'); await ev("rcWrite([...DB.drafts].map(([i,c])=>[ppPart(i),c]))"); await pg.wait_for_timeout(300); good(json.loads(await ev("Q.rc()"))[:5] == json.loads(rcA)[:5], 'hiệu chuẩn nhân vật thứ hai không đụng nhân vật thứ nhất')
    r = await ev("rcReport(Q.G('A')).rows.map(q=>[q.angle,q.source,q.status])"); good([q[0] for q in r] == [0, 45, 90, 135, 180, 225, 270, 315] and all(q[1] == 'missing' and q[2] == 'missing' for q in r[5:]), '8 hướng: 225°, 270°, 315° chưa có hình thì báo thiếu, không coi là đạt'); await ev("vwMeta(Q.G('A'),{mirror:true})"); r = await ev("rcReport(Q.G('A')).rows.map(q=>q.source)"); good(r[5:] == ['mirrored'] * 3, 'cho phép lật: 3 hướng còn lại dùng hình lật, có ghi rõ')
    await ev("(async()=>{for(const [n,m] of [['truoc','before'],['sau','after']]){const c=rcTurnSheet(Q.G('A'),{mode:m,scale:1}); (window.SH=window.SH||{})[n]=c.toDataURL('image/png');}})()")
    for k in ['truoc', 'sau']: open(f'r25_8huong_{k}_{tag}.png', 'wb').write(base64.b64decode((await ev(f"SH.{k}")).split(',')[1]))

    # ---- 13–17: lưu, ZIP thật, Kho, nhân bản, dự án cũ
    await pg.wait_for_timeout(500); keep = await ev("JSON.stringify([Q.rc(),Q.line()])"); ids = await ev("({A:R25.A,B:R25.B,a:R25.a,b:R25.b})"); await ev("saveProject()"); await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_function("window.FrameStudioCalib && S.pp && S.pp.parts.length>100"); await pg.wait_for_timeout(700); await ev(FIX); await ev(HELP); await ev("i=>{Object.assign(R25,i)}", ids)
    good(await ev("JSON.stringify([Q.rc(),Q.line()])") == keep and await ev("R25.pics()") == pics, 'lưu, mở lại: đủ hiệu chuẩn, hình y nguyên')
    await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=30000)
    async with pg.expect_download() as dl: await pg.click('text=Lưu file ZIP')
    path = os.path.join(OUT, f'rig_r25_bang_{tag}.zip'); await (await dl.value).save_as(path); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    async def imp(p): await ev("async d=>{const b=Uint8Array.from(atob(d),c=>c.charCodeAt(0)); await importZip(new File([b],'r25.zip',{type:'application/zip'}));}", base64.b64encode(open(p, 'rb').read()).decode()); await pg.wait_for_timeout(1000)
    tj = json.loads(zipfile.ZipFile(path).read('timing.json')); rc = [p['rc'] for p in tj['puppet']['parts'] if p.get('rc')]; good(len(rc) == 10 and len(json.dumps(rc)) < 20000, f'ZIP: 10 góc có hiệu chuẩn, chỉ {len(json.dumps(rc))} ký tự'); old = await ev("curProjId"); await imp(path); good(await ev("curProjId") != old and json.loads(await ev("Q.rc()")) == json.loads(json.loads(keep)[0]) and await ev("R25.pics()") == pics, 'ZIP xuất rồi nhập lại: đủ hiệu chuẩn')
    # Kho: 2 lần thêm cùng 1 nhân vật = 2 bản hiệu chuẩn riêng
    await ev("ppSel=R25.a.root[0]; void charLibSave()"); await pg.wait_for_selector('#vwLibName'); await pg.click('.ov:last-child .btns .primary'); await pg.wait_for_function("charLib().then(L=>L.length===1)"); await pg.wait_for_timeout(400); was = await ev("ppRoots().map(r=>r.id)"); await ev("(async()=>{const L=await charLib(); await charLibAdd(L[0].id); await charLibAdd(L[0].id);})()"); await pg.wait_for_timeout(700)
    r = await ev("""was=>{const n=vwAll().filter(g=>!was.includes(g[0].id)); return n.map(g=>{const src=Q.G('A'); return [g.length,g.every(r=>{const o=src.find(q=>q.vw.k===r.vw.k),a=rcOf(r),b=rcOf(o),m=rcMeasure(r),k=rcMat(r),t=m.skullTop&&mApply(k,m.skullTop.x,m.skullTop.y),u=rcMeasure(o),v=mApply(rcMat(o),u.skullTop.x,u.skullTop.y); return a.s===b.s&&Math.hypot(t.x-v.x,t.y-v.y)<0.05;})]})}""", was); good(r == [[5, True], [5, True]], 'Kho: thêm 2 lần, mỗi nhân vật đủ 5 góc đã hiệu chuẩn, mốc đúng chỗ')
    r = await ev("""async was=>{const n=vwAll().filter(g=>!was.includes(g[0].id)),b=JSON.stringify(n[1].map(r=>r.rc)),c=rcOf(n[0][0]); c.s*=1.5; await rcWrite([[n[0][0],c]]); return [b===JSON.stringify(n[1].map(r=>r.rc)),n[0][0].rc.s!==n[1].find(r=>r.vw.k===n[0][0].vw.k).rc.s]}""", was); good(r == [True, True], '2 bản sao cùng nhân vật: hiệu chuẩn độc lập')
    zo = zipfile.ZipFile(path.replace('.zip', '_cu.zip'), 'w'); zf = zipfile.ZipFile(path)
    for x in zf.namelist():
        d = zf.read(x)
        if x == 'timing.json':
            q = json.loads(d)
            for p in q['puppet']['parts']: p.pop('rc', None); p.pop('rj', None)
            d = json.dumps(q)
        zo.writestr(x, d)
    zo.close(); await imp(path.replace('.zip', '_cu.zip')); good(await ev("ppRoots().length===10&&ppRoots().every(r=>!r.rc)") and await ev("Q.line()") == json.loads(keep)[1] and await ev("R25.pics()") == pics, 'dự án cũ chưa hiệu chuẩn: mở bình thường, không tự thêm gì')
    good(not errs, f'không có lỗi JavaScript {errs}'); await ctx.close(); return errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        r = await asyncio.gather(run(b, 1280, 720, '16x9'), run(b, 720, 1280, '9x16')); print('ERR', sum(r, [])); await b.close()
asyncio.run(main()); srv.kill()

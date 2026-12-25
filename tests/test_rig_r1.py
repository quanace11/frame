import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9937'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R1] Góc nhân vật: "Đệ tử" có 3 góc vẽ khác nhau, 0° = 15 mảnh, 90° = 12 mảnh, 180° = 10 mảnh, mỗi góc cây cha con + khớp riêng.
# Mỗi mảnh là 1 ảnh PNG thật (vẽ → mã hoá PNG → giải mã). Mỗi góc có 1 màu thân riêng nên đếm được góc nào đang hiện bằng PIXEL.
# Chạy trọn bài ở khung 1280×720 rồi 720×1280.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
FIX = r"""(()=>{
window.T = {};
// [vai trò, tên, cha, khớp x, y, đầu mút x, y, bề dày, màu]; toạ độ: chân ở y = 0, cao 400, x = 0 giữa người
T.spec = {
 front: c => [['torso','Thân',null,0,-190,0,-300,74,c],['head','Đầu','Thân',0,-300,0,-385,72,'#f1c27d'],['other','Tóc','Đầu',0,-372,0,-396,60,'#222222'],['eyes','Mắt','Đầu',-14,-345,14,-345,9,'#101010'],['mouth','Miệng','Đầu',-9,-322,9,-322,6,'#a01020'],
  ['armL','Tay trái','Thân',-44,-285,-62,-225,24,c],['foreL','Cẳng tay trái','Tay trái',-62,-225,-70,-165,20,'#f1c27d'],['other','Bàn tay trái','Cẳng tay trái',-70,-165,-71,-152,22,'#e0a060'],
  ['armR','Tay phải','Thân',44,-285,62,-225,24,c],['foreR','Cẳng tay phải','Tay phải',62,-225,70,-165,20,'#f1c27d'],['other','Bàn tay phải','Cẳng tay phải',70,-165,71,-152,22,'#e0a060'],
  ['legL','Đùi trái','Thân',-20,-190,-24,-100,32,'#444a60'],['shinL','Ống chân trái','Đùi trái',-24,-100,-26,-12,26,'#444a60'],['legR','Đùi phải','Thân',20,-190,24,-100,32,'#444a60'],['shinR','Ống chân phải','Đùi phải',24,-100,26,-12,26,'#444a60']],
 side: c => [['torso','Thân',null,0,-185,4,-296,48,c],['head','Đầu','Thân',6,-296,12,-380,66,'#f1c27d'],['eyes','Mắt','Đầu',30,-345,36,-345,9,'#101010'],['mouth','Miệng','Đầu',32,-322,38,-322,6,'#a01020'],
  ['armL','Tay xa','Thân',2,-280,-8,-222,20,c],['foreL','Cẳng tay xa','Tay xa',-8,-222,4,-166,18,'#d9a865'],['armR','Tay gần','Thân',6,-280,2,-220,24,c],['foreR','Cẳng tay gần','Tay gần',2,-220,18,-164,20,'#f1c27d'],
  ['legL','Đùi xa','Thân',-4,-185,0,-98,28,'#3a4054'],['shinL','Ống chân xa','Đùi xa',0,-98,-6,-12,24,'#3a4054'],['legR','Đùi gần','Thân',4,-185,8,-98,32,'#444a60'],['shinR','Ống chân gần','Đùi gần',8,-98,4,-12,26,'#444a60']],
 back: c => [['torso','Thân',null,0,-188,0,-298,76,c],['other','Áo choàng','Thân',0,-290,0,-210,50,c],['head','Đầu','Thân',0,-298,0,-386,74,'#222222'],['other','Đuôi tóc','Đầu',0,-340,0,-270,16,'#222222'],
  ['armL','Tay trái','Thân',46,-284,60,-170,24,c],['armR','Tay phải','Thân',-46,-284,-60,-170,24,c],['legL','Đùi trái','Thân',20,-188,23,-100,32,'#444a60'],['shinL','Ống chân trái','Đùi trái',23,-100,25,-12,26,'#444a60'],['legR','Đùi phải','Thân',-20,-188,-23,-100,32,'#444a60'],['shinR','Ống chân phải','Đùi phải',-23,-100,-25,-12,26,'#444a60']]};
T.make = async (kind, col, cx, name, k = 1.3) => {
  const by = H * 0.9, ids = {}, out = [];
  for (const [i, [role, nm, par, x, y, tx, ty, w, c]] of T.spec[kind](col).entries()) {
    const pad = w * k / 2 + 4, X0 = Math.floor(cx + Math.min(x, tx) * k - pad), Y0 = Math.floor(by + Math.min(y, ty) * k - pad), W0 = Math.ceil(Math.abs(tx - x) * k + 2 * pad), H0 = Math.ceil(Math.abs(ty - y) * k + 2 * pad);
    const cv = makeCanvas(W0, H0), g = cv.getContext('2d'); g.lineCap = 'round'; g.lineWidth = w * k; g.strokeStyle = c; g.beginPath(); g.moveTo(cx + x * k - X0, by + y * k - Y0); g.lineTo(cx + tx * k - X0, by + ty * k - Y0); g.stroke();
    const png = await (await toBlob(cv)).arrayBuffer(), im = await createImageBitmap(new Blob([png], { type: 'image/png' })), c2 = makeCanvas(W0, H0); c2.getContext('2d').drawImage(im, 0, 0);
    const id = ids[nm] = newId(), p = { id, role, name: nm, parent: par ? ids[par] : null, z: i, ox: X0, oy: Y0, px: cx + x * k, py: by + y * k, tip: { x: cx + tx * k, y: by + ty * k }, c: c2, png, alts: [], hard: 1 };
    if (role === 'eyes' || role === 'mouth') { const a = makeCanvas(W0, H0), ax = a.getContext('2d'); ax.fillStyle = '#ff00ff'; ax.fillRect(4, 4, W0 - 8, H0 - 8); p.alts = [{ c: a, png: await (await toBlob(a)).arrayBuffer(), ox: X0, oy: Y0, name: 'Cười' }]; }
    if (/^fore/.test(role)) p.al = kind === 'side' ? [-150, 5] : [-140, 140];
    out.push(p);
  }
  const root = out[0]; root.lname = name; ppPushChar(out); return root.id;
};
T.COL = { front: [220, 30, 30], side: [20, 160, 60], back: [30, 60, 220], front2: [240, 150, 20], side2: [140, 40, 180] };
T.hex = k => '#' + T.COL[k].map(v => v.toString(16).padStart(2, '0')).join('');
// đếm pixel của từng màu áo trong khung hình thật của frame i (đúng hàm vẽ khi xuất)
T.count = async i => { const f = S.frames[i], c = makeCanvas(W, H), x = c.getContext('2d'); await ensureLoaded(f); drawFrameBase(x, f, bgOf(f)); const d = x.getImageData(0, 0, W, H).data, n = {}; for (const k in T.COL) n[k] = 0; for (let p = 0; p < d.length; p += 4) for (const k in T.COL) { const q = T.COL[k]; if (Math.abs(d[p] - q[0]) < 6 && Math.abs(d[p + 1] - q[1]) < 6 && Math.abs(d[p + 2] - q[2]) < 6) n[k]++; } return n; };
T.see = async i => { const n = await T.count(i); return Object.keys(n).filter(k => n[k] > 60).sort().join(); };
T.png = async i => { const f = S.frames[i], c = makeCanvas(W, H); await ensureLoaded(f); drawFrameBase(c.getContext('2d'), f, bgOf(f)); return c.toDataURL('image/png'); };
// cùng tay của CƠ THỂ ở góc khác: hình 0° của bài này đặt tên theo bên màn hình ("Tay phải" vẽ bên phải), hình 90° theo cơ thể
T.twin = (a, b, role) => vwPair(ppPart(a), false, ppPart(b), false).of(T.part(a, role));
T.part = (rid, role) => lyrParts(rid).find(p => p.role === role);
T.pose = (i, rid) => JSON.stringify(lyrParts(rid).map(p => S.frames[i].pp[p.id] || null));
T.turn = (i, rid, o) => { const f = S.frames[i]; ppLayerSetKey(f, rid, true); for (const [role, r] of Object.entries(o)) ppQ(f, T.part(rid, role).id).r = r; ppRetween(); f.ver++; scheduleSave(); };
})()"""
async def run(b, W, H, tag):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 800} if W > H else {'width': 800, 'height': 1280}, accept_downloads=True)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    await pg.goto('http://localhost:9937/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
    await ev(f"createProject({W},{H},'R1 {tag}')"); await pg.wait_for_function(f"W==={W}&&H==={H}")
    print('---', tag); await ev(FIX)
    await ev("""(async()=>{for(let k=0;k<7;k++){const f=newFrameObj(S.bgs[0].id);S.frames.push(f);loaded.push(f);} S.frames.forEach(f=>{f.dur=200;}); buildStrip();updateFrameUI();setTool('puppet');selectFrame(0);
      const x=W*0.3, y=W*0.72; T.a0=await T.make('front',T.hex('front'),x,'Đệ tử trước'); T.a90=await T.make('side',T.hex('side'),x+40,'Đệ tử nghiêng'); T.a180=await T.make('back',T.hex('back'),x-30,'Đệ tử lưng');
      T.b0=await T.make('front',T.hex('front2'),y,'Sư huynh trước',1.1); T.b90=await T.make('side',T.hex('side2'),y,'Sư huynh nghiêng',1.1);
      S.frames.forEach(f=>{f.ppK={}; for(const r of ppRoots()) ppLayerSetKey(f,r.id,true);}); ppSel=T.a0; openTab('pp','pose'); ppSyncBar(); scheduleSave();})()""")
    await pg.wait_for_timeout(700)
    # ---- bảng: tạo nhóm, thêm góc
    await ev("ppSel=T.a0; void vwSetupDialog()"); await pg.wait_for_selector('#vwFirst'); await pg.fill('#vwGroupName', 'Đệ tử')
    await pg.click('.ov:last-child >> text=＋ Tạo nhóm góc'); await pg.wait_for_selector('#vwManagerRows')
    for kind, rid in (('sideR', 'a90'), ('back', 'a180')):
        await pg.click(f'[data-vk={kind}] [data-vwa=add]'); await pg.wait_for_selector('#vwPick'); await pg.click('[data-vwp="%s"]' % await ev(f'T.{rid}')); await pg.wait_for_selector('#vwManagerRows')
    st = await ev("[...document.querySelectorAll('[data-vw-status]')].map(e=>e.textContent)")
    ok(len(st) == 8 and sum('Còn thiếu' in s for s in st) == 5 and '15 mảnh' in st[0] and '12 mảnh' in st[2] and '10 mảnh' in st[4], '8 hướng: 0° 15 mảnh, 90° 12 mảnh, 180° 10 mảnh, 5 hướng còn thiếu')
    ok(await ev("[...document.querySelectorAll('.vwBtns .btn')].every(b=>{const r=b.getBoundingClientRect();return r.width>=43.5&&r.height>=43.5;}) && (d=>d.scrollWidth<=d.clientWidth+1)(document.querySelector('.ov:last-child .dlg'))"), 'nút trong bảng ≥ 44 px, bảng không tràn ngang')
    await pg.screenshot(path=f'rig_r1_bang_{tag}.png')
    await pg.click('[data-vk=sideR] [data-vwa=view]'); await pg.wait_for_selector('.vwNext canvas'); await pg.screenshot(path=f'rig_r1_xem_truoc_{tag}.png')
    before = await ev("JSON.stringify([undoStack.length, S.frames.map(f=>[f.pp,f.lip])])")
    await pg.click('.ov:last-child >> text=Đóng'); await pg.wait_for_selector('#vwManagerRows')
    ok(before == await ev("JSON.stringify([undoStack.length, S.frames.map(f=>[f.pp,f.lip])])"), 'xem trước không đổi dự án')
    await pg.click('.ov:last-child .btns >> text=Xong'); await pg.wait_for_timeout(300)
    ok(await ev("vwSetGroup(T.b0,{front:T.b0,sideR:T.b90},'Sư huynh')"), 'nhân vật thứ hai')
    ok(await ev("ppPart(T.a0).vw.g!==ppPart(T.b0).vw.g && vwAll().length===2"), 'hai nhân vật logic, id riêng')
    # ---- xương độc lập
    sk = await ev("[T.a0,T.a90,T.a180].map(r=>{const ps=lyrParts(r),n=id=>(ps.find(p=>p.id===id)||{}).name;return {n:ps.length,tree:ps.map(p=>p.name+'<'+(n(p.parent)||'')).sort().join('|'),len:ps.map(p=>Math.round(Math.hypot(p.tip.x-p.px,p.tip.y-p.py))).join(),al:JSON.stringify(ps.map(p=>p.al||0))};})")
    ok([s['n'] for s in sk] == [15, 12, 10] and len({s['tree'] for s in sk}) == 3 and len({s['len'] for s in sk}) == 3 and len({s['al'] for s in sk}) == 3, 'số mảnh, cây cha con, chiều dài xương, giới hạn góc khác nhau')
    ok(all([await ev(f"T.see({i})") == 'front,front2' for i in (0, 4, 7)]), 'PIXEL: mỗi nhân vật chỉ hiện góc 0°')
    p0 = await ev("T.png(0)"); s0 = await ev("JSON.stringify(lyrParts(T.a0).map(p=>[p.px,p.py,p.tip]))")
    await ev("(()=>{const p=T.part(T.a90,'foreR'); p.px+=9; p.py-=7; p.tip={x:p.tip.x+5,y:p.tip.y}; p.al=[-90,0]; S.frames.forEach(f=>f.ver++); scheduleSave();})()"); await pg.wait_for_timeout(600)
    ok(s0 == await ev("JSON.stringify(lyrParts(T.a0).map(p=>[p.px,p.py,p.tip]))") and p0 == await ev("T.png(0)"), 'sửa khớp, giới hạn của 90° không đổi 0° (dữ liệu + ảnh PNG)')
    # ---- dáng riêng của từng góc + dáng của góc 0°
    await ev("(()=>{T.turn(3,T.a0,{armR:-80,foreR:-30}); T.turn(4,T.a90,{armR:-60,foreR:-40,legR:-25,shinR:20});})()"); await pg.wait_for_timeout(600)
    own = await ev("JSON.stringify(['armR','foreR','legR','shinR'].map(k=>S.frames[4].pp[T.part(T.a90,k).id].r))"); a0 = [await ev(f"T.pose({i},T.a0)") for i in range(8)]; feet = [await ev(f"(b=>[b.x,b.y])(vwStand(S.frames[{i}],T.a0))") for i in range(8)]; arm = await ev("vwMeasure(S.frames[3],T.a0).abs.armR")
    b7 = [await ev(f"T.pose({i},T.b0)") for i in range(8)]; keys = await ev("JSON.stringify(S.frames.map(f=>ppLayerKey(f,T.b0)))")
    # chỉ frame 2, qua hàng chip
    await ev("selectFrame(1); ppSel=T.a0; VW.scope='from'; ppSyncBar()"); await pg.wait_for_timeout(200)
    await ev("document.querySelector('#vwScope').click()"); ok(await ev("document.querySelector('#vwScope').textContent.includes('Chỉ frame này')"), 'chọn được: chỉ frame này / từ đây về sau')
    await ev("document.querySelector('#vwRow [data-vw=sideR]').click()"); await pg.wait_for_timeout(600)
    see = [await ev(f"T.see({i})") for i in range(8)]
    ok(see == ['front,front2', 'front2,side'] + ['front,front2'] * 6, 'PIXEL: chỉ frame 2 sang 90°, không chồng hình %r' % see)
    ok(await ev("S.cur===1 && ppSel===T.a90"), 'vẫn ở frame đang xem, góc mới được chọn')
    # từ frame 3 về sau sang 90°
    await ev("vwSwitch('sideR',T.a0,{frameIndex:2,scope:'from'})"); await pg.wait_for_timeout(500)
    see = [await ev(f"T.see({i})") for i in range(8)]; ok(see == ['front,front2'] + ['front2,side'] * 7, 'PIXEL: từ frame 3 về sau là 90°')
    ok(own == await ev("JSON.stringify(['armR','foreR','legR','shinR'].map(k=>S.frames[4].pp[T.part(T.a90,k).id].r))"), 'dáng riêng của 90° ở frame 5 được giữ')
    ok(abs(await ev("vwMeasure(S.frames[3],T.a90).abs[T.twin(T.a0,T.a90,'armR').role]") - arm) < 0.03, 'frame chưa có dáng riêng: tay giơ cùng hướng trên màn hình, tính trên xương 90°')
    g = [await ev(f"(b=>[b.x,b.y])(vwStand(S.frames[{i}],T.a90))") for i in (2, 3, 4)]; ok(all(abs(g[j][1] - feet[i][1]) < 2 and abs(g[j][0] - feet[i][0]) < 2 for j, i in enumerate((2, 3, 4))), 'đứng đúng chỗ bàn chân cũ %r' % g)
    ok(a0 == [await ev(f"T.pose({i},T.a0)") for i in range(8)], 'dáng của góc 0° không bị ghi đè ở frame nào')
    # nhân vật 2 độc lập
    ok(b7 == [await ev(f"T.pose({i},T.b0)") for i in range(8)] and keys == await ev("JSON.stringify(S.frames.map(f=>ppLayerKey(f,T.b0)))"), 'nhân vật kia: dáng + keyframe không đổi')
    await ev("vwSwitch('sideR',T.b0,{frameIndex:5,scope:'from'})"); await pg.wait_for_timeout(500)
    ok([await ev(f"T.see({i})") for i in (0, 4, 5, 7)] == ['front,front2', 'front2,side', 'side,side2', 'side,side2'], 'PIXEL: hai nhân vật đổi góc độc lập')
    # undo / redo
    pics = [await ev(f"T.png({i})") for i in (1, 4, 6)]
    for _ in range(3): await ev("undo()"); await pg.wait_for_timeout(350)
    ok([await ev(f"T.see({i})") for i in range(8)] == ['front,front2'] * 8 and a0 == [await ev(f"T.pose({i},T.a0)") for i in range(8)], 'hoàn tác 3 bước: về 0° hết, dáng y như cũ')
    for _ in range(3): await ev("redo()"); await pg.wait_for_timeout(350)
    ok(pics == [await ev(f"T.png({i})") for i in (1, 4, 6)], 'làm lại 3 bước: ảnh PNG y hệt')
    # A → B → A giữ dáng A
    await ev("vwSwitch('front',T.a90,{frameIndex:3,scope:'frame'})"); await pg.wait_for_timeout(500)
    ok(json_arm(await ev("S.frames[3].pp[T.part(T.a0,'armR').id].r"), -80) and await ev("T.see(3)") == 'front,front2', '0° → 90° → 0° ở frame 4: dáng gốc của 0° trở lại')
    await ev("undo()"); await pg.wait_for_timeout(350)
    # biểu cảm + đạo cụ + bóng
    await ev("""(async()=>{selectFrame(0); ppQ(S.frames[0],T.part(T.a0,'eyes').id).v=1; S.frames[0].lip={...(S.frames[0].lip||{}),nb:{[T.a0]:{sd:{o:.4,w:1,gy:H*.9}}}}; const w=assetToLayer('prop','sword'); await new Promise(r=>setTimeout(r,500)); document.querySelector('.ov .btns .primary')?.click(); await w; T.sw=S.pp.parts.find(p=>p.prop).id; T.fore=T.part(T.a0,'foreR').id; await prHold(T.sw,T.fore); S.frames.forEach(f=>ppLayerSetKey(f,T.sw,true)); scheduleSave();})()"""); await pg.wait_for_timeout(800)
    grip = "((i,r)=>{const M=ppMats(vwPose(S.frames[i])),p=r===T.a0?T.part(r,'foreR'):T.twin(T.a0,r,'foreR'),h=mApply(M[p.id],p.tip.x,p.tip.y),l=mApply(mInv(M[T.sw]),h.x,h.y),q=ppPart(T.sw);return [l.x-q.px,l.y-q.py];})"
    g0 = await ev(grip + "(0,T.a0)"); await ev("vwSwitch('sideR',T.a0,{frameIndex:0,scope:'frame'})"); await pg.wait_for_timeout(500); g1 = await ev(grip + "(0,T.a90)")
    ok(abs(g0[0] - g1[0]) < 1 and abs(g0[1] - g1[1]) < 1 and await ev("tgOf(ppPart(T.sw),S.frames[0].pp).id===T.twin(T.a0,T.a90,'foreR').id"), 'kiếm nằm đúng tay của góc 90° %r %r' % (g0, g1))
    ok(await ev("S.frames[0].pp[T.part(T.a90,'eyes').id].v===1 && !!S.frames[0].lip.nb[T.a90] && T.see(0).then(s=>s==='front2,side')"), 'biểu cảm + bóng đi theo')
    await ev("selectFrame(0); ppSel=T.a90; ppSyncBar()"); await pg.wait_for_timeout(500); await pg.screenshot(path=f'rig_r1_{tag}.png')
    # 👁 hiện góc khác không làm chồng hình
    await ev("(async()=>{ppSel=T.a180; await ppOffToggle();})()"); await pg.wait_for_timeout(400); ok(await ev("T.see(0)") == 'back,front2', '👁 Hiện 1 góc thì góc kia tự ẩn'); await ev("undo()"); await pg.wait_for_timeout(350)
    # gỡ góc 180°: hình gốc còn, khung không đổi
    pic = await ev("T.png(0)"); n = await ev("S.pp.parts.length"); await ev("vwUnlink(T.a180)"); await pg.wait_for_timeout(400)
    ok(await ev("S.pp.parts.length") == n and await ev("!!ppPart(T.a180).c && !ppPart(T.a180).vw") and pic == await ev("T.png(0)"), 'gỡ góc: hình gốc còn nguyên, khung hình không đổi')
    ok(await ev("vwReplace(T.a90,T.a180)"), 'thay góc 90° bằng layer khác'); ok(await ev("T.see(4)") == 'back,front2' and await ev("ppPart(T.a180).vw.k==='sideR' && !!ppPart(T.a90).c"), 'PIXEL: layer mới đứng vào chỗ góc bị thay'); await ev("undo()"); await pg.wait_for_timeout(350); await ev("undo()"); await pg.wait_for_timeout(350)
    ok(await ev("ppPart(T.a180).vw.k==='back' && ppPart(T.a90).vw.k==='sideR'"), 'hoàn tác thay + gỡ')
    # lưu, mở lại, ZIP thật
    snap = "JSON.stringify([vwAll().map(g=>g.map(r=>[r.vw,lyrParts(r.id).map(p=>[p.id,p.parent,p.px,p.py,p.al||null])])),S.frames.map(f=>[f.pp,(f.lip||{}).off])])"
    d0 = await ev(snap); pic = [await ev(f"T.png({i})") for i in (0, 4, 6)]; keep = await ev("JSON.stringify(Object.fromEntries(Object.entries(T).filter(([k,v])=>typeof v==='string')))")
    await ev("saveProject()"); await pg.wait_for_timeout(700); await pg.reload(); await pg.wait_for_function("window.FrameStudioViews && S.pp && S.pp.parts.length>50"); await pg.wait_for_timeout(900); await ev(FIX); await ev(f"Object.assign(T,{keep})")
    d1 = await ev(snap); at = next((i for i in range(min(len(d0), len(d1))) if d0[i] != d1[i]), -1)
    if d0 != d1: print('khác ở', at, d0[max(0, at-120):at+80], '|||', d1[max(0, at-120):at+80])
    ok(d0 == await ev(snap) and pic == [await ev(f"T.png({i})") for i in (0, 4, 6)], 'lưu + mở lại: dữ liệu và ảnh PNG y hệt')
    await ev("void exportZip()"); await pg.wait_for_selector('text=Lưu file ZIP', timeout=30000)
    async with pg.expect_download() as dl: await pg.click('text=Lưu file ZIP')
    path = os.path.join(OUT, f'rig_r1_{tag}.zip'); await (await dl.value).save_as(path); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    import base64, zipfile
    names = zipfile.ZipFile(path).namelist(); ok(sum(x.startswith('puppet/') for x in names) >= 65, 'ZIP có đủ PNG của mọi mảnh')
    async def imp(p):
        await ev("async d=>{const b=Uint8Array.from(atob(d),c=>c.charCodeAt(0)); await importZip(new File([b],'r1.zip',{type:'application/zip'}));}", base64.b64encode(open(p, 'rb').read()).decode()); await pg.wait_for_timeout(1200)
    old = await ev("curProjId"); await imp(path)
    ok(await ev("curProjId") != old and d0 == await ev(snap) and pic == [await ev(f"T.png({i})") for i in (0, 4, 6)], 'xuất ZIP thật rồi nhập: dữ liệu và ảnh PNG y hệt')
    # ZIP đời cũ: không có vw
    import json, re
    op = path.replace('.zip', '_cu.zip'); zi = zipfile.ZipFile(path); zo = zipfile.ZipFile(op, 'w')
    for x in zi.namelist():
        data = zi.read(x)
        if x == 'timing.json':
            t = json.loads(data); [q.pop('vw', None) for q in t['puppet']['parts']]; data = json.dumps(t).encode()
        zo.writestr(x, data)
    zo.close(); await imp(op)
    ok(await ev("vwAll().length===0 && S.pp.parts.length") == n and pic[0] == await ev("T.png(0)"), 'ZIP cũ không có góc nhân vật: mở được, hình không đổi')
    ok(not errs, 'không có lỗi JavaScript %r' % errs); await ctx.close(); return errs
def json_arm(v, w): return abs(v - w) < 0.01
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        r = await asyncio.gather(run(b, 1280, 720, '16x9'), run(b, 720, 1280, '9x16')); print('ERR', sum(r, [])); await b.close()
asyncio.run(main()); srv.kill()

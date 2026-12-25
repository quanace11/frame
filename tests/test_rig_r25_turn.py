import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, base64, io, json, subprocess, time
from PIL import Image, ImageChops
from playwright.async_api import async_playwright
PORT = '9473'
srv = subprocess.Popen([sys.executable,'-m','http.server',PORT], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [R2.5] 🔄 Xoay thử 360° + 📊 báo cáo hiệu chuẩn. Nhân vật 5 góc khác cỡ hẳn nhau (15, 15, 15, 14, 15 mảnh), tóc búi cao thấp khác nhau, 1 góc che tay,
# 1 góc có kiếm thò ra ngoài người, 1 góc có góc nghỉ 754,57°. Chiều cao và mặt đất được đo lại TỪ ĐIỂM ẢNH của hình xem thử, không tin số của app.
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
# [vai trò, tên, cha, khớp x, y, đầu mút x, y, bề dày, màu]: chân chạm đất ở y = 0, đỉnh sọ y = -400, x = 0 giữa người
FIX = r"""(()=>{ window.T = {}; const SKIN='#f1c27d', SHOE='#804000', LEG='#444a60', HAIR='#222222';
const limb = (o) => { const L = [];
  for (const [s, x, sw] of [['L', -1, o.sL], ['R', 1, o.sR]]) { const n = s === 'L' ? 'trái' : 'phải', X = x * o.w;
    L.push(['arm' + s, 'Tay ' + n, 'Thân', X, -290, X * 1.3 + sw, -230, 22, o.c], ['fore' + s, 'Cẳng tay ' + n, 'Tay ' + n, X * 1.3 + sw, -230, X * 1.4 + 2 * sw, -172, 18, '#e0a060'], ['other', 'Bàn tay ' + n, 'Cẳng tay ' + n, X * 1.4 + 2 * sw, -172, X * 1.4 + 2 * sw, -158, 20, '#e0a060']);
    const l = x * o.lw; L.push(['leg' + s, 'Đùi ' + n, 'Thân', l, -200, l, -108, 30, LEG], ['shin' + s, 'Ống chân ' + n, 'Đùi ' + n, l, -108, l, -20, 24, LEG], ['other', 'Bàn chân ' + n, 'Ống chân ' + n, l, -20, l + o.toe, -9, 18, SHOE]); }
  return [['torso', 'Thân', null, 0, -200, 0, -300, o.body, o.c], ['other', 'Tóc búi', 'Đầu', 0, -390, o.toe, -400 - o.bun, 26, HAIR], ['head', 'Đầu', 'Thân', 0, -312, 0, -360, 80, SKIN], ...L]; };
T.views = { front: [limb({ w: 46, lw: 22, sL: 0, sR: 0, toe: 4, body: 74, bun: 20, c: '#dc1e1e' }), 1.6], sideR: [limb({ w: 5, lw: 7, sL: 8, sR: 6, toe: 14, body: 48, bun: 70, c: '#14a03c' }), 2.75], q34R: [limb({ w: 36, lw: 17, sL: 3, sR: 3, toe: 10, body: 64, bun: 45, c: '#1e3cdc' }), 3.45], rearR: [limb({ w: 36, lw: 17, sL: 2, sR: 2, toe: 8, body: 64, bun: 60, c: '#f0961e' }), 3.2], back: [limb({ w: 46, lw: 22, sL: 0, sR: 0, toe: -4, body: 74, bun: 30, c: '#8c28b4' }), 1.55] };
{ const v = T.views; v.rearR[0] = v.rearR[0].filter(q => q[1] !== 'Bàn tay trái');   // 14 mảnh: tay xa bị thân che
  v.sideR[0] = v.sideR[0].map(q => q[1] === 'Bàn tay trái' ? ['other', 'Kiếm', 'Cẳng tay phải', 19, -172, 170, -520, 8, '#00b4c8'] : q); }   // kiếm cao hơn cả đầu
T.make = async (k, cx) => { const [spec, s] = T.views[k], by = H * 0.95, ids = {}, out = [];
  for (const [i, [role, nm, par, x, y, tx, ty, w, c]] of spec.entries()) {
    const pad = w * s / 2 + 4, X0 = Math.floor(cx + Math.min(x, tx) * s - pad), Y0 = Math.floor(by + Math.min(y, ty) * s - pad), cv = makeCanvas(Math.ceil(Math.abs(tx - x) * s + 2 * pad), Math.ceil(Math.abs(ty - y) * s + 2 * pad)), g = cv.getContext('2d');
    g.lineCap = 'round'; g.lineWidth = w * s; g.strokeStyle = c; g.beginPath(); g.moveTo(cx + x * s - X0, by + y * s - Y0); g.lineTo(cx + tx * s - X0, by + ty * s - Y0); g.stroke();
    const id = ids[nm] = newId(); out.push({ id, role, name: nm, parent: par, z: i, ox: X0, oy: Y0, px: cx + x * s, py: by + y * s, tip: { x: cx + tx * s, y: by + ty * s }, c: cv, png: await (await toBlob(cv)).arrayBuffer(), alts: [], hard: 1 }); }
  for (const p of out) p.parent = p.parent ? ids[p.parent] : null; out[0].lname = k; ppPushChar(out); return out[0].id; };
T.char = async (name, cx, mirror) => { const m = {}; for (const k in T.views) m[k] = await T.make(k, cx + (k === 'sideR' ? 60 : k === 'back' ? -45 : 0)); await vwSetGroup(m.front, m, name, mirror); return m; };
T.g = m => vwAll().find(g => g.some(r => r.id === m.front)); T.part = (rid, n) => lyrParts(rid).find(p => p.name === n);
// người dùng nhận đề xuất khớp và xác nhận hết; tay bị che thì đánh dấu Bị che
T.confirm = async m => { const L = []; for (const k in m) { const r = ppPart(m[k]), q = rjAuto(r, rjOf(r)).mapping; for (const o of [q.joints, q.anchors, q.bones]) for (const b of Object.values(o)) { b.source = 'manual'; delete b.confidence; delete b.method; } L.push([r, q]); } await rjWrite(L); };
T.auto = async m => { const A = rcAuto(T.g(m)); await rcWrite(T.g(m).map(r => [r, A.drafts.get(r.id)])); histFlush(); };
T.cal = (rid, fn) => { const r = ppPart(rid), c = rcOf(r); fn(c, r); return new Map([[rid, c]]); };
T.row = (m, a, d) => rcReport(T.g(m), { drafts: d || null }).rows.find(r => r.angle === a);
T.art = () => S.pp.parts.map(p => { const d = p.c.getContext('2d').getImageData(0, 0, p.c.width, p.c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 3] * 7) | 0; return [p.id, h, p.px, p.py, p.ox, p.oy, JSON.stringify(p.tip), p.z, p.parent].join(); }).join('|');
T.shot = (m, a, o) => rcTurnShot(T.g(m), a, { width: 600, height: 720, guides: false, ...o }).toDataURL();
})()"""
STATE = "(()=>{const h=histSnap(); return JSON.stringify([h.sig,[...h.fm.values()],undoStack.length,redoStack.length,S.cur,S.frames.length,S.frames.map(f=>f.cam||null),vs,vtx,vty,ppSel]);})()"
def khac(a, b): return '' if a == b else f"{[(i, str(x)[:200], str(y)[:200]) for i, (x, y) in enumerate(zip(json.loads(a), json.loads(b))) if x != y]} "
def img(u): return Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB')
def rows_of(im, col):   # hàng đầu và cuối có đúng màu
    d = im.load(); ys = [y for y in range(im.height) if any(all(abs(d[x, y][i] - col[i]) < 14 for i in range(3)) for x in range(0, im.width))]; return (ys[0], ys[-1] + 1) if ys else None
SKIN, SHOE = (241, 194, 125), (128, 64, 0)
async def page(b, vw, vh, w, h):
    ctx = await b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, accept_downloads=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide'))).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['class']})")
    await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(700); await pg.click('text=Bắt đầu vẽ')
    await pg.evaluate(f"createProject({w},{h},'R2.5')"); await pg.wait_for_function(f"W==={w}&&H==={h}"); await pg.evaluate(FIX)
    await pg.evaluate("(async()=>{for(let k=0;k<3;k++){const f=newFrameObj(S.bgs[0].id);S.frames.push(f);loaded.push(f);} buildStrip();updateFrameUI();setTool('puppet');await selectFrame(0); T.a=await T.char('Tiểu Đệ',W*0.35,true); T.b=await T.char('Tiểu Đệ 2',W*0.7,false); histFlush();})()"); await pg.wait_for_timeout(500)
    return ctx, pg, errs

async def data(b):
    ctx, pg, errs = await page(b, 1180, 820, 1280, 720); ev = pg.evaluate
    def good(c, m): ok(c, '[số đo] ' + m)
    good(await ev("['front','sideR','q34R','rearR','back'].map(k=>lyrParts(T.a[k]).length)") == [15, 15, 15, 14, 15] and await ev("vwAll().length") == 2, '5 góc 15, 15, 15, 14, 15 mảnh, 2 nhân vật')
    art = await ev("T.art()"); s0 = await ev(STATE)
    sk = await ev("""[[0,0],[13,60],[20,90],[9,140]].map(([r,h])=>{const c=makeCanvas(240,400),g=c.getContext('2d');g.fillStyle='#222';g.beginPath();g.ellipse(120,260,80,100,0,0,7);g.fill();if(h)g.fillRect(120-r,160-h,2*r,h+10);const t=rcSkullTop({c,ox:0,oy:0,py:340});return [t.y,t.trimmed]})""")
    # hộp sọ cao 200 px là của người cao khoảng 800 px: 3 px = dưới 0,4% chiều cao (yêu cầu: 1%)
    good(all(abs(y - 160) <= 3 for y, _ in sk) and [t for _, t in sk] == [False, True, True, True], f'đỉnh sọ đúng khi tóc búi, trâm vẽ liền trong hình đầu; đầu tròn trơn không bị cắt {sk}')
    # ---- vòng quay: thứ tự, hình lật, hướng thiếu
    fr = await ev("rcTurnFrames(T.g(T.a))"); good([f['angle'] for f in fr] == [0, 45, 90, 135, 180, 225, 270, 315, 0] and [f['status'] for f in fr] == ['own'] * 5 + ['mirrored'] * 3 + ['own'], 'đủ 8 hướng rồi về 0°, 3 hướng dùng hình lật')
    good([f['status'] for f in await ev("rcTurnFrames(T.g(T.b))")][5:8] == ['missing'] * 3 and await ev("rcTurnFrames(T.g(T.b))[6].rootId") is None, 'không cho phép lật: báo thiếu, không lấy góc khác thế vào')
    good([f['angle'] for f in await ev("rcTurnFrames(T.g(T.a),{from:90,direction:-1})")] == [90, 45, 0, 315, 270, 225, 180, 135, 90], 'quay ngược từ 90°'); far = await ev("rcTurnFrames(T.g(T.a),{turns:100})"); good(len(far) == 801 and far[-1]['angle'] == 0 and far[-1]['rootId'] == far[0]['rootId'], '100 vòng về đúng chỗ cũ')
    # ---- chưa hiệu chuẩn: báo cáo không được nói Đạt
    R = await ev("rcReport(T.g(T.a))"); good(all(r['status'] == 'missing' and any(q['code'] == 'NOT_CALIBRATED' for q in r['issues']) and r['height']['after'] is None and r['scale'] is None for r in R['rows']) and R['counts']['ok'] == 0, 'chưa hiệu chuẩn: 8 hướng đều Thiếu dữ liệu')
    good(await ev(STATE) == s0, 'đọc báo cáo, xem vòng quay: dự án y nguyên')
    # ---- hiệu chuẩn bằng nút tự căn, chưa xác nhận khớp
    await ev("T.auto(T.a)"); R = await ev("rcReport(T.g(T.a))"); good(all(r['status'] in ('check', 'missing') and any(q['code'] == 'GUESSED' for q in r['issues']) for r in R['rows']), 'khớp do app đoán: chưa cho Đạt'); good(await ev("rcReport(T.g(T.b)).rows.slice(0,5).every(r=>r.scale===null)"), 'nhân vật thứ hai không bị hiệu chuẩn theo')
    await ev("T.confirm(T.a)"); await ev("T.auto(T.a)"); await ev("histFlush()"); R = await ev("rcReport(T.g(T.a))"); by = {r['angle']: r for r in R['rows']}
    good(all(by[a]['status'] == 'ok' for a in (0, 45, 90, 180)), f"đủ mốc: Đạt {[(a, r['status'], [q['code'] for q in r['issues']]) for a, r in by.items()]}")
    good(all(abs(r['ground']['errorPx720']) <= 2 and abs(r['height']['errorPct']) <= 1 and abs(r['center']['errorPx720']) <= 2 for r in by.values()), 'số đo trong ngưỡng: đất ≤ 2 px, cao ≤ 1%')
    good([by[a]['mirroredFrom'] for a in (225, 270, 315)] == [135, 90, 45] and all(any(q['code'] == 'MIRRORED' for q in by[a]['issues']) for a in (225, 270, 315)), 'ghi rõ hướng nào đang dùng hình lật')
    # ---- đo lại từ điểm ảnh, không dùng số của app
    M = {m: {a: img(await ev("([m,a])=>T.shot(T.a,a,{mode:m})", [m, a])) for a in range(0, 360, 45)} for m in ('before', 'after')}
    P = {m: {a: (rows_of(i, SKIN)[0], rows_of(i, SHOE)[1]) for a, i in v.items()} for m, v in M.items()}; HT = {m: [q[1] - q[0] for q in v.values()] for m, v in P.items()}; GR = {m: [q[1] for q in v.values()] for m, v in P.items()}
    good(max(GR['after']) - min(GR['after']) <= 2, f"sau: 8 hướng đứng trên cùng mặt đất {GR['after']}"); good((max(HT['after']) - min(HT['after'])) / max(HT['after']) <= .01, f"sau: 8 hướng cao bằng nhau từ chân tới đỉnh sọ, tóc búi và kiếm không làm sai {HT['after']}")
    good((max(HT['before']) - min(HT['before'])) / max(HT['before']) > .05, f"trước: cao thấp khác nhau {HT['before']}")
    rt = await ev("rcReport(T.g(T.a)).rows.map(r=>r.height.beforeErrorPct)"); px = [(h / HT['before'][1] - 1) * 100 for h in HT['before']]; good(all(abs(a - c) < 1.2 for a, c in zip(rt, px)), f'số "trước" trong báo cáo đúng với điểm ảnh {rt} {[round(v, 1) for v in px]}')
    a, m = M['after'][90], M['after'][270]; diff = sum(ImageChops.difference(a, m.transpose(Image.FLIP_LEFT_RIGHT)).convert('L').histogram()[40:]); good(diff < a.width * a.height * .003, f'270° là 90° soi gương quanh trục giữa ({diff} điểm lệch)')
    ratio = await ev("(()=>{const r=T.g(T.a).find(q=>q.vw.k==='sideR'),m=rcTurnMat(r,T.g(T.a),'after');return m[0]/m[3]})()"); good(abs(ratio - 1) < 1e-9, 'cỡ đều 2 chiều, không méo'); good(await ev("T.shot(T.a,45,{bones:true})") != await ev("T.shot(T.a,45,{})") != await ev("T.shot(T.a,45,{anchors:true})"), 'hiện xương, hiện điểm neo')
    # ---- từng loại sai: báo đúng loại, đúng số
    r = await ev("T.row(T.a,45,T.cal(T.a.q34R,c=>{c.d={x:0,y:10};}))"); good(r['status'] == 'check' and abs(r['ground']['errorPx720'] - 10) < .1 and any(q['code'] == 'GROUND_OFF' for q in r['issues']), 'chân lệch 10 px: Cần kiểm tra')
    r = await ev("T.row(T.a,90,T.cal(T.a.sideR,c=>{c.s*=1.05;}))"); good(r['status'] == 'check' and abs(r['height']['errorPct'] - 5) < .2 and any(q['code'] == 'HEIGHT_OFF' for q in r['issues']), 'cỡ sai 5%: Cần kiểm tra')
    big = "T.cal(T.a.sideR,c=>{c.d={x:60,y:0};})"; r, l = await ev(f"T.row(T.a,90,{big})"), await ev(f"T.row(T.a,270,{big})"); good(r['center']['errorPx'] == 60 == -l['center']['errorPx'] and 'phải' in str(r['issues']) and 'trái 60' in str(l['issues']), 'tâm lệch: hình lật thì lệch sang phía kia')
    r = await ev("T.row(T.a,0,T.cal(T.a.front,(c,r)=>{c.map=rjOf(r);delete c.map.joints.kneeL;delete c.map.anchors.gripR;}))"); good(r['status'] == 'missing' and r['missingJoints'] == ['kneeL'] and r['missingAnchors'] == ['gripR'], 'thiếu khớp và điểm neo: Thiếu dữ liệu, nêu tên')
    r = await ev("T.row(T.a,0,T.cal(T.a.front,(c,r)=>{c.map=rjOf(r);c.map.joints.kneeL={partId:'mat',type:'pivot',source:'manual'};}))"); good(r['status'] == 'error' and r['lostLinks'][0]['jointId'] == 'kneeL', 'mảnh không còn: Lỗi')
    r = await ev("T.row(T.a,0,T.cal(T.a.front,(c,r)=>{c.map=rjOf(r);c.map.joints.kneeL={...c.map.joints.kneeL,partId:T.part(T.a.back,'Ống chân trái').id};}))"); good(r['status'] == 'error' and r['lostLinks'][0]['code'] == 'PART_OTHER_VIEW', 'khớp trỏ sang góc khác: Lỗi')
    r = await ev("T.row(T.a,135,T.cal(T.a.rearR,(c,r)=>{c.map=rjOf(r);c.map.rest=rjRestMake(r,c.map,null);c.map.rest.pose[T.part(r.id,'Cẳng tay phải').id]={r:754.57};}))"); q = r['abnormalRotations']; good(len(q) == 1 and abs(q[0]['base'] - 34.57) < 1e-6 and q[0]['turns'] == 2 and any(i['code'] == 'ABNORMAL_ROTATION' for i in r['issues']) and r['status'] != 'ok', '754,57° trong tư thế nghỉ: cảnh báo, hướng thật 34,57°')
    r = await ev("T.row(T.a,135,T.cal(T.a.rearR,(c,r)=>{c.map=rjOf(r);for(const k of ['wristL','handL'])c.map.joints[k]={type:'hidden',source:'manual'};delete c.map.anchors.gripL;}))"); good('wristL' in r['hiddenJoints'] and not r['missingJoints'] and not r['missingAnchors'] and r['status'] == 'ok', f"tay bị che đã đánh dấu: không tính là thiếu {r['issues']}")
    rb = await ev("rcReport(T.g(T.b)).rows.slice(5)"); good(all(x['status'] == 'missing' and x['issues'][0]['code'] == 'NO_VIEW' and 'lật ngang' in x['issues'][0]['text'] and 'height' not in x for x in rb), 'hướng không có hình: Thiếu dữ liệu, chỉ cách bật lật ngang')
    good(await ev("T.art()") == art, 'hình gốc, khớp, thứ tự mảnh không đổi một điểm nào'); s = await ev(STATE); await ev("(()=>{for(const m of ['before','after']) for(let a=0;a<360;a+=45){T.shot(T.a,a,{mode:m,bones:true,anchors:true});T.shot(T.b,a,{mode:m});} rcTurnSheet(T.g(T.a)); rcReportText(rcReport(T.g(T.a)));})()"); good(await ev(STATE) == s, 'vẽ mọi hướng, xuất báo cáo: dự án và lịch sử hoàn tác y nguyên')
    for md in ('before', 'after'): open(f'rig_r25_8_huong_{md}.png', 'wb').write(base64.b64decode((await ev("m=>rcTurnSheet(T.g(T.a),{mode:m,bones:m==='after'}).toDataURL()", md)).split(',')[1]))
    good(not errs, f'không có lỗi JavaScript {errs}'); await ctx.close(); return errs

async def ui(b, vw, vh, w, h, tag):
    ctx, pg, errs = await page(b, vw, vh, w, h); ev = pg.evaluate
    def good(c, m): ok(c, f'[{tag}] {m}')
    await ev("T.confirm(T.a)"); await ev("T.auto(T.a)"); await pg.wait_for_timeout(500); s0 = await ev(STATE)
    async def fits(what):
        r = await ev("(()=>{const d=[...document.querySelectorAll('.ov')].pop().querySelector('.dlg'), v=e=>e.offsetParent; return {small:[...d.querySelectorAll('button,summary,input')].filter(v).filter(e=>{const r=e.getBoundingClientRect();return r.height<43.5||r.width<43.5;}).map(e=>e.id||e.textContent.slice(0,20)), over:d.scrollWidth-d.clientWidth};})()"); good(not r['small'] and r['over'] <= 1, f'{what}: nút ≥ 44 px, không tràn ngang {r}')
    pic = lambda: ev("document.querySelector('[data-rcpane=after] canvas').toDataURL()")
    await ev("void rcTurnOpen(T.g(T.a)[0].vw.g,{angle:45})"); await pg.wait_for_selector('.rcDlg'); await pg.wait_for_timeout(250); await fits('xoay thử'); good(await pg.inner_text('#rcAngV') == '45°' and 'Đạt' in await pg.inner_text('#rcNow') and await pg.locator('.rcPanes canvas:visible').count() == 2, 'mở ở 45°, thấy trước và sau cạnh nhau'); await pg.keyboard.press('ArrowRight'); good(await ev('S.cur') == 0, 'phím mũi tên lúc mở bảng không đổi frame phía sau')
    good(await ev("(()=>{const c=document.querySelector('[data-rcpane=after] canvas').getBoundingClientRect();return [[.5,.1],[.5,.5],[.5,.95],[.1,.5],[.9,.5]].every(([x,y])=>document.elementFromPoint(c.left+c.width*x,c.top+c.height*y)?.tagName==='CANVAS')&&c.height>=150})()"), 'không có gì che nhân vật'); await pg.screenshot(path=f'rig_r25_xoay_{tag}.png')
    p45 = await pic(); await pg.touchscreen.tap(*await ev("(()=>{const r=document.querySelector('[data-rca=\"270\"]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")); good(await pg.inner_text('#rcAngV') == '270°' and 'lật của góc 90°' in await pg.inner_text('#rcNow') and await pic() != p45, 'chạm 270°: ghi rõ hình lật của góc 90°')
    await pg.click('#rcNext'); await pg.click('#rcNext'); good(await pg.inner_text('#rcAngV') == '0°', 'tới từng góc, qua 315° về 0°'); await pg.click('#rcPrev'); good(await pg.inner_text('#rcAngV') == '315°', 'lùi qua 0°')
    await pg.locator('#rcAng').focus(); await pg.keyboard.press('Home'); await pg.keyboard.press('ArrowRight'); good(await pg.inner_text('#rcAngV') == '45°' and await pic() == p45, 'thanh trượt góc: hình 45° y như lúc đầu')
    # quay: tốc độ, dừng, đảo chiều
    await pg.locator('#rcSec').focus(); await pg.keyboard.press('End'); good('1 giây' in await pg.inner_text('#rcSecV'), 'kéo tốc độ tới nhanh nhất')
    n0 = await ev("RCT.n"); await pg.click('#rcPlay'); await pg.wait_for_function(f"RCT.n>={n0}+9"); await pg.click('#rcPlay'); n1 = await ev("RCT.n"); await pg.wait_for_timeout(400); good(await ev("RCT.n") == n1 and 'Quay' in await pg.inner_text('#rcPlay'), 'quay qua hơn 1 vòng rồi dừng hẳn')
    await pg.click('#rcDir'); await pg.click('#rcPlay'); await pg.wait_for_function(f"RCT.n<={n1}-3"); await pg.click('#rcPlay'); good(True, 'đảo chiều quay')
    # 100 vòng: hình không trôi đi
    await ev("(()=>{const ov=document.querySelector('.rcDlg').closest('.ov'); RCT.n=1; for(let i=0;i<800;i++){RCT.n+=1; if(i%100===99) RCT.shots.clear(); rcTurnDraw(ov);} })()"); good(await pic() == p45, 'sau 100 vòng, hình 45° trùng từng điểm ảnh')
    await pg.click('#rcBones'); a = await pic(); await pg.click('#rcAnch'); c = await pic(); good(len({p45, a, c}) == 3, 'bật xương, bật điểm neo'); await pg.click('[data-rcm=after]'); good(await pg.locator('.rcPanes canvas:visible').count() == 1, 'chỉ xem hình sau'); await pg.wait_for_timeout(100); await pg.screenshot(path=f'rig_r25_xuong_{tag}.png'); await pg.click('[data-rcm=before]'); good('Trước' in await pg.locator('.rcPanes figcaption:visible').inner_text(), 'chỉ xem hình trước')
    async with pg.expect_download() as d: await pg.click('text=Lưu ảnh 8 hướng')
    good((await d.value).suggested_filename.endswith('8-huong.png') and await pg.locator('.rcDlg').count() == 1, 'lưu bảng ảnh 8 hướng')
    # báo cáo mở từ bảng, đóng thì quay lại đúng góc đang xem
    await pg.click('.rcDlg >> text=📊 Báo cáo'); await pg.wait_for_selector('.rcRpDlg'); await pg.wait_for_timeout(150); await fits('báo cáo'); await pg.keyboard.press('ArrowRight'); good(await ev('S.cur') == 0, 'phím mũi tên lúc xem báo cáo không đổi frame'); good(await pg.locator('[data-rcr]').count() == 8 and await pg.locator('[data-rcr][data-status=ok]').count() >= 4, 'báo cáo 8 hướng'); await pg.click('[data-rcr="270"] summary'); good('lật ngang từ góc 90°' in await pg.locator('[data-rcr="270"] table').inner_text(), 'mở chi tiết 1 hướng'); await pg.screenshot(path=f'rig_r25_bao_cao_{tag}.png')
    async with pg.expect_download() as d: await pg.click('text=Lưu báo cáo')
    t = open(await (await d.value).path(), encoding='utf-8').read(); good('BÁO CÁO HIỆU CHUẨN: Tiểu Đệ' in t and 'Sai lệch mặt đất' in t and t.count('Hệ số cỡ') == 8, 'lưu báo cáo thành file chữ')
    await pg.click('.rcRpDlg .btns >> text=Đóng'); await pg.wait_for_selector('.rcDlg'); good(await pg.inner_text('#rcAngV') == '45°', 'đóng báo cáo: về lại góc đang xem')
    await pg.click('#rcPlay'); await pg.keyboard.press('Escape'); await pg.wait_for_selector('.rcDlg', state='detached'); await pg.wait_for_timeout(300); s1 = await ev(STATE); good(await ev("RCT===null") and s1 == s0, f'{khac(s0, s1)}đóng lúc đang quay: đồng hồ tắt; frame, camera, keyframe, lịch sử hoàn tác y nguyên')
    # nhân vật không cho lật: hướng thiếu ghi rõ
    await ev("void rcTurnOpen(T.g(T.b)[0].vw.g,{angle:225})"); await pg.wait_for_selector('.rcDlg'); await pg.wait_for_timeout(150); good('Chưa có hình' in await pg.inner_text('#rcNow') and 'Thiếu dữ liệu' in await pg.inner_text('#rcNow'), 'hướng thiếu: báo thiếu'); await pg.screenshot(path=f'rig_r25_thieu_{tag}.png'); await pg.keyboard.press('Escape')
    good(not errs, f'không có lỗi JavaScript {errs}'); await ctx.close(); return errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        r = await asyncio.gather(data(b), ui(b, 1180, 820, 1280, 720, 'ngang'), ui(b, 820, 1180, 720, 1280, 'doc')); print('ERR', sum(r, [])); await b.close()
asyncio.run(main()); srv.kill()

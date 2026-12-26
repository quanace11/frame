# Ba nhân vật tạm bằng PNG nhiều mảnh (thiết kế gốc, vẽ bằng code) cho test_tu_chon_phan_ung.py: Hắc Phong, Lão ngồi, Tiểu Bạch.
# Mỗi mảnh = 1 PNG trong suốt cỡ cả khung 1280 × 720, đúng chỗ của nó trong cảnh, tên file nói bộ phận. File đầu = lớp sau cùng.
import os
from PIL import Image, ImageDraw
W, H, K = 1280, 720, 2
INK, SKIN = (38, 32, 34, 255), (241, 203, 165, 255)

def _save(d, name, fn):
    im = Image.new('RGBA', (W * K, H * K), (0, 0, 0, 0)); g = ImageDraw.Draw(im); fn(g); p = os.path.join(d, name + '.png'); im.resize((W, H), Image.LANCZOS).save(p); return p
def _s(v): return [tuple(c * K for c in q) for q in v]
def _line(g, pts, w, c): g.line(_s(pts), fill=c, width=int(w * K), joint='curve'); [g.ellipse([(x - w / 2) * K, (y - w / 2) * K, (x + w / 2) * K, (y + w / 2) * K], fill=c) for x, y in (pts[0], pts[-1])]
def _limb(pts, w, c, end=None):
    def fn(g):
        _line(g, pts, w + 7, INK); _line(g, pts, w, c)
        if end: x, y, r, col = end; g.ellipse([(x - r - 3) * K, (y - r - 3) * K, (x + r + 3) * K, (y + r + 3) * K], fill=INK); g.ellipse([(x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K], fill=col)
    return fn
def _poly(pts, c): return lambda g: (g.polygon(_s(pts), fill=c), g.line(_s(pts + pts[:2]), fill=INK, width=4 * K, joint='curve'))
def _dot(g, x, y, r, c): g.ellipse([(x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K], fill=c)
def _head(x, y, r, face): return lambda g: (_dot(g, x, y, r + 3, INK), _dot(g, x, y, r, SKIN), face(g))

def hac_phong(d):   # áo đen, búi tóc, nhìn sang phải, đang vung tay
    robe, dark = (62, 58, 78, 255), (44, 42, 58, 255)
    def face(g):
        g.pieslice([497 * K, 303 * K, 587 * K, 393 * K], 150, 335, fill=INK); _dot(g, 528, 300, 15, INK); _dot(g, 563, 352, 5, INK); _line(g, [(551, 340), (573, 343)], 5, INK); _line(g, [(556, 374), (574, 371)], 4, INK)
    return [_save(d, *q) for q in (('01 tay-trai', _limb([(520, 420), (478, 450)], 24, dark)), ('02 cang tay trai', _limb([(478, 450), (505, 485)], 20, dark, (511, 492, 11, SKIN))),
        ('03 dui trai', _limb([(525, 520), (495, 575)], 32, dark)), ('04 ong chan trai', _limb([(495, 575), (478, 622)], 25, dark, (484, 628, 14, INK))), ('05 dui phai', _limb([(558, 520), (596, 570)], 32, dark)), ('06 ong chan phai', _limb([(596, 570), (600, 622)], 25, dark, (608, 628, 14, INK))),
        ('07 than', _poly([(508, 402), (578, 402), (584, 530), (500, 530)], robe)), ('08 dau', _head(542, 348, 42, face)), ('09 tay-phai', _limb([(568, 420), (612, 398)], 25, robe)), ('10 cang tay phai', _limb([(612, 398), (654, 380)], 21, robe, (662, 377, 12, SKIN))))]

def lao(d):   # ngồi xếp bằng, râu trắng, giơ một ngón tay, nhìn sang trái
    robe, white = (150, 168, 150, 255), (244, 242, 236, 255)
    def face(g):
        g.polygon(_s([(778, 402), (846, 402), (822, 482), (800, 476)]), fill=INK); g.polygon(_s([(783, 404), (841, 404), (820, 474), (802, 469)]), fill=white); _line(g, [(786, 388), (800, 388)], 4, INK); _line(g, [(818, 388), (832, 388)], 4, INK); _line(g, [(784, 376), (802, 372)], 6, white); _line(g, [(816, 372), (834, 376)], 6, white)
    def finger(g): _limb([(752, 470), (722, 446)], 21, robe, (714, 438, 13, SKIN))(g); _line(g, [(712, 434), (700, 404)], 13, INK); _line(g, [(712, 434), (700, 404)], 7, SKIN)
    return [_save(d, *q) for q in (('01 tay-trai', _limb([(850, 480), (872, 540)], 25, robe)), ('02 cang tay trai', _limb([(872, 540), (838, 580)], 21, robe, (832, 584, 12, SKIN))), ('03 chan xep bang', _poly([(728, 628), (742, 590), (800, 574), (870, 576), (914, 600), (918, 630), (870, 640), (770, 640)], (128, 146, 130, 255))),
        ('04 than', _poly([(776, 446), (852, 446), (878, 600), (758, 600)], robe)), ('05 dau', _head(812, 392, 44, face)), ('06 tay-phai', _limb([(784, 474), (752, 470)], 25, robe)), ('07 cang tay phai', finger))]

def tieu_bach(d):   # nhỏ, áo trắng xanh, đứng sau vai lão
    robe, hair = (226, 236, 246, 255), (92, 70, 58, 255)
    def face(g):
        g.pieslice([888 * K, 420 * K, 978 * K, 510 * K], 180, 360, fill=hair); _dot(g, 916, 414, 13, hair); _dot(g, 950, 414, 13, hair); [(_dot(g, x, 474, 10, (255, 255, 255, 255)), _dot(g, x - 2, 474, 6, INK)) for x in (916, 946)]; _line(g, [(924, 494), (936, 494)], 4, INK)
    return [_save(d, *q) for q in (('01 chan trai', _limb([(918, 590), (914, 628)], 20, (120, 140, 170, 255))), ('02 chan phai', _limb([(948, 590), (952, 628)], 20, (120, 140, 170, 255))), ('03 tay-trai', _limb([(908, 530), (890, 566)], 17, robe, (888, 572, 8, SKIN))),
        ('04 than', _poly([(906, 510), (960, 510), (966, 602), (900, 602)], robe)), ('05 tay-phai', _limb([(958, 530), (976, 566)], 17, robe, (978, 572, 8, SKIN))), ('06 dau', _head(932, 466, 45, face)))]

def make(out):
    r = {}
    for k, fn in (('hac', hac_phong), ('bach', tieu_bach), ('lao', lao)):
        d = os.path.join(out, k); os.makedirs(d, exist_ok=True); r[k] = fn(d)
    return r

# nạp 3 nhân vật qua đúng đường 📥 Nhập nhiều lớp, trả {hac, bach, lao} = id mảnh gốc; mỗi mảnh ở đúng chỗ như trong PNG
async def load(pg, files):
    ids = {}
    for k, name in (('hac', 'Hắc Phong (tạm)'), ('bach', 'Tiểu Bạch (tạm)'), ('lao', 'Lão (tạm)')):
        await pg.set_input_files('#imgFile', files[k]); await pg.wait_for_selector('.ml-row'); await pg.evaluate("n=>{ML.name=n;}", name); await pg.click('.ov:last-child .btns >> text=✓ Thêm vào frame'); await pg.wait_for_function("n=>S.pp&&S.pp.parts.some(p=>p.lname===n)", arg=name); await pg.wait_for_timeout(300)
        ids[k] = await pg.evaluate("n=>S.pp.parts.find(p=>p.lname===n).id", name)
    await pg.evaluate("""ids=>{const f=curFrame(), want={hac:[508-1.75,402-1.75],bach:[906-1.75,510-1.75],lao:[776-1.75,446-1.75]};   // góc trên trái của thân trong PNG
      for(const k in ids){const p=ppPart(ids[k]), q=ppQ(f,p.id), x=Math.min(...{hac:[500,508],bach:[900,906],lao:[758,776]}[k])-2, y=want[k][1]; q.dx=x-p.ox-(k==='hac'?130:0); q.dy=y-p.oy;} 
      f.ver++; histFlush();}   // Hắc Phong lùi 130 px cho kiếm vừa tới ngón tay""", ids)
    return ids
# cảnh: 8 hình, Hắc Phong giơ kiếm rồi bổ xuống ở hình 3, đúng ngón tay lão; ai cũng là nhân vật ghép 1 góc
STAGE = """async(ids)=>{
  const hac=ids.hac, by=(r,k)=>lyrParts(r).find(p=>p.role===k).id; S.cur=0; const sw=await prAdd('sword'); await prHold(sw.id,by(hac,'foreR')); sw.lname='Kiếm (tạm)';
  const add=[]; for(let i=0;i<7;i++) add.push(frameCopyOf(curFrame(),true)); insertFrames(1,add); S.frames.forEach((f,i)=>{f.dur=i===3?1500:500; ppRoots().forEach(r=>ppLayerSetKey(f,r.id,true)); ppLayerSetEase(f,hac,i===1?'in':'hold');});
  S.frames.forEach((f,i)=>{ppApplyAbs(f, i<2?{armR:-75,foreR:-20}:{armR:-40,foreR:78}, hac); f.ver++;}); hnAfter(); histFlush(); await selectFrame(0); return sw.id; }"""

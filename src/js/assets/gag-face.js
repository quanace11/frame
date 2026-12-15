/* ===== 😜 Biểu cảm hài (xưởng: biểu cảm hài) =====
   1 chạm = 1 phản ứng kiểu hoạt hình trên đầu nhân vật đang chọn: các hình của Kho → 💦 Hiệu ứng (giọt mồ hôi, gân giận,
   má hồng, nước mắt, dấu ! ?, tim, bóng đèn, sao choáng, Zzz, khói giận) + `gloom` sọc tối (thêm ở đây, vẽ bằng code) đặt
   đúng chỗ trên đầu theo `GF_PRESETS` (toạ độ 0..1 theo khung hình mảnh Đầu ở frame này, `gfHeadBox`; không có mảnh Đầu thì
   35% trên của layer). Ghép thành MỘT ảnh = 1 layer mới (`gfApply`, 1 bước `ppSnapStep`): đặt trước mọi layer, 🎯 gắn chặt
   vào mảnh Đầu (`tgLink` 'both', attach.js) nên đi theo đầu, chỉ hiện từ frame này trong `o.sec` giây (`lip.off` các frame
   khác), kèm tiếng (`S.audio.sfx`). Nút #gfBtn (tab Tạo frame, cạnh 🤪) / Menu → Nhân vật / / Tìm → `gfDialog`. */
ASSET_CATS.fx.items.gloom = ['Sọc tối (sốc)', x => {
  const g = x.createLinearGradient(0, 30, 0, 170); g.addColorStop(0, 'rgba(60,40,140,0.75)'); g.addColorStop(1, 'rgba(60,40,140,0)');
  x.strokeStyle = g; x.lineCap = 'round';
  [[40, 9], [62, 7], [84, 9], [106, 7], [128, 9], [150, 7]].forEach(([cx, w], i) => { x.lineWidth = w; x.beginPath(); x.moveTo(cx + 4, 34); x.lineTo(cx + 4, 120 + (i % 2) * 30); x.stroke(); });
}];
// [tên, [[hình, x, y, cỡ (× bề ngang đầu)]], tiếng]
const GF_PRESETS = {
  shock: ['😱 Sốc', [['gloom', 0.5, 0.2, 0.75], ['excl', 0.98, -0.18, 0.38]], 'boing'],
  angry: ['💢 Tức', [['vein', 0.2, 0.14, 0.32], ['puff', 0.5, -0.28, 1.0]], 'roar'],
  shy: ['😳 Ngượng', [['blush', 0.5, 0.62, 0.9], ['sweat', 0.9, 0.22, 0.26]], 'crickets'],
  love: ['😍 Mê', [['heart', 0.15, -0.22, 0.26], ['heart', 0.5, -0.38, 0.32], ['heart', 0.85, -0.22, 0.26]], 'ting'],
  confused: ['❓ Ngơ ngác', [['quest', 0.95, -0.22, 0.38]], 'boing'],
  cry: ['😭 Khóc', [['tears', 0.5, 0.62, 0.8]], 'wahwah'],
  idea: ['💡 Nảy ý', [['bulb', 0.5, -0.42, 0.5]], 'ting'],
  dizzy: ['😵 Choáng', [['stars', 0.5, -0.05, 1.25]], 'swirl'],
  sleepy: ['😴 Buồn ngủ', [['zzz', 1.0, -0.2, 0.5]], ''],
  sweat: ['😅 Toát mồ hôi', [['sweat', 0.92, 0.18, 0.26], ['sweat', 0.06, 0.32, 0.2]], 'crickets']
};
let gfOpt = (() => { try { return { k: 'shock', sec: 1, snd: true, ...JSON.parse(localStorage.getItem('fs-gagface') || '{}') }; } catch (e) { return { k: 'shock', sec: 1, snd: true }; } })();
// mảnh để gắn vào + khung (toạ độ khung) của đầu ở frame f
function gfHeadBox(f, rid) {
  const head = S.pp.parts.find(p => ppCharOf(p) === rid && p.role === 'head' && p.id !== rid), part = head || ppPart(rid);
  const pose = ppPoseFor(f), M = ppMats(pose)[part.id]; if (!M || !part.c) return null;
  const im = ppImg(part, pose && pose[part.id]); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const P = mApply(M, im.x + a * im.c.width, im.y + b * im.c.height); x0 = Math.min(x0, P.x); y0 = Math.min(y0, P.y); x1 = Math.max(x1, P.x); y1 = Math.max(y1, P.y); }
  if (!head) y1 = y0 + (y1 - y0) * 0.35;
  return { part, x0, y0, w: x1 - x0, h: y1 - y0 };
}
// ghép các hình của 1 kiểu thành 1 ảnh, toạ độ khung → {c, ox, oy}
function gfCompose(K, hb) {
  const C = ASSET_CATS.fx, spots = K[1].map(([key, px, py, s]) => { const w = s * hb.w; return { key, w, cx: hb.x0 + px * hb.w, cy: hb.y0 + py * hb.h }; });
  const x0 = Math.floor(Math.min(...spots.map(s => s.cx - s.w / 2))), y0 = Math.floor(Math.min(...spots.map(s => s.cy - s.w / 2)));
  const x1 = Math.ceil(Math.max(...spots.map(s => s.cx + s.w / 2))), y1 = Math.ceil(Math.max(...spots.map(s => s.cy + s.w / 2)));
  const c = makeCanvas(Math.max(1, x1 - x0), Math.max(1, y1 - y0)), x = c.getContext('2d');
  for (const s of spots) { if (!C.items[s.key]) continue; const im = assetRender('fx', s.key, s.w / C.w, { ...assetOpt, flip: false }); x.drawImage(im, s.cx - s.w / 2 - x0, s.cy - s.w / 2 - y0, s.w, s.w * im.height / im.width); }
  return { c, ox: x0, oy: y0 };
}
async function gfApply(rid, o) {
  const K = GF_PRESETS[o.k], r = ppPart(rid); if (!K || !r) return null;
  const f0 = curFrame(), hb = gfHeadBox(f0, rid); if (!hb) { toast('Nhân vật đang ẩn ở frame này'); return null; }
  const { c, ox, oy } = gfCompose(K, hb), at = S.cur, T = frameStartTimes();
  let end = at; while (end + 1 < S.frames.length && T[end + 1] - T[at] < (+o.sec || 1) - 1e-3) end++;
  let p = null;
  await ppSnapStep(async () => {
    p = { id: newId(), name: K[0], lname: K[0], role: '', parent: null, z: 0, ox, oy, px: ox + c.width / 2, py: oy + c.height / 2, c, alts: [] };
    await encodePart(p); ppPushChar([p]);
    tgLink(p, hb.part.id, 'both');
    S.frames.forEach((f, i) => { if (i < at || i > end) ppOffSet(f, p.id, 1); else ppOffSet(f, p.id, 0); });
    if (o.snd && K[2] && SFX[K[2]]) { S.audio = S.audio || {}; S.audio.sfx = [...(S.audio.sfx || []), { id: newId(), frameId: f0.id, kind: K[2], vol: 0.9 }]; }
  });
  ppSel = rid; S.showPP = true; lyrSync(true); fxSyncBar();
  gfOpt = { ...gfOpt, ...o }; try { localStorage.setItem('fs-gagface', JSON.stringify(gfOpt)); } catch (e) { /* no storage */ }
  toast(`${K[0]} trên đầu ${lyrName(r)} từ frame ${at + 1} tới ${end + 1} — layer "${K[0]}" ở 🗂 Layer, ↶ để bỏ`, 3500);
  return p;
}
async function gfDialog() {
  const rid = S.pp && ppSelChar(); if (!rid) { toast('Chọn nhân vật cần biểu cảm trước'); return; }
  const o = { ...gfOpt };
  const body = () => Object.entries(GF_PRESETS).map(([k, v]) => `<button class="chip small${k === o.k ? ' on' : ''}" data-gfk="${k}">${v[0]}</button>`).join('')
    + `<div class="mrow" style="gap:6px;margin-top:8px;align-items:center"><span class="lbl"><b>Hiện trong</b></span>${[0.5, 1, 2, 3].map(s => `<button class="chip small${s === +o.sec ? ' on' : ''}" data-gfs="${s}">${String(s).replace('.', ',')} giây</button>`).join('')}`
    + `<label class="lbl" style="margin-left:8px"><input type="checkbox" id="gfSnd"${o.snd ? ' checked' : ''}> 🔊 Kèm tiếng</label></div>`;
  const v = await modal({ title: `😜 Biểu cảm hài: ${escHtml(lyrName(ppPart(rid)))}`,
    html: `<p class="lbl" style="margin-top:0">Dấu hiệu kiểu truyện tranh hiện trên đầu từ frame ${S.cur + 1}, đi theo đầu khi nhân vật cử động. Là 1 layer riêng: dời / đổi cỡ / xoá ở 🗂 Layer.</p><div id="gfBox" class="mrow" style="flex-wrap:wrap;gap:6px">${body()}</div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Thêm', primary: true, value: true }],
    onOpen: ov => {
      const box = ov.querySelector('#gfBox'), wire = () => {
        box.querySelectorAll('[data-gfk]').forEach(b => b.addEventListener('click', () => { o.k = b.dataset.gfk; box.innerHTML = body(); wire(); }));
        box.querySelectorAll('[data-gfs]').forEach(b => b.addEventListener('click', () => { o.sec = +b.dataset.gfs; box.innerHTML = body(); wire(); }));
        box.querySelector('#gfSnd').addEventListener('change', e => { o.snd = e.target.checked; });
      };
      wire();
    } });
  if (v) await gfApply(rid, o);
}
$('#gfBtn').addEventListener('click', () => { void gfDialog(); });

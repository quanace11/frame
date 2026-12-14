/* ===== 📷 Chụp hình vẽ trên giấy =====
   Menu → Chèn → 📷 Chụp hình vẽ trên giấy (`paperPick`: ô chọn ảnh có `capture="environment"` = mở camera sau trên tablet) hoặc nút
   `#impPaper` trong hộp Nhập ảnh (ảnh đang mở). `paperDialog(img)`: ảnh + 4 chấm góc tờ giấy (`paperDetect` tự tìm: ảnh nhỏ ≤ 320 px, ngưỡng
   Otsu, loang vùng sáng từ giữa, góc = cực trị x±y; không ra thì lùi vào 5%), kéo chấm để chỉnh (kính lúp `paperLoupe` khi kéo), 🔄 Xoay
   90° (đổi thứ tự góc), thanh Sạch giấy, 👁 Xem kết quả. Nắn thẳng = phép chiếu phối cảnh tự viết (`paperHomo` giải 8×8, `paperWarp` lấy mẫu
   ngược song tuyến), cỡ ảnh ra = trung bình 2 cạnh đối, ≤ `PAPER_MAX`. `paperClean(img, k)` = chia cho nền giấy ước lượng (sáng nhất mỗi ô,
   làm mượt, nội suy) để mất bóng tay/đèn lệch, rồi đẩy gần trắng thành trắng hẳn; nét giữ màu. ✓ Tiếp tục → `openImport(canvas)` như
   ảnh thường (tách nét + màu, nhân vật ghép…). Không lưu gì vào dự án. */
const PAPER_MAX = 1800;
let paperOpt = { clean: 60 };
function paperPick() {
  if (playing) stopPlay();
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment'); inp.id = 'paperFile'; inp.hidden = true;
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; inp.remove(); if (!f) return;
    let bmp; try { bmp = await createImageBitmap(f); } catch (e) { toast('Không đọc được ảnh'); return; }
    paperDialog(paperFromBitmap(bmp));
  });
  document.body.append(inp); inp.click();
}
function paperFromBitmap(bmp, max = 2400) {
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = makeCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k)), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close(); return c;
}
// corners of the sheet: [tl, tr, br, bl] in image pixels
function paperDetect(img) {
  const W = img.width, H = img.height, k = Math.min(1, 320 / Math.max(W, H)), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
  const c = makeCanvas(w, h), x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h), hist = new Array(256).fill(0);
  for (let i = 0; i < w * h; i++) { const v = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) | 0; g[i] = v; hist[v]++; }
  // Otsu
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, th = 128; const n = w * h;
  for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; th = t; } }
  const inset = () => { const m = 0.05; return [{ x: W * m, y: H * m }, { x: W * (1 - m), y: H * m }, { x: W * (1 - m), y: H * (1 - m) }, { x: W * m, y: H * (1 - m) }]; };
  // brightest pixel near the middle as the seed
  let seed = -1, sv = -1; for (let y = Math.floor(h * 0.35); y < h * 0.65; y++) for (let xx = Math.floor(w * 0.35); xx < w * 0.65; xx++) { const i = y * w + xx; if (g[i] > sv) { sv = g[i]; seed = i; } }
  if (seed < 0 || g[seed] <= th) return inset();
  // fill the bright region; dark ink inside the sheet is closed by a small dilation of the bright mask first
  const br = new Uint8Array(n); for (let i = 0; i < n; i++) br[i] = g[i] > th ? 1 : 0;
  const m2 = br.slice(), R = 2; for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) { if (br[y * w + xx]) continue; let c2 = 0, t2 = 0; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const yy = y + dy, x2 = xx + dx; if (yy < 0 || x2 < 0 || yy >= h || x2 >= w) continue; t2++; c2 += br[yy * w + x2]; } if (c2 > t2 * 0.45) m2[y * w + xx] = 1; }
  const seen = new Uint8Array(n), st = [seed]; seen[seed] = 1; let area = 0, tl = null, tr = null, brc = null, bl = null;
  while (st.length) {
    const i = st.pop(), y = (i / w) | 0, xx = i % w; area++;
    if (!tl || xx + y < tl.x + tl.y) tl = { x: xx, y }; if (!brc || xx + y > brc.x + brc.y) brc = { x: xx, y };
    if (!tr || xx - y > tr.x - tr.y) tr = { x: xx, y }; if (!bl || xx - y < bl.x - bl.y) bl = { x: xx, y };
    for (const j of [i - 1, i + 1, i - w, i + w]) { if (j < 0 || j >= n || seen[j] || !m2[j] || (j === i - 1 && xx === 0) || (j === i + 1 && xx === w - 1)) continue; seen[j] = 1; st.push(j); }
  }
  if (area < n * 0.15) return inset();
  const s = p => ({ x: Math.min(W, Math.max(0, (p.x + 0.5) / k)), y: Math.min(H, Math.max(0, (p.y + 0.5) / k)) });
  return [s(tl), s(tr), s(brc), s(bl)];
}
// homography taking (u, v) in the w×h output to the quad q = [tl, tr, br, bl]
function paperHomo(q, w, h) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]], A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = src[i], { x, y } = q[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y);
  }
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    const d = A[c][c]; if (Math.abs(d) < 1e-12) return null;
    for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c] / d; if (!f) continue; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
  }
  return b.map((v, i) => v / A[i][i]);
}
function paperSize(q, max = PAPER_MAX) {
  const L = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  let w = (L(q[0], q[1]) + L(q[3], q[2])) / 2, h = (L(q[0], q[3]) + L(q[1], q[2])) / 2;
  const k = Math.min(1, max / Math.max(w, h)); return [Math.max(8, Math.round(w * k)), Math.max(8, Math.round(h * k))];
}
function paperWarp(img, q, max = PAPER_MAX) {
  const [w, h] = paperSize(q, max), H = paperHomo(q, w, h), out = makeCanvas(w, h);
  if (!H) return out;
  const sw = img.width, sh = img.height, s = img.getContext('2d').getImageData(0, 0, sw, sh).data, od = out.getContext('2d').createImageData(w, h), o = od.data;
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
    const uu = u + 0.5, vv = v + 0.5, z = H[6] * uu + H[7] * vv + 1, x = (H[0] * uu + H[1] * vv + H[2]) / z - 0.5, y = (H[3] * uu + H[4] * vv + H[5]) / z - 0.5;
    const x0 = Math.max(0, Math.min(sw - 1, Math.floor(x))), y0 = Math.max(0, Math.min(sh - 1, Math.floor(y))), x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1);
    const fx = Math.max(0, Math.min(1, x - x0)), fy = Math.max(0, Math.min(1, y - y0)), oi = (v * w + u) * 4;
    const a = (y0 * sw + x0) * 4, bq = (y0 * sw + x1) * 4, c = (y1 * sw + x0) * 4, d = (y1 * sw + x1) * 4;
    for (let ch = 0; ch < 3; ch++) o[oi + ch] = (s[a + ch] * (1 - fx) + s[bq + ch] * fx) * (1 - fy) + (s[c + ch] * (1 - fx) + s[d + ch] * fx) * fy;
    o[oi + 3] = 255;
  }
  out.getContext('2d').putImageData(od, 0, 0); return out;
}
// whiten the paper: divide by the estimated paper brightness (removes shadows), then push near-white to white. k 0..100
function paperClean(cv, k) {
  if (!(k > 0)) return cv;
  const w = cv.width, h = cv.height, out = makeCanvas(w, h), id = cv.getContext('2d').getImageData(0, 0, w, h), d = id.data, s = k / 100;
  const B = Math.max(8, Math.round(Math.min(w, h) / 30)), gw = Math.ceil(w / B), gh = Math.ceil(h / B);
  let g = new Float32Array(gw * gh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, L = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, j = ((y / B) | 0) * gw + ((x / B) | 0); if (L > g[j]) g[j] = L; }
  // blocks full of ink: take the 3×3 max, then smooth twice
  const mx = new Float32Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && xx >= 0 && yy < gh && xx < gw) m = Math.max(m, g[yy * gw + xx]); } mx[y * gw + x] = m; }
  g = mx;
  for (let it = 0; it < 2; it++) { const t = new Float32Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let a = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && xx >= 0 && yy < gh && xx < gw) { a += g[yy * gw + xx]; c++; } } t[y * gw + x] = a / c; } g = t; }
  const hi = 255 - 70 * s, mixN = Math.min(1, s * 1.6);
  for (let y = 0; y < h; y++) {
    const gy = Math.max(0, Math.min(gh - 1, (y + 0.5) / B - 0.5)), y0 = Math.floor(gy), y1 = Math.min(gh - 1, y0 + 1), fy = gy - y0;
    for (let x = 0; x < w; x++) {
      const gx = Math.max(0, Math.min(gw - 1, (x + 0.5) / B - 0.5)), x0 = Math.floor(gx), x1 = Math.min(gw - 1, x0 + 1), fx = gx - x0;
      const bg = Math.max(40, (g[y0 * gw + x0] * (1 - fx) + g[y0 * gw + x1] * fx) * (1 - fy) + (g[y1 * gw + x0] * (1 - fx) + g[y1 * gw + x1] * fx) * fy), i = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) { const v = d[i + ch], n = Math.min(255, v * 255 / bg), m = v + (n - v) * mixN; d[i + ch] = Math.min(255, m * 255 / hi); }
    }
  }
  out.getContext('2d').putImageData(id, 0, 0); return out;
}
function paperResult(img, q, clean, max = PAPER_MAX) { return paperClean(paperWarp(img, q, max), clean); }
function paperLoupe(ctx, img, p, sc, cw) {
  const R = 46, Z = 3, cx = p.x * sc < cw / 2 ? cw - R - 8 : R + 8, cy = R + 8;
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#222'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.drawImage(img, p.x - R / (sc * Z), p.y - R / (sc * Z), (2 * R) / (sc * Z), (2 * R) / (sc * Z), cx - R, cy - R, R * 2, R * 2);
  ctx.strokeStyle = '#ff3b9a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10); ctx.stroke();
  ctx.restore(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
}
async function paperDialog(img) {
  if (!img || !img.width) return;
  const P = { q: paperDetect(img), view: 'edit', drag: -1, prev: null, prevKey: '' };
  const sc = Math.min(1, 620 / Math.max(img.width, img.height));
  let cv, ctx, sl;
  const prevOf = () => { const key = JSON.stringify(P.q) + '|' + paperOpt.clean; if (P.prevKey !== key) { P.prev = paperResult(img, P.q, paperOpt.clean, 620); P.prevKey = key; } return P.prev; };
  const draw = () => {
    if (P.view === 'out') { const r = prevOf(); cv.width = r.width; cv.height = r.height; ctx.drawImage(r, 0, 0); return; }
    cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    const q = P.q.map(p => ({ x: p.x * sc, y: p.y * sc }));
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.rect(0, 0, cv.width, cv.height); ctx.moveTo(q[0].x, q[0].y); for (let i = 3; i >= 0; i--) ctx.lineTo(q[i].x, q[i].y); ctx.closePath(); ctx.fill('evenodd');
    ctx.strokeStyle = '#ff3b9a'; ctx.lineWidth = 2; ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    q.forEach((p, i) => { ctx.fillStyle = i === 0 ? '#ffd60a' : '#ff3b9a'; ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); });
    ctx.restore();
    if (P.drag >= 0) paperLoupe(ctx, img, P.q[P.drag], sc, cv.width);
  };
  const toImg = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * (cv.width / r.width) / sc, y: (e.clientY - r.top) * (cv.height / r.height) / sc }; };
  const v = await modal({ title: '📷 Hình vẽ trên giấy', dismissable: false, html: `<p class="lbl">Kéo 4 chấm vào 4 góc tờ giấy (chấm vàng = góc trên trái của hình). App nắn tờ giấy cho thẳng và làm trắng giấy, rồi mở bước Nhập ảnh như ảnh thường.</p>
    <div class="mrow"><button class="chip on" data-pav="edit">✋ Chỉnh 4 góc</button><button class="chip" data-pav="out">👁 Xem kết quả</button><button class="chip" id="paRot">🔄 Xoay 90°</button><button class="chip" id="paAuto">🪄 Tự tìm góc</button></div>
    <div class="paWrap"><canvas id="paCv"></canvas></div>
    <div class="row"><span>Sạch giấy (bỏ bóng, giấy trắng hẳn)</span><input type="range" id="paClean" min="0" max="100" value="${paperOpt.clean}"></div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Tiếp tục', value: 'go', primary: true }],
    onOpen: ov => {
      ov.querySelector('.dlg').classList.add('wide');
      cv = ov.querySelector('#paCv'); ctx = cv.getContext('2d'); sl = ov.querySelector('#paClean');
      const setView = k => { P.view = k; ov.querySelectorAll('[data-pav]').forEach(b => b.classList.toggle('on', b.dataset.pav === k)); draw(); };
      ov.querySelectorAll('[data-pav]').forEach(b => b.addEventListener('click', () => setView(b.dataset.pav)));
      ov.querySelector('#paRot').addEventListener('click', () => { P.q = [P.q[3], P.q[0], P.q[1], P.q[2]]; draw(); });
      ov.querySelector('#paAuto').addEventListener('click', () => { P.q = paperDetect(img); setView('edit'); });
      let t = 0; sl.addEventListener('input', () => { paperOpt.clean = +sl.value; clearTimeout(t); t = setTimeout(() => { if (P.view === 'out') draw(); }, 120); });
      cv.style.touchAction = 'none';
      cv.addEventListener('pointerdown', e => {
        if (P.view !== 'edit') return;
        const p = toImg(e), r = cv.getBoundingClientRect(), tol = 34 * (cv.width / r.width) / sc;
        let bi = -1, bd = 1e9; P.q.forEach((c, i) => { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; bi = i; } });
        if (bd > tol) return;
        P.drag = bi; P.off = { x: P.q[bi].x - p.x, y: P.q[bi].y - p.y }; cv.setPointerCapture(e.pointerId); e.preventDefault(); draw();
      });
      cv.addEventListener('pointermove', e => { if (P.drag < 0) return; const p = toImg(e); P.q[P.drag] = { x: Math.max(0, Math.min(img.width, p.x + P.off.x)), y: Math.max(0, Math.min(img.height, p.y + P.off.y)) }; draw(); });
      const up = () => { if (P.drag < 0) return; P.drag = -1; P.q = P.q.slice(); draw(); };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      draw();
    } });
  if (v !== 'go') return;
  const pm = progress('Đang nắn thẳng tờ giấy…'); await new Promise(r => setTimeout(r, 30));
  let out; try { out = paperResult(img, P.q, paperOpt.clean); } finally { pm.close(); }
  openImport(out);
}

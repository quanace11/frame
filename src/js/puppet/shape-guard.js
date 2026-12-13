/* ===== 🛡 Bảo vệ hình dạng (part A4 of the Võ Lâm roadmap) =====
   A piece can be protected so the face/head (or anything) stays on model, whatever tool touches it:
   p.pg = {k, w, d} (saved through ppPartMeta, travels into 🧍 Kho / 📋 hồ sơ / 📮 like any piece field):
   - k = most stretch/squash allowed (0 = none, 0.1 = 10 %…; missing = free). ppMats clamps the piece's own sx/sy
     (ppPgS): a child piece stays within 1 ± k; the root may still grow/shrink evenly (the character's size), only its
     width:height ratio is held. Poses are not rewritten, so lifting the protection gives the old look back.
   - w = not bent: 🫠 Uốn mềm cả người draws it (and its children: eyes, mouth on a head) rigidly, only moved/turned
     with the warp at its joint (bwDraw → ppPgRigidMat); 🫨 Rung 1 chỗ and 〰 Uốn mềm khớp skip it.
   - d = not painted over: ✎ Vẽ lại mảnh refuses it.
   Dialog 🛡 Bảo vệ hình (tab 🧩 Mảnh & hình) for the selected character; changes = new objects, undone by the auto undo. */
const PG_LIMS = [[null, 'Tự do'], [0, '0%'], [0.1, '10%'], [0.25, '25%'], [0.5, '50%']];
function ppPgS(p, q) {
  let sx = q.sx == null ? 1 : q.sx, sy = q.sy == null ? 1 : q.sy; const g = p.pg;
  if (!g || g.k == null) return [sx, sy];
  const k = Math.max(0, g.k), lo = Math.max(0.05, 1 - k), hi = 1 + k, cl = v => Math.sign(v || 1) * clamp(Math.abs(v), lo, hi);
  if (p.parent) return [cl(sx), cl(sy)];
  const gm = Math.sqrt(Math.abs(sx * sy)) || 1, r = clamp(Math.abs(sy / (sx || 1e-6)), 1 / hi, hi), sr = Math.sqrt(r);   // root: even size is free
  return [Math.sign(sx || 1) * gm / sr, Math.sign(sy || 1) * gm * sr];
}
// world matrix of a protected child: a stretch it inherits (body pulled tall) is pulled back toward the nearest
// turn + even size until its two scales differ by at most the limit; its joint stays where it was
function ppPgSv(m) { const E = (m[0] + m[3]) / 2, F = (m[0] - m[3]) / 2, G = (m[1] + m[2]) / 2, Hh = (m[1] - m[2]) / 2, Q = Math.hypot(E, Hh), R = Math.hypot(F, G); return (Q + R) / Math.max(1e-9, Math.abs(Q - R)); }
function ppPgWorld(p, m) {
  const k = Math.max(0, p.pg.k), lim = (1 + k) / Math.max(0.05, 1 - k) + 1e-6; if (ppPgSv(m) <= lim) return m;
  const det = m[0] * m[3] - m[1] * m[2], g = Math.sqrt(Math.abs(det)) || 1;
  let a, b, c, d;
  if (det >= 0) { const pp = (m[0] + m[3]) / 2, q = (m[1] - m[2]) / 2, s = g / (Math.hypot(pp, q) || 1); a = pp * s; b = q * s; c = -q * s; d = pp * s; }
  else { const pp = (m[0] - m[3]) / 2, q = (m[1] + m[2]) / 2, s = g / (Math.hypot(pp, q) || 1); a = pp * s; b = q * s; c = q * s; d = -pp * s; }
  const mix = t => [m[0] + (a - m[0]) * t, m[1] + (b - m[1]) * t, m[2] + (c - m[2]) * t, m[3] + (d - m[3]) * t];
  let lo = 0, hi = 1; if (k > 0) for (let n = 0; n < 14; n++) { const t = (lo + hi) / 2; if (ppPgSv(mix(t)) > lim) lo = t; else hi = t; }
  const L = mix(hi), pv = mApply(m, p.px, p.py);
  return [L[0], L[1], L[2], L[3], pv.x - L[0] * p.px - L[2] * p.py, pv.y - L[1] * p.px - L[3] * p.py];
}
// not bent: the piece itself or a piece it hangs from
function ppPgRigid(p) { let g = p, n = 0; while (g && n++ < 30) { if (g.pg && g.pg.w) return true; g = g.parent ? ppPart(g.parent) : null; } return false; }
const ppPgNoPaint = p => !!(p && p.pg && p.pg.d);
// the top protected piece of a rigid chain (head for eyes on a head)
function ppPgTop(p) { let top = null, g = p, n = 0; while (g && n++ < 30) { if (g.pg && g.pg.w) top = g; g = g.parent ? ppPart(g.parent) : null; } return top; }
// rigid follow of the pin warp: moved like its joint, turned like the bone pivot → tip (never stretched)
function ppPgRigidMat(top, M, warp) {
  const m = M[top.id]; if (!m) return null;
  const a = mApply(m, top.px, top.py), t = ppTipOf(top), b0 = mApply(m, t.x, t.y), L = Math.hypot(b0.x - a.x, b0.y - a.y);
  const b = L > 2 ? b0 : { x: a.x, y: a.y - 40 }, A = warp(a.x, a.y), B = warp(b.x, b.y);
  const th = Math.atan2(B.y - A.y, B.x - A.x) - Math.atan2(b.y - a.y, b.x - a.x);
  return mMul(mMul(mT(A.x, A.y), mR(th)), mT(-a.x, -a.y));
}
function pgSync() { const b = document.getElementById('pgBtn'); if (!b) return; const r = setRoot(), on = !!(r && charParts(r).some(q => q.pg)); b.classList.toggle('on', on); }
async function pgDialog(rid) {
  const root = ppPart(rid || (setRoot() || {}).id); if (!root) { toast('Chạm chọn nhân vật trước'); return; }
  const P = charParts(root).filter(q => q.c || q.dv), nm = q => setEsc(charBaseName(q.name) || q.role || 'Mảnh');
  const opt = q => PG_LIMS.map(([v, l]) => `<option value="${v == null ? '' : v}"${((q.pg && q.pg.k != null) ? q.pg.k : null) === v ? ' selected' : ''}>${l}</option>`).join('');
  const row = q => `<div class="pg-row" data-pid="${q.id}" style="display:grid;grid-template-columns:1fr auto auto auto;gap:6px;align-items:center"><span>${nm(q)}</span>
<select data-pk title="Co dãn tối đa" style="min-height:42px">${opt(q)}</select>
<label class="chip small" title="Không bị uốn / rung"><input type="checkbox" data-pw${q.pg && q.pg.w ? ' checked' : ''}> 🫠✕</label>
<label class="chip small" title="Không vẽ đè"><input type="checkbox" data-pd${q.pg && q.pg.d ? ' checked' : ''}> ✎✕</label></div>`;
  let out = null;
  await modal({ title: `🛡 Bảo vệ hình: ${setEsc(lyrName(root))}`,
    html: `<p class="lbl" style="margin-top:0">Mảnh được bảo vệ giữ đúng hình dù kéo khung, cử chỉ, uốn mềm hay rung. <b>Co dãn tối đa</b>: 0% = không méo (nhân vật vẫn to nhỏ đều được). <b>🫠✕</b> = không uốn/rung (mắt, miệng trên đầu đi theo đầu). <b>✎✕</b> = không cho vẽ đè. Bỏ bảo vệ thì hình như cũ.</p>
<div class="mrow" style="gap:6px"><button class="chip small" data-pgq="face">🛡 Bảo vệ mặt + đầu</button><button class="chip small" data-pgq="all">🛡 Cả người 10%</button><button class="chip small" data-pgq="none">Bỏ hết</button></div>
<div id="pgRows" style="display:flex;flex-direction:column;gap:4px;margin-top:8px">${P.map(row).join('')}</div>`,
    onOpen: ov => ov.querySelectorAll('[data-pgq]').forEach(b => b.addEventListener('click', () => {
      for (const r of ov.querySelectorAll('.pg-row')) {
        const q = ppPart(r.dataset.pid), face = setIsFace(q), k = b.dataset.pgq;
        const v = k === 'none' ? [null, false, false] : k === 'all' ? [face ? 0 : 0.1, face, face] : face ? [0, true, true] : [(q.pg && q.pg.k != null) ? q.pg.k : null, !!(q.pg && q.pg.w), !!(q.pg && q.pg.d)];
        r.querySelector('[data-pk]').value = v[0] == null ? '' : v[0]; r.querySelector('[data-pw]').checked = v[1]; r.querySelector('[data-pd]').checked = v[2];
      }
    })),
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Lưu', primary: true, action: () => {
      out = [...document.querySelectorAll('.ov:last-child .pg-row')].map(r => { const kv = r.querySelector('[data-pk]').value; return [r.dataset.pid, kv === '' ? null : +kv, r.querySelector('[data-pw]').checked, r.querySelector('[data-pd]').checked]; });
    } }] });
  if (!out) return;
  pgApply(out);
}
// rows = [[pieceId, k|null, w, d]]
function pgApply(rows) {
  let n = 0;
  for (const [id, k, w, d] of rows) {
    const q = ppPart(id); if (!q) continue;
    const g = {}; if (k != null) g.k = k; if (w) g.w = 1; if (d) g.d = 1;
    const was = JSON.stringify(q.pg || null), now = Object.keys(g).length ? g : null; if (JSON.stringify(now) === was) continue;
    q.pg = now; n++;
  }
  if (!n) return 0;
  S.frames.forEach(f => { f.ver++; queueThumbFor(f); }); scheduleSave(); ppSyncBar(); requestRender();
  const on = rows.filter(r => r[1] != null || r[2] || r[3]).length;
  toast(on ? `🛡 Đang bảo vệ ${on} mảnh. ↶ Hoàn tác nếu lỡ tay` : 'Đã bỏ bảo vệ hình', 2500);
  return n;
}
$('#pgBtn').addEventListener('click', () => pgDialog());

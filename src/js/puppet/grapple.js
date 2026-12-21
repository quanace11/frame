/* ===== 🤝 Biên đạo cận chiến: nắm, túm, kéo, giằng co (Frame VL H4) =====
   Khoá MỘT điểm của người A (bàn tay = đầu cẳng tay, hoặc đầu vũ khí đang cầm) vào MỘT điểm trên mảnh của người B (cổ tay, cổ áo,
   vai, thân, đầu, vũ khí) từ frame đang xem tới frame buông. Điểm trên B đo trong toạ độ mảnh B ở frame đầu nên đi theo B.
   GR_KINDS:
   - 'hold' ✊ Nắm theo: A với tay theo điểm trên B (IK 2 xương); B đi đâu tay A theo đó. Với không tới (xa quá tầm) thì B bị
     kéo lại phần còn thiếu, nên tay không bao giờ rời điểm nắm.
   - 'drag' 🫳 Kéo / đẩy: B bị A kéo đi (dời gốc B cho điểm nắm trùng tay A); tay A giữ đúng dáng của A.
   Sau frame buông: 'drag' giữ B ở chỗ bị kéo tới (mọi keyframe sau của B dời cùng một đoạn), rồi hai người chuyển động độc lập.
   grApply = 1 ppSnapStep; mọi frame trong đoạn là keyframe của cả 2 layer (ppRetween không chép đè). Kết quả GR_OUT = {err, ...}
   = sai lệch điểm nắm lớn nhất (px) để kiểm tra (≤ 3 px ở 720p). Không lưu gì thêm: tư thế đã ghi vào frame (undo, lưu, ZIP có sẵn). */
const GR_KINDS = { hold: '✊ Nắm theo (tay A bám theo B)', drag: '🫳 Kéo / đẩy (B bị kéo theo tay A)' };
// chỗ nắm trên người B: [tên, vai trò mảnh (theo thứ tự thử), điểm: tip | top | mid]
const GR_SPOTS = {
  wrist: ['Cổ tay', ['fore{s}', 'arm{s}'], 'tip'],
  arm: ['Cánh tay', ['arm{s}'], 'mid'],
  collar: ['Cổ áo', ['torso'], 'top'],
  chest: ['Ngực / thân', ['torso'], 'mid'],
  head: ['Đầu', ['head'], 'mid'],
  weapon: ['Vũ khí', ['@prop'], 'tip'],
};
let GR_OUT = null;
const GR_TOL = 3;
// bàn tay của A: đầu cẳng tay bên sd
function grHand(rid, sd) { return fcRole(rid, 'fore' + sd) || fcRole(rid, 'arm' + sd); }
// mảnh + điểm (toạ độ mảnh) của chỗ nắm trên B ở frame f
function grSpot(f, rid, spot, sd) {
  const g = GR_SPOTS[spot] || GR_SPOTS.wrist;
  let p = null;
  for (const r of g[1]) {
    if (r === '@prop') { p = grWeaponOf(rid, f); if (p) break; continue; }
    p = fcRole(rid, r.replace('{s}', sd)); if (p) break;
  }
  if (!p && spot === 'chest' || !p && spot === 'collar') p = ppPart(rid);
  if (!p) return null;
  const c = tgCenter(p), tip = ppTipOf(p);
  const pt = g[2] === 'tip' ? tip : g[2] === 'top' ? { x: c.x, y: p.oy + (p.c ? p.c.height * 0.12 : 0) } : c;
  return { p, pt };
}
// 🗡 đạo cụ đang cầm của người rid (layer gắn vào tay người đó ở frame đang xem)
function grWeaponOf(rid, f = curFrame(), hand = null) {
  const mine = new Set(hand ? [hand.id] : lyrParts(rid).filter(p => /^(fore|arm|hand)[LR]$/.test(p.role)).map(p => p.id));
  for (const r of ppRoots()) { if (r.id === rid || !r.prop) continue; const t = kcHolder(f, r.id); if (t && !t.bk && mine.has(t.id)) return r; }
  return null;
}
const grW = (f, p, pt) => mApply(ppMats(ppPoseFor0(f))[p.id], pt.x, pt.y);
// hand tip of A (or the far end of the weapon A holds when `wp`)
function grTipPt(f, hand, wp) { return wp ? grW(f, wp, ppTipOf(wp)) : grW(f, hand, ppTipOf(hand)); }
// o = {a, b, sd (tay A), bs (bên trên B), spot, k: hold|drag, n: số frame giữ (gồm frame đầu), wp: A dùng vũ khí đang cầm}
async function grApply(o) {
  const a = o.a, b = o.b, i0 = S.cur, hand = grHand(a, o.sd || 'R');
  if (a === b || !hand || !ppPart(b)) { toast('🤝 Người A cần cẳng tay (vai trò Cẳng tay), người B phải là layer khác'); return null; }
  const sp = grSpot(S.frames[i0], b, o.spot || 'wrist', o.bs || 'L'); if (!sp) { toast('🤝 Người B không có mảnh ở chỗ nắm này'); return null; }
  const wp = o.wp ? grWeaponOf(a, S.frames[i0], hand) : null, n = clamp(o.n | 0, 1, 240), k = o.k === 'drag' ? 'drag' : 'hold';
  const end = S.frames.findIndex((f, i) => i > i0 && f.scene);
  if (end >= 0 && i0 + n > end) { toast('🤝 Đoạn nắm vượt qua cảnh kế tiếp'); return null; }
  if (o.wp && !wp) { toast('🤝 Tay đã chọn không cầm vũ khí'); return null; }
  for (const f of S.frames.slice(i0, i0 + n)) {
    if ((wp && grWeaponOf(a, f, hand) !== wp) || (o.spot === 'weapon' && grWeaponOf(b, f) !== sp.p)) { toast('🤝 Vũ khí đổi tay giữa đoạn nắm'); return null; }
  }
  const face = Math.sign(fcX(S.frames[i0], b) - fcX(S.frames[i0], a)) || 1;
  const res = { k, a, b, hand: hand.id, part: sp.p.id, from: S.frames[i0].id, to: null, err: 0, errs: [], dragged: { x: 0, y: 0 } };
  await ppSnapStep(async () => {
    const added = [];
    while (S.frames.length < i0 + n) { await ensureLoaded(S.frames[S.frames.length - 1]); const g = frameCopyOf(S.frames[S.frames.length - 1], true); S.frames.push(g); added.push(g); }
    // ppRetween nội suy xuyên cảnh. Giữ các dáng tới key gần nhất ngoài đoạn bị ảnh hưởng.
    for (const rid of [a, b]) {
      if (end >= 0) for (let i = end; i < S.frames.length && !ppLayerKey(S.frames[i], rid); i++) ppLayerSetKey(S.frames[i], rid, true);
      if (end > i0 + n) ppLayerSetKey(S.frames[end - 1], rid, true);
      if (S.frames[i0].scene) for (let i = i0 - 1; i >= 0 && !ppLayerKey(S.frames[i], rid); i--) ppLayerSetKey(S.frames[i], rid, true);
    }
    // frame ngay trước đoạn nắm thành keyframe (giữ đúng dáng đang thấy) để chuyển động trước lúc nắm không bị đổi theo
    for (let i = S.frames[i0].scene ? i0 : Math.max(0, i0 - 1); i < i0 + n; i++) { const f = S.frames[i]; f.pp = ppClone(f.pp || {}); ppLayerSetKey(f, a, true); ppLayerSetKey(f, b, true); }
    let drag = { x: 0, y: 0 };
    for (let i = i0; i < i0 + n; i++) {
      const f = S.frames[i];
      if (k === 'drag') {
        if (Math.abs(drag.x) + Math.abs(drag.y) > 0) fcShift(f, b, drag.x, drag.y);   // chỗ bị kéo tới ở frame trước
        const H = grTipPt(f, hand, wp), T = grW(f, sp.p, sp.pt), dx = H.x - T.x, dy = H.y - T.y;
        fcShift(f, b, dx, dy); drag = { x: drag.x + dx, y: drag.y + dy };
      } else {
        const T = grW(f, sp.p, sp.pt), up = hand.parent && ppPart(hand.parent);
        for (let r = 0; r < 3; r++) {
          if (wp) for (let m = 0; m < 3; m++) ppIKDrag(hand, { x: T.x - (grTipPt(f, hand, wp).x - grW(f, hand, ppTipOf(hand)).x), y: T.y - (grTipPt(f, hand, wp).y - grW(f, hand, ppTipOf(hand)).y) }, f);
          else if (up && up.role === LOWER[hand.role]) fcIK(f, hand, T, face); else for (let m = 0; m < 3; m++) ppIKDrag(hand, T, f);
        }
        const H = grTipPt(f, hand, wp), T2 = grW(f, sp.p, sp.pt);
        if (Math.hypot(H.x - T2.x, H.y - T2.y) > 0.5) fcShift(f, b, H.x - T2.x, H.y - T2.y);   // xa quá tầm tay: người B bị kéo lại
      }
      const e = (H => { const T = grW(f, sp.p, sp.pt); return Math.hypot(H.x - T.x, H.y - T.y); })(grTipPt(f, hand, wp));
      res.errs.push(+e.toFixed(2)); res.err = Math.max(res.err, e);
    }
    // sau khi buông: B ở lại chỗ bị kéo tới, các keyframe sau của B dời theo (rồi tự chuyển động như cũ)
    if (k === 'drag' && (Math.abs(drag.x) + Math.abs(drag.y) > 0.01)) for (let i = i0 + n; i < (end < 0 ? S.frames.length : end); i++) { const f = S.frames[i]; if (ppLayerKey(f, b)) { f.pp = ppClone(f.pp || {}); fcShift(f, b, drag.x, drag.y); } }
    res.dragged = drag; res.to = S.frames[i0 + n - 1].id;
    return { addedFrames: added };
  });
  res.err = +res.err.toFixed(2); GR_OUT = res;
  if (res.err > GR_TOL) toast(`🤝 Điểm nắm lệch ${res.err} px (tối đa ${GR_TOL}): thử nắm chỗ khác hoặc cho 2 người đứng gần hơn`, 5000);
  return res;
}
async function grDialog() {
  const rs = ppRoots().filter(r => lyrParts(r.id).some(p => /^fore[LR]$/.test(p.role)));
  if (rs.length < 2) { toast('🤝 Cần 2 nhân vật có tay (vai trò Cẳng tay)'); return; }
  const sel = ppSel ? ppCharOf(ppPart(ppSel)) || ppSel : null, A0 = rs.find(r => r.id === sel) || rs[0], B0 = rs.find(r => r !== A0);
  const opt = (v, l, on) => `<option value="${escHtml(v)}"${on ? ' selected' : ''}>${escHtml(l)}</option>`, nm = r => lyrName(r);
  const st = { ...(() => { try { return JSON.parse(localStorage.getItem('fs-grab') || '{}'); } catch (e) { softFail('grapple:dlg', e); return {}; } })() };
  const sty = 'min-height:44px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px;padding:6px';
  let out = null;
  await modal({ title: '🤝 Nắm / túm / kéo',
    html: `<p class="lbl" style="margin-top:0">Tay người A dính vào 1 chỗ trên người B từ frame này tới lúc buông. Sai lệch tối đa ${GR_TOL} px.</p>
<div class="mrow" style="gap:6px;flex-wrap:wrap">A: <select id="grA" style="${sty}">${rs.map(r => opt(r.id, nm(r), r === A0)).join('')}</select>
 tay <select id="grSd" style="${sty}">${opt('R', 'phải màn hình', st.sd !== 'L')}${opt('L', 'trái màn hình', st.sd === 'L')}</select>
 <label class="chip small"><input type="checkbox" id="grWp"${st.wp ? ' checked' : ''}> bằng vũ khí đang cầm</label></div>
<div class="mrow" style="gap:6px;flex-wrap:wrap">B: <select id="grB" style="${sty}">${rs.map(r => opt(r.id, nm(r), r === B0)).join('')}</select>
 chỗ <select id="grSp" style="${sty}">${Object.entries(GR_SPOTS).map(([v, g]) => opt(v, g[0], (st.spot || 'wrist') === v)).join('')}</select>
 bên <select id="grBs" style="${sty}">${opt('L', 'trái màn hình', st.bs !== 'R')}${opt('R', 'phải màn hình', st.bs === 'R')}</select></div>
<div class="mrow" style="gap:6px;flex-wrap:wrap">${Object.entries(GR_KINDS).map(([v, l]) => `<label class="chip small"><input type="radio" name="grK" value="${escHtml(v)}"${(st.k || 'hold') === v ? ' checked' : ''}> ${l}</label>`).join('')}</div>
<div class="mrow" style="gap:6px">Buông sau <input id="grN" type="number" min="1" max="240" value="${clamp(st.n | 0 || 12, 1, 240)}" style="${sty};width:90px"> frame (tính cả frame này)</div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Nắm', primary: true, action: () => {
      const ov = [...document.querySelectorAll('.ov')].pop(), v = id => ov.querySelector(id).value;
      out = { a: v('#grA'), b: v('#grB'), sd: v('#grSd'), bs: v('#grBs'), spot: v('#grSp'), wp: ov.querySelector('#grWp').checked, k: (ov.querySelector('[name=grK]:checked') || {}).value || 'hold', n: clamp(+v('#grN') || 12, 1, 240) };
    } }] });
  if (!out) return;
  if (out.a === out.b) { toast('🤝 A và B phải là 2 người khác nhau'); return; }
  try { localStorage.setItem('fs-grab', JSON.stringify({ sd: out.sd, bs: out.bs, spot: out.spot, wp: out.wp, k: out.k, n: out.n })); } catch (e) { softFail('grapple:save', e); }
  const result = await grApply(out);
  if (result && result === GR_OUT && result.err <= GR_TOL) toast(`🤝 Đã nắm ${out.n} frame (lệch tối đa ${GR_OUT.err} px)`);
}

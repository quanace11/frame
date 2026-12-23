/* ===== 🕊 Khinh công + đạo cụ theo mốc (Frame VL A3) =====
   Nút `#kcBtn` sau 👀 Đối mặt, Menu → Nhân vật `qinggong`, 🔎 → kcDialog.
   🕊 Khinh công (kcJump): chọn người + chỗ đáp (chạm trên hình xem trước) + độ cao + số hình bay → chèn sau frame đang xem:
     nhún (bàn chân đứng yên, IK ống chân) → bay theo đường cong trên 🏟 sân khấu (X, Z thẳng, H = parabol ghi vào `q.gh`)
     → chạm sàn đúng chỗ đáp (bàn chân trụ sửa lại 2 lượt, sai ≤ 2 px) → nhún → đứng lên. Chưa có sân khấu thì bật cho
     cảnh (đường chuẩn ở chân người nhảy) nên 🌑 bóng trên sàn (stgShadow) và 🦶 bụi khi đáp (sxEvents land) tự có.
   🥢 Đạo cụ theo mốc: người cầm ghi THEO FRAME trên tư thế mảnh gốc của đạo cụ `q.tgh = {id, rel, bk?}` (bk = đeo
     sau lưng, vẽ sau người đeo), giữ tới keyframe sau (ppLerpPose) nên 1 layer gậy duy nhất đổi người cầm theo thời gian:
     🎒 Đeo lưng (kcBack) · ✋ Rút ra tay (kcPass 'draw') · 🔁 Đổi tay ('swap') · 🎒 Cất lên lưng ('stow'). Rút / đổi /
     cất: tay với tới chỗ cầm (IK), đổi người cầm đúng lúc chạm (rel đo tại chỗ nên gậy không nhảy), rồi tay về dáng cũ
     trong lúc rel trôi dần về chỗ cầm chuẩn. Đạo cụ đang dùng 🎯 p.tg cũ thì được chuyển sang q.tgh trước (kcBake).
   Mỗi việc = 1 ppSnapStep (frame mới = frameCopyOf frame đang xem, chèn ngay sau). Tính trên tư thế chưa chiếu sân khấu
   (fcNoStg); stgApply mang theo đạo cụ đang gắn vào người đứng trên sàn. ===== */
const KC = { n: 6, h: 0.35, c: 2, rc: 2, dur: 83, tuck: 0.2, r: 3, m: 4 };
const kcPose = f => fcNoStg(f, () => { const P = ppPoseFor0(f); STG_TAG.delete(P); return P; });
const kcM = f => ppMats(kcPose(f));
const kcParts = rid => S.pp.parts.filter(p => (ppCharOf(p) || p.id) === rid);
const kcRole = (rid, role) => kcParts(rid).find(p => p.role === role);
// đầu mút (thế giới, chưa chiếu) của mảnh p ở frame f
const kcTip = (f, p, M) => { const t = p.tip || ppTipOf(p); return mApply((M || kcM(f))[p.id], t.x, t.y); };
// chèn n frame chép từ frame i0 ngay sau nó
async function kcInsert(i0, n, dur) {
  const src = S.frames[i0]; await ensureLoaded(src); const add = [];
  for (let k = 0; k < n; k++) { const g = frameCopyOf(src, false); if (dur) g.dur = dur; add.push(g); }
  S.frames.splice(i0 + 1, 0, ...add); loaded.push(...add); return add;
}
// tư thế các mảnh của nhân vật rid trên frame g = bản chép từ frame f
function kcCopyChar(g, f, rid) { const pp = { ...(g.pp || {}) }; for (const p of kcParts(rid)) { if (f.pp && f.pp[p.id]) pp[p.id] = jcopy(f.pp[p.id]); else delete pp[p.id]; } g.pp = pp; }
const kcKey = (f, rid) => { ppLayerSetKey(f, rid, true); f.ver++; f.playKey = ''; markEdited(f); };

/* ---------------- 🕊 khinh công ---------------- */
const kcShins = rid => kcParts(rid).filter(p => /^shin[LR]$/.test(p.role) && ppPart(p.parent) && /^leg[LR]$/.test(ppPart(p.parent).role));
// bàn chân trụ chưa chiếu (giống stgFoot)
const kcFoot = (f, rid) => { const P = kcPose(f), M = ppMats(P); return stgFoot(rid, M, P); };
// dời gốc cho bàn chân trụ tới đúng điểm want (2 lượt vì IK / gập chân làm bàn chân thấp nhất đổi)
function kcPutFoot(f, rid, want) {
  for (let k = 0; k < 3; k++) { const ft = kcFoot(f, rid); if (!ft) return; const dx = want.x - ft.x, dy = want.y - ft.y; if (Math.hypot(dx, dy) < 0.05) return; const q = ppQ(f, rid); q.dx = (q.dx || 0) + dx; q.dy = (q.dy || 0) + dy; }
}
// đặt hai bàn chân tại các điểm T (thế giới chưa chiếu) bằng IK
function kcFeet(f, rid, T) { fcNoStg(f, () => { for (const s of kcShins(rid)) if (T[s.id]) fcIK(f, s, T[s.id], 1); }); }
function kcTall(f, rid) { const b = ppBoxOf(f, rid); return b ? (b.y1 - b.y0) * Math.hypot(b.M[0], b.M[1]) : H * 0.5; }
const kcEase = u => u * u * (3 - 2 * u);
/* 🕊 Kiểu bay (Frame VL H5). dist = quãng ngang mặc định (× W, theo hướng mặt `dir`, âm = lùi), h = cao (× người),
   lean = nghiêng người khi bay (độ, + = ngả về phía mặt), flip = lộn (độ, quanh giữa người), kick = tung cước ở đỉnh,
   slide = trượt tiếp sau khi đáp (× người, theo hướng bay), arms = tay theo pha (vung ra sau lúc nhún, giang lên lúc bay,
   đưa ra trước lúc đáp). path = đường bay riêng (kcFly): `dive` vọt lên nhanh rồi chúi đầu lao xuống, `hover` lên rồi treo
   nhấp nhô. flip phải là bội của 360 (đáp đứng thẳng). Thêm kiểu = 1 dòng. */
const KC_KINDS = {
  leap: ['🕊 Bay tới', { dist: 0.25, h: 0.35 }],
  up: ['⬆ Nhảy thẳng lên', { dist: 0, h: 0.55 }],
  back: ['↩ Nhảy lùi', { dist: -0.2, h: 0.3, lean: -10 }],
  dash: ['💨 Lướt ngang', { dist: 0.3, h: 0.07, lean: 14, n: 4 }],
  lunge: ['➡ Lao tới', { dist: 0.32, h: 0.16, lean: 28, n: 4, slide: 0.12 }],
  flip: ['🤸 Lộn người', { dist: 0.15, h: 0.6, flip: 360, n: 8 }],
  kick: ['🦶 Tung cước trên không', { dist: 0.2, h: 0.45, kick: 1, n: 7 }],
  knock: ['💥 Bị đánh bay', { dist: -0.3, h: 0.22, lean: -32, slide: 0.2, n: 5 }],
  dive: ['🦅 Lao bổ xuống', { dist: 0.34, h: 0.55, lean: 58, path: 'dive', n: 9 }],
  spin: ['🌀 Lộn hai vòng', { dist: 0.2, h: 0.75, flip: 720, n: 12 }],
  hover: ['☁️ Lơ lửng tại chỗ', { dist: 0, h: 0.32, path: 'hover', n: 18 }],
};
// một hình bay ở lúc u (0..1), T = giây bay: e = phần quãng ngang đã đi, up = cao (× đỉnh), tk = co chân, arm = mức giơ tay, ln = độ nghiêng thêm (độ)
function kcFly(K, u, T) {
  const sm = v => kcEase(clamp(v, 0, 1)), arc = Math.sin(Math.PI * u);
  if (K.path === 'dive') {
    const a = 0.38, d = Math.max(0, (u - a) / (1 - a));   // a = lúc tới đỉnh
    return { e: u ** 1.4, up: u < a ? 1 - (1 - u / a) ** 2 : 1 - d * d, tk: 0.7 * arc, arm: Math.min(1, arc * 1.6), lean: sm((u - a * 0.5) / 0.35) * (1 - 0.6 * sm((u - 0.8) / 0.2)), ln: 0 };
  }
  if (K.path === 'hover') {
    const env = sm(Math.min(u, 1 - u) / 0.25), w = 2 * Math.PI * Math.max(1, Math.round(T / 1.3)) * (u - 0.5);
    return { e: kcEase(u), up: env * (0.94 + 0.06 * Math.cos(w)), tk: 0.5 * env, arm: env, lean: 0, ln: 2.5 * env * Math.sin(w) };
  }
  return { e: kcEase(u), up: 4 * u * (1 - u), tk: arc, arm: Math.min(1, arc * 1.6), lean: arc, ln: 0 };
}
const KC_SL = 3;   // số hình trượt sau khi đáp
// giữa người rid (thế giới chưa chiếu) = trung bình tâm hình các mảnh
function kcMid(f, rid) { const M = kcM(f); let x = 0, y = 0, n = 0; for (const p of kcParts(rid)) { if (!p.c || !M[p.id]) continue; const c = mApply(M[p.id], ...(t => [t.x, t.y])(tgCenter(p))); x += c.x; y += c.y; n++; } return n ? { x: x / n, y: y / n } : null; }
// xoay cả người quanh giữa người (giữa người đứng yên)
function kcSpin(f, rid, deg) { if (!deg) return; const c0 = kcMid(f, rid), q = ppQ(f, rid); q.r = (q.r || 0) + deg; const c1 = kcMid(f, rid); if (c0 && c1) { q.dx = (q.dx || 0) + c0.x - c1.x; q.dy = (q.dy || 0) + c0.y - c1.y; } }
// xoay khi đang bay: 🏟 sân khấu đọc độ xa (cỡ người) từ bàn chân thấp nhất, nên trả bàn chân về đúng độ xa và cộng phần chênh
// vào độ cao q.gh: hình trên màn hình không đổi chỗ, người chúi / lộn ngược không bị co nhỏ như đi ra xa
function kcSpinAir(f, rid, deg) {
  if (!deg) return;
  const a = kcFoot(f, rid); kcSpin(f, rid, deg); const b = kcFoot(f, rid); if (!a || !b) return;
  const q = ppQ(f, rid), d = Math.max(a.y - b.y, 2.5 - (q.gh || 0)); q.dy = (q.dy || 0) + d; q.gh = (q.gh || 0) + d;
}
// tay: đầu cẳng tay tới hướng `ang` (độ màn hình, 0 = phải, 90 = xuống) từ vai, trộn với chỗ cũ theo w
function kcArm(f, rid, fore, ang, w, face) {
  const up = ppPart(fore.parent); if (!up || !/^arm[LR]$/.test(up.role) || w <= 0) return;
  const M = kcM(f), sh = mApply(M[up.id], up.px, up.py), t0 = kcTip(f, fore, M), L = Math.hypot(t0.x - sh.x, t0.y - sh.y) || 1;
  const el = mApply(M[fore.id], fore.px, fore.py), full = Math.hypot(el.x - sh.x, el.y - sh.y) + Math.hypot(t0.x - el.x, t0.y - el.y), R = Math.max(L, full * 0.88), a = ang * Math.PI / 180;
  const T = { x: t0.x + (sh.x + Math.cos(a) * R - t0.x) * w, y: t0.y + (sh.y + Math.sin(a) * R - t0.y) * w };
  fcNoStg(f, () => fcIK(f, fore, T, face));
}
// o: {x, y} = chỗ đáp (bàn chân trên sàn, toạ độ khung; thiếu thì theo kiểu + hướng), k ∈ KC_KINDS, dir = hướng mặt ±1,
//    h = cao (× chiều cao người), n = số hình bay, slide (× người), cam = camera theo (không cắt đầu / chân)
async function kcJump(rid, o = {}) {
  const r = ppPart(rid); if (!r || r.parent) return null;
  const K = (KC_KINDS[o.k] || KC_KINDS.leap)[1], dir = o.dir < 0 ? -1 : 1;
  const i0 = S.cur, f0 = S.frames[i0], n = clamp(Math.round(o.n || K.n || KC.n), 2, 40), hh = clamp(o.h ?? K.h ?? KC.h, 0.02, 2);
  const ft0 = kcFoot(f0, rid); if (!ft0) { toast('Không tìm thấy bàn chân của người nhảy', 2500); return null; }
  const res = await ppSnapStep(async () => {
    // 🏟 chưa có sân khấu / người này chưa đứng trên sàn → bật cho cảnh, đường chuẩn ở chân người nhảy
    let st = stgOf(f0);
    if (!st || !stgOk(st)) { const s1 = { hy: Math.round(Math.min(H * 0.42, ft0.y - H * 0.12)), ry: Math.round(ft0.y), on: { [rid]: 1 } }; stgPut(stgScene(), () => ({ ...s1, on: { ...s1.on } })); st = stgOf(f0); }
    else if (!st.on[rid]) { stgPut(stgScene(), s => (s ? { ...s, on: { ...s.on, [rid]: 1 } } : s)); st = stgOf(f0); }
    const to = { x: o.x ?? clamp(ft0.x + dir * W * (K.dist ?? 0.25), W * 0.04, W * 0.96), y: o.y ?? ft0.y };
    const A = stgInv(st, ft0.x, ft0.y), B = stgInv(st, to.x, to.y), tall = kcTall(f0, rid), dep = 0.07 * tall, Hup = hh * tall;
    const tr = Math.sign(to.x - ft0.x) || dir, slide = Math.max(0, o.slide ?? K.slide ?? 0) * tall, nsl = slide > 0 ? KC_SL : 0;
    const M0 = kcM(f0), feet0 = {}; for (const s of kcShins(rid)) { const t = kcTip(f0, s, M0); feet0[s.id] = { x: t.x - ft0.x, y: t.y - ft0.y }; }
    const legLen = (() => { const s = kcShins(rid)[0]; if (!s) return tall * 0.45; const L = ppPart(s.parent), a = mApply(M0[L.id], L.px, L.py), b = kcTip(f0, s, M0); return Math.hypot(b.x - a.x, b.y - a.y); })();
    const backShin = Object.keys(feet0).sort((p, q) => dir * (feet0[p].x - feet0[q].x))[0];   // ống chân phía lưng
    const restore = o.cam && S.frames[i0 + 1] ? camAt(i0 + 1, 0) : null;
    const N = KC.c + n + 1 + nsl + KC.rc, add = await kcInsert(i0, N, o.dur || KC.dur), plan = [];
    const at = (X, Z) => stgProj(st, X, Z, 0), C = at(B.X, B.Z);
    for (let k = 1; k <= KC.c; k++) plan.push({ ph: 'crouch', foot: ft0, d: dep * k / KC.c, gh: 0, arm: k / KC.c });
    for (let k = 1; k <= n; k++) { const u = k / (n + 1), y = kcFly(K, u, (n + 1) * (o.dur || KC.dur) / 1000); plan.push({ ph: 'air', u, foot: at(A.X + (B.X - A.X) * y.e, A.Z + (B.Z - A.Z) * y.e), d: 0, gh: Math.max(2.5, Hup * y.up), tk: y.tk, arm: y.arm, spin: (K.lean || 0) * dir * y.lean + y.ln * dir + (K.flip || 0) * dir * kcEase(u) }); }
    plan.push({ ph: 'land', foot: C, d: dep * (slide ? 1.3 : 1), gh: 0 });
    for (let k = 1; k <= nsl; k++) { const e = 1 - (1 - k / nsl) ** 2; plan.push({ ph: 'slide', foot: { x: C.x + tr * slide * e, y: C.y }, d: dep * 1.3, gh: 0, lean: -tr * dir * 6 * (1 - k / nsl) }); }
    const E = plan[plan.length - 1].foot;
    for (let k = 1; k <= KC.rc; k++) plan.push({ ph: 'rise', foot: E, d: dep * (slide ? 1.3 : 1) * (1 - k / KC.rc), gh: 0 });
    plan.forEach((pl, k) => {
      const g = add[k]; kcCopyChar(g, f0, rid); const q = ppQ(g, rid);
      if (pl.gh > 0) q.gh = pl.gh; else delete q.gh;
      q.dx = (q.dx || 0) + (pl.foot.x - ft0.x); q.dy = (q.dy || 0) + (pl.foot.y - ft0.y) + pl.d;   // hông hạ khi nhún
      const T = {}; for (const id in feet0) T[id] = { x: pl.foot.x + feet0[id].x, y: pl.foot.y + feet0[id].y - (pl.tk || 0) * KC.tuck * legLen * (K.path === 'hover' && id === backShin ? 1.9 : 1) };   // ☁️ treo người: hai chân thả lệch nhau
      kcFeet(g, rid, T);
      // 🦶 tung cước: chân phía trước duỗi ra trước ở giữa lúc bay
      if (K.kick && pl.ph === 'air' && pl.u > 0.3 && pl.u < 0.78) {
        const Mk = kcM(g), sh = kcShins(rid).map(s => ({ s, t: kcTip(g, s, Mk) })).sort((p1, p2) => dir * (p2.t.x - p1.t.x))[0];
        if (sh) { const L = ppPart(sh.s.parent), hip = mApply(Mk[L.id], L.px, L.py), w = Math.sin(Math.PI * (pl.u - 0.3) / 0.48);
          fcNoStg(g, () => fcIK(g, sh.s, { x: sh.t.x + (hip.x + dir * legLen * 0.97 - sh.t.x) * w, y: sh.t.y + (hip.y - legLen * 0.12 - sh.t.y) * w }, dir)); }
      }
      kcPutFoot(g, rid, pl.foot);
      // ✋ tay theo pha (tay phía mặt / phía lưng)
      const fores = kcParts(rid).filter(p => /^fore[LR]$/.test(p.role));
      if (o.arms !== false && fores.length) {
        const Ma = kcM(g), fr = fores.map(p => ({ p, x: kcTip(g, p, Ma).x })).sort((p1, p2) => dir * (p2.x - p1.x));
        fr.forEach(({ p }, j) => {
          const front = j === 0;
          if (pl.ph === 'crouch') kcArm(g, rid, p, 90 - dir * (front ? 40 : 55), 0.7 * pl.arm, dir);
          else if (pl.ph === 'air') kcArm(g, rid, p, K.path === 'dive' ? (front ? -90 + dir * 62 : 90 + dir * 35) : K.path === 'hover' ? 90 - dir * (front ? 62 : -62) : K.lean < 0 ? -90 + dir * (front ? 35 : -10) : -90 + dir * (front ? 45 : -60), 0.85 * pl.arm, dir);
          else if (pl.ph === 'land' || pl.ph === 'slide') kcArm(g, rid, p, 90 - dir * (front ? 60 : 35), 0.6, dir);
        });
      }
      // nghiêng / lộn quanh giữa người (sau khi đặt chân: lúc bay không có chân trụ)
      if (pl.ph === 'air') kcSpinAir(g, rid, pl.spin);
      else if (pl.lean) kcSpin(g, rid, pl.lean);
      kcKey(g, rid);
    });
    S.frames.forEach(f => { f.ver++; f.playKey = ''; });
    const cam = o.cam ? kcCamFollow(i0, i0 + N, rid, restore) : null;
    return { addedFrames: add, to, land: add[KC.c + n], plan, cam };
  });
  if (res) toast(`🕊 ${(KC_KINDS[o.k] || KC_KINDS.leap)[0]}: ${KC.c} hình nhún, ${n} hình bay, đáp${res.plan.some(p => p.ph === 'slide') ? ' + trượt' : ''} + đứng lên (${res.addedFrames.length} frame)` + (res.cam && res.cam.out ? ' · ⚠ người ra ngoài khung hình' : ''), 2600);
  return res;
}
// 🎥 camera theo: mỗi frame a…b giữ cả người (đầu + chân, lề KC_CAM_M) trong khung; zoom ban đầu giữ nguyên nếu đủ chỗ,
// không thì lùi ra (tối thiểu 1 = cả khung). Key `smooth` nối tiếp như 🎯 cam-follow, frame sau đoạn = key `cut` giữ chỗ cuối.
const KC_CAM_M = 0.06;
function kcCamFollow(a, b, rid, restore) {
  const parts = kcParts(rid), out = { frames: 0, out: 0 }, plan = [];
  let c = camAt(a, 0);
  for (let i = a; i <= b; i++) {
    const q = fcBounds(S.frames[i], parts), m = Math.max(q.r - q.l, q.b - q.t) * KC_CAM_M;
    const l = q.l - m, r = q.r + m, t = q.t - m, bt = q.b + m;
    if (l < 0 || r > W || t < 0 || bt > H) out.out++;
    let z = c.z || 1; z = Math.max(1, Math.min(z, W / Math.max(1, r - l), H / Math.max(1, bt - t)));
    const hw = W / (2 * z), hh2 = H / (2 * z); let x = c.x, y = c.y;
    if (l < x - hw) x = l + hw; if (r > x + hw) x = r - hw; if (t < y - hh2) y = t + hh2; if (bt > y + hh2) y = bt - hh2;
    c = camClamp({ z, x, y }); plan.push(c);
  }
  plan.forEach((A, k) => { const f = S.frames[a + k], B = plan[k + 1] || A; f.cam = { ...B, tr: 'smooth', d: Math.max(0.05, (f.dur || 100) / 1000), s: { z: A.z, x: A.x, y: A.y }, e: 'linear', k: 'follow' }; });
  const nx = S.frames[b + 1]; if (nx && !nx.cam) nx.cam = { ...restore, tr: 'cut' };
  out.frames = plan.length; return out;
}

/* ---------------- 🥢 đạo cụ theo mốc ---------------- */
const kcSig = t => (t ? t.id + (t.bk ? 'b' : '') + ':' + t.rel.map(v => v.toFixed(3)).join(',') : '');
// người cầm ở frame f: q.tgh, không thì 🎯 p.tg kiểu cũ
function kcHolder(f, rid) {
  const q = f.pp && f.pp[rid], p = ppPart(rid); if (q && q.tgo) return null;
  if (q && q.tgh) return q.tgh;
  return p && p.tg && p.tg.k === 'both' ? { id: p.tg.id, rel: p.tg.rel } : null;
}
// 🎯 p.tg cũ → q.tgh trên từng frame nó đang bật, rồi bỏ p.tg (hình không đổi)
function kcBake(rid) {
  const p = ppPart(rid); if (!p || !p.tg || p.tg.k !== 'both') return;
  for (const f of S.frames) { const q = f.pp && f.pp[rid]; if (q && (q.tgo || q.tgh)) continue; const o = ppQ(f, rid); o.tgh = { id: p.tg.id, rel: p.tg.rel.slice() }; kcKey(f, rid); }
  p.tg = null;
}
// từ frame i trở đi: frame còn người cầm cũ (sig) nhận người cầm mới (t = null: thả ra)
function kcSpreadTo(i, rid, sig, t) {
  for (let j = i; j < S.frames.length; j++) { const f = S.frames[j]; if (kcSig(kcHolder(f, rid)) !== sig) break; const q = ppQ(f, rid); delete q.tgo; if (t) q.tgh = t; else { delete q.tgh; q.tgo = 1; } kcKey(f, rid); }
}
const kcGripLocal = p => { const m = prOf(p) || { g: { x: 0.5, y: 0.5 } }; return { x: p.ox + m.g.x * p.c.width, y: p.oy + m.g.y * p.c.height }; };
const kcAxis = p => ((prOf(p) || {}).a ?? -90) * DEG;
// chỗ cầm chuẩn trong tay (như prHold): ma trận thế giới của đạo cụ khi tay hid cầm, ở ma trận M
function kcHandWorld(p, h, M, s) {
  const tip = h.tip || ppTipOf(h), H0 = mApply(M[h.id], tip.x, tip.y), J = mApply(M[h.id], h.px, h.py), m = prOf(p) || { a: -90, up: 1 }, G = kcGripLocal(p);
  let th = 0; if (!m.up) { const phi = Math.atan2(H0.y - J.y, H0.x - J.x), c1 = phi - Math.PI / 2, c2 = phi + Math.PI / 2, psi = Math.sin(c1) < Math.sin(c2) ? c1 : c2; th = psi - kcAxis(p); }
  const Hx = H0.x + (J.x - H0.x) * 0.08, Hy = H0.y + (J.y - H0.y) * 0.08;
  return mMul(mMul(mMul(mT(Hx, Hy), mR(th)), mS(s, s)), mT(-G.x, -G.y));
}
// chỗ đeo chuẩn sau lưng: giữa hình đạo cụ ở giữa thân, chéo 35° (theo hướng người đeo)
function kcBackWorld(p, T, M, s) {
  const c = tgCenter(T), C = mApply(M[T.id], c.x, c.y), det = M[T.id][0] * M[T.id][3] - M[T.id][1] * M[T.id][2], psi = (-90 + (det < 0 ? -35 : 35)) * DEG;
  const Gc = { x: p.ox + p.c.width / 2, y: p.oy + p.c.height / 2 };
  return mMul(mMul(mMul(mT(C.x, C.y), mR(psi - kcAxis(p))), mS(s, s)), mT(-Gc.x, -Gc.y));
}
const kcScaleOf = Mx => Math.hypot(Mx[0], Mx[1]) || 1;
const kcTorso = cid => kcRole(cid, 'torso') || ppPart(cid);
// K2: 2 đầu thân đạo cụ (toạ độ mảnh): điểm có hình xa nhất về 2 phía theo trục đi qua chỗ cầm (hoặc mũi tự đặt p.prop.t). {g: chỗ cầm, b: mũi, e: đuôi}
const KC_SHAFT = new WeakMap();   // hình → {k: dấu 2 mốc, r}: đổi mốc (kiếm và va chạm) thì tính lại
function kcShaft(p) {
  const c = p.c, m = prOf(p) || { g: { x: 0.5, y: 0.5 }, a: -90 }, sig = [m.g.x, m.g.y, m.a, m.t && m.t.x, m.t && m.t.y, p.ox, p.oy].join(), had = KC_SHAFT.get(c); if (had && had.k === sig) return had.r;
  const ax = (m.a ?? -90) * DEG, ux = Math.cos(ax), uy = Math.sin(ax), wd = c.width, ht = c.height;
  const g = { x: m.g.x * wd, y: m.g.y * ht }, D = c.getContext('2d').getImageData(0, 0, wd, ht).data;
  let lo = 0, hi = 0;
  for (let y = 0; y < ht; y += 2) for (let x = 0; x < wd; x += 2) { if (D[(y * wd + x) * 4 + 3] < 40) continue; const t = (x - g.x) * ux + (y - g.y) * uy; if (t < lo) lo = t; if (t > hi) hi = t; }
  const L = t => ({ x: p.ox + g.x + ux * t, y: p.oy + g.y + uy * t }), r = { g: L(0), b: m.t ? { x: p.ox + m.t.x * wd, y: p.oy + m.t.y * ht } : L(hi), e: L(lo) };   // m.t = mũi người dùng đặt (blade-contact.js)
  KC_SHAFT.set(c, { k: sig, r }); return r;
}
// K2: chỗ trên thân đạo cụ gần điểm w (màn hình) nhất, bỏ 12% mỗi đầu (toạ độ mảnh)
function kcShaftNear(p, M, w) {
  const s = kcShaft(p), l = mApply(mInv(M), w.x, w.y), dx = s.b.x - s.e.x, dy = s.b.y - s.e.y;
  const t = clamp(((l.x - s.e.x) * dx + (l.y - s.e.y) * dy) / Math.max(1e-9, dx * dx + dy * dy), 0.12, 0.88);
  return { x: s.e.x + dx * t, y: s.e.y + dy * t };
}
// K2: tay trượt dọc thân đạo cụ từ chỗ nắm L tới chỗ cầm chuẩn G (toạ độ mảnh): góc + cỡ trôi như kcRelLerp, còn điểm của thân nằm
// trong tay (L → G) đi thẳng từ chỗ của nó lúc nắm (A·L) tới chỗ cầm chuẩn trong tay (B·G), nên thân đạo cụ luôn đi qua bàn tay
function kcRelSlide(A, B, u, L, G) {
  const R = kcRelLerp(A, B, u), Q = { x: L.x + (G.x - L.x) * u, y: L.y + (G.y - L.y) * u };
  const a = mApply(A, L.x, L.y), b = mApply(B, G.x, G.y), h = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }, q = mApply(R, Q.x, Q.y);
  return [R[0], R[1], R[2], R[3], R[4] + h.x - q.x, R[5] + h.y - q.y];
}
// rel giữa 2 ma trận: dời + xoay + cỡ trôi dần (u 0..1)
// g = điểm của đạo cụ nằm yên trong tay (chuôi): đi thẳng giữa 2 chỗ. h = độ xiên: cẳng tay ngắn lại theo phối cảnh (🧊 pz, 🎥 3D) làm rel bị xiên,
// bỏ mất thì giữa 2 hình đạo cụ văng khỏi tay
function kcRelLerp(A, B, u, g = { x: 0, y: 0 }) {
  const d = M => { const p = mApply(M, g.x, g.y), s = Math.hypot(M[0], M[1]) || 1e-9; return { x: p.x, y: p.y, a: Math.atan2(M[1], M[0]), s, h: (M[0] * M[2] + M[1] * M[3]) / s, v: (M[0] * M[3] - M[1] * M[2]) / s }; };
  const a = d(A), b = d(B), an = a.a + wrapRad(b.a - a.a) * u, s = lerp(a.s, b.s, u), h = lerp(a.h, b.h, u), v = lerp(a.v, b.v, u), c = Math.cos(an), n = Math.sin(an), m = [c * s, n * s, c * h - n * v, n * h + c * v];
  return [...m, lerp(a.x, b.x, u) - m[0] * g.x - m[2] * g.y, lerp(a.y, b.y, u) - m[1] * g.x - m[3] * g.y];
}
// 🎒 đeo lên lưng người cid từ frame đang xem (không có cảnh với tay)
async function kcBack(rid, cid) {
  const p = ppPart(rid), T = kcTorso(cid); if (!p || !T) return false;
  await ppSnapStep(() => {
    kcBake(rid); const f = curFrame(), M = kcM(f), sig = kcSig(kcHolder(f, rid)), Mw = kcBackWorld(p, T, M, kcScaleOf(M[rid]));
    kcSpreadTo(S.cur, rid, sig, { id: T.id, rel: mMul(mInv(M[T.id]), Mw), bk: 1 });
    S.frames.forEach(fr => { fr.ver++; fr.playKey = ''; });
  });
  toast(`🎒 ${lyrName(p)} đeo sau lưng ${lyrName(ppPart(cid))} từ frame này`, 2200); return true;
}
// ✋ rút (draw: lưng → tay hid) · 🔁 đổi tay (swap: tay đang cầm → tay hid) · 🎒 cất (stow: tay đang cầm → lưng)
async function kcPass(rid, kind, hid) {
  const p = ppPart(rid); if (!p || p.parent || !p.c) return null;
  const f0 = curFrame(), h0 = kcHolder(f0, rid) || (p.tg ? { id: p.tg.id } : null);
  if (kind !== 'draw' && !h0) { toast('Đạo cụ chưa ở trong tay ai', 2200); return null; }
  const holdPart = h0 && ppPart(h0.id), cid = kind === 'draw' ? ppCharOf(ppPart(hid)) : ppCharOf(holdPart);
  const reach = ppPart(kind === 'stow' ? h0.id : hid), T = kcTorso(cid);
  if (!reach || !/^(fore|arm)[LR]$/.test(reach.role)) { toast('Cần chọn bàn tay (cẳng tay) để với', 2200); return null; }
  if (kind === 'swap' && reach.id === h0.id) { toast('Đạo cụ đã ở tay này', 1800); return null; }
  const up = ppPart(reach.parent), A0 = { u: up ? (f0.pp?.[up.id]?.r || 0) : 0, l: f0.pp?.[reach.id]?.r || 0 };
  const res = await ppSnapStep(async () => {
    kcBake(rid);
    const i0 = S.cur, sig0 = kcSig(kcHolder(f0, rid)), N = KC.r + KC.m, add = await kcInsert(i0, N);
    const s = kcScaleOf(kcM(f0)[rid]), hold0 = kcHolder(f0, rid);
    let relGrab = null, relGoal = null, tGoal = null, tipStart = null, grabL = null;
    const M0 = kcM(f0); tipStart = kcTip(f0, reach, M0);
    for (let k = 1; k <= N; k++) {
      const g = add[k - 1], q = ppQ(g, rid); delete q.tgo;
      if (k <= KC.r) {
        if (hold0) q.tgh = hold0;   // vẫn ở chỗ cũ trong lúc tay với
        const M = kcM(g), G = kcGripLocal(p);
        if (kind === 'draw' && k === 1) grabL = kcShaftNear(p, M[rid], tipStart);   // K2: nắm chỗ trên thân gần tay nhất, rồi trượt về chỗ cầm
        const Gk = kind === 'draw' ? grabL : G, Pw = mApply(M[rid], Gk.x, Gk.y);
        let P = Pw;
        if (kind === 'swap') { const ax = kcAxis(p), L = Math.max(p.c.width, p.c.height) * 0.2; P = mApply(M[rid], G.x + Math.cos(ax) * L, G.y + Math.sin(ax) * L); }
        if (kind === 'stow') { const Mb = kcBackWorld(p, T, M, s); P = mApply(Mb, G.x, G.y); }
        const u = kcEase(k / KC.r), Tg = { x: tipStart.x + (P.x - tipStart.x) * u, y: tipStart.y + (P.y - tipStart.y) * u };
        fcNoStg(g, () => fcIK(g, reach, Tg, 1));
        if (k === KC.r) {   // chạm: đổi người cầm, rel đo tại chỗ nên đạo cụ không nhảy
          const M2 = kcM(g), tid = kind === 'stow' ? T.id : reach.id;
          relGrab = mMul(mInv(M2[tid]), M2[rid]);
          relGoal = kind === 'stow' ? mMul(mInv(M2[T.id]), kcBackWorld(p, T, M2, s)) : mMul(mInv(M2[reach.id]), kcHandWorld(p, reach, M2, s));
          tGoal = { id: tid, bk: kind === 'stow' ? 1 : 0 };
          q.tgh = { id: tid, rel: relGrab, ...(tGoal.bk ? { bk: 1 } : {}) };
        }
      } else {   // tay về dáng cũ, chỗ cầm trôi về chỗ chuẩn
        const u = kcEase((k - KC.r) / KC.m), last = add[KC.r - 1], ru = up ? last.pp[up.id]?.r || 0 : 0, rl = last.pp[reach.id]?.r || 0;
        if (up) ppQ(g, up.id).r = ru + wrapRad((A0.u - ru) * DEG) / DEG * u;
        ppQ(g, reach.id).r = rl + wrapRad((A0.l - rl) * DEG) / DEG * u;
        q.tgh = { id: tGoal.id, rel: kcRelSlide(relGrab, relGoal, u, grabL || kcGripLocal(p), kcGripLocal(p)), ...(tGoal.bk ? { bk: 1 } : {}) };
      }
      kcKey(g, rid); kcKey(g, cid);
    }
    const fin = { id: tGoal.id, rel: relGoal, ...(tGoal.bk ? { bk: 1 } : {}) };
    kcSpreadTo(i0 + N + 1, rid, sig0, fin);
    S.frames.forEach(f => { f.ver++; f.playKey = ''; });
    return { addedFrames: add, grab: i0 + KC.r };
  });
  if (res) toast({ draw: '✋ Rút đạo cụ ra tay', swap: '🔁 Đổi tay cầm', stow: '🎒 Cất đạo cụ lên lưng' }[kind] + ` (${KC.r + KC.m} frame)`, 2200);
  return res;
}
// vẽ: đạo cụ đeo lưng (bk) nằm ngay sau người đeo
function kcBackOrder(order, pose) {
  if (!pose) return order;
  let out = order;
  for (const rid in pose) {
    const t = pose[rid] && pose[rid].tgh; if (!t || !t.bk || pose[rid].tgo) continue;
    const tp = ppPart(t.id), cid = tp && (ppCharOf(tp) || tp.id); if (!cid) continue;
    const mine = out.filter(p => (ppCharOf(p) || p.id) === rid); if (!mine.length) continue;
    const rest = out.filter(p => (ppCharOf(p) || p.id) !== rid), at = rest.findIndex(p => (ppCharOf(p) || p.id) === cid); if (at < 0) continue;
    out = [...rest.slice(0, at), ...mine, ...rest.slice(at)];
  }
  return out;
}

/* ---------------- hộp thoại ---------------- */
const kcProps = () => (S.pp ? ppRoots().filter(p => p.prop && prOf(p)) : []);
const kcPeople = () => (S.pp ? ppRoots().filter(r => kcShins(r.id).length || kcParts(r.id).some(p => /^fore[LR]$/.test(p.role))) : []);
async function kcDialog(rid0) {
  const people = kcPeople(); if (!people.length) { toast('Cần một nhân vật có chân (ống chân) hoặc tay để dùng Khinh công / đạo cụ', 3000); return; }
  const sel = ppSel && ppPart(ppSel), selC = sel && (ppCharOf(sel) || sel.id), f = curFrame(); await ensureLoaded(f); const bg = bgOf(f); if (bg) await ensureLoaded(bg);
  const D = { rid: rid0 || (people.some(r => r.id === selC) ? selC : people[0].id), to: null, n: KC.n, h: KC.h, prop: (kcProps()[0] || {}).id || '', k: 'leap', dir: 1, cam: false, sl: false };
  const ft = () => kcFoot(f, D.rid);
  const base = makeCanvas(); drawFrameBase(base.getContext('2d'), f, bg, true);
  const pw = W >= H ? 420 : Math.round(420 * W / H), ph = Math.round(pw * H / W);
  const opt = (arr, v) => arr.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${escHtml(t)}</option>`).join('');
  const hands = cid => kcParts(cid).filter(p => /^fore[LR]$/.test(p.role)).map(p => [p.id, p.role === 'foreL' ? 'Tay trái' : 'Tay phải']);
  const v = await modal({ title: '🕊 Khinh công + đạo cụ',
    html: `<div class="lbl">Người: <select id="kcWho">${opt(people.map(r => [r.id, lyrName(r)]), D.rid)}</select></div>
<div class="lbl" style="margin:8px 0 4px"><b>🕊 Khinh công</b> — chạm trên hình để chọn <b style="color:#e53935">chỗ đáp</b> (không chạm = theo kiểu bay).</div>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px"><select id="kcK">${opt(Object.entries(KC_KINDS).map(([k, v]) => [k, v[0]]), D.k)}</select><select id="kcDir">${opt([['1', 'Mặt hướng →'], ['-1', 'Mặt hướng ←']], '1')}</select>
<label class="chip small"><input type="checkbox" id="kcSl"> Đáp rồi trượt</label><label class="chip small"><input type="checkbox" id="kcCam"> 🎥 Camera theo</label></div>
<canvas id="kcPrev" width="${pw * 2}" height="${ph * 2}" style="width:${pw}px;height:${ph}px;max-width:100%;border-radius:10px;background:#fff;touch-action:none;display:block"></canvas>
<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px"><label class="lbl">Cao <input id="kcH" type="number" min="0.05" max="2" step="0.05" value="${D.h}" style="width:70px"> × người</label>
<label class="lbl">Số hình bay <input id="kcN" type="number" min="2" max="40" value="${D.n}" style="width:60px"></label></div>
<div class="lbl" style="margin:12px 0 4px"><b>🥢 Đạo cụ</b> ${kcProps().length ? `<select id="kcProp">${opt(kcProps().map(p => [p.id, lyrName(p)]), D.prop)}</select>` : '(chưa có đạo cụ: thêm gậy / kiếm từ Kho → Hình → 🗡 Đạo cụ)'}</div>
<div id="kcPropBtns" style="display:flex;gap:6px;flex-wrap:wrap"></div>`,
    onOpen: (ov, close) => {
      const cv = ov.querySelector('#kcPrev'), cx = cv.getContext('2d');
      const draw = () => {
        cx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); cx.drawImage(base, 0, 0, W, H);
        if (S.pp && S.showPP) drawPuppet(cx, f.pp, f.lip);
        const a = ft(); if (a) { cx.fillStyle = '#1e88e5'; cx.beginPath(); cx.arc(a.x, a.y, W / 120, 0, 7); cx.fill(); }
        if (D.to) { cx.strokeStyle = '#e53935'; cx.lineWidth = W / 300; cx.beginPath(); cx.arc(D.to.x, D.to.y, W / 80, 0, 7); cx.stroke(); if (a) { cx.setLineDash([W / 80, W / 160]); cx.beginPath(); cx.moveTo(a.x, a.y); cx.quadraticCurveTo((a.x + D.to.x) / 2, Math.min(a.y, D.to.y) - kcTall(f, D.rid) * D.h * 2, D.to.x, D.to.y); cx.stroke(); cx.setLineDash([]); } }
      };
      const props = () => {
        const box = ov.querySelector('#kcPropBtns'), pid = (ov.querySelector('#kcProp') || {}).value; if (!box) return;
        if (!pid) { box.innerHTML = ''; return; }
        const hs = hands(D.rid), held = kcHolder(f, pid), hp = held && ppPart(held.id), here = hp && (ppCharOf(hp) || hp.id) === D.rid;
        box.innerHTML = `<button class="chip small" data-kca="back">🎒 Đeo lưng</button>` + hs.map(([id, t]) => `<button class="chip small" data-kca="draw" data-kch="${id}">✋ Rút ra ${t.toLowerCase()}</button>`).join('') +
          (here && !held.bk ? hs.filter(([id]) => id !== held.id).map(([id, t]) => `<button class="chip small" data-kca="swap" data-kch="${id}">🔁 Đổi sang ${t.toLowerCase()}</button>`).join('') + `<button class="chip small" data-kca="stow">🎒 Cất lên lưng</button>` : '');
      };
      draw(); props();
      cv.addEventListener('pointerdown', e => { const b = cv.getBoundingClientRect(); D.to = { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * H }; draw(); });
      ov.querySelector('#kcWho').addEventListener('change', e => { D.rid = e.target.value; draw(); props(); });
      ov.querySelector('#kcH').addEventListener('input', e => { D.h = +e.target.value || KC.h; draw(); });
      ov.querySelector('#kcN').addEventListener('input', e => { D.n = +e.target.value || KC.n; D.nSet = 1; });
      ov.querySelector('#kcK').addEventListener('change', e => { D.k = e.target.value; const K = KC_KINDS[D.k][1]; D.h = K.h; ov.querySelector('#kcH').value = K.h; if (!D.nSet) { D.n = K.n || KC.n; ov.querySelector('#kcN').value = D.n; } ov.querySelector('#kcSl').checked = !!K.slide; D.sl = !!K.slide; draw(); });
      ov.querySelector('#kcDir').addEventListener('change', e => { D.dir = +e.target.value; });
      ov.querySelector('#kcSl').addEventListener('change', e => { D.sl = e.target.checked; });
      ov.querySelector('#kcCam').addEventListener('change', e => { D.cam = e.target.checked; });
      const pr = ov.querySelector('#kcProp'); if (pr) pr.addEventListener('change', props);
      ov.querySelector('#kcPropBtns').addEventListener('click', e => {
        const b = e.target.closest('[data-kca]'); if (!b) return;
        close({ k: b.dataset.kca, pid: ov.querySelector('#kcProp').value, h: b.dataset.kch });
      });
    },
    buttons: [{ label: 'Đóng', value: null }, { label: '🕊 Nhảy', value: 'jump', primary: true }] });
  if (v && v.k) {
    const r = v.k === 'back' ? await kcBack(v.pid, D.rid) : await kcPass(v.pid, v.k, v.h);
    if (r && r.grab != null) { playRangeOnce = [Math.max(0, r.grab - KC.r), Math.min(S.frames.length - 1, r.grab + KC.m)]; startPlay(); }
    return;
  }
  if (v !== 'jump') return;
  const K = KC_KINDS[D.k][1], r = await kcJump(D.rid, { k: D.k, dir: D.dir, ...(D.to ? { x: D.to.x, y: D.to.y } : {}), h: D.h, n: D.n, slide: D.sl ? (K.slide || 0.15) : 0, cam: D.cam });
  if (r) { playRangeOnce = [S.cur, Math.min(S.frames.length - 1, S.cur + r.addedFrames.length)]; startPlay(); }
}
{ const fa = $('#faBtn'); if (fa) { const b = document.createElement('button'); b.className = 'chip small'; b.id = 'kcBtn'; b.textContent = '🕊 Khinh công…'; b.title = 'Bật nhảy tới chỗ đáp, rút / đổi tay / cất gậy'; b.addEventListener('click', () => { setTool('puppet'); kcDialog(); }); fa.after(b); } }

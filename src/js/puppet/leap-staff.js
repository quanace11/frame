/* ===== 🕊 Khinh công + 🎋 gậy: rút ra tay, đổi tay, cất lên lưng (Frame VL A3, docs/2.5d-chia-viec.md) =====
   🕊 `lqJump(rid, T, o)`: từ frame đang xem (điểm bật = chỗ 2 bàn chân đang đứng) nhảy tới điểm đáp T (giữa 2 bàn chân trên
   khung, trước camera). Chèn frame mới sau frame đang xem (1 bước undo `ppSnapStep`): 2 frame nhún (bàn chân đứng yên, gối gập
   bằng IK `fcIK`), các frame trên không (tay giang, chân co `LQ_ARM`/`LQ_LEG`, quỹ đạo parabol, cao `LQ_HI` × chiều cao người),
   rồi đáp: 4 frame chân đặt ĐÚNG chỗ đáp (gối gập rồi đứng thẳng lại về dáng frame đầu). Mọi frame là keyframe của layer.
   - 🏟 Có sân khấu: điểm bật / đáp đổi sang X, Z (`stgInv`), đường đi thẳng trên sàn, độ cao = `q.gh` của mảnh gốc, nên bóng
     (`stgShadow`) nằm trên sàn dưới người và bụi lúc đáp (`sxEvents`, gh > 2 → 0) có sẵn; bàn chân khoá TRƯỚC khi chiếu (`fcPre`).
   - Không có sân khấu: nâng người trên khung, 🌑 bóng = `lip.nb[rid].sd` có vạch đất `gy` theo đường đi (stand-out.js), bụi = dấu
     `lip.lq[rid]` ở frame chạm đất (`sxEvents` đọc). Bỏ ô "Bóng + bụi" thì không thêm gì.
   - Frame sau đoạn nhảy (cùng cảnh): ☑ Ở lại chỗ đáp (`stay`) dời gốc theo, không thì nhân vật về chỗ cũ ở frame sau.
   - Đang cầm 🎋 gậy thì gậy đi theo tay (không cần gì thêm); không có gậy vẫn nhảy được. Thiếu đùi / ống chân = báo đúng vai trò.
   🎋 Gậy = layer đạo cụ (🗡 Kho → Đạo cụ, props.js). Chỗ gậy đang ở theo frame: `f.pp[gậy].hd` = khoá 1 "chỗ giữ" trong
   `p.hs = {khoá: {id: mảnh giữ, rel: ma trận mảnh⁻¹·gậy, k: back|L|R}}` (lưu qua `ppPartMeta`, object mới mỗi lần đổi nên undo tự
   động). `hd` giữ tới keyframe sau (`ppLerpPose`), `tgApply` (attach.js) đặt gậy theo chỗ giữ như 🔗 Gắn chặt, `stgApply` (stage.js)
   co gậy cùng người cầm trên sân khấu. Chỉ có MỘT layer gậy, nên gậy không bao giờ hiện 2 lần: frame nào cũng ở đúng 1 chỗ.
     🎒 `lqBack`  đeo lên lưng (chéo sau thân) từ frame này trở đi
     🗡 `lqDraw`  tay với ra sau lưng (IK cẳng tay), nắm đúng chỗ cầm của gậy (`p.prop.g`), kéo ra phía trước: 6 frame
     🔄 `lqSwap`  hai tay gặp nhau trước ngực, tay kia nhận gậy, tay cũ buông về: 5 frame
     🎒 `lqStow`  tay đưa gậy ra sau lưng, 2 frame cuối gậy chuyển dần về chỗ trên lưng (ghi thẳng tư thế, `tgo`), tay buông: 5 frame
   Mỗi việc = 1 `ppSnapStep`, chỗ giữ mới đo ở đúng frame đổi tay nên gậy không nhảy. Mốc `launch`/`land` (mẫu sự kiện v1) ở
   `out.events` của `lqJump` (chỉ trong bộ nhớ). Mở: 🕊 Khinh công… (hàng Cử chỉ), Menu → Nhân vật, / Tìm, hàng 🎋 ở Thuộc tính → Layer. */
const LQ_HI = [['lo', 'Thấp', 0.35], ['mid', 'Vừa', 0.7], ['hi', 'Cao', 1.1]];
const LQ_ARM = { crouch: { armL: 60, foreL: 60, armR: 120, foreR: 120 }, air: { armL: 230, foreL: 240, armR: -50, foreR: -60 }, land: { armL: 150, foreL: 150, armR: 30, foreR: 30 } };
const LQ_LEG = { legL: 120, shinL: 60, legR: 60, shinR: 120 };
const LQ_DEF = { hi: 'mid', air: 0.6, stay: 1, fx: 1, side: 'R' };
const LQ = (() => { try { return { ...LQ_DEF, ...JSON.parse(localStorage.getItem('fs-leap') || '{}') }; } catch (e) { softFail('leap-staff:31', e); return { ...LQ_DEF }; } })();
const lqSave = () => { try { localStorage.setItem('fs-leap', JSON.stringify(LQ)); } catch (e) { softFail('leap-staff:32', e); } };
let lqPick = null;   // {rid}: chờ chạm điểm đáp trên khung
const lqMid = F => (F.L && F.R ? { x: (F.L.x + F.R.x) / 2, y: (F.L.y + F.R.y) / 2 } : F.L || F.R || null);
/* --- chỗ giữ của gậy --- */
function lqSlot(p, pose) {
  const k = pose && pose[p.id] && pose[p.id].hd, s = k && p.hs && p.hs[k];
  return s && s.id !== p.id && S.pp.parts.some(x => x.id === s.id) ? s : null;
}
// mảnh đang giữ layer p ở tư thế này (🎋 chỗ giữ, không thì 🎯 gắn theo), null = tự do
function lqHolder(p, pose) { const s = lqSlot(p, pose); if (s) return s.id; return p.tg && p.tg.k !== 'aim' && tgOn(p, pose) ? ((pose && pose[p.id] && pose[p.id].viewTarget) || p.tg.id) : null; }
// layer (mảnh gốc) đang được nhân vật rid cầm / đeo, mà chính nó không đứng trên sân khấu `tag`
function lqHeldBy(rid, pose, tag) {
  const out = [];
  for (const p of S.pp.parts) {
    if (p.parent || p.id === rid || (tag && tag.on && tag.on[p.id])) continue;
    const h = lqHolder(p, pose); if (!h) continue;
    const hp = ppPart(h); if (hp && (ppCharOf(hp) || hp.id) === rid) out.push(p.id);
  }
  return out;
}
const lqStaffs = () => (S.pp ? S.pp.parts.filter(p => !p.parent && (p.prop || p.hs) && lyrParts(p.id).length === 1) : []);
function lqRolePart(rid, role) { return lyrParts(rid).find(p => p.role === role) || null; }
const lqTorso = rid => lqRolePart(rid, 'torso') || ppPart(rid);
const lqHand = (rid, sd) => lqRolePart(rid, 'fore' + sd);
const lqGrip = p => { const m = prOf(p) || { g: { x: 0.5, y: 0.5 } }; return { x: p.ox + m.g.x * p.c.width, y: p.oy + m.g.y * p.c.height }; };
// cạnh của gậy theo chiều dài (đơn vị ảnh) và hướng của lưỡi / thân gậy trong ảnh (độ)
const lqAxisDeg = p => { const m = prOf(p); return m && m.a != null ? m.a : (p.c.height >= p.c.width ? -90 : 0); };
// tư thế ở frame f KHÔNG có sân khấu (toạ độ trước khi chiếu)
const lqMats = f => fcNoStg(f, () => ppMats(ppPoseFor0(f)));
const lqTip = (M, p) => { const t = p.tip || ppTipOf(p); return mApply(M[p.id], t.x, t.y); };
function lqLink(p, f, hid, k) {
  const M = lqMats(f); if (!M[hid] || !M[p.id] || tgUnder(hid, p.id)) return null;
  const key = 's' + newId(), hs = {};
  const used = new Set(S.frames.map(fr => fr.pp && fr.pp[p.id] && fr.pp[p.id].hd).filter(Boolean));
  for (const [kk, v] of Object.entries(p.hs || {})) if (used.has(kk)) hs[kk] = v;   // chỗ giữ cũ không frame nào dùng thì bỏ
  hs[key] = { id: hid, k, rel: mMul(mInv(M[hid]), M[p.id]) };
  p.hs = hs; return key;
}
// đặt chỗ giữ `key` cho gậy ở các frame idx (keyframe của layer gậy)
function lqSetHd(p, idx, key) {
  for (const j of idx) { const fr = S.frames[j]; if (!fr) continue; fr.pp = { ...(fr.pp || {}) }; const o = fr.pp[p.id] = { ...(fr.pp[p.id] || {}) }; if (key) { o.hd = key; delete o.tgo; } else delete o.hd; ppLayerSetKey(fr, p.id, true); fr.ver++; fr.playKey = ''; }
}
const lqRange = (a, b) => { const o = []; for (let j = a; j <= b; j++) o.push(j); return o; };
// thêm n frame sau frame i0 (bản sao frame i0, KHÔNG chép camera / rung), trả mảng frame
async function lqAddAfter(i0, n, dur) {
  const f0 = S.frames[i0]; await ensureLoaded(f0);
  const added = [];
  for (let k = 0; k < n; k++) {
    const g = frameCopyOf(f0); g.dur = dur; g.ppKey = f0.ppKey; if (f0.ppK) g.ppK = { ...f0.ppK }; if (f0.ppE) g.ppE = { ...f0.ppE }; g.ppEase = f0.ppEase;
    added.push(g);
  }
  S.frames.splice(i0 + 1, 0, ...added); loaded.push(...added);
  return added;
}
const lqMir = (abs, dir) => { if (dir > 0) return { ...abs }; const o = {}; for (const [r, a] of Object.entries(abs)) o[r.replace(/L$/, '#').replace(/R$/, 'L').replace(/#$/, 'R')] = 180 - a; return o; };
const lqMixAbs = (A, B, t) => { const o = {}; for (const r of new Set([...Object.keys(A), ...Object.keys(B)])) { const a = A[r] ?? B[r], b = B[r] ?? a; o[r] = angLerp(a, b, t); } return o; };
function lqLimbAbs(f, rid, roles) { const all = ppCurAbs(f, rid), o = {}; for (const r of roles) if (all[r] != null) o[r] = all[r]; return o; }
function lqHips(M, rid) { const ps = ['L', 'R'].map(sd => lqRolePart(rid, 'leg' + sd)).filter(Boolean); if (!ps.length) return null; const pts = ps.map(p => mApply(M[p.id], p.px, p.py)); return { x: pts.reduce((s, q) => s + q.x, 0) / pts.length, y: pts.reduce((s, q) => s + q.y, 0) / pts.length }; }
function lqBox(M, rid, pose) {
  let y0 = Infinity, y1 = -Infinity;
  for (const p of lyrParts(rid)) { const q = pose && pose[p.id]; if ((q && q.h) || !p.c || !M[p.id]) continue; const im = ppImg(p, q);
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const y = mApply(M[p.id], im.x + a * im.c.width, im.y + b * im.c.height).y; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  return y1 > y0 ? { y0, y1 } : null;
}
const lqMoveRoot = (f, rid, from, to) => { const q = ppQ(f, rid); q.dx = (q.dx || 0) + to.x - from.x; q.dy = (q.dy || 0) + to.y - from.y; };
/* --- 🕊 Khinh công --- */
async function lqJump(rid, T, o = {}) {
  o = { ...LQ, ...o };
  const r = ppPart(rid); if (!S.pp || !r || r.parent) { toast('Chọn 1 nhân vật để nhảy'); return { err: 'rid' }; }
  const miss = fcLegMissing(rid);
  if (miss.length) { toast(`🕊 Khinh công cần đủ 2 chân để bật và đáp: ${lyrName(r)} thiếu ${miss.map(x => PP_ROLES[x] + ' (' + x + ')').join(', ')}. Gán vai trò cho mảnh rồi thử lại.`, 6000); return { err: 'legs', roles: miss }; }
  const i0 = o.at != null ? o.at : S.cur, f0 = S.frames[i0]; if (!f0 || !T || !isFinite(T.x) || !isFinite(T.y)) return { err: 'at' };
  await ensureLoaded(f0);
  const st = stgHas(f0, rid) && stgOk(stgOf(f0)) ? stgOf(f0) : null;
  const F0 = fcFeet(f0, rid), M0 = lqMid(F0), dir = Math.sign(T.x - M0.x) || 1, face = dir;
  const s0 = st ? stgInv(st, M0.x, M0.y).s : 1, s1 = st ? stgInv(st, T.x, T.y).s : 1;
  const P0 = fcNoStg(f0, () => ppPoseFor0(f0)), Mp = lqMats(f0), Fp = { L: lqTip(Mp, lqRolePart(rid, 'shinL')), R: lqTip(Mp, lqRolePart(rid, 'shinR')) };
  const Lg = fcNoStg(f0, () => Math.min(fcLegLen(f0, rid, 'L'), fcLegLen(f0, rid, 'R'))), bx = lqBox(Mp, rid, P0), tall = bx ? bx.y1 - bx.y0 : Lg * 2.2;
  const hp = lqHips(Mp, rid), fm = lqMid(Fp), hipOff = { x: hp.x - fm.x, y: hp.y - fm.y };
  const off = sd => ({ x: (F0[sd].x - M0.x) / s0, y: (F0[sd].y - M0.y) / s0 });
  const hi = (LQ_HI.find(h => h[0] === o.hi) || LQ_HI[1])[2], peak = hi * tall, fd = Math.max(20, fpsMs()), nAir = clamp(Math.round((+o.air || 0.6) * 1000 / fd), 3, 40), D = 0.14 * Lg;
  const G0 = st && stgInv(st, M0.x, M0.y), G1 = st && stgInv(st, T.x, T.y);
  const ground = u => (st ? stgProj(st, lerp(G0.X, G1.X, u), lerp(G0.Z, G1.Z, u), 0) : { x: lerp(M0.x, T.x, u), y: lerp(M0.y, T.y, u) });
  const arms0 = lqLimbAbs(f0, rid, ['armL', 'foreL', 'armR', 'foreR']), A = k => lqMir(LQ_ARM[k], dir);
  // các pha: g = trên đất (bàn chân ở chỗ bật / chỗ đáp), a = trên không
  const plan = [
    { g: 0, drop: 0.5 * D, arms: lqMixAbs(arms0, A('crouch'), 0.5) }, { g: 0, drop: D, arms: A('crouch') },
    ...lqRange(1, nAir - 1).map(k => ({ u: k / nAir })),
    { g: 1, drop: 1.15 * D, arms: A('land'), land: 1 }, { g: 1, drop: 0.6 * D, arms: lqMixAbs(A('land'), arms0, 0.4) }, { g: 1, drop: 0.2 * D, arms: lqMixAbs(A('land'), arms0, 0.8) }, { g: 1, drop: 0, arms: null }
  ];
  const out = { at: i0, n: plan.length, events: [] };
  const sfx = [];
  await ppSnapStep(async () => {
    const added = await lqAddAfter(i0, plan.length, fd);
    added.forEach((g, k) => {
      const ph = plan[k]; g.pp = ppClone(f0.pp || {}); delete ppQ(g, rid).gh;
      if (ph.u != null) {   // ☁ trên không
        const u = ph.u, lift = 4 * peak * u * (1 - u), e = Math.min(1, u * 3);
        ppApplyAbs(g, { ...lqMixAbs(A('crouch'), A('air'), e), ...lqMixAbs(lqLimbAbs(f0, rid, ['legL', 'shinL', 'legR', 'shinR']), lqMir(LQ_LEG, dir), Math.min(1, u * 4)) }, rid);
        fcNoStg(g, () => {
          const P = ppPoseFor0(g), M = ppMats(P), ft = stgFoot(rid, M, P), G = ground(u);
          lqMoveRoot(g, rid, ft, st ? G : { x: G.x, y: G.y - lift });
        });
        if (st) ppQ(g, rid).gh = lift;
      } else {   // 🦶 trên đất: 2 bàn chân khoá, hông hạ `drop`
        if (ph.arms) ppApplyAbs(g, ph.arms, rid);
        const T2 = ph.g ? { L: { x: T.x + off('L').x * s1, y: T.y + off('L').y * s1 }, R: { x: T.x + off('R').x * s1, y: T.y + off('R').y * s1 } } : { L: { ...F0.L }, R: { ...F0.R } };
        const pre = fcPre(g, rid, T2);
        fcNoStg(g, () => {
          const m = lqMid(pre.T), M = ppMats(ppPoseFor0(g)), h = lqHips(M, rid);
          lqMoveRoot(g, rid, h, { x: m.x + hipOff.x, y: m.y + hipOff.y + ph.drop });
          for (let n = 0; n < 2; n++) for (const sd of ['L', 'R']) fcIK(g, lqRolePart(rid, 'shin' + sd), pre.T[sd], face);
        });
      }
      ppLayerSetKey(g, rid, true); g.ver = (g.ver || 0) + 1;
      if (!st && o.fx) {   // 🌑 bóng trên vạch đất theo đường đi (stand-out.js) + dấu bụi lúc chạm đất
        const gy = ph.u != null ? ground(ph.u).y : ph.g ? T.y : M0.y;
        const lip = { ...(g.lip || {}) }, nb = { ...(lip.nb || {}) }, cur = nb[rid] ? { ...nb[rid] } : {};
        cur.sd = { ...(cur.sd || { o: 0.32, w: 1 }), gy }; nb[rid] = cur; lip.nb = nb;
        if (ph.land) lip.lq = { ...(lip.lq || {}), [rid]: 1 }; else if (lip.lq) { const q = { ...lip.lq }; delete q[rid]; if (Object.keys(q).length) lip.lq = q; else delete lip.lq; }
        g.lip = lip;
      }
    });
    // frame sau đoạn nhảy trong cùng cảnh: ở lại chỗ đáp
    if (o.stay) {
      const sc = sceneList().find(x => x.a <= i0 && i0 <= x.b), end = sc ? sc.b + added.length : S.frames.length - 1;
      const last = added[added.length - 1], dl = (() => { const a = fcFeet(last, rid), b = F0; const pa = fcPre(last, rid, a), pb = fcPre(f0, rid, b); return { x: lqMid(pa.T).x - lqMid(pb.T).x, y: lqMid(pa.T).y - lqMid(pb.T).y }; })();
      for (let j = i0 + 1 + added.length; j <= end && j < S.frames.length; j++) { const fr = S.frames[j]; if (!fr.pp || !fr.pp[rid]) continue; fr.pp = { ...fr.pp }; const q = fr.pp[rid] = { ...fr.pp[rid] }; q.dx = (q.dx || 0) + dl.x; q.dy = (q.dy || 0) + dl.y; fr.ver++; fr.playKey = ''; }
    }
    const kAir = 2, kLand = 2 + nAir - 1;
    if (SFX.whoosh) sfx.push({ id: newId(), frameId: added[kAir].id, kind: 'whoosh', vol: 0.8 });
    if (SFX.step) sfx.push({ id: newId(), frameId: added[kLand].id, kind: 'step', vol: 1 });
    if (o.sfx !== false && sfx.length) { S.audio = S.audio || {}; S.audio.sfx = [...(S.audio.sfx || []), ...sfx]; }
    const seed = sxHash(rid + added[kAir].id);
    out.events = [
      { version: 1, id: 'lq-' + added[kAir].id, frameId: added[kAir].id, offsetMs: 0, actorId: rid, partId: rid, anchor: 'foot', kind: 'launch', targetId: null, strength: hi / 1.1, seed, x: M0.x, y: M0.y },
      { version: 1, id: 'lq-' + added[kLand].id, frameId: added[kLand].id, offsetMs: 0, actorId: rid, partId: rid, anchor: 'foot', kind: 'land', targetId: null, strength: hi / 1.1, seed: seed + 1, x: T.x, y: T.y }
    ];
    out.ids = added.map(g => g.id); out.land = added[kLand].id;
    return { addedFrames: added };
  });
  return out;
}
/* --- 🎋 gậy --- */
function lqNeed(rid, sides) {
  const miss = [];
  for (const sd of sides) for (const r of ['arm' + sd, 'fore' + sd]) if (!lqRolePart(rid, r)) miss.push(r);
  return miss;
}
function lqTellMiss(rid, miss) { toast(`🎋 ${lyrName(ppPart(rid))} thiếu ${miss.map(x => PP_ROLES[x] + ' (' + x + ')').join(', ')}: gán vai trò cho mảnh rồi thử lại`, 5000); }
// chỗ cầm của gậy (toạ độ khung, chưa chiếu) ở frame f
const lqGripAt = (p, f) => { const M = lqMats(f), g = lqGrip(p); return M[p.id] ? mApply(M[p.id], g.x, g.y) : null; };
// ma trận gậy khi đeo chéo sau lưng (chưa chiếu): chỗ cầm ở vai bên tay sẽ rút, thân gậy chéo theo thân
function lqBackMat(p, rid, f, sd) {
  const M = lqMats(f), t = lqTorso(rid); if (!M[t.id]) return null;
  const arm = lqRolePart(rid, 'arm' + sd), Mt = M[t.id], ta = Math.atan2(Mt[1], Mt[0]);   // góc trục ngang của thân
  const sh = arm ? mApply(M[arm.id], arm.px, arm.py) : mApply(Mt, t.px, t.py);
  const c = tgCenter(t), C = mApply(Mt, c.x, c.y), up = ta - Math.PI / 2;   // hướng "lên" của thân
  const side = sh.x >= C.x ? 1 : -1, ang = up + side * 0.55;   // nghiêng về phía vai đó
  const g = lqGrip(p), s = Math.hypot(Mt[0], Mt[1]) || 1, q0 = (f.pp && f.pp[p.id]) || {}, ps = Math.abs(q0.sx || 1);
  const Gx = lerp(C.x, sh.x, 0.85), Gy = lerp(C.y, sh.y, 0.85);
  const th = ang - lqAxisDeg(p) * DEG;
  return mMul(mMul(mMul(mT(Gx, Gy), mR(th)), mS(ps * Math.min(1.2, s), ps * Math.min(1.2, s))), mT(-g.x, -g.y));
}
function lqReady(rid, sd, p) {
  if (!p) return { err: 'nostaff' };
  const miss = lqNeed(rid, [sd]); if (miss.length) { lqTellMiss(rid, miss); return { err: 'roles', roles: miss }; }
  return null;
}
// 🎒 đeo lên lưng từ frame này trở đi
async function lqBack(pid, rid, sd = LQ.side) {
  const p = ppPart(pid), bad = lqReady(rid, sd, p); if (bad) return bad;
  await ppSnapStep(async () => {
    const f = curFrame(), Mw = lqBackMat(p, rid, f, sd); if (!Mw) return;
    p.tg = null;   // 🎋 chỗ giữ thay cho 🎯 gắn theo cũ
    const fl = { ...(f.pp || {}) }; f.pp = fl; f.pp[p.id] = { ...prPoseFromM(p, Mw, { lip: f.lip && f.lip.mv ? { mv: f.lip.mv } : null }) }; delete f.pp[p.id].hd;
    const key = lqLink(p, f, lqTorso(rid).id, 'back'); if (!key) return;
    lqSetHd(p, lqRange(S.cur, S.frames.length - 1), key);
    if (S.cur > 0 && !S.frames.slice(0, S.cur).some(fr => fr.pp && fr.pp[p.id] && fr.pp[p.id].hd)) lqSetHd(p, [S.cur - 1], null);
  });
  ppSyncBar(); requestRender(); toast('🎒 Gậy đeo sau lưng từ frame này', 2200); return { ok: 1 };
}
// cẳng tay `lo` của tay sd với tới điểm T (chưa chiếu) ở frame g, vài lượt IK
function lqReach(g, rid, sd, T) { const lo = lqHand(rid, sd); fcNoStg(g, () => { for (let n = 0; n < 4; n++) ppIKDrag(lo, T, g); }); }
// 🗡 rút gậy từ lưng ra tay sd: 3 frame với ra sau, nắm, 3 frame đưa ra trước
async function lqDraw(pid, rid, sd = LQ.side) {
  const p = ppPart(pid), bad = lqReady(rid, sd, p); if (bad) return bad;
  const i0 = S.cur, f0 = S.frames[i0], fd = Math.max(20, fpsMs());
  if (!lqSlot(p, ppPoseFor0(f0))) { const b = await lqBack(pid, rid, sd); if (b.err) return b; }
  const dir = Math.sign((lqMats(f0)[lqTorso(rid).id] || [1])[0]) || 1;
  const ready = lqMir({ armR: 30, foreR: -25 }, dir), rv = Object.values(ready), rdy = { ['arm' + sd]: rv[0], ['fore' + sd]: rv[1] };
  let out = null;
  await ppSnapStep(async () => {
    const added = await lqAddAfter(i0, 7, fd), G = lqGripAt(p, f0), H0 = lqTip(lqMats(f0), lqHand(rid, sd));
    added.forEach((g, k) => {
      g.pp = ppClone(f0.pp || {}); ppLayerSetKey(g, rid, true);
      if (k < 3) lqReach(g, rid, sd, { x: lerp(H0.x, G.x, (k + 1) / 3), y: lerp(H0.y, G.y, (k + 1) / 3) });
      else { const a = lqLimbAbs(added[2], rid, ['arm' + sd, 'fore' + sd]); ppApplyAbs(g, lqMixAbs(a, rdy, Math.min(1, (k - 2) / 3)), rid); }
      g.ver = (g.ver || 0) + 1;
    });
    const key = lqLink(p, added[2], lqHand(rid, sd).id, sd);
    if (key) lqSetHd(p, lqRange(i0 + 3, S.frames.length - 1), key);
    lqSetHd(p, lqRange(i0 + 1, i0 + 2), (f0.pp && f0.pp[p.id] && f0.pp[p.id].hd) || null);
    if (SFX.whoosh) { S.audio = S.audio || {}; S.audio.sfx = [...(S.audio.sfx || []), { id: newId(), frameId: added[3].id, kind: 'whoosh', vol: 0.6 }]; }
    out = { ok: 1, grab: added[2].id, ids: added.map(g => g.id) };
    return { addedFrames: added };
  });
  toast(`🗡 Rút gậy ra tay ${sd === 'L' ? 'trái' : 'phải'}`, 2000); return out;
}
// 🔄 đổi sang tay kia: 3 frame 2 tay gặp nhau trước ngực, tay kia nhận, 2 frame tay cũ buông về
async function lqSwap(pid, rid) {
  const p = ppPart(pid), i0 = S.cur, f0 = S.frames[i0]; if (!p) return { err: 'nostaff' };
  const sl = lqSlot(p, ppPoseFor0(f0)); if (!sl || sl.k === 'back') { toast('🔄 Gậy chưa ở trong tay ở frame này: 🗡 Rút ra tay trước', 3000); return { err: 'nothand' }; }
  const from = sl.k, to = from === 'L' ? 'R' : 'L', miss = lqNeed(rid, [to]); if (miss.length) { lqTellMiss(rid, miss); return { err: 'roles', roles: miss }; }
  const fd = Math.max(20, fpsMs()); let out = null;
  await ppSnapStep(async () => {
    const added = await lqAddAfter(i0, 5, fd), M = lqMats(f0), t = lqTorso(rid), c = tgCenter(t), C = mApply(M[t.id], c.x, c.y);
    const Ha = lqTip(M, lqHand(rid, from)), Hb = lqTip(M, lqHand(rid, to)), meet = { x: lerp(C.x, (Ha.x + Hb.x) / 2, 0.6), y: lerp(C.y, (Ha.y + Hb.y) / 2, 0.6) };
    const back0 = lqLimbAbs(f0, rid, ['arm' + from, 'fore' + from]);
    added.forEach((g, k) => {
      g.pp = ppClone(f0.pp || {}); ppLayerSetKey(g, rid, true);
      if (k < 3) { const u = (k + 1) / 3; lqReach(g, rid, from, { x: lerp(Ha.x, meet.x, u), y: lerp(Ha.y, meet.y, u) }); }
      else { ppApplyAbs(g, lqMixAbs(lqLimbAbs(added[2], rid, ['arm' + from, 'fore' + from]), back0, (k - 2) / 2), rid); }
      g.ver = (g.ver || 0) + 1;
    });
    // tay kia tới đúng chỗ cầm của gậy ở frame gặp nhau
    const Gm = lqGripAt(p, added[2]);
    for (const k of [2, 3, 4]) { const g = added[k], Hb0 = lqTip(lqMats(g), lqHand(rid, to)); lqReach(g, rid, to, k === 2 ? Gm : { x: lerp(Hb0.x, Gm.x, 1), y: lerp(Hb0.y, Gm.y, 1) }); }
    lqReach(added[1], rid, to, { x: lerp(Hb.x, Gm.x, 0.6), y: lerp(Hb.y, Gm.y, 0.6) }); lqReach(added[0], rid, to, { x: lerp(Hb.x, Gm.x, 0.3), y: lerp(Hb.y, Gm.y, 0.3) });
    const key = lqLink(p, added[2], lqHand(rid, to).id, to);
    if (key) lqSetHd(p, lqRange(i0 + 3, S.frames.length - 1), key);
    out = { ok: 1, swap: added[2].id, to, ids: added.map(g => g.id) };
    return { addedFrames: added };
  });
  toast(`🔄 Gậy sang tay ${to === 'L' ? 'trái' : 'phải'}`, 2000); return out;
}
// 🎒 cất lên lưng: 3 frame tay đưa gậy ra sau (2 frame cuối gậy chuyển dần về chỗ trên lưng), 2 frame tay buông về
async function lqStow(pid, rid) {
  const p = ppPart(pid), i0 = S.cur, f0 = S.frames[i0]; if (!p) return { err: 'nostaff' };
  const sl = lqSlot(p, ppPoseFor0(f0)); if (!sl || sl.k === 'back') { toast('🎒 Gậy không ở trong tay ở frame này', 2500); return { err: 'nothand' }; }
  const sd = sl.k, fd = Math.max(20, fpsMs()); let out = null;
  await ppSnapStep(async () => {
    const added = await lqAddAfter(i0, 5, fd), Mb = lqBackMat(p, rid, f0, sd), g0 = lqGrip(p), Gb = mApply(Mb, g0.x, g0.y), H0 = lqTip(lqMats(f0), lqHand(rid, sd));
    const arm0 = lqLimbAbs(f0, rid, ['arm' + sd, 'fore' + sd]);
    added.forEach((g, k) => {
      g.pp = ppClone(f0.pp || {}); ppLayerSetKey(g, rid, true);
      if (k < 3) lqReach(g, rid, sd, { x: lerp(H0.x, Gb.x, (k + 1) / 3), y: lerp(H0.y, Gb.y, (k + 1) / 3) });
      else ppApplyAbs(g, lqMixAbs(lqLimbAbs(added[2], rid, ['arm' + sd, 'fore' + sd]), arm0, (k - 2) / 2), rid);
      g.ver = (g.ver || 0) + 1;
    });
    // chỗ giữ trên lưng đo ở frame cuối của lần với (gậy đặt đúng lúc đó)
    const fb = added[2], Mb2 = lqBackMat(p, rid, fb, sd), keep = fb.pp; fb.pp = { ...fb.pp, [p.id]: { ...prPoseFromM(p, Mb2, fb) } };
    const key = lqLink(p, fb, lqTorso(rid).id, 'back'); fb.pp = keep;
    lqSetHd(p, lqRange(i0 + 1, i0 + 1), ppPoseFor0(f0)[p.id].hd);
    // frame 2: nửa đường giữa trong tay và trên lưng (ghi thẳng tư thế, không theo ai)
    { const g = added[1], Mh = fcNoStg(g, () => ppMats(ppPoseFor0(g))[p.id]), Mb1 = lqBackMat(p, rid, g, sd);
      const A0 = mApply(Mh, g0.x, g0.y), B0 = mApply(Mb1, g0.x, g0.y), a0 = Math.atan2(Mh[1], Mh[0]), b0 = Math.atan2(Mb1[1], Mb1[0]), s = Math.hypot(Mh[0], Mh[1]);
      const th = a0 + wrapRad(b0 - a0) * 0.5, X = lerp(A0.x, B0.x, 0.5), Y = lerp(A0.y, B0.y, 0.5), det = Mh[0] * Mh[3] - Mh[1] * Mh[2];
      const Mm = mMul(mMul(mMul(mT(X, Y), mR(th)), mS(s, det < 0 ? -s : s)), mT(-g0.x, -g0.y));
      g.pp = { ...g.pp, [p.id]: { ...prPoseFromM(p, Mm, g), tgo: 1 } }; ppLayerSetKey(g, p.id, true); }
    if (key) lqSetHd(p, lqRange(i0 + 3, S.frames.length - 1), key);
    out = { ok: 1, stow: added[2].id, ids: added.map(g => g.id) };
    return { addedFrames: added };
  });
  toast('🎒 Đã cất gậy lên lưng', 2000); return out;
}
/* --- dấu bụi khi không có sân khấu (stage-fx.js gọi) --- */
function lqLandEvents() {
  if (!S.pp) return [];
  const T = frameStartTimes(), out = [];
  S.frames.forEach((f, i) => {
    const m = f.lip && f.lip.lq; if (!m) return;
    for (const rid in m) {
      const r = ppPart(rid); if (!r || r.lh || stgHas(f, rid)) continue;
      const F = lqMid(fcFeet(f, rid)); if (!F) continue;
      out.push({ k: 'land', t: T[i], x: F.x, y: F.y, s: 1, seed: sxHash(rid + f.id), scene: sxSceneOf(i), id: rid, v: 0.8 });
    }
  });
  return out;
}
/* --- 🎯 chọn điểm đáp trên khung --- */
function lqStartPick(rid) {
  if (!ppPart(rid)) return;
  if (S.tool !== 'puppet') setTool('puppet');
  lqPick = { rid }; requestRender();
  toast('🕊 Chạm chỗ muốn đáp xuống (giữa 2 bàn chân). Esc = huỷ', 4000);
}
function lqPickAt(pt) {
  if (!lqPick) return false;
  const rid = lqPick.rid; lqPick = null; requestRender();
  lqJump(rid, { x: pt.x, y: pt.y }).then(r => { if (r && !r.err) { toast(`🕊 Khinh công: ${r.n} frame, đáp đúng chỗ đã chạm. Bấm Phát để xem`, 3500); playRangeOnce && playRangeOnce(r.at, r.at + r.n); } });
  return true;
}
function lqPickDraw(c, f, px) {
  if (!lqPick || playing) return;
  const F = lqMid(fcFeet(f, lqPick.rid)); if (!F) return;
  c.save(); c.lineWidth = 3 * px; c.strokeStyle = '#00c7be'; c.setLineDash([6 * px, 6 * px]);
  c.beginPath(); c.ellipse(F.x, F.y, 22 * px, 8 * px, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
  c.font = `${14 * px}px sans-serif`; c.textAlign = 'center'; c.fillStyle = '#00c7be'; c.fillText('🕊 điểm bật', F.x, F.y + 24 * px); c.restore();
}
/* --- hộp thoại --- */
const lqPeople = () => (typeof lyrOrder === 'function' ? lyrOrder() : []).filter(r => !r.ob && lyrParts(r.id).length > 1);
async function lqDialog() {
  if (!S.pp || !S.pp.parts.length) { toast('Cần nhân vật ghép trước'); return; }
  const people = lqPeople(); if (!people.length) { toast('Chưa có nhân vật nhiều mảnh (đầu, thân, tay, chân) để nhảy'); return; }
  const sel = ppSel && ppPart(ppSel), sr = sel && (ppCharOf(sel) || sel.id);
  let rid = (people.find(r => r.id === sr) || people[0]).id;
  const staffs = () => lqStaffs();
  const f = curFrame();
  const opt = (v, t, on) => `<option value="${escHtml(v)}" ${on ? 'selected' : ''}>${escHtml(t)}</option>`;
  const F = lqMid(fcFeet(f, rid)) || { x: W / 2, y: H * 0.8 };
  const v = await modal({ title: '🕊 Khinh công & 🎋 gậy',
    html: `<label class="lbl">Nhân vật <select style="min-height:40px" id="lqWho" aria-label="Nhân vật">${people.map(r => opt(r.id, lyrName(r), r.id === rid)).join('')}</select></label>
<h4 style="margin:10px 0 4px">🕊 Nhảy tới điểm đáp (bật ở frame này)</h4>
<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
<label class="lbl">Cao <select style="min-height:40px" id="lqHi" aria-label="Độ cao">${LQ_HI.map(h => opt(h[0], h[1], h[0] === LQ.hi)).join('')}</select></label>
<label class="lbl">Bay <input id="lqAir" type="number" min="0.2" max="3" step="0.1" value="${LQ.air}" style="width:64px;min-height:40px" aria-label="Thời gian bay (giây)"> giây</label>
<label class="lbl">Đáp X <input id="lqX" type="number" step="1" value="${Math.round(F.x)}" style="width:74px;min-height:40px" aria-label="Điểm đáp X"></label>
<label class="lbl">Y <input id="lqY" type="number" step="1" value="${Math.round(F.y)}" style="width:74px;min-height:40px" aria-label="Điểm đáp Y"></label></div>
<label class="lbl" style="display:flex;gap:6px;align-items:center;min-height:40px"><input type="checkbox" id="lqStay" ${LQ.stay ? 'checked' : ''} style="width:22px;height:22px">Ở lại chỗ đáp ở các frame sau</label>
<label class="lbl" style="display:flex;gap:6px;align-items:center;min-height:40px"><input type="checkbox" id="lqFx" ${LQ.fx ? 'checked' : ''} style="width:22px;height:22px">🌑 Bóng + 💨 bụi khi đáp (có 🏟 sân khấu thì luôn có)</label>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px"><button class="chip" id="lqPickBtn" style="min-height:44px">🎯 Chạm chỗ đáp trên khung</button><button class="chip on" id="lqGoBtn" style="min-height:44px">🕊 Nhảy tới X, Y</button></div>
<h4 style="margin:12px 0 4px">🎋 Gậy (từ frame này)</h4><div id="lqStaffBox"></div>`,
    onOpen: (ov, close) => {
      const done = (v, extra) => { LQ_LAST = { ...extra }; close(v); };
      const box = ov.querySelector('#lqStaffBox');
      const draw = () => {
        const ss = staffs();
        if (!ss.length) { box.innerHTML = '<div class="lbl">Chưa có gậy. Thêm từ Kho → Hình → 🗡 Đạo cụ (gậy, kiếm…).</div><button class="chip" data-lqa="lib" style="min-height:44px">🗡 Mở Kho đạo cụ</button>'; return; }
        box.innerHTML = `<label class="lbl">Đạo cụ <select style="min-height:40px" id="lqProp" aria-label="Đạo cụ">${ss.map(p => opt(p.id, lyrName(p), false)).join('')}</select></label>
<label class="lbl">Tay <select style="min-height:40px" id="lqSide" aria-label="Tay rút">${opt('R', 'Tay phải', LQ.side === 'R')}${opt('L', 'Tay trái', LQ.side === 'L')}</select></label>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${[['back', '🎒 Đeo lên lưng'], ['draw', '🗡 Rút ra tay'], ['swap', '🔄 Đổi tay'], ['stow', '🎒 Cất lên lưng']].map(([k, t]) => `<button class="chip" data-lqa="${k}" style="min-height:44px">${t}</button>`).join('')}</div>`;
      };
      draw();
      ov.querySelector('#lqWho').addEventListener('change', e => { rid = e.target.value; const P = lqMid(fcFeet(curFrame(), rid)); if (P) { ov.querySelector('#lqX').value = Math.round(P.x); ov.querySelector('#lqY').value = Math.round(P.y); } });
      const keep = () => { LQ.hi = ov.querySelector('#lqHi').value; LQ.air = clamp(+ov.querySelector('#lqAir').value || 0.6, 0.2, 3); LQ.stay = ov.querySelector('#lqStay').checked ? 1 : 0; LQ.fx = ov.querySelector('#lqFx').checked ? 1 : 0; const sd = ov.querySelector('#lqSide'); if (sd) LQ.side = sd.value; lqSave(); };
      ov.querySelector('#lqPickBtn').addEventListener('click', () => { keep(); done('pick'); });
      ov.querySelector('#lqGoBtn').addEventListener('click', () => { keep(); done('go', { x: ov.querySelector('#lqX').value, y: ov.querySelector('#lqY').value }); });
      box.addEventListener('click', e => { const b = e.target.closest('[data-lqa]'); if (!b) return; keep(); if (b.dataset.lqa === 'lib') { done(null); prOpenLib(); return; } done(b.dataset.lqa, { p: ov.querySelector('#lqProp').value }); });
    },
    buttons: [{ label: 'Đóng', value: null }] });
  return lqRun(v, rid);
}
let LQ_LAST = null;   // tham số của lần bấm cuối trong hộp thoại (ô X/Y, đạo cụ)
async function lqRun(v, rid) {
  const a = LQ_LAST || {}; LQ_LAST = null;
  if (!v) return null;
  if (v === 'pick') { lqStartPick(rid); return { pick: 1 }; }
  if (v === 'go') { const r = await lqJump(rid, { x: +a.x, y: +a.y }); if (r && !r.err) toast(`🕊 Khinh công: ${r.n} frame. Bấm Phát để xem`, 3000); return r; }
  const fn = { back: lqBack, draw: lqDraw, swap: lqSwap, stow: lqStow }[v]; if (!fn) return null;
  return fn(a.p, rid, LQ.side);
}
/* --- Thuộc tính → Layer: hàng 🎋 cho layer đạo cụ đang chọn --- */
function lqRows(s) {
  const p = s.p; if (!p || p.parent || !(p.prop || p.hs) || lyrParts(p.id).length !== 1) return [];
  const people = lqPeople(); if (!people.length) return [];
  const pose = ppPoseFor0(s.f), sl = lqSlot(p, pose), hp = sl && ppPart(sl.id), who = (hp && (ppCharOf(hp) || hp.id)) || people[0].id;
  const where = !sl ? 'Tự do' : sl.k === 'back' ? '🎒 Trên lưng' : sl.k === 'L' ? '🤚 Tay trái' : '🤚 Tay phải';
  return [{ k: 'lqs', label: '🎋 Gậy: ' + where, type: 'btn2', get: () => (sl ? sl.k : '') + who,
    btns: [['🎒 Lưng', () => lqBack(p.id, who, LQ.side)], ['🗡 Rút', () => lqDraw(p.id, who, LQ.side)], ['🔄 Đổi tay', () => lqSwap(p.id, who)], ['🎒 Cất', () => lqStow(p.id, who)]] }];
}
{ const row = $('#ppGests'), fc = $('#fcBtn'); if (row) { const b = document.createElement('button'); b.className = 'chip small'; b.id = 'lqBtn'; b.textContent = '🕊 Khinh công…'; b.title = 'Nhảy tới điểm đáp (bóng, bụi), rút gậy từ lưng ra tay, đổi tay, cất'; b.addEventListener('click', () => { setTool('puppet'); lqDialog(); }); if (fc) fc.after(b); else row.prepend(b); } }

/* ===== 🔗 Giữ liên kết của nhân vật nhiều góc khi lưu Kho, nhân bản, xoá góc (R1, bước 6) =====
   Mảnh trỏ tới nhau bằng id (parent, clipTo, fc, tg, sets, smart). Bản ghi 🧍 Kho dùng id riêng (charRid), nên lúc lưu và lúc
   thêm lại mọi chỗ trỏ phải đổi id cùng nhau, nếu không bản sao bị nối nhầm vào nhân vật gốc.
   - charRecIds(parts): id trong bản ghi của từng mảnh, KHÔNG trùng. 2 góc làm từ cùng 1 nhân vật trong Kho có cùng `cmp`, nên góc sau
     lấy id khác; charKeyRemap đổi khoá của 👕😀 `sets` và 🧠 `smart` theo.
   - tgRemap: 🎯 đích gắn theo; đích nằm ngoài nhân vật thì bỏ (null).
   - vwFillGap(rids): gọi TRƯỚC khi xoá layer: frame đang hiện góc sắp xoá thì hiện 1 góc còn lại của nhóm, chân đứng đúng chỗ cũ. */
function charRecIds(parts) {
  const out = new Map(), used = new Set();
  for (const q of parts) { let id = charRid(q); if (used.has(id)) id = used.has(q.id) ? newId() : q.id; used.add(id); out.set(q.id, id); }
  return out;
}
function charKeyRemap(root, parts, ids) {
  if (root.parent || (!root.sets && !root.smart)) return {};
  const m = new Map(); for (const q of parts) if ((ppCharOf(q) || q.id) === root.id && !m.has(charRid(q))) m.set(charRid(q), ids.get(q.id));
  const key = k => m.get(k) || k, obj = o => (o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [key(k), v])) : o);
  return { sets: root.sets ? root.sets.map(s => ({ ...s, v: obj(s.v) })) : null, smart: root.smart ? root.smart.map(s => ({ ...s, ctl: key(s.ctl), d: obj(s.d) })) : null };
}
/* 📐 hiệu chuẩn (p.rc, rig-calib.js) khi nhóm góc đổi. Hệ số cỡ đo theo góc chuẩn của NHÓM, nên:
   - rcJoin: góc vào nhóm khác thì bỏ cỡ + gốc toạ độ + dấu góc chuẩn, giữ mốc / chân / hướng / điểm cầm (của riêng hình đó).
   - rcHeir: góc chuẩn sắp rời nhóm (gone) → [góc nhận thay, hiệu chuẩn mới có chiều cao chung cũ], để các góc còn lại vẫn đúng cỡ. null = không cần. */
function rcJoin(rc) { if (!rjObj(rc)) return null; const c = { ...rc, s: null, o: null, d: { x: 0, y: 0 } }; delete c.ref; delete c.h; return rcBlank(c) ? null : c; }
function rcHeir(group, gone) {
  const rest = group.filter(r => !gone.includes(r)), old = gone.find(r => rcOf(r).ref); if (!old || !rest.some(r => rcDone(rcOf(r)))) return null;
  const done = rest.filter(r => rcDone(rcOf(r))), to = rcRefRoot(done), h = rcRef(group).height, c = { ...rcOf(to), ref: 1 }; if (h) c.h = h; return [to, c];
}
function rcLeave(group, gone) { const h = rcHeir(group, gone); if (h) h[0].rc = h[1]; }
function tgRemap(tg, map) { const id = tg && map(tg.id); return id ? { ...tg, id } : null; }
function vwFillGap(rids) {
  const gone = new Set(rids), seen = new Set(); let n = 0;
  for (const rid of rids) {
    const r = ppPart(rid); if (!r || !r.vw || seen.has(r.vw.g)) continue; seen.add(r.vw.g);
    const group = vwGroup(rid), rest = group.filter(q => !gone.has(q.id)), pick = rest.find(q => q.vw.k === 'front') || rest[0]; if (!pick) continue; rcLeave(group, group.filter(q => gone.has(q.id)));
    for (const s of group) if (gone.has(s.id)) {
      const fr = []; S.frames.forEach((f, i) => { if (vwOn(f, s) && !rest.some(q => vwOn(f, q))) fr.push(i); });
      if (fr.length) { vwDo(fr, s, pick, false, true); n += fr.length; }
      // 🎯 đồ gắn từ đầu vào góc này: đổi đích gốc sang cùng bộ phận của góc còn lại, để các góc khác vẫn giữ được đồ
      const from = new Map(lyrParts(s.id).map(p => [p.id, p])), to = lyrParts(pick.id), moved = [], done = new Set(fr);
      for (const q of S.pp.parts) {
        const p = q.tg && !from.has(q.id) && from.get(q.tg.id), t = p && p.role && to.find(x => x.role === p.role); if (!t) continue;
        const a = ppTipOf(p), b = ppTipOf(t); moved.push([q, { ...q.tg, id: t.id, ...(q.tg.rel ? { rel: mMul(mT(b.x - a.x, b.y - a.y), q.tg.rel) } : {}) }]);
      }
      if (!moved.length) continue;
      const M0 = S.frames.map(f => ppMats(vwPose(f))); for (const [q, tg] of moved) q.tg = tg;
      // frame góc khác đang hiện: đồ vẫn vẽ đúng chỗ cũ (góc bị xoá đứng ẩn ở chỗ khác thì ghi chỗ cầm riêng cho frame đó)
      S.frames.forEach((f, i) => {
        if (done.has(i)) return; const M = ppMats(vwPose(f));
        for (const [q, tg] of moved) {
          const A = M0[i][q.id], B = M[q.id]; if (tg.k === 'aim' || !tgOn(q, f.pp) || f.pp?.[q.id]?.tgh || A.every((v, j) => Math.abs(v - B[j]) < (j < 4 ? 1e-3 : 0.25))) continue;
          const nq = { ...(f.pp[q.id] || {}), tgh: { id: tg.id, rel: mMul(mInv(M[tg.id]), A) } }; delete nq.viewTarget;
          f.pp = { ...f.pp, [q.id]: nq }; ppLayerSetKey(f, ppCharOf(q) || q.id, true);
        }
      });
    }
  }
  return n;
}
// gọi SAU khi xoá: bỏ id mảnh đã mất khỏi mọi frame (ẩn / đường đi / keyframe / đồ gắn theo), để lưu và ZIP không mang id chết
function ppDropIds(ids) {
  const cut = o => { if (!o || !Object.keys(o).some(k => ids.has(k))) return o; const r = Object.fromEntries(Object.entries(o).filter(([k]) => !ids.has(k))); return Object.keys(r).length ? r : undefined; };
  const put = (o, k) => { const v = cut(o[k]); if (v === o[k]) return; if (v) o[k] = v; else delete o[k]; };
  for (const f of S.frames) {
    if (f.lip) {
      const l = { ...f.lip }; for (const k of ['off', 'mv', 'nb', 'eb', 'm', 'ma', 'jg', 'bw']) put(l, k);
      if (l.stg) { l.stg = { ...l.stg }; put(l.stg, 'on'); put(l.stg, 'ns'); if (f.lip.stg.on && !l.stg.on) l.stg.on = {}; }
      f.lip = Object.keys(l).length ? l : null;
    }
    put(f, 'ppK'); put(f, 'ppE');
    if (f.pp) {
      f.pp = cut(f.pp) || {};
      for (const [id, q] of Object.entries(f.pp)) if (ids.has(q.viewTarget) || (q.tgh && ids.has(q.tgh.id))) { const c = { ...q }; if (ids.has(c.viewTarget)) delete c.viewTarget; if (c.tgh && ids.has(c.tgh.id)) delete c.tgh; f.pp[id] = c; }
    }
  }
}
// 🗑 Xoá mảnh on the root of a view would split it into loose layers that show on top of the other views
function vwKeepRoot(p) {
  if (!p.vw || p.parent || vwGroup(p.id).length < 2 || !S.pp.parts.some(q => q.parent === p.id)) return false;
  toast('Đây là mảnh gốc của 1 góc nhân vật: gỡ góc ở 🔄 Góc nhân vật trước, hoặc 🗑 xoá cả nhân vật (góc này)', 4500); return true;
}

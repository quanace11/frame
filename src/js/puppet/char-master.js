/* ===== 📋 Hồ sơ gốc nhân vật (Character Master) =====
   Mỗi mục trong 🧍 Kho nhân vật là 1 hồ sơ gốc: hình chuẩn, mảnh + khớp + xương, hình thay thế (biểu cảm, trang phục),
   🎭 hành động, cộng thêm thông tin (note = mô tả, voice = giọng nói) và các phiên bản (char-lib.js: v, vers, "char:<id>@<v>").
   Nhân vật trong dự án nhớ hồ sơ của nó (mảnh gốc cm = {id, v}, mảnh cmp = id mảnh trong hồ sơ), nên:
   - 🔄 Cập nhật theo hồ sơ (cmApply): thay hình, khớp, xương, hình thay thế bằng bản trong hồ sơ, GIỮ id mảnh nên dáng ở mọi
     frame, keyframe, chỗ đứng, tên layer, ẩn/khoá vẫn như cũ; mảnh mới trong hồ sơ được thêm, mảnh hồ sơ đã bỏ thì bỏ; 1 bước undo.
   - ⧉ Nhân bản hồ sơ (cmClone): hồ sơ mới độc lập, bản gốc không đổi.
   - ↩ Dùng làm bản chính (cmPromote): chép 1 phiên bản cũ thành phiên bản mới nhất (không xoá gì).
   Tập 1 và tập 50 cùng dùng 1 hồ sơ, nên mặt/áo không đổi ngoài ý muốn; sửa nhân vật thì lưu thành phiên bản mới. */
// characters of this project that come from hồ sơ id
const cmLinked = id => ppRoots().filter(r => r.cm && r.cm.id === id);
// the kho has a newer version than a character of this project
const cmOutdated = e => cmLinked(e.id).some(r => (r.cm.v || 1) < charVer(e));
async function cmDec(png) { const bmp = await decodePng(png); const c = makeCanvas(bmp.width, bmp.height); c.getContext('2d').drawImage(bmp, 0, 0); bmp.close && bmp.close(); return c; }
function cmStats(rec) {
  const P = (rec && rec.parts) || [], root = P.find(m => !m.parent) || P[0] || {};
  return { n: P.length, roles: P.filter(m => m.role).length, bones: P.reduce((s, m) => s + ((m.sk && m.sk.b && m.sk.b.length) || 0), 0), alts: P.reduce((s, m) => s + ((m.alts && m.alts.length) || 0), 0), acts: (root.acts && root.acts.length) || 0 };
}
// replace the character holding rootId with a saved record (pictures, joints, bones, alts), keeping its poses on every frame
async function cmApplyRec(rootId, rec, link) {
  const r0 = ppPart(rootId), root = r0 && ppPart(ppCharOf(r0));
  if (!root || !rec || !rec.parts || !rec.parts.length) { toast('Không đọc được hồ sơ này'); return false; }
  if (rec.parts.filter(m => !m.parent && m.vw).length > 1) { toast('Hồ sơ này có nhiều góc: bấm ➕ Thêm để thêm cả nhóm, không áp lên 1 góc được', 4000); return false; }
  if (playing) stopPlay();
  const parts = charParts(root), mRoot = rec.parts.find(m => !m.parent) || rec.parts[0];
  // match pieces: the root to the root, then the same hồ sơ piece id, then the only piece with the same role
  const map = new Map([[mRoot.id, root]]), used = new Set([root]);
  for (const m of rec.parts) if (!map.has(m.id)) { const q = parts.find(x => !used.has(x) && charRid(x) === m.id); if (q) { map.set(m.id, q); used.add(q); } }
  for (const m of rec.parts) if (!map.has(m.id) && m.role) { const c = parts.filter(x => !used.has(x) && x.role === m.role); if (c.length === 1) { map.set(m.id, c[0]); used.add(c[0]); } }
  const pm = progress('Đang cập nhật nhân vật theo hồ sơ…'), dec = new Map();
  try { for (const m of rec.parts) { const alts = []; for (const a of (m.alts || [])) { try { alts.push({ c: await cmDec(a.png), png: a.png, ...ppAltMeta(a) }); } catch (err) { softFail('char-master:30', err); } } dec.set(m.id, { c: await cmDec(m.png), alts }); } }
  catch (err) { pm.close(); console.error(err); toast('Không đọc được hình trong hồ sơ'); return false; }
  pm.close();
  // the character stays where it stands: the hồ sơ is moved so its root joint sits on this root joint
  const dx = root.px - mRoot.px, dy = root.py - mRoot.py, suf = (String(root.name || '').match(/ \(NV\d+\)$/) || [''])[0];
  const out = await ppSnapStep(async () => {
    const pid = new Map(rec.parts.map(m => [m.id, map.has(m.id) ? map.get(m.id).id : newId()]));
    const byZ = rec.parts.slice().sort((a, b) => a.z - b.z), added = [];
    for (const m of rec.parts) {
      const d = dec.get(m.id), q = map.get(m.id);
      const body = { ...m, ox: m.ox + dx, oy: m.oy + dy, px: m.px + dx, py: m.py + dy, tip: m.tip ? { x: m.tip.x + dx, y: m.tip.y + dy } : null, asset: m.asset ? JSON.parse(JSON.stringify(m.asset)) : null,
        name: charBaseName(m.name) + suf, c: d.c, png: m.png, alts: d.alts, alpha: null, cmp: m.id, parent: m === mRoot ? null : pid.get(m.parent) || root.id,
        clipTo: pid.get(m.clipTo) || null, fc: faRemap(m.fc, id => pid.get(id) || null), tg: tgRemap(m.tg, id => pid.get(id)) || (q && q.tg) || null, rj: rjRemap(m.rj, id => pid.get(id) || null, dx, dy), rc: rcRemap(m.rc, id => pid.get(id) || null, dx, dy) };
      delete body.cm;
      if (q) {
        const keep = { id: q.id, z: q.z }; for (const k of ['lname', 'lh', 'lk']) if (q[k]) keep[k] = q[k];
        if (m === mRoot) {
          if (q.vw) keep.vw = q.vw;   // 🔄 views are this project's own
          if (q.vh) keep.vh = q.vh;   // 📜 so is what this character knows in this episode
          if (q.rj) keep.rj = q.rj;   // 🦴 so are the joint links: piece ids stay, rjCheck reports what no longer fits
          if (q.rc) keep.rc = q.rc; else if (q.vw) keep.rc = rcJoin(body.rc);   // 📐 and the calibration of this view
          keep.parent = q.parent || null; keep.cm = link ? { ...link } : q.cm; if (!keep.cm) delete keep.cm;
          const own = (q.sets || []).filter(s => !(m.sets || []).some(x => x.id === s.id));   // 👕😀 sets made in this project stay
          if (own.length || m.sets) keep.sets = [...(m.sets || []), ...own];
        }
        for (const k of Object.keys(q)) delete q[k];   // drop caches made from the old picture
        Object.assign(q, body, keep);
        const na = q.alts.length;   // a picture index past the new alts shows the main picture
        for (const f of S.frames) { const ps = f.pp && f.pp[q.id]; if (ps && ps.v > na) ps.v = 0; }
      } else {
        // a new piece goes right in front of the piece just behind it in the hồ sơ
        const k = byZ.indexOf(m); let z = root.z;
        for (let i = k - 1; i >= 0; i--) if (map.has(byZ[i].id)) { z = map.get(byZ[i].id).z; break; }
        const p = { ...body, id: pid.get(m.id), z: z + 0.001 * (added.length + 1) };
        added.push(p);
      }
    }
    // pieces that came from the hồ sơ and are no longer in it go; pieces added in this project stay (hung on the nearest kept piece)
    const gone = new Set(parts.filter(q => !used.has(q) && q.cmp));
    for (const q of parts) if (!gone.has(q) && q.parent) { let p = ppPart(q.parent); while (p && gone.has(p)) p = ppPart(p.parent); q.parent = p ? p.id : root.id; }
    S.pp.parts = S.pp.parts.filter(q => !gone.has(q)); S.pp.parts.push(...added); ppRenormZ();
    S.frames.forEach(f => { f.ver++; queueThumbFor(f); });
    return { added: added.length, gone: gone.size };
  });
  toast(`Đã cập nhật nhân vật theo hồ sơ${link ? ' (v' + link.v + ')' : ''}: dáng ở mọi frame giữ nguyên${out && out.added ? `, thêm ${out.added} mảnh` : ''}${out && out.gone ? `, bỏ ${out.gone} mảnh` : ''}. ↶ Hoàn tác để về như cũ`, 4500);
  return true;
}
async function cmApply(rootId, id, v) {
  const e = (await charLib()).find(x => x.id === id), rec = await charRecOf(id, v);
  return cmApplyRec(rootId, rec, e ? { id, v: v || charVer(e) } : null);
}
// ⧉ a new hồ sơ with the same character; the original is not touched
async function cmClone(id) {
  const e = (await charLib()).find(x => x.id === id), rec = await charRecOf(id); if (!e || !rec) return null;
  const extra = { from: id }; if (e.note) extra.profNote = e.note; if (e.voice) extra.voice = e.voice; if (e.views) extra.views = e.views;
  const out = await charPutRec(rec, { name: e.name + ' (bản sao)', n: rec.parts.length, thumb: e.thumb, note: `Nhân bản từ "${e.name}" v${charVer(e)}`, extra });
  if (out) toast(`Đã nhân bản thành "${e.name} (bản sao)" — sửa bản sao không ảnh hưởng bản gốc`, 4000);
  return out;
}
// ↩ an older version becomes the newest one (nothing is deleted)
async function cmPromote(id, v) {
  const e = (await charLib()).find(x => x.id === id), rec = await charRecOf(id, v); if (!e || !rec) return null;
  const out = await charPutRec(rec, { name: e.name, n: rec.parts.length, thumb: rec.thumb || e.thumb, into: id, note: `Lấy lại từ v${v}` });
  if (out) toast(`v${v} đã thành bản chính (v${out.v}). Nhân vật trong dự án: 📋 → 🔄 Cập nhật để dùng bản này`, 4500);
  return out;
}
const cmDate = t => t ? new Date(t).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
async function cmProfileDialog(id) {
  const e = (await charLib()).find(x => x.id === id); if (!e) { toast('Không thấy nhân vật này trong kho'); return null; }
  const rec = await charRecOf(id), st = cmStats(rec), cur = charVer(e);
  const sel = S.pp && ppPart(ppSel), selRoot = sel ? ppPart(ppCharOf(sel)) : null;
  const url = e.thumb ? URL.createObjectURL(e.thumb) : '';
  const inp = 'width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px';
  const linked = cmLinked(id);
  const linkHtml = linked.length ? `<div class="lbl" style="margin-top:10px"><b>Trong dự án này</b></div>` + linked.map(r => {
    const v = r.cm.v || 1;
    return `<div class="mrow" style="align-items:center;gap:8px"><span>${escHtml(r.lname || e.name)} · đang dùng v${v}</span>${v < cur ? `<button class="btn primary" data-up="${r.id}">🔄 Cập nhật lên v${cur}</button>` : '<span class="lbl">✓ bản mới nhất</span>'}</div>`;
  }).join('') : '';
  const vers = charVers(e).map(x => `<div class="cmVer mrow" data-v="${x.v}" style="align-items:center;gap:6px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:6px">
<span style="min-width:140px"><b>v${x.v}</b>${x.v === cur ? ' (bản chính)' : ''} · ${cmDate(x.t)}${x.n ? ` · ${x.n} mảnh` : ''}${x.note ? `<br><span class="lbl">${escHtml(x.note)}</span>` : ''}</span>
<button class="btn" data-vadd="${x.v}" title="Thêm phiên bản này vào dự án">➕ Thêm</button>
${selRoot ? `<button class="btn" data-vapply="${x.v}" title="Đổi nhân vật đang chọn sang phiên bản này, giữ dáng ở mọi frame">🔄 Áp cho nhân vật đang chọn</button>` : ''}
${x.v !== cur ? `<button class="btn" data-vpro="${x.v}" title="Chép phiên bản này thành bản mới nhất">↩ Dùng làm bản chính</button>` : ''}</div>`).join('');
  let act = null;
  const saveInfo = async () => {
    const L = await charLib(), it = L.find(x => x.id === id); if (!it) return;
    const q = s => document.querySelector('.cmProf ' + s);
    if (!q('#cmName')) return;
    it.name = q('#cmName').value.trim() || it.name; it.profNote = q('#cmNote').value.trim(); it.voice = q('#cmVoice').value.trim();
    if (!it.profNote) delete it.profNote; if (!it.voice) delete it.voice;
    await idbPut(CHAR_LIB_KEY, L);
  };
  try {
    await modal({ title: '📋 Hồ sơ gốc nhân vật', html: `<div class="cmProf">
<div style="display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap">
<div style="width:140px;height:160px;background:#fff;border-radius:12px;flex:none;display:flex;align-items:center;justify-content:center">${url ? `<img alt="" src="${url}" style="max-width:100%;max-height:100%">` : ''}</div>
<div style="flex:1;min-width:220px;display:flex;flex-direction:column;gap:8px">
<label class="lbl">Tên nhân vật<br><input id="cmName" maxlength="40" value="${escHtml(e.name)}" style="${inp}"></label>
<label class="lbl">Mô tả, tính cách, ghi chú tạo hình<br><textarea id="cmNote" rows="3" maxlength="600" style="${inp};resize:vertical">${escHtml(e.profNote || '')}</textarea></label>
<label class="lbl">Giọng nói<br><input id="cmVoice" maxlength="120" placeholder="vd. nam trẻ, nói nhanh, hơi khàn" value="${escHtml(e.voice || '')}" style="${inp}"></label>
</div></div>
<p class="lbl cmStats" style="margin:10px 0 0">Bản chính v${cur}: ${st.n} mảnh · ${st.roles} mảnh có vai trò${st.bones ? ` · ${st.bones} xương mềm` : ''} · ${st.alts} hình thay thế (biểu cảm, trang phục) · ${st.acts} 🎭 hành động${e.from ? ' · nhân bản từ hồ sơ khác' : ''}</p>
${linkHtml}
<div class="lbl" style="margin-top:10px"><b>Phiên bản</b> (mới trước). Lưu phiên bản mới: chọn nhân vật trong dự án → 🧍 Kho → 💾 Lưu nhân vật đang chọn.</div>
<div id="cmVers" style="display:flex;flex-direction:column;gap:6px;margin-top:6px">${vers}</div>
<div class="mrow" style="margin-top:10px"><button class="btn" id="cmClone" title="Tạo hồ sơ mới giống hệt; sửa bản sao không đổi bản gốc">⧉ Nhân bản hồ sơ</button></div>
</div>`, buttons: [{ label: 'Đóng', value: null, action: saveInfo }, { label: '💾 Lưu thông tin', primary: true, value: true, action: saveInfo }], onOpen: (ov, close) => {
      ov.querySelector('.dlg').classList.add('wide');
      const go = a => async () => { await saveInfo(); act = a; close(null); };
      ov.querySelectorAll('[data-up]').forEach(b => b.addEventListener('click', go({ k: 'up', rid: b.dataset.up })));
      ov.querySelectorAll('[data-vadd]').forEach(b => b.addEventListener('click', go({ k: 'add', v: +b.dataset.vadd })));
      ov.querySelectorAll('[data-vapply]').forEach(b => b.addEventListener('click', go({ k: 'apply', v: +b.dataset.vapply })));
      ov.querySelectorAll('[data-vpro]').forEach(b => b.addEventListener('click', go({ k: 'pro', v: +b.dataset.vpro })));
      ov.querySelector('#cmClone').addEventListener('click', go({ k: 'clone' }));
    } });
  } finally { if (url) URL.revokeObjectURL(url); }
  if (!act) return null;
  if (act.k === 'up') await cmApply(act.rid, id);
  else if (act.k === 'apply' && selRoot) await cmApply(selRoot.id, id, act.v);
  else if (act.k === 'add') { if (await charLibAdd(id, act.v)) await ppAskNew(ppCharOf(ppPart(ppSel))); }
  else if (act.k === 'pro') { await cmPromote(id, act.v); return cmProfileDialog(id); }
  else if (act.k === 'clone') { const o = await cmClone(id); return o ? cmProfileDialog(o.id) : null; }
  return act.k;   // the character was added / changed: the kho dialog can close
}

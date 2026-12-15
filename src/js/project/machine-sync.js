/* ===== ☁ Đồng bộ đồ dùng theo máy: 🏷 Kênh của tôi, ⭐ Font riêng, 💾 Kiểu của tôi =====
   Ba thứ này lưu THEO MÁY (IndexedDB, không nằm trong dự án). Khi ☁ đã nối, mỗi lần `syncOnce` chạy thì `msySync` gộp chúng
   với repo trong CÙNG commit với dự án: `m/<loại>.json` = {v, items: [...]} (byte = `{$b: sha}` → file `m/b/<sha>`).
   Gộp 3 chiều theo id, so với lần đồng bộ trước (IDB `msy-state` = {repo, k: {id: hash}}): chỉ máy này đổi → gửi, chỉ máy kia
   đổi → nhận, cả hai đổi 1 mục → giữ bản máy này; mục đã có lần trước mà 1 bên mất = bên đó đã xoá → xoá ở bên kia.
   ⏩ Video quá trình vẽ KHÔNG đồng bộ (ảnh chụp từng bước rất nặng, chỉ để xuất video ở máy đã vẽ).
   Thêm loại = 1 mục `MSY_KINDS` {read() → [{id, …}], write(items), name}. */
const MSY_KINDS = {
  brand: { name: '🏷 Kênh của tôi',
    read: async () => { const o = await idbGet(BR_KEY); return o && typeof o === 'object' ? [{ id: 'kit', o }] : []; },
    write: async items => { const it = items.find(x => x.id === 'kit'); if (it) await idbPut(BR_KEY, it.o); else await idbDel(BR_KEY); BR = { name: '', cols: ['#ffe14d', '#e0141e', '#111111'], ts: 'comic', intro: null, outro: null }; await brLoad(); } },
  fonts: { name: '⭐ Font riêng',
    read: async () => { const L = (await idbGet(UF_KEY)) || [], out = []; for (const e of L) { const b = await idbGet('ufont:' + e.id); if (b) out.push({ ...e, buf: b }); } return out; },
    write: async items => {
      const old = (await idbGet(UF_KEY)) || [], keep = new Set(items.map(x => x.id));
      for (const e of old) if (!keep.has(e.id)) await idbDel('ufont:' + e.id);
      for (const it of items) await idbPut('ufont:' + it.id, it.buf);
      await idbPut(UF_KEY, items.map(({ buf, ...e }) => e));
      for (const [n, ff] of UF.faces) if (!items.some(x => x.name === n)) { document.fonts.delete(ff); UF.faces.delete(n); }
      ufReadyP = null; UF.done = false; await ufReady();
    } },
  styles: { name: '💾 Kiểu của tôi',
    read: async () => { const v = (await idbGet(MS_KEY)) || {}, out = []; for (const g of Object.keys(MS_GROUPS)) for (const e of (Array.isArray(v[g]) ? v[g] : [])) out.push({ ...e, id: g + ':' + e.id, g }); return out; },
    write: async items => {
      const v = {}; for (const g of Object.keys(MS_GROUPS)) v[g] = [];
      for (const it of items) if (v[it.g]) { const { g, ...e } = it; v[g].push({ ...e, id: it.id.slice(g.length + 1) }); }
      for (const g of Object.keys(v)) v[g].sort((a, b) => (a.t || 0) - (b.t || 0));
      await idbPut(MS_KEY, v); await msLoad();
    } }
};
// value ↔ JSON: binaries become {$b: sha, $t} and travel as their own git blobs
async function msyEncode(v, files) {
  if (v == null || typeof v !== 'object') return v;
  if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) { const u8 = new Uint8Array(asU8(v)), sha = await gitSha(u8); files.set(sha, u8); return { $b: sha, $t: v instanceof ArrayBuffer ? 'ab' : 'u8' }; }
  if (typeof Blob !== 'undefined' && v instanceof Blob) { const u8 = new Uint8Array(await v.arrayBuffer()), sha = await gitSha(u8); files.set(sha, u8); return { $b: sha, $t: 'blob', $m: v.type }; }
  if (Array.isArray(v)) { const o = []; for (const x of v) o.push(await msyEncode(x, files)); return o; }
  const o = {}; for (const k of Object.keys(v)) o[k] = await msyEncode(v[k], files); return o;
}
async function msyDecode(v, getBin) {
  if (v == null || typeof v !== 'object') return v;
  if (Array.isArray(v)) { const o = []; for (const x of v) o.push(await msyDecode(x, getBin)); return o; }
  if (typeof v.$b === 'string') { const u8 = await getBin(v.$b), ab = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength); return v.$t === 'blob' ? new Blob([ab], { type: v.$m || '' }) : v.$t === 'u8' ? new Uint8Array(ab) : ab; }
  const o = {}; for (const k of Object.keys(v)) o[k] = await msyDecode(v[k], getBin); return o;
}
const msyHash = async j => gitSha(strU8(JSON.stringify(j)));
// three-way merge by id. base = {id: hash at last sync}; L/R = Map id → {j (encoded), h}
function msyMerge(base, L, R) {
  const out = new Map(), ids = new Set([...L.keys(), ...R.keys()]);
  for (const id of ids) {
    const l = L.get(id), r = R.get(id), b = base[id];
    if (l && r) out.set(id, l.h !== b ? l : r);              // both have it: the side that changed it wins (both changed → this device)
    else if (l) { if (!b || l.h !== b) out.set(id, l); }     // only here: new here, or the other device deleted it (keep it if edited here since)
    else if (r) { if (!b || r.h !== b) out.set(id, r); }     // only there: new there, or deleted here
  }
  return out;
}
async function msySync(cfg, { paths, edits, upBlob, getBin, readJson }) {
  const st0 = (await idbGet('msy-state').catch(e => { softFail('msy:state', e); return null; })) || {};
  const st = st0.repo === cfg.repo ? st0 : { repo: cfg.repo, k: {} }, res = { pushed: [], pulled: [] }, want = new Set();
  for (const [k, K] of Object.entries(MSY_KINDS)) {
    const files = new Map(), L = new Map(), R = new Map();
    for (const it of await K.read()) { const j = await msyEncode(it, files); L.set(it.id, { j, h: await msyHash(j) }); }
    const rj = await readJson('m/' + k + '.json');
    for (const j of (rj && rj.items) || []) if (j && j.id != null) R.set(j.id, { j, h: await msyHash(j) });
    const base = st.k[k] || {}, M = msyMerge(base, L, R), same = (A, B) => A.size === B.size && [...A].every(([id, x]) => B.has(id) && B.get(id).h === x.h);
    if (!same(M, R)) {   // the repo needs the merged list
      const used = new Set(); const scan = v => { if (v && typeof v === 'object') { if (typeof v.$b === 'string') used.add(v.$b); else Object.values(v).forEach(scan); } };
      for (const x of M.values()) scan(x.j);
      for (const sha of used) { if (!files.has(sha)) continue; const p = 'm/b/' + sha; if (paths.get(p) !== sha) { await upBlob(files.get(sha), sha); edits.push({ path: p, mode: '100644', type: 'blob', sha }); } }
      const u8 = strU8(JSON.stringify({ v: 1, items: [...M.values()].map(x => x.j) })), sha = await gitSha(u8);
      await upBlob(u8, sha); edits.push({ path: 'm/' + k + '.json', mode: '100644', type: 'blob', sha }); res.pushed.push(K.name);
    }
    if (!same(M, L)) { const items = []; for (const x of M.values()) items.push(await msyDecode(x.j, getBin)); await K.write(items); res.pulled.push(K.name); }
    const scan = v => { if (v && typeof v === 'object') { if (typeof v.$b === 'string') want.add('m/b/' + v.$b); else Object.values(v).forEach(scan); } };
    for (const x of M.values()) scan(x.j);
    st.k[k] = Object.fromEntries([...M].map(([id, x]) => [id, x.h]));
  }
  for (const p of paths.keys()) if (p.startsWith('m/b/') && !want.has(p) && !edits.some(e => e.path === p)) edits.push({ path: p, mode: '100644', type: 'blob', sha: null });
  await idbPut('msy-state', st);
  return res;
}
// a local change to one of them → sync a bit later (only when ☁ is on and auto)
function msyChanged() { if (typeof syncSoon === 'function') syncSoon(5000); }

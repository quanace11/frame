/* ===== 🔔 Sự kiện chuyển động: hụt · chạm thép · đặt chân, tách riêng (docs/kiem-va-cham.md) =====
   mvtScan() → {miss, steel, foot}, luôn tính lại từ tư thế thật, KHÔNG lưu. Mỗi sự kiện {id, type, i, fid, dt, t, by, x, y, key, off}:
     miss  💨 vũ khí vung gần người kia mà không chạm gì (kbScan) → tiếng gió ngắn, không bao giờ có tiếng thép
     steel 🛡 hai lưỡi chạm nhau thật (kbHits) → tiếng kim loại, do kbSync đặt
     foot  🦶 bàn chân vừa đứng lại / vừa chạm sàn sau khi đã dời hoặc nhấc → tiếng đế giày. Đo ở chỗ đế giày trên hình; đòn 🦶 có bàn chân
           trong toạ độ sân khấu (key.g) thì đo ở đó. Cắt cảnh, nhảy chỗ, đổi góc nhân vật không phải là một bước chân
   Tiếng = đoạn SFX thường có `me: {k: miss | foot, key}`. mvtPutFx chạy lại bao nhiêu lần cũng không sinh thêm tiếng; lúc phát hỏi lại mvtLive:
   động tác đã sửa, sự kiện không còn ở đó thì im. Chỉ ▶ phát / xuất mới có tiếng (scheduleAudio), tua hay kéo thước không phát gì.
   "Không tính" của người dùng = f.kb.k[key] = 'off' (chung với 🗡). ===== */
const MVT_KINDS = {
  miss: { name: 'Hụt', ic: '💨', kind: 'whoosh', kx: 'whoosh', vol: 0.6, len: 0.35, lead: 0.12 },   // lead: tiếng gió bắt đầu sớm để to nhất đúng lúc lướt qua
  steel: { name: 'Chạm thép', ic: '🛡', kind: 'kxclang', kx: 'weapon' },
  foot: { name: 'Đặt chân', ic: '🦶', kind: 'step', kx: 'land', vol: 0.5, lead: 0 },
};
const MVT_STILL = 0.2;    // bàn chân chậm hơn (chiều cao người / giây) = đang đứng
const MVT_MOVE = 0.04;    // phải dời / nhấc ít nhất chừng này (chiều cao người) mới là một bước mới
const MVT_LIFT = 0.025;   // cao hơn = đang nhấc
const MVT_GAP = 0.2;      // giây giữa 2 lần đặt của cùng một bàn chân
const MVT_NEAR = 0.12;    // giây: tiếng còn được coi là ở đúng sự kiện
const MVT = { sig: '', memo: null, ver: -1, at: 0 };
/* --- bàn chân ở từng frame --- */
// chỗ đế giày s của góc T: {x, y, z} chưa chia, u = 1 chiều cao người đo ở frame này, m = hệ đo; up = cao hơn sàn (null = chưa biết, so với chân kia), sx, sy = trên khung
function mvtSole(f, T, s, map, M, tall, key) {
  const q = fgTouchPt(map, M, 'foot' + s); if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return null;
  if (key && fgGOk(key.g)) { const g = key.g[s], k = Math.max(1, key.s); return { x: g.X, y: 0, z: g.Z, u: k, m: 'g', up: Math.max(0, g.H), sx: q.x, sy: q.y }; }
  const st = stgOf(f), c = c3Of(f);
  if (c) { const g = c3Ground(st, c, q.x, q.y), v = g && c3View(st, c, g.X, g.Z, 0); if (!g || !v || v.near) return null; return { x: g.X, y: 0, z: g.Z, u: Math.max(1, tall / v.s), m: 'c', up: null, sx: q.x, sy: q.y }; }   // máy 3D dời thì chân trên khung dời theo: tính trên sàn
  return { x: q.x, y: q.y, z: 0, u: tall, m: 'p', up: null, sx: q.x, sy: q.y };
}
// mỗi người 1 dãy: [{T, L, R, cut} | null] theo frame
function mvtPeople() {
  const groups = vwAll(), inG = new Set(groups.flat().map(r => r.id)), men = [...groups.map(g => ({ who: 'g' + g[0].vw.g, g })), ...ppRoots().filter(r => !inG.has(r.id) && !r.prop && !r.ob && !r.bp && !r.em).map(r => ({ who: r.id, g: [r] }))];
  const maps = new Map(), mapOf = (r, fl) => { const k = r.id + (fl ? 1 : 0); if (!maps.has(k)) { const m = fgMap0(r, fl); maps.set(k, ['L', 'R'].every(s => fgSoleOf(null, m, s)) ? m : null); } return maps.get(k); }, rows = men.map(() => []);
  S.frames.forEach((f, i) => {
    const P = ppPoseFor0(f); let M = null;
    men.forEach((m, n) => {
      const T = m.g.length > 1 ? vwShown(f, m.g) : vwOn(f, m.g[0]) ? m.g[0] : null, q = T && P && P[T.id], map = T && !(q && q.h) && mapOf(T, !!(q && q.fl)); if (!map) { rows[n].push(null); return; }
      M = M || ppMats(P); const tall = Math.max(20, kcTall(f, T.id)), key = T.vw ? r3At(T.vw.g, i) : null, L = mvtSole(f, T, 'L', map, M, tall, key), R = mvtSole(f, T, 'R', map, M, tall, key), was = rows[n][i - 1]; if (!L || !R) { rows[n].push(null); return; }
      rows[n].push({ T, L, R, cut: !was || !!f.scene, shift: false, hop: !!was && (was.T !== T || (was.L.up === null) !== (L.up === null)), free: !(key && fgGOk(key.g)) });
    });
  });
  // chia cho MỘT chiều cao (số giữa của cả phim): đo lại theo từng frame thì khuỵu gối, ngả người cũng làm bàn chân đứng yên "dời đi"
  rows.forEach(row => {
    const us = {}; for (const q of row) if (q) (us[q.L.m] = us[q.L.m] || []).push(q.L.u); for (const k in us) us[k] = us[k].sort((a, b) => a - b)[us[k].length >> 1];
    row.forEach((q, i) => {
      if (!q) return; for (const s of ['L', 'R']) { const k = us[q[s].m]; q[s].x /= k; q[s].y /= k; q[s].z /= k; }
      const was = row[i - 1], f = S.frames[i], { T, L, R } = q; if (q.cut) return; q.shift = q.hop; const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); q.cut = Math.min(d(was.L, L), d(was.R, R)) > 0.5 || (!q.shift && ppSegEase(i - 1, T.id) !== 'hold' && q.free && ppSnapChar(i - 1, f, T.id));
    });
  });
  return men.map((m, n) => ({ who: m.who, row: rows[n] })).filter(m => m.row.some(Boolean));
}
/* --- một dãy → các lần đặt chân [{i, s: 'L' | 'R' | 'LR'}] --- */
function mvtPlants(row, T) {
  const n = row.length, out = [], d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), last = { L: -9, R: -9 };
  for (let a = 0; a < n; a++) {
    if (!row[a]) continue; let b = a; while (b + 1 < n && row[b + 1] && !row[b + 1].cut) b++;
    const up = (i, s) => { const q = row[i][s]; return q.up !== null ? q.up : Math.max(row[i].L.y, row[i].R.y) - q.y; }, slow = (i, s) => i < b && !row[i + 1].shift && d(row[i][s], row[i + 1][s]) / Math.max(0.001, T[i + 1] - T[i]) < MVT_STILL;
    const calm = (i, s) => { let j = i; while (slow(j, s)) j++; return T[j] - T[i]; }; let floor = Math.max(row[a].L.y, row[a].R.y); const at = { L: row[a].L, R: row[a].R }, far = { L: 0, R: 0 };
    for (let i = a + 1; i <= b; i++) {
      if (row[i].shift) { for (const s of ['L', 'R']) at[s] = row[i][s]; floor = Math.max(row[i].L.y, row[i].R.y); continue; }   // đổi góc hình: chỗ vẽ bàn chân đổi, không phải bước
      // cả 2 chân đang ở trên không (nhảy): chỉ tính khi đã đứng hẳn
      const air = floor - Math.max(row[i].L.y, row[i].R.y) > 0.04;
      for (const s of ['L', 'R']) {
        const q = row[i][s]; far[s] = Math.max(far[s], d(q, at[s])); if (q.up > MVT_LIFT) far[s] = Math.max(far[s], MVT_MOVE); const still = slow(i, s);
        const down = up(i - 1, s) > MVT_LIFT && up(i, s) <= 0.01 && !air, rest = still && up(i, s) <= 0.06 && (!air || calm(i, s) >= 0.3);
        if (far[s] >= MVT_MOVE && (down || rest)) { if (T[i] - last[s] >= MVT_GAP) { out.push({ i, s }); last[s] = T[i]; } at[s] = q; far[s] = 0; floor = q.y; } else if (still && rest) at[s] = q;
      }
    }
    a = b;
  }
  out.sort((x, y) => x.i - y.i); return out.filter((e, k) => { const o = out.slice(0, k).reverse().find(z => !z.gone && z.s !== e.s && z.s !== 'LR' && T[e.i] - T[z.i] < 0.05); if (o) { o.s = 'LR'; e.gone = 1; } return !o; });   // 2 chân cùng chạm = 1 tiếng
}
/* --- cả phim --- */
// đòn 🦶 ghi sẵn từng pha: kiếm lướt nhanh vì đang bước, thu thế, đánh bằng tay kia hay đang bị đánh thì không phải một cú chém hụt
function mvtStrike(e) {
  const r = ppPart(e.by), g = r && r.vw && r.vw.g; if (!g) return true; let said = false;
  for (let i = Math.max(0, e.i - 3); i <= Math.min(S.frames.length - 1, e.i + 3); i++) { const k = r3KeyOf(S.frames[i], g), ph = k && rjObj(k.ph) ? k.ph : null; if (!ph || !ph.k) continue; said = true; if (ph.r !== 'def' && HN_OUT.test(ph.k) && !PS_ACTS[ph.a]) return true; }
  return !said;
}
const mvtEv = (type, i, dt, t, o) => ({ id: type + '|' + S.frames[i].id + '|' + o.key, type, i, fid: S.frames[i].id, dt, t, ...o, x: Math.round(o.x), y: Math.round(o.y) });
function mvtScan() {
  const out = { miss: [], steel: [], foot: [] }; if (!S.pp || !S.pp.parts.length) return out;
  const sig = kbSigNow() + kbJson(S.pp.parts.map(p => (p.parent ? 0 : [p.rj, p.vw]))); if (MVT.memo && MVT.sig === sig) return MVT.memo;
  const T = frameStartTimes(), k = kbScan();
  for (const e of k.events) if (e.auto === 'miss' ? e.set || mvtStrike(e) : e.kind === 'miss') out.miss.push(mvtEv('miss', e.i, e.dt, e.t, { by: e.by, weapon: e.a, to: e.to, x: e.x, y: e.y, key: e.key, off: e.kind !== 'miss' }));
  for (const e of kbHits(k)) out.steel.push(mvtEv('steel', e.i, e.dt, e.t, { by: e.by, weapon: e.a, to: e.to, other: e.b, x: e.x, y: e.y, key: e.key, off: false }));
  const keep = zdCam; zdCam = null; try { for (const m of mvtPeople()) for (const p of mvtPlants(m.row, T)) { const q = m.row[p.i], a = p.s === 'LR' ? { sx: (q.L.sx + q.R.sx) / 2, sy: Math.max(q.L.sy, q.R.sy) } : q[p.s], key = `foot|${m.who}|${p.s}`; out.foot.push(mvtEv('foot', p.i, 0, T[p.i], { by: q.T.id, side: p.s, x: a.sx, y: a.sy, key, off: kbUser(p.i, 'k', key) === 'off' })); } } finally { zdCam = keep; }
  out.foot.sort((a, b) => a.t - b.t); MVT.memo = out; MVT.sig = sig; return out;
}
/* --- tiếng --- */
const mvtOn = type => mvtScan()[type].filter(e => !e.off);
// sự kiện ứng với đoạn tiếng c; null = không còn ở đó
function mvtLive(c, T) {
  const K = c.me && MVT_KINDS[c.me.k], t = K && clipStart(c, 'sfx', T); if (!K || t == null) return null;
  let v = S.frames.length; for (const f of S.frames) v += f.ver; const now = performance.now(); if (!MVT.memo || v !== MVT.ver || now - MVT.at > 400) { mvtScan(); MVT.ver = v; MVT.at = now; }
  return ((MVT.memo || {})[c.me.k] || []).find(e => !e.off && e.key === c.me.key && Math.abs(Math.max(0, e.t - K.lead) - t) <= MVT_NEAR) || null;
}
// đặt / dời / bỏ tiếng của 1 loại cho khớp phim. Đã có tiếng cùng loại do người dùng hoặc 🥋 đặt sát đó thì không thêm. dry = chỉ đếm
function mvtPutFx(type, dry = false) {
  if (type === 'steel') return kbPutFx(0, S.frames.length - 1, null, dry);
  const K = MVT_KINDS[type], T = frameStartTimes(), all = (S.audio && S.audio.sfx) || [], ev = mvtOn(type), used = new Set(), out = [], n = { added: 0, removed: 0, kept: 0, moved: 0 }, want = e => { const c = { frameId: e.fid, dt: e.dt }; clipSetStart(c, 'sfx', e.t - K.lead, T); return c; };
  for (const c of all) {
    if (!c.me || c.me.k !== type) { out.push(c); continue; }
    const t = clipStart(c, 'sfx', T), e = t == null ? null : ev.find(q => !used.has(q) && q.key === c.me.key && Math.abs(Math.max(0, q.t - K.lead) - t) <= MVT_NEAR); if (!e) { n.removed++; continue; }
    used.add(e); n.kept++; const w = want(e); if (w.frameId === c.frameId && (w.dt || 0) === (c.dt || 0)) out.push(c); else { n.moved++; const o = { ...c, ...w }; if (w.dt === undefined) delete o.dt; out.push(o); }
  }
  const have = all.filter(c => !c.me && !c.kb && (c.kind === K.kind || c.kx === K.kx)).map(c => clipStart(c, 'sfx', T)).filter(t => t != null);
  for (const e of ev) { if (used.has(e) || have.some(t => Math.abs(t - e.t + K.lead) < 0.15 + K.lead)) continue; n.added++; out.push({ id: newId(), ...want(e), kind: K.kind, kx: K.kx, vol: K.vol, ...(K.len ? { len: K.len } : {}), me: { k: type, key: e.key } }); }
  if (!dry && (n.added || n.removed || n.moved)) S.audio = { ...(S.audio || {}), sfx: out }; return n;
}
const mvtSum = L => L.reduce((a, b) => ({ added: a.added + b.added, removed: a.removed + b.removed, kept: a.kept + b.kept, moved: a.moved + b.moved }));
// 1 bước hoàn tác; đã đúng chỗ thì không làm gì
async function mvtSync(types = Object.keys(MVT_KINDS)) {
  let r = mvtSum(types.map(k => mvtPutFx(k, true))); if (!(r.added || r.removed || r.moved)) return r;
  await ppSnapStep(() => { r = mvtSum(types.map(k => mvtPutFx(k))); }); if (typeof atlDraw === 'function') atlDraw(); return r;
}
// bỏ / tính lại 1 lần đặt chân
async function mvtCount(e, on) { await ppSnapStep(() => { for (const j of [e.i - 1, e.i, e.i + 1]) if (S.frames[j]) kbPut(S.frames[j], 'k', e.key, 0); if (!on) kbPut(S.frames[e.i], 'k', e.key, 'off'); if (S.audio && (S.audio.sfx || []).some(c => c.me && c.me.k === 'foot')) mvtPutFx('foot'); }); }
/* --- phần của bảng 🗡 Kiếm và va chạm --- */
function mvtHtml(btn, row) {
  const E = mvtScan(), T = frameStartTimes(), clips = k => ((S.audio && S.audio.sfx) || []).filter(c => c.me && c.me.k === k), line = (k, none, tail) => { const L = E[k].filter(e => !e.off), C = clips(k), live = C.filter(c => mvtLive(c, T)).length, K = MVT_KINDS[k]; return `<div ${row}><span style="flex:1;min-width:160px" id="mvt_${k}">${K.ic} ${L.length ? `${L.length} ${tail}, ${live} chỗ đã có tiếng` : none}${C.length > live ? `, ${C.length - live} tiếng cũ (đang im)` : ''}</span>${L.length || C.length ? `<button ${btn} data-mvts="${k}">Đặt tiếng</button>` : ''}</div>`; };
  return `<div class="lbl" style="margin-top:12px">Tiếng hụt và tiếng đặt chân</div>${line('miss', 'Chưa có cú vung hụt nào', 'cú vung hụt')}${line('foot', 'Chưa thấy lần đặt chân nào', 'lần đặt chân')}
${E.foot.length ? `<details id="mvtFeet"><summary style="min-height:42px;display:flex;align-items:center;cursor:pointer">Xem từng lần đặt chân ▾</summary>${E.foot.map((e, j) => `<div ${row}><span style="flex:1;min-width:140px">F${e.i + 1} · ${escHtml(mvtName(e))} · ${e.side === 'LR' ? 'hai chân' : e.side === 'L' ? 'chân trái' : 'chân phải'}${e.off ? ' <i>(không tính)</i>' : ''}</span><button ${btn} data-mvtg="${j}">Tới</button><button ${btn} data-mvto="${j}">${e.off ? 'Tính lại' : 'Không tính'}</button></div>`).join('')}</details>` : ''}`;
}
const mvtName = e => { const r = ppPart(e.by); return r ? (r.vw && r.vw.g ? vwCharName(vwGroup(r.id)) : lyrName(r)) : '?'; };
/* --- API cho AI ngoài --- */
{
  const bad = (code, message) => ({ ok: false, error: { code, message } }), out = o => JSON.parse(JSON.stringify({ ok: true, ...o })), run = async fn => { if (document.querySelector('.ov')) return bad('BUSY', 'Đang mở một hộp thoại, hãy đóng nó trước'); try { return await fn(); } catch (e) { softFail('motion-events:api', e); return bad('INTERNAL', String(e && e.message || e)); } };
  const pub = e => ({ id: e.id, type: e.type, frameIndex: e.i, frameId: e.fid, offset: e.dt, time: e.t, actorId: e.by, targetId: e.to || null, weaponId: e.weapon || null, otherWeaponId: e.other || null, foot: e.side || null, x: e.x, y: e.y, counted: !e.off });
  window.FrameStudioMotionEvents = Object.freeze({
    getSchema: () => out({ version: 1, types: Object.fromEntries(Object.entries(MVT_KINDS).map(([k, v]) => [k, v.name])), foot: 'L | R theo cơ thể nhân vật, LR = hai chân cùng chạm', note: 'Tính lại từ tư thế ở mỗi lần gọi. sync chạy lại không sinh thêm tiếng.' }),
    scan: () => { const E = mvtScan(); return out({ miss: E.miss.map(pub), steel: E.steel.map(pub), foot: E.foot.map(pub) }); },
    sync: o => run(async () => { const L = o && o.types !== undefined ? o.types : Object.keys(MVT_KINDS); if (!Array.isArray(L) || !L.length || L.some(k => !MVT_KINDS[k])) return bad('INVALID', 'types: mảng gồm miss, steel, foot'); return out(await mvtSync([...new Set(L)])); }),
    setCounted: (id, on) => run(async () => { const e = mvtScan().foot.find(q => q.id === id); if (!e) return bad('NOT_FOUND', 'Không có lần đặt chân này'); await mvtCount(e, on !== false); return out({}); }),
  });
}

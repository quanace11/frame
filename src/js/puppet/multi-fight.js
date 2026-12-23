/* ===== 👥 Biên đạo nhiều nhân vật: 1 đấu 2, 1 đấu 3 (Frame VL H6) =====
   Menu → Nhân vật `gwar` / 🔎 → gwDialog. Trận = danh sách lượt `{a, b, atk, re}` (a đánh b, b phản ứng như 🥋). Mỗi lượt là
   1 cặp riêng nên mỗi người có mục tiêu riêng và đổi mục tiêu giữa trận (lượt sau đánh người khác). gwApply = 1 ppSnapStep:
   - mỗi lượt chạy 🥋 fcApply({raw}) từ frame cuối của lượt trước (khoá chân, bước tới, nhịp E3 như đánh tay đôi);
   - NGAY sau mỗi lượt, người không đánh trong lượt đó (gwIdle) được làm chuyển động chờ trên các frame của lượt: thủ thế
     nhún (hông lên xuống, nghiêng nhẹ, bàn chân đứng yên bằng IK), giữ khoảng cách với người kia của mình (lại gần nếu xa
     quá `GW_FAR`, lùi nếu gần quá `GW_NEAR`), và không đứng chồng lên ai cùng độ sâu (< `GW_GAP` × cao). Di chuyển bằng
     bước dồn: bàn chân đứng yên tới khi người đi quá `GW_STEP` × cao thì đặt lại bàn chân (1 bên mỗi frame);
     vì làm ngay sau lượt nên lượt sau bắt đầu đúng từ dáng / chỗ người chờ đang đứng (không nhảy);
   - mọi frame của trận là keyframe của mọi người trong trận → sửa 1 người ở 1 frame không đổi người khác.
   Trước sau theo chiều sâu: 🏟 sân khấu bật cho mọi người trong trận (stgOrder vẽ xa trước, gần sau); người chờ giữ làn
   độ sâu của mình. Kết quả GW_OUT = {spans: [{a, b, from, to}], ...} cho kiểm tra. */
const GW_NEAR = 0.75, GW_FAR = 1.7, GW_GAP = 0.5, GW_STEP = 0.14, GW_V = 0.012, GW_ZTOL = 0.06, GW_CROUCH = 0.03, GW_SF = 3, GW_LIFT = 0.04;   // GW_CROUCH = hạ hông thủ thế (gối luôn hơi gập để IK giữ được bàn chân khi nghiêng)
let GW_OUT = null;
const gwTall = (f, rid) => kcTall(f, rid);
// gốc (thế giới chưa chiếu) + bàn chân của người rid
const gwFeet = (f, rid) => { const M = kcM(f), o = {}; for (const s of kcShins(rid)) o[s.id] = kcTip(f, s, M); return o; };
// người cùng làn độ sâu (bàn chân trên màn hình gần nhau theo chiều dọc)
const gwSameZ = (f, a, b) => { const A = kcFoot(f, a), B = kcFoot(f, b); return !!(A && B) && Math.abs(A.y - B.y) < GW_ZTOL * H; };
// chuyển động chờ của người rid trên các frame [i, j] (đều là bản chép, chưa có dáng riêng). st = trạng thái mang qua lượt
function gwIdle(i, j, rid, foe, st, others) {
  const T = frameStartTimes(), ph = st.ph;   // giây
  for (let k = i; k <= j; k++) {
    const g = S.frames[k], prev = S.frames[k - 1];
    kcCopyChar(g, st.base, rid); const q = ppQ(g, rid), tall = gwTall(st.base, rid), t = T[k] - T[i] + st.t0;
    // 🎯 khoảng cách tới đối thủ của mình + không chồng lên người cùng làn
    const x = kcFoot(prev, rid)?.x ?? 0, fx = foe ? fcX(g, foe) : null; let want = 0;
    if (foe != null) { const d = Math.abs(x - fx), s = Math.sign(x - fx) || st.side; if (d < GW_NEAR * tall) want = s * (GW_NEAR * tall - d); else if (d > GW_FAR * tall) want = -s * (d - GW_FAR * tall); }
    for (const o of others) {
      if (o === rid || !gwSameZ(prev, rid, o)) continue;
      const ox = kcFoot(prev, o)?.x; if (ox == null) continue; const d = Math.abs(x - ox), s = Math.sign(x - ox) || st.side;
      if (d < GW_GAP * tall) want = s * Math.max(Math.abs(want), GW_GAP * tall - d);
    }
    const v = clamp(want, -GW_V * tall, GW_V * tall); st.drift += v;
    // 🥋 thủ thế nhún: hạ hông GW_CROUCH rồi lên xuống + nghiêng nhẹ theo nhịp riêng của mỗi người
    const dip = GW_CROUCH * tall + 0.018 * tall * (0.5 - 0.5 * Math.cos(2 * Math.PI * t / 0.9 + ph)), lean = 1.5 * Math.sin(2 * Math.PI * t / 1.8 + ph * 1.7);
    q.dx = (q.dx || 0) + st.drift; q.dy = (q.dy || 0) + dip; q.r = (q.r || 0) + lean;
    // bước dồn: khi người đi xa chỗ trụ thì nhấc 1 bàn chân, đưa theo cung thấp trong GW_SF frame tới chỗ mới (1 bên mỗi lần)
    const ids = Object.keys(st.feet), T2 = {};
    if (!st.mv && Math.abs(st.drift - st.plant) > GW_STEP * tall && ids.length) {
      const id = ids[st.foot % ids.length]; st.mv = { id, a: { ...st.feet[id] }, k: 0 }; st.foot++;
    }
    if (st.mv) {
      const m = st.mv, u = ++m.k / GW_SF, to = st.feet0[m.id].x + st.drift;
      st.feet[m.id] = { x: m.a.x + (to - m.a.x) * kcEase(u), y: m.a.y };
      T2[m.id] = { x: st.feet[m.id].x, y: m.a.y - GW_LIFT * tall * Math.sin(Math.PI * u) };
      if (m.k >= GW_SF) { st.feet[m.id] = { x: to, y: m.a.y }; st.mv = null; if (st.foot % ids.length === 0) st.plant = st.drift; }
    }
    fcNoStg(g, () => { for (const s of kcShins(rid)) if (st.feet[s.id]) fcIK(g, s, T2[s.id] || st.feet[s.id], st.side); });
    ppLayerSetKey(g, rid, true); g.ver++; g.playKey = '';
  }
}
// lượt sai chỗ nào ('' = đúng), dùng chung cho gwApply và hộp thoại
function gwRowErr(r) {
  if (!r || !ppPart(r.a)) return 'chưa chọn người đánh';
  if (!ppPart(r.b)) return 'chưa chọn người bị đánh';
  if (r.a === r.b) return 'người đánh và người bị đánh đang là cùng 1 người';
  if (!Object.hasOwn(FC_ATK, r.atk)) return 'chưa chọn đòn đánh';
  if (!Object.hasOwn(FC_RE, r.re)) return 'chưa chọn phản ứng';
  return '';
}
const gwRowsErr = rows => { const k = rows.findIndex(gwRowErr); return k < 0 ? null : { k, text: `Lượt ${k + 1}: ${gwRowErr(rows[k])}` }; };
// o = {rows: [{a, b, atk, re}], idle (mặc định bật), dur, lock}
async function gwApply(o) {
  GW_OUT = null;
  const rows = Array.isArray(o.rows) ? o.rows : [];
  if (!rows.length) { toast('👥 Thêm ít nhất 1 lượt: người đánh, người bị đánh, đòn, phản ứng'); return null; }
  // Không âm thầm bỏ lượt sai: trận dựng ra sẽ khác danh sách người dùng vừa đặt.
  const bad = gwRowsErr(rows); if (bad) { toast(`👥 ${bad.text}. Chưa tạo trận.`, 3500); return null; }
  const ids = [...new Set(rows.flatMap(r => [r.a, r.b]))], i0 = S.cur, out = { spans: [], ids, i0 };
  await ppSnapStep(async () => {
    // 🏟 sân khấu cho mọi người trong trận (độ sâu → trước / sau)
    const f00 = S.frames[i0], st0 = stgOf(f00);
    if (!st0 || !stgOk(st0)) { const fy = Math.max(...ids.map(id => kcFoot(f00, id)?.y || 0)); stgPut(stgScene(), () => ({ hy: Math.round(Math.min(H * 0.42, fy - H * 0.12)), ry: Math.round(fy), on: Object.fromEntries(ids.map(id => [id, 1])) })); }
    else if (ids.some(id => !st0.on[id])) stgPut(stgScene(), s => (s ? { ...s, on: { ...s.on, ...Object.fromEntries(ids.map(id => [id, 1])) } } : s));
    const st = {};
    const mkState = (rid, f, k) => ({ base: f, drift: 0, plant: 0, foot: 0, t0: 0, ph: 1.3 * k + 0.4, side: 1, mv: null, feet: gwFeet(f, rid), feet0: gwFeet(f, rid) });
    ids.forEach((id, k) => { st[id] = mkState(id, S.frames[i0], k); });
    let at = i0;
    for (let n = 0; n < rows.length; n++) {
      const r = rows[n]; S.cur = at;
      const len = await fcApply({ a: r.a, b: r.b, beats: [{ by: 'a', atk: r.atk, re: r.re }], dur: o.dur || 80, fx: true, lock: o.lock !== false, reach: 'step', raw: 1 });
      if (!len) continue;
      out.spans.push({ a: r.a, b: r.b, from: at + 1, to: at + len });
      for (const id of [r.a, r.b]) st[id] = mkState(id, S.frames[at + len], ids.indexOf(id));   // chờ tiếp từ dáng cuối lượt
      if (o.idle !== false) for (const id of ids) {
        if (id === r.a || id === r.b) continue;
        // đối thủ của người chờ = người sẽ đánh với họ ở lượt sau gần nhất (không có thì lượt trước)
        const nx = rows.slice(n + 1).find(q => q.a === id || q.b === id) || rows.slice(0, n).reverse().find(q => q.a === id || q.b === id);
        const foe = nx ? (nx.a === id ? nx.b : nx.a) : null, s = st[id];
        s.side = foe ? (Math.sign((kcFoot(S.frames[at], id)?.x ?? 0) - fcX(S.frames[at], foe)) || 1) : 1;
        gwIdle(at + 1, at + len, id, foe, s, ids);
        s.t0 += frameStartTimes()[at + len + 1] - frameStartTimes()[at + 1];
      }
      at += len;
    }
    S.cur = i0;
    S.frames.forEach(f => { f.ver++; f.playKey = ''; });
    return { addedFrames: S.frames.slice(i0 + 1, at + 1) };
  });
  out.end = i0 + out.spans.reduce((s, p) => s + (p.to - p.from + 1), 0);
  GW_OUT = out;
  return out;
}
async function gwDialog() {
  const people = ppRoots().filter(r => lyrParts(r.id).some(p => /^fore[LR]$/.test(p.role)));
  if (people.length < 3) { toast('👥 Cần ít nhất 3 nhân vật có tay chân (1 đấu 2). Đánh tay đôi thì dùng 🥋 Đánh nhau…', 3500); return; }
  const nm = r => lyrName(r), opt = (arr, v) => arr.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${escHtml(t)}</option>`).join('');
  const P = people.map(r => [r.id, nm(r)]), A = Object.entries(FC_ATK).map(([k, v]) => [k, v[0]]), R = Object.entries(FC_RE).map(([k, v]) => [k, v[0]]);
  const sv = (() => { try { return JSON.parse(localStorage.getItem('fs-gw') || '{}'); } catch (e) { softFail('multi-fight:load', e); return {}; } })();
  const hero = people.some(r => r.id === sv.hero) ? sv.hero : people[0].id;
  const tpl = n => { const en = people.filter(r => r.id !== hero).slice(0, n).map(r => r.id), out = [];
    en.forEach((e, k) => { out.push({ a: e, b: hero, atk: k % 2 ? 'kick' : 'punch', re: 'block' }); out.push({ a: hero, b: e, atk: k % 2 ? 'punch' : 'kick', re: 'hit' }); });
    en.forEach(e => out.push({ a: hero, b: e, atk: 'punch', re: 'fall' })); return out; };
  let rows = Array.isArray(sv.rows) && !gwRowsErr(sv.rows) && sv.rows.every(r => people.some(p => p.id === r.a) && people.some(p => p.id === r.b)) ? sv.rows : tpl(2);
  const sty = 'min-height:44px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:15px;padding:4px';
  let go = false, idle = true;
  await modal({ title: '👥 Đánh nhiều người',
    html: `<p class="lbl" style="margin-top:0">Mỗi lượt: <b>ai</b> đánh <b>ai</b>, đòn gì, người kia phản ứng ra sao. Đổi người ở lượt sau = đổi mục tiêu. Người chưa ra đòn tự thủ thế, giữ khoảng cách, không đứng chồng.</p>
<div class="mrow" style="gap:6px;flex-wrap:wrap"><button class="chip small" data-gwt="2">1 đấu 2</button><button class="chip small" data-gwt="3">1 đấu 3</button>
<label class="chip small"><input type="checkbox" id="gwIdle" checked> Người chờ thủ thế + giữ khoảng cách</label></div>
<div id="gwRows" style="display:flex;flex-direction:column;gap:6px;margin-top:6px"></div>
<button class="chip small" id="gwAdd" style="margin-top:6px">＋ Lượt</button>`,
    onOpen: ov => {
      const box = ov.querySelector('#gwRows');
      const draw = () => {
        box.innerHTML = rows.map((r, k) => `<div class="mrow" style="gap:4px;flex-wrap:wrap" data-gwr="${k}">${k + 1}. <select data-f="a" style="${sty}">${opt(P, r.a)}</select> <select data-f="atk" style="${sty}">${opt(A, r.atk)}</select> → <select data-f="b" style="${sty}">${opt(P, r.b)}</select> <select data-f="re" style="${sty}">${opt(R, r.re)}</select> <button class="chip small" data-gwx="${k}" title="Bỏ lượt">✕</button></div>`).join('');
      };
      draw();
      box.addEventListener('change', e => { ov.querySelector('#gwErr')?.remove(); const row = e.target.closest('[data-gwr]'); if (row) rows[+row.dataset.gwr][e.target.dataset.f] = e.target.value; });
      box.addEventListener('click', e => { const x = e.target.closest('[data-gwx]'); if (x) { rows.splice(+x.dataset.gwx, 1); draw(); } });
      ov.querySelector('#gwAdd').addEventListener('click', () => { const l = rows[rows.length - 1] || { a: hero, b: people.find(r => r.id !== hero).id, atk: 'punch', re: 'block' }; rows.push({ ...l }); draw(); });
      ov.querySelectorAll('[data-gwt]').forEach(b => b.addEventListener('click', () => { rows = tpl(+b.dataset.gwt); draw(); }));
    },
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Tạo trận', primary: true, action: () => {
      // lượt sai: giữ hộp thoại, chỉ đúng lượt cần sửa
      const bad = rows.length ? gwRowsErr(rows) : { k: -1, text: 'Thêm ít nhất 1 lượt' };
      document.querySelector('#gwErr')?.remove();
      if (bad) {
        const el = document.createElement('p'), at = document.querySelector(`[data-gwr="${bad.k}"]`) || document.querySelector('#gwRows');
        el.id = 'gwErr'; el.className = 'lbl'; el.setAttribute('role', 'alert'); el.style.cssText = 'color:var(--danger);margin:2px 0;flex-basis:100%'; el.textContent = `⚠ ${bad.text}`;
        at.append(el); at.scrollIntoView({ block: 'nearest' }); return false;
      }
      go = true; idle = !!document.querySelector('#gwIdle')?.checked; } }] });
  if (!go) return;
  try { localStorage.setItem('fs-gw', JSON.stringify({ hero, rows })); } catch (e) { softFail('multi-fight:save', e); }
  await gwApply({ rows, idle });
  const r = GW_OUT;
  if (r && r.spans.length) { toast(`👥 Đã tạo ${r.spans.length} lượt (${r.end - r.i0} frame)`); playRangeOnce = [r.i0, Math.min(S.frames.length - 1, r.end)]; startPlay(); }
}

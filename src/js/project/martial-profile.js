/* ===== 📜 Hồ sơ võ học (docs/ho-so-vo-hoc.md): 5 thông tin tách riêng, mỗi thứ 1 chỗ lưu =====
   - Hồi truyện  `S.ser.hoi` = 1…6 (của cả dự án = 1 tập; thiếu = chưa chọn). KHÁC 📚 Hồi `f.act` của 🗂 Cấu trúc phim (đoạn trong video).
   - Địa hình    `f.dh` = chữ, ở frame ĐẦU cảnh như `f.scene` (H_FKEYS, 3 chỗ lưu, ZIP; frameCopyOf không chép).
   - Môn phái, võ học đã học, vũ khí: mảnh gốc của nhân vật `p.vh = {tb?, phai?, vk?, hoc?: [{n: tên, h: hồi học được, 0 = trước phim}]}`
     (qua ppPartMeta nên đi theo 🧍 Kho / ZIP / 📮; object MỚI mỗi lần đổi → undo tự động; nhân vật nhiều góc: mọi góc cùng 1 hồ sơ).
     `tb` = đây là Tiểu Bạch (1 / 0); thiếu thì đoán theo tên layer (không dấu).
   Tên môn, chiêu là CHỮ tự do; danh sách dưới chỉ là gợi ý để gõ nhanh, truyện đổi tên thì dữ liệu cũ vẫn mở được.
   ⚠ Tiểu Bạch ở Hồi I chưa phát kình: `vhWarnings()` tìm 🔮 chưởng lực (`p.zc`) và 🐉 hiệu ứng nội lực (`f.fv`) do cậu tung ra.
   Báo ở ✅ Kiểm tra trước khi xuất (`pfRuleKinh`), ngay lúc đặt chưởng / hiệu ứng (`vhNote`) và trong bảng. Chỉ báo, không sửa hình. */
const VH_HOI = ['I', 'II', 'III', 'IV', 'V', 'VI'], VH_MAX = 40;
const VH_LISTS = {
  phai: ['Thiếu Lâm', 'Thanh Vân Kiếm Phái', 'Đường Môn', 'Cái Bang', 'Huyết Y Giáo'],
  vk: ['Tay không', 'Kiếm', 'Gậy trúc', 'Ám khí', 'Chuông nhỏ'],
  dia: ['Quán mì', 'Cầu hẹp', 'Bến sông', 'Rừng trúc', 'Sân tập', 'Mái nhà'],
  hoc: ['Thanh Vân Cửu Kiếm', 'Hồi Triều Bát Chưởng', 'Khiên Ti Trảo', 'Trường Tức Công', 'Kim Chung Hộ Thể', 'Huyết Ảnh Bộ', 'Nhất Chỉ Thính Kình', 'Vô Tướng Tâm Pháp', 'Tam Thanh Linh', 'Mộng Liên Hương', 'Đồng Chu Trận', 'Tam Bộ Dư']
};
const VH_KINH = { zc: '🔮 chưởng lực', aura: '🌀 khí quanh cổ tay', dragon: '🐉 rồng', blast: '💥 nổ nội lực', beam: '☄ tia chỉ lực' };   // tia va chạm + bụi chân không phải nội lực
const vhText = v => (typeof v === 'string' ? v.trim().slice(0, VH_MAX) : '');
// đọc an toàn: file cũ / hỏng → bỏ phần không hiểu
function vhNorm(v) {
  const o = {}; if (!rjObj(v)) return o;
  if (v.tb === 0 || v.tb === 1) o.tb = v.tb;
  for (const k of ['phai', 'vk']) if (vhText(v[k])) o[k] = vhText(v[k]);
  const hoc = (Array.isArray(v.hoc) ? v.hoc : []).filter(q => rjObj(q) && vhText(q.n)).map(q => ({ n: vhText(q.n), h: Number.isInteger(q.h) && q.h >= 0 && q.h <= VH_HOI.length ? q.h : 0 }));
  if (hoc.length) o.hoc = hoc;
  return o;
}
const vhHoi = () => { const h = S.ser && S.ser.hoi; return Number.isInteger(h) && h >= 1 && h <= VH_HOI.length ? h : 0; };
const vhRoots = P => P.group || [P.root];
const vhOf = P => { const r = vhRoots(P).find(q => q.vh); return vhNorm(r && r.vh); };
const vhGuess = P => libNorm(P.name).includes('tieu bach');
const vhIsTB = (P, v = vhOf(P)) => (v.tb === undefined ? vhGuess(P) : !!v.tb);
// mọi lúc người P dùng nội lực: [{i, k}] theo thứ tự frame
function vhKinhOf(P) {
  const out = [], at = new Map(S.frames.map((f, i) => [f.id, i]));
  for (const r of vhRoots(P)) for (const z of zcList(r)) if (at.has(z.at)) out.push({ i: at.get(z.at), k: 'zc' });
  S.frames.forEach((f, i) => { if (f.fv) for (const e of fvOf(f)) if (e.g === P.id && VH_KINH[e.k]) out.push({ i, k: e.k }); });
  return out.sort((a, b) => a.i - b.i);
}
// hoi / get: xem thử bằng bản nháp của bảng; thiếu = dữ liệu đang lưu
function vhWarnings(hoi = vhHoi(), get = vhOf) {
  const out = []; if (!S.pp || hoi > 1) return out;
  for (const P of fvPeople()) {
    if (!vhIsTB(P, get(P))) continue; const L = vhKinhOf(P); if (!L.length) continue;
    const fr = [...new Set(L.map(q => q.i))], what = [...new Set(L.map(q => VH_KINH[q.k]))].join(', '), where = `frame ${fr.slice(0, 6).map(i => i + 1).join(', ')}${fr.length > 6 ? '…' : ''}`;
    out.push(hoi ? { lv: 'red', text: `${P.name} phát kình ở Hồi I (${what}, ${where}). Hồi I cậu chưa biết phát kình`, i: fr[0], vh: 1 }
      : { lv: 'yel', text: `${P.name} dùng nội lực (${what}, ${where}) mà chưa chọn hồi truyện. Chọn ở Menu → Nhân vật → Hồ sơ võ học`, i: fr[0], vh: 1 });
  }
  return out;
}
function pfRuleKinh() { return vhWarnings(); }
// câu nối vào toast lúc vừa đặt chưởng / hiệu ứng nội lực ('' = không có gì phải báo)
const vhNote = () => { const w = vhWarnings().find(q => q.lv === 'red'); return w ? ' ⚠ ' + w.text : ''; };
function vhSave(D) {   // bản nháp của bảng → dự án; phần nhân vật + địa hình = 1 bước hoàn tác tự động
  for (const P of D.people) { const v = D.m.get(P.id), n = vhNorm(v), s = JSON.stringify(n); if (s === JSON.stringify(vhOf(P))) continue; for (const r of vhRoots(P)) { if (s === '{}') delete r.vh; else r.vh = JSON.parse(s); } }
  const f = S.frames[D.at], dia = vhText(D.dia); if (f && dia !== (f.dh || '')) { if (dia) f.dh = dia; else delete f.dh; }
  if (D.hoi !== vhHoi()) { const s = { ...(S.ser || {}) }; if (D.hoi) s.hoi = D.hoi; else delete s.hoi; S.ser = Object.keys(s).length ? s : null; }
  scheduleSave();
}
async function vhDialog(rid) {
  if (playing) stopPlay(); commitFloating();
  const people = S.pp ? fvPeople() : [], sc = sceneList().find(s => S.cur >= s.a && S.cur <= s.b), r = rid && ppPart(rid);
  const D = { hoi: vhHoi(), at: sc.a, dia: S.frames[sc.a].dh || '', m: new Map(people.map(P => [P.id, vhOf(P)])), people, P: people.find(P => vhRoots(P).includes(r)) || people.find(P => vhIsTB(P)) || people[0] };
  const opt = (v, n, on) => `<option value="${v}"${on ? ' selected' : ''}>${n}</option>`, hoiOpts = (cur, zero) => opt(0, zero, !cur) + VH_HOI.map((n, k) => opt(k + 1, 'Hồi ' + n, cur === k + 1)).join('');
  const field = (id, label, v, list, ph) => `<label>${label} <input id="${id}" maxlength="${VH_MAX}" list="${id}L" value="${escHtml(v || '')}" placeholder="${ph}"><datalist id="${id}L">${VH_LISTS[list].map(n => `<option value="${n}">`).join('')}</datalist></label>`;
  const ok = await modal({ title: '📜 Hồ sơ võ học', html: '<div id="vhBody" class="vhBody"></div>',
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Lưu', value: 1, primary: true }],
    onOpen: ov => {
      const body = ov.querySelector('#vhBody'), $b = q => body.querySelector(q);
      const warn = () => { $b('#vhWarn').innerHTML = vhWarnings(D.hoi, P => D.m.get(P.id) || {}).map(w => `<div class="pfRow ${w.lv}"><span class="pfDot">${w.lv === 'red' ? '🔴' : '🟡'}</span><span class="pfTxt">${escHtml(w.text)}</span></div>`).join(''); };
      const draw = () => {
        const P = D.P, v = P && D.m.get(P.id), set = ch => { D.m.set(P.id, vhNorm({ ...D.m.get(P.id), ...ch })); warn(); };
        body.innerHTML = `<h4>Truyện</h4><div class="stHead"><label>Hồi truyện <select id="vhHoi">${hoiOpts(D.hoi, 'Chưa chọn')}</select></label>${field('vhDia', `Địa hình cảnh "${escHtml(sc.name)}"`, D.dia, 'dia', 'Vd. Cầu hẹp')}</div>
<h4>Nhân vật</h4>${P ? `<div class="stHead"><label>Người <select id="vhWho">${people.map((q, k) => opt(k, escHtml(q.name), q === P)).join('')}</select></label><label class="vwChk"><input type="checkbox" id="vhTB"${vhIsTB(P, v) ? ' checked' : ''}> Đây là Tiểu Bạch</label></div>
<div class="stHead">${field('vhPhai', 'Môn phái', v.phai, 'phai', 'Chưa có')}${field('vhVk', 'Vũ khí', v.vk, 'vk', 'Chưa có')}</div>
<h4>Võ học đã học</h4><div class="stTree">${(v.hoc || []).map((q, k) => `<div class="stRow"><span class="stN">${escHtml(q.n)}</span><span class="stI">${q.h ? 'học ở Hồi ' + VH_HOI[q.h - 1] : 'biết từ trước'}${D.hoi && q.h > D.hoi ? ' · chưa biết ở hồi này' : ''}</span><button class="chip small" data-vhx="${k}" aria-label="Bỏ ${escHtml(q.n)}">✕</button></div>`).join('') || '<p class="hint">Chưa có môn nào.</p>'}</div>
<div class="stHead">${field('vhNew', 'Thêm', '', 'hoc', 'Tên võ học')}<label>Học ở <select id="vhNewH">${hoiOpts(D.hoi, 'Trước phim')}</select></label><button class="chip" id="vhAdd">＋ Thêm</button></div>` : '<p class="hint">Dự án chưa có nhân vật đang hiện.</p>'}<div id="vhWarn" class="pfList"></div>`;
        $b('#vhHoi').addEventListener('change', e => { D.hoi = +e.target.value; draw(); }); $b('#vhDia').addEventListener('input', e => { D.dia = e.target.value; }); warn(); if (!P) return;
        $b('#vhWho').addEventListener('change', e => { D.P = people[+e.target.value]; draw(); }); $b('#vhTB').addEventListener('change', e => set({ tb: e.target.checked ? 1 : 0 }));
        $b('#vhPhai').addEventListener('input', e => set({ phai: e.target.value })); $b('#vhVk').addEventListener('input', e => set({ vk: e.target.value }));
        body.querySelectorAll('[data-vhx]').forEach(b => b.addEventListener('click', () => { set({ hoc: D.m.get(P.id).hoc.filter((_, k) => k !== +b.dataset.vhx) }); draw(); }));
        $b('#vhAdd').addEventListener('click', () => {
          const n = vhText($b('#vhNew').value), L = D.m.get(P.id).hoc || []; if (!n) { toast('Gõ tên võ học trước'); return; }
          set({ hoc: [...L.filter(q => libNorm(q.n) !== libNorm(n)), { n, h: +$b('#vhNewH').value }] }); draw();
        });
      };
      draw();
    } });
  if (!ok) return;
  vhSave(D); toast('✓ Đã lưu hồ sơ võ học.' + vhNote(), 3500);
}

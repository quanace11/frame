/* ===== 📐 Dự án mới với cỡ khung tuỳ chọn ===== */
// Ngoài 9:16 / 16:9 có sẵn: chọn tỉ lệ mẫu hoặc gõ rộng × cao (px). Cạnh làm chẵn (H.264 cần chẵn), kẹp PSZ_MIN…PSZ_MAX.
const PSZ_PRESETS = [
  ['916', '9:16 Shorts', 1080, 1920], ['45', '4:5 bài đăng', 1080, 1350], ['11', '1:1 vuông', 1080, 1080],
  ['169', '16:9 YouTube', 1920, 1080], ['43', '4:3', 1440, 1080], ['219', '21:9 điện ảnh', 2520, 1080]];
const PSZ_MIN = 256, PSZ_MAX = 4096;
function pszClamp(v) { v = Math.round(+v || 0); v = Math.max(PSZ_MIN, Math.min(PSZ_MAX, v)); return v - (v % 2); }
function pszRatio(w, h) { const g = (a, b) => (b ? g(b, a % b) : a), d = g(w, h) || 1; const a = w / d, b = h / d; return a <= 50 && b <= 50 ? `${a}:${b}` : (w / h).toFixed(2) + ':1'; }
async function pszDialog() {
  let w = 1080, h = 1350, ok = false, brOn = false;
  const inp = 'width:96px;padding:8px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text)';
  await modal({ title: '📐 Dự án mới với cỡ khác',
    html: `<div class="menu-grid" style="margin-top:0">${PSZ_PRESETS.map(p => `<button class="chip" data-psz="${p[0]}">${p[1]}<br><small>${p[2]}×${p[3]}</small></button>`).join('')}</div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px"><label>Rộng <input id="pszW" type="number" min="${PSZ_MIN}" max="${PSZ_MAX}" step="2" value="${w}" style="${inp}"></label><span>×</span><label>Cao <input id="pszH" type="number" min="${PSZ_MIN}" max="${PSZ_MAX}" step="2" value="${h}" style="${inp}"></label><span class="lbl">px</span></div>
      <p class="lbl" id="pszInfo"></p>${brNewRowHtml()}`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '＋ Tạo dự án', primary: true, action: () => { w = pszClamp($('#pszW').value); h = pszClamp($('#pszH').value); brOn = brNewOn(document); ok = true; } }],
    onOpen: ov => {
      const W0 = ov.querySelector('#pszW'), H0 = ov.querySelector('#pszH'), info = ov.querySelector('#pszInfo');
      const upd = () => { const a = pszClamp(W0.value), b = pszClamp(H0.value); info.textContent = `Tỉ lệ ${pszRatio(a, b)} · ${a}×${b} px${a * b > 4.2e6 ? ' · khung lớn: vẽ và xuất sẽ chậm hơn' : ''}`;
        ov.querySelectorAll('[data-psz]').forEach(x => { const p = PSZ_PRESETS.find(q => q[0] === x.dataset.psz); x.classList.toggle('on', p[2] === a && p[3] === b); }); };
      ov.querySelectorAll('[data-psz]').forEach(b => b.addEventListener('click', () => { const p = PSZ_PRESETS.find(q => q[0] === b.dataset.psz); W0.value = p[2]; H0.value = p[3]; upd(); }));
      W0.addEventListener('input', upd); H0.addEventListener('input', upd); upd();
    } });
  if (!ok) return false;
  if (!await createProject(w, h)) return; if (brOn) await brAddToNew();
  toast(`Đã tạo dự án ${w}×${h} — dự án cũ vẫn được giữ`);
  return true;
}

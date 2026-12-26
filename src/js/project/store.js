/* ========= 🏠 Kho trên máy: máy chủ kho tools/kho/server.py, docs/kho.md =========
   Mo-Frame mở app ở KHO_URL và giữ một thư mục kho cho mọi Chrome trên máy. App và kho cùng một địa chỉ nên không phải xin quyền
   mạng cục bộ. Mỗi tệp có số bản (rev): ghi phải nói đang sửa bản nào; cửa sổ khác đã ghi trước thì khoPut trả null, không đè.
   Bước 1: chỉ kết nối + ghi thử. Dự án và asset vẫn ở IndexedDB của từng Chrome. */
const KHO_URL = 'http://127.0.0.1:17812', KHO_TRY = 'thu/thu-kho.json';
const khoFetch = (path, opt) => fetch('/kho/' + path, { cache: 'no-store', ...opt });
/** trạng thái máy chủ kho, null = trang này không do máy chủ kho mở, hoặc máy chủ đã tắt */
async function khoInfo() {
  if (location.hostname !== '127.0.0.1') return null;
  try { const r = await khoFetch('trang-thai'), j = r.ok && await r.json(); return j && j.ok ? j : null; } catch (e) { softFail('store:khoInfo', e); return null; }
}
/** {data, rev}, rev null = chưa có tệp */
async function khoGet(path) {
  const r = await khoFetch('tep/' + path); if (r.status === 404) return { data: null, rev: null };
  if (!r.ok) throw new Error('Kho trả lỗi ' + r.status);
  return { data: await r.json(), rev: r.headers.get('ETag').replace(/"/g, '') };
}
/** ghi đè đúng bản rev đã đọc (null = tệp mới). Trả số bản mới, hoặc null khi cửa sổ khác đã ghi trước */
async function khoPut(path, data, rev) {
  const r = await khoFetch('tep/' + path, { method: 'PUT', headers: rev ? { 'If-Match': `"${rev}"` } : { 'If-None-Match': '*' }, body: JSON.stringify(data) });
  if (r.status === 412) return null;
  if (!r.ok) throw new Error('Kho trả lỗi ' + r.status);
  return (await r.json()).rev;
}
async function khoDialog() {
  const I = await khoInfo();
  if (!I) {
    return modal({ title: 'Kho trên máy', html: `<p>Kho là một thư mục trên máy tính Windows, để mọi Chrome trên máy mở Frame cùng một địa chỉ.</p>
<ol><li>Tải <a href="${location.protocol.startsWith('http') ? '' : 'https://quanace11.github.io/frame/'}frame-kho.zip" download style="color:var(--accent)">Mo-Frame (ZIP)</a> và giải nén vào một thư mục riêng.</li>
<li>Bấm đúp <b>Mo-Frame.cmd</b>, giữ cửa sổ đó mở. Máy cần có Python 3.9 trở lên.</li>
<li>Chrome mở <b>${KHO_URL}</b>. Chrome nào mở địa chỉ này cũng thấy cùng một kho.</li></ol>
<p class="hint">Dự án đang có ở trang này không tự sang địa chỉ mới, và vẫn còn nguyên ở đây.</p>`, buttons: [{ label: 'Đóng', value: null }] });
  }
  return modal({ title: 'Kho trên máy', html: `<p>Đang nối với kho: <b id="khoDir"></b></p><p class="lbl" id="khoMore"></p>
<p>Ghi thử rồi mở Frame ở một Chrome khác: lần ghi thử phải hiện giống nhau.</p><div class="row" style="gap:12px"><button class="btn" id="khoTry">Ghi thử</button><span role="status" id="khoLast"></span></div>
<p class="hint">Dự án và asset vẫn nằm trong Chrome này. Bản sau mới chuyển vào kho.</p>`, buttons: [{ label: 'Đóng', value: null }], onOpen: ov => {
    const last = ov.querySelector('#khoLast'), btn = ov.querySelector('#khoTry'); let cur = null;
    ov.querySelector('#khoDir').textContent = I.folder;
    ov.querySelector('#khoMore').textContent = `Frame ${I.app} · Còn trống ${Math.floor(I.free / 2 ** 30)} GB · Giọng đọc: ${I.voice ? I.voiceName || 'NH12' : 'chưa cài'}`;
    const say = pre => { last.textContent = pre + (cur.data ? `Lần ${cur.data.n}, lúc ${new Date(cur.data.at).toLocaleString('vi-VN')}` : 'Chưa ghi thử lần nào'); };
    const guard = async fn => { btn.disabled = true; try { await fn(); } catch (e) { console.error(e); last.textContent = 'Không nối được kho. Kiểm tra cửa sổ Mo-Frame còn mở không.'; } finally { btn.disabled = false; } };
    btn.addEventListener('click', () => guard(async () => {
      if (!cur) cur = await khoGet(KHO_TRY);
      const data = { n: (cur.data ? cur.data.n : 0) + 1, at: Date.now() }, rev = await khoPut(KHO_TRY, data, cur.rev);
      if (rev) { cur = { data, rev }; say('Đã ghi. '); } else { cur = await khoGet(KHO_TRY); say('Chrome khác đã ghi trước, chưa ghi đè. '); }
    }));
    guard(async () => { cur = await khoGet(KHO_TRY); say(''); });
  } });
}

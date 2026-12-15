/* ===== 📥 Đọc file PSD (Photoshop, Krita, Procreate, Clip Studio xuất ra) ===== */
// Tự viết, không thư viện: đọc phần "Layer and mask information" của PSD bản 1 (không đọc PSB),
// ảnh 8 bit RGB hoặc xám, nén thường hoặc RLE (PackBits, kiểu Photoshop luôn dùng).
// Mỗi lớp thành 1 canvas cỡ cả khung (giữ đúng chỗ, nhân độ rõ của lớp), lớp ẩn vẫn đọc nhưng bỏ tích.
// Thư mục (lsct) bị bỏ qua, lớp trong thư mục giữ nguyên. Không có lớp nào thì lấy ảnh gộp cuối file.
// Thứ tự trả về: dưới cùng → trên cùng (đúng thứ tự trong file). Dùng ở `mlRoute` (layer-import.js).

function psdRead(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), N = u8.length; let o = 0;
  const need = k => { if (o + k > N) throw new Error('file PSD bị cụt'); };
  const u16 = () => { need(2); const v = dv.getUint16(o); o += 2; return v; };
  const i16 = () => { need(2); const v = dv.getInt16(o); o += 2; return v; };
  const u32 = () => { need(4); const v = dv.getUint32(o); o += 4; return v; };
  const i32 = () => { need(4); const v = dv.getInt32(o); o += 4; return v; };
  const s4 = () => { need(4); const s = String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]); o += 4; return s; };
  if (N < 26 || s4() !== '8BPS') throw new Error('không phải file PSD');
  const ver = u16();
  if (ver === 2) throw new Error('file PSB (rất lớn) chưa đọc được');
  if (ver !== 1) throw new Error('phiên bản PSD lạ');
  o += 6;
  const nch = u16(), h = u32(), w = u32(), depth = u16(), mode = u16();
  if (depth !== 8) throw new Error(`ảnh ${depth} bit: chỉ đọc được 8 bit`);
  if (mode !== 3 && mode !== 1) throw new Error('chỉ đọc được ảnh RGB hoặc xám');
  if (!w || !h || w > 16384 || h > 16384) throw new Error('cỡ ảnh lạ');
  const gray = mode === 1;
  const skip = () => { const n = u32(); o += n; };   // (không viết `o += u32()`: o bị đọc trước khi u32 dời)
  skip();   // color mode data
  skip();   // image resources
  const lmLen = u32(), lmEnd = o + lmLen, out = [];
  // giải nén 1 kênh: rows × cols byte
  const plane = (comp, cols, rows, end) => {
    const p = new Uint8Array(cols * rows);
    if (comp === 0) { need(cols * rows); p.set(u8.subarray(o, o + cols * rows)); o += cols * rows; return p; }
    if (comp !== 1) return null;   // nén ZIP: hiếm, bỏ qua lớp
    const lens = []; for (let r = 0; r < rows; r++) lens.push(u16());
    for (let r = 0; r < rows; r++) {
      let q = o, x = 0; const e = Math.min(o + lens[r], end), base = r * cols;
      while (q < e && x < cols) {
        const n = u8[q++];
        if (n < 128) { for (let k = 0; k <= n && x < cols; k++) p[base + x++] = u8[q++]; }
        else if (n > 128) { const v = u8[q++]; for (let k = 0; k < 257 - n && x < cols; k++) p[base + x++] = v; }
      }
      o += lens[r];
    }
    return p;
  };
  const toCanvas = (cols, rows, ch) => {
    const c = makeCanvas(cols, rows), id = c.getContext('2d').createImageData(cols, rows), d = id.data;
    const R = ch[0], G = gray ? ch[0] : ch[1], B = gray ? ch[0] : ch[2], A = ch[-1];
    for (let i = 0, j = 0; i < cols * rows; i++, j += 4) {
      d[j] = R ? R[i] : 0; d[j + 1] = G ? G[i] : 0; d[j + 2] = B ? B[i] : 0; d[j + 3] = A ? A[i] : 255;
    }
    c.getContext('2d').putImageData(id, 0, 0); return c;
  };
  if (lmLen) {
    const liLen = u32();
    if (liLen) {
      const n = Math.abs(i16()), recs = [];
      for (let i = 0; i < n; i++) {
        const t = i32(), l = i32(), b = i32(), r = i32(), cn = u16(), chs = [];
        for (let k = 0; k < cn; k++) chs.push({ id: i16(), len: u32() });
        s4(); s4();   // '8BIM' + kiểu hoà trộn
        need(4); const op = u8[o], flags = u8[o + 2]; o += 4;
        const xl = u32(), xe = o + xl;
        skip();   // mặt nạ
        skip();   // blending ranges
        need(1); const nl = u8[o]; let name = '';
        for (let k = 0; k < nl; k++) name += String.fromCharCode(u8[o + 1 + k]);
        o += Math.ceil((nl + 1) / 4) * 4;
        let group = false;
        while (o + 12 <= xe) {
          const sig = s4(); if (sig !== '8BIM' && sig !== '8B64') break;
          const key = s4(), len = u32(), at = o;
          if (key === 'luni' && len >= 4) {
            const cnt = dv.getUint32(at); let s = '';
            for (let k = 0; k < cnt && at + 4 + k * 2 + 2 <= at + len; k++) s += String.fromCharCode(dv.getUint16(at + 4 + k * 2));
            name = s.replace(/\0+$/, '') || name;
          }
          if ((key === 'lsct' || key === 'lsdk') && len >= 4 && dv.getUint32(at) > 0) group = true;
          o = at + len + (len & 1);
        }
        o = xe;
        recs.push({ t, l, w: r - l, h: b - t, chs, op, hidden: !!(flags & 2), name, group });
      }
      recs.forEach((R, i) => {
        const ch = {}; let bad = false;
        for (const C of R.chs) {
          const end = o + C.len;
          if (C.len >= 2 && C.id >= -1 && R.w > 0 && R.h > 0 && !R.group) {
            const comp = u16(), p = plane(comp, R.w, R.h, end);
            if (p) ch[C.id] = p; else bad = true;
          }
          o = end;
        }
        if (R.group || bad || R.w <= 0 || R.h <= 0 || !ch[0]) return;
        const c = makeCanvas(w, h), x = c.getContext('2d');
        x.globalAlpha = R.op / 255; x.drawImage(toCanvas(R.w, R.h, ch), R.l, R.t);
        out.push({ name: R.name || 'Lớp ' + (i + 1), c, hidden: R.hidden });
      });
    }
    o = lmEnd;
  }
  if (!out.length) {   // ảnh đã gộp (file không có lớp)
    const comp = u16(), ch = {}, lens = [];
    if (comp === 1) for (let k = 0; k < nch * h; k++) lens.push(u16());
    let li = 0;
    for (let k = 0; k < nch; k++) {
      const p = new Uint8Array(w * h);
      if (comp === 0) { need(w * h); p.set(u8.subarray(o, o + w * h)); o += w * h; }
      else if (comp === 1) {
        for (let r = 0; r < h; r++, li++) {
          let q = o, x = 0; const e = o + lens[li], base = r * w;
          while (q < e && x < w) { const n = u8[q++]; if (n < 128) { for (let j = 0; j <= n && x < w; j++) p[base + x++] = u8[q++]; } else if (n > 128) { const v = u8[q++]; for (let j = 0; j < 257 - n && x < w; j++) p[base + x++] = v; } }
          o += lens[li];
        }
      } else throw new Error('kiểu nén lạ');
      const id = gray ? (k === 0 ? 0 : k === 1 ? -1 : 9) : (k < 3 ? k : k === 3 ? -1 : 9);
      ch[id] = p;
    }
    out.push({ name: 'Ảnh', c: toCanvas(w, h, ch), hidden: false });
  }
  return { w, h, layers: out };
}

/* Tệp thử tương thích: dựng cảnh nhỏ + chụp trạng thái để đối chiếu (tests/test_tuong_thich.py, docs/tuong-thich.md).
   Cần nạp r25_fixture.js trước (nhân vật thử vẽ bằng code, có mảnh Bàn tay rời).
   await TT.build() → dự án MỚI 960×540, 8 hình (1,2 giây): Vai xanh đâm, Vai đỏ đỡ rồi cả hai thu về thủ.
     2 vai · 3 thế (Thủ, Đâm, Đỡ, có trong 📚 tư thế của dự án) · 2 kiểu tay trong ✋ kho bàn tay (tay kiếm "Nắm kiếm", tay phụ "Kiếm chỉ", khoá từng hình)
     · 2 thanh kiếm có mốc chuôi + mũi (1 cầm cho cả phim, 1 cầm theo từng hình) · 1 tiếng kim loại do 🗡 tự đặt · khoá: layer Vai đỏ + kiếm đỏ, góc khuỷu, chân trụ ghim.
   await TT.snap() → mọi thứ phải còn nguyên sau khi lưu / mở lại · TT.keep(tên), TT.diff(a, b) → so hình từng frame theo pixel. */
(() => {
  // góc trên màn hình khi quay mặt sang phải: 0 = sang phải, 90 = xuống dưới
  const STANCES = {
    'Thủ': { armR: 60, foreR: -45, armL: 120, foreL: 20, legR: 65, shinR: 100, legL: 112, shinL: 118 },
    'Đâm': { armR: 8, foreR: 0, armL: 165, foreL: 200, legR: 38, shinR: 95, legL: 132, shinL: 140 },
    'Đỡ': { armR: 30, foreR: -55, armL: 140, foreL: 95, legR: 72, shinR: 98, legL: 122, shinL: 126 },
  };
  const DUR = 150, KEYS = { blue: { 0: 'Thủ', 3: 'Đâm', 7: 'Thủ' }, red: { 0: 'Thủ', 3: 'Đỡ', 7: 'Thủ' } };
  const turn = (a, left) => (left ? Object.fromEntries(Object.entries(a).map(([k, v]) => [k, 180 - v])) : a);
  const kept = {};
  const part = (rid, role) => lyrParts(rid).find(p => p.role === role);
  const TT = window.TT = {
    STANCES,
    async build() {
      await createProject(960, 540, 'Tệp thử tương thích'); setTool('puppet');
      R25.angles.splice(0, R25.angles.length, 90);   // chỉ hình nghiêng: tệp nhỏ
      const blue = (await R25.make(W * 0.33, 0.9, '#2d62c8', 'Vai xanh')).root[90], red = (await R25.make(W * 0.67, 0.9, '#c8372d', 'Vai đỏ')).root[90];
      ppPart(blue).lname = 'Vai xanh'; ppPart(red).lname = 'Vai đỏ';
      ppQ(S.frames[0], red).fl = 1;
      for (const [rid, tone] of [[blue, 'Kiếm xanh'], [red, 'Kiếm đỏ']]) {
        const had = new Set(ppRoots().map(p => p.id)); await prAdd('sword'); const w = ppRoots().find(p => !had.has(p.id)); w.lname = tone;
        const q = ppQ(S.frames[0], w.id); q.sx = q.sy = 0.9; await prHold(w.id, part(rid, 'foreR').id);
        const G = kcGripLocal(w); w.tg = { ...w.tg, rel: mMul(w.tg.rel, mMul(mMul(mT(G.x, G.y), mR((rid === red ? -65 : 65) * DEG)), mT(-G.x, -G.y))) };   // lưỡi chếch về trước
        if (rid === red) kcBake(w.id); TT[rid === blue ? 'swordBlue' : 'swordRed'] = w.id;
      }
      while (S.frames.length < 8) S.frames.splice(S.frames.length, 0, frameCopyOf(S.frames[0], true));
      S.frames.forEach(f => { f.dur = DUR; f.ppKey = true; });
      const stance = (rid, i, name) => ppApplyAbs(S.frames[i], turn(STANCES[name], rid === red), rid);
      S.poses = [];
      for (const [rid, plan] of [[blue, KEYS.blue], [red, KEYS.red]]) {
        for (const i in plan) stance(rid, +i, plan[i]);
        for (const name of rid === blue ? ['Thủ', 'Đâm'] : ['Đỡ']) {
          const i = Object.keys(plan).find(k => plan[k] === name), pp = {}; for (const p of lyrParts(rid)) if (S.frames[i].pp[p.id]) pp[p.id] = { ...S.frames[i].pp[p.id] };
          S.poses.push({ id: newId(), name, pp });
        }
        S.frames.forEach((f, i) => ppLayerSetKey(f, rid, i in plan));
      }
      ppRetween();
      for (const wid of [TT.swordBlue, TT.swordRed]) await kbSetMarks(ppPart(wid), { h: [ppPart(wid).prop.g.x, ppPart(wid).prop.g.y], t: [0.5, 0.02] });   // 🗡 mốc chuôi + mũi
      for (const [rid, who] of [[blue, 'xanh'], [red, 'do']]) {   // ✋ kho bàn tay: Nắm kiếm (điểm nắm + ngón trước chuôi) ở tay cầm kiếm, Kiếm chỉ ở tay phụ, khoá sẵn từng hình (không để app tự đổi)
        const D = psNew(), fl = !!(S.frames[0].pp[rid] || {}).fl, on = hnDrawnSide(ppPart(rid), part(rid, 'foreR').id), off = psFlip(on), real = d => (fl ? psFlip(d) : d);
        for (const [d, sh, art, name] of [[on, 'grip', 'fist', 'Tay kiếm'], [off, 'sword', 'sword', 'Tay phụ']]) {
          const q = psHandMake(ppPart(rid), d, art), { width: w, height: h } = q.c, g = [lerp(q.ps.ax, q.ps.hx, 0.66), lerp(q.ps.ay, q.ps.hy, 0.66)].map(psR); q.name = `${name} ${who}`;
          q.ps = { ...q.ps, sh, uid: `${sh}-${who}`, ...(sh === 'grip' ? { gx: g[0], gy: g[1], fr: [[0, g[1], w, g[1], w, h, 0, h]] } : {}) }; psDraftAdd(D, q);
        }
        S.frames.forEach((f, i) => D.ops.set(i, { [rid]: { a: 'guard', [real(on)]: `grip#grip-${who}`, [real(off)]: `sword#sword-${who}` } })); await psCommit(D, [[ppPart(rid)]]);
      }
      await kbTurn(ppPart(TT.swordRed), 6, 7, 8);   // xoay tay lưỡi kiếm quanh chuôi (tgh.tw)
      S.audio = { sfx: [] }; await kbSync();   // tiếng kim loại do app đặt đúng lúc hai lưỡi gặp nhau
      kbPut(S.frames[4], 'ok', kbKey(TT.swordBlue, red) + ':head', 1);   // một lựa chọn "cố ý" của người dùng
      part(blue, 'foreR').al = [-140, 20]; part(blue, 'shinR').al = [-10, 130];
      for (const f of S.frames) f.pp[part(red, 'shinL').id] = { ...f.pp[part(red, 'shinL').id], pin: 1 };
      ppPart(red).lk = 1; ppPart(TT.swordRed).lk = 1;
      ppSel = null; S.frames.forEach(f => { f.ver++; f.playKey = ''; }); await selectFrame(0); histFlush(); return { blue, red };
    },
    // hai lưỡi kiếm có cắt nhau ở hình i không (chuôi → mũi, theo hình đang vẽ)
    crossed(i) {
      const M = ppMats(ppPoseFor(S.frames[i])), seg = ppRoots().filter(p => p.prop && p.prop.k === 'sword').map(p => [kcGripLocal(p), { x: p.ox + p.c.width / 2, y: p.oy }].map(q => mApply(M[p.id], q.x, q.y))), [[a, b], [c, d]] = seg;
      const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
    },
    async snap() {
      const T = frameStartTimes(), nm = Object.fromEntries((S.pp ? S.pp.parts : []).map(p => [p.id, p.lname || p.name]));
      const kick = v => JSON.parse(JSON.stringify(v ?? null));
      return {
        size: [W, H], durs: S.frames.map(f => f.dur), ids: S.frames.map(f => f.id),
        layers: ppRoots().map(p => [lyrName(p), lyrParts(p.id).length]), order: S.pp ? [...S.pp.parts].sort((a, b) => a.z - b.z).map(p => p.id) : [],
        parts: S.pp ? S.pp.parts.map(p => kick(ppPartMeta(p))) : [], hands: S.pp ? S.pp.parts.map(p => (p.alts || []).map(a => kick(ppAltMeta(a)))) : [],
        locks: { layers: S.pp ? S.pp.parts.filter(p => p.lk).map(p => nm[p.id]) : [], limits: S.pp ? S.pp.parts.filter(p => p.al).map(p => [nm[p.id], ...p.al]) : [], pins: S.frames.map(f => Object.keys(f.pp || {}).filter(k => f.pp[k].pin).map(k => nm[k])), hands: S.frames.map(f => kick(f.ps)) },
        sounds: ((S.audio && S.audio.sfx) || []).map(c => [c.kind, +clipStart(c, 'sfx', T).toFixed(3), c.vol]), clash: kick(((S.audio && S.audio.sfx) || []).map(c => c.kb || null)), contacts: kbScan().events.map(e => [e.kind, e.i, +e.t.toFixed(3)]),
        poses: kick(S.poses || []), frames: S.frames.map(f => kick(Object.fromEntries(H_FKEYS.filter(k => k !== 'bgId').map(k => [k, k === 'texts' && !(f.texts || []).length ? null : f[k] || null])))),
      };
    },
    async shots() {
      const c = makeCanvas(), x = c.getContext('2d', { willReadFrequently: true }), out = [];
      for (const f of S.frames) { await ensureLoaded(f); await ensureLoaded(bgOf(f)); x.setTransform(1, 0, 0, 1, 0, 0); drawFrameBase(x, f, bgOf(f)); out.push(x.getImageData(0, 0, W, H)); }
      return out;
    },
    async keep(name) { kept[name] = await TT.shots(); return kept[name].length; },
    async keepZip(name, blob) {   // ảnh frames/ nằm sẵn trong ZIP = hình lúc xuất
      const z = await readZip(blob), t = JSON.parse(new TextDecoder().decode(z.get('timing.json'))); kept[name] = [];
      for (const f of t.frames) { const b = await createImageBitmap(new Blob([z.get(f.file)])), c = makeCanvas(b.width, b.height), x = c.getContext('2d'); x.drawImage(b, 0, 0); kept[name].push(x.getImageData(0, 0, c.width, c.height)); } return kept[name].length;
    },
    // số pixel lệch rõ (> 40/255 ở 1 kênh) nhiều nhất trong 1 hình; −1 = khác số hình / khác cỡ
    diff(a, b) {
      const A = kept[a], B = kept[b]; if (A.length !== B.length) return -1; let worst = 0;
      for (let i = 0; i < A.length; i++) { const p = A[i].data, q = B[i].data; if (p.length !== q.length) return -1; let n = 0; for (let k = 0; k < p.length; k += 4) if (Math.abs(p[k] - q[k]) > 40 || Math.abs(p[k + 1] - q[k + 1]) > 40 || Math.abs(p[k + 2] - q[k + 2]) > 40) n++; worst = Math.max(worst, n); }
      return worst;
    },
    spread(a) { const A = kept[a]; let n = 0; for (let i = 1; i < A.length; i++) { const p = A[0].data, q = A[i].data; let d = 0; for (let k = 0; k < p.length; k += 4) if (Math.abs(p[k] - q[k]) > 40) d++; n = Math.max(n, d); } return n; },
  };
})();

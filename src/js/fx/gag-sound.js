/* ===== 🤡 Âm thanh hài (xưởng 5/5: âm thanh hài) =====
   Thêm vào `SFX` các tiếng hài tự tổng hợp (không bản quyền, `gag: 1` = không hiện ở hàng chip 🔊 tab 🎵 để hàng không dài):
   Ba dum tss, kèn buồn wah wah, còi bóp, chạy vèo, rón rén, chiêng, dế kêu (im lặng ngượng), rơi vút xuống, đĩa xước,
   khán giả cười. `sfxBuffer` (text-camera.js) gọi `GS_SYN[kind](h)` với các hàm dựng tiếng của nó. Nạp ngay sau text-camera.js
   (toolbar.js dựng hàng chip lúc nạp). Hộp `gsDialog` (chip 🤡 Âm thanh hài… cuối hàng #fxSfx, Menu → Chèn, / Tìm):
   nhóm `GS_GROUPS`, chạm = nghe, ＋ = gắn vào frame đang xem (`gsAdd`, 1 bước undo `sfxadd`), cả tiếng hài lẫn tiếng cũ hợp hài. */
const GS_NEW = {
  rimshot: { label: 'Ba dum tss', dur: 1.1, gag: 1 }, wahwah: { label: 'Kèn buồn wah wah', dur: 2.2, gag: 1 }, honk: { label: 'Còi bóp', dur: 0.5, gag: 1 },
  zip: { label: 'Chạy vèo', dur: 0.45, gag: 1 }, tiptoe: { label: 'Rón rén', dur: 1.3, gag: 1 }, gong: { label: 'Chiêng', dur: 2.4, gag: 1 },
  crickets: { label: 'Dế kêu (im lặng)', dur: 2.4, gag: 1 }, fall: { label: 'Rơi vút xuống', dur: 1.1, gag: 1 }, scratch: { label: 'Đĩa xước', dur: 0.55, gag: 1 },
  laugh: { label: 'Khán giả cười', dur: 2.4, gag: 1 }
};
Object.assign(SFX, GS_NEW);
const GS_SYN = {
  rimshot: h => { const { oc, out, thump, hiss } = h; thump(0, 180, 70, 0.7, 0.15); thump(0.2, 150, 60, 0.8, 0.18); hiss(0.2, 0.08, 'bandpass', 1800, 0.35);
    const n = h.noise(0.9), hp = oc.createBiquadFilter(), g = oc.createGain(); hp.type = 'highpass'; hp.frequency.value = 6000; g.gain.setValueAtTime(0.0001, 0.42); g.gain.exponentialRampToValueAtTime(0.5, 0.425); g.gain.exponentialRampToValueAtTime(0.0001, 1.05); n.connect(hp).connect(g).connect(out); n.start(0.42); },
  wahwah: h => { const { oc, out } = h;   // 4 notes going down, the last one long with a wobble (muted brass = sawtooth through a moving low-pass)
    [[0, 0.42, 311], [0.48, 0.42, 294], [0.96, 0.42, 277], [1.44, 0.75, 262]].forEach(([s, len, fq], i) => {
      const o = oc.createOscillator(), lp = oc.createBiquadFilter(), g = oc.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(fq, s);
      if (i === 3) { const v = oc.createOscillator(), vg = oc.createGain(); v.frequency.value = 6; vg.gain.value = 9; v.connect(vg).connect(o.frequency); v.start(s); v.stop(s + len); o.frequency.exponentialRampToValueAtTime(fq * 0.94, s + len); }
      lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(400, s); lp.frequency.linearRampToValueAtTime(1500, s + 0.12); lp.frequency.linearRampToValueAtTime(500, s + len);
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.35, s + 0.04); g.gain.setValueAtTime(0.35, s + len - 0.08); g.gain.exponentialRampToValueAtTime(0.0001, s + len);
      o.connect(lp).connect(g).connect(out); o.start(s); o.stop(s + len + 0.02);
    }); },
  honk: h => { const { oc, out } = h; [[0, 0.18], [0.24, 0.24]].forEach(([s, len]) => { for (const fq of [370, 466]) { const o = oc.createOscillator(), lp = oc.createBiquadFilter(), g = oc.createGain(); o.type = 'square'; o.frequency.value = fq; lp.type = 'lowpass'; lp.frequency.value = 1600; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.18, s + 0.01); g.gain.setValueAtTime(0.18, s + len - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, s + len); o.connect(lp).connect(g).connect(out); o.start(s); o.stop(s + len); } }); },
  zip: h => { const { oc, out } = h, o = oc.createOscillator(), g = oc.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(400, 0); o.frequency.exponentialRampToValueAtTime(2600, 0.3);
    g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(0.4, 0.02); g.gain.exponentialRampToValueAtTime(0.0001, 0.42); o.connect(g).connect(out); o.start(); h.hiss(0.05, 0.3, 'bandpass', 3000, 0.25, 0.05); },
  tiptoe: h => { const { oc, out } = h; [523, 659, 587, 698, 659, 784].forEach((fq, i) => { const s = i * 0.2, o = oc.createOscillator(), g = oc.createGain(); o.type = 'sine'; o.frequency.value = fq; h.envAt(g, s, 0.004, 0.35, 0.12); o.connect(g).connect(out); o.start(s); o.stop(s + 0.18); }); },
  gong: h => { const { oc, out } = h; [[110, 1], [167, 0.5], [229, 0.35], [304, 0.22], [415, 0.12]].forEach(([fq, pk]) => { const o = oc.createOscillator(), g = oc.createGain(); o.frequency.setValueAtTime(fq * 1.01, 0); o.frequency.exponentialRampToValueAtTime(fq, 0.6); h.envAt(g, 0, 0.01, 0.4 * pk, 2.3); o.connect(g).connect(out); o.start(); }); h.thump(0, 90, 50, 0.6, 0.3); },
  crickets: h => { const { oc, out } = h; for (let c = 0; c < 4; c++) { const s0 = c * 0.6 + 0.05; for (let k = 0; k < 3; k++) { const s = s0 + k * 0.07, o = oc.createOscillator(), am = oc.createOscillator(), ag = oc.createGain(), g = oc.createGain(); o.frequency.value = 4400; am.frequency.value = 60; ag.gain.value = 0.5; am.connect(ag).connect(g.gain); h.envAt(g, s, 0.005, 0.18, 0.05); o.connect(g).connect(out); o.start(s); am.start(s); o.stop(s + 0.07); am.stop(s + 0.07); } } },
  fall: h => { const { oc, out } = h, o = oc.createOscillator(), v = oc.createOscillator(), vg = oc.createGain(), g = oc.createGain(); o.frequency.setValueAtTime(2000, 0); o.frequency.exponentialRampToValueAtTime(220, 0.95); v.frequency.value = 6; vg.gain.value = 30; v.connect(vg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(0.32, 0.03); g.gain.setValueAtTime(0.32, 0.85); g.gain.exponentialRampToValueAtTime(0.0001, 0.98); o.connect(g).connect(out); o.start(); v.start(); h.thump(0.98, 120, 45, 0.6, 0.12); },
  scratch: h => { const { oc, out } = h; [[0, 0.18, 300, 2400], [0.2, 0.25, 2600, 250]].forEach(([s, len, a, b]) => { const n = h.noise(len), bp = oc.createBiquadFilter(), g = oc.createGain(); bp.type = 'bandpass'; bp.Q.value = 4; bp.frequency.setValueAtTime(a, s); bp.frequency.exponentialRampToValueAtTime(b, s + len); h.envAt(g, s, 0.01, 0.9, len); n.connect(bp).connect(g).connect(out); n.start(s); }); },
  laugh: h => { const { oc, out } = h, d = 2.4;   // many short "ha" bursts (noise through vowel formants) over a crowd bed
    const bed = h.noise(d), bp = oc.createBiquadFilter(), bg = oc.createGain(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6; bg.gain.setValueAtTime(0.0001, 0); bg.gain.exponentialRampToValueAtTime(0.25, 0.3); bg.gain.exponentialRampToValueAtTime(0.0001, d); bed.connect(bp).connect(bg).connect(out); bed.start();
    for (let k = 0; k < 34; k++) { const s = 0.05 + Math.random() * (d - 0.5), n = h.noise(0.12), f1 = oc.createBiquadFilter(), g = oc.createGain(); f1.type = 'bandpass'; f1.frequency.value = 700 + Math.random() * 500; f1.Q.value = 5; h.envAt(g, s, 0.01, 0.25 + Math.random() * 0.3, 0.1); n.connect(f1).connect(g).connect(out); n.start(s); } }
};
// nhóm trong hộp: tiếng hài mới + tiếng cũ hợp hài
const GS_GROUPS = [
  ['😂 Chốt câu hài', ['rimshot', 'wahwah', 'crickets', 'laugh', 'scratch']],
  ['🏃 Chạy, ngã, va', ['zip', 'tiptoe', 'fall', 'slide', 'splat', 'bonk', 'boing']],
  ['📯 Bất ngờ', ['honk', 'gong', 'pop', 'ting', 'poof', 'swirl', 'tweet']]
];
function gsAdd(kind) {
  if (!SFX[kind]) return false;
  const f = curFrame(); S.audio = S.audio || {}; S.audio.sfx = S.audio.sfx || [];
  const add = [{ id: newId(), frameId: f.id, kind, vol: 0.9 }]; S.audio.sfx.push(...add);
  pushEntry({ t: targetOf(f), sfxadd: add, bytes: 200 }); fxSyncBar(); scheduleSave(); updUndoBtns();
  toast(`🔊 Đã gắn "${SFX[kind].label}" vào frame ${S.cur + 1}`, 1800); return true;
}
function gsDialog() {
  const html = '<p class="lbl" style="margin-top:0">Chạm tên = nghe thử. ＋ = gắn vào frame đang xem (dời / cắt ở 🎚 Dòng âm thanh). Tiếng tự tạo, không bản quyền.</p>'
    + GS_GROUPS.map(([t, ks]) => `<div class="lbl" style="margin:8px 0 4px"><b>${t}</b></div><div class="mrow" style="flex-wrap:wrap;gap:6px">`
      + ks.filter(k => SFX[k]).map(k => `<span class="gsIt"><button class="chip small" data-gsp="${k}">▶ ${SFX[k].label}</button><button class="chip small on" data-gsa="${k}" title="Gắn vào frame này">＋</button></span>`).join('') + '</div>').join('');
  return modal({ title: '🤡 Âm thanh hài', html, buttons: [{ label: 'Đóng', value: null, primary: true }], onOpen: ov => {
    ov.querySelectorAll('[data-gsp]').forEach(b => b.addEventListener('click', () => sfxPreview(b.dataset.gsp)));
    ov.querySelectorAll('[data-gsa]').forEach(b => b.addEventListener('click', () => { if (gsAdd(b.dataset.gsa)) b.textContent = '✓'; }));
  } });
}

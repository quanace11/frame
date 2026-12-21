/* ===== 📚 Kho động tác dùng chung (Frame VL I1) =====
   100 động tác cho nhân vật ghép, chia 10 nhóm (KD_GROUPS, số lượng theo docs/giai-doan-2-vo-thuat.md I1). Động tác mới (KD_MOVES)
   viết như GESTURES (gestures.js): khung khoá theo VAI TRÒ + góc màn hình tuyệt đối (0 = phải, 90 = xuống, nhân vật nhìn sang
   phải, "Đổi hướng" lật), `dx`/`dy` = dời thân × chiều cao, nên dùng được cho nhân vật khác tỉ lệ. Động tác di chuyển không có
   khung `back` ở cuối (về dáng đứng nhưng giữ chỗ đã đi tới). motion-lib.js gộp KD_MOVES vào GESTURES và dựng các tab của
   🎬 Thư viện từ KD_GROUPS; tốc độ / biên độ / lực / hướng là tuỳ chọn khi dùng (mxVariantG), KHÔNG phải động tác riêng.
   Id trong nhóm: g: = GESTURES, p: = Mẫu nhanh (PP_PRESETS). Tiền tố KD / kd (kho động tác). */
const KD_LEGS = { legL: 95, shinL: 92, legR: 85, shinR: 88 };
const KD_STANCE = { legL: 116, shinL: 92, legR: 62, shinR: 88 };
const KD_CROUCH = { legL: 50, shinL: 125, legR: 40, shinR: 120 };
const KD_MOVES = {
  // 🚶 Di chuyển
  tiptoe: ['🦶 Rón rén', [{ a: { armL: 150, foreL: 205, armR: 30, foreR: -25, legL: 70, shinL: 100 }, torso: 6, dy: -0.01, n: 3 },
    { a: { legL: 95, shinL: 92, legR: 70, shinR: 100 }, dx: 0.04, n: 3 }, { a: { legL: 70, shinL: 100, legR: 85, shinR: 88 }, dx: 0.08, n: 3 },
    { a: { legL: 95, shinL: 92, legR: 70, shinR: 100 }, dx: 0.12, n: 3 }, { a: { armL: 100, foreL: 95, armR: 80, foreR: 85, ...KD_LEGS }, torso: 0, dy: 0, n: 3 }]],
  sidestep: ['↔ Bước ngang', [{ a: { armL: 60, foreL: -60, armR: 40, foreR: -70, legL: 118, shinL: 112, legR: 62, shinR: 68 }, dx: 0.03, dy: 0.02, n: 2 },
    { a: { ...KD_LEGS }, dx: 0.07, dy: 0.01, n: 2 }, { a: { legL: 118, shinL: 112, legR: 62, shinR: 68 }, dx: 0.1, dy: 0.02, n: 2 },
    { a: { ...KD_LEGS }, dx: 0.14, dy: 0.01, n: 2 }, { a: { armL: 100, foreL: 95, armR: 80, foreR: 85 }, dy: 0, n: 3 }]],
  backstep: ['⬅ Lùi bước', [{ a: { armL: 40, foreL: -70, armR: 60, foreR: -90, legL: 120, shinL: 100 }, torso: -5, dx: -0.03, n: 2 },
    { a: { ...KD_LEGS }, dx: -0.06, n: 2 }, { a: { legL: 120, shinL: 100 }, dx: -0.09, n: 2 }, { a: { ...KD_LEGS }, dx: -0.12, n: 2 },
    { a: { armL: 100, foreL: 95, armR: 80, foreR: 85 }, torso: 0, n: 3 }]],
  sneak: ['🥷 Khom người đi lén', [{ a: { armL: 60, foreL: 20, armR: 40, foreR: 10, legL: 70, shinL: 115, legR: 100, shinR: 100 }, torso: 25, head: -15, dy: 0.05, n: 3 },
    { a: { legL: 100, shinL: 100, legR: 60, shinR: 115 }, dx: 0.05, n: 3 }, { a: { legL: 70, shinL: 115, legR: 100, shinR: 100 }, dx: 0.1, n: 3 },
    { a: { legL: 100, shinL: 100, legR: 60, shinR: 115 }, dx: 0.15, n: 3 }, { a: { armL: 100, foreL: 95, armR: 80, foreR: 85, ...KD_LEGS }, torso: 0, head: 0, dy: 0, n: 3 }]],
  march: ['💂 Đi đều', [{ a: { legL: 40, shinL: 90, armL: 40, foreL: 30, armR: 130, foreR: 120 }, dx: 0.03, n: 2 }, { a: { ...KD_LEGS, armL: 100, foreL: 95, armR: 80, foreR: 85 }, dx: 0.06, n: 2 },
    { a: { legR: 40, shinR: 90, armR: 40, foreR: 30, armL: 140, foreL: 130 }, dx: 0.09, n: 2 }, { a: { ...KD_LEGS, armL: 100, foreL: 95, armR: 80, foreR: 85 }, dx: 0.12, n: 2 }]],
  hop_skip: ['🦩 Nhảy lò cò', [{ a: { legL: 100, shinL: 170, armL: 150, foreL: 160, armR: 30, foreR: 20 }, dy: 0.02, n: 2 }, { dy: -0.07, dx: 0.04, n: 2 }, { dy: 0.01, dx: 0.07, n: 2 },
    { dy: -0.07, dx: 0.11, n: 2 }, { dy: 0, dx: 0.14, n: 2 }, { a: { ...KD_LEGS, armL: 100, foreL: 95, armR: 80, foreR: 85 }, n: 2 }]],
  dash_in: ['💨 Lướt tới', [{ a: { armL: 150, foreL: 160, armR: 140, foreR: 160, legL: 125, shinL: 110, legR: 55, shinR: 80 }, torso: 15, dy: 0.04, n: 2 },
    { dx: 0.2, torso: 20, n: 2, sfx: 'whoosh' }, { a: { armL: 100, foreL: 95, armR: 80, foreR: 85, ...KD_LEGS }, torso: 0, dy: 0, n: 3 }]],
  // 👊 Quyền pháp
  jab: ['⚡ Đấm thẳng nhanh', [{ a: { armL: 40, foreL: -60, armR: 70, foreR: -100 }, n: 2 }, { a: { armL: -4, foreL: -4 }, torso: -3, n: 1, hold: 1, sfx: 'punch' }, { a: { armL: 40, foreL: -60 }, torso: 0, n: 2 }, { n: 3, back: 1 }]],
  hook: ['🪝 Đấm móc', [{ a: { armR: 140, foreR: 60, armL: 60, foreL: -80 }, torso: -8, n: 3 }, { a: { armR: 20, foreR: -70 }, torso: 10, n: 1, hold: 1, sfx: 'punch' }, { n: 3, back: 1 }]],
  uppercut: ['⤴ Đấm móc ngược', [{ a: { armR: 110, foreR: 150, armL: 60, foreL: -80 }, torso: 8, dy: 0.04, n: 3 }, { a: { armR: -40, foreR: -95 }, torso: -10, dy: -0.02, n: 1, hold: 2, sfx: 'punch', shake: 4 }, { n: 3, back: 1 }]],
  elbow: ['💪 Cùi chỏ', [{ a: { armR: 160, foreR: 20 }, torso: -6, n: 2 }, { a: { armR: -10, foreR: 170 }, torso: 8, n: 1, hold: 2, sfx: 'punch' }, { n: 3, back: 1 }]],
  back_fist: ['🔄 Đấm ngược', [{ a: { armR: 150, foreR: 230 }, torso: -8, n: 3 }, { a: { armR: -20, foreR: -40 }, torso: 6, n: 1, hold: 1, sfx: 'whoosh' }, { n: 3, back: 1 }]],
  hammer: ['🔨 Đấm búa', [{ a: { armR: -100, foreR: -110 }, torso: -6, n: 3 }, { a: { armR: 30, foreR: 70 }, torso: 15, dy: 0.02, n: 1, hold: 2, sfx: 'punch', shake: 6 }, { n: 3, back: 1 }]],
  tiger_claw: ['🐯 Hổ trảo', [{ a: { armL: 60, foreL: -40, armR: 20, foreR: -50, ...KD_STANCE }, torso: 6, dy: 0.03, n: 3, hold: 2 },
    { a: { armR: -10, foreR: 10, armL: 30, foreL: -10 }, torso: 12, dx: 0.03, n: 1, hold: 2, sfx: 'whoosh' }, { n: 4, back: 1 }]],
  finger_strike: ['☝ Nhất chỉ', [{ a: { armR: 120, foreR: 100, armL: 60, foreL: -110 }, n: 3, hold: 2 }, { a: { armR: -5, foreR: -8 }, torso: 4, n: 1, hold: 3, sfx: 'zap' }, { n: 3, back: 1 }]],
  // 🦵 Cước pháp
  front_kick: ['🦶 Đạp thẳng', [{ a: { legR: -20, shinR: 80, armL: 60, foreL: -70, armR: 40, foreR: -80 }, torso: -6, n: 2 }, { a: { legR: 15, shinR: 15 }, torso: -15, dx: 0.02, n: 1, hold: 2, sfx: 'punch' }, { n: 3, back: 1 }]],
  side_kick: ['➡ Đá ngang', [{ a: { legR: 30, shinR: 160, armL: 160, foreL: 170, armR: 40, foreR: -40 }, torso: -10, n: 2 }, { a: { legR: -15, shinR: -15 }, torso: -40, n: 1, hold: 2, sfx: 'whoosh' }, { a: { legR: 30, shinR: 160 }, torso: -10, n: 2 }, { n: 3, back: 1 }]],
  roundhouse: ['🌀 Đá vòng cầu', [{ a: { legR: 60, shinR: 150, armL: 150, foreL: 180, armR: 40, foreR: -30 }, torso: -10, n: 2 }, { a: { legR: -40, shinR: -30 }, torso: -30, n: 1, hold: 1, sfx: 'whoosh' }, { a: { legR: 40, shinR: 120 }, torso: -10, n: 2 }, { n: 3, back: 1 }]],
  knee: ['⬆ Lên gối', [{ a: { armL: 20, foreL: -60, armR: -10, foreR: -70 }, n: 2 }, { a: { legR: -30, shinR: 70 }, torso: 10, dy: -0.02, n: 1, hold: 2, sfx: 'punch' }, { n: 3, back: 1 }]],
  leg_sweep: ['🧹 Quét chân', [{ a: { legL: 130, shinL: 60, legR: 40, shinR: 130, armL: 120, foreL: 100, armR: 60, foreR: 80 }, torso: 20, dy: 0.12, n: 2 }, { a: { legR: 0, shinR: 2 }, torso: 25, n: 1, hold: 2, sfx: 'whoosh' }, { n: 4, back: 1 }]],
  axe_kick: ['🪓 Đá bổ', [{ a: { legR: -70, shinR: -80, armL: 160, foreL: 180, armR: 20, foreR: 0 }, torso: -15, n: 3 }, { a: { legR: 30, shinR: 40 }, torso: 5, n: 1, hold: 1, sfx: 'punch', shake: 5 }, { n: 3, back: 1 }]],
  back_kick: ['🐴 Đá hậu', [{ a: { legL: 110, shinL: 30, armL: 60, foreL: 40, armR: 70, foreR: 60 }, torso: 20, n: 2 }, { a: { legL: 178, shinL: 178 }, torso: 40, head: -10, n: 1, hold: 2, sfx: 'whoosh' }, { n: 3, back: 1 }]],
  double_kick: ['✌ Liên hoàn cước', [{ a: { legR: 30, shinR: 120, armL: 150, foreL: 190, armR: 30, foreR: -20 }, torso: -6, n: 2 }, { a: { legR: -35, shinR: -30 }, torso: -20, n: 1, sfx: 'whoosh' },
    { a: { legR: 40, shinR: 130 }, torso: -6, n: 1 }, { a: { legR: 10, shinR: 12 }, torso: -14, n: 1, hold: 1, sfx: 'punch' }, { n: 3, back: 1 }]],
  // 🛡 Né và phòng thủ
  duck: ['🦆 Cúi né', [{ a: { armL: 60, foreL: -100, armR: 40, foreR: -110, ...KD_CROUCH }, torso: 25, head: 15, dy: 0.12, n: 2, hold: 3, sfx: 'whoosh' }, { n: 3, back: 1 }]],
  lean_back: ['🙃 Ngả người né', [{ a: { armL: 160, foreL: 190, armR: 140, foreR: 170, legR: 70, shinR: 75 }, torso: -35, head: -15, dx: -0.03, n: 2, hold: 3, sfx: 'whoosh' }, { n: 3, back: 1 }]],
  parry: ['🤚 Gạt đỡ', [{ a: { armR: 60, foreR: -90 }, n: 2 }, { a: { armR: 20, foreR: -150 }, torso: 5, n: 1, hold: 2, sfx: 'slap', shake: 3 }, { n: 3, back: 1 }]],
  cross_block: ['✖ Đỡ chéo trên đầu', [{ a: { armL: -60, foreL: -140, armR: -120, foreR: -40 }, dy: 0.02, n: 2 }, { dy: 0.04, n: 1, hold: 3, sfx: 'punch', shake: 5 }, { n: 3, back: 1 }]],
  low_block: ['⬇ Đỡ dưới', [{ a: { armR: 40, foreR: 60, armL: 120, foreL: -60, ...KD_STANCE }, dy: 0.04, n: 2 }, { a: { armR: 60, foreR: 50 }, dy: 0.05, n: 1, hold: 3, sfx: 'punch', shake: 3 }, { n: 3, back: 1 }]],
  // 💥 Trúng đòn và ngã
  hit_face: ['🤕 Trúng mặt', [{ a: { armL: 200, foreL: 220, armR: 40, foreR: 60 }, head: -25, torso: -15, dx: -0.04, n: 1, hold: 2, sfx: 'punch', shake: 8 }, { n: 4, back: 1 }]],
  hit_gut: ['😣 Trúng bụng', [{ a: { armL: 80, foreL: 20, armR: 70, foreR: 160 }, torso: 30, head: 15, dx: -0.05, dy: 0.03, n: 1, hold: 3, sfx: 'punch', shake: 8 }, { n: 4, back: 1 }]],
  hit_side: ['💥 Trúng sườn', [{ a: { armL: 150, foreL: 120, armR: 60, foreR: 110 }, torso: -10, head: 12, dx: -0.03, n: 1, hold: 2, sfx: 'slap', shake: 6 }, { n: 4, back: 1 }]],
  knockback: ['🔙 Bật lùi', [{ a: { armL: 20, foreL: 10, armR: -10, foreR: -15, legL: 70, shinL: 80, legR: 60, shinR: 70 }, torso: -20, dx: -0.18, n: 2, sfx: 'bonk', shake: 10 },
    { dx: -0.22, torso: -8, n: 2 }, { a: { armL: 100, foreL: 95, armR: 80, foreR: 85, ...KD_LEGS }, torso: 0, n: 3 }]],
  stagger: ['🥴 Loạng choạng', [{ a: { armL: 150, foreL: 170, armR: 30, foreR: 10 }, torso: -12, dx: -0.03, n: 2 }, { torso: 8, dx: -0.05, n: 2 }, { torso: -6, dx: -0.06, n: 2 },
    { a: { armL: 100, foreL: 95, armR: 80, foreR: 85 }, torso: 0, n: 3 }]],
  knee_drop: ['🧎 Khuỵu gối', [{ a: { legL: 94, shinL: 92, legR: 86, shinR: 88, armL: 105, foreL: 105, armR: 75, foreR: 75 }, sy: { shinL: 0.18, shinR: 0.18 }, torso: 15, head: 20, n: 3, hold: 5, sfx: 'bonk' }, { n: 4, back: 1 }]],
  fall_fwd: ['🫠 Ngã sấp', [{ torso: 25, dx: 0.03, a: { armL: 30, foreL: 20, armR: 20, foreR: 10 }, n: 2 }, { torso: 88, dy: 0.3, dx: 0.1, a: { legL: 175, shinL: 178, legR: 170, shinR: 175 }, n: 3, shake: 10, sfx: 'bonk' }, { hold: 6 }]],
  spin_fall: ['🌀 Xoay ngã', [{ torso: -30, head: -20, a: { armL: 200, foreL: 230, armR: -20, foreR: -50 }, n: 2 }, { torso: 30, head: 20, a: { armL: 140, foreL: 120, armR: 40, foreR: 60 }, n: 2 },
    { torso: -88, dy: 0.3, dx: -0.08, a: { legL: 10, shinL: 5, legR: -5, shinR: -3 }, n: 3, shake: 10, sfx: 'bonk' }, { hold: 5 }]],
  get_up: ['🧍 Đứng dậy', [{ torso: -88, dy: 0.3, a: { legL: 10, shinL: 5, legR: 0, shinR: 0 }, n: 1 }, { torso: -40, dy: 0.18, a: { legL: 30, shinL: 120, legR: 20, shinR: 110, armL: 120, foreL: 100 }, n: 4 },
    { torso: 10, dy: 0.08, a: { legL: 60, shinL: 110, legR: 100, shinR: 95, armL: 70, foreL: 60 }, n: 4 }, { n: 4, back: 1 }]],
  dizzy: ['😵 Choáng váng', [{ a: { armL: 105, foreL: 110, armR: 75, foreR: 70 }, head: 12, torso: 6, dy: 0.01, n: 3 }, { head: -12, torso: -6, n: 3 }, { head: 12, torso: 6, n: 3 }, { head: -12, torso: -6, n: 3 }, { n: 3, back: 1 }]],
  blown_away: ['🌪 Văng xa', [{ a: { armL: 10, foreL: 0, armR: -20, foreR: -10, legL: 40, shinL: 30, legR: 30, shinR: 20 }, torso: -50, dy: -0.15, dx: -0.25, n: 3, sfx: 'boom', shake: 12 },
    { torso: -88, dy: 0.3, dx: -0.4, n: 3, shake: 10, sfx: 'bonk' }, { hold: 5 }]],
  // ⚔ Kiếm pháp
  overhead_cut: ['⬇ Bổ dọc', [{ a: { armR: -110, foreR: -100, armL: -100, foreL: -90 }, torso: -8, n: 3 }, { a: { armR: 40, foreR: 45, armL: 45, foreL: 50 }, torso: 15, dy: 0.03, n: 1, hold: 2, sfx: 'whoosh', shake: 4 }, { n: 3, back: 1 }]],
  rising_cut: ['↗ Chém hất', [{ a: { armR: 130, foreR: 140 }, torso: 10, dy: 0.03, n: 3 }, { a: { armR: -60, foreR: -70 }, torso: -10, dy: -0.01, n: 1, hold: 2, sfx: 'whoosh' }, { n: 3, back: 1 }]],
  sword_guard: ['🛡 Thủ kiếm', [{ a: { armR: 40, foreR: -40, armL: 120, foreL: -60, ...KD_STANCE }, torso: -4, dy: 0.03, n: 3, hold: 6 }, { n: 3, back: 1 }]],
  sheathe: ['↩ Tra kiếm', [{ a: { armR: -40, foreR: -60 }, n: 2 }, { a: { armR: 150, foreR: 170 }, torso: 4, head: 6, n: 3, hold: 3 }, { n: 3, back: 1 }]],
  // 🥢 Côn pháp
  staff_spin: ['🌪 Múa côn', [{ a: { armR: -40, foreR: -80, armL: 200, foreL: 240 }, n: 2, sfx: 'whoosh' }, { a: { armR: 60, foreR: 100, armL: 120, foreL: 80 }, n: 2 },
    { a: { armR: -40, foreR: -80, armL: 200, foreL: 240 }, n: 2, sfx: 'whoosh' }, { a: { armR: 60, foreR: 100, armL: 120, foreL: 80 }, n: 2 }, { n: 3, back: 1 }]],
  staff_thrust: ['🥢 Đâm côn', [{ a: { armR: 160, foreR: 175, armL: 150, foreL: 170 }, torso: -6, n: 3 }, { a: { armR: 0, foreR: 0, armL: 15, foreL: 5 }, torso: 10, dx: 0.05, n: 1, hold: 2, sfx: 'whoosh' }, { n: 3, back: 1 }]],
  staff_overhead: ['🔨 Bổ côn', [{ a: { armR: -120, foreR: -100, armL: -100, foreL: -120 }, n: 3 }, { a: { armR: 30, foreR: 40, armL: 50, foreL: 60 }, torso: 18, dy: 0.03, n: 1, hold: 2, sfx: 'crash', shake: 5 }, { n: 3, back: 1 }]],
  staff_block: ['🛡 Đỡ côn ngang', [{ a: { armR: -60, foreR: -10, armL: -120, foreL: -170 }, dy: 0.03, n: 2 }, { dy: 0.05, n: 1, hold: 3, sfx: 'slap', shake: 4 }, { n: 3, back: 1 }]],
  staff_pose: ['🧘 Thế côn', [{ a: { armR: 50, foreR: -20, armL: 140, foreL: 200, ...KD_STANCE }, torso: -4, dy: 0.03, n: 3, hold: 6 }, { n: 3, back: 1 }]],
  staff_low: ['🧹 Quét côn thấp', [{ a: { armR: 150, foreR: 160, armL: 160, foreL: 170, ...KD_CROUCH }, dy: 0.1, n: 2 }, { a: { armR: 40, foreR: 30, armL: 50, foreL: 40 }, torso: 20, n: 1, hold: 2, sfx: 'whoosh' }, { n: 4, back: 1 }]],
  staff_vault: ['🦘 Chống côn bay', [{ a: { armR: 60, foreR: 80, armL: 70, foreL: 90 }, dy: 0.03, n: 2 }, { a: { legL: 40, shinL: 60, legR: 30, shinR: 50 }, torso: -15, dy: -0.25, dx: 0.1, n: 3, sfx: 'whoosh' },
    { a: { ...KD_LEGS }, torso: 0, dy: 0, dx: 0.15, n: 3, shake: 3 }, { a: { armL: 100, foreL: 95, armR: 80, foreR: 85 }, n: 2 }]],
  // 🕊 Khinh công
  somersault: ['🤸 Lộn nhào', [{ a: { ...KD_CROUCH, armL: 150, foreL: 160, armR: 140, foreR: 150 }, dy: 0.05, n: 2 }, { a: { legL: 20, shinL: 160, legR: 10, shinR: 150 }, torso: -120, dy: -0.25, n: 2, sfx: 'whoosh' },
    { torso: -240, dy: -0.3, n: 2 }, { torso: -360, dy: -0.08, n: 2 }, { a: { ...KD_LEGS, armL: 100, foreL: 95, armR: 80, foreR: 85 }, dy: 0, n: 2, shake: 3 }, { hold: 2 }]],
  sky_rise: ['⏫ Vọt cao', [{ a: { armL: 130, foreL: 140, armR: 50, foreR: 40, ...KD_CROUCH }, dy: 0.06, n: 2 }, { a: { armL: -100, foreL: -95, armR: -80, foreR: -85, legL: 92, shinL: 92, legR: 88, shinR: 88 }, dy: -0.45, n: 3, sfx: 'whoosh' },
    { hold: 3 }, { a: { ...KD_LEGS }, dy: 0, n: 3, shake: 4 }, { n: 3, back: 1 }]],
  float_down: ['🪶 Hạ xuống nhẹ', [{ a: { armL: 170, foreL: 175, armR: 10, foreR: 5, legL: 100, shinL: 100, legR: 80, shinR: 80 }, dy: -0.3, n: 1 }, { dy: -0.15, n: 4 }, { dy: 0, n: 4 }, { n: 3, back: 1 }]],
  tree_stand: ['🐓 Kim kê độc lập', [{ a: { legL: 40, shinL: 150, armR: -60, foreR: -100, armL: 120, foreL: 60 }, dy: -0.01, n: 3, hold: 8 }, { n: 3, back: 1 }]],
  // 🤪 Hài hước
  stumble: ['🤸 Vấp chúi', [{ a: { armL: 30, foreL: 10, armR: -10, foreR: -30, legR: 130, shinR: 160 }, torso: 30, dx: 0.05, n: 2, sfx: 'bonk' }, { torso: 10, dx: 0.08, n: 2 }, { torso: 35, dx: 0.12, n: 1 },
    { a: { armL: 100, foreL: 95, armR: 80, foreR: 85, ...KD_LEGS }, torso: 0, dx: 0.14, n: 3 }]]
};
// 10 nhóm × số lượng theo kế hoạch I1 (tổng 100); nhóm 'emo' ngoài 100, giữ các động tác cũ không thuộc 10 nhóm
const KD_GROUPS = [
  ['base', '🧍 Đứng, sinh hoạt', ['p:breathe', 'p:nod', 'p:talk', 'g:lookaround', 'g:bow', 'g:hello', 'g:point', 'g:explain', 'g:shrug', 'g:think', 'g:nodyes', 'g:nope', 'g:cross', 'g:hips', 'g:thumbs']],
  ['move', '🚶 Di chuyển', ['p:walk', 'p:run', 'p:jump', 'g:tiptoe', 'g:sidestep', 'g:backstep', 'g:sneak', 'g:march', 'g:hop_skip', 'g:dash_in']],
  ['fist', '👊 Quyền pháp', ['g:stance', 'g:punch', 'g:palm', 'g:combo', 'g:jab', 'g:hook', 'g:uppercut', 'g:elbow', 'g:back_fist', 'g:hammer', 'g:tiger_claw', 'g:finger_strike']],
  ['leg', '🦵 Cước pháp', ['g:kick', 'g:flykick', 'g:front_kick', 'g:side_kick', 'g:roundhouse', 'g:knee', 'g:leg_sweep', 'g:axe_kick', 'g:back_kick', 'g:double_kick']],
  ['def', '🛡 Né, phòng thủ', ['g:block', 'g:dodge', 'g:guard_stance', 'g:retreat_dodge', 'g:hop_dodge', 'g:duck', 'g:lean_back', 'g:parry', 'g:cross_block', 'g:low_block']],
  ['hit', '💥 Trúng đòn, ngã', ['g:fall', 'g:hit_face', 'g:hit_gut', 'g:hit_side', 'g:knockback', 'g:stagger', 'g:knee_drop', 'g:fall_fwd', 'g:spin_fall', 'g:get_up', 'g:dizzy', 'g:blown_away']],
  ['sword', '⚔ Kiếm pháp', ['g:draw', 'g:slash', 'g:thrust', 'g:spin', 'g:overhead_cut', 'g:rising_cut', 'g:sword_guard', 'g:sheathe']],
  ['staff', '🥢 Côn pháp', ['g:sweep', 'g:staff_spin', 'g:staff_thrust', 'g:staff_overhead', 'g:staff_block', 'g:staff_pose', 'g:staff_low', 'g:staff_vault']],
  ['qing', '🕊 Khinh công', ['g:leap', 'g:spring_jump', 'g:land', 'g:glide', 'g:somersault', 'g:sky_rise', 'g:float_down', 'g:tree_stand']],
  ['fun', '🤪 Hài hước', ['g:scratch', 'g:facepalm', 'g:flail', 'g:dance', 'g:slip', 'g:stumble', 'g:beg']],
  ['emo', '😀 Cảm xúc, thêm', ['g:cheer', 'g:clap', 'g:startle', 'g:cry', 'g:shout', 'g:rage', 'g:tremble', 'g:kowtow', 'g:qi_gather', 'p:shake']]
];
const KD_KW = {
  tiptoe: 'ron ren di nhe', sidestep: 'buoc ngang di ngang', backstep: 'lui buoc di lui', sneak: 'di len khom', march: 'di deu hanh quan', hop_skip: 'lo co nhay mot chan',
  dash_in: 'luot toi lao toi', jab: 'dam thang nhanh', hook: 'dam moc', uppercut: 'dam moc nguoc thuong', elbow: 'cui cho khuyu tay', back_fist: 'dam nguoc',
  hammer: 'dam bua', tiger_claw: 'ho trao vuot', finger_strike: 'nhat chi diem huyet', front_kick: 'dap thang da', side_kick: 'da ngang', roundhouse: 'da vong cau',
  knee: 'len goi', leg_sweep: 'quet chan da', axe_kick: 'da bo', back_kick: 'da hau sau', double_kick: 'lien hoan cuoc da', duck: 'cui ne', lean_back: 'nga nguoi ne',
  parry: 'gat do', cross_block: 'do cheo', low_block: 'do duoi', hit_face: 'trung mat trung don', hit_gut: 'trung bung', hit_side: 'trung suon', knockback: 'bat lui',
  stagger: 'loang choang', knee_drop: 'khuyu goi', fall_fwd: 'nga sap te', spin_fall: 'xoay nga te', get_up: 'dung day', dizzy: 'choang vang', blown_away: 'vang xa bay',
  overhead_cut: 'bo doc kiem chem', rising_cut: 'chem hat kiem', sword_guard: 'thu kiem', sheathe: 'tra kiem', staff_spin: 'mua con gay', staff_thrust: 'dam con gay',
  staff_overhead: 'bo con gay', staff_block: 'do con gay', staff_pose: 'the con gay', staff_low: 'quet con gay thap', staff_vault: 'chong con gay nhay',
  somersault: 'lon nhao nhao lon', sky_rise: 'vot cao khinh cong', float_down: 'ha xuong nhe roi', tree_stand: 'kim ke doc lap mot chan', stumble: 'vap chui nga',
  sweep: 'quet gay con', hop_dodge: 'bat ne nhay', qi_gather: 'van khi noi cong'
};

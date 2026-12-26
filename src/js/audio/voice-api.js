/* ===== 🤖 window.FrameStudioVoice: API giọng đọc cho AI / công cụ ngoài (docs/giong-n1.md) =====
   Cùng quy ước với FrameStudioStageFX: trả bản sao {ok: true, …} | {ok: false, error: {code, message}}, không ném lỗi. Mọi hàm trừ help là
   Promise, chung hàng đợi vwApiTurn; mỗi lệnh ghi = 1 bước hoàn tác, đọc xong file âm thanh rồi mới đụng dự án. App KHÔNG tự tạo giọng và
   không gọi dịch vụ nào: AI đưa file giọng vào (base64), app làm thành giọng N1 (voice-n1.js) rồi đặt lên dòng 🎚 Giọng. */
const FrameStudioVoice = (() => {
  const ERRORS = { INVALID_ARGUMENT: 'Thiếu trường, thừa trường hoặc sai kiểu dữ liệu.', OUT_OF_RANGE: 'Số nằm ngoài giới hạn.', BAD_AUDIO: 'Không đọc được file âm thanh.', CLIP_NOT_FOUND: 'Không tìm thấy đoạn giọng theo clipId.', FRAME_NOT_FOUND: 'Không tìm thấy frame theo frameId.', BUSY: 'App đang bận (đang vẽ, đang xuất hoặc đang mở một hộp thoại); thử lại sau.', INTERNAL: 'Lỗi trong app.' };
  const STYLES = { n1: '🎧 Giọng N1: nhanh 1,1 lần, tông cao hơn nửa cung, bớt ồm, bớt chói, âm lượng đều.', original: 'Giữ nguyên file đưa vào.' }, MAX = 40e6, GAP = 300;
  const FIELDS = { audio: 'Bắt buộc. Base64 hoặc data URL của file mp3 / wav / m4a, tối đa 40 MB.', name: 'Tên đoạn, tối đa 60 chữ.', say: 'Lời của câu này, để ghi nhớ.', style: 'n1 (mặc định) hoặc original.', frameId: 'Bắt đầu ở đầu frame này.', offsetMs: 'Trễ thêm sau đầu frame; chỉ dùng cùng frameId. 0 đến 600000.', gapMs: `Khi không có frameId: nghỉ bao lâu sau câu cuối cùng. 0 đến 60000, mặc định ${GAP}.`, extendFilm: 'true (mặc định): frame cuối dài thêm nếu giọng dài hơn phim.' };
  const err = (code, more) => { const e = new Error(ERRORS[code] + (more ? ' ' + more : '')); e.vnCode = code; throw e; }, bad = e => { if (!e.vnCode) console.error(e); return { ok: false, error: { code: e.vnCode || 'INTERNAL', message: String(e.message || e) } }; };
  const turn = fn => (...a) => { let k; try { k = structuredClone(a); } catch (e) { return Promise.resolve({ ok: false, error: { code: 'INVALID_ARGUMENT', message: 'Chỉ được truyền dữ liệu JSON.' } }); } return vwApiTurn(async () => { try { if (action || document.querySelector('.ov')) err('BUSY'); return rjCopy({ ok: true, ...await fn(...k) }); } catch (e) { return bad(e); } }); };
  const obj = (o, keys) => { if (!rjObj(o)) err('INVALID_ARGUMENT', 'Cần 1 object.'); const x = Object.keys(o).filter(k => !keys.includes(k)); if (x.length) err('INVALID_ARGUMENT', `Không có trường: ${x.join(', ').slice(0, 80)}.`); return o; };
  const num = (o, k, max, d) => { const v = o[k]; if (v === undefined) return d; if (typeof v !== 'number' || !Number.isFinite(v)) err('INVALID_ARGUMENT', `${k} phải là số.`); if (v < 0 || v > max) err('OUT_OF_RANGE', `(${k}: 0 đến ${max})`); return v; };
  const str = (o, k, max) => { const v = o[k]; if (v === undefined) return ''; if (typeof v !== 'string') err('INVALID_ARGUMENT', `${k} phải là chữ.`); return v.slice(0, max); };
  const clipOf = id => voiceClips().find(c => c.id === id) || err('CLIP_NOT_FOUND');
  function bytes(s) {
    if (typeof s !== 'string' || !s) err('INVALID_ARGUMENT', 'audio phải là base64 hoặc data URL.');
    const b = s.startsWith('data:') ? s.slice(s.indexOf(',') + 1) : s; if (b.length * 0.75 > MAX) err('OUT_OF_RANGE', '(audio: tối đa 40 MB)');
    try { return Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer; } catch (e) { return err('BAD_AUDIO', 'Base64 bị hỏng.'); }
  }
  const decode = async ab => { try { const d = await vcDecode(ab); if (!d.x.length) throw new Error('empty'); return d; } catch (e) { return err('BAD_AUDIO'); } };
  const known = async c => { if (srcDurCache.get(c.buf) == null) { const d = await decode(c.buf); srcDurCache.set(c.buf, d.x.length / d.sr); } };
  const film = () => { const T = frameStartTimes(); return Math.round(T[S.frames.length] * 1000); };
  async function info(c) { await known(c); const a = clipStart(c, 'voice'), n = clipLen(c, 'voice'); return { clipId: c.id, name: c.name || '', say: c.say || '', style: c.vn || 'original', startMs: Math.round(a * 1000), endMs: Math.round((a + n) * 1000), durationMs: Math.round(n * 1000) }; }
  const list = async () => { const L = []; for (const c of voiceClips()) L.push(await info(c)); return L.sort((a, b) => a.startMs - b.startMs); };
  const SIGN = { help: '()', getClips: '()', addVoice: '({audio, name, say, style, frameId, offsetMs, gapMs, extendFilm})', applyN1: '(clipId)', restoreOriginal: '(clipId)', removeVoice: '(clipId)' };
  const change = fn => turn(async id => { const c = clipOf(id); await ppSnapStep(async () => { await fn(c); }); return { clip: await info(clipOf(id)), filmMs: film() }; });
  return Object.freeze({
    version: 1,
    help: () => rjCopy({ ok: true, version: 1, functions: Object.entries(SIGN).map(([name, args]) => ({ name, args })), addVoice: FIELDS, styles: STYLES, errors: ERRORS, notes: ['Gọi addVoice lần lượt cho từng câu: câu sau tự nối sau câu trước.', 'App không tạo giọng từ chữ. Lấy file giọng ở dịch vụ của người dùng, để tốc độ gốc 1.0, rồi đưa vào đây.', 'startMs, endMs tính từ đầu phim.'] }),
    getClips: turn(async () => ({ clips: await list(), filmMs: film() })),
    addVoice: turn(async (o = {}) => {
      obj(o, Object.keys(FIELDS)); const name = str(o, 'name', 60), say = str(o, 'say', 2000), style = o.style === undefined ? 'n1' : o.style;
      if (typeof style !== 'string' || !Object.hasOwn(STYLES, style)) err('INVALID_ARGUMENT', 'style là n1 hoặc original.');
      if (o.extendFilm !== undefined && typeof o.extendFilm !== 'boolean') err('INVALID_ARGUMENT', 'extendFilm là true hoặc false.');
      if (o.frameId === undefined && o.offsetMs !== undefined) err('INVALID_ARGUMENT', 'offsetMs cần có frameId.');
      if (o.frameId !== undefined && o.gapMs !== undefined) err('INVALID_ARGUMENT', 'gapMs không dùng cùng frameId.');
      const late = num(o, 'offsetMs', 600000, 0) / 1000, gap = num(o, 'gapMs', 60000, GAP) / 1000, at = o.frameId === undefined ? -1 : S.frames.findIndex(f => f.id === o.frameId); if (o.frameId !== undefined && at < 0) err('FRAME_NOT_FOUND');
      const buf = bytes(o.audio), d = await decode(buf), old = await list(), clip = { id: newId(), name: name || say.slice(0, 60) || 'Giọng đọc', buf, vol: 1, frameId: S.frames[0].id }; if (say) clip.say = say;
      let sec = d.x.length / d.sr; if (style === 'n1') { const y = await vnRender(d.x, d.sr); clip.src0 = buf; clip.buf = vcWav(y, d.sr); clip.vn = 'n1'; sec = y.length / d.sr; }
      srcDurCache.set(clip.buf, sec); const T = frameStartTimes(), t = at >= 0 ? T[at] + late : old.length ? Math.max(...old.map(c => c.endMs)) / 1000 + gap : 0;
      await ppSnapStep(async () => { clipSetStart(clip, 'voice', t, T); voiceAdd(clip); const over = t + sec - T[S.frames.length]; if (o.extendFilm !== false && over > 0) S.frames[S.frames.length - 1].dur += Math.ceil(over * 1000); });
      atlChanged(); return { clip: await info(clipOf(clip.id)), filmMs: film() };
    }),
    applyN1: change(c => vnApply(c)),
    restoreOriginal: change(c => vcApply(c, '', 0)),
    removeVoice: turn(async id => { const k = voiceClips().indexOf(clipOf(id)); await ppSnapStep(async () => { voiceDel(k); }); atlChanged(); return { clips: await list(), filmMs: film() }; }),
  });
})();
window.FrameStudioVoice = FrameStudioVoice;

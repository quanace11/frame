import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json, base64
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9821'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# [Frame VL E4] Kho tiếng (docs/2.5d-chia-viec.md, việc 06): bộ tiếng của dự án (S.audio.kit), 12 nhóm.
# Đổi riêng tiếng đỡ; dời mốc 200 ms thì tiếng, rung, tia lửa cùng dời (≤ 1 hình 24 fps); thoại nghe rõ trên nền gió;
# MP4 có âm đầu + cuối, không vỡ tiếng; né chỉ có tiếng lướt; tua lại không phát trùng; thiếu tệp báo tên + cảnh vẫn mở;
# bản phối dán sẵn không vào bản xuất; tắt nhóm, hướng trái–phải, undo, lưu/mở bộ theo máy, hộp thoại.
VOICE = base64.b64encode(open(os.path.join(ASSETS, 'voice.wav'), 'rb').read()).decode()
SETUP = r"""async () => {
  await createProject(1280, 720, 'E4');
  for (const fp of KIT_FIGHTERS) await kitAdd({ ...kitOpt, c: fp.c, fighter: true });
  const f = curFrame(), [a, b] = ppRoots().map(p => p.id);
  for (const id of [a, b]) ppOffSet(f, id, 0);
  // đứng gần nhau để đánh tới (không cần bước)
  const box = id => ppBoxOf(f, id), ca = box(a), cb = box(b);
  ppQ(f, a).dx = (ppQ(f, a).dx || 0) + (W / 2 - 150 - (ca.x + ca.w / 2)); ppQ(f, b).dx = (ppQ(f, b).dx || 0) + (W / 2 + 150 - (cb.x + cb.w / 2));
  kxSet(() => {});   // 🔊 bộ tiếng mặc định (đồng bộ theo điểm chạm bật)
  histRebase(); window._ab = [a, b];
  window.wav = (fq, dur, amp, sr = 44100) => { const n = Math.round(dur * sr), v = new DataView(new ArrayBuffer(44 + n * 2)), s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(32767 * amp * Math.sin(2 * Math.PI * fq * i / sr) * Math.min(1, (n - i) / 400)), true); return v.buffer; };
  window.mix = async (sr = 22050) => { const T = frameStartTimes(); return vxMixAudio(T[T.length - 1], sr, 0); };
  window.rms = (b, t0, t1, ch = -1) => { const sr = b.sampleRate, i0 = Math.max(0, Math.floor(t0 * sr)), i1 = Math.min(b.length, Math.ceil(t1 * sr)); let s = 0, n = 0; for (let c = 0; c < b.numberOfChannels; c++) { if (ch >= 0 && c !== ch) continue; const d = b.getChannelData(c); for (let i = i0; i < i1; i++) { s += d[i] * d[i]; n++; } } return Math.sqrt(s / Math.max(1, n)); };
  window.peak = b => { let m = 0; for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); } return m; };
  window.diff = (A, B, t0, t1) => { const sr = A.sampleRate, i0 = Math.max(0, Math.floor(t0 * sr)), i1 = Math.min(A.length, Math.ceil(t1 * sr)); let m = 0; for (let c = 0; c < A.numberOfChannels; c++) { const x = A.getChannelData(c), y = B.getChannelData(c); for (let i = i0; i < i1; i++) m = Math.max(m, Math.abs(x[i] - y[i])); } return m; };
  window.onset = (b, t0, t1, th = 0.01) => { const sr = b.sampleRate, d = b.getChannelData(0), e = b.getChannelData(1); for (let i = Math.floor(t0 * sr); i < Math.min(b.length, t1 * sr); i++) if (Math.abs(d[i]) > th || Math.abs(e[i]) > th) return i / sr; return null; };
  // first film time (5 ms steps) where shake / sparks start after t0
  window.cueOn = (t0, t1, kind) => { const T = frameStartTimes(); for (let t = t0; t < t1; t += 0.002) { const p = kxAt(t, T), i = S.frames.indexOf(p.f), v = kind === 'shake' ? camFx(i, p.dt).sh : kxSparkAt(t, T); if (v > 0) return t; } return null; };
  return await fcApply({ a, b, beats: [{ by: 'a', atk: 'punch', re: 'block' }, { by: 'b', atk: 'punch', re: 'hit' }, { by: 'a', atk: 'kick', re: 'dodge' }], dur: 80, fx: true, hitMs: 0, lock: false });
}"""
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m)
    if not c: raise SystemExit(1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(e.stack or str(e)))
        await pg.goto('http://localhost:9821/index.html'); await pg.wait_for_timeout(800)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')
        await pg.wait_for_timeout(300)
        res = {}
        n = await pg.evaluate(SETUP)
        ok(n > 0, f'🥋 3 lượt (đỡ, trúng, né) với bộ tiếng: {n} frame')
        r = await pg.evaluate(r"""() => { const C = kxClipsOf(), by = k => C.filter(c => c.kx === k);
          const evs = new Map(); for (const c of C) evs.set(c.ev, (evs.get(c.ev) || 0) + 1);
          return { block: by('block').length, hit: by('hit').length, whoosh: by('whoosh').length, dodgeImpact: by('whoosh').some(c => c.vlImpact), plain: (S.audio.sfx || []).filter(c => !c.kx).length,
            shake: S.frames.filter(f => f.shake).length, flash: S.frames.filter(f => f.flash).length, dup: [...evs.values()].filter(v => v > 1).length,
            hasPt: by('block').every(c => c.x != null && c.sp) && by('hit').every(c => c.x != null && c.fl), evKinds: FC_OUT.events.map(e => e.kind) }; }""")
        res['clips'] = r
        ok(r['block'] == 1 and r['hit'] == 1 and r['whoosh'] == 1 and r['dup'] == 0, f'mỗi va chạm 1 clip tiếng: {r}')
        ok(not r['dodgeImpact'] and r['plain'] == 0 and r['shake'] == 0 and r['flash'] == 0, 'né = chỉ tiếng lướt, không rung; rung/chớp không còn ghi riêng vào frame (đi theo clip)')
        ok(r['hasPt'], 'tiếng đỡ/trúng mang điểm chạm (tia lửa, chớp)')
        # kxFight lần nữa trên cùng sự kiện → không nhân đôi
        r = await pg.evaluate("() => { const n0 = kxClipsOf().length; kxFight(FC_OUT.events); return [n0, kxClipsOf().length]; }")
        ok(r[0] == r[1], f'đồng bộ lại cùng sự kiện không tạo clip trùng {r}')
        # ---- Đổi riêng tiếng đỡ ----
        r = await pg.evaluate(r"""async () => {
          const T = frameStartTimes(), tb = clipStart(kxClipsOf().find(c => c.kx === 'block'), 'sfx', T), th = clipStart(kxClipsOf().find(c => c.kx === 'hit'), 'sfx', T), tw = clipStart(kxClipsOf().find(c => c.kx === 'whoosh'), 'sfx', T);
          const A = await mix();
          const file = { id: 'fBlk', name: 'do-kiem.wav', buf: wav(1320, 0.25, 0.6) };
          kxSet(n => { n.files.push(file); n.g.block = { ...kxG('block'), f: file.id }; });
          const B = await mix();
          return { tb, th, tw, blockDiff: diff(A, B, tb, tb + 0.3), hitDiff: diff(A, B, th - 0.02, th + 0.35), whooshDiff: diff(A, B, tw - 0.02, tw + 0.6), gap: th - tb, total: T[T.length - 1] };
        }""")
        res['swap'] = r
        ok(r['blockDiff'] > 0.1 and r['hitDiff'] < 1e-4 and r['whooshDiff'] < 1e-4, f"đổi tiếng đỡ: chỗ đỡ đổi {r['blockDiff']:.3f}, chỗ trúng {r['hitDiff']:.2e}, chỗ lướt {r['whooshDiff']:.2e}")
        # ---- Dời mốc 200 ms: tiếng, rung, tia lửa cùng dời ----
        r = await pg.evaluate(r"""async () => {
          for (const k of ['hit', 'whoosh']) kxSetG(k, { mute: true });   // nghe riêng tiếng đỡ
          const c0 = kxClipsOf().find(c => c.kx === 'block'), T = frameStartTimes(), t = clipStart(c0, 'sfx', T);
          const m = async () => { const B = await mix(44100); const tt = clipStart(kxClipsOf().find(c => c.kx === 'block'), 'sfx', frameStartTimes()); return { snd: onset(B, Math.max(0, tt - 0.1), tt + 0.3), shake: cueOn(Math.max(0, tt - 0.1), tt + 0.3, 'shake'), spark: cueOn(Math.max(0, tt - 0.1), tt + 0.3, 'spark'), clip: tt }; };
          const a = await m();
          await ppSnapStep(() => { S.audio.sfx = S.audio.sfx.map(c => c.kx === 'block' ? { ...c, dt: (c.dt || 0) + 0.2 } : c); });
          const b = await m();
          for (const k of ['hit', 'whoosh']) kxSetG(k, { mute: false });
          return { a, b, t };
        }""")
        res['move'] = r
        fr = 1 / 24
        d = {k: r['b'][k] - r['a'][k] for k in ['snd', 'shake', 'spark', 'clip']}
        ok(all(abs(v - 0.2) <= fr for v in d.values()), 'dời mốc 200 ms: ' + ', '.join(f'{k} {v * 1000:.1f} ms' for k, v in d.items()))
        ok(all(abs(r['b'][k] - r['b']['clip']) <= fr for k in ['snd', 'shake', 'spark']), 'tiếng, rung, tia lửa trùng mốc (≤ 1 hình): ' + json.dumps(r['b']))
        # ---- Tắt nhóm + hướng ----
        r = await pg.evaluate(r"""async () => {
          const T = frameStartTimes(), th = clipStart(kxClipsOf().find(c => c.kx === 'hit'), 'sfx', T), tb = clipStart(kxClipsOf().find(c => c.kx === 'block'), 'sfx', T);
          const A = await mix(); kxSetG('hit', { mute: true }); const B = await mix(); kxSetG('hit', { mute: false });
          kxSet(n => { n.ap = false; }); kxSetG('block', { pan: -1 }); const C = await mix(); kxSetG('block', { pan: 0 }); kxSet(n => { n.ap = true; });
          return { on: rms(A, th, th + 0.25), off: rms(B, th, th + 0.25), L: rms(C, tb, tb + 0.25, 0), R: rms(C, tb, tb + 0.25, 1), shakeStill: cueOn(th - 0.05, th + 0.3, 'shake') != null };
        }""")
        res['mute'] = r
        ok(r['on'] > 0.01 and r['off'] < r['on'] * 0.1 and r['shakeStill'], f"🔇 tắt nhóm Trúng: {r['on']:.3f} → {r['off']:.4f}, rung vẫn còn")
        ok(r['L'] > r['R'] * 4, f"↔ hướng −1: trái {r['L']:.3f} > phải {r['R']:.4f}")
        # ---- Thoại trên nền gió ----
        r = await pg.evaluate(r"""async (b64) => {
          const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const T0 = frameStartTimes(); S.audio.voices = [{ id: 'v1', name: 'giong', buf: u.buffer, frameId: S.frames[0].id, dt: 0.1, vol: 1 }];
          kxSetG('wind', { on: true, vol: 0.6 });
          const A = await mix();   // giải mã giọng trước (auSpeech nhớ chỗ có lời theo buffer)
          const sp = kxSpeech(frameStartTimes(), null).filter(([a, z]) => z < T0[T0.length - 1]);
          const FX = ['block', 'hit', 'whoosh', 'weapon']; for (const k of FX) kxSetG(k, { mute: true });   // chỉ giọng + gió
          const V = S.audio.voices[0], vol = v => { S.audio.voices = [{ ...V, vol: v }]; };
          kxSetG('wind', { mute: true }); const C = await mix(); kxSetG('wind', { mute: false });   // giọng riêng
          vol(1e-5); const Wd = await mix(); kxSet(n => { n.dk = 1; }); const W0 = await mix(); kxSet(n => { n.dk = 0.35; }); vol(1);   // gió riêng (giọng gần như 0 nhưng vẫn tính là đang nói)
          for (const k of FX) kxSetG(k, { mute: false });
          let sv = 0, sw = 0, sw0 = 0, cnt = 0; const sr = C.sampleRate;
          for (const [a, z] of sp) for (let c = 0; c < 2; c++) { const y = C.getChannelData(c), x = Wd.getChannelData(c), w = W0.getChannelData(c); for (let i = Math.floor(a * sr); i < Math.min(C.length, z * sr); i++) { sv += y[i] * y[i]; sw += x[i] * x[i]; sw0 += w[i] * w[i]; cnt++; } }
          const T = frameStartTimes(), quiet = []; let last = 0; for (const [a, z] of sp) { if (a - last > 0.4) quiet.push([last + 0.4, a - 0.2]); last = z; } if (T[T.length - 1] - last > 0.4) quiet.push([last + 0.4, T[T.length - 1]]);
          const windAlone = quiet.length ? rms(Wd, quiet[0][0], quiet[0][1]) : null, windUnder = sp.length ? rms(Wd, sp[0][0] + 0.2, sp[0][1]) : null;
          return { spans: sp.length, snr: Math.sqrt(sv / Math.max(1e-12, sw)), snr0: Math.sqrt(sv / Math.max(1e-12, sw0)), windAlone, windUnder, cnt };
        }""", VOICE)
        res['dialog'] = r; print('DIALOG', json.dumps(r))
        ok(r['spans'] > 0 and r['snr'] >= 3 and r['snr'] > r['snr0'] * 1.8 and r['windUnder'] < r['windAlone'] * 0.6, f"thoại trên nền gió: lời/gió = {r['snr']:.1f} lần ({20 * __import__('math').log10(max(1e-9, r['snr'])):.1f} dB; không hạ nền {r['snr0']:.1f} lần), gió dưới thoại {r['windUnder']:.4f} / lúc lặng {r['windAlone']:.4f}")
        # ---- bản phối dán sẵn chỉ để so sánh ----
        r = await pg.evaluate(r"""async () => { const A = await mix(); kxSet(n => { n.ref = { name: 'ban-phoi.wav', buf: wav(1000, 3, 0.9) }; }); const B = await mix(); return diff(A, B, 0, 1e9); }""")
        ok(r < 1e-4, f'bản phối mẫu không vào bản trộn xuất (lệch {r:.1e})')
        # ---- MP4: âm đầu + cuối, không vỡ tiếng ----
        r = await pg.evaluate(r"""async () => {
          kxSetG('amb', { on: true, vol: 0.4 });
          for (const k of ['block', 'hit', 'whoosh', 'weapon']) kxSetG(k, { vol: 2 });   // dồn to để thử chặn vỡ tiếng
          const T = frameStartTimes(), L = T[T.length - 1], M = await mix(48000);
          const o = { mixPeak: peak(M), head: rms(M, 0, 0.25), tail: rms(M, L - 0.25, L), L };
          let blob = null; try { blob = await exportVideoFast(() => {}, () => false); } catch (e) { o.err = String(e); }
          if (blob) { o.mp4 = blob.size; try { const ac = new OfflineAudioContext(2, 48000, 48000), d = await ac.decodeAudioData(await blob.arrayBuffer()); o.dec = { dur: d.duration, head: rms(d, 0, 0.25), tail: rms(d, d.duration - 0.25, d.duration), peak: peak(d) }; } catch (e) { o.decErr = String(e); } }
          for (const k of ['block', 'hit', 'whoosh', 'weapon']) kxSetG(k, { vol: KX_G[k].vol });
          return o;
        }""")
        res['mp4'] = r
        ok(r['head'] > 0.003 and r['tail'] > 0.003 and r['mixPeak'] <= 1.0, f"bản trộn xuất: âm đầu {r['head']:.4f}, âm cuối {r['tail']:.4f}, đỉnh {r['mixPeak']:.3f} ≤ 1")
        if r.get('dec'):
            dd = r['dec']; ok(dd['head'] > 0.003 and dd['tail'] > 0.003 and dd['peak'] <= 1.0, f"MP4 {r['mp4']} byte giải mã lại: âm đầu {dd['head']:.4f}, cuối {dd['tail']:.4f}, đỉnh {dd['peak']:.3f}")
        else:
            print('NOTE MP4: máy test không xuất / giải mã được bằng WebCodecs: ' + json.dumps({k: r.get(k) for k in ['err', 'decErr', 'mp4']}))
        # ---- Tua lại không phát trùng ----
        r = await pg.evaluate(r"""async () => {
          const P = AudioBufferSourceNode.prototype, s0 = P.start, s1 = P.stop, live = new Map();
          const blk = KX.dec.get(kxFile(kxG('block').f).buf);
          P.start = function (...a) { if (this.buffer === blk) live.set(this, 1); return s0.apply(this, a); };
          P.stop = function (...a) { live.delete(this); return s1.apply(this, a); };
          await playAudioFrom(0); const n1 = live.size;
          await playAudioFrom(1); await playAudioFrom(0); const n2 = live.size;
          playStopAudio(); const n3 = live.size; P.start = s0; P.stop = s1;
          return [n1, n2, n3];
        }""")
        res['rewind'] = r
        ok(r[0] == 1 and r[1] == 1 and r[2] == 0, f'tua lại 2 lần: tiếng đỡ đang hẹn = {r[1]} (lần đầu {r[0]}, dừng {r[2]})')
        # ---- Undo ----
        r = await pg.evaluate(r"""async () => { const before = kxG('block').f; await new Promise(z => setTimeout(z, 600)); histFlush && histFlush(); kxSetG('block', { f: '' }); await new Promise(z => setTimeout(z, 600)); const mid = kxG('block').f; undo(); return [before, mid, kxG('block').f]; }""")
        ok(r[0] == 'fBlk' and r[1] == '' and r[2] == 'fBlk', f'↶ hoàn tác đổi tiếng nhóm {r}')
        # ---- Lưu / mở bộ theo máy ----
        r = await pg.evaluate(r"""async () => { kxSet(n => { n.name = 'Bộ rừng trúc'; }); const id = await kxLibSave(); kxSetG('block', { vol: 0.1 }); await kxLibLoad(id); const L = await kxLibList(); return { name: kxKit().name, vol: kxG('block').vol, file: !!kxFile(kxG('block').f), n: L.length }; }""")
        ok(r['name'] == 'Bộ rừng trúc' and r['vol'] == 0.9 and r['file'] and r['n'] >= 1, f'💾 lưu bộ tiếng rồi mở lại {r}')
        # ---- ZIP mang theo tệp của bộ ----
        r = await pg.evaluate("() => { const files = []; const m = zipMediaOut(files); const k = m.audio.kit; return { files: files.length, ref: !!(k.files[0].buf && k.files[0].buf.$z), back: zipMediaIn(m, () => new ArrayBuffer(8)).audio.kit.files[0].buf.byteLength }; }")
        ok(r['ref'] and r['back'] == 8, f'ZIP mang tệp tiếng của bộ {r}')
        # ---- Thiếu tệp: báo tên, cảnh vẫn mở ----
        r = await pg.evaluate(r"""async () => {
          await saveProject(); const pid = curProjId, rec = await idbGet('project:' + pid), key = rec.audio.kit.files[0].buf.ref;
          await idbDel(key); const nf = S.frames.length; KX.warned.clear();
          const p = await idbGet('project:' + pid); await resolveProjectRefs(p, pid); await loadProjectData(p); await new Promise(z => setTimeout(z, 200));   // = openProject (cùng id thì openProject bỏ qua)
          const toastTxt = [...document.querySelectorAll('.toast, #toast')].map(e => e.textContent).join(' | ');
          const miss = kxCheck(); const B = await mix();
          return { key: !!key, frames: S.frames.length === nf, miss, toast: toastTxt.slice(0, 200), clips: kxClipsOf().length, peak: peak(B) };
        }""")
        res['missing'] = r
        ok(r['frames'] and 'do-kiem.wav' in r['miss'] and r['clips'] >= 3 and r['peak'] > 0.01, f"thiếu tệp: báo {r['miss']}, cảnh vẫn mở ({r['clips']} clip), vẫn có tiếng (dùng tiếng có sẵn)")
        # ---- Hộp thoại ----
        r = await pg.evaluate("async () => { void kxDialog(); await new Promise(z => setTimeout(z, 300)); const ov = kxDialog.ov; const o = { rows: ov.querySelectorAll('.kxRow').length, play: ov.querySelectorAll('[data-kxa=play]').length, btn: !!document.getElementById('kxBtn') }; ov.querySelector('[data-kx=hit] [data-kxk=mute]').click(); return o; }")
        await pg.wait_for_timeout(200)
        r2 = await pg.evaluate("() => kxG('hit').mute")
        await pg.keyboard.press('Escape')
        ok(r['rows'] == 12 and r['play'] == 11 and r['btn'] and r2, f'hộp thoại 🔊 Kho tiếng: {r}, ô Tắt ghi vào bộ: {r2}')
        json.dump(res, open('vl_e4.json', 'w'), ensure_ascii=False, indent=1, default=str)
        print('ERR', errs[:3])
        ok(not errs, 'không có lỗi trang')
        await b.close()
asyncio.run(main())
print('ERR []')

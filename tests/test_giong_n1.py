import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, re, subprocess
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9600'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
# 🎧 Giọng N1 + window.FrameStudioVoice (docs/giong-n1.md): nhanh 1,1 lần, tông +1 nửa cung, giữ chất giọng, độ to đúng; phụ đề + cắt đi theo;
# gốc quay lại được; không chồng 2 lần; API nối câu, lỗi rõ, 1 lệnh = 1 bước hoàn tác; lưu rồi mở lại vẫn còn; đoạn ví dụ trong docs chạy được
EXAMPLE = re.search(r'## Ví dụ\n```js\n(.*?)```', open(os.path.join(ROOT, 'docs', 'giong-n1.md'), encoding='utf-8').read(), re.S).group(1)
# giọng giả: xung 200 Hz qua 3 cộng hưởng (700, 1200, 2800 Hz), có đoạn hơi gió và khoảng lặng
LIB = r"""() => {
  window.mk = (sec = 2.2, amp = 0.2, f0 = 200) => { const sr = 44100, n = Math.round(sec * sr); let x = new Float32Array(n), ph = 0, s = 7; const rnd = () => { s = s * 16807 % 2147483647; return s / 2147483647 - 0.5; };
    for (let i = 0; i < n; i++) { const t = i / sr % 1.1; if (t < 0.7) { ph += f0 * (1 + 0.04 * Math.sin(6 * t)) / sr; if (ph >= 1) { ph -= 1; x[i] = 1; } } else if (t < 0.85) x[i] = rnd() * 0.15; }
    const reso = (v, f, bw) => { const r = Math.exp(-Math.PI * bw / sr), a = 2 * r * Math.cos(2 * Math.PI * f / sr), y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = v[i] + a * (y[i - 1] || 0) - r * r * (y[i - 2] || 0); return y; };
    const a = reso(x, 700, 90), b = reso(x, 1200, 110), c = reso(x, 2800, 160); for (let i = 0; i < n; i++) x[i] = a[i] + b[i] * 0.6 + c[i] * 0.4; const p = vcPeak(x); return x.map(v => v * amp / p); };
  window.wav64 = x => { const u = new Uint8Array(vcWav(x, 44100)); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  window.f0 = async x => { const { P } = await vnPitch(x, 44100), v = Array.from(P).filter(Boolean).sort((a, b) => a - b); return 44100 / v[v.length >> 1]; };
  // đỉnh cộng hưởng gần hz: tâm năng lượng ±250 Hz trên phần có giọng
  window.peak = (x, hz) => { const N = 4096, o = Math.round(0.2 * 44100); let s = 0, w = 0; for (let f = hz - 250; f <= hz + 250; f += 10) { let a = 0, b = 0; for (let i = 0; i < N; i++) { const h = (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)) * x[o + i], t = 2 * Math.PI * f * i / 44100; a += h * Math.cos(t); b += h * Math.sin(t); } const e = a * a + b * b; s += e * f; w += e; } return s / w; };
}"""
errs = []
def ok(c, m):
    print(('OK ' if c else 'FAIL ') + m, flush=True)
    if not c: errs.append(m)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width': 1180, 'height': 820}); pg.on('pageerror', lambda e: errs.append(str(e))); ev = pg.evaluate
        async def api(fn, *a): return await ev("async ([fn, a]) => FrameStudioVoice[fn](...a)", [fn, list(a)])
        code = lambda r: None if r['ok'] else r['error']['code']
        await pg.goto('http://localhost:9600/index.html'); await pg.wait_for_function("typeof FrameStudioVoice !== 'undefined'"); await pg.wait_for_timeout(600); await ev(LIB)
        ok(code(await api('getClips')) == 'BUSY', 'đang mở hộp thoại: BUSY')
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        # --- âm thanh ---
        r = await ev("""async () => { const x = mk(), deep = mk(2.2, 0.2, 90), s = await vnStretch(deep, 44100, 1.1, 1)   /* giọng trầm: các hoạ âm sát nhau nên thấy rõ chỗ cộng hưởng */, y = await vnRender(x, 44100), q = await vnRender(mk(2.2, 0.05), 44100), low = mk(2.2, 0.2, 110);
          return { n: y.length / x.length, f: await f0(x), g: await f0(y), a: [700, 1200, 2800].map(h => peak(deep, h)), b: [700, 1200, 2800].map(h => peak(s, h)), L: vnLufs(y, 44100), Lq: vnLufs(q, 44100), pk: vcPeak(y), bad: y.some(v => !Number.isFinite(v)),
            lf: await f0(low), lg: await f0(await vnRender(low, 44100)), quiet: vcPeak(await vnRender(new Float32Array(44100), 44100)), short: (await vnRender(mk(0.01), 44100)).length, noise: vcPeak(await vnRender(Float32Array.from({ length: 22050 }, (_, i) => Math.sin(i * i) * 0.1), 44100)) }; }"""); print(r)
        ok(abs(r['n'] - 1 / 1.1) < 0.001, 'ngắn hơn đúng 1,1 lần'); ok(abs(r['g'] / r['f'] - 2 ** (1 / 12)) < 0.012, 'tông cao hơn nửa cung'); ok(abs(r['lg'] / r['lf'] - 2 ** (1 / 12)) < 0.012, 'giọng trầm cũng đúng tông')
        ok(all(abs(q / p0 - 1) < 0.03 for p0, q in zip(r['a'], r['b'])), 'cộng hưởng đứng yên: giữ chất giọng')
        ok(abs(r['L'] + 16.2) < 1 and abs(r['Lq'] + 16.2) < 1 and r['pk'] <= 0.85 and not r['bad'], 'độ to đều, không vượt đỉnh'); ok(r['quiet'] == 0 and r['short'] > 0 and r['noise'] < 0.85, 'im lặng, file rất ngắn, tiếng ồn: không hỏng')
        # --- lỗi rõ, không đổi gì ---
        h = await api('help'); ok({f['name'] for f in h['functions']} | {'version'} == set(await ev("Object.keys(FrameStudioVoice)")), 'help liệt kê đủ hàm')
        u = await ev("undoStack.length"); A = await ev("wav64(mk())")
        for a, c in [({}, 'INVALID_ARGUMENT'), ({'audio': 'AAAA'}, 'BAD_AUDIO'), ({'audio': '@@'}, 'BAD_AUDIO'), ({'audio': A, 'x': 1}, 'INVALID_ARGUMENT'), ({'audio': A, 'style': 'toString'}, 'INVALID_ARGUMENT'), ({'audio': A, 'frameId': 'zz'}, 'FRAME_NOT_FOUND'), ({'audio': A, 'gapMs': -1}, 'OUT_OF_RANGE'), ({'audio': A, 'offsetMs': 5}, 'INVALID_ARGUMENT'), (None, 'INVALID_ARGUMENT')]:
            ok(code(await api('addVoice', a)) == c, f'từ chối: {c}')
        for f in ['applyN1', 'restoreOriginal', 'removeVoice']: ok(code(await api(f, 'zz')) == 'CLIP_NOT_FOUND', f'{f}: đoạn lạ')
        ok(await ev("undoStack.length") == u and await ev("voiceClips().length") == 0, 'lệnh lỗi không đổi dự án')
        # --- nối câu ---
        x = await ev("async a => { const [audio1, audio2] = a; " + EXAMPLE + "}", [A, 'data:audio/wav;base64,' + A]); c = x['clips']; print(c)
        ok(len(c) == 2 and c[0]['startMs'] == 0 and abs(c[0]['durationMs'] - 2000) <= 2 and abs(c[1]['startMs'] - c[0]['endMs'] - 300) <= 2 and all(q['style'] == 'n1' for q in c) and c[1]['say'] == 'Câu thứ hai.', 'câu sau nối sau câu trước')
        ok(x['filmMs'] >= c[1]['endMs'], 'phim dài đủ cho giọng'); ok(await ev("undoStack.length") == u + 2, 'mỗi câu 1 bước hoàn tác')
        await ev("undo()"); await pg.wait_for_timeout(300); ok(len((await api('getClips'))['clips']) == 1, 'hoàn tác bỏ câu 2'); await ev("redo()"); await pg.wait_for_timeout(300); ok(len((await api('getClips'))['clips']) == 2, 'làm lại')
        # --- áp cho đoạn có sẵn: cắt + phụ đề đi theo, không chồng, về gốc ---
        cid = (await api('addVoice', {'audio': A, 'style': 'original', 'name': 'gốc'}))['clip']['clipId']
        await ev("id => { const c = voiceClips().find(c => c.id === id); c.off = 0.55; c.len = 1.1; S.audio.subs = { cid: id, st: 'word', w: [{ a: 0.66, b: 1.1, t: 'chữ' }] }; scheduleSave(); histFlush(); }", cid)
        G = "id => { const c = voiceClips().find(c => c.id === id), w = S.audio.subs.w[0]; return [c.off, c.len, w.a, w.b, c.vn || '', c.buf.byteLength].map(v => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v); }"
        g0 = await ev(G, cid); await api('applyN1', cid); g1 = await ev(G, cid); await api('applyN1', cid); g2 = await ev(G, cid); await api('restoreOriginal', cid); g3 = await ev(G, cid); print(g0, g1, g3)
        ok(g1[:5] == [0.5, 1, 0.6, 1, 'n1'], 'chỗ cắt và phụ đề đi theo giọng'); ok(g2 == g1, 'áp lần 2 không chồng'); ok(g3 == g0, 'về gốc: như cũ')
        # --- bảng trên 🎚 ---
        await ev("id => { atlShow(true); atlSel = id; atlDraw(); }", cid); await pg.wait_for_timeout(300); u = await ev("undoStack.length")
        await pg.click('#atlVoiceN1'); await pg.wait_for_selector('#vnAll'); await pg.click('#vnPost'); await pg.screenshot(path='giong_n1.png'); await pg.click('.dlg .btns >> text=Dùng'); await pg.wait_for_function("!document.querySelector('.ov')"); await pg.wait_for_timeout(600)
        ok((await ev(G, cid))[4] == 'n1' and await ev("undoStack.length") == u + 1 and await ev("document.getElementById('atlVoiceN1').classList.contains('on')"), 'bấm nút 🎧: 1 bước hoàn tác')
        # --- lưu rồi mở lại ---
        before = (await api('getClips'))['clips']; await ev("(async () => { histFlush(); await saveProject(); })()"); await pg.reload(); await pg.wait_for_function("typeof FrameStudioVoice !== 'undefined' && voiceClips().length === 3"); await pg.wait_for_timeout(500); await ev("document.querySelectorAll('.ov').forEach(o => o.remove())")
        ok((await api('getClips'))['clips'] == before, 'mở lại dự án: giọng còn nguyên'); await api('restoreOriginal', cid); ok((await ev(G, cid))[:5] == g0[:5], 'mở lại vẫn về gốc được')
        r = await api('removeVoice', cid); ok(r['ok'] and len(r['clips']) == 2, 'xoá đoạn'); ok(await ev("FEATURES.some(f => f.id === 'voicen1')"), 'có trong 🔎 Tìm')
        await b.close()
asyncio.run(main())
print('ERR', errs)

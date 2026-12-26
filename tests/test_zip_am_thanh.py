import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9921'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# 💾 ZIP backup keeps sound + video: music, voice (with its original src0), SFX, word subtitles, PiP video, background video track,
# frame ids (clips are pinned to them); the "Xuất xong" text no longer tells users to send the ZIP to Claude
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        def check(name, ok):
            print(name, ok)
            if not ok: errs.append('FAIL ' + name)
        await pg.goto('http://localhost:9921/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(200)
        for _ in range(3): await pg.click('#addBtn')
        await pg.evaluate("S.frames.forEach(f=>f.dur=1000); selectFrame(0)"); await pg.wait_for_timeout(200)
        await pg.set_input_files('#musicFile', os.path.join(ASSETS, 'music.wav')); await pg.wait_for_timeout(400)
        await pg.evaluate("selectFrame(1)")
        await pg.set_input_files('#voiceFile', os.path.join(ASSETS, 'voice.wav')); await pg.wait_for_timeout(400)
        await pg.evaluate("""(()=>{ const v = voiceClips()[0]; v.src0 = v.buf.slice(0); v.vfx = {k:'kid', a:0.5};
          S.audio.sfx=[{id:newId(),frameId:S.frames[2].id,kind:'pop',vol:0.9}];
          S.audio.subs = { cid: v.id, st: 'word', w: [{a:1.0,b:1.4,t:'xin'},{a:1.4,b:1.9,t:'chào',nl:1}] };
          const vb = new Uint8Array([1,2,3,4,5,6,7,8]).buffer;
          S.pip = { srcs: [{ id: 'pv1', name: 'clip.mp4', type: 'video/mp4', buf: vb, dur: 2 }], clips: [{ id: 'pc1', s: 'pv1', frameId: S.frames[3].id, dt: 0.2, off: 0, len: 1, sp: 1, vol: 1, x: 500, y: 600, w: 400, r: 0 }] };
          scheduleSave(); })()""")
        before = await pg.evaluate("""({ ids: S.frames.map(f=>f.id), mus: musicClips().map(c=>[c.frameId||c.fa||null, c.buf.byteLength]), voi: voiceClips().map(c=>[c.frameId, c.buf.byteLength, c.src0.byteLength, c.vfx.k]),
          sfx: S.audio.sfx.map(s=>[s.frameId, s.kind]), subs: JSON.stringify(S.audio.subs), pip: [S.pip.clips[0].frameId, S.pip.srcs[0].buf.byteLength] })""")
        await pg.evaluate("(()=>{ window._mk = makeZip; makeZip = files => { window._files = files.map(f=>f.name); window._zip = window._mk(files); window._timing = JSON.parse(new TextDecoder().decode(files.find(f=>f.name==='timing.json').data)); window._readme = new TextDecoder().decode(files.find(f=>f.name==='README.txt').data); return window._zip }; })()")
        await pg.evaluate("(()=>{ exportZip(); })()"); await pg.wait_for_timeout(2500)
        dlg = await pg.evaluate("document.querySelector('.ov .dlg') ? document.querySelector('.ov .dlg').textContent : ''")
        check('Xuất xong no longer says to send the ZIP to Claude', 'Claude' not in dlg and 'sao lưu' in dlg)
        readme = await pg.evaluate("window._readme")
        check('README is about opening the backup, not sending to Claude', 'Claude' not in readme and 'media/' in readme)
        media = await pg.evaluate("window._files.filter(n=>n.startsWith('media/')).length")
        print('media files', media)
        check('music, voice, voice original and PiP video are files in media/ (4)', media == 4)
        check('timing.media has audio + pip', await pg.evaluate("!!(window._timing.media && window._timing.media.audio && window._timing.media.pip)"))
        await pg.screenshot(path='zip_am_thanh.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # wipe sound, then open the ZIP: everything comes back
        await pg.evaluate("S.audio = null; S.pip = null")
        await pg.evaluate("(async()=>{ await importZip(new File([window._zip], 'a.zip')) })()"); await pg.wait_for_timeout(3000)
        after = await pg.evaluate("""({ ids: S.frames.map(f=>f.id), mus: musicClips().map(c=>[c.frameId||c.fa||null, c.buf.byteLength]), voi: voiceClips().map(c=>[c.frameId, c.buf.byteLength, c.src0.byteLength, c.vfx.k]),
          sfx: S.audio.sfx.map(s=>[s.frameId, s.kind]), subs: JSON.stringify(S.audio.subs), pip: [S.pip.clips[0].frameId, S.pip.srcs[0].buf.byteLength] })""")
        print('before', before); print('after ', after)
        check('frame ids kept', before['ids'] == after['ids'])
        check('music back, same place and size', before['mus'] == after['mus'] and len(after['mus']) == 1)
        check('voice back with its original and voice effect', before['voi'] == after['voi'])
        check('SFX back', before['sfx'] == after['sfx'])
        check('word subtitles back', before['subs'] == after['subs'])
        check('PiP video back', before['pip'] == after['pip'])
        check('the reopened sound plays: voice is decodable', await pg.evaluate("(async()=>{ const ac = new OfflineAudioContext(1, 100, 44100); const b = await ac.decodeAudioData(voiceClips()[0].buf.slice(0)); return b.duration > 0.1 })()"))
        print('ERR', errs)
        await b.close()
asyncio.run(main()); srv.kill()

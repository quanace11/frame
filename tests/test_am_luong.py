import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time
from playwright.async_api import async_playwright
# 🎚 Âm lượng theo thời gian (to/nhỏ dần) + 🔉 tự hạ nhạc khi có lời (tính năng 21, audio/volume.js)
PORT = 9974
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)

# a WAV made in the page: a tone that is on only inside the given spans (seconds)
WAV_JS = """window.mkWav=(dur,spans,fq)=>{const sr=22050,n=Math.round(dur*sr),d=new Int16Array(n);
for(let i=0;i<n;i++){const t=i/sr;if(spans.some(([a,b])=>t>=a&&t<b))d[i]=Math.round(Math.sin(2*Math.PI*fq*t)*12000);}
const ab=new ArrayBuffer(44+n*2),v=new DataView(ab),w=(o,s)=>[...s].forEach((c,k)=>v.setUint8(o+k,c.charCodeAt(0)));
w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
new Int16Array(ab,44).set(d);return ab;};
// render the mix offline (same scheduleAudio as ▶ Phát / ⚡ Xuất) and give the loudness of each 0.1 s
window.mixRms=async(sec)=>{const oc=new OfflineAudioContext(1,Math.round(sec*22050),22050);await scheduleAudio(oc,oc.destination,0,sec,0);
const b=await oc.startRendering(),d=b.getChannelData(0),out=[];for(let i=0;i<d.length;i+=2205){let s=0,c=0;for(let j=i;j<Math.min(d.length,i+2205);j++){s+=d[j]*d[j];c++;}out.push(Math.sqrt(s/c));}return out;};"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 1366, 'height': 1024})
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.tabhide').forEach(e=>e.classList.remove('tabhide')))")
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove())")
        await pg.evaluate(WAV_JS + "; 0")
        # 10 frames × 0.5 s; music = steady tone 5 s; voice talks at 1–2 s and 3–3.5 s (vol 0 so the mix is only the music)
        await pg.evaluate("(async()=>{for(let i=0;i<9;i++) await addFrame(); S.frames.forEach(f=>f.dur=500); await selectFrame(0);"
                          "S.audio=S.audio||{}; S.audio.music={id:newId(),name:'nhạc',buf:mkWav(5,[[0,5]],440),vol:0.6};"
                          "voiceAdd({name:'giọng',buf:mkWav(4,[[1,2],[3,3.5]],300),vol:0,frameId:S.frames[0].id}); atlShow(true); scheduleSave();})()")
        for _ in range(40):
            if await pg.evaluate("atlLay && atlLay.clips.length===2 && atlLay.clips.every(o=>!o.load) && !!audioPeaks(voiceClips()[0].buf)"): break
            await pg.wait_for_timeout(100)
        await pg.wait_for_timeout(600)
        ok('nút 〰 To/nhỏ dần + 🔉 Tự hạ nhạc trên dòng âm thanh', await pg.evaluate("!!document.getElementById('atlFade') && !!document.getElementById('atlDuck') && document.getElementById('atlDuckLv').options.length===3"))
        # speech found from the wave
        sp = await pg.evaluate("auSpeech(voiceClips()[0].buf).map(s=>s.map(v=>+v.toFixed(2)))")
        print('speech', sp)
        ok('tìm đúng chỗ có lời', len(sp) == 2 and abs(sp[0][0] - 1) < 0.05 and abs(sp[0][1] - 2) < 0.05 and abs(sp[1][0] - 3) < 0.05)
        ok('chưa bật thì không hạ', await pg.evaluate("auDuckSpans(frameStartTimes(), null)") is None)
        base = await pg.evaluate("mixRms(5)")
        # 🔉 on
        await pg.click('#atlDuck'); await pg.wait_for_timeout(700)
        ok('bật tự hạ nhạc', await pg.evaluate("S.audio.duck.on===true && document.getElementById('atlDuck').classList.contains('on')"))
        ds = await pg.evaluate("auDuckSpans(frameStartTimes(), null).map(s=>s.map(v=>+v.toFixed(2)))")
        print('duck spans', ds)
        ok('chỗ hạ nhạc theo giọng trên dòng thời gian', len(ds) == 2 and abs(ds[0][0] - 1) < 0.05)
        env = await pg.evaluate("(()=>{const c=S.audio.music,p=auEnvPts('music',c,5,0,auDuckSpans(frameStartTimes(),null));return [auEnvAt(p,0.4),auEnvAt(p,1.5),auEnvAt(p,2.6),auEnvAt(p,3.2)].map(v=>+v.toFixed(2))})()")
        print('env', env)
        ok('đường âm lượng: 100% → 30% khi nói → 100%', env == [1, 0.3, 1, 0.3])
        mix = await pg.evaluate("mixRms(5)")
        q, loud = mix[15] / max(1e-6, mix[5]), base[15] / max(1e-6, base[5])
        print('mix 0.5s/1.5s', round(mix[5], 4), round(mix[15], 4), 'ratio', round(q, 2), 'before', round(loud, 2))
        ok('khi xuất/phát: nhạc nhỏ lại lúc có lời rồi to lại', 0.2 < q < 0.4 and abs(loud - 1) < 0.1 and mix[26] / mix[5] > 0.9)
        await pg.evaluate("document.getElementById('atlDuckLv').value='0.15'; document.getElementById('atlDuckLv').dispatchEvent(new Event('change'))"); await pg.wait_for_timeout(200)
        ok('chọn mức hạ nhiều (15%)', await pg.evaluate("S.audio.duck.lv===0.15 && S.audio.duck.on===true"))
        await pg.wait_for_timeout(600)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('↶ hoàn tác mức hạ', await pg.evaluate("S.audio.duck.lv===0.3"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('↶ hoàn tác bật tự hạ', await pg.evaluate("!auDuckOn()"))
        # 〰 fades on the music clip
        await pg.evaluate("atlSel=S.audio.music.id; atlDraw()")
        await pg.click('#atlFade'); await pg.wait_for_timeout(700)
        ok('〰 To/nhỏ dần = 1 s mỗi đầu', await pg.evaluate("S.audio.music.fi===1 && S.audio.music.fo===1"))
        mix = await pg.evaluate("mixRms(5)")
        print('fade', [round(v, 3) for v in mix[:12]], round(mix[25], 3), round(mix[48], 3))
        ok('to dần lúc vào, nhỏ dần lúc ra', mix[0] < mix[5] * 0.3 < mix[5] < mix[12] * 0.7 and mix[48] < mix[25] * 0.3)
        await pg.screenshot(path='am_luong.png')
        # drag the right fade dot leftwards: fade-out becomes longer
        cv = await pg.evaluate("(()=>{const r=document.getElementById('atlCv').getBoundingClientRect();return [r.left,r.top]})()")
        dot = await pg.evaluate("(()=>{const o=atlFind(atlSel);return [atlX(o.st+o.len)-o.c.fo*atl.pps, o.y+3+5, atl.pps]})()")
        x0, y0 = cv[0] + dot[0], cv[1] + dot[1]
        await pg.mouse.move(x0, y0); await pg.mouse.down()
        for i in range(1, 11): await pg.mouse.move(x0 - dot[2] * 0.5 * i / 10, y0); await pg.wait_for_timeout(10)
        await pg.mouse.up(); await pg.wait_for_timeout(700)
        fo = await pg.evaluate("S.audio.music.fo")
        print('fo after drag', fo)
        ok('kéo chấm trắng = nhỏ dần dài hơn (đoạn không bị dời)', 1.4 < fo < 1.6 and await pg.evaluate("clipStart(S.audio.music,'music')===0 && !S.audio.music.len"))
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('↶ hoàn tác kéo chấm', await pg.evaluate("S.audio.music.fo===1"))
        # ✂ split in the middle: left piece has no fade-out, right piece no fade-in
        await pg.evaluate("selectFrame(5)"); await pg.wait_for_timeout(300)
        await pg.evaluate("atl.ph=2.5; atlSel=S.audio.music.id; atlSplit()"); await pg.wait_for_timeout(700)
        ms = await pg.evaluate("musicClips().map(c=>[c.fi||0,c.fo||0])")
        print('split', ms)
        ok('✂ cắt: nửa trái giữ to dần, nửa phải giữ nhỏ dần', ms == [[1, 0], [0, 1]])
        await pg.evaluate("undo()"); await pg.wait_for_timeout(300)
        ok('↶ hoàn tác cắt', await pg.evaluate("musicClips().length===1 && S.audio.music.fi===1 && S.audio.music.fo===1 && !S.audio.music.len"))
        # saved with the project
        await pg.evaluate("auDuckSet(true); 0"); await pg.wait_for_timeout(600)
        await pg.evaluate("saveProject()"); await pg.wait_for_timeout(1200)
        await pg.reload(); await pg.wait_for_timeout(2000)
        await pg.evaluate("document.querySelectorAll('.ov').forEach(o=>o.remove())")
        sv = await pg.evaluate("[S.audio.music && S.audio.music.fi, S.audio.music && S.audio.music.fo, !!(S.audio.duck && S.audio.duck.on)]")
        print('after reload', sv)
        ok('lưu cùng dự án (to/nhỏ dần + tự hạ nhạc)', sv == [1, 1, True])
        ok('không lỗi trang', not errs)
        print('ERR', errs)
        await b.close()
asyncio.run(main())
print('ERR', fails)

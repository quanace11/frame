import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '9851'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
# F1 🔎 Kiểm tra xương (rig-studio.js) · F2/F3 giới hạn góc (joint-limits.js) · F4 IK bỏ mẫu hỏng (ik.js)
# G1 chuyển động mẫu cho xương (bone-moves.js) · H mẫu biên đạo (fight-choreo.js)
NEW_MOVES = ['nod', 'squat', 'jump', 'run', 'guard', 'punch', 'kick', 'sidestep']
NEW_TPL = ['evade', 'kickbox', 'staff', 'duel']

async def main():
    errs = []
    def check(name, ok, extra=''):
        print(name, bool(ok), extra)
        if not ok: errs.append(name)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1366, 'height': 1024}); pe = []; pg.on('pageerror', lambda e: pe.append(str(e)))
        await pg.goto('http://localhost:9851/index.html'); await pg.wait_for_timeout(1000)
        if await pg.locator('text=Bắt đầu vẽ').count(): await pg.click('text=Bắt đầu vẽ')

        # G1: every new move gives finite angles for the standard bones, and actually moves over the cycle
        r = await pg.evaluate('''(ks)=>{const bones=['hip','spine','head','armL','armR','foreL','foreR','legL','legR','shinL','shinR'].map(id=>({id}));
          return ks.map(k=>{const s=[0,0.25,0.5,0.75].map(t=>bmAngles(k,bones,t,1,1)); if(s.some(x=>!x)) return [k,false,0];
            const fin=s.every(o=>Object.values(o).every(Number.isFinite)); let span=0;
            for(const id in s[0]) span=Math.max(span,...s.map(o=>Math.abs((o[id]||0)-(s[0][id]||0))));
            return [k,fin,Math.round(span)];});}''', NEW_MOVES)
        check('G1: 8 new bone moves give finite angles and move', all(x[1] and x[2] >= 2 for x in r), r)

        # I1 + I2: every move of the library (old + new) is finite and moves over its cycle
        r = await pg.evaluate('''(()=>{const bones=['hip','spine','head','armL','armR','foreL','foreR','legL','legR','shinL','shinR'].map(id=>({id}));
          return Object.keys(BM_MOVES).filter(k=>{const s=[0,0.13,0.25,0.38,0.5,0.63,0.75,0.88].map(t=>bmAngles(k,bones,t,1,1)); if(s.some(x=>!x)) return true;
            if(!s.every(o=>Object.values(o).every(Number.isFinite))) return true; let span=0;
            for(const id in s[0]) span=Math.max(span,...s.map(o=>Math.abs((o[id]||0)-(s[0][id]||0)))); return span<2;});})()''')
        n = await pg.evaluate('Object.keys(BM_MOVES).length')
        check('I1/I2: library has the new moves, all finite and moving', n >= 42 and r == [], [n, r])
        r = await pg.evaluate("['idle','laugh','salute','celebrate','ready','parry','uppercut','roundkick','knee','lunge','fall'].filter(k=>!BM_MOVES[k])")
        check('I1/I2: named moves exist', r == [], r)

        # I3: bad input gives null instead of NaN angles
        r = await pg.evaluate('''(()=>{const b=[{id:'armR'},{id:'spine'}];
          return [bmAngles('nope',b,0.2,1,1), bmAngles('punch',null,0.2,1,1), bmAngles('punch',b,NaN,1,1), bmAngles('punch',b,0.2,'x',1),
            bmAngles('punch',b,0.2,1,Infinity), Object.values(bmAngles('punch',[null,{id:'armR'}],0.2,99,99)).every(Number.isFinite)];})()''')
        check('I3: bmAngles rejects bad input', r == [None, None, None, None, None, True], r)

        # H: new fight templates use only attacks / reactions that exist
        r = await pg.evaluate('''(ks)=>ks.map(k=>{const t=FC_TPL[k]; return [k, !!t && t[1].length>=3 && t[1].every(s=>(s.by==='a'||s.by==='b') && FC_ATK[s.atk] && FC_RE[s.re])];})''', NEW_TPL)
        check('H: 4 new fight templates are valid', all(x[1] for x in r), r)

        # F2: default ranges: head ±35, thigh ±130 (high kicks pass), shoulder stays free (arms over the head)
        r = await pg.evaluate("[jlGuess({role:'head'}), jlGuess({role:'legL'}), jlGuess({role:'legR'}), jlGuess({role:'armL'}), jlGuess({role:'armR'})]")
        check('F2: head ±35, thighs ±130, shoulders free', r == [[-35, 35], [-130, 130], [-130, 130], None, None], r)

        # F3: broken stored ranges are read safely
        r = await pg.evaluate('''[jlRange({parent:'x',al:[40,-20]}), jlRange({parent:'x',al:['a',1]}), jlRange({parent:'x',al:[-400,400]}),
          jlRange({al:[0,10]}), jlClampR({parent:'x',al:[-10,10]}, 50), jlClampR({parent:'x',al:[-10,10]}, NaN), jlInside({parent:'x',al:[-10,10]}, NaN)]''')
        check('F3: ranges ordered / rejected / clamped', r == [[-20, 40], None, [-180, 180], None, 10, 0, False], r)

        # F4: IK ignores a bad pointer sample and leaves the pose alone; a good one still works
        await pg.evaluate("(async()=>{await kitAdd(); setTool('puppet')})()"); await pg.wait_for_timeout(500)
        r = await pg.evaluate('''(()=>{const f=curFrame(), p=S.pp.parts.find(q=>q.role==='foreR'), up=ppPart(p.parent);
          const before=JSON.stringify([ppQ(f,p.id),ppQ(f,up.id)]);
          const bad=ppIKDrag(p,{x:NaN,y:100},f), same=JSON.stringify([ppQ(f,p.id),ppQ(f,up.id)])===before;
          const M=ppMats(ppPoseFor(f)), t=mApply(M[up.id],up.px,up.py);
          const good=ppIKDrag(p,{x:t.x+60,y:t.y+60},f), fin=[ppQ(f,p.id).r,ppQ(f,up.id).r].every(v=>Number.isFinite(v||0));
          return [bad,same,good,fin];})()''')
        check('F4: NaN target rejected, pose unchanged, real target applied', r == [False, True, True, True], r)

        # G2: secondary motion returns null for a broken playback cursor, never throws
        r = await pg.evaluate('''(()=>{const p=S.pp.parts.find(q=>q.role==='foreR'); p.fol=2; const out=[]; for(const w of [null,{},{i:-1,tIn:0},{i:0.5,tIn:0},{i:0,tIn:NaN},{i:0,tIn:'x'},{i:999,tIn:0}]){
            try{ out.push(folOffsets(w)); }catch(e){ out.push('throw '+e.message); } } p.fol=0; return [out, Number.isFinite(folTimes({i:0,tIn:0}).T)];})()''')
        check('G2: folOffsets ignores broken cursors', r == [[None] * 7, True], r)

        # F1: 🔎 Kiểm tra xương only reports, never changes the pieces
        r = await pg.evaluate('''(()=>{const c=makeCanvas(40,60), old=RS;
          RS={pcs:[{id:'t',name:'Thân',role:'torso',c},{id:'h',name:'Đầu',role:'head',parent:'t',c,jx:20,jy:500},
                   {id:'a',name:'Tay',role:'armL',c},{id:'f',name:'Cẳng',role:'foreL',parent:'h',c}]};
          const before=JSON.stringify(RS.pcs.map(p=>({...p,c:0}))), bad=rsValidateRig(), same=JSON.stringify(RS.pcs.map(p=>({...p,c:0})))===before;
          RS={pcs:[{id:'t',role:'torso',c},{id:'h',role:'head',parent:'t',c,jx:20,jy:58},{id:'a',role:'armL',parent:'t',c},{id:'f',role:'foreL',parent:'a',c}]};
          const ok=rsValidateRig(); RS=old;
          return {bad:[...bad.errors,...bad.warnings].map(q=>q.code).sort(), same, okErr:ok.errors.length, okWarn:ok.warnings.map(q=>q.code)};})()''')
        check('F1: problems found (2 roots, far joint, limb not linked)', all(c in r['bad'] for c in ['ROOTS', 'JOINT_FAR', 'LIMB_LINK']), r['bad'])
        check('F1: the check does not change the pieces', r['same'])
        check('F1: a good rig has no errors / warnings', r['okErr'] == 0 and r['okWarn'] == [], r)

        # F1 in the workshop: the button opens the report, which closes again
        await pg.evaluate('rsOpen()'); await pg.wait_for_timeout(600)
        has = await pg.locator('#rsWrap [data-rsa=validate]').count()
        check('F1: 🔎 Kiểm tra xương button in ✋ Ghép', has == 1)
        if has:
            await pg.click('#rsWrap [data-rsa=validate]'); await pg.wait_for_timeout(300)
            check('F1: report dialog opens', await pg.locator('.dlg h3', has_text='Kiểm tra bộ xương').count() == 1)
            await pg.click('.dlg .btns >> text=Đóng'); await pg.wait_for_timeout(200)
            check('F1: report dialog closes', await pg.locator('.dlg h3', has_text='Kiểm tra bộ xương').count() == 0)
        await pg.evaluate('rsClose(false)'); await pg.wait_for_timeout(300)
        await b.close()
    errs += pe
    print('ERR', json.dumps(errs, ensure_ascii=False))

asyncio.run(main())

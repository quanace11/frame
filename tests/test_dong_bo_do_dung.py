import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
# ☁ Đồ dùng theo máy đi theo ☁: 🏷 Kênh của tôi, ⭐ Font riêng, 💾 Kiểu của tôi (machine-sync.js). GitHub giả như test_sync.py, 2 máy.
import asyncio, subprocess, time, json, base64, hashlib, re
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable,'-m','http.server','9935'], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)   # never leave the server behind when the test crashes (a later run would test a stale build)
time.sleep(1)
DBG = False
TOK = 'github_pat_TEST_not_real_42'
class Git:
    def __init__(s): s.blobs = {}; s.trees = {}; s.commits = {}; s.head = None; s.private = True; s.uploads = 0; s.auth_bad = 0; s.writes = []; s.limit = None; s.limited = 0
    def gsha(s, b): return hashlib.sha1(b'blob %d\0' % len(b) + b).hexdigest()
    def put_tree(s, d): k = hashlib.sha1(json.dumps(sorted(d.items())).encode()).hexdigest(); s.trees[k] = dict(d); return k
    def commit(s, tree, parents): k = hashlib.sha1((tree + ','.join(parents) + str(len(s.commits))).encode()).hexdigest(); s.commits[k] = {'tree': tree, 'parents': parents, 'date': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(time.time() + len(s.commits) * 60))}; return k
    def log(s, path):   # commits that changed one file, newest first (like GET /commits?path=)
        out, c = [], s.head
        while c:
            cm = s.commits[c]; par = cm['parents'][0] if cm['parents'] else None
            a = s.trees[cm['tree']].get(path); b = s.trees[s.commits[par]['tree']].get(path) if par else None
            if a != b: out.append({'sha': c, 'commit': {'committer': {'date': cm['date']}}})
            c = par
        return out
    def files(s):
        if not s.head: return {}
        t = s.trees[s.commits[s.head]['tree']]; return {p: s.blobs[h] for p, h in t.items()}
G = Git()
def handle_api(method, path, body, headers):
    if headers.get('authorization') != 'Bearer ' + TOK: G.auth_bad += 1; return 401, {'message': 'Bad credentials'}
    m = re.match(r'/repos/me/frame-data([^?]*)', path)
    if not m: return 404, {'message': 'Not Found'}
    if method != 'GET' and G.limit:   # GitHub's secondary rate limit on content writes: n per window seconds
        n, win = G.limit; now = time.time(); G.writes = [t for t in G.writes if now - t < win]
        if len(G.writes) >= n: G.limited += 1; return 403, {'message': 'You have exceeded a secondary rate limit. Please wait a few minutes before you try again.'}, {'retry-after': '1'}
        G.writes.append(now)
    p = m.group(1); qs = path.split('?')[1] if '?' in path else ''
    if p == '/commits' and method == 'GET':
        from urllib.parse import parse_qs; return 200, G.log(parse_qs(qs)['path'][0])
    if p == '' and method == 'GET': return 200, {'private': G.private, 'permissions': {'push': True}}
    if p == '/git/ref/heads/main':
        return (200, {'object': {'sha': G.head}}) if G.head else (409, {'message': 'Git Repository is empty.'})
    if p == '/contents/index.json' and method == 'PUT':
        b = base64.b64decode(body['content']); h = G.gsha(b); G.blobs[h] = b
        G.head = G.commit(G.put_tree({'index.json': h}), []); return 201, {}
    if p.startswith('/git/commits/') and method == 'GET':
        c = G.commits[p.split('/')[-1]]; return 200, {'tree': {'sha': c['tree']}, 'parents': [{'sha': x} for x in c['parents']], 'committer': {'date': c['date']}}
    if p.startswith('/git/trees/') and method == 'GET':
        return 200, {'tree': [{'path': k, 'type': 'blob', 'sha': v} for k, v in G.trees[p.split('/')[-1]].items()], 'truncated': False}
    if p == '/git/blobs' and method == 'POST':
        b = base64.b64decode(body['content']); h = G.gsha(b); G.blobs[h] = b; G.uploads += 1; return 201, {'sha': h}
    if p.startswith('/git/blobs/') and method == 'GET':   # like the real API: JSON with base64 content split into lines
        b = base64.encodebytes(G.blobs[p.split('/')[-1]]).decode(); return 200, {'content': b, 'encoding': 'base64'}
    if p == '/git/trees' and method == 'POST':
        d = dict(G.trees[body['base_tree']])
        for e in body['tree']:
            if e['sha'] is None: d.pop(e['path'], None)
            else:
                if e['sha'] not in G.blobs: return 422, {'message': 'tree.sha is not a valid blob'}
                d[e['path']] = e['sha']
        return 201, {'sha': G.put_tree(d)}
    if p == '/git/commits' and method == 'POST': return 201, {'sha': G.commit(body['tree'], body['parents'])}
    if p == '/git/refs/heads/main' and method == 'PATCH':
        if G.commits[body['sha']]['parents'] != [G.head]: return 422, {'message': 'Update is not a fast forward'}
        G.head = body['sha']; return 200, {}
    return 404, {'message': 'Not Found ' + method + ' ' + p}
# same CORS rules as api.github.com: no Cache-Control / Pragma request headers allowed
CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, If-Match, If-Modified-Since, If-None-Match, If-Unmodified-Since, Accept-Encoding, X-GitHub-OTP, X-Requested-With, User-Agent', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE', 'Access-Control-Expose-Headers': 'ETag, Link, Location, Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset'}
async def route(r):
    q = r.request
    if q.method == 'OPTIONS': return await r.fulfill(status=204, headers=CORS)
    print('REQ', q.method, q.url, q.headers.get('authorization')) if DBG else None
    res = handle_api(q.method, q.url.replace('https://api.github.com', ''), json.loads(q.post_data) if q.post_data else None, q.headers)
    code, out, extra = res if len(res) == 3 else (*res, {})
    await r.fulfill(status=code, body=json.dumps(out), headers={**CORS, **extra, 'Content-Type': 'application/json'})

import re as _re
css = open(os.path.join(ROOT, 'src', 'css', 'fonts.css')).read()
FONT_B64 = _re.search(r'base64,([A-Za-z0-9+/=]+)', css).group(1)
fails = []
def check(name, ok, extra=None):
    print(name, ok, '' if extra is None else extra)
    if not ok: fails.append(name)
ADDFONT = """(async(b64)=>{const s=atob(b64),u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return await ufAdd('Chu Cua Toi.woff2', u.buffer, 'woff2');})"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        errs = []
        async def device(name):
            ctx = await b.new_context(viewport={'width': 1180, 'height': 900}); await ctx.route('https://api.github.com/**', route)
            pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(name + ': ' + str(e)))
            await pg.add_init_script("localStorage.setItem('fs-help','1')")
            await pg.goto('http://localhost:9935/index.html'); await pg.wait_for_timeout(900)
            return pg
        async def sync(pg): return await pg.evaluate("syncNow({manual:true}).then(o=>o&&{pulledMachine:o.pulledMachine||null, machine:o.machine||null})")
        A = await device('tablet'); B = await device('laptop')
        # tablet: brand kit, a font, two styles — all stored on this machine only
        await A.evaluate("(async()=>{ await brLoad(); BR.name='Kênh Thử'; BR.cols=['#112233','#445566','#778899']; await brSave(); })()")
        check('font added on the tablet', await A.evaluate(ADDFONT, FONT_B64) == 'Chu Cua Toi')
        await A.evaluate("(async()=>{ await msSave('text','Chữ vàng',{a:1}); await msSave('cam','Zoom nhanh',{z:2}); })()")
        msg = await A.evaluate("syncConnect('me/frame-data', '" + TOK + "')"); check('tablet connected', msg == '', msg)
        await sync(A)
        files = G.files()
        check('repo has m/brand.json, m/fonts.json, m/styles.json', all(('m/%s.json' % k) in files for k in ('brand', 'fonts', 'styles')), sorted(x for x in files if x.startswith('m/')))
        check('font bytes are their own blob', any(p.startswith('m/b/') for p in files) and len(json.loads(files['m/fonts.json'])['items']) == 1)
        check('token not in the repo', TOK.encode() not in b''.join(files.values()))
        up0 = G.uploads; await sync(A); check('nothing changed → nothing uploaded', G.uploads == up0, G.uploads - up0)
        # laptop joins: gets all three
        code = await A.evaluate("syncCodeMake(syncCfg())")
        await B.click('#menuBtn'); await B.click('[data-m=sync]'); await B.wait_for_timeout(200)
        await B.fill('#syCode', code); await B.click('#syJoin'); await B.wait_for_function("!syncBusy && syncLast > 0", timeout=20000); await B.wait_for_timeout(400)
        await B.keyboard.press('Escape'); await B.wait_for_timeout(200)
        check('laptop got the brand kit', await B.evaluate("BR.name") == 'Kênh Thử' and await B.evaluate("BR.cols[1]") == '#445566')
        check('laptop got the font, registered', await B.evaluate("UF.list.map(x=>x.name).join()") == 'Chu Cua Toi' and await B.evaluate("ufHas('Chu Cua Toi')"))
        check('laptop got the styles', await B.evaluate("msList('text').map(x=>x.n).join()+'|'+msList('cam').map(x=>x.n).join()") == 'Chữ vàng|Zoom nhanh')
        check('style ids kept', await B.evaluate("msList('text')[0].id") == await A.evaluate("msList('text')[0].id"))
        # laptop: delete one style, rename the brand; tablet: adds another style meanwhile
        await B.evaluate("(async()=>{ await msRemove('cam', msList('cam')[0].id); BR.name='Kênh Mới'; await brSave(); })()")
        await A.evaluate("msSave('look','Mưa xanh',{flt:'cool'})")
        await sync(B); r = await sync(A)
        check('tablet: brand rename arrived', await A.evaluate("BR.name") == 'Kênh Mới')
        check('tablet: deleted style gone, own new style kept', await A.evaluate("msList('cam').length") == 0 and await A.evaluate("msList('look').map(x=>x.n).join()") == 'Mưa xanh')
        check('tablet sync says what arrived', r and r['pulledMachine'] and any('Kênh' in x for x in r['pulledMachine']), r)
        await sync(B)
        check('laptop: tablet new style arrived', await B.evaluate("msList('look').map(x=>x.n).join()") == 'Mưa xanh')
        # both edit the same style name → this device wins on its own sync, the other gets it next
        await A.evaluate("msRename('text', msList('text')[0].id, 'Chữ đỏ')")
        await sync(A); await sync(B)
        check('rename travels', await B.evaluate("msList('text')[0].n") == 'Chữ đỏ')
        # laptop removes the font → tablet loses it too, its blob leaves the repo
        await B.evaluate("(async()=>{ const e=UF.list[0]; UF.list=[]; await idbDel('ufont:'+e.id); await idbPut(UF_KEY, UF.list); })()")
        await sync(B); await sync(A)
        check('font removed on both', await A.evaluate("UF.list.length") == 0 and not await A.evaluate("ufHas('Chu Cua Toi')"))
        check('font blob dropped from repo', not any(p.startswith('m/b/') for p in G.files()), [p for p in G.files() if p.startswith('m/b/')])
        check('projects still synced normally', len(json.loads(G.files()['index.json'])['projects']) >= 1)
        await b.close()
        print('ERR', errs)
        if errs: fails.append('pageerror')
asyncio.run(main())
if fails: print('FAILED', fails); sys.exit(1)

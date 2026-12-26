import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); DIST = os.environ.get('FS_DIST') or os.path.join(ROOT, 'dist'); ASSETS = os.path.join(HERE, 'assets'); OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True); os.chdir(OUT)   # screenshots/outputs go to tests/out
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
# 🤖 Từ kịch bản ra bảng phân cảnh (ROADMAP 46, ai/script-board.js)
PORT = 9903
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
import atexit; atexit.register(srv.kill)
time.sleep(1)
fails = []
def ok(name, c):
    print(('OK  ' if c else 'FAIL') + ' ' + name)
    if not c: fails.append(name)
SCRIPT = "Mở đầu:\nBạn có biết não người quên 70% sau một ngày?\n\nĐây là đường cong quên lãng.\n\nKết:\nHãy ôn lại sau 1 ngày, 3 ngày, 7 ngày."
AI_REPLY = [{'name': 'Hook', 'sec': 3, 'say': 'Bạn có biết?', 'text': '70% QUÊN', 'shot': 'close'},
            {'name': 'Giải thích', 'sec': 4.2, 'say': 'Đường cong <b>quên</b>', 'text': '', 'shot': 'bogus'},
            'junk', {'title': 'Kết', 'seconds': 2, 'dialogue': 'Ôn lại nhé'}]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1180, 'height': 820}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1000)
        await pg.click('.dlg .btns >> text=Bắt đầu vẽ'); await pg.wait_for_timeout(300)
        # manual split
        c = await pg.evaluate("ksSplit(%s)" % json.dumps(SCRIPT))
        ok('3 scenes', len(c) == 3)
        ok('named scene from "Tên:" line', c[0]['name'] == 'Mở đầu' and c[2]['name'] == 'Kết' and c[1]['name'] == 'Cảnh 2')
        ok('seconds from words', all(x['sec'] >= 1.5 for x in c) and c[0]['sec'] > 2)
        # AI output is checked
        ok('junk rejected', await pg.evaluate("ksClean('hello') === null && ksClean([]) === null && ksClean({a: 1}) === null"))
        cl = await pg.evaluate("ksClean(%s)" % json.dumps(AI_REPLY))
        ok('cleaned 3 cards', len(cl) == 3)
        ok('bad shot dropped, sec rounded', cl[1]['shot'] == '' and cl[1]['sec'] == 4)
        ok('aliases read', cl[2]['name'] == 'Kết' and cl[2]['say'] == 'Ôn lại nhé' and cl[2]['sec'] == 2)
        # AI with a fake fetch: key in the header, JSON mode, text parsed
        await pg.evaluate("localStorage.setItem(AI_KEY_LS, 'TESTKEY')")
        res = await pg.evaluate("""(async () => { let seen = null;
          const ff = async (url, o) => { seen = { url, key: o.headers['x-goog-api-key'], body: JSON.parse(o.body) };
            return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '```json\\n' + JSON.stringify(%s) + '\\n```' }] } }] }) }; };
          const cards = await ksAi('abc', ff); return { cards, seen }; })()""" % json.dumps(AI_REPLY))
        ok('AI cards', len(res['cards']) == 3 and res['cards'][0]['text'] == '70% QUÊN')
        ok('key in header, not in url', res['seen']['key'] == 'TESTKEY' and 'TESTKEY' not in res['seen']['url'])
        ok('json mode', res['seen']['body']['generationConfig']['responseMimeType'] == 'application/json')
        bad = await pg.evaluate("""(async () => { try { await ksAi('abc', async () => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'sorry' }] } }] }) })); return 'no'; } catch (e) { return e.message; } })()""")
        ok('unreadable AI reply = message', 'không đọc được' in bad)
        nokey = await pg.evaluate("""(async () => { localStorage.removeItem(AI_KEY_LS); try { await ksAi('abc', async () => 0); return 'no'; } catch (e) { return e.noKey ? 'nokey' : e.message; } })()""")
        ok('no key = clear error', nokey == 'nokey')
        # 'end' = appended, one undo step
        await pg.evaluate("ksBuild(%s, 'end')" % json.dumps(c)); await pg.wait_for_timeout(600)
        ok('frames appended', await pg.evaluate("S.frames.length") == 4)
        ok('scene names', await pg.evaluate("S.frames.slice(1).map(f => f.scene).join('|')") == 'Mở đầu|Cảnh 2|Kết')
        ok('note has the line', await pg.evaluate("(S.frames[1].xn || '').includes('70%')"))
        ok('durations', await pg.evaluate("S.frames[1].dur") == round(c[0]['sec'] * 1000))
        await pg.wait_for_timeout(600)
        await pg.evaluate("undo()"); await pg.wait_for_timeout(400)
        ok('one undo removes them', await pg.evaluate("S.frames.length") == 1)
        # the dialog: Projects → 🤖 Từ kịch bản…, manual split, edit a card, ✓ Tạo → new project
        await pg.evaluate("projectsDialog()"); await pg.wait_for_timeout(400)
        await pg.click('[data-pn=script]'); await pg.wait_for_timeout(300)
        await pg.fill('#ksTxt', SCRIPT); await pg.click('#ksHand'); await pg.wait_for_timeout(200)
        ok('3 cards shown', await pg.evaluate("document.querySelectorAll('.ksCard').length") == 3)
        await pg.fill('.ksCard[data-ksi="1"] [data-ksf=name]', 'Giữa'); await pg.fill('.ksCard[data-ksi="1"] [data-ksf=text]', '<i>CHỮ</i>')
        await pg.select_option('.ksCard[data-ksi="1"] [data-ksf=shot]', 'close')
        await pg.click('#ksAdd'); await pg.wait_for_timeout(100)
        await pg.click('.ksCard[data-ksi="3"] [data-ksdel]'); await pg.wait_for_timeout(100)
        ok('add + delete', await pg.evaluate("document.querySelectorAll('.ksCard').length") == 3)
        await pg.click('.ksGo'); await pg.wait_for_timeout(1500)
        ok('new project with 3 frames', await pg.evaluate("S.frames.length") == 3)
        ok('edited card used', await pg.evaluate("S.frames[1].scene") == 'Giữa' and await pg.evaluate("S.frames[1].texts[0].str") == '<i>CHỮ</i>')
        ok('shot in note', await pg.evaluate("S.frames[1].xn.includes('Cận cảnh')"))
        ok('first frame is scene 1', await pg.evaluate("S.frames[0].scene") == 'Mở đầu')
        ok('no html injected', await pg.evaluate("!document.querySelector('.ksCard i')"))
        ok('menu item', await pg.evaluate("MENU_GROUPS[0][1].some(m => m[0] === 'script')"))
        ok('find entry', await pg.evaluate("fdSearch('kich ban').some(f => f.id === 'script')"))
        await b.close()
    print('ERR', errs)
    if fails or errs: sys.exit(1)
asyncio.run(main())

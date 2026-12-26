"""Máy chủ kho của Frame Studio, chạy trên máy của bạn: mở app, giữ kho phim, đọc giọng NH12.

    Mo-Frame.cmd                 # Windows: bấm đúp
    python3 server.py [--no-open]

Một địa chỉ http://127.0.0.1:17812 cho mọi Chrome trên máy, nên Chrome nào cũng đọc cùng một thư mục kho.
Chỉ dùng thư viện có sẵn của Python 3.9+. Giọng NH12 là phần thêm: thiếu giong.txt / ref.wav hay vieneu thì app và kho vẫn chạy.

Thư mục kho (mặc định C:\\FrameKho, đổi bằng biến môi trường FRAME_KHO):
    kho.json                     dấu của kho {v, id}
    chung/ phim/ nhap/ thu/      tệp nhỏ sửa được (JSON, ảnh…), mỗi tệp có số bản = sha256 của nội dung
    b/<2 chữ đầu>/<sha256>       dữ liệu nặng, đặt tên theo nội dung nên giống nhau chỉ lưu 1 lần, không bao giờ sửa
    ung-dung/<phiên bản>/        bản Frame tải từ GitHub Pages, giữ 2 bản mới nhất để mở khi mất mạng

API (docs/kho.md): GET /kho/trang-thai · GET /kho/ds/<thư mục> · GET, PUT /kho/tep/<đường dẫn> · GET, HEAD, PUT /kho/b/<sha256>
· POST /nh12. Biến cho test: FRAME_KHO_PORT, FRAME_KHO_SITE (nơi tải bản Frame)."""
import functools, hashlib, importlib.util, json, mimetypes, os, re, shutil, subprocess, sys, tempfile, threading, time, urllib.request, uuid, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

API = 1          # đổi khi API hoặc cách xếp kho đổi; phải trùng "kho" trong ban-dung.json
KHO_V = 1        # phiên bản cách xếp thư mục kho
ROOT = Path(__file__).resolve().parent
PORT = int(os.environ.get('FRAME_KHO_PORT') or 17812)
HOST = f'127.0.0.1:{PORT}'
LOCAL = 'http://' + HOST
SITE = 'https://quanace11.github.io'
SITE_APP = (os.environ.get('FRAME_KHO_SITE') or SITE + '/frame').rstrip('/')
KHO = Path(os.environ.get('FRAME_KHO') or ('C:\\FrameKho' if os.name == 'nt' else Path.home() / 'FrameKho'))
APPS = KHO / 'ung-dung'
DOC_MAX = 64 << 20          # tệp sửa được
BLOB_MAX = 2 << 30          # dữ liệu nặng
APP_EVERY = 3600            # giây giữa 2 lần hỏi bản Frame mới lúc đang mở
TOP = ('chung', 'phim', 'nhap', 'thu')
SHA = re.compile(r'[0-9a-f]{64}')
# chỉ chữ thường không dấu: Windows coi "A" và "a" là một tệp, và cấm vài tên như con, nul
NAME = re.compile(r'(?!(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$))[a-z0-9](?:[a-z0-9._-]{0,78}[a-z0-9_-])?')
doc_lock = threading.RLock()   # đọc / ghi tệp sửa được: từng lệnh một
app_lock = threading.Lock()
voice_lock = threading.Lock()


# ---------- ghi an toàn ----------
def swap(tmp, dst):
    """đưa tệp tạm vào chỗ thật; Windows có thể giữ tệp vài phần giây (diệt virus đang quét) nên thử lại"""
    for i in range(8):
        try:
            return os.replace(tmp, dst)
        except PermissionError:
            if i == 7:
                raise
            time.sleep(0.05 * (i + 1))

def write_atomic(dst, data):
    dst.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix='.tam-', dir=dst.parent)
    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        swap(tmp, dst)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise

def sha_of(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        while part := f.read(1 << 20):
            h.update(part)
    return h.hexdigest()


# ---------- kho ----------
def open_store():
    mark = KHO / 'kho.json'
    if mark.is_file():
        info = json.loads(mark.read_text('utf-8'))
        if info['v'] > KHO_V:
            sys.exit(f'Kho {KHO} được ghi bởi bản mới hơn. Hãy tải lại Mo-Frame.')
        return info
    info = {'v': KHO_V, 'id': uuid.uuid4().hex}
    write_atomic(mark, json.dumps(info).encode())
    return info

def doc_path(name, folder=False):
    """đường dẫn trong kho, hoặc None nếu tên không hợp lệ"""
    parts = name.strip('/').split('/')
    if parts[0] not in TOP or len(parts) > 8 or (len(parts) < 2 and not folder) or not all(NAME.fullmatch(p) for p in parts):
        return None
    path = KHO.joinpath(*parts)
    return path if path.resolve().is_relative_to(KHO.resolve()) else None

def doc_read(path):
    with doc_lock:
        data = path.read_bytes() if path.is_file() else None
    return data, data is not None and hashlib.sha256(data).hexdigest()

def doc_write(path, data, want):
    """want = số bản người ghi đã đọc, None = tệp phải chưa có. Trả (đã ghi?, số bản đang có)"""
    with doc_lock:
        now = doc_read(path)[1] or None
        if now != want:
            return False, now
        write_atomic(path, data)
    return True, hashlib.sha256(data).hexdigest()

def blob_path(sha):
    return KHO / 'b' / sha[:2] / sha


# ---------- bản Frame ----------
def app_now():
    try:
        name = json.loads((APPS / 'ban.json').read_text('utf-8'))['version']
        if (APPS / name / 'index.html').is_file():
            return APPS / name
    except (OSError, ValueError, KeyError):
        pass
    return ROOT / 'dist' if (ROOT / 'dist/index.html').is_file() else None

def app_fetch(name, timeout=30):
    return urllib.request.urlopen(urllib.request.Request(f'{SITE_APP}/{name}', headers={'Cache-Control': 'no-cache'}), timeout=timeout)

def app_update(say=print):
    """tải bản Frame mới nhất. Tải đủ và đúng từng tệp mới đổi sang bản mới, nên lỗi giữa chừng thì bản cũ vẫn mở được"""
    with app_lock:
        old = app_now()
        try:
            with app_fetch('ban-dung.json', 8) as r:
                new = json.load(r)
            version, files = new['version'], new['files']
            if not re.fullmatch(r'[\w.-]{1,40}', version) or version.startswith('.') or 'index.html' not in files:
                raise ValueError('ban-dung.json sai')
            if new.get('kho') != API:
                say('! Có bản Mo-Frame mới: vào Menu > Tệp > Kho trên máy để tải lại.')
            if old and old.parent == APPS and version <= old.name:   # tên bản = giờ build nên so chữ được; GitHub có thể còn trả danh sách cũ
                return old.name
            say(f'Đang tải Frame {version}…')
            APPS.mkdir(parents=True, exist_ok=True)
            for p in APPS.glob('.tam-*'):
                shutil.rmtree(p, ignore_errors=True)
            tmp = Path(tempfile.mkdtemp(prefix='.tam-', dir=APPS))
            try:
                for name, sha in files.items():
                    if not all(re.fullmatch(r'[\w-][\w.-]*', p) for p in name.split('/')):
                        raise ValueError('tên tệp sai: ' + name)
                    dst = tmp / name
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    if old and (old / name).is_file() and sha_of(old / name) == sha:
                        shutil.copyfile(old / name, dst)   # model lớn ít khi đổi: khỏi tải lại
                        continue
                    with app_fetch(name) as r, dst.open('wb') as f:
                        shutil.copyfileobj(r, f, 1 << 20)
                    if sha_of(dst) != sha:
                        raise ValueError('tải chưa đúng: ' + name)
                shutil.rmtree(APPS / version, ignore_errors=True)
                swap(tmp, APPS / version)
            finally:
                shutil.rmtree(tmp, ignore_errors=True)
            write_atomic(APPS / 'ban.json', json.dumps({'version': version}).encode())
            for p in APPS.iterdir():
                if p.is_dir() and p.name != version and p != old:
                    shutil.rmtree(p, ignore_errors=True)
            say('Đã có Frame ' + version)
            return version
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:
            say(f'Chưa lấy được bản mới ({type(e).__name__}: {str(e)[:120]}).' + (' Mở bản đang có.' if old else ''))
            return None


# ---------- giọng NH12 (phần thêm) ----------
def voice_ref():
    return next((p for p in (ROOT / 'ref.wav', KHO / 'giong' / 'ref.wav') if p.is_file()), None)

def voice_name():
    """Giọng có sẵn của VieNeu ghi trong giong.txt (chỉ dùng khi không có ref.wav)."""
    if voice_ref():
        return ''
    for p in (ROOT / 'giong.txt', KHO / 'giong' / 'giong.txt'):
        if p.is_file():
            return p.read_text('utf-8-sig').strip()
    return ''

def voice_ready():
    return bool((voice_name() or voice_ref()) and importlib.util.find_spec('vieneu') and importlib.util.find_spec('imageio_ffmpeg'))

@functools.lru_cache(1)
def engine():
    from vieneu import Vieneu
    return Vieneu(backend='onnx')

@functools.lru_cache(24)
def render(text, name):
    import numpy as np
    from imageio_ffmpeg import get_ffmpeg_exe
    if name:
        audio, tone = engine().infer(text, voice=name), ''
    else:
        audio, tone = engine().infer(text, ref_audio=str(voice_ref()), denoise=False), 'asetrate=49407,aresample=48000,atempo=1.165838,'
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / 'line.wav'
        subprocess.run([get_ffmpeg_exe(), '-v', 'error', '-f', 's16le', '-ar', '48000', '-ac', '1', '-i', 'pipe:0',
                        '-af', tone + 'alimiter=limit=0.95:level=false:latency=true',
                        str(path)], input=(np.clip(audio, -1, 1) * 32767).astype('<i2').tobytes(), check=True)
        return path.read_bytes()


# ---------- HTTP ----------
class Worker(BaseHTTPRequestHandler):
    server_version = 'FrameKho'

    def setup(self):
        super().setup()
        self.connection.settimeout(30)

    def log_message(self, *a):
        pass

    @property
    def route(self):
        return unquote(urlsplit(self.path).path)

    def voice_allowed(self):
        return self.headers.get('Host') == HOST and self.path == '/nh12' and self.headers.get('Origin') in (LOCAL, SITE)

    def kho_allowed(self, write):
        """chỉ trang của chính máy chủ này. Trang web khác không đọc được, cũng không ghi được"""
        origin = self.headers.get('Origin')
        if self.headers.get('Host') != HOST or self.headers.get('Sec-Fetch-Site') not in (None, 'none', 'same-origin'):
            return False
        return origin == LOCAL or (origin is None and not write)

    def reply(self, code, data=b'', kind='text/plain', head=None):
        self.send_response(code)
        if self.voice_allowed():
            self.send_header('Access-Control-Allow-Origin', self.headers['Origin'])
            self.send_header('Access-Control-Allow-Methods', 'POST')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Content-Type', kind)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        for k, v in (head or {}).items():
            self.send_header(k, v)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(data)

    def reply_json(self, code, obj, head=None):
        self.reply(code, json.dumps(obj, ensure_ascii=False).encode(), 'application/json; charset=utf-8', head)

    def send_file(self, path, kind):
        with path.open('rb') as f:
            self.send_response(200)
            self.send_header('Content-Type', kind)
            self.send_header('Cache-Control', 'no-cache')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Content-Length', str(os.fstat(f.fileno()).st_size))
            self.end_headers()
            if self.command != 'HEAD':
                shutil.copyfileobj(f, self.wfile, 1 << 20)

    def length(self):
        try:
            return int(self.headers.get('Content-Length', ''))
        except ValueError:
            return -1

    def do_OPTIONS(self):
        self.reply(204 if self.voice_allowed() else 403)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        route = self.route
        if route.startswith('/kho/'):
            return self.kho_get(route[5:]) if self.kho_allowed(False) else self.reply(403)
        app = app_now()
        name = route.lstrip('/') or 'index.html'
        if self.headers.get('Host') != HOST or '\\' in name or ':' in name or '..' in name:
            return self.reply(404)
        if not app:
            return self.reply(503, 'Chưa có bản Frame nào trên máy. Kiểm tra mạng rồi mở lại Mo-Frame.'.encode(), 'text/plain; charset=utf-8')
        path = (app / name).resolve()
        if not path.is_relative_to(app.resolve()) or not path.is_file():
            return self.reply(404)
        # tự ghi vài kiểu: bảng kiểu tệp của Windows hay sai (.js thành text/plain)
        kinds = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.json': 'application/json'}
        self.send_file(path, kinds.get(path.suffix) or mimetypes.guess_type(path.name)[0] or 'application/octet-stream')

    def kho_get(self, name):
        if name == 'trang-thai':
            app = app_now()
            return self.reply_json(200, {'ok': True, 'api': API, 'folder': str(KHO), 'id': STORE['id'], 'app': app.name if app else None,
                                         'free': shutil.disk_usage(KHO).free, 'voice': voice_ready(), 'voiceName': voice_name() or ('NH12' if voice_ref() else '')})
        kind, _, rest = name.partition('/')
        if kind == 'ds':
            path = doc_path(rest, True)
            if not path:
                return self.reply(400)
            with doc_lock:
                items = [{'name': p.name, 'dir': True} if p.is_dir() else {'name': p.name, 'size': p.stat().st_size, 'at': int(p.stat().st_mtime * 1000)}
                         for p in sorted(path.iterdir()) if NAME.fullmatch(p.name)] if path.is_dir() else []
            return self.reply_json(200, {'items': items})
        if kind == 'tep':
            path = doc_path(rest)
            if not path:
                return self.reply(400)
            data, rev = doc_read(path)
            return self.reply(200, data, 'application/octet-stream', {'ETag': f'"{rev}"'}) if rev else self.reply(404)
        if kind == 'b' and SHA.fullmatch(rest):
            path = blob_path(rest)
            return self.send_file(path, 'application/octet-stream') if path.is_file() else self.reply(404)
        self.reply(404)

    def do_PUT(self):
        route = self.route
        if not route.startswith('/kho/') or not self.kho_allowed(True):
            return self.reply(403)
        kind, _, rest = route[5:].partition('/')
        size = self.length()
        try:
            if kind == 'tep':
                self.put_doc(doc_path(rest), size)
            elif kind == 'b' and SHA.fullmatch(rest):
                self.put_blob(rest, size)
            else:
                self.reply(404)
        except TimeoutError:
            raise
        except OSError as e:   # đĩa đầy, thư mục bị khoá…: nói rõ, app không được báo "Đã lưu"
            print(type(e).__name__, str(e)[:300], flush=True)
            self.reply_json(507, {'error': str(e)[:300]})

    def put_doc(self, path, size):
        if not path:
            return self.reply(400)
        if not 0 <= size <= DOC_MAX:
            return self.reply(413)
        data = self.rfile.read(size)
        if len(data) != size:
            return self.reply(400)
        match, none = self.headers.get('If-Match'), self.headers.get('If-None-Match')
        if none != '*' and not (match and SHA.fullmatch(match.strip('"'))):
            return self.reply(428)   # phải nói đang sửa bản nào, để không đè bản của cửa sổ khác
        done, rev = doc_write(path, data, None if none == '*' else match.strip('"'))
        self.reply_json(200 if done else 412, {'rev': rev})

    def put_blob(self, sha, size):
        if not 0 <= size <= BLOB_MAX:
            return self.reply(413)
        dst = blob_path(sha)
        dst.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(prefix='.tam-', dir=dst.parent)
        try:
            h, left = hashlib.sha256(), size
            with os.fdopen(fd, 'wb') as f:
                while left and (part := self.rfile.read(min(left, 1 << 20))):
                    h.update(part)
                    f.write(part)
                    left -= len(part)
                f.flush()
                os.fsync(f.fileno())
            if left or h.hexdigest() != sha:
                return self.reply(400)
            if not dst.is_file():
                swap(tmp, dst)
        finally:
            Path(tmp).unlink(missing_ok=True)
        self.reply_json(200, {'rev': sha})

    def do_POST(self):
        if not self.voice_allowed() or self.headers.get_content_type() != 'application/json':
            return self.reply(403)
        try:
            size = self.length()
            if not 0 < size <= 4096:
                return self.reply(413)
            text = json.loads(self.rfile.read(size))['text'].strip()
            if not 0 < len(text) <= 400:
                return self.reply(400)
        except (ValueError, KeyError, TypeError, AttributeError):
            return self.reply(400)
        if not voice_ready():
            return self.reply(503)
        try:
            with voice_lock:
                data = render(text, voice_name())
        except Exception as exc:
            print(type(exc).__name__, str(exc)[:300], flush=True)
            return self.reply(500)
        self.reply(200, data, 'audio/wav')


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = os.name != 'nt'   # trên Windows cờ này cho 2 máy chủ chiếm cùng một cổng

    def handle_error(self, request, client_address):   # Chrome đóng tab giữa chừng là chuyện thường: một dòng, không in cả đoạn lỗi
        e = sys.exc_info()[1]
        if not isinstance(e, (ConnectionError, TimeoutError)):
            print(type(e).__name__, str(e)[:300], flush=True)


def running():
    """máy chủ kho đã mở sẵn ở cổng này chưa"""
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(LOCAL + '/kho/trang-thai', timeout=3) as r:
            return json.load(r).get('ok') is True
    except (OSError, ValueError, AttributeError):
        return False

def keep_fresh():
    while True:
        time.sleep(APP_EVERY)
        app_update(lambda *a: None)

def main():
    global STORE
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace', line_buffering=True)
    show = '--no-open' not in sys.argv
    if running():
        print('Frame đang mở sẵn: ' + LOCAL)
        return show and webbrowser.open(LOCAL)
    try:
        server = Server(('127.0.0.1', PORT), Worker)
    except OSError:
        sys.exit(f'Cổng {PORT} đang bận. Hãy đóng cửa sổ NH12 hoặc Mo-Frame cũ rồi mở lại.')
    with server:
        try:
            STORE = open_store()
        except (OSError, ValueError, KeyError, TypeError) as e:
            sys.exit(f'Không mở được kho {KHO}: {e}')
        app_update()
        print(f'Kho: {KHO}\nGiọng đọc: {(voice_name() or "NH12") if voice_ready() else "chưa cài"}\nFrame: {LOCAL}\nGiữ cửa sổ này mở khi dùng Frame.')
        threading.Thread(target=keep_fresh, daemon=True).start()
        if show and app_now():
            webbrowser.open(LOCAL)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__ == '__main__':
    main()

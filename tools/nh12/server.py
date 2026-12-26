"""Private Frame voice worker. Keep ref.wav beside this file, outside the repo."""
import functools, json, subprocess, tempfile, threading, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from imageio_ffmpeg import get_ffmpeg_exe

ROOT = Path(__file__).resolve().parent
HOST = '127.0.0.1:17812'
LOCAL = 'http://' + HOST
SITE = 'https://quanace11.github.io'
lock = threading.Lock()

@functools.lru_cache(1)
def engine():
    from vieneu import Vieneu
    return Vieneu(backend='onnx')

@functools.lru_cache(24)
def render(text):
    import numpy as np
    audio = engine().infer(text, ref_audio=str(ROOT/'ref.wav'), denoise=False)
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)/'line.wav'
        subprocess.run([get_ffmpeg_exe(), '-v','error','-f','s16le','-ar','48000','-ac','1','-i','pipe:0',
                        '-af','asetrate=49407,aresample=48000,atempo=1.165838,alimiter=limit=0.95:level=false:latency=true',
                        str(path)], input=(np.clip(audio,-1,1)*32767).astype('<i2').tobytes(), check=True)
        return path.read_bytes()

class Worker(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(30)

    def allowed(self):
        return (self.headers.get('Host') == HOST and self.path == '/nh12'
                and self.headers.get('Origin') in (LOCAL,SITE))

    def reply(self, code, data=b''):
        self.send_response(code)
        if self.allowed():
            self.send_header('Access-Control-Allow-Origin', self.headers['Origin'])
            self.send_header('Access-Control-Allow-Methods','POST')
            self.send_header('Access-Control-Allow-Headers','Content-Type')
            self.send_header('Access-Control-Allow-Private-Network','true')
        self.send_header('Content-Type','audio/wav' if code==200 else 'text/plain')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.reply(204 if self.allowed() else 403)

    def do_POST(self):
        if not self.allowed() or self.headers.get_content_type() != 'application/json':
            return self.reply(403)
        try:
            size = int(self.headers.get('Content-Length','0'))
            if not 0 < size <= 4096:
                return self.reply(413)
            text = json.loads(self.rfile.read(size))['text'].strip()
            if not 0 < len(text) <= 400:
                return self.reply(400)
        except (ValueError, KeyError, TypeError, AttributeError):
            return self.reply(400)
        try:
            with lock:
                data = render(text)
        except Exception as exc:
            print(type(exc).__name__, str(exc)[:300], flush=True)
            return self.reply(500)
        self.reply(200,data)

    def do_GET(self):
        from urllib.parse import urlsplit
        base = (ROOT/'dist').resolve()
        name = urlsplit(self.path).path.lstrip('/') or 'index.html'
        if chr(92) in name or ':' in name or '..' in name:
            return self.send_error(404)
        path = (base/name).resolve()
        if self.headers.get('Host') != HOST or not path.is_relative_to(base) or not path.is_file():
            return self.send_error(404)
        import mimetypes
        self.send_response(200)
        self.send_header('Content-Type',{'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}.get(path.suffix) or mimetypes.guess_type(path)[0] or 'application/octet-stream')
        self.send_header('Content-Length',str(path.stat().st_size))
        self.end_headers()
        with path.open('rb') as f:
            import shutil
            shutil.copyfileobj(f,self.wfile)

if __name__=='__main__':
    assert (ROOT/'ref.wav').is_file(), 'Missing ref.wav'
    with ThreadingHTTPServer(('127.0.0.1',17812),Worker) as server:
        print(LOCAL, flush=True)
        if (ROOT/'dist/index.html').exists():
            webbrowser.open(LOCAL)
        server.serve_forever()

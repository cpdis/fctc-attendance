"""Ephemeral journal for browser checks. Never write fixtures to Colin's journal."""
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
import tempfile,sys
from urllib.parse import urlsplit
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'review-app'))
import field_notes
class Trial(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_POST(self):
        if self.path!='/field-notes':return self.send_error(404)
        if self.headers.get('Origin')!='http://127.0.0.1:'+str(self.server.server_port):return self.send_error(403)
        # Exercise the same handler and payload on a disposable local database.
        self.headers.replace_header('Origin','https://preview.invalid')
        field_notes.handle(self)
    def do_GET(self):
        path=urlsplit(self.path).path
        if path=='/field-notes':return field_notes.handle(self)
        if path not in ['/field.html','/index.html','/source/anton.woff2','/source/mono.woff2','/source/archivo.woff2']:return self.send_error(404)
        b=(root/path[1:]).read_bytes()
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8' if path.endswith('.html') else 'font/woff2')
        self.send_header('Content-Length',str(len(b)))
        self.end_headers()
        try:self.wfile.write(b)
        except (BrokenPipeError,ConnectionResetError):pass
with tempfile.TemporaryDirectory() as d:
    field_notes.DB=Path(d)/'notes.sqlite3'
    http=ThreadingHTTPServer(('127.0.0.1',0),Trial)
    print('http://127.0.0.1:'+str(http.server_port),flush=True)
    http.serve_forever()

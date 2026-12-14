# Deez Ballz: local dev server with caching off, plus POST /__save to move decks between browsers as files in Niepotrzebne/talie.
import functools, http.server, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAVE_DIR = os.path.join(ROOT, "Niepotrzebne", "talie")


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def translate_path(self, path):
        p = super().translate_path(path)
        if not os.path.exists(p) and os.path.exists(p + ".html"):
            return p + ".html"
        return p

    def do_POST(self):
        m = re.fullmatch(r"/__save\?f=([a-z0-9-]{1,40})", self.path)
        size = int(self.headers.get("Content-Length") or 0)
        if not m or size <= 0 or size > 2_000_000:
            self.send_error(400)
            return
        body = self.rfile.read(size)
        os.makedirs(SAVE_DIR, exist_ok=True)
        with open(os.path.join(SAVE_DIR, m.group(1) + ".json"), "wb") as f:
            f.write(body)
        self.send_response(204)
        self.end_headers()

    def log_message(self, *a):
        pass


Handler.extensions_map.update({".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml"})
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8862
http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(Handler, directory=ROOT)).serve_forever()

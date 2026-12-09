# Deez Ballz: local dev server with caching off, so every reload picks up edited modules.
import functools, http.server, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def translate_path(self, path):
        p = super().translate_path(path)
        if not os.path.exists(p) and os.path.exists(p + ".html"):
            return p + ".html"
        return p

    def log_message(self, *a):
        pass


Handler.extensions_map.update({".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml"})
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8862
http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(Handler, directory=ROOT)).serve_forever()

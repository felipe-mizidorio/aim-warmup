"""Local server for Aim Warm-up.

Usage:  py serve.py        (Windows)
        python3 serve.py   (Linux / Mac)
Then open http://localhost:8000

Why not just `python -m http.server`? On Windows, Python looks up file types in
the system Registry, and many machines register `.js` as "text/plain". Chrome
then refuses to run the JavaScript modules ("Expected a JavaScript-or-Wasm
module script ... MIME type of text/plain") and the start button does nothing.
Here the types are hardcoded.
"""

import http.server
import os
import socketserver
import sys
import webbrowser

PORT = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8000)
ROOT = os.path.dirname(os.path.abspath(__file__))

TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml",
}


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def send_head(self):
        # Always answer with the whole file (never "304 Not Modified"). On a
        # 304, Chrome reuses its cached copy along with the old type
        # (text/plain, if it came from the default http.server), so the error
        # would persist even with the right server.
        for h in ("If-Modified-Since", "If-None-Match"):
            if h in self.headers:
                del self.headers[h]
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def guess_type(self, path):
        ext = os.path.splitext(str(path))[1].lower()
        return TYPES.get(ext) or super().guess_type(path)


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    url = f"http://localhost:{PORT}"
    with Server(("127.0.0.1", PORT), Handler) as httpd:
        print(f"Aim Warm-up running at {url}  (Ctrl+C to stop)")
        if "--no-browser" not in sys.argv:
            webbrowser.open(url)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")

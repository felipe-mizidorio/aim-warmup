"""Servidor local do Aim Warm-up.

Uso:  py serve.py        (Windows)
      python3 serve.py   (Linux / Mac)
Depois abra http://localhost:8000

Por que não usar só `python -m http.server`? No Windows, o Python descobre o
tipo dos arquivos pelo Registro do sistema, e muitas máquinas registram `.js`
como "text/plain". O Chrome então se recusa a rodar os módulos JavaScript
("Expected a JavaScript-or-Wasm module script ... MIME type of text/plain")
e o botão Começar não faz nada. Aqui os tipos são fixados no código.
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
        # Sempre responde com o arquivo inteiro (nunca "304 Not Modified").
        # Com 304, o Chrome reaproveita a cópia em cache junto com o tipo
        # antigo (text/plain, se ela veio do http.server padrão), e o erro
        # continua mesmo com o servidor certo.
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
        print(f"Aim Warm-up rodando em {url}  (Ctrl+C para parar)")
        if "--no-browser" not in sys.argv:
            webbrowser.open(url)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServidor parado.")

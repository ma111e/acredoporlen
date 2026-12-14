"""Serveur de développement : sert site/ sans cache, pour qu'un simple rechargement montre chaque modification.

python3 serve.py [port]   (8765 par défaut)
"""
import functools
import http.server
import pathlib
import sys


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
site = pathlib.Path(__file__).resolve().parent / 'site'
handler = functools.partial(NoCache, directory=str(site))
http.server.ThreadingHTTPServer(('127.0.0.1', port), handler).serve_forever()

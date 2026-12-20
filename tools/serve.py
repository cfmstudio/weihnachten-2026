"""Local test server with caching switched off, so edits show up on reload.

    python3 tools/serve.py              -> http://127.0.0.1:8642 (this Mac only)
    python3 tools/serve.py 8642 0.0.0.0 -> also reachable from a phone on the same Wi-Fi
"""
import http.server
import os
import sys

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8642
host = sys.argv[2] if len(sys.argv) > 2 else '127.0.0.1'
print(f'Serving on http://{host}:{port}')
class Server(http.server.ThreadingHTTPServer):
    # the page asks for ~20 files at once; Python's default queue of 5 dropped some (black screen)
    request_queue_size = 128


Server((host, port), NoCache).serve_forever()

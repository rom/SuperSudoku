# Tiny static server for the dev preview pages: python3 web/dev/server.py PORT
# Serves the web/ directory (the Go server only serves the embedded client).
import http.server, os, sys, functools
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8099
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
H = functools.partial(Handler, directory=root)
http.server.ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()

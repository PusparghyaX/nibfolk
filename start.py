"""Loopback-only launcher for the nibfolk playground."""
import os, http.server, webbrowser
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
with http.server.ThreadingHTTPServer(('127.0.0.1', 8767), http.server.SimpleHTTPRequestHandler) as server:
    url='http://127.0.0.1:8767/'
    print('Open',url,'  •  Ctrl+C stops the preview')
    webbrowser.open(url)
    try: server.serve_forever()
    except KeyboardInterrupt: pass

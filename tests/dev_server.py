#!/usr/bin/env python3
"""本机界面测试用：伺服 app/，并把 /api/* 转发到 DeepSeek（用环境变量里的真密钥替换浏览器发来的假密钥），
这样测界面时不用把真密钥敲进浏览器。只在本机用。
DEEPSEEK_API_KEY=sk-... python3 tests/dev_server.py [端口]"""
import os
import sys
import urllib.request
import urllib.error
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP = Path(__file__).resolve().parent.parent / "app"
KEY = os.environ.get("DEEPSEEK_API_KEY", "")


class H(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        if not self.path.startswith("/api/"):
            self.send_error(404)
            return
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        auth = self.headers.get("Authorization", "")
        if auth == "Bearer sk-wrongwrongwrong" or (APP.parent / "tests" / ".force_wrong_key").exists():
            key = "sk-wrongwrongwrong"  # 用来测「密钥不对」
        else:
            key = KEY
        req = urllib.request.Request("https://api.deepseek.com/" + self.path[5:], data=body, method="POST",
                                     headers={"Content-Type": "application/json", "Authorization": "Bearer " + key})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                code, data = r.status, r.read()
        except urllib.error.HTTPError as e:
            code, data = e.code, e.read()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
ThreadingHTTPServer(("127.0.0.1", port), partial(H, directory=str(APP))).serve_forever()

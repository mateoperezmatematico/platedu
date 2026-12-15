import email.utils
import functools
import gzip
import io
import os
import posixpath
import socket
import sys
import threading
import urllib.parse
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO_DIR = r"c:\Users\58424\dev\platedu"
SERVE_DIR = (
    SCRIPT_DIR
    if os.path.isfile(os.path.join(SCRIPT_DIR, "index.html"))
    else DEFAULT_REPO_DIR
)

HOST = "0.0.0.0"
PORT = int(os.environ.get("PLATEDU_PORT", "4173"))

COMPRESSIBLE_EXTS = {".html", ".css", ".js", ".mjs", ".json", ".webmanifest", ".svg", ".txt"}
MIN_GZIP_BYTES = 512

_GZIP_LOCK = threading.Lock()
_GZIP_CACHE = {}
_MAX_GZIP_CACHE_ITEMS = 64


def get_gzipped_bytes(path, st_mtime_ns, st_size, file_obj):
    cache_key = (path, st_mtime_ns, st_size)
    with _GZIP_LOCK:
        cached = _GZIP_CACHE.get(cache_key)
    if cached is not None:
        return cached

    raw = file_obj.read()
    compressed = gzip.compress(raw, compresslevel=6)

    with _GZIP_LOCK:
        if len(_GZIP_CACHE) >= _MAX_GZIP_CACHE_ITEMS:
            _GZIP_CACHE.clear()
        _GZIP_CACHE[cache_key] = compressed
    return compressed


def get_lan_ipv4_addresses():
    ips = set()
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith("127.") and not ip.startswith("169.254."):
                ips.add(ip)
    except OSError:
        pass

    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("8.8.8.8", 80))
            ip = sock.getsockname()[0]
            if ip and not ip.startswith("127.") and not ip.startswith("169.254."):
                ips.add(ip)
    except OSError:
        pass

    return sorted(ips)


class PlateduHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".svg": "image/svg+xml; charset=utf-8",
        ".webp": "image/webp",
        ".png": "image/png",
        ".ico": "image/x-icon",
    }

    def setup(self):
        super().setup()
        try:
            self.connection.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        except OSError:
            pass

    def end_headers(self):
        req_path = urllib.parse.urlsplit(self.path).path.lower()
        if req_path.endswith((".webp", ".png", ".ico")):
            self.send_header("Cache-Control", "public, max-age=86400")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Vary", "Accept-Encoding")
        super().end_headers()

    def _resolve_target_file(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path):
            parts = urllib.parse.urlsplit(self.path)
            if not parts.path.endswith("/"):
                return None
            for index in ("index.html", "index.htm"):
                candidate = os.path.join(path, index)
                if os.path.isfile(candidate):
                    return candidate
            return None
        return path if os.path.isfile(path) else None

    def _is_not_modified(self, fs_mtime):
        if "If-Modified-Since" not in self.headers or "If-None-Match" in self.headers:
            return False
        try:
            ims = email.utils.parsedate_to_datetime(self.headers["If-Modified-Since"])
        except (TypeError, IndexError, OverflowError, ValueError):
            return False
        if ims.tzinfo is None:
            ims = ims.replace(tzinfo=timezone.utc)
        if ims.tzinfo is timezone.utc:
            last_modif = datetime.fromtimestamp(int(fs_mtime), timezone.utc)
            return last_modif <= ims
        return False

    def send_head(self):
        accept_encoding = self.headers.get("Accept-Encoding", "").lower()
        wants_gzip = "gzip" in accept_encoding and not self.headers.get("Range")

        if wants_gzip:
            target_path = self._resolve_target_file()
            if target_path:
                _, ext = posixpath.splitext(target_path.lower())
                if ext in COMPRESSIBLE_EXTS:
                    try:
                        f = open(target_path, "rb")
                    except OSError:
                        self.send_error(HTTPStatus.NOT_FOUND, "File not found")
                        return None

                    try:
                        fs = os.fstat(f.fileno())
                        if fs.st_size >= MIN_GZIP_BYTES:
                            if self._is_not_modified(fs.st_mtime):
                                self.send_response(HTTPStatus.NOT_MODIFIED)
                                self.end_headers()
                                f.close()
                                return None

                            compressed = get_gzipped_bytes(
                                target_path, fs.st_mtime_ns, fs.st_size, f
                            )
                            f.close()

                            ctype = self.guess_type(target_path)
                            self.send_response(HTTPStatus.OK)
                            self.send_header("Content-type", ctype)
                            self.send_header("Content-Encoding", "gzip")
                            self.send_header("Content-Length", str(len(compressed)))
                            self.send_header(
                                "Last-Modified", self.date_time_string(fs.st_mtime)
                            )
                            self.end_headers()
                            return io.BytesIO(compressed)
                        f.close()
                    except Exception:
                        f.close()
                        raise

        return super().send_head()

    def copyfile(self, source, outputfile):
        try:
            while True:
                buf = source.read(16384)
                if not buf:
                    break
                outputfile.write(buf)
            outputfile.flush()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        except OSError as exc:
            sys.stderr.write(f"copyfile OSError: {exc}\n")
            sys.stderr.flush()

    def log_message(self, format, *args):
        sys.stdout.write("%s - %s\n" % (self.address_string(), format % args))
        sys.stdout.flush()


class QuietThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

    def handle_error(self, request, client_address):
        _, exc, _ = sys.exc_info()
        if isinstance(exc, (BrokenPipeError, ConnectionResetError, ConnectionAbortedError)):
            return
        super().handle_error(request, client_address)


class DualStackThreadingHTTPServer(QuietThreadingHTTPServer):
    address_family = socket.AF_INET6

    def server_bind(self):
        self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        return super().server_bind()


def main():
    os.chdir(SERVE_DIR)
    handler = functools.partial(PlateduHandler, directory=SERVE_DIR)
    try:
        server = DualStackThreadingHTTPServer(("::", PORT), handler)
        mode_label = "HTTP/1.1 dual-stack IPv4+IPv6 + gzip"
    except OSError:
        server = QuietThreadingHTTPServer((HOST, PORT), handler)
        mode_label = "HTTP/1.1 IPv4 + gzip"
    lan_ips = get_lan_ipv4_addresses()

    print(f"Serving {SERVE_DIR} ({mode_label})", flush=True)
    print(f"  Local:   http://localhost:{PORT}/", flush=True)
    print(f"  Loopback:http://127.0.0.1:{PORT}/", flush=True)
    for ip in lan_ips:
        print(f"  Red LAN: http://{ip}:{PORT}/", flush=True)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Local-only backend for Nihongo Quest.

Serves the prebuilt static app (app/dist) together with a small same-origin
JSON API for local accounts, sessions and saved progress. Everything is stored
in a SQLite database on this Mac; nothing leaves the machine and nothing needs
to be installed beyond Python 3's standard library.

Security notes:
- Passwords are hashed with salted scrypt; verification uses hmac.compare_digest.
- Session tokens are opaque random values; only their SHA-256 hash is stored.
- The session cookie is HttpOnly and SameSite=Lax, valid for 30 days.
- Mutating API requests require the custom X-NQ-Request header and a same-origin
  Origin (when sent), which blocks cross-site form/fetch CSRF.
- Every SQL statement uses bound parameters and request bodies are size-limited.
- Request bodies, passwords and session tokens are never written to logs.
"""

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import signal
import sqlite3
import sys
import threading
import time
from collections import defaultdict, deque
from contextlib import contextmanager
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

SESSION_COOKIE = "nq_session"
SESSION_TTL_SECONDS = 30 * 24 * 60 * 60
USERNAME_RE = re.compile(r"^[A-Za-z0-9_.-]{3,24}$")
PASSWORD_MIN = 8
PASSWORD_MAX = 200

MAX_AUTH_BODY = 8 * 1024
MAX_PROGRESS_BODY = 512 * 1024

SCRYPT_N = 2**14
SCRYPT_R = 8
SCRYPT_P = 1
SCRYPT_DKLEN = 32
SCRYPT_MAXMEM = 64 * 1024 * 1024

ALLOWED_HOSTS = {"127.0.0.1", "localhost", "::1", "[::1]"}

MIME_OVERRIDES = {
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".m4a": "audio/mp4",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".png": "image/png",
    ".ico": "image/x-icon",
}


class HttpError(Exception):
    def __init__(self, status: int, message: str, close: bool = False):
        super().__init__(message)
        self.status = int(status)
        self.message = message
        self.close = close


# ---------------------------------------------------------------------------
# Passwords and sessions
# ---------------------------------------------------------------------------

def make_password_hash(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=SCRYPT_N,
        r=SCRYPT_R,
        p=SCRYPT_P,
        dklen=SCRYPT_DKLEN,
        maxmem=SCRYPT_MAXMEM,
    )
    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        parts = stored.split("$")
        if len(parts) != 6 or parts[0] != "scrypt":
            return False
        n, r, p = int(parts[1]), int(parts[2]), int(parts[3])
        salt = bytes.fromhex(parts[4])
        expected = bytes.fromhex(parts[5])
        # Refuse unreasonable parameters from a tampered database row.
        if n < 2**12 or n > 2**18 or r < 1 or r > 16 or p < 1 or p > 4:
            return False
        actual = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=n,
            r=r,
            p=p,
            dklen=len(expected),
            maxmem=SCRYPT_MAXMEM,
        )
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


# Used to equalise login timing when the username does not exist.
DUMMY_PASSWORD_HASH = make_password_hash(secrets.token_urlsafe(24))


def hash_session_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class RateLimiter:
    """Small in-memory sliding-window limiter keyed per client/action."""

    def __init__(self, limit: int, window_seconds: float):
        self.limit = limit
        self.window = window_seconds
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> tuple[bool, float]:
        now = time.monotonic()
        with self._lock:
            bucket = self._events[key]
            while bucket and now - bucket[0] >= self.window:
                bucket.popleft()
            if len(bucket) >= self.limit:
                return False, max(0.0, bucket[0] + self.window - now)
            bucket.append(now)
            return True, 0.0

    def reset(self, key: str) -> None:
        with self._lock:
            self._events.pop(key, None)


# ---------------------------------------------------------------------------
# SQLite storage
# ---------------------------------------------------------------------------

class Database:
    def __init__(self, path: Path):
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        conn.execute("PRAGMA busy_timeout = 5000")
        return conn

    @contextmanager
    def connect(self):
        conn = self._connect()
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _init_schema(self) -> None:
        with self.connect() as conn:
            conn.execute("PRAGMA journal_mode = WAL")
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT NOT NULL,
                    username_lower TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    created_at INTEGER NOT NULL,
                    expires_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
                CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);
                CREATE TABLE IF NOT EXISTS progress (
                    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                    data TEXT NOT NULL,
                    updated_at INTEGER NOT NULL
                );
                """
            )

    def create_user(self, username: str, password_hash: str, now: int) -> dict | None:
        try:
            with self.connect() as conn:
                cur = conn.execute(
                    "INSERT INTO users (username, username_lower, password_hash, created_at) VALUES (?, ?, ?, ?)",
                    (username, username.casefold(), password_hash, now),
                )
                return {"id": int(cur.lastrowid), "username": username}
        except sqlite3.IntegrityError:
            return None

    def get_user_by_name(self, username: str) -> sqlite3.Row | None:
        with self.connect() as conn:
            return conn.execute(
                "SELECT id, username, password_hash, created_at FROM users WHERE username_lower = ?",
                (username.casefold(),),
            ).fetchone()

    def create_session(self, user_id: int, now: int) -> tuple[str, int]:
        token = secrets.token_urlsafe(32)
        token_hash = hash_session_token(token)
        expires_at = now + SESSION_TTL_SECONDS
        with self.connect() as conn:
            conn.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
            conn.execute(
                "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
                (token_hash, user_id, now, expires_at),
            )
        return token, expires_at

    def get_session_user(self, token: str | None, now: int) -> dict | None:
        if not token:
            return None
        token_hash = hash_session_token(token)
        with self.connect() as conn:
            row = conn.execute(
                """
                SELECT s.expires_at AS expires_at, u.id AS id, u.username AS username
                FROM sessions s JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = ?
                """,
                (token_hash,),
            ).fetchone()
            if row is None:
                return None
            if int(row["expires_at"]) <= now:
                conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
                return None
            return {"id": int(row["id"]), "username": str(row["username"])}

    def delete_session(self, token: str | None) -> None:
        if not token:
            return
        with self.connect() as conn:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_session_token(token),))

    def get_progress(self, user_id: int) -> tuple[dict | None, int | None]:
        with self.connect() as conn:
            row = conn.execute(
                "SELECT data, updated_at FROM progress WHERE user_id = ?",
                (user_id,),
            ).fetchone()
            if row is None:
                return None, None
            return json.loads(row["data"]), int(row["updated_at"])

    def put_progress(self, user_id: int, data: str, now: int) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO progress (user_id, data, updated_at) VALUES (?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
                """,
                (user_id, data, now),
            )


# ---------------------------------------------------------------------------
# HTTP server
# ---------------------------------------------------------------------------

class NihongoServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, server_address, handler_class, *, static_dir: Path, data_dir: Path):
        super().__init__(server_address, handler_class)
        self.static_dir = Path(static_dir).resolve()
        self.data_dir = Path(data_dir).resolve()
        self.db_path = self.data_dir / "nihongo.sqlite3"
        self.db = Database(self.db_path)
        self.login_limiter = RateLimiter(limit=10, window_seconds=60)
        self.register_limiter = RateLimiter(limit=20, window_seconds=600)
        self.now = time.time

    def handle_error(self, request, client_address) -> None:
        exc = sys.exc_info()[1]
        if isinstance(exc, (ConnectionResetError, BrokenPipeError, ConnectionAbortedError)):
            return
        sys.stderr.write(f"[nihongo] connection error: {type(exc).__name__}\n")


class NihongoHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "NihongoQuestLocal/1.0"
    sys_version = ""

    @property
    def app(self) -> NihongoServer:
        return self.server  # type: ignore[return-value]

    # Keep server output free of sensitive request data.
    def log_message(self, format: str, *args) -> None:  # noqa: A002
        return

    def _send(
        self,
        status: int,
        body: bytes = b"",
        *,
        content_type: str | None = "application/json; charset=utf-8",
        extra_headers: list[tuple[str, str]] | None = None,
        cache_control: str = "no-store",
        close: bool = False,
    ) -> None:
        try:
            self.send_response(status)
            if content_type:
                self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Cache-Control", cache_control)
            if close:
                self.send_header("Connection", "close")
                self.close_connection = True
            for key, value in extra_headers or []:
                self.send_header(key, value)
            self.end_headers()
            if self.command != "HEAD" and body:
                self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _json(self, status: int, payload: dict, extra_headers: list[tuple[str, str]] | None = None) -> None:
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self._send(status, body, extra_headers=extra_headers)

    def _error_json(self, status: int, message: str, *, close: bool = False) -> None:
        self._json(status, {"error": message})
        if close:
            self.close_connection = True

    def _client_ip(self) -> str:
        # Only bind to loopback, so the peer address is a local client.
        return self.client_address[0] if self.client_address else "local"

    def _path(self) -> str:
        return urlsplit(self.path).path

    def _read_json(self, max_bytes: int) -> dict:
        header = self.headers.get("Content-Length")
        if header is None:
            raise HttpError(411, "Content-Length is required.")
        try:
            length = int(header)
        except (TypeError, ValueError):
            raise HttpError(400, "Invalid Content-Length.")
        if length < 0 or length > max_bytes:
            raise HttpError(413, "Request body is too large.", close=True)
        raw = self.rfile.read(length)
        if len(raw) != length:
            raise HttpError(400, "Incomplete request body.")
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise HttpError(400, "Request body must be valid JSON.")
        if not isinstance(data, dict):
            raise HttpError(400, "Request body must be a JSON object.")
        return data

    def _require_json_content_type(self) -> None:
        content_type = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        if content_type != "application/json":
            raise HttpError(415, "Content-Type must be application/json.")

    def _require_csrf(self) -> None:
        if self.headers.get("X-NQ-Request") != "1":
            raise HttpError(403, "Missing required request header.")
        origin = self.headers.get("Origin")
        if origin:
            parsed = urlsplit(origin)
            host = self.headers.get("Host") or ""
            if parsed.scheme not in ("http", "https") or parsed.netloc.lower() != host.lower():
                raise HttpError(403, "Cross-origin request blocked.")
        sec_fetch_site = (self.headers.get("Sec-Fetch-Site") or "").strip().lower()
        if sec_fetch_site and sec_fetch_site not in ("same-origin", "none"):
            raise HttpError(403, "Cross-site request blocked.")

    def _session_token(self) -> str | None:
        raw = self.headers.get("Cookie")
        if not raw:
            return None
        jar = SimpleCookie()
        try:
            jar.load(raw)
        except Exception:
            return None
        morsel = jar.get(SESSION_COOKIE)
        return morsel.value if morsel is not None else None

    def _current_user(self) -> dict | None:
        token = self._session_token()
        return self.app.db.get_session_user(token, int(self.app.now()))

    def _session_cookie(self, token: str | None, *, clear: bool = False) -> tuple[str, str]:
        if clear or token is None:
            return ("Set-Cookie", f"{SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
        return (
            "Set-Cookie",
            f"{SESSION_COOKIE}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_TTL_SECONDS}",
        )

    # -- request entry points ------------------------------------------------

    def do_GET(self) -> None:
        self._dispatch("GET")

    def do_HEAD(self) -> None:
        self._dispatch("HEAD")

    def do_POST(self) -> None:
        self._dispatch("POST")

    def do_PUT(self) -> None:
        self._dispatch("PUT")

    def do_DELETE(self) -> None:
        self._dispatch("DELETE")

    def do_PATCH(self) -> None:
        self._dispatch("PATCH")

    def do_OPTIONS(self) -> None:
        self._dispatch("OPTIONS")

    def _dispatch(self, method: str) -> None:
        try:
            path = self._path()
            if path.startswith("/api/") or path == "/api":
                self._dispatch_api(method, path)
            elif method in ("GET", "HEAD"):
                self._serve_static(path)
            else:
                raise HttpError(405, "Method not allowed.")
        except HttpError as exc:
            self._error_json(exc.status, exc.message, close=exc.close)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as exc:  # never leak internals or request data
            sys.stderr.write(f"[nihongo] internal error: {type(exc).__name__}\n")
            self._error_json(500, "Internal server error.")

    # -- API -----------------------------------------------------------------

    def _dispatch_api(self, method: str, path: str) -> None:
        if path == "/api/auth/session" and method == "GET":
            user = self._current_user()
            if user is None:
                self._json(200, {"authenticated": False})
            else:
                self._json(200, {"authenticated": True, "user": user})
            return

        if path == "/api/auth/register" and method == "POST":
            self._handle_register()
            return

        if path == "/api/auth/login" and method == "POST":
            self._handle_login()
            return

        if path == "/api/auth/logout" and method == "POST":
            self._handle_logout()
            return

        if path == "/api/progress" and method == "GET":
            user = self._current_user()
            if user is None:
                raise HttpError(401, "Not signed in.")
            progress, updated_at = self.app.db.get_progress(int(user["id"]))
            self._json(200, {"progress": progress, "updatedAt": updated_at})
            return

        if path == "/api/progress" and method == "PUT":
            self._handle_put_progress()
            return

        if path in ("/api/auth/session", "/api/auth/register", "/api/auth/login", "/api/auth/logout", "/api/progress"):
            raise HttpError(405, "Method not allowed.")
        raise HttpError(404, "Not found.")

    def _validate_credentials_shape(self, data: dict) -> tuple[str, str]:
        username = data.get("username")
        password = data.get("password")
        if not isinstance(username, str) or not isinstance(password, str):
            raise HttpError(400, "Username and password are required.")
        return username.strip(), password

    def _handle_register(self) -> None:
        self._require_csrf()
        self._require_json_content_type()
        ip = self._client_ip()
        allowed, retry = self.app.register_limiter.allow(ip)
        if not allowed:
            self._json(
                429,
                {"error": "Too many account attempts. Please wait and try again."},
                extra_headers=[("Retry-After", str(max(1, int(retry + 0.999))))],
            )
            return
        data = self._read_json(MAX_AUTH_BODY)
        username, password = self._validate_credentials_shape(data)
        if not USERNAME_RE.fullmatch(username):
            raise HttpError(400, "Username must be 3–24 characters using letters, numbers, dot, dash or underscore.")
        if len(password) < PASSWORD_MIN:
            raise HttpError(400, f"Password must be at least {PASSWORD_MIN} characters.")
        if len(password) > PASSWORD_MAX:
            raise HttpError(400, f"Password must be at most {PASSWORD_MAX} characters.")
        now = int(self.app.now())
        password_hash = make_password_hash(password)
        user = self.app.db.create_user(username, password_hash, now)
        if user is None:
            raise HttpError(409, "That username is already taken.")
        token, _ = self.app.db.create_session(int(user["id"]), now)
        self._json(
            201,
            {"user": user},
            extra_headers=[self._session_cookie(token)],
        )

    def _handle_login(self) -> None:
        self._require_csrf()
        self._require_json_content_type()
        data = self._read_json(MAX_AUTH_BODY)
        username, password = self._validate_credentials_shape(data)
        username_lower = username.casefold()
        limiter_key = f"{self._client_ip()}|{username_lower}"
        allowed, retry = self.app.login_limiter.allow(limiter_key)
        if not allowed:
            self._json(
                429,
                {"error": "Too many sign-in attempts. Please wait a minute and try again."},
                extra_headers=[("Retry-After", str(max(1, int(retry + 0.999))))],
            )
            return
        row = self.app.db.get_user_by_name(username)
        stored = str(row["password_hash"]) if row is not None else DUMMY_PASSWORD_HASH
        password_ok = verify_password(password, stored)
        if row is None or not password_ok or len(password) > PASSWORD_MAX:
            # Same response and roughly the same work for unknown users and wrong passwords.
            raise HttpError(401, "Invalid username or password.")
        self.app.login_limiter.reset(limiter_key)
        now = int(self.app.now())
        token, _ = self.app.db.create_session(int(row["id"]), now)
        self._json(
            200,
            {"user": {"id": int(row["id"]), "username": str(row["username"])}},
            extra_headers=[self._session_cookie(token)],
        )

    def _handle_logout(self) -> None:
        self._require_csrf()
        self._require_json_content_type()
        # Drain the (usually empty) JSON body so keep-alive connections stay in sync.
        self._read_json(MAX_AUTH_BODY)
        self.app.db.delete_session(self._session_token())
        self._json(200, {"ok": True}, extra_headers=[self._session_cookie(None, clear=True)])

    def _handle_put_progress(self) -> None:
        self._require_csrf()
        self._require_json_content_type()
        user = self._current_user()
        if user is None:
            raise HttpError(401, "Not signed in.")
        data = self._read_json(MAX_PROGRESS_BODY)
        progress = data.get("progress")
        if not isinstance(progress, dict):
            raise HttpError(400, "progress must be an object.")
        if progress.get("version") != 1:
            raise HttpError(400, "Unsupported progress version.")
        encoded = json.dumps(progress, ensure_ascii=False, separators=(",", ":"))
        if len(encoded.encode("utf-8")) > MAX_PROGRESS_BODY:
            raise HttpError(413, "Progress is too large.", close=True)
        now = int(self.app.now())
        self.app.db.put_progress(int(user["id"]), encoded, now)
        self._json(200, {"ok": True, "updatedAt": now})

    # -- static files --------------------------------------------------------

    def _serve_static(self, path: str) -> None:
        if "\x00" in path:
            raise HttpError(404, "Not found.")
        rel = unquote(path)
        if rel in ("", "/"):
            rel = "index.html"
        else:
            rel = rel.lstrip("/")
        root = self.app.static_dir
        # Resolve symlinks and '..' and make sure the target stays inside the app.
        candidate = os.path.realpath(os.path.join(str(root), rel))
        if candidate != str(root) and not candidate.startswith(str(root) + os.sep):
            raise HttpError(404, "Not found.")
        if os.path.isdir(candidate):
            candidate = os.path.join(candidate, "index.html")
        if not os.path.isfile(candidate):
            raise HttpError(404, "Not found.")
        try:
            with open(candidate, "rb") as handle:
                content = handle.read()
        except OSError:
            raise HttpError(404, "Not found.")
        ext = os.path.splitext(candidate)[1].lower()
        content_type = MIME_OVERRIDES.get(ext) or mimetypes.guess_type(candidate)[0] or "application/octet-stream"
        self._send(200, content, content_type=content_type, cache_control="no-cache")


def create_server(
    *,
    host: str = "127.0.0.1",
    port: int = 4173,
    static_dir: Path | str,
    data_dir: Path | str,
    now=None,
) -> NihongoServer:
    if host not in ("127.0.0.1", "localhost"):
        raise ValueError("Nihongo Quest only serves local requests on 127.0.0.1.")
    server = NihongoServer((host, int(port)), NihongoHandler, static_dir=Path(static_dir), data_dir=Path(data_dir))
    if now is not None:
        server.now = now
    return server


def main(argv: list[str] | None = None) -> int:
    here = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description="Local server and account sync for Nihongo Quest")
    parser.add_argument("--host", default="127.0.0.1", help="Loopback host to bind (default 127.0.0.1)")
    parser.add_argument("--port", type=int, default=4173, help="Port to listen on")
    parser.add_argument("--static-dir", default=str(here / "app" / "dist"), help="Built app directory to serve")
    parser.add_argument(
        "--data-dir",
        default=os.environ.get("NQ_DATA_DIR", str(here / "data")),
        help="Directory for nihongo.sqlite3",
    )
    args = parser.parse_args(argv)

    static_dir = Path(args.static_dir).resolve()
    data_dir = Path(args.data_dir).resolve()
    try:
        server = create_server(host=args.host, port=args.port, static_dir=static_dir, data_dir=data_dir)
    except (OSError, ValueError) as exc:
        print(f"Nihongo Quest server: {exc}", file=sys.stderr)
        return 1

    actual_port = server.server_address[1]
    print(f"Nihongo Quest listening on http://{args.host}:{actual_port}", flush=True)
    print(f"Data: {server.db_path}", flush=True)

    def stop(_signum, _frame):
        raise KeyboardInterrupt

    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            signal.signal(sig, stop)
        except (ValueError, OSError):
            pass

    try:
        server.serve_forever(poll_interval=0.25)
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

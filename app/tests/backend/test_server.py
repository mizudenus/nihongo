"""Backend/API tests for the local Nihongo Quest server (stdlib only)."""

from __future__ import annotations

import http.client
import json
import sqlite3
import sys
import tempfile
import threading
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import server as nq_server  # noqa: E402


class ServerHarness:
    def __init__(self, data_dir: Path, static_dir: Path):
        self.server = nq_server.create_server(
            host="127.0.0.1",
            port=0,
            static_dir=static_dir,
            data_dir=data_dir,
        )
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(
            target=self.server.serve_forever, kwargs={"poll_interval": 0.02}, daemon=True
        )
        self.thread.start()

    def close(self) -> None:
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=3)

    def request(
        self,
        method: str,
        path: str,
        *,
        body=None,
        raw_body: bytes | None = None,
        cookie: str | None = None,
        csrf: bool = True,
        content_type: str | None = "application/json",
        headers: dict[str, str] | None = None,
    ):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        out_headers: dict[str, str] = {"Accept": "application/json", "Connection": "close"}
        if body is not None:
            raw = json.dumps(body).encode("utf-8")
        else:
            raw = raw_body
        if content_type and (raw is not None or method in ("POST", "PUT")):
            out_headers["Content-Type"] = content_type
        if csrf and method in ("POST", "PUT", "DELETE", "PATCH"):
            out_headers["X-NQ-Request"] = "1"
        if cookie:
            out_headers["Cookie"] = cookie
        if headers:
            out_headers.update(headers)
        conn.request(method, path, body=raw, headers=out_headers)
        response = conn.getresponse()
        payload = response.read()
        response_headers = {k.lower(): v for k, v in response.getheaders()}
        set_cookies = [v for k, v in response.getheaders() if k.lower() == "set-cookie"]
        conn.close()
        parsed = None
        if "application/json" in (response_headers.get("content-type") or ""):
            parsed = json.loads(payload.decode("utf-8"))
        return response.status, response_headers, parsed, payload, set_cookies


def cookie_from(set_cookies: list[str]) -> str | None:
    for header in set_cookies:
        pair = header.split(";", 1)[0].strip()
        if pair.startswith(nq_server.SESSION_COOKIE + "="):
            return pair
    return None


class NihongoServerTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory(prefix="nq-backend-test-")
        base = Path(self.tmp.name)
        self.data_dir = base / "data"
        self.static_dir = base / "dist"
        (self.static_dir / "audio").mkdir(parents=True)
        (self.static_dir / "index.html").write_text("<!doctype html><title>Nihongo Quest</title>", encoding="utf-8")
        (self.static_dir / "assets").mkdir()
        (self.static_dir / "assets" / "app.js").write_text("console.log('nq');", encoding="utf-8")
        (self.static_dir / "audio" / "clip.m4a").write_bytes(b"\x00\x00\x00\x18ftypM4A ")
        (base / "secret.txt").write_text("top secret", encoding="utf-8")
        self.harness = ServerHarness(self.data_dir, self.static_dir)

    def tearDown(self) -> None:
        self.harness.close()
        self.tmp.cleanup()

    # -- helpers -----------------------------------------------------------

    def register(self, username: str = "alice", password: str = "correct-horse-9") -> tuple[str, dict]:
        status, _headers, body, _raw, cookies = self.harness.request(
            "POST", "/api/auth/register", body={"username": username, "password": password}
        )
        self.assertEqual(status, 201, body)
        cookie = cookie_from(cookies)
        self.assertIsNotNone(cookie)
        self.assertIn("nq_session=", cookie)
        return cookie, body

    # -- tests -------------------------------------------------------------

    def test_static_files_content_types_and_traversal(self) -> None:
        status, headers, _body, raw, _cookies = self.harness.request("GET", "/")
        self.assertEqual(status, 200)
        self.assertIn("text/html", headers["content-type"])
        self.assertIn(b"Nihongo Quest", raw)
        self.assertEqual(headers.get("x-content-type-options"), "nosniff")

        status, headers, _body, _raw, _cookies = self.harness.request("GET", "/assets/app.js")
        self.assertEqual(status, 200)
        self.assertIn("text/javascript", headers["content-type"])
        self.assertEqual(headers.get("cache-control"), "no-cache")

        status, headers, _body, _raw, _cookies = self.harness.request("GET", "/audio/clip.m4a")
        self.assertEqual(status, 200)
        self.assertEqual(headers["content-type"], "audio/mp4")

        for path in (
            "/missing.js",
            "/../secret.txt",
            "/%2e%2e/secret.txt",
            "/..%2fsecret.txt",
            "/%2e%2e%2f%2e%2e%2fetc%2fpasswd",
        ):
            status, _headers, body, _raw, _cookies = self.harness.request("GET", path)
            self.assertEqual(status, 404, path)
            self.assertNotIn(b"top secret", json.dumps(body).encode() if body else b"")

        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/nope")
        self.assertEqual(status, 404)
        self.assertEqual(body, {"error": "Not found."})

        status, _headers, body, _raw, _cookies = self.harness.request("POST", "/api/auth/session")
        self.assertEqual(status, 405)

        status, _headers, body, _raw, _cookies = self.harness.request("POST", "/index.html", body={})
        self.assertEqual(status, 405)

    def test_register_login_logout_and_cookie_hardening(self) -> None:
        status, _headers, body, _raw, cookies = self.harness.request(
            "POST", "/api/auth/register", body={"username": "alice", "password": "correct-horse-9"}
        )
        self.assertEqual(status, 201)
        self.assertEqual(body["user"]["username"], "alice")
        cookie_header = next(c for c in cookies if c.startswith("nq_session="))
        self.assertIn("HttpOnly", cookie_header)
        self.assertIn("SameSite=Lax", cookie_header)
        self.assertIn("Path=/", cookie_header)
        self.assertIn("Max-Age=2592000", cookie_header)
        cookie = cookie_from(cookies)
        token = cookie.split("=", 1)[1]
        self.assertGreaterEqual(len(token), 32)

        # Plaintext passwords and session tokens are never stored.
        db = sqlite3.connect(str(self.data_dir / "nihongo.sqlite3"))
        try:
            user_row = db.execute("SELECT username, password_hash FROM users").fetchone()
            self.assertEqual(user_row[0], "alice")
            self.assertTrue(user_row[1].startswith("scrypt$"))
            self.assertNotIn("correct-horse-9", user_row[1])
            session_rows = db.execute("SELECT token_hash, expires_at FROM sessions").fetchall()
            self.assertEqual(len(session_rows), 1)
            self.assertNotEqual(session_rows[0][0], token)
            self.assertEqual(session_rows[0][0], nq_server.hash_session_token(token))
            self.assertGreater(session_rows[0][1], int(nq_server.time.time()))
        finally:
            db.close()
        self.assertNotIn(token, (self.data_dir / "nihongo.sqlite3").read_bytes().decode("latin-1"))

        # Session check.
        status, headers, body, _raw, _cookies = self.harness.request("GET", "/api/auth/session", cookie=cookie)
        self.assertEqual(status, 200)
        self.assertEqual(body, {"authenticated": True, "user": {"id": 1, "username": "alice"}})
        self.assertEqual(headers.get("cache-control"), "no-store")

        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/auth/session")
        self.assertEqual(status, 200)
        self.assertEqual(body, {"authenticated": False})

        # Logout removes the session server-side and clears the cookie.
        status, _headers, body, _raw, cookies = self.harness.request(
            "POST", "/api/auth/logout", cookie=cookie, body={}
        )
        self.assertEqual(status, 200)
        self.assertEqual(body, {"ok": True})
        self.assertTrue(any("Max-Age=0" in c for c in cookies))
        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/auth/session", cookie=cookie)
        self.assertFalse(body["authenticated"])
        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/progress", cookie=cookie)
        self.assertEqual(status, 401)

        # Garbage/forged tokens are treated as signed out.
        status, _headers, body, _raw, _cookies = self.harness.request(
            "GET", "/api/auth/session", cookie="nq_session=not-a-real-token"
        )
        self.assertEqual(body, {"authenticated": False})

    def test_login_errors_are_generic_and_passwords_verified(self) -> None:
        self.register("bob", "bob-password-123")
        wrong = self.harness.request(
            "POST", "/api/auth/login", body={"username": "bob", "password": "wrong-password"}
        )
        unknown = self.harness.request(
            "POST", "/api/auth/login", body={"username": "nobody", "password": "wrong-password"}
        )
        self.assertEqual(wrong[0], 401)
        self.assertEqual(unknown[0], 401)
        self.assertEqual(wrong[2], unknown[2])
        self.assertEqual(wrong[2]["error"], "Invalid username or password.")

        status, _headers, body, _raw, cookies = self.harness.request(
            "POST", "/api/auth/login", body={"username": "BOB", "password": "bob-password-123"}
        )
        self.assertEqual(status, 200)
        self.assertEqual(body["user"]["username"], "bob")
        self.assertIsNotNone(cookie_from(cookies))

        status, _headers, body, _raw, _cookies = self.harness.request(
            "POST", "/api/auth/login", body={"username": "bob", "password": 12345678}
        )
        self.assertEqual(status, 400)

    def test_register_validation_duplicate_and_csrf(self) -> None:
        bad_cases = [
            {"username": "ab", "password": "long-enough-pass"},
            {"username": "a" * 25, "password": "long-enough-pass"},
            {"username": "bad name", "password": "long-enough-pass"},
            {"username": "bad/name", "password": "long-enough-pass"},
            {"username": "goodname", "password": "short"},
            {"username": "goodname", "password": 12345678},
            {"username": "goodname"},
        ]
        for payload in bad_cases:
            status, _headers, _body, _raw, _cookies = self.harness.request(
                "POST", "/api/auth/register", body=payload
            )
            self.assertEqual(status, 400, payload)

        self.register("CaseUser", "long-enough-pass")
        dup = self.harness.request(
            "POST", "/api/auth/register", body={"username": "caseuser", "password": "another-long-pass"}
        )
        self.assertEqual(dup[0], 409)
        self.assertEqual(dup[2]["error"], "That username is already taken.")

        # CSRF protections.
        no_header = self.harness.request(
            "POST",
            "/api/auth/register",
            body={"username": "csrf1", "password": "long-enough-pass"},
            csrf=False,
        )
        self.assertEqual(no_header[0], 403)
        cross_origin = self.harness.request(
            "POST",
            "/api/auth/register",
            body={"username": "csrf2", "password": "long-enough-pass"},
            headers={"Origin": "http://evil.example"},
        )
        self.assertEqual(cross_origin[0], 403)
        cross_site = self.harness.request(
            "POST",
            "/api/auth/register",
            body={"username": "csrf3", "password": "long-enough-pass"},
            headers={"Sec-Fetch-Site": "cross-site"},
        )
        self.assertEqual(cross_site[0], 403)
        bad_type = self.harness.request(
            "POST",
            "/api/auth/register",
            raw_body=b"username=x&password=y",
            content_type="application/x-www-form-urlencoded",
        )
        self.assertEqual(bad_type[0], 415)
        same_origin = self.harness.request(
            "POST",
            "/api/auth/register",
            body={"username": "csrfok", "password": "long-enough-pass"},
            headers={"Origin": f"http://127.0.0.1:{self.harness.port}", "Sec-Fetch-Site": "same-origin"},
        )
        self.assertEqual(same_origin[0], 201)

    def test_login_rate_limit(self) -> None:
        self.register("carol", "carol-password-1")
        for _ in range(10):
            status, _headers, body, _raw, _cookies = self.harness.request(
                "POST", "/api/auth/login", body={"username": "carol", "password": "wrong-guess-1"}
            )
            self.assertEqual(status, 401)
            self.assertEqual(body["error"], "Invalid username or password.")
        status, headers, body, _raw, _cookies = self.harness.request(
            "POST", "/api/auth/login", body={"username": "carol", "password": "carol-password-1"}
        )
        self.assertEqual(status, 429)
        self.assertIn("retry-after", headers)
        self.assertIn("Too many", body["error"])

        # A different username is unaffected.
        self.register("dave", "dave-password-1")
        status, _headers, _body, _raw, cookies = self.harness.request(
            "POST", "/api/auth/login", body={"username": "dave", "password": "dave-password-1"}
        )
        self.assertEqual(status, 200)
        # Successful login resets the counter for that username.
        self.assertEqual(len(cookie_from(cookies)), len("nq_session=") + 43)

    def test_progress_save_load_auth_and_isolation(self) -> None:
        cookie_a, _ = self.register("userone", "userone-pass-1")
        cookie_b, _ = self.register("usertwo", "usertwo-pass-1")
        progress_a = {"version": 1, "xp": 42, "screen": "learn", "activeSession": {"lessonId": "v1"}}
        progress_b = {"version": 1, "xp": 7, "items": {"k-a": {"strength": 2}}}

        # Unauthenticated access is rejected.
        for method, body in (("GET", None), ("PUT", {"progress": progress_a})):
            status, _headers, _body, _raw, _cookies = self.harness.request(method, "/api/progress", body=body)
            self.assertEqual(status, 401)

        # PUT requires the CSRF header and a valid payload.
        no_csrf = self.harness.request("PUT", "/api/progress", body={"progress": progress_a}, cookie=cookie_a, csrf=False)
        self.assertEqual(no_csrf[0], 403)
        bad_payloads = [
            {},
            {"progress": "nope"},
            {"progress": []},
            {"progress": {"version": 2, "xp": 1}},
            {"progress": {"xp": 1}},
        ]
        for payload in bad_payloads:
            status, _headers, _body, _raw, _cookies = self.harness.request(
                "PUT", "/api/progress", body=payload, cookie=cookie_a
            )
            self.assertEqual(status, 400, payload)

        status, _headers, body, _raw, _cookies = self.harness.request(
            "PUT", "/api/progress", body={"progress": progress_a}, cookie=cookie_a
        )
        self.assertEqual(status, 200)
        self.assertTrue(body["ok"])
        self.assertIsInstance(body["updatedAt"], int)

        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/progress", cookie=cookie_a)
        self.assertEqual(status, 200)
        self.assertEqual(body["progress"], progress_a)

        # User B does not see or overwrite user A's progress.
        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/progress", cookie=cookie_b)
        self.assertEqual(status, 200)
        self.assertIsNone(body["progress"])
        status, _headers, body, _raw, _cookies = self.harness.request(
            "PUT", "/api/progress", body={"progress": progress_b}, cookie=cookie_b
        )
        self.assertEqual(status, 200)
        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/progress", cookie=cookie_a)
        self.assertEqual(body["progress"], progress_a)
        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/progress", cookie=cookie_b)
        self.assertEqual(body["progress"], progress_b)

        # Oversized payloads are refused before parsing/storing.
        huge = json.dumps({"progress": {"version": 1, "blob": "x" * (nq_server.MAX_PROGRESS_BODY + 10)}}).encode()
        status, _headers, _body, _raw, _cookies = self.harness.request(
            "PUT", "/api/progress", raw_body=huge, cookie=cookie_a
        )
        self.assertEqual(status, 413)

        # A client-supplied user id or path cannot cross accounts.
        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/progress?user=1", cookie=cookie_b)
        self.assertEqual(status, 200)
        self.assertEqual(body["progress"], progress_b)

    def test_expired_session_is_rejected(self) -> None:
        cookie, _ = self.register("expiring", "expiring-pass-1")
        status, _headers, _body, _raw, _cookies = self.harness.request(
            "PUT", "/api/progress", body={"progress": {"version": 1, "xp": 5}}, cookie=cookie
        )
        self.assertEqual(status, 200)
        db = sqlite3.connect(str(self.data_dir / "nihongo.sqlite3"))
        try:
            db.execute("UPDATE sessions SET expires_at = ?", (int(nq_server.time.time()) - 10,))
            db.commit()
        finally:
            db.close()
        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/auth/session", cookie=cookie)
        self.assertEqual(body, {"authenticated": False})
        status, _headers, _body, _raw, _cookies = self.harness.request("GET", "/api/progress", cookie=cookie)
        self.assertEqual(status, 401)

    def test_server_restart_persists_accounts_sessions_and_progress(self) -> None:
        cookie, user = self.register("persistent", "persistent-pass-1")
        progress = {
            "version": 1,
            "xp": 120,
            "screen": "learn",
            "sessionOpen": True,
            "activeSession": {"lessonId": "v1", "questionIndex": 3},
        }
        status, _headers, _body, _raw, _cookies = self.harness.request(
            "PUT", "/api/progress", body={"progress": progress}, cookie=cookie
        )
        self.assertEqual(status, 200)

        # Restart the backend on the same data directory.
        self.harness.close()
        self.harness = ServerHarness(self.data_dir, self.static_dir)

        # Existing cookie and saved progress survive a restart.
        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/auth/session", cookie=cookie)
        self.assertEqual(body, {"authenticated": True, "user": user["user"]})
        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/progress", cookie=cookie)
        self.assertEqual(body["progress"], progress)
        self.assertEqual(body["progress"]["activeSession"]["questionIndex"], 3)

        # Fresh login also works after restart and returns the same progress.
        status, _headers, body, _raw, cookies = self.harness.request(
            "POST", "/api/auth/login", body={"username": "persistent", "password": "persistent-pass-1"}
        )
        self.assertEqual(status, 200)
        new_cookie = cookie_from(cookies)
        self.assertNotEqual(new_cookie, cookie)
        status, _headers, body, _raw, _cookies = self.harness.request("GET", "/api/progress", cookie=new_cookie)
        self.assertEqual(body["progress"], progress)


    def test_logout_drains_body_on_keep_alive_connection(self) -> None:
        conn = http.client.HTTPConnection("127.0.0.1", self.harness.port, timeout=10)
        try:
            headers = {
                "Accept": "application/json",
                "Content-Type": "application/json",
                "X-NQ-Request": "1",
            }
            payload = json.dumps({"username": "keepalive", "password": "keepalive-pass-1"}).encode("utf-8")
            conn.request("POST", "/api/auth/register", body=payload, headers=headers)
            response = conn.getresponse()
            response.read()
            self.assertEqual(response.status, 201)

            # Logout carries a JSON body. The next request reuses the same TCP connection.
            conn.request("POST", "/api/auth/logout", body=b"{}", headers=headers)
            response = conn.getresponse()
            body = json.loads(response.read().decode("utf-8"))
            self.assertEqual(response.status, 200)
            self.assertEqual(body, {"ok": True})

            conn.request("GET", "/api/auth/session", headers={"Accept": "application/json"})
            response = conn.getresponse()
            raw = response.read()
            self.assertEqual(response.status, 200)
            self.assertIn("application/json", response.getheader("Content-Type") or "")
            self.assertEqual(json.loads(raw.decode("utf-8")), {"authenticated": False})
        finally:
            conn.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)

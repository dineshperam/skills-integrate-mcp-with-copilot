import json
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import app
from teacher_accounts import password_hash


class TeacherAuthTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.accounts_file = Path(self.directory.name) / "teachers.json"
        salt = bytes.fromhex("01" * 16)
        self.accounts_file.write_text(json.dumps({
            "teacher": {"salt": salt.hex(), "hash": password_hash("long password", salt)}
        }))
        self.accounts_patch = patch.object(app, "ACCOUNTS_FILE", self.accounts_file)
        self.accounts_patch.start()
        self.activities_patch = patch.object(app, "activities", {
            "Test": {"participants": ["existing@example.com"]}
        })
        self.activities_patch.start()
        app.sessions.clear()
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app.app), base_url="https://school.test"
        )

    async def asyncTearDown(self):
        await self.client.aclose()
        app.sessions.clear()
        self.activities_patch.stop()
        self.accounts_patch.stop()
        self.directory.cleanup()

    async def login(self, password="long password"):
        return await self.client.post(
            "/auth/login", json={"username": "teacher", "password": password}
        )

    async def test_only_authenticated_teacher_can_change_registrations(self):
        self.assertEqual((await self.client.get("/activities")).status_code, 200)
        for method, path in [
            ("POST", "/activities/Test/signup?email=new@example.com"),
            ("DELETE", "/activities/Test/unregister?email=existing@example.com"),
        ]:
            self.assertEqual((await self.client.request(method, path)).status_code, 401)
        self.assertEqual((await self.login("wrong password")).status_code, 401)
        response = await self.login()
        self.assertEqual(response.status_code, 200)
        self.assertIn("HttpOnly", response.headers["set-cookie"])
        self.assertIn("Secure", response.headers["set-cookie"])
        self.assertEqual((await self.client.get("/auth/session")).json()["username"], "teacher")
        self.assertEqual((await self.client.post(
            "/activities/Test/signup?email=new@example.com"
        )).status_code, 200)
        self.assertEqual((await self.client.delete(
            "/activities/Test/unregister?email=existing@example.com"
        )).status_code, 200)
        self.assertEqual((await self.client.post("/auth/logout")).status_code, 200)
        self.assertIsNone((await self.client.get("/auth/session")).json()["username"])
        self.assertEqual((await self.client.post(
            "/activities/Test/signup?email=other@example.com"
        )).status_code, 401)

    async def test_expired_session_and_cross_origin_requests_are_rejected(self):
        await self.login()
        self.assertEqual((await self.client.delete(
            "/activities/Test/unregister?email=existing@example.com",
            headers={"Origin": "https://evil.test"}
        )).status_code, 403)
        self.assertEqual((await self.client.post(
            "/auth/login", json={"username": "teacher", "password": "long password"},
            headers={"Origin": "https://evil.test"}
        )).status_code, 403)
        token = self.client.cookies.get(app.SESSION_COOKIE)
        app.sessions[token] = ("teacher", time.time() - 1)
        self.assertEqual((await self.client.delete(
            "/activities/Test/unregister?email=existing@example.com"
        )).status_code, 401)

    async def test_missing_credentials_fail_closed(self):
        self.accounts_file.unlink()
        self.assertEqual((await self.login()).status_code, 503)
        self.assertEqual((await self.client.post(
            "/activities/Test/signup?email=new@example.com"
        )).status_code, 401)


if __name__ == "__main__":
    unittest.main()

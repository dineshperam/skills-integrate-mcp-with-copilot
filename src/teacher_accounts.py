"""Create or update local teacher credentials."""

import getpass
import hashlib
import json
import os
import secrets
from pathlib import Path

ACCOUNTS_FILE = Path(__file__).with_name("teachers.json")
ITERATIONS = 600_000


def password_hash(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ITERATIONS).hex()


def main():
    username = input("Teacher username: ").strip()
    if not username:
        raise ValueError("Username cannot be empty")
    password = getpass.getpass("Teacher password: ")
    if len(password) < 12:
        raise ValueError("Password must contain at least 12 characters")
    if password != getpass.getpass("Confirm password: "):
        raise ValueError("Passwords do not match")
    accounts = json.loads(ACCOUNTS_FILE.read_text()) if ACCOUNTS_FILE.exists() else {}
    salt = secrets.token_bytes(16)
    accounts[username] = {"salt": salt.hex(), "hash": password_hash(password, salt)}
    descriptor = os.open(ACCOUNTS_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(descriptor, "w") as file:
        os.fchmod(file.fileno(), 0o600)
        json.dump(accounts, file, indent=2)
        file.write("\n")
    print(f"Saved teacher account {username}.")


if __name__ == "__main__":
    main()

import uuid
import pytest
from fastapi.testclient import TestClient
from app.main import app

@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c

def test_user_registration_and_login(client):
    uid_str = uuid.uuid4().hex[:8]
    email = f"testuser_{uid_str}@example.com"
    # Register
    res = client.post("/api/auth/register", json={
        "name": "Test User",
        "email": email,
        "password": "Password123!",
        "confirm_password": "Password123!"
    })
    assert res.status_code == 201

    # Duplicate registration should fail
    dup = client.post("/api/auth/register", json={
        "name": "Test User",
        "email": email,
        "password": "Password123!",
        "confirm_password": "Password123!"
    })
    assert dup.status_code == 400
    assert "already exists" in dup.json()["detail"]

    # Wrong password login
    wrong = client.post("/api/auth/login", json={
        "email": email,
        "password": "WrongPassword!"
    })
    assert wrong.status_code == 401

    # Correct login
    login_res = client.post("/api/auth/login", json={
        "email": email,
        "password": "Password123!"
    })
    assert login_res.status_code == 200
    data = login_res.json()
    assert "access_token" in data
    assert data["user"]["email"] == email

    # /api/auth/me
    token = data["access_token"]
    me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["user"]["name"] == "Test User"

def test_unauthenticated_access_denied(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/conversations").status_code == 401
    assert client.get("/api/dashboard/stats").status_code == 401
    assert client.get("/api/memories").status_code == 401

def test_user_data_isolation(client):
    uid_a = uuid.uuid4().hex[:8]
    uid_b = uuid.uuid4().hex[:8]
    email_a = f"user_a_{uid_a}@example.com"
    email_b = f"user_b_{uid_b}@example.com"

    # Register and login User A
    client.post("/api/auth/register", json={
        "name": "User Alpha",
        "email": email_a,
        "password": "PasswordA123",
        "confirm_password": "PasswordA123"
    })
    token_a = client.post("/api/auth/login", json={"email": email_a, "password": "PasswordA123"}).json()["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    # Register and login User B
    client.post("/api/auth/register", json={
        "name": "User Beta",
        "email": email_b,
        "password": "PasswordB123",
        "confirm_password": "PasswordB123"
    })
    token_b = client.post("/api/auth/login", json={"email": email_b, "password": "PasswordB123"}).json()["access_token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # User A creates a memory
    secret_fact = f"Alpha secret key {uid_a}"
    mem_res = client.post("/api/memories", json={"fact": secret_fact}, headers=headers_a)
    assert mem_res.status_code == 200

    # User B lists memories -> should NOT see Alpha's memory
    mems_b = client.get("/api/memories", headers=headers_b).json()
    assert not any(m["fact"] == secret_fact for m in mems_b)

    # User A creates a conversation directly via SQLite
    from app.db import connect
    conv_id = f"test-conv-alpha-{uid_a}"
    with connect() as c:
        user_a_id = client.get("/api/auth/me", headers=headers_a).json()["user"]["id"]
        c.execute("INSERT OR REPLACE INTO conversations(id, user_id, title) VALUES(?,?,?)",
                  (conv_id, user_a_id, "Alpha Private Discussion"))
        c.execute("INSERT INTO messages(conversation_id, role, content) VALUES(?,?,?)",
                  (conv_id, "user", "Hello Alpha Secret"))

    # User A can get it
    get_a = client.get(f"/api/conversations/{conv_id}", headers=headers_a)
    assert get_a.status_code == 200
    assert get_a.json()["title"] == "Alpha Private Discussion"

    # User B attempts to access User A's conversation -> 403 Forbidden!
    get_b = client.get(f"/api/conversations/{conv_id}", headers=headers_b)
    assert get_b.status_code == 403
    assert "Access denied" in get_b.json()["detail"]

    # User B attempts to rename User A's conversation -> 403 Forbidden!
    rename_b = client.put(f"/api/conversations/{conv_id}", json={"title": "Hacked Title"}, headers=headers_b)
    assert rename_b.status_code == 403

    # User B attempts to delete User A's conversation -> 403 Forbidden!
    del_b = client.delete(f"/api/conversations/{conv_id}", headers=headers_b)
    assert del_b.status_code == 403

    # User A renames it successfully
    rename_a = client.put(f"/api/conversations/{conv_id}", json={"title": "Alpha Renamed Title"}, headers=headers_a)
    assert rename_a.status_code == 200
    assert rename_a.json()["title"] == "Alpha Renamed Title"

    # User A deletes it successfully
    del_a = client.delete(f"/api/conversations/{conv_id}", headers=headers_a)
    assert del_a.status_code == 200

def test_dashboard_stats(client):
    uid_str = uuid.uuid4().hex[:8]
    email = f"stats_user_{uid_str}@example.com"
    client.post("/api/auth/register", json={
        "name": "Stats User",
        "email": email,
        "password": "PasswordStats123",
        "confirm_password": "PasswordStats123"
    })
    token = client.post("/api/auth/login", json={"email": email, "password": "PasswordStats123"}).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get("/api/dashboard/stats", headers=headers)
    assert res.status_code == 200
    stats = res.json()
    assert "total_conversations" in stats
    assert "total_messages" in stats
    assert "total_documents" in stats
    assert "total_memories" in stats
    assert "user" in stats

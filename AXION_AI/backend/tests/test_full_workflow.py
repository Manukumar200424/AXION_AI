import pytest
from fastapi.testclient import TestClient
from app.main import app

@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c

def test_full_user_lifecycle_and_chat(client):
    email = "lifecycle_user@example.com"
    pwd = "SecurePassword123!"

    # 1. Register
    reg = client.post("/api/auth/register", json={
        "name": "Samantha Jones",
        "email": email,
        "password": pwd,
        "confirm_password": pwd
    })
    assert reg.status_code == 201
    assert reg.json()["success"] is True

    # 2. Login
    login = client.post("/api/auth/login", json={
        "email": email,
        "password": pwd
    })
    assert login.status_code == 200
    token = login.json()["access_token"]
    user = login.json()["user"]
    assert user["name"] == "Samantha Jones"
    headers = {"Authorization": f"Bearer {token}"}

    # 3. Open dashboard stats
    dash = client.get("/api/dashboard/stats", headers=headers)
    assert dash.status_code == 200
    assert dash.json()["total_conversations"] == 0

    # 4 & 5. Start new conversation and ask calculator question (runs locally without external model)
    chat_res = client.post("/api/chat", json={
        "message": "/calc 25 * 4 + 10"
    }, headers=headers)
    assert chat_res.status_code == 200
    data = chat_res.json()
    conv_id = data["conversation_id"]
    assert "110" in data["answer"]
    assert len(conv_id) > 5

    # 6. Conversation was automatically saved in SQLite
    convs = client.get("/api/conversations", headers=headers)
    assert convs.status_code == 200
    assert len(convs.json()) == 1
    assert convs.json()[0]["id"] == conv_id

    # 7 & 8. Restore the conversation messages
    restored = client.get(f"/api/conversations/{conv_id}", headers=headers)
    assert restored.status_code == 200
    msgs = restored.json()["messages"]
    assert len(msgs) == 2
    assert msgs[0]["role"] == "user"
    assert "/calc" in msgs[0]["content"]
    assert msgs[1]["role"] == "assistant"
    assert "110" in msgs[1]["content"]

    # Continue the conversation
    chat_res2 = client.post("/api/chat", json={
        "conversation_id": conv_id,
        "message": "/calc 100 / 5"
    }, headers=headers)
    assert chat_res2.status_code == 200
    assert chat_res2.json()["conversation_id"] == conv_id

    # Check 4 messages now restored
    restored2 = client.get(f"/api/conversations/{conv_id}", headers=headers)
    assert len(restored2.json()["messages"]) == 4

    # 9. Update profile name
    update_res = client.put("/api/auth/profile", json={"name": "Samantha Vance"}, headers=headers)
    assert update_res.status_code == 200
    assert update_res.json()["user"]["name"] == "Samantha Vance"

    # 10. Change password
    pwd_res = client.put("/api/auth/password", json={
        "current_password": pwd,
        "new_password": "NewSecretPassword456!",
        "confirm_new_password": "NewSecretPassword456!"
    }, headers=headers)
    assert pwd_res.status_code == 200

    # Verify old password fails
    old_login = client.post("/api/auth/login", json={"email": email, "password": pwd})
    assert old_login.status_code == 401

    # Verify new password succeeds
    new_login = client.post("/api/auth/login", json={"email": email, "password": "NewSecretPassword456!"})
    assert new_login.status_code == 200
    new_token = new_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {new_token}"}

    # 11. Rename conversation
    rename = client.put(f"/api/conversations/{conv_id}", json={"title": "Math Calculations"}, headers=headers)
    assert rename.status_code == 200
    assert rename.json()["title"] == "Math Calculations"

    # 12. Delete conversation
    del_res = client.delete(f"/api/conversations/{conv_id}", headers=headers)
    assert del_res.status_code == 200
    check_empty = client.get("/api/conversations", headers=headers)
    assert len(check_empty.json()) == 0

    # 13. Delete Account
    del_acc = client.delete("/api/auth/account", headers=headers)
    assert del_acc.status_code == 200
    # Attempting to use old token should now return 401
    assert client.get("/api/auth/me", headers=headers).status_code == 401

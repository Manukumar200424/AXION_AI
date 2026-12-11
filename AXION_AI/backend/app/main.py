import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from pypdf import PdfReader
from docx import Document

from .db import init_db, connect
from .schemas import (
    UserRegisterRequest,
    UserLoginRequest,
    UserProfileUpdateRequest,
    UserChangePasswordRequest,
    ConversationRenameRequest,
    ChatRequest,
    MemoryRequest,
)
from .auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
)
from .graph import run_axion, rag
from .config import UPLOAD_DIR
from .llm import OllamaError

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield

app = FastAPI(title="AXION AI API", version="2.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Health Check
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health():
    return {"status": "ok", "app": "AXION AI", "version": "2.0.0", "ollama": "configured"}

# ---------------------------------------------------------------------------
# Feature 1 & 2: User Authentication (Register, Login, Me, Profile, Password)
# ---------------------------------------------------------------------------
@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register(req: UserRegisterRequest):
    with connect() as c:
        existing = c.execute("SELECT id FROM users WHERE email = ?", (req.email,)).fetchone()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this email address already exists.",
            )
        hashed = hash_password(req.password)
        cursor = c.execute(
            "INSERT INTO users (name, email, hashed_password) VALUES (?, ?, ?)",
            (req.name.strip(), req.email, hashed),
        )
        user_id = cursor.lastrowid
    return {
        "success": True,
        "message": "Account registered successfully. Please log in.",
        "user": {"id": user_id, "name": req.name.strip(), "email": req.email},
    }

@app.post("/api/auth/login")
def login(req: UserLoginRequest):
    with connect() as c:
        user = c.execute(
            "SELECT id, name, email, hashed_password, created_at FROM users WHERE email = ?",
            (req.email,),
        ).fetchone()
        if not user or not verify_password(req.password, user["hashed_password"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )
        token = create_access_token({"sub": str(user["id"]), "email": user["email"], "name": user["name"]})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "created_at": user["created_at"],
        },
    }

@app.get("/api/auth/me")
def get_me(user: dict = Depends(get_current_user)):
    return {"user": user}

@app.put("/api/auth/profile")
def update_profile(req: UserProfileUpdateRequest, user: dict = Depends(get_current_user)):
    with connect() as c:
        c.execute("UPDATE users SET name = ? WHERE id = ?", (req.name.strip(), user["id"]))
    user["name"] = req.name.strip()
    return {"success": True, "message": "Profile updated successfully.", "user": user}

@app.put("/api/auth/password")
def change_password(req: UserChangePasswordRequest, user: dict = Depends(get_current_user)):
    with connect() as c:
        row = c.execute("SELECT hashed_password FROM users WHERE id = ?", (user["id"],)).fetchone()
        if not row or not verify_password(req.current_password, row["hashed_password"]):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect.",
            )
        new_hashed = hash_password(req.new_password)
        c.execute("UPDATE users SET hashed_password = ? WHERE id = ?", (new_hashed, user["id"]))
    return {"success": True, "message": "Password changed successfully."}

@app.delete("/api/auth/account")
def delete_account(user: dict = Depends(get_current_user)):
    with connect() as c:
        c.execute("DELETE FROM users WHERE id = ?", (user["id"],))
    return {"success": True, "message": "Account and all associated data permanently deleted."}

# ---------------------------------------------------------------------------
# Feature 5: User Dashboard Stats
# ---------------------------------------------------------------------------
@app.get("/api/dashboard/stats")
def dashboard_stats(user: dict = Depends(get_current_user)):
    uid = user["id"]
    with connect() as c:
        total_convs = c.execute(
            "SELECT COUNT(*) AS count FROM conversations WHERE user_id = ?", (uid,)
        ).fetchone()["count"]

        total_msgs = c.execute(
            """
            SELECT COUNT(*) AS count FROM messages m
            JOIN conversations c ON m.conversation_id = c.id
            WHERE c.user_id = ?
            """,
            (uid,),
        ).fetchone()["count"]

        total_docs = c.execute(
            "SELECT COUNT(DISTINCT name) AS count FROM documents WHERE user_id = ?", (uid,)
        ).fetchone()["count"]

        total_mems = c.execute(
            "SELECT COUNT(*) AS count FROM memories WHERE user_id = ?", (uid,)
        ).fetchone()["count"]

        recent_rows = c.execute(
            """
            SELECT id, title, created_at, updated_at
            FROM conversations
            WHERE user_id = ?
            ORDER BY updated_at DESC
            LIMIT 5
            """,
            (uid,),
        ).fetchall()

    return {
        "user": user,
        "total_conversations": total_convs,
        "total_messages": total_msgs,
        "total_documents": total_docs,
        "total_memories": total_mems,
        "recent_conversations": [dict(r) for r in recent_rows],
    }

# ---------------------------------------------------------------------------
# Feature 3, 4, 6, 8: Conversations & Chat
# ---------------------------------------------------------------------------
@app.post("/api/chat")
def chat(req: ChatRequest, user: dict = Depends(get_current_user)):
    uid = user["id"]
    conversation_id = req.conversation_id or str(uuid.uuid4())

    with connect() as c:
        # Check if conversation exists
        conv = c.execute("SELECT id, user_id, title FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if conv:
            if conv["user_id"] != uid:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Access denied: this conversation belongs to another user account.",
                )
        else:
            # Create new conversation with auto-generated title from message
            clean_title = req.message.strip().splitlines()[0][:45] or "New conversation"
            c.execute(
                "INSERT INTO conversations (id, user_id, title, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)",
                (conversation_id, uid, clean_title),
            )

        rows = c.execute(
            "SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 8",
            (conversation_id,),
        ).fetchall()
        history = [{"role": r["role"], "content": r["content"]} for r in reversed(rows)]
        memories = [
            r["fact"]
            for r in c.execute("SELECT fact FROM memories WHERE user_id = ? ORDER BY id DESC LIMIT 20", (uid,)).fetchall()
        ]

    try:
        result = run_axion(req.message, history, memories, user_id=uid)
    except (OllamaError, ValueError) as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    with connect() as c:
        c.execute(
            "INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)",
            (conversation_id, "user", req.message),
        )
        c.execute(
            "INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)",
            (conversation_id, "assistant", result["answer"]),
        )
        c.execute(
            "UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (conversation_id,),
        )

    return {"conversation_id": conversation_id, **result}

@app.get("/api/conversations")
def list_conversations(user: dict = Depends(get_current_user)):
    with connect() as c:
        rows = c.execute(
            """
            SELECT id, title, created_at, updated_at
            FROM conversations
            WHERE user_id = ?
            ORDER BY updated_at DESC
            LIMIT 100
            """,
            (user["id"],),
        ).fetchall()
    return [dict(r) for r in rows]

@app.get("/api/conversations/{conversation_id}")
def get_conversation(conversation_id: str, user: dict = Depends(get_current_user)):
    with connect() as c:
        conv = c.execute(
            "SELECT id, title, user_id, created_at, updated_at FROM conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        if conv["user_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Access denied: not your conversation.")

        rows = c.execute(
            "SELECT id, role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id ASC",
            (conversation_id,),
        ).fetchall()

    return {
        "id": conv["id"],
        "title": conv["title"],
        "created_at": conv["created_at"],
        "updated_at": conv["updated_at"],
        "messages": [dict(r) for r in rows],
    }

@app.put("/api/conversations/{conversation_id}")
def rename_conversation(
    conversation_id: str,
    req: ConversationRenameRequest,
    user: dict = Depends(get_current_user),
):
    with connect() as c:
        conv = c.execute("SELECT user_id FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        if conv["user_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Access denied: not your conversation.")
        c.execute(
            "UPDATE conversations SET title = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (req.title.strip(), conversation_id),
        )
    return {"id": conversation_id, "title": req.title.strip()}

@app.delete("/api/conversations/{conversation_id}")
def delete_conversation(conversation_id: str, user: dict = Depends(get_current_user)):
    with connect() as c:
        conv = c.execute("SELECT user_id FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        if conv["user_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="Access denied: not your conversation.")
        c.execute("DELETE FROM conversations WHERE id = ?", (conversation_id,))
    return {"deleted": True, "id": conversation_id}

@app.delete("/api/conversations")
def clear_all_conversations(user: dict = Depends(get_current_user)):
    with connect() as c:
        c.execute("DELETE FROM conversations WHERE user_id = ?", (user["id"],))
    return {"deleted": True, "message": "All conversations have been cleared."}

# ---------------------------------------------------------------------------
# Feature 6, 9: Documents (User-Isolated Knowledge Base)
# ---------------------------------------------------------------------------
@app.post("/api/documents")
async def upload_document(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    uid = user["id"]
    name = Path(file.filename or "upload.txt").name
    suffix = Path(name).suffix.lower()
    data = await file.read()
    if len(data) > 15 * 1024 * 1024:
        raise HTTPException(413, "Maximum file size is 15 MB.")
    path = UPLOAD_DIR / f"{uid}_{name}"
    path.write_bytes(data)
    try:
        if suffix == ".pdf":
            reader = PdfReader(str(path))
            text = "\n".join(page.extract_text() or "" for page in reader.pages)
        elif suffix == ".docx":
            doc = Document(str(path))
            text = "\n".join(p.text for p in doc.paragraphs)
        elif suffix in (".txt", ".md"):
            text = data.decode("utf-8", errors="replace")
        else:
            raise HTTPException(400, "Supported formats: PDF, DOCX, TXT, MD.")
        count = rag.add_document(name, text, user_id=uid)
        return {
            "filename": name,
            "chunks_indexed": count,
            "message": "Document added to your personal knowledge base.",
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(500, f"Document processing failed: {exc}")

@app.get("/api/documents")
def list_documents(user: dict = Depends(get_current_user)):
    with connect() as c:
        rows = c.execute(
            """
            SELECT name, COUNT(*) AS chunks, MAX(created_at) AS added
            FROM documents
            WHERE user_id = ?
            GROUP BY name
            ORDER BY added DESC
            """,
            (user["id"],),
        ).fetchall()
    return [dict(r) for r in rows]

@app.delete("/api/documents/{name}")
def delete_document(name: str, user: dict = Depends(get_current_user)):
    with connect() as c:
        c.execute("DELETE FROM documents WHERE user_id = ? AND name = ?", (user["id"], name))
    return {"deleted": True, "name": name}

# ---------------------------------------------------------------------------
# Feature 6, 9: Memories (User-Isolated Long-Term Facts)
# ---------------------------------------------------------------------------
@app.get("/api/memories")
def list_memories(user: dict = Depends(get_current_user)):
    with connect() as c:
        rows = c.execute(
            "SELECT id, fact, created_at FROM memories WHERE user_id = ? ORDER BY id DESC",
            (user["id"],),
        ).fetchall()
    return [dict(r) for r in rows]

@app.post("/api/memories")
def add_memory(req: MemoryRequest, user: dict = Depends(get_current_user)):
    fact_text = req.fact.strip()
    with connect() as c:
        c.execute(
            "INSERT OR IGNORE INTO memories (user_id, fact) VALUES (?, ?)",
            (user["id"], fact_text),
        )
    return {"saved": True, "fact": fact_text}

@app.delete("/api/memories/{memory_id}")
def delete_memory(memory_id: int, user: dict = Depends(get_current_user)):
    with connect() as c:
        row = c.execute("SELECT id FROM memories WHERE id = ? AND user_id = ?", (memory_id, user["id"])).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Memory not found or access denied.")
        c.execute("DELETE FROM memories WHERE id = ?", (memory_id,))
    return {"deleted": True}

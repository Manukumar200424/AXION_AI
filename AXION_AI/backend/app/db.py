import sqlite3
from pathlib import Path
from .config import DATABASE_PATH

def connect():
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn

def _migrate_columns(conn: sqlite3.Connection):
    # Safe migration: Add missing columns to existing tables if needed
    cursor = conn.cursor()
    
    # Check conversations columns
    conv_cols = [row["name"] for row in cursor.execute("PRAGMA table_info(conversations)").fetchall()]
    if conv_cols:
        if "user_id" not in conv_cols:
            cursor.execute("ALTER TABLE conversations ADD COLUMN user_id INTEGER;")
        if "updated_at" not in conv_cols:
            # SQLite does not allow non-constant defaults like CURRENT_TIMESTAMP in ALTER TABLE ADD COLUMN
            cursor.execute("ALTER TABLE conversations ADD COLUMN updated_at TEXT;")
            cursor.execute("UPDATE conversations SET updated_at = coalesce(created_at, datetime('now')) WHERE updated_at IS NULL;")

    # Check memories columns
    mem_cols = [row["name"] for row in cursor.execute("PRAGMA table_info(memories)").fetchall()]
    if mem_cols and "user_id" not in mem_cols:
        cursor.execute("ALTER TABLE memories ADD COLUMN user_id INTEGER;")

    # Check documents columns
    doc_cols = [row["name"] for row in cursor.execute("PRAGMA table_info(documents)").fetchall()]
    if doc_cols and "user_id" not in doc_cols:
        cursor.execute("ALTER TABLE documents ADD COLUMN user_id INTEGER;")

def init_db():
    with connect() as c:
        c.executescript('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL COLLATE NOCASE,
            hashed_password TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            user_id INTEGER,
            title TEXT DEFAULT 'New conversation',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS memories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            fact TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            name TEXT NOT NULL,
            chunk_id TEXT UNIQUE NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        ''')
        _migrate_columns(c)
        c.executescript('''
        CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
        CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id);
        CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations(updated_at DESC);
        CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id);
        CREATE INDEX IF NOT EXISTS idx_memories_user ON memories(user_id);
        CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
        ''')

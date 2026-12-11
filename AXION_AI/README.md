# AXION AI - Multi-User Local AI Assistant

A local-first ChatGPT-style assistant built with React, TypeScript, Vite, FastAPI, Ollama (Qwen 2.5), LangGraph multi-agent architecture, Sentence Transformers, adaptive RAG, FAISS vector indexing, and SQLite with individual user data isolation.

---

## What's New in v2.0
- **User Authentication**: Secure user registration, bcrypt password hashing, and JWT bearer authentication.
- **ChatGPT-Style Left Sidebar**: Real-time conversation search, relative dates, inline rename, delete, and quick actions.
- **Save & Restore Conversations**: Automatic saving of every user message and AI response in SQLite, restored across sessions and reloads.
- **User Workspace Dashboard**: Metrics for conversations, messages, documents, and memories with quick action shortcuts.
- **Individual User Data Protection**: User-isolated SQLite storage and FAISS RAG retrieval — users cannot access or view another user's conversations, memories, or documents.
- **User Profile & Security**: In-app profile editing, password changing, and account deletion with cascade cleanup.
- **Modern Dark & Light Themes**: ChatGPT-inspired interface with theme toggle, Lucide icons, and responsive layout.
- **Advanced Chat Capabilities**: One-click response copying, PDF/TXT conversation export, message timestamps, and animated thinking states.
- **Preserved Core AI**: Ollama local inference, LangGraph 4-agent graph (Planner, Retrieval, Specialist, Verifier), FAISS vector store, document ingestion, and `/calc` tool.

---

## System Requirements
- Windows 10/11 64-bit
- Python 3.12 (or 3.11)
- Node.js 20+
- Ollama
- 8 GB RAM minimum (16 GB recommended)

---

## 1. Local AI Models (Ollama)
Ensure Ollama is installed and running:

```powershell
# Open PowerShell
ollama pull qwen2.5:1.5b
ollama pull nomic-embed-text
ollama serve
```
*(If preferred, you can also pull `qwen2.5:3b` and set `OLLAMA_CHAT_MODEL=qwen2.5:3b` in `backend/.env`)*.

---

## 2. Backend Setup & Database Migration
Open a PowerShell window:

```powershell
cd C:\Users\raghu\Downloads\AXION_AI\AXION_AI\backend

# Create virtual environment with Python 3.12
py -3.12 -m venv .venv

# If PowerShell blocks script activation:
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1

# Upgrade pip & install requirements (including bcrypt & pyjwt)
python -m pip install --upgrade pip
pip install -r requirements.txt

# Copy environment variables if not present
copy .env.example .env

# Run database migration & initialization
python -m app.db_init

# Start backend server
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

FastAPI Interactive Docs: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

---

## 3. Frontend Setup
Open a second PowerShell window:

```powershell
cd C:\Users\raghu\Downloads\AXION_AI\AXION_AI\frontend

# Install dependencies
npm install

# Start Vite dev server
npm run dev
```

Open your browser at: [http://localhost:5173](http://localhost:5173)

---

## 4. Running Tests

### Backend Unit & Integration Tests:
```powershell
cd C:\Users\raghu\Downloads\AXION_AI\AXION_AI\backend
.\.venv\Scripts\python -m pytest -v
```

### Frontend Build Verification:
```powershell
cd C:\Users\raghu\Downloads\AXION_AI\AXION_AI\frontend
npm run build
```

---

## Database Architecture
The SQLite database (`data/axion.db`) uses the following schema:
- **`users`**: `id`, `name`, `email` (unique, nocase), `hashed_password` (bcrypt), `created_at`.
- **`conversations`**: `id` (UUID), `user_id` (FK), `title`, `created_at`, `updated_at`.
- **`messages`**: `id`, `conversation_id` (FK cascade), `role`, `content`, `created_at`.
- **`memories`**: `id`, `user_id` (FK cascade), `fact`, `created_at`.
- **`documents`**: `id`, `user_id` (FK cascade), `name`, `chunk_id` (unique), `content`, `created_at`.

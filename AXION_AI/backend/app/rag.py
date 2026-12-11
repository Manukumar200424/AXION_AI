import json
import numpy as np
import faiss
from pathlib import Path
from .config import INDEX_DIR, TOP_K
from .db import connect
from .deep_learning import semantic_query_vector, semantic_document_vectors

INDEX_PATH = INDEX_DIR / "documents.faiss"
META_PATH = INDEX_DIR / "meta.json"

class LocalRAG:
    def __init__(self):
        self.index = None
        self.meta = []
        self._load()

    def _load(self):
        if INDEX_PATH.exists() and META_PATH.exists():
            self.index = faiss.read_index(str(INDEX_PATH))
            self.meta = json.loads(META_PATH.read_text(encoding="utf-8"))

    def _save(self):
        if self.index is not None:
            faiss.write_index(self.index, str(INDEX_PATH))
            META_PATH.write_text(json.dumps(self.meta, ensure_ascii=False), encoding="utf-8")

    @staticmethod
    def chunk(text, size=850, overlap=120):
        text = " ".join(text.split())
        chunks, start = [], 0
        while start < len(text):
            piece = text[start:start + size]
            if piece.strip():
                chunks.append(piece)
            start += size - overlap
        return chunks

    def add_document(self, name, text, user_id: int | None = None):
        chunks = self.chunk(text)
        if not chunks:
            return 0
        vectors = np.asarray(semantic_document_vectors(chunks), dtype="float32")
        faiss.normalize_L2(vectors)
        dim = vectors.shape[1]
        if self.index is None:
            self.index = faiss.IndexFlatIP(dim)
        if self.index.d != dim:
            raise ValueError("Embedding dimension changed. Remove the old index before changing embedding models.")
        start_id = len(self.meta)
        self.index.add(vectors)
        with connect() as c:
            for i, chunk in enumerate(chunks):
                chunk_id = f"{name}:{start_id+i}"
                c.execute("INSERT OR IGNORE INTO documents(user_id, name, chunk_id, content) VALUES(?,?,?,?)",
                          (user_id, name, chunk_id, chunk))
                self.meta.append({"name": name, "chunk_id": chunk_id, "user_id": user_id})
        self._save()
        return len(chunks)

    def retrieve(self, query, top_k=None, user_id: int | None = None):
        if self.index is None or self.index.ntotal == 0:
            return []
        k = min(top_k or TOP_K, self.index.ntotal)
        q = np.asarray([semantic_query_vector(query)], dtype="float32")
        faiss.normalize_L2(q)
        search_k = min(self.index.ntotal, max(k * 5, 20))
        scores, ids = self.index.search(q, search_k)
        results = []
        with connect() as c:
            for score, idx in zip(scores[0], ids[0]):
                if idx < 0 or idx >= len(self.meta):
                    continue
                meta = self.meta[idx]
                if user_id is not None and meta.get("user_id") is not None and meta.get("user_id") != user_id:
                    continue
                if user_id is not None:
                    row = c.execute("SELECT content FROM documents WHERE chunk_id=? AND user_id=?",
                                    (meta["chunk_id"], user_id)).fetchone()
                else:
                    row = c.execute("SELECT content FROM documents WHERE chunk_id=?",
                                    (meta["chunk_id"],)).fetchone()
                if row:
                    results.append({"source": meta["name"], "content": row["content"],
                                    "score": float(score)})
                    if len(results) >= (top_k or TOP_K):
                        break
        return results

    def adaptive_retrieve(self, query, complexity, user_id: int | None = None):
        k = 6 if complexity["score"] >= 0.45 else 3
        results = self.retrieve(query, k, user_id=user_id)
        relevant = [r for r in results if r["score"] >= 0.25]
        return {"results": relevant, "requested_k": k,
                "retrieved": len(results), "accepted": len(relevant),
                "needs_more_context": len(relevant) < 2 and complexity["score"] >= 0.35}

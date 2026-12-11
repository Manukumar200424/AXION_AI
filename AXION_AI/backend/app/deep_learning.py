from .llm import embed

def semantic_query_vector(query: str):
    # Transformer-based neural embedding via Ollama's local embedding API.
    return embed(["search_query: " + query])[0]

def semantic_document_vectors(chunks: list[str]):
    return embed(["search_document: " + chunk for chunk in chunks])

def query_complexity(query: str) -> dict:
    words = len(query.split())
    multi_step = any(x in query.lower() for x in [
        "compare", "analyze", "research", "step by step", "plan",
        "summarize", "evaluate", "across", "and then"
    ])
    score = min(1.0, (words / 35.0) * 0.45 + (0.45 if multi_step else 0.0))
    return {"word_count": words, "multi_step": multi_step, "score": round(score, 2)}

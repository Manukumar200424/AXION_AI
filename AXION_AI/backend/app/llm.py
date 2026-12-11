import requests
from .config import OLLAMA_BASE_URL, OLLAMA_CHAT_MODEL, OLLAMA_EMBED_MODEL

class OllamaError(RuntimeError):
    pass

def chat(messages, temperature=0.25):
    try:
        response = requests.post(
            f"{OLLAMA_BASE_URL}/api/chat",
            json={"model": OLLAMA_CHAT_MODEL, "messages": messages,
                  "stream": False, "options": {"temperature": temperature},
                  "keep_alive": "0"},
            timeout=240,
        )
        response.raise_for_status()
        return response.json()["message"]["content"]
    except requests.RequestException as exc:
        raise OllamaError(
            "Cannot reach Ollama. Start Ollama and pull the configured model. "
            f"Details: {exc}"
        ) from exc

def embed(texts):
    try:
        response = requests.post(
            f"{OLLAMA_BASE_URL}/api/embed",
            json={"model": OLLAMA_EMBED_MODEL, "input": texts,
                  "keep_alive": "0"},
            timeout=240,
        )
        response.raise_for_status()
        return response.json()["embeddings"]
    except requests.RequestException as exc:
        raise OllamaError(
            "Embedding model unavailable. Run: ollama pull nomic-embed-text. "
            f"Details: {exc}"
        ) from exc

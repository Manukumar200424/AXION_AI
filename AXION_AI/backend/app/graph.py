from typing import TypedDict, Any
from langgraph.graph import StateGraph, END
from .llm import chat
from .rag import LocalRAG
from .deep_learning import query_complexity
from .tools import safe_calculate

rag = LocalRAG()

class AxionState(TypedDict, total=False):
    query: str
    history: list
    memory: list
    user_id: int
    plan: str
    complexity: dict
    retrieved: list
    rag_stats: dict
    answer: str
    trace: list
    mode: str

def planner(state: AxionState):
    q = state["query"]
    complexity = query_complexity(q)
    plan = "Answer directly" if complexity["score"] < 0.25 else (
        "Break down the request, retrieve relevant knowledge, synthesize and verify."
    )
    return {"complexity": complexity, "plan": plan,
            "trace": state.get("trace", []) + ["Planner: assessed query complexity and selected workflow."]}

def retrieval(state: AxionState):
    q = state["query"]
    user_id = state.get("user_id")
    result = rag.adaptive_retrieve(q, state["complexity"], user_id=user_id)
    trace = state.get("trace", []) + [
        f"RAG Agent: adaptive retrieval requested k={result['requested_k']}; "
        f"accepted {result['accepted']} evidence chunks."
    ]
    return {"retrieved": result["results"], "rag_stats": result, "trace": trace}

def specialist(state: AxionState):
    q = state["query"]
    docs = state.get("retrieved", [])
    context = "\n\n".join(
        f"[Source: {d['source']} | similarity: {d['score']:.3f}]\n{d['content']}"
        for d in docs
    ) or "No relevant uploaded-document evidence was found."
    history = state.get("history", [])[-8:]
    memory = state.get("memory", [])
    messages = [
        {"role": "system", "content":
         "You are AXION AI, a helpful local AI assistant. Be clear and honest. "
         "Do not invent sources. If document evidence is absent, say so. "
         "When using retrieved evidence, cite it as [Source: filename]. "
         "You may use the calculator result supplied by the system. "
         f"\nLong-term user memories (only use when relevant): {memory}\n"
         f"\nRetrieved knowledge:\n{context}"},
        *history,
        {"role": "user", "content": q},
    ]
    answer = chat(messages)
    return {"answer": answer,
            "trace": state.get("trace", []) + ["Specialist Agent: generated a response using conversation context and available evidence."]}

def verifier(state: AxionState):
    answer = state.get("answer", "")
    docs = state.get("retrieved", [])
    if docs:
        prompt = (
            "Review this assistant answer for unsupported claims relative to the supplied evidence. "
            "Do not rewrite correct general knowledge. If it makes claims attributed to documents "
            "that the evidence does not support, add a short caution at the end. "
            "Return the answer, preserving its meaning.\n\n"
            f"Evidence:\n{docs}\n\nAnswer:\n{answer}"
        )
        checked = chat([{"role": "user", "content": prompt}], temperature=0.1)
    else:
        checked = answer
    return {"answer": checked,
            "trace": state.get("trace", []) + ["Verifier Agent: completed evidence-aware response review."]}

def build_graph():
    g = StateGraph(AxionState)
    g.add_node("planner", planner)
    g.add_node("retrieval", retrieval)
    g.add_node("specialist", specialist)
    g.add_node("verifier", verifier)
    g.set_entry_point("planner")
    g.add_edge("planner", "retrieval")
    g.add_edge("retrieval", "specialist")
    g.add_edge("specialist", "verifier")
    g.add_edge("verifier", END)
    return g.compile()

workflow = build_graph()

def run_axion(query, history=None, memory=None, user_id=None):
    q = query.strip()
    if q.lower().startswith("/calc "):
        value = safe_calculate(q[6:])
        return {"answer": f"Result: {value}", "trace": ["Calculator tool: safely evaluated arithmetic."],
                "sources": [], "rag_stats": {}}
    result = workflow.invoke({
        "query": q, "history": history or [], "memory": memory or [],
        "user_id": user_id, "trace": [], "mode": "chat"
    })
    return {"answer": result["answer"], "trace": result.get("trace", []),
            "sources": result.get("retrieved", []),
            "rag_stats": result.get("rag_stats", {})}

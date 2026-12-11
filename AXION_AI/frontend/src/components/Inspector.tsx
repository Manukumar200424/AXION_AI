import { Activity, Sparkles, BookOpen, Settings } from 'lucide-react'
import { RetrievedSource } from '../types'

interface InspectorProps {
  trace: string[]
  sources: RetrievedSource[]
}

export default function Inspector({ trace, sources }: InspectorProps) {
  return (
    <aside className="inspector">
      <div className="inspector-title">
        <Activity size={17} />
        <b>Execution Monitor</b>
      </div>

      <div className="monitor-card">
        <span className="eyebrow">RUNTIME</span>
        <b>LOCAL INFERENCE</b>
        <small>Ollama · Qwen 2.5 3B</small>
      </div>

      <div className="inspector-title section">
        <Sparkles size={16} />
        <b>Agent Activity Trace</b>
      </div>

      {trace.length === 0 ? (
        <p className="muted">Agent execution steps will appear here as AXION analyzes and generates answers.</p>
      ) : (
        <div className="trace-list">
          {trace.map((t, i) => (
            <div className="trace-item" key={i}>
              <span className="trace-step">{String(i + 1).padStart(2, '0')}</span>
              <span className="trace-text">{t}</span>
            </div>
          ))}
        </div>
      )}

      <div className="inspector-title section">
        <BookOpen size={16} />
        <b>Retrieved Document Evidence</b>
      </div>

      {sources.length === 0 ? (
        <p className="muted">No uploaded documents were retrieved for the current response.</p>
      ) : (
        <div className="sources-list">
          {sources.map((s, i) => (
            <div className="source-card" key={i}>
              <div className="source-head">
                <b className="source-name">{s.source}</b>
                <small className="source-similarity">{(s.score * 100).toFixed(1)}% match</small>
              </div>
              <p className="source-excerpt">{s.content.slice(0, 180)}…</p>
            </div>
          ))}
        </div>
      )}

      <div className="inspector-footer">
        <Settings size={14} />
        <span>AXION AI • MULTI-AGENT RAG</span>
      </div>
    </aside>
  )
}

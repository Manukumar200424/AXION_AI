import { useState, FormEvent } from 'react'
import { Brain, Plus, Trash2, ShieldCheck, Check } from 'lucide-react'
import { MemoryItem } from '../types'

interface MemoryViewProps {
  memories: MemoryItem[]
  onAddMemory: (fact: string) => Promise<void>
  onDeleteMemory: (id: number) => Promise<void>
}

export default function MemoryView({ memories, onAddMemory, onDeleteMemory }: MemoryViewProps) {
  const [showAddForm, setShowAddForm] = useState(false)
  const [newFact, setNewFact] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!newFact.trim() || saving) return
    setSaving(true)
    try {
      await onAddMemory(newFact.trim())
      setNewFact('')
      setShowAddForm(false)
    } finally {
      setSaving(false)
    }
  }

  function formatDate(dateStr?: string) {
    if (!dateStr) return ''
    try {
      return new Date(dateStr).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
    } catch {
      return ''
    }
  }

  return (
    <div className="panel-container">
      <div className="panel-header">
        <div>
          <h2>Long-Term Personal Memory</h2>
          <p>
            AXION injects these approved facts into conversations to understand your preferences, background, and work context.
          </p>
        </div>
        <button className="primary-action-btn" onClick={() => setShowAddForm(true)}>
          <Plus size={16} />
          <span>Add Fact</span>
        </button>
      </div>

      <div className="knowledge-features-row">
        <div className="feature-pill">
          <Brain size={15} />
          <span>Persistent Context</span>
        </div>
        <div className="feature-pill">
          <ShieldCheck size={15} />
          <span>User-Approved Memories Only</span>
        </div>
      </div>

      {showAddForm && (
        <form onSubmit={handleSubmit} className="add-memory-card">
          <h4>Remember a new fact</h4>
          <p>Examples: "I prefer Python over JavaScript", "My project deadline is next Friday", "Call me Alex"</p>
          <textarea
            placeholder="Type a fact AXION should remember about you…"
            value={newFact}
            onChange={(e) => setNewFact(e.target.value)}
            rows={3}
            autoFocus
            required
          />
          <div className="form-actions-row">
            <button
              type="button"
              className="secondary-action-btn small"
              onClick={() => {
                setShowAddForm(false)
                setNewFact('')
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="primary-action-btn small"
              disabled={saving || !newFact.trim()}
            >
              <Check size={14} />
              <span>{saving ? 'Saving…' : 'Save Memory'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="panel-content">
        {memories.length === 0 ? (
          <div className="empty-panel-state">
            <Brain size={44} className="empty-icon" />
            <b>No saved memories yet</b>
            <p>Click "Add Fact" above to give AXION personal background or preferences.</p>
          </div>
        ) : (
          <div className="memories-list">
            {memories.map((m) => (
              <div className="memory-card" key={m.id}>
                <div className="memory-bullet">
                  <Brain size={16} />
                </div>
                <div className="memory-info">
                  <p className="memory-text">{m.fact}</p>
                  <span className="memory-date">Saved on {formatDate(m.created_at)}</span>
                </div>
                <button
                  className="memory-delete-btn"
                  onClick={() => onDeleteMemory(m.id)}
                  title="Forget this memory"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

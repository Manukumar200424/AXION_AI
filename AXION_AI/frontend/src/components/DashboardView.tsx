import {
  MessageSquare,
  BookOpen,
  Brain,
  Layers,
  Plus,
  ArrowRight,
  Settings,
  Sparkles,
  Clock,
  ShieldCheck,
} from 'lucide-react'
import { User, DashboardStats, ConversationSummary } from '../types'

interface DashboardViewProps {
  user: User
  stats: DashboardStats | null
  loading: boolean
  onNewChat: () => void
  onSelectConversation: (id: string) => void
  onNavigateTab: (tab: 'chat' | 'knowledge' | 'memory') => void
  onOpenSettings: () => void
}

export default function DashboardView({
  user,
  stats,
  loading,
  onNewChat,
  onSelectConversation,
  onNavigateTab,
  onOpenSettings,
}: DashboardViewProps) {
  function formatDate(dateStr?: string) {
    if (!dateStr) return 'Recently'
    try {
      const d = new Date(dateStr)
      return d.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    } catch {
      return 'Recently'
    }
  }

  return (
    <div className="dashboard-container">
      {/* Welcome Banner */}
      <div className="dashboard-welcome-banner">
        <div className="banner-content">
          <div className="banner-badge">
            <Sparkles size={14} />
            <span>AI WORKSPACE DASHBOARD</span>
          </div>
          <h1>Welcome back, {user.name}!</h1>
          <p>
            Your private AI assistant is ready. AXION runs locally on your machine with Qwen 2.5,
            providing isolated chats, personal document retrieval, and persistent memory.
          </p>
          <div className="banner-actions">
            <button className="primary-action-btn" onClick={onNewChat}>
              <Plus size={16} />
              <span>Start New Conversation</span>
            </button>
            <button className="secondary-action-btn" onClick={() => onNavigateTab('knowledge')}>
              <BookOpen size={16} />
              <span>Browse Knowledge Base</span>
            </button>
          </div>
        </div>
        <div className="banner-illustration">
          <Brain size={120} className="glow-icon" />
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="stats-grid">
        <div className="stat-card" onClick={() => onNavigateTab('chat')}>
          <div className="stat-icon-wrap convs">
            <MessageSquare size={22} />
          </div>
          <div className="stat-data">
            <span className="stat-value">{stats ? stats.total_conversations : '…'}</span>
            <span className="stat-label">Total Conversations</span>
          </div>
        </div>

        <div className="stat-card" onClick={() => onNavigateTab('chat')}>
          <div className="stat-icon-wrap msgs">
            <Layers size={22} />
          </div>
          <div className="stat-data">
            <span className="stat-value">{stats ? stats.total_messages : '…'}</span>
            <span className="stat-label">Total Messages</span>
          </div>
        </div>

        <div className="stat-card" onClick={() => onNavigateTab('knowledge')}>
          <div className="stat-icon-wrap docs">
            <BookOpen size={22} />
          </div>
          <div className="stat-data">
            <span className="stat-value">{stats ? stats.total_documents : '…'}</span>
            <span className="stat-label">Indexed Documents</span>
          </div>
        </div>

        <div className="stat-card" onClick={() => onNavigateTab('memory')}>
          <div className="stat-icon-wrap mems">
            <Brain size={22} />
          </div>
          <div className="stat-data">
            <span className="stat-value">{stats ? stats.total_memories : '…'}</span>
            <span className="stat-label">Saved Facts & Memories</span>
          </div>
        </div>
      </div>

      {/* Dashboard Main Columns */}
      <div className="dashboard-columns">
        {/* Recent Conversations */}
        <div className="dashboard-card recent-chats-card">
          <div className="card-header">
            <div>
              <h3>Recent Conversations</h3>
              <p>Pick up where you left off</p>
            </div>
            <button className="text-action-btn" onClick={onNewChat}>
              <Plus size={14} /> New Chat
            </button>
          </div>

          <div className="recent-list">
            {!stats || stats.recent_conversations.length === 0 ? (
              <div className="recent-empty">
                <MessageSquare size={28} />
                <p>No recent conversations found</p>
                <button className="primary-action-btn small" onClick={onNewChat}>
                  Start your first chat
                </button>
              </div>
            ) : (
              stats.recent_conversations.map((c) => (
                <div
                  key={c.id}
                  className="recent-row"
                  onClick={() => onSelectConversation(c.id)}
                >
                  <div className="recent-row-icon">
                    <MessageSquare size={16} />
                  </div>
                  <div className="recent-row-info">
                    <span className="recent-row-title">{c.title}</span>
                    <span className="recent-row-date">
                      <Clock size={12} />
                      {formatDate(c.updated_at || c.created_at)}
                    </span>
                  </div>
                  <button className="resume-btn" title="Open Conversation">
                    <span>Resume</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Shortcuts & Security Card */}
        <div className="dashboard-card shortcuts-card">
          <div className="card-header">
            <div>
              <h3>Workspace Shortcuts</h3>
              <p>Quick access to all features</p>
            </div>
          </div>

          <div className="shortcuts-list">
            <div className="shortcut-item" onClick={() => onNavigateTab('knowledge')}>
              <div className="shortcut-icon docs">
                <BookOpen size={18} />
              </div>
              <div className="shortcut-info">
                <b>Knowledge Base</b>
                <span>Upload PDF, DOCX, TXT files for adaptive RAG</span>
              </div>
              <ArrowRight size={16} className="shortcut-arrow" />
            </div>

            <div className="shortcut-item" onClick={() => onNavigateTab('memory')}>
              <div className="shortcut-icon mems">
                <Brain size={18} />
              </div>
              <div className="shortcut-info">
                <b>Memory Center</b>
                <span>Review and manage long-term personal facts</span>
              </div>
              <ArrowRight size={16} className="shortcut-arrow" />
            </div>

            <div className="shortcut-item" onClick={onOpenSettings}>
              <div className="shortcut-icon settings">
                <Settings size={18} />
              </div>
              <div className="shortcut-info">
                <b>Account & Security Settings</b>
                <span>Update profile, change password, data privacy</span>
              </div>
              <ArrowRight size={16} className="shortcut-arrow" />
            </div>

            <div className="privacy-pill">
              <ShieldCheck size={16} />
              <span>Zero-cloud telemetry. All data is isolated in your local SQLite store.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

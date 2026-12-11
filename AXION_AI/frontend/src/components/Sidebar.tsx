import { useState } from 'react'
import {
  Brain,
  Plus,
  Bot,
  LayoutDashboard,
  BookOpen,
  Search,
  MessageSquare,
  Edit2,
  Trash2,
  Check,
  X,
  LogOut,
  Settings,
  Sun,
  Moon,
  ChevronDown,
} from 'lucide-react'
import { User, ConversationSummary } from '../types'

interface SidebarProps {
  user: User
  conversations: ConversationSummary[]
  activeConversationId?: string
  activeTab: 'chat' | 'dashboard' | 'knowledge' | 'memory'
  documentCount: number
  memoryCount: number
  healthStatus: string
  theme: 'dark' | 'light'
  onSelectTab: (tab: 'chat' | 'dashboard' | 'knowledge' | 'memory') => void
  onSelectConversation: (id: string) => void
  onNewChat: () => void
  onRenameConversation: (id: string, newTitle: string) => Promise<void>
  onDeleteConversation: (id: string) => Promise<void>
  onOpenSettings: () => void
  onToggleTheme: () => void
  onLogout: () => void
}

export default function Sidebar({
  user,
  conversations,
  activeConversationId,
  activeTab,
  documentCount,
  memoryCount,
  healthStatus,
  theme,
  onSelectTab,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  onOpenSettings,
  onToggleTheme,
  onLogout,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [showProfileMenu, setShowProfileMenu] = useState(false)

  // Filter conversations based on search
  const filteredConversations = conversations.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase().trim())
  )

  function startEditing(conv: ConversationSummary, e: React.MouseEvent) {
    e.stopPropagation()
    setEditingId(conv.id)
    setEditTitle(conv.title)
  }

  async function saveEditing(id: string, e: React.MouseEvent | React.FormEvent) {
    e.stopPropagation()
    if (editTitle.trim()) {
      await onRenameConversation(id, editTitle.trim())
    }
    setEditingId(null)
  }

  function cancelEditing(e: React.MouseEvent) {
    e.stopPropagation()
    setEditingId(null)
  }

  function handleDelete(id: string, e: React.MouseEvent) {
    e.stopPropagation()
    if (window.confirm('Are you sure you want to delete this conversation?')) {
      onDeleteConversation(id)
    }
  }

  function formatDate(dateStr?: string) {
    if (!dateStr) return ''
    try {
      const d = new Date(dateStr)
      const now = new Date()
      const diffMs = now.getTime() - d.getTime()
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
      if (diffDays === 0) {
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
      if (diffDays === 1) return 'Yesterday'
      if (diffDays < 7) return `${diffDays}d ago`
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' })
    } catch {
      return ''
    }
  }

  return (
    <aside className="sidebar">
      {/* Brand */}
      <div className="brand" onClick={() => onSelectTab('chat')}>
        <div className="brand-icon">
          <Brain size={22} />
        </div>
        <div className="brand-text">
          <b>AXION</b>
          <small>AI ASSISTANT</small>
        </div>
      </div>

      {/* New Chat Button */}
      <button className="new-chat-btn" onClick={onNewChat}>
        <Plus size={18} />
        <span>New Chat</span>
      </button>

      {/* Main Workspace Navigation */}
      <div className="sidebar-section-title">WORKSPACE</div>
      <nav className="sidebar-nav">
        <button
          className={`nav-btn ${activeTab === 'chat' ? 'active' : ''}`}
          onClick={() => onSelectTab('chat')}
        >
          <Bot size={17} />
          <span>AI Assistant</span>
        </button>
        <button
          className={`nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => onSelectTab('dashboard')}
        >
          <LayoutDashboard size={17} />
          <span>Dashboard</span>
        </button>
        <button
          className={`nav-btn ${activeTab === 'knowledge' ? 'active' : ''}`}
          onClick={() => onSelectTab('knowledge')}
        >
          <BookOpen size={17} />
          <span>Knowledge Base</span>
          <span className="badge">{documentCount}</span>
        </button>
        <button
          className={`nav-btn ${activeTab === 'memory' ? 'active' : ''}`}
          onClick={() => onSelectTab('memory')}
        >
          <Brain size={17} />
          <span>Memory Center</span>
          <span className="badge">{memoryCount}</span>
        </button>
      </nav>

      {/* Conversations Section with Search */}
      <div className="conversations-header">
        <span className="sidebar-section-title">CHATS ({conversations.length})</span>
      </div>

      <div className="search-box">
        <Search size={14} className="search-icon" />
        <input
          type="text"
          placeholder="Search chats…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button className="clear-search-btn" onClick={() => setSearchQuery('')}>
            <X size={12} />
          </button>
        )}
      </div>

      <div className="conversations-list">
        {filteredConversations.length === 0 ? (
          <div className="conversations-empty">
            <MessageSquare size={16} />
            <span>{searchQuery ? 'No matching chats' : 'No saved chats yet'}</span>
          </div>
        ) : (
          filteredConversations.map((c) => {
            const isActive = activeTab === 'chat' && activeConversationId === c.id
            const isEditing = editingId === c.id

            return (
              <div
                key={c.id}
                className={`conversation-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  if (!isEditing) onSelectConversation(c.id)
                }}
              >
                <MessageSquare size={15} className="item-icon" />

                {isEditing ? (
                  <div className="inline-edit-wrap" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEditing(c.id, e)
                        if (e.key === 'Escape') cancelEditing(e as any)
                      }}
                      autoFocus
                    />
                    <button onClick={(e) => saveEditing(c.id, e)} title="Save title">
                      <Check size={14} />
                    </button>
                    <button onClick={cancelEditing} title="Cancel">
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="conv-info">
                      <span className="conv-title">{c.title}</span>
                      <span className="conv-date">{formatDate(c.updated_at || c.created_at)}</span>
                    </div>

                    <div className="conv-actions">
                      <button
                        className="action-btn"
                        onClick={(e) => startEditing(c, e)}
                        title="Rename conversation"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        className="action-btn delete"
                        onClick={(e) => handleDelete(c.id, e)}
                        title="Delete conversation"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Sidebar Footer with Profile & Health */}
      <div className="sidebar-footer">
        <div className="engine-status">
          <span className="status-dot" />
          <span className="status-text">{healthStatus}</span>
        </div>

        <div className="user-profile-widget">
          <div
            className="user-profile-row"
            onClick={() => setShowProfileMenu(!showProfileMenu)}
          >
            <div className="user-avatar">{user.name.charAt(0).toUpperCase()}</div>
            <div className="user-meta">
              <span className="user-name">{user.name}</span>
              <span className="user-email">{user.email}</span>
            </div>
            <ChevronDown size={15} className={`menu-chevron ${showProfileMenu ? 'open' : ''}`} />
          </div>

          {showProfileMenu && (
            <div className="profile-dropdown-menu">
              <button
                className="dropdown-item"
                onClick={() => {
                  setShowProfileMenu(false)
                  onOpenSettings()
                }}
              >
                <Settings size={15} />
                <span>Profile & Settings</span>
              </button>
              <button
                className="dropdown-item"
                onClick={() => {
                  onToggleTheme()
                }}
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </button>
              <div className="dropdown-divider" />
              <button
                className="dropdown-item danger"
                onClick={() => {
                  setShowProfileMenu(false)
                  onLogout()
                }}
              >
                <LogOut size={15} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}

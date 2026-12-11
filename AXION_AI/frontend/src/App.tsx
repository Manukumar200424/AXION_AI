import { useEffect, useState, useCallback } from 'react'
import {
  User,
  ConversationSummary,
  ChatMessage,
  RetrievedSource,
  DocumentItem,
  MemoryItem,
  DashboardStats,
} from './types'
import {
  getStoredUser,
  getStoredToken,
  setStoredUser,
  logoutUser,
  checkHealth,
  fetchDashboardStats,
  fetchConversations,
  fetchConversation,
  renameConversation,
  deleteConversation,
  sendChatMessage,
  uploadDocumentFile,
  fetchDocuments,
  deleteDocument,
  fetchMemories,
  createMemory,
  removeMemory,
} from './api'
import AuthView from './components/AuthView'
import Sidebar from './components/Sidebar'
import DashboardView from './components/DashboardView'
import ChatView from './components/ChatView'
import KnowledgeView from './components/KnowledgeView'
import MemoryView from './components/MemoryView'
import Inspector from './components/Inspector'
import SettingsModal from './components/SettingsModal'

export default function App() {
  // Auth state
  const [user, setUser] = useState<User | null>(getStoredUser())
  const [token, setToken] = useState<string | null>(getStoredToken())

  // Navigation tab
  const [activeTab, setActiveTab] = useState<'chat' | 'dashboard' | 'knowledge' | 'memory'>('chat')
  const [showSettings, setShowSettings] = useState(false)

  // Theme state
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('axion_theme') as 'dark' | 'light') || 'dark'
  })

  // System & Workspace data
  const [health, setHealth] = useState('Checking local API…')
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [memories, setMemories] = useState<MemoryItem[]>([])

  // Active chat state
  const [activeConversationId, setActiveConversationId] = useState<string | undefined>()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [busy, setBusy] = useState(false)
  const [uploadingDoc, setUploadingDoc] = useState(false)
  const [trace, setTrace] = useState<string[]>([])
  const [sources, setSources] = useState<RetrievedSource[]>([])

  // Toggle theme
  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    localStorage.setItem('axion_theme', next)
  }

  // Handle auth sync
  useEffect(() => {
    function handleAuthChanged() {
      setUser(getStoredUser())
      setToken(getStoredToken())
    }
    window.addEventListener('axion_auth_changed', handleAuthChanged)
    return () => window.removeEventListener('axion_auth_changed', handleAuthChanged)
  }, [])

  // Refresh all workspace data
  const refreshWorkspace = useCallback(async () => {
    if (!token) return

    try {
      const [h, s, c, d, m] = await Promise.allSettled([
        checkHealth(),
        fetchDashboardStats(),
        fetchConversations(),
        fetchDocuments(),
        fetchMemories(),
      ])

      if (h.status === 'fulfilled') setHealth('Local engine connected')
      else setHealth('Backend offline')

      if (s.status === 'fulfilled') setStats(s.value)
      if (c.status === 'fulfilled') setConversations(c.value)
      if (d.status === 'fulfilled') setDocuments(d.value)
      if (m.status === 'fulfilled') setMemories(m.value)
    } catch {
      setHealth('Backend offline')
    }
  }, [token])

  useEffect(() => {
    if (token) {
      refreshWorkspace()
    }
  }, [token, refreshWorkspace])

  // Select and restore a conversation
  async function selectConversation(id: string) {
    setActiveConversationId(id)
    setActiveTab('chat')
    setBusy(true)
    setTrace([])
    setSources([])
    try {
      const data = await fetchConversation(id)
      setMessages(data.messages || [])
    } catch (err: any) {
      alert(`Could not load conversation: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  // New Chat
  function handleNewChat() {
    setActiveConversationId(undefined)
    setMessages([])
    setTrace([])
    setSources([])
    setActiveTab('chat')
  }

  // Send message
  async function handleSendMessage(text: string) {
    if (!text.trim() || busy) return
    const userText = text.trim()
    const nowIso = new Date().toISOString()

    setMessages((prev) => [...prev, { role: 'user', content: userText, created_at: nowIso }])
    setBusy(true)
    setTrace([])
    setSources([])

    try {
      const data = await sendChatMessage(userText, activeConversationId)
      setActiveConversationId(data.conversation_id)
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.answer, created_at: new Date().toISOString() },
      ])
      setTrace(data.trace || [])
      setSources(data.sources || [])
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `AXION error: ${err.message}. Please check that Ollama and the backend are running.`,
          created_at: new Date().toISOString(),
        },
      ])
    } finally {
      setBusy(false)
      refreshWorkspace()
    }
  }

  // Upload document
  async function handleUploadFile(file: File) {
    if (!file) return
    setUploadingDoc(true)
    try {
      const res = await uploadDocumentFile(file)
      alert(`${res.message} ${res.chunks_indexed} chunks indexed.`)
      await refreshWorkspace()
    } catch (err: any) {
      alert(`Upload failed: ${err.message}`)
    } finally {
      setUploadingDoc(false)
    }
  }

  // Rename conversation
  async function handleRenameConversation(id: string, newTitle: string) {
    try {
      await renameConversation(id, newTitle)
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
      )
    } catch (err: any) {
      alert(`Failed to rename: ${err.message}`)
    }
  }

  // Delete conversation
  async function handleDeleteConversation(id: string) {
    try {
      await deleteConversation(id)
      setConversations((prev) => prev.filter((c) => c.id !== id))
      if (activeConversationId === id) {
        handleNewChat()
      }
      refreshWorkspace()
    } catch (err: any) {
      alert(`Failed to delete conversation: ${err.message}`)
    }
  }

  // Add memory
  async function handleAddMemory(fact: string) {
    try {
      await createMemory(fact)
      await refreshWorkspace()
    } catch (err: any) {
      alert(`Failed to save memory: ${err.message}`)
    }
  }

  // Delete memory
  async function handleDeleteMemory(id: number) {
    try {
      await removeMemory(id)
      setMemories((prev) => prev.filter((m) => m.id !== id))
      refreshWorkspace()
    } catch (err: any) {
      alert(`Failed to delete memory: ${err.message}`)
    }
  }

  // Delete document
  async function handleDeleteDocument(name: string) {
    try {
      await deleteDocument(name)
      setDocuments((prev) => prev.filter((d) => d.name !== name))
      refreshWorkspace()
    } catch (err: any) {
      alert(`Failed to remove document: ${err.message}`)
    }
  }

  // If not logged in, show AuthView
  if (!user || !token) {
    return (
      <div className={`theme-${theme}`}>
        <AuthView
          onAuthSuccess={(u) => {
            setUser(u)
            setToken(getStoredToken())
            setActiveTab('dashboard')
          }}
        />
      </div>
    )
  }

  const currentConv = conversations.find((c) => c.id === activeConversationId)

  return (
    <div className={`shell-layout theme-${theme}`} data-theme={theme}>
      {/* ChatGPT-Style Left Sidebar */}
      <Sidebar
        user={user}
        conversations={conversations}
        activeConversationId={activeConversationId}
        activeTab={activeTab}
        documentCount={documents.length}
        memoryCount={memories.length}
        healthStatus={health}
        theme={theme}
        onSelectTab={(tab) => setActiveTab(tab)}
        onSelectConversation={selectConversation}
        onNewChat={handleNewChat}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onOpenSettings={() => setShowSettings(true)}
        onToggleTheme={toggleTheme}
        onLogout={logoutUser}
      />

      {/* Main Work Area */}
      <main className="main-content">
        {activeTab === 'dashboard' && (
          <DashboardView
            user={user}
            stats={stats}
            loading={false}
            onNewChat={handleNewChat}
            onSelectConversation={selectConversation}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenSettings={() => setShowSettings(true)}
          />
        )}

        {activeTab === 'chat' && (
          <ChatView
            messages={messages}
            busy={busy}
            conversation={currentConv}
            onSendMessage={handleSendMessage}
            onUploadFile={handleUploadFile}
            onNewChat={handleNewChat}
          />
        )}

        {activeTab === 'knowledge' && (
          <KnowledgeView
            documents={documents}
            uploading={uploadingDoc}
            onUploadFile={handleUploadFile}
            onDeleteDocument={handleDeleteDocument}
          />
        )}

        {activeTab === 'memory' && (
          <MemoryView
            memories={memories}
            onAddMemory={handleAddMemory}
            onDeleteMemory={handleDeleteMemory}
          />
        )}
      </main>

      {/* Right-Side Execution Monitor & RAG Sources */}
      <Inspector trace={trace} sources={sources} />

      {/* Profile & Settings Modal */}
      {showSettings && (
        <SettingsModal
          user={user}
          onClose={() => setShowSettings(false)}
          onUserUpdated={(updated) => {
            setUser(updated)
            setStoredUser(updated)
          }}
          onAccountDeleted={() => {
            setShowSettings(false)
            logoutUser()
          }}
        />
      )}
    </div>
  )
}

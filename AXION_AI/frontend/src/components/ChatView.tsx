import { useState, useRef, useEffect } from 'react'
import {
  Bot,
  User as UserIcon,
  Send,
  Paperclip,
  Sparkles,
  Copy,
  Check,
  Download,
  FileText,
  FileDown,
  Clock,
  Plus,
} from 'lucide-react'
import { ChatMessage, ConversationSummary } from '../types'

interface ChatViewProps {
  messages: ChatMessage[]
  busy: boolean
  conversation?: ConversationSummary | null
  onSendMessage: (text: string) => void
  onUploadFile: (file: File) => void
  onNewChat: () => void
}

export default function ChatView({
  messages,
  busy,
  conversation,
  onSendMessage,
  onUploadFile,
  onNewChat,
}: ChatViewProps) {
  const [input, setInput] = useState('')
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const [showExportMenu, setShowExportMenu] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy])

  function handleSend() {
    if (!input.trim() || busy) return
    const text = input.trim()
    setInput('')
    onSendMessage(text)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  async function copyToClipboard(text: string, index: number) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
    } catch {
      // Fallback
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
    }
  }

  function exportAsTxt() {
    if (messages.length === 0) return
    const title = conversation?.title || 'AXION_Conversation'
    let content = `AXION AI - Conversation Export\n`
    content += `Title: ${title}\n`
    content += `Date: ${new Date().toLocaleString()}\n`
    content += `--------------------------------------------------------\n\n`

    messages.forEach((m) => {
      const sender = m.role === 'assistant' ? 'AXION AI' : 'YOU'
      const time = m.created_at ? ` [${new Date(m.created_at).toLocaleTimeString()}]` : ''
      content += `${sender}${time}:\n${m.content}\n\n`
    })

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title.replace(/[^a-zA-Z0-9_-]/g, '_')}.txt`
    a.click()
    URL.revokeObjectURL(url)
    setShowExportMenu(false)
  }

  function exportAsPdf() {
    if (messages.length === 0) return
    const title = conversation?.title || 'AXION_Conversation'
    const printWindow = window.open('', '_blank')
    if (!printWindow) return

    let html = `<!DOCTYPE html>
<html>
<head>
  <title>${title} - AXION AI</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; padding: 40px; color: #222; }
    h1 { color: #5345d0; font-size: 24px; border-bottom: 2px solid #eee; padding-bottom: 12px; }
    .meta { color: #888; font-size: 13px; margin-bottom: 30px; }
    .msg { margin-bottom: 24px; padding: 14px 18px; border-radius: 8px; }
    .msg.user { background: #f0f4f8; }
    .msg.assistant { background: #f8f7ff; border: 1px solid #e8e5fa; }
    .sender { font-weight: bold; font-size: 12px; color: #555; margin-bottom: 6px; }
    .content { white-space: pre-wrap; line-height: 1.6; font-size: 14px; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <div class="meta">Exported from AXION AI • ${new Date().toLocaleString()}</div>
`

    messages.forEach((m) => {
      const sender = m.role === 'assistant' ? 'AXION AI' : 'USER'
      html += `<div class="msg ${m.role}">
        <div class="sender">${sender}</div>
        <div class="content">${m.content.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
      </div>`
    })

    html += `</body></html>`
    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => {
      printWindow.print()
      printWindow.close()
    }, 400)
    setShowExportMenu(false)
  }

  function formatTime(dateStr?: string) {
    if (!dateStr) return ''
    try {
      return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    } catch {
      return ''
    }
  }

  return (
    <div className="chat-view-container">
      {/* Chat Header */}
      <header className="chat-header">
        <div className="chat-header-title">
          <span className="eyebrow">CONVERSATION</span>
          <h2>{conversation ? conversation.title : 'New conversation'}</h2>
        </div>

        <div className="chat-header-actions">
          {messages.length > 0 && (
            <div className="export-dropdown-wrap">
              <button
                className="header-action-btn"
                onClick={() => setShowExportMenu(!showExportMenu)}
                title="Export Conversation"
              >
                <Download size={15} />
                <span>Export</span>
              </button>

              {showExportMenu && (
                <div className="export-menu">
                  <button onClick={exportAsTxt}>
                    <FileText size={15} />
                    <span>Download TXT</span>
                  </button>
                  <button onClick={exportAsPdf}>
                    <FileDown size={15} />
                    <span>Print / PDF</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="model-pill">
            <span className="status-dot green" />
            <span>Qwen 2.5 • Local</span>
          </div>
        </div>
      </header>

      {/* Message History Area */}
      <section className="chat-messages-area">
        {messages.length === 0 ? (
          <div className="welcome-screen">
            <div className="welcome-orb">
              <Sparkles size={32} />
            </div>
            <span className="welcome-eyebrow">YOUR LOCAL AI COMPANION</span>
            <h1>
              Think beyond.
              <br />
              <em>Build with AXION.</em>
            </h1>
            <p>
              Ask questions, explore ideas, analyze documents and delegate complex tasks to your personal AI assistant.
            </p>
            <div className="suggestions-grid">
              {[
                'Explain how RAG works with an example',
                'Help me plan an advanced AI project',
                'Analyze the advantages of multi-agent systems',
                '/calc 125 * 48',
              ].map((suggestion, i) => (
                <button
                  key={i}
                  className="suggestion-btn"
                  onClick={() => onSendMessage(suggestion)}
                >
                  <span>{suggestion}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="messages-stream">
            {messages.map((m, i) => (
              <div className={`message-row ${m.role}`} key={i}>
                <div className="message-avatar">
                  {m.role === 'assistant' ? <Bot size={18} /> : <UserIcon size={18} />}
                </div>
                <div className="message-body">
                  <div className="message-header-line">
                    <span className="sender-tag">{m.role === 'assistant' ? 'AXION AI' : 'YOU'}</span>
                    {m.created_at && (
                      <span className="timestamp-tag">
                        <Clock size={11} />
                        {formatTime(m.created_at)}
                      </span>
                    )}
                    {m.role === 'assistant' && (
                      <button
                        className="copy-btn"
                        onClick={() => copyToClipboard(m.content, i)}
                        title="Copy Response"
                      >
                        {copiedIndex === i ? (
                          <>
                            <Check size={13} className="check-icon" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={13} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <div className="message-content">{m.content}</div>
                </div>
              </div>
            ))}

            {busy && (
              <div className="message-row assistant thinking">
                <div className="message-avatar">
                  <Bot size={18} />
                </div>
                <div className="message-body">
                  <div className="message-header-line">
                    <span className="sender-tag">AXION IS THINKING</span>
                  </div>
                  <div className="thinking-indicator">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </section>

      {/* Chat Composer */}
      <div className="composer-container">
        <div className="composer-box">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message AXION… (Enter to send, Shift+Enter for newline)"
            rows={2}
          />
          <div className="composer-toolbar">
            <label className="composer-tool-btn" title="Upload document for RAG">
              <Paperclip size={18} />
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md"
                hidden
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    onUploadFile(e.target.files[0])
                    e.target.value = ''
                  }
                }}
              />
            </label>
            <span className="composer-note">Local AI · Your data stays on this device</span>
            <button
              className="send-action-btn"
              disabled={busy || !input.trim()}
              onClick={handleSend}
              title="Send Message"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
        <small className="ai-disclaimer">
          AXION can make mistakes. Verify important information and cited sources.
        </small>
      </div>
    </div>
  )
}

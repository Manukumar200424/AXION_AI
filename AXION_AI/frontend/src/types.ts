export interface User {
  id: number
  name: string
  email: string
  created_at: string
}

export interface ConversationSummary {
  id: string
  title: string
  created_at: string
  updated_at: string
}

export interface ChatMessage {
  id?: number
  role: 'user' | 'assistant'
  content: string
  created_at?: string
}

export interface RetrievedSource {
  source: string
  content: string
  score: number
}

export interface ChatResponse {
  conversation_id: string
  answer: string
  trace: string[]
  sources: RetrievedSource[]
  rag_stats: Record<string, unknown>
}

export interface DocumentItem {
  name: string
  chunks: number
  added: string
}

export interface MemoryItem {
  id: number
  fact: string
  created_at: string
}

export interface DashboardStats {
  user: User
  total_conversations: number
  total_messages: number
  total_documents: number
  total_memories: number
  recent_conversations: ConversationSummary[]
}

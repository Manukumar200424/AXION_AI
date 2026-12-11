import { User, ConversationSummary, ChatMessage, ChatResponse, DocumentItem, MemoryItem, DashboardStats } from './types'

export const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

export function getStoredToken(): string | null {
  return localStorage.getItem('axion_token')
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem('axion_token', token)
  } else {
    localStorage.removeItem('axion_token')
  }
}

export function getStoredUser(): User | null {
  const data = localStorage.getItem('axion_user')
  if (!data) return null
  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}

export function setStoredUser(user: User | null) {
  if (user) {
    localStorage.setItem('axion_user', JSON.stringify(user))
  } else {
    localStorage.removeItem('axion_user')
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken()
  const headers = new Headers(options.headers || {})
  
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  })

  if (response.status === 401) {
    // Unauthorized or token expired
    setStoredToken(null)
    setStoredUser(null)
    window.dispatchEvent(new Event('axion_auth_changed'))
    throw new Error('Your session has expired. Please log in again.')
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const errorMsg = data.detail || data.message || `Request failed with status ${response.status}`
    throw new Error(errorMsg)
  }

  return data as T
}

// Auth API
export async function registerUser(name: string, email: string, password: string, confirm_password: string) {
  return request<{ success: boolean; message: string; user: User }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, confirm_password }),
  })
}

export async function loginUser(email: string, password: string) {
  const data = await request<{ access_token: string; token_type: string; user: User }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  setStoredToken(data.access_token)
  setStoredUser(data.user)
  window.dispatchEvent(new Event('axion_auth_changed'))
  return data
}

export function logoutUser() {
  setStoredToken(null)
  setStoredUser(null)
  window.dispatchEvent(new Event('axion_auth_changed'))
}

export async function getMe() {
  return request<{ user: User }>('/api/auth/me')
}

export async function updateProfile(name: string) {
  const res = await request<{ success: boolean; message: string; user: User }>('/api/auth/profile', {
    method: 'PUT',
    body: JSON.stringify({ name }),
  })
  setStoredUser(res.user)
  return res
}

export async function changePassword(current_password: string, new_password: string, confirm_new_password: string) {
  return request<{ success: boolean; message: string }>('/api/auth/password', {
    method: 'PUT',
    body: JSON.stringify({ current_password, new_password, confirm_new_password }),
  })
}

export async function deleteAccount() {
  const res = await request<{ success: boolean; message: string }>('/api/auth/account', {
    method: 'DELETE',
  })
  logoutUser()
  return res
}

// Health & Stats
export async function checkHealth() {
  return request<{ status: string; app: string; version?: string }>('/api/health')
}

export async function fetchDashboardStats() {
  return request<DashboardStats>('/api/dashboard/stats')
}

// Conversations & Chat
export async function fetchConversations() {
  return request<ConversationSummary[]>('/api/conversations')
}

export async function fetchConversation(id: string) {
  return request<{ id: string; title: string; created_at: string; updated_at: string; messages: ChatMessage[] }>(
    `/api/conversations/${id}`
  )
}

export async function renameConversation(id: string, title: string) {
  return request<{ id: string; title: string }>(`/api/conversations/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ title }),
  })
}

export async function deleteConversation(id: string) {
  return request<{ deleted: boolean; id: string }>(`/api/conversations/${id}`, {
    method: 'DELETE',
  })
}

export async function clearAllConversations() {
  return request<{ deleted: boolean; message: string }>('/api/conversations', {
    method: 'DELETE',
  })
}

export async function sendChatMessage(message: string, conversation_id?: string) {
  return request<ChatResponse>('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ message, conversation_id }),
  })
}

// Documents
export async function uploadDocumentFile(file: File) {
  const form = new FormData()
  form.append('file', file)
  return request<{ filename: string; chunks_indexed: number; message: string }>('/api/documents', {
    method: 'POST',
    body: form,
  })
}

export async function fetchDocuments() {
  return request<DocumentItem[]>('/api/documents')
}

export async function deleteDocument(name: string) {
  return request<{ deleted: boolean; name: string }>(`/api/documents/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  })
}

// Memories
export async function fetchMemories() {
  return request<MemoryItem[]>('/api/memories')
}

export async function createMemory(fact: string) {
  return request<{ saved: boolean; fact: string }>('/api/memories', {
    method: 'POST',
    body: JSON.stringify({ fact }),
  })
}

export async function removeMemory(id: number) {
  return request<{ deleted: boolean }>(`/api/memories/${id}`, {
    method: 'DELETE',
  })
}

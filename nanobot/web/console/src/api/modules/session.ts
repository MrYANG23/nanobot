import { getApiUrl, getApiToken } from '../config'

export interface Session {
  id: string
  name: string
  channel: string
  last_message?: string
  updated_at?: string
}

export interface SessionMessage {
  role: string
  content: string
}

const sessionApi = {
  async list(): Promise<Session[]> {
    const token = getApiToken()
    const headers: HeadersInit = {}
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    const response = await fetch(getApiUrl('/sessions'), { headers })
    if (!response.ok) {
      throw new Error('Failed to fetch sessions')
    }
    return response.json()
  },

  async getHistory(sessionId: string): Promise<{ messages: SessionMessage[] }> {
    const token = getApiToken()
    const headers: HeadersInit = {}
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    const response = await fetch(getApiUrl(`/sessions/${sessionId}/history`), {
      headers,
    })
    if (!response.ok) {
      throw new Error('Failed to fetch session history')
    }
    return response.json()
  },

  async delete(sessionId: string): Promise<void> {
    const token = getApiToken()
    const headers: HeadersInit = {}
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    const response = await fetch(getApiUrl(`/sessions/${sessionId}`), {
      method: 'DELETE',
      headers,
    })
    if (!response.ok) {
      throw new Error('Failed to delete session')
    }
  },

  async create(name?: string): Promise<Session> {
    const token = getApiToken()
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    const response = await fetch(getApiUrl('/sessions'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ name }),
    })
    if (!response.ok) {
      throw new Error('Failed to create session')
    }
    return response.json()
  },
}

export default sessionApi
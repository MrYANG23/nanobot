import { useState, useRef, useEffect } from 'react'
import { Input, Button, Spin, Empty, message } from 'antd'
import { SendOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import { getApiUrl, getApiToken } from '@/api/config'
import sessionApi from '@/api/modules/session'
import type { Session } from '@/api/modules/session'
import './index.less'

interface Message {
  role: 'user' | 'assistant'
  content: string
  thinking?: string
}

export default function ChatPage() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [sessionsLoading, setSessionsLoading] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    loadSessions()
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const loadSessions = async () => {
    try {
      setSessionsLoading(true)
      const data = await sessionApi.list()
      setSessions(data)
      if (data.length > 0 && !currentSessionId) {
        loadSession(data[0].id)
      }
    } catch (error) {
      console.error('Failed to load sessions:', error)
    } finally {
      setSessionsLoading(false)
    }
  }

  const loadSession = async (sessionId: string) => {
    try {
      setCurrentSessionId(sessionId)
      const data = await sessionApi.getHistory(sessionId)
      setMessages(
        data.messages.map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: m.content,
        })),
      )
    } catch (error) {
      console.error('Failed to load session:', error)
    }
  }

  const createNewSession = () => {
    setCurrentSessionId(null)
    setMessages([])
    setInput('')
  }

  const deleteSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await sessionApi.delete(sessionId)
      if (currentSessionId === sessionId) {
        setCurrentSessionId(null)
        setMessages([])
      }
      loadSessions()
    } catch (error) {
      message.error('Failed to delete session')
    }
  }

  const sendMessage = async () => {
    if (!input.trim() || loading) return

    const userMessage = input.trim()
    setInput('')
    setLoading(true)

    setMessages((prev) => [...prev, { role: 'user', content: userMessage }])

    try {
      const token = getApiToken()
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      }
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const response = await fetch(getApiUrl('/chat'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: userMessage,
          session_id: currentSessionId,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to send message')
      }

      const data = await response.json()

      if (data.session_id && !currentSessionId) {
        setCurrentSessionId(data.session_id)
        loadSessions()
      }

      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.message, thinking: data.thinking },
      ])
    } catch (error) {
      message.error('Failed to send message')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="chat-page">
      <div className="chat-sidebar">
        <div className="sidebar-header">
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={createNewSession}
            block
          >
            New Chat
          </Button>
        </div>
        <div className="sessions-list">
          {sessionsLoading ? (
            <div className="loading-container">
              <Spin />
            </div>
          ) : sessions.length === 0 ? (
            <Empty description="No sessions" image={Empty.PRESENTED_IMAGE_SIMPLE} />
          ) : (
            sessions.map((session) => (
              <div
                key={session.id}
                className={`session-item ${
                  currentSessionId === session.id ? 'active' : ''
                }`}
                onClick={() => loadSession(session.id)}
              >
                <div className="session-info">
                  <div className="session-name">
                    {session.name || `Session ${session.id.slice(0, 8)}`}
                  </div>
                  <div className="session-preview">
                    {session.last_message || 'No messages'}
                  </div>
                </div>
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={(e) => deleteSession(session.id, e)}
                />
              </div>
            ))
          )}
        </div>
      </div>

      <div className="chat-main">
        <div className="messages-container">
          {messages.length === 0 ? (
            <div className="welcome-message">
              <div className="welcome-icon">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z"/>
                  <circle cx="8" cy="14" r="2"/>
                  <circle cx="16" cy="14" r="2"/>
                </svg>
              </div>
              <h2>nanobot</h2>
              <p>Your personal AI Assistant</p>
              <p className="welcome-hint">
                Select a model in Settings → Models before starting
              </p>
            </div>
          ) : (
            messages.map((msg, index) => (
              <div key={index} className={`message message-${msg.role}`}>
                <div className="message-avatar">
                  {msg.role === 'user' ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                      <circle cx="12" cy="7" r="4"/>
                    </svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z"/>
                      <circle cx="8" cy="14" r="2"/>
                      <circle cx="16" cy="14" r="2"/>
                    </svg>
                  )}
                </div>
                <div className="message-content">
                  {msg.thinking && (
                    <div className="thinking-block">{msg.thinking}</div>
                  )}
                  <div className="message-text">{msg.content}</div>
                </div>
              </div>
            ))
          )}
          {loading && (
            <div className="message message-assistant">
              <div className="message-avatar">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z"/>
                  <circle cx="8" cy="14" r="2"/>
                  <circle cx="16" cy="14" r="2"/>
                </svg>
              </div>
              <div className="message-content">
                <Spin size="small" /> <span style={{ color: '#737373', fontSize: '13px' }}>Thinking...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="input-container">
          <Input.TextArea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message... (Enter to send, Shift+Enter for new line)"
            autoSize={{ minRows: 1, maxRows: 4 }}
            disabled={loading}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={sendMessage}
            loading={loading}
          >
            Send
          </Button>
        </div>
      </div>
    </div>
  )
}
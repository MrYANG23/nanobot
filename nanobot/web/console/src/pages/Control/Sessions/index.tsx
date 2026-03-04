import { useState, useEffect } from 'react'
import { Card, Table, Button, Tag, Modal, message, Space } from 'antd'
import { DeleteOutlined, EyeOutlined, ReloadOutlined } from '@ant-design/icons'
import { getApiUrl, getApiToken } from '@/api/config'
import type { Session } from '@/api/modules/session'
import sessionApi from '@/api/modules/session'
import { useNavigate } from 'react-router-dom'
import './index.less'

export default function SessionsPage() {
  const [loading, setLoading] = useState(false)
  const [sessions, setSessions] = useState<Session[]>([])
  const [viewModalVisible, setViewModalVisible] = useState(false)
  const [viewingSession, setViewingSession] = useState<Session | null>(null)
  const [sessionMessages, setSessionMessages] = useState<any[]>([])
  const navigate = useNavigate()

  useEffect(() => {
    loadSessions()
  }, [])

  const loadSessions = async () => {
    setLoading(true)
    try {
      const data = await sessionApi.list()
      setSessions(data)
    } catch (error) {
      console.error('Failed to load sessions:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleView = async (session: Session) => {
    try {
      const data = await sessionApi.getHistory(session.id)
      setViewingSession(session)
      setSessionMessages(data.messages)
      setViewModalVisible(true)
    } catch (error) {
      message.error('Failed to load session messages')
    }
  }

  const handleDelete = async (sessionId: string) => {
    Modal.confirm({
      title: 'Delete Session',
      content: 'Are you sure you want to delete this session? This action cannot be undone.',
      okText: 'Delete',
      okType: 'danger',
      onOk: async () => {
        try {
          await sessionApi.delete(sessionId)
          message.success('Session deleted')
          loadSessions()
        } catch (error) {
          message.error('Failed to delete session')
        }
      },
    })
  }

  const handleContinueChat = (session: Session) => {
    navigate('/chat', { state: { sessionId: session.id } })
  }

  const columns = [
    {
      title: 'Session ID',
      dataIndex: 'id',
      key: 'id',
      render: (id: string) => <code style={{ color: '#818cf8' }}>{id.slice(0, 12)}...</code>,
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string) => name || 'Unnamed Session',
    },
    {
      title: 'Channel',
      dataIndex: 'channel',
      key: 'channel',
      render: (channel: string) => <Tag>{channel}</Tag>,
    },
    {
      title: 'Last Message',
      dataIndex: 'last_message',
      key: 'last_message',
      render: (text: string) => (
        <span style={{ color: '#94a3b8' }}>
          {text?.length > 50 ? text.slice(0, 50) + '...' : text || 'No messages'}
        </span>
      ),
    },
    {
      title: 'Updated',
      dataIndex: 'updated_at',
      key: 'updated_at',
      render: (date: string) =>
        date ? new Date(date).toLocaleString() : '-',
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: Session) => (
        <Space>
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => handleView(record)}
          >
            View
          </Button>
          <Button
            type="link"
            onClick={() => handleContinueChat(record)}
          >
            Continue
          </Button>
          <Button
            type="text"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(record.id)}
          />
        </Space>
      ),
    },
  ]

  return (
    <div className="sessions-page">
      <div className="page-header">
        <div>
          <h2>Sessions</h2>
          <p>View and manage chat sessions</p>
        </div>
        <Button icon={<ReloadOutlined />} onClick={loadSessions}>
          Refresh
        </Button>
      </div>

      <Card className="settings-card">
        <Table
          dataSource={sessions}
          columns={columns}
          loading={loading}
          rowKey="id"
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Modal
        title={`Session: ${viewingSession?.name || viewingSession?.id}`}
        open={viewModalVisible}
        onCancel={() => setViewModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setViewModalVisible(false)}>
            Close
          </Button>,
          viewingSession && (
            <Button
              key="continue"
              type="primary"
              onClick={() => {
                setViewModalVisible(false)
                handleContinueChat(viewingSession)
              }}
            >
              Continue Chat
            </Button>
          ),
        ]}
        width={700}
      >
        <div className="session-messages">
          {sessionMessages.map((msg, index) => (
            <div key={index} className={`message-preview message-${msg.role}`}>
              <div className="message-role">{msg.role}</div>
              <div className="message-content">{msg.content}</div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  )
}
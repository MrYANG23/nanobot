import { useState, useEffect } from 'react'
import { Card, Button, Modal, Form, Input, message, Tag, Switch, Empty, Spin, Select, Collapse, Tabs, Alert } from 'antd'
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import { Globe, Plug, Server } from 'lucide-react'
import { getApiUrl, getApiToken } from '@/api/config'
import './index.less'

interface MCPClient {
  id: string
  name: string
  type: 'local' | 'remote'
  enabled: boolean
  config: string
}

export default function MCPPage() {
  const [loading, setLoading] = useState(false)
  const [clients, setClients] = useState<MCPClient[]>([])
  const [addModalVisible, setAddModalVisible] = useState(false)
  const [activeTab, setActiveTab] = useState('local')
  const [form] = Form.useForm()

  useEffect(() => {
    loadClients()
  }, [])

  const loadClients = async () => {
    setLoading(true)
    try {
      const token = getApiToken()
      const headers: HeadersInit = {}
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const response = await fetch(getApiUrl('/mcp'), { headers })
      if (response.ok) {
        const data = await response.json()
        setClients(data.clients || [])
      }
    } catch (error) {
      // Demo data
      setClients([
        {
          id: '1',
          name: 'Filesystem MCP',
          type: 'local',
          enabled: true,
          config: JSON.stringify({
            command: 'npx',
            args: ['-y', '@modelcontextprotocol/server-filesystem', '/path/to/dir']
          }, null, 2),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleToggle = async (client: MCPClient) => {
    setClients((prev) =>
      prev.map((c) => (c.id === client.id ? { ...c, enabled: !c.enabled } : c)),
    )
    message.success(`MCP client ${client.enabled ? 'disabled' : 'enabled'}`)
  }

  const handleDelete = async (clientId: string) => {
    Modal.confirm({
      title: 'Delete MCP Client',
      content: 'Are you sure you want to delete this MCP client?',
      okText: 'Delete',
      okType: 'danger',
      onOk: async () => {
        setClients((prev) => prev.filter((c) => c.id !== clientId))
        message.success('MCP client deleted')
      },
    })
  }

  const handleAdd = async (values: any) => {
    let configStr = values.config
    try {
      JSON.parse(configStr)
    } catch {
      configStr = JSON.stringify({
        command: values.command,
        args: values.args?.split(',').map((s: string) => s.trim()) || [],
        env: values.env || {},
      }, null, 2)
    }

    const newClient: MCPClient = {
      id: Date.now().toString(),
      name: values.name,
      type: values.type,
      enabled: true,
      config: configStr,
    }
    setClients((prev) => [...prev, newClient])
    setAddModalVisible(false)
    form.resetFields()
    message.success('MCP client added')
  }

  const localClients = clients.filter((c) => c.type === 'local')
  const remoteClients = clients.filter((c) => c.type === 'remote')

  return (
    <div className="mcp-page">
      <div className="page-header">
        <div>
          <h2>MCP Clients</h2>
          <p>Manage Model Context Protocol clients</p>
        </div>
        <div className="header-actions">
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddModalVisible(true)}>
            Add Client
          </Button>
        </div>
      </div>

      <Alert
        message="MCP (Model Context Protocol)"
        description="MCP clients allow the agent to connect to external tools and services. Configure local stdio servers or remote HTTP endpoints."
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
      />

      <Tabs activeKey={activeTab} onChange={setActiveTab}>
        <Tabs.TabPane tab={<span><Server size={14} /> Local ({localClients.length})</span>} key="local">
          {loading ? (
            <div className="loading-container"><Spin /></div>
          ) : localClients.length === 0 ? (
            <Card>
              <Empty description="No local MCP clients configured" />
            </Card>
          ) : (
            <div className="clients-grid">
              {localClients.map((client) => (
                <MCPClientCard key={client.id} client={client} onToggle={handleToggle} onDelete={handleDelete} />
              ))}
            </div>
          )}
        </Tabs.TabPane>
        <Tabs.TabPane tab={<span><Globe size={14} /> Remote ({remoteClients.length})</span>} key="remote">
          {loading ? (
            <div className="loading-container"><Spin /></div>
          ) : remoteClients.length === 0 ? (
            <Card>
              <Empty description="No remote MCP clients configured" />
            </Card>
          ) : (
            <div className="clients-grid">
              {remoteClients.map((client) => (
                <MCPClientCard key={client.id} client={client} onToggle={handleToggle} onDelete={handleDelete} />
              ))}
            </div>
          )}
        </Tabs.TabPane>
      </Tabs>

      <Modal
        title="Add MCP Client"
        open={addModalVisible}
        onCancel={() => setAddModalVisible(false)}
        onOk={() => form.submit()}
        width={600}
      >
        <Form form={form} onFinish={handleAdd} layout="vertical">
          <Form.Item name="name" label="Name" rules={[{ required: true }]}>
            <Input placeholder="My MCP Client" />
          </Form.Item>
          <Form.Item name="type" label="Type" initialValue="local">
            <Select options={[
              { value: 'local', label: 'Local (Stdio)' },
              { value: 'remote', label: 'Remote (HTTP)' },
            ]} />
          </Form.Item>
          <Form.Item name="config" label="Configuration (JSON)" rules={[{ required: true }]}>
            <Input.TextArea
              rows={6}
              placeholder='{"command": "npx", "args": ["-y", "@example/mcp-server"]}'
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

function MCPClientCard({ client, onToggle, onDelete }: {
  client: MCPClient
  onToggle: (client: MCPClient) => void
  onDelete: (id: string) => void
}) {
  return (
    <Card className={`mcp-client-card ${!client.enabled ? 'disabled' : ''}`}>
      <div className="client-header">
        <div className="client-icon">
          <Plug size={20} />
        </div>
        <div className="client-info">
          <h3>{client.name}</h3>
          <Tag color={client.type === 'local' ? 'blue' : 'green'}>
            {client.type}
          </Tag>
        </div>
        <Switch checked={client.enabled} onChange={() => onToggle(client)} />
      </div>
      <Collapse ghost>
        <Collapse.Panel key="config" header="View Configuration">
          <pre className="config-preview">{client.config}</pre>
        </Collapse.Panel>
      </Collapse>
      <div className="client-actions">
        <Button type="text" danger icon={<DeleteOutlined />} onClick={() => onDelete(client.id)}>
          Delete
        </Button>
      </div>
    </Card>
  )
}
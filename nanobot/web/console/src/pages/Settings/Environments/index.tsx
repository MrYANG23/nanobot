import { useState, useEffect } from 'react'
import { Card, Table, Button, Modal, Form, Input, message, Tag, Space } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons'
import { getApiUrl, getApiToken } from '@/api/config'
import './index.less'

interface EnvVar {
  key: string
  value: string
  description?: string
}

export default function EnvironmentsPage() {
  const [loading, setLoading] = useState(false)
  const [envVars, setEnvVars] = useState<EnvVar[]>([])
  const [modalVisible, setModalVisible] = useState(false)
  const [editingVar, setEditingVar] = useState<EnvVar | null>(null)
  const [form] = Form.useForm()

  useEffect(() => {
    loadEnvVars()
  }, [])

  const loadEnvVars = async () => {
    setLoading(true)
    try {
      const token = getApiToken()
      const headers: HeadersInit = {}
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const response = await fetch(getApiUrl('/config'), { headers })
      if (response.ok) {
        const config = await response.json()
        const vars: EnvVar[] = []

        // Extract environment variables from config
        if (config.providers) {
          Object.entries(config.providers).forEach(([name, value]: [string, any]) => {
            if (value?.apiKey) {
              vars.push({
                key: `NANOBOT_${name.toUpperCase()}_API_KEY`,
                value: value.apiKey,
                description: `${name} API Key`,
              })
            }
            if (value?.apiBase) {
              vars.push({
                key: `NANOBOT_${name.toUpperCase()}_API_BASE`,
                value: value.apiBase,
                description: `${name} API Base URL`,
              })
            }
          })
        }

        if (config.agents?.defaults?.model) {
          vars.push({
            key: 'NANOBOT_DEFAULT_MODEL',
            value: config.agents.defaults.model,
            description: 'Default model',
          })
        }

        if (config.agents?.defaults?.temperature) {
          vars.push({
            key: 'NANOBOT_DEFAULT_TEMPERATURE',
            value: String(config.agents.defaults.temperature),
            description: 'Default temperature',
          })
        }

        setEnvVars(vars)
      }
    } catch (error) {
      console.error('Failed to load environment variables:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (values: EnvVar) => {
    try {
      const token = getApiToken()
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      }
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      // Save to config - map env var keys back to config structure
      const config: any = {}

      // Parse the key to determine where to save
      const key = values.key.toUpperCase()
      if (key.includes('API_KEY')) {
        const provider = key.replace('NANOBOT_', '').replace('_API_KEY', '').toLowerCase()
        if (!config.providers) config.providers = {}
        if (!config.providers[provider]) config.providers[provider] = {}
        config.providers[provider].apiKey = values.value
      } else if (key.includes('API_BASE')) {
        const provider = key.replace('NANOBOT_', '').replace('_API_BASE', '').toLowerCase()
        if (!config.providers) config.providers = {}
        if (!config.providers[provider]) config.providers[provider] = {}
        config.providers[provider].apiBase = values.value
      } else if (key.includes('DEFAULT_MODEL')) {
        if (!config.agents) config.agents = {}
        if (!config.agents.defaults) config.agents.defaults = {}
        config.agents.defaults.model = values.value
      }

      await fetch(getApiUrl('/config'), {
        method: 'POST',
        headers,
        body: JSON.stringify(config),
      })

      message.success('Environment variable saved')
      setModalVisible(false)
      loadEnvVars()
    } catch (error) {
      message.error('Failed to save environment variable')
    }
  }

  const handleDelete = async (key: string) => {
    // For now, just refresh the list
    message.info('Please update the config file directly to remove variables')
  }

  const columns = [
    {
      title: 'Variable',
      dataIndex: 'key',
      key: 'key',
      render: (text: string) => <code style={{ color: '#818cf8' }}>{text}</code>,
    },
    {
      title: 'Value',
      dataIndex: 'value',
      key: 'value',
      render: (text: string) => (
        <span style={{ color: '#94a3b8' }}>{text.length > 30 ? text.slice(0, 30) + '...' : text}</span>
      ),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: EnvVar) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => {
              setEditingVar(record)
              form.setFieldsValue(record)
              setModalVisible(true)
            }}
          />
          <Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record.key)} />
        </Space>
      ),
    },
  ]

  return (
    <div className="environments-page">
      <div className="page-header">
        <div>
          <h2>Environment Variables</h2>
          <p>Configure environment variables and API keys</p>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={loadEnvVars}>
            Refresh
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => {
            setEditingVar(null)
            form.resetFields()
            setModalVisible(true)
          }}>
            Add Variable
          </Button>
        </Space>
      </div>

      <Card className="settings-card">
        <Table
          dataSource={envVars}
          columns={columns}
          loading={loading}
          rowKey="key"
          pagination={false}
        />
      </Card>

      <Modal
        title={editingVar ? 'Edit Variable' : 'Add Variable'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={() => form.submit()}
      >
        <Form form={form} onFinish={handleSave} layout="vertical">
          <Form.Item
            name="key"
            label="Variable Name"
            rules={[{ required: true, message: 'Please enter variable name' }]}
          >
            <Input placeholder="NANOBOT_PROVIDER_API_KEY" />
          </Form.Item>
          <Form.Item
            name="value"
            label="Value"
            rules={[{ required: true, message: 'Please enter value' }]}
          >
            <Input.Password placeholder="sk-..." />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="Optional description" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
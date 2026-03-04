import { useState, useEffect } from 'react'
import { Card, Form, InputNumber, Button, message, Spin, Divider, Alert } from 'antd'
import { SaveOutlined, ReloadOutlined } from '@ant-design/icons'
import { getApiUrl, getApiToken } from '@/api/config'
import './index.less'

interface AgentConfig {
  maxIterations: number
  maxInputLength: number
  maxToolIterations: number
  memoryWindow: number
}

export default function AgentConfigPage() {
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form] = Form.useForm()

  useEffect(() => {
    loadConfig()
  }, [])

  const loadConfig = async () => {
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
        form.setFieldsValue({
          maxIterations: config.agents?.defaults?.maxToolIterations || 40,
          maxInputLength: config.agents?.defaults?.max_tokens || 8192,
          maxToolIterations: config.agents?.defaults?.max_tool_iterations || 40,
          memoryWindow: config.agents?.defaults?.memory_window || 100,
        })
      }
    } catch (error) {
      // Default values
      form.setFieldsValue({
        maxIterations: 40,
        maxInputLength: 8192,
        maxToolIterations: 40,
        memoryWindow: 100,
      })
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (values: AgentConfig) => {
    setSaving(true)
    try {
      const token = getApiToken()
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      }
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const config = {
        agents: {
          defaults: {
            max_tool_iterations: values.maxIterations,
            max_tokens: values.maxInputLength,
            memory_window: values.maxToolIterations,
          },
        },
      }

      await fetch(getApiUrl('/config'), {
        method: 'POST',
        headers,
        body: JSON.stringify(config),
      })

      message.success('Configuration saved')
    } catch (error) {
      message.error('Failed to save configuration')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="agent-config-page">
        <div className="loading-container"><Spin size="large" /></div>
      </div>
    )
  }

  return (
    <div className="agent-config-page">
      <div className="page-header">
        <h2>Agent Configuration</h2>
        <p>Configure agent runtime parameters</p>
      </div>

      <Alert
        message="Runtime Parameters"
        description="These settings control how the agent processes requests and uses tools. Adjust based on your use case."
        type="info"
        showIcon
        style={{ marginBottom: 24 }}
      />

      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
          initialValues={{
            maxIterations: 40,
            maxInputLength: 8192,
            maxToolIterations: 40,
            memoryWindow: 100,
          }}
        >
          <div className="config-section">
            <h3>Iteration Limits</h3>
            <Divider />

            <Form.Item
              name="maxIterations"
              label="Max Iterations"
              tooltip="Maximum number of reasoning loops the agent can perform"
            >
              <InputNumber min={1} max={200} style={{ width: '100%' }} />
            </Form.Item>

            <Form.Item
              name="maxToolIterations"
              label="Max Tool Iterations"
              tooltip="Maximum number of tool calls per request"
            >
              <InputNumber min={1} max={100} style={{ width: '100%' }} />
            </Form.Item>
          </div>

          <div className="config-section">
            <h3>Context & Memory</h3>
            <Divider />

            <Form.Item
              name="maxInputLength"
              label="Max Input Length (tokens)"
              tooltip="Maximum number of tokens in input context"
            >
              <InputNumber min={1000} max={100000} step={1024} style={{ width: '100%' }} />
            </Form.Item>

            <Form.Item
              name="memoryWindow"
              label="Memory Window"
              tooltip="Number of recent messages to keep in context"
            >
              <InputNumber min={10} max={1000} style={{ width: '100%' }} />
            </Form.Item>
          </div>

          <div className="form-actions">
            <Button icon={<ReloadOutlined />} onClick={loadConfig}>
              Reset
            </Button>
            <Button type="primary" htmlType="submit" loading={saving} icon={<SaveOutlined />}>
              Save Configuration
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  )
}
import { useState, useEffect } from 'react'
import { Card, Form, Input, Button, Select, Divider, message, Tabs, Switch } from 'antd'
import { SaveOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import { getApiUrl, getApiToken } from '@/api/config'
import './index.less'

interface ProviderConfig {
  name: string
  apiKey: string
  apiBase?: string
  enabled?: boolean
}

interface Provider {
  id: string
  name: string
  type: string
  enabled: boolean
  models?: string[]
}

const PROVIDERS = [
  { id: 'anthropic', name: 'Anthropic (Claude)', type: 'remote' },
  { id: 'openai', name: 'OpenAI', type: 'remote' },
  { id: 'deepseek', name: 'DeepSeek', type: 'remote' },
  { id: 'google', name: 'Google (Gemini)', type: 'remote' },
  { id: 'openrouter', name: 'OpenRouter', type: 'gateway' },
  { id: 'custom', name: 'Custom OpenAI Compatible', type: 'gateway' },
  { id: 'ollama', name: 'Ollama (Local)', type: 'local' },
]

const MODELS = {
  anthropic: [
    'claude-opus-4-5',
    'claude-sonnet-4-5',
    'claude-haiku-3-5',
  ],
  openai: [
    'gpt-4o',
    'gpt-4o-mini',
    'gpt-4-turbo',
  ],
  deepseek: [
    'deepseek-chat',
    'deepseek-coder',
  ],
  google: [
    'gemini-2.0-flash',
    'gemini-1.5-pro',
  ],
  openrouter: [
    'anthropic/claude-opus-4-5',
    'anthropic/claude-sonnet-4-5',
    'openai/gpt-4o',
  ],
}

export default function ModelsPage() {
  const [loading, setLoading] = useState(false)
  const [providers, setProviders] = useState<Provider[]>([])
  const [activeModel, setActiveModel] = useState<string>('')
  const [form] = Form.useForm()

  useEffect(() => {
    loadConfig()
  }, [])

  const loadConfig = async () => {
    try {
      const token = getApiToken()
      const headers: HeadersInit = {}
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const response = await fetch(getApiUrl('/config'), { headers })
      if (response.ok) {
        const config = await response.json()

        // Set active model
        if (config.agents?.defaults?.model) {
          setActiveModel(config.agents.defaults.model)
        }

        // Set form values
        const providerConfigs: ProviderConfig[] = []
        if (config.providers) {
          Object.entries(config.providers).forEach(([key, value]: [string, any]) => {
            if (value?.apiKey || value?.api_key) {
              providerConfigs.push({
                name: key,
                apiKey: value.apiKey || value.api_key,
                apiBase: value.apiBase || value.api_base,
                enabled: true,
              })
            }
          })
        }

        if (providerConfigs.length > 0) {
          form.setFieldsValue({ providers: providerConfigs })
        }
      }
    } catch (error) {
      console.error('Failed to load config:', error)
    }
  }

  const handleSave = async (values: { providers?: ProviderConfig[]; defaultModel?: string }) => {
    setLoading(true)
    try {
      const token = getApiToken()
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      }
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      // Build config
      const config: any = {
        agents: {
          defaults: {
            model: activeModel,
          },
        },
        providers: {},
      }

      if (values.providers) {
        values.providers.forEach((p) => {
          config.providers[p.name] = {
            apiKey: p.apiKey,
            apiBase: p.apiBase,
            enabled: p.enabled,
          }
        })
      }

      const response = await fetch(getApiUrl('/config'), {
        method: 'POST',
        headers,
        body: JSON.stringify(config),
      })

      if (response.ok) {
        message.success('Settings saved successfully')
      } else {
        throw new Error('Failed to save')
      }
    } catch (error) {
      message.error('Failed to save settings')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  const addProvider = () => {
    const current = form.getFieldValue('providers') || []
    form.setFieldValue('providers', [
      ...current,
      { name: 'anthropic', apiKey: '', enabled: true },
    ])
  }

  return (
    <div className="models-page">
      <div className="page-header">
        <h2>Model Settings</h2>
        <p>Configure LLM providers and model settings</p>
      </div>

      <Form
        form={form}
        layout="vertical"
        onFinish={handleSave}
        initialValues={{ providers: [{ name: 'anthropic', apiKey: '', enabled: true }] }}
      >
        <Card title="Active Model" className="settings-card">
          <Form.Item label="Default Model (e.g. anthropic/claude-opus-4-5)" name="defaultModel">
            <Input
              value={activeModel}
              onChange={(e) => setActiveModel(e.target.value)}
              placeholder="anthropic/claude-opus-4-5 or openai/gpt-4o"
            />
          </Form.Item>
          <p className="form-hint">
            Enter the model name directly. Format: provider/model (e.g., anthropic/claude-opus-4-5, openai/gpt-4o)
          </p>
        </Card>

        <Card
          title="Provider Configuration"
          className="settings-card"
          extra={
            <Button type="primary" icon={<PlusOutlined />} onClick={addProvider}>
              Add Provider
            </Button>
          }
        >
          <Form.List name="providers">
            {(fields, { add, remove }) => (
              <div className="providers-list">
                {fields.map(({ key, name, ...restField }) => (
                  <div key={key} className="provider-item">
                    <Form.Item
                      {...restField}
                      name={[name, 'name']}
                      label="Provider"
                      style={{ width: 200 }}
                    >
                      <Select>
                        {PROVIDERS.map((p) => (
                          <Select.Option key={p.id} value={p.id}>
                            {p.name}
                          </Select.Option>
                        ))}
                      </Select>
                    </Form.Item>
                    <Form.Item
                      {...restField}
                      name={[name, 'apiKey']}
                      label="API Key"
                      style={{ flex: 1 }}
                    >
                      <Input.Password placeholder="sk-..." />
                    </Form.Item>
                    <Form.Item
                      {...restField}
                      name={[name, 'apiBase']}
                      label="API Base (optional)"
                      style={{ width: 200 }}
                    >
                      <Input placeholder="https://api.example.com" />
                    </Form.Item>
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => remove(name)}
                      style={{ marginTop: 4 }}
                    />
                  </div>
                ))}
              </div>
            )}
          </Form.List>
        </Card>

        <Card title="Model Parameters" className="settings-card">
          <Form.Item label="Temperature" name="temperature" initialValue={0.7}>
            <Input type="number" step="0.1" min="0" max="2" />
          </Form.Item>
          <Form.Item label="Max Tokens" name="maxTokens" initialValue={4096}>
            <Input type="number" step="256" min="256" max="40960" />
          </Form.Item>
        </Card>

        <div className="form-actions">
          <Button type="primary" htmlType="submit" loading={loading} icon={<SaveOutlined />}>
            Save Settings
          </Button>
        </div>
      </Form>
    </div>
  )
}
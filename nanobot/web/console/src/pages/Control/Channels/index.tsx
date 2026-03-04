import { useState, useEffect } from 'react'
import { Card, Table, Tag, Button, Switch, message, Modal, Form, Input, Select, Tabs, Divider, Space } from 'antd'
import { SettingOutlined, CheckCircleOutlined, CloseCircleOutlined, InfoCircleOutlined } from '@ant-design/icons'
import { getApiUrl, getApiToken } from '@/api/config'
import './index.less'

interface Channel {
  id: string
  name: string
  status: 'active' | 'configured' | 'disabled'
  enabled: boolean
  config?: Record<string, any>
}

const CHANNELS: Channel[] = [
  { id: 'console', name: 'Web Console', status: 'active', enabled: true },
  { id: 'telegram', name: 'Telegram', status: 'configured', enabled: false },
  { id: 'discord', name: 'Discord', status: 'configured', enabled: false },
  { id: 'slack', name: 'Slack', status: 'configured', enabled: false },
  { id: 'feishu', name: 'Feishu (飞书)', status: 'configured', enabled: false },
  { id: 'dingtalk', name: 'DingTalk (钉钉)', status: 'configured', enabled: false },
  { id: 'whatsapp', name: 'WhatsApp', status: 'configured', enabled: false },
  { id: 'matrix', name: 'Matrix', status: 'configured', enabled: false },
  { id: 'email', name: 'Email', status: 'configured', enabled: false },
  { id: 'qq', name: 'QQ', status: 'configured', enabled: false },
  { id: 'mochat', name: 'MoChat', status: 'configured', enabled: false },
]

export default function ChannelsPage() {
  const [loading, setLoading] = useState(false)
  const [channels, setChannels] = useState<Channel[]>(CHANNELS)
  const [modalVisible, setModalVisible] = useState(false)
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null)
  const [form] = Form.useForm()

  useEffect(() => {
    loadChannelStatus()
  }, [])

  const loadChannelStatus = async () => {
    try {
      const token = getApiToken()
      const headers: HeadersInit = {}
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const response = await fetch(getApiUrl('/config'), {
        headers,
      })
      const config = await response.json()

      setChannels((prev) =>
        prev.map((c) => {
          const channelConfig = config.channels?.[c.id]
          if (channelConfig) {
            return {
              ...c,
              enabled: channelConfig.enabled || false,
              status: channelConfig.enabled ? 'configured' : 'disabled',
              config: channelConfig,
            }
          }
          return c
        }),
      )
    } catch (error) {
      console.error('Failed to load channel status:', error)
    }
  }

  const handleToggle = async (channel: Channel) => {
    try {
      const token = getApiToken()
      const headers: HeadersInit = { 'Content-Type': 'application/json' }
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const newEnabled = !channel.enabled

      await fetch(getApiUrl('/config'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          channels: {
            [channel.id]: {
              enabled: newEnabled,
            },
          },
        }),
      })

      setChannels((prev) =>
        prev.map((c) =>
          c.id === channel.id ? { ...c, enabled: newEnabled, status: newEnabled ? 'configured' : 'disabled' } : c,
        ),
      )

      message.success(`Channel ${newEnabled ? 'enabled' : 'disabled'}`)
    } catch (error) {
      message.error('Failed to update channel status')
    }
  }

  const handleConfigure = (channel: Channel) => {
    setEditingChannel(channel)

    // Load existing config values
    const config = channel.config || {}
    const formValues: Record<string, any> = {
      ...config,
      allowFrom: config.allowFrom || [],
    }

    // Handle nested Slack DM config
    if (channel.id === 'slack' && config.dm) {
      formValues.dm_enabled = config.dm.enabled
      formValues.dm_policy = config.dm.policy
      formValues.dm_allowFrom = config.dm.allowFrom || []
    }

    form.setFieldsValue(formValues)
    setModalVisible(true)
  }

  const handleSave = async (values: any) => {
    try {
      const token = getApiToken()
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      }
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      // Build channel config based on channel type
      const channelConfig: Record<string, any> = {
        enabled: true,
      }

      switch (editingChannel?.id) {
        case 'telegram':
          channelConfig.token = values.token
          channelConfig.allowFrom = values.allowFrom || []
          channelConfig.proxy = values.proxy || null
          channelConfig.replyToMessage = values.replyToMessage || false
          break

        case 'discord':
          channelConfig.token = values.token
          channelConfig.allowFrom = values.allowFrom || []
          channelConfig.gatewayUrl = values.gatewayUrl || 'wss://gateway.discord.gg/?v=10&encoding=json'
          channelConfig.intents = values.intents || 37377
          break

        case 'slack':
          channelConfig.mode = values.mode || 'socket'
          channelConfig.webhookPath = values.webhookPath || '/slack/events'
          channelConfig.botToken = values.botToken
          channelConfig.appToken = values.appToken
          channelConfig.userTokenReadOnly = values.userTokenReadOnly !== false
          channelConfig.replyInThread = values.replyInThread !== false
          channelConfig.reactEmoji = values.reactEmoji || 'eyes'
          channelConfig.groupPolicy = values.groupPolicy || 'mention'
          channelConfig.groupAllowFrom = values.groupAllowFrom || []
          channelConfig.dm = {
            enabled: values.dm_enabled !== false,
            policy: values.dm_policy || 'open',
            allowFrom: values.dm_allowFrom || [],
          }
          break

        case 'feishu':
          channelConfig.appId = values.appId
          channelConfig.appSecret = values.appSecret
          channelConfig.encryptKey = values.encryptKey || ''
          channelConfig.verificationToken = values.verificationToken || ''
          channelConfig.allowFrom = values.allowFrom || []
          channelConfig.reactEmoji = values.reactEmoji || 'THUMBSUP'
          break

        case 'dingtalk':
          channelConfig.clientId = values.clientId
          channelConfig.clientSecret = values.clientSecret
          channelConfig.allowFrom = values.allowFrom || []
          break

        case 'whatsapp':
          channelConfig.bridgeUrl = values.bridgeUrl || 'ws://localhost:3001'
          channelConfig.bridgeToken = values.bridgeToken || ''
          channelConfig.allowFrom = values.allowFrom || []
          break

        case 'matrix':
          channelConfig.homeserver = values.homeserver || 'https://matrix.org'
          channelConfig.accessToken = values.accessToken
          channelConfig.userId = values.userId
          channelConfig.deviceId = values.deviceId || ''
          channelConfig.e2EeEnabled = values.e2EeEnabled !== false
          channelConfig.syncStopGraceSeconds = values.syncStopGraceSeconds || 2
          channelConfig.maxMediaBytes = values.maxMediaBytes || 20971520
          channelConfig.allowFrom = values.allowFrom || []
          channelConfig.groupPolicy = values.groupPolicy || 'open'
          channelConfig.groupAllowFrom = values.groupAllowFrom || []
          channelConfig.allowRoomMentions = values.allowRoomMentions || false
          break

        case 'email':
          channelConfig.consentGranted = values.consentGranted || false
          channelConfig.imapHost = values.imapHost || ''
          channelConfig.imapPort = values.imapPort || 993
          channelConfig.imapUsername = values.imapUsername || ''
          channelConfig.imapPassword = values.imapPassword || ''
          channelConfig.imapMailbox = values.imapMailbox || 'INBOX'
          channelConfig.imapUseSsl = values.imapUseSsl !== false
          channelConfig.smtpHost = values.smtpHost || ''
          channelConfig.smtpPort = values.smtpPort || 587
          channelConfig.smtpUsername = values.smtpUsername || ''
          channelConfig.smtpPassword = values.smtpPassword || ''
          channelConfig.smtpUseTls = values.smtpUseTls !== false
          channelConfig.smtpUseSsl = values.smtpUseSsl || false
          channelConfig.fromAddress = values.fromAddress || ''
          channelConfig.autoReplyEnabled = values.autoReplyEnabled !== false
          channelConfig.pollIntervalSeconds = values.pollIntervalSeconds || 30
          channelConfig.markSeen = values.markSeen !== false
          channelConfig.maxBodyChars = values.maxBodyChars || 12000
          channelConfig.subjectPrefix = values.subjectPrefix || 'Re: '
          channelConfig.allowFrom = values.allowFrom || []
          break

        case 'qq':
          channelConfig.appId = values.appId
          channelConfig.secret = values.secret
          channelConfig.allowFrom = values.allowFrom || []
          break

        case 'mochat':
          channelConfig.baseUrl = values.baseUrl || 'https://mochat.io'
          channelConfig.socketUrl = values.socketUrl || ''
          channelConfig.socketPath = values.socketPath || '/socket.io'
          channelConfig.clawToken = values.clawToken || ''
          channelConfig.agentUserId = values.agentUserId || ''
          channelConfig.allowFrom = values.allowFrom || []
          break
      }

      await fetch(getApiUrl('/config'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          channels: {
            [editingChannel?.id || '']: channelConfig,
          },
        }),
      })

      message.success('Channel configuration saved')
      setModalVisible(false)
      loadChannelStatus()
    } catch (error) {
      message.error('Failed to save channel configuration')
    }
  }

  const getStatusTag = (status: string, enabled: boolean) => {
    if (!enabled) {
      return <Tag icon={<CloseCircleOutlined />} color="default">Disabled</Tag>
    }
    switch (status) {
      case 'active':
        return <Tag icon={<CheckCircleOutlined />} color="success">Active</Tag>
      case 'configured':
        return <Tag icon={<CheckCircleOutlined />} color="processing">Configured</Tag>
      default:
        return <Tag>Unknown</Tag>
    }
  }

  const columns = [
    {
      title: 'Channel',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: Channel) => (
        <div className="channel-name">
          <span className="channel-icon">{getChannelIcon(record.id)}</span>
          <span>{text}</span>
        </div>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      render: (_: any, record: Channel) => getStatusTag(record.status, record.enabled),
    },
    {
      title: 'Enabled',
      key: 'enabled',
      render: (_: any, record: Channel) => (
        <Switch
          checked={record.enabled}
          onChange={() => handleToggle(record)}
        />
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: Channel) => (
        <Button
          type="link"
          icon={<SettingOutlined />}
          onClick={() => handleConfigure(record)}
        >
          Configure
        </Button>
      ),
    },
  ]

  const renderDingtalkForm = () => (
    <>
      <Divider orientation="left">DingTalk Configuration</Divider>
      <p className="form-description">
        Configure your DingTalk bot using Stream Mode. You need to create an app at{' '}
        <a href="https://open.dingtalk.com/" target="_blank" rel="noopener noreferrer">
          open.dingtalk.com
        </a>{' '}
        and enable Stream Mode.
      </p>

      <Form.Item
        name="clientId"
        label="AppKey (Client ID)"
        rules={[{ required: true, message: 'Please enter your AppKey' }]}
        extra="The AppKey from your DingTalk application"
      >
        <Input placeholder="dingxxx..." />
      </Form.Item>

      <Form.Item
        name="clientSecret"
        label="AppSecret (Client Secret)"
        rules={[{ required: true, message: 'Please enter your AppSecret' }]}
        extra="The AppSecret from your DingTalk application"
      >
        <Input.Password placeholder="Enter your AppSecret" />
      </Form.Item>

      <Form.Item
        name="allowFrom"
        label="Allowed Users"
        extra="Leave empty to allow all users, or specify staff IDs"
      >
        <Select mode="tags" placeholder="Enter staff IDs (user IDs)">
        </Select>
      </Form.Item>
    </>
  )

  const renderTelegramForm = () => (
    <>
      <Divider orientation="left">Telegram Configuration</Divider>
      <p className="form-description">
        Create a bot at{' '}
        <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer">
          @BotFather
        </a>{' '}
        and get your bot token.
      </p>

      <Form.Item
        name="token"
        label="Bot Token"
        rules={[{ required: true, message: 'Please enter your bot token' }]}
      >
        <Input.Password placeholder="123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11" />
      </Form.Item>

      <Form.Item
        name="allowFrom"
        label="Allowed Users"
        extra="Leave empty to allow all users, or specify user IDs/Usernames"
      >
        <Select mode="tags" placeholder="Enter user IDs or @username">
        </Select>
      </Form.Item>

      <Form.Item name="proxy" label="Proxy URL" extra="Optional: HTTP/SOCKS5 proxy">
        <Input placeholder="http://127.0.0.1:7890 or socks5://127.0.0.1:1080" />
      </Form.Item>

      <Form.Item name="replyToMessage" label="Reply to Message" valuePropName="checked">
        <Switch />
      </Form.Item>
    </>
  )

  const renderDiscordForm = () => (
    <>
      <Divider orientation="left">Discord Configuration</Divider>
      <p className="form-description">
        Create a bot at{' '}
        <a href="https://discord.com/developers/applications" target="_blank" rel="noopener noreferrer">
          Discord Developer Portal
        </a>.
      </p>

      <Form.Item
        name="token"
        label="Bot Token"
        rules={[{ required: true, message: 'Please enter your bot token' }]}
      >
        <Input.Password placeholder="Enter your Discord bot token" />
      </Form.Item>

      <Form.Item name="allowFrom" label="Allowed Users" extra="Leave empty to allow all users">
        <Select mode="tags" placeholder="Enter user IDs">
        </Select>
      </Form.Item>
    </>
  )

  const renderSlackForm = () => (
    <>
      <Divider orientation="left">Slack Configuration</Divider>
      <p className="form-description">
        Create a Slack App at{' '}
        <a href="https://api.slack.com/apps" target="_blank" rel="noopener noreferrer">
          api.slack.com/apps
        </a>.
      </p>

      <Form.Item name="botToken" label="Bot Token (xoxb-...)" rules={[{ required: true }]}>
        <Input.Password placeholder="xoxb-..." />
      </Form.Item>

      <Form.Item name="appToken" label="App Token (xapp-...)" extra="Required for Socket Mode">
        <Input.Password placeholder="xapp-..." />
      </Form.Item>

      <Form.Item name="reactEmoji" label="Reaction Emoji" initialValue="eyes">
        <Input placeholder="eyes" />
      </Form.Item>

      <Divider orientation="left">Direct Message Settings</Divider>

      <Form.Item name="dm_enabled" label="Enable DMs" valuePropName="checked" initialValue={true}>
        <Switch />
      </Form.Item>

      <Form.Item name="dm_policy" label="DM Policy" initialValue="open">
        <Select>
          <Select.Option value="open">Open</Select.Option>
          <Select.Option value="mention">Mention Required</Select.Option>
          <Select.Option value="allowlist">Allowlist Only</Select.Option>
        </Select>
      </Form.Item>

      <Form.Item name="dm_allowFrom" label="Allowed DM Users">
        <Select mode="tags" placeholder="Enter user IDs">
        </Select>
      </Form.Item>
    </>
  )

  const renderFeishuForm = () => (
    <>
      <Divider orientation="left">Feishu Configuration</Divider>
      <p className="form-description">
        Create an app at{' '}
        <a href="https://open.feishu.cn/" target="_blank" rel="noopener noreferrer">
          open.feishu.cn
        </a>.
      </p>

      <Form.Item name="appId" label="App ID" rules={[{ required: true }]}>
        <Input placeholder="cli_xxx..." />
      </Form.Item>

      <Form.Item name="appSecret" label="App Secret" rules={[{ required: true }]}>
        <Input.Password placeholder="Enter your app secret" />
      </Form.Item>

      <Form.Item name="encryptKey" label="Encrypt Key" extra="Optional: For encrypted messages">
        <Input.Password placeholder="Enter encrypt key" />
      </Form.Item>

      <Form.Item name="verificationToken" label="Verification Token" extra="Optional">
        <Input.Password placeholder="Enter verification token" />
      </Form.Item>

      <Form.Item name="allowFrom" label="Allowed Users">
        <Select mode="tags" placeholder="Enter user open_ids">
        </Select>
      </Form.Item>

      <Form.Item name="reactEmoji" label="Reaction Emoji" initialValue="THUMBSUP">
        <Select>
          <Select.Option value="THUMBSUP">👍</Select.Option>
          <Select.Option value="OK">👌</Select.Option>
          <Select.Option value="DONE">✅</Select.Option>
          <Select.Option value="SMILE">😊</Select.Option>
        </Select>
      </Form.Item>
    </>
  )

  const renderWhatsAppForm = () => (
    <>
      <Divider orientation="left">WhatsApp Configuration</Divider>
      <p className="form-description">
        Requires a WhatsApp Business API bridge. Popular options include{' '}
        <a href="https://github.com/green-api/whatsapp-api" target="_blank" rel="noopener noreferrer">
          green-api
        </a>.
      </p>

      <Form.Item name="bridgeUrl" label="WebSocket URL" initialValue="ws://localhost:3001">
        <Input placeholder="ws://localhost:3001" />
      </Form.Item>

      <Form.Item name="bridgeToken" label="Bridge Token" extra="Optional: for bridge authentication">
        <Input.Password placeholder="Enter bridge token" />
      </Form.Item>

      <Form.Item name="allowFrom" label="Allowed Phone Numbers">
        <Select mode="tags" placeholder="Enter phone numbers with country code">
        </Select>
      </Form.Item>
    </>
  )

  const renderMatrixForm = () => (
    <>
      <Divider orientation="left">Matrix Configuration</Divider>
      <p className="form-description">
        Configure Matrix/Element bot. You need to create an account and get an access token.
      </p>

      <Form.Item name="homeserver" label="Homeserver" initialValue="https://matrix.org">
        <Input placeholder="https://matrix.org" />
      </Form.Item>

      <Form.Item name="userId" label="User ID" rules={[{ required: true }]} placeholder="@bot:matrix.org">
        <Input placeholder="@bot:matrix.org" />
      </Form.Item>

      <Form.Item name="accessToken" label="Access Token" rules={[{ required: true }]}>
        <Input.Password placeholder="Enter access token" />
      </Form.Item>

      <Form.Item name="deviceId" label="Device ID" extra="Optional">
        <Input placeholder="Enter device ID" />
      </Form.Item>

      <Form.Item name="e2EeEnabled" label="Enable E2EE" valuePropName="checked" initialValue={true}>
        <Switch />
      </Form.Item>

      <Form.Item name="groupPolicy" label="Group Policy" initialValue="open">
        <Select>
          <Select.Option value="open">Open</Select.Option>
          <Select.Option value="mention">Mention Required</Select.Option>
          <Select.Option value="allowlist">Allowlist Only</Select.Option>
        </Select>
      </Form.Item>

      <Form.Item name="allowRoomMentions" label="Allow Room Mentions" valuePropName="checked">
        <Switch />
      </Form.Item>
    </>
  )

  const renderEmailForm = () => (
    <Tabs
      items={[
        {
          key: 'imap',
          label: 'IMAP (Receive)',
          children: (
            <>
              <Form.Item name="imapHost" label="IMAP Host">
                <Input placeholder="imap.example.com" />
              </Form.Item>
              <Form.Item name="imapPort" label="IMAP Port" initialValue={993}>
                <Input type="number" />
              </Form.Item>
              <Form.Item name="imapUsername" label="Username">
                <Input placeholder="your@email.com" />
              </Form.Item>
              <Form.Item name="imapPassword" label="Password">
                <Input.Password />
              </Form.Item>
              <Form.Item name="imapMailbox" label="Mailbox" initialValue="INBOX">
                <Input placeholder="INBOX" />
              </Form.Item>
              <Form.Item name="imapUseSsl" label="Use SSL" valuePropName="checked" initialValue={true}>
                <Switch />
              </Form.Item>
            </>
          ),
        },
        {
          key: 'smtp',
          label: 'SMTP (Send)',
          children: (
            <>
              <Form.Item name="smtpHost" label="SMTP Host">
                <Input placeholder="smtp.example.com" />
              </Form.Item>
              <Form.Item name="smtpPort" label="SMTP Port" initialValue={587}>
                <Input type="number" />
              </Form.Item>
              <Form.Item name="smtpUsername" label="Username">
                <Input placeholder="your@email.com" />
              </Form.Item>
              <Form.Item name="smtpPassword" label="Password">
                <Input.Password />
              </Form.Item>
              <Form.Item name="fromAddress" label="From Address">
                <Input placeholder="bot@yourdomain.com" />
              </Form.Item>
              <Form.Item name="smtpUseTls" label="Use TLS" valuePropName="checked" initialValue={true}>
                <Switch />
              </Form.Item>
              <Form.Item name="smtpUseSsl" label="Use SSL" valuePropName="checked">
                <Switch />
              </Form.Item>
            </>
          ),
        },
        {
          key: 'behavior',
          label: 'Behavior',
          children: (
            <>
              <Form.Item name="consentGranted" label="Consent Granted" valuePropName="checked" extra="Owner permission to access mailbox">
                <Switch />
              </Form.Item>
              <Form.Item name="autoReplyEnabled" label="Auto Reply" valuePropName="checked" initialValue={true}>
                <Switch />
              </Form.Item>
              <Form.Item name="pollIntervalSeconds" label="Poll Interval (seconds)" initialValue={30}>
                <Input type="number" />
              </Form.Item>
              <Form.Item name="markSeen" label="Mark as Seen" valuePropName="checked" initialValue={true}>
                <Switch />
              </Form.Item>
              <Form.Item name="maxBodyChars" label="Max Body Chars" initialValue={12000}>
                <Input type="number" />
              </Form.Item>
              <Form.Item name="subjectPrefix" label="Subject Prefix" initialValue="Re: ">
                <Input />
              </Form.Item>
              <Form.Item name="allowFrom" label="Allowed Senders">
                <Select mode="tags" placeholder="Enter email addresses">
                </Select>
              </Form.Item>
            </>
          ),
        },
      ]}
    />
  )

  const renderQQForm = () => (
    <>
      <Divider orientation="left">QQ Configuration</Divider>
      <p className="form-description">
        Create a bot at{' '}
        <a href="https://q.qq.com/" target="_blank" rel="noopener noreferrer">
          q.qq.com
        </a>.
      </p>

      <Form.Item name="appId" label="App ID" rules={[{ required: true }]} placeholder="Robot ID">
        <Input placeholder="Enter App ID" />
      </Form.Item>

      <Form.Item name="secret" label="App Secret" rules={[{ required: true }]}>
        <Input.Password placeholder="Enter App Secret" />
      </Form.Item>

      <Form.Item name="allowFrom" label="Allowed Users" extra="Leave empty for public access">
        <Select mode="tags" placeholder="Enter user openids">
        </Select>
      </Form.Item>
    </>
  )

  const renderMoChatForm = () => (
    <>
      <Divider orientation="left">MoChat Configuration</Divider>
      <p className="form-description">
        Configure MoChat enterprise chat integration.
      </p>

      <Form.Item name="baseUrl" label="Base URL" initialValue="https://mochat.io">
        <Input placeholder="https://mochat.io" />
      </Form.Item>

      <Form.Item name="socketUrl" label="Socket URL" extra="Optional custom socket server">
        <Input placeholder="wss://..." />
      </Form.Item>

      <Form.Item name="socketPath" label="Socket Path" initialValue="/socket.io">
        <Input placeholder="/socket.io" />
      </Form.Item>

      <Form.Item name="clawToken" label="Claw Token">
        <Input.Password placeholder="Enter claw token" />
      </Form.Item>

      <Form.Item name="agentUserId" label="Agent User ID">
        <Input placeholder="Enter agent user ID" />
      </Form.Item>

      <Form.Item name="allowFrom" label="Allowed Users">
        <Select mode="tags" placeholder="Enter user IDs">
        </Select>
      </Form.Item>
    </>
  )

  const renderChannelForm = () => {
    if (!editingChannel) return null

    switch (editingChannel.id) {
      case 'dingtalk':
        return renderDingtalkForm()
      case 'telegram':
        return renderTelegramForm()
      case 'discord':
        return renderDiscordForm()
      case 'slack':
        return renderSlackForm()
      case 'feishu':
        return renderFeishuForm()
      case 'whatsapp':
        return renderWhatsAppForm()
      case 'matrix':
        return renderMatrixForm()
      case 'email':
        return renderEmailForm()
      case 'qq':
        return renderQQForm()
      case 'mochat':
        return renderMoChatForm()
      default:
        return (
          <Form.Item name="enabled" label="Enable Channel" valuePropName="checked">
            <Switch />
          </Form.Item>
        )
    }
  }

  return (
    <div className="channels-page">
      <div className="page-header">
        <h2>Channels</h2>
        <p>Configure chat channels and integrations</p>
      </div>

      <Card className="settings-card">
        <Table
          dataSource={channels}
          columns={columns}
          loading={loading}
          rowKey="id"
          pagination={false}
        />
      </Card>

      <Modal
        title={
          <Space>
            <span>{getChannelIcon(editingChannel?.id || '')}</span>
            <span>Configure {editingChannel?.name}</span>
          </Space>
        }
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={() => form.submit()}
        width={700}
        okText="Save Configuration"
      >
        <Form form={form} onFinish={handleSave} layout="vertical" preserve={false}>
          {renderChannelForm()}
        </Form>
      </Modal>
    </div>
  )
}

function getChannelIcon(channelId: string): string {
  const icons: Record<string, string> = {
    console: '💬',
    telegram: '✈️',
    discord: '🎮',
    slack: '👔',
    feishu: '📱',
    dingtalk: '🔔',
    whatsapp: '📱',
    matrix: '💬',
    email: '📧',
    qq: '🐧',
    mochat: '💼',
  }
  return icons[channelId] || '📱'
}
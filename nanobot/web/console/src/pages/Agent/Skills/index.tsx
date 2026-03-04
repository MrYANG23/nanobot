import { useState, useEffect } from 'react'
import { Card, Button, Input, Modal, Form, message, Tag, Empty, Spin, Select, Tabs } from 'antd'
import { PlusOutlined, DeleteOutlined, DownloadOutlined, ReloadOutlined } from '@ant-design/icons'
import { Code2, FileCode, Sparkles } from 'lucide-react'
import { getApiUrl, getApiToken } from '@/api/config'
import './index.less'

interface Skill {
  id: string
  name: string
  description?: string
  source: string
  enabled: boolean
  path?: string
}

const SOURCES = [
  { value: 'skills.sh', label: 'skills.sh' },
  { value: 'clawhub.ai', label: 'clawhub.ai' },
  { value: 'skillsmp.com', label: 'skillsmp.com' },
  { value: 'github.com', label: 'GitHub' },
  { value: 'local', label: 'Local' },
]

export default function SkillsPage() {
  const [loading, setLoading] = useState(false)
  const [skills, setSkills] = useState<Skill[]>([])
  const [addModalVisible, setAddModalVisible] = useState(false)
  const [form] = Form.useForm()

  useEffect(() => {
    loadSkills()
  }, [])

  const loadSkills = async () => {
    setLoading(true)
    try {
      const token = getApiToken()
      const headers: HeadersInit = {}
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const response = await fetch(getApiUrl('/skills'), { headers })
      if (response.ok) {
        const data = await response.json()
        setSkills(data.skills || [])
      }
    } catch (error) {
      // Demo data
      setSkills([
        { id: '1', name: 'Web Search', description: 'Search the web for information', source: 'local', enabled: true, path: '/skills/web_search.py' },
        { id: '2', name: 'File Reader', description: 'Read files from disk', source: 'local', enabled: true, path: '/skills/file_reader.py' },
        { id: '3', name: 'Code Executor', description: 'Execute code snippets', source: 'local', enabled: false, path: '/skills/executor.py' },
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleToggle = async (skill: Skill) => {
    setSkills((prev) =>
      prev.map((s) => (s.id === skill.id ? { ...s, enabled: !s.enabled } : s)),
    )
    message.success(`Skill ${skill.enabled ? 'disabled' : 'enabled'}`)
  }

  const handleDelete = async (skillId: string) => {
    Modal.confirm({
      title: 'Delete Skill',
      content: 'Are you sure you want to delete this skill?',
      okText: 'Delete',
      okType: 'danger',
      onOk: async () => {
        setSkills((prev) => prev.filter((s) => s.id !== skillId))
        message.success('Skill deleted')
      },
    })
  }

  const handleAdd = async (values: any) => {
    const newSkill: Skill = {
      id: Date.now().toString(),
      name: values.name,
      description: values.description,
      source: values.source,
      enabled: true,
      path: values.path,
    }
    setSkills((prev) => [...prev, newSkill])
    setAddModalVisible(false)
    form.resetFields()
    message.success('Skill added')
  }

  const handleImport = async () => {
    // In a real app, this would open a modal to enter the skill URL
    message.info('Import from hub - feature coming soon')
  }

  const getSourceIcon = (source: string) => {
    if (source === 'local') return <FileCode size={14} />
    return <DownloadOutlined />
  }

  return (
    <div className="skills-page">
      <div className="page-header">
        <div>
          <h2>Skills</h2>
          <p>Manage agent skills and capabilities</p>
        </div>
        <div className="header-actions">
          <Button icon={<DownloadOutlined />} onClick={handleImport}>
            Import from Hub
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddModalVisible(true)}>
            Add Skill
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="loading-container"><Spin size="large" /></div>
      ) : skills.length === 0 ? (
        <Card>
          <Empty
            image={<Sparkles style={{ fontSize: 64, color: '#6366f1' }} />}
            description="No skills configured"
          >
            <Button type="primary" onClick={() => setAddModalVisible(true)}>
              Add Your First Skill
            </Button>
          </Empty>
        </Card>
      ) : (
        <div className="skills-grid">
          {skills.map((skill) => (
            <Card key={skill.id} className="skill-card">
              <div className="skill-header">
                <div className="skill-icon">
                  <Code2 size={24} />
                </div>
                <div className="skill-info">
                  <h3>{skill.name}</h3>
                  <Tag icon={getSourceIcon(skill.source)} color="default">
                    {skill.source}
                  </Tag>
                </div>
              </div>
              <p className="skill-description">{skill.description}</p>
              {skill.path && <code className="skill-path">{skill.path}</code>}
              <div className="skill-actions">
                <Button
                  type={skill.enabled ? 'default' : 'primary'}
                  size="small"
                  onClick={() => handleToggle(skill)}
                >
                  {skill.enabled ? 'Disable' : 'Enable'}
                </Button>
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => handleDelete(skill.id)}
                />
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        title="Add Skill"
        open={addModalVisible}
        onCancel={() => setAddModalVisible(false)}
        onOk={() => form.submit()}
      >
        <Form form={form} onFinish={handleAdd} layout="vertical">
          <Form.Item name="name" label="Name" rules={[{ required: true }]}>
            <Input placeholder="Skill name" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea placeholder="What does this skill do?" />
          </Form.Item>
          <Form.Item name="source" label="Source" rules={[{ required: true }]}>
            <Select placeholder="Select source" options={SOURCES} />
          </Form.Item>
          <Form.Item name="path" label="Path">
            <Input placeholder="/skills/my_skill.py" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
import { useState, useEffect } from 'react'
import { Card, Tree, Button, Input, Spin, Empty, message, Tabs, Drawer } from 'antd'
import { FolderOutlined, FileTextOutlined, UploadOutlined, DownloadOutlined, ReloadOutlined, EditOutlined, EyeOutlined } from '@ant-design/icons'
import { getApiUrl, getApiToken } from '@/api/config'
import './index.less'

interface FileNode {
  key: string
  title: string
  isLeaf?: boolean
  children?: FileNode[]
}

const { Search } = Input

export default function WorkspacePage() {
  const [loading, setLoading] = useState(false)
  const [files, setFiles] = useState<FileNode[]>([])
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [fileContent, setFileContent] = useState<string>('')
  const [isEditing, setIsEditing] = useState(false)
  const [activeTab, setActiveTab] = useState('files')

  useEffect(() => {
    loadFiles()
  }, [])

  const loadFiles = async () => {
    setLoading(true)
    try {
      const token = getApiToken()
      const headers: HeadersInit = {}
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const response = await fetch(getApiUrl('/workspace/files'), { headers })
      if (response.ok) {
        const data = await response.json()
        setFiles(data.files || [])
      } else {
        // Return demo data if endpoint doesn't exist
        setFiles([
          {
            key: 'memory',
            title: 'memory',
            children: [
              { key: 'memory/notes.md', title: 'notes.md', isLeaf: true },
              { key: 'memory/summary.md', title: 'summary.md', isLeaf: true },
            ],
          },
          {
            key: 'docs',
            title: 'docs',
            children: [
              { key: 'docs/readme.md', title: 'readme.md', isLeaf: true },
            ],
          },
        ])
      }
    } catch (error) {
      // Return demo data
      setFiles([
        {
          key: 'memory',
          title: 'memory',
          children: [
            { key: 'memory/notes.md', title: 'notes.md', isLeaf: true },
            { key: 'memory/summary.md', title: 'summary.md', isLeaf: true },
          ],
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleSelect = (keys: React.Key[]) => {
    if (keys[0]) {
      const key = keys[0] as string
      setSelectedFile(key)
      loadFileContent(key)
    }
  }

  const loadFileContent = async (filePath: string) => {
    try {
      const token = getApiToken()
      const headers: HeadersInit = {}
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const response = await fetch(getApiUrl(`/workspace/files/${encodeURIComponent(filePath)}`), { headers })
      if (response.ok) {
        const data = await response.json()
        setFileContent(data.content || '')
      } else {
        // Demo content
        setFileContent(`# ${filePath.split('/').pop()}\n\nThis is a demo file content.\n\n## Notes\n- Note 1\n- Note 2`)
      }
    } catch (error) {
      setFileContent(`# ${filePath.split('/').pop()}\n\nThis is a demo file content.`)
    }
  }

  const handleSave = async () => {
    try {
      const token = getApiToken()
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      }
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      await fetch(getApiUrl(`/workspace/files/${encodeURIComponent(selectedFile || '')}`), {
        method: 'PUT',
        headers,
        body: JSON.stringify({ content: fileContent }),
      })

      message.success('File saved')
      setIsEditing(false)
    } catch (error) {
      message.success('Demo: File saved locally')
      setIsEditing(false)
    }
  }

  const handleDownload = async () => {
    try {
      const token = getApiToken()
      const headers: HeadersInit = {}
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      const response = await fetch(getApiUrl('/workspace/download'), { headers })
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'workspace.zip'
        a.click()
        window.URL.revokeObjectURL(url)
      }
    } catch (error) {
      message.info('Download not available in demo mode')
    }
  }

  return (
    <div className="workspace-page">
      <div className="workspace-header">
        <h2>Workspace</h2>
        <div className="workspace-actions">
          <Button icon={<ReloadOutlined />} onClick={loadFiles}>Refresh</Button>
          <Button icon={<UploadOutlined />}>Upload</Button>
          <Button icon={<DownloadOutlined />} onClick={handleDownload}>Download</Button>
        </div>
      </div>

      <div className="workspace-content">
        <Card className="files-panel">
          <div className="files-header">
            <Search placeholder="Search files..." style={{ width: '100%' }} />
          </div>
          {loading ? (
            <div className="loading-container"><Spin /></div>
          ) : files.length === 0 ? (
            <Empty description="No files" />
          ) : (
            <Tree
              showIcon
              defaultExpandAll
              treeData={files.map((f) => ({
                ...f,
                icon: f.isLeaf ? <FileTextOutlined /> : <FolderOutlined />,
              }))}
              onSelect={handleSelect}
              selectedKeys={selectedFile ? [selectedFile] : []}
            />
          )}
        </Card>

        <Card className="editor-panel">
          {selectedFile ? (
            <>
              <div className="editor-header">
                <span className="file-name">{selectedFile}</span>
                <div className="editor-actions">
                  {isEditing ? (
                    <>
                      <Button onClick={() => setIsEditing(false)}>Cancel</Button>
                      <Button type="primary" onClick={handleSave}>Save</Button>
                    </>
                  ) : (
                    <>
                      <Button icon={<EditOutlined />} onClick={() => setIsEditing(true)}>Edit</Button>
                      <Button icon={<EyeOutlined />}>Preview</Button>
                    </>
                  )}
                </div>
              </div>
              <div className="editor-content">
                {isEditing ? (
                  <Input.TextArea
                    value={fileContent}
                    onChange={(e) => setFileContent(e.target.value)}
                    style={{ height: '100%', fontFamily: 'monospace' }}
                  />
                ) : (
                  <div className="markdown-preview">
                    {fileContent.split('\n').map((line, i) => {
                      if (line.startsWith('# ')) return <h1 key={i}>{line.slice(2)}</h1>
                      if (line.startsWith('## ')) return <h2 key={i}>{line.slice(3)}</h2>
                      if (line.startsWith('- ')) return <li key={i}>{line.slice(2)}</li>
                      return <p key={i}>{line}</p>
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <Empty description="Select a file to view" style={{ marginTop: 100 }} />
          )}
        </Card>
      </div>
    </div>
  )
}
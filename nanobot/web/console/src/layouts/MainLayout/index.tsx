import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Layout, Menu } from 'antd'
import {
  MessageSquare,
  Wifi,
  UsersRound,
  CalendarClock,
  Briefcase,
  Sparkles,
  Plug,
  Settings,
  Box,
  Globe,
} from 'lucide-react'
import './index.less'

const { Sider, Header, Content } = Layout

const menuItems = [
  {
    key: '/chat',
    icon: <MessageSquare size={18} />,
    label: 'Chat',
  },
  {
    key: 'control',
    icon: <Settings size={18} />,
    label: 'Control',
    children: [
      {
        key: '/control/channels',
        icon: <Wifi size={16} />,
        label: 'Channels',
      },
      {
        key: '/control/sessions',
        icon: <UsersRound size={16} />,
        label: 'Sessions',
      },
    ],
  },
  {
    key: 'agent',
    icon: <Briefcase size={18} />,
    label: 'Agent',
    children: [
      {
        key: '/agent/workspace',
        icon: <Briefcase size={16} />,
        label: 'Workspace',
      },
      {
        key: '/agent/skills',
        icon: <Sparkles size={16} />,
        label: 'Skills',
      },
      {
        key: '/agent/mcp',
        icon: <Plug size={16} />,
        label: 'MCP',
      },
      {
        key: '/agent/config',
        icon: <Settings size={16} />,
        label: 'Config',
      },
    ],
  },
  {
    key: 'settings',
    icon: <Box size={18} />,
    label: 'Settings',
    children: [
      {
        key: '/settings/models',
        icon: <Box size={16} />,
        label: 'Models',
      },
      {
        key: '/settings/environments',
        icon: <Globe size={16} />,
        label: 'Environments',
      },
    ],
  },
]

function getPageTitle(pathname: string): string {
  const pageMap: Record<string, string> = {
    '/chat': 'Chat',
    '/control/channels': 'Channels',
    '/control/sessions': 'Sessions',
    '/agent/workspace': 'Workspace',
    '/agent/skills': 'Skills',
    '/agent/mcp': 'MCP',
    '/agent/config': 'Agent Config',
    '/settings/models': 'Models',
    '/settings/environments': 'Environments',
  }
  return pageMap[pathname] || 'nanobot'
}

export default function MainLayout() {
  const navigate = useNavigate()
  const location = useLocation()

  const handleMenuClick = (e: { key: string }) => {
    navigate(e.key)
  }

  // Find selected keys
  const selectedKeys = [location.pathname]
  const openKeys = menuItems
    .filter((item) => item.children?.some((child) => child.key === location.pathname))
    .map((item) => item.key)

  return (
    <Layout className="main-layout">
      <Sider width={240} className="main-sider" collapsible={false}>
        <div className="logo">
          <div className="logo-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z"/>
              <circle cx="8" cy="14" r="2"/>
              <circle cx="16" cy="14" r="2"/>
            </svg>
          </div>
          <div className="logo-text">
            <h1>nanobot</h1>
            <p>Personal AI Assistant</p>
          </div>
        </div>
        <Menu
          mode="inline"
          selectedKeys={selectedKeys}
          defaultOpenKeys={openKeys}
          items={menuItems}
          onClick={handleMenuClick}
          className="main-menu"
        />
      </Sider>
      <Layout>
        <Header className="main-header">
          <div className="header-title">{getPageTitle(location.pathname)}</div>
          <div className="header-actions">
            <span className="version">v1.0.0</span>
          </div>
        </Header>
        <Content className="main-content">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
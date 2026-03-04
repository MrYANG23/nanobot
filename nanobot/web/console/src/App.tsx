import { Routes, Route, Navigate } from 'react-router-dom'
import MainLayout from './layouts/MainLayout'
import ChatPage from './pages/Chat'
import ModelsPage from './pages/Settings/Models'
import EnvironmentsPage from './pages/Settings/Environments'
import ChannelsPage from './pages/Control/Channels'
import SessionsPage from './pages/Control/Sessions'
import WorkspacePage from './pages/Agent/Workspace'
import SkillsPage from './pages/Agent/Skills'
import MCPPage from './pages/Agent/MCP'
import AgentConfigPage from './pages/Agent/Config'

function App() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Navigate to="/chat" replace />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="settings/models" element={<ModelsPage />} />
        <Route path="settings/environments" element={<EnvironmentsPage />} />
        <Route path="control/channels" element={<ChannelsPage />} />
        <Route path="control/sessions" element={<SessionsPage />} />
        <Route path="agent/workspace" element={<WorkspacePage />} />
        <Route path="agent/skills" element={<SkillsPage />} />
        <Route path="agent/mcp" element={<MCPPage />} />
        <Route path="agent/config" element={<AgentConfigPage />} />
      </Route>
    </Routes>
  )
}

export default App
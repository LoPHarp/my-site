import { Route, Routes } from 'react-router-dom'
import SmoothScroll from './components/SmoothScroll.jsx'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Works from './pages/Works.jsx'
import Project from './pages/Project.jsx'
import TelegramParser from './pages/TelegramParser.jsx'
import TelegramSender from './pages/TelegramSender.jsx'
import TelegramMultitool from './pages/TelegramMultitool.jsx'
import Novostroy from './pages/Novostroy.jsx'
import PasswordVault from './pages/PasswordVault.jsx'
import NexusGrid from './pages/NexusGrid.jsx'
import WebSocketDaemon from './pages/WebSocketDaemon.jsx'
import CipherSort from './pages/CipherSort.jsx'
import WorkspaceManager from './pages/WorkspaceManager.jsx'
import EspAudit from './pages/EspAudit.jsx'
import NeonFront from './pages/NeonFront.jsx'
import RoutingSimulator from './pages/RoutingSimulator.jsx'
import City from './pages/City.jsx'
import Services from './pages/Services.jsx'
import Contacts from './pages/Contacts.jsx'
import NotFound from './pages/NotFound.jsx'

export default function App() {
  return (
    <SmoothScroll>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/city" element={<City />} />
          <Route path="/works" element={<Works />} />
          <Route path="/works/telegram-parser" element={<TelegramParser />} />
          <Route path="/works/telegram-sender" element={<TelegramSender />} />
          <Route path="/works/telegram-multitool" element={<TelegramMultitool />} />
          <Route path="/works/novostroy" element={<Novostroy />} />
          <Route path="/works/password-vault" element={<PasswordVault />} />
          <Route path="/works/nexus-grid" element={<NexusGrid />} />
          <Route path="/works/websocket-daemon" element={<WebSocketDaemon />} />
          <Route path="/works/ciphersort" element={<CipherSort />} />
          <Route path="/works/esp32-wifi-audit" element={<EspAudit />} />
          <Route path="/works/neon-front" element={<NeonFront />} />
          <Route path="/works/workspace-manager" element={<WorkspaceManager />} />
          <Route path="/works/routing-simulator" element={<RoutingSimulator />} />
          <Route path="/works/:slug" element={<Project />} />
          <Route path="/services" element={<Services />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Layout>
    </SmoothScroll>
  )
}

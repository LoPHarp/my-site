// Портфолио для работодателей: /my-site/portfolio/. Для посетителя это отдельный сайт:
// свои шапка, главная, страницы проектов и 3D-город, ссылок на основной сайт нет и обратно тоже.
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/unbounded'
import '@fontsource-variable/inter'
import '../styles/global.css'
import './portfolio.css'
import { LANGS, applyLang, loadLang, setLangUrl, useText } from '../lib/i18n.js'
import { startScale } from '../lib/scale.js'
import { SiteContext } from '../lib/site.js'
import SmoothScroll from '../components/SmoothScroll.jsx'
import Layout from '../components/Layout.jsx'
import TelegramParser from '../pages/TelegramParser.jsx'
import TelegramSender from '../pages/TelegramSender.jsx'
import Novostroy from '../pages/Novostroy.jsx'
import PasswordVault from '../pages/PasswordVault.jsx'
import NexusGrid from '../pages/NexusGrid.jsx'
import WebSocketDaemon from '../pages/WebSocketDaemon.jsx'
import CipherSort from '../pages/CipherSort.jsx'
import WorkspaceManager from '../pages/WorkspaceManager.jsx'
import EspAudit from '../pages/EspAudit.jsx'
import NeonFront from '../pages/NeonFront.jsx'
import City from '../pages/City.jsx'
import Home from './Home.jsx'
import { Bottom, Top } from './Frame.jsx'

const SITE = { portfolio: true, hidden: [] }
// На страницах проектов кнопки «Заказать похожее» нет: здесь человек смотрит работы, а не заказывает.
const PROJECT = { portfolio: true, hidden: ['/contacts'] }

const path = window.location.pathname
setLangUrl((lang) => `${path}${lang === 'en' ? '' : `?lang=${lang}`}${window.location.hash}`)
// Мельче 92% не уменьшаем: на небольших окнах текст и картинки должны оставаться крупными.
startScale(0.92)

const project = (page) => <SiteContext.Provider value={PROJECT}>{page}</SiteContext.Provider>

function App() {
  const t = useText('portfolio')
  return (
    <SiteContext.Provider value={SITE}>
      <SmoothScroll>
        <Layout Top={Top} Bottom={Bottom} brand={t.name} home={{ title: t.pageTitle, description: t.description }} music={false}>
          <Routes>
            <Route path="/" element={<Home />} />
            {/* /#projects стоит в его LinkedIn: открывает страницу сразу на проектах. Не убирать. */}
            <Route path="/projects" element={<Home />} />
            <Route path="/works" element={<Home />} />
            <Route path="/contacts" element={<Home />} />
            <Route path="/city" element={<City />} />
            <Route path="/works/telegram-parser" element={project(<TelegramParser />)} />
            <Route path="/works/telegram-sender" element={project(<TelegramSender />)} />
            <Route path="/works/novostroy" element={project(<Novostroy />)} />
            <Route path="/works/password-vault" element={project(<PasswordVault />)} />
            <Route path="/works/nexus-grid" element={project(<NexusGrid />)} />
            <Route path="/works/websocket-daemon" element={project(<WebSocketDaemon />)} />
            <Route path="/works/ciphersort" element={project(<CipherSort />)} />
            <Route path="/works/esp32-wifi-audit" element={project(<EspAudit />)} />
            <Route path="/works/neon-front" element={project(<NeonFront />)} />
            <Route path="/works/workspace-manager" element={project(<WorkspaceManager />)} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </SmoothScroll>
    </SiteContext.Provider>
  )
}

// Всегда открывается по-английски, другой язык только по ?lang= (его ставит переключатель).
const asked = new URLSearchParams(window.location.search).get('lang')
loadLang(LANGS.some((l) => l.id === asked) ? asked : 'en').then((data) => {
  applyLang(data)
  createRoot(document.getElementById('root')).render(<HashRouter><App /></HashRouter>)
})

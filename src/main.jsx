import React from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource-variable/unbounded'
import '@fontsource-variable/inter'
import './styles/global.css'
import App from './App.jsx'

// Масштаб интерфейса: при отдалении страницы до 60% всё остаётся того же размера, что на 100%
// (ширина 1920 -> 3200px), дальше сайт уже уменьшается. На узких экранах включается компактная раскладка.
const setScale = () => {
  const s = Math.min(Math.max(window.innerWidth / 1920, 1), 3200 / 1920)
  document.documentElement.style.setProperty('--s', s.toFixed(4))
}
setScale()
window.addEventListener('resize', setScale)

// HashRouter: ссылки вида /my-site/#/works переживают обновление страницы на GitHub Pages.
createRoot(document.getElementById('root')).render(
  <HashRouter>
    <App />
  </HashRouter>,
)

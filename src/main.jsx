import React from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource-variable/unbounded'
import '@fontsource-variable/inter'
import './styles/global.css'
import App from './App.jsx'
import { initLang } from './lib/i18n.js'
import { startScale } from './lib/scale.js'

startScale()

// HashRouter: ссылки вида /my-site/#/works переживают обновление страницы на GitHub Pages.
initLang().then(() => {
  createRoot(document.getElementById('root')).render(
    <HashRouter>
      <App />
    </HashRouter>,
  )
})

import React from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource-variable/unbounded'
import '@fontsource-variable/inter'
import './styles/global.css'
import App from './App.jsx'

// HashRouter: ссылки вида /my-site/#/works переживают обновление страницы на GitHub Pages.
createRoot(document.getElementById('root')).render(
  <HashRouter>
    <App />
  </HashRouter>,
)

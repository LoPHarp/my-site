import React, { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/unbounded'
import '@fontsource-variable/inter'
import { LANGS, applyLang, loadLang, useLang, useText } from '../lib/i18n.js'
import Portfolio from './Portfolio.jsx'
import './portfolio.css'

// Страница для работодателей: всегда открывается по-английски, другой язык только по ?lang=.
// Выбор языка на основном сайте здесь не учитывается.
const asked = new URLSearchParams(window.location.search).get('lang')
const first = LANGS.some((l) => l.id === asked) ? asked : 'en'

async function show(lang) {
  applyLang(await loadLang(lang))
}

function App() {
  const lang = useLang()
  const t = useText('portfolio')

  useEffect(() => { document.title = t.pageTitle }, [t])

  const pick = (e, id) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    window.history.replaceState(null, '', id === 'en' ? window.location.pathname : `?lang=${id}`)
    show(id)
  }

  return <Portfolio lang={lang} onLang={pick} />
}

show(first).then(() => createRoot(document.getElementById('root')).render(<App />))

import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { LANGS, langUrl, useLang, useText } from '../lib/i18n.js'
import { useSwitchLang } from './Layout.jsx'

export default function LangSwitch() {
  const lang = useLang()
  const t = useText('site')
  const switchLang = useSwitchLang()
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const button = useRef(null)
  useLocation() // ссылки в списке ведут на текущую страницу, поэтому обновляются вместе с адресом

  useEffect(() => {
    if (!open) return
    const outside = (e) => { if (!root.current.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') { setOpen(false); button.current.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const pick = (e, id) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    setOpen(false)
    button.current.focus({ preventScroll: true })
    switchLang(id)
  }

  return (
    <div className="lang" ref={root}>
      <button ref={button} className="lang__btn" aria-expanded={open} aria-controls="lang-list" aria-label={`${t.nav.language}: ${LANGS.find((l) => l.id === lang).name}`} onClick={() => setOpen(!open)}>
        {LANGS.find((l) => l.id === lang).code}
        <svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" /></svg>
      </button>
      <ul id="lang-list" className="lang__list" hidden={!open}>
        {LANGS.map((l) => (
          <li key={l.id}>
            <a href={langUrl(l.id)} lang={l.id} hrefLang={l.id} aria-current={l.id === lang ? 'true' : undefined} onClick={(e) => pick(e, l.id)}>{l.name}</a>
          </li>
        ))}
      </ul>
    </div>
  )
}

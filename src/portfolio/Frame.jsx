import { useLocation } from 'react-router-dom'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import LangSwitch from '../components/LangSwitch.jsx'
import { contacts } from '../data/services.js'
import { useText } from '../lib/i18n.js'

const LINKEDIN = { id: 'linkedin', label: 'LinkedIn', value: 'denys-manuilov', href: 'https://www.linkedin.com/in/denys-manuilov' }

export function Contacts() {
  const { contacts: names } = useText('site')
  return (
    <ul className="pf-contacts">
      {[...contacts, LINKEDIN].map((c) => (
        <li key={c.id}>
          <a href={c.href} {...(c.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})} data-cursor="link">
            <span>{c.label || names[c.id]}</span>{c.value}
          </a>
        </li>
      ))}
    </ul>
  )
}

export function Top() {
  const { pathname } = useLocation()
  const t = useText('portfolio')
  const { nav } = useText('site')
  const link = (to, label, home) => (
    <Magnetic>
      <TLink to={to} className={`nav__link${home ? ' nav__link--home' : ''}${pathname === to ? ' is-active' : ''}`} data-cursor="link">{label}</TLink>
    </Magnetic>
  )
  return (
    <header className="header">
      <TLink to="/" className="logo" data-cursor="link" aria-label={t.name}>
        <span className="logo__mark" />
        {t.name.split(' ')[0]}
      </TLink>
      <nav className="nav">
        <div className="nav__group">
          {link('/', t.navHome, true)}
          {link('/city', nav.city)}
        </div>
      </nav>
      <LangSwitch />
    </header>
  )
}

export function Bottom() {
  const t = useText('portfolio')
  return (
    <footer className="footer" id="contacts">
      <p className="footer__cta">{t.end}</p>
      <Contacts />
    </footer>
  )
}

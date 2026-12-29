import { useLocation } from 'react-router-dom'
import TLink from '../components/TLink.jsx'
import Magnetic from '../components/Magnetic.jsx'
import LangSwitch from '../components/LangSwitch.jsx'
import { contacts } from '../data/services.js'
import { useText } from '../lib/i18n.js'
import Icon from './Icon.jsx'

const LINKEDIN = { id: 'linkedin', label: 'LinkedIn', value: 'denys-manuilov', href: 'https://www.linkedin.com/in/denys-manuilov' }

export function Contacts() {
  const { contacts: names } = useText('site')
  return (
    <ul className="pf-contacts">
      {[...contacts, LINKEDIN].map((c) => (
        <li key={c.id}>
          <a href={c.href} {...(c.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})} data-cursor="link">
            <Icon name={c.id} />
            <span><small>{c.label || names[c.id]}</small>{c.value}</span>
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
  const link = (to, label, icon, home) => (
    <Magnetic>
      <TLink to={to} className={`nav__link${home ? ' nav__link--home' : ''}${pathname === to ? ' is-active' : ''}`} data-cursor="link"><Icon name={icon} />{label}</TLink>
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
          {link('/', t.navHome, 'grid', true)}
          {link('/city', nav.city, 'city')}
        </div>
      </nav>
      <LangSwitch />
    </header>
  )
}

export function Bottom() {
  return (
    <footer className="footer pf-foot" id="contacts">
      <Contacts />
    </footer>
  )
}

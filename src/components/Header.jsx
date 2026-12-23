import { useLocation } from 'react-router-dom'
import TLink from './TLink.jsx'
import Magnetic from './Magnetic.jsx'
import LangSwitch from './LangSwitch.jsx'
import { useText } from '../lib/i18n.js'

const links = [
  { to: '/', id: 'home' },
  { to: '/works', id: 'works' },
  { to: '/services', id: 'services' },
  { to: '/contacts', id: 'contacts' },
]

export default function Header() {
  const { pathname } = useLocation()
  const { nav } = useText('site')
  const isActive = (to) => (to === '/' ? pathname === '/' : pathname.startsWith(to))
  return (
    <header className="header">
      <TLink to="/" className="logo" data-cursor="link">
        <span className="logo__mark" />
        Denys
      </TLink>
      <nav className="nav">
        {links.map((l) => (
          <Magnetic key={l.to}>
            <TLink to={l.to} className={`nav__link${isActive(l.to) ? ' is-active' : ''}`} data-cursor="link">
              {nav[l.id]}
            </TLink>
          </Magnetic>
        ))}
      </nav>
      <LangSwitch />
    </header>
  )
}

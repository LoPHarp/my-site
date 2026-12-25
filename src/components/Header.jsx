import { useLocation } from 'react-router-dom'
import TLink from './TLink.jsx'
import Magnetic from './Magnetic.jsx'
import LangSwitch from './LangSwitch.jsx'
import { useText } from '../lib/i18n.js'

const links = [
  { to: '/', id: 'home' },
  // Работы и город из тех же работ: один блок, две отдельные ссылки.
  [{ to: '/works', id: 'works' }, { to: '/city', id: 'city' }],
  { to: '/services', id: 'services' },
  { to: '/contacts', id: 'contacts' },
]

export default function Header() {
  const { pathname } = useLocation()
  const { nav } = useText('site')
  const isActive = (to) => (to === '/' ? pathname === '/' : pathname.startsWith(to))
  const link = (l) => (
    <Magnetic key={l.to}>
      <TLink to={l.to} className={`nav__link${l.to === '/' ? ' nav__link--home' : ''}${isActive(l.to) ? ' is-active' : ''}`} data-cursor="link">
        {nav[l.id]}
      </TLink>
    </Magnetic>
  )
  return (
    <header className="header">
      <TLink to="/" className="logo" data-cursor="link">
        <span className="logo__mark" />
        Denys
      </TLink>
      <nav className="nav">
        {links.map((l) => (Array.isArray(l)
          ? <div className="nav__group" key="works">{l.map(link)}</div>
          : link(l)))}
      </nav>
      <LangSwitch />
    </header>
  )
}

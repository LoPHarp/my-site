import { useLocation } from 'react-router-dom'
import TLink from './TLink.jsx'
import Magnetic from './Magnetic.jsx'

const links = [
  { to: '/', label: 'Главная' },
  { to: '/works', label: 'Работы' },
  { to: '/services', label: 'Услуги' },
  { to: '/contacts', label: 'Контакты' },
]

export default function Header() {
  const { pathname } = useLocation()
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
              {l.label}
            </TLink>
          </Magnetic>
        ))}
      </nav>
    </header>
  )
}

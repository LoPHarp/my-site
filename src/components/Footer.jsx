import TLink from './TLink.jsx'
import { contacts } from '../data/services.js'

export default function Footer() {
  return (
    <footer className="footer">
      <TLink to="/contacts" className="footer__cta" data-cursor="link">
        Есть задача?<span className="accent"> Напишите&nbsp;→</span>
      </TLink>
      <div className="footer__row">
        <span>© {new Date().getFullYear()} Denys</span>
        <a href={contacts.telegram.href} target="_blank" rel="noreferrer">Telegram</a>
        <a href={contacts.github.href} target="_blank" rel="noreferrer">GitHub</a>
      </div>
    </footer>
  )
}

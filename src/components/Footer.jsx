import TLink from './TLink.jsx'
import { contacts } from '../data/services.js'
import { useText } from '../lib/i18n.js'

export default function Footer() {
  const { footer } = useText('site')
  return (
    <footer className="footer">
      <TLink to="/contacts" className="footer__cta" data-cursor="link">
        {footer.question}<span className="accent"> {footer.action}&nbsp;→</span>
      </TLink>
      <div className="footer__row">
        <span>© {new Date().getFullYear()} Denys</span>
        {contacts.filter((c) => c.id !== 'email').map((c) => <a key={c.id} href={c.href} target="_blank" rel="noreferrer">{c.label}</a>)}
      </div>
    </footer>
  )
}

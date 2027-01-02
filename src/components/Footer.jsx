import { useLocation } from 'react-router-dom'
import TLink from './TLink.jsx'
import { contacts } from '../data/services.js'
import { useText } from '../lib/i18n.js'

export default function Footer() {
  const { footer } = useText('site')
  // На «Контактах» призыв написать лишний: контакты прямо над ним.
  const cta = useLocation().pathname !== '/contacts'
  return (
    <footer className={cta ? 'footer' : 'footer footer--plain'}>
      {cta && (
        <TLink to="/contacts" className="footer__cta" data-cursor="link">
          {footer.question}<span className="accent"> {footer.action}&nbsp;→</span>
        </TLink>
      )}
      <div className="footer__row">
        <span>© {new Date().getFullYear()} Denys</span>
        {contacts.filter((c) => c.label).map((c) => <a key={c.id} href={c.href} target="_blank" rel="noreferrer">{c.label}</a>)}
      </div>
    </footer>
  )
}

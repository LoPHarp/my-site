import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'
import { useText } from '../lib/i18n.js'

export default function NotFound() {
  const t = useText('site').notFound
  return (
    <>
      <PageHead kicker="404" title={t.title} />
      <section className="section">
        <TLink to="/" className="btn" data-cursor="link">{t.back} →</TLink>
      </section>
    </>
  )
}

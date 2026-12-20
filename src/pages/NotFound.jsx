import PageHead from '../components/PageHead.jsx'
import TLink from '../components/TLink.jsx'

export default function NotFound() {
  return (
    <>
      <PageHead kicker="404" title="Такой страницы нет" />
      <section className="section">
        <TLink to="/" className="btn" data-cursor="link">На главную →</TLink>
      </section>
    </>
  )
}

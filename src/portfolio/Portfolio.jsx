import { LANGS, media, useText } from '../lib/i18n.js'
import { contacts } from '../data/services.js'

const BASE = import.meta.env.BASE_URL
const GH = 'https://github.com/LoPHarp'

// Названия, стек и описания: src/locales/<язык>/portfolio.json
const commercial = [
  { id: 'novostroy', cover: 'novostroy/card', page: 'novostroy', site: 'https://novostroyconstruction.com.cy/' },
  { id: 'parser', cover: 'parser/card', page: 'telegram-parser', code: `${GH}/Telegram-parser` },
  { id: 'sender', cover: 'sender/card', page: 'telegram-sender', code: `${GH}/Telegram-broadcaster` },
  { id: 'daemon', cover: 'daemon/card', page: 'websocket-daemon', code: `${GH}/WebSocketDaemon` },
]

const other = [
  { id: 'workspace', cover: 'workspace/card', page: 'workspace-manager', code: `${GH}/Ultimate-Workspace-Manager` },
  { id: 'ciphersort', cover: 'ciphersort/teal-card', page: 'ciphersort', code: `${GH}/CipherSort` },
  { id: 'esp', cover: 'esp/red-card', page: 'esp32-wifi-audit', code: `${GH}/ESP-Audit-Framework` },
  { id: 'nexus', cover: 'nexus/card', page: 'nexus-grid', code: `${GH}/nexus-grid` },
  { id: 'vault', cover: 'vault/logo', page: 'password-vault' },
  { id: 'neon', cover: 'neonfront/card', page: 'neon-front', play: `${BASE}neonfront/` },
]

// Без своей страницы на сайте
const more = [
  { id: 'city', open: '#/city' },
  { id: 'routing', code: `${GH}/NetworkRoutingSim` },
  { id: 'neural', code: `${GH}/Qt-AI-Processing-Toolkit` },
]

const LINKEDIN = { id: 'linkedin', label: 'LinkedIn', value: 'denys-manuilov', href: 'https://www.linkedin.com/in/denys-manuilov' }

function Arrow() {
  return (
    <svg className="arrow" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M3 9 9 3M4 3h5v5" />
    </svg>
  )
}

const external = (href) => (href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})

function Out({ href, children }) {
  return <a className="out" href={href} {...external(href)}>{children}<Arrow /></a>
}

function Project({ item, lang, t }) {
  const p = t.projects[item.id]
  // Подробный разбор проекта на основном сайте, на том же языке.
  const details = item.page && `${BASE}${lang}/#/works/${item.page}`
  const main = item.site || details || item.code || `${BASE}${lang}/${item.open}`
  return (
    <article className="work">
      {item.cover && (
        <a className="work__cover" href={main} tabIndex={-1} aria-hidden="true" {...external(main)}>
          <img src={media(`${item.cover}-poster.webp`)} alt="" width="880" height="680" loading="lazy" decoding="async" />
        </a>
      )}
      <div className="work__text">
        <h3>{p.title}</h3>
        <p className="work__stack">{p.stack}</p>
        <p>{p.text}</p>
        <p className="work__links">
          {item.site && <Out href={item.site}>{t.links.site}</Out>}
          {item.play && <Out href={item.play}>{t.links.play}</Out>}
          {item.open && <Out href={`${BASE}${lang}/${item.open}`}>{t.links.open}</Out>}
          {details && <Out href={details}>{t.links.details}</Out>}
          {item.code && <Out href={item.code}>{t.links.code}</Out>}
        </p>
      </div>
    </article>
  )
}

export default function Portfolio({ lang, onLang }) {
  const t = useText('portfolio')
  const site = useText('site')
  const about = useText('about')
  const all = [...contacts, LINKEDIN]
  const label = (c) => c.label || site.contacts[c.id]

  return (
    <div className="page">
      <header className="top">
        <a href={`${BASE}${lang}/`}>{t.fullSite}<Arrow /></a>
        <nav aria-label={site.nav.language}>
          {LANGS.map((l) => (
            <a key={l.id} href={l.id === 'en' ? `${BASE}portfolio/` : `?lang=${l.id}`} hrefLang={l.id} aria-current={l.id === lang ? 'true' : undefined} onClick={(e) => onLang(e, l.id)}>{l.code}</a>
          ))}
        </nav>
      </header>

      <main>
        <section className="intro">
          <div className="intro__text">
            <h1>{t.name}</h1>
            <p className="intro__role">{t.role}</p>
            <p className="intro__summary">{t.summary}</p>
            <p className="intro__where">{t.where}</p>
            <ul className="contacts">
              {all.map((c) => (
                <li key={c.id}>
                  <span>{label(c)}</span>
                  <Out href={c.href}>{c.value}</Out>
                </li>
              ))}
            </ul>
          </div>
          <img className="intro__photo" src={`${BASE}avatar.webp`} alt={t.name} width="757" height="1003" />
        </section>

        <section className="block commercial">
          <h2>{t.commercialTitle}</h2>
          {commercial.map((item) => <Project key={item.id} item={item} lang={lang} t={t} />)}
        </section>

        <section className="block">
          <h2>{t.otherTitle}</h2>
          <div className="grid">
            {other.map((item) => <Project key={item.id} item={item} lang={lang} t={t} />)}
          </div>
          <div className="grid grid--text">
            {more.map((item) => <Project key={item.id} item={item} lang={lang} t={t} />)}
          </div>
        </section>

        <section className="block">
          <h2>{t.skillsTitle}</h2>
          <dl className="rows">
            {t.skills.map((s) => (
              <div key={s.name}><dt>{s.name}</dt><dd>{s.text}</dd></div>
            ))}
          </dl>
        </section>

        <section className="block">
          <h2>{t.educationTitle}</h2>
          <dl className="rows">
            {t.education.map((e) => (
              <div key={e.when}><dt>{e.when}</dt><dd><strong>{e.title}</strong><br />{e.text}</dd></div>
            ))}
          </dl>
          <p className="small">{about.small}</p>
        </section>
      </main>

      <footer className="end">
        <p>{t.end}</p>
        <p className="end__links">
          {all.map((c) => <Out key={c.id} href={c.href}>{label(c)}</Out>)}
        </p>
      </footer>
    </div>
  )
}

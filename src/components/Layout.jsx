import { createContext, useCallback, useContext, useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap.js'
import { useLenisInstance } from './SmoothScroll.jsx'
import Header from './Header.jsx'
import Footer from './Footer.jsx'
import CircuitBackground from './CircuitBackground.jsx'
import SoundWaves from './SoundWaves.jsx'
import { LANGS, applyLang, loadLang, rememberLang, useLang, useText } from '../lib/i18n.js'

const TransitionContext = createContext(() => {})
export const useTransitionNav = () => useContext(TransitionContext)
const SwitchLangContext = createContext(() => {})
export const useSwitchLang = () => useContext(SwitchLangContext)

const sectionOf = (path) => (path === '/' ? 'home' : path.startsWith('/works') ? 'works' : path === '/services' ? 'services' : path === '/contacts' ? 'contacts' : undefined)

// Шрифты нового алфавита загружаем до показа страницы: заголовки режутся на строки и буквы сразу.
function loadFonts({ home }) {
  const css = getComputedStyle(document.documentElement)
  const text = home.title + home.titleAccent + home.lead
  const fonts = ['--font-display', '--font-body'].map((v) => document.fonts.load(`700 16px ${css.getPropertyValue(v)}`, text))
  return Promise.race([Promise.allSettled(fonts), new Promise((done) => setTimeout(done, 2500))])
}

// Шапка, подвал, подписи вкладки и музыка заменяются: этим же каркасом пользуется /portfolio/.
export default function Layout({ children, Top = Header, Bottom = Footer, brand = 'Denys', home, music = true }) {
  const navigate = useNavigate()
  const location = useLocation()
  const lenis = useLenisInstance()
  const veil = useRef(null)
  const label = useRef(null)
  const busy = useRef(false)
  const lang = useLang()
  const texts = useText()
  const { nav, meta, notFound } = texts.site

  // Заголовок вкладки
  useEffect(() => {
    const path = location.pathname
    const name = path === '/city' ? nav.city : path.startsWith('/works/') ? texts[path.slice(7)]?.card?.title : nav[sectionOf(path)]
    document.title = path === '/' ? home?.title || meta.title : `${name || notFound.title} · ${brand}`
    document.querySelector('meta[name="description"]').content = home?.description || meta.description
  }, [location.pathname, texts, nav, meta, notFound, brand, home?.title, home?.description])

  // Первый заход: занавес уезжает вверх.
  useGSAP(() => {
    gsap.set(veil.current, { yPercent: 0 })
    gsap.to(veil.current, { yPercent: -100, duration: 0.9, ease: 'expo.inOut', delay: 0.15 })
  }, [])

  const go = useCallback(
    (to) => {
      if (busy.current || to === location.pathname) return
      busy.current = true
      label.current.textContent = (to === '/city' ? nav.city : nav[sectionOf(to)]) || ''
      gsap
        .timeline({ onComplete: () => (busy.current = false) })
        .set(veil.current, { yPercent: 100 })
        .to(veil.current, { yPercent: 0, duration: 0.7, ease: 'expo.inOut' })
        .fromTo(label.current, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.4, ease: 'power3.out' }, '-=0.3')
        .add(() => {
          navigate(to)
          if (lenis) lenis.scrollTo(0, { immediate: true })
          else window.scrollTo(0, 0)
          ScrollTrigger.refresh()
        })
        .to(label.current, { yPercent: -100, opacity: 0, duration: 0.35, ease: 'power3.in' }, '+=0.15')
        .to(veil.current, { yPercent: -100, duration: 0.8, ease: 'expo.inOut' }, '-=0.15')
    },
    [navigate, location.pathname, lenis, nav],
  )

  // Смена языка под тем же занавесом: человек остаётся на той же странице и на том же месте.
  const switchLang = useCallback(async (id) => {
    if (busy.current) return
    if (id === lang) { rememberLang(id); return }
    busy.current = true
    label.current.textContent = LANGS.find((l) => l.id === id).name
    const next = loadLang(id).then(async (data) => { await loadFonts(data.texts.site); return data })
    const cover = gsap.timeline()
      .set(veil.current, { yPercent: 100 })
      .to(veil.current, { yPercent: 0, duration: 0.6, ease: 'expo.inOut' })
      .fromTo(label.current, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.35, ease: 'power3.out' }, '-=0.25')
    let data
    try {
      [data] = await Promise.all([next, cover.then()])
    } catch {
      // Сайт обновился, пока вкладка была открыта, и старых файлов уже нет: открываем свежую версию на нужном языке.
      rememberLang(id)
      window.location.reload()
      return
    }
    flushSync(() => applyLang(data))
    rememberLang(id)
    ScrollTrigger.refresh()
    gsap.timeline({ onComplete: () => (busy.current = false) })
      .to(label.current, { yPercent: -100, opacity: 0, duration: 0.3, ease: 'power3.in' })
      .to(veil.current, { yPercent: -100, duration: 0.7, ease: 'expo.inOut' }, '-=0.1')
  }, [lang])

  return (
    <TransitionContext.Provider value={go}>
      {location.pathname !== '/city' && <CircuitBackground />}
      <SwitchLangContext.Provider value={switchLang}>
        <Top />
      </SwitchLangContext.Provider>
      <main key={lang + location.pathname}>{children}</main>
      {location.pathname !== '/city' && <Bottom />}
      {music && <SoundWaves hidden={location.pathname === '/works/neon-front'} />}
      <div className="veil" ref={veil} aria-hidden="true">
        <span className="veil__label" ref={label} />
      </div>
    </TransitionContext.Provider>
  )
}

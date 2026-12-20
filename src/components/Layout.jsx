import { createContext, useCallback, useContext, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap.js'
import { useLenisInstance } from './SmoothScroll.jsx'
import Header from './Header.jsx'
import Footer from './Footer.jsx'
import Cursor from './Cursor.jsx'
import CursorSwitch from './CursorSwitch.jsx'
import CircuitBackground from './CircuitBackground.jsx'

const TransitionContext = createContext(() => {})
export const useTransitionNav = () => useContext(TransitionContext)

export default function Layout({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const lenis = useLenisInstance()
  const veil = useRef(null)
  const label = useRef(null)
  const busy = useRef(false)
  const [cursor, setCursorState] = useState(() => (['trail', 'dot', 'label', 'sparks'].includes(localStorage.getItem('cursor')) ? localStorage.getItem('cursor') : 'trail'))
  const setCursor = (m) => { localStorage.setItem('cursor', m); setCursorState(m) }

  // Первый заход: занавес уезжает вверх.
  useGSAP(() => {
    gsap.set(veil.current, { yPercent: 0 })
    gsap.to(veil.current, { yPercent: -100, duration: 0.9, ease: 'expo.inOut', delay: 0.15 })
  }, [])

  const go = useCallback(
    (to) => {
      if (busy.current || to === location.pathname) return
      busy.current = true
      const name = to === '/' ? 'Главная' : to.startsWith('/works') ? 'Работы' : to === '/services' ? 'Услуги' : to === '/contacts' ? 'Контакты' : ''
      label.current.textContent = name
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
    [navigate, location.pathname, lenis],
  )

  return (
    <TransitionContext.Provider value={go}>
      <CircuitBackground />
      <Cursor mode={cursor} />
      <CursorSwitch mode={cursor} setMode={setCursor} />
      <Header />
      <main key={location.pathname}>{children}</main>
      <Footer />
      <div className="veil" ref={veil} aria-hidden="true">
        <span className="veil__label" ref={label} />
      </div>
    </TransitionContext.Provider>
  )
}

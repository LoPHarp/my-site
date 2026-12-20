import { createContext, useContext, useEffect, useState } from 'react'
import Lenis from 'lenis'
import { gsap, ScrollTrigger, reduceMotion } from '../lib/gsap.js'

const LenisContext = createContext(null)
export const useLenisInstance = () => useContext(LenisContext)

// Lenis, подключённый к тикеру GSAP, чтобы ScrollTrigger и скролл шли синхронно.
export default function SmoothScroll({ children }) {
  const [lenis, setLenis] = useState(null)

  useEffect(() => {
    if (reduceMotion) return
    const instance = new Lenis({ lerp: 0.1, smoothWheel: true })
    instance.on('scroll', ScrollTrigger.update)
    const tick = (time) => instance.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    setLenis(instance)
    return () => {
      gsap.ticker.remove(tick)
      instance.destroy()
      setLenis(null)
    }
  }, [])

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>
}

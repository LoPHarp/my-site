import { lazy, Suspense, useCallback, useContext, useMemo } from 'react'
import { useTransitionNav } from '../components/Layout.jsx'
import { useLenisInstance } from '../components/SmoothScroll.jsx'
import { useText } from '../lib/i18n.js'
import { SiteContext } from '../lib/site.js'

// 3D-витрина «плата». Сцена и three.js скачиваются только на этой странице.
const BoardPage = lazy(() => import('../board/BoardPage.jsx'))

export default function City() {
  const t = useText('city')
  const go = useTransitionNav()
  const lenis = useLenisInstance()
  const { portfolio } = useContext(SiteContext)
  const scrollTo = useCallback((y, instant) => lenis.scrollTo(y, instant ? { immediate: true, force: true } : { duration: 1.6 }), [lenis])
  const lock = useCallback((on) => (on ? lenis?.stop() : lenis?.start()), [lenis])
  const links = useMemo(() => {
    const to = (path) => ({ href: `#${path}`, onClick: (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); go(path) } })
    return { project: (slug) => to(`/works/${slug}`), works: to('/works'), write: to('/contacts') }
  }, [go])
  // Основной город на один район больше портфолио.
  const all = useMemo(() => ({ ...t, title: t.titleAll }), [t])
  return (
    <Suspense fallback={<div style={{ height: '150svh' }} />}>
      <BoardPage t={portfolio ? t : all} links={links} scrollTo={lenis ? scrollTo : undefined} closed={portfolio} lock={lock} />
    </Suspense>
  )
}

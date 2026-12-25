import { lazy, Suspense, useMemo } from 'react'
import { useTransitionNav } from '../components/Layout.jsx'
import { useLenisInstance } from '../components/SmoothScroll.jsx'
import { useText } from '../lib/i18n.js'

// 3D-витрина «плата». Сцена и three.js скачиваются только на этой странице.
const BoardPage = lazy(() => import('../board/BoardPage.jsx'))

export default function City() {
  const t = useText('city')
  const go = useTransitionNav()
  const lenis = useLenisInstance()
  const links = useMemo(() => {
    const to = (path) => ({ href: `#${path}`, onClick: (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); go(path) } })
    return { project: (slug) => to(`/works/${slug}`), works: to('/works'), write: to('/contacts') }
  }, [go])
  return (
    <Suspense fallback={<div style={{ height: '150svh' }} />}>
      <BoardPage t={t} links={links} scrollTo={lenis ? (y) => lenis.scrollTo(y, { duration: 1.6 }) : undefined} />
    </Suspense>
  )
}

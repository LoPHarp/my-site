import { forwardRef, useContext } from 'react'
import { SiteContext } from '../lib/site.js'
import { useTransitionNav } from './Layout.jsx'

// Ссылка с анимированным переходом. href ведёт на хеш-маршрут, чтобы работали открытие в новой вкладке и обновление.
const TLink = forwardRef(function TLink({ to, children, onClick, ...rest }, ref) {
  const go = useTransitionNav()
  if (useContext(SiteContext).hidden.includes(to)) return null
  return (
    <a
      ref={ref}
      href={`#${to}`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        onClick?.(e)
        go(to)
      }}
      {...rest}
    >
      {children}
    </a>
  )
})

export default TLink

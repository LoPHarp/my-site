import { forwardRef } from 'react'
import { useTransitionNav } from './Layout.jsx'

// Ссылка с анимированным переходом. href ведёт на хеш-маршрут, чтобы работали открытие в новой вкладке и обновление.
const TLink = forwardRef(function TLink({ to, children, onClick, ...rest }, ref) {
  const go = useTransitionNav()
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

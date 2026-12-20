import { useTransitionNav } from './Layout.jsx'

// Ссылка с анимированным переходом. href ведёт на хеш-маршрут, чтобы работали открытие в новой вкладке и обновление.
export default function TLink({ to, children, onClick, ...rest }) {
  const go = useTransitionNav()
  return (
    <a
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
}

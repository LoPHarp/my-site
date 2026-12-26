import { useEffect, useRef } from 'react'
import { reduceMotion } from '../lib/gsap.js'
import { media } from '../lib/i18n.js'

// Живая обложка карточки проекта: `${base}-poster.webp`, `${base}-idle.mp4` (спокойный фон) и `${base}-play.mp4` (при наведении).
// На телефоне наведения нет, поэтому там сразу играет второй ролик, и только пока карточка на экране.
// calm: на телефоне оставить спокойный фон вместо второго ролика.
export default function CardCover({ base, calm }) {
  const ref = useRef(null)

  useEffect(() => {
    if (reduceMotion || navigator.connection?.saveData) return
    const box = ref.current
    const card = box.closest('.card')
    const [idle, play] = box.querySelectorAll('video')
    const hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const main = hover || calm ? idle : play
    let visible = false
    let active = false

    const load = (v, name) => { if (!v.src) v.src = media(`${base}-${name}.mp4`) }
    const run = (v) => v.play().catch(() => {})
    const shown = () => main.classList.add('is-on')
    main.addEventListener('playing', shown, { once: true })

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (!visible) { idle.pause(); play.pause(); return }
      load(main, main === idle ? 'idle' : 'play')
      if (hover) { play.preload = 'auto'; load(play, 'play') }
      run(active ? play : main)
    }, { threshold: 0.2 })
    io.observe(card)

    const enter = () => {
      if (active) return
      active = true
      load(play, 'play')
      play.currentTime = 0
      play.classList.add('is-on')
      run(play)
      idle.pause()
    }
    const leave = () => {
      active = false
      play.classList.remove('is-on')
      if (visible) run(idle)
    }
    // Ролик останавливаем, только когда он уже погас
    const faded = () => { if (!active) play.pause() }
    if (hover) {
      card.addEventListener('mouseenter', enter)
      card.addEventListener('mouseleave', leave)
      play.addEventListener('transitionend', faded)
    }
    return () => {
      io.disconnect()
      main.removeEventListener('playing', shown)
      card.removeEventListener('mouseenter', enter)
      card.removeEventListener('mouseleave', leave)
      play.removeEventListener('transitionend', faded)
    }
  }, [base, calm])

  return (
    <span ref={ref} className="card__cover" aria-hidden="true">
      <img src={media(`${base}-poster.webp`)} alt="" width="880" height="680" loading="lazy" decoding="async" />
      <video muted loop playsInline preload="none" tabIndex={-1} />
      <video muted loop playsInline preload="none" tabIndex={-1} />
    </span>
  )
}

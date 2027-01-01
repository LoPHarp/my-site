import { useEffect, useMemo, useRef, useState } from 'react'
import { DISTRICTS, SLOT } from './layout.js'
import './board.css'

// Витрина: закреплённая 3D-сцена и обычная страница поверх неё. Прокрутка только выбирает место, всё остальное живёт само.
// Готовые кадры для тех, у кого 3D не запускается.
const POSTERS = import.meta.glob('./posters/*.webp', { eager: true, query: '?url', import: 'default' })

const media = (q) => typeof window !== 'undefined' && window.matchMedia(q).matches

function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

// Заголовок района загорается как неоновая вывеска: буквы вразнобой.
function Neon({ text, tag: Tag = 'h2' }) {
  const words = useMemo(() => {
    let i = 0
    return text.split(' ').map((w) => w.split(/(?<=[^-]{4}-)(?=[^-]{4})/).map((part) => [...part].map((ch) => ({ ch, d: ((i++ * 7919) % 13) / 13 }))))
  }, [text])
  return (
    <Tag className="bd-title" aria-label={text}>
      {words.map((parts, w) => (
        <span key={w} aria-hidden="true">
          {parts.map((p, j) => <span className="bd-word" key={j}>{p.map((c, k) => <span className="bd-ch" style={{ '--d': c.d }} key={k}>{c.ch}</span>)}</span>)}
          {' '}
        </span>
      ))}
    </Tag>
  )
}

// На какой высоте над районом висит его подпись.
const TAG_Y = { parser: 11, routing: 13.5, sender: 16.5, novostroy: 19, workspace: 12.5, vault: 13, nexus: 12.5, esp: 14.5, cipher: 14, neon: 13, daemon: 11, slot: 9.5 }

// closed: город для портфолио. Свободного места нет, а прокрутка идёт по кругу.
export default function BoardPage({ t, links, onBoard, quality, scrollTo, closed, lock }) {
  const STOPS = useMemo(() => (closed ? DISTRICTS : [...DISTRICTS, SLOT]), [closed])
  const LAST = STOPS.length
  const root = useRef(null), canvas = useRef(null), labels = useRef([]), rail = useRef([]), board = useRef(null)
  const [mode, setMode] = useState(() => (media('(prefers-reduced-motion: reduce)') || !hasWebGL() ? 'still' : 'live'))
  const [ready, setReady] = useState(false)
  const [load, setLoad] = useState(0)
  const [active, setActive] = useState(0)
  const [hover, setHover] = useState(-1)
  const [held, setHeld] = useState(true)
  const coarse = useMemo(() => media('(pointer: coarse)'), [])

  const go = (i) => {
    const s = root.current.querySelectorAll('[data-stop]')[i]
    const top = s.getBoundingClientRect().top + window.scrollY + (i ? (s.offsetHeight - window.innerHeight) / 2 : 0)
    if (scrollTo) scrollTo(top); else window.scrollTo({ top, behavior: mode === 'live' ? 'smooth' : 'auto' })
  }

  // Где мы на странице: 0 общий вид, 1..10 районы, 11 свободное место.
  const place = useRef(() => 0), stuck = useRef(() => true), hero = useRef([]), wide = useRef([])
  useEffect(() => {
    const stops = [...root.current.querySelectorAll('[data-stop]')]
    let at = [], half = []
    const measure = () => { if (!root.current) return; hero.current = [...root.current.querySelectorAll('.bd-hero > h1, .bd-hero > p')].map((e) => { const r = e.getBoundingClientRect(); return [r.right, r.top + window.scrollY, r.bottom + window.scrollY] }); at = stops.map((s, i) => { const r = s.getBoundingClientRect(), y = r.top + window.scrollY; return i === 0 ? y : y + (r.height - window.innerHeight) / 2 }); half = stops.map((s, i) => (s.offsetHeight - window.innerHeight) / (i ? 2 : 1)) }
    place.current = () => {
      const y = window.scrollY
      let i = 0
      while (i < at.length - 2 && y > at[i + 1]) i++
      return i + Math.min(1, Math.max(0, (y - at[i]) / Math.max(1, at[i + 1] - at[i])))
    }
    // Текст виден, пока он стоит на месте: уезжая под шапку, он уже погас.
    stuck.current = (i) => Math.abs(window.scrollY - at[i]) < half[i] + 24
    measure()
    const ro = new ResizeObserver(measure); ro.observe(root.current)
    window.addEventListener('resize', measure); document.fonts?.ready.then(() => { wide.current = []; measure() })
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  // Примагничивание: прокрутка замерла рядом с проектом — доезжаем до него, и появляется текст.
  // Ровно между двумя проектами остаётся как есть: там виден весь город.
  const goRef = useRef(go); goRef.current = go
  useEffect(() => {
    if (mode !== 'live') return
    let timer = 0, held = false, lastY = window.scrollY, home = -1
    const snap = () => {
      if (held) return
      const u = place.current(), i = Math.round(u), off = Math.abs(u - i)
      // От проекта, на котором только что стояли, отпускаем легко; к новому притягиваем сильнее.
      if (off <= 0.015) home = i
      else if (off < (home === i ? 0.16 : 0.42)) goRef.current(i)
      else home = -1
    }
    const wait = () => { clearTimeout(timer); timer = setTimeout(snap, 220) }
    const scroll = () => {
      const y = window.scrollY, d = y - lastY
      lastY = y
      // Последние доли пикселя плавной прокрутки ожидание не продлевают.
      if (Math.abs(d) > 2) wait()
    }
    const down = () => { held = true; clearTimeout(timer) }
    const up = (e) => { if (e.touches?.length) return; held = false; wait() }
    const opt = { passive: true }
    window.addEventListener('scroll', scroll, opt); window.addEventListener('wheel', wait, opt)
    window.addEventListener('touchstart', down, opt); window.addEventListener('touchend', up, opt); window.addEventListener('touchcancel', up, opt)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', scroll); window.removeEventListener('wheel', wait)
      window.removeEventListener('touchstart', down); window.removeEventListener('touchend', up); window.removeEventListener('touchcancel', up)
    }
  }, [mode])

  // Живая сцена.
  useEffect(() => {
    if (mode !== 'live') return
    let dead = false, stop = () => {}
    const start = async () => {
      const { createBoard } = await import('./index.js')
      const text = STOPS.map((s) => t.stations[s.id]?.name || t.slot.label).join('') + 'DenysLoPHarp0123456789'
      await Promise.race([Promise.allSettled([500, 600, 700].map((w) => document.fonts.load(`${w} 40px "Unbounded Variable", "Greek Display"`, text))), new Promise((r) => setTimeout(r, 2500))])
      if (dead) return
      const el = canvas.current
      const b = await createBoard(el, {
        quality, slotText: t.slot.label, withSlot: !closed,
        onProgress: (v) => { if (!dead) setLoad(v) },
        onHover: (id, i) => { if (!dead) setHover(i) },
        onQuality: (name) => { root.current?.style.setProperty('--glow', name === 'low' || name === 'lite' ? 0.6 : 1); onBoard?.(board.current, name) },
        onLost: () => { if (!dead) setMode('still') },
      })
      if (dead) { b.dispose(); return }
      board.current = b; onBoard?.(b, b.quality)
      const from = place.current()
      if (from > 0.3) { b.skipIntro(); b.jump(from) }

      const xy = (e) => { const r = el.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1] }
      const move = (e) => { if (e.pointerType === 'mouse') b.pointer(...xy(e), true) }
      const leave = () => b.pointer(0, 0, false)
      let down = null
      const press = (e) => { down = [e.clientX, e.clientY, e.timeStamp] }
      const release = (e) => {
        if (!down || e.target.closest('a, button')) return
        const quick = Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 10 && e.timeStamp - down[2] < 500
        down = null
        if (!quick) return
        const s = b.press(...xy(e))
        // На общем виде нажатие на район отправляет к нему.
        if (s && b.at < 0.4) go(s.i)
      }
      const visible = new IntersectionObserver(([e]) => { e.isIntersecting ? b.run() : b.pause() })
      visible.observe(root.current)
      const size = new ResizeObserver(() => b.resize()); size.observe(el)
      window.addEventListener('pointermove', move, { passive: true }); document.documentElement.addEventListener('pointerleave', leave)
      const area = root.current
      area.addEventListener('pointerdown', press, { passive: true }); area.addEventListener('pointerup', release)

      // Каждый кадр: прокрутка → камера → текст и подписи.
      let shown = -1, took = 0
      const p = { x: 0, y: 0, z: 0 }
      b.onFrame = (dt) => {
        b.setProgress(place.current())
        const at = b.at, i = Math.round(at), on = b.flown > 0.75 && Math.abs(at - i) < 0.35 && stuck.current(i) && (i > 0 || b.state.intro > 0.5) ? i : -1
        if (on !== shown) { shown = on; setActive(on) }
        const tag = Math.max(0, 1 - at * 4) * Math.max(0, b.flown * 4 - 3) * Math.max(0, (b.state.intro - 0.86) / 0.14)
        labels.current.forEach((l, k) => {
          if (!l) return
          if (tag <= 0) { if (l.style.opacity !== '0') { l.style.opacity = '0'; l.style.visibility = 'hidden' } return }
          p.y0 = TAG_Y[STOPS[k].id]; b.project(k, p)
          // Подпись не лезет на заголовок и на маршрут справа.
          const half = (wide.current[k] ||= l.firstChild.offsetWidth / 2), y0 = p.y - 60, W = window.innerWidth
          const clash = p.x + half > W - 76 || p.x - half < 12 || y0 < 84 || hero.current.some((b) => p.x - half < b[0] + 18 && p.y > b[1] - 8 && y0 < b[2] + 8)
          l.style.visibility = clash ? 'hidden' : 'visible'; l.style.opacity = String(tag); l.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`
        })
        const r = Math.min(LAST, Math.max(0, at)); rail.current[0]?.style.setProperty('--at', r / LAST)
        // На телефоне деталь сама встаёт на свободное место.
        if (coarse && !closed) { took = on === LAST ? took + dt : 0; b.takeSlot(took > 1.3) }
      }
      setReady(true)
      b.run(); requestAnimationFrame(() => b.start())
      stop = () => {
        visible.disconnect(); size.disconnect()
        window.removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave)
        area.removeEventListener('pointerdown', press); area.removeEventListener('pointerup', release)
        b.dispose(); board.current = null
      }
    }
    start().catch((e) => { console.error(e); if (!dead) setMode('still') })
    return () => { dead = true; stop() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, quality, t])

  // Без 3D: готовые кадры сменяются по прокрутке.
  useEffect(() => {
    if (mode !== 'still') return
    const on = () => { const i = Math.round(place.current()); setActive(i); setHeld(stuck.current(i)) }
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => { window.removeEventListener('scroll', on); setHeld(true) }
  }, [mode])

  // По кругу: вверх с начала ведёт к последнему проекту, вниз с конца возвращает к общему виду.
  useEffect(() => {
    if (!closed) return
    let moved = 0, busy = false, touch = null, timer = 0
    const scroll = () => { moved = performance.now() }
    // Прокрутка переставляется сразу, а камера летит туда сама.
    const jump = (i) => {
      busy = true
      lock?.(true)
      board.current?.fly(i)
      const s = root.current.querySelectorAll('[data-stop]')[i]
      const top = i ? s.getBoundingClientRect().top + window.scrollY + (s.offsetHeight - window.innerHeight) / 2 : 0
      if (scrollTo) scrollTo(top, true); else window.scrollTo({ top, behavior: 'instant' })
      timer = setTimeout(() => { lock?.(false); busy = false }, 1800)
    }
    const turn = (down) => {
      // Только если человек уже стоит на краю, а не долетел до него с разгона.
      if (busy || performance.now() - moved < 400) return
      const end = document.documentElement.scrollHeight - window.innerHeight
      if (!down && window.scrollY <= 2) jump(LAST)
      else if (down && window.scrollY >= end - 2) jump(0)
    }
    const wheel = (e) => { if (Math.abs(e.deltaY) > 4) turn(e.deltaY > 0) }
    const start = (e) => { touch = e.touches[0].clientY }
    const end = (e) => { const d = touch - e.changedTouches[0].clientY; if (Math.abs(d) > 60) turn(d > 0) }
    const key = (e) => { if (['ArrowUp', 'PageUp'].includes(e.key)) turn(false); else if (['ArrowDown', 'PageDown'].includes(e.key)) turn(true) }
    const opt = { passive: true }
    window.addEventListener('scroll', scroll, opt); window.addEventListener('wheel', wheel, opt)
    window.addEventListener('touchstart', start, opt); window.addEventListener('touchend', end, opt); window.addEventListener('keydown', key)
    return () => {
      clearTimeout(timer); lock?.(false)
      window.removeEventListener('scroll', scroll); window.removeEventListener('wheel', wheel)
      window.removeEventListener('touchstart', start); window.removeEventListener('touchend', end); window.removeEventListener('keydown', key)
    }
  }, [closed, LAST, scrollTo, lock])

  const take = (v) => () => { if (!coarse) board.current?.takeSlot(v) }
  const cls = (i) => `bd-panel${active === i && held ? ' is-on' : ''}`

  return (
    <div className={`bd is-${mode}${ready ? ' is-ready' : ''}`} ref={root}>
      <div className={`bd-stage${active === 0 ? ' is-top' : ''}${hover > 0 ? ' is-hot' : ''}`} aria-hidden="true">
        {mode === 'live'
          ? <canvas ref={canvas} />
          : ['top', ...STOPS.map((s) => s.id)].map((id, i) => (Math.abs(i - Math.max(0, active)) < 2 && (
            <picture key={id} className={active === i ? 'is-on' : ''}>
              <source media="(max-aspect-ratio: 85/100)" srcSet={POSTERS[`./posters/${id}-tall.webp`]} />
              <img src={POSTERS[`./posters/${id}.webp`]} alt="" />
            </picture>
          )))}
      </div>

      {mode === 'live' && !coarse && (
        <div className="bd-tags">
          {STOPS.map((s, i) => (
            <button key={s.id} type="button" tabIndex={-1} ref={(e) => { labels.current[i] = e }} className={hover === i + 1 ? 'is-hot' : ''} style={{ '--c': s.color }} onClick={() => go(i + 1)}>
              <span>{t.stations[s.id]?.name || t.slot.name}</span>
            </button>
          ))}
        </div>
      )}

      <section className="bd-stop bd-stop--hero" data-stop>
        <div className={`${cls(0)} bd-hero`}>
          <h1 className="bd-h1">{t.title}</h1>
          <p>{t.lead}</p>
          {mode === 'live' && !ready && <div className="bd-load" role="status" style={{ '--p': load }}><i />{t.loading}</div>}
        </div>
      </section>

      {DISTRICTS.map((s, i) => (
        <section className="bd-stop" data-stop key={s.id} style={{ '--c': s.color }}>
          <div className={cls(i + 1)}>
            <Neon text={t.stations[s.id].name} />
            <p>{t.stations[s.id].text}</p>
            <a className="bd-btn" {...links.project(s.slug)}>{t.open}</a>
          </div>
        </section>
      ))}

      {!closed && <section className="bd-stop bd-stop--slot" data-stop style={{ '--c': SLOT.color }}>
        <div className={cls(LAST)}>
          <Neon text={t.slot.title} />
          <p>{t.slot.text}</p>
          <div className="bd-row" onPointerEnter={take(true)} onPointerLeave={take(false)} onFocus={take(true)} onBlur={take(false)}>
            <a className="bd-btn bd-btn--solid" {...links.write}>{t.slot.write}</a>
            <a className="bd-btn" {...links.works}>{t.slot.works}</a>
          </div>
        </div>
      </section>}

      <nav className="bd-rail" aria-label={t.route} ref={(e) => { rail.current[0] = e }}>
        <i aria-hidden="true" />
        {[{ id: 'top', color: '#f2f0ea' }, ...STOPS].map((s, i) => (
          <button key={s.id} type="button" style={{ '--c': s.color }} className={active === i ? 'is-on' : ''} aria-current={active === i ? 'true' : undefined} onClick={() => go(i)}>
            <span>{i === 0 ? t.overview : t.stations[s.id]?.name || t.slot.name}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

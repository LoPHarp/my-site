import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ScrollTrigger, reduceMotion } from '../lib/gsap.js'
import { chainExtra, chainModels, chainPresets } from '../data/parser.js'

const MAX = 6 // только для примера на сайте, в самой программе ограничения нет
let uid = 0
const copy = (b) => ({ ...b, id: ++uid })

const Arrow = () => (
  <svg className="chain__arrow" viewBox="0 0 20 36" aria-hidden="true"><path pathLength="1" d="M10 2 V33 M4 26 L10 33 L16 26" /></svg>
)

// Конструктор цепочки: посетитель сам добавляет, убирает и переставляет блоки и меняет модели.
export default function Chain() {
  const list = useRef(null)
  const tops = useRef(new Map())
  const extra = useRef(0)
  const [preset, setPreset] = useState(1)
  const [blocks, setBlocks] = useState(() => chainPresets[1].blocks.map(copy))

  // Блоки плавно переезжают на новое место, новые проявляются.
  useLayoutEffect(() => {
    const now = new Map()
    for (const el of list.current.children) {
      const id = el.dataset.id
      const top = el.offsetTop
      now.set(id, top)
      if (reduceMotion || !tops.current.size) continue
      const was = tops.current.get(id)
      const from = was === undefined ? { opacity: 0, transform: 'scale(0.96)' } : was !== top && { transform: `translateY(${was - top}px)` }
      if (from) el.animate([from, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' })
    }
    tops.current = now
  }, [blocks])

  // Высота страницы изменилась: пересчитать, когда появляются заголовки ниже.
  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 300)
    return () => clearTimeout(t)
  }, [blocks.length])

  const edit = (next) => { setPreset(-1); setBlocks(next) }
  const choose = (i) => { setPreset(i); setBlocks(chainPresets[i].blocks.map(copy)) }
  const move = (i, d) => {
    const next = [...blocks]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    edit(next)
  }
  const add = () => {
    const names = blocks.map((b) => b.name)
    let b
    do b = chainExtra[extra.current++ % chainExtra.length]
    while (names.includes(b.name) && chainExtra.some((x) => !names.includes(x.name)))
    edit([...blocks, copy(b)])
  }

  return (
    <section className="section chain">
      <div className="chain__text">
        <h2 className="display big-title">Цепочку собираете вы</h2>
        <p className="lead">Менять можно всё. Попробуйте прямо здесь: добавьте блок, смените модель, поменяйте порядок.</p>
        <ul className="chain__facts">
          <li><b>Сколько угодно блоков.</b> Каждый задаёт нейросети свой вопрос и может остановить сообщение.</li>
          <li><b>Своя модель у каждого.</b> Простое решает быстрая и дешёвая, сложное решает умная.</li>
          <li><b>Блоки видят ответы друг друга.</b> Следующий может опираться на то, что решил прошлый.</li>
          <li><b>Своя цепочка у каждой схемы.</b> Для разных чатов и ботов правила разные.</li>
        </ul>
      </div>
      <div>
        <div className="chain__presets">
          {chainPresets.map((p, i) => (
            <button key={p.title} className={`chip${i === preset ? ' is-on' : ''}`} aria-pressed={i === preset} onClick={() => choose(i)}>{p.title}</button>
          ))}
        </div>
        <div className="chain__end">Сообщение из чата, прошло фильтры</div>
        <ol ref={list}>
          {blocks.map((b, i) => (
            <li key={b.id} data-id={b.id}>
              <Arrow />
              <div className="chain__block">
                <div className="chain__top">
                  <b>{b.name}</b>
                  <button onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Поднять блок «${b.name}»`}>↑</button>
                  <button onClick={() => move(i, 1)} disabled={i === blocks.length - 1} aria-label={`Опустить блок «${b.name}»`}>↓</button>
                  <button onClick={() => edit(blocks.filter((x) => x !== b))} disabled={blocks.length === 1} aria-label={`Убрать блок «${b.name}»`}>✕</button>
                </div>
                <p className="chain__ask">{b.ask}</p>
                <div className="chain__models" role="group" aria-label="Модель">
                  {chainModels.map((m, k) => (
                    <button key={m} className={k === b.model ? 'is-on' : ''} aria-pressed={k === b.model} onClick={() => edit(blocks.map((x) => (x === b ? { ...b, model: k } : x)))}>{m}</button>
                  ))}
                </div>
                <p className="chain__if">{b.if ? <><span>Дальше, если:</span> {b.if}</> : <span>Ничего не отсеивает, ответ попадёт в карточку</span>}</p>
              </div>
            </li>
          ))}
        </ol>
        <Arrow />
        <button className="chain__add" onClick={add} disabled={blocks.length >= MAX}>
          {blocks.length >= MAX ? 'В программе можно и больше' : '+ Добавить блок'}
        </button>
        <Arrow />
        <div className="chain__end chain__end--out">Карточка у вас в боте</div>
      </div>
    </section>
  )
}

import { useState } from 'react'
import Clip from './Clip.jsx'
import { media } from '../lib/i18n.js'

// Список функций: нажали на название, рядом его ролик или картинка. items: [{ id, clip, title, text }].
export default function Features({ dir, items, alt }) {
  const [i, setI] = useState(0)
  const item = items[i]
  const pic = (w) => media(`${dir}${item.id}-${w}.webp`)

  return (
    <div className="funcs">
      <div className="funcs__list">
        {items.map((f, k) => (
          <button key={f.id} className={k === i ? 'is-on' : ''} aria-pressed={k === i} onClick={() => setI(k)}>{f.title}</button>
        ))}
      </div>
      <figure>
        {item.clip ? (
          <Clip key={item.id} className="funcs__shot" src={`${dir}${item.id}.mp4`} poster={`${dir}${item.id}-900.webp`} width="820" height="584" label={item.title} />
        ) : (
          <span className="funcs__shot">
            <img key={item.id} src={pic(900)} srcSet={`${pic(900)} 900w, ${pic(1600)} 1600w`} sizes="(max-width: 959px) 92vw, 58vw" width="1600" height="1140" loading="lazy" decoding="async" alt={`${alt}: ${item.title}`} />
          </span>
        )}
        <figcaption aria-live="polite">{item.text}</figcaption>
      </figure>
    </div>
  )
}

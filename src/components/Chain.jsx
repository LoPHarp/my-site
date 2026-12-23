import { Fragment } from 'react'
import { chain } from '../data/parser.js'

// Пример цепочки: просто картинка из блоков, без кнопок.
export default function Chain() {
  return (
    <section className="section chain">
      <div>
        <h2 className="display big-title">Цепочку собираете вы</h2>
        <p className="lead">Блоков может быть сколько нужно, и у каждого своя модель. На выбор модели шести компаний, среди них OpenAI, Gemini, DeepSeek и Grok. Дешёвая отсеет болтовню, умная посмотрит остаток.</p>
      </div>
      <ol>
        {chain.map((b, i) => (
          <Fragment key={b.name}>
            {i > 0 && <li className="chain__arrow" aria-hidden="true"><svg viewBox="0 0 20 28"><path d="M10 2 V25 M4 18 L10 25 L16 18" /></svg></li>}
            <li className="chain__block">
              <b>{b.name}</b>
              <em>{b.model}</em>
              <p>Дальше, если: {b.if}</p>
            </li>
          </Fragment>
        ))}
      </ol>
    </section>
  )
}

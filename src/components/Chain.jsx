import { Fragment } from 'react'
import { chainModels } from '../data/parser.js'

// Пример цепочки: просто картинка из блоков, без кнопок.
export default function Chain({ t }) {
  return (
    <section className="section chain">
      <div>
        <h2 className="display big-title">{t.title}</h2>
        <p className="lead">{t.lead}</p>
      </div>
      <ol>
        {t.blocks.map((b, i) => (
          <Fragment key={b.name}>
            {i > 0 && <li className="chain__arrow" aria-hidden="true"><svg viewBox="0 0 20 28"><path d="M10 2 V25 M4 18 L10 25 L16 18" /></svg></li>}
            <li className="chain__block">
              <b>{b.name}</b>
              <em>{chainModels[i]}</em>
              <p>{t.next} {b.if}</p>
            </li>
          </Fragment>
        ))}
      </ol>
    </section>
  )
}

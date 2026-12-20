export default function Marquee({ items, reverse = false }) {
  const row = [...items, ...items]
  return (
    <div className={`marquee${reverse ? ' marquee--rev' : ''}`} aria-hidden="true">
      <div className="marquee__track">
        {row.concat(row).map((t, i) => (
          <span key={i} className="marquee__item">
            {t}
            <i className="marquee__dot" />
          </span>
        ))}
      </div>
    </div>
  )
}

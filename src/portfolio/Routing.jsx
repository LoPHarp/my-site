// Обложка симулятора маршрутизации: три региона сети, по кратчайшему пути бегут пакеты.
const NODES = [
  [120, 120], [70, 230], [190, 260], [235, 150],
  [430, 80], [520, 160], [380, 190], [470, 260],
  [690, 110], [790, 210], [650, 240], [755, 320],
  [300, 340], [450, 370], [590, 360],
]
const LINKS = [[0, 1], [0, 3], [1, 2], [2, 3], [0, 2], [3, 6], [4, 5], [4, 6], [5, 7], [6, 7], [3, 4], [5, 8], [8, 9], [8, 10], [9, 11], [10, 11], [10, 7], [2, 12], [12, 13], [13, 14], [14, 11], [7, 13]]
const ROUTE = [1, 2, 3, 6, 7, 10, 9]
const path = `M${[1, 2, 3, 6, 7, 10, 8, 9].map((i) => NODES[i].join(' ')).join(' L')}`

export default function Routing() {
  return (
    <svg className="pf-routing" viewBox="0 0 880 680" preserveAspectRatio="xMidYMin slice">
      {LINKS.map(([a, b]) => <line key={`${a}-${b}`} x1={NODES[a][0]} y1={NODES[a][1]} x2={NODES[b][0]} y2={NODES[b][1]} />)}
      <path className="pf-routing__route" d={path} />
      {NODES.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={ROUTE.includes(i) ? 17 : 13} className={ROUTE.includes(i) ? 'is-on' : ''} />)}
      {[0, 1, 2].map((i) => (
        <rect key={i} className="pf-routing__packet" x="-13" y="-9" width="26" height="18" rx="3">
          <animateMotion dur="4.5s" begin={`${-i * 1.5}s`} repeatCount="indefinite" path={path} />
        </rect>
      ))}
    </svg>
  )
}

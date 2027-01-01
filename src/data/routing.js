// Данные страницы симулятора маршрутизации. Тексты: src/locales/<язык>/routing-simulator.json, картинки: public/routing/.
export const REPO = 'https://github.com/LoPHarp/NetworkRoutingSim'

// Путь пакета PC1 → PC3, значения сняты из окна «заголовки» самой программы. mac: хвост адреса 02:00:5E:00:00:xx.
export const nodes = [
  { name: 'PC1', kind: 'pc' }, { name: 'SW1', kind: 'switch' }, { name: 'R1', kind: 'router' },
  { name: 'R16', kind: 'router' }, { name: 'SW2', kind: 'switch' }, { name: 'PC3', kind: 'pc' },
]
export const hops = [
  { mac: ['1D', '1C'], ttl: 64 }, { mac: ['1C', '01'], ttl: 64 }, { mac: ['01', '10'], ttl: 63 },
  { mac: ['10', '20'], ttl: 62 }, { mac: ['20', '21'], ttl: 62 },
]
export const ip = ['192.168.1.10', '192.168.2.12']

// Галерея (выбор Дениса). h: высота картинки при ширине 1600.
export const screens = [
  '04-failures-traffic', '06-dijkstra-steps', '05-map-exchange', '03-cable-cut',
  '09-packet-inside', '07-ping-traceroute', '11-rip-vs-ospf', '12-analysis',
].map((id) => ({ id, h: 1140 }))

// Остальные функции. clip: есть ролик <id>.mp4.
export const more = [
  ['01-network', true], ['02-transfer', true], ['08-show-ip-route', true], ['10-rip', true], ['13-live-charts'],
  ['14-routing-table'], ['15-event-log'], ['16-results'], ['17-editor'], ['18-view-no-zones'],
].map(([id, clip]) => ({ id, clip }))
